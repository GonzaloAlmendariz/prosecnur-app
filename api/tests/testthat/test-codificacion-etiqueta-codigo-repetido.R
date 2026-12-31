# El texto "Otro" de una opción única, codificado en una variable aparte, puede
# usar los mismos números que la pregunta con otro significado. El instrumento
# les ponía la etiqueta de la pregunta. Los datos de este archivo son inventados.

source("setup-load-all.R")

.ecr_grupo <- function(codigo, etiqueta, respuestas = character(0), origen = "nuevo") {
  list(codigo = codigo, etiqueta = etiqueta, origen = origen, respuestas = as.list(respuestas))
}

# Aplica la codificación de "turno" y devuelve la base y las etiquetas de `turno_otro_recod`.
.ecr_aplicar <- function(grupos) {
  td <- tempfile("codif-repetido-")
  dir.create(td)
  inst_path <- file.path(td, "inst.xlsx")
  data_path <- file.path(td, "data.xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = c("select_one l1", "text"), name = c("turno", "turno_otro"),
                        label = c("Turno", "Otro turno")),
    choices = data.frame(list_name = "l1", name = c("1", "2", "77"), label = c("Mañana", "Tarde", "Otro"))
  ), inst_path)
  openxlsx::write.xlsx(data.frame(
    `_uuid` = sprintf("u%d", 1:4), turno = c("77", "1", "77", "77"),
    turno_otro = c("noche", NA, "madrugada", "en la tarde"), check.names = FALSE
  ), data_path)
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  save_upload(sid, "xlsform", "inst.xlsx", readBin(inst_path, "raw", n = file.info(inst_path)$size))
  save_upload(sid, "data", "data.xlsx", readBin(data_path, "raw", n = file.info(data_path)$size))
  codif_set(sid, "familias_draft", list(source = "test", rows = list(
    list(use = TRUE, q_order = 1L, tipo = "select_one", modo_so = "hijo", modo_so_explicit = TRUE,
         parent = "turno", parent_label = "Turno", list_norm = "l1", parent_col = "turno",
         other_dummy_col = "", text_col = "turno_otro")
  )))
  codif_set(sid, "grupos_recod", list(turno = grupos))
  salida <- suppressMessages(do.call(.codif_apply_job_runner, .codif_preparar_aplicar(sid)$args))
  opciones <- readxl::read_excel(salida$inst_out, sheet = "choices", col_types = "text")
  opciones <- opciones[opciones$list_name == "lst_turno_otro_recod", ]
  list(
    recod = readxl::read_excel(salida$data_out, col_types = "text")$turno_otro_recod,
    etiquetas = stats::setNames(opciones$label, opciones$name)
  )
}

test_that("un código nuevo que repite uno de la pregunta conserva su etiqueta", {
  out <- .ecr_aplicar(list(.ecr_grupo("1", "Noche", "noche"), .ecr_grupo("2", "Madrugada", "madrugada")))
  expect_identical(out$recod[c(1, 3)], c("1", "2"))
  expect_identical(out$etiquetas, c("1" = "Noche", "2" = "Madrugada"))
})

test_that("una respuesta asignada a una opción de la pregunta toma la etiqueta de la opción", {
  # El grupo nuevo va antes en la lista y repite el código de la opción.
  out <- .ecr_aplicar(list(
    .ecr_grupo("2", "Noche", "noche"),
    .ecr_grupo("1", "Mañana", origen = "existente"),
    .ecr_grupo("2", "Tarde", "en la tarde", origen = "existente")
  ))
  noche <- out$recod[1]
  expect_false(noche %in% c("1", "2"))
  expect_identical(out$recod[4], "2")
  expect_identical(unname(out$etiquetas[c("2", noche)]), c("Tarde", "Noche"))
})
