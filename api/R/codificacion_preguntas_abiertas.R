# Preguntas abiertas de una fuente (base o tabla dependiente), con su estado de
# codificación. Es el cuerpo de GET /api/codificacion/preguntas-abiertas; la
# encuesta completa la arma `codificacion_preguntas_de_la_encuesta()`
# (codificacion_tablas_dependientes.R, ADR 0157). `inst_secciones` es el
# instrumento del que se leen sección y orden (por defecto, el de la fuente).
.codif_preguntas_abiertas_de <- function(sid, source = NULL, inst_secciones = NULL) {
  s <- session_get(sid)
  # Ensure we have the draft (will auto-generate suggestion if absent)
  draft <- codif_get(sid, "familias_draft", source = source)
  if (is.null(draft)) {
    # Generate suggestion just like GET /familias/draft does
    df <- .familias_suggest_tibble(sid, source)
    rows <- .familias_rows_from_df(df)
    draft <- list(
      rows = rows,
      source = "suggestion",
      updated_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    )
    codif_set(sid, "familias_draft", draft, source = source, marcar = FALSE)
    codif_set(sid, "familias_generated", TRUE, source = source, marcar = FALSE)
  }
  data_df <- codif_data_cached(sid, source)
  inst <- codif_inst_cached(sid, source)

  # ADR 0157: una tabla dependiente no tiene secciones propias; sus preguntas
  # se ubican en la sección del formulario de su encuesta.
  section_info <- .section_map(inst_secciones %||% inst)
  # Survey rows of type text, needed to filter candidatos_texto to actual
  # open-text vars that exist in the instrument.
  text_rows <- if (!is.null(inst$survey)) {
    is_text <- as.character(inst$survey$type) == "text"
    if (any(is_text)) data.frame(name = as.character(inst$survey$name[is_text]), stringsAsFactors = FALSE)
    else data.frame(name = character(0), stringsAsFactors = FALSE)
  } else data.frame(name = character(0), stringsAsFactors = FALSE)

  marcadas_set <- codif_get(sid, "marcadas", source = source) %||% list()
  # ADR 0078: las decisiones explícitas de no categorizar, para que la
  # pregunta salga cerrada y con su motivo en vez de parecer un olvido.
  no_cat_todas <- .codif_no_categorizar_todas(sid, source = source)

  rows <- draft$rows %||% list()
  draft <- .codif_normalize_legacy_select_one_modes(sid, draft, data_df, source = source)
  rows <- draft$rows %||% list()
  # Un "Otro" codificado suelto y unido después: sus códigos son de la cerrada (codificacion_absorber_otro.R).
  codif_absorber_codigos_del_otro(sid, source = source, draft = draft)
  marcadas_set <- codif_get(sid, "marcadas", source = source) %||% list()
  # Las columnas de opción de una múltiple y las notas no son preguntas que
  # codificar, aunque el formulario derivado de un repeat las declare `text`.
  padres <- vapply(rows, function(r) as.character(r$parent %||% "")[1], character(1))
  no_preguntas <- unique(c(
    codif_columnas_de_opcion(inst, unique(c(padres, text_rows$name))),
    .codif_nombres_de_notas(inst), .codif_nombres_de_notas(inst_secciones),
    .codif_nombres_de_notas(.codif_inst_de_su_encuesta(sid, source))
  ))
  a_listar <- which(!padres %in% no_preguntas)
  text_rows <- text_rows[!(text_rows$name %in% no_preguntas), , drop = FALSE]
  labels_changed <- FALSE
  preguntas <- lapply(a_listar, function(.row_idx) {
    r <- rows[[.row_idx]]
    tipo <- as.character(r$tipo %||% "")
    modo_so <- as.character(r$modo_so %||% "")
    parent <- as.character(r$parent %||% "")
    parent_label <- .codif_var_label(inst, parent, as.character(r$parent_label %||% ""))
    if (nzchar(parent_label) && !identical(parent_label, as.character(r$parent_label %||% ""))) {
      rows[[.row_idx]][["parent_label"]] <<- parent_label
      labels_changed <<- TRUE
    }
    use_flag <- isTRUE(r$use)
    stats <- .pregunta_stats(r, data_df)
    subtipo <- if (tipo == "select_one") {
      if (modo_so == "padre") "select_one_padre"
      else if (modo_so == "hijo") "select_one_hijo"
      else "select_one_sin_modo"
    } else tipo
    recoded <- codif_get(sid, "respuestas_recod", source = source)[[parent]] %||% list()
    # La regla vive en codificacion_decisiones.R: `/aplicar` la necesita
    # igual y recalcularla allá crearía una segunda taxonomía (ADR 0078).
    mat <- .codif_material_de_pregunta(r, data_df, stats, length(recoded),
                                       en_otro = .codif_textos_en_otro_todos(sid, source = source)[[parent]])
    n_cod <- mat$n_codificadas
    status <- .codif_status_de_pregunta(
      tipo = tipo, modo_so = modo_so, use_flag = use_flag,
      n_respuestas = mat$n_respuestas, n_unicas = mat$n_unicas,
      n_codificadas = n_cod
    )

    # XLSForm metadata (section + q_order)
    sec_row <- section_info[!is.na(section_info$name) & section_info$name == parent, , drop = FALSE]
    section <- if (nrow(sec_row) > 0L) as.character(sec_row$section[1]) else ""
    section_label <- if (nrow(sec_row) > 0L) as.character(sec_row$section_label[1]) else ""
    q_order_raw <- if (nrow(sec_row) > 0L) sec_row$q_order[1] else NA_integer_
    if (length(q_order_raw) == 0L || is.na(q_order_raw)) {
      q_order_raw <- tryCatch(as.integer(r$q_order %||% NA), error = function(e) NA_integer_)
    }
    if (length(q_order_raw) == 0L || is.na(q_order_raw)) q_order_raw <- NA_integer_
    if (is.na(section)) section <- ""
    if (is.na(section_label)) section_label <- ""

    # Candidatos de texto solo para SO/SM que no tienen text_col aún asignado
    text_col_current <- as.character(r$text_col %||% "")
    candidatos <- if (tipo %in% c("select_one", "select_multiple") && !nzchar(text_col_current)) {
      .candidatos_texto_for(parent, data_df, section_info, text_rows)
    } else list()

    # Pareja committeada: si text_col no está vacío, hay emparejamiento
    pareja <- if (nzchar(text_col_current)) {
      list(
        child_col = text_col_current,
        modo_so = modo_so,
        dummy_col = if (tipo == "select_multiple") {
          .codif_sm_dummy_efectiva(r$other_dummy_col, parent, data_df)
        } else as.character(r$other_dummy_col %||% ""),
        # Enlace de "Otro" corregido o dudoso, hasta que el analista elija (codificacion_opcion_otro.R).
        aviso_otro = if (tipo == "select_multiple") r$other_dummy_aviso else NULL
      )
    } else NULL

    # Opciones enriquecidas para SM: permiten a la UI mostrar un selector
    # con codigo + label de cada opcion del instrumento, asi el analista
    # elige "Otros" por semantica y no por nombre de columna cryptico.
    opciones_sm <- if (tipo == "select_multiple") {
      list_norm_r <- as.character(r$list_norm %||% "")
      .opciones_sm(parent, list_norm_r, inst, data_df)
    } else list()
    # A4: una de opción única también dice si tiene un "Otro" por el rótulo de sus opciones.
    opciones_so <- if (tipo == "select_one") .codif_opciones_so(as.character(r$list_norm %||% ""), inst) else list()

    salida <- list(
      parent = parent,
      parent_label = parent_label,
      tipo = tipo,
      subtipo = subtipo,
      modo_so = modo_so,
      text_col = text_col_current,
      parent_col = as.character(r$parent_col %||% ""),
      list_norm = as.character(r$list_norm %||% ""),
      col_efectiva = stats$col,
      n_respuestas = stats$n_respuestas,
      n_unicas = stats$n_unicas,
      n_codificadas = as.integer(n_cod),
      status = status,
      habilitada = use_flag,
      # I() preserva el vector aunque tenga longitud 1 — sin esto,
      # jsonlite serializa un solo elemento como string en vez de
      # array y el frontend crashea con `preview.slice(...).map`.
      preview = I(as.character(stats$preview %||% character(0))),
      section = section,
      section_label = section_label,
      q_order = if (is.na(q_order_raw)) NA_integer_ else as.integer(q_order_raw),
      candidatos_texto = candidatos,
      pareja = pareja,
      opciones_sm = opciones_sm,
      opciones_so = opciones_so,
      # 'marcada': ¿la pregunta entra en el flujo de codificación?
      # - Auto TRUE e inmutable si tiene pareja committeada.
      # - Auto FALSE para adoptadas (su padre las codifica) y para SO
      #   aún sin modo.
      # - Toggle explícito (codif_marcadas) para integer, SO-padre sin
      #   hija, SM sin hija, y text-solitaria/huerfana.
      marcada = !is.null(pareja) || isTRUE(marcadas_set[[parent]]),
      marcada_auto = !is.null(pareja)
    )
    # ADR 0078: el vocabulario de decisiones se deriva del `status` que ya
    # se calculó arriba, no en paralelo.
    salida$no_categorizar <- no_cat_todas[[parent]]
    salida$decision <- .codif_decision_de_pregunta(
      status = status, marcada = salida$marcada,
      no_categorizar = salida$no_categorizar
    )
    salida
  })
  if (isTRUE(labels_changed)) {
    draft$rows <- rows
    draft$updated_at <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    codif_set(sid, "familias_draft", draft, source = source)
  }
  list(
    ok = TRUE,
    preguntas = preguntas,
    # ADR 0078, punto 4: el estado se comunica como número accionable.
    resumen_decisiones = .codif_resumen_decisiones(preguntas)
  )
}

