# GET /api/analitica/variables con una pregunta cuya lista no tiene opciones en
# el diccionario del instrumento (hallazgo H1, checklist de Procesamiento
# 2026-11-13). En ACNUR RMS es `select_one ${HH01_2_aux}`: la lista se arma en
# campo con las respuestas de un grupo repetible, así que `choices` no la trae.
# Antes, `ordinal_auto[[ln]]` sobre un logical con nombres lanzaba "subscript
# out of bounds" y el endpoint respondía 500; Categorías, Cruces y el paso 2 de
# Dimensiones se quedaban sin variables.

.lista_ausente_inst <- function() {
  survey <- data.frame(
    type = c("select_one likert", "select_one region", "select_one ${miembros}", "integer"),
    name = c("satisfaccion", "region", "respondente", "edad"),
    label = c("Satisfacción", "Región", "¿Quién responde?", "Edad"),
    stringsAsFactors = FALSE
  )
  list(
    survey = survey,
    dicc_code_to_label = list(
      likert = stats::setNames(c("Nada", "Poco", "Algo", "Mucho"), c("1", "2", "3", "4")),
      region = stats::setNames(c("Lima", "Cusco", "Arequipa"), c("1", "2", "3"))
    )
  )
}

.lista_ausente_data <- function() {
  data.frame(
    satisfaccion = c(1, 2, 4), region = c(1, 3, 2),
    respondente = c("1", "2", "1"), edad = c(30, 41, 25),
    stringsAsFactors = FALSE
  )
}

.lista_ausente_call <- function(pr, path, sid) {
  env <- new.env()
  env$REQUEST_METHOD <- "GET"
  env$PATH_INFO <- path
  env$QUERY_STRING <- ""
  env$SERVER_NAME <- "127.0.0.1"
  env$SERVER_PORT <- "8787"
  env$SCRIPT_NAME <- ""
  env$HTTP_HOST <- "127.0.0.1:8787"
  env$HTTP_X_PULSO_SESSION <- sid
  entrada <- new.env()
  entrada$read <- function(l = -1L) raw(0)
  entrada$rewind <- function() invisible(NULL)
  env$rook.input <- entrada
  env$rook.errors <- list(cat = function(...) NULL, flush = function() NULL)
  pr$call(env)
}

test_that("las variables marcan la lista sin opciones en vez de romper el lookup", {
  inst <- .lista_ausente_inst()
  vars <- .analitica_variables_marcadas(
    .variables_desde_instrumento(inst),
    ordinal_auto = .orden_categorias_ordinal_auto(inst),
    listas_dicc = names(inst$dicc_code_to_label),
    numericas_decl = "edad"
  )
  por_nombre <- stats::setNames(vars, vapply(vars, function(v) v$name, character(1)))

  # La variable con la lista dinámica sigue en la lista, con su causa a la vista.
  expect_true("respondente" %in% names(por_nombre))
  expect_identical(por_nombre$respondente$list_name, "${miembros}")
  expect_false(por_nombre$respondente$list_ordinal_auto)
  expect_true(por_nombre$respondente$lista_sin_opciones)

  # Las listas presentes conservan la detección de ordinalidad.
  expect_true(por_nombre$satisfaccion$list_ordinal_auto)
  expect_false(por_nombre$satisfaccion$lista_sin_opciones)
  expect_false(por_nombre$region$list_ordinal_auto)
  expect_false(por_nombre$region$lista_sin_opciones)

  # Una numérica no tiene lista: no se marca como lista sin opciones.
  expect_false(por_nombre$edad$lista_sin_opciones)
  expect_true(por_nombre$edad$declarada_numerica)
  expect_true(por_nombre$edad$analisis)
})

test_that("GET /api/analitica/variables responde 200 con una lista ausente del diccionario", {
  inst <- .lista_ausente_inst()
  data <- .lista_ausente_data()
  local_mocked_bindings(
    .load_rp_data = function(sid) list(rp_data = data, rp_inst = inst),
    .analitica_get_config = function(sid) list(),
    .analitica_apply_data_review = function(rp_data, rp_inst, cfg) list(data = rp_data, inst = rp_inst),
    .analitica_active_repeat_grain = function(sid, cfg = NULL) NULL
  )
  pr <- build_plumber_app()
  r <- .lista_ausente_call(pr, "/api/analitica/variables", sid = "sid-lista-ausente")
  expect_identical(as.integer(r$status), 200L, info = r$body)

  body <- jsonlite::fromJSON(r$body, simplifyVector = FALSE)
  nombres <- vapply(body$variables, function(v) v$name, character(1))
  expect_setequal(nombres, c("satisfaccion", "region", "respondente", "edad"))
  respondente <- body$variables[[match("respondente", nombres)]]
  expect_true(isTRUE(respondente$lista_sin_opciones))
  expect_false(isTRUE(respondente$list_ordinal_auto))
  expect_true(isTRUE(body$variables[[match("satisfaccion", nombres)]]$list_ordinal_auto))
})
