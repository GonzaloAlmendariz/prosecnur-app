.shutdown_flag <- new.env(parent = emptyenv())
.shutdown_flag$value <- FALSE

shutdown_requested <- function() isTRUE(.shutdown_flag$value)

# ===========================================================================
# Catálogo de datasets de prueba
# ===========================================================================
#
# Cada entrada describe un par (instrumento, data) listo para cargar con
# /api/system/demo?name=<X>. El frontend pide /api/system/demos para ver
# cuáles están disponibles.
#
# Reglas de ubicación:
#   - `instrumento_file` y `data_file` son rutas RELATIVAS a la carpeta de
#     samples (`api/inst/samples/` en dev, o `system.file("samples", ...)`
#     cuando el paquete está instalado).
#   - Solo se sirven los demos cuyos archivos EXISTEN en disco. Los que
#     faltan se filtran silenciosamente.
#
# Para añadir un dataset nuevo:
#   1. Copia los archivos a `api/inst/samples/<subdir>/`.
#   2. Añade una entrada acá.
#   3. Reinicia el backend — aparece automático en la UI si los archivos
#      están, no requiere tocar frontend.
# Formato por demo:
#  - Single-base (legacy, igual que en v0.1): `instrumento_file` +
#    `data_file` directamente en el meta. El loader crea un estudio con
#    UNA sola base llamada "default".
#  - Multi-base (v0.2+): un campo `bases` con lista nombrada. Cada entrada
#    define su propio par (instrumento, data). El loader crea el estudio
#    con N bases con esos nombres.
#
# Ejemplo multi-base: acreditacion tiene 3 bases (docentes, estudiantes,
# administrativos) que se analizan juntas — igual que hace el QMD
# `ejecutar_surveymonkey_prosecnur.qmd`.

.DEMOS_META <- list(
  giz = list(
    name             = "giz",
    titulo_humano    = "Estudio GIZ",
    descripcion      = "Dataset de un estudio real con GIZ — compacto, con preguntas variadas (Likert, select_one, integer, texto abierto) de una sola base. Útil para explorar el flujo completo con datos representativos.",
    icono_ui         = "Globe2",
    etiqueta_estudio = "Cooperación internacional",
    instrumento_file = "demo_instrumento.xlsx",
    data_file        = "demo_data.xlsx"
  ),
  ops_salud = list(
    name             = "ops_salud",
    titulo_humano    = "OPS — Establecimientos de Salud",
    descripcion      = "Encuesta a ~120 establecimientos de salud del Perú en 5 regiones (Callao, La Libertad, SJL, Tacna, Tumbes). Likert, multi-select, categorización jerárquica. Una sola base.",
    icono_ui         = "Activity",
    etiqueta_estudio = "Salud pública",
    instrumento_file = "ops_salud/instrumento.xlsx",
    data_file        = "ops_salud/data.xlsx"
  ),
  acreditacion = list(
    name             = "acreditacion",
    titulo_humano    = "Acreditación PUCP — AMDT",
    descripcion      = "Estudio con TRES bases (docentes, estudiantes, administrativos) del proceso de acreditación de la carrera de Arte, Moda y Diseño Textil. Los slides del reporte usan variables de las 3 fuentes simultáneamente (ej. 'docentes$p6_1', 'estudiantes$p6_1').",
    icono_ui         = "GraduationCap",
    etiqueta_estudio = "Acreditación · multi-base",
    bases = list(
      docentes = list(
        nombre           = "docentes",
        instrumento_file = "acreditacion/docentes_inst.xlsx",
        data_file        = "acreditacion/docentes_data.sav"
      ),
      estudiantes = list(
        nombre           = "estudiantes",
        instrumento_file = "acreditacion/estudiantes_inst.xlsx",
        data_file        = "acreditacion/estudiantes_data.sav"
      ),
      administrativos = list(
        nombre           = "administrativos",
        instrumento_file = "acreditacion/administrativos_inst.xlsx",
        data_file        = "acreditacion/administrativos_data.sav"
      )
    )
  )
)

.samples_dir <- function() {
  # Busca primero el samples instalado (modo paquete), cae al del repo en
  # dev. Si ninguno existe, devuelve NULL.
  d <- system.file("samples", package = "prosecnurapp")
  if (nzchar(d) && dir.exists(d)) return(d)
  d <- file.path(.app_api_dir(), "inst", "samples")
  if (dir.exists(d)) return(d)
  NULL
}

.demo_meta <- function(name) {
  meta <- .DEMOS_META[[name]]
  if (is.null(meta)) return(NULL)
  samples_dir <- .samples_dir()
  if (is.null(samples_dir)) return(NULL)

  # Resolver paths y availability según sea single-base o multi-base.
  if (is.list(meta$bases) && length(meta$bases) > 0L) {
    # Multi-base
    resolved <- list()
    all_ok <- TRUE
    for (bn in names(meta$bases)) {
      b <- meta$bases[[bn]]
      inst_path <- file.path(samples_dir, b$instrumento_file)
      data_path <- file.path(samples_dir, b$data_file)
      ok <- file.exists(inst_path) && file.exists(data_path)
      if (!ok) all_ok <- FALSE
      resolved[[bn]] <- list(
        nombre           = b$nombre %||% bn,
        instrumento_path = inst_path,
        data_path        = data_path,
        available        = ok
      )
    }
    meta$bases_resolved <- resolved
    meta$available      <- all_ok
    meta$n_bases        <- length(resolved)
  } else {
    # Single-base (legacy)
    inst_path <- file.path(samples_dir, meta$instrumento_file)
    data_path <- file.path(samples_dir, meta$data_file)
    meta$instrumento_path <- inst_path
    meta$data_path        <- data_path
    meta$available        <- file.exists(inst_path) && file.exists(data_path)
    meta$n_bases          <- 1L
  }
  meta
}

