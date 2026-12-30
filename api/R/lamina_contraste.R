# =============================================================================
# lamina_contraste.R — contraste de públicos y panorama, con formas nativas (ADR 0134)
# =============================================================================
#
# Las dos láminas de puntos del resumen ejecutivo de Formación General de Arte y Diseño 2026 comparten geometría:
# rótulos a la izquierda, el área de puntos al centro con bandas alternas y una tabla lateral FUERA del área del
# gráfico, con encabezados. El contraste (`contraste/1`, graficos_espec_contraste.R) lleva «Diferencia» y «Base» con
# una columna por grupo; el panorama (`panorama/1`, graficador_panorama.R), «Mediana» y «Bajo 60%».
#
# Cada marca es una forma de PowerPoint (círculo, cuadrado, triángulo o rombo) con borde blanco: la forma distingue
# los grupos aunque la lámina se imprima en blanco y negro.

#' Tono a medio camino entre un color y el blanco (bandas y segmentos suaves)
#' @keywords internal
.lam_aclarar <- function(col, t = 0.5) grDevices::colorRampPalette(c(col, "#FFFFFF"))(101)[round(t * 100) + 1L]

#' Borde superior de un texto de `size` pt para que su línea quede centrada en `yc`
#' @keywords internal
.lam_y_centrada <- function(yc, size, lineas = 1L) yc - lineas * size * 1.2 / 144 - 0.05

#' Marca de un grupo: su forma centrada en (x, y), de `d` pulgadas, con borde blanco
#' @keywords internal
.lam_marca <- function(lz, forma, x, y, d, col, nombre = "marca") {
  d2 <- if (identical(forma, "triangle") || identical(forma, "diamond")) d * 1.15 else if (identical(forma, "rect")) d * 0.92 else d
  .lam_caja(lz, x - d2 / 2, y - d2 / 2, d2, d2, col, nombre = nombre, geom = forma, borde = "#FFFFFF", borde_pt = 1)
}

#' Geometría común: ancho de rótulos, tabla lateral y área de puntos
#'
#' @param rotulos Rótulos de fila. @param cols Lista de columnas de la tabla, cada una `list(encabezado, textos, ancho)`.
#' @return Lista con `wrot`, `xl`, `xr` (área de puntos), `xt` (inicio de la tabla) y `xs` (centro de cada columna).
#' @keywords internal
.lam_puntos_marco <- function(rotulos, anchos_tabla, size_rot = 12, bold_rot = FALSE, tope_rot = 3.8) {
  g_ <- .std_geom; ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der")
  tinta <- max(vapply(rotulos, function(t) .lam_ancho_tinta(t, size_rot, bold_rot), 0))
  wrot <- min(tope_rot, max(1.4, tinta + 0.25))
  xt <- fin - sum(anchos_tabla)
  xs <- xt + cumsum(anchos_tabla) - anchos_tabla / 2
  list(wrot = wrot, xl = ml + wrot + 0.25, xr = xt - 0.5, xt = xt, xs = xs, fin = fin, ml = ml)
}

#' Ancho de una columna de la tabla lateral: lo que pide su texto más ancho, con aire
#' @keywords internal
.lam_puntos_ancho_col <- function(encabezado, textos, size = 10.5, piso = 1.0) {
  max(piso, .lam_ancho_tinta(encabezado, 10.5, TRUE) + 0.3, max(vapply(textos, function(t) .lam_ancho_tinta(t, size, FALSE), 0)) + 0.3)
}

#' Eje de porcentaje: guías verticales y su cifra debajo
#' @keywords internal
.lam_puntos_eje <- function(lz, px, eje, y0, y1, cada = 1L) {
  vs <- seq(eje[["lo"]], eje[["hi"]], by = eje[["paso"]])
  for (i in seq_along(vs)) {
    v <- vs[i]
    .lam_caja(lz, px(v) - 0.003, y0, 0.006, y1 - y0, .std_color("filete"), nombre = "puntos:guia")   # P10: se ve sobre el gris, como en las pesas
    # `cada`: en un área angosta (una ranura) se rotula una guía de cada `cada`, desde la primera.
    if ((i - 1L) %% cada == 0L) .lam_txt(lz, paste0(format(v, trim = TRUE), "%"), px(v) - 0.4, y1 + 0.04, 0.8, 0.26, 11, .std_color("texto_suave"), align = "center", nombre = "puntos:eje")
  }
  .lam_caja(lz, px(eje[["lo"]]), y1 - 0.004, px(eje[["hi"]]) - px(eje[["lo"]]), 0.008, .std_color("filete"), nombre = "puntos:base_eje")
}

