# "Cómo leer el Top Two Box" con los colores de la escala del informe (dos informes, 2026-12-28). lamina_ttb_escala.R.

.te_rampa <- c("#C00000", "#ED7D31", "#FFC000", "#92D050", "#00B050")
.te_env <- function(...) .graficos_palette_env(list(...), parent = globalenv())
.te_sat <- c("Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho")
.te_segmentos <- function(env, slots) {
  o <- .lam_laminas_top_two_box(officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")), slots, folio = 1, env = env)
  x <- o$doc$slide$get_slide(o$doc$cursor)$get()
  v <- function(n) unique(xml2::xml_attr(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]/p:spPr//a:srgbClr", n)), "val"))
  list(barra = v("segmento"), leyenda = v("leyenda:cuadro"), textos = xml2::xml_text(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='leyenda:texto']]")))
}
.te_slots <- list(valores = c(5, 10, 20, 40, 25), etiquetas = 1:5, extremo_izquierda = "Muy insatisfecho", extremo_derecha = "Muy satisfecho")

test_that("el ejemplo toma la paleta de la escala que empieza y termina con las mismas respuestas", {
  sat <- setNames(as.list(.te_rampa), .te_sat); sn <- list("Sí" = "#111111", "No" = "#222222")
  k <- .te_segmentos(.te_env(satisf = sat, sn = sn), .te_slots)
  expect_identical(k$barra, sub("#", "", .te_rampa))
  # Sin una escala del informe que sirva, los del estándar.
  expect_identical(k0 <- .te_segmentos(.te_env(sn = sn), .te_slots)$barra, toupper(sub("#", "", unname(.std_paleta("likert_neutro")))))
  expect_false(identical(k0, k$barra))
  # Los que declara la lámina siguen mandando.
  propios <- c("#101010", "#202020", "#303030", "#404040", "#505050")
  expect_identical(.te_segmentos(.te_env(satisf = sat), c(.te_slots, list(colores = propios)))$barra, sub("#", "", propios))
})

test_that("una escala guardada de lo positivo a lo negativo se da vuelta para el ejemplo", {
  rev_ <- setNames(as.list(rev(.te_rampa)), rev(.te_sat))
  expect_identical(.ttb_colores_informe(5L, .te_sat[c(1, 5)], .te_env(satisf = rev_)), .te_rampa)
})

test_that("si las escalas del informe pintan distinto y ninguna es la del ejemplo, no se elige una", {
  acuerdo <- c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo")
  otra <- setNames(as.list(c("#101010", "#202020", "#303030", "#404040", "#505050")), .te_sat)
  env <- .te_env(ac = setNames(as.list(.te_rampa), acuerdo), sat = otra)
  expect_null(.ttb_colores_informe(5L, c("Nada importante", "Muy importante"), env))
  expect_identical(toupper(.ttb_colores_informe(5L, c("Nada importante", "Muy importante"), .te_env(ac = setNames(as.list(.te_rampa), acuerdo)))), .te_rampa)
})

test_that("la leyenda lleva cada respuesta una vez: número y extremos, o los nombres si el ejemplo ya los trae", {
  expect_identical(.ttb_leyenda(1:5, "Muy insatisfecho", "Muy satisfecho"), c("1  Muy insatisfecho", "2", "3", "4", "5  Muy satisfecho"))
  expect_identical(.ttb_leyenda(.te_sat, "Muy insatisfecho", "Muy satisfecho"), .te_sat)
})
