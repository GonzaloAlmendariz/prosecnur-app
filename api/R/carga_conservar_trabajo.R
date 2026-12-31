# Carga: reemplazar archivos o definir el universo conserva el trabajo de Validación
# =============================================================================
# Cambiar el formulario, las respuestas o el universo de una base invalida lo calculado (auditoría, base cerrada), pero
# no lo que decidió una persona: reglas propias, variables excluidas y decisiones de limpieza. Todas las vías que
# reemplazan una base ya creada (archivo, Kobo, SurveyMonkey, Monitoreo, formulario del editor y universo) pasan por
# `carga_con_trabajo_conservado()`.
#
# Qué pasa con cada decisión:
#   - respuestas nuevas: la regla que ya usa "Nueva versión" (`carga_actualizar_destino_decisiones()`);
#   - las mismas respuestas con otro universo: la decisión sigue a sus casos. Los que se identifican por número de fila
#     se vuelven a numerar, porque la fila cambia al retirar registros. Los casos que quedan fuera se guardan aparte y
#     vuelven si el universo los incluye otra vez;
#   - otro formulario: vuelven al auditar, si su regla y su variable siguen existiendo (`limpieza_preservadas`). Las de
#     una regla propia no dependen del formulario y siguen en la lista.

.CCT_FUERA <- "limpieza_fuera_del_universo"

#' Archivo recibido del que sale la base y qué filas suyas forman la base.
#' @return list(fid, filas); `filas` es NULL si la base tiene todas.
#' @keywords internal
.cct_origen <- function(s, nombre) {
  meta <- s$estudio$bases[[nombre]]
  uf <- meta$universe_filter %||% list()
  fuente <- .cuf_scalar(uf$source_data_file_id)
  if (!isTRUE(uf$enabled) || !nzchar(fuente)) {
    return(list(fid = calc_str(.estudio_base_recibida_fid(s, meta, "data"), ""), filas = NULL))
  }
  list(fid = fuente, filas = tryCatch(.cct_filas_del_universo(s, nombre), error = function(e) {
    message("[carga] no se pudo leer el universo anterior de la base: ", conditionMessage(e))
    integer(0)
  }))
}

.cct_filas_del_universo <- function(s, nombre) {
  madre <- nombre
  while (nzchar(.cuf_scalar(s$estudio$bases[[madre]]$parent_base))) madre <- s$estudio$bases[[madre]]$parent_base
  cfg <- normalize_carga_universe_filter(s$estudio$bases[[madre]]$universe_filter)
  .cuf_prepare_tree(s, madre, cfg)[[nombre]]$filas
}

# Cambia los ids por número de fila de una decisión con `traducir` (fila o NA) y separa los que salen.
.cct_mover_ids <- function(ids, traducir, sigue) {
  ids <- as.character(unlist(ids %||% list(), use.names = FALSE))
  por_fila <- grepl("::(row|idx)::[0-9]+$", ids)
  nuevos <- ids
  if (any(por_fila)) {
    n <- traducir(as.integer(sub(".*::", "", ids[por_fila])), grepl("::idx::", ids[por_fila]))
    nuevos[por_fila] <- ifelse(is.na(n), NA_character_, paste0(sub("[0-9]+$", "", ids[por_fila]), n))
  }
  if (any(!por_fila)) nuevos[!por_fila] <- ifelse(ids[!por_fila] %in% sigue(), ids[!por_fila], NA_character_)
  list(quedan = nuevos[!is.na(nuevos)], salen = ids[is.na(nuevos)])
}

.cct_con_ids <- function(d, explicitos, resueltos) {
  if (length(d[["target_case_ids", exact = TRUE]])) d$target_case_ids <- as.list(explicitos)
  if (!is.null(d$target_case_ids_resueltos)) d$target_case_ids_resueltos <- as.list(resueltos)
  d
}