#' Leyenda de marcas arriba a la izquierda del área de puntos
#' @keywords internal
.lam_puntos_leyenda <- function(lz, x, y, rotulos, colores, formas, nombres = rotulos) {
  casos <- .lam_leyenda_casos(rotulos, nombres)   # los casos del público, en letra secundaria (lamina_rotulo_casos.R)
  for (i in seq_along(rotulos)) {
    .lam_marca(lz, formas[i], x + 0.07, y + 0.15, 0.13, colores[i], nombre = "leyenda:marca")
    w <- .lam_ancho_tinta(rotulos[i], 10.5, FALSE) + 0.25
    .lam_txt_casos(lz, if (nzchar(casos[i])) nombres[i] else rotulos[i], casos[i], x + 0.14, y, w + 0.1, 0.3, 10.5,
                   nombre = "leyenda:texto", aire = " ")
    x <- x + 0.14 + w + 0.25
  }
  invisible(x)
}

#' Ancho visible de la leyenda de marcas (`.lam_puntos_leyenda`): de la primera marca al final del último rótulo
#' @keywords internal
.lam_puntos_leyenda_ancho <- function(rotulos) {
  if (!length(rotulos)) return(0)
  sum(0.24 + .lam_ancho_tinta(rotulos, 10.5, FALSE)) + 0.4 * (length(rotulos) - 1L)
}

#' Dónde arranca la leyenda centrada en `xc` sin entrar en la columna que empieza en `tope` ni pasar de `piso` (in)
#' @keywords internal
.lam_puntos_leyenda_x <- function(rotulos, xc, tope, piso) {
  wl <- .lam_puntos_leyenda_ancho(rotulos)
  max(piso, min(xc - wl / 2, tope - wl))
}

#' Columnas de la tabla lateral del contraste: «Diferencia» y, si la base va en la tabla, una por grupo
#' @keywords internal
.lam_contraste_anchos <- function(espec) {
  if (identical(.dif_dibujo(espec), "barras")) return(numeric(0))
  con_base <- identical(espec$base_en %||% "tabla", "tabla")
  c(if (isFALSE(espec$mostrar_diferencia)) 0 else 1.2, if (con_base) vapply(seq_along(espec$grupos), function(j) .lam_puntos_ancho_col(espec$grupos[j], espec$bases[, j]), 0))
}

