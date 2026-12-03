source("setup-load-all.R")

# ADR 0157, fase 4a: Analítica muestra y configura las preguntas de un repeat desde su encuesta.
# Antes, la encuesta las ocultaba ("fantasma") y para verlas había que elegir la tabla como base activa.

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

.ata_app <- function() {
  pr <- plumber::pr() |> plumber::pr_set_serializer(.api_serializer())
  mount_analitica(pr)
}

.ata_call <- function(pr, sid, verb, path, body = "") {
  raw_body <- charToRaw(enc2utf8(body))
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  req <- as.environment(list(
    REQUEST_METHOD = verb, PATH_INFO = path, QUERY_STRING = "", CONTENT_TYPE = "application/json",
    HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input,
    bodyRaw = raw_body, postBody = body
  ))
  res <- pr$call(req)
  list(status = res$status, body = jsonlite::fromJSON(as.character(res$body), simplifyVector = FALSE))
}

.ata_call_q <- function(pr, sid, path, query) {
  raw_body <- raw(0)
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) "")
  req <- as.environment(list(
    REQUEST_METHOD = "GET", PATH_INFO = path, QUERY_STRING = query, CONTENT_TYPE = "application/json",
    HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input,
    bodyRaw = raw_body, postBody = ""
  ))
  res <- pr$call(req)
  list(status = res$status, body = jsonlite::fromJSON(as.character(res$body), simplifyVector = FALSE))
}

test_that("Variables de la base de la encuesta trae las preguntas del repeat con sus datos y su unidad", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .ata_app()
  r <- .ata_call(pr, sid, "GET", "/api/analitica/data-review")
  expect_identical(r$status, 200L)
  por_nombre <- stats::setNames(r$body$variables, vapply(r$body$variables, function(f) f$name, ""))
  expect_identical(sum(names(por_nombre) == "motivo"), 1L)
  motivo <- por_nombre$motivo
  expect_identical(motivo$n_non_missing, 3L)
  expect_identical(motivo$tabla$clave, "rep_items")
  expect_identical(motivo$tabla$n_registros, 3L)
  expect_identical(motivo$tabla$n_encuestados, 2L)
  expect_identical(motivo$seccion, "Servicio recibido")
  expect_null(por_nombre$nombre$tabla)
  expect_identical(estudio_active_base(sid), "default")
})

test_that("la etiqueta y la exclusión de una pregunta del repeat se guardan en la configuración de su tabla", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  # La configuración se guarda por base (ADR 0061) cuando las bases van separadas.
  estudio_set_topology(sid, "separate")
  skip_if_not(.analitica_config_es_por_base(sid), "este estudio no guarda la configuración por base")
  pr <- .ata_app()
  invisible(.ata_call(pr, sid, "GET", "/api/analitica/data-review"))
  cfg <- .analitica_get_config(sid)
  cfg$grupos_recod <- NULL
  cfg$datos$variable_labels <- list(motivo = "Motivo de la calificación")
  cfg$variables_excluidas <- list("item")
  r <- .ata_call(pr, sid, "POST", "/api/analitica/config",
                 body = jsonlite::toJSON(list(config = cfg), auto_unbox = TRUE, null = "null"))
  expect_identical(r$status, 200L)
  tabla <- .analitica_cfg_para_base(sid, "rep_items")
  expect_identical(tabla$datos$variable_labels$motivo, "Motivo de la calificación")
  expect_true("item" %in% .as_chr_vec(tabla$variables_excluidas))
  r <- .ata_call(pr, sid, "GET", "/api/analitica/data-review")
  por_nombre <- stats::setNames(r$body$variables, vapply(r$body$variables, function(f) f$name, ""))
  expect_identical(por_nombre$motivo$label_actual, "Motivo de la calificación")
  expect_false(isTRUE(por_nombre$item$included))
})

test_that("el rótulo de la sección quita el marcador de la etiqueta dinámica", {
  expect_identical(.analitica_td_rotulo("Evaluación de la atención: ${current_label}", "rep"), "Evaluación de la atención")
  expect_identical(.analitica_td_rotulo("", "rep_servicios"), "rep_servicios")
})

