#!/usr/bin/env Rscript
# Lista de países y territorios para el banco de listas del editor de formularios.
#
# Fuentes:
#   - Códigos: ISO 3166-1 según el paquete R `ISOcodes` (tabla `ISO_3166_1`, que toma los datos de Debian
#     iso-codes). Son los 249 códigos asignados: alfa-2, alfa-3 y numérico.
#   - Nombres: Unicode CLDR, español de América Latina (`es-419`), leídos con `Intl.DisplayNames` del ICU de Node.
#     Es el nombre común ("Bolivia", "Estados Unidos", "Reino Unido"), no el oficial largo de la ONU.
#
# Salidas (orden alfabético del nombre en español):
#   paises.csv        alfa3, alfa2, nombre
#   paises.meta.json  fuentes, versiones (ISOcodes, CLDR, ICU), fecha y conteo
#
# Uso:
#   Rscript api/inst/catalogos/build_paises.R
# Variables:
#   CATALOGO_PAISES_OUT         carpeta de salida (por defecto, la del script)
#   CATALOGO_PAISES_CONSULTADO  fecha a registrar (por defecto, hoy)
#
# Falla si falta `ISOcodes` o `node`, o si CLDR no tiene nombre para algún código. No completa nombres por su cuenta.

options(stringsAsFactors = FALSE, warn = 1)
for (p in c("jsonlite", "ISOcodes")) {
  if (!requireNamespace(p, quietly = TRUE)) stop(sprintf("Falta el paquete '%s'.", p), call. = FALSE)
}
`%||%` <- function(x, y) if (is.null(x) || length(x) == 0L) y else x
chk <- function(ok, msg) if (!isTRUE(ok)) stop(msg, call. = FALSE)

script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% ".")
script_dir <- dirname(normalizePath(script_path, mustWork = FALSE))
out_dir <- Sys.getenv("CATALOGO_PAISES_OUT", script_dir)
consultado <- Sys.getenv("CATALOGO_PAISES_CONSULTADO", format(Sys.Date()))

iso <- ISOcodes::ISO_3166_1
chk(nrow(iso) > 0L && !anyDuplicated(iso$Alpha_3), "La tabla ISO 3166-1 está vacía o repite códigos.")

node <- Sys.which("node")
chk(nzchar(node), "No se encontró `node` para leer los nombres de CLDR.")
js <- paste(
  "const d = new Intl.DisplayNames(['es-419'], { type: 'region', fallback: 'none' });",
  "const codigos = JSON.parse(process.argv[1]);",
  "console.log(JSON.stringify({",
  "  cldr: process.versions.cldr, icu: process.versions.icu,",
  "  nombres: codigos.map((c) => d.of(c) ?? null)",
  "}));"
)
salida <- system2(node, c("-e", shQuote(js), shQuote(jsonlite::toJSON(iso$Alpha_2))), stdout = TRUE)
res <- jsonlite::fromJSON(paste(salida, collapse = ""))
nombres <- as.character(res$nombres)
faltan <- iso$Alpha_2[is.na(nombres) | !nzchar(nombres)]
chk(!length(faltan), sprintf("CLDR no tiene nombre para: %s.", paste(faltan, collapse = ", ")))

tabla <- data.frame(alfa3 = iso$Alpha_3, alfa2 = iso$Alpha_2, nombre = nombres)
orden <- system2(node, c("-e", shQuote(paste(
  "const n = JSON.parse(process.argv[1]);",
  "const i = n.map((_, k) => k).sort((a, b) => n[a].localeCompare(n[b], 'es'));",
  "console.log(JSON.stringify(i));"
)), shQuote(jsonlite::toJSON(tabla$nombre))), stdout = TRUE)
tabla <- tabla[jsonlite::fromJSON(paste(orden, collapse = "")) + 1L, ]

utils::write.csv(tabla, file.path(out_dir, "paises.csv"), row.names = FALSE, fileEncoding = "UTF-8")
meta <- list(
  fuente_codigos = "ISO 3166-1, paquete R ISOcodes (Debian iso-codes)",
  version_codigos = as.character(utils::packageVersion("ISOcodes")),
  fuente_nombres = "Unicode CLDR, español de América Latina (es-419), por el ICU de Node",
  version_cldr = as.character(res$cldr),
  version_icu = as.character(res$icu),
  consultado = consultado,
  columnas = c("alfa3", "alfa2", "nombre"),
  n_paises = nrow(tabla)
)
jsonlite::write_json(meta, file.path(out_dir, "paises.meta.json"), auto_unbox = TRUE, pretty = TRUE)
cat(sprintf("paises.csv: %d países y territorios (CLDR %s).\n", nrow(tabla), res$cldr))
