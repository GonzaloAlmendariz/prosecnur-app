# Los PDF territoriales usan el tablero de la sesión, con las cuotas de Hojas de ruta.

.mrtt_texto <- function(path) {
  if (!nzchar(Sys.which("pdftotext"))) skip("pdftotext no está disponible")
  txt <- tempfile(fileext = ".txt")
  expect_identical(system2("pdftotext", c("-layout", path, txt)), 0L)
  paste(readLines(txt, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
}
.mrtt_datos <- function() data.frame(`_id` = 1:3, distrito = "ATE", check.names = FALSE)
.mrtt_cfg <- function() list(monitoreo_profile = list(family = "territorial"), territorial = list(active_route_phase = "field"))
.mrtt_tablero <- function(meta) list(territorial_reports = list(kpis = list(meta = meta, validas = 3L), advance = list(meta = meta)))

test_that("el corte de un PDF territorial lleva el tablero de la sesión, y no uno armado sin cuotas", {
  pedidos <- list()
  local_mocked_bindings(
    .monitoreo_dashboard_for_session = function(sid, data, cfg, include_reports = TRUE, report_scope = "full", ...) {
      pedidos[[length(pedidos) + 1L]] <<- report_scope
      .mrtt_tablero(800L)
    }
  )
  sid <- session_create()
  corte <- list(data = .mrtt_datos(), dashboard = .mrtt_tablero(0L))
  avance <- monitoreo_corte_para_pdf(sid, corte, .mrtt_cfg(), "client")
  expect_identical(avance$dashboard$territorial_reports$kpis$meta, 800L)
  monitoreo_corte_para_pdf(sid, corte, .mrtt_cfg(), "internal")
  expect_identical(pedidos, list("advance_summary", "full"))
})

test_that("con diseño y sin cuotas leídas el PDF no se genera; sin diseño, sí", {
  local_mocked_bindings(.monitoreo_dashboard_for_session = function(...) .mrtt_tablero(0L))
  sid <- session_create()
  corte <- list(data = .mrtt_datos())
  expect_no_error(monitoreo_corte_para_pdf(sid, corte, .mrtt_cfg(), "client"))
  session_set(sid, "hojas_ruta_runs", list(field = list(outputs = list(quota = list(n_objetivo = 800L)))))
  e <- tryCatch(monitoreo_corte_para_pdf(sid, corte, .mrtt_cfg(), "client"), error = identity)
  expect_s3_class(e, "error")
  expect_match(conditionMessage(e), "cuotas de Hojas de ruta", fixed = TRUE)
})

test_that("las otras familias pasan sin cambios", {
  sid <- session_create()
  corte <- list(data = .mrtt_datos(), synced_at = "2026-11-16")
  expect_identical(monitoreo_corte_para_pdf(sid, corte, list(monitoreo_profile = list(family = "telefonico")), "client"), corte)
})

test_that("un porcentaje se redondea como en la pantalla", {
  expect_identical(monitoreo_pct_un_decimal(100 * 498 / 800), "62.3%")
  expect_identical(monitoreo_pct_un_decimal(c(0, 100, 106.94)), c("0.0%", "100.0%", "106.9%"))
})

test_that("ningún distrito queda fuera de las páginas", {
  expect_identical(.mrt_paginas(8L), list(1:6, 7:8))
  expect_identical(unlist(.mrt_paginas(25L)), 1:25)
  expect_length(.mrt_paginas(0L), 1L)
  expect_identical(.mrt_tramo(1:4, 4L), "")
  expect_identical(.mrt_tramo(7:8, 8L), " Distritos 7 a 8 de 8.")
})

test_that("el PDF de producción trae a todas las personas, una fila cada una", {
  personas <- sprintf("Persona %02d", 1:20)
  estados <- c("Efectiva", "No contesta", "Rechazo", "Apagado")
  largo <- expand.grid(Responsable = personas, Estado = estados, stringsAsFactors = FALSE)
  largo$Casos <- rep(c(10L, 5L, 3L, 2L), each = length(personas))
  cruce <- .mrp_estados(largo)
  expect_identical(nrow(cruce), 20L)
  expect_identical(names(cruce), c("Responsable", "Casos", estados))
  expect_identical(cruce$Efectiva[[1]], "10 (50.0 %)")
  expect_identical(cruce$Casos[[1]], "20")

  resumen <- .mrp_resumen(
    data.frame(Responsable = personas, Barridos = "20", `Tel. efectivas` = "10", check.names = FALSE),
    data.frame(Responsable = rev(personas), `Efectivas Kobo` = rev(as.character(1:20)), check.names = FALSE)
  )
  expect_identical(resumen$`Efectivas telefónicas`, rep("10", 20L))
  expect_identical(resumen$`Encuestas válidas`, as.character(1:20))

  bloque <- function(nombre, df) data.frame(Bloque = nombre, df, check.names = FALSE, stringsAsFactors = FALSE)
  filas <- .monitoreo_workbook_bind(
    bloque("Ranking por responsable", data.frame(Responsable = personas, Barridos = "20", `Tel. efectivas` = "10", check.names = FALSE)),
    bloque("Estados por responsable", largo)
  )
  local_mocked_bindings(.monitoreo_publication_section_frame = function(model, key) if (identical(key, "produccion_responsable")) filas else data.frame())
  path <- tempfile(fileext = ".pdf")
  monitoreo_production_report_pdf(list(family = "telefonico", synced_at = "2026-11-16T15:00:00Z"), path)
  texto <- .mrtt_texto(path)
  for (p in personas) expect_gte(lengths(regmatches(texto, gregexpr(p, texto, fixed = TRUE))), 2L)
  expect_match(texto, "10 (50.0 %)", fixed = TRUE)
  expect_false(grepl("filas adicionales", texto, fixed = TRUE))
})
