# El avance total del bloque de cuota sale de lo cubierto, no de las válidas.
#
# La cuota por facultad y sexo no se compensa (ADR 0079): el bloque publicaba
# `brecha` sumada celda a celda pero `avance_pct` como válidas sobre cuota, así
# que una facultad que se pasa daba 124 % con 8 por completar. La cabecera de
# Monitoreo decía 101.8 % de UNSA con 457 por completar (81.7 % de verdad).

.mac_aula <- function(id, fac, code) {
  list(classroom_id = id, operational_code = code, faculty = fac,
       label = paste("Aula", id), sample_role = "titular", wave = "M1",
       eligible_n = 30, expected_valid = 15, operational_status = "aplicada")
}

.mac_cfg <- function(plan) list(
  enabled = TRUE, plan = plan,
  design_targets = list(
    schema = "monitoreo_aulas_design_targets_v1",
    facultades = list(
      list(facultad = "FAC1", faculty_key = .cm_criterios_fac_key("FAC1"),
           cuota = 40, cuota_sexo = list(F = 22, M = 18), tau = 0.5),
      list(facultad = "FAC2", faculty_key = .cm_criterios_fac_key("FAC2"),
           cuota = 10, cuota_sexo = list(F = 5, M = 5), tau = 0.5)
    )
  ),
  source_mapping = list(
    collector_var = "collectorID", sex_var = "sexo",
    sex_female_values = list("Femenino"), sex_male_values = list("Masculino")
  )
)

# El bloque que publica el tablero. `monitoreo_aulas_avance_cuota_del_plan()` sólo
# responde con el eje por persona; el del tablero con el eje en facultad es éste.
.mac_bloque <- function(plan, datos) {
  cfg <- monitoreo_aulas_normalize_config(.mac_cfg(plan))
  plan_df <- .monitoreo_aulas_df(monitoreo_aulas_normalize_plan(monitoreo_aulas_meta_del_diseno(plan, cfg)), "plan")
  valid <- .monitoreo_aulas_valid_response(datos, cfg)
  aula <- .monitoreo_aulas_response_classroom(datos, cfg)
  celdas <- .monitoreo_aulas_cuotas_sexo_celdas(plan_df, plan_df, datos, cfg, valid, aula)
  .monitoreo_aulas_avance_cuota(plan_df, plan_df, datos, cfg, valid, aula, celdas_sexo = celdas)
}

test_that("una facultad que se pasa no sube el avance total: sale de lo cubierto", {
  plan <- list(.mac_aula("A1", "FAC1", "CH 1"), .mac_aula("B1", "FAC2", "CH 2"))
  ids <- c(rep("A1", 60), rep("B1", 2))
  datos <- data.frame(collectorID = ids,
                      sexo = rep(c("Femenino", "Masculino"), length.out = length(ids)),
                      stringsAsFactors = FALSE)
  t <- .mac_bloque(plan, datos)$total
  expect_equal(t$respuestas_validas, 62)      # las efectivas, aparte
  expect_equal(t$brecha, 8)                   # FAC2: 4 mujeres y 4 hombres por completar
  expect_equal(t$cubierto, 42)                # 50 de cuota menos 8 que faltan
  expect_equal(t$avance_pct, 84)              # no 124: 62 / 50
  expect_lt(t$avance_pct, 100)
})

test_that("con la cuota cubierta el avance es 100 y no más", {
  plan <- list(.mac_aula("A1", "FAC1", "CH 1"), .mac_aula("B1", "FAC2", "CH 2"))
  ids <- c(rep("A1", 60), rep("B1", 20))
  datos <- data.frame(collectorID = ids,
                      sexo = rep(c("Femenino", "Masculino"), length.out = length(ids)),
                      stringsAsFactors = FALSE)
  t <- .mac_bloque(plan, datos)$total
  expect_equal(t$brecha, 0)
  expect_equal(t$cubierto, 50)
  expect_equal(t$avance_pct, 100)
  expect_equal(t$respuestas_validas, 80)
})

test_that("la meta del plan se reparte en personas enteras y cubierto + faltan es la meta", {
  plan <- list(.mac_aula("A1", "FAC1", "H1"), .mac_aula("A2", "FAC2", "H2"), .mac_aula("A3", "FAC3", "H3"))
  esperadas <- c(10.6, 12.5, 7.1)
  for (i in seq_along(plan)) plan[[i]]$expected_valid <- esperadas[[i]]
  # FAC1 pasa su meta y las otras dos no llegan.
  resp <- data.frame(collectorID = c(rep("H1", 14), rep("H2", 5), rep("H3", 2)),
                     sexo = "Femenino", stringsAsFactors = FALSE)
  cfg <- list(enabled = TRUE, plan = plan, source_mapping = list(collector_var = "collectorID"))
  b <- monitoreo_aulas_dashboard(plan, resp, cfg)$avance_cuota
  cuotas <- vapply(b$facultades, function(f) as.numeric(f$cuota), numeric(1))
  expect_identical(b$fuente, "plan_expected")
  expect_equal(cuotas, round(cuotas))
  expect_equal(b$total$cuota, 30)
  expect_equal(sum(cuotas), b$total$cuota)
  expect_equal(b$total$cubierto + b$total$brecha, b$total$cuota)
  expect_equal(b$total$brecha, sum(vapply(b$facultades, function(f) as.numeric(f$brecha), numeric(1))))
})