#' Columnas `<múltiple>/<código>` (o `<múltiple>.<código>`) de las preguntas de
#' opción múltiple de un formulario. Son las columnas de cada opción, no preguntas
#' abiertas, aunque un formulario derivado las haya declarado `text`.
#'
#' Sin `columnas`, revisa los nombres del propio survey.
#' @keywords internal
codif_columnas_de_opcion <- function(inst, columnas = NULL) {
  survey <- (inst %||% list())$survey
  choices <- (inst %||% list())$choices
  if (!is.data.frame(survey) || !nrow(survey) || !is.data.frame(choices) ||
      !all(c("list_name", "name") %in% names(choices))) {
    return(character(0))
  }
  candidatas <- as.character(columnas %||% .dn_survey_names(survey))
  candidatas <- candidatas[!is.na(candidatas) & nzchar(candidatas)]
  es_multiple <- .dn_survey_type_base(survey) == "select_multiple"
  listas <- .dn_survey_list_names(survey)[es_multiple]
  madres <- .dn_survey_names(survey)[es_multiple]
  out <- character(0)
  for (k in seq_along(madres)) {
    if (is.na(listas[k]) || !nzchar(madres[k])) next
    # Con "/" es siempre una columna de opción (un nombre del XLSForm no lo
    # admite), aunque la opción no esté en la lista; con "." solo si lo está.
    codigos <- as.character(choices$name[as.character(choices$list_name) == listas[k]])
    con_barra <- candidatas[startsWith(candidatas, paste0(madres[k], "/"))]
    out <- c(out, con_barra, intersect(candidatas, paste0(madres[k], ".", codigos)))
  }
  unique(out)
}

#' Preguntas del formulario que no reciben respuesta (notas).
#' @keywords internal
.codif_nombres_de_notas <- function(inst) {
  survey <- (inst %||% list())$survey
  if (!is.data.frame(survey) || !nrow(survey)) return(character(0))
  .dn_survey_names(survey)[.dn_survey_type_base(survey) == "note"]
}

#' Formulario de la encuesta de una tabla dependiente; NULL si `source` es una
#' base principal o no se puede leer.
#' @keywords internal
.codif_inst_de_su_encuesta <- function(sid, source = NULL) {
  src <- as.character(source %||% codif_source_active(sid))[1]
  encuesta <- tryCatch(as.character(estudio_encuesta_de(sid, src) %||% "")[1], error = function(e) "")
  if (is.na(encuesta) || !nzchar(encuesta) || identical(encuesta, src)) return(NULL)
  tryCatch(codif_inst_cached(sid, encuesta), error = function(e) NULL)
}