# Lista de demos disponibles (filtrando los que faltan archivos).
.demos_payload <- function() {
  demos <- list()
  for (nm in names(.DEMOS_META)) {
    m <- .demo_meta(nm)
    if (!is.null(m) && isTRUE(m$available)) {
      demos[[length(demos) + 1]] <- list(
        name             = m$name,
        titulo_humano    = m$titulo_humano,
        descripcion      = m$descripcion,
        icono_ui         = m$icono_ui,
        etiqueta_estudio = m$etiqueta_estudio,
        n_bases          = as.integer(m$n_bases %||% 1L)
      )
    }
  }
  list(demos = demos)
}

# Lee un archivo de datos según extensión (.xlsx, .sav, .csv) dado su
# PATH absoluto. `router_codificacion.R` tiene una función homónima
# `.read_data_any(meta)` que acepta un file-meta — no nos pisamos con
# este nombre distinto para evitar ambigüedad dentro del paquete cargado
# por pkgload::load_all.
.read_data_from_path <- function(path, ext = NULL) {
  ext <- tolower(ext %||% tools::file_ext(path))
  if (ext %in% c("xlsx", "xls")) {
    return(.read_excel_data(path))
  }
  if (ext == "sav") {
    if (!requireNamespace("haven", quietly = TRUE)) {
      stop_api(500, "E_NO_HAVEN", "haven no está disponible para leer .sav")
    }
    return(haven::read_sav(path))
  }
  if (ext == "csv") {
    return(.read_csv_data(path, fileEncoding = "UTF-8"))
  }
  stop_api(400, "E_BAD_DATA_EXT", sprintf("Extensión no soportada: %s", ext))
}

.public_artifact_descriptor <- function(sid) {
  s <- session_get(sid)
  artifact <- .public_artifact_normalize(
    s$public_artifact %||% list(kind = "dashboard", module = "dashboard"),
    s$estudio$nombre %||% s$dashboard_config$titulo %||% "Prosecnur"
  )
  out <- artifact
  if (!nzchar(out$title %||% "")) {
    out$title <- s$estudio$nombre %||% s$dashboard_config$titulo %||% "Prosecnur"
  }
  out
}

