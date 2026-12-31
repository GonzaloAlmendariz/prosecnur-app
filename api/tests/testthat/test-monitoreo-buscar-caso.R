test_that("el buscador halla respuestas por código y no expone datos personales", {
  sid <- session_create()
  datos <- data.frame(
    `_id` = c("410006", "410007", NA), `_uuid` = c("1d065732-aa", "d8476fa7-bb", NA), cv_id = c("U-0001", "U-0002", NA),
    codigo_pulso = c("P108", "P103", NA), start = c("2026-06-23T10:00", "2026-06-24T10:00", NA),
    Nombre = c("Ana", "Luis", "Eva"), `Código de usuario` = c("", "", "U-0003"), check.names = FALSE
  )
  session_set(sid, "monitoreo_snapshot", list(data = datos))
  expect_equal(monitoreo_buscar_caso(sid, "u-0001")$casos, list(list(codigo = "U-0001", respuesta = "410006", fecha = "2026-06-23", responsable = "P108")))
  expect_length(monitoreo_buscar_caso(sid, "1D06")$casos, 1L)
  expect_length(monitoreo_buscar_caso(sid, "u-000")$casos, 2L)
  expect_length(monitoreo_buscar_caso(sid, "ana")$casos, 0L)
  expect_length(monitoreo_buscar_caso(sid, "41")$casos, 0L)
  # Un patrón no se interpreta como expresión regular.
  expect_length(monitoreo_buscar_caso(sid, "u-.*")$casos, 0L)
  session_set(sid, "monitoreo_snapshot", NULL)
  expect_length(monitoreo_buscar_caso(sid, "u-0001")$casos, 0L)
})
