#!/usr/bin/env Rscript

local({
  tryCatch(Sys.setlocale("LC_ALL", "English_United States.UTF-8"), error = function(e) NULL, warning = function(w) NULL)
  if (!isTRUE(l10n_info()[["UTF-8"]])) {
    tryCatch(Sys.setlocale("LC_ALL", "C.UTF-8"), error = function(e) NULL, warning = function(w) NULL)
  }
})
options(encoding = "UTF-8")

args <- commandArgs(trailingOnly = TRUE)
`%||%` <- function(a, b) {
  if (length(a) == 0 || is.na(a) || !nzchar(a)) b else a
}

package_arg <- if (length(args) >= 1) args[[1]] else ""
library_arg <- if (length(args) >= 2) args[[2]] else ""
package_dir <- normalizePath(package_arg %||% "runtime/r-packages", mustWork = FALSE)
library_value <- library_arg %||% Sys.getenv("R_LIBS_USER")
if (is.na(library_value) || !nzchar(library_value)) {
  stop("R_LIBS_USER no está definido y no se pasó una librería destino.", call. = FALSE)
}
library_dir <- normalizePath(library_value, mustWork = FALSE)

if (!dir.exists(package_dir)) {
  stop("No se encontró la carpeta de paquetes offline: ", package_dir, call. = FALSE)
}
dir.create(library_dir, recursive = TRUE, showWarnings = FALSE)
.libPaths(unique(c(library_dir, .libPaths())))

zip_files <- list.files(package_dir, pattern = "\\.zip$", full.names = TRUE)
if (!length(zip_files)) {
  stop("No hay paquetes .zip en: ", package_dir, call. = FALSE)
}

manifest_path <- file.path(package_dir, "manifest.csv")
if (!file.exists(manifest_path) || file.info(manifest_path)$size <= 0) {
  stop("Falta manifest.csv para verificar los paquetes offline.", call. = FALSE)
}
manifest <- utils::read.csv(
  manifest_path,
  colClasses = "character",
  check.names = FALSE,
  stringsAsFactors = FALSE
)
required_manifest_fields <- c("package", "version", "binary_md5", "file")
if (!nrow(manifest) || !all(required_manifest_fields %in% names(manifest))) {
  stop("manifest.csv no cumple el contrato de paquetes offline.", call. = FALSE)
}
if (
  anyNA(manifest[required_manifest_fields]) ||
  any(!nzchar(manifest$file)) ||
  anyDuplicated(manifest$file) ||
  any(basename(manifest$file) != manifest$file) ||
  any(!grepl("^[0-9A-Fa-f]{32}$", manifest$binary_md5))
) {
  stop("manifest.csv contiene entradas inválidas o duplicadas.", call. = FALSE)
}
expected_files <- sort(manifest$file)
actual_files <- sort(basename(zip_files))
if (!identical(actual_files, expected_files)) {
  stop("El bundle Windows no coincide exactamente con manifest.csv.", call. = FALSE)
}
declared_md5 <- setNames(tolower(manifest$binary_md5), manifest$file)
actual_md5 <- unname(tools::md5sum(file.path(package_dir, expected_files)))
invalid_md5 <- expected_files[actual_md5 != unname(declared_md5[expected_files])]
if (length(invalid_md5)) {
  stop(
    "Checksum inválido en paquetes offline Windows: ",
    paste(invalid_md5, collapse = ", "),
    call. = FALSE
  )
}

cat("[Prosecnur] Librería R offline: ", library_dir, "\n", sep = "")
cat("[Prosecnur] Instalando ", length(zip_files), " paquetes desde bundle local...\n", sep = "")
utils::install.packages(zip_files, repos = NULL, type = "win.binary", lib = library_dir)

file_arg <- grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% NA_character_
script_path <- normalizePath(sub("^--file=", "", file_arg), mustWork = FALSE)
root <- normalizePath(file.path(dirname(script_path), ".."), mustWork = FALSE)
desc_path <- file.path(root, "api", "DESCRIPTION")
if (!file.exists(desc_path)) {
  stop("No se encontró api/DESCRIPTION dentro del bundle.", call. = FALSE)
}

desc <- read.dcf(desc_path)[1, ]
dependency_fields <- intersect(c("Depends", "Imports", "Suggests"), names(desc))
dependency_text <- paste(stats::na.omit(desc[dependency_fields]), collapse = ",")
required <- trimws(unlist(strsplit(dependency_text, ","), use.names = FALSE))
required <- sub("\\s*\\(.*\\)$", "", required)
required <- unique(c("pkgload", "quarto", setdiff(required[nzchar(required)], c("R", "testthat"))))

missing <- required[!vapply(required, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing)) {
  stop("Faltan paquetes R tras instalación offline: ", paste(missing, collapse = ", "), call. = FALSE)
}

# Instalar el paquete local de Prosecnur en la misma librería. Así los jobs
# callr y el arranque empaquetado usan exactamente el código del instalador y
# no intentan reinstalar la fuente cada vez que se abre la aplicación.
utils::install.packages(
  file.path(root, "api"), repos = NULL, type = "source", lib = library_dir,
  INSTALL_opts = c("--no-multiarch", "--no-docs", "--no-byte-compile")
)
expected_version <- as.character(desc[["Version"]])
installed_version <- tryCatch(
  as.character(utils::packageVersion("prosecnurapp", lib.loc = library_dir)),
  error = function(e) NA_character_
)
if (is.na(installed_version) || !identical(installed_version, expected_version)) {
  stop(
    "No se pudo instalar prosecnurapp ", expected_version,
    " en la librería local (versión encontrada: ", installed_version %||% "ninguna", ").",
    call. = FALSE
  )
}

# Funciones ya compiladas al armar el instalador. Si no sirven, queda el motor recién instalado.
tryCatch({
  source(file.path(root, "launcher", "motor_compilado.R"), encoding = "UTF-8")
  .motor_usar_compilado(file.path(root, "motor"), file.path(root, "api"), library_dir)
}, error = function(e) cat("[Prosecnur] Motor sin compilar: ", conditionMessage(e), "\n", sep = ""))

cat("[Prosecnur] Dependencias y motor R offline listos.\n")
