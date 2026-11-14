# Códigos especiales sugeridos desde los instrumentos del estudio (2026-10-16).

.ce_inst <- function(list_name, name, label) {
  list(choices = data.frame(list_name = list_name, name = name, label = label, stringsAsFactors = FALSE))
}

test_that("sugiere los códigos especiales del instrumento con su etiqueta real", {
  i24 <- .ce_inst(c("sn", "sn", "sn", "gen", "gen"), c("1", "2", "99", "88", "99"),
                  c("Sí", "No", "No sé / Prefiero no decir", "Otro", "No sé / Prefiero no decir"))
  i26 <- .ce_inst(c("p4", "p4", "p4", "anio"), c("97", "98", "1", "2020"),
                  c("No especifica", "Ninguno", "Heterosexual", "2020"))
  out <- analitica_codigos_especiales(list(i24, i26))
  expect_identical(vapply(out, `[[`, "", "codigo"), c("88", "97", "98", "99"))
  por <- stats::setNames(out, vapply(out, `[[`, "", "codigo"))
  expect_identical(por[["97"]]$etiqueta, "No especifica")
  expect_identical(por[["99"]]$etiqueta, "No sé / Prefiero no decir")
  expect_identical(por[["99"]]$n_listas, 2L)
  # Un año o una categoría sustantiva no son especiales.
  expect_false(any(c("1", "2020") %in% names(por)))
})

test_that("negativos sí, decimales y vacíos no; sin instrumentos, lista vacía", {
  out <- analitica_codigos_especiales(list(.ce_inst(c("a", "a", "a"), c("-99", "98.5", NA), c("No responde", "x", "y"))))
  expect_identical(vapply(out, `[[`, "", "codigo"), "-99")
  expect_identical(analitica_codigos_especiales(list()), list())
  expect_identical(analitica_codigos_especiales(list(list(choices = NULL))), list())
})

test_that("el default heredado 96–99 se trata como sin elegir; otra elección se respeta", {
  expect_identical(analitica_codigos_especiales_efectivos(c(96, 97, 98, 99)), integer(0))
  expect_identical(analitica_codigos_especiales_efectivos(c(99, 98, 97, 96)), integer(0))
  expect_identical(analitica_codigos_especiales_efectivos(c(97, 99)), c(97L, 99L))
  expect_identical(analitica_codigos_especiales_efectivos(NULL), integer(0))
})

test_that("cuenta por base en cuántas preguntas se ofrece cada código y en cuántas alguien lo eligió", {
  inst <- list(orders_list = list(
    p1 = list(names = c("1", "2", "99")),
    p2 = list(names = c("1", "99")),
    p3 = list(names = c("1", "2"))))
  df <- data.frame(p1 = c("1", "99"), p2 = c("1", "1"), p3 = c("2", "1"), stringsAsFactors = FALSE)
  u <- analitica_codigos_especiales_uso(list(b26 = inst), list(b26 = df), c("99", "2"))
  expect_identical(u[["99"]][["b26"]], list(n_preguntas = 2L, n_con_casos = 1L))
  expect_identical(u[["2"]][["b26"]], list(n_preguntas = 2L, n_con_casos = 1L))
  # Sin data: sin conteo.
  expect_identical(analitica_codigos_especiales_uso(list(b = inst), list(), "99")[["99"]][["b"]]$n_con_casos, NA_integer_)
})

test_that("cuenta solo las preguntas que el libro documenta: con columna en la base y no excluidas", {
  # Revisión metodológica de A2: una pregunta del orders_list sin columna en la
  # base (vive en una hija repeat) o excluida del análisis no sale en el libro,
  # así que tampoco cuenta para "se mostrará en N" ni "se omitirá en N".
  inst <- list(orders_list = list(
    p1 = list(names = c("1", "99")),
    p2 = list(names = c("1", "99")),
    fantasma = list(names = c("1", "99"))))
  df <- data.frame(p1 = c("1", "99"), p2 = c("1", "1"), stringsAsFactors = FALSE)
  u <- analitica_codigos_especiales_uso(list(b = inst), list(b = df), "99")
  expect_identical(u[["99"]][["b"]], list(n_preguntas = 2L, n_con_casos = 1L))
  u <- analitica_codigos_especiales_uso(list(b = inst), list(b = df), "99", excluidas = "p2")
  expect_identical(u[["99"]][["b"]], list(n_preguntas = 1L, n_con_casos = 1L))
})

