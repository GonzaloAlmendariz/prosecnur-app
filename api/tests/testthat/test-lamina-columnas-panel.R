# "Dirección" de las barras (lamina_columnas_panel.R): las columnas se piden y, si no caben, van barras horizontales.

espec_dir <- function(rot, v, direccion = NULL) {
  e <- preparar_categorica(rot, v, paste0(round(100 * v), "%"), round(620 * v), n_casos = round(620 * v), n_base_casos = 620)
  e$direccion <- direccion; e
}
EDAD <- c("18 a 29 años", "30 a 44 años", "45 a 59 años", "60 años o más"); V <- c(.24, .26, .25, .25)
panel <- function(e, w = 6, h = 2.4) .lam_panel_geo(e, 0.5, 1.4, w, h, "Edad", "620 respuestas", estilo = .lam_perfil_estilo())

test_that("en un panel las columnas salen cuando se piden; sin pedirlas, el panel no cambia", {
  expect_identical(panel(espec_dir(EDAD, V))$tipo, "barras")
  expect_identical(panel(espec_dir(EDAD, V, "auto"))$tipo, "barras")
  g <- panel(espec_dir(EDAD, V, "columnas"))
  expect_identical(g$tipo, "columnas"); expect_true(g$cabe)
  expect_lte(g$ybase + g$pie, 1.4 + 2.4 + 1e-6)
})

test_that("los rótulos que no caben en columnas van en barras horizontales", {
  largos <- c("Departamento de Ciencias Contables", "Departamento de Comunicaciones institucionales", "Departamento de Humanidades", "Facultad de Administración")
  expect_identical(panel(espec_dir(largos, V, "columnas"), w = 4)$tipo, "barras")
})

test_that("en la lámina de un gráfico la dirección elegida manda", {
  expect_identical(.lam_categorica_forma(espec_dir(EDAD, V), "columnas"), "columnas")
  expect_identical(.lam_categorica_forma(espec_dir(EDAD, V, "barras"), "columnas"), "barras")
})

test_that("la dirección llega del plan a la lámina", {
  p <- graficar_barras_categoricas(data.frame(o = EDAD, n = c(149, 161, 155, 155)), "o", var_n = "n", var_valor = "n", direccion_barras = "columnas")
  expect_identical(attr(p, "pulso_espec")$direccion, "columnas")
})
