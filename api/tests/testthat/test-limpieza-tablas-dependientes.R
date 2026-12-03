source("setup-load-all.R")

# ADR 0157, D4: excluir un encuestado en la limpieza excluye sus registros en
# las tablas de sus grupos que se repiten. Antes la promoción de una encuesta
# con tablas se bloqueaba ("excluir casos de la madre exige podar sus filas hijas").

.ltd_fixture <- function() {
  survey <- data.frame(
    type = c("text", "begin_repeat", "text", "end_repeat"),
    name = c("nombre", "rep_items", "item", "rep_items"),
    label = c("Nombre", "Servicio recibido", "Servicio", ""),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  choices <- data.frame(list_name = "yesno", name = c("1", "0"), label = c("Sí", "No"),
                        stringsAsFactors = FALSE, check.names = FALSE)
  parent <- data.frame(`_index` = 1:3, `_id` = c("a", "b", "c"), nombre = c("Ana", "Beto", "Caro"),
                       stringsAsFactors = FALSE, check.names = FALSE)
  # El registro con `_parent_index` 9 no tiene encuesta en el origen.
  child <- data.frame(item = c("x", "y", "z", "w", "h"), `_parent_index` = c(1L, 2L, 2L, 3L, 9L),
                      `_index` = 1:5, stringsAsFactors = FALSE, check.names = FALSE)
  inst_path <- tempfile(fileext = ".xlsx"); data_path <- tempfile(fileext = ".xlsx")
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey"); openxlsx::writeData(wb, "survey", survey)
  openxlsx::addWorksheet(wb, "choices"); openxlsx::writeData(wb, "choices", choices)
  openxlsx::saveWorkbook(wb, inst_path, overwrite = TRUE)
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "datos"); openxlsx::writeData(wb, "datos", parent)
  openxlsx::addWorksheet(wb, "rep_items"); openxlsx::writeData(wb, "rep_items", child)
  openxlsx::saveWorkbook(wb, data_path, overwrite = TRUE)
  sid <- session_create()
  save_upload(sid, "xlsform", "form.xlsx", readBin(inst_path, "raw", file.info(inst_path)$size))
  save_upload(sid, "data", "respuestas.xlsx", readBin(data_path, "raw", file.info(data_path)$size))
  estudio_init_default_base(sid)
  unlink(c(inst_path, data_path), force = TRUE)
  sid
}

.ltd_madre_limpia <- function(sid, quedan) {
  files <- .resolve_base_files(sid, "default")
  d <- .read_data_for_validation(files$data$path, files$data_ext)
  d[as.integer(d[["_index"]]) %in% quedan, , drop = FALSE]
}

.ltd_tabla_vigente <- function(sid) {
  s <- session_get(sid)
  m <- s$files[[s$estudio$bases$rep_items$data_file_id]]
  .read_data_for_validation(m$path, m$ext %||% "xlsx")
}

test_that("excluir un encuestado poda sus registros y conserva los que no tienen encuesta", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  expect_true(plan$ok)
  p <- plan$tablas$rep_items
  expect_identical(p$n_antes, 5L)
  # Sale Beto (2), con sus dos registros; queda el registro sin encuesta (9).
  expect_identical(p$n_despues, 3L)
  expect_identical(p$n_sin_encuesta, 1L)
  expect_setequal(as.integer(p$data[["_parent_index"]]), c(1L, 3L, 9L))
})

test_that("la tabla se promueve con su linaje y revertir la encuesta la devuelve", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  original <- session_get(sid)$estudio$bases$rep_items$data_file_id
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  .limpieza_cascada_promover(sid, "default", plan)
  meta <- session_get(sid)$estudio$bases$rep_items
  expect_true(isTRUE(meta$limpieza$enabled))
  expect_identical(meta$limpieza$cascada_de, "default")
  expect_identical(meta$limpieza$n_sin_encuesta, 1L)
  expect_identical(meta$limpieza$source_data_file_id, original)
  expect_false(identical(meta$data_file_id, original))
  expect_identical(nrow(.ltd_tabla_vigente(sid)), 3L)

  # Re-cierre: parte de la base anterior a la cascada, no poda dos veces.
  plan2 <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 2L, 3L)))
  expect_identical(plan2$tablas$rep_items$n_antes, 5L)
  expect_identical(plan2$tablas$rep_items$n_despues, 5L)

  expect_identical(as.character(.limpieza_cascada_revertir(sid, "default")), "rep_items")
  meta <- session_get(sid)$estudio$bases$rep_items
  expect_identical(meta$data_file_id, original)
  expect_false(isTRUE(meta$limpieza$enabled))
})

