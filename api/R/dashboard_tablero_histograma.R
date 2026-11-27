# Histograma del tablero: la medida `tramos` (enmienda del ADR 0151).
#
# Una pregunta numérica (edad, años de estudio, ingreso) se agrupa en tramos y
# cada tramo es una celda, como una opción de una frecuencia: `codigo` ("t1",
# "t2", ...), `etiqueta` ("18 a 20"), `valor` (la proporción del tramo sobre los
# casos válidos, con peso si el estudio pondera), `n` (casos sin ponderar) y
# `denominador` (los casos válidos). La forma del resultado es la de una
# frecuencia (escala "proporcion", suman uno), así que el bloque de columnas, la
# tabla y el paquete la leen sin campos nuevos.
#
# Cómo se arman los tramos (`consulta$tramos`, `.tablero_norm_tramos`):
#   criterio "sturges"   (por omisión) ceiling(log2(n) + 1) tramos;
#   criterio "freedman"  ancho 2 * IQR * n^(-1/3) (Freedman-Diaconis); sin
#                        rango intercuartil cae a Sturges;
#   criterio "amplitud"  el ancho lo fija el analista (`ancho`).
# Sobre un dato entero (edad, hijos) los cortes son enteros y el tramo se cierra
# por los dos lados, como el histograma de Gráficos
# (graficador_barras_numericas.R, H40): "18 a 20" dice dónde cae quien tiene 20
# y nadie tiene 20.5 años. Sobre un dato con decimales el tramo es [a, b) y el
# último cierra en el máximo.
#
# Filas estables (ADR 0151 §7): los cortes salen de toda la base de la fuente,
# no del estado filtrado. Con un filtro del lector los tramos son los mismos y
# solo cambian los conteos; un tramo sin casos va con 0.

TABLERO_TRAMOS_CRITERIOS <- c("sturges", "freedman", "amplitud")
TABLERO_TRAMOS_MAXIMO <- 30L

.TABLERO_CLAVES_TRAMOS <- c("criterio", "ancho")

#' Normaliza `consulta$tramos`
#'
#' Solo con la medida `tramos`; ausente vale Sturges y no se escribe.
#' @keywords internal
.tablero_norm_tramos <- function(x, consulta, bloque) {
  if (is.null(x)) return(NULL)
  if (!identical(consulta$medida, "tramos")) {
    .tablero_invalido("E_TABLERO_CONSULTA", "Los tramos solo van con la medida 'tramos'.", bloque = bloque)
  }
  if (!.tablero_es_objeto(x)) {
    .tablero_invalido("E_TABLERO_CONSULTA", "'tramos' debe ser un objeto con su criterio.", bloque = bloque)
  }
  ajenas <- setdiff(names(x), .TABLERO_CLAVES_TRAMOS)
  if (length(ajenas)) {
    .tablero_invalido("E_TABLERO_CONSULTA", sprintf("'tramos' trae un campo que no existe: '%s'.", ajenas[[1]]),
                      bloque = bloque, campo = ajenas[[1]], admitidos = as.list(.TABLERO_CLAVES_TRAMOS))
  }
  criterio <- x$criterio %||% "sturges"
  if (!(is.character(criterio) && length(criterio) == 1L && criterio %in% TABLERO_TRAMOS_CRITERIOS)) {
    .tablero_invalido("E_TABLERO_CONSULTA", "El criterio de los tramos es 'sturges', 'freedman' o 'amplitud'.",
                      bloque = bloque, admitidos = as.list(TABLERO_TRAMOS_CRITERIOS))
  }
  ancho <- .tablero_nulo(x$ancho)
  if (identical(criterio, "amplitud")) {
    if (!(is.numeric(ancho) && length(ancho) == 1L && is.finite(ancho) && ancho > 0)) {
      .tablero_invalido("E_TABLERO_CONSULTA", "Con tramos de amplitud fija, 'ancho' debe ser un número mayor que 0.",
                        bloque = bloque)
    }
    return(list(criterio = criterio, ancho = as.numeric(ancho)))
  }
  if (!is.null(ancho)) {
    .tablero_invalido("E_TABLERO_CONSULTA", "'ancho' solo va con el criterio 'amplitud'.", bloque = bloque)
  }
  if (identical(criterio, "sturges")) NULL else list(criterio = criterio)
}

# Los valores válidos de una variable: numéricos, finitos y con peso > 0.
.tablero_tramos_valores <- function(data, var) {
  x <- suppressWarnings(as.numeric(as.character(data[[var]])))
  w <- .peso_vec(data)
  ok <- is.finite(x) & w > 0
  list(x = x[ok], w = w[ok])
}

.tablero_tramos_num <- function(z) {
  ifelse(abs(z - round(z)) < 1e-8, format(round(z), trim = TRUE, scientific = FALSE),
         format(round(z, 2), trim = TRUE, nsmall = 0, scientific = FALSE))
}

