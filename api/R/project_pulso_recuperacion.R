# -----------------------------------------------------------------------------
# Copia automática del proyecto y recuperación tras un cierre inesperado
# -----------------------------------------------------------------------------
# Un corte de luz o un motor detenido perdían todo lo hecho desde el último
# Guardar. Con cambios sin guardar, cada 5 minutos se escribe una copia completa
# del proyecto en la carpeta de datos de la app. Nunca se escribe sobre el
# archivo de la persona ni se cambia la sesión: sigue con cambios sin guardar.
#
# Cada copia son dos archivos con el mismo id: `<id>.pulso` y `<id>.rds`, con la
# ruta del archivo original, la hora, los motivos de los cambios y el proceso
# que la escribió. La copia de un proceso vivo es suya. La de un proceso que ya
# no existe quedó de un cierre inesperado y el selector la ofrece.
#
# La copia se retira al guardar, al cerrar el proyecto y al apagar la app con
# normalidad. Una copia abierta se conserva hasta que se guarda o hasta que la
# reemplaza otra más nueva: si la apertura falla, sigue disponible.

.PULSO_RECUPERACION_CADA_S <- 300
.PULSO_RECUPERACION_REVISION_S <- 15

.pulso_recuperacion <- new.env(parent = emptyenv())
.pulso_recuperacion$copias <- list()

.pulso_recuperacion_dir <- function(crear = FALSE) {
  dir <- Sys.getenv("PULSO_RECUPERACION_DIR", "")
  if (!nzchar(dir)) dir <- file.path(tools::R_user_dir("prosecnurapp", which = "data"), "recuperacion")
  if (crear && !dir.exists(dir)) dir.create(dir, recursive = TRUE, showWarnings = FALSE, mode = "0700")
  dir
}

.pulso_recuperacion_archivos <- function(id) {
  base <- file.path(.pulso_recuperacion_dir(), id)
  list(pulso = paste0(base, ".pulso"), ficha = paste0(base, ".rds"))
}

.pulso_recuperacion_borrar <- function(id) {
  unlink(unlist(.pulso_recuperacion_archivos(id)), force = TRUE)
}

# El pid se reutiliza después de reiniciar el equipo: la hora de inicio dice si
# es el mismo proceso.
.pulso_recuperacion_proceso <- function(pid = Sys.getpid()) {
  tryCatch(
    list(pid = as.integer(pid), inicio = as.numeric(ps::ps_create_time(ps::ps_handle(as.integer(pid))))),
    error = function(e) NULL
  )
}

.pulso_recuperacion_proceso_vivo <- function(proceso) {
  actual <- if (is.null(proceso$pid)) NULL else .pulso_recuperacion_proceso(proceso$pid)
  !is.null(actual) && isTRUE(abs(actual$inicio - proceso$inicio) < 2)
}

# Cambia con cada escritura de la sesión que deja cambios sin guardar.
.pulso_recuperacion_firma <- function(s) {
  razones <- s$project_dirty_reasons %||% list()
  paste(vapply(razones, function(r) paste(r$motivo, r$veces, r$ultima), character(1)), collapse = "|")
}

.pulso_recuperacion_guardar_ficha <- function(id, ficha) {
  destino <- .pulso_recuperacion_archivos(id)$ficha
  saveRDS(ficha, paste0(destino, ".tmp"))
  if (!file.rename(paste0(destino, ".tmp"), destino)) stop("no se pudo escribir la ficha de la copia")
}

