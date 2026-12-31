#!/usr/bin/env Rscript
# compilar-motor.R: compila una vez las funciones del motor para que viajen en el instalador.
#
# Uso: Rscript packaging/compilar-motor.R <api-dir> <salida>
#
# Necesita el R del instalador (misma versión menor) y las dependencias de `api/DESCRIPTION`. El paquete es
# solo código de R, así que el resultado sirve en Windows y en macOS. Si `salida` ya corresponde a este
# código y a este R, no se repite. launcher/motor_compilado.R lo aplica al instalar.

args <- commandArgs(trailingOnly = TRUE)
if (length(args) != 2L) stop("uso: compilar-motor.R <api-dir> <salida>", call. = FALSE)
options(encoding = "UTF-8")
guion <- normalizePath(sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1]))
source(file.path(dirname(dirname(guion)), "launcher", "motor_compilado.R"), encoding = "UTF-8")

api_dir <- normalizePath(args[[1]], mustWork = TRUE)
salida <- args[[2]]
if (dir.exists(salida) && !nzchar(.motor_impedimento(salida, api_dir))) {
  cat("[Prosecnur] El motor compilado ya corresponde a este código.\n")
  quit(status = 0L)
}

# `inst/` no participa en la compilación y pesa más de 100 MB: se instala una copia sin esa carpeta.
trabajo <- tempfile("motor-")
fuente <- file.path(trabajo, "api")
libreria <- file.path(trabajo, "libreria")
dir.create(fuente, recursive = TRUE)
dir.create(libreria)
invisible(file.copy(file.path(api_dir, c("R", "DESCRIPTION", "NAMESPACE")), fuente, recursive = TRUE))
# La identidad es la de la copia que se compila: un cambio en `api/` durante la compilación no se le atribuye.
codigo <- .motor_identidad(fuente)
estado <- system2(
  file.path(R.home("bin"), "R"),
  c("CMD", "INSTALL", "--byte-compile", "--no-docs", "--no-multiarch", "--no-test-load",
    paste0("--library=", shQuote(libreria)), shQuote(fuente))
)
compilados <- file.path(libreria, "prosecnurapp", "R", .motor_archivos())
if (!identical(as.integer(estado), 0L) || !all(file.exists(compilados))) {
  stop("No se pudo compilar el motor.", call. = FALSE)
}

unlink(salida, recursive = TRUE)
dir.create(salida, recursive = TRUE)
if (!all(file.copy(compilados, salida))) stop("No se pudo guardar el motor compilado.", call. = FALSE)
md5 <- unname(tools::md5sum(file.path(salida, .motor_archivos())))
write.dcf(
  data.frame(R = .motor_version_r(), Codigo = codigo, MD5rdb = md5[[1]], MD5rdx = md5[[2]]),
  file.path(salida, "manifiesto.dcf")
)
unlink(trabajo, recursive = TRUE)
cat(sprintf("[Prosecnur] Motor compilado: %.1f MB.\n", sum(file.size(file.path(salida, .motor_archivos()))) / 1e6))
