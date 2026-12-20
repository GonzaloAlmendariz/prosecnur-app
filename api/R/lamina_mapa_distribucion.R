# =============================================================================
# lamina_mapa_distribucion.R — la lámina del mapa de distribución (especificación aprobada, Gonzalo, 2026-11-03)
# =============================================================================
#
# «Especificación aprobada para el motor» (Maqueta de mapas dependientes, CCSS 2026): encima de cada tarjeta va sólo la
# pregunta, en una línea; la tarjeta usa el alto de la lámina. El mapa ocupa la parte izquierda de su tarjeta, con la
# leyenda debajo (bloques de clase, «Sin encuestados» y, si hay, el rayado de otra respuesta). La lista lleva por fila el
# nombre a la izquierda y «N (%)» en negrita a la derecha; debajo, una barra de 11 px del color de su clase sobre una pista
# del 100 %. Las filas se reparten en el alto (54 px como máximo) y la última, «Otros distritos (n)» u «Otras regiones (n)»,
# va en gris; si queda un solo elemento fuera, se muestra él. Sin título de ranking, sin notas grises y la base al pie.
# Medidas en px del lienzo de la maqueta (1600 × 900 para 13.333 × 7.5 in).

.LAM_MAPA_PX <- 13.333 / 1600

#' Geometría vertical de las tarjetas del mapa (in): dónde va la pregunta y de dónde a dónde la tarjeta
#'
#' Revisión v7, lámina 19 (Gonzalo, 2026-11-04): «aprovechar mejor el alto para que entre aunque sea una barra más». Sin
#' subtítulo, la tarjeta sube 0.15 in (la pregunta queda bajo el título, lejos del logo) y baja hasta 0.11 in del pie
#' («Base:» empieza en `composicion.pie.base_y`): 0.36 in más, una fila más de la lista.
#' @param sub ¿Lleva subtítulo la lámina? Entonces conserva el arranque de la zona de datos.
#' @keywords internal
.lam_mapa_franja <- function(sub = NULL, titulo = NULL, con_pregunta = TRUE) {
  y0 <- .std_geom("zona_datos_y0") - (if (!is.null(sub) && nzchar(sub)) 0.03 else 0.18)
  y1 <- .std_comp("pie", "base_y") - 0.11
  # Catálogo, ronda 3: con un título de dos líneas y subtítulo, la pregunta pisaba el subtítulo y la tarjeta lo tocaba.
  # La pregunta (o, sin ella, la tarjeta) va 0.12 in bajo el fondo del bloque del título, y la tarjeta cede ese alto.
  if (!is.null(titulo)) {
    piso <- .lam_titulo_fondo(titulo, sub) + 0.12
    y0 <- max(y0, piso + (if (isTRUE(con_pregunta)) 0.3 else 0))
  }
  list(y_preg = y0 - 0.3, y0 = y0, y1 = y1)
}

#' La pregunta encima de una tarjeta: en una línea, en negrita
#'
#' La caja mide una línea (0.3 in); si el texto no cabe a 11 pt, baja de medio en medio punto hasta 9 pt (CCSS v7.34,
#' "Presencia de cada persona en la crianza": la segunda línea quedaba tapada por la tarjeta).
#' @keywords internal
.lam_mapa_pregunta <- function(lz, texto, x, y, w) {
  if (is.null(texto) || !nzchar(texto)) return(invisible(lz))
  pt <- 11
  while (pt > 9 && .lam_ancho_tinta(texto, pt, TRUE) > w) pt <- pt - 0.5
  .lam_txt(lz, texto, x - 0.1, y, w + 0.2, 0.3, pt, .std_color("azul"), bold = TRUE, nombre = "mapa:pregunta")
}

#' ¿La leyenda va en dos filas? Cuando los bloques de clase no tienen al menos 0.5 in con los extras en la misma fila
#' @keywords internal
.lam_mapa_dist_leyenda_filas <- function(espec, w, pt = 8) {
  ex <- espec$leyenda_extras %||% data.frame(texto = "Sin encuestados", tipo = "vacio", stringsAsFactors = FALSE)
  w_ex <- pmax(0.75, .lam_ancho_tinta(ex$texto, pt) * 1.08 + 0.2)
  paso <- (w - sum(w_ex) - nrow(ex) * 10 * .LAM_MAPA_PX) / max(1L, length(espec$clases$colores))
  # `leyenda_paso_min`: el bloque que pide la espec para que su rango quepa en una línea (los del mapa de resultado son más largos).
  if (paso >= max(0.5, espec$leyenda_paso_min %||% 0)) 1L else 2L
}

