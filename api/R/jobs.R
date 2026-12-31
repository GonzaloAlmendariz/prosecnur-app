.jobs <- new.env(parent = emptyenv())

job_save_rds <- function(sid, prefix, value) {
  sess <- session_get(sid)
  input_dir <- file.path(sess$dir, "jobs", "inputs")
  dir.create(input_dir, showWarnings = FALSE, recursive = TRUE)
  path <- file.path(input_dir, sprintf("%s_%s.rds", prefix, uuid::UUIDgenerate()))
  saveRDS(value, path, version = 3)
  path
}

job_submit <- function(sid,
                       kind,
                       func,
                       args = list(),
                       result_filename = NULL,
                       on_complete = NULL,
                       libpath = .libPaths(),
                       on_cleanup = NULL,
                       dedupe_key = NULL,
                       retener_resultado = TRUE) {
  sess <- session_get(sid)
  # Opt-in «uno a la vez» por (sesión, dedupe_key): si ya corre uno, se devuelve ése marcado (jobs_dedupe.R).
  en_curso <- .jobs_dedupe_en_curso(sid, dedupe_key)
  if (!is.null(en_curso)) return(.jobs_dedupe_reusar(en_curso, sid, kind, on_cleanup))
  jobs_dir <- file.path(sess$dir, "jobs")
  dir.create(jobs_dir, showWarnings = FALSE, recursive = TRUE)

  job_id <- uuid::UUIDgenerate()
  result_path <- if (!is.null(result_filename)) {
    file.path(jobs_dir, paste0(job_id, "__", result_filename))
  } else {
    NULL
  }

  if (!is.null(result_path)) {
    args$result_path <- result_path
  }

  progress_path <- file.path(jobs_dir, paste0(job_id, ".progress"))
  tryCatch(
    writeLines('{"phase":"queued"}', progress_path),
    error = function(e) NULL
  )
  args$progress_path <- progress_path

  # callr::r_bg arranca un subproceso R limpio sin el namespace de
  # `prosecnurapp` cargado. Los `func` que recibimos típicamente llaman
  # funciones del paquete sin prefijo (ppra_adaptar_data, evaluar_*,
  # reporte_*, etc.), así que sin cargar el paquete en el subprocess
  # explotan con "could not find function". Lo envolvemos en un
  # bootstrap que hace:
  #   - Dev (PULSO_REPO_ROOT seteado por launch.R): pkgload::load_all.
  #   - Prod (paquete instalado): library(prosecnurapp).
  # Los nombres de los args del bootstrap son intencionalmente feos
  # para no colisionar con args del inner func.
  repo_root <- Sys.getenv("PULSO_REPO_ROOT", "")
  api_dir <- .jobs_api_dir_heredado()   # sin variables, la ruta del load_all del servidor (jobs_fuente_paquete.R)
  firma <- .jobs_firma_paquete()

  # Si `func` es una funcion top-level del paquete y no trae la marca
  # `prosecnur_job_function_name`, derivarla automaticamente. Sin la marca,
  # el closure viaja serializado con una REFERENCIA a namespace:prosecnurapp
  # que el worker resuelve cargando el paquete INSTALADO (potencialmente
  # desactualizado) en vez del codigo dev de load_all — ver bootstrap abajo.
  if (is.null(attr(func, "prosecnur_job_function_name", exact = TRUE))) {
    ns <- tryCatch(asNamespace("prosecnurapp"), error = function(e) NULL)
    if (!is.null(ns) && identical(environment(func), ns)) {
      for (nm in ls(ns, all.names = TRUE)) {
        cand <- tryCatch(get(nm, envir = ns, inherits = FALSE), error = function(e) NULL)
        if (is.function(cand) && identical(cand, func)) {
          attr(func, "prosecnur_job_function_name") <- nm
          break
        }
      }
    }
  }
  # Cargar la fuente con load_all cuesta ~10 s por trabajo; el paquete instalado, ~0.5 s. Si el instalado lleva la
  # huella de la fuente actual (jobs_huella_fuente.R), es el mismo código y se carga con library().
  es_fuente <- .jobs_verificador_portatil()
  bootstrap <- function(.__job_inner_func__, .__job_repo_root__, .__job_api_dir__, .__job_args__, .__job_firma__ = NULL,
                        .__job_es_fuente__ = NULL) {
    # Locale UTF-8 en el subprocess. Igual que en launcher/launch.R: sin
    # esto, pkgload::load_all falla al parsear .R que tienen tildes en
    # comentarios o strings (ej. "Estadísticas"), porque callr arranca
    # el subproceso con locale "C" por defecto.
    tryCatch(Sys.setlocale("LC_ALL", "en_US.UTF-8"),
             error = function(e) NULL, warning = function(w) NULL)
    if (!isTRUE(l10n_info()[["UTF-8"]])) {
      tryCatch(Sys.setlocale("LC_ALL", "C.UTF-8"),
               error = function(e) NULL, warning = function(w) NULL)
    }
    options(encoding = "UTF-8")

    if ("progress_path" %in% names(.__job_args__) &&
        !is.null(.__job_args__$progress_path) &&
        nzchar(.__job_args__$progress_path)) {
      tryCatch(
        writeLines('{"phase":"running","message":"Trabajando..."}', .__job_args__$progress_path),
        error = function(e) NULL
      )
    }

    .__job_fuente__ <- if (nzchar(.__job_api_dir__) && dir.exists(.__job_api_dir__)) {
      .__job_api_dir__
    } else if (nzchar(.__job_repo_root__) && dir.exists(file.path(.__job_repo_root__, "api"))) {
      file.path(.__job_repo_root__, "api")
    } else {
      ""
    }
    .__job_instalado_al_dia__ <- nzchar(.__job_fuente__) && is.function(.__job_es_fuente__) &&
      isTRUE(tryCatch(.__job_es_fuente__(.__job_fuente__), error = function(e) FALSE))
    if (.__job_instalado_al_dia__) {
      suppressMessages(suppressWarnings(
        library(prosecnurapp, quietly = TRUE, warn.conflicts = FALSE)
      ))
      get(".jobs_exponer_internos", envir = asNamespace("prosecnurapp"))()
    } else if (nzchar(.__job_api_dir__) && dir.exists(.__job_api_dir__)) {
      if (requireNamespace("pkgload", quietly = TRUE)) {
        suppressMessages(pkgload::load_all(
          .__job_api_dir__,
          quiet = TRUE
        ))
      } else if (requireNamespace("devtools", quietly = TRUE)) {
        suppressMessages(devtools::load_all(
          .__job_api_dir__,
          quiet = TRUE
        ))
      }
    } else if (nzchar(.__job_repo_root__) && dir.exists(file.path(.__job_repo_root__, "api"))) {
      if (requireNamespace("pkgload", quietly = TRUE)) {
        suppressMessages(pkgload::load_all(
          file.path(.__job_repo_root__, "api"),
          quiet = TRUE
        ))
      } else if (requireNamespace("devtools", quietly = TRUE)) {
        suppressMessages(devtools::load_all(
          file.path(.__job_repo_root__, "api"),
          quiet = TRUE
        ))
      }
    } else {
      suppressMessages(suppressWarnings(
        library(prosecnurapp, quietly = TRUE, warn.conflicts = FALSE)
      ))
    }
    # Mismo código que el servidor, o se dice: sin la función, el paquete cargado es anterior a esta comprobación.
    ns_job <- asNamespace("prosecnurapp")
    if (!exists(".jobs_verificar_firma", envir = ns_job, inherits = FALSE)) {
      if (identical(.__job_firma__$origen, "fuente")) stop("El trabajo cargó un prosecnurapp instalado anterior a la fuente del servidor. Define PULSO_API_DIR.", call. = FALSE)
    } else get(".jobs_verificar_firma", envir = ns_job)(get(".jobs_firma_paquete", envir = ns_job)(), .__job_firma__)
    # Una función definida dentro de un endpoint llegó atada al paquete que había al deserializarla; si el bootstrap cargó otro
    # encima, se ata al vigente (jobs_fuente_paquete.R).
    if (exists(".jobs_atar_al_paquete", envir = ns_job, inherits = FALSE)) {
      .__job_inner_func__ <- get(".jobs_atar_al_paquete", envir = ns_job)(.__job_inner_func__, ns_job)
    }
    job_function_name <- attr(.__job_inner_func__, "prosecnur_job_function_name", exact = TRUE)
    if (!is.null(job_function_name) && nzchar(as.character(job_function_name)[1])) {
      fresh_func <- tryCatch(
        get(as.character(job_function_name)[1], envir = asNamespace("prosecnurapp"), inherits = FALSE),
        error = function(e) NULL
      )
      if (is.function(fresh_func)) .__job_inner_func__ <- fresh_func
    }
    # NA = no pudimos inspeccionar formals (conservador: no tocar args).
    # NULL/character(0) = funcion sin argumentos -> tambien hay que dropear
    # progress_path (names(formals()) devuelve NULL en ese caso).
    inner_formals <- tryCatch(names(formals(.__job_inner_func__)), error = function(e) NA)
    if (!identical(inner_formals, NA)) {
      # Sin %||%: con library() el worker sólo ve lo exportado (y R < 4.4 no lo trae en base).
      inner_formals <- as.character(if (is.null(inner_formals)) character(0) else inner_formals)
      if (!("..." %in% inner_formals) &&
          "progress_path" %in% names(.__job_args__) &&
          !("progress_path" %in% inner_formals)) {
        .__job_args__$progress_path <- NULL
      }
    }
    do.call(.__job_inner_func__, .__job_args__)
  }

  # Locale UTF-8 ANTES de que el worker deserialice func/args. Los closures
  # del paquete viajan con una referencia a namespace:prosecnurapp que el
  # worker resuelve AL DESERIALIZAR (antes de que corra el bootstrap): si en
  # ese momento el locale es "C" (app lanzada desde Finder/Electron sin LC_*),
  # los bindings con nombres no-ASCII del paquete INSTALADO quedan con el
  # nombre mangleado (ej. `.transformar_seg<U+00FA>n_modo`) y el load_all
  # posterior muere con `no binding for ".transformar_según_modo"`. Forzar
  # LC_ALL UTF-8 en el env del subproceso arregla la secuencia de raiz.
  parent_lc <- Sys.getenv("LC_ALL", "")
  worker_lc <- if (grepl("UTF-8", parent_lc, ignore.case = TRUE)) parent_lc else "en_US.UTF-8"
  rx <- callr::r_bg(
    func = bootstrap,
    args = list(
      .__job_inner_func__ = func,
      .__job_repo_root__ = repo_root,
      .__job_api_dir__ = api_dir,
      .__job_args__ = args,
      .__job_firma__ = firma,
      .__job_es_fuente__ = es_fuente
    ),
    stdout = file.path(jobs_dir, paste0(job_id, ".out")),
    stderr = file.path(jobs_dir, paste0(job_id, ".err")),
    supervise = TRUE,
    libpath = libpath,
    env = c(callr::rcmd_safe_env(), LC_ALL = worker_lc, LANG = worker_lc)
  )

  .jobs[[job_id]] <- list(
    id = job_id,
    sid = sid,
    kind = kind,
    rx = rx,
    started_at = Sys.time(),
    finished_at = NULL,
    status = "running",
    result_path = result_path,
    progress_path = progress_path,
    result_data = NULL,
    result_public = NULL,
    on_complete = on_complete,
    # `on_cleanup(j)`: higiene de insumos efímeros (RDS de secretos/estado en
    # jobs/inputs). Corre UNA vez en cualquier final — done, error, cancelado o
    # matado al apagar — y después de `on_complete` cuando éste aplica. Ver
    # .job_run_cleanup().
    on_cleanup = on_cleanup,
    cleaned = FALSE,
    # FALSE: el resultado crudo sólo existe para que on_complete lo aplique; tras
    # aplicarlo se suelta (el warm start trae un session_patch de ~2,8 GB que el
    # registro retenía por cada corrida). result_public sigue intacto.
    retener_resultado = !isFALSE(retener_resultado),
    dedupe_key = if (.jobs_dedupe_clave_valida(dedupe_key)) dedupe_key else NULL,
    error = NULL
  )
  job_id
}