test_that("una tabla sin la llave de enlace bloquea la promoción con un motivo que la nombra", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  madre <- .ltd_madre_limpia(sid, c(1L, 3L))
  madre[["_index"]] <- NULL
  plan <- .limpieza_cascada_plan(sid, "default", madre)
  expect_false(plan$ok)
  expect_match(plan$motivo, "rep_items")
  expect_length(plan$tablas, 0L)
})

test_that("una encuesta sin tablas no cambia: plan vacío y nada que promover", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$estudio$bases$rep_items <- NULL
  .session_env[[sid]] <- s
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, 1L))
  expect_true(plan$ok)
  expect_length(plan$tablas, 0L)
})

.ltd_subir_tabla <- function(sid, df, nombre) {
  path <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(df, path)
  meta <- save_upload(sid, "data", paste0(nombre, ".xlsx"), readBin(path, "raw", file.info(path)$size))
  unlink(path)
  meta
}

test_that("la limpieza propia de la tabla se encadena y vuelve al revertir", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  cruda <- s$estudio$bases$rep_items$data_file_id
  # Limpieza propia de la tabla: quitó el registro 4 (encuestado 3).
  propia <- .ltd_subir_tabla(sid, data.frame(item = c("x", "y", "z", "h"), `_parent_index` = c(1L, 2L, 2L, 9L),
                                             `_index` = c(1L, 2L, 3L, 5L), check.names = FALSE), "propia")
  s <- session_get(sid)
  s$estudio$bases$rep_items$data_file_id <- propia$file_id
  s$estudio$bases$rep_items$limpieza <- list(enabled = TRUE, source_data_file_id = cruda,
                                             effective_data_file_id = propia$file_id, n_casos_antes = 5L, n_casos_despues = 4L)
  .session_env[[sid]] <- s

  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  # Parte de la base con la limpieza propia (4 registros), no de la cruda (5).
  expect_identical(plan$tablas$rep_items$n_antes, 4L)
  expect_identical(plan$tablas$rep_items$n_despues, 2L)
  .limpieza_cascada_promover(sid, "default", plan)
  lin <- session_get(sid)$estudio$bases$rep_items$limpieza
  expect_identical(lin$source_data_file_id, propia$file_id)
  expect_identical(lin$limpieza_propia$effective_data_file_id, propia$file_id)

  # Re-cierre: vuelve a partir de la propia.
  plan2 <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 2L, 3L)))
  expect_identical(plan2$tablas$rep_items$n_antes, 4L)

  .limpieza_cascada_revertir(sid, "default")
  meta <- session_get(sid)$estudio$bases$rep_items
  expect_identical(meta$data_file_id, propia$file_id)
  expect_identical(meta$limpieza$effective_data_file_id, propia$file_id)
  expect_true(isTRUE(meta$limpieza$enabled))
  expect_null(meta$limpieza$cascada_de)
})

test_that("un registro sin _parent_index se resuelve por _submission__id contra _id", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  tabla <- .ltd_subir_tabla(sid, data.frame(item = c("x", "y"), `_parent_index` = c(NA, 1L), `_index` = 1:2,
                                            `_submission__id` = c("b", "a"), check.names = FALSE), "tabla_respaldo")
  s <- session_get(sid)
  s$estudio$bases$rep_items$data_file_id <- tabla$file_id
  s$estudio$bases$rep_items$link_key_fallback <- "_submission__id"
  .session_env[[sid]] <- s
  # Sale Beto (_id "b"): su registro sin _parent_index también sale.
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  expect_identical(plan$tablas$rep_items$n_despues, 1L)
  expect_identical(plan$tablas$rep_items$n_sin_encuesta, 0L)
})

