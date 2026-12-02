# collection_territorial_leeme.R: el LEEME de impresión del juego territorial (ADR 0155 §6).
#
# Acompaña al paquete que va a la imprenta, con la forma de `LEEME_impresion.md` de Ser Adolescente: qué
# documentos van, cuántas páginas tiene cada uno, cómo se imprime y cuántos se piden. Sólo lista lo que la
# app genera (fichas, hojas de ruteo, de consolidados y de conteo); el cuestionario y el consentimiento no
# se conocen desde aquí y no se inventan.
#
# Las cantidades salen de las mismas cabeceras que dibujan las hojas (`.mtp_contexto`), así que el LEEME
# no puede decir un número de UMP distinto del que trae el PDF.

.MTL_MESES <- c("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
                "octubre", "noviembre", "diciembre")

.mtl_fecha <- function(fecha) sprintf("%d de %s de %s", as.integer(format(fecha, "%d")), .MTL_MESES[[as.integer(format(fecha, "%m"))]],
                                      format(fecha, "%Y"))

.mtl_n <- function(n, singular, plural) sprintf("%d %s", n, if (n == 1L) singular else plural)

#' Modelo del LEEME de impresión de la campaña territorial (lectura pura, sin dibujar).
#'
#' @return lista con `titulo`, `nota` y `filas` (documento, páginas, impresión y cantidad, en el orden en
#'   que se arma el paquete).
#' @keywords internal
collection_territorial_leeme_modelo <- function(sid, campaign_id = NULL, fecha = Sys.Date()) {
  ctx <- .mtp_contexto(sid, campaign_id, NULL, "titulares")
  todas <- .mtp_contexto(sid, campaign_id, NULL, "todas")$cabeceras
  roles <- vapply(ctx$cabeceras, function(c) c$role %||% "titular", "")
  n_rem <- sum(vapply(todas, function(c) identical(c$role, "reemplazo"), logical(1)))
  caras <- as.integer(ctx$formatos$caras_ruteo %||% 2L)
  filas <- list()
  fila <- function(documento, paginas, impresion, cantidad) {
    filas[[length(filas) + 1L]] <<- list(documento = documento, paginas = paginas, impresion = impresion, cantidad = cantidad)
  }
  if (all(roles %in% c("zona", "ficha"))) {
    # Por cuotas: la hoja de conteo de cada zona o ficha; la ficha urbana lleva el mapa del distrito en la cara 2.
    # Las páginas salen de la misma cuenta que arma el PDF (.mtp_conteo_caras): con algún mapa, todas a dos caras.
    unidad <- if (all(roles == "ficha")) c("ficha", "fichas") else c("zona", "zonas")
    caras_conteo <- .mtp_conteo_caras(ctx$cabeceras)
    n <- length(ctx$cabeceras)
    sin_mapa <- sum(!caras_conteo$mapa)
    por_hoja <- if (n) caras_conteo$paginas[[1]] else 1L
    fila("Hoja de conteo por cuotas", sprintf("%d por %s", por_hoja, unidad[[1]]),
         if (por_hoja == 1L) "A4, una cara"
         else if (sin_mapa == 0L) "A4, doble cara: cara 1 conteo, cara 2 mapa del distrito"
         else sprintf("A4, doble cara: cara 1 conteo, cara 2 mapa del distrito (en blanco en %s)",
                      if (sin_mapa == 1L) sprintf("la %s sin mapa", unidad[[1]]) else sprintf("las %d %s sin mapa", sin_mapa, unidad[[2]])),
         .mtl_n(n, unidad[[1]], unidad[[2]]))
  } else {
    # Cada ficha ocupa .HOJAS_RUTA_FICHA_PAGINAS páginas: el mapa o, si no se pudo dibujar, el reverso en blanco.
    n <- length(ctx$cabeceras)
    fila("Fichas por UMP", sprintf("%d por UMP", .HOJAS_RUTA_FICHA_PAGINAS), "A4, doble cara: cara 1 datos y cuota, cara 2 mapa",
         paste0(.mtl_n(n, "ficha titular", "fichas titulares"),
                if (n_rem == 1L) "; la de reemplazo va aparte" else if (n_rem > 1L) sprintf("; las %d de reemplazo van aparte", n_rem) else ""))
  }
  por <- if (all(roles == "ficha")) "ficha" else if (all(roles %in% c("zona", "ficha"))) "zona" else "UMP"
  fila("Hoja de ruteo", sprintf("%d por %s", caras, por), if (caras == 2L) "A4, doble cara" else "A4, una cara",
       sprintf("Una por %s (%d)", por, length(ctx$cabeceras)))
  fila("Hoja de consolidados", sprintf("1 por %s", por), "A4 horizontal, una cara", sprintf("Una por %s (%d)", por, length(ctx$cabeceras)))
  list(
    titulo = sprintf("Para imprimir (%s)", .mtl_fecha(fecha)),
    estudio = ctx$estudio,
    nota = "Todo en A4.",
    filas = filas
  )
}

#' Texto Markdown del LEEME, con la tabla en el orden del paquete.
#' @keywords internal
collection_territorial_leeme_markdown <- function(modelo) {
  celda <- function(x) gsub("|", "/", as.character(x), fixed = TRUE)
  tabla <- vapply(seq_along(modelo$filas), function(i) {
    f <- modelo$filas[[i]]
    sprintf("| %02d | %s | %s | %s | %s |", i, celda(f$documento), celda(f$paginas), celda(f$impresion), celda(f$cantidad))
  }, "")
  paste(c(sprintf("# %s", modelo$titulo), "",
          if (nzchar(modelo$estudio %||% "")) c(modelo$estudio, ""),
          modelo$nota, "",
          "| N.º | Documento | Páginas | Cómo se imprime | Cantidad |", "|---|---|---|---|---|", tabla, ""),
        collapse = "\n")
}

#' El LEEME como archivo descargable: Markdown en UTF-8, como el `LEEME_impresion.md` que imita, registrado
#' en el kit de entregables (kind `material_leeme`). Es de toda la campaña; pedirlo por UMP es un error.
#' @keywords internal
collection_territorial_leeme_archivo <- function(sid, campaign_id = NULL, unidad = NULL) {
  if (nzchar(.mtp_txt(unidad))) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA", "El LEEME de impresión es de toda la campaña: no se pide por UMP.",
             details = list(pieza = "leeme", unidad = .mtp_txt(unidad)))
  }
  modelo <- collection_territorial_leeme_modelo(sid, campaign_id)
  path <- tempfile(fileext = ".md")
  writeBin(charToRaw(enc2utf8(collection_territorial_leeme_markdown(modelo))), path)
  meta <- .register_output_file(sid, "material_leeme", path)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                            pieza = "leeme"), meta)
}
