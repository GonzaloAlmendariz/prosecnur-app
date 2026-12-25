# Bajas del correo por código de caso, para la nota de las llamadas. Datos sintéticos.

test_that("la baja se entrega con el código del caso, por la fila de la base y sin la lista de prueba", {
  df <- function(...) data.frame(..., stringsAsFactors = FALSE)
  snap <- list(
    personas = df(campaign_id = "m1", token = c("tk01", "tk02", "tk03")),
    bajas = df(campaign_id = c("m2", "m1", "prueba"), token = c("tk02", "tk02", "tk03"),
               fecha = c("2026-12-09T10:00:00+00:00", "2026-12-03T10:00:00+00:00", "2026-12-01T10:00:00+00:00"), motivo = ""))
  data <- df(.source_role = "universo", CodPulso = c("EST-3", "EST-2", "EST-1"), Token = c("tk03", "tk02", "tk01"))
  # Rojo por posición o con la lista de prueba dentro.
  b <- .mcm_bajas_por_caso(snap, data, de_prueba = "prueba")
  expect_identical(b$codigo, c("EST2", "TK02"))
  expect_identical(b$fecha, rep("2026-12-03", 2))
  # Sin base, el token es el código.
  expect_identical(.mcm_bajas_por_caso(snap, NULL, "prueba")$codigo, "TK02")
  expect_identical(nrow(.mcm_bajas_por_caso(list(bajas = NULL))), 0L)
})
