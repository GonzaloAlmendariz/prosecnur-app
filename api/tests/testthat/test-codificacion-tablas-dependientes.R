source("setup-load-all.R")

# ADR 0157, fase 3: las preguntas de un repeat se codifican desde su encuesta.
# Antes, la base principal listaba `motivo` sin respuestas y sugerir devolvía
# E_CODIF_SUGERIR_VARIABLE_NO_EXISTE; había que cambiar de base para verlas.

.ctd_fixture <- function() {
  survey <- data.frame(
    type = c("begin_group", "text", "end_group", "begin_group", "begin_repeat", "text", "text", "end_repeat", "end_group"),
    name = c("g_datos", "nombre", "g_datos", "g_servicios", "rep_items", "item", "motivo", "rep_items", "g_servicios"),
    label = c("Datos", "Nombre", "", "Servicios", "Servicio recibido", "Servicio", "Motivo", "", ""),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  choices <- data.frame(list_name = "yesno", name = c("1", "0"), label = c("Sí", "No"),
                        stringsAsFactors = FALSE, check.names = FALSE)
  parent <- data.frame(`_index` = 1:2, `_id` = c("a", "b"), nombre = c("Ana", "Beto"),
                       stringsAsFactors = FALSE, check.names = FALSE)
  child <- data.frame(item = c("legal", "salud", "legal"),
                      motivo = c("me atendieron bien", "demoraron mucho", "me atendieron bien"),
                      `_parent_index` = c(1L, 2L, 2L), `_index` = 1:3,
                      stringsAsFactors = FALSE, check.names = FALSE)
  inst_path <- tempfile(fileext = ".xlsx")
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey"); openxlsx::writeData(wb, "survey", survey)
  openxlsx::addWorksheet(wb, "choices"); openxlsx::writeData(wb, "choices", choices)
  openxlsx::saveWorkbook(wb, inst_path, overwrite = TRUE)
  data_path <- tempfile(fileext = ".xlsx")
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

.ctd_app <- function() {
  pr <- plumber::pr() |> plumber::pr_set_serializer(.api_serializer()) |> .api_codif_tabla_hooks()
  mount_codificacion(pr)
}

.ctd_call <- function(pr, sid, verb, path, query = "", body = "") {
  raw_body <- charToRaw(enc2utf8(body))
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  req <- as.environment(list(
    REQUEST_METHOD = verb, PATH_INFO = path, QUERY_STRING = query, CONTENT_TYPE = "application/json",
    HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input,
    bodyRaw = raw_body, postBody = body
  ))
  res <- pr$call(req)
  list(status = res$status, body = jsonlite::fromJSON(as.character(res$body), simplifyVector = FALSE))
}

test_that("las variables del repeat se ubican en su tabla, leídas del formulario de la encuesta", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  expect_setequal(names(session_get(sid)$estudio$bases), c("default", "rep_items"))
  v <- codif_variables_de_tablas(sid, "default")
  expect_identical(unname(v[c("item", "motivo")]), c("rep_items", "rep_items"))
  expect_false("nombre" %in% names(v))
  expect_identical(codif_fuente_de_variable(sid, "default", "motivo"), "rep_items")
  expect_identical(codif_fuente_de_variable(sid, "default", "nombre"), "default")
})

test_that("la encuesta lista las preguntas del repeat con sus respuestas y su unidad", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .ctd_app()
  r <- .ctd_call(pr, sid, "GET", "/api/codificacion/preguntas-abiertas")
  expect_identical(r$status, 200L)
  por_nombre <- stats::setNames(r$body$preguntas, vapply(r$body$preguntas, function(p) p$parent, ""))
  # Una sola vez cada pregunta, y la del repeat con sus datos.
  expect_identical(sum(names(por_nombre) == "motivo"), 1L)
  motivo <- por_nombre$motivo
  expect_identical(motivo$n_respuestas, 3L)
  expect_identical(motivo$tabla$clave, "rep_items")
  expect_identical(motivo$tabla$n_registros, 3L)
  expect_identical(motivo$tabla$n_encuestados, 2L)
  # Su sección es el grupo que se repite, dentro del formulario de la encuesta.
  expect_identical(motivo$section_label, "Servicio recibido")
  expect_null(por_nombre$nombre$tabla)
  # El formulario derivado de la tabla no cuela columnas técnicas como preguntas.
  expect_false(any(grepl("^_", names(por_nombre))))
})

