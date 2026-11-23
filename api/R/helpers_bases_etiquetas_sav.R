# Etiquetas de variable que caben en un .sav.
#
# SPSS guarda la etiqueta de variable en 256 bytes como máximo; pyreadstat y
# haven cortan lo que sobra sin avisar. En una batería el corte se come justo lo
# que distingue a cada variable: el ítem y la medición ("Primera medició"), y dos
# variables terminan con la misma etiqueta (Polarización 2026, julio: 85
# etiquetas cortadas, 20 pares iguales entre la primera y la segunda medición).
#
# Aquí se abrevia el ENUNCIADO COMÚN, el tramo que la variable comparte con sus
# preguntas hermanas, con "(...)": queda el comienzo del enunciado, el final que
# lleva al ítem, el ítem y la medición. El libro de códigos y el Excel siguen
# con el texto completo.

.SAV_ETIQUETA_MAX_BYTES <- 256L

.sav_bytes <- function(x) nchar(x, type = "bytes")

.sav_palabras <- function(x) {
  p <- strsplit(trimws(x), "\\s+", perl = TRUE)[[1]]
  p[nzchar(p)]
}

# Partes de una etiqueta: código inicial "[P4.a]", cuerpo y medición final
# "(Primera medición)".
.sav_etiqueta_partes <- function(label) {
  tag <- regmatches(label, regexpr("^\\s*\\[[^]]{1,40}\\]\\s*", label, perl = TRUE))
  tag <- if (length(tag)) tag else ""
  resto <- substring(label, nchar(tag) + 1L)
  suf <- regmatches(resto, regexpr("\\s*\\([^()]*medici[oó]n[^()]*\\)\\s*$", resto, ignore.case = TRUE, perl = TRUE))
  suf <- if (length(suf)) suf else ""
  cuerpo <- substring(resto, 1L, nchar(resto) - nchar(suf))
  list(tag = trimws(tag), cuerpo = trimws(cuerpo), suf = trimws(suf))
}

# Palabras iniciales que el cuerpo comparte con el hermano que más comparte.
# Un cuerpo idéntico (la misma pregunta en otra medición) no es hermano.
.sav_largo_enunciado_comun <- function(palabras, otros) {
  mejor <- 0L
  for (o in otros) {
    if (identical(o, palabras)) next
    n <- min(length(o), length(palabras))
    if (n <= mejor) next
    k <- 0L
    while (k < n && identical(o[[k + 1L]], palabras[[k + 1L]])) k <- k + 1L
    if (k > mejor) mejor <- k
  }
  # El ítem nunca queda vacío: si el cuerpo entero es común, el ítem es su
  # última palabra.
  min(mejor, max(0L, length(palabras) - 1L))
}

# Toma palabras desde el comienzo (o desde el final) mientras quepan en `max`.
.sav_tomar_palabras <- function(palabras, max, desde_final = FALSE) {
  if (max <= 0L || !length(palabras)) return(character(0))
  idx <- if (desde_final) rev(seq_along(palabras)) else seq_along(palabras)
  usados <- 0L; out <- integer(0)
  for (i in idx) {
    b <- .sav_bytes(palabras[[i]]) + if (length(out)) 1L else 0L
    if (usados + b > max) break
    usados <- usados + b; out <- c(out, i)
  }
  palabras[sort(out)]
}

.sav_unir <- function(...) {
  x <- unlist(list(...), use.names = FALSE)
  paste(x[nzchar(x)], collapse = " ")
}