#' Leyenda bajo el mapa: título, bloques de clase con su rango y los extras («Sin encuestados» y el rayado de cada otra
#' respuesta). Si los bloques no caben con los extras, los extras van en una segunda fila, centrados.
#' @param x,y,w Franja de la leyenda (in). @keywords internal
.lam_mapa_dist_leyenda <- function(lz, espec, x, y, w, pt = 8) {
  M <- .MAPA_DIST(); P <- .LAM_MAPA_PX; cl <- espec$clases
  ex <- espec$leyenda_extras %||% data.frame(texto = "Sin encuestados", tipo = "vacio", stringsAsFactors = FALSE)
  if (is.null(ex$grupo)) ex$grupo <- NA_integer_
  if (nzchar(espec$leyenda_titulo %||% "")) .lam_txt(lz, espec$leyenda_titulo, x, y, w, 0.24, pt, .MAPA_DIST()$guia, bold = TRUE, align = "center", nombre = "mapa:leyenda_titulo")
  n <- length(cl$colores)
  w_ex <- pmax(0.75, .lam_ancho_tinta(ex$texto, pt) * 1.08 + 0.2)
  hueco <- 10 * P
  dos <- .lam_mapa_dist_leyenda_filas(espec, w, pt) == 2L
  # Sin clases (mapa por zonas: la lista hace de leyenda) los extras van solos, centrados en la primera fila.
  paso <- if (n == 0L) 0 else if (dos) w / n else (w - sum(w_ex) - nrow(ex) * hueco) / n
  yb <- y + 0.25; hb <- 0.16
  for (j in seq_len(n)) {
    xj <- x + (j - 1) * paso
    .lam_caja(lz, xj, yb, paso - 0.01, hb, cl$colores[j], nombre = "leyenda:clase")
    .lam_txt(lz, cl$rotulos[j], xj - 0.05, yb + hb + 0.02, paso + 0.1, 0.22, pt - 0.5, .MAPA_DIST()$guia, align = "center", nombre = "leyenda:rango")
  }
  if (n == 0L) xe <- x + (w - sum(w_ex) - (nrow(ex) - 1) * hueco) / 2 - hueco
  else if (dos) { xe <- x + (w - sum(w_ex) - (nrow(ex) - 1) * hueco) / 2 - hueco; yb <- yb + hb + 0.25 } else xe <- x + n * paso
  for (j in seq_len(nrow(ex))) {
    xe <- xe + hueco
    otra <- identical(ex$tipo[j], "otra")
    .lam_caja(lz, xe, yb, w_ex[j], hb, if (otra) M$otra else M$vacio, nombre = if (otra) "leyenda:otra" else "leyenda:extra",
              borde = if (otra) M$otra else M$vacio_borde, borde_pt = 0.75)
    if (otra) .lam_mapa_dist_rayas_caja(lz, xe, yb, w_ex[j], hb, sentido = if (is.na(ex$grupo[j]) || ex$grupo[j] %% 2) 1 else -1)
    .lam_txt(lz, ex$texto[j], xe - 0.05, yb + hb + 0.02, w_ex[j] + 0.1, 0.22, pt - 0.5, .MAPA_DIST()$guia, align = "center", nombre = "leyenda:texto")
    xe <- xe + w_ex[j]
  }
  invisible(lz)
}

#' Alto (in) de la leyenda bajo el mapa, con su aire arriba y abajo: título, bloques y rótulos; con dos filas, la segunda
#'
#' Revisión v7, lámina 12: «la leyenda se corta abajo». El alto de dos filas (132 px) no alcanzaba para los rótulos de la
#' segunda; ahora sale de la misma geometría que dibuja `.lam_mapa_dist_leyenda`.
#' @keywords internal
.lam_mapa_dist_leyenda_alto <- function(filas) {
  P <- .LAM_MAPA_PX; hb <- 0.16
  10 * P + 0.25 + hb + 0.02 + 0.22 + (if (filas == 2L) hb + 0.25 else 0) + 10 * P
}