#' Decisiones de la base al cambiar el universo sobre las mismas respuestas.
#'
#' `antes` y `despues` son las filas del archivo recibido que forman la base (NULL si son todas), `fuera` lo guardado de
#' un universo anterior (numerado por el archivo recibido) y `recibida` las respuestas recibidas.
#' @return list(quedan, fuera, n_salen): `n_salen` cuenta las decisiones sin ningún caso en el universo nuevo.
#' @keywords internal
.cct_decisiones_en_universo <- function(draft, fuera, antes, despues, recibida) {
  n <- nrow(recibida)
  antes <- antes %||% seq_len(n)
  despues <- despues %||% seq_len(n)
  # Con un `_index` propio del archivo, el id no depende de la fila.
  indice <- if ("_index" %in% names(recibida)) suppressWarnings(as.integer(recibida[["_index"]])) else NULL
  a_origen <- function(num, es_idx) ifelse(es_idx & !is.null(indice), num, antes[num])
  a_base <- function(num, es_idx) {
    fila <- if (is.null(indice)) num else ifelse(es_idx, match(num, indice), num)
    ifelse(fila %in% despues, if (is.null(indice)) match(fila, despues) else ifelse(es_idx, num, match(fila, despues)), NA)
  }
  tiene <- function(d) .limpieza_decision_tiene_casos(d)
  todos <- function(d) function() c(.limpieza_ids_explicitos(d),
                                    as.character(unlist(d$target_case_ids_resueltos %||% list(), use.names = FALSE)))
  sin_marca <- function(d) .limpieza_ids_por_marca(recibida[despues, , drop = FALSE], "principal", d$identificacion_casos)

  # 1. Todo numerado por el archivo recibido, con lo que un universo anterior dejó fuera.
  origen <- lapply(Filter(tiene, draft), function(d) .cct_con_ids(
    d, .cct_mover_ids(d[["target_case_ids", exact = TRUE]], a_origen, todos(d))$quedan,
    .cct_mover_ids(d$target_case_ids_resueltos, a_origen, todos(d))$quedan))
  id_de <- function(d) calc_str(d$id, "")
  for (f in fuera %||% list()) {
    k <- match(id_de(f), vapply(origen, id_de, ""))
    if (is.na(k)) { origen[[length(origen) + 1L]] <- f; next }
    origen[[k]] <- .cct_con_ids(origen[[k]], unique(c(.limpieza_ids_explicitos(origen[[k]]), .limpieza_ids_explicitos(f))),
      unique(c(as.character(unlist(origen[[k]]$target_case_ids_resueltos)), as.character(unlist(f$target_case_ids_resueltos)))))
  }
  # 2. De ahí al universo nuevo.
  quedan <- list(); salen <- list(); n_salen <- 0L
  for (d in origen) {
    sigue <- function() sin_marca(d)$ids
    e <- .cct_mover_ids(d[["target_case_ids", exact = TRUE]], a_base, sigue)
    r <- .cct_mover_ids(d$target_case_ids_resueltos, a_base, sigue)
    if (length(e$salen) || length(r$salen)) salen[[length(salen) + 1L]] <- .cct_con_ids(d, e$salen, r$salen)
    if (length(e$quedan) || length(r$quedan)) quedan[[id_de(d)]] <- .cct_con_ids(d, e$quedan, r$quedan)
    else n_salen <- n_salen + 1L
  }
  # Las que siguen a la regla entera no guardan casos. El orden de la lista se conserva.
  en_orden <- lapply(draft %||% list(), function(d) if (tiene(d)) quedan[[id_de(d)]] else d)
  vuelven <- quedan[setdiff(names(quedan), vapply(draft %||% list(), id_de, ""))]
  list(quedan = c(Filter(Negate(is.null), en_orden), unname(vuelven)), fuera = salen, n_salen = n_salen)
}

.cct_reglas_propias <- function(scope) {
  vapply(scope$reglas_custom %||% list(), function(r) calc_str(r$id, ""), character(1))
}

