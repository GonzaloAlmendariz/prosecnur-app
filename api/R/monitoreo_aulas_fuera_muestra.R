# monitoreo_aulas_fuera_muestra.R — las aulas que Material agregó fuera de la muestra.
#
# Llegan en la entrega de Material con `sample_role = "fuera_de_muestra"`
# (collection_aulas_fuera_muestra.R). Monitoreo las guarda aparte, en
# `s$monitoreo_aulas_fuera_muestra`, y no en `monitoreo_aulas_plan`: así no entran
# a metas, brechas, cuotas ni al denominador del diseño. El tablero las lista en
# su propio bloque con sus respuestas, y esas respuestas dejan de contarse como
# huérfanas ("no corresponde a ningún curso-horario del plan"), porque sí tienen aula.

.MAFM_ROL <- "fuera_de_muestra"

.mafm_es_fuera <- function(fila) {
  is.list(fila) && identical(tolower(.monitoreo_scalar(fila$sample_role %||% fila$role, "")), .MAFM_ROL)
}

#' Parte las unidades de una entrega en las de la muestra y las de fuera.
#' @keywords internal
monitoreo_aulas_separar_fuera_de_muestra <- function(unidades) {
  unidades <- Filter(is.list, unidades %||% list())
  fuera <- vapply(unidades, .mafm_es_fuera, logical(1))
  list(muestra = unidades[!fuera], fuera = unidades[fuera])
}

# Las claves con que una respuesta se atribuye a un aula fuera de la muestra:
# el código que viaja en el QR y el id de la unidad, ya canónicos.
.mafm_claves_de <- function(fila) {
  ids <- vapply(c("operational_code", "classroom_id", "collection_unit_id"),
                function(k) .monitoreo_scalar(fila[[k]], ""), "")
  unique(.monitoreo_aulas_clave_colector(ids[nzchar(ids)]))
}

#' Claves canónicas de todas las aulas fuera de la muestra.
#' @keywords internal
.monitoreo_aulas_claves_fuera_de_muestra <- function(fuera) {
  unique(unlist(lapply(Filter(is.list, fuera %||% list()), .mafm_claves_de)))
}

#' El bloque del tablero: cada aula fuera de la muestra con sus respuestas.
#'
#' @param fuera filas guardadas en `s$monitoreo_aulas_fuera_muestra`.
#' @param response_classroom aula ya resuelta de cada respuesta.
#' @param valid_response máscara de respuestas válidas, alineada.
#' @return lista con `aulas`, `total`, `respuestas`, `respuestas_validas` y `frase`;
#'   `NULL` si no hay aulas fuera de la muestra.
#' @keywords internal
monitoreo_aulas_fuera_muestra_resumen <- function(fuera, response_classroom = character(0),
                                                  valid_response = logical(0)) {
  fuera <- Filter(is.list, fuera %||% list())
  if (!length(fuera)) return(NULL)
  claves_resp <- .monitoreo_aulas_clave_colector(response_classroom)
  validas <- if (length(valid_response) == length(claves_resp)) valid_response %in% TRUE else rep(TRUE, length(claves_resp))
  aulas <- lapply(fuera, function(f) {
    claves <- .mafm_claves_de(f)
    en_aula <- claves_resp %in% claves
    list(
      codigo = .monitoreo_scalar(f$operational_code %||% f$classroom_id, ""),
      curso = .monitoreo_scalar(f$course_name %||% f$label, ""),
      facultad = .monitoreo_scalar(f$faculty, ""),
      docente = .monitoreo_scalar(f$teacher, ""),
      horario = .monitoreo_scalar(f$schedule, ""),
      enlace = .monitoreo_scalar(f$link, ""),
      respuestas = as.integer(sum(en_aula)),
      respuestas_validas = as.integer(sum(en_aula & validas))
    )
  })
  n <- length(aulas)
  resp <- sum(vapply(aulas, function(a) a$respuestas_validas, integer(1)))
  list(
    total = as.integer(n),
    respuestas = as.integer(sum(vapply(aulas, function(a) a$respuestas, integer(1)))),
    respuestas_validas = as.integer(resp),
    aulas = aulas,
    frase = sprintf(
      "%d %s fuera de la muestra con %d %s %s. No cuentan en el avance ni en las metas del diseño.",
      n, if (n == 1L) "aula" else "aulas", resp,
      if (resp == 1L) "respuesta" else "respuestas",
      if (resp == 1L) "válida" else "válidas"
    )
  )
}

#' Las aulas fuera de la muestra de la sesión (las inyecta el tablero cacheado).
#' @keywords internal
.monitoreo_aulas_fuera_muestra_sesion <- function(sid) {
  if (!nzchar(sid %||% "")) return(list())
  s <- session_get(sid, required = FALSE)
  if (!is.list(s)) return(list())
  Filter(is.list, s[["monitoreo_aulas_fuera_muestra"]] %||% list())
}

# Marca del token de caché: agregar o quitar aulas fuera de la muestra cambia el tablero.
.mafm_marca <- function(fuera) {
  claves <- .monitoreo_aulas_claves_fuera_de_muestra(fuera)
  paste0("fuera:", length(fuera), ":", substr(digest::digest(sort(claves)), 1L, 12L))
}