#' Ancho (in) de la fila de extras de la leyenda, con sus huecos
#' @keywords internal
.lam_mapa_dist_leyenda_ancho_extras <- function(espec, pt = 8) {
  ex <- espec$leyenda_extras %||% data.frame(texto = "Sin encuestados", tipo = "vacio", stringsAsFactors = FALSE)
  sum(pmax(0.75, .lam_ancho_tinta(ex$texto, pt) * 1.08 + 0.2)) + (nrow(ex) - 1) * 10 * .LAM_MAPA_PX
}

#' Rayas a 45° dentro de una caja de la leyenda (la muestra del rayado de otra respuesta)
#' @keywords internal
.lam_mapa_dist_rayas_caja <- function(lz, x, y, w, h, paso = 0.06, sentido = 1) {
  for (c0 in seq(x - h, x + w, by = paso)) {
    # La raya sube 45° desde el borde inferior («/») o baja («\\»); se recorta a la caja.
    x1 <- max(x, c0); x2 <- min(x + w, c0 + h)
    if (x2 - x1 < 0.005) next
    if (sentido > 0) .lam_linea(lz, x1, y + h - (x1 - c0), x2, y + h - (x2 - c0), .MAPA_DIST()$otra_raya, pt = 0.5, nombre = "leyenda:raya")
    else .lam_linea(lz, x1, y + (x1 - c0), x2, y + (x2 - c0), .MAPA_DIST()$otra_raya, pt = 0.5, nombre = "leyenda:raya")
  }
  invisible(lz)
}

#' Las filas que caben en la lista y la fila «otros»: si queda una sola fuera, va ella; lo que no casa con el mapa y lo de
#' otra respuesta siempre van a «otros»
#' @return data.frame `nombre`, `cifra` («N (%)»), `frac` (largo de la barra sobre el 100 %), `color`, `otros` (lógico).
#' @keywords internal
.lam_mapa_dist_filas <- function(espec, cupo) {
  M <- .MAPA_DIST(); li <- espec$lista; ex <- espec$extra %||% data.frame(nombre = character(0), n = integer(0))
  base <- max(1, espec$base)
  hay_extra <- nrow(ex) > 0
  cupo <- max(1L, cupo - (if (hay_extra) 1L else 0L))
  if (nrow(li) == cupo + 1L && !hay_extra) cupo <- cupo + 1L
  top <- utils::head(li, cupo); resto <- li[-seq_len(min(nrow(li), cupo)), , drop = FALSE]
  # `paste0` con un vector vacío devuelve « ()»: sin filas, la tabla sale vacía (un mapa sin encuestados).
  out <- data.frame(nombre = top$nombre, cifra = if (nrow(top)) paste0(top$valor, " (", top$pct, ")") else character(0),
                    frac = top$n / base, color = top$color, otros = rep(FALSE, nrow(top)), stringsAsFactors = FALSE)
  n_otros <- sum(resto$n) + sum(ex$n); k <- nrow(resto) + nrow(ex)
  if (k > 0) {
    # Una sola respuesta fuera del mapa (Extranjero) se nombra ella misma, en gris, en vez de "Fuera del mapa (1)".
    solo <- if (k == 1L && !length(espec$zonas)) as.character(c(resto$nombre, ex$nombre))[1] else NA_character_
    out <- rbind(out, data.frame(nombre = if (!is.na(solo) && nzchar(solo)) solo else sprintf("%s (%d)", espec$otros_rotulo %||% "Otros", k),
                                 cifra = paste0(n_otros, " (", .mapa_dist_pct(n_otros, base), ")"), frac = n_otros / base,
                                 color = M$otros_barra, otros = TRUE, stringsAsFactors = FALSE))
  }
  out
}

