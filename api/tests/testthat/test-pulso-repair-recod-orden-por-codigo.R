# Regresión: al reabrir un proyecto codificado, la lista `<parent>_recod` sale
# en el orden de sus códigos, igual que la escribe la codificación.
#
# `.add_recoded_q()` ordena el catálogo por su código cuando todos son
# numéricos (`.codificacion_orden_catalogo()`), así que "Otro" (77) cierra la
# lista. `.pulso_repair_parent_recod_xlsform()` la rearmaba al abrir el `.pulso`
# copiando la lista madre (1, 2, 3, 77) y anexando las categorías nuevas detrás,
# y sólo mandaba al final los códigos de 80 a 99. Medido en Ser Adolescente V4:
# `p6_recod` quedaba 1, 2, 3, 77, 4, 5, 6 en el libro de códigos y en el SAV.

.escribir_instrumento_p6 <- function(path) {
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", data.frame(
    type = c("select_one lst_p6", "text", "select_one lst_p6_recod"),
    name = c("p6", "p6_1", "p6_recod"),
    label = c("¿Por qué migraste?", "Otro motivo", "¿Por qué migraste?"),
    stringsAsFactors = FALSE
  ))
  openxlsx::addWorksheet(wb, "choices")
  openxlsx::writeData(wb, "choices", data.frame(
    list_name = c(rep("lst_p6", 4), rep("lst_p6_recod", 7)),
    name = c("1", "2", "3", "77", "1", "2", "3", "4", "5", "6", "77"),
    label = c("Estudios escolares", "Estudios superiores", "Trabajar", "Otro",
              "Estudios escolares", "Estudios superiores", "Trabajar",
              "Condición socioeconómica", "Proyecto de vida", "Motivos familiares", "Otro"),
    stringsAsFactors = FALSE
  ))
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
}

.reparaciones_p6 <- function() {
  list(list(
    parent = "p6", text_col = "p6_1",
    groups = list(
      list(codigo = "1", etiqueta = "Estudios escolares", origen = "existente"),
      list(codigo = "2", etiqueta = "Estudios superiores", origen = "existente"),
      list(codigo = "3", etiqueta = "Trabajar", origen = "existente"),
      list(codigo = "4", etiqueta = "Condición socioeconómica", origen = "nuevo"),
      list(codigo = "5", etiqueta = "Proyecto de vida", origen = "nuevo"),
      list(codigo = "6", etiqueta = "Motivos familiares", origen = "nuevo"),
      list(codigo = "77", etiqueta = "Otro", origen = "existente")
    )
  ))
}

test_that("reabrir el proyecto deja Otro (77) al final de la lista recodificada", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")

  td <- tempfile("pulso_orden_"); dir.create(td)
  path <- file.path(td, "instrumento.xlsx")
  .escribir_instrumento_p6(path)

  prosecnurapp:::.pulso_repair_parent_recod_xlsform(path, .reparaciones_p6())
  ch <- readxl::read_excel(path, sheet = "choices")
  expect_equal(as.character(ch$name[ch$list_name == "lst_p6_recod"]),
               c("1", "2", "3", "4", "5", "6", "77"))
  # La lista madre no se toca: es el instrumento que se aplicó.
  expect_equal(as.character(ch$name[ch$list_name == "lst_p6"]), c("1", "2", "3", "77"))

  # Reabrir otra vez no mueve nada.
  prosecnurapp:::.pulso_repair_parent_recod_xlsform(path, .reparaciones_p6())
  ch2 <- readxl::read_excel(path, sheet = "choices")
  expect_equal(as.character(ch2$name[ch2$list_name == "lst_p6_recod"]),
               c("1", "2", "3", "4", "5", "6", "77"))
})