# Lo que queda en Validación después de cambiar los archivos de la base.
.cct_plan <- function(scope, origen0, origen1, cambia_formulario, leer) {
  draft <- scope$limpieza_draft %||% list()
  fuera0 <- scope[[.CCT_FUERA]] %||% list()
  out <- list(draft = draft, preservadas = scope$limpieza_preservadas %||% list(), fuera = NULL, retiradas = 0L)
  if (identical(origen0$fid, origen1$fid)) {
    if (!identical(origen0$filas, origen1$filas)) {
      previas <- if (identical(calc_str(fuera0$fid, ""), origen1$fid)) fuera0$decisiones else list()
      r <- .cct_decisiones_en_universo(draft, previas, origen0$filas, origen1$filas, leer(origen1$fid))
      out$draft <- r$quedan
      out$retiradas <- r$n_salen
      if (length(r$fuera)) out$fuera <- list(fid = origen1$fid, decisiones = r$fuera)
    } else {
      out$fuera <- scope[[.CCT_FUERA]]
    }
  } else if (length(draft)) {
    destinos <- carga_actualizar_destino_decisiones(draft, leer(origen1$fid), scope)
    ok <- vapply(destinos, function(x) identical(x$destino, "conserva"), NA)
    out$draft <- unname(draft[ok])
    out$retiradas <- sum(!ok)
  }
  if (isTRUE(cambia_formulario) && length(out$draft)) {
    de_regla_propia <- vapply(out$draft, function(d) calc_str(d$source_id, "") %in% .cct_reglas_propias(scope), NA)
    ids <- vapply(out$draft, function(d) calc_str(d$id, ""), "")
    previas <- Filter(function(d) !(calc_str(d$id, "") %in% ids), out$preservadas)
    out$preservadas <- c(previas, unname(out$draft[!de_regla_propia]))
    out$draft <- unname(out$draft[de_regla_propia])
  }
  out
}

.cct_resumen <- function(scope, plan) {
  list(reglas_propias = length(scope$reglas_custom %||% list()),
       decisiones = length(scope$limpieza_draft %||% list()),
       decisiones_en_lista = length(plan$draft),
       decisiones_al_auditar = length(plan$preservadas),
       decisiones_retiradas = as.integer(plan$retiradas))
}

.cct_lector <- function(sid) function(fid) .cuf_file_df(session_get(sid), fid)$data

#' Reemplaza los archivos de una base ya creada sin perder el trabajo de Validación.
#'
#' `accion` hace el reemplazo. Si falla, la sesión queda como la deje `accion` y nada se toca aquí.
#' @return lo que devuelva `accion`, con el atributo `trabajo` (NULL si no había trabajo que conservar).
#' @keywords internal
carga_con_trabajo_conservado <- function(sid, nombre, accion) {
  s0 <- session_get(sid)
  meta0 <- (s0$estudio %||% list())$bases[[nombre]]
  if (is.null(meta0)) return(accion())
  scope <- meta0$validacion %||% list()
  claves <- c("reglas_custom", "variables_excluidas", "limpieza_draft", "limpieza_preservadas", .CCT_FUERA)
  if (!any(vapply(claves, function(k) length(scope[[k]]) > 0L, NA))) return(accion())
  origen0 <- .cct_origen(s0, nombre)
  formulario0 <- .estudio_base_recibida_fid(s0, meta0, "xlsform")

  out <- accion()
  s1 <- session_get(sid)
  meta1 <- s1$estudio$bases[[nombre]]
  if (is.null(meta1)) return(out)
  formulario1 <- .estudio_base_recibida_fid(s1, meta1, "xlsform")
  cambia <- !identical(as.character(formulario0), as.character(formulario1))
  plan <- .cct_plan(scope, origen0, .cct_origen(s1, nombre), cambia, .cct_lector(sid))
  poner <- function(clave, valor) validacion_scope_set(sid, nombre, clave, valor)
  excluidas <- scope$variables_excluidas %||% character(0)
  if (cambia && length(excluidas)) {
    excluidas <- intersect(excluidas, .limpieza_variables_del_instrumento(sid, nombre) %||% excluidas)
  }
  poner("reglas_custom", scope$reglas_custom %||% list())
  poner("variables_excluidas", excluidas)
  poner("limpieza_draft", plan$draft)
  poner("limpieza_preservadas", plan$preservadas)
  poner(.CCT_FUERA, plan$fuera)
  trabajo <- .cct_resumen(scope, plan)
  if (is.null(out)) return(invisible(structure(list(), trabajo = trabajo)))
  attr(out, "trabajo") <- trabajo
  out
}

