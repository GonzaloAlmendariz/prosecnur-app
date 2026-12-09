# D6 (ADR 0142): la base panel como base derivada de Analítica.

test_that("las secciones del analista se mapean a las columnas de cada medición", {
  secs <- list(Perfil = c("sexo", "edad"), Opinion = c("p1"), Fuera = c("zz"))
  cols <- c("id", "sexo_med1", "sexo_med2", "edad_med1", "p1_med1", "p1_med2", "nse")
  out <- .analitica_panel_mapear_secciones(secs, c("med1", "med2"), cols)
  expect_identical(names(out), c("Perfil", "Opinion"))
  expect_identical(out$Perfil, c("sexo_med1", "sexo_med2", "edad_med1"))
  expect_identical(out$Opinion, c("p1_med1", "p1_med2"))
  expect_null(.analitica_panel_mapear_secciones(list(A = "zz"), c("med1"), cols))
  expect_null(.analitica_panel_mapear_secciones(NULL, c("med1"), cols))
})

test_that("sin secciones que casen, Frecuencias escribe una por medición", {
  meta <- list(sufijos = c("med1", "med2"), secciones = list(`Primera medición` = "p1_med1", `Segunda medición` = "p1_med2"))
  expect_identical(.analitica_panel_secciones_de(meta, c("p1_med1", "p1_med2"), NULL), meta$secciones)
  expect_identical(.analitica_panel_secciones_de(meta, c("p1_med1", "p1_med2"), list(X = "p1")), list(X = c("p1_med1", "p1_med2")))
  expect_null(.analitica_panel_secciones_de(NULL, "a", NULL))
})

test_that("elegir una base derivada que no existe falla con su código", {
  sid <- session_create()
  expect_identical(.analitica_base_derivada(sid), "")
  expect_error(.analitica_base_derivada_set(sid, "otra"), class = "api_error")
  expect_null(.analitica_contexto_derivado(sid))
  expect_null(.analitica_fuentes_derivadas(sid))
})

test_that("con una sola base el panel no se puede elegir y dice por qué", {
  sid <- session_create()
  local_mocked_bindings(.analitica_panel_info = function(sid, cfg = NULL) {
    list(ok = TRUE, available = FALSE, reason = "Base panel requiere al menos dos bases/mediciones.")
  })
  err <- tryCatch(.analitica_base_derivada_set(sid, "panel"), error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_match(conditionMessage(err), "dos bases")
  expect_identical(.analitica_base_derivada(sid), "")
})

test_that("elegida la base panel, la sesión la recuerda y volver a las mediciones la borra", {
  sid <- session_create()
  local_mocked_bindings(.analitica_panel_info = function(sid, cfg = NULL) list(ok = TRUE, available = TRUE, reason = ""))
  .analitica_base_derivada_set(sid, "panel")
  expect_identical(.analitica_base_derivada(sid), "panel")
  .analitica_base_derivada_set(sid, "")
  expect_identical(.analitica_base_derivada(sid), "")
})

test_that("en mediciones independientes, la base panel elegida pasa el filtro de la base activa", {
  sid <- session_create()
  local_mocked_bindings(
    estudio_is_independent_siblings = function(sid) TRUE,
    estudio_active_base = function(sid) "med1"
  )
  ds <- list(panel = data.frame(id = 1:2))
  is_ <- list(panel = list(survey = data.frame()))
  # Sin elegir la base panel, el filtro deja solo la medición activa (y la panel no lo es).
  expect_length(estudio_processing_filter_sources(sid, ds, is_)$data_sources, 0L)
  local_mocked_bindings(.analitica_base_derivada = function(sid) "panel")
  out <- estudio_processing_filter_sources(sid, ds, is_)
  expect_identical(names(out$data_sources), "panel")
  expect_identical(names(out$inst_sources), "panel")
})

test_that("el contrato de cada medición se aplica antes de ensanchar la base panel", {
  sid <- session_create()
  visto <- new.env()
  fuentes <- list(
    med1 = data.frame(id = 1:3, p12 = c(1, 99, 2)),
    med2 = data.frame(id = 1:3, p12 = c(99, 1, 1))
  )
  local_mocked_bindings(
    .analitica_base_derivada = function(sid) "panel",
    .analitica_panel_load_sources = function(sid, cfg = NULL) {
      list(fuente = "originales", data_sources = fuentes, inst_sources = list(med1 = list(), med2 = list()))
    },
    instrument_analysis_apply_sources = function(s, data_sources, inst_sources) {
      data_sources <- lapply(data_sources, function(d) { d$p12[d$p12 == 99] <- NA; d })
      list(data_sources = data_sources, inst_sources = inst_sources, audits = list(), warnings = character(0))
    },
    .panel_wide_build = function(data_sources, inst_sources, cfg) {
      visto$datos <- data_sources
      stop("alto")
    }
  )
  expect_error(.analitica_panel_derivada(sid), "alto")
  expect_false(any(visto$datos$med1$p12 %in% 99))
  expect_false(any(visto$datos$med2$p12 %in% 99))
})