#' Cortes y rótulos de los tramos
#'
#' @param x Valores válidos (toda la base de la fuente).
#' @param tramos `consulta$tramos` normalizado (`NULL` es Sturges).
#' @return `list(cortes, etiquetas, entero)`; `cortes` tiene un elemento más que
#'   `etiquetas`. Sin valores, listas vacías.
#' @keywords internal
.tablero_tramos_cortes <- function(x, tramos = NULL) {
  if (!length(x)) return(list(cortes = numeric(0), etiquetas = character(0), entero = TRUE))
  criterio <- tramos$criterio %||% "sturges"
  entero <- all(abs(x - round(x)) < 1e-8)
  lo <- min(x)
  hi <- max(x)
  if (hi <= lo) {
    eti <- .tablero_tramos_num(lo)
    return(list(cortes = c(lo, lo + 1), etiquetas = eti, entero = entero))
  }
  n <- length(x)
  ancho <- switch(criterio,
    amplitud = tramos$ancho,
    freedman = {
      iqr <- stats::IQR(x, type = 7)
      if (is.finite(iqr) && iqr > 0) 2 * iqr * n^(-1 / 3) else NA_real_
    },
    NA_real_)
  if (!is.finite(ancho)) ancho <- (hi - lo) / ceiling(log2(n) + 1)
  if (entero) ancho <- max(1, round(ancho))
  # El tope de tramos lo pone la vista: más de 30 columnas no se leen.
  if ((hi - lo) / ancho + 1 > TABLERO_TRAMOS_MAXIMO) ancho <- (hi - lo) / (TABLERO_TRAMOS_MAXIMO - 1)
  if (entero) ancho <- max(1, ceiling(ancho - 1e-9))
  desde <- if (entero) lo else floor(lo / ancho) * ancho
  cortes <- seq(desde, by = ancho, length.out = ceiling((hi - desde) / ancho + 1e-9) + 1L)
  if (utils::tail(cortes, 1) <= hi) cortes <- c(cortes, utils::tail(cortes, 1) + ancho)
  if (entero) {
    # Tramos cerrados por los dos lados: [a, b - 1].
    a <- cortes[-length(cortes)]
    b <- cortes[-1] - 1
    etiquetas <- ifelse(b <= a, .tablero_tramos_num(a), paste(.tablero_tramos_num(a), "a", .tablero_tramos_num(b)))
  } else {
    etiquetas <- paste(.tablero_tramos_num(cortes[-length(cortes)]), "a", .tablero_tramos_num(cortes[-1]))
  }
  list(cortes = cortes, etiquetas = etiquetas, entero = entero)
}

#' A qué tramo cae cada valor (1..k)
#' @keywords internal
.tablero_tramos_indice <- function(x, cortes) {
  k <- length(cortes) - 1L
  i <- findInterval(x, cortes, rightmost.closed = TRUE)
  pmin(pmax(i, 1L), k)
}

#' Conteo y proporción por tramo
#'
#' `n`, casos sin ponderar; `p`, suma de pesos del tramo sobre la suma total.
#' @keywords internal
.tablero_tramos_contar <- function(x, w, cortes) {
  k <- length(cortes) - 1L
  if (k < 1L) return(list(n = integer(0), p = numeric(0)))
  i <- factor(.tablero_tramos_indice(x, cortes), levels = seq_len(k))
  n <- as.integer(table(i))
  sw <- as.numeric(tapply(w, i, sum))
  sw[is.na(sw)] <- 0
  total <- sum(w)
  list(n = n, p = if (total > 0) sw / total else rep(NA_real_, k))
}

#' Medida `tramos`: el histograma de una variable numérica
#' @keywords internal
.tablero_medida_tramos <- function(fuente, data, var, minimo, tramos = NULL) {
  if (!var %in% names(fuente$data)) {
    .tablero_consulta_error(sprintf("'%s' no es una columna numérica de la base.", var), variable = var)
  }
  todo <- .tablero_tramos_valores(fuente$data, var)
  crudo <- fuente$data[[var]]
  presentes <- !is.na(crudo) & nzchar(as.character(crudo))
  if (any(presentes) && !length(todo$x)) {
    .tablero_consulta_error(sprintf("'%s' no es numérica: no se puede agrupar en tramos.", var), variable = var)
  }
  t <- .tablero_tramos_cortes(todo$x, tramos)
  v <- .tablero_tramos_valores(data, var)
  cuenta <- .tablero_tramos_contar(v$x, v$w, t$cortes)
  base <- length(v$x)
  estado <- .tablero_aplicar_minimo(cuenta$n, base, minimo, list(list(idx = seq_along(cuenta$n), total = base)))
  codigos <- if (length(t$etiquetas)) paste0("t", seq_along(t$etiquetas)) else character(0)
  list(base = as.integer(base), avisos = list(),
       celdas = .tablero_celdas(codigos, t$etiquetas, cuenta$p, cuenta$n, base, estado))
}