test_that("las acciones sobre una pregunta del repeat van a su tabla sin cambiar la base activa", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .ctd_app()
  invisible(.ctd_call(pr, sid, "GET", "/api/codificacion/preguntas-abiertas"))

  r <- .ctd_call(pr, sid, "GET", "/api/codificacion/respuestas", "parent=motivo")
  expect_identical(r$status, 200L)
  expect_length(r$body$respuestas, 2L)

  grupos <- list(list(id = "g1", codigo = "1", etiqueta = "Buena atención",
                      respuestas = list("me atendieron bien"), origen = "nuevo"))
  r <- .ctd_call(pr, sid, "POST", "/api/codificacion/grupos",
                 body = jsonlite::toJSON(list(parent = "motivo", grupos = grupos), auto_unbox = TRUE))
  expect_identical(r$status, 200L)
  s <- session_get(sid)
  expect_false(is.null(s$codif_por_base$rep_items$grupos_recod$motivo))
  expect_null(s$codif_por_base$default$grupos_recod$motivo)
  expect_identical(estudio_active_base(sid), "default")
  expect_null(codif_tabla_de_pedido())

  # Una base explícita igual a la encuesta también resuelve a la tabla.
  r <- .ctd_call(pr, sid, "POST", "/api/codificacion/no-categorizar",
                 body = '{"parent":"motivo","base":"default","motivo":"prueba"}')
  expect_identical(r$status, 200L)
  expect_false(is.null(session_get(sid)$codif_por_base$rep_items$no_categorizar$motivo %||%
                         .codif_no_categorizar_todas(sid, source = "rep_items")$motivo))

  # Las preguntas propias de la encuesta siguen en la encuesta.
  r <- .ctd_call(pr, sid, "GET", "/api/codificacion/respuestas", "parent=nombre")
  expect_identical(r$status, 200L)
  expect_length(r$body$respuestas, 2L)
})

test_that("sugerir módulos de una pregunta del repeat usa las secciones de la encuesta", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .ctd_app()
  r <- .ctd_call(pr, sid, "GET", "/api/codificacion/sugerencias-seccion", "variable=motivo&base=default")
  expect_identical(r$status, 200L)
  expect_identical(unlist(r$body$base_name), "rep_items")
})

test_that("sin base elegida, la activa es la encuesta y no su tabla", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$estudio$bases <- rev(s$estudio$bases)
  s$estudio$active_base <- NULL
  s$codif_source_active <- NULL
  .session_env[[sid]] <- s
  expect_identical(names(session_get(sid)$estudio$bases)[1], "rep_items")
  expect_identical(estudio_active_base(sid), "default")
})

test_that("aplicar la encuesta adapta también su tabla y conserva las llaves", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .ctd_app()
  invisible(.ctd_call(pr, sid, "GET", "/api/codificacion/preguntas-abiertas"))
  grupos <- list(
    list(id = "g1", codigo = "1", etiqueta = "Buena atención", respuestas = list("me atendieron bien"), origen = "nuevo"),
    list(id = "g2", codigo = "2", etiqueta = "Demora", respuestas = list("demoraron mucho"), origen = "nuevo")
  )
  invisible(.ctd_call(pr, sid, "POST", "/api/codificacion/grupos",
                      body = jsonlite::toJSON(list(parent = "motivo", grupos = grupos), auto_unbox = TRUE)))
  invisible(.ctd_call(pr, sid, "POST", "/api/codificacion/marcar", body = '{"parent":"motivo","marcada":true}'))
  expect_identical(.codif_tablas_con_codificacion(sid, "default"), "rep_items")

  # Lo que hace el job, en proceso (el worker usa el paquete instalado).
  lotes <- list(.codif_preparar_aplicar(sid), codif_con_tabla("rep_items", .codif_preparar_aplicar(sid)))
  expect_identical(vapply(lotes, `[[`, "", "target_base"), c("default", "rep_items"))
  res <- .codif_apply_job_runner_lotes(lapply(lotes, `[[`, "args"))
  for (k in seq_along(lotes)) {
    .codif_apply_complete(sid, lotes[[k]]$target_base, res[[k]], data_fid_partida = lotes[[k]]$data_fid_partida)
  }
  s <- session_get(sid)
  tabla <- .read_data_any(s$files[[s$estudio$bases$rep_items$data_file_id]])
  expect_true(all(c("motivo_recod", "_parent_index", "_index") %in% names(tabla)))
  # Cruce por `_index`, nunca por posición.
  tabla <- tabla[order(tabla$`_index`), , drop = FALSE]
  expect_identical(as.character(tabla$motivo_recod), c("1", "2", "1"))
  expect_identical(as.integer(tabla$`_parent_index`), c(1L, 2L, 2L))
  expect_identical(estudio_active_base(sid), "default")
})

