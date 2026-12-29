# lamina_titulo_alto.R — un título largo baja la zona de datos en vez de pisarla.
#
# La caja del título mide 0.5 in y no se ajusta (`noAutofit`): un título de cuatro líneas a 24 pt se derrama hasta
# ~2.0 in y la zona de datos empieza en 1.65 in. En el mazo de Arte y Diseño (2026-10-12) la lámina «La Facultad de
# Arte y Diseño fomenta la participación…» montaba su cuarta línea sobre el rótulo de la primera premisa. El aviso de
# más de dos líneas (K12b) se mantiene: avisar no evita el choque, esto sí.

#' Cuánto hay que bajar la zona de datos para que el título no la pise (pulgadas, 0 si cabe)
#' @keywords internal
.lam_titulo_desplazo <- function(titulo) {
  t <- trimws(as.character(titulo %||% "")[1])
  if (is.na(t) || !nzchar(t)) return(0)
  tp <- .lam_titulo_pt(t)
  n <- .lam_lineas_tinta(t, .lam_titulo_ancho(), tp, TRUE)
  fondo <- .std_valor("ppt", "geometria", "titulo_y") + 0.06 + 0.05 + n * tp * 1.2 / 72
  # Hasta tres líneas el título termina en el borde de la zona (1.67 contra 1.65 in) y ya convivía en el mazo aprobado:
  # se baja sólo lo que de verdad invade, más un respiro.
  invade <- fondo - .std_valor("ppt", "geometria", "zona_datos_y0")
  if (invade <= 0.05) 0 else round(invade + 0.15, 3)
}

#' Evalúa `expr` con la zona de datos bajada lo que pida el título (se suma al desplazo de la narrativa)
#' @keywords internal
.lam_con_titulo <- function(titulos, expr, sub = NULL) {
  dy <- max(0, vapply(titulos, .lam_titulo_desplazo, 0), .lam_subtitulo_desplazo(titulos[1], sub))
  # La escala y la multilista planean sus partes con el alto que queda: no toman el desplazo de cabecera, que les
  # partía en dos láminas que cabían en una (recetario, 6 láminas). Su cabecera son las cifras chicas sobre la barra.
  viejo <- options(prosecnur.lam_desplazo_titulo = dy, prosecnur.lam_desplazo_cabecera = 0,
                   prosecnur.lam_titulo_fondo = .lam_titulo_fondo(.lam_texto_plano(titulos[1]) %||% "", .lam_texto_plano(sub)))
  on.exit(options(viejo), add = TRUE)
  force(expr)
}

#' Cuánto bajar la zona de datos para que el subtítulo no la pise (pulgadas, 0 si cabe)
#'
#' El subtítulo baja con las líneas de más del título (`.lam_titulo`). Con un título de tres líneas termina hacia 2.05 in,
#' 0.4 in dentro de la zona de datos, y la escala y la multilista ponían ahí su primera fila: la pregunta quedaba encima
#' de la primera premisa y de sus cifras chicas (auditoría de desbordes, 2026-12-19, catálogo con títulos largos). Con un
#' título de dos líneas termina en el borde de la zona (1.66 contra 1.65 in) y no se mueve: así salía en los mazos aprobados.
#' @keywords internal
.lam_subtitulo_desplazo <- function(titulo, sub) {
  s <- .lam_texto_plano(sub); t <- .lam_texto_plano(titulo)
  if (is.null(s) || is.na(s) || !nzchar(trimws(s)) || is.null(t) || is.na(t)) return(0)
  invade <- .lam_titulo_fondo(t, s) - .std_valor("ppt", "geometria", "zona_datos_y0")
  if (invade <= 0.05) 0 else round(invade + 0.2, 3)
}

