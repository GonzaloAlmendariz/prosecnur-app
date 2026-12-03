source("setup-load-all.R")

# Fase 2e del formato del informe (checklist de Gráficos ACNUR, ítem 18): una sola tabla de plantillas reemplaza las
# cuatro listas cerradas, y un id no registrado avisa en vez de caer en silencio a la plantilla de Pulso.

test_that("el registro da archivo, plantilla por perfil y plantillas de cliente como las listas de antes", {
  expect_setequal(.plantillas_ids(), c("generic_16_9", "acnur_16_9"))
  expect_identical(.plantilla_archivo("acnur_16_9"), "plantilla_acnur_16_9.pptx")
  expect_identical(.plantilla_archivo("generic_16_9"), "plantilla_16_9.pptx")
  expect_identical(.plantilla_por_perfil("acnur_kobo_cruncher_plus"), "acnur_16_9")
  expect_identical(.plantilla_por_perfil("pulso_estandar"), "")
  expect_identical(.LAM_PLANTILLAS_CLIENTE, c(acnur_16_9 = "plantilla_acnur_16_9.pptx"))
  expect_identical(.graficos_delivery_options(profile_id = "acnur_kobo_cruncher_plus")$template_id, "acnur_16_9")
  expect_identical(.graficos_delivery_options()$template_id, "generic_16_9")
  for (id in .plantillas_ids()) {
    ruta <- .graficos_resolve_template_pptx(template_id = id)
    expect_true(file.exists(ruta), info = id)
    expect_identical(basename(ruta), .plantilla_archivo(id))
  }
})

test_that("un id de plantilla no registrado avisa y usa la de Pulso; vacío no avisa", {
  expect_message(expect_identical(.plantilla_id_valido("acnur_4_3"), "generic_16_9"), "no está registrada")
  expect_silent(expect_identical(.plantilla_id_valido(""), "generic_16_9"))
  expect_silent(expect_identical(.plantilla_id_valido("acnur_16_9"), "acnur_16_9"))
})
