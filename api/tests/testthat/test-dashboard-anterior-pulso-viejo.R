# Un .pulso guardado con el tablero anterior sigue abriendo (ADR 0159, que retira su motor).
#
# El tablero anterior guardaba su configuración (`dashboard_config`), su fuente (`dashboard_source`, con los
# file_id del instrumento y la base), su curación (`dashboard_curacion`) y, en .pulso más viejos, cachés y un
# contexto con closures. Lo que fija este archivo:
#   1. el .pulso abre y esos campos viajan tal cual; los cachés y el contexto no se guardan;
#   2. los dos archivos de la fuente siguen en el proyecto (no se podan al guardar);
#   3. la precarga sigue ofreciendo el Dashboard y su paso termina sin el motor;
#   4. la tarjeta del Home cuenta el tablero y no falla;
#   5. el tablero hereda el título y el logo (dashboard_tablero_heredar_anterior.R).

source("setup-load-all.R")

.dav_bytes <- function() as.raw(c(0x50, 0x4B, 0x03, 0x04, 0x00, 0x00, 0x00))

.dav_sesion_vieja <- function() {
  sid <- session_create()
  meta <- save_upload(sid, "xlsform", "demo_inst.xlsx", .dav_bytes())
  data_meta <- save_upload(sid, "data", "demo_data.xlsx", .dav_bytes())
  estudio_ensure(sid)
  s <- session_get(sid)
  s$estudio$bases[["default"]] <- list(nombre = "default", xlsform_file_id = meta$file_id,
                                       data_file_id = data_meta$file_id, data_ext = "xlsx")
  s$dashboard_config <- list(titulo = "Encuesta de egresados", subtitulo = "Resultados 2025", paleta_id = "tableau10",
                             semaforo_modo = "gradiente", radar_modo = "alternante",
                             tabs_enabled = list(resumen = TRUE, relaciones = TRUE, base_datos = TRUE, dimensiones = TRUE))
  s$dashboard_source <- list(xlsform_file_id = meta$file_id, data_file_id = data_meta$file_id, ready = TRUE, n_filas = 3L)
  s$dashboard_curacion <- list(confirmed = TRUE, exclude_sections = list(), exclude_vars = list("dni"))
  s$dashboard_rp_data <- data.frame(p1 = c("1", "2", "1"), stringsAsFactors = FALSE)
  s$dashboard_rp_inst <- list(survey = data.frame(type = "select_one si", name = "p1", stringsAsFactors = FALSE))
  s$dashboard_dim_ctx <- list(label_var = function(x) x)
  .session_env[[sid]] <- s
  list(sid = sid, xlsform = meta$file_id, data = data_meta$file_id, cfg = s$dashboard_config,
       fuente = s$dashboard_source, curacion = s$dashboard_curacion)
}

.dav_abrir <- function(envir = parent.frame()) {
  vieja <- .dav_sesion_vieja()
  withr::defer(session_delete(vieja$sid), envir = envir)
  tmp <- tempfile(fileext = ".pulso")
  withr::defer(unlink(tmp, force = TRUE), envir = envir)
  build_pulso(vieja$sid, tmp)
  ld <- load_pulso(tmp)
  withr::defer(session_delete(ld$session_id), envir = envir)
  c(vieja, list(nuevo = ld$session_id, ruta = tmp))
}

test_that("un .pulso del tablero anterior abre con sus campos tal cual y sin cachés", {
  x <- .dav_abrir()
  s <- session_get(x$nuevo)
  expect_identical(s$dashboard_config, x$cfg)
  expect_identical(s$dashboard_source, x$fuente)
  expect_identical(s$dashboard_curacion, x$curacion)
  expect_null(s$dashboard_rp_data)
  expect_null(s$dashboard_rp_inst)
  expect_null(s$dashboard_dim_ctx)
  # Los dos archivos de la fuente siguen en el proyecto.
  expect_true(all(c(x$xlsform, x$data) %in% names(s$files)))
  dir <- withr::local_tempdir()
  utils::unzip(x$ruta, files = "state.rds", exdir = dir)
  saved <- readRDS(file.path(dir, "state.rds"))
  expect_null(saved$dashboard_rp_data)
  expect_null(saved$dashboard_dim_ctx)
})

test_that("la precarga ofrece el Dashboard y su paso termina sin el motor anterior", {
  x <- .dav_abrir()
  plan <- .project_warmup_plan(x$nuevo)
  expect_true("dashboard" %in% unlist(plan$backend_modules))
  paso <- Find(function(t) identical(t$id, "dashboard"), .project_warmup_tasks())
  expect_false(is.null(paso))
  out <- paso$run(x$nuevo, 10000)
  expect_identical(out$status, "ready")
})

test_that("la tarjeta del Home cuenta el tablero de un proyecto con el tablero anterior", {
  x <- .dav_abrir()
  facts <- .overview_dashboard_facts(session_get(x$nuevo))
  expect_identical(names(facts), "tablero")
  expect_identical(facts$tablero$paginas, 0L)
})

test_that("el tablero hereda el título del tablero anterior al abrir el .pulso viejo", {
  x <- .dav_abrir()
  expect_true(.tablero_heredar_anterior(x$nuevo))
  expect_identical(session_get(x$nuevo)$dashboard_tablero$identidad$titulo, "Encuesta de egresados")
})
