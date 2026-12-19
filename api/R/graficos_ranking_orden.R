# =============================================================================
# graficos_ranking_orden.R — el resumen de una pregunta de ordenamiento (tipo `rank` del XLSForm)
# =============================================================================
#
# Una pregunta de ordenamiento ("Ordene de más a menos importante") guarda, por persona, la lista de opciones en el
# orden que eligió. Kobo la guarda en una sola columna con los nombres separados por espacio ("b a c"); otras
# plataformas la exportan con una columna por opción que trae su posición (`p5/a` = 2). Las dos formas se leen aquí.
#
# El resumen tiene tres lecturas, las tres sobre la misma base (las personas que ordenaron al menos una opción):
#   - la distribución de posiciones: qué parte puso cada opción en primer lugar, en segundo, etc.;
#   - la posición promedio: entre quienes la ubicaron, en qué lugar quedó en promedio (1 = primer lugar);
#   - el puntaje: cada posición vale lo que le falta para el último lugar más uno (con 5 lugares, el primero vale 5 y
#     el quinto 1) y una opción que la persona no ubicó vale 0. El ranking se ordena por puntaje. Con ordenamientos
#     completos ordena igual que la posición promedio; con ordenamientos parciales ("las tres más importantes") no
#     premia a una opción que pocos ubicaron pero arriba.
# Todas las cifras se ponderan con la columna `peso` cuando la base la trae, como las frecuencias del motor.

#' Rótulo de una posición ("1.er lugar", "2.º lugar", "3.er lugar")
#' @keywords internal
.ranking_rotulo_posicion <- function(p, corto = FALSE) {
  p <- as.integer(p)
  ord <- ifelse(p %in% c(1L, 3L), paste0(p, ".er"), paste0(p, ".\u00ba"))
  if (isTRUE(corto)) ord else paste(ord, "lugar")
}

#' Lista de opciones de una pregunta de ordenamiento: la del tipo `rank <lista>` del formulario
#' @keywords internal
.ranking_lista_de_tipo <- function(tipo) {
  tipo <- trimws(as.character(tipo %||% "")[1])
  m <- regmatches(tipo, regexec("^rank\\s+(\\S+)", tipo))[[1]]
  if (length(m) == 2L) m[2] else NA_character_
}

#' La lista de `rank <lista>` como texto ("" si el tipo no es de ordenamiento)
#' @keywords internal
.ranking_lista_texto <- function(tipo) {
  x <- .ranking_lista_de_tipo(tipo)
  if (is.na(x)) "" else x
}

#' ¿El tipo del formulario es una pregunta de ordenamiento?
#' @keywords internal
.ranking_es_tipo <- function(tipo) grepl("^rank(\\s|$)", trimws(as.character(tipo %||% "")[1]))

#' Normaliza un rótulo o nombre para emparejar fichas sin mayúsculas, tildes ni espacios de más
#' @keywords internal
.ranking_norm <- function(x) {
  x <- tolower(trimws(as.character(x)))
  x <- iconv(x, from = "UTF-8", to = "ASCII//TRANSLIT")
  x[is.na(x)] <- ""
  gsub("\\s+", " ", x)
}

#' Matriz de posiciones desde la columna madre (una fila por persona, una columna por opción)
#'
#' Cada valor trae las opciones en el orden elegido, separadas por espacio, punto y coma o coma. Una ficha se empareja
#' con el nombre de la opción y, si no, con su rótulo. Las fichas que no son opciones de la lista se cuentan en el
#' atributo `desconocidas`: no se descartan en silencio.
#' @param valores Vector de texto, uno por persona.
#' @param codigos Nombres de las opciones (columna `name` de choices).
#' @param etiquetas Rótulos de las opciones, en el mismo orden.
#' @return Matriz entera n x k con la posición de cada opción (`NA` si la persona no la ubicó).
#' @keywords internal
.ranking_posiciones_de_texto <- function(valores, codigos, etiquetas = codigos) {
  valores <- as.character(valores)
  k <- length(codigos)
  out <- matrix(NA_integer_, nrow = length(valores), ncol = k, dimnames = list(NULL, codigos))
  cod_n <- .ranking_norm(codigos); lab_n <- .ranking_norm(etiquetas)
  desconocidas <- character(0)
  for (i in seq_along(valores)) {
    v <- valores[i]
    if (is.na(v) || !nzchar(trimws(v))) next
    # Con separador explícito (";" o ",") cada pedazo es una opción entera, y puede traer espacios (un rótulo).
    fichas <- if (grepl("[;,]", v)) strsplit(v, "\\s*[;,]\\s*")[[1]] else strsplit(trimws(v), "\\s+")[[1]]
    fichas <- trimws(fichas); fichas <- fichas[nzchar(fichas)]
    pos <- 0L
    for (f in fichas) {
      fn <- .ranking_norm(f)
      j <- match(fn, cod_n)
      if (is.na(j)) j <- match(fn, lab_n)
      if (is.na(j)) { desconocidas <- c(desconocidas, f); next }
      if (!is.na(out[i, j])) next   # repetida: vale la primera vez que aparece
      pos <- pos + 1L
      out[i, j] <- pos
    }
  }
  attr(out, "desconocidas") <- unique(desconocidas)
  out
}

