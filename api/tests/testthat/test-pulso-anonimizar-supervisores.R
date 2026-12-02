# Etapa 9: el supervisor de mesa y los supervisores de campo que Material guarda con la asignación territorial
# (`material_territorial_asignacion$supervisores`) son nombres de personas. El anonimizador los cambia por
# seudónimos: el mismo que ya tiene la persona si está en la lista de encuestadores, y las claves de `campo`
# (ubigeo o id de zona) se conservan. Nombres ficticios evidentes, como en test-pulso-anonimizar-roster.R.
# Mutante que mata: sin la pasada de supervisores, "FULANO DE TAL PRUEBA" sigue en el estado.

.pas_estado <- function() {
  list(
    monitoreo_config = list(territorial = list(enumerator_roster = list(
      enabled = TRUE, code_format = "PXXX", code_var = "codigo_pulso",
      assignments = list(list(codigo_pulso = "P001", nombre = "MENGANA FICTICIA EJEMPLO",
                              nombre_normalizado = .monitoreo_territorial_enumerator_key("MENGANA FICTICIA EJEMPLO"),
                              dni = "", source_row = 1L))))),
    material_territorial_asignacion = list(
      schema = MATERIAL_TERRITORIAL_ASIGNACION_SCHEMA, campaign_id = "territorial.principal", fase = "field", revision = 3L,
      asignacion = list(list(id_manzana = "M-01", codigo = "P001")),
      supervisores = list(mesa = "FULANO DE TAL PRUEBA",
                          campo = list(`150101` = "ZUTANO INVENTADO DEMO", `150132` = "MENGANA FICTICIA EJEMPLO"))))
}

test_that("los supervisores salen con seudónimos estables y las claves de distrito se conservan", {
  estado <- .pas_estado()
  mapa <- .pulso_anon_roster_mapa(estado, "sal-supervisores")
  s <- .pulso_anon_roster_aplicar(estado, mapa)$estado
  sup <- s$material_territorial_asignacion$supervisores
  texto <- rawToChar(serialize(sup, NULL, ascii = TRUE))
  for (t in c("FULANO", "ZUTANO", "MENGANA", "PRUEBA", "INVENTADO", "DEMO")) expect_false(grepl(t, texto, fixed = TRUE), info = t)
  expect_identical(names(sup$campo), c("150101", "150132"))
  expect_true(nzchar(sup$mesa))
  expect_false(identical(sup$campo[["150101"]], sup$mesa))
  # La persona que también es encuestadora tiene un solo seudónimo.
  ro <- .monitoreo_territorial_normalize_enumerator_roster(s$monitoreo_config$territorial$enumerator_roster)
  expect_identical(sup$campo[["150132"]], ro$assignments[[1]]$nombre)
  # Estable con la misma sal; la asignación no cambia.
  s2 <- .pulso_anon_roster_aplicar(.pas_estado(), .pulso_anon_roster_mapa(.pas_estado(), "sal-supervisores"))$estado
  expect_identical(s2$material_territorial_asignacion$supervisores, sup)
  expect_identical(vapply(s$material_territorial_asignacion$asignacion, `[[`, "", "codigo"), "P001")
})

test_that("una asignación sin supervisores (un .pulso anterior) queda igual", {
  estado <- .pas_estado()
  estado$material_territorial_asignacion$supervisores <- NULL
  s <- .pulso_anon_roster_aplicar(estado, .pulso_anon_roster_mapa(estado, "sal"))$estado
  expect_null(s$material_territorial_asignacion$supervisores)
  expect_length(.pulso_anon_roster_supervisores(estado), 0L)
})
