.wb <- function(filas) list(survey = list(columns = list("type", "name", "label"), rows = filas))

test_that("un formulario de registro exige unidad, fecha y quién registra", {
  r <- xlsform_uso_revisar(.wb(list(list("text", "codigo", "Código"))), "registro")
  expect_false(r$cumple)
  expect_equal(r$faltan, c("Fecha del registro", "Quién registra"))
  r <- xlsform_uso_revisar(.wb(list(
    list("text", "codigo_unidad", "Código"), list("today", "today", ""), list("select_one eq", "responsable", "Quién")
  )), "registro")
  expect_true(r$cumple)
  # Un campo con el nombre pero de otro tipo no cumple.
  r <- xlsform_uso_revisar(.wb(list(
    list("text", "codigo_unidad", "Código"), list("text", "fecha_registro", "Fecha"), list("text", "registrador", "Quién")
  )), "registro")
  expect_false(r$cumple)
  expect_equal(r$faltan, "Fecha del registro")
  expect_null(xlsform_uso_revisar(.wb(list()), "encuesta"))
  expect_true("registro" %in% XLSFORM_USOS)
})

test_that("el formulario armado desde el contrato cumple su propio contrato", {
  for (fam in c("territorial", "telefonico", "aulas_universitarias", "acreditacion", "digital_general")) {
    armado <- xlsform_formulario_desde_contrato(xlsform_contrato_control(fam))
    expect_true(xlsform_control_revisar(armado$workbook, fam)$cumple, info = fam)
  }
  armado <- xlsform_formulario_desde_contrato(xlsform_contrato_registro())
  expect_true(xlsform_uso_revisar(armado$workbook, "registro")$cumple)
  tipos <- vapply(armado$workbook$survey$rows, `[[`, "", 1)
  expect_equal(tipos, c("text", "date", "text", "text"))
})

test_that("por uso crea el formulario una vez y después abre el mismo", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  a <- xlsform_formulario_por_uso(sid, "control")
  expect_true(a$creado)
  s <- session_get(sid)
  expect_equal(xlsform_uso_de(s$xlsform_forms[[a$form_id]]), "control")
  b <- xlsform_formulario_por_uso(sid, "control")
  expect_false(b$creado)
  expect_equal(b$form_id, a$form_id)
  c <- xlsform_formulario_por_uso(sid, "registro")
  expect_true(c$creado)
  expect_false(identical(c$form_id, a$form_id))
  expect_error(xlsform_formulario_por_uso(sid, "encuesta"), class = "api_error")
})