#' Matriz de posiciones desde una columna por opción (`var/opcion` o `var.opcion`) con el número de su lugar
#'
#' Las posiciones se rehacen por persona en el orden de sus números (1, 2, 4 pasa a 1, 2, 3): un hueco en la
#' numeración no deja un lugar vacío en la distribución.
#' @keywords internal
.ranking_posiciones_de_columnas <- function(data, var, codigos) {
  cols <- vapply(codigos, function(cod) {
    hit <- intersect(c(paste0(var, "/", cod), paste0(var, ".", cod), paste0(var, "_", cod), paste0(var, "_l", cod)), names(data))
    if (length(hit)) hit[1] else NA_character_
  }, character(1))
  if (all(is.na(cols))) return(NULL)
  n <- nrow(data); k <- length(codigos)
  crudo <- matrix(NA_real_, nrow = n, ncol = k, dimnames = list(NULL, codigos))
  for (j in seq_len(k)) if (!is.na(cols[j])) crudo[, j] <- suppressWarnings(as.numeric(as.character(data[[cols[j]]])))
  crudo[!is.finite(crudo) | crudo <= 0] <- NA_real_
  out <- matrix(NA_integer_, nrow = n, ncol = k, dimnames = list(NULL, codigos))
  for (i in seq_len(n)) {
    fila <- crudo[i, ]
    ok <- which(!is.na(fila))
    if (!length(ok)) next
    out[i, ok[order(fila[ok], ok)]] <- seq_along(ok)
  }
  attr(out, "desconocidas") <- character(0)
  out
}

#' Matriz de posiciones de una pregunta de ordenamiento en una base
#' @return Matriz n x k o `NULL` si la base no trae la pregunta en ninguna de sus dos formas.
#' @keywords internal
.ranking_posiciones <- function(data, var, codigos, etiquetas = codigos) {
  # Ordenamiento en dos pasos (Kobo): una selección múltiple `var` y, para lo elegido, una pregunta de lugar por opción
  # (`var_l<codigo>`). Los lugares mandan; quien eligió una sola opción no tuvo nada que ordenar y la tiene en el primero.
  if (any(paste0(var, "_l", codigos) %in% names(data))) {
    pos <- .ranking_posiciones_de_columnas(data, var, codigos)
    if (var %in% names(data)) {
      sel <- .ranking_posiciones_de_texto(data[[var]], codigos, etiquetas)
      una <- rowSums(!is.na(pos)) == 0L & rowSums(!is.na(sel)) == 1L
      pos[una, ] <- sel[una, ]
    }
    return(pos)
  }
  if (var %in% names(data)) {
    col <- data[[var]]
    lab <- attr(col, "labels", exact = TRUE)
    if (!is.null(lab) && !is.character(col)) col <- as.character(col)
    return(.ranking_posiciones_de_texto(col, codigos, etiquetas))
  }
  .ranking_posiciones_de_columnas(data, var, codigos)
}

