# 05-F4: los temas por revisar de un corte, marcados en Entregas.

s_con <- function(corte, revisados = NULL) list(monitoreo_snapshot = list(synced_at = corte), monitoreo_temas_revisados = revisados)

test_that("un tema revisado no vuelve en ese corte y sí en el siguiente", {
  s <- s_con("2026-12-10T18:00:00Z")
  expect_identical(monitoreo_temas_revisados(s), character(0))
  s$monitoreo_temas_revisados <- monitoreo_temas_revisados_marcar(s, "discrepancias")
  s$monitoreo_temas_revisados <- monitoreo_temas_revisados_marcar(s, "cortas")
  expect_identical(monitoreo_temas_revisados(s), c("discrepancias", "cortas"))
  # Reabrirlo lo devuelve a la lista, y marcar dos veces no lo duplica.
  s$monitoreo_temas_revisados <- monitoreo_temas_revisados_marcar(s, "discrepancias", FALSE)
  s$monitoreo_temas_revisados <- monitoreo_temas_revisados_marcar(s, "cortas")
  expect_identical(monitoreo_temas_revisados(s), "cortas")
  s$monitoreo_snapshot$synced_at <- "2026-12-11T18:00:00Z"
  expect_identical(monitoreo_temas_revisados(s), character(0))
  expect_identical(unlist(monitoreo_temas_revisados_marcar(s, "metas")$temas), "metas")
})

test_that("un tema que no existe o un estudio sin corte dan un error con causa", {
  expect_error(monitoreo_temas_revisados_marcar(s_con("2026-12-10T18:00:00Z"), "otro"), "no es de los que Entregas lista")
  expect_error(monitoreo_temas_revisados_marcar(s_con(""), "cortas"), "Todavía no hay un corte")
})

test_that("la marca viaja en el .pulso", {
  esquema <- session_schema()
  fila <- esquema[vapply(seq_len(nrow(esquema)), function(i) "monitoreo_temas_revisados" %in% unlist(esquema[i, ]), TRUE), ]
  expect_identical(nrow(fila), 1L)
  expect_true("persistible" %in% unlist(fila))
})
