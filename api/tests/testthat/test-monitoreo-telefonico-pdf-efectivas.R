# El PDF de avance telefónico cuenta lo mismo que la app: efectivas que cuentan
# para la meta, un envío por código y con caso en la base (checklist de cierre
# de Monitoreo 2026-12-06, ítem 22). Antes la portada decía 229 y la app 226.

.mtpdf_ef_model <- function() {
  list(
    metrics = list(kobo_effective = 229L, meta_effective = NA_real_),
    daily = data.frame(
      Fecha = as.Date(c("2026-11-09", "2026-11-10")),
      Efectivas = c(120, 108),
      `Efectivas Kobo` = c(120, 108),
      `Fuera de la base` = c(1, 1),
      check.names = FALSE
    ),
    quotas = data.frame(
      Variable = c("Región", "Región"), Valor = c("Lima", "Sur"),
      Meta = c(150L, 100L), Efectivas = c(130L, 96L), stringsAsFactors = FALSE
    ),
    universe_filter = list(applied = TRUE, responses_before = 236L, responses_after = 229L, excluded = 7L)
  )
}

test_that("la serie del motor descuenta los códigos fuera de la base", {
  serie <- .mtpdf_engine_meta_daily(.mtpdf_ef_model()$daily)
  expect_equal(serie$Efectivas, c(119, 107))
  expect_equal(serie$`Efectivas Kobo`, c(119, 107))
  expect_equal(.mtpdf_meta_effective(.mtpdf_ef_model()$daily), 226)
})

test_that("si el motor no sumó Fuera de la base en Efectivas, el PDF no la resta", {
  # Con un actor que cuenta su hoja, `suma_fuera` es FALSE: `Efectivas` ya no
  # trae esas respuestas y restarlas las descontaba dos veces.
  serie <- .mtpdf_engine_meta_daily(.mtpdf_ef_model()$daily, resta_fuera = FALSE)
  expect_equal(serie$Efectivas, c(120, 108))
  expect_equal(.mtpdf_meta_effective(.mtpdf_ef_model()$daily, resta_fuera = FALSE), 228)
})

test_that("el bloque del motor declara si sumó Fuera de la base", {
  blocks <- list(list(id = "avance_efectivo_dia", rows = list(), suma_fuera = FALSE))
  expect_false(.mtpdf_block_field(blocks, "avance_efectivo_dia", "suma_fuera", TRUE))
  expect_true(.mtpdf_block_field(list(), "avance_efectivo_dia", "suma_fuera", TRUE))
})

test_that("sin la columna Fuera de la base no hay serie del motor", {
  daily <- data.frame(Fecha = as.Date("2026-11-09"), `Efectivas Kobo` = 5L, check.names = FALSE)
  expect_null(.mtpdf_engine_meta_daily(daily))
  expect_true(is.na(.mtpdf_meta_effective(daily)))
})

test_that("el total del PDF es el de la meta y no los envíos válidos", {
  model <- .mtpdf_ef_model()
  model$metrics$meta_effective <- .mtpdf_meta_effective(model$daily)
  model$daily <- .mtpdf_engine_meta_daily(model$daily)
  facts <- .mtpdf_report_facts(model)
  expect_equal(facts$total_valid, 226)
  expect_equal(facts$quota_actual, 226)
  expect_equal(sum(facts$daily_values), 226)
  expect_equal(facts$real_responses, 229)
})

test_that("la conciliación conserva la serie del motor y no recuenta filas crudas", {
  model <- .mtpdf_ef_model()
  data <- data.frame(
    .source_role = rep("respuestas", 3L),
    CodPulso = c("T1", "T1", "T9"),
    kobo_fecha_iso = c("2026-11-09", "2026-11-09", "2026-11-10"),
    stringsAsFactors = FALSE
  )
  conciliado <- .mtpdf_reconcile_response_counts(model, data)
  expect_equal(conciliado$daily$Efectivas, c(119, 107))
})