# Borra archivos de insumo de un job. Nunca falla: la higiene no debe tumbar el
# cierre de un job. Uso típico como `on_cleanup` de job_submit().
job_unlink_inputs <- function(paths) {
  paths <- as.character(unlist(paths, use.names = FALSE))
  paths <- paths[!is.na(paths) & nzchar(paths)]
  for (path in paths) {
    tryCatch(unlink(path, force = TRUE), error = function(e) NULL)
  }
  invisible(NULL)
}

# Borra los temporales que callr dejó en el tempdir del backend (callr-res-*
# con el resultado serializado, callr-fun-*, scripts). callr sólo los borra al
# recolectar el r_process, y `.jobs` lo retiene para siempre: sin esto cada
# warm start dejaba ~713 MB en disco hasta que el backend moría (y para siempre
# si moría matado). Se llama cuando el resultado ya está en memoria o el job se
# canceló. Nunca falla.
.job_soltar_temporales <- function(j) {
  rx <- j$rx
  if (is.null(rx) || !is.function(rx$cleanup)) return(invisible(NULL))
  tryCatch(rx$cleanup(), error = function(e) NULL)
  invisible(NULL)
}

# Corre el `on_cleanup` del job una sola vez (idempotente vía `cleaned`), suelta
# los cierres `on_cleanup` y `on_complete` y devuelve el job actualizado; quien
# llama lo persiste en `.jobs`. Un fallo del
# cleanup se registra en stderr y no cambia el status del job.
.job_run_cleanup <- function(j) {
  if (is.null(j) || isTRUE(j$cleaned)) return(j)
  j$cleaned <- TRUE
  if (is.function(j$on_cleanup)) {
    tryCatch(
      j$on_cleanup(j),
      error = function(e) {
        message(sprintf("[jobs] on_cleanup de %s falló: %s",
                        as.character(j$id %||% "?"), conditionMessage(e)))
        NULL
      }
    )
  }
  # Ya corrieron: el registro guarda cada job para siempre y estos cierres
  # arrastran el entorno donde se crearon. El `on_cleanup` de la lectura de
  # Analítica cerraba sobre la sesión entera (~190 MB con acnur_acg): cada
  # reapertura de un proyecto dejaba una copia viva aunque la sesión se borrara.
  j$on_cleanup <- NULL
  j$on_complete <- NULL
  # El proceso de callr ya terminó y sus temporales se borraron: el objeto
  # retenía unos 240 MB por job (medido con lobstr sobre el warm start de
  # acnur_acg). Quien pregunta después por `rx` lo hace dentro de tryCatch.
  j$rx <- NULL
  j
}

