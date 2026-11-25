# Precisión de las cifras del tablero: la app y el paquete publicado escriben el mismo número
# (revisión metodológica del tablero publicado, F1; checklist-dashboard-reforma-2026-11-20).
#
# El paquete escribe cada JSON con `digits = NA` (`.tablero_paquete_json`, 15 cifras significativas). Las
# rutas del tablero las escribían con 4 decimales (y /diferencias con 4 cifras significativas): 2/58 llegaba a la app
# como 0.0345 y se leía "3.5 %", y el publicado, con 0.03448..., "3.4 %". Lo que fija este archivo:
#   1. Cada ruta de `mount_dashboard_tablero` escribe una proporción n/base con el mismo número que el paquete.
#   2. De punta a punta, sobre acnur_acg: cada celda de un cruce leída de la respuesta de POST /resolver es idéntica a
#      la misma celda leída del archivo de datos del paquete.

source("setup-load-all.R")

# Proporciones que la revisión encontró escritas distinto (2/58 es el caso de "3.5 %" contra "3.4 %").
.tpr_proporciones <- c(2 / 58, 27 / 224, 14 / 597, 57 / 597, 1 / 3, 1 / 1283, 0.5, 1)

# Cuerpo que escribe el serializador de un endpoint para `x`.
.tpr_cuerpo <- function(serializer, x) {
  res <- new.env(parent = emptyenv())
  res$setHeader <- function(...) invisible(NULL)
  res$toResponse <- function() list(body = res$body)
  out <- serializer(x, list(), res, function(req, res, err) stop(err))
  if (is.raw(out$body)) rawToChar(out$body) else as.character(out$body)
}

# Lo que escribe el paquete para `x`.
.tpr_paquete <- function(x) {
  ruta <- tempfile(fileext = ".json")
  on.exit(unlink(ruta), add = TRUE)
  .tablero_paquete_json(x, ruta)
  paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
}

test_that("cada ruta del tablero escribe una proporción n/base con el mismo número que el paquete", {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  expect_gte(length(endpoints), 20L)
  x <- list(valores = .tpr_proporciones, celda = list(valor = 2 / 58, n = 2L, denominador = 58L))
  paquete <- jsonlite::fromJSON(.tpr_paquete(x), simplifyVector = FALSE)
  for (e in endpoints) {
    ruta <- paste(paste(e$verbs, collapse = ","), e$path)
    vivo <- jsonlite::fromJSON(.tpr_cuerpo(e$serializer, x), simplifyVector = FALSE)
    expect_identical(vivo, paquete, info = ruta)
    # El número que llega tiene las 15 cifras significativas de `digits = NA`, no 4 decimales: 2/58 se lee 3.4 %.
    v <- as.numeric(unlist(vivo$valores))
    expect_equal(v, signif(.tpr_proporciones, 15), tolerance = 1e-14, info = ruta)
    expect_identical(sprintf("%.1f", 100 * v), sprintf("%.1f", 100 * .tpr_proporciones), info = ruta)
  }
  # El helper de los tests escribe con el serializador de las rutas.
  expect_identical(jsonlite::fromJSON(.tablero_cuerpo_json(x), simplifyVector = FALSE), paquete)
})

test_that("un p muy chico de /diferencias sigue saliendo distinto de 0 con la precisión del paquete", {
  pr <- mount_dashboard_tablero(plumber::pr())
  e <- Find(function(e) identical(e$path, "/api/dashboard/tablero/diferencias"), unlist(pr$endpoints, recursive = FALSE))
  vivo <- jsonlite::fromJSON(.tpr_cuerpo(e$serializer, list(p = 1.5e-05, p_ajustado = 3.2e-12)), simplifyVector = FALSE)
  expect_identical(vivo$p, 1.5e-05)
  expect_identical(vivo$p_ajustado, 3.2e-12)
})

# --- De punta a punta ------------------------------------------------------------------------------------

.tpr_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpr_llamar <- function(sid, verbo, path, body = NULL) {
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
  list(status = as.integer(res$status),
       cuerpo = jsonlite::fromJSON(.tpr_cuerpo(endpoints[[hit]]$serializer, out), simplifyVector = FALSE))
}

.tpr_clave <- function(c) paste(c$codigo %||% "", c$segmento_codigo %||% "", sep = "|")

test_that("la misma celda leída de POST /resolver y del archivo del paquete es idéntica (acnur_acg)", {
  sid <- .tpr_abrir()
  bloque <- list(id = "cruce", tipo = "cruce", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 3L),
                 consulta = list(medida = "cruce", variables = list("M4_employment"), cruce = "M5_district"))
  doc <- list(cortes = list(variables = list(), cruzar_dos = FALSE),
              paginas = list(list(id = "p1", nombre = "Uno", bloques = list(bloque))))
  invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))

  vivo <- .tpr_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("cruce")))
  expect_identical(vivo$status, 200L)
  celdas_vivo <- vivo$cuerpo$resultados$cruce$celdas

  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  datos <- grep("^datos/p1/.*\\.json$", vapply(indice$archivos, `[[`, "", "ruta"), value = TRUE)
  expect_length(datos, 1L)
  archivo <- .tablero_paquete_leer(file.path(destino, datos))
  celdas_paquete <- Find(function(x) identical(x$bloque, "cruce"), archivo$resultados)$resultado$celdas

  expect_gt(length(celdas_vivo), 10L)
  expect_identical(length(celdas_vivo), length(celdas_paquete))
  # Se empareja por código de opción y de grupo, no por posición.
  paquete_por_clave <- stats::setNames(celdas_paquete, vapply(celdas_paquete, .tpr_clave, ""))
  con_decimales <- 0L
  for (c in celdas_vivo) {
    k <- .tpr_clave(c)
    expect_true(k %in% names(paquete_por_clave), info = k)
    expect_identical(c$valor, paquete_por_clave[[k]]$valor, info = k)
    if (is.numeric(c$valor) && round(c$valor, 4) != c$valor) con_decimales <- con_decimales + 1L
  }
  # El caso no es verde por ausencia: hay celdas que 4 decimales habrían redondeado.
  expect_gt(con_decimales, 0L)
})
