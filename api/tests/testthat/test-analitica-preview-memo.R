# Memoria de las vistas previas de Frecuencias y Cruces (analitica_preview_memo.R).

test_that("la vista previa se recuerda por la firma de sus entradas y se recalcula cuando cambian", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  llamadas <- 0L
  calcular <- function() { llamadas <<- llamadas + 1L; list(tablas = llamadas) }

  a <- .analitica_preview_memo(sid, "frecuencias", list(data = data.frame(x = 1:3), limite = 50), calcular)
  b <- .analitica_preview_memo(sid, "frecuencias", list(data = data.frame(x = 1:3), limite = 50), calcular)
  expect_identical(a, b)
  expect_equal(llamadas, 1L)

  # Un dato distinto, otro límite u otro tipo de vista previa: se calcula de nuevo.
  .analitica_preview_memo(sid, "frecuencias", list(data = data.frame(x = c(1L, 2L, 4L)), limite = 50), calcular)
  .analitica_preview_memo(sid, "frecuencias", list(data = data.frame(x = 1:3), limite = 10), calcular)
  .analitica_preview_memo(sid, "cruces", list(data = data.frame(x = 1:3), limite = 50), calcular)
  expect_equal(llamadas, 4L)
})

test_that("las advertencias del motor se repiten al leer lo recordado", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  calcular <- function() { warning("La ponderación no se pudo aplicar."); 1 }
  expect_warning(.analitica_preview_memo(sid, "frecuencias", list(1), calcular), "ponderación")
  expect_warning(v <- .analitica_preview_memo(sid, "frecuencias", list(1), function() stop("no debía recalcular")),
                 "ponderación")
  expect_equal(v, 1)
})

test_that("la memoria guarda pocas vistas previas y no viaja en el .pulso", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  for (i in 1:10) .analitica_preview_memo(sid, "frecuencias", list(i), function() i)
  expect_length(session_get(sid)$analitica_preview_memo, .ANALITICA_PREVIEW_MEMO_MAX)
  expect_null(.pulso_strip_caches(session_get(sid))$analitica_preview_memo)
})
