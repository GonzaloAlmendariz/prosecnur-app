# Color de un texto sobre blanco que conserva el tono de su serie pero se lee (evaluación v6, radar de Acreditación p40
# a p42: los nombres de los públicos del antetítulo salían en el color pálido de su serie). El punto conserva el color
# de la serie; solo el texto se oscurece, lo justo para llegar al contraste 4.5:1 de WCAG sobre blanco.

#' Luminancia relativa de WCAG de un color "#RRGGBB"
#' @keywords internal
.lam_luminancia_wcag <- function(hex) {
  rgb <- grDevices::col2rgb(hex) / 255
  lin <- ifelse(rgb <= 0.03928, rgb / 12.92, ((rgb + 0.055) / 1.055)^2.4)
  as.numeric(0.2126 * lin[1, ] + 0.7152 * lin[2, ] + 0.0722 * lin[3, ])
}

#' El mismo tono, oscurecido hasta leerse sobre blanco (contraste `minimo`); un color que ya se lee no cambia
#' @keywords internal
.lam_color_texto_legible <- function(hex, minimo = 4.5) {
  hex <- as.character(hex)
  vapply(hex, function(h) {
    ok <- tryCatch({ grDevices::col2rgb(h); TRUE }, error = function(e) FALSE)
    if (!ok) return(h)
    contraste <- function(x) 1.05 / (.lam_luminancia_wcag(x) + 0.05)
    if (contraste(h) >= minimo) return(h)
    base <- grDevices::col2rgb(h)[, 1]
    for (f in seq(0.95, 0, by = -0.05)) {
      x <- grDevices::rgb(base[1] * f, base[2] * f, base[3] * f, maxColorValue = 255)
      if (contraste(x) >= minimo) return(x)
    }
    "#000000"
  }, character(1), USE.NAMES = FALSE)
}
