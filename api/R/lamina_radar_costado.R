# =============================================================================
# lamina_radar_costado.R — el radar con 5 o 6 públicos y la tabla angosta al costado
# =============================================================================
#
# G11 (2026-12-19) mandaba la tabla debajo o a la lámina siguiente con más de 4 públicos, porque sus columnas no cabían
# al lado. En la prueba de Acreditación (2026-12-20) Gonzalo pidió el radar a un lado y la tabla al otro, con los ejes
# partidos en dos líneas en vez de recortados con puntos suspensivos. Medido de 3 a 8 públicos, lo que decide es el ancho
# de la tabla (cada público suma una columna), y Gonzalo eligió: hasta 5 públicos, radar y tabla lado a lado con la
# tabla SIEMPRE a 11 pt, así con menos públicos el radar crece todavía más; con 6 o más, la tabla aparte (G11). Cada
# columna mide lo que pide la palabra más larga de su público (el encabezado se parte en dos líneas, "Estudiantes / de
# pregrado"), pegada al margen derecho; con 5 públicos la tabla se angosta para que el radar no baje del tamaño que
# tiene con 4 (`.LAM_RADAR_ZONA_MIN`). El radar toma lo que queda a la izquierda y sus ejes llevan el nombre entero,
# partido por palabras. Si el encabezado pide más de dos líneas o un criterio más de tres, la tabla no cabe de alto o el radar queda
# por debajo de `.LAM_RADAR_U_MIN`, sigue G11 (debajo o siguiente).

.LAM_RADAR_COSTADO_ANGOSTA <- 5L   # públicos con la tabla al costado
.LAM_RADAR_TABLA_PT <- 11          # letra de la tabla al costado del radar (encabezado y cuerpo)
.LAM_RADAR_U_MIN <- 1.0            # pulgadas por unidad de radio: por debajo, el radar no se lee
.LAM_RADAR_ROT_ANGOSTA <- 1.45     # ancho de un rótulo de eje de lado con la tabla al costado (in)
# Ancho mínimo de la zona del radar con la tabla al costado: el que deja la tabla con 4 públicos. Con 5, la tabla se
# angosta (menos aire en las columnas, encabezado a 10 pt) antes que achicar el radar (Gonzalo, 2026-12-20: "4 públicos
# se ve bien, ese debería ser el mínimo"; con 5 veía "demasiado espacio entre cosas").
.LAM_RADAR_ZONA_MIN <- 5.8

# Pasos para angostar la tabla, del más holgado al más justo: letra del encabezado y del cuerpo, relleno a cada lado de
# la celda (pt), aire de la columna sobre su palabra más larga y ancho inicial de la primera columna.
.LAM_RADAR_TABLA_PASOS <- list(
  list(enc = 11, cuerpo = 11, lr = 6, aire = 0.25, c1 = 1.75),
  list(enc = 11, cuerpo = 11, lr = 3, aire = 0.16, c1 = 1.6),
  list(enc = 10, cuerpo = 11, lr = 3, aire = 0.15, c1 = 1.6),
  list(enc = 10, cuerpo = 10, lr = 3, aire = 0.14, c1 = 1.45)
)

#' Dónde va la tabla del radar al costado y cuánto ancho le deja al radar
#'
#' La tabla pegada al margen derecho, con la primera columna ensanchada de 0.1 en 0.1 (hasta 2.6) si un criterio pide
#' más de tres líneas y cada público con lo que pide su palabra más larga. Toma el primer paso de
#' `.LAM_RADAR_TABLA_PASOS` que deja al radar al menos `.LAM_RADAR_ZONA_MIN`; si ninguno, el más angosto.
#' @return `list(x, ws, cabecera, cuerpo, lineas_enc, lineas, zona_w, angosta, pt)`; `pt` es
#'   `list(enc, cuerpo, lr)` para `.lam_tabla_ttb`.
#' @keywords internal
.lam_radar_tabla_lugar <- function(espec) {
  out <- NULL
  for (p in .LAM_RADAR_TABLA_PASOS) {
    out <- .lam_radar_tabla_paso(espec, p)
    if (out$zona_w >= .LAM_RADAR_ZONA_MIN - 1e-9) break
  }
  out
}

