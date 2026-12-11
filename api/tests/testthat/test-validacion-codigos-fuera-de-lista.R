# Validación marca sola los códigos que la lista de su pregunta no tiene (decisión de Gonzalo del 2026-12-10;
# recorrido de ese día: acuerdo_3 = 7 con una lista 1 a 4 y 99 llegaba al tablero como una categoría más).

.cfl_instrumento <- function() {
  list(
    survey = data.frame(
      type = c("select_one acuerdo", "select_one sexo or_other", "select_multiple medios", "select_one externa", "integer"),
      name = c("acuerdo_3", "sexo", "medios", "zona", "edad"),
      label = c("Parques de mi zona", "Sexo", "Medios", "Zona", "Edad"),
      stringsAsFactors = FALSE
    ),
    choices = data.frame(
      list_name = c(rep("acuerdo", 5), "sexo", "sexo", "medios", "medios"),
      name = c("1", "2", "3", "4", "99", "1", "2", "1", "2"),
      label = c("Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo", "No sabe", "Mujer", "Hombre", "Radio", "TV"),
      stringsAsFactors = FALSE
    )
  )
}

test_that("una regla automática por pregunta de una opción con lista conocida", {
  reglas <- Filter(function(r) identical(r$tipo_regla, "catalog"), infer_rules_from_xlsform(.cfl_instrumento(), include = "catalog")$rules)
  expect_setequal(vapply(reglas, `[[`, "", "primary_var"), c("acuerdo_3", "sexo"))
  expect_true(all(vapply(reglas, function(r) identical(r$fuente, "instrumento"), logical(1))))
  expect_match(reglas[[1]]$nombre, "Código fuera de la lista")
  # Va en el plan por defecto.
  expect_true("catalog" %in% .validation_ast_include(NULL))
})

test_that("marca el código que la lista no tiene; no el vacío, el rótulo ni other de or_other", {
  reglas <- infer_rules_from_xlsform(.cfl_instrumento(), include = "catalog")$rules
  data <- data.frame(
    `_uuid` = paste0("U", 1:6),
    acuerdo_3 = c("1", "7", "99", NA, "", "De acuerdo"),
    sexo = c("1", "other", "2", "3", "1", "2"),
    medios = c("1 2", "1", "2", "1", "2", "1"),
    zona = c("a", "b", "c", "d", "e", "f"),
    edad = 20:25,
    check.names = FALSE,
    stringsAsFactors = FALSE
  )
  ev <- evaluate_rules(reglas, data)
  por_var <- stats::setNames(ev$resumen$n_inconsistencias, vapply(reglas, `[[`, "", "primary_var")[match(ev$resumen$flag, vapply(reglas, `[[`, "", "flag_name"))])
  expect_equal(unname(por_var[["acuerdo_3"]]), 1L)
  expect_equal(unname(por_var[["sexo"]]), 1L)
  expect_true(isTRUE(ev$data[[reglas[[1]]$flag_name]][[2]]))
})