#' Dónde termina el bloque del título (antetítulo, título y subtítulo), en pulgadas desde arriba
#'
#' Lo dibuja `.lam_titulo`: el subtítulo baja lo que miden las líneas de más del título. Lo usan las láminas que ponen algo
#' bajo el título fuera de la zona de datos (la pregunta del mapa), para no pisar el subtítulo.
#' @keywords internal
.lam_titulo_fondo <- function(titulo, sub = NULL) {
  yt <- .std_valor("ppt", "geometria", "titulo_y")
  t <- trimws(as.character(titulo %||% "")[1]); if (is.na(t)) t <- ""
  tp <- .lam_titulo_pt(t)
  nt <- max(1L, .lam_lineas_tinta(t, .lam_titulo_ancho(), tp, TRUE))
  s <- trimws(as.character(sub %||% "")[1])
  if (is.na(s) || !nzchar(s)) return(yt + 0.06 + 0.05 + nt * tp * 1.2 / 72)
  ns <- max(1L, .lam_lineas_tinta(s, .lam_titulo_ancho(), .std_pt("subtitulo"), FALSE))
  yt + 0.55 + (nt - 1L) * tp * 1.2 / 72 + 0.05 + ns * .std_pt("subtitulo") * 1.2 / 72 + .lam_subtitulo_aire(t, s)
}

#' Lo que baja el subtítulo para no quedar pegado al título (pulgadas)
#'
#' El título de dos líneas sube `titulo_sube_dos_lineas` y por eso deja aire sobre su subtítulo. El de una línea no sube y el
#' subtítulo quedaba a 0.09 in, casi tocando su última línea (revisión de aspecto de dos informes, 2026-12-28). Con una línea,
#' el subtítulo baja lo mismo que sube el otro, sin entrar en la zona de datos. Con tres líneas o más no se separa: la zona ya
#' baja con el título y ese aire saldría del gráfico (barra más delgada y letra más chica en el catálogo con textos largos).
#' @keywords internal
.lam_subtitulo_aire <- function(titulo, sub) {
  s <- trimws(as.character(sub %||% "")[1]); if (is.na(s) || !nzchar(s)) return(0)
  t <- trimws(as.character(titulo %||% "")[1]); if (is.na(t)) t <- ""
  n <- max(1L, .lam_lineas_tinta(t, .lam_titulo_ancho(), .lam_titulo_pt(t), TRUE))
  if (n >= 2L) return(0)
  yt <- .std_valor("ppt", "geometria", "titulo_y"); pt <- .std_pt("subtitulo")
  fondo <- yt + 0.6 + max(1L, .lam_lineas_tinta(s, .lam_titulo_ancho(), pt, FALSE)) * pt * 1.2 / 72
  max(0, min(.std_valor("ppt", "geometria", "titulo_sube_dos_lineas") %||% 0, .std_valor("ppt", "geometria", "zona_datos_y0") - fondo))
}


#' Cuánto bajar la zona de datos para que las cabeceras del gráfico no pisen el subtítulo (pulgadas, 0 si caben)
#'
#' Varias láminas nativas dibujan su cabecera hasta 0.35 in por encima de la zona de datos: los rótulos "En desacuerdo"
#' y "De acuerdo" de las divergentes, el título del eje de los cuadrantes y la leyenda de la dispersión. Con un título de una línea el subtítulo termina hacia 1.25 in y hay
#' sitio. Con un título de dos líneas el subtítulo termina en el borde de la zona (1.65 in) y esas cabeceras lo pisaban
#' (recetario, láminas 48, 49, 56 y 81). Se baja solo lo que falta para dejar ese alto libre.
#' @keywords internal
.lam_cabecera_desplazo <- function(titulo, sub) {
  s <- trimws(as.character(sub %||% "")[1]); if (is.na(s)) s <- ""
  # Sin subtítulo cuenta el fondo del título: uno de tres líneas termina en el borde de la zona y el título del eje del
  # boxplot, el de los cuadrantes o el distintivo de las citas se montaban sobre su tercera línea (auditoría de
  # desbordes, 2026-12-19). Con una o dos líneas queda sitio y no cambia nada.
  libre <- .std_valor("ppt", "geometria", "zona_datos_y0") - .lam_titulo_fondo(titulo, if (nzchar(s)) s else NULL)
  falta <- 0.35 - libre
  if (falta <= 0.02) 0 else round(falta, 3)
}

#' El texto de un título o subtítulo, venga como cadena o como elemento de texto del motor
#' @keywords internal
.lam_texto_plano <- function(x) {
  if (inherits(x, "ppt_element_text")) x <- x$text
  if (is.character(x) && length(x)) x[1] else NULL
}