mount_sistema <- function(pr) {
  pr |>
    plumber::pr_get("/api/system/health", wrap_endpoint(function(req, res) {
      # `prosecnur_version` se mantiene en la respuesta por compat con el
      # frontend (SessionContext lo muestra en el header). Ahora refleja
      # la versión de `prosecnurapp` porque el motor vive acá.
      v <- as.character(utils::packageVersion("prosecnurapp"))
      list(
        ok = TRUE,
        version = v,
        prosecnur_version = v,
        time = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
      )
    })) |>
    # Bootstrap session: si el launcher arrancó con PULSO_BOOTSTRAP_PROJECT,
    # devuelve el sid de la sesión pre-cargada para que el frontend la use
    # en vez de crear una efímera. Se "consume" una vez para que recargas
    # posteriores no fuercen el mismo proyecto. Devuelve {sid: null} si no
    # hay bootstrap pendiente.
    plumber::pr_get("/api/system/bootstrap", wrap_endpoint(function(req, res) {
      sid <- Sys.getenv("PULSO_BOOTSTRAP_SID", "")
      if (!nzchar(sid)) return(list(sid = NULL))
      # En Electron local "consumimos" el bootstrap (recargas posteriores
      # crean sesión efímera). En modo público (deploy web) NO consumimos:
      # el sid bootstrapeado es estable, todos los visitantes/recargas lo
      # comparten. Sin esto, una recarga del browser deja al visitante sin
      # sesión y E_NO_SESSION en cada llamada.
      if (!is_public_mode()) {
        Sys.setenv(PULSO_BOOTSTRAP_SID = "")
      }
      list(sid = sid)
    })) |>
    plumber::pr_get("/api/public/artifact", wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        bootstrap_sid <- Sys.getenv("PULSO_BOOTSTRAP_SID", "")
        if (nzchar(bootstrap_sid)) sid <- bootstrap_sid
      }
      .public_artifact_descriptor(sid)
    })) |>
    # Reporta el estado de las dependencias opcionales del sistema (Quarto,
    # paquetes R secundarios). El frontend usa esto para deshabilitar
    # acciones que dependen de toolchain ausente y mostrar instrucciones
    # de instalación claras antes de que el user las dispare y se choque
    # con un error críptico.
    plumber::pr_get("/api/system/diagnostic", wrap_endpoint(function(req, res) {
      quarto_pkg <- requireNamespace("quarto", quietly = TRUE)
      quarto_bin_path <- as.character(Sys.which("quarto"))
      quarto_bin <- nzchar(quarto_bin_path)
      quarto_version <- if (quarto_bin) {
        tryCatch(
          system2(quarto_bin_path, "--version", stdout = TRUE, stderr = FALSE)[1],
          error = function(e) NA_character_
        )
      } else NA_character_
      list(
        ok = TRUE,
        quarto = list(
          available     = quarto_pkg && quarto_bin,
          r_package     = quarto_pkg,
          cli_path      = if (quarto_bin) quarto_bin_path else NA_character_,
          cli_version   = quarto_version,
          install_url   = "https://quarto.org/docs/get-started/",
          required_for  = "Informes en PDF de Cálculo de muestra y manuales"
        )
      )
    })) |>
    plumber::pr_post("/api/system/shutdown", wrap_endpoint(function(req, res) {
      # Si el proceso fue arrancado con PULSO_SHUTDOWN_TOKEN (caso
      # Electron desktop), exigir el mismo token en el header
      # X-Pulso-Shutdown-Token. Esto cierra el CSRF local: otra
      # pestaña/proceso del mismo equipo no puede tumbar el backend
      # adivinando el puerto.
      #
      # Si la env var NO está seteada (arranque manual vía launch.R o
      # Rscript directo), el endpoint queda libre igual que antes —
      # backward-compat para dev y scripts.
      expected <- Sys.getenv("PULSO_SHUTDOWN_TOKEN", "")
      if (nzchar(expected)) {
        got <- tryCatch(
          req$HTTP_X_PULSO_SHUTDOWN_TOKEN %||% req$HEADERS[["X-Pulso-Shutdown-Token"]],
          error = function(e) NULL
        )
        if (!is.character(got) || !nzchar(got) || !identical(as.character(got), expected)) {
          stop_api(403, "E_FORBIDDEN_SHUTDOWN",
                   "Token de shutdown ausente o inválido.")
        }
      }
      .shutdown_flag$value <- TRUE
      list(ok = TRUE, message = "Shutdown requested")
    })) |>
    plumber::pr_post("/api/system/reload-engine", wrap_endpoint(function(req, res) {
      # Hot reload de los .R del paquete sin reiniciar el proceso.
      # Útil cuando se editan archivos como graficos_metadata.R o los
      # graficadores, que quedan cacheados en el namespace al arranque
      # (`.PRESETS_META`, `.SLIDES_META`, `.DEMOS_META`, etc.).
      #
      # Usa pkgload::load_all() que re-evalúa los .R dentro del namespace
      # existente sin destruir la sesión (config de estudio, data cargada,
      # workers). Toma ~2-3s típicamente.
      #
      # Solo debería exponerse en dev. En producción quedaría detrás de
      # un flag; por ahora lo dejamos siempre ON porque la app es local
      # y de un solo usuario.
      api_dir <- Sys.getenv("PULSO_API_DIR", "")
      if (!nzchar(api_dir)) {
        api_dir <- Sys.getenv("PULSO_REPO_ROOT", "")
      }
      if (!nzchar(api_dir)) {
        api_dir <- normalizePath(file.path(dirname(getwd()), "api"), mustWork = FALSE)
      } else {
        if (!identical(basename(api_dir), "api")) {
          api_dir <- file.path(api_dir, "api")
        }
      }
      if (!dir.exists(api_dir)) {
        stop_api(500, "E_RELOAD_NO_DIR",
                 sprintf("No encontré el directorio del paquete: %s", api_dir))
      }
      t0 <- Sys.time()
      ok <- tryCatch({
        if (requireNamespace("pkgload", quietly = TRUE)) {
          pkgload::load_all(api_dir, quiet = TRUE)
          TRUE
        } else if (requireNamespace("devtools", quietly = TRUE)) {
          devtools::load_all(api_dir, quiet = TRUE)
          TRUE
        } else FALSE
      }, error = function(e) {
        stop_api(500, "E_RELOAD_FAILED",
                 sprintf("load_all falló: %s", conditionMessage(e)))
      })
      if (!isTRUE(ok)) {
        stop_api(500, "E_RELOAD_NO_TOOL",
                 "Falta pkgload o devtools para hacer hot reload.")
      }
      dt <- as.numeric(difftime(Sys.time(), t0, units = "secs"))
      list(
        ok = TRUE,
        message = "Engine recargado. Recarga la pestaña del frontend para invalidar caches.",
        elapsed_sec = round(dt, 2),
        api_dir = api_dir
      )
    })) |>
    plumber::pr_get("/api/system/demos", wrap_endpoint(function(req, res) {
      # Catálogo de demos disponibles. Filtrados por existencia en disco —
      # si faltan archivos, el demo no se ofrece. El frontend pide esto
      # al entrar a Fase 1 para mostrar el picker.
      .demos_payload()
    })) |>
    plumber::pr_post("/api/system/demo", wrap_endpoint(function(req, res, name = NULL) {
      # Carga un dataset de prueba (1+ bases). Si `name` no viene, default
      # a "giz". Si el demo es multi-base, carga TODAS las bases
      # declaradas en el catálogo como parte del mismo estudio.
      demo_name <- if (is.character(name) && length(name) >= 1 && nzchar(name[[1]])) {
        as.character(name[[1]])
      } else {
        q <- req$args %||% list()
        as.character(q$name %||% "giz")
      }
      meta <- .demo_meta(demo_name)
      if (is.null(meta)) {
        stop_api(404, "E_DEMO_UNKNOWN",
                 sprintf("Demo desconocido: '%s'. Revisa /api/system/demos.", demo_name))
      }
      if (!isTRUE(meta$available)) {
        faltan <- if (is.list(meta$bases_resolved)) {
          paste(vapply(meta$bases_resolved, function(b) {
            if (isTRUE(b$available)) "" else sprintf("  - %s\n  - %s", b$instrumento_path, b$data_path)
          }, character(1)), collapse = "\n")
        } else {
          sprintf("  - %s\n  - %s", meta$instrumento_path %||% "", meta$data_path %||% "")
        }
        stop_api(404, "E_DEMO_MISSING",
                 sprintf("Demo '%s' registrado pero faltan archivos.\n%s", demo_name, faltan))
      }

      # Helper para añadir UNA base al estudio. Sube los archivos al file
      # store de la sesión y llama a estudio_add_base.
      add_base_from_files <- function(sid, nombre, inst_path, data_path) {
        inst_basename <- basename(inst_path)
        data_basename <- basename(data_path)
        data_ext <- ext_for_kind(if (grepl("\\.sav(?:\\s+\\d+)?$", data_basename, ignore.case = TRUE)) "sav" else "data",
                                 data_basename)
        data_kind <- if (data_ext == "sav") "sav" else "data"

        xls_meta <- save_upload(sid, "xlsform", inst_basename,
                                readBin(inst_path, "raw", n = file.info(inst_path)$size))
        dat_meta <- save_upload(sid, data_kind, data_basename,
                                readBin(data_path, "raw", n = file.info(data_path)$size))
        rp_inst <- reporte_instrumento(path = xls_meta$path)
        data_df <- .read_data_from_path(dat_meta$path, dat_meta$ext)
        data_df <- normalize_data_for_xlsform(data_df, rp_inst)
        # Backfill benigno DESPUÉS del canon: el instrumento y la data del demo
        # son un asset curado que viaja junto, así que un faltante que sobrevive
        # a la reconciliación canónica = pregunta sin respuestas (ej. ops_salud
        # `n_cuesitonario`, un integer con typo horneado que nunca recolectó nada),
        # no un desajuste de versión. Corre tras el canon a propósito: si el canon
        # ya conectó las columnas reales (acreditación), el backfill no rellena
        # nada real con NA; si el canon fallara, no queremos que el backfill
        # enmascare el bug produciendo un demo vacío — de ahí que el assert
        # estricto siga corriendo justo después.
        data_df <- .carga_backfill_missing_expected(data_df, rp_inst)
        .carga_assert_data_xlsform_compatible(data_df, rp_inst)
        rp_data <- reporte_data(data_df, instrumento = rp_inst)

        # Compatibilidad con el flujo single-base de Fase 1. Aunque el demo
        # ya se registra como estudio, varias pantallas leen estos slots para
        # saber que la sesión quedó completamente cargada.
        if (is.null(session_get(sid)$instrumento)) {
          inst_limpieza <- .carga_inst_estampar_version(leer_xlsform_limpieza(xls_meta$path, verbose = FALSE))
          session_set(sid, "instrumento", inst_limpieza)
          session_set(sid, "inst_limpieza", inst_limpieza)
          session_set(sid, "data_raw_meta", list(
            file_id = dat_meta$file_id,
            path = dat_meta$path,
            ext = data_ext
          ))
          session_set(sid, "rp_inst", rp_inst)
          session_set(sid, "rp_data", rp_data)
        }

        estudio_add_base(
          sid,
          nombre          = nombre,
          xlsform_file_id = xls_meta$file_id,
          data_file_id    = dat_meta$file_id,
          data_ext        = data_ext,
          rp_data         = rp_data,
          rp_inst         = rp_inst,
          n_filas         = as.integer(nrow(data_df)),
          n_columnas      = as.integer(ncol(data_df))
        )
        list(
          nombre = nombre,
          n_filas = nrow(data_df),
          n_columnas = ncol(data_df),
          resumen_instrumento = summarize_instrumento(leer_instrumento_xlsform(xls_meta$path))
        )
      }

      sid <- session_create()
      res$setHeader("X-Pulso-Session", sid)
      estudio_ensure(sid)
      estudio_set_nombre(sid, meta$titulo_humano)

      # Cargar bases según shape del demo.
      bases_loaded <- if (is.list(meta$bases_resolved) && length(meta$bases_resolved) > 0L) {
        # Multi-base: iterar por todas las bases declaradas.
        lapply(names(meta$bases_resolved), function(bn) {
          b <- meta$bases_resolved[[bn]]
          add_base_from_files(sid, bn, b$instrumento_path, b$data_path)
        })
      } else {
        # Single-base legacy: una sola base llamada "default".
        list(add_base_from_files(sid, "default", meta$instrumento_path, meta$data_path))
      }

      session_set(sid, "analitica_prep_ok", TRUE)
      session_set(sid, "analitica_fuente", paste0("demo:", demo_name))

      # Respuesta: preservamos los campos legacy (`resumen_instrumento`,
      # `n_filas`, `n_columnas`) apuntando a la PRIMERA base, para que
      # el frontend v0.1 siga funcionando mientras migramos a la lectura
      # de `bases`.
      primera <- bases_loaded[[1]]
      list(
        ok = TRUE,
        session_id = sid,
        demo_name = demo_name,
        demo_titulo = meta$titulo_humano,
        n_bases = length(bases_loaded),
        bases = lapply(bases_loaded, function(b) list(
          nombre = b$nombre, n_filas = b$n_filas, n_columnas = b$n_columnas
        )),
        # Campos legacy (primera base):
        resumen_instrumento = primera$resumen_instrumento,
        n_filas = primera$n_filas,
        n_columnas = primera$n_columnas
      )
    })) |>
    plumber::pr_post("/api/session", wrap_endpoint(function(req, res, ...) {
      q <- req$args %||% list()
      fresh <- isTRUE(q$fresh) || identical(as.character(q$fresh %||% ""), "1") ||
        tolower(as.character(q$fresh %||% "")) %in% c("true", "yes", "si", "sí")
      existing <- session_header(req)
      if (!fresh && !is.null(existing) && !is.null(session_get(existing, required = FALSE))) {
        return(list(session_id = existing, reused = TRUE))
      }
      sid <- session_create()
      res$setHeader("X-Pulso-Session", sid)
      list(session_id = sid, reused = FALSE)
    })) |>
    plumber::pr_delete("/api/session", wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      ok <- session_delete(sid)
      list(ok = ok)
    })) |>
    plumber::pr_get("/api/session/state", wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) {
        res$status <- 404
        return(list(error = list(code = "E_NO_SESSION", message = "Session not found")))
      }
      files_by_kind <- split(
        unname(s$files),
        vapply(s$files, function(f) f$kind, character(1))
      )
      # Migración legacy: si la sesión NO tiene `estudio` pero tiene
      # `rp_data` (cargado antes de v0.2), lo exponemos como un estudio
      # virtual con 1 base "default" para que la UI no lo vea vacío.
      # Si `estudio` existe (aunque esté vacío por init reciente), sus
      # bases mandan — no mezclamos con el mirror legacy.
      bases <- if (!is.null(s$estudio)) {
        s$estudio$bases
      } else if (!is.null(s$rp_data)) {
        list(default = list(nombre = "default"))
      } else list()
      file_brief <- function(file_id) {
        fid <- as.character(file_id %||% "")
        if (!nzchar(fid) || is.null(s$files[[fid]])) return(NULL)
        meta <- s$files[[fid]]
        list(
          file_id = fid,
          filename = as.character(meta$original_name %||% basename(meta$path %||% "")),
          kind = as.character(meta$kind %||% ""),
          ext = as.character(meta$ext %||% "")
        )
      }
      last_file_brief_by_kind <- function(kinds) {
        hits <- Filter(function(f) as.character(f$kind %||% "") %in% kinds, s$files %||% list())
        if (!length(hits)) return(NULL)
        meta <- hits[[length(hits)]]
        list(
          file_id = as.character(meta$file_id %||% ""),
          filename = as.character(meta$original_name %||% basename(meta$path %||% "")),
          kind = as.character(meta$kind %||% ""),
          ext = as.character(meta$ext %||% "")
        )
      }
      global_adapted_pair_brief <- function() {
        if (!isTRUE(s$codif_aplicado)) return(NULL)
        xls <- file_brief(s$codif_inst_adaptado_fid)
        dat <- file_brief(s$codif_data_adaptada_fid)
        if (is.null(xls) || is.null(dat)) return(NULL)
        if (!identical((xls %||% list())$kind, "instrumento_adaptado") ||
            !identical((dat %||% list())$kind, "data_adaptada")) {
          return(NULL)
        }
        list(xlsform = xls, data = dat)
      }
      base_can_use_global_adapted <- function(nombre) {
        base_names <- names(bases %||% list())
        if (length(base_names) <= 1L) return(TRUE)
        active <- as.character(s$codif_source_active %||% "")
        if (!nzchar(active)) active <- base_names[1]
        identical(as.character(nombre %||% ""), active)
      }
      pair_brief <- function(nombre, base, source) {
        if (identical(source, "original")) {
          xls_id <- base$original_xlsform_file_id %||% base$xlsform_file_id
          dat_id <- base$original_data_file_id %||% base$data_file_id
        } else {
          xls_id <- base$xlsform_file_id
          dat_id <- base$data_file_id
        }
        xls <- file_brief(xls_id)
        dat <- file_brief(dat_id)
        if (!identical(source, "original") &&
            (!identical((xls %||% list())$kind, "instrumento_adaptado") ||
             !identical((dat %||% list())$kind, "data_adaptada")) &&
            base_can_use_global_adapted(nombre)) {
          adapted_pair <- global_adapted_pair_brief()
          if (!is.null(adapted_pair)) {
            xls <- adapted_pair$xlsform
            dat <- adapted_pair$data
          }
        }
        if (identical(source, "original") &&
            (identical((xls %||% list())$kind, "instrumento_adaptado") ||
             identical((dat %||% list())$kind, "data_adaptada"))) {
          xls <- last_file_brief_by_kind("xlsform") %||% xls
          dat <- last_file_brief_by_kind(c("data", "sav")) %||% dat
        }
        list(
          nombre = nombre,
          xlsform = xls,
          data = dat,
          available = !is.null(xls) && !is.null(dat)
        )
      }
      original_bases <- if (length(bases) > 0L) {
        lapply(names(bases), function(nm) pair_brief(nm, bases[[nm]], "original"))
      } else list()
      codificada_bases <- if (length(bases) > 0L) {
        lapply(names(bases), function(nm) pair_brief(nm, bases[[nm]], "codificada"))
      } else list()
      adapted_ready <- vapply(codificada_bases, function(b) {
        isTRUE(b$available) &&
          identical((b$xlsform %||% list())$kind, "instrumento_adaptado") &&
          identical((b$data %||% list())$kind, "data_adaptada")
      }, logical(1))
      # La fuente codificada pertenece al conjunto completo. En multibase no se
      # ofrece si falta adaptar una sola tabla: evita que la UI y los reportes
      # mezclen silenciosamente datos originales y codificados.
      codificada_available <- length(adapted_ready) > 0L && all(adapted_ready)
      if (!codificada_available && length(bases) <= 1L && isTRUE(s$codif_aplicado) &&
          !is.null(s$codif_inst_adaptado_fid) && !is.null(s$codif_data_adaptada_fid)) {
        codificada_available <- TRUE
        if (length(codificada_bases) == 0L) {
          codificada_bases <- list(list(
            nombre = "default",
            xlsform = file_brief(s$codif_inst_adaptado_fid),
            data = file_brief(s$codif_data_adaptada_fid),
            available = TRUE
          ))
        }
      }
      if (!isTRUE(codificada_available)) {
        codificada_bases <- list()
      }
      has_runtime_pair <- is.data.frame(s$rp_data) &&
        nrow(s$rp_data) > 0L &&
        !is.null(s$rp_inst)
      has_runtime_source_pair <- length(s$rp_data_sources %||% list()) > 0L &&
        length(s$rp_inst_sources %||% list()) > 0L &&
        any(vapply(s$rp_data_sources %||% list(), function(item) {
          is.data.frame(item) && nrow(item) > 0L
        }, logical(1)))
      analitica_runtime_ready <- isTRUE(s$analitica_prep_ok) ||
        isTRUE(has_runtime_pair) ||
        isTRUE(has_runtime_source_pair)
      list(
        session_id = s$id,
        created_at = format(s$created_at, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
        xlsform = !is.null(files_by_kind$xlsform) && length(files_by_kind$xlsform) > 0,
        data = (!is.null(files_by_kind$data) || !is.null(files_by_kind$sav)),
        instrumento_parsed = !is.null(s$instrumento),
        data_previewed = !is.null(s$data_raw_meta),
        # En estudios multibase (v0.2+) la validación se guarda por base en
        # s$estudio$bases[[b]]$validacion, no en la raíz; considerar cualquier
        # base evita reportar "Validación pendiente" en falso (ver
        # validacion_key_present_any en session_store.R).
        plan_built = validacion_key_present_any(s, "plan_result"),
        auditoria_run = validacion_key_present_any(s, "evaluacion"),
        codif_familias_generated = isTRUE(s$codif_familias_generated),
        codif_familias_loaded = !is.null(s$codif_familias_file_id),
        codif_plantilla_template = isTRUE(s$codif_plantilla_template),
        codif_plantilla_codigos_loaded = !is.null(s$codif_plantilla_codigos_file_id),
        codif_aplicado = isTRUE(s$codif_aplicado) &&
          (length(bases) <= 1L || isTRUE(codificada_available)),
        analitica_prep_ok = isTRUE(analitica_runtime_ready),
        analitica_codebook_ok = isTRUE(s$analitica_codebook_ok),
        analitica_frecuencias_ok = isTRUE(s$analitica_frecuencias_ok),
        analitica_cruces_ok = isTRUE(s$analitica_cruces_ok),
        analitica_spss_ok = isTRUE(s$analitica_spss_ok),
        analitica_dim_ok = isTRUE(s$analitica_dim_ok),
        # Este endpoint es una lectura de estado: no debe preparar, reparar ni
        # cachear la fuente analitica. La disponibilidad se sella cuando el
        # usuario ejecuta Preparar o construye una base integrada; recalcularla
        # aqui invocaba .load_rp_sources() y ensuciaba el proyecto solo por
        # abrir una pantalla.
        # Al reabrir el proyecto lo preparado no se conserva: la base integrada lo declara.
        analitica_multibase_available = isTRUE(s$analitica_multibase_available) || .analitica_multibase_declarada(s),
        analitica_multibase_ok = isTRUE(s$analitica_multibase_ok),
        analitica_panel_ok = isTRUE(s$analitica_panel_ok),
        # D6: la base que lee Analítica ("panel" o "" para las mediciones).
        analitica_base_derivada = as.character(s$analitica_base_derivada %||% "")[1],
        analitica_ficha_tecnica_ok = isTRUE(s$analitica_ficha_tecnica_ok),
        # Analítica › Entrega: lo que ya está en Entregables/Procesamiento junto al .pulso (entregables_en_carpeta.R).
        entregables_en_carpeta = tryCatch(.entregables_en_carpeta(s), error = function(e) structure(list(), names = character(0))),
        analitica_fuente = s$analitica_fuente %||% NA_character_,
        analitica_fuente_detalle = list(
          actual = s$analitica_fuente %||% NA_character_,
          original = list(
            label = "Original",
            available = length(original_bases) > 0L,
            bases = original_bases
          ),
          codificada = list(
            label = "Codificada",
            available = isTRUE(codificada_available),
            bases = codificada_bases
          )
        ),
        hojas_ruta_ok = isTRUE(s$hojas_ruta_ok),
        graficos_ppt_ok = isTRUE(s$graficos_ppt_ok),
        graficos_word_ok = isTRUE(s$graficos_word_ok),
        # Los dos de arriba son de la base ACTIVA. En un estudio multibase eso
        # daba Graficos por hecho con bases sin un solo mazo; ver
        # graficos_cobertura_bases.R.
        graficos_bases_sin_mazo = I(as.list(graficos_bases_sin_mazo(
          names(bases), s$graficos_status_por_base
        ))),
        processing_intake_mode = as.character(s$processing_intake$processing_mode %||% NA_character_),
        processing_intake_entries_count = as.integer(length(s$processing_intake$entries %||% list())),
        # --- Estudio (multi-base, v0.2+) ---
        estudio_nombre = if (is.null(s$estudio)) NA_character_ else (s$estudio$nombre %||% NA_character_),
        # Existe un estudio inicializado. NO es un flag de intención: la carga
        # simple también llama a estudio_ensure(), así que esto es TRUE con una
        # sola base subida por el flujo de una base. Quien quiera saber qué
        # declaró el usuario debe leer `estudio_topology_declared`.
        has_estudio = !is.null(s$estudio),
        estudio_processing_mode = if (is.null(s$estudio)) "multibase" else estudio_processing_mode(sid),
        # Decisión explícita del usuario en Plan; NA mientras no declare nada.
        estudio_topology_declared = if (is.null(s$estudio)) NA_character_ else as.character(estudio_topology(sid) %||% NA_character_),
        active_base = if (is.null(s$estudio)) NA_character_ else as.character(estudio_active_base(sid) %||% NA_character_),
        n_bases = length(bases),
        # ADR 0157: encuestas del estudio, sin las tablas de sus repeats.
        n_bases_principales = length(estudio_bases_principales(bases)),
        bases_nombres = as.list(names(bases)),
        # Registros de la base activa tal como está en la sesión (sin limpieza):
        # la banda de Procesamiento los nombra antes de que exista la cadena de
        # casos del cierre. NA si la base todavía no se leyó.
        # Registros de la base activa (sesion_filas_base_activa.R).
        active_data_rows = .sesion_filas_base_activa(
          s$rp_data, bases,
          if (is.null(s$estudio)) "" else as.character(estudio_active_base(sid) %||% ""),
          s$rp_data_sources
        ),
        # Enlace de la base activa con la revisión publicada del Editor. Va en
        # el estado de sesión —y no solo en `/api/estudio`— porque la página de
        # Carga únicamente consulta el estudio en modo multibase, que es
        # justamente donde este enlace NO hacía falta explicar.
        instrument_revision_binding = local({
          activa <- if (is.null(s$estudio)) "" else as.character(estudio_active_base(sid) %||% "")
          meta <- if (nzchar(activa)) bases[[activa]] else NULL
          as.character((meta %||% list())$instrument_revision_binding %||% NA_character_)
        }),
        # Qué revisión usa la base activa y cuál es la última de su formulario: Carga avisa si quedó atrás.
        instrument_revision_vigencia = local({
          activa <- if (is.null(s$estudio)) "" else as.character(estudio_active_base(sid) %||% "")
          if (nzchar(activa)) .instrument_revision_vigencia(s, bases[[activa]]) else NULL
        })
      )
    })) |>
    # `...` y no `file = NULL, kind = NULL`: con `?kind=` en la consulta Y un
    # campo `kind` en el multipart, plumber pasa `kind` dos veces y R aborta
    # antes del cuerpo («formal argument "kind" matched by multiple actual
    # arguments»): un E_INTERNAL 500 por un input legítimo (medido 2026-10-20).
    # Regla: si las dos vías traen el mismo kind, vale; si discrepan, 400
    # E_KIND_CONFLICT (elegir una en silencio subiría el archivo como otra cosa).
    plumber::pr_post("/api/files/upload", wrap_endpoint(function(req, res, ...) {
      args <- list(...)
      file <- if ("file" %in% names(args)) args[[which(names(args) == "file")[[1]]]] else NULL
      kinds <- args[names(args) == "kind"]
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        sid <- session_create()
        res$setHeader("X-Pulso-Session", sid)
      }
      if (is.null(file)) stop_api(400, "E_NO_FILE_FIELD", "Missing 'file' field in multipart body")

      extracted <- if (is.raw(file)) {
        list(bytes = file, original = "upload.bin")
      } else if (is.list(file) && length(file) >= 1 && is.raw(file[[1]])) {
        list(bytes = file[[1]], original = names(file)[1] %||% "upload.bin")
      } else if (is.list(file) && is.raw(file$value)) {
        list(bytes = file$value, original = file$filename %||% "upload.bin")
      } else if (is.list(file) && length(file) == 1L && is.character(file[[1]]) && length(file[[1]]) == 1L) {
        # text/csv (o cualquier text/*): plumber ya la pasó por rawToChar, así
        # que charToRaw devuelve los mismos bytes; el nombre viaja como clave.
        list(bytes = charToRaw(file[[1]]), original = names(file)[1] %||% "upload.bin")
      } else {
        # Plumber aplica a cada parte el parser de su Content-Type: un CSV que
        # el navegador manda como text/csv llega ya convertido a texto y sin sus
        # bytes. Se relee el multipart crudo para recuperarlos intactos (y el
        # nombre); antes esto respondía E_BAD_FILE a todo CSV subido desde la app.
        partes <- tryCatch(parse_multipart_upload(req), error = function(e) NULL)
        parte <- if (is.list(partes)) partes$file else NULL
        if (is.list(parte) && is.raw(parte$value)) {
          list(bytes = parte$value, original = parte$filename %||% "upload.bin")
        } else {
          stop_api(400, "E_BAD_FILE", "No se pudieron leer los bytes del archivo subido.")
        }
      }

      # El `kind` puede llegar de tres formas y las tres tienen que acabar en un
      # escalar o en el 400 de abajo. Medido el 2026-08-21 subiendo con
      # `curl -F "kind=data"` (sin Content-Type text/plain): el parser entrega
      # el campo en una forma que este bloque no cubría, `kind_str` salía de
      # longitud cero y `nzchar()` sobre eso lanza «argument is of length zero»
      # — un E_INTERNAL 500 en vez del E_NO_KIND_FIELD que el propio endpoint
      # tiene escrito, y que ADEMÁS documenta esa vía en su mensaje.
      kind_scalar <- function(kind) {
        kind_raw <- if (is.list(kind) && !is.null(kind$value)) kind$value else kind
        if (is.raw(kind_raw)) kind_raw <- rawToChar(kind_raw)
        if (is.list(kind_raw) && length(kind_raw) >= 1) kind_raw <- kind_raw[[1]]
        if (length(kind_raw) >= 1 && !is.na(kind_raw[[1]]) && nzchar(trimws(as.character(kind_raw[[1]])))) {
          trimws(as.character(kind_raw[[1]]))
        } else {
          ""
        }
      }
      candidatos <- unique(Filter(nzchar, vapply(kinds, kind_scalar, character(1))))
      if (length(candidatos) > 1L) {
        stop_api(400, "E_KIND_CONFLICT",
          "'kind' llegó dos veces con valores distintos (consulta y formulario). Envíalo una sola vez.",
          details = list(kinds = as.list(candidatos)))
      }
      kind_str <- if (length(candidatos) == 1L) {
        candidatos[[1]]
      } else {
        q <- req$args %||% list()
        candidato <- q$kind %||% req$QUERY_STRING %||% ""
        if (length(candidato) < 1 || is.na(candidato[[1]])) "" else trimws(as.character(candidato[[1]]))
      }
      # Longitud uno garantizada: sin esto un `character(0)` rompe el `if`.
      if (length(kind_str) != 1L || is.na(kind_str) || !nzchar(kind_str)) {
        stop_api(400, "E_NO_KIND_FIELD",
          "Missing 'kind'. Pass it as query param (?kind=xlsform) or form field with Content-Type: text/plain.")
      }
      meta <- save_upload(sid, kind_str, extracted$original, extracted$bytes)
      res$status <- 201
      meta
    })) |>
    plumber::pr_get("/api/files/<file_id>/download", wrap_endpoint(function(req, res, file_id, sid = NULL) {
      # Este endpoint acepta el session id tanto en el header
      # X-Pulso-Session (patrón estándar del resto del API) como en el
      # query param `?sid=...`. La razón es que los <a href> nativos del
      # frontend no pueden mandar headers custom — si el usuario clickea
      # un link de descarga, el browser hace el GET sin header y queda
      # como E_NO_SESSION. El query param es el escape hatch para
      # descargas directas. El header sigue teniendo prioridad.
      effective_sid <- session_header(req)
      if (is.null(effective_sid) && is.character(sid) && length(sid) >= 1 && nzchar(sid[[1]])) {
        effective_sid <- as.character(sid[[1]])
      }
      .servir_archivo_sesion(res, effective_sid, file_id, "attachment")
    })) |>
    plumber::pr_get("/api/files/<file_id>/ver/<nombre>", wrap_endpoint(function(req, res, file_id, nombre, sid = NULL) {
      # Mismo archivo, en linea y con un nombre legible al final de la ruta. El
      # visor de PDF de Chromium titula la pestana con el ultimo segmento de la
      # URL cuando el PDF no trae titulo: con una URL de objeto (blob:) mostraba
      # un identificador largo. `nombre` solo rotula; el archivo sale de file_id.
      effective_sid <- session_header(req)
      if (is.null(effective_sid) && is.character(sid) && length(sid) >= 1 && nzchar(sid[[1]])) {
        effective_sid <- as.character(sid[[1]])
      }
      # Solo un PDF se sirve en linea: cualquier otro archivo de la sesion (un
      # .html subido como datos, por ejemplo) se descarga, para que no corra
      # en el origen de la API.
      .servir_archivo_sesion(res, effective_sid, file_id, "ver")
    }))
}

.servir_archivo_sesion <- function(res, sid, file_id, modo) {
  meta <- get_file(sid, file_id)
  n <- file.info(meta$path)$size
  bytes <- readBin(meta$path, what = "raw", n = n)
  tipo <- mime::guess_type(meta$path)
  if (identical(modo, "ver")) modo <- .modo_para_ver(tipo)
  res$setHeader("Content-Type", tipo)
  res$setHeader("Content-Length", as.character(n))
  res$setHeader("X-Content-Type-Options", "nosniff")
  res$setHeader("Content-Disposition", .content_disposition(modo, meta$original_name))
  res$body <- bytes
  res
}

.modo_para_ver <- function(tipo) {
  if (identical(tolower(as.character(tipo)[1]), "application/pdf")) "inline" else "attachment"
}