#' La lista del mapa: nombre y «N (%)» en una línea y, debajo, la barra sobre su pista
#' @keywords internal
.lam_mapa_dist_lista <- function(lz, espec, x, y, w, h, pt = 8.5) {
  M <- .MAPA_DIST(); P <- .LAM_MAPA_PX
  # Revisión v7, lámina 19: «aprovechar mejor el alto para que entre aunque sea una barra más». La fila mínima baja de 44 a
  # 38 px: la barra va pegada al nombre (0.21 in) y entre filas queda el aire justo.
  cupo <- max(1L, floor(h / (38 * P)))
  f <- .lam_mapa_dist_filas(espec, cupo)
  # La letra se ajusta al ancho para que nombre y cifra quepan en una línea (lista angosta de dos mapas), hasta 7 pt.
  pide <- max(.lam_ancho_tinta(f$nombre, 1) + .lam_ancho_tinta(f$cifra, 1, TRUE) * 1.05)
  if (is.finite(pide) && pide > 0) pt <- max(7, min(pt, (w - 0.42) / pide))
  if (!nrow(f)) { .lam_txt(lz, "Ningún área tiene encuestados.", x, y, w, 0.3, pt, M$texto, nombre = "mapa:vacio"); return(invisible(lz)) }
  fila <- min(54 * P, h / nrow(f)); hb <- 11 * P; dy_barra <- 0.21
  holgura <- if (!length(espec$zonas)) .lam_mapa_lista_holgura(nrow(f), h, pt, w, pide)
  if (!is.null(holgura)) { fila <- holgura$fila; hb <- holgura$hb; dy_barra <- holgura$dy_barra; pt <- holgura$pt; y <- y + holgura$y_off }
  if (length(espec$zonas)) {
    # Mapa por zonas (graficos_mapa_distribucion_zonas.R): pocas filas; van más altas, a 11 pt y centradas en la tarjeta,
    # en vez de cinco filas apretadas arriba y la tarjeta vacía abajo (CCSS v7.39).
    pt <- max(pt, min(11, (w - 0.42) / max(1e-9, pide))); fila <- min(0.8, h / nrow(f)); hb <- 0.16; dy_barra <- 0.3
    y <- y + (h - nrow(f) * fila) / 2
  }
  for (k in seq_len(nrow(f))) {
    yk <- y + (k - 1) * fila
    col_t <- if (f$otros[k]) M$otros_texto else M$texto
    wc <- .lam_ancho_tinta(f$cifra[k], pt, TRUE) * 1.05 + 0.26   # con los 0.2 in de márgenes de la caja: no se parte
    .lam_txt(lz, f$nombre[k], x - 0.1, yk, w - wc + 0.15, 0.24, pt, col_t, nombre = if (f$otros[k]) "mapa:otros" else "mapa:distrito")
    .lam_txt(lz, f$cifra[k], x + w - wc + 0.1, yk, wc, 0.24, pt, col_t, bold = TRUE, align = "right", nombre = "mapa:valor")
    .lam_caja(lz, x, yk + dy_barra, w, hb, M$pista, nombre = "mapa:barra_fondo")
    .lam_caja(lz, x, yk + dy_barra, max(1.5 * P, w * min(1, f$frac[k])), hb, f$color[k], nombre = "mapa:barra")
  }
  invisible(lz)
}

#' Filas de la lista cuando sobra alto: más altas, con letra y barra algo mayores, y el bloque centrado en la tarjeta
#'
#' Con pocas áreas (seis distritos de un estudio, doce de una provincia) las filas de 54 px dejaban media tarjeta vacía
#' abajo. Si las filas caben a más de 54 px, crecen hasta 0.62 in, la letra sube hasta 10 pt (si el ancho lo deja) y la
#' barra hasta 15 px; lo que aún sobre se reparte arriba y abajo. Con muchas filas no cambia nada.
#' @return `NULL` si no sobra alto; si no, `fila`, `hb`, `dy_barra`, `pt` e `y_off` (in).
#' @keywords internal
.lam_mapa_lista_holgura <- function(n, h, pt, w, pide = NA_real_) {
  P <- .LAM_MAPA_PX
  if (!n || h / n <= 54 * P + 1e-9) return(NULL)
  fila <- min(0.62, h / n)
  t <- (fila - 54 * P) / (0.62 - 54 * P)               # 0 con 54 px, 1 con 0.62 in
  pt_max <- if (is.finite(pide) && pide > 0) (w - 0.42) / pide else Inf
  pt2 <- max(pt, min(pt + 1.5 * t, pt_max))
  hb <- (11 + 4 * t) * P
  list(fila = fila, hb = hb, dy_barra = 0.21 + 0.06 * t, pt = pt2, y_off = (h - n * fila) / 2)
}

#' ¿Fija el plan el ancho del mapa (`ancho_mapa`)?
#' @keywords internal
.lam_mapa_dist_ancho_fijo <- function(espec) is.numeric(espec$ancho_mapa) && length(espec$ancho_mapa) == 1L && is.finite(espec$ancho_mapa)