#' Geometría del contraste con sus rótulos: letra, ancho de la columna, alto de cada fila y rótulos recortados
#'
#' ADR 0135, oleada 5 y S4/S5 (Arte, 2026-11-09): un rótulo va entero en hasta cuatro líneas (nunca «…») y su fila
#' crece lo que el rótulo pide; el resto del alto se reparte por igual. La columna mide lo que piden los rótulos con la
#' tinta real, de la letra de la lámina (11.5 pt) al piso de 10.5 pt, y el área de puntos toma el resto, nunca menos de
#' 3.5 in (`.lam_rotulos_columna`). Si las filas no caben, la lámina no cabe.
#' @return Lista con `cabe` y, si cabe, `size`, `m` (marco de `.lam_puntos_marco`), `alturas`, `u`, `pasos`, `textos`,
#'   `recortados`, `anchos`, `cab`, `zona0` y `zona1`.
#' @param titulo,sub Los de la lámina: el bloque arranca bajo ellos (P13). Sin título (la consulta de si cabe, que no lo
#'   conoce) arranca en la zona de datos, que queda más abajo que el fin de un título de una o dos líneas: lo que cabe
#'   ahí cabe también bajo el título.
#' @keywords internal
.lam_contraste_geom <- function(espec, titulo = NULL, sub = NULL) {
  g_ <- .std_geom
  n <- length(espec$rotulos); barras <- identical(.dif_dibujo(espec), "barras")
  anchos <- .lam_contraste_anchos(espec); con_base <- length(anchos) > 1L
  secc <- .cgr_secciones_de(espec$opciones, n)
  m <- .lam_puntos_marco(espec$rotulos, anchos, size_rot = 11.5, tope_rot = 3.8)
  if (barras) m$xr <- m$fin
  # El gráfico empieza en el inicio común (lamina_inicio.R) y solo pasa al escalón siguiente si algún rótulo no cabe en su fila.
  # Con más filas largas de las que admite el último escalón, el gráfico cede hasta 3.5 in antes de dejar filas fuera.
  x_max <- m$xr - 3.5; pasos <- .lam_inicio_pasos(c(espec$rotulos, espec$serie$rotulos), 12); pasos <- c(pasos[pasos < x_max - 1e-6], x_max); w_min <- pasos[1] - 0.25 - m$ml
  b <- if (barras) .dif_barras_geom(espec, m$ml + w_min + 0.25, m$fin)
  # La leyenda (izquierda) y el encabezado «Diferencia» (derecha) no se cruzan: sin columnas de base comparten franja.
  cab <- if (barras) b$cab else if (con_base) 0.95 else 0.6
  # P13 (Gonzalo, 2026-11-09, como la escala del resumen): el bloque arranca bajo el título con el aire de la casa.
  zona0 <- if (is.null(titulo)) g_("zona_datos_y0") - 0.05 else .lam_titulo_fin(titulo, sub) + .LAM_AIRE_BAJO_TITULO_IN
  zona1 <- g_("contenido_y1") - 0.35
  disponible <- zona1 - zona0 - cab - 0.36 * length(secc)
  piso <- .dif_alto_fila(espec)
  alto <- function(nl, size) {
    lh <- size * 1.2 / 72
    # P15: cada pregunta mide su contenido (su rótulo o sus puntos con sus cifras, lo mayor) más un hueco común
    # (lamina_filas_hueco.R). S6: en una serie se reparte el alto como si la lámina llevara las preguntas de la más larga.
    contenido <- pmax(nl * lh, piso)
    hu <- .lam_filas_hueco_uniforme(.lam_contraste_serie_contenido(espec, contenido, max(piso, lh)), disponible, hueco_min = if (piso > 0.3) 0.01 else 0.05,
                                    hueco_max = max(0.05, 0.72 - max(piso, lh)))
    if (is.null(hu)) return(NULL)
    hu$alturas <- hu$alturas[seq_along(contenido)]
    list(u = min(hu$alturas), alturas = hu$alturas, contenido = contenido, hueco = hu$hueco)
  }
  # S4 y S5: los rótulos van enteros y sin «…», medidos con la tinta real (lamina_rotulos_columna.R).
  elegido <- NULL
  for (x in pasos) {
    w <- x - 0.25 - m$ml
    elegido <- .lam_rotulos_columna(espec$rotulos, NULL, w_min = w, w_max = w, desde = 12, alto = alto, n_min = n, serie = espec$serie$rotulos)
    if (!is.null(elegido)) break
  }
  if (is.null(elegido)) return(list(cabe = FALSE))
  m$xl <- x; m$wrot <- w
  if (barras) b <- .dif_barras_geom(espec, m$xl, m$fin)
  c(list(cabe = (m$xr - m$xl) >= 3.5 - 1e-6 && .dif_nombres_caben(espec, m$xr - m$xl) && (!barras || b$cabe), m = m, barras = b, secciones = secc, anchos = anchos, cab = cab, zona0 = zona0, zona1 = zona1),
    elegido[c("size", "u", "alturas", "textos", "recortados", "contenido", "hueco", "largos")])
}

#' ¿El contraste cabe en una lámina? Hasta 14 filas y seis públicos, con sus rótulos enteros (`.lam_contraste_geom`)
#' @keywords internal
.lam_contraste_cabe <- function(espec) {
  n <- length(espec$rotulos); k <- length(espec$grupos)
  if (n < 1L || k < 2L || k > .DUMBBELL_GRUPOS_MAX || n > 14L) return(FALSE)
  isTRUE(.lam_contraste_geom(espec)$cabe)
}

