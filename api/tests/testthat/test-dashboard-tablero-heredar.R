# Herencia del tablero anterior (dashboard_tablero_heredar_anterior.R): un proyecto con `dashboard_config`
# y sin `dashboard_tablero` hereda solo el título y el logo, una vez y sin marcar el proyecto.

source("setup-load-all.R")

.th_png <- function(ancho = 120L, alto = 40L) {
  int32 <- function(x) as.raw(c(x %/% 16777216, (x %/% 65536) %% 256, (x %/% 256) %% 256, x %% 256))
  trozo <- function(tipo, datos = raw(0)) {
    crc <- digest::digest(c(charToRaw(tipo), datos), algo = "crc32", serialize = FALSE)
    c(int32(length(datos)), charToRaw(tipo), datos, as.raw(strtoi(substring(crc, c(1, 3, 5, 7), c(2, 4, 6, 8)), 16L)))
  }
  raw <- c(as.raw(c(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
           trozo("IHDR", c(int32(ancho), int32(alto), as.raw(c(8, 6, 0, 0, 0)))),
           trozo("IDAT", as.raw(rep(0L, 64L))), trozo("IEND"))
  paste0("data:image/png;base64,", jsonlite::base64_enc(raw))
}

# La configuración por defecto que guardaba el tablero anterior (su motor se retiró, ADR 0159): un .pulso
# viejo la trae así.
.th_config_anterior <- function() {
  list(titulo = "Dashboard", subtitulo = "", logo_data_uri = NULL, logo_alt = "", logo_height_px = 36L,
       paleta_id = NULL, paletas_listas = list(), color_primario_override = NULL, notas = "",
       semaforo_modo = "cortes", semaforo_red_color = "#D84B55", semaforo_amber_color = "#E0B44C",
       semaforo_green_color = "#3A9A5B", semaforo_red_max = 60L, semaforo_amber_max = 80L,
       radar_min = 0L, radar_max = 100L, radar_gridshape = "linear", radar_modo = "uno",
       tabs_enabled = list(resumen = TRUE, relaciones = TRUE, base_datos = TRUE, dimensiones = TRUE))
}

.th_sesion <- function(config, envir = parent.frame()) {
  sid <- session_create()
  withr::defer(session_delete(sid), envir = envir)
  session_set(sid, "dashboard_config", config)
  session_set_cache(sid, "project_dirty", FALSE)
  session_set_cache(sid, "project_dirty_reasons", character())
  sid
}

test_that("hereda título y logo, cita el logo por su file_id y no marca el proyecto", {
  sid <- .th_sesion(c(.th_config_anterior()[setdiff(names(.th_config_anterior()), c("titulo", "logo_data_uri", "logo_alt"))],
                      list(titulo = "Encuesta de egresados 2026", logo_data_uri = .th_png(), logo_alt = "Logo del cliente",
                           subtitulo = "No se hereda")))
  expect_true(.tablero_heredar_anterior(sid))
  s <- session_get(sid)
  doc <- s$dashboard_tablero
  expect_identical(doc$identidad$titulo, "Encuesta de egresados 2026")
  expect_identical(doc$identidad$subtitulo, "")
  expect_length(doc$identidad$logos, 1L)
  id <- doc$identidad$logos[[1]]$id
  expect_identical(doc$identidad$logos[[1]]$alt, "Logo del cliente")
  expect_identical(s$files[[id]]$kind, TABLERO_IMAGEN_KIND)
  expect_true(file.exists(s$files[[id]]$path))
  expect_identical(doc$revision, 0L)
  expect_length(doc$paginas, 0L)
  expect_false(isTRUE(s$project_dirty))
  # El documento heredado se lee como cualquier otro.
  expect_identical(.tablero_leer(s)$identidad$logos[[1]]$id, id)
})

test_that("una sola vez: con el tablero nuevo ya en la sesión no vuelve a heredar", {
  sid <- .th_sesion(list(titulo = "Primero", logo_data_uri = NULL))
  expect_true(.tablero_heredar_anterior(sid))
  session_set(sid, "dashboard_config", list(titulo = "Otro título"))
  expect_false(.tablero_heredar_anterior(sid))
  expect_identical(session_get(sid)$dashboard_tablero$identidad$titulo, "Primero")
})

test_that("sin nada que heredar no escribe el documento", {
  sid <- .th_sesion(.th_config_anterior())   # título por defecto y sin logo
  expect_false(.tablero_heredar_anterior(sid))
  expect_null(session_get(sid)$dashboard_tablero)
  sid2 <- session_create()
  withr::defer(session_delete(sid2))
  expect_false(.tablero_heredar_anterior(sid2))
  expect_null(session_get(sid2)$dashboard_tablero)
})

test_that("un logo que el tablero no acepta no se hereda; el título sí", {
  sid <- .th_sesion(list(titulo = "Con logo roto", logo_data_uri = "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="))
  expect_message(expect_true(.tablero_heredar_anterior(sid)), "no se hereda")
  doc <- session_get(sid)$dashboard_tablero
  expect_identical(doc$identidad$titulo, "Con logo roto")
  expect_length(doc$identidad$logos, 0L)
})

test_that("GET /api/dashboard/tablero hereda al abrir un proyecto de referencia con el tablero anterior", {
  slug <- "acnur_acg"
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir()
  file.copy(pulso, file.path(copia, "ref.pulso"))
  sid <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))$session_id
  withr::defer(session_delete(sid))
  # El proyecto de referencia como lo dejó el tablero anterior: con su configuración y sin el documento nuevo.
  session_set(sid, "dashboard_config", modifyList(.th_config_anterior(),
    list(titulo = "Resultados ACG", logo_data_uri = .th_png(), logo_alt = "")))
  session_set_cache(sid, "dashboard_tablero", NULL)
  session_set_cache(sid, "project_dirty", FALSE)

  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, "/api/dashboard/tablero") && "GET" %in% e$verbs, logical(1)))
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)

  expect_identical(out$documento$identidad$titulo, "Resultados ACG")
  expect_identical(out$documento$identidad$logos[[1]]$alt, "Logo")
  expect_false(isTRUE(session_get(sid)$project_dirty))
})