#' Ancho (in) del mapa cuando va solo en su tarjeta (un mapa junto a su filtro, o la lámina del mapa suelto)
#'
#' Gonzalo, 2026-11-04: «el mapa debería tener ancho configurable; el mapa del Perú debe tener menos ancho porque no lo
#' necesita y le da más espacio a otras cosas como las barras, cuando está solo» y luego «que el zoom siempre sea preciso».
#' Con `ancho_mapa` manda el plan; si no, el mapa toma el ancho que su alto pide (Perú o Lima), nunca más que el de la
#' maqueta ni menos del 30 % de la tarjeta. El alto del mapa depende de la leyenda, que depende del ancho: dos vueltas.
#' @param w_def Ancho de la maqueta. @param h Alto de la tarjeta. @param w_tarjeta Ancho sobre el que se mide `ancho_mapa`.
#' @keywords internal
.lam_mapa_dist_ancho_mapa <- function(espec, w_def, h, w_tarjeta) {
  if (.lam_mapa_dist_ancho_fijo(espec)) return(w_tarjeta * espec$ancho_mapa)
  P <- .LAM_MAPA_PX; wm <- w_def
  # La leyenda va bajo el mapa: su fila de extras («Sin encuestados» y los rayados) pone el piso del ancho.
  w_min <- max(w_tarjeta * 0.3, .lam_mapa_dist_leyenda_ancho_extras(espec) + 30 * P)
  for (i in 1:2) {
    h_map <- h - .lam_mapa_dist_leyenda_alto(.lam_mapa_dist_leyenda_filas(espec, wm - 30 * P))
    wm <- min(w_def, max(w_min, .mapa_dist_ancho_natural(espec, h_map - P, .mapa_dist_pt("lamina")) + 2 * P))
  }
  wm
}

