test_that("tras un Avance incremental el cursor publica el total unido, no el delta", {
  sources <- list(
    list(id = "kobo1", sync_cursor = list(fetched_count = 2L, remote_total = 2L, kobo_max_id = 10L)),
    list(id = "kobo2", sync_cursor = list(fetched_count = 50L, remote_total = 50L))
  )
  data <- data.frame(.source_id = c(rep("kobo1", 7L), rep("kobo2", 3L)), x = seq_len(10L))
  out <- .monitoreo_sources_con_total_unido(sources, data, incremental_source_ids = "kobo1")
  expect_equal(out[[1]]$sync_cursor$remote_total, 7L)
  expect_equal(out[[1]]$sync_cursor$fetched_count, 2L)
  # Una fuente leída completa conserva el total que dio la plataforma.
  expect_equal(out[[2]]$sync_cursor$remote_total, 50L)
})

test_that("sin filas unidas de la fuente no pisa el cursor", {
  sources <- list(list(id = "kobo1", sync_cursor = list(fetched_count = 0L, remote_total = 0L)))
  out <- .monitoreo_sources_con_total_unido(sources, data.frame(.source_id = "otra"), "kobo1")
  expect_equal(out[[1]]$sync_cursor$remote_total, 0L)
})
