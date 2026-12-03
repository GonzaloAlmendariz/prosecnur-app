# =============================================================================
# explorador_tablas_dependientes.R: el explorador de Validación desde la encuesta (ADR 0157)
# =============================================================================
#
# Un grupo que se repite es una tabla de su encuesta, no otra base. Con la encuesta elegida, "Explorar" lista también
# las preguntas de sus tablas (en la sección del grupo, con el corte por servicio de la tabla) y una consulta sobre
# una de esas preguntas se resuelve en su tabla. Así la tabla deja de necesitar el selector de bases.

#' La base en la que se lee un pedido del explorador: la tabla del grupo si alguna variable pedida es suya y la base
#' elegida es su encuesta; si no, la base elegida.
#' @noRd
explorar_base_de_variables <- function(sid, base, vars) {
  base <- as.character(base %||% "")[1]
  if (is.na(base) || !nzchar(base)) base <- as.character(estudio_active_base(sid) %||% "")[1]
  if (!nzchar(base)) return(base)
  bases <- tryCatch(estudio_list_bases(sid), error = function(e) list())
  if (is.null(bases[[base]]) || estudio_es_tabla_dependiente(bases[[base]])) return(base)
  de_tablas <- tryCatch(codif_variables_de_tablas(sid, base), error = function(e) character(0))
  vars <- as.character(unlist(vars))
  hit <- vars[vars %in% names(de_tablas)]
  if (length(hit)) unname(de_tablas[[hit[1]]]) else base
}

#' Suma al inventario de la encuesta las secciones de sus tablas, cada variable marcada con `tabla`, y el corte por
#' servicio de la primera tabla que lo tenga (`repeat_context$tabla` dice de cuál es).
#' @noRd
explorar_inventario_con_tablas <- function(sid, base, payload, fuente = "raw") {
  bases <- tryCatch(estudio_list_bases(sid), error = function(e) list())
  if (is.null(bases[[base]]) || estudio_es_tabla_dependiente(bases[[base]])) return(payload)
  de_tablas <- tryCatch(codif_variables_de_tablas(sid, base), error = function(e) character(0))
  if (!length(de_tablas)) return(payload)
  # Las preguntas del grupo que la encuesta lista sin datos se quitan: se leen en su tabla.
  payload$secciones <- Filter(function(s) length(s$variables) > 0L, lapply(payload$secciones, function(s) {
    s$variables <- Filter(function(v) !(as.character(v$name %||% "") %in% names(de_tablas)), s$variables)
    s
  }))
  for (clave in unique(unname(de_tablas))) {
    resolved <- tryCatch(.resolve_explorar_data(sid, clave, fuente), error = function(e) NULL)
    if (is.null(resolved)) next
    inv <- .explorar_inventario(data = resolved$data, instrumento = resolved$instrumento)
    rep <- .explorar_repeat_for_base(sid = sid, base_name = clave, data = resolved$data,
                                     inst = resolved$instrumento, inventario = inv)
    secciones <- (rep %||% list())$secciones %||% inv$secciones
    suyas <- names(de_tablas)[de_tablas == clave]
    for (s in secciones) {
      s$variables <- lapply(Filter(function(v) as.character(v$name %||% "") %in% suyas, s$variables), function(v) {
        v$tabla <- clave
        v
      })
      if (length(s$variables)) payload$secciones[[length(payload$secciones) + 1L]] <- s
    }
    if (is.null(payload$repeat_context) && !is.null((rep %||% list())$repeat_context)) {
      payload$repeat_context <- rep$repeat_context
      payload$repeat_context$tabla <- clave
    }
  }
  payload$n_variables <- as.integer(sum(vapply(payload$secciones, function(s) length(s$variables), integer(1))))
  payload
}

#' Un cruce del explorador entre una pregunta de la encuesta y una de su grupo que se repite cambia la unidad (un
#' encuestado frente a varios registros): se rechaza con su causa, salvo que la tabla traiga la variable de la
#' encuesta copiada en cada registro.
#' @noRd
explorar_exigir_mismo_nivel <- function(sid, base, vars, data) {
  base_lectura <- explorar_base_de_variables(sid, base, vars)
  if (identical(base_lectura, as.character(base %||% "")[1])) return(invisible(TRUE))
  faltan <- setdiff(as.character(vars), names(data %||% list()))
  if (!length(faltan)) return(invisible(TRUE))
  de_tablas <- tryCatch(codif_variables_de_tablas(sid, base), error = function(e) character(0))
  del_grupo <- intersect(as.character(vars), names(de_tablas))
  stop_api(400, "E_EXPLORAR_CRUCE_ENTRE_NIVELES", sprintf(
    "No se cruza \u201c%s\u201d con \u201c%s\u201d: la primera se responde una vez por encuestado y la segunda una vez por registro de un grupo que se repite. Elige dos preguntas del mismo nivel.",
    faltan[1], del_grupo[1]
  ), list(encuesta = as.list(faltan), grupo = as.list(del_grupo)))
}