#' Lámina del contraste de públicos (`contraste/1`)
#'
#' Una fila por pregunta con todos sus públicos en la misma línea, o una barra hacia el que tiene la cifra mayor
#' (lamina_diferencias.R); la «Diferencia» y la «Base» de cada grupo, en la tabla de la derecha.
#' @keywords internal
.lam_laminas_contraste <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                   layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  n <- length(espec$rotulos); k <- length(espec$grupos)
  # Letra, columna de rótulos y alto de cada fila (un rótulo de hasta tres líneas agranda su fila): .lam_contraste_geom.
  ge <- .lam_contraste_geom(espec, titulo = titulo, sub = sub)
  if (!isTRUE(ge$cabe)) ge <- .lam_contraste_geom(espec)   # un título de tres líneas: la zona de datos, como antes
  if (!isTRUE(ge$cabe)) stop("El contraste no cabe en una lámina.", call. = FALSE)
  anchos <- ge$anchos; con_base <- length(anchos) > 1L; m <- ge$m
  eje <- espec$serie$eje %||% espec$eje   # S6: el eje de la serie (lamina_contraste_grupos.R)
  px <- function(v) m$xl + (m$xr - m$xl) * (v - eje[["lo"]]) / (eje[["hi"]] - eje[["lo"]])
  dibujo <- .dif_dibujo(espec); barras <- identical(dibujo, "barras")
  cab <- ge$cab; alturas <- ge$alturas
  .lam_rotulos_largos_aviso(ge$largos)   # S4: ningún rótulo se corta (lamina_rotulos_columna.R)
  .lam_contraste_grupos_aviso(espec)      # con tres públicos o más y más de ocho preguntas (lamina_contraste_grupos.R)
  # P13: el bloque (leyenda, cabecera, filas y eje) arranca bajo el título y las filas bajan hacia el pie con el mismo hueco.
  y_ley <- ge$zona0; y0 <- y_ley + cab
  rep_ <- .cgr_repartir_filas(alturas, ge$secciones, y0); y1 <- rep_$fin; centros <- rep_$filas + alturas / 2
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  # P10 (Gonzalo, 2026-11-09: «todo debería ser transparente»): el área de puntos va sobre el fondo de la lámina.
  if (barras) .dif_barras(lz, espec, ge$barras, rep_, alturas, m$ml, y0) else .lam_puntos_eje(lz, px, eje, y0, y1)
  for (s in seq_along(ge$secciones)) .cgr_titulo_seccion(lz, ge$secciones[[s]]$texto, rep_$titulos[s], 0.36, m$ml, m$fin)
  # Separadores entre bloques de preguntas (de salida / genéricas): una línea punteada a lo ancho.
  for (s in espec$separadores %||% integer(0)) {
    ys <- rep_$filas[s] + alturas[s]
    .lam_linea(lz, m$ml, ys, m$fin, ys, .std_color("texto_tenue"), pt = 0.9, nombre = "puntos:separador", dash = "dash")
  }
  for (i in seq_len(n)) {
    yc <- centros[i] - if (identical(dibujo, "extremos")) 0.06 else 0   # los nombres van debajo de los puntos
    .lam_txt(lz, ge$textos[i], m$ml - 0.1, yc - alturas[i] / 2, m$wrot + 0.1, alturas[i], ge$size, azul, nombre = "puntos:rotulo", anclaje = "ctr")
    if (barras) next
    .dif_fila(lz, espec, i, px, yc, c(m$xl, m$xr + 0.3))
    if (!isFALSE(espec$mostrar_diferencia)) .dif_celda(lz, espec, i, m$xs[1], anchos[1], yc)
    if (con_base) for (j in seq_len(k)) .lam_txt(lz, espec$bases[i, j], m$xs[j + 1] - anchos[j + 1] / 2, .lam_y_centrada(yc, 10), anchos[j + 1], 0.26, 10, suave,
                                   align = "center", nombre = "puntos:base")
  }
  # Encabezados de la tabla, fuera del área del gráfico: «Base» sobre sus columnas con un filete, y cada grupo debajo.
  yh <- y0 - 0.34
  enc <- espec$encabezado_diferencia %||% "Diferencia"
  if (!barras && !isFALSE(espec$mostrar_diferencia) && nzchar(enc)) {
    nl <- .lam_lineas_tinta(enc, 1.3, 10.5, TRUE)
    .lam_txt(lz, enc, m$xs[1] - 0.65, yh - (nl - 1L) * 0.17, 1.3, 0.28 + (nl - 1L) * 0.17, 10.5, suave, bold = TRUE, align = "center", nombre = "tabla:encabezado")
  }
  if (con_base) {
  xb0 <- m$xt + anchos[1] + 0.08; xb1 <- m$fin
  .lam_txt(lz, "Base", xb0, yh - 0.36, xb1 - xb0, 0.28, 10.5, azul, bold = TRUE, align = "center", nombre = "tabla:encabezado")
  .lam_caja(lz, xb0, yh - 0.06, xb1 - xb0, 0.01, .std_color("filete"), nombre = "tabla:filete")
  for (j in seq_len(k)) .lam_txt(lz, espec$grupos[j], m$xs[j + 1] - anchos[j + 1] / 2, yh, anchos[j + 1], 0.28, 10.5, suave, bold = TRUE,
                                 align = "center", nombre = "tabla:encabezado")
  }
  # La leyenda lleva la base cuando no va en la tabla («Docentes (n = 115, 93%)»). P13 (Gonzalo, 2026-11-09: «La leyenda
  # debería estar centrada»): una fila centrada en la lámina; si llegara a la tabla, se corre a la izquierda.
  ley <- .dif_leyenda(espec)
  if (length(ley$textos)) .lam_puntos_leyenda(lz, .lam_puntos_leyenda_x(ley$textos, .std_geom("ancho") / 2, m$xt - 0.15, m$ml), y_ley, ley$textos,
                                              ley$colores, ley$formas, ley$nombres)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:contraste")
  # Quién menos quién va en el pie, junto a la base: la columna no tiene ancho para decirlo.
  sentido <- .contraste_sentido_nota(espec)
  # ADR 0135: con regla de preguntas, cómo se eligieron va al final de la nota («Se muestran las 13 de mayor diferencia…»).
  # Al pie, la base (y la de cada grupo); quién menos quién, el grupo chico y la regla, al analista (lamina_pie_resumen.R).
  # Tras la base, qué es el porcentaje (Gonzalo, 2026-11-10: «no hace falta especificar la diferencia, solo qué significa
  # el porcentaje en sí»); quién menos quién, el grupo chico y la regla, al analista.
  doc <- .lam_pie(doc, .lam_contraste_pie(espec, base, sentido) |>
                     .lam_unir_base(espec$nota_filas_chicas) |> .lam_unir_base(espec$nota_omitidas), folio)   # el asterisco de las filas chicas se explica en la lámina
  list(doc = por_lamina(doc), partes = 1L)
}

