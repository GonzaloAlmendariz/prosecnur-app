# =============================================================================
# lamina_radar_costado.R — el radar con la tabla al costado
# =============================================================================
#
# G11 (2026-12-19) mandaba la tabla debajo o a la lámina siguiente con más de 4 públicos, porque sus columnas no cabían
# al lado. En la prueba de Acreditación (2026-12-20) Gonzalo pidió el radar a un lado y la tabla al otro, con los ejes
# partidos en dos líneas en vez de recortados con puntos suspensivos: hasta 5 públicos, lado a lado; con 6 o más, la tabla
# aparte (G11). Desde el 2026-12-22 la tabla lleva una franja de color por público y la leyenda debajo, sin el nombre en
# cada columna (lamina_radar_tabla_franja.R): las columnas miden lo que piden las cifras y la letra sube de 11 a 12-15 pt
# sin achicar el radar. El radar toma lo que queda a la izquierda y sus ejes llevan el nombre entero, partido por palabras.
#
# Desde el 2026-12-23 el número de públicos no decide: con la franja en vez del nombre, seis columnas caben al lado con la
# misma letra. Va al costado mientras la tabla no baje de 12 pt ni el radar de `.LAM_RADAR_R_COSTADO`; si no, la tabla va
# debajo o en la lámina siguiente (G11, lamina_radar_tabla_aparte.R).

.LAM_RADAR_R_COSTADO <- 1.25       # radio (in) y cuerpo de los rótulos (pt) por debajo de los que el radar va solo en su lámina
.LAM_RADAR_PT_COSTADO <- 10.5
.LAM_RADAR_ROT_ANGOSTA <- 1.45     # ancho de un rótulo de eje de lado con la tabla al costado (in)
# Ancho mínimo de la zona del radar con la tabla al costado: el que deja la tabla con 4 públicos. Con 5, la tabla baja su
# letra y angosta sus columnas antes que achicar el radar (Gonzalo, 2026-12-20: "4 públicos
# se ve bien, ese debería ser el mínimo"; con 5 veía "demasiado espacio entre cosas").
.LAM_RADAR_ZONA_MIN <- 5.8

#' Dónde va la tabla del radar al costado y cuánto ancho le deja al radar
#'
#' La tabla va pegada al margen derecho. Cada columna lleva la franja de color de su público y solo mide lo que piden las
#' cifras, porque el nombre va en la leyenda de abajo (lamina_radar_tabla_franja.R). Toma la primera letra de
#' `ppt.composicion.tabla_radar.pasos` con la que el radar conserva `.LAM_RADAR_ZONA_MIN`, los criterios caben en dos
#' líneas y la tabla cabe de alto; si ninguna, la última.
#' @param zona_min,zona_piso Ancho que conserva el gráfico al elegir la letra y ancho del que no baja (in). Los del radar;
#'   las barras y las líneas y puntos pasan los suyos (lamina_tabla_publicos.R), con su alto `disp`, sus bordes y su hueco.
#' @param una_linea Ensanchar la columna de criterios si así todos quedan en una línea y al gráfico le sobra ancho.
#' @return `list(x, ws, fila, fila_min, lineas, zona_w, pt, filas_leyenda, alto_min)`.
#' @keywords internal
.lam_radar_tabla_lugar <- function(espec, zona_min = .LAM_RADAR_ZONA_MIN, zona_piso = zona_min - 0.6, disp = NULL,
                                   x0 = .std_geom("margen_izq"), x1 = .std_geom("ancho") - .std_geom("margen_der"), hueco = 0.25,
                                   una_linea = FALSE) {
  M <- .std_comp("tabla_radar"); g_ <- .std_geom; fin <- x1; k <- length(espec$grupos)
  ejes <- .lam_radar_ejes_tabla(espec); K <- length(ejes)
  if (is.null(disp)) disp <- g_("contenido_y1") - g_("zona_datos_y0") - M$bajo_titulo
  # Si con ningún cuerpo de letra caben los criterios en dos líneas, el gráfico cede hasta `zona_piso` antes que la tabla.
  intentos <- c(lapply(M$pasos, function(p) c(p, list(zona = zona_min))), lapply(M$pasos, function(p) c(p, list(zona = zona_piso))))
  for (p in intentos) {
    zona_min <- p$zona
    col <- max(p$col, .lam_ancho_tinta(as.character(espec$cifras), p$pt, TRUE) + 0.2)
    zona <- function(c1) fin - (c1 + k * col) - hueco - x0
    c1 <- p$col1; lineas <- function(w) max(.lam_lineas_tinta(ejes, w, p$pt, FALSE))
    while (lineas(c1) > 2L && c1 + 0.1 <= M$col1_max + 1e-9 && zona(c1 + 0.1) >= zona_min) c1 <- c1 + 0.1
    if (una_linea && lineas(c1) > 1L) {
      anchas <- c1 + 0.1 * seq_len(max(0, floor((M$col1_max - c1) / 0.1 + 1e-6)))
      sirve <- anchas[vapply(anchas, function(w) zona(w) >= zona_min && lineas(w) == 1L, TRUE)]
      if (length(sirve)) c1 <- sirve[1]
    }
    lin <- lineas(c1); ws <- c(c1, rep(col, k)); fila_min <- round(lin * p$pt * 1.2 / 72 + M$aire_celda, 2)
    nl <- if (.lam_radar_sintetica(espec)) 0L else length(.lam_leyenda_filas(espec$grupos, sum(ws)))
    out <- list(x = fin - sum(ws), ws = ws, fila = max(M$fila, fila_min), fila_min = fila_min, lineas = lin, zona_w = zona(c1), pt = p$pt,
                filas_leyenda = nl, alto_min = M$franja + M$bajo_franja + K * fila_min + (if (nl) M$sobre_leyenda + 0.3 * nl else 0))
    if (out$zona_w >= zona_min - 1e-9 && lin <= 2L && out$alto_min <= disp) break
  }
  out$cabe <- out$zona_w >= zona_piso - 1e-9 && lin <= 3L && out$alto_min <= disp + 0.01
  out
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

#' ¿Caben el radar y la tabla lado a lado?
#'
#' Se mide con la geometría que dibuja (`.lam_radar_nat_geom`) y, sin conocer el título de la lámina, con uno de tres
#' líneas y subtítulo: así la decisión no cambia entre la compuerta y el dibujo.
#' @keywords internal
.lam_radar_angosta_cabe <- function(espec) {
  if (!length(espec$grupos) || length(espec$ejes) < 3L || !isTRUE(.lam_radar_tabla_lugar(espec)$cabe)) return(FALSE)
  e <- espec; e$con_tabla <- TRUE; e$alto_radar <- NULL
  y0 <- .lam_radar_nat_y0(strrep("Titulo de prueba largo ", 6), "Subtitulo")
  G <- .lam_radar_nat_geom(e, .lam_radar_nat_caja(e, y0, .std_geom("contenido_y1") - 0.05 - y0))
  isTRUE(G$r >= .LAM_RADAR_R_COSTADO) && G$pt >= .LAM_RADAR_PT_COSTADO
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
    w <- min(.LAM_RADAR_GRANDE_W, g_("ancho") - g_("margen_izq") - g_("margen_der"))
    return(list(w = w, enteros = TRUE, rot_max = .LAM_RADAR_ROT_GRANDE, ajustada = TRUE))
  }
  list(w = R$ancho, enteros = FALSE, rot_max = R$rot_max, ajustada = FALSE)
}
