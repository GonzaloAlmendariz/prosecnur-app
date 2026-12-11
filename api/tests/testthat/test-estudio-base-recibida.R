# D1 (2026-12-10): después de codificar, Carga muestra la base recibida y Formularios el formulario
# publicado; lo codificado se ve solo en Codificación y en la Entrega.

escribir_form <- function(path, n = 2L) {
  survey <- data.frame(type = rep("text", n), name = paste0("p", seq_len(n)), label = paste("Pregunta", seq_len(n)))
  choices <- data.frame(list_name = "si_no", name = c("1", "2"), label = c("Sí", "No"))
  settings <- data.frame(form_title = "Cuestionario", form_id = "cuestionario")
  openxlsx::write.xlsx(list(survey = survey, choices = choices, settings = settings), path)
  path
}

sesion_codificada <- function() {
  recibido <- escribir_form(tempfile(fileext = ".xlsx"), 2L)
  adaptado <- escribir_form(tempfile(fileext = ".xlsx"), 3L)
  list(
    estudio = list(bases = list(`Base 1` = list(
      xlsform_file_id = "x_adapt", original_xlsform_file_id = "x_rec",
      data_file_id = "d_adapt", original_data_file_id = "d_rec",
      data_ext = "xlsx", original_data_ext = "csv"
    ))),
    files = list(
      x_rec = list(file_id = "x_rec", kind = "xlsform", original_name = "cuestionario.xlsx", path = recibido),
      x_adapt = list(file_id = "x_adapt", kind = "instrumento_adaptado", original_name = "cuestionario_codificado.xlsx", path = adaptado),
      d_rec = list(file_id = "d_rec", kind = "data", ext = "csv", original_name = "respuestas.csv"),
      d_adapt = list(file_id = "d_adapt", kind = "data_adaptada", ext = "xlsx", original_name = "respuestas_codificadas.xlsx")
    ),
    rp_inst_sources = list(`Base 1` = list(survey = data.frame(type = "text", name = "p1"), choices = data.frame()))
  )
}

test_that("lo recibido de una base codificada es el par original, con su extensión", {
  s <- sesion_codificada()
  base <- s$estudio$bases$`Base 1`
  expect_equal(estudio_base_recibida(s, base, "xlsform")$file_id, "x_rec")
  expect_equal(estudio_base_recibida(s, base, "data")$file_id, "d_rec")
  expect_equal(.estudio_base_recibida_fid(s, base, "data"), "d_rec")
  expect_equal(estudio_base_recibida_ext(base, s$files$d_rec), "csv")
})

test_that("sin codificar, lo recibido es el archivo vigente", {
  s <- sesion_codificada()
  base <- list(xlsform_file_id = "x_rec", data_file_id = "d_rec", data_ext = "csv")
  expect_equal(.estudio_base_recibida_fid(s, base, "xlsform"), "x_rec")
  expect_equal(estudio_base_recibida_ext(base, s$files$d_rec), "csv")
})

test_that("Formularios y el Home abren y cuentan el formulario publicado, no el codificado", {
  s <- sesion_codificada()
  inst <- .xlsform_instrumento_del_estudio(s)
  expect_equal(inst$file_id, "x_rec")
  expect_equal(inst$nombre, "cuestionario.xlsx")
  expect_equal(inst$n_questions, 2L)
  expect_equal(.overview_instrumento_conteos(.overview_instrumento_vinculado(s))$questions_count, 2L)
})

test_that("Carga nombra los archivos recibidos de una base codificada", {
  s <- sesion_codificada()
  meta <- c(list(nombre = "Base 1"), s$estudio$bases$`Base 1`)
  expect_equal(.estudio_file_payload(s, .estudio_base_recibida_fid(s, meta, "xlsform"))$filename, "cuestionario.xlsx")
  expect_equal(.estudio_file_payload(s, .estudio_base_recibida_fid(s, meta, "data"))$filename, "respuestas.csv")
})

test_that("la base codificada se compara con su revisión por el formulario recibido", {
  s <- sesion_codificada()
  h_base <- .instrument_revision_base_hash(s, s$estudio$bases$`Base 1`)
  h_rec <- .instrument_revision_base_hash(s, list(xlsform_file_id = "x_rec"))
  expect_true(h_base$ok)
  expect_identical(h_base$hash, h_rec$hash)
})

test_that("si se depuró antes de codificar, lo recibido es el origen de la depuración", {
  s <- sesion_codificada()
  s$files$d_raw <- list(file_id = "d_raw", kind = "data", ext = "xlsx", original_name = "respuestas_campo.xlsx")
  s$files$d_rec$kind <- "validacion_limpieza_base_limpia"
  base <- s$estudio$bases$`Base 1`
  base$limpieza <- list(enabled = TRUE, source_data_file_id = "d_raw", effective_data_file_id = "d_rec")
  dat <- estudio_base_recibida(s, base, "data")
  expect_equal(dat$file_id, "d_raw")
  expect_equal(estudio_base_recibida_ext(base, dat), "xlsx")
  base$limpieza$enabled <- FALSE
  expect_equal(estudio_base_recibida(s, base, "data")$file_id, "d_rec")
})
