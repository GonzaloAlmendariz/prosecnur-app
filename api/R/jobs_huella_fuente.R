# jobs_huella_fuente.R — huella de la fuente de `api/` y marca del paquete instalado con esa fuente.
#
# Cada trabajo callr y el arranque del motor cargaban la fuente con `load_all`: ~10 s por trabajo medidos en la nube
# (1662 archivos de R/), frente a ~0.5 s de `library(prosecnurapp)`. El launcher reinstala el paquete cuando la fuente
# cambia y, al terminar, deja en el paquete instalado la huella de la fuente que instaló. Quien vaya a cargar la fuente
# compara esa marca con la huella actual: si coinciden, el instalado ES esa fuente y se carga con `library()`; si no
# (fuente editada después, instalación manual sin marca), se sigue con `load_all` como antes.
#
# Este archivo no usa nada del paquete ni helpers propios: lo leen `launcher/launch.R` (con `sys.source`, antes de
# cargar el paquete) y el bootstrap del worker en `jobs.R` (la función viaja sin entorno).

#' Huella de la fuente del paquete en `api_dir`
#'
#' md5 del contenido de `R/*.R`, `DESCRIPTION` y `NAMESPACE`, más ruta, tamaño y fecha de cada archivo de `inst/`
#' (127 MB: leer su contenido en cada trabajo costaría más que el `load_all` que se ahorra). `NA` si no hay fuente.
#' @noRd
.jobs_huella_fuente <- function(api_dir) {
  if (!is.character(api_dir) || length(api_dir) != 1L || !nzchar(api_dir) || !dir.exists(file.path(api_dir, "R"))) {
    return(NA_character_)
  }
  # Orden radix: igual en cualquier locale (testthat corre con LC_COLLATE=C y el launcher con el del sistema).
  # Con una tilde en la ruta (C:/Users/María), radix rechaza un texto sin codificación declarada: enc2utf8 la declara.
  codigo <- sort(enc2utf8(list.files(file.path(api_dir, "R"), pattern = "\\.[Rr]$", full.names = TRUE)), method = "radix")
  meta <- file.path(api_dir, c("DESCRIPTION", "NAMESPACE"))
  archivos <- c(codigo, meta[file.exists(meta)])
  lineas <- paste(basename(archivos), unname(tools::md5sum(archivos)))
  inst <- file.path(api_dir, "inst")
  if (dir.exists(inst)) {
    rel <- sort(enc2utf8(list.files(inst, recursive = TRUE)), method = "radix")
    info <- file.info(file.path(inst, rel), extra_cols = FALSE)
    lineas <- c(lineas, paste(rel, info$size, format(as.numeric(info$mtime), digits = 15)))
  }
  tmp <- tempfile()
  on.exit(unlink(tmp), add = TRUE)
  writeLines(lineas, tmp, useBytes = TRUE)
  unname(tools::md5sum(tmp))
}

#' Nombre del archivo que marca, dentro del paquete instalado, la huella de la fuente que se instaló
#' @noRd
.jobs_marca_huella_archivo <- function() "prosecnur-huella-fuente"

#' Huella guardada en el paquete instalado (`NA` sin paquete o sin marca)
#' @noRd
.jobs_huella_instalada <- function(lib_loc = NULL) {
  dir_pkg <- tryCatch(find.package("prosecnurapp", lib.loc = lib_loc, quiet = TRUE), error = function(e) character(0))
  if (!length(dir_pkg)) return(NA_character_)
  marca <- file.path(dir_pkg[1], .jobs_marca_huella_archivo())
  if (!file.exists(marca)) return(NA_character_)
  valor <- tryCatch(readLines(marca, n = 1L, warn = FALSE), error = function(e) character(0))
  if (length(valor) != 1L || !nzchar(valor)) NA_character_ else valor
}

#' Deja en el paquete instalado la huella de la fuente de `api_dir` (sólo tras instalarlo desde esa fuente)
#' @noRd
.jobs_marcar_instalado <- function(api_dir, lib_loc = NULL) {
  dir_pkg <- tryCatch(find.package("prosecnurapp", lib.loc = lib_loc, quiet = TRUE), error = function(e) character(0))
  huella <- .jobs_huella_fuente(api_dir)
  if (!length(dir_pkg) || is.na(huella)) return(invisible(FALSE))
  ok <- tryCatch({
    writeLines(huella, file.path(dir_pkg[1], .jobs_marca_huella_archivo()))
    TRUE
  }, error = function(e) FALSE)
  invisible(ok)
}

#' ¿El paquete instalado es exactamente la fuente de `api_dir`?
#' @noRd
.jobs_instalado_es_fuente <- function(api_dir, lib_loc = NULL) {
  guardada <- .jobs_huella_instalada(lib_loc)
  !is.na(guardada) && identical(guardada, .jobs_huella_fuente(api_dir))
}

#' `.jobs_instalado_es_fuente` sin el entorno del paquete, para el bootstrap del worker
#'
#' El bootstrap decide qué cargar ANTES de tener el paquete: una función con entorno `namespace:prosecnurapp` obligaría
#' al worker a cargar el paquete al deserializarla. Ésta viaja con sus helpers en un entorno hijo de `baseenv()`.
#' @noRd
.jobs_verificador_portatil <- function() {
  e <- new.env(parent = baseenv())
  for (nm in c(".jobs_huella_fuente", ".jobs_marca_huella_archivo", ".jobs_huella_instalada", ".jobs_instalado_es_fuente")) {
    f <- get(nm, mode = "function")
    environment(f) <- e
    assign(nm, f, envir = e)
  }
  e$.jobs_instalado_es_fuente
}

#' Huella guardada en el paquete instalado que está cargado en este proceso (`NA` si no la tiene)
#' @noRd
.jobs_huella_instalada_cargada <- function() {
  ruta <- tryCatch(getNamespaceInfo(asNamespace("prosecnurapp"), "path"), error = function(e) "")
  marca <- file.path(ruta, .jobs_marca_huella_archivo())
  if (!nzchar(ruta) || !file.exists(marca)) return(NA_character_)
  valor <- tryCatch(readLines(marca, n = 1L, warn = FALSE), error = function(e) character(0))
  if (length(valor) != 1L || !nzchar(valor)) NA_character_ else valor
}

#' Deja visibles en el search path todos los objetos del paquete, como hace `load_all`
#'
#' Con `load_all` cada función interna queda alcanzable desde `globalenv()`, y el código que compila el motor de reglas lo
#' usa: `ast_to_r()` emite `get('.vd_cmp_const_eq', envir = globalenv())` y se evalúa en entornos hijos de `globalenv()`.
#' Con `library()` sólo se verían los exportados. Cuando el arranque o un trabajo cargan el instalado en lugar de la fuente
#' idéntica, se adjunta este entorno para que todo se comporte igual que con `load_all`.
#' @noRd
.jobs_exponer_internos <- function() {
  nombre <- "prosecnurapp:internos"
  if (nombre %in% search()) return(invisible(FALSE))
  ns <- asNamespace("prosecnurapp")
  destino <- new.env(parent = emptyenv())
  for (nm in ls(ns, all.names = TRUE)) {
    if (nm %in% c(".__NAMESPACE__.", ".__S3MethodsTable__.", ".packageName")) next
    assign(nm, get(nm, envir = ns, inherits = FALSE), envir = destino)
  }
  attach_fn <- get("attach", envir = baseenv())
  attach_fn(destino, name = nombre, warn.conflicts = FALSE)
  invisible(TRUE)
}