test_that("las columnas de opción de una múltiple del repeat y sus notas no se listan como abiertas", {
  # ACNUR PDM EDP (2026-12-02): la tabla listaba las columnas `srv_temas/<opción>`
  # junto a `srv_temas_other`, y la nota del repeat como pregunta de texto.
  survey <- data.frame(
    type = c("text", "begin_repeat", "note", "select_multiple temas", "text", "end_repeat"),
    name = c("nombre", "rep_items", "nota_servicio", "temas", "temas_other", "rep_items"),
    label = c("Nombre", "Servicio", "Ahora hablemos de este servicio", "Temas", "Otro tema", ""),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  choices <- data.frame(list_name = "temas", name = c("legal", "salud", "other"),
                        label = c("Legal", "Salud", "Otro"), stringsAsFactors = FALSE)
  parent <- data.frame(`_index` = 1:2, `_id` = c("a", "b"), nombre = c("Ana", "Beto"),
                       stringsAsFactors = FALSE, check.names = FALSE)
  child <- data.frame(
    nota_servicio = NA_character_, temas = c("legal other", "salud", "unknown"),
    # Como en la exportación de la plataforma: cada opción en su columna, con "0"/"1" como texto.
    `temas/legal` = c("1", "0", "0"), `temas/salud` = c("0", "1", "0"), `temas/other` = c("1", "0", "0"),
    `temas/unknown` = c("0", "0", "1"), temas_other = c("trámite de visa", NA, NA),
    `_parent_index` = c(1L, 2L, 2L), `_index` = 1:3,
    stringsAsFactors = FALSE, check.names = FALSE
  )
  inst_path <- tempfile(fileext = ".xlsx"); data_path <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(survey = survey, choices = choices), inst_path)
  openxlsx::write.xlsx(list(datos = parent, rep_items = child), data_path)
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  save_upload(sid, "xlsform", "form.xlsx", readBin(inst_path, "raw", file.info(inst_path)$size))
  save_upload(sid, "data", "respuestas.xlsx", readBin(data_path, "raw", file.info(data_path)$size))
  estudio_init_default_base(sid)
  unlink(c(inst_path, data_path), force = TRUE)
  expect_true("rep_items" %in% names(session_get(sid)$estudio$bases))
  # El proyecto de ACNUR guarda un borrador armado con el formulario viejo, que
  # tenía esas columnas como preguntas de texto.
  .codif_preguntas_abiertas_de(sid, "rep_items")
  draft <- codif_get(sid, "familias_draft", source = "rep_items")
  fila <- Filter(function(r) identical(r$parent, "temas_other"), draft$rows)[[1]]
  for (col in c("temas/legal", "temas/unknown", "nota_servicio")) {
    fila$parent <- col
    draft$rows[[length(draft$rows) + 1L]] <- fila
  }
  codif_set(sid, "familias_draft", draft, source = "rep_items")

  pr <- .ctd_app()
  for (query in c("", "base=rep_items")) {
    r <- .ctd_call(pr, sid, "GET", "/api/codificacion/preguntas-abiertas", query = query)
    expect_identical(r$status, 200L)
    nombres <- vapply(r$body$preguntas, function(p) p$parent, "")
    expect_true(all(c("temas", "temas_other") %in% nombres), info = query)
    expect_false(any(startsWith(nombres, "temas/")), info = query)
    expect_false("nota_servicio" %in% nombres, info = query)
  }
})