test_that("guardar la encuesta no borra lo que la tabla ya tenía y solo lleva lo que cambió", {
  sid <- .ctd_fixture()
  on.exit(session_delete(sid), add = TRUE)
  estudio_set_topology(sid, "separate")
  skip_if_not(.analitica_config_es_por_base(sid), "este estudio no guarda la configuración por base")
  pr <- .ata_app()
  invisible(.ata_call(pr, sid, "GET", "/api/analitica/data-review"))
  # Lo que la tabla ya tenía, editado antes con la tabla activa.
  s <- session_get(sid)
  configs <- s$analitica_config_por_base %||% list()
  configs$rep_items <- list(
    datos = list(variable_labels = list(motivo = "Motivo (puesto en la tabla)"),
                 value_labels = list(item = list(legal = "Legal (tabla)"))),
    variables_excluidas = list("item")
  )
  session_set(sid, "analitica_config_por_base", configs)

  guardar <- function(cfg) {
    cfg$grupos_recod <- NULL
    .ata_call(pr, sid, "POST", "/api/analitica/config",
              body = jsonlite::toJSON(list(config = cfg), auto_unbox = TRUE, null = "null"))
  }
  # 1) Un guardado que no toca el repeat no cambia la tabla.
  cfg <- .analitica_get_config(sid)
  cfg$datos$variable_labels <- list(nombre = "Nombre del encuestado")
  cfg$datos$value_labels <- list(nombre = list(a = "b"))
  expect_identical(guardar(cfg)$status, 200L)
  tabla <- .analitica_cfg_para_base(sid, "rep_items")
  expect_identical(tabla$datos$variable_labels$motivo, "Motivo (puesto en la tabla)")
  expect_true("item" %in% .as_chr_vec(tabla$variables_excluidas))
  expect_null(tabla$datos$value_labels$nombre)
  expect_identical(tabla$datos$value_labels$item$legal, "Legal (tabla)")

  # 2) Lo que cambia sobre una pregunta del repeat sí llega, y quitarlo la restaura en la tabla.
  cfg <- .analitica_get_config(sid)
  cfg$datos$variable_labels$motivo <- "Motivo nuevo"
  cfg$variables_excluidas <- list()
  guardar(cfg)
  cfg <- .analitica_get_config(sid)
  cfg$variables_excluidas <- list("item")
  guardar(cfg)
  cfg <- .analitica_get_config(sid)
  cfg$variables_excluidas <- list()
  guardar(cfg)
  tabla <- .analitica_cfg_para_base(sid, "rep_items")
  expect_identical(tabla$datos$variable_labels$motivo, "Motivo nuevo")
  expect_false("item" %in% .as_chr_vec(tabla$variables_excluidas))
  cfg <- .analitica_get_config(sid)
  cfg$datos$variable_labels$motivo <- NULL
  guardar(cfg)
  expect_null(.analitica_cfg_para_base(sid, "rep_items")$datos$variable_labels$motivo)
})

test_that("una columna de opción pertenece a su pregunta", {
  expect_identical(.analitica_td_es_de(c("srv_temas/legal", "srv_temas.legal", "srv_temas", "nombre"), "srv_temas"),
                   c(TRUE, TRUE, TRUE, FALSE))
})

