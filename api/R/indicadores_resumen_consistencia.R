# Consistencia interna de un puntaje de escala (ADR 0153, F5; decisión 28 del
# checklist de la reforma de indicadores: "Weighted, complete cases").
#
# Alfa de Cronbach sobre las preguntas del puntaje ya llevadas a su rango (con
# sus inversiones), es decir, los mismos valores que promedia el valor por
# caso (`.indicadores_caso_puntaje_pregunta`). Base: los casos del total (o del
# filtro de grupo) que respondieron con una opción sustantiva todas las
# preguntas y tienen peso mayor que cero; la covarianza se pondera con el peso
# del estudio, como toda cifra de indicadores. Solo el total: no se calcula por
# grupo del cruce.
#
#   alfa = k / (k - 1) * (1 - suma de varianzas / varianza de la suma)
#
# El alfa va sobre la métrica del indicador (cada pregunta llevada al rango con
# posiciones equidistantes), no sobre los códigos originales: con preguntas de
# distinto número de opciones difiere del que daría SPSS sobre los códigos, y
# es el que corresponde a la cifra publicada. El mínimo de 30 se cuenta en
# casos sin ponderar.
#
# Se publica con 30 casos completos o más; con menos, o si las respuestas no
# varían, `alfa` es NULL y `motivo` dice por qué. Un indicador que no es un
# puntaje de escala de dos preguntas o más no lleva consistencia (NULL).

INDICADORES_CONSISTENCIA_MIN_CASOS <- 30L

.indicadores_consistencia_alfa <- function(m, w) {
  k <- ncol(m)
  ws <- w / sum(w)
  medias <- colSums(m * ws)
  centrada <- sweep(m, 2L, medias)
  cov <- crossprod(centrada * sqrt(ws))
  total <- sum(cov)
  if (!is.finite(total) || total <= 0) return(NA_real_)
  k / (k - 1) * (1 - sum(diag(cov)) / total)
}

#' Consistencia interna de un puntaje de escala
#'
#' @param caso calculada del valor por caso del indicador (regla `puntaje`).
#' @param data base de Analítica.
#' @param en_grupo lógico por caso: el total o el filtro de grupo del resumen.
#' @return NULL si no aplica; si aplica, `list(alfa, preguntas, casos, motivo)`.
#' @keywords internal
.indicadores_consistencia <- function(caso, data, en_grupo) {
  if (!is.list(caso) || !identical(.origen_externo_chr(caso$regla), "puntaje")) return(NULL)
  preguntas <- caso$preguntas %||% list()
  k <- length(preguntas)
  if (k < 2L) return(NULL)
  rango <- as.numeric(unlist(caso$rango %||% list(0, 100)))
  variables <- vapply(preguntas, function(p) .origen_externo_chr(p$variable), character(1))
  faltan <- setdiff(variables, names(data))
  if (length(faltan)) {
    return(list(alfa = NULL, preguntas = k, casos = 0L,
                motivo = sprintf("La base no trae %s.", paste(faltan, collapse = ", "))))
  }
  m <- do.call(cbind, lapply(preguntas, function(p) {
    .indicadores_caso_puntaje_pregunta(data[[.origen_externo_chr(p$variable)]], p, rango)$valor
  }))
  w <- .peso_vec(data)
  completos <- en_grupo & stats::complete.cases(m) & !is.na(w) & w > 0
  n <- sum(completos)
  out <- list(alfa = NULL, preguntas = k, casos = n, motivo = NULL)
  if (n < INDICADORES_CONSISTENCIA_MIN_CASOS) {
    out$motivo <- sprintf("Menos de %d casos respondieron todas las preguntas.", INDICADORES_CONSISTENCIA_MIN_CASOS)
    return(out)
  }
  alfa <- .indicadores_consistencia_alfa(m[completos, , drop = FALSE], w[completos])
  if (is.na(alfa)) {
    out$motivo <- "Las respuestas no varían entre los casos."
    return(out)
  }
  out$alfa <- round(alfa, 4)
  out
}
