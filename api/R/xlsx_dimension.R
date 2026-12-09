# Dimensión de las hojas en un .xlsx escrito por openxlsx.
#
# openxlsx (4.2.8.1) escribe `<dimension ref="A1"/>` en cada hoja, tenga los datos que tenga. Excel no la usa, pero
# openpyxl en modo de solo lectura —que es como pyxform 5 abre un XLSForm— confía en ella y lee solo la celda A1:
# el formulario exportado se convertía en un XForm vacío, sin preguntas y con el nombre del archivo como título
# (2026-12-09, encontrado al pasar el formulario resuelto de la Sesión 1 por xls2xform).
#
# `xlsx_corregir_dimension()` reescribe cada `<dimension>` con el rango real de las celdas de la hoja. Si ya está
# bien, no toca el archivo. Devuelve (invisible) cuántas hojas corrigió.
xlsx_corregir_dimension <- function(path) {
  if (!file.exists(path)) return(invisible(0L))
  entradas <- tryCatch(zip::zip_list(path)$filename, error = function(e) NULL)
  if (is.null(entradas)) return(invisible(0L))
  hojas <- entradas[grepl("^xl/worksheets/[^/]+\\.xml$", entradas)]
  if (!length(hojas)) return(invisible(0L))
  dir <- tempfile("xlsx_dim_")
  dir.create(dir)
  on.exit(unlink(dir, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(path, exdir = dir)

  corregidas <- 0L
  for (hoja in hojas) {
    ruta <- file.path(dir, hoja)
    xml <- paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    actual <- regmatches(xml, regexpr("<dimension ref=\"[^\"]*\"\\s*/>", xml))
    if (!length(actual)) next
    refs <- regmatches(xml, gregexpr("<c r=\"[A-Z]+[0-9]+\"", xml))[[1]]
    if (!length(refs)) next
    refs <- sub("<c r=\"", "", sub("\"$", "", refs))
    letras <- sub("[0-9]+$", "", refs)
    filas <- as.integer(sub("^[A-Z]+", "", refs))
    col_num <- vapply(letras, function(l) {
      n <- 0L
      for (ch in strsplit(l, "")[[1]]) n <- n * 26L + (utf8ToInt(ch) - 64L)
      n
    }, integer(1))
    rango <- sprintf("A1:%s%d", letras[which.max(col_num)], max(filas))
    nuevo <- sprintf("<dimension ref=\"%s\"/>", rango)
    if (identical(actual, nuevo)) next
    xml <- sub(actual, nuevo, xml, fixed = TRUE)
    writeLines(xml, ruta, useBytes = TRUE)
    corregidas <- corregidas + 1L
  }

  if (corregidas > 0L) {
    orden <- c(intersect("[Content_Types].xml", entradas), setdiff(entradas, "[Content_Types].xml"))
    orden <- orden[!endsWith(orden, "/")]
    tmp <- tempfile("xlsx_dim_out_", fileext = ".xlsx")
    zip::zip(tmp, files = orden, root = dir, mode = "mirror")
    file.copy(tmp, path, overwrite = TRUE)
    unlink(tmp)
  }
  invisible(corregidas)
}
