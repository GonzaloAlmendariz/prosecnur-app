# =============================================================================
# Distribución del valor por caso (ADR 0153 §2 y §4), F2.2
# =============================================================================
#
# El histograma y los terciles del constructor de indicadores. Se calcula sobre
# los casos con valor de toda la base (nivel personas), no sobre un grupo: los
# tramos que salen de la distribución se calculan sobre la base del estudio y se
# guardan como cortes fijos (ADR 0153 §2).
#
# De qué valor:
#   - un indicador con valor numérico por caso (promedio, puntaje, suma,
#     compuesto, fórmula, razón promedio por caso): su valor por caso, con las
#     mismas reglas de la cifra (`.indicadores_resumen_preparar`: cobertura,
#     códigos especiales, condición de base y peso);
#   - una clasificación: la fuente de sus tramos (`caso$fuente`), que es lo que
#     los terciles cortan;
#   - porcentaje, neto y razón total sobre total no tienen una distribución que
#     cortar: estado "no_aplica" con su causa.
#
# Peso: el del estudio (`.peso_vec`), la misma regla que la cifra. Un caso con
# peso 0 no tiene valor. Cada barra publica dos números:
#   - `n`: casos con valor en la barra, SIN PONDERAR (como toda base publicada);
#   - `porcentaje`: participación ponderada sobre los casos con valor.
# Los terciles son cuantiles ponderados con la regla de la mediana de la cifra
# (`.cifra_mediana_ponderada`): el primer valor cuyo peso acumulado alcanza la
# fracción, y el promedio de los dos vecinos cuando la alcanza justo.
#
# Mínimo de publicación: con menos de 5 casos con valor (INDICADORES_MINIMO_PUBLICAR)
# no se publica nada de la distribución (estado "sin").

INDICADORES_DISTRIBUCION_BARRAS <- 12L

INDICADORES_DISTRIBUCION_AVISO_TERCILES <-
  "Los terciles coinciden porque el valor por caso se concentra en pocos valores: no forman tres tramos."

#' Cuantil ponderado con la regla de la mediana de la cifra
#' @keywords internal
.indicadores_cuantil_ponderado <- function(x, w, p) {
  if (!length(x)) return(NA_real_)
  o <- order(x); x <- x[o]; acum <- cumsum(w[o]) / sum(w)
  k <- which(acum >= p - 1e-12)[1]
  if (abs(acum[k] - p) < 1e-12 && k < length(x)) (x[k] + x[k + 1L]) / 2 else x[k]
}

.indicadores_distribucion_no_aplica <- function(motivo) list(estado = "no_aplica", motivo = motivo)

# Valores por caso, pesos y de dónde salen, con las reglas de la cifra.
.indicadores_distribucion_valores <- function(indicador, data, caso) {
  tipo <- .origen_externo_chr(indicador$tipo)
  if (identical(tipo, "clasificacion")) {
    if (!is.list(caso) || !identical(.origen_externo_chr(caso$regla), "nivel")) {
      return(.indicadores_distribucion_no_aplica("La clasificación no parte de una fuente numérica con tramos."))
    }
    fuente <- .origen_externo_chr(caso$fuente)
    if (!fuente %in% names(data)) {
      .indicadores_resumen_falla(sprintf("La base no trae la fuente de la clasificación \"%s\".", fuente),
                                 indicador = .origen_externo_chr(indicador$id), fuente = fuente)
    }
    y <- .indicadores_caso_numero(data, fuente, unlist(caso$especiales_na) %||% character(0))
    w <- .peso_vec(data)
    return(list(y = y, w = w, con_valor = !is.na(y) & w > 0, de = "fuente", variable = fuente,
                ponderado = "peso" %in% names(data), rango = NULL))
  }
  if (tipo %in% c("porcentaje", "neto")) {
    return(.indicadores_distribucion_no_aplica("Un porcentaje o un neto vale sí o no en cada caso: no tiene distribución que cortar."))
  }
  ctx <- .indicadores_resumen_preparar(indicador, data, caso)
  if (identical(ctx$tipo, "razon") && identical(ctx$razon_modo, "total")) {
    return(.indicadores_distribucion_no_aplica("La razón total sobre total no tiene un valor por caso."))
  }
  rango <- if (is.list(caso) && identical(.origen_externo_chr(caso$regla), "puntaje")) {
    as.numeric(unlist(caso$rango %||% list(0, 100)))
  }
  list(y = ctx$y, w = ctx$w, con_valor = ctx$con_valor, de = "indicador",
       variable = .origen_externo_chr(indicador$columna %||% ctx$id), ponderado = ctx$ponderado, rango = rango)
}

.indicadores_distribucion_cortes <- function(y, rango) {
  lo <- if (length(rango) == 2L) min(rango[[1]], min(y)) else min(y)
  hi <- if (length(rango) == 2L) max(rango[[2]], max(y)) else max(y)
  if (lo == hi) return(c(lo, hi))
  cortes <- pretty(c(lo, hi), n = INDICADORES_DISTRIBUCION_BARRAS)
  # `pretty` puede pasarse del rango declarado: los extremos quedan en el rango.
  cortes <- cortes[cortes > lo & cortes < hi]
  c(lo, cortes, hi)
}

#' Distribución del valor por caso de un indicador
#'
#' @param indicador indicador del documento, con su `columna` materializada.
#' @param data data de la base con el valor por caso y, si hay ponderación, `peso`.
#' @param caso calculada del valor por caso (da la fuente de una clasificación y
#'   el rango de un puntaje).
#' @return list(estado = "ok" | "sin" | "no_aplica", ...). Con "ok": `de`
#'   ("indicador" o "fuente"), `variable`, `n` (casos con valor, sin ponderar),
#'   `ponderado`, `minimo`, `maximo`, `cortes`, `barras` (desde, hasta, n sin
#'   ponderar, porcentaje ponderado), `terciles` (dos cortes, o NULL con
#'   `aviso` si no forman tres tramos).
#' @keywords internal
indicadores_distribucion <- function(indicador, data, caso = NULL) {
  if (!is.data.frame(data)) .indicadores_resumen_falla("La base debe ser una tabla de datos.")
  v <- .indicadores_distribucion_valores(indicador, data, caso)
  if (identical(v$estado, "no_aplica")) return(v)
  y <- v$y[v$con_valor]; w <- v$w[v$con_valor]
  n <- length(y)
  base <- list(de = v$de, variable = v$variable, ponderado = v$ponderado)
  if (n < INDICADORES_MINIMO_PUBLICAR) return(c(list(estado = "sin"), base))
  cortes <- .indicadores_distribucion_cortes(y, v$rango)
  k <- length(cortes) - 1L
  barra <- findInterval(y, cortes, rightmost.closed = TRUE, all.inside = TRUE)
  W <- sum(w)
  barras <- lapply(seq_len(k), function(i) {
    en <- barra == i
    list(desde = cortes[[i]], hasta = cortes[[i + 1L]], n = sum(en), porcentaje = 100 * sum(w[en]) / W)
  })
  t1 <- .indicadores_cuantil_ponderado(y, w, 1 / 3)
  t2 <- .indicadores_cuantil_ponderado(y, w, 2 / 3)
  minimo <- min(y); maximo <- max(y)
  tres_tramos <- minimo < t1 && t1 < t2 && t2 < maximo
  c(list(estado = "ok"), base,
    list(n = n, minimo = minimo, maximo = maximo, cortes = cortes, barras = barras,
         terciles = if (tres_tramos) list(t1, t2) else NULL,
         aviso = if (!tres_tramos) INDICADORES_DISTRIBUCION_AVISO_TERCILES else NULL))
}
