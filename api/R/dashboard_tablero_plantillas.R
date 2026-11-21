# Plantillas del tablero (ADR 0151 §4; plan del Dashboard, etapa E1).
#
# Una plantilla devuelve un documento tablero/v1 válido y NO lo guarda: crear el
# tablero desde una plantilla es un acto del analista, que lo guarda con el PUT.
# El documento lleva la revisión vigente de la sesión, que es la que el PUT
# tiene que mandar como `expected_revision`.
#
#   blanco    una página vacía, sin filtros
#   panorama  una página "Panorama": la cifra de casos y de 3 a 5 barras de las
#             primeras preguntas de una opción con pocas opciones, más de 1 a 3
#             filtros de partida
#
# Panorama elige sus preguntas con `.tablero_fuente_resumen` (la misma fuente
# que ve el editor), por tipo, número de opciones del instrumento y casos de la
# base, en el orden del cuestionario. Nunca por rótulo. Solo usa medidas que el
# resolver ya calcula (`conteo` y `frecuencia`), sin filtros fijos.
#
# El título es el nombre del estudio (Ficha del estudio o, si no se declaró, el
# del proyecto); cada bloque lleva el enunciado de su pregunta como título.
#
# Los logos quedan vacíos: el de `dashboard_config` es una imagen embebida sin
# identificador de archivo, y `identidad.logos[].id` es un `file_id` de `files/`.

TABLERO_PLANTILLAS <- c("blanco", "panorama")

# Reglas de Panorama.
.TABLERO_PANORAMA_OPCIONES <- c(2L, 8L)    # opciones de una pregunta de barras o de un filtro
.TABLERO_PANORAMA_BARRAS <- c(3L, 5L)      # cuántas barras
.TABLERO_PANORAMA_FILTROS <- 3L            # filtros de partida, como máximo
.TABLERO_PANORAMA_BATERIA <- 3L            # desde cuántas preguntas seguidas con la misma lista es una escala

.tablero_plantilla_documento <- function(paginas, filtros = list(), minimo = TABLERO_MINIMO_DEFECTO) {
  doc <- .tablero_vacio()
  doc$cortes$variables <- filtros
  doc$minimo_casos <- minimo
  doc$paginas <- paginas
  .tablero_normalizar(doc)
}

.tablero_plantilla_blanco <- function() {
  .tablero_plantilla_documento(list(list(id = "pagina_1", nombre = "Página 1", bloques = list())))
}

# Bloque con sus contenedores libres como objetos vacíos explícitos ({}), para
# que el documento salga en forma canónica en una sola pasada de
# `.tablero_normalizar`.
.tablero_plantilla_bloque <- function(id, tipo, posicion, consulta, titulo = NA_character_) {
  vacio <- .tablero_objeto_vacio()
  aspecto <- if (is.na(titulo) || !nzchar(titulo)) vacio else list(titulo = titulo)
  list(id = id, tipo = tipo, posicion = posicion, consulta = consulta,
       aspecto = aspecto, interaccion = vacio, animacion = vacio)
}

#' Enunciado de una pregunta tal como viene del instrumento (el recorte lo hace la
#' app), o NA si no tiene: nunca su nombre de columna. Lo usan la plantilla y el
#' índice del paquete.
#' @keywords internal
.tablero_enunciado <- function(fuente, var) {
  sv <- fuente$survey
  i <- match(var, as.character(sv$name))
  if (is.na(i) || is.null(sv$label)) return(NA_character_)
  as.character(sv$label[[i]])
}

# Categorías de la base con casos (peso > 0) de una variable del resumen.
.tablero_panorama_con_casos <- function(v) Filter(function(c) c$n > 0L, v$categorias)

# Pregunta de una opción con 2 a 8 opciones en el instrumento y al menos dos
# categorías con casos (una barra con una sola categoría no muestra nada).
.tablero_panorama_sirve_barras <- function(v) {
  k <- length(v$opciones)
  identical(v$tipo, "unica") && k >= .TABLERO_PANORAMA_OPCIONES[[1]] && k <= .TABLERO_PANORAMA_OPCIONES[[2]] &&
    length(.tablero_panorama_con_casos(v)) >= 2L
}

