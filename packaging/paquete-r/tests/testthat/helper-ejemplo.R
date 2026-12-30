carpeta <- system.file("ejemplo", package = "prosecnur")
leer_ejemplo <- function() suppressWarnings(leer_estudio(file.path(carpeta, "datos.xlsx"), file.path(carpeta, "formulario.xlsx")))
# Los mismos datos leídos sin el paquete, para comprobar las cifras por otra vía.
crudo <- as.data.frame(readxl::read_excel(file.path(carpeta, "datos.xlsx")))
pct <- function(x, base) round(100 * x / base, 1)
# Ruta temporal con nombre propio.
archivo_temporal <- function(nombre) file.path(tempfile("pq") |> (\(d) { dir.create(d); d })(), nombre)
