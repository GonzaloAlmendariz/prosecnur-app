# Tramos de edad, tiempo o cantidad: un solo tono, sin los colores de una escala de opinión. Los mismos casos que
# `frontend/src/features/dashboard/tablero/modelo/listaDeTramos.test.ts`.

test_that("los tramos se reconocen y una escala de opinión no se confunde con ellos", {
  tramos <- list(
    c("18 a 29 años", "30 a 44 años", "45 a 59 años", "60 años o más"),
    c("18-24", "25-34", "35 a más"),
    c("Menos de 5 minutos", "De 5 a 14 minutos", "15 minutos o más"),
    c("Menos de un año", "1 a 3 años", "Más de 3 años"),
    c("Hasta S/ 1,025", "De S/ 1,026 a S/ 2,500", "Más de S/ 2,500")
  )
  otras <- list(
    c("Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho"),
    c("1 Muy insatisfecho", "2", "3", "4", "5 Muy satisfecho"),
    c("1", "2", "3", "4", "5"),
    c("Lima", "Junín", "Cusco"),
    c("Nada de acuerdo", "Algo de acuerdo", "Muy de acuerdo"),
    c("Ciclo 1", "Ciclo 2", "Ciclo 3"),
    c("Mejor", "Más o menos", "Peor")
  )
  for (l in tramos) expect_true(.es_lista_de_tramos(l), info = l[1])
  for (l in otras) expect_false(.es_lista_de_tramos(l), info = l[1])
})

test_that("sin paleta propia, los tramos van de claro a oscuro y una escala conserva la suya", {
  edad <- c("18 a 29 años", "30 a 44 años", "45 a 59 años", "60 años o más", "No sabe")
  likert <- toupper(.std_paleta("likert")[1:4])
  for (pal in list(.graficos_mk_palette(edad), .reporte_plan_pulso_palette_for_levels(edad))) {
    expect_identical(names(pal), edad)
    expect_false(any(toupper(pal[1:4]) %in% likert))
    luz <- colSums(grDevices::col2rgb(pal[1:4]))
    expect_true(all(diff(luz) < 0))
  }
  satisf <- c("Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho")
  expect_identical(toupper(unname(.graficos_mk_palette(satisf))), likert)
})
