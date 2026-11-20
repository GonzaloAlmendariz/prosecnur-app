# Publicación del tablero como paquete descargable (ADR 0151 §10), en segundo plano.
#
# Arma el paquete de `.tablero_paquete_armar` en un job y lo deja en las
# descargas de la sesión de dos formas: la carpeta y un zip registrado como
# entregable (descarga por /api/files/<file_id>/download y copia junto al
# proyecto con el registro de ADR 0133). No sube nada a ningún destino.
#
# Patrón copiado:
#   - snapshot de sesión para el worker: carga_platform_jobs.R. El hilo
#     principal guarda la sesión en un RDS (`job_save_rds`) y el worker la
#     siembra en su `.session_env[[sid]]`; así `.tablero_paquete_armar` corre sin
#     cambios. El snapshot se borra en `on_cleanup` en cualquier final.
#   - error de dominio y registro del archivo: xlsform_editor_export.R. Un
#     `stop_api` del armado viaja en `result_data = {ok: false, error}` (lo lee
#     `jobResultDomainError()` del front); el zip se registra en `on_complete`,
#     en el proceso principal.
#
# Contrato:
#   POST /api/dashboard/tablero/paquete -> {ok: true, job_id, kind}   kind = "dashboard.tablero_paquete"
#   GET  /api/jobs/<job_id>: progress.phase base -> estados (current/total) -> lista
#        -> datos_personales -> comprimir; status "done" con result_data
#        {ok: true, file_id, filename, size, carpeta, resumen, ...} o
#        {ok: false, error: {code, status, message, details}} sin archivos.

TABLERO_PUBLICAR_KIND <- "dashboard.tablero_paquete"

# Estimación del resumen, con las medidas de dashboard_tablero_paquete.R
# (acnur_acg, 2026-11-20): 0.086 s y 6.2 kB por estado y página, más unos 2 s
# de preparar la base.
TABLERO_PUBLICAR_SEG_BASE <- 2
TABLERO_PUBLICAR_SEG_POR_ARCHIVO <- 0.086
TABLERO_PUBLICAR_BYTES_POR_ARCHIVO <- 6.2 * 1024

# --- Resumen previo (síncrono, sin armar nada) ------------------------------------

#' Lo que tendría el paquete, sin escribir nada
#'
#' Páginas, bloques, filtros declarados, número de estados con el mismo conteo
#' que el armado (`.tablero_paquete_categorias` y `.tablero_paquete_contar_estados`),
#' si pasa el tope, y peso y tiempo estimados. Usa la base analítica que
#' Analítica ya tiene preparada (la primera vez la prepara).
#' @keywords internal
.tablero_publicar_resumen <- function(sid) {
  documento <- .tablero_leer(session_get(sid))
  paginas <- length(documento$paginas)
  bloques <- sum(vapply(documento$paginas, function(p) length(p$bloques), integer(1)))
  out <- list(paginas = paginas, bloques = bloques, filtros = documento$cortes,
              estados = 0L, tope = TABLERO_PAQUETE_MAX_ESTADOS, pasa_tope = FALSE,
              archivos_de_datos = 0L, peso_estimado_bytes = 0L, segundos_estimados = 0)
  if (!paginas) return(out)
  fuente <- .tablero_fuente(sid)
  categorias <- .tablero_paquete_categorias(fuente, documento)
  estados <- .tablero_paquete_contar_estados(categorias, documento$cortes$cruzar_dos)
  # Una página sin bloques que respondan a filtros solo tiene su archivo sin filtro.
  filtrables <- vapply(documento$paginas, function(p) {
    any(vapply(p$bloques, function(b) !is.null(b$consulta) && !isFALSE(b$consulta$cortes), logical(1)))
  }, logical(1))
  con_consulta <- vapply(documento$paginas, function(p) {
    any(vapply(p$bloques, function(b) !is.null(b$consulta), logical(1)))
  }, logical(1))
  archivos <- sum(filtrables) * estados + sum(con_consulta & !filtrables)
  out$estados <- estados
  out$pasa_tope <- estados > TABLERO_PAQUETE_MAX_ESTADOS
  out$archivos_de_datos <- as.integer(archivos)
  out$peso_estimado_bytes <- as.integer(round(archivos * TABLERO_PUBLICAR_BYTES_POR_ARCHIVO))
  out$segundos_estimados <- round(TABLERO_PUBLICAR_SEG_BASE + archivos * TABLERO_PUBLICAR_SEG_POR_ARCHIVO, 1)
  out
}

# --- Worker ------------------------------------------------------------------------

# Traduce un fallo del armado al error de dominio que viaja en `result_data`.
# Un `stop_api` viaja tal cual; cualquier otro error sale como
# E_TABLERO_PAQUETE_FALLO con su referencia y sin el mensaje crudo.
.tablero_publicar_error <- function(e) {
  if (inherits(e, "api_error")) {
    return(list(ok = FALSE, error = list(
      code = e$code, status = as.integer(e$status %||% 500L),
      message = conditionMessage(e), details = e$details)))
  }
  error_id <- .api_error_id()
  message(sprintf("[prosecnur-app] E_TABLERO_PAQUETE_FALLO %s: %s", error_id, conditionMessage(e)))
  list(ok = FALSE, error = list(
    code = "E_TABLERO_PAQUETE_FALLO", status = 500L,
    message = sprintf("No se pudo armar el paquete del tablero (ref. %s).", error_id),
    details = list(error_id = error_id)))
}