#' `estudio_replace_base_files()` conservando el trabajo de Validación de la base.
#' @keywords internal
estudio_reemplazar_conservando <- function(sid, nombre, ...) {
  carga_con_trabajo_conservado(sid, nombre, function() estudio_replace_base_files(sid, nombre, ...))
}

#' Qué se conserva de Validación si el universo de la base pasa a ser `filas` del archivo `fid`. No escribe.
#' @return NULL si la base no tiene reglas propias, decisiones, base cerrada ni codificación aplicada.
#' @keywords internal
carga_universo_efecto_en_trabajo <- function(s, nombre, fid, filas) {
  meta <- s$estudio$bases[[nombre]]
  scope <- meta$validacion %||% list()
  cerrada <- isTRUE((meta$limpieza %||% list())$enabled)
  codificada <- isTRUE(((s$codif_por_base %||% list())[[nombre]] %||% list())$aplicado)
  if (!length(scope$reglas_custom) && !length(scope$limpieza_draft) && !cerrada && !codificada) return(NULL)
  plan <- .cct_plan(scope, .cct_origen(s, nombre), list(fid = fid, filas = filas), FALSE,
                    function(f) .cuf_file_df(s, f)$data)
  c(.cct_resumen(scope, plan), list(base_cerrada = cerrada, codificacion_aplicada = codificada))
}

#' Respuesta de Carga sin los campos que no aplican.
#'
#' El serializador escribe un NULL como `{}`, que la interfaz lee como un valor presente: sin nada pendiente avisaba
#' que el formulario no se había aplicado.
#' @keywords internal
.carga_sin_campos_nulos <- function(x) x[!vapply(x, is.null, logical(1))]

#' Formulario y respuestas con los que se arma la base única al llegar un archivo nuevo.
#'
#' `ultimo_formulario` y `ultimas_respuestas` son las últimas subidas de cada tipo. Sin base creada rigen ellas. Con la
#' base creada, el archivo que no llegó es el recibido de la base; un formulario que no se pudo aplicar
#' (`carga_formulario_pendiente`) rige en cuanto llegan sus respuestas.
#' @keywords internal
carga_par_de_la_base <- function(s, ultimo_formulario, ultimas_respuestas, llega) {
  par <- list(formulario = ultimo_formulario, respuestas = ultimas_respuestas)
  base <- (s$estudio %||% list())$bases$default
  if (identical(llega, "ambos")) return(par)
  if (is.null(base)) {
    subidas <- s$files[[calc_str((s$data_raw_meta %||% list())$file_id, "")]]
    if (identical(llega, "formulario") && !is.null(subidas)) par$respuestas <- subidas
    return(par)
  }
  if (identical(llega, "formulario")) {
    recibidas <- s$files[[.cuf_source_fid(base, s = s)]]
    if (!is.null(recibidas)) par$respuestas <- recibidas
  } else if (is.null(s$carga_formulario_pendiente)) {
    recibido <- s$files[[.cuf_received_fid(s, base, "xlsform")]]
    if (!is.null(recibido)) par$formulario <- recibido
  }
  par
}
