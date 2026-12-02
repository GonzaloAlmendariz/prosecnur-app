# Columna de "Otro" en select_multiple cuando el código de la opción es
# `other` y el texto se llama `<padre>_other` (convención de Kobo).
#
# Después de `normalize_data_for_xlsform()` las dummies `<padre>/<codigo>` ya
# no existen: la selección vive como token en la columna madre. Las candidatas
# `<padre>_<codigo>` y `<padre>.<codigo>` existen para bases exportadas con
# otro separador, pero con el código `other` la candidata `<padre>_other`
# coincide con la columna de TEXTO. En ACNUR PDM Espacios de Protección eso
# hizo que Codificación mostrara "0 marcados con Otro" cuando eran 56, que cada
# texto apareciera como "ya marcó other", y que al aplicar se perdiera el Otro
# de quien lo marcó sin escribir texto (servicios, casos 139014665 y 139590201).

.inst_sm_other <- function() {
  list(
    survey = data.frame(
      name = c("p", "p_other"),
      type = c("select_multiple lst_p", "text"),
      stringsAsFactors = FALSE
    ),
    choices = data.frame(
      list_name = "lst_p",
      list_norm = "lst_p",
      name = c("a", "b", "other"),
      label = c("Opción A", "Opción B", "Otro"),
      stringsAsFactors = FALSE
    )
  )
}

.data_sm_other <- function() {
  data.frame(
    `_uuid` = c("u1", "u2", "u3", "u4", "u5"),
    p = c("a other", "other", "a", "other", "b other"),
    p_other = c("texto uno", NA, NA, "texto dos", NA),
    stringsAsFactors = FALSE, check.names = FALSE
  )
}

test_that("la columna de texto <padre>_other no se toma como dummy de la opción other", {
  ops <- prosecnurapp:::.opciones_sm("p", "lst_p", .inst_sm_other(), .data_sm_other())
  otro <- Filter(function(o) identical(o$codigo, "other"), ops)[[1]]
  expect_true(isTRUE(otro$es_otros_sugerido))
  expect_equal(otro$col_dummy, "p/other")
  expect_true(isTRUE(otro$existe_en_data))
})

test_that("una dummy real <padre>_<codigo> con 0/1 se sigue reconociendo", {
  # Control: el arreglo no puede dejar de leer bases exportadas con `_`.
  data_df <- data.frame(
    p = c("a", "b"), p_a = c(1L, 0L), p_b = c("0", "1"),
    stringsAsFactors = FALSE
  )
  expect_equal(prosecnurapp:::.codif_sm_dummy_col("p", "a", data_df), "p_a")
  expect_equal(prosecnurapp:::.codif_sm_dummy_col("p", "b", data_df), "p_b")
  # "S"/"N" también es dummy: `.norm01` la lee como 1/0 al aplicar.
  data_sn <- data.frame(`p/a` = c("S", "N"), check.names = FALSE, stringsAsFactors = FALSE)
  expect_equal(prosecnurapp:::.codif_sm_dummy_col("p", "a", data_sn), "p/a")
  # Texto libre bajo el mismo patrón: no es dummy.
  expect_true(is.na(prosecnurapp:::.codif_sm_dummy_col("p", "other", .data_sm_other())))
})

test_that("una columna de Otro guardada como el texto se lee como <padre>/other", {
  # Configuraciones ya guardadas en un .pulso traen `p_other`; hay que leerlas
  # bien sin pedirle al analista que vuelva a emparejar.
  data_df <- .data_sm_other()
  expect_equal(prosecnurapp:::.codif_sm_codigo_de_dummy("p_other", "p"), "other")
  expect_equal(prosecnurapp:::.codif_sm_codigo_de_dummy("p/no_sabe", "p"), "no_sabe")
  expect_equal(prosecnurapp:::.codif_sm_dummy_efectiva("p_other", "p", data_df), "p/other")
  expect_equal(prosecnurapp:::.codif_sm_dummy_efectiva("p/other", "p", data_df), "p/other")
})

test_that("el contador de Otro cuenta las marcas aunque la columna guardada sea el texto", {
  data_df <- .data_sm_other()
  st <- prosecnurapp:::.codif_sm_otros_stats("p_other", "p", data_df)
  expect_equal(st$n_otros_marcados, 4L)
  expect_equal(st$dummy_col, "p/other")
})

test_that("aplicar conserva el Otro de quien lo marcó sin escribir texto", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")

  td <- tempfile("codif_sm_other_")
  dir.create(td)
  inst_path <- file.path(td, "instrumento.xlsx")
  data_path <- file.path(td, "data.xlsx")
  tpl_path <- file.path(td, "plantilla.xlsx")
  fam_path <- file.path(td, "familias.xlsx")

  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", data.frame(
    type = c("select_multiple lst_p", "text"),
    name = c("p", "p_other"),
    label = c("SM", "Otro, especifique"),
    stringsAsFactors = FALSE
  ))
  openxlsx::addWorksheet(wb, "choices")
  openxlsx::writeData(wb, "choices", data.frame(
    list_name = "lst_p",
    name = c("a", "b", "other"),
    label = c("Opción A", "Opción B", "Otro"),
    stringsAsFactors = FALSE
  ))
  openxlsx::saveWorkbook(wb, inst_path, overwrite = TRUE)

  dd <- .data_sm_other()
  dd$`_index` <- seq_len(nrow(dd))
  openxlsx::write.xlsx(dd, data_path, overwrite = TRUE)

  # u1 escribió "texto uno" y se recodificó a la opción A (ya la tenía);
  # u4 escribió "texto dos" y se recodificó a un código nuevo `c`.
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "p")
  openxlsx::writeData(wb, "p", data.frame(
    `_index` = c("Indice", "1", "2", "3", "4", "5"),
    `p/a_recod` = c("Opción A", "1", "", "", "", ""),
    `p/other_recod` = c("Otro", "0", "", "", "0", ""),
    `p/c_recod` = c("Nueva C", "", "", "", "1", ""),
    check.names = FALSE
  ))
  openxlsx::saveWorkbook(wb, tpl_path, overwrite = TRUE)

  openxlsx::write.xlsx(
    data.frame(parent = "p", text_col = "p_other", stringsAsFactors = FALSE),
    fam_path, overwrite = TRUE
  )

  out <- ppra_adaptar_data(
    path_instrumento = inst_path,
    path_datos = data_path,
    path_plantilla = tpl_path,
    sm_vars = "p",
    path_familias = fam_path
  )

  expect_equal(
    as.character(out$p_recod),
    c("a", "other", "a", "c", "b other")
  )
})