#' Resumen de una pregunta de ordenamiento
#'
#' @param pos Matriz de posiciones (`.ranking_posiciones`).
#' @param etiquetas Rótulos de las opciones (columnas de `pos`).
#' @param peso Peso por persona; `NULL` = 1.
#' @return Lista con `opciones` (data frame en el orden del ranking: codigo, etiqueta, puesto, promedio, mediana, q1,
#'   q3, puntaje, pct_primero, pct_ubico, n_ubico), `dist` (opciones x lugares, proporción de la base), `sin_ubicar` (proporción
#'   de la base que no ubicó la opción), `pares` (opciones x opciones, parte de la base que puso la fila antes que la
#'   columna), `lugares`, `base_casos`, `base_ponderada`, `completo` y `desconocidas`.
#' @keywords internal
.ranking_resumen <- function(pos, etiquetas = colnames(pos), peso = NULL) {
  if (!is.matrix(pos) || !ncol(pos)) stop("La pregunta de ordenamiento no tiene opciones.", call. = FALSE)
  n <- nrow(pos); k <- ncol(pos)
  w <- if (is.null(peso)) rep(1, n) else suppressWarnings(as.numeric(peso))
  w[!is.finite(w) | w < 0] <- 0
  en_base <- rowSums(!is.na(pos)) > 0 & w > 0
  base_casos <- sum(en_base); base_pond <- sum(w[en_base])
  if (!base_casos || base_pond <= 0) stop("Nadie ordenó las opciones de esta pregunta en la base filtrada.", call. = FALSE)
  pos <- pos[en_base, , drop = FALSE]; w <- w[en_base]
  lugares <- max(pos, na.rm = TRUE)
  dist <- matrix(0, nrow = k, ncol = lugares, dimnames = list(colnames(pos), .ranking_rotulo_posicion(seq_len(lugares))))
  for (p in seq_len(lugares)) dist[, p] <- colSums((pos == p & !is.na(pos)) * w) / base_pond
  ubico <- colSums((!is.na(pos)) * w) / base_pond
  n_ubico <- colSums(!is.na(pos))
  promedio <- vapply(seq_len(k), function(j) {
    ok <- !is.na(pos[, j]); if (!any(ok) || sum(w[ok]) <= 0) return(NA_real_)
    sum(pos[ok, j] * w[ok]) / sum(w[ok])
  }, numeric(1))
  cuantil <- function(j, prob) .ranking_cuantil(pos[, j], w, prob)
  mediana <- vapply(seq_len(k), cuantil, numeric(1), prob = 0.5)
  q1 <- vapply(seq_len(k), cuantil, numeric(1), prob = 0.25)
  q3 <- vapply(seq_len(k), cuantil, numeric(1), prob = 0.75)
  # Preferencia por pares: parte de la base que puso la opción de la fila antes que la de la columna. Quien ubicó una
  # y no la otra la puso antes; quien no ubicó ninguna de las dos no cuenta para ese par (ni antes ni después).
  pares <- matrix(NA_real_, k, k, dimnames = list(colnames(pos), colnames(pos)))
  rp <- ifelse(is.na(pos), Inf, pos)
  for (a in seq_len(k)) for (b in seq_len(k)) if (a != b) pares[a, b] <- sum(w[rp[, a] < rp[, b]]) / base_pond
  puntos <- ifelse(is.na(pos), 0, lugares + 1 - pos)
  puntaje <- colSums(puntos * w) / base_pond
  ops <- data.frame(codigo = colnames(pos), etiqueta = as.character(etiquetas), promedio = promedio, mediana = mediana,
                    q1 = q1, q3 = q3, puntaje = puntaje,
                    pct_primero = dist[, 1], pct_ubico = ubico, n_ubico = as.integer(n_ubico), stringsAsFactors = FALSE)
  orden <- order(-ops$puntaje, -ops$pct_primero, seq_len(k))
  ops <- ops[orden, , drop = FALSE]; ops$puesto <- seq_len(k); rownames(ops) <- NULL
  list(opciones = ops, dist = dist[orden, , drop = FALSE], pares = pares[orden, orden, drop = FALSE], sin_ubicar = 1 - ubico[orden], lugares = lugares,
       base_casos = base_casos, base_ponderada = base_pond, completo = all(ubico >= 1 - 1e-9),
       desconocidas = attr(pos, "desconocidas") %||% character(0))
}

#' Cuantil ponderado de los lugares de una opción entre quienes la ubicaron
#'
#' Es el menor lugar en que el peso acumulado alcanza `prob` del total: siempre un lugar que existe ("2.º"), nunca un
#' punto medio entre dos lugares, como corresponde a un dato ordinal.
#' @keywords internal
.ranking_cuantil <- function(x, w, prob) {
  ok <- !is.na(x) & w > 0
  if (!any(ok)) return(NA_real_)
  x <- x[ok]; w <- w[ok]; o <- order(x); x <- x[o]; w <- w[o]
  acum <- cumsum(w) / sum(w)
  x[which(acum >= prob - 1e-9)[1]]
}

#' Quita opciones del resumen (las excluidas no entran al ranking ni a su distribución; la base no cambia)
#' @keywords internal
.ranking_sin_opciones <- function(res, excluir) {
  excluir <- .ranking_norm(unlist(excluir %||% list(), use.names = FALSE))
  if (!length(excluir)) return(res)
  fuera <- .ranking_norm(res$opciones$codigo) %in% excluir | .ranking_norm(res$opciones$etiqueta) %in% excluir
  if (all(fuera)) stop("Se excluyeron todas las opciones de la pregunta.", call. = FALSE)
  res$opciones <- res$opciones[!fuera, , drop = FALSE]; res$opciones$puesto <- seq_len(nrow(res$opciones))
  res$dist <- res$dist[!fuera, , drop = FALSE]; res$sin_ubicar <- res$sin_ubicar[!fuera]
  if (is.matrix(res$pares)) res$pares <- res$pares[!fuera, !fuera, drop = FALSE]
  res
}

# Casos con algún lugar en las columnas por opción (`var/cod`, `var.cod`, `var_cod`): el inventario del plan sugerido
# solo mira la columna madre y las dummies con punto, y sin esto un ranking guardado por opción quedaba como vacío.
.ranking_n_con_orden <- function(data, var) {
  if (!is.data.frame(data) || !nrow(data) || !nzchar(var %||% "")) return(0L)
  pref <- tolower(paste0(var, c("/", ".", "_")))
  nms <- tolower(names(data))
  idx <- which(vapply(nms, function(n) any(startsWith(n, pref) & nchar(n) > nchar(pref)), logical(1)))
  if (!length(idx)) return(0L)
  ubico <- Reduce(`|`, lapply(idx, function(i) {
    x <- suppressWarnings(as.numeric(as.character(data[[i]])))
    !is.na(x) & x >= 1
  }), rep(FALSE, nrow(data)))
  sum(ubico)
}