# A2 (segunda pasada, 2026-11-14): el endpoint contaba `por_base` con
# `.load_rp_sources()`, que vuelve a normalizar todas las fuentes en cada
# llamada. El conteo sale ahora de las fuentes que la sesión ya preparó; sin
# ellas, responde sin conteo y lo declara en `conteo`.

.ce_llamar <- function(sid) {
  pr <- mount_analitica_codigos_especiales(plumber::pr_set_serializer(plumber::pr(), .api_serializer()))
  req <- new.env()
  req$REQUEST_METHOD <- "GET"
  req$PATH_INFO <- "/api/analitica/codigos-especiales"
  req$QUERY_STRING <- ""
  req$HTTP_X_PULSO_SESSION <- sid
  req$rook.input <- list(read_lines = function() character(0), read = function(...) raw(0),
                         rewind = function() invisible(NULL))
  res <- pr$call(req)
  list(status = res$status, body = jsonlite::fromJSON(res$body, simplifyVector = FALSE))
}

.ce_sesion <- function(con_cache) {
  sid <- session_create()
  inst <- list(
    choices = data.frame(list_name = c("sn", "sn", "sn"), name = c("1", "2", "99"),
                         label = c("Sí", "No", "No responde"), stringsAsFactors = FALSE),
    orders_list = list(p1 = list(names = c("1", "2", "99")), p2 = list(names = c("1", "2", "99"))))
  df <- data.frame(p1 = c("1", "99"), p2 = c("1", "2"), stringsAsFactors = FALSE)
  session_set_cache(sid, "analitica_rp_inst", inst)
  if (con_cache) {
    session_set_cache(sid, "analitica_rp_inst_sources", list(default = inst))
    session_set_cache(sid, "analitica_rp_data_sources", list(default = df))
    s <- session_get(sid)
    fuente <- .analitica_effective_source(s, .analitica_get_config(sid))
    session_set_cache(sid, "analitica_fuente", .analitica_source_cache_key(sid, fuente))
  }
  sid
}

test_that("con fuentes preparadas en la sesión cuenta por base sin volver a normalizarlas", {
  sid <- .ce_sesion(con_cache = TRUE)
  local_mocked_bindings(.load_rp_sources = function(...) stop("no debe recalcular las fuentes"))
  r <- .ce_llamar(sid)
  expect_identical(r$status, 200L)
  expect_identical(r$body$conteo, "por_base")
  c99 <- r$body$codigos[[1]]
  expect_identical(c99$codigo, "99")
  expect_false(is.null(c99$por_base))
  expect_identical(c99$por_base[[1]]$base, "default")
  expect_identical(c99$por_base[[1]]$n_preguntas, 2L)
  expect_identical(c99$por_base[[1]]$n_con_casos, 1L)
})

test_that("sin fuentes preparadas responde los códigos sin conteo y lo declara", {
  sid <- .ce_sesion(con_cache = FALSE)
  local_mocked_bindings(.load_rp_sources = function(...) stop("no debe recalcular las fuentes"))
  r <- .ce_llamar(sid)
  expect_identical(r$status, 200L)
  expect_identical(r$body$conteo, "sin_preparar")
  expect_identical(vapply(r$body$codigos, `[[`, "", "codigo"), "99")
  expect_null(r$body$codigos[[1]]$por_base)
})

test_that("una caché de otra fuente no se usa para contar", {
  sid <- .ce_sesion(con_cache = TRUE)
  session_set_cache(sid, "analitica_fuente", "otra-fuente")
  local_mocked_bindings(.load_rp_sources = function(...) stop("no debe recalcular las fuentes"))
  r <- .ce_llamar(sid)
  expect_identical(r$body$conteo, "sin_preparar")
  expect_null(r$body$codigos[[1]]$por_base)
})
