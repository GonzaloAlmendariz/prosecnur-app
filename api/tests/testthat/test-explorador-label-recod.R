# Explorar rotula una recodificada con el enunciado de su original y "(Recodificada)", como Frecuencias y Cruces
# (validación de flujos, 2026-12-10: "Edad (años)" salía dos veces en la lista).

test_that("la recodificada con el mismo enunciado que su original lleva el sufijo", {
  inst <- list(survey = data.frame(name = c("edad", "edad_recod", "otra_recod"),
                                   label = c("Edad (años)", "Edad (años)", "Grupo propio"),
                                   type = c("integer", "select_one r", "select_one r"),
                                   stringsAsFactors = FALSE))
  expect_identical(.explorar_label_var("edad", inst), "Edad (años)")
  expect_identical(.explorar_label_var("edad_recod", inst), "Edad (años) (Recodificada)")
  expect_identical(.explorar_label_var("otra_recod", inst), "Grupo propio")
})
