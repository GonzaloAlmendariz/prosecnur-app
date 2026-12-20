# =============================================================================
# lamina_radar_tabla_aparte.R — el radar con más de 4 públicos: la tabla debajo o en la lámina siguiente (G11)
# =============================================================================
#
# Decisión G11 (2026-12-19): "Radar con más de 4 públicos: la tabla va debajo o en la lámina siguiente." Con hasta 4
# públicos la tabla sigue al costado (`.lam_laminas_radar`, lámina 90). Con más, sus columnas no caben al lado:
#
#   - debajo: si el radar conserva al menos `.LAM_RADAR_ALTO_MIN` de alto con la tabla completa debajo, con la letra de
#     la casa (13 pt en el cuerpo, 12 en el encabezado, filas de al menos 0.4 in). La letra no se encoge para que quepa.
#   - siguiente: si no, el radar va solo y centrado y la tabla, en la lámina siguiente con el mismo título, en la lámina de
#     la tabla del diseño (`.lam_laminas_tabla`, láminas 197/225).
#
# Las cifras son las mismas: la tabla es la de la espec del radar (`cifras`, con el nombre entero de cada criterio).

.LAM_RADAR_MAX_COSTADO <- 4L   # públicos con la tabla al costado
.LAM_RADAR_ALTO_MIN <- 3       # alto mínimo de la caja del radar con la tabla debajo (in)

#' ¿Dónde va la tabla del radar? `sin_tabla`, `costado`, `debajo` o `siguiente`
#' @keywords internal
.lam_radar_disposicion <- function(espec) {
  if (!isTRUE(espec$con_tabla)) return("sin_tabla")
  if (.lam_radar_recetario_cabe(espec)) return("costado")
  if (.lam_radar_angosta_cabe(espec)) return("costado")   # tabla angosta (lamina_radar_costado.R)   # 5 o 6 públicos con la tabla angosta (lamina_radar_costado.R)
  if (!is.null(.lam_radar_debajo_geom(espec))) "debajo" else "siguiente"
}

#' La espec de la tabla aparte: la del radar con el nombre entero de cada criterio
#' @keywords internal
.lam_radar_espec_tabla <- function(espec) {
  e <- espec
  e$ejes <- .lam_radar_ejes_tabla(espec)
  e$tipo <- "tabla"; e$version <- "tabla/1"
  e
}

#' La espec del radar sin la tabla al costado (y, con la tabla debajo, con el alto que ella le deja)
#' @keywords internal
.lam_radar_espec_solo <- function(espec, disp) {
  e <- espec
  e$con_tabla <- FALSE
  e$grande <- TRUE   # el radar solo toma el ancho del contenido (lamina_radar_costado.R)
  if (identical(disp, "debajo")) e$alto_radar <- .lam_radar_debajo_geom(espec)$alto
  # Solo en su lámina, con la leyenda en el antetítulo, el radar baja hasta el fin del contenido.
  if (identical(disp, "siguiente") && .lam_leyenda_va_arriba(espec$grupos, espec$ante_leyenda)) {
    e$alto_radar <- .std_geom("contenido_y1") - (.std_geom("zona_datos_y0") + .LAM_RADAR$dy) - 0.05
  }
  e
}

