source("setup-load-all.R")

# "Filtrar respuestas" (18-12): `filtros` no viaja en `args` del registro (tiene su panel), así que el registro marca qué
# gráficos lo aceptan. Sin la marca el inspector nunca mostraba el botón.

test_that("el registro marca los gráficos que aceptan filtros y no los que no", {
  reg <- .graficos_registry_payload()
  por_nombre <- stats::setNames(reg$graficadores, vapply(reg$graficadores, `[[`, "", "name"))
  for (g in c("p_barras_apiladas", "p_barras_agrupadas", "p_barras_multiapiladas")) {
    expect_true(isTRUE(por_nombre[[g]]$admite_filtros), label = g)
    expect_false("filtros" %in% vapply(por_nombre[[g]]$args, `[[`, "", "name"), label = g)   # sigue fuera de `args`
  }
  expect_false(isTRUE(por_nombre[["p_mapa_cobertura_territorial"]]$admite_filtros))
})

test_that("una regla con varias respuestas cuenta a quien marcó cualquiera de ellas", {
  df <- data.frame(region = c("1", "2", "3", "1", NA), stringsAsFactors = FALSE)
  reglas <- list(list(variable = "region", op = "in", value = "1,3"))
  expect_identical(nrow(.apply_named_filters(df, reglas, mode = "strict")), 3L)
  reglas <- list(list(variable = "region", op = "notin", value = "1,3"))
  expect_identical(nrow(.apply_named_filters(df, reglas, mode = "strict")), 1L)   # sin dato no es "distinto de"
})
