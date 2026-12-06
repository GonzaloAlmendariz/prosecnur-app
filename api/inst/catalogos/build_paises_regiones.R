#!/usr/bin/env Rscript
# Agrega a paises.csv la región y la subregión de cada país según la clasificación M49 de la División de
# Estadística de las Naciones Unidas (https://unstats.un.org/unsd/methodology/m49/).
#
# Fuente de la tabla: el CSV `all/all.csv` de github.com/lukes/ISO-3166-Countries-with-Regional-Codes, que cruza
# ISO 3166-1 con los códigos M49 de región y subregión. Se cruza por alfa-3 y por el código M49 de región, no por el
# nombre. Los nombres en español son los de la versión en español de M49 (el inglés del CSV no se usa).
#
# M49 no clasifica Antártida (ATA) ni Taiwán (TWN): quedan sin región y se dice en paises.meta.json.
#
# Uso:
#   Rscript api/inst/catalogos/build_paises_regiones.R <ruta a all.csv>
# Falla si un país de paises.csv no está en el CSV fuente o si aparece un código de región sin nombre en español.

options(stringsAsFactors = FALSE, warn = 1)
args <- commandArgs(trailingOnly = TRUE)
if (length(args) != 1L || !file.exists(args[1])) stop("Indique la ruta del CSV de regiones M49.", call. = FALSE)
script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1])
dir <- dirname(normalizePath(script_path, mustWork = FALSE))

REGIONES <- c("002" = "África", "019" = "Américas", "142" = "Asia", "150" = "Europa", "009" = "Oceanía")
SUBREGIONES <- c(
  "015" = "África septentrional", "202" = "África subsahariana", "419" = "América Latina y el Caribe",
  "021" = "América septentrional", "143" = "Asia central", "030" = "Asia oriental", "035" = "Asia sudoriental",
  "034" = "Asia meridional", "145" = "Asia occidental", "151" = "Europa oriental", "154" = "Europa septentrional",
  "039" = "Europa meridional", "155" = "Europa occidental", "053" = "Australia y Nueva Zelandia", "054" = "Melanesia",
  "057" = "Micronesia", "061" = "Polinesia"
)

paises <- utils::read.csv(file.path(dir, "paises.csv"), colClasses = "character", encoding = "UTF-8", na.strings = character(0))
paises <- paises[, c("alfa3", "alfa2", "nombre")]
m49 <- utils::read.csv(args[1], colClasses = "character", encoding = "UTF-8", na.strings = character(0), check.names = FALSE)
fila <- match(paises$alfa3, m49[["alpha-3"]])
if (anyNA(fila)) stop(sprintf("No están en la fuente: %s.", paste(paises$alfa3[is.na(fila)], collapse = ", ")), call. = FALSE)
reg <- m49[["region-code"]][fila]
sub <- m49[["sub-region-code"]][fila]
sin_nombre <- setdiff(c(reg[nzchar(reg)], sub[nzchar(sub)]), c(names(REGIONES), names(SUBREGIONES)))
if (length(sin_nombre)) stop(sprintf("Códigos M49 sin nombre en español: %s.", paste(sin_nombre, collapse = ", ")), call. = FALSE)
paises$region <- ifelse(nzchar(reg), unname(REGIONES[reg]), "")
paises$subregion <- ifelse(nzchar(sub), unname(SUBREGIONES[sub]), "")
utils::write.csv(paises, file.path(dir, "paises.csv"), row.names = FALSE, fileEncoding = "UTF-8")

meta_path <- file.path(dir, "paises.meta.json")
meta <- jsonlite::read_json(meta_path)
meta$fuente_regiones <- "Naciones Unidas, clasificación M49, vía github.com/lukes/ISO-3166-Countries-with-Regional-Codes (all/all.csv)"
meta$consultado_regiones <- format(Sys.Date())
meta$sin_region <- as.list(paises$alfa3[!nzchar(paises$region)])
meta$columnas <- list("alfa3", "alfa2", "nombre", "region", "subregion")
jsonlite::write_json(meta, meta_path, auto_unbox = TRUE, pretty = TRUE)
cat(sprintf("%d países, %d sin región.\n", nrow(paises), sum(!nzchar(paises$region))))