# Zip con todo lo que tiene la carpeta, rutas relativas a ella (carpetas vacías incluidas).
.tablero_publicar_comprimir <- function(carpeta, zip_path) {
  # Solo el primer nivel: `mode = "mirror"` ya recorre cada carpeta. Pasarle además
  # el listado recursivo metía cada archivo de datos/ varias veces en el zip.
  contenido <- list.files(carpeta, all.files = TRUE, recursive = FALSE, no.. = TRUE)
  if (file.exists(zip_path)) unlink(zip_path)
  zip::zip(zip_path, files = contenido, root = carpeta, mode = "mirror")
  invisible(zip_path)
}

#' Trabajo del job de publicación (corre en el worker callr)
#'
#' Top-level a propósito: el bootstrap de jobs.R lo vuelve a resolver por nombre
#' en el namespace cargado. Recibe solo rutas y escalares: la sesión viaja en el
#' RDS `state_path`. Si algo falla, no deja ni la carpeta ni el zip.
#' @keywords internal
tablero_paquete_job_runner <- function(sid, state_path, carpeta, result_path, progress_path = NULL) {
  progreso <- job_progress_writer(progress_path)
  limpiar <- function() {
    unlink(carpeta, recursive = TRUE, force = TRUE)
    if (!is.null(result_path)) unlink(result_path, force = TRUE)
  }
  tryCatch({
    .session_env[[sid]] <- readRDS(state_path)
    progreso("base", percent = 2, message = "Preparando la base")
    indice <- .tablero_paquete_armar(sid, carpeta, progreso = progreso)
    progreso("comprimir", percent = 97, message = "Comprimiendo")
    .tablero_publicar_comprimir(carpeta, result_path)
    list(ok = TRUE, resumen = indice$resumen, peso_total_bytes = indice$peso_total_bytes,
         archivos = length(indice$archivos), visor = isTRUE(indice$visor))
  }, error = function(e) {
    limpiar()
    .tablero_publicar_error(e)
  })
}

# --- Lanzamiento y cierre (proceso principal) ----------------------------------------

# `on_complete`: registra el zip como entregable y publica el resultado. Un
# fallo del worker se publica como error de dominio y no deja archivos.
.tablero_publicar_on_complete <- function(sid, filename, carpeta) {
  force(sid); force(filename); force(carpeta)
  function(j) {
    data <- j$result_data %||% list()
    tryCatch({
      if (!isTRUE(data$ok)) {
        unlink(carpeta, recursive = TRUE, force = TRUE)
        if (!is.null(j$result_path)) unlink(j$result_path, force = TRUE)
        if (!is.list(data$error)) data <- .tablero_publicar_error(simpleError("el trabajo no devolvió resultado"))
        return(data)
      }
      if (is.null(j$result_path) || !file.exists(j$result_path)) stop("el trabajo terminó sin escribir el zip")
      s <- session_get(sid)
      out_path <- file.path(s$dir, "downloads", paste0(uuid::UUIDgenerate(), ".zip"))
      dir.create(dirname(out_path), recursive = TRUE, showWarnings = FALSE)
      if (!file.rename(j$result_path, out_path)) {
        file.copy(j$result_path, out_path, overwrite = TRUE)
        unlink(j$result_path)
      }
      meta <- .register_output_file(sid, "dashboard_tablero_paquete", out_path, original_name = filename)
      entregable_respuesta(list(
        ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
        # Solo el nombre de la carpeta: la ruta de la sesión no se publica.
        carpeta = basename(carpeta),
        resumen = data$resumen, peso_total_bytes = data$peso_total_bytes,
        archivos = data$archivos, visor = data$visor
      ), meta)
    }, error = function(e) {
      unlink(carpeta, recursive = TRUE, force = TRUE)
      .tablero_publicar_error(e)
    })
  }
}

#' Lanza el job que arma el paquete del tablero
#'
#' Valida que haya documento con al menos una página antes de lanzar.
#' @return `list(ok, job_id, kind)`, el formato de los demás jobs.
#' @keywords internal
.tablero_publicar_lanzar <- function(sid) {
  s <- session_get(sid)
  documento <- .tablero_leer(s)
  if (!length(documento$paginas)) {
    stop_api(409, "E_TABLERO_PAQUETE_VACIO", "El tablero no tiene páginas: no hay nada que publicar.")
  }
  filename <- .export_filename(sid, "dashboard_tablero_paquete", "zip",
                               detalle = documento$identidad$titulo)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  state_path <- job_save_rds(sid, "tablero_paquete_estado", s)
  runner <- tablero_paquete_job_runner
  attr(runner, "prosecnur_job_function_name") <- "tablero_paquete_job_runner"
  job_id <- tryCatch(
    job_submit(
      sid = sid,
      kind = TABLERO_PUBLICAR_KIND,
      func = runner,
      args = list(sid = sid, state_path = state_path, carpeta = carpeta),
      result_filename = filename,
      on_complete = .tablero_publicar_on_complete(sid, filename, carpeta),
      # El snapshot de la sesión no sobrevive al job, termine como termine.
      on_cleanup = function(j) job_unlink_inputs(state_path)
    ),
    error = function(e) {
      job_unlink_inputs(state_path)
      stop(e)
    }
  )
  list(ok = TRUE, job_id = job_id, kind = TABLERO_PUBLICAR_KIND)
}