#' Geometría de la tabla debajo del radar, o NULL si no cabe con la letra de la casa
#' @return `list(alto, y_leyenda, y_tabla, ws, cabecera, cuerpo, x_tabla)`.
#' @keywords internal
.lam_radar_debajo_geom <- function(espec) {
  g_ <- .std_geom; R <- .LAM_RADAR; m <- .lam_tabla_m()
  et <- .lam_radar_espec_tabla(espec)
  ws <- .lam_tabla_anchos(et)
  K <- length(et$ejes)
  # Una línea de 13 pt con el relleno de la celda; un criterio largo ensancha su fila (no baja la letra).
  lineas <- max(1L, .lam_lineas_tinta(et$ejes, ws[1], m$cuerpo_pt, TRUE))
  enc <- max(1L, .lam_lineas_tinta(c(et$encabezado, et$grupos), min(ws), m$enc_pt, TRUE))
  cuerpo <- max(m$fila_min, round(lineas * m$cuerpo_pt * 1.2 / 72 + m$relleno_in, 2))
  cabecera <- max(m$fila_min, round(enc * m$enc_pt * 1.2 / 72 + m$relleno_in, 2))
  alto_tabla <- cabecera + K * cuerpo
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  leyenda <- if (.lam_leyenda_va_arriba(espec$grupos, espec$ante_leyenda)) 0 else 0.35
  alto <- yf - (yt + 0.1) - leyenda - 0.15 - alto_tabla
  if (alto < .LAM_RADAR_ALTO_MIN) return(NULL)
  alto <- min(alto, R$alto)
  y_ley <- yt + 0.1 + alto + 0.05
  list(alto = alto, y_leyenda = y_ley, y_tabla = y_ley + leyenda + 0.1, ws = ws, cabecera = cabecera, cuerpo = cuerpo,
       x_tabla = g_("margen_izq") + ((g_("ancho") - g_("margen_izq") - g_("margen_der")) - sum(ws)) / 2)
}

#' Láminas del radar con la tabla aparte: debajo (una lámina) o en la siguiente (dos, con el mismo título)
#' @return Lista con `doc` y `partes`.
#' @keywords internal
.lam_laminas_radar_tabla_aparte <- function(doc, espec, disp, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                            layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  if (is.null(sub) || !nzchar(trimws(sub))) sub <- espec$subtitulo %||% sub
  solo <- .lam_radar_espec_solo(espec, disp)
  if (identical(disp, "siguiente")) {
    o <- .lam_laminas_radar(doc, solo, titulo, ante = ante, base = base, folio = folio, sub = sub, layout = layout,
                            master = master, por_lamina = por_lamina)
    o2 <- .lam_laminas_tabla(o$doc, .lam_radar_espec_tabla(espec), titulo, ante = ante, base = base,
                             folio = if (is.null(folio)) NULL else folio + 1L, sub = sub, layout = layout, master = master,
                             por_lamina = por_lamina)
    return(list(doc = o2$doc, partes = 2L))
  }
  G <- .lam_radar_debajo_geom(espec)
  R <- .LAM_RADAR; g_ <- .std_geom
  doc <- officer::add_slide(doc, layout = layout, master = master)
  arriba <- .lam_leyenda_va_arriba(espec$grupos, ante)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub, leyenda = if (arriba) espec$colores)
  zw <- .lam_radar_zona(solo)$w; x_radar <- g_("ancho") / 2 - zw / 2   # el radar solo grande (lamina_radar_costado.R)
  doc <- officer::ph_with(doc, rvg::dml(ggobj = .lam_radar_gg(solo), bg = "transparent", fonts = list(sans = .std_pt("fuente"))),
                          location = officer::ph_location(left = x_radar, top = g_("zona_datos_y0") + 0.1, width = zw,
                                                          height = G$alto, newlabel = "prosecnur:grafico:radar"))
  if (!arriba) {
    lz <- .lam_lienzo()
    .lam_leyenda(lz, G$y_leyenda + 0.12, espec$grupos, unname(espec$colores), centrar_en = g_("ancho") / 2)
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:radar:leyenda")
  }
  et <- .lam_radar_espec_tabla(espec)
  d <- data.frame(et$ejes, et$cifras, check.names = FALSE, stringsAsFactors = FALSE)
  names(d) <- c(et$encabezado, et$grupos)
  doc <- .lam_tabla_ttb(doc, d, G$x_tabla, G$y_tabla, G$ws, G$cabecera, G$cuerpo, nombre = "prosecnur:grafico:radar:tabla")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}
