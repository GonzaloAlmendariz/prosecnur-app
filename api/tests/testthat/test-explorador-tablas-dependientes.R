source("setup-load-all.R")

# ADR 0157: con la encuesta elegida, Explorar lista las preguntas de sus grupos que se repiten y las lee en su tabla.

.etd_fixture <- function(servicios = c("acnur", "acnur", "otra", "acnur", "otra", "acnur")) {
  testthat::skip_if_not_installed("openxlsx")
  survey <- data.frame(type = c("select_one sx", "begin_repeat", "select_one yesno", "end_repeat"),
                       name = c("sexo", "rep_items", "ok", "rep_items"), label = c("Sexo", "Servicio recibido", "¿Le sirvió?", ""),
                       stringsAsFactors = FALSE)
  choices <- data.frame(list_name = c("yesno", "yesno", "sx", "sx"), name = c("1", "0", "1", "2"),
                        label = c("Sí", "No", "Hombre", "Mujer"), stringsAsFactors = FALSE)
  madre <- data.frame(`_index` = 1:4, `_id` = letters[1:4], sexo = c("1", "2", "1", "2"), check.names = FALSE, stringsAsFactors = FALSE)
  hija <- data.frame(ok = c("1", "0", "1", "1", "0", "1"), current_code = servicios, `_parent_index` = c(1L, 1L, 2L, 3L, 4L, 4L),
                     `_index` = 1:6, check.names = FALSE, stringsAsFactors = FALSE)
  inst <- tempfile(fileext = ".xlsx"); datos <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(survey = survey, choices = choices), inst)
  openxlsx::write.xlsx(list(datos = madre, rep_items = hija), datos)
  sid <- session_create()
  save_upload(sid, "xlsform", "form.xlsx", readBin(inst, "raw", file.info(inst)$size))
  save_upload(sid, "data", "respuestas.xlsx", readBin(datos, "raw", file.info(datos)$size))
  estudio_init_default_base(sid)
  sid
}

test_that("una pregunta del grupo pedida desde la encuesta se lee en su tabla", {
  sid <- .etd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  expect_identical(explorar_base_de_variables(sid, "default", "ok"), "rep_items")
  expect_identical(explorar_base_de_variables(sid, "default", "sexo"), "default")
  # Un cruce con una pregunta del grupo también se lee en la tabla.
  expect_identical(explorar_base_de_variables(sid, "default", c("sexo", "ok")), "rep_items")
  # Con la tabla elegida (o sin tablas) no cambia nada.
  expect_identical(explorar_base_de_variables(sid, "rep_items", "ok"), "rep_items")
  resolved <- .resolve_explorar_data(sid, explorar_base_de_variables(sid, "default", "ok"), "raw")
  expect_identical(nrow(resolved$data), 6L)
})

test_that("el inventario de la encuesta suma las preguntas del grupo, marcadas, y el corte por servicio de su tabla", {
  sid <- .etd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  resolved <- .resolve_explorar_data(sid, "default", "raw")
  inv <- .explorar_inventario(data = resolved$data, instrumento = resolved$instrumento)
  payload <- explorar_inventario_con_tablas(sid, "default", list(ok = TRUE, n_variables = inv$n_variables, secciones = inv$secciones))
  vars <- unlist(lapply(payload$secciones, function(s) s$variables), recursive = FALSE)
  nombres <- vapply(vars, function(v) as.character(v$name), "")
  expect_identical(sum(nombres == "ok"), 1L)
  expect_identical(vars[[which(nombres == "ok")]]$tabla, "rep_items")
  expect_true("sexo" %in% nombres)
  expect_null(vars[[which(nombres == "sexo")]]$tabla)
  expect_identical(payload$repeat_context$tabla, "rep_items")
  expect_identical(payload$n_variables, length(vars))
})

test_that("un cruce entre una pregunta de la encuesta y una del grupo se rechaza con su causa", {
  sid <- .etd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  datos <- .resolve_explorar_data(sid, explorar_base_de_variables(sid, "default", c("sexo", "ok")), "raw")$data
  err <- tryCatch(explorar_exigir_mismo_nivel(sid, "default", c("sexo", "ok"), datos), error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_match(conditionMessage(err), "sexo", fixed = TRUE)
  expect_match(conditionMessage(err), "registro de un grupo que se repite", fixed = TRUE)
  # Dos preguntas de la encuesta, o la tabla con la variable copiada, pasan.
  expect_true(explorar_exigir_mismo_nivel(sid, "default", c("sexo", "sexo2"), datos))
  expect_true(explorar_exigir_mismo_nivel(sid, "default", c("ok", "current_code"), datos))
})