test_that("la tabla de un repeat dentro de otro se poda contra su tabla madre ya podada", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  nieta <- .ltd_subir_tabla(sid, data.frame(det = c("p", "q", "r"), `_parent_index` = c(1L, 2L, 4L), `_index` = 1:3,
                                            check.names = FALSE), "nieta")
  s <- session_get(sid)
  s$estudio$bases$rep_det <- list(nombre = "rep_det", data_file_id = nieta$file_id, data_ext = "xlsx",
                                  parent_base = "rep_items", repeat_group = "rep_det",
                                  link_key = "_parent_index", parent_index_key = "_index")
  .session_env[[sid]] <- s
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  expect_true(plan$ok)
  # rep_items conserva sus registros 1, 4 y 5; la nieta pierde el que colgaba del 2.
  expect_setequal(as.integer(plan$tablas$rep_det$data[["_parent_index"]]), c(1L, 4L))
  expect_identical(plan$tablas$rep_det$madre, "rep_items")
})

test_that("si la encuesta de origen no se puede leer, no se poda a ciegas", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  madre <- .ltd_madre_limpia(sid, c(1L, 3L))
  s <- session_get(sid)
  fid <- s$estudio$bases$default$data_file_id
  s$files[[fid]]$path <- file.path(tempdir(), "no-existe.xlsx")
  .session_env[[sid]] <- s
  plan <- .limpieza_cascada_plan(sid, "default", madre)
  expect_false(plan$ok)
  expect_match(plan$motivo, "encuesta de origen")
})

test_that("con todos los encuestados excluidos la tabla queda solo con los registros sin encuesta", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, integer(0)))
  expect_identical(plan$tablas$rep_items$n_despues, 1L)
  expect_identical(as.integer(plan$tablas$rep_items$data[["_parent_index"]]), 9L)
})

test_that("una tabla con la cascada vigente no se cierra por su cuenta", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  expect_silent(.limpieza_cascada_exigir_tabla_libre(sid, "rep_items"))
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  .limpieza_cascada_promover(sid, "default", plan)
  err <- tryCatch(.limpieza_cascada_exigir_tabla_libre(sid, "rep_items"), error = function(e) e)
  expect_s3_class(err, "error")
  expect_match(conditionMessage(err), "revierte la limpieza de la encuesta")
  expect_silent(.limpieza_cascada_exigir_tabla_libre(sid, "default"))
})

test_that("un registro sin llave y sin respaldo se conserva y se cuenta como sin encuesta", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  tabla <- .ltd_subir_tabla(sid, data.frame(item = c("x", "y"), `_parent_index` = c(NA, 2L), `_index` = 1:2,
                                            check.names = FALSE), "tabla_sin_llave")
  s <- session_get(sid)
  s$estudio$bases$rep_items$data_file_id <- tabla$file_id
  .session_env[[sid]] <- s
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  expect_identical(plan$tablas$rep_items$n_despues, 1L)
  expect_identical(plan$tablas$rep_items$n_sin_encuesta, 1L)
})

test_that("una tabla vacía se promueve vacía", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  tabla <- .ltd_subir_tabla(sid, data.frame(item = character(0), `_parent_index` = integer(0), `_index` = integer(0),
                                            check.names = FALSE), "tabla_vacia")
  s <- session_get(sid)
  s$estudio$bases$rep_items$data_file_id <- tabla$file_id
  .session_env[[sid]] <- s
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  expect_true(plan$ok)
  expect_identical(plan$tablas$rep_items$n_antes, 0L)
  expect_identical(plan$tablas$rep_items$n_despues, 0L)
})

test_that("el cierre resume la cascada: registros que salen de cada tabla y registros sin encuesta", {
  sid <- .ltd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  plan <- .limpieza_cascada_plan(sid, "default", .ltd_madre_limpia(sid, c(1L, 3L)))
  linajes <- .limpieza_cascada_promover(sid, "default", plan)
  r <- .limpieza_cascada_resumen(sid, linajes)
  expect_length(r, 1L)
  expect_identical(r[[1]]$tabla, "rep_items")
  expect_identical(r[[1]]$n_antes, 5L)
  expect_identical(r[[1]]$n_despues, 3L)
  expect_identical(r[[1]]$n_quitados, 2L)
  expect_identical(r[[1]]$n_sin_encuesta, 1L)
  # El nombre es el rótulo del grupo en el formulario, no el identificador de la tabla.
  expect_identical(r[[1]]$nombre, "Servicio recibido")
  expect_identical(.limpieza_cascada_resumen(sid, list()), list())
})