job_submit_completed <- function(sid,
                                 kind,
                                 result_data = list(),
                                 status = "done",
                                 error = NULL) {
  sess <- session_get(sid)
  jobs_dir <- file.path(sess$dir, "jobs")
  dir.create(jobs_dir, showWarnings = FALSE, recursive = TRUE)

  job_id <- uuid::UUIDgenerate()
  progress_path <- file.path(jobs_dir, paste0(job_id, ".progress"))
  tryCatch(
    writeLines('{"phase":"done","percent":100}', progress_path),
    error = function(e) NULL
  )
  now <- Sys.time()
  if (!status %in% c("done", "error", "cancelled")) status <- "done"
  .jobs[[job_id]] <- list(
    id = job_id,
    sid = sid,
    kind = kind,
    rx = NULL,
    started_at = now,
    finished_at = now,
    status = status,
    result_path = NULL,
    progress_path = progress_path,
    result_data = result_data,
    result_public = result_data,
    on_complete = NULL,
    error = error
  )
  job_id
}

job_read_progress <- function(progress_path) {
  if (is.null(progress_path) || !nzchar(progress_path) || !file.exists(progress_path)) {
    return(NULL)
  }
  tryCatch({
    raw <- paste(readLines(progress_path, warn = FALSE), collapse = "\n")
    if (!nzchar(raw)) return(NULL)
    jsonlite::fromJSON(raw, simplifyVector = FALSE)
  }, error = function(e) NULL)
}

