# =============================================================================
# lamina_radar_costado.R — el radar con 5 o 6 públicos y la tabla angosta al costado
# =============================================================================
#
# G11 (2026-12-19) mandaba la tabla debajo o a la lámina siguiente con más de 4 públicos, porque sus columnas no cabían
# al lado. En la prueba de Acreditación (2026-12-20) Gonzalo pidió el radar a un lado y la tabla al otro, con los ejes
# partidos en dos líneas en vez de recortados con puntos suspensivos. Con 5 o 6 públicos la tabla va angosta: cada
# columna mide lo que pide la palabra más larga de su público (el encabezado se parte en dos líneas, "Estudiantes /
# de pregrado"), con la letra de la casa (no se encoge), pegada al margen derecho. El radar toma lo que queda a la
# izquierda y sus ejes llevan el nombre entero, partido por palabras. Si el encabezado o un criterio piden más de dos
# líneas, la tabla no cabe de alto o el radar queda por debajo de `.LAM_RADAR_U_MIN`, sigue G11 (debajo o siguiente).

.LAM_RADAR_COSTADO_ANGOSTA <- 6L   # públicos con la tabla angosta al costado
.LAM_RADAR_U_MIN <- 1.0            # pulgadas por unidad de radio: por debajo, el radar no se lee
.LAM_RADAR_ROT_ANGOSTA <- 1.45     # ancho de un rótulo de eje de lado con la tabla angosta (in)

#' Dónde va la tabla del radar al costado y cuánto ancho le deja al radar
#'
#' Con hasta 4 públicos, la del recetario (x = 7.25, radar de 6.6 in). Con 5 o 6, la angosta pegada al margen derecho.
#' @return `list(x, ws, cabecera, cuerpo, lineas_enc, lineas, zona_w, angosta)`.
#' @keywords internal
.lam_radar_tabla_lugar <- function(espec) {
  R <- .LAM_RADAR
  if (.lam_radar_recetario_cabe(espec)) {
    f <- .lam_radar_filas(espec)
    return(list(x = R$x_tabla, ws = .lam_radar_anchos(espec), cabecera = f$cabecera, cuerpo = f$cuerpo, lineas_enc = 1L,
                lineas = f$lineas, zona_w = R$ancho, angosta = FALSE))
  }
  M <- .lam_tabla_m(); g_ <- .std_geom; fin <- g_("ancho") - g_("margen_der")
  palabra <- function(x) max(.lam_ancho_tinta(strsplit(trimws(x), "\\s+")[[1]], M$enc_pt, TRUE))
  cols <- pmax(0.9, vapply(as.character(espec$grupos), palabra, 0, USE.NAMES = FALSE) + 0.3)
  lin_e <- max(vapply(seq_along(cols), function(j) .lam_lineas_tinta(espec$grupos[j], cols[j], M$enc_pt, TRUE), 0L))
  ejes <- .lam_radar_ejes_tabla(espec)
  c1 <- 1.9
  while (max(.lam_lineas_tinta(ejes, c1, 13, TRUE)) > 2L && c1 + 0.1 <= 2.6 + 1e-9) c1 <- c1 + 0.1
  lin_c <- max(.lam_lineas_tinta(ejes, c1, 13, TRUE))
  cabecera <- max(R$fila, round(lin_e * M$enc_pt * 1.2 / 72 + M$relleno_in, 2))
  cuerpo <- if (lin_c <= 1L) R$fila else max(R$fila, round(lin_c * 13 * 1.2 / 72 + 2 * 6 / 72, 2))
  ws <- c(c1, cols); x <- fin - sum(ws)
  list(x = x, ws = ws, cabecera = cabecera, cuerpo = cuerpo, lineas_enc = lin_e, lineas = lin_c,
       zona_w = x - 0.25 - g_("margen_izq"), angosta = TRUE)
}

#' ¿Cabe la tabla del recetario al costado? Hasta 4 públicos y con sus columnas dentro de la lámina
#'
#' Con 4 públicos de nombre largo ("Estudiantes de posgrado") las columnas del recetario pasaban el margen derecho, el
#' radar caía a la ruta anterior y la vista previa salía en blanco (Acreditación, 2026-12-20). Ahí va la tabla angosta.
#' @keywords internal
.lam_radar_recetario_cabe <- function(espec) {
  length(espec$grupos) <= .LAM_RADAR_MAX_COSTADO &&
    .LAM_RADAR$x_tabla + sum(.lam_radar_anchos(espec)) <= .std_geom("ancho") - .std_geom("margen_der") + 0.01
}

#' ¿Caben el radar y la tabla angosta lado a lado? (hasta 6 públicos, cuando la del recetario no cabe)
#' @keywords internal
.lam_radar_angosta_cabe <- function(espec) {
  k <- length(espec$grupos)
  if (k > .LAM_RADAR_COSTADO_ANGOSTA || .lam_radar_recetario_cabe(espec)) return(FALSE)
  t <- .lam_radar_tabla_lugar(espec)
  if (t$lineas_enc > 2L || t$lineas > 2L || t$zona_w < 4) return(FALSE)
  K <- length(.lam_radar_ejes_tabla(espec))
  if (.std_geom("zona_datos_y0") + .LAM_RADAR$dy_tabla + t$cabecera + K * t$cuerpo > .std_geom("contenido_y1") + 0.01) return(FALSE)
  e <- espec; e$con_tabla <- TRUE
  geo <- .lam_radar_geom(e)
  geo$unidad >= .LAM_RADAR_U_MIN && all(geo$lineas <= 3L)
}

# Con la tabla en la lámina siguiente o debajo (G11), el radar va solo y antes conservaba la caja del recetario (6.6 in de
# ancho, unidad de 1.53 in) con los ejes recortados: Gonzalo lo vio "extremadamente pequeño" (Acreditación, 2026-12-20).
# Ahora toma el ancho del contenido (hasta `.LAM_RADAR_GRANDE_W`), los ejes llevan el nombre entero partido por palabras
# y la unidad crece hasta llenar el alto. El radar sin tabla pedido como tal (`mostrar_tabla = FALSE`) sigue con la
# geometría del recetario.
.LAM_RADAR_GRANDE_W <- 10      # ancho máximo de la zona del radar solo (in)
.LAM_RADAR_ROT_GRANDE <- 2.4   # ancho de un rótulo de eje de lado en el radar solo (in)

#' Zona del radar: ancho, rótulos enteros o recortados y su ancho de lado
#' @return `list(w, enteros, rot_max, ajustada)`; `ajustada` es TRUE cuando la unidad sigue a la zona (tabla angosta o
#'   radar solo grande) en vez de partir de la del recetario.
#' @keywords internal
.lam_radar_zona <- function(espec) {
  R <- .LAM_RADAR
  if (isTRUE(espec$con_tabla)) {
    t <- .lam_radar_tabla_lugar(espec)
    return(list(w = t$zona_w, enteros = isTRUE(t$angosta), rot_max = if (isTRUE(t$angosta)) .LAM_RADAR_ROT_ANGOSTA else R$rot_max,
                ajustada = isTRUE(t$angosta)))
  }
  if (isTRUE(espec$grande)) {
    g_ <- .std_geom
    w <- min(.LAM_RADAR_GRANDE_W, g_("ancho") - g_("margen_izq") - g_("margen_der") - .std_reserva_derecha())
    return(list(w = w, enteros = TRUE, rot_max = .LAM_RADAR_ROT_GRANDE, ajustada = TRUE))
  }
  list(w = R$ancho, enteros = FALSE, rot_max = R$rot_max, ajustada = FALSE)
}