#' Medidas de la tabla al costado con un paso de `.LAM_RADAR_TABLA_PASOS`
#' @keywords internal
.lam_radar_tabla_paso <- function(espec, p) {
  R <- .LAM_RADAR; g_ <- .std_geom; fin <- g_("ancho") - g_("margen_der")
  # `.lam_lineas_tinta` descuenta el relleno de 6 pt por lado; con menos relleno se le pasa el ancho equivalente.
  equiv <- function(w) w + 2 * (6 - p$lr) / 72
  palabra <- function(x) max(.lam_ancho_tinta(strsplit(trimws(x), "\\s+")[[1]], p$enc, TRUE))
  cols <- pmax(0.7, vapply(as.character(espec$grupos), palabra, 0, USE.NAMES = FALSE) + p$aire)
  # El encabezado en dos líneas como mucho: "Estudiantes de / pregrado", no una palabra por línea.
  for (j in seq_along(cols)) while (.lam_lineas_tinta(espec$grupos[j], equiv(cols[j]), p$enc, TRUE) > 2L && cols[j] < 2.5) cols[j] <- cols[j] + 0.05
  lin_e <- max(vapply(seq_along(cols), function(j) .lam_lineas_tinta(espec$grupos[j], equiv(cols[j]), p$enc, TRUE), 0L))
  ejes <- .lam_radar_ejes_tabla(espec)
  c1 <- p$c1
  while (max(.lam_lineas_tinta(ejes, equiv(c1), p$cuerpo, TRUE)) > 3L && c1 + 0.1 <= 2.6 + 1e-9) c1 <- c1 + 0.1
  lin_c <- max(.lam_lineas_tinta(ejes, equiv(c1), p$cuerpo, TRUE))
  rel <- 2 * 6 / 72   # relleno vertical de la celda
  cabecera <- max(R$fila, round(lin_e * p$enc * 1.2 / 72 + rel, 2))
  cuerpo <- if (lin_c <= 1L) R$fila else max(R$fila, round(lin_c * p$cuerpo * 1.2 / 72 + rel, 2))
  ws <- c(c1, cols); x <- fin - sum(ws)
  list(x = x, ws = ws, cabecera = cabecera, cuerpo = cuerpo, lineas_enc = lin_e, lineas = lin_c,
       zona_w = x - 0.25 - g_("margen_izq"), angosta = TRUE, pt = list(enc = p$enc, cuerpo = p$cuerpo, lr = p$lr))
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

#' ¿Caben el radar y la tabla a 11 pt lado a lado? (hasta 5 públicos)
#' @keywords internal
.lam_radar_angosta_cabe <- function(espec) {
  k <- length(espec$grupos)
  if (k < 1L || k > .LAM_RADAR_COSTADO_ANGOSTA) return(FALSE)
  t <- .lam_radar_tabla_lugar(espec)
  if (t$lineas_enc > 2L || t$lineas > 3L || t$zona_w < .LAM_RADAR_ZONA_MIN - 0.6) return(FALSE)
  K <- length(.lam_radar_ejes_tabla(espec))
  if (.std_geom("zona_datos_y0") + .LAM_RADAR$dy_tabla + t$cabecera + K * t$cuerpo > .std_geom("contenido_y1") + 0.01) return(FALSE)
  e <- espec; e$con_tabla <- TRUE
  geo <- .lam_radar_geom(e)
  geo$unidad >= .LAM_RADAR_U_MIN && all(geo$lineas <= 4L)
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
    return(list(w = t$zona_w, enteros = TRUE, rot_max = .LAM_RADAR_ROT_ANGOSTA, ajustada = TRUE))
  }
  if (isTRUE(espec$grande)) {
    g_ <- .std_geom
    w <- min(.LAM_RADAR_GRANDE_W, g_("ancho") - g_("margen_izq") - g_("margen_der") - .std_reserva_derecha())
    return(list(w = w, enteros = TRUE, rot_max = .LAM_RADAR_ROT_GRANDE, ajustada = TRUE))
  }
  list(w = R$ancho, enteros = FALSE, rot_max = R$rot_max, ajustada = FALSE)
}
