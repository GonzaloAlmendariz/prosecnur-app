# Tratamiento y control en el Impreso (2026-12-02): "Grupo asignado: ____" y cada pieza con su grupo nombrado.

test_that("el grupo de un tratamiento y control se anota a mano y las condiciones nombran el grupo", {
  sv <- data.frame(
    type = c("integer", "calculate", "calculate", "note", "text"),
    name = c("edad", "tc_r", "tc_grupo", "tc_g2", "p6"),
    label = c("Edad", "", "Grupo asignado", "Muchas personas dicen que...", "Opinión"),
    relevant = c("", "", "", "${tc_grupo} = '2'", "${tc_grupo} = '3'"),
    calculation = c("", "once(random())", "if(int(${tc_r} * 3) = 0, '1', if(int(${tc_r} * 3) = 1, '2', '3'))", "", ""),
    stringsAsFactors = FALSE)
  ch <- data.frame(list_name = "tc_grupos", name = c("1", "2", "3"), label = c("Control", "Tratamiento A", "Tratamiento B"),
                   stringsAsFactors = FALSE)
  m <- formulario_pdf_build_model(sv, ch, list(form_title = "C"), options = list(logic_language = "condiciones"))
  grupo <- Filter(function(b) identical(b$name, "tc_grupo"), m$blocks)
  expect_length(grupo, 1L)
  expect_true(isTRUE(grupo[[1]]$control))
  expect_match(grupo[[1]]$label, "^Grupo asignado:")
  p6 <- Filter(function(b) identical(b$name, "p6"), m$blocks)[[1]]
  expect_match(p6$opening_condition, "le tocó el grupo \"?Tratamiento B\"?")
  # El sorteo no sale en papel.
  expect_length(Filter(function(b) identical(b$name, "tc_r"), m$blocks), 0L)
})

test_that("un calculate _grupo sin su lista de grupos no cambia nada", {
  expect_identical(.form_experimento_grupo_lista("x_grupo", "calculate", list()), "")
  expect_identical(.form_experimento_grupo_lista("tc_grupo", "calculate", list(tc_grupos = list(1, 2))), "tc_grupos")
  expect_identical(.form_experimento_grupo_lista("tc_grupo", "text", list(tc_grupos = list(1, 2))), "")
})
