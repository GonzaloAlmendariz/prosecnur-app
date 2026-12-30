# =============================================================================
# lamina_rotulo_niveles.R: el rótulo de una barra en dos niveles, el nombre y debajo su explicación
# =============================================================================
#
# Aprobado por Gonzalo el 2026-12-29: "Oportunidad (información útil que llega a tiempo...)" se lee mejor con el nombre en
# negrita y la explicación debajo, más chica y en gris. El texto es el del cuestionario; solo cambia dónde va el paréntesis.
#
# Mando `rotulo_niveles` del gráfico (tarjeta del gráfico, Textos, "Texto entre paréntesis"):
#   - "auto" (de fábrica): debajo cuando la mayoría de los rótulos trae una explicación larga;
#   - "si": debajo en todo rótulo que termine en un paréntesis;
#   - "no": en la misma línea, como en el cuestionario.
# Si los dos niveles no entran en la fila, el rótulo sigue en una sola letra.

#' Valores del mando `rotulo_niveles`
#' @keywords internal
.LAM_ROTULO_NIVELES <- c("auto", "si", "no")

#' Separa "Nombre (explicación)" o "Nombre: explicación" en el nombre y la explicación
#' @return `list(nombre, nota)`; `nota` vacía donde el rótulo no trae explicación.
#' @keywords internal
.rotulo_partes <- function(x) {
  x <- trimws(gsub("\\s+", " ", as.character(x))); m <- regmatches(x, regexec("^([^(]*[^( ]) *\\((.+)\\)[.]?$", x))
  sin <- lengths(m) != 3L   # sin paréntesis, "Nombre: explicación" con un nombre corto
  m[sin] <- regmatches(x[sin], regexec("^([^:]{2,40}): +([^:]{3,})$", x[sin]))
  hay <- lengths(m) == 3L
  nombre <- x; nota <- rep("", length(x))
  nombre[hay] <- vapply(m[hay], `[`, "", 2L); nota[hay] <- trimws(vapply(m[hay], `[`, "", 3L))
  frase <- hay & grepl("^[[:lower:]]+[ ,]", nota)   # una dirección web o una sigla conserva su letra
  nota[frase] <- vapply(nota[frase], .crc_mayuscula_inicial, "", USE.NAMES = FALSE)
  list(nombre = nombre, nota = nota)
}

#' ¿Los rótulos de este gráfico van en dos niveles?
#' @return `list(nombre, nota)` o `NULL`.
#' @keywords internal
.lam_niveles_de <- function(espec, rotulos = espec$rotulos) {
  modo <- as.character(espec[["rotulo_niveles"]] %||% "auto")[1]
  if (identical(modo, "no") || !length(rotulos) || !is.null(espec$n_rotulo) || .lam_jer_activa(espec)) return(NULL)
  p <- .rotulo_partes(rotulos)
  if (!any(nzchar(p$nota)) || (!identical(modo, "si") && mean(nchar(p$nota) >= .std_comp("rotulo_niveles", "nota_larga")) <= 0.5)) return(NULL)
  p
}

#' Los dos niveles partidos en una columna, con el alto que piden (in)
#' @param w Ancho del cuadro (in). @param pt,pt_nota Cuerpos. @return `list(nombre, nota, alto, pt, pt_nota)`, o `NULL` si una palabra no entra.
#' @keywords internal
.lam_niveles_medir <- function(p, w, pt, pt_nota, bold = TRUE) {
  partir <- function(t, pt, b) vapply(t, function(z) if (nzchar(z)) .lam_partir_tinta(z, w, pt, b) else "", "", USE.NAMES = FALSE)
  nombre <- partir(p$nombre, pt, bold); nota <- partir(p$nota, pt_nota, FALSE)
  ln <- strsplit(nombre, "\n", fixed = TRUE); lt <- strsplit(nota, "\n", fixed = TRUE)
  if (max(.lam_ancho_tinta(unlist(ln), pt, bold)) > w - 0.19) return(NULL)
  if (length(unlist(lt)) && max(.lam_ancho_tinta(unlist(lt), pt_nota, FALSE)) > w - 0.19) return(NULL)
  if (max(lengths(ln)) > 2L || max(lengths(lt)) > 3L) return(NULL)
  list(nombre = nombre, nota = nota, alto = lengths(ln) * pt * 1.2 / 72 + lengths(lt) * pt_nota * 1.2 / 72, pt = pt, pt_nota = pt_nota, bold = bold)
}

#' Los dos niveles en una columna y una fila dadas: la letra más grande que entra
#' @param fila Alto que tiene cada rótulo (in), con el aire hasta el siguiente. @return Lo de `.lam_niveles_medir` o `NULL`.
#' @keywords internal
.lam_niveles_en <- function(p, w, fila, size = .std_pt("rotulo_barra"), bold = TRUE) {
  R <- .std_comp("rotulo_niveles")
  for (pt_nota in unlist(R$nota_pt)) for (pt in unique(pmin(size, unlist(R$nombre_pt)))) {
    m <- .lam_niveles_medir(p, w, pt, pt_nota, bold)
    if (!is.null(m) && max(m$alto) + R$aire <= fila + 1e-6) return(m)
  }
  NULL
}

#' Los dos niveles en las barras de una lámina: en el inicio común de los gráficos o en su escalón
#' @return `list(niveles, wlab, fila)` o `NULL` si no van o no entran.
#' @keywords internal
.lam_niveles_barras <- function(espec, ancho, size, fila, fila_max = fila, declarada = NULL) {
  p <- .lam_niveles_de(espec); if (is.null(p)) return(NULL)
  pasos <- if (is.null(declarada)) .lam_inicio_pasos(espec$rotulos, size, TRUE) - .LAM_BARRAS_ANCHO$sep_barra - .std_geom("margen_izq") else declarada
  for (w in pasos[pasos <= 0.6 * ancho]) for (f in unique(c(fila, max(fila, fila_max)))) {
    m <- .lam_niveles_en(p, w, f, size)
    if (!is.null(m)) return(list(niveles = m, wlab = w, fila = f))
  }
  NULL
}

#' Dibuja un rótulo de dos niveles en un solo cuadro, alineado con el título de la lámina y centrado en su barra
#' @param i Fila. @param yc Centro de la barra (in).
#' @keywords internal
.lam_niveles_dibujar <- function(lz, m, i, x, yc, w, color = .std_color("azul"), nombre = "rotulo") {
  h <- m$alto[i] + 0.1
  .lam_txt_casos(lz, m$nombre[i], m$nota[i], x, yc - h / 2, w, h, m$pt, color, bold = m$bold, align = "left", nombre = nombre, debajo = TRUE,
                 size_casos = m$pt_nota, cursiva = FALSE)
}
