test_that("los rótulos de barras no bajan de 12 pt: antes la columna se ensancha hasta la mitad del ancho útil", {
  rot <- c("Vida universitaria (actividades en el campus)", "Eventos (coloquios, seminarios, congresos)", "Temas de actualidad",
           "Gestión institucional (actividades interinstitucionales, autoridades, etc.)", "Bienestar", "Investigación y formación",
           "Orgullo de pertenecer a la universidad", "Información sobre gobernanza (decisiones de la gestión central)", "Identidad", "Otros")
  r <- .lam_barras_ancho_rotulos(rot, 11.5, 14, 0.42)
  expect_gte(r$size, 12)
  expect_lte(r$wlab, 0.5 * 11.5 + 0.01)
})
