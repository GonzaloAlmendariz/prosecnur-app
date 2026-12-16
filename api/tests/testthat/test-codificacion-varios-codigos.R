# Una abierta con varios códigos por respuesta ("Múltiple" en la cabecera de Codificar)
# sale como selección múltiple: columna 0/1 por código en la plantilla, `<texto>_recod`
# con los códigos separados por espacio y `select_multiple` en el instrumento.

g <- function(codigo, etiqueta, respuestas) {
  list(codigo = codigo, etiqueta = etiqueta, respuestas = as.list(respuestas), origen = "nuevo")
}

test_that("una abierta sale múltiple si se pidió, si trae casos de la matriz o si un texto está en dos códigos", {
  uno_cada_uno <- list(g("1", "Tecnología", "mas tecnologia"), g("2", "Prácticas", "solo practicas"))
  expect_false(.codif_texto_sale_multiple(uno_cada_uno, forzado = FALSE))
  expect_true(.codif_texto_sale_multiple(uno_cada_uno, forzado = TRUE))
  # El mismo texto en dos códigos, escrito distinto: se compara normalizado, como en el puente.
  dos <- list(g("1", "Tecnología", "Más tecnología y prácticas"), g("2", "Prácticas", "mas tecnologia y  practicas"))
  expect_true(.codif_texto_sale_multiple(dos))
  matriz <- uno_cada_uno
  matriz[[1]]$matrix_cases <- list(list(id_caso = "c1", respuesta = "mas tecnologia"))
  expect_true(.codif_texto_sale_multiple(matriz))
  expect_false(.codif_texto_sale_multiple(list()))
})

test_that("la elección se guarda por pregunta y solo vale para abiertas", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  codif_set(sid, "familias_draft", list(rows = list(
    list(parent = "p35", tipo = "text", text_col = ""),
    list(parent = "p3", tipo = "select_one", modo_so = "padre", text_col = "p3_otro")
  )))

  expect_false(codificacion_varios_codigos_activo(sid, "p35"))
  res <- codificacion_varios_codigos_guardar(sid, "p35", TRUE)
  expect_true(res$varios_codigos)
  expect_true(codificacion_varios_codigos_activo(sid, "p35"))
  codificacion_varios_codigos_guardar(sid, "p35", FALSE)
  expect_false(codificacion_varios_codigos_activo(sid, "p35"))
  expect_null(codif_get(sid, "varios_codigos")$p35)

  err <- tryCatch(codificacion_varios_codigos_guardar(sid, "p3", TRUE), error = identity)
  expect_match(paste(unlist(err), collapse = " "), "E_VARIOS_CODIGOS_SOLO_ABIERTAS")
  err <- tryCatch(codificacion_varios_codigos_guardar(sid, "no_existe", TRUE), error = identity)
  expect_match(paste(unlist(err), collapse = " "), "E_NO_PARENT_ROW")
})

test_that("con Múltiple, un texto en dos códigos llega a la base adaptada y al instrumento como selección múltiple", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")

  td <- tempfile("codif_varios_codigos_")
  dir.create(td)
  inst_path <- file.path(td, "instrumento.xlsx")
  data_path <- file.path(td, "data.xlsx")
  tpl_path <- file.path(td, "plantilla.xlsx")
  inst_out <- file.path(td, "instrumento_adaptado.xlsx")

  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", data.frame(type = "text", name = "p35", label = "Recomendaciones"))
  openxlsx::addWorksheet(wb, "choices")
  openxlsx::writeData(wb, "choices", data.frame(list_name = character(0), name = character(0), label = character(0)))
  openxlsx::addWorksheet(wb, "settings")
  openxlsx::writeData(wb, "settings", data.frame(form_title = "Prueba", form_id = "prueba", version = "1"))
  openxlsx::saveWorkbook(wb, inst_path, overwrite = TRUE)

  data_df <- data.frame(
    response_id = c("c1", "c2", "c3"),
    p35 = c("tecnologia y practica", "solo practica", "sin clasificar"),
    stringsAsFactors = FALSE
  )
  openxlsx::write.xlsx(data_df, data_path, overwrite = TRUE)

  # La plantilla tal como la arma Codificación para una abierta: una sola columna `_recod`.
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "p35")
  openxlsx::writeData(wb, "p35", data.frame(
    `_uuid` = c("ID", "c1", "c2", "c3"),
    p35 = c("Texto", data_df$p35),
    p35_recod = c("Recod", "", "", ""),
    check.names = FALSE
  ))
  # Lo que guarda la mesa con "Múltiple": el mismo texto en los dos códigos, sin casos de la matriz.
  grupos <- list(
    g("1", "Tecnología aplicada", "tecnologia y practica"),
    g("2", "Prácticas profesionales", c("tecnologia y practica", "solo practica"))
  )
  expect_true(.codif_texto_sale_multiple(grupos, forzado = TRUE))
  expect_true(.patch_text_matrix_sm_sheet(wb, "p35", "p35", "p35", grupos, data_df))
  openxlsx::saveWorkbook(wb, tpl_path, overwrite = TRUE)

  out <- ppra_adaptar_data(
    path_instrumento = inst_path,
    path_datos = data_path,
    path_plantilla = tpl_path,
    text_vars = "p35"
  )
  expect_equal(as.character(out$p35_recod), c("1 2", "2", NA_character_))
  expect_equal(as.integer(out[["p35_recod.1"]]), c(1L, 0L, 0L))
  expect_equal(as.integer(out[["p35_recod.2"]]), c(1L, 1L, 0L))

  ppra_adaptar_instrumento(
    path_instrumento_in = inst_path,
    path_data_adaptada = out,
    path_instrumento_out = inst_out,
    path_plantilla = tpl_path,
    text_vars = "p35"
  )
  survey <- readxl::read_excel(inst_out, sheet = "survey")
  choices <- readxl::read_excel(inst_out, sheet = "choices")
  expect_equal(survey$type[survey$name == "p35_recod"], "select_multiple lst_p35_recod")
  expect_equal(
    choices$label[choices$list_name == "lst_p35_recod"],
    c("Tecnología aplicada", "Prácticas profesionales")
  )
})

test_that("al combinar una configuración que no trae la elección, se conserva Múltiple", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  codif_set(sid, "varios_codigos", list(p35 = TRUE), source = "base1")
  local_mocked_bindings(
    .codif_config_map_row_to_target = function(row, ...) list(parent = "p35", tipo = "text"),
    .codif_config_tag_matrix_groups = function(groups, ...) groups,
    .codif_config_existing_groups_for_target = function(...) list(),
    .codif_config_upsert_row = function(...) invisible(NULL)
  )
  item <- list(target = list(base_id = "base1", name = "p35", label = "Recomendaciones"))
  exportado <- list(name = "p35", configuration = list(grupos = list(), varios_codigos = FALSE))
  .codif_config_apply_one(sid, exportado, item, list(strategy = "merge_missing"))
  expect_true(isTRUE(codif_get(sid, "varios_codigos", source = "base1")$p35))
  .codif_config_apply_one(sid, exportado, item, list(strategy = "replace"))
  expect_null(codif_get(sid, "varios_codigos", source = "base1")$p35)
})
