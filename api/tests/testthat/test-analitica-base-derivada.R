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
