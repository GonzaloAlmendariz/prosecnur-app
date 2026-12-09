# Mata: avisar «Fórmula no se pudo interpretar» por aritmética válida (int(${r} * 5)), callar una referencia
# inexistente dentro de un if(...) y dejar pasar un paréntesis o unas comillas sin cerrar.

wb_con_calculos <- function(calculos) {
  filas <- c(
    list(list("integer", "edad", "Edad", "")),
    lapply(seq_along(calculos), function(i) list("calculate", sprintf("c%d", i), "", calculos[[i]]))
  )
  list(
    survey = list(columns = list("type", "name", "label", "calculation"), rows = filas),
    choices = list(columns = list("list_name", "name", "label"), rows = list()),
    settings = list(columns = list("form_title"), rows = list(list("Prueba")))
  )
}

titulos <- function(diags) vapply(diags, function(d) d$title %||% "", character(1))

test_that("la aritmética de un sorteo no se marca como fórmula ininterpretable", {
  wb <- wb_con_calculos(list(
    "once(random())",
    "if(int(${c1} * 5) = 0, 'a', if(int(${c1} * 5) = 1, 'b', 'c'))",
    "${edad} div 2 + ${edad} mod 3"
  ))
  t <- titulos(.xlsform_editor_validate_workbook(wb))
  expect_false(any(grepl("no se pudo interpretar", t)))
  expect_false(any(grepl("incompleta|no existe", t)))
})

test_that("una referencia inexistente dentro de un if se avisa", {
  t <- titulos(.xlsform_editor_validate_workbook(wb_con_calculos(list("if(${nadie} = 1, 'a', 'b')"))))
  expect_true(any(grepl("usa \"nadie\", pero esa variable no existe", t, fixed = TRUE)))
})

test_that("paréntesis o comillas sin cerrar se avisan como fórmula incompleta", {
  expect_identical(.xlsform_calculo_desbalance("if(${a} = 1, 'x', 'y'"), "deja un paréntesis sin cerrar")
  expect_identical(.xlsform_calculo_desbalance("concat('a, ${b})"), "deja unas comillas sin cerrar")
  expect_identical(.xlsform_calculo_desbalance("int(${a}))"), "cierra un paréntesis que no se abrió")
  expect_null(.xlsform_calculo_desbalance("concat('(', ${a}, ')')"))
  t <- titulos(.xlsform_editor_validate_workbook(wb_con_calculos(list("int(${edad} * 2"))))
  expect_true("Fórmula incompleta" %in% t)
})

# F14 de la auditoría (2026-12-09): el aviso del editor hablaba de "catálogo", "choices", "relevant", "sintaxis ODK" y
# begin_* / end_*. Los textos usan las palabras del editor: lista, condición, sección, repetición.
test_that("los avisos del validador usan las palabras del editor", {
  wb <- list(
    survey = list(
      columns = list("type", "name", "label", "relevant"),
      rows = list(
        list("begin_group", "g1", "Grupo", ""),
        list("select_one no_hay", "p1", "P1", ""),
        list("select_one", "p2", "P2", ""),
        list("text", "p1", "Repetida", "${nadie} = 1"),
        list("text", "p3", "P3", "esto (no se lee"),
        list("end_repeat", "", "", ""),
        list("end_group", "", "", ""),
        list("begin_repeat", "r1", "Miembros", "")
      )
    ),
    choices = list(columns = list("list_name", "name", "label"), rows = list()),
    settings = list(columns = list("form_title"), rows = list(list("Prueba")))
  )
  diags <- .xlsform_editor_validate_workbook(wb)
  textos <- unlist(lapply(diags, function(d) c(d$title, d$detail)))
  expect_gt(length(textos), 6L)
  expect_false(any(grepl("cat[aá]logo|choices|relevant|sintaxis ODK|begin_|end_|inspector", textos, ignore.case = TRUE)))
  t <- titulos(diags)
  expect_true("Nombre interno repetido: \"p1\"" %in% t)
  expect_true("La lista \"no_hay\" no existe" %in% t)
  expect_true("Repetición sin cierre" %in% t)
})

test_that("un cierre que no corresponde marca la fila que cierra, no la apertura", {
  wb <- list(
    survey = list(columns = list("type", "name", "label"), rows = list(
      list("begin_repeat", "miembros", "Miembros"),
      list("text", "nombre", "Nombre"),
      list("end_group", "", ""),
      list("end_repeat", "", "")
    )),
    choices = list(columns = list("list_name", "name", "label"), rows = list()),
    settings = list(columns = list("form_title", "form_id"), rows = list(list("Prueba", "prueba")))
  )
  d <- Filter(function(x) identical(x$title, "Cierre que no corresponde"), .xlsform_editor_validate_workbook(wb))
  expect_length(d, 1L)
  expect_identical(d[[1]]$rowIndex, 2L)
  expect_match(d[[1]]$detail, "cierra una sección, pero lo último que se abrió es una repetición (fila 1)", fixed = TRUE)
})