#' Escribe la copia de la sesión `sid`. Devuelve TRUE si quedó escrita.
#'
#' Trabaja sobre un duplicado de la sesión: `build_pulso()` cambia la ruta y
#' quita la marca de cambios, y nada de eso debe llegar a la sesión abierta.
#' @keywords internal
.pulso_recuperacion_copiar <- function(sid, ahora = Sys.time()) {
  s <- .session_env[[sid]]
  registro <- .pulso_recuperacion$copias[[sid]]
  id <- registro$id %||% paste0("copia_", format(ahora, "%Y%m%d%H%M%S"), "_", basename(tempfile("")))
  temporal <- paste0("recuperacion_", id)
  opciones <- options(prosecnurapp.pulso_compresion = "gzip")
  on.exit({
    options(opciones)
    if (exists(temporal, envir = .session_env, inherits = FALSE)) rm(list = temporal, envir = .session_env)
  }, add = TRUE)
  escrita <- tryCatch({
    # Un proyecto que esta versión no puede guardar tampoco se copia.
    .pulso_version_exigir_guardado(sid)
    .pulso_recuperacion_dir(crear = TRUE)
    .session_env[[temporal]] <- s
    build_pulso(temporal, .pulso_recuperacion_archivos(id)$pulso, allow_empty_overwrite = TRUE)
    .pulso_recuperacion_guardar_ficha(id, list(
      proceso = .pulso_recuperacion_proceso(),
      hora = ahora,
      nombre = .project_status_nombre_estudio(s),
      motivos = .project_dirty_reasons_payload(s),
      # Ruta, último guardado, identidad y demás datos del archivo original.
      proyecto = s[grepl("^project_", names(s))]
    ))
    TRUE
  }, error = function(e) {
    message(sprintf("[prosecnur-app] no se pudo escribir la copia automática: %s", conditionMessage(e)))
    FALSE
  })
  # También tras un fallo se espera el siguiente turno, para no reintentar sin pausa.
  .pulso_recuperacion$copias[[sid]] <- list(
    id = id, desde = ahora, firma = .pulso_recuperacion_firma(s),
    adoptada = isTRUE(registro$adoptada) && !escrita
  )
  escrita
}

#' Revisa las sesiones abiertas: copia las que llevan 5 minutos con cambios
#' nuevos y retira las copias de las que ya no los tienen.
#' @keywords internal
.pulso_recuperacion_revisar <- function(ahora = Sys.time(), cada = .PULSO_RECUPERACION_CADA_S) {
  pendientes <- Filter(function(sid) {
    s <- .session_env[[sid]]
    isTRUE(s$project_dirty) && nzchar(as.character(s$project_path %||% "")[1])
  }, ls(.session_env))
  for (sid in setdiff(names(.pulso_recuperacion$copias), pendientes)) .pulso_recuperacion_soltar(sid)
  for (sid in pendientes) {
    registro <- .pulso_recuperacion$copias[[sid]]
    if (is.null(registro)) {
      registro <- list(id = NULL, desde = ahora, firma = "", adoptada = FALSE)
      .pulso_recuperacion$copias[[sid]] <- registro
    }
    if (as.numeric(difftime(ahora, registro$desde, units = "secs")) < cada) next
    if (identical(registro$firma, .pulso_recuperacion_firma(.session_env[[sid]]))) next
    .pulso_recuperacion_copiar(sid, ahora)
  }
  invisible(pendientes)
}

.pulso_recuperacion_soltar <- function(sid) {
  id <- .pulso_recuperacion$copias[[sid]]$id
  if (!is.null(id)) .pulso_recuperacion_borrar(id)
  .pulso_recuperacion$copias[[sid]] <- NULL
}

#' Al terminar el proceso. Con un apagado normal la persona ya decidió qué hacer
#' con sus cambios y las copias se retiran, menos una que se abrió y no se volvió
#' a escribir. Si lo que terminó fue la app, se escribe lo último.
#' @keywords internal
.pulso_recuperacion_al_salir <- function(inesperado) {
  if (inesperado) return(invisible(.pulso_recuperacion_revisar(cada = 0)))
  for (sid in names(.pulso_recuperacion$copias)) {
    if (!isTRUE(.pulso_recuperacion$copias[[sid]]$adoptada)) .pulso_recuperacion_soltar(sid)
  }
}

#' Inicia la revisión periódica. Solo la llama `run_app()`.
#' @keywords internal
.pulso_recuperacion_iniciar <- function() {
  if (isTRUE(is_public_mode())) return(invisible(FALSE))
  paso <- function() {
    tryCatch(.pulso_recuperacion_revisar(), error = function(e) {
      message(sprintf("[prosecnur-app] copia automática: %s", conditionMessage(e)))
    })
    later::later(paso, delay = .PULSO_RECUPERACION_REVISION_S)
  }
  later::later(paso, delay = .PULSO_RECUPERACION_REVISION_S)
  invisible(TRUE)
}

