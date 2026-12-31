# Prepara la aplicación de la codificación de la fuente activa (base o tabla
# dependiente): arma la plantilla, el puente de grupos y los argumentos del job,
# y diagnostica lo que no se aplicará. No lanza el job: eso lo hace
# `codificacion_aplicar_encuesta()` (codificacion_tablas_dependientes.R), que
# junta la base principal con sus tablas codificadas en un solo job (ADR 0157).
.codif_preparar_aplicar <- function(sid) {
  s <- session_get(sid)
  # ADR 0106: una base marcada "ya viene codificada" no se recodifica (409),
  # y la que declara columnas propias o calculadas se codifica con ellas.
  base_codif <- codif_source_active(sid)
  base_variables_assert_codificable(sid, base_codif)
  base_codif_meta <- ((s$estudio %||% list())$bases %||% list())[[base_codif]]
  source_pair <- .codif_source_pair_for_adapt(sid)
  xls <- source_pair$xls
  xls$path <- base_variables_xls_path(xls$path, base_codif_meta)
  dat <- source_pair$data

  # The app is the source of truth. On every /aplicar we rebuild the
  # plantilla xlsx from the current in-app state (familias draft +
  # grupos + rules) — no reliance on stale user-edited xlsx files.

  inst <- leer_instrumento_xlsform(xls$path)
  data_df <- .read_data_any(dat)
  data_df <- normalize_data_for_xlsform(data_df, inst)
  data_df <- base_variables_materializar(data_df, base_codif_meta)
  aviso_fuente <- codificacion_fuente_aviso_n(sid, base_codif, nrow(data_df))
  data_adapt_df <- .codif_prepare_data_for_adapt(data_df)

  # 1) Ensure we have a familias draft (auto-generate from suggestion
  # if the analyst never touched Fase 3).
  draft <- codif_get(sid, "familias_draft")
  if (is.null(draft)) {
    df <- .familias_suggest_tibble(sid)
    rows <- .familias_rows_from_df(df)
    draft <- list(
      rows = rows,
      source = "suggestion",
      updated_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    )
    codif_set(sid, "familias_draft", draft)
  }

  # Promote the user's manual "marcada" toggles into draft$rows$use so
  # leer_familias_clasificar picks them up. Auto-marcadas
  # (preguntas con pareja comitteada) ya tienen use=TRUE porque lo seteó
  # /pareja, pero las text-huerfanas/solitarias/integer marcadas a mano
  # por la UI solo viven en codif_marcadas hasta este momento.
  # Antes de promover marcas y leer los grupos: un "Otro" codificado suelto y
  # unido después saldría dos veces (la cerrada y `<texto>_recod`).
  codif_absorber_codigos_del_otro(sid, draft = draft)
  marcadas_set <- codif_get(sid, "marcadas") %||% list()
  if (length(marcadas_set) > 0L) {
    for (i in seq_along(draft$rows)) {
      p <- as.character(draft$rows[[i]]$parent %||% "")
      if (nzchar(p) && isTRUE(marcadas_set[[p]])) {
        draft$rows[[i]]$use <- TRUE
      }
    }
  }
  draft <- .codif_normalize_legacy_select_one_modes(sid, draft, data_adapt_df)

  # Normalize draft for prosecnur: our UI only tracks pairing at the
  # parent level, but construir_plantilla_desde_familias requires
  # parent_col to point to an actual data column (rows with empty
  # parent_col are silently skipped). For SO/SM/integer this is
  # always the parent name when present in data; we fill it here.
  data_cols <- names(data_adapt_df)
  for (i in seq_along(draft$rows)) {
    r <- draft$rows[[i]]
    tipo <- as.character(r$tipo %||% "")
    parent <- as.character(r$parent %||% "")
    pcol <- as.character(r$parent_col %||% "")
    if (!nzchar(pcol) &&
        tipo %in% c("select_one","select_multiple","integer","text") &&
        nzchar(parent) && parent %in% data_cols) {
      draft$rows[[i]]$parent_col <- parent
    }
  }

  # 2) Write the draft to a fresh xlsx and classify it via prosecnur.
  fam_path <- file.path(s$dir, "downloads",
    sprintf("familias_draft_%s.xlsx", uuid::UUIDgenerate()))
  dir.create(dirname(fam_path), showWarnings = FALSE, recursive = TRUE)
  .familias_draft_to_xlsx(draft, fam_path)
  split <- leer_familias_clasificar(
    path = fam_path, inst = inst, dat = list(raw = data_adapt_df), verbose = FALSE
  )
  codif_set(sid, "familias_split", split)
  codif_set(sid, "familias_xlsx_path", fam_path)

  # 3) Build & export the plantilla xlsx (empty recod columns).
  plantilla <- construir_plantilla_desde_familias(
    inst = inst, dat = list(raw = data_adapt_df), split = split
  )
  codes_path <- file.path(s$dir, "downloads",
    sprintf("plantilla_codificacion_%s.xlsx", uuid::UUIDgenerate()))
  exportar_plantilla_codificacion_xlsx(
    plantilla, path_xlsx = codes_path, inst = inst
  )
  # Transporte hacia ppra_adaptar_*: sin copia a Entregables/ (ADR 0133). La
  # respuesta anuncia sólo la data y el instrumento adaptados.
  codes_meta <- .register_output_file(sid, "plantilla_codif_template", codes_path, copiar = FALSE)
  codif_set(sid, "plantilla_codigos_file_id", codes_meta$file_id)

  # 4) Bridge — write every in-app codification decision into the xlsx.
  # Su `$skipped` es lo que NO se aplicará: se devuelve abajo (ADR 0100).
  bridge <- .bridge_grupos_to_plantilla(sid, data_adapt_df)

  # 5) Extract the list of vars ppra_adaptar_data needs to know explicitly
  # (it's a bare-bones function: no args → no work done). Pull them from
  # the split we just produced, PERO filtrando por los parents que el
  # analista realmente codificó (tienen entries en grupos_map). Sin este
  # filtro, el motor itera sobre TODAS las parents elegibles del split
  # y crea columnas `_recod` vacías para preguntas que el analista ni
  # tocó — ensuciando el dataset de salida. En SO/SM adoptadas, la UI
  # puede guardar los grupos bajo `text_col`; esa clave debe activar la
  # variable padre para respetar la ruta "integrar a variable original".
  grupos_map <- codif_get(sid, "grupos_recod") %||% list()
  parents_con_grupos <- names(grupos_map)[vapply(
    grupos_map,
    function(g) is.list(g) && length(g) > 0L,
    logical(1)
  )]

  so_parent_vars <- .codif_vars_from_split(split$select_one, parents_con_grupos, modo = "padre")
  so_child_vars  <- .codif_vars_from_split(split$select_one, parents_con_grupos, modo = "hijo")
  sm_vars        <- .codif_vars_from_split(split$select_multiple, parents_con_grupos)
  int_vars       <- .codif_vars_from_split(split$integer, parents_con_grupos)
  text_vars      <- .codif_vars_from_split(split$text, parents_con_grupos)

  data_out <- file.path(s$dir, "downloads",
    sprintf("data_adaptada_%s.xlsx", uuid::UUIDgenerate()))
  inst_out <- file.path(s$dir, "downloads",
    sprintf("instrumento_adaptado_%s.xlsx", uuid::UUIDgenerate()))
  data_adapt_path <- file.path(s$dir, "downloads",
    sprintf("data_codificacion_%s.xlsx", uuid::UUIDgenerate()))
  openxlsx::write.xlsx(data_adapt_df, file = data_adapt_path, overwrite = TRUE)
  xlsx_quitar_relaciones_huerfanas(data_adapt_path)
  # Capturar ahora: el analista puede cambiar la base activa mientras el
  # job trabaja. La finalización debe reemplazar la base que lanzó el job.
  target_base <- codif_source_active(sid)
  # Y las respuestas de las que parte: si se reemplazan mientras corre, el
  # resultado ya no corresponde y no debe pisar la base nueva.
  data_fid_partida <- as.character((((s$estudio %||% list())$bases %||% list())[[target_base]] %||% list())$data_file_id %||% "")

  args <- list(
    xls_path = xls$path,
    data_path = data_adapt_path,
    codes_path = codes_meta$path,
    fam_path = fam_path,
    data_out = data_out,
    inst_out = inst_out,
    sm_vars = sm_vars,
    so_parent_vars = so_parent_vars,
    so_child_vars = so_child_vars,
    text_vars = text_vars,
    int_vars = int_vars,
    agrupaciones = codif_agrupaciones_para_aplicar(sid, target_base)
  )
  # ADR 0078, invariante 5: aplicar deja constancia de qué variables se
  # entregan sin recodificar, distinguiendo la decisión deliberada del
  # olvido. No bloquea — un gate acá se satisfaría desmarcando todo.
  sin_recod <- tryCatch(
    .codif_sin_recodificar(.codif_decisiones_del_draft(sid, draft, data_df)),
    error = function(e) list()
  )
  codif_set(sid, "ultimo_aplicar_sin_recodificar", sin_recod)
  # ADR 0100, P1: lo que el puente omitió (con su motivo) y los textos que
  # quedaron sin código. Igual que `sin_recodificar`, informa y no bloquea:
  # si el diagnóstico falla, el aplicar sigue. Pero NO en silencio —una lista
  # vacía por error se leería como "no se omitió nada"—: el fallo va a stderr
  # y la respuesta lo declara en `avisos_incompletos`.
  diag_fallos <- character(0)
  diag_fallo <- function(que) function(e) {
    diag_fallos <<- c(diag_fallos, que)
    message(sprintf("[prosecnur-app] /aplicar: no se pudo diagnosticar %s: %s", que, conditionMessage(e)))
    list()
  }
  omitidas <- tryCatch(
    c(
      .codif_omitidas(bridge$skipped, grupos_map, draft$rows, names(data_adapt_df),
                      sin_llave = bridge$sin_llave),
      .codif_agrupaciones_omitidas(
        codif_agrupaciones_para_aplicar(sid, target_base), names(data_adapt_df))
    ),
    error = diag_fallo("las preguntas omitidas")
  )
  textos_sin_codigo <- tryCatch(
    .codif_textos_sin_codigo(bridge$patched, grupos_map, draft$rows, data_adapt_df,
                             en_otro = .codif_textos_en_otro_todos(sid, source = target_base)),
    error = diag_fallo("los textos sin código")
  )

  list(
    args = args,
    target_base = target_base,
    data_fid_partida = data_fid_partida,
    # Los códigos de los que parte: los que se cambien mientras corre el trabajo no están en el resultado.
    codigos = .codif_codigos_de((session_get(sid)$codif_por_base %||% list())[[target_base]]),
    avisos = list(
      sin_recodificar = sin_recod,
      omitidas = omitidas,
      textos_sin_codigo = textos_sin_codigo,
      avisos_incompletos = as.list(diag_fallos),
      aviso_fuente = aviso_fuente
    )
  )
}