#' Helper para reportar progreso desde un job en subproceso
#'
#' Devuelve una función que escribe a `progress_path` un JSON con
#' phase, current/total, percent, mensaje y step/steps opcionales. Es seguro pasarle
#' `NULL` o un path inválido (no falla, simplemente no escribe).
#'
#' @param progress_path Ruta absoluta del archivo .progress.
#' @return Función reportadora.
#' @export
job_progress_writer <- function(progress_path) {
  # `step`/`steps`: en qué paso de cuántos va el job («paso N de M» de la
  # píldora de Monitoreo). Opcionales y aditivos: quien no los pasa escribe lo
  # mismo que antes.
  function(phase = "running", current = NULL, total = NULL,
           percent = NULL, message = NULL, step = NULL, steps = NULL) {
    if (is.null(progress_path) || !nzchar(progress_path)) return(invisible(NULL))
    pct <- if (!is.null(percent)) {
      percent
    } else if (!is.null(current) && !is.null(total) && total > 0) {
      min(100, round(100 * current / total))
    } else {
      NA_real_
    }
    payload <- list(
      phase = as.character(phase),
      current = if (!is.null(current)) as.integer(current) else NULL,
      total = if (!is.null(total)) as.integer(total) else NULL,
      percent = if (!is.na(pct)) as.numeric(pct) else NULL,
      message = if (!is.null(message)) as.character(message) else NULL,
      step = if (!is.null(step)) as.integer(step) else NULL,
      steps = if (!is.null(steps)) as.integer(steps) else NULL,
      ts = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    )
    payload <- payload[!vapply(payload, is.null, logical(1))]
    tryCatch({
      json <- jsonlite::toJSON(payload, auto_unbox = TRUE, null = "null", na = "null")
      writeLines(json, progress_path)
    }, error = function(e) NULL)
    invisible(NULL)
  }
}

