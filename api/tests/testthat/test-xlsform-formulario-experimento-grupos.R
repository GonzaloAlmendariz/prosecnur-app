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

test_that("cada pantalla de un MaxDiff se imprime como tabla Más / Menos con los ítems de la versión 1", {
  sv <- data.frame(
    type = c("calculate", "calculate", "calculate", "begin_group", "select_one md_items", "select_one md_items", "end_group"),
    name = c("md_r", "md_version", "md_t1_set", "md_t1", "md_t1_mas", "md_t1_menos", ""),
    label = c("", "", "", "Pantalla 1 de 1", "¿Cuál es el más importante?", "¿Cuál es el menos importante?", ""),
    calculation = c("once(random())", "if(int(${md_r} * 2) = 0, '1', '2')", "if(${md_version} = '1', '2 4 1', '3 1 4')", "", "", "", ""),
    appearance = c("", "", "", "field-list", "", "", ""),
    choice_filter = c("", "", "", "", "selected(${md_t1_set}, name)", "selected(${md_t1_set}, name)", ""),
    constraint = c("", "", "", "", "", ". != ${md_t1_mas}", ""),
    stringsAsFactors = FALSE)
  ch <- data.frame(list_name = "md_items", name = c("1", "2", "3", "4"), label = c("Precio", "Calidad", "Rapidez", "Atención"),
                   stringsAsFactors = FALSE)
  m <- formulario_pdf_build_model(sv, ch, list(form_title = "C"))
  mat <- Filter(function(b) identical(b$kind, "matrix"), m$blocks)
  expect_length(mat, 1L)
  expect_identical(vapply(mat[[1]]$items, function(it) it$label, ""), c("Calidad", "Atención", "Precio"))
  expect_identical(vapply(mat[[1]]$options, function(o) o$label, ""), c("Más importante", "Menos importante"))
  # Las preguntas originales no salen con las 4 opciones.
  expect_length(Filter(function(b) identical(b$name, "md_t1_mas"), m$blocks), 0L)
})
