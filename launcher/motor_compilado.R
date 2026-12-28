# motor_compilado.R: usa en la instalación las funciones del motor ya compiladas.
#
# El motor se instala sin compilar porque compilarlo toma varios minutos en el equipo de la persona. Sin
# compilar, R prepara cada función la primera vez que se usa, y repite ese trabajo cada vez que se abre la
# app. El instalador lleva las funciones compiladas una sola vez, al armarlo (packaging/compilar-motor.R), y
# aquí se ponen en el lugar de las recién instaladas. Si algo no coincide o no carga, queda la instalación
# de siempre.
#
# Solo usa R base: lo leen `launch.R` (macOS) y el script offline de Windows antes de cargar el paquete.

.motor_archivos <- function() c("prosecnurapp.rdb", "prosecnurapp.rdx")

# Identidad del código de `api/`. No incluye fechas ni rutas: se compara entre el equipo que arma el
# instalador y el que instala.
.motor_identidad <- function(api_dir) {
  codigo <- sort(enc2utf8(list.files(file.path(api_dir, "R"), pattern = "\\.[Rr]$", full.names = TRUE)), method = "radix")
  archivos <- c(codigo, file.path(api_dir, "DESCRIPTION"), file.path(api_dir, "NAMESPACE"))
  if (!length(codigo) || !all(file.exists(archivos))) return(NA_character_)
  tmp <- tempfile()
  on.exit(unlink(tmp), add = TRUE)
  con <- file(tmp, open = "wb")
  writeLines(paste(basename(archivos), unname(tools::md5sum(archivos))), con, sep = "\n", useBytes = TRUE)
  close(con)
  unname(tools::md5sum(tmp))
}

.motor_version_r <- function() paste(R.version$major, sub("[.].*$", "", R.version$minor), sep = ".")

# Motivo por el que los archivos compilados no sirven para esta fuente y este R, o "" si sirven.
.motor_impedimento <- function(motor_dir, api_dir) {
  manifiesto <- file.path(motor_dir, "manifiesto.dcf")
  rutas <- file.path(motor_dir, .motor_archivos())
  if (!file.exists(manifiesto) || !all(file.exists(rutas))) return("faltan archivos")
  datos <- tryCatch(read.dcf(manifiesto)[1, ], error = function(e) NULL)
  campos <- c("R", "Codigo", "MD5rdb", "MD5rdx")
  if (is.null(datos) || !all(campos %in% names(datos))) return("el manifiesto no se puede leer")
  if (!identical(datos[["R"]], .motor_version_r())) return(paste("se compiló con R", datos[["R"]]))
  if (!identical(datos[["Codigo"]], .motor_identidad(api_dir))) return("se compiló con otra versión del código")
  if (!identical(unname(tools::md5sum(rutas)), unname(datos[c("MD5rdb", "MD5rdx")]))) return("los archivos están dañados")
  ""
}

# Carga el paquete instalado en un R nuevo y ejecuta una función. TRUE si responde.
.motor_carga <- function(library_dir) {
  codigo <- paste0(
    "l <- commandArgs(TRUE); .libPaths(unique(c(l, .libPaths()))); ",
    "ns <- loadNamespace('prosecnurapp', lib.loc = l[1]); ",
    "f <- get('.jobs_huella_instalada', envir = ns); invisible(f()); ",
    "for (n in ls(ns, all.names = TRUE)) get(n, envir = ns); cat('motor-listo')"
  )
  guion <- tempfile(fileext = ".R")
  on.exit(unlink(guion), add = TRUE)
  writeLines(codigo, guion)
  rscript <- file.path(R.home("bin"), if (.Platform$OS.type == "windows") "Rscript.exe" else "Rscript")
  salida <- tryCatch(
    suppressWarnings(system2(rscript, shQuote(c(guion, library_dir)), stdout = TRUE, stderr = FALSE, timeout = 120)),
    error = function(e) character(0)
  )
  any(grepl("motor-listo", salida, fixed = TRUE))
}

# Pone las funciones compiladas en el paquete recién instalado. Devuelve TRUE si quedaron en uso.
.motor_usar_compilado <- function(motor_dir, api_dir, library_dir, carga = .motor_carga) {
  if (!dir.exists(motor_dir)) return(FALSE)
  aviso <- function(motivo) {
    cat("[Prosecnur] Motor sin compilar: ", motivo, ".\n", sep = "")
    FALSE
  }
  impedimento <- tryCatch(.motor_impedimento(motor_dir, api_dir), error = function(e) conditionMessage(e))
  if (nzchar(impedimento)) return(aviso(impedimento))
  destino <- file.path(library_dir, "prosecnurapp", "R", .motor_archivos())
  if (!all(file.exists(destino))) return(aviso("el paquete instalado no tiene la forma esperada"))
  respaldo <- paste0(destino, ".sin-compilar")
  restaurar <- function() {
    file.copy(respaldo[file.exists(respaldo)], destino[file.exists(respaldo)], overwrite = TRUE)
    unlink(respaldo)
  }
  if (!all(file.copy(destino, respaldo, overwrite = TRUE))) {
    unlink(respaldo)
    return(aviso("no se pudo guardar una copia del paquete instalado"))
  }
  copiado <- all(file.copy(file.path(motor_dir, .motor_archivos()), destino, overwrite = TRUE))
  if (!copiado || !isTRUE(carga(library_dir))) {
    restaurar()
    return(aviso("la versión compilada no cargó en este equipo"))
  }
  unlink(respaldo)
  cat("[Prosecnur] Motor compilado en uso.\n")
  TRUE
}
