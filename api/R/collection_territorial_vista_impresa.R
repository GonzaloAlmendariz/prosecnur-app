# Vista impresa de la campaña territorial (checklist campañas territorial y aulas 2026-12-09, T1 a T3).
#
# Material y Revisión muestran las páginas del PDF que se imprime, no una maqueta: la cara pedida de la pieza
# de una unidad, rasterizada a PNG y devuelta como data URL. Las piezas son las mismas que se entregan:
#
# - ficha: la ficha de trabajo de una UMP (`hojas_ruta_ficha_ump`), con encuestador y supervisores de la
#   campaña. La cara 1 sale sola y rápido; la 2 (mapa de la zona) dibuja el PDF entero.
# - zona: la hoja de la zona de una UMP, con todas las rutas de esa zona (`.hojas_ruta_draw_zone_sheet_pdf`).
# - ruteo, consolidados y conteo: las hojas de `collection_territorial_papel.R` para una unidad.
#
# El PDF de cada pedido se guarda en la sesión con su clave, para que pasar de una cara a otra no lo vuelva a
# dibujar; la clave lleva la revisión de los formatos y una huella de la asignación, que cambian lo impreso.

.MTVI_PIEZAS <- c("ficha", "zona", "ruteo", "consolidados", "conteo", "credenciales", "carta")
.MTVI_DPI <- 110

.mtvi_cache_dir <- function(sid) {
  d <- file.path(tempdir(), "prosecnur", sid, "state", "vista_impresa")
  dir.create(d, recursive = TRUE, showWarnings = FALSE)
  d
}

# Ficha y zona se dibujan desde la muestra guardada de Hojas de ruta, como `/api/hojas-ruta/ficha-ump`.
.mtvi_bloque <- function(sid, unidad) {
  guardada <- .hojas_ruta_vp_requiere_muestra(sid)
  guardada$sample <- .mtrp_muestra_guardada(sid, guardada$sample)
  found <- hojas_ruta_vp_buscar_bloque(guardada$sample, unidad)
  if (is.null(found)) {
    stop_api(404, "E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD", "Esa UMP no está entre las titulares ni los reemplazos de la muestra.",
             details = list(unidad = unidad))
  }
  list(sample = guardada$sample, found = found)
}

.mtvi_ficha_pdf <- function(sid, unidad, cara, out_pdf) {
  b <- .mtvi_bloque(sid, unidad)
  found <- b$found
  found$block <- hojas_ruta_ficha_con_personal(found$block, collection_territorial_personal_de_ficha(sid, unidad))
  if (identical(cara, 1L)) {
    # La cara 1 sin el mapa: lo que dibuja la vista PNG de Hojas de ruta, en PDF para rasterizarlo igual que el resto.
    cfg <- b$sample$config %||% list()
    qt <- .hojas_ruta_rows_df(b$sample$quota$table %||% list())
    if (nrow(qt) && "territorio" %in% names(qt)) qt <- qt[qt$territorio %in% c(found$block$territorio_muestral, "TOTAL"), , drop = FALSE]
    .hojas_ruta_draw_integrated_pdf_page1(found$block, qt, b$sample$frame_meta %||% list(), cfg, out_pdf)
    return(2L)
  }
  hojas_ruta_ficha_ump(b$sample, found, out_pdf, "pdf")
  NA_integer_
}

.mtvi_zona_pdf <- function(sid, unidad, out_pdf) {
  b <- .mtvi_bloque(sid, unidad)
  sample <- b$sample
  bloque <- b$found$block
  render_ctx <- .hojas_ruta_vp_render_context(sample)
  resumen <- .hojas_ruta_zone_summary(sample, render_ctx = render_ctx)
  fila <- resumen[resumen$ubigeo == bloque$ubigeo & resumen$zona == bloque$zona, , drop = FALSE]
  if (!nrow(fila)) {
    stop_api(404, "E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD", "La zona de esa UMP no está en la muestra.", details = list(unidad = unidad))
  }
  zone_row <- as.list(fila[1, , drop = FALSE])
  zone_row[] <- lapply(zone_row, function(x) x[[1]])
  blocks <- .hojas_ruta_blocks_with_route_ranges(.hojas_ruta_rows_df(sample$blocks))
  reemplazos <- .hojas_ruta_order_replacements(.hojas_ruta_rows_df(sample$replacement_blocks %||% list()))
  en_zona <- function(df) if (nrow(df)) df[df$ubigeo == zone_row$ubigeo & df$zona == zone_row$zona, , drop = FALSE] else df
  zone_blocks <- .hojas_ruta_rows_df(c(.hojas_ruta_df_rows(en_zona(blocks)), .hojas_ruta_df_rows(en_zona(reemplazos))))
  .hojas_ruta_draw_zone_sheet_pdf(zone_row, zone_blocks, sample$config, out_pdf, render_ctx = render_ctx)
  NA_integer_
}

