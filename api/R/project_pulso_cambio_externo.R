# -----------------------------------------------------------------------------
# Un `.pulso` que cambió fuera de esta sesión
# -----------------------------------------------------------------------------
# Guardar reemplaza el archivo completo. Con el estudio en una carpeta
# compartida, quien guardaba segundo borraba lo que la otra persona había
# guardado y la app respondía que todo salió bien. Al abrir y al guardar se
# anota la huella del archivo. Antes de reemplazarlo se vuelve a leer: si el
# contenido es otro, 409 con las áreas que difieren, y decide la persona.
#
# La huella compara primero tamaño y fecha. Una carpeta sincronizada puede
# cambiar la fecha sin tocar el contenido, así que la suma md5 tiene la última
# palabra.

.pulso_huella <- function(path) {
  info <- file.info(path)
  list(
    bytes = as.numeric(info$size),
    fecha = as.numeric(info$mtime),
    md5   = unname(tools::md5sum(path))
  )
}

# Resumen de cada clave del estado, para decir qué áreas difieren.
.pulso_resumen_claves <- function(estado) {
  if (!is.list(estado) || !length(estado)) return(character(0))
  internas <- session_schema()
  internas <- internas$clave[internas$tipo == "literal" & internas$categoria == "interna"]
  claves <- setdiff(names(estado), c("", internas))
  vapply(claves, function(k) {
    tryCatch(rlang::hash(estado[[k]]), error = function(e) NA_character_)
  }, character(1))
}

#' Anota en la sesión `s` la versión del archivo con la que trabaja.
#' @keywords internal
.pulso_anotar_archivo <- function(s, path, estado) {
  s$project_huella <- tryCatch(
    c(.pulso_huella(path), list(claves = .pulso_resumen_claves(estado))),
    error = function(e) NULL
  )
  s
}

.pulso_mismo_archivo <- function(a, b) {
  identical(normalizePath(a, winslash = "/", mustWork = FALSE),
            normalizePath(b, winslash = "/", mustWork = FALSE))
}

# Fecha de guardado y claves distintas de la versión que está en el disco.
.pulso_version_en_disco <- function(path, claves_abiertas) {
  dir <- tempfile("pulso_disco_")
  dir.create(dir, recursive = TRUE, showWarnings = FALSE)
  on.exit(unlink(dir, recursive = TRUE, force = TRUE), add = TRUE)
  tryCatch({
    zip::unzip(path, files = c("manifest.json", "state.rds"), exdir = dir)
    manifest <- jsonlite::fromJSON(file.path(dir, "manifest.json"), simplifyVector = TRUE)
    disco <- .pulso_resumen_claves(readRDS(file.path(dir, "state.rds")))
    todas <- union(names(disco), names(claves_abiertas))
    distintas <- todas[!vapply(todas, function(k) {
      identical(unname(disco[k]), unname(claves_abiertas[k]))
    }, logical(1))]
    list(guardado = as.character(manifest$saved_at %||% "")[1], claves = distintas)
  }, error = function(e) list(guardado = "", claves = character(0)))
}

#' Detiene un guardado que reemplazaría cambios ajenos.
#'
#' Solo mira el archivo con el que trabaja la sesión: Guardar como a otra ruta
#' ya lo confirma el diálogo del sistema. `forzar` es la decisión explícita de
#' reemplazar.
#' @keywords internal
.pulso_exigir_sin_cambio_externo <- function(s, dest_path, forzar = FALSE) {
  abierto <- as.character(s$project_path %||% "")[1]
  if (isTRUE(forzar) || !nzchar(abierto) || !.pulso_mismo_archivo(abierto, dest_path)) return(invisible(TRUE))
  if (!dir.exists(dirname(dest_path))) {
    stop_api(409, "E_PULSO_CARPETA_AUSENTE", paste0(
      "La carpeta del proyecto ya no está en ", dirname(dest_path),
      ". Puede haber cambiado de nombre o de lugar. El proyecto sigue sin guardar: usa Guardar como ",
      "para elegir la carpeta."
    ))
  }
  huella <- s$project_huella
  if (is.null(huella) || !file.exists(dest_path)) return(invisible(TRUE))
  info <- file.info(dest_path)
  if (identical(as.numeric(info$size), huella$bytes) && identical(as.numeric(info$mtime), huella$fecha)) {
    return(invisible(TRUE))
  }
  if (identical(unname(tools::md5sum(dest_path)), huella$md5)) return(invisible(TRUE))
  disco <- .pulso_version_en_disco(dest_path, huella$claves)
  stop_api(
    409, "E_PULSO_CAMBIO_EXTERNO",
    paste0("El archivo del proyecto cambió desde que lo abriste: otra persona u otro equipo lo guardó. ",
           "El proyecto sigue sin guardar."),
    details = list(guardado = disco$guardado, claves = I(disco$claves))
  )
}