#' ¿El panorama cabe? Hasta ocho públicos con sus rótulos en una línea
#'
#' Con seis o más públicos cada fila baja de alto (`.lam_laminas_panorama` reparte la zona) y sigue siendo legible: el
#' tope de ocho deja filas de más de 0.45 in.
#' @keywords internal
.lam_panorama_cabe <- function(espec) {
  k <- length(espec$publicos)
  k >= 1L && k <= 8L && all(vapply(espec$publicos, function(t) .lam_ancho_tinta(t, 13, TRUE) <= 3.2, TRUE))
}

#' Lámina del panorama (`panorama/1`)
#'
#' Una fila por público con un punto por pregunta (desplazados en vertical para que no se encimen), la mediana del
#' público como una línea, la referencia punteada (sin rotular ningún «tramo crítico») y, en la tabla de la
#' derecha, la mediana y cuántas preguntas quedan bajo la referencia («16 de 73»).
#' @keywords internal
.lam_laminas_panorama <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                  layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  k <- length(espec$publicos)
  enc_bajo <- espec$encabezado_bajo
  # Gonzalo, 2026-11-09 (su mazo estirado, lámina 2): sin la columna «Bajo» el área de puntos llega hasta «Mediana»;
  # sin leyenda, el bloque arranca en la cabecera de la tabla y las filas ganan su franja.
  con_bajo <- .panorama_bool(espec$mostrar_bajo_umbral); con_ley <- .panorama_bool(espec$mostrar_leyenda)
  anchos <- c(1.2, if (con_bajo) .lam_puntos_ancho_col(enc_bajo, espec$textos_bajo, piso = 1.2))
  m <- .lam_puntos_marco(espec$publicos, anchos, size_rot = 13, bold_rot = TRUE)
  eje <- espec$eje; px <- function(v) m$xl + (m$xr - m$xl) * (v - eje[["lo"]]) / (eje[["hi"]] - eje[["lo"]])
  zona0 <- g_("zona_datos_y0") - 0.05; zona1 <- g_("contenido_y1") - 0.35
  cabeza <- if (con_ley) 0.7 else 0.36   # leyenda (0.36) y cabecera de la tabla (0.34), o sólo la cabecera
  h <- min(1.5, (zona1 - zona0 - cabeza) / k)
  y_ley <- zona0 + max(0, (zona1 - zona0 - cabeza) - h * k) / 2; y0 <- y_ley + cabeza; y1 <- y0 + h * k
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  # P10: sin panel blanco ni bandas alternas, sobre el fondo de la lámina.
  .lam_puntos_eje(lz, px, eje, y0, y1)
  ref <- espec$referencia
  if (is.finite(ref)) .lam_linea(lz, px(ref), y0, px(ref), y1, tenue, pt = 1, nombre = "panorama:referencia", dash = "dash")
  for (i in seq_len(k)) {
    yc <- y0 + (i - 0.5) * h
    .lam_txt(lz, espec$publicos[i], m$ml, .lam_y_centrada(yc, 13), m$wrot, 0.32, 13, azul, bold = TRUE, align = "right", nombre = "puntos:rotulo")
    v <- espec$valores[[i]]; xm_ <- px(espec$medianas[i]); fi <- .panorama_fila(espec$desplazamientos[[i]], px(v), xm_, h, 0.11)
    for (z in seq_along(v)) .lam_marca(lz, espec$formas[i], px(v[z]), yc + fi$dy[z], 0.11, espec$colores[i], nombre = "panorama:punto")
    if (is.finite(xm_)) .lam_caja(lz, xm_ - .PANORAMA_MEDIANA / 2, yc - fi$media, .PANORAMA_MEDIANA, 2 * fi$media, azul, nombre = "panorama:mediana")
    .lam_txt(lz, espec$textos_mediana[i], m$xs[1] - 0.6, .lam_y_centrada(yc, 13), 1.2, 0.32, 13, azul, bold = TRUE, align = "center", nombre = "puntos:diferencia")
    if (con_bajo) {
      .lam_txt(lz, espec$textos_bajo[i], m$xs[2] - anchos[2] / 2, .lam_y_centrada(yc, 11), anchos[2], 0.28, 11, suave, align = "center", nombre = "puntos:base")
    }
  }
  yh <- y0 - 0.34
  .lam_txt(lz, "Mediana", m$xs[1] - 0.6, yh, 1.2, 0.28, 10.5, suave, bold = TRUE, align = "center", nombre = "tabla:encabezado")
  if (con_bajo) .lam_txt(lz, enc_bajo, m$xs[2] - anchos[2] / 2, yh, anchos[2], 0.28, 10.5, suave, bold = TRUE, align = "center", nombre = "tabla:encabezado")
  # Leyenda: la mediana como línea y la referencia punteada.
  if (con_ley) {
    x <- m$xl - 0.05; yl <- y_ley + 0.15
    .lam_caja(lz, x, yl - 0.02, 0.4, 0.04, azul, nombre = "leyenda:mediana")
    .lam_txt(lz, "Mediana del público", x + 0.45, y_ley, 2.2, 0.3, 11, azul, nombre = "leyenda:texto")
    x <- x + 0.45 + .lam_ancho_tinta("Mediana del público", 11, FALSE) + 0.6
    if (is.finite(ref)) {
      .lam_linea(lz, x, yl, x + 0.4, yl, tenue, pt = 1, nombre = "leyenda:referencia", dash = "dash")
      .lam_txt(lz, sprintf("Referencia %s%%", format(ref, trim = TRUE)), x + 0.45, y_ley, 2.2, 0.3, 11, azul, nombre = "leyenda:texto")
    }
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:panorama")
  # Tras la base, qué es cada punto (Gonzalo, 2026-11-10); la regla, al analista (lamina_pie_resumen.R).
  doc <- .lam_pie(doc, .lam_pie_resumen(base, espec$texto_regla, valores = .lam_pie_valores(espec$indicador, tipo = "panorama")), folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' El pie del contraste: la base de cada grupo y qué es la cifra. Lo escriben igual la lámina y la vista del editor
#' @keywords internal
.lam_contraste_pie <- function(espec, base = NULL, sentido = NULL) {
  .lam_pie_resumen(base, sentido, espec$nota_grupo_chico, espec$texto_regla, en_pie = espec$nota_base, valores = .dif_nota(espec, .lam_pie_valores(espec$indicador)))
}