# Filtro de partida: sirve como corte, no es parte de una batería de tres o más
# preguntas con la misma lista (así se ven las escalas; regla estructural, sin
# rótulos), tiene de 2 a 8 categorías con casos, cada una con al menos
# `suprimir` casos y al menos dos con base suficiente.
.tablero_panorama_sirve_filtro <- function(v, minimo) {
  cats <- .tablero_panorama_con_casos(v)
  n <- vapply(cats, `[[`, integer(1), "n")
  isTRUE(v$sirve_como_corte) && (v$bateria %||% 1L) < .TABLERO_PANORAMA_BATERIA && length(cats) >= .TABLERO_PANORAMA_OPCIONES[[1]] &&
    length(cats) <= .TABLERO_PANORAMA_OPCIONES[[2]] && all(n >= minimo$suprimir) &&
    sum(n >= minimo$insuficiente) >= 2L
}

#' Panorama calculado desde la fuente
#'
#' @param fuente Salida de `.tablero_fuente()`.
#' @return `list(documento, avisos)`. El documento va en la revisión 0.
#' @keywords internal
.tablero_plantilla_panorama <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO) {
  variables <- .tablero_fuente_resumen(fuente, minimo)$variables
  filtros <- character(0)
  for (v in variables) {
    if (length(filtros) >= .TABLERO_PANORAMA_FILTROS) break
    if (.tablero_panorama_sirve_filtro(v, minimo)) filtros <- c(filtros, v$variable)
  }
  barras <- character(0)
  for (v in variables) {
    if (length(barras) >= .TABLERO_PANORAMA_BARRAS[[2]]) break
    if (!v$variable %in% filtros && .tablero_panorama_sirve_barras(v)) barras <- c(barras, v$variable)
  }

  # Rejilla de 12 columnas: la cifra arriba; las barras de a dos por fila.
  bloques <- list(.tablero_plantilla_bloque("casos", "cifra",
                                            list(col = 0L, fila = 0L, ancho = 4L, alto = 2L),
                                            list(medida = "conteo", variables = list()), titulo = "Casos"))
  for (i in seq_along(barras)) {
    k <- i - 1L
    bloques[[length(bloques) + 1L]] <- .tablero_plantilla_bloque(
      sprintf("barras_%d", i), "barras",
      list(col = (k %% 2L) * 6L, fila = 2L + (k %/% 2L) * 4L, ancho = 6L, alto = 4L),
      list(medida = "frecuencia", variables = list(barras[[i]])),
      titulo = .tablero_enunciado(fuente, barras[[i]]))
  }

  avisos <- list()
  if (!length(barras)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "sin_barras",
      mensaje = "Ninguna pregunta de una opción tiene de 2 a 8 opciones con casos: el Panorama solo trae la cifra de casos.")
  } else if (length(barras) < .TABLERO_PANORAMA_BARRAS[[1]]) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "pocas_barras",
      mensaje = sprintf("Solo %s de una opción tiene de 2 a 8 opciones con casos.",
                        if (length(barras) == 1L) "1 pregunta" else sprintf("%d preguntas", length(barras))))
  }
  if (!length(filtros)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "sin_filtros",
      mensaje = sprintf("Ninguna pregunta de una opción sirve como filtro de partida: hace falta de 2 a 8 categorías con al menos %d casos en cada una.",
                        minimo$suprimir))
  }
  list(documento = .tablero_plantilla_documento(
         list(list(id = "panorama", nombre = "Panorama", bloques = bloques)), as.list(filtros), minimo),
       avisos = avisos)
}

#' Documento de una plantilla, sin guardarlo
#'
#' @param clave Una de `TABLERO_PLANTILLAS`.
#' @return `list(documento, avisos)`; el documento lleva la revisión vigente.
#' @keywords internal
.tablero_plantilla <- function(sid, clave) {
  if (!(is.character(clave) && length(clave) == 1L && !is.na(clave) && clave %in% TABLERO_PLANTILLAS)) {
    stop_api(400, "E_TABLERO_PLANTILLA",
             sprintf("La plantilla '%s' no existe.", if (is.character(clave) && length(clave) == 1L) clave else ""),
             details = list(clave = if (is.character(clave)) clave[1] else NA_character_,
                            admitidas = as.list(TABLERO_PLANTILLAS)))
  }
  vigente <- .tablero_leer(session_get(sid))
  out <- if (identical(clave, "blanco")) {
    list(documento = .tablero_plantilla_blanco(), avisos = list())
  } else {
    .tablero_plantilla_panorama(.tablero_fuente(sid), vigente$minimo_casos)
  }
  out$documento$revision <- vigente$revision
  # Título: el nombre del estudio de la Ficha o, si no se declaró, el del
  # proyecto (`.limpieza_estudio_nombre`); si tampoco hay, vacío.
  out$documento$identidad$titulo <- .tablero_texto(.limpieza_estudio_nombre(session_get(sid)) %||% "", 200L)
  out$documento$identidad$subtitulo <- ""
  out
}