job_get <- function(job_id) {
  j <- .jobs[[job_id]]
  if (is.null(j)) stop_api(404, "E_JOB_NOT_FOUND", "Ese proceso ya no está en curso. Vuelve a iniciarlo.")
  j
}

# El worker callr envuelve la causa: "! in callr subprocess. Caused by error: !
# El paquete `quarto` es necesario". Esa envoltura llegaba tal cual al aviso de
# la UI; el mensaje del job es el de la causa (un stop_api del motor dice ya qué
# pasó y qué hacer).
.job_mensaje_de_error <- function(err) {
  causa <- err
  for (i in seq_len(5L)) {
    padre <- tryCatch(causa$parent, error = function(e) NULL)
    if (!inherits(causa, "callr_error") || !inherits(padre, "condition")) break
    causa <- padre
  }
  msg <- conditionMessage(causa)
  if (!length(msg) || !nzchar(trimws(msg[[1]]))) msg <- conditionMessage(err)
  msg
}

job_poll <- function(job_id) {
  j <- job_get(job_id)
  if (j$status %in% c("done", "error", "cancelled")) return(j)

  alive <- tryCatch(j$rx$is_alive(), error = function(e) FALSE)
  if (alive) return(j)

  result <- tryCatch(j$rx$get_result(), error = function(e) e)
  .job_soltar_temporales(j)
  j$finished_at <- Sys.time()
  if (inherits(result, "error")) {
    j$status <- "error"
    j$error <- .job_mensaje_de_error(result)
  } else {
    j$status <- "done"
    j$result_data <- result
    j$result_public <- result
    if (!is.null(j$on_complete)) {
      # El error se captura y se aplica afuera: asignar `j$status` dentro del
      # manejador sólo cambiaba su copia local, y un on_complete fallido se
      # reportaba como «done» sin resultado (la UI se caía al leerlo).
      fallo <- NULL
      public <- tryCatch(j$on_complete(j), error = function(e) {
        fallo <<- e
        NULL
      })
      if (!is.null(fallo)) {
        j$status <- "error"
        # Un error de dominio (stop_api) ya habla en el idioma de la persona.
        j$error <- if (inherits(fallo, "api_error")) conditionMessage(fallo) else sprintf("on_complete failed: %s", conditionMessage(fallo))
        j$result_public <- NULL
      } else if (!is.null(public)) {
        j$result_public <- public
      }
      if (isFALSE(j$retener_resultado)) j$result_data <- NULL
    }
  }
  # Higiene en todo final cosechado (done o error del worker): los insumos
  # efímeros no sobreviven al job aunque on_complete no haya corrido.
  j <- .job_run_cleanup(j)
  .jobs[[job_id]] <- j
  .job_log_final(j)
  j
}