.ata_fixture_cerradas <- function(servicios = NULL) {
  survey <- data.frame(
    type = c("select_one sx", "begin_repeat", "select_one yesno", "end_repeat"),
    name = c("sexo", "rep_items", "ok", "rep_items"),
    label = c("Sexo", "Servicio recibido", "¿Le sirvió?", ""),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  choices <- data.frame(list_name = c("yesno", "yesno", "sx", "sx"), name = c("1", "0", "1", "2"),
                        label = c("Sí", "No", "Hombre", "Mujer"), stringsAsFactors = FALSE, check.names = FALSE)
  parent <- data.frame(`_index` = 1:4, `_id` = letters[1:4], sexo = c("1", "2", "1", "2"),
                       stringsAsFactors = FALSE, check.names = FALSE)
  child <- data.frame(ok = c("1", "0", "1", "1", "0", "1"), `_parent_index` = c(1L, 1L, 2L, 3L, 4L, 4L),
                      `_index` = 1:6, stringsAsFactors = FALSE, check.names = FALSE)
  # Con `servicios`, el roster lleva su servicio por registro, como `current_code` en ACNUR.
  if (!is.null(servicios)) child$current_code <- servicios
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

test_that("Frecuencias de una pregunta del repeat pedida desde la encuesta se calcula en su tabla", {
  sid <- .ata_fixture_cerradas()
  on.exit(session_delete(sid), add = TRUE)
  expect_identical(estudio_active_base(sid), "default")
  p <- analitica_frecuencias_preview(sid, variables = c("ok", "sexo"))
  vars <- vapply(p$tablas, function(x) as.character(x$variable), "")
  expect_true("sexo" %in% vars)
  de_tabla <- Filter(function(x) identical(x$tabla$clave, "rep_items"), p$tablas)
  expect_gt(length(de_tabla), 0L)
  expect_false("ok" %in% vapply(p$sin_tabla, function(x) as.character(x$variable), ""))
  expect_identical(estudio_active_base(sid), "default")
})

test_that("Cruces cruza una pregunta del repeat en su tabla, en registros y con las variables de la encuesta", {
  sid <- .ata_fixture_cerradas()
  on.exit(session_delete(sid), add = TRUE)
  cfg <- .analitica_get_config(sid)
  cfg$grupos_recod <- NULL
  cfg$cruces$cruces_vars <- list(list(name = "sexo"))
  .analitica_config_set(sid, cfg)
  p <- analitica_cruces_preview(sid, variables = c("ok"))
  de_tabla <- Filter(function(x) identical(x$tabla$clave, "rep_items"), p$tablas)
  # Sin columna de servicio, una sola tabla con todos los registros.
  expect_length(de_tabla, 1L)
  expect_identical(de_tabla[[1]]$base$unidad, "registro")
  expect_identical(de_tabla[[1]]$base$n, 6L)
  expect_null(de_tabla[[1]]$servicio)
  # Las columnas son la variable de la encuesta, que la tabla trae de su encuestado.
  expect_identical(vapply(de_tabla[[1]]$cruces, function(x) x$variable, ""), "sexo")
  expect_false("ok" %in% vapply(p$sin_tabla, function(x) as.character(x$variable), ""))
  codigos <- vapply(p$avisos, function(a) a$codigo, "")
  expect_false("repeat_sin_variables_de_cruce" %in% codigos)
  expect_identical(estudio_active_base(sid), "default")
})

test_that("con un servicio por registro, el cruce se abre por servicio y nunca junta servicios", {
  sid <- .ata_fixture_cerradas(servicios = c("acnur", "acnur", "otra", "acnur", "otra", "acnur"))
  on.exit(session_delete(sid), add = TRUE)
  cfg <- .analitica_get_config(sid)
  cfg$grupos_recod <- NULL
  cfg$cruces$cruces_vars <- list(list(name = "sexo"))
  .analitica_config_set(sid, cfg)
  p <- analitica_cruces_preview(sid, variables = c("ok"))
  de_tabla <- Filter(function(x) identical(x$tabla$clave, "rep_items"), p$tablas)
  expect_identical(vapply(de_tabla, function(x) x$servicio$codigo, ""), c("acnur", "otra"))
  # La base de cada tabla son los registros de su servicio: 4 de ACNUR y 2 de la otra; la suma es la tabla entera.
  expect_identical(vapply(de_tabla, function(x) as.integer(x$base$n), 0L), c(4L, 2L))
  expect_true(all(vapply(de_tabla, function(x) identical(x$base$unidad, "registro"), TRUE)))
  expect_identical(vapply(de_tabla, function(x) x$seccion$nombre, ""), vapply(de_tabla, function(x) x$servicio$etiqueta, ""))
  # Encuestados detrás de cada servicio: ACNUR tiene 4 registros de 3 personas (la 1 aporta dos); la otra, 2 de 2.
  expect_identical(vapply(de_tabla, function(x) as.integer(x$base$encuestados), 0L), c(3L, 2L))
  # El pie dice los conteos del servicio, no los de la tabla entera (6 registros de 4 encuestados).
  pies <- vapply(de_tabla, function(x) paste(unlist(x$notas), collapse = " "), "")
  expect_match(pies[1], "4 registros de 3 encuestados", fixed = TRUE)
  expect_match(pies[2], "2 registros de 2 encuestados", fixed = TRUE)
  expect_false(any(grepl("6 registros", pies, fixed = TRUE)))
})

test_that("los registros sin servicio van en su propia tabla y las bases suman la tabla entera", {
  sid <- .ata_fixture_cerradas(servicios = c("acnur", "acnur", NA, "acnur", "otra", ""))
  on.exit(session_delete(sid), add = TRUE)
  cfg <- .analitica_get_config(sid)
  cfg$grupos_recod <- NULL
  cfg$cruces$cruces_vars <- list(list(name = "sexo"))
  .analitica_config_set(sid, cfg)
  p <- analitica_cruces_preview(sid, variables = c("ok"))
  de_tabla <- Filter(function(x) identical(x$tabla$clave, "rep_items"), p$tablas)
  expect_identical(vapply(de_tabla, function(x) x$servicio$etiqueta, ""), c("acnur", "otra", "Sin servicio registrado"))
  expect_identical(sum(vapply(de_tabla, function(x) as.integer(x$base$n), 0L)), 6L)
})

test_that("la pregunta del repeat cuya tabla no trae variables de cruce queda sin tabla con su motivo", {
  res <- list(tablas = list(), sin_tabla = list(), cruzar = character(0))
  sid <- .ata_fixture_cerradas()
  on.exit(session_delete(sid), add = TRUE)
  p <- list(data_sources = list(), inst_sources = list())
  r <- analitica_cruces_preview_de_tablas(sid, p, "default", res, "ok", NULL, 10L)
  expect_identical(vapply(r$sin_tabla, function(x) x$motivo, ""), "grupo_que_se_repite")
  expect_length(r$tablas, 0L)
})

test_that("el pie de una tabla con un registro concuerda en singular", {
  expect_identical(.cruces_grano_base_texto(list(n_instancias = 1L, n_personas = 1L, unidad = "atención")),
                   "atención (1 registro de 1 encuestado)")
  expect_identical(.cruces_grano_base_texto(list(n_instancias = 868L, n_personas = 617L, unidad = "atención")),
                   "atención (868 registros de 617 encuestados)")
})

test_that("el catálogo de la encuesta con con_tablas suma las preguntas del grupo, marcadas y contadas en registros", {
  sid <- .ata_fixture_cerradas()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .ata_app()
  sin <- .ata_call(pr, sid, "GET", "/api/analitica/variables")
  expect_identical(sin$status, 200L)
  nombres_sin <- vapply(sin$body$variables, function(v) v$name, "")
  # Sin pedirlo, el catálogo es el de siempre: Ponderación y el resto no reciben preguntas del grupo.
  expect_false(any(vapply(sin$body$variables, function(v) !is.null(v$tabla), TRUE)))
  req <- .ata_call_q(pr, sid, "/api/analitica/variables", "con_tablas=1")
  expect_identical(req$status, 200L)
  por_nombre <- stats::setNames(req$body$variables, vapply(req$body$variables, function(v) v$name, ""))
  expect_true("ok" %in% names(por_nombre))
  expect_identical(sum(names(por_nombre) == "ok"), 1L)
  ok <- por_nombre[["ok"]]
  expect_identical(ok$tabla$clave, "rep_items")
  expect_identical(as.integer(ok$tabla$n_registros), 6L)
  expect_identical(as.integer(ok$tabla$n_encuestados), 4L)
  expect_true(isTRUE(ok$categorica))
  # Las de la encuesta siguen y no llevan tabla.
  expect_true("sexo" %in% names(por_nombre))
  expect_null(por_nombre[["sexo"]]$tabla)
  expect_true(all(setdiff(nombres_sin, "ok") %in% names(por_nombre)))
})

test_that("una pregunta del grupo sin reemplazo en su tabla no se descarta del catálogo", {
  sid <- .ata_fixture_cerradas()
  on.exit(session_delete(sid), add = TRUE)
  propia <- list(list(name = "ok", label = "¿Le sirvió?", tipo = "select_one"), list(name = "sexo", label = "Sexo"))
  # Sin fuentes de la tabla (no preparadas), la fila de la encuesta se conserva.
  local_mocked_bindings(.load_rp_sources = function(sid) list(data_sources = list(), inst_sources = list()))
  out <- analitica_catalogo_con_tablas(sid, propia)
  expect_identical(vapply(out, function(v) v$name, ""), c("ok", "sexo"))
  expect_null(out[[1]]$tabla)
})