.pulso_recuperacion_leer <- function(id) {
  archivos <- .pulso_recuperacion_archivos(id)
  if (!file.exists(archivos$pulso)) return(NULL)
  ficha <- tryCatch(readRDS(archivos$ficha), error = function(e) NULL)
  if (is.null(ficha) || !is.list(ficha$proyecto)) NULL else ficha
}

.pulso_recuperacion_ids <- function() {
  sub("\\.rds$", "", list.files(.pulso_recuperacion_dir(), pattern = "^copia_.*\\.rds$"))
}

#' Copias que dejó un cierre inesperado, de la más nueva a la más antigua.
#' @keywords internal
.pulso_recuperacion_listar <- function() {
  copias <- lapply(.pulso_recuperacion_ids(), function(id) {
    ficha <- .pulso_recuperacion_leer(id)
    if (is.null(ficha) || .pulso_recuperacion_proceso_vivo(ficha$proceso)) return(NULL)
    ruta <- as.character(ficha$proyecto$project_path %||% "")[1]
    guardado <- if (file.exists(ruta)) .pulso_manifest_peek(ruta)$saved_at else NULL
    list(
      id = id,
      nombre = ficha$nombre,
      ruta = ruta,
      ruta_copia = normalizePath(.pulso_recuperacion_archivos(id)$pulso, mustWork = FALSE),
      hora_copia = format(ficha$hora, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
      archivo_existe = file.exists(ruta),
      hora_archivo = as.character(guardado %||% NA_character_)[1],
      motivos = I(ficha$motivos)
    )
  })
  copias <- Filter(Negate(is.null), copias)
  copias[order(vapply(copias, `[[`, character(1), "hora_copia"), decreasing = TRUE)]
}

.pulso_recuperacion_descartar <- function(id) {
  id <- as.character(id %||% "")[1]
  if (!id %in% .pulso_recuperacion_ids()) {
    stop_api(404, "E_COPIA_NO_ENCONTRADA", "La copia recuperada ya no está en este equipo.")
  }
  if (.pulso_recuperacion_proceso_vivo(.pulso_recuperacion_leer(id)$proceso)) {
    stop_api(409, "E_COPIA_EN_USO", "La copia es de un proyecto que está abierto. Se retira sola al guardarlo o cerrarlo.")
  }
  .pulso_recuperacion_borrar(id)
  list(ok = TRUE)
}

#' Abre un `.pulso`. Si es una copia automática, la sesión queda trabajando con
#' el archivo original y con cambios sin guardar: el archivo se modifica recién
#' al guardar.
#' @keywords internal
.pulso_abrir <- function(src_path) {
  resultado <- load_pulso(src_path)
  mismo_dir <- identical(normalizePath(dirname(src_path), winslash = "/", mustWork = FALSE),
                         normalizePath(.pulso_recuperacion_dir(), winslash = "/", mustWork = FALSE))
  id <- sub("\\.pulso$", "", basename(src_path), ignore.case = TRUE)
  ficha <- if (mismo_dir) .pulso_recuperacion_leer(id) else NULL
  if (is.null(ficha)) return(resultado)
  sid <- resultado$session_id
  s <- .session_env[[sid]]
  s[grepl("^project_", names(s))] <- NULL
  s <- c(s, ficha$proyecto)
  .session_env[[sid]] <- s
  # Pasa a ser la copia de este proceso: nadie más la ofrece mientras está abierta.
  ficha$proceso <- .pulso_recuperacion_proceso()
  .pulso_recuperacion_guardar_ficha(id, ficha)
  .pulso_recuperacion$copias[[sid]] <- list(
    id = id, desde = Sys.time(), firma = .pulso_recuperacion_firma(s), adoptada = TRUE
  )
  resultado$project_path <- s$project_path
  resultado$recuperado <- TRUE
  resultado
}

mount_proyecto_recuperacion <- function(pr) {
  pr |>
    plumber::pr_get("/api/project/recuperacion", wrap_endpoint(function(req, res) {
      list(copias = I(.pulso_recuperacion_listar()))
    })) |>
    plumber::pr_post("/api/project/recuperacion/descartar", wrap_endpoint(function(req, res, id = NULL, ...) {
      .pulso_recuperacion_descartar(id)
    }))
}