#' Una línea en el log de la app al cosechar un job: tipo, estado, duración y, si falló, el error
#'
#' El stderr del worker va a un archivo por job, así que un export que fallaba o tardaba 10 minutos no dejaba rastro en
#' el log que el usuario manda a soporte, aunque el aviso dijera «el detalle quedó en el registro» (Arte, 2026-10-20).
#' Las miniaturas y vistas previas son constantes: sólo se registran si fallan. `tiempos_ms` (nombrado) del resultado,
#' si el worker lo devuelve, se agrega por fase.
#' @keywords internal
.job_log_final <- function(j) {
  kind <- as.character(j$kind %||% "")[1]
  ok <- identical(j$status, "done")
  if (ok && grepl("^graficos\\.(miniaturas|preview_slide)$", kind)) return(invisible(NULL))
  ms <- tryCatch(as.integer(round(as.numeric(difftime(j$finished_at, j$started_at, units = "secs")) * 1000)),
                 error = function(e) NA_integer_)
  fases <- if (ok && is.list(j$result_data)) j$result_data$tiempos_ms else NULL
  fases <- if (length(fases) && !is.null(names(fases))) {
    paste0(" ", paste(sprintf("%s_ms=%s", names(fases), unlist(fases, use.names = FALSE)), collapse = " "))
  } else ""
  error <- if (ok) "" else sprintf(" error=%s", substr(gsub("\\s+", " ", as.character(j$error %||% "")[1]), 1L, 400L))
  message(sprintf("[jobs] kind=%s status=%s total_ms=%s%s%s", kind, j$status, ms, fases, error))
  invisible(NULL)
}

job_poll_all <- function() {
  for (id in ls(.jobs)) {
    tryCatch(job_poll(id), error = function(e) NULL)
  }
  invisible(NULL)
}

# Detiene el proceso de un trabajo y los que este haya lanzado: la preparación de un proyecto reparte su
# parte territorial en otros dos procesos, y al detener solo el primero seguían calculando.
.job_detener_proceso <- function(rx) {
  arbol <- tryCatch(rx$kill_tree, error = function(e) NULL)
  if (is.function(arbol)) try(arbol(), silent = TRUE)
  try(rx$kill(), silent = TRUE)
  invisible(NULL)
}