# Una etiqueta abreviada a `max` bytes: comienzo del enunciado común, "(...)",
# final del enunciado común, ítem y medición. Si ni así cabe (el ítem solo ya es
# más largo), se abrevia el final del ítem y se conserva la medición.
.sav_abreviar_una <- function(label, otros_cuerpos, max = .SAV_ETIQUETA_MAX_BYTES, extra = "") {
  if (.sav_bytes(.sav_unir(label, extra)) <= max) return(.sav_unir(label, extra))
  p <- .sav_etiqueta_partes(label)
  pal <- .sav_palabras(p$cuerpo)
  k <- .sav_largo_enunciado_comun(pal, otros_cuerpos)
  # Sin hermanos, el enunciado es todo el cuerpo menos su tramo final, que es lo
  # que más dice de la pregunta.
  if (k == 0L) k <- max(0L, length(pal) - max(3L, floor(length(pal) / 3)))
  comun <- pal[seq_len(k)]
  item <- pal[seq_along(pal) > k]
  fijo <- .sav_unir(p$tag, "(...)", item, p$suf, extra)
  disponible <- max - .sav_bytes(fijo) - 2L  # dos espacios alrededor de "(...)"
  if (disponible >= 12L && length(comun)) {
    cabeza <- .sav_tomar_palabras(comun, floor(disponible / 2))
    resto <- comun[seq_along(comun) > length(cabeza)]
    cola <- .sav_tomar_palabras(resto, disponible - .sav_bytes(paste(cabeza, collapse = " ")), desde_final = TRUE)
    if (length(cola) == length(resto)) return(.sav_unir(p$tag, comun, item, p$suf, extra))
    return(.sav_unir(p$tag, cabeza, "(...)", cola, item, p$suf, extra))
  }
  # El ítem no cabe entero: comienzo del texto, "(...)" y la medición.
  fijo <- .sav_unir(p$tag, "(...)", p$suf, extra)
  cabeza <- .sav_tomar_palabras(pal, max - .sav_bytes(fijo) - 1L)
  .sav_unir(p$tag, cabeza, "(...)", p$suf, extra)
}

#' Abrevia las etiquetas de variable que no caben en un .sav y las deja únicas.
#'
#' @param etiquetas vector de texto nombrado por variable.
#' @param max bytes por etiqueta (SPSS: 256).
#' @return lista con `etiquetas` (mismo orden y nombres) y `abreviadas`, las
#'   variables cuya etiqueta cambió.
#' @keywords internal
.bases_sav_etiquetas_que_caben <- function(etiquetas, max = .SAV_ETIQUETA_MAX_BYTES) {
  etq <- enc2utf8(as.character(etiquetas))
  etq[is.na(etq)] <- ""
  vars <- names(etiquetas) %||% rep("", length(etq))
  cuerpos <- lapply(etq, function(l) .sav_palabras(.sav_etiqueta_partes(l)$cuerpo))
  out <- etq
  largas <- which(.sav_bytes(etq) > max)
  for (i in largas) out[[i]] <- .sav_abreviar_una(etq[[i]], cuerpos[-i], max = max)
  # Únicas: si dos variables distintas quedaron con la misma etiqueta y al menos
  # una se abrevió, cada una lleva su nombre al final.
  dup <- out %in% out[duplicated(out) & nzchar(out)]
  for (i in which(dup & seq_along(out) %in% largas | dup & out %in% out[largas])) {
    out[[i]] <- .sav_abreviar_una(etq[[i]], cuerpos[-i], max = max, extra = sprintf("[%s]", vars[[i]]))
  }
  names(out) <- names(etiquetas)
  list(etiquetas = out, abreviadas = vars[out != etq])
}

# Aplica el ajuste a los atributos `label` de un data frame listo para el .sav.
# Deja en attr(df, "sav_etiquetas_abreviadas") las variables que cambiaron.
.bases_sav_ajustar_etiquetas <- function(df) {
  etq <- vapply(names(df), function(v) {
    lb <- attr(df[[v]], "label", exact = TRUE)
    if (is.character(lb) && length(lb) && !is.na(lb[[1L]])) lb[[1L]] else ""
  }, character(1))
  res <- .bases_sav_etiquetas_que_caben(etq)
  for (v in res$abreviadas) attr(df[[v]], "label") <- res$etiquetas[[v]]
  attr(df, "sav_etiquetas_abreviadas") <- res$abreviadas
  if (length(res$abreviadas)) {
    n <- length(res$abreviadas)
    message(sprintf(
      "%s de variable %s de %d bytes y se %s en el enunciado común: %s",
      if (n == 1L) "1 etiqueta" else sprintf("%d etiquetas", n),
      if (n == 1L) "pasaba" else "pasaban", .SAV_ETIQUETA_MAX_BYTES,
      if (n == 1L) "abrevió" else "abreviaron", paste(res$abreviadas, collapse = ", ")
    ))
  }
  df
}
