# =============================================================================
# Lectura de la cifra de un indicador (ADR 0153 §1), etapa F1.3
# =============================================================================
#
# La lectura se declara en el indicador y la hereda cada cifra publicada:
#   - semáforo en tres bandas: `cortes` (dos números, de menor a mayor) y
#     `sentido` ("mayor_mejor", "menor_mejor" o "neutro"); da el nivel
#     ("bajo", "medio", "alto") y su tono ("malo", "regular", "bueno" o
#     "neutro");
#   - semáforo en degradado continuo: `min` y `max`; da la posición entre 0 y 1
#     (orientada por el sentido: 1 es lo mejor);
#   - meta con línea de base: `meta` y `linea_base`; da el avance (0 en la
#     línea de base, 1 en la meta; puede salir de ese rango) y si se alcanzó.
# Sin lectura declarada, NULL. Solo se lee una cifra publicada (estado "ok").

INDICADORES_SENTIDOS <- c("mayor_mejor", "menor_mejor", "neutro")

.indicadores_lectura_invalida <- function(mensaje) {
  stop_api(422, "E_INDICADORES_RESUMEN", mensaje, details = list(campo = "lectura"))
}

.indicadores_lectura_num <- function(x, campo) {
  v <- if (is.numeric(x) && length(x) == 1L && is.finite(x)) as.numeric(x) else NA_real_
  if (is.na(v)) .indicadores_lectura_invalida(sprintf("La lectura necesita '%s' como número.", campo))
  v
}

#' Lectura de un valor según la declaración del indicador
#' @param valor cifra del grupo, en la unidad del indicador.
#' @param lectura `indicador$lectura` (NULL si no declara).
#' @return NULL o una lista con `tipo` y lo que corresponda.
#' @keywords internal
indicadores_lectura <- function(valor, lectura) {
  if (is.null(lectura) || !length(lectura) || is.null(valor) || !is.finite(valor)) return(NULL)
  tipo <- .origen_externo_chr(lectura$tipo)
  sentido <- .origen_externo_chr(lectura$sentido %||% "mayor_mejor")
  if (!sentido %in% INDICADORES_SENTIDOS) {
    .indicadores_lectura_invalida(sprintf("El sentido \"%s\" no existe: usa %s.", sentido,
                                          paste(INDICADORES_SENTIDOS, collapse = ", ")))
  }
  if (identical(tipo, "semaforo") && identical(.origen_externo_chr(lectura$modo %||% "bandas"), "bandas")) {
    cortes <- vapply(unlist(lectura$cortes %||% list(), recursive = FALSE), function(x) .indicadores_lectura_num(x, "cortes"), numeric(1))
    if (length(cortes) != 2L || cortes[[1]] >= cortes[[2]]) {
      .indicadores_lectura_invalida("El semáforo en bandas necesita dos cortes, el menor primero.")
    }
    nivel <- if (valor < cortes[[1]]) "bajo" else if (valor < cortes[[2]]) "medio" else "alto"
    tono <- switch(sentido,
      neutro = "neutro",
      mayor_mejor = c(bajo = "malo", medio = "regular", alto = "bueno")[[nivel]],
      menor_mejor = c(bajo = "bueno", medio = "regular", alto = "malo")[[nivel]])
    return(list(tipo = "semaforo", modo = "bandas", nivel = nivel, tono = tono))
  }
  if (identical(tipo, "semaforo") && identical(.origen_externo_chr(lectura$modo), "degradado")) {
    lo <- .indicadores_lectura_num(lectura$min, "min")
    hi <- .indicadores_lectura_num(lectura$max, "max")
    if (lo >= hi) .indicadores_lectura_invalida("El degradado necesita min menor que max.")
    pos <- min(1, max(0, (valor - lo) / (hi - lo)))
    if (identical(sentido, "menor_mejor")) pos <- 1 - pos
    return(list(tipo = "semaforo", modo = "degradado", posicion = pos,
                tono = if (identical(sentido, "neutro")) "neutro" else NULL))
  }
  if (identical(tipo, "meta")) {
    meta <- .indicadores_lectura_num(lectura$meta, "meta")
    base <- .indicadores_lectura_num(lectura$linea_base, "linea_base")
    if (meta == base) .indicadores_lectura_invalida("La meta no puede ser igual a la línea de base.")
    avance <- (valor - base) / (meta - base)
    return(list(tipo = "meta", meta = meta, linea_base = base, avance = avance, alcanzada = avance >= 1))
  }
  .indicadores_lectura_invalida(sprintf("La lectura \"%s\" no existe: usa semaforo (bandas o degradado) o meta.", tipo))
}