job_cancel <- function(job_id) {
  j <- .jobs[[job_id]]
  if (is.null(j)) return(FALSE)
  if (j$status == "running") {
    # F14: "running" es un status PEREZOSO — solo job_poll lo actualiza. Si el
    # worker ya termino pero nadie polleo, cancelar aqui descartaria un
    # resultado completo (y el on_complete jamas correria). Por eso, si el
    # proceso ya no esta vivo, primero cosechamos el resultado via job_poll:
    # si termino bien queda "done" (o "error") y NO se cancela nada.
    alive <- tryCatch(j$rx$is_alive(), error = function(e) FALSE)
    if (!alive) {
      polled <- tryCatch(job_poll(job_id), error = function(e) NULL)
      if (!is.null(polled) && polled$status %in% c("done", "error")) return(TRUE)
      j <- .jobs[[job_id]] %||% j
    }
    if (identical(j$status, "running")) {
      .job_detener_proceso(j$rx)
      .job_soltar_temporales(j)
      j$status <- "cancelled"
      j$finished_at <- Sys.time()
      # Cancelar no aplica on_complete, pero SÍ limpia los insumos efímeros
      # (secretos/estado serializados para el worker).
      j <- .job_run_cleanup(j)
      .jobs[[job_id]] <- j
    }
  }
  TRUE
}

jobs_count_running <- function() {
  ids <- ls(.jobs)
  if (length(ids) == 0) return(0L)
  sum(vapply(ids, function(id) {
    j <- .jobs[[id]]
    alive <- tryCatch(j$rx$is_alive(), error = function(e) FALSE)
    j$status == "running" && isTRUE(alive)
  }, logical(1)))
}

jobs_kill_all <- function() {
  for (id in ls(.jobs)) {
    j <- .jobs[[id]]
    if (j$status == "running") {
      try(j$rx$kill(), silent = TRUE)
      .job_soltar_temporales(j)
      j$status <- "cancelled"
      j$finished_at <- Sys.time()
      j <- .job_run_cleanup(j)
      .jobs[[id]] <- j
    }
  }
  invisible(NULL)
}