.mtvi_papel_pdf <- function(sid, campaign_id, pieza, unidad, dim_columnas, out_pdf) {
  ctx <- .mtp_contexto(sid, campaign_id, unidad, "titulares")
  if (identical(pieza, "conteo")) {
    if (!all(vapply(ctx$cabeceras, function(c) is.list(c$cuotas), TRUE))) {
      stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA", "La hoja de conteo es de un territorial por cuotas: esta muestra se envió por UMP.")
    }
    if (nzchar(dim_columnas)) ctx$dim_columnas <- dim_columnas
    # Una sola cara de conteo basta para la vista: la de la primera ficha de la unidad.
    ctx$cabeceras <- ctx$cabeceras[1]
  }
  switch(pieza, ruteo = .mtp_ruteo_pdf(ctx, out_pdf), consolidados = .mtp_consolidados_pdf(ctx, out_pdf),
         conteo = .mtp_conteo_pdf(ctx, out_pdf))
  NA_integer_
}

# Lo que cambia lo impreso además de la unidad: el envío de la muestra (un reenvío puede conservar el id de una
# UMP con otros datos), los formatos guardados y quién lleva cada unidad.
.mtvi_huella <- function(sid, campaign_id) {
  f <- tryCatch(collection_territorial_formatos_get(sid, campaign_id), error = function(e) list())
  a <- tryCatch(collection_territorial_asignacion_get(sid, campaign_id), error = function(e) list())
  s <- tryCatch(session_get(sid), error = function(e) list())
  envios <- lapply(.mcamp_territorial_fases_con_envio(s), function(fase) {
    e <- .mcamp_territorial_envio(s, fase)
    list(fase, e$enviado_at, e$sample_fingerprint)
  })
  digest::digest(list(envios, f$revision %||% f, a$asignacion %||% list(), a$equipo %||% list(), a$supervisores %||% list(),
                      .mtct_de_sesion(session_get(sid), campaign_id)), algo = "xxhash64")
}

#' Una cara de una pieza territorial impresa, en PNG, con el total de caras de la pieza.
#' @keywords internal
collection_territorial_vista_impresa <- function(sid, campaign_id = NULL, pieza = "ficha", unidad = NULL, cara = 1L,
                                                 dim_columnas = NULL) {
  pieza <- .mtp_txt(pieza)
  if (!pieza %in% .MTVI_PIEZAS) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA", "La pieza pedida no existe: es ficha, zona, ruteo, consolidados, conteo, credenciales o carta.",
             details = list(pieza = pieza))
  }
  unidad <- .mtp_txt(unidad)
  # Credenciales y carta van por persona (su código), y sin código traen al equipo entero.
  por_persona <- pieza %in% .MTC_PIEZAS
  if (!nzchar(unidad) && !por_persona) stop_api(400, "E_BAD_REQUEST", "Falta la unidad de la vista.")
  cara <- suppressWarnings(as.integer(.mtp_txt(cara)))
  if (is.na(cara) || cara < 1L) cara <- 1L
  dim_columnas <- .mtp_txt(dim_columnas)
  hit <- .mta_campana(session_get(sid), campaign_id)
  cid <- hit$entry$id
  # La cara 1 de la ficha se dibuja sola (sin el mapa); el resto de caras salen del PDF completo.
  sola <- identical(pieza, "ficha") && identical(cara, 1L)
  clave <- digest::digest(list(cid, pieza, unidad, dim_columnas, if (sola) "cara1" else "todo", .mtvi_huella(sid, cid)), algo = "xxhash64")
  pdf <- file.path(.mtvi_cache_dir(sid), paste0(clave, ".pdf"))
  total_conocido <- NA_integer_
  if (!file.exists(pdf)) {
    tmp <- tempfile(fileext = ".pdf")
    total_conocido <- switch(pieza,
      ficha = .mtvi_ficha_pdf(sid, unidad, cara, tmp),
      zona = .mtvi_zona_pdf(sid, unidad, tmp),
      credenciales = , carta = { .mtc_escribir(sid, cid, pieza, tmp, codigo = unidad); NA_integer_ },
      .mtvi_papel_pdf(sid, cid, pieza, unidad, dim_columnas, tmp))
    file.copy(tmp, pdf, overwrite = TRUE)
    unlink(tmp)
    if (!is.na(total_conocido)) writeLines(as.character(total_conocido), paste0(pdf, ".caras"))
  }
  caras_pdf <- pdftools::pdf_info(pdf)$pages
  marca <- paste0(pdf, ".caras")
  caras <- if (file.exists(marca)) as.integer(readLines(marca, warn = FALSE)[1]) else caras_pdf
  pagina <- min(cara, caras_pdf)
  tam <- pdftools::pdf_pagesize(pdf)[pagina, , drop = FALSE]
  png_path <- paste0(pdf, "_", pagina, ".png")
  if (!file.exists(png_path)) {
    bitmap <- pdftools::pdf_render_page(pdf, page = pagina, dpi = .MTVI_DPI)
    png::writePNG(bitmap, png_path)
  }
  list(ok = TRUE, pieza = pieza, unidad = unidad, cara = pagina, caras = caras,
       ancho_pt = as.numeric(tam$width), alto_pt = as.numeric(tam$height),
       imagen = paste0("data:image/png;base64,", openssl::base64_encode(readBin(png_path, "raw", file.info(png_path)$size))))
}
