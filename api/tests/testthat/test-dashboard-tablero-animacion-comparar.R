# Animación al comparar del tablero (dashboard_tablero_animacion.R; contrato E3, sección 22).
#
# Decisión de Gonzalo del 2026-11-24: la animación con que un gráfico pasa a sus grupos se elige en el formato
# del tablero, se guarda con el documento y el tablero publicado anima igual. Lo que fija este archivo:
#   1. `tema.animacion_comparar` admite "vuelo", "division" y "fundido", y el documento vuelve igual.
#   2. Cualquier otro valor falla con E_TABLERO_INVALIDO, también por la ruta PUT.
#   3. Un documento guardado antes (sin la clave, o con null) se lee y se guarda igual: rige "vuelo" y el
#      modelo no escribe la clave.
#   4. La clave viaja al paquete publicado, en tablero.json, dentro de la lista cerrada.

source("setup-load-all.R")

.tac_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tac_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tac_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tac_doc <- function(tema = list(modo = "claro")) {
  list(
    identidad = list(titulo = "Resultados"),
    tema = tema,
    paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
      list(id = "edu", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 2L),
           consulta = list(medida = "frecuencia", variables = list("M3_edu")))))))
}

.tac_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tac_llamar <- function(sid, verbo, path, body = NULL) {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, path) && verbo %in% e$verbs, logical(1)))
  expect_length(hit, 1L)
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  if (!is.null(body)) req$postBody <- as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)
  list(status = as.integer(res$status), json = out)
}

# --- 1. Valores admitidos ----------------------------------------------------------------------------

test_that("tema.animacion_comparar admite vuelo, division y fundido, y el documento vuelve igual", {
  expect_identical(TABLERO_ANIMACIONES_COMPARAR, c("vuelo", "division", "fundido"))
  for (v in TABLERO_ANIMACIONES_COMPARAR) {
    t <- .tablero_normalizar(.tac_doc(list(modo = "oscuro", animacion_comparar = v)))
    expect_identical(t$tema$animacion_comparar, v, info = v)
    expect_identical(t$tema$modo, "oscuro", info = v)
    expect_identical(.tablero_normalizar(t), t, info = v)
    # Por el cable (el serializador del tablero) vuelve el mismo documento.
    vuelta <- jsonlite::fromJSON(.tablero_cuerpo_json(t), simplifyVector = FALSE)
    expect_identical(.tablero_normalizar(vuelta), t, info = v)
  }
})

# --- 2. Otro valor falla -------------------------------------------------------------------------------

test_that("otro valor de la animación al comparar falla con E_TABLERO_INVALIDO y dice cuáles admite", {
  for (malo in list("Vuelo", "", "rebote", 1L, TRUE)) {
    e <- .tac_error(.tablero_normalizar(.tac_doc(list(animacion_comparar = malo))))
    expect_false(is.null(e), info = format(malo))
    expect_identical(e$code, "E_TABLERO_INVALIDO", info = format(malo))
    expect_identical(e$details$campo, "tema.animacion_comparar", info = format(malo))
    expect_identical(unlist(e$details$admitidas), TABLERO_ANIMACIONES_COMPARAR, info = format(malo))
  }
  # Un arreglo no es un valor escalar del tema: falla antes, con la regla del tema.
  e <- .tac_error(.tablero_normalizar(.tac_doc(list(animacion_comparar = list("vuelo", "fundido")))))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
})

test_that("PUT /api/dashboard/tablero rechaza otra animación con 400 y guarda una admitida (acnur_acg)", {
  sid <- .tac_abrir()
  malo <- .tac_llamar(sid, "PUT", "/api/dashboard/tablero",
                      list(documento = .tac_doc(list(animacion_comparar = "rebote")), expected_revision = 0L))
  expect_identical(malo$status, 400L)
  expect_identical(malo$json$error$code, "E_TABLERO_INVALIDO")
  expect_identical(.tablero_leer(session_get(sid))$revision, 0L)
  bien <- .tac_llamar(sid, "PUT", "/api/dashboard/tablero",
                      list(documento = .tac_doc(list(animacion_comparar = "fundido")), expected_revision = 0L))
  expect_identical(bien$status, 200L)
  g <- .tac_llamar(sid, "GET", "/api/dashboard/tablero")
  expect_identical(g$json$documento$tema$animacion_comparar, "fundido")
})

# --- 3. Documento guardado antes ----------------------------------------------------------------------

test_that("un documento sin la clave, o con null, se lee y se guarda igual: el modelo no la escribe", {
  sin <- .tablero_normalizar(.tac_doc(list(modo = "claro")))
  expect_false("animacion_comparar" %in% names(sin$tema))
  expect_identical(.tablero_normalizar(sin), sin)
  vacio <- .tablero_normalizar(NULL)
  expect_identical(vacio$tema, stats::setNames(list(), character(0)))
  # Un null (o el {} con que el serializador general escribe un null) es la clave sin valor: rige vuelo.
  nulo <- .tablero_normalizar(.tac_doc(list(modo = "claro", animacion_comparar = NULL)))
  expect_null(nulo$tema$animacion_comparar)
  llave <- .tablero_normalizar(.tac_doc(list(modo = "claro", animacion_comparar = stats::setNames(list(), character(0)))))
  expect_null(llave$tema$animacion_comparar)
  # El fixture compartido con el frontend trae la clave y entra y sale igual.
  fx <- jsonlite::fromJSON(paste(readLines(testthat::test_path("fixtures", "tablero", "documento-v1-completo.json"),
                                           warn = FALSE, encoding = "UTF-8"), collapse = "\n"), simplifyVector = FALSE)
  expect_true(fx$tema$animacion_comparar %in% TABLERO_ANIMACIONES_COMPARAR)
  expect_identical(.tablero_normalizar(fx)$tema, fx$tema)
  # Y uno sin la clave se guarda sin ella.
  sid <- session_create()
  withr::defer(session_delete(sid))
  guardado <- .tablero_guardar(sid, .tac_doc(list(modo = "claro")), 0L)
  expect_false("animacion_comparar" %in% names(guardado$tema))
  expect_identical(.tablero_leer(session_get(sid))$tema, guardado$tema)
})

# --- 4. Paquete publicado -------------------------------------------------------------------------------

test_that("la animación al comparar viaja a tablero.json del paquete publicado (acnur_acg)", {
  expect_true("animacion_comparar" %in% TABLERO_PAQUETE_CLAVES)
  sid <- .tac_abrir()
  .tablero_guardar(sid, .tac_doc(list(modo = "claro", animacion_comparar = "division")), 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  t <- .tablero_paquete_leer(file.path(destino, "tablero.json"))
  expect_identical(t$tema$animacion_comparar, "division")
  # Sin la clave, tablero.json tampoco la trae: el visor lee vuelo, como la app.
  .tablero_guardar(sid, .tac_doc(list(modo = "claro")), 1L)
  destino2 <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino2)
  t2 <- .tablero_paquete_leer(file.path(destino2, "tablero.json"))
  expect_false("animacion_comparar" %in% names(t2$tema))
})
