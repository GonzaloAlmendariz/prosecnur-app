# Lo que Monitoreo ya leyó del campo de cada campaña (collection_campaigns_en_campo.R).

.tec <- function(s, tipo, ...) .mcec_anotar(s, list(list(id = paste0(tipo, ".principal"), tipo = tipo, ...)))[[1]]$en_campo

test_that("territorial y aulas llevan la cifra del Inicio, y nada sin entrevistas", {
  s <- list(monitoreo_snapshot = list(synced_at = "2026-12-10T12:00:00Z", dashboard = list(territorial_reports = list(
    kpis = list(total_respuestas = 520L, efectivas = 498L, meta = 800L)))))
  expect_identical(.tec(s, "territorial"), list(actual = 498L, total = 800L, unidad = "entrevistas", corte = "2026-12-10T12:00:00Z"))
  expect_identical(.tec(s, "territorial")$actual, .overview_monitoreo_facts(s, "territorial")$valid)
  s$monitoreo_snapshot$dashboard$territorial_reports$kpis$efectivas <- 0L
  expect_null(.tec(s, "territorial"))
  a <- list(monitoreo_aulas_snapshot = list(synced_at = "2026-12-09", dashboard = list(kpis = list(respuestas_validas = 12L, meta = 300L))))
  expect_identical(.tec(a, "aulas"), list(actual = 12L, total = 300L, unidad = "respuestas", corte = "2026-12-09"))
  expect_null(.tec(a, "correo")); expect_null(.tec(list(), "territorial"))
})

test_that("la telefónica cuenta los casos con llamada sobre todos los de la hoja, con responsable o sin él", {
  hoja <- data.frame(Código = c("A", "B", "C", "D"), Responsable = c("Ana", "Ana", NA, "Sin asignar"),
                     Intentos = c(2, NA, NA, NA), Status = c("No contesta", "Rechazo", "No barrido", NA),
                     check.names = FALSE, stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.mtca_datos_de_monitoreo = function(s) hoja, .monitoreo_report_role_mask = function(data, ...) rep(TRUE, nrow(data)))
  s <- list(monitoreo_snapshot = list(synced_at = "2026-12-10"))
  expect_identical(.tec(s, "telefonica"), list(actual = 2L, total = 4L, unidad = "llamadas", corte = "2026-12-10"))
  hoja$Intentos <- NA; hoja$Status <- "No barrido"
  testthat::local_mocked_bindings(.mtca_datos_de_monitoreo = function(s) hoja)
  expect_null(.tec(s, "telefonica"))
})
