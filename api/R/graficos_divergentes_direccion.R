# graficos_divergentes_direccion.R — la dirección de una divergente: la de su escala o la declarada
#
# Sin dirección declarada, el lado de cada respuesta sale de los extremos de la escala. Antes valía siempre "de negativo a
# positivo" y una escala de mejor a peor (1 = Muy satisfecho … 5 = Muy insatisfecho) ponía la satisfacción del lado del
# desacuerdo (mazo de propuestas de DCI, 2026-12-28).
#
# Ola 2, E1a (decisión del lead, 2026-11-08): con `direccion_escala` declarada al revés del sentido que se lee de los
# extremos de la escala (`.escala_arm_sentido()`), el motor respeta lo declarado —la inversión de la QA fue declarada, no
# un error— pero lo dice con nombre, para que el analista lo vea antes de entregar. Sólo avisa; no corrige.

.DIVERGENTES_DIRECCION_TXT <- c(negativo_positivo = "de negativo a positivo", positivo_negativo = "de positivo a negativo")

#' La dirección que declaró el analista, o `NULL` si no hay ninguna (vacía o "auto")
#' @keywords internal
.divergentes_direccion_declarada <- function(x) {
  x <- as.character(unlist(x) %||% "")[1]
  if (is.na(x) || x %in% c("", "auto")) return(NULL)
  match.arg(x, names(.DIVERGENTES_DIRECCION_TXT))
}

#' La dirección de la escala: la declarada o, sin declarar, la de sus extremos
#'
#' Se infiere solo si el tema de la escala se reconoce (`.escala_arm_tema`) o si un extremo es negativo sin depender del
#' tema ("Malo", "Improbable"): en "Muy grave … Nada grave" el "Nada" no es el lado desfavorable. Si no, de negativo a
#' positivo, como siempre.
#' @param escala Opciones de la lista en su orden. @param codigos Sus códigos, o `NULL`.
#' @param meta `list(especiales, sustantivos)` de la lista.
#' @keywords internal
.divergentes_direccion <- function(direccion, escala, codigos = NULL, meta = list()) {
  dada <- .divergentes_direccion_declarada(direccion)
  if (!is.null(dada)) return(dada)
  de_escala <- tryCatch({
    ns <- .divergentes_especiales(escala, codigos, especiales = meta$especiales %||% character(0), sustantivos = meta$sustantivos %||% character(0))
    sust <- as.character(escala)[!ns]; k <- length(sust)
    con_tema <- !is.na(.escala_arm_tema(sust)) || (k > 1L && any(grepl("malo|mala|improbable", tolower(sust[c(1L, k)]))))
    if (con_tema) .escala_arm_sentido(sust) else NA_character_
  }, error = function(e) NA_character_)
  if (is.na(de_escala)) "negativo_positivo" else de_escala
}

#' Avisa si la dirección declarada contradice el sentido de la escala
#' @param ref Pregunta de la escala. @param sustantivas Opciones sustantivas en el orden de la escala.
#' @param direccion Dirección declarada.
#' @return `TRUE` si avisó (invisible).
#' @keywords internal
.divergentes_avisar_direccion <- function(ref, sustantivas, direccion) {
  sentido <- tryCatch(.escala_arm_sentido(as.character(sustantivas)), error = function(e) NA_character_)
  if (is.na(sentido) || identical(sentido, direccion) || !direccion %in% names(.DIVERGENTES_DIRECCION_TXT)) return(invisible(FALSE))
  k <- length(sustantivas)
  .pulso_aviso(sprintf(
    "\"%s\": la dirección declarada de la escala (%s) contradice el sentido de sus extremos («%s» … «%s», %s); se dibuja como se declaró.",
    ref, .DIVERGENTES_DIRECCION_TXT[[direccion]], sustantivas[1], sustantivas[k], .DIVERGENTES_DIRECCION_TXT[[sentido]]))
  invisible(TRUE)
}

#' Los rótulos de los dos lados de la lámina, con las palabras de su escala
#'
#' "En desacuerdo" y "De acuerdo" iban fijos y quedaban sobre una escala de satisfacción. En las de acuerdo y satisfacción
#' el lado se llama como su respuesta más cercana al centro; en las demás, con las respuestas que suma. "Top Two Box" solo
#' cuando el lado favorable son dos categorías (lámina 19 del recetario).
#' @param ancho Ancho disponible para cada rótulo (in). @return `c(neg, pos)`; "" si no cabe.
#' @keywords internal
.divergentes_encabezados <- function(espec, ancho = c(2.1, 3), size = 10.5) {
  C <- espec$categorias
  neg <- espec$orden_neg %||% rev(which(C$lado == "neg")); pos <- espec$orden_pos %||% which(C$lado == "pos")
  tema <- .escala_arm_tema(C$rotulo[C$lado != "sin_inf"])
  fijos <- list(acuerdo = c("En desacuerdo", "De acuerdo"), "satisfacción" = c("Insatisfecho", "Satisfecho"))[[if (is.na(tema)) "" else tema]]
  suma <- function(k) {
    r <- trimws(as.character(C$rotulo[sort(k)])); n <- length(r); if (n < 2L) return(paste(r))
    r[-1] <- paste0(tolower(substr(r[-1], 1, 1)), substring(r[-1], 2))
    paste(paste(r[-n], collapse = ", "), "o", r[n])
  }
  out <- fijos %||% c(suma(neg), suma(pos))
  if (length(pos) == 2L) out[2] <- if (is.null(fijos) && .lam_ancho_tinta(paste(out[2], "(Top Two Box)"), size, TRUE) > ancho[2]) "Top Two Box" else paste(out[2], "(Top Two Box)")
  cabe <- vapply(1:2, function(i) .lam_ancho_tinta(out[i], size, TRUE) <= ancho[i], TRUE)
  ifelse(cabe, out, "")
}

#' Orden de apilado de una divergente: del centro hacia afuera en cada lado, en cualquier dirección de la escala
#'
#' `geom_col` deja más lejos del cero el valor de orden menor. La distancia al centro se mide sobre la posición de cada
#' categoría en `cols`, con el centro entre el último nivel de un polo y el primero del otro (como la especificación,
#' graficos_espec_divergentes.R). El desempate por lado mantiene únicos los grupos.
#' @param cat Categoría de cada fila. @param lado `neg`, `pos`, `neu`, `neu2` o `sin_inf`. @param cols Orden de la escala.
#' @keywords internal
.divergentes_orden_apilado <- function(cat, lado, signo, cols) {
  idx <- match(as.character(cat), cols)
  ineg <- unique(idx[lado == "neg"]); ipos <- unique(idx[lado == "pos"]); ineu <- unique(idx[lado %in% c("neu", "neu2")])
  if (!length(ineg) || !length(ipos)) return(ifelse(signo < 0, idx, -idx))
  centro <- if (max(ineg) < min(ipos)) mean(c(max(ineg), min(ipos), ineu)) else mean(c(min(ineg), max(ipos), ineu))
  -round(abs(idx - centro) * 100) + ifelse(signo < 0, 0, 0.5)
}