job_snapshot <- function(j) {
  progress <- if (identical(j$status, "done")) {
    list(phase = "done", percent = 100)
  } else {
    job_read_progress(j$progress_path)
  }
  list(
    id = j$id,
    kind = j$kind,
    status = j$status,
    started_at = format(j$started_at, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    finished_at = if (!is.null(j$finished_at)) {
      format(j$finished_at, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    } else {
      NA_character_
    },
    has_file_result = !is.null(j$result_path) && file.exists(j$result_path %||% ""),
    result_filename = if (!is.null(j$result_path)) {
      sub("^[^_]+__", "", basename(j$result_path))
    } else {
      NA_character_
    },
    result_data = j$result_public,
    progress = progress,
    error = j$error
  )
}

# Avisos del motor que tienen que llegar al analista.
# ==================================================
#
# El motor toma decisiones automáticas buenas —achica la letra del eje cuando no
# cabe, apaga el Top 2 Box en una escala de dos categorías, acota el wrap al
# canal— y hasta ahora no las contaba. El analista bajaba un tamaño de 16 a 14,
# le salía 9,5 y creía haberse equivocado.
#
# Los avisos viajan por `message()` porque el renderer se traga los `warning()`,
# y el `message()` acaba en el stderr del subproceso callr. Para poder separarlos
# del resto del ruido —progreso, avisos de paquetes, locale— llevan un sello.
# Sin él habría que adivinar qué línea del stderr es para el usuario.
.PULSO_AVISO_SELLO <- "[PULSO-AVISO]"

#' Emite un aviso destinado al analista, no al log.
#' @noRd
.pulso_aviso <- function(...) {
  # Dentro del render de un mazo, el mismo aviso de la misma lámina sale una vez: el motor reintenta el dibujo de una
  # lámina que falla y repetía su aviso (catálogo, ronda 4). La clave es (mazo, lámina, texto); fuera del render no se toca.
  e <- .lam_avisos_estado
  if (!is.null(e$actual) && !is.null(e$token)) {
    clave <- paste(e$token, e$actual, paste0(...), sep = "\r")
    if (clave %in% e$vistos) return(invisible(FALSE))
    e$vistos <- c(e$vistos, clave)
  }
  message(.PULSO_AVISO_SELLO, " ", ...)
  invisible(TRUE)
}

#' Avisos sellados que dejó un job en su stderr, en orden y sin repetir.
#'
#' Un mazo de 67 láminas repite el mismo aviso una vez por lámina afectada; al
#' analista le sirve saber QUÉ pasó, no cuántas veces. Se deduplica y se acota:
#' una lista de veinte avisos no se lee.
#' @noRd
.pulso_avisos_de_job <- function(sid, job_id, maximo = 8L) {
  sess <- tryCatch(session_get(sid), error = function(e) NULL)
  if (is.null(sess)) return(character(0))
  err_path <- file.path(sess$dir, "jobs", paste0(job_id, ".err"))
  if (!file.exists(err_path)) return(character(0))

  lineas <- tryCatch(readLines(err_path, warn = FALSE), error = function(e) character(0))
  lineas <- lineas[grepl(.PULSO_AVISO_SELLO, lineas, fixed = TRUE)]
  if (!length(lineas)) return(character(0))

  limpias <- trimws(sub(paste0(".*\\", .PULSO_AVISO_SELLO), "", lineas))
  limpias <- unique(limpias[nzchar(limpias)])
  .pulso_avisos_ordenar(limpias, maximo)
}

#' Los avisos de un job, con los de líneas de lámina al final y agrupados si no caben
#'
#' Los avisos de partición y de títulos largos (`lamina_avisos_lineas.R`) empiezan con «Lámina N, » y pueden ser
#' decenas en un mazo grande: con el tope de `maximo` sacaban de la lista a los demás (el del radar en acrconta,
#' verificador de K12b). Los demás van primero, hasta `maximo`; los de lámina, uno por uno si caben y, si no, en dos
#' líneas que dicen qué láminas («9 láminas salieron en varias partes: 18, 21, 24…»). Esas dos líneas de resumen se
#' suman aunque la lista ya tenga `maximo`.
#' @noRd
.pulso_avisos_ordenar <- function(avisos, maximo = 8L) {
  # Sólo se agrupan los dos tipos que se saben resumir (partes y títulos); otro «Lámina N,» va con los demás y no se
  # descarta en silencio (verificador de K12b).
  de_lamina <- grepl("^Lámina [0-9]+( de «[^»]+»)?, “", avisos) &
    (grepl("salió en [0-9]+ partes", avisos) | grepl("el título ocupa", avisos, fixed = TRUE))
  otros <- utils::head(avisos[!de_lamina], maximo)
  lam <- avisos[de_lamina]
  if (!length(lam) || length(otros) + length(lam) <= maximo) return(c(otros, lam))
  # Números de lámina; en /ppt-all, agrupados por base («docentes» 3, 9; «estudiantes» 3), porque cada base numera
  # su propio PPTX.
  num <- function(x) {
    n <- sub("^Lámina ([0-9]+).*$", "\\1", x)
    b <- ifelse(grepl("^Lámina [0-9]+ de «", x), sub("^Lámina [0-9]+ de «([^»]+)».*$", "\\1", x), "")
    if (all(b == "")) return(paste(n, collapse = ", "))
    paste(vapply(unique(b), function(k) trimws(sprintf("%s %s", if (nzchar(k)) sprintf("«%s»", k) else "", paste(n[b == k], collapse = ", "))), ""),
          collapse = " y ")
  }
  partes <- lam[grepl("salió en [0-9]+ partes", lam)]
  titulos <- lam[grepl("el título ocupa", lam, fixed = TRUE)]
  c(otros,
    if (length(partes)) sprintf("%d %s en varias partes: %s.", length(partes),
                                if (length(partes) == 1L) "lámina salió" else "láminas salieron", num(partes)),
    if (length(titulos)) sprintf("%d %s de dos líneas: %s.", length(titulos),
                                 if (length(titulos) == 1L) "título pasa" else "títulos pasan", num(titulos)))
}