#' El mapa de distribución en una tarjeta: el mapa a la izquierda, la leyenda debajo y la lista a la derecha
#'
#' `modo = "ancho"` (un mapa junto a su filtro): la leyenda va bajo el mapa y la lista usa todo el alto. `modo = "angosto"`
#' (dos mapas): la leyenda cruza la tarjeta y la lista termina encima de ella. Lo usan la lámina del filtro con sus mapas
#' (lamina_filtro_mapa.R) y, con `modo = "solo"`, la del mapa suelto (mapa y lista en tarjetas separadas).
#' @param x,y,w,h La tarjeta (in). @param lista Quién dibuja la lista (el mapa de resultado lista todos sus distritos,
#'   lamina_mapa_resultado_tarjeta.R). @return `doc` con la tarjeta, el mapa, la leyenda y la lista.
#' @keywords internal
.lam_mapa_dist_en_caja <- function(doc, espec, x, y, w, h, modo = c("ancho", "angosto", "solo"), w_lista = NULL,
                                   lista = .lam_mapa_dist_lista) {
  modo <- match.arg(modo); P <- .LAM_MAPA_PX
  if (identical(modo, "solo")) {
    wm <- w; xl <- x + w + 20 * P; wl <- w_lista %||% 4
  } else {
    wm <- w * (if (identical(modo, "ancho")) 600 / 1090 else 290 / 534)
    if (identical(modo, "ancho")) wm <- .lam_mapa_dist_ancho_mapa(espec, wm, h, w)
    # Revisión v7, lámina 19: el Perú es alto y angosto; en la tarjeta angosta el mapa toma el ancho que su alto pide,
    # siempre que la lista conserve el que su fila más ancha necesita a 7 pt en una línea.
    if (identical(modo, "angosto") && .lam_mapa_dist_ancho_fijo(espec)) wm <- w * espec$ancho_mapa
    else if (identical(espec$area, "peru") && identical(modo, "angosto")) {
      h_est <- h - .lam_mapa_dist_leyenda_alto(.lam_mapa_dist_leyenda_filas(espec, w - 30 * P))
      f <- .lam_mapa_dist_filas(espec, max(1L, floor((h_est - 30 * P) / (38 * P))))
      wl_min <- if (nrow(f)) max(.lam_ancho_tinta(f$nombre, 1) + .lam_ancho_tinta(f$cifra, 1, TRUE) * 1.05) * 7 + 0.5 else 1
      tope <- w - wl_min - 33 * P
      wm <- max(wm, min(tope, .mapa_dist_ancho_natural(espec, h_est - P, .mapa_dist_pt("lamina")) + 2 * P))
    } else if (identical(modo, "angosto")) {
      # Zoom preciso también con dos mapas: si el mapa pide menos ancho que el de la maqueta, el resto va a la lista.
      h_est <- h - .lam_mapa_dist_leyenda_alto(.lam_mapa_dist_leyenda_filas(espec, w - 30 * P))
      wm <- min(wm, max(w * 0.3, .mapa_dist_ancho_natural(espec, h_est - P, .mapa_dist_pt("lamina")) + 2 * P))
    }
    xl <- x + wm + (if (identical(modo, "ancho")) 30 else 17) * P
    wl <- x + w - xl - (if (identical(modo, "ancho")) 30 else 16) * P
  }
  ley_w <- if (identical(modo, "angosto")) w - 30 * P else wm - 30 * P
  h_ley <- .lam_mapa_dist_leyenda_alto(.lam_mapa_dist_leyenda_filas(espec, ley_w))   # dos filas de leyenda: el mapa cede ese alto
  h_map <- h - h_ley
  lz <- .lam_lienzo()
  .lam_caja(lz, x, y, w, h, "#FFFFFF", nombre = "mapa:tarjeta", borde = .MAPA_DIST()$tarjeta_borde, borde_pt = 0.75)
  if (identical(modo, "solo")) .lam_caja(lz, xl, y, wl, h, "#FFFFFF", nombre = "mapa:lista_tarjeta", borde = .MAPA_DIST()$tarjeta_borde, borde_pt = 0.75)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:mapa:fondo")
  panel <- .mapa_dist_panel_gg(espec, wm - 2 * P, h_map - P, .mapa_dist_pt("lamina"))
  doc <- officer::ph_with(doc, rvg::dml(ggobj = panel, bg = "transparent", fonts = list(sans = .std_pt("fuente"))),
                          location = officer::ph_location(left = x + P, top = y + P, width = wm - 2 * P, height = h_map - P,
                                                          newlabel = "prosecnur:grafico:mapa"))
  lz <- .lam_lienzo()
  .lam_mapa_dist_leyenda(lz, espec, x + 15 * P, y + h_map + 10 * P, ley_w)
  y_l <- y + 18 * P
  h_l <- if (identical(modo, "angosto")) h_map - 30 * P else h - 42 * P
  if (identical(modo, "solo")) lista(lz, espec, xl + 24 * P, y_l, wl - 48 * P, h_l)
  else lista(lz, espec, xl, y_l, wl, h_l)
  .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:mapa:panel")
}

#' Lámina del mapa de distribución (V5 de la especificación): la pregunta, el mapa con su leyenda y, al lado, la lista
#' @keywords internal
.lam_laminas_mapa_distribucion <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                           layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; P <- .LAM_MAPA_PX
  ml <- g_("margen_izq"); ancho <- g_("ancho") - ml - g_("margen_der")
  # La pregunta sobre la tarjeta no repite el título de la lámina (CCSS v7.39, zona de residencia: el gráfico lleva el
  # título para el Word y la lámina lo decía dos veces).
  if (!is.null(espec$pregunta) && identical(.lam_clave(espec$pregunta), .lam_clave(titulo %||% ""))) espec$pregunta <- NULL
  fr <- .lam_mapa_franja(sub, titulo, con_pregunta = !is.null(espec$pregunta) && nzchar(espec$pregunta))
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  wm <- .lam_mapa_dist_ancho_mapa(espec, ancho * 860 / 1490, fr$y1 - fr$y0, ancho)
  if (!is.null(espec$pregunta) && nzchar(espec$pregunta)) {
    lz <- .lam_lienzo(); .lam_mapa_pregunta(lz, espec$pregunta, ml, fr$y_preg, ancho)
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:mapa:pregunta")
  }
  doc <- .lam_mapa_dist_en_caja(doc, espec, ml, fr$y0, wm, fr$y1 - fr$y0, modo = "solo", w_lista = ancho - wm - 20 * P)
  base <- paste(c(if (!is.null(base) && nzchar(base)) sub("\\.?\\s*$", ".", base), espec$nota_pie), collapse = " ")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}
