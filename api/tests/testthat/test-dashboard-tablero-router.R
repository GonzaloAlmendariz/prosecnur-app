# Rutas del tablero (/api/dashboard/tablero, ADR 0151 §8) y caché de resultados (§5).
#
# Se invoca cada endpoint en proceso, como lo monta Plumber (`mount_dashboard_tablero`
# sobre `plumber::pr()`), con el cuerpo crudo y la cabecera de sesión: así pasa por
# `wrap_endpoint`, que es quien convierte un `stop_api` en status y código.

source("setup-load-all.R")

.tt_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tt_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tt_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tt_llamar <- function(sid, verbo, path, body = NULL, crudo = NULL) {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, path) && verbo %in% e$verbs, logical(1)))
  expect_length(hit, 1L)
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  if (!is.null(crudo)) req$postBody <- crudo
  if (!is.null(body)) req$postBody <- as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)
  list(status = as.integer(res$status), json = out)
}

.tt_documento <- function(cruzar_dos = FALSE) {
  list(
    identidad = list(titulo = "Resultados"),
    cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = cruzar_dos),
    paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
      list(id = "titulo", tipo = "texto", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 1L)),
      list(id = "edu", tipo = "barras", posicion = list(col = 0L, fila = 1L, ancho = 6L, alto = 2L),
           consulta = list(medida = "frecuencia", variables = list("M3_edu"))),
      list(id = "empleo", tipo = "barras", posicion = list(col = 6L, fila = 1L, ancho = 6L, alto = 2L),
           consulta = list(medida = "frecuencia", variables = list("M4_employment")))
    )))
  )
}

.tt_guardar <- function(sid, revision = 0L, documento = .tt_documento()) {
  .tt_llamar(sid, "PUT", "/api/dashboard/tablero", list(documento = documento, expected_revision = revision))
}

# --- Documento ----------------------------------------------------------------------

test_that("GET devuelve el documento normalizado y PUT guarda con la revisión vigente o responde 409", {
  sid <- .tt_abrir()
  g <- .tt_llamar(sid, "GET", "/api/dashboard/tablero")
  expect_identical(g$status, 200L)
  expect_identical(g$json$documento$revision, 0L)
  expect_identical(g$json$documento$schema, "tablero/v1")
  expect_false(isTRUE(session_get(sid)$project_dirty))

  p <- .tt_guardar(sid, 0L)
  expect_identical(p$status, 200L)
  expect_identical(p$json$documento$revision, 1L)
  expect_identical(.tt_llamar(sid, "GET", "/api/dashboard/tablero")$json$documento$revision, 1L)
  expect_true(isTRUE(session_get(sid)$project_dirty))

  viejo <- .tt_guardar(sid, 0L)
  expect_identical(viejo$status, 409L)
  expect_identical(viejo$json$error$code, "E_TABLERO_REVISION")
  expect_identical(viejo$json$error$details$current_revision, 1L)

  malo <- .tt_llamar(sid, "PUT", "/api/dashboard/tablero", crudo = "{no es json")
  expect_identical(malo$status, 400L)
  expect_identical(malo$json$error$code, "E_TABLERO_JSON")
  ajeno <- .tt_llamar(sid, "PUT", "/api/dashboard/tablero", list(documento = .tt_documento(), revision = 1L))
  expect_identical(ajeno$json$error$code, "E_BAD_REQUEST")
  tipo <- .tt_documento()
  tipo$paginas[[1]]$bloques[[2]]$tipo <- "medidor"
  expect_identical(.tt_guardar(sid, 1L, tipo)$json$error$code, "E_TABLERO_TIPO_BLOQUE")
})

# --- Resolver -----------------------------------------------------------------------

test_that("POST resolver devuelve resultados por id y exige los cortes declarados", {
  sid <- .tt_abrir()
  .tt_guardar(sid, 0L)
  r <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver",
                  list(bloques = list("edu", "titulo"), corte = list(list(variable = "M5_district", codigo = "ate"))))
  expect_identical(r$status, 200L)
  expect_identical(names(r$json$resultados), c("edu", "titulo"))
  expect_null(r$json$resultados$titulo)
  expect_identical(r$json$resultados$edu$medida, "frecuencia")
  expect_identical(r$json$resultados$edu$corte, list(list(variable = "M5_district", codigo = "ate")))
  expect_identical(r$json$revision, 1L)

  # Sin ids: todos los bloques del documento.
  todos <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list())
  expect_identical(names(todos$json$resultados), c("titulo", "edu", "empleo"))

  no_declarado <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver",
                             list(bloques = list("edu"), corte = list(list(variable = "M4_employment", codigo = "1"))))
  expect_identical(no_declarado$status, 400L)
  expect_identical(no_declarado$json$error$code, "E_TABLERO_CORTE")
  dos <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("edu"), corte = list(
    list(variable = "M5_district", codigo = "ate"), list(variable = "E2_sex", codigo = "1"))))
  expect_identical(dos$json$error$code, "E_TABLERO_CORTE")
  desconocido <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("no_existe")))
  expect_identical(desconocido$status, 404L)
  expect_identical(desconocido$json$error$code, "E_TABLERO_BLOQUE")

  # La consulta suelta del editor previsualiza con cualquier corte válido de la base.
  suelta <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(
    consultas = list(previa = list(medida = "frecuencia", variables = list("M3_edu"))),
    corte = list(list(variable = "M4_employment", codigo = "1"))))
  expect_identical(suelta$status, 200L)
  expect_identical(suelta$json$consultas$previa$corte, list(list(variable = "M4_employment", codigo = "1")))
  expect_identical(.tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver",
                              list(otra = 1L))$json$error$code, "E_BAD_REQUEST")
})

test_that("GET fuente: base, casos, peso, variables con opciones y cortes con casos", {
  sid <- .tt_abrir()
  f <- .tt_llamar(sid, "GET", "/api/dashboard/tablero/fuente")
  expect_identical(f$status, 200L)
  expect_identical(f$json$casos$cuentan, 1283L)
  expect_false(f$json$ponderado)
  vars <- stats::setNames(f$json$variables, vapply(f$json$variables, `[[`, "", "variable"))
  expect_identical(vars$D1_information$tipo, "multiple")
  expect_false(vars$D1_information$sirve_como_corte)
  expect_identical(vars$E1_age$tipo, "numerica")
  sexo <- vars$E2_sex
  expect_true(sexo$sirve_como_corte)
  expect_identical(vapply(sexo$opciones, `[[`, "", "codigo"), c("1", "2", "3"))
  cats <- stats::setNames(sexo$categorias, vapply(sexo$categorias, `[[`, "", "codigo"))
  d <- .tablero_fuente(sid)$data
  expect_identical(cats[["1"]]$n, as.integer(sum(as.character(d$E2_sex) == "1", na.rm = TRUE)))
  expect_identical(cats[["3"]]$n, 2L)
  expect_true(cats[["3"]]$menos_del_minimo)
  expect_false(cats[["1"]]$menos_del_minimo)
})

test_that("sin base analítica, resolver y fuente responden 409 E_TABLERO_SIN_BASE", {
  sid <- session_create()
  withr::defer(session_delete(sid))
  f <- .tt_llamar(sid, "GET", "/api/dashboard/tablero/fuente")
  expect_identical(f$status, 409L)
  expect_identical(f$json$error$code, "E_TABLERO_SIN_BASE")
})

test_that("un tablero sin bloques se resuelve vacío, sin base y sin error 500", {
  sid <- session_create()
  withr::defer(session_delete(sid))
  r <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", body = list())
  expect_identical(r$status, 200L)
  expect_length(r$json$resultados, 0L)
  expect_length(.tablero_bloques_por_id(list(paginas = list(list(id = "p1", bloques = list()))), character(0)), 0L)
})

# --- Caché --------------------------------------------------------------------------

.tt_contador <- function(envir = parent.frame()) {
  cuenta <- new.env()
  cuenta$n <- 0L
  original <- .tablero_resolver_consulta
  testthat::local_mocked_bindings(.tablero_resolver_consulta = function(...) {
    cuenta$n <- cuenta$n + 1L
    original(...)
  }, .env = envir)
  cuenta
}

test_that("la caché: una resolución idéntica no recalcula; cambiar lo que decide cifras o la base, sí", {
  sid <- .tt_abrir()
  .tt_guardar(sid, 0L)
  cuenta <- .tt_contador()
  corte <- list(list(variable = "M5_district", codigo = "ate"))
  a <- .tablero_resolver_documento(sid, c("edu", "empleo"), corte)
  expect_identical(cuenta$n, 2L)
  b <- .tablero_resolver_documento(sid, c("edu", "empleo"), corte)
  expect_identical(cuenta$n, 2L)
  expect_identical(b, a)
  # Otro corte es otra entrada; el bloque ya resuelto con el primero sigue en caché.
  .tablero_resolver_documento(sid, "edu", list(list(variable = "M5_district", codigo = "smp")))
  expect_identical(cuenta$n, 3L)
  .tablero_resolver_documento(sid, "edu", corte)
  expect_identical(cuenta$n, 3L)

  # Guardar sin cambiar nada que decida cifras no recalcula: la revisión no entra en la clave.
  .tt_guardar(sid, 1L)
  expect_false(is.null(.tablero_cache_estado[[sid]]))
  .tablero_resolver_documento(sid, "edu", corte)
  expect_identical(cuenta$n, 3L)
  # Guardar con otro mínimo de casos, sí: decide cifras.
  otro <- .tt_documento()
  otro$minimo_casos <- list(suprimir = 6L, insuficiente = 30L)
  .tt_guardar(sid, 2L, otro)
  .tablero_resolver_documento(sid, "edu", corte)
  expect_identical(cuenta$n, 4L)

  # Cambiar la base analítica (aquí, la ponderación de Analítica) invalida.
  cfg <- .analitica_config_get(sid)
  cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
  .analitica_config_set(sid, cfg)
  c2 <- .tablero_resolver_documento(sid, "edu", corte)
  expect_identical(cuenta$n, 5L)
  expect_true(c2$resultados$edu$ponderado)
  .tablero_resolver_documento(sid, "edu", corte)
  expect_identical(cuenta$n, 5L)
})

test_that("los resultados en caché no viajan en el .pulso ni marcan el proyecto", {
  sid <- .tt_abrir()
  .tt_guardar(sid, 0L)
  s <- session_get(sid)
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  .tablero_resolver_documento(sid, NULL, NULL)
  expect_false(is.null(.tablero_cache_estado[[sid]]))
  expect_false(isTRUE(session_get(sid)$project_dirty))

  dir <- withr::local_tempdir()
  ruta <- file.path(dir, "con-cache.pulso")
  build_pulso(sid, ruta, project_name = "con-cache")
  x <- withr::local_tempdir()
  zip::unzip(ruta, files = "state.rds", exdir = x)
  state <- readRDS(file.path(x, "state.rds"))
  expect_identical(state$dashboard_tablero$revision, 1L)
  expect_false(any(grepl("tablero_cache", names(state))))
  # Ningún resultado resuelto (con sus celdas) quedó dentro del estado.
  # Ninguna clave nueva del estado lleva resultados: las del tablero son solo el documento.
  expect_identical(grep("tablero", names(state), value = TRUE), "dashboard_tablero")
  expect_false(any(grepl("celdas", names(unlist(state$dashboard_tablero, recursive = TRUE)), fixed = TRUE)))
})

# --- Paquete ----------------------------------------------------------------------

test_that("POST paquete lanza el job con el formato de los demás y rechaza un tablero sin páginas", {
  sid <- .tt_abrir()
  captura <- new.env()
  local_mocked_bindings(job_submit = function(sid, kind, func, args = list(), result_filename = NULL,
                                              on_complete = NULL, on_cleanup = NULL, ...) {
    captura$kind <- kind
    captura$func <- func
    captura$args <- args
    captura$result_filename <- result_filename
    captura$on_cleanup <- on_cleanup
    "job-tablero"
  })
  vacio <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete")
  expect_identical(vacio$status, 409L)
  expect_identical(vacio$json$error$code, "E_TABLERO_PAQUETE_VACIO")
  expect_null(captura$kind)

  .tt_guardar(sid, 0L)
  r <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete")
  expect_identical(r$status, 200L)
  expect_identical(r$json, list(ok = TRUE, job_id = "job-tablero", kind = "dashboard.tablero_paquete"))
  expect_identical(attr(captura$func, "prosecnur_job_function_name"), "tablero_paquete_job_runner")
  expect_true(file.exists(captura$args$state_path))
  expect_match(captura$result_filename, "\\.zip$")
  expect_match(captura$result_filename, "Resultados", fixed = TRUE)
  # Sin cuerpo, zip.
  expect_identical(captura$args$formato, "zip")
  # El snapshot de la sesión se borra en cualquier final.
  captura$on_cleanup(list())
  expect_false(file.exists(captura$args$state_path))
})

test_that("POST paquete con {formato: \"html\"} lanza el HTML único; otro valor o un campo de más es 400; sin visor, 409", {
  sid <- .tt_abrir()
  captura <- new.env()
  local_mocked_bindings(job_submit = function(sid, kind, func, args = list(), result_filename = NULL,
                                              on_complete = NULL, on_cleanup = NULL, ...) {
    captura$args <- args
    captura$result_filename <- result_filename
    on_cleanup(list())
    "job-html"
  })
  visor <- withr::local_tempdir()
  writeLines(c("<html><head>", "<script defer src=\"./visor.js\"></script>", "<link rel=\"stylesheet\" href=\"./visor.css\">",
               "</head><body>", "</body></html>"), file.path(visor, "index.html"))
  writeLines("window.__v = 1;", file.path(visor, "visor.js"))
  writeLines(".v{margin:0}", file.path(visor, "visor.css"))
  local_mocked_bindings(.tablero_paquete_visor_origen = function() list(dir = visor, archivos = c("index.html", "visor.css", "visor.js")))
  .tt_guardar(sid, 0L)
  r <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete", body = list(formato = "html"))
  expect_identical(r$status, 200L)
  expect_identical(r$json$kind, "dashboard.tablero_paquete")
  expect_identical(captura$args$formato, "html")
  expect_match(captura$result_filename, "\\.html$")
  z <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete", body = list(formato = "zip"))
  expect_identical(z$status, 200L)
  expect_identical(captura$args$formato, "zip")
  expect_match(captura$result_filename, "\\.zip$")

  captura$args <- NULL
  for (malo in list(list(formato = "pdf"), list(formato = 1L), list(formato = list("html")))) {
    e <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete", body = malo)
    expect_identical(e$status, 400L)
    expect_identical(e$json$error$code, "E_BAD_REQUEST")
    expect_identical(e$json$error$details$campo, "formato")
  }
  ajeno <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete", body = list(formato = "html", destino = "x"))
  expect_identical(ajeno$status, 400L)
  expect_identical(ajeno$json$error$details$campo, "destino")
  expect_null(captura$args)

  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sin <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/paquete", body = list(formato = "html"))
  expect_identical(sin$status, 409L)
  expect_identical(sin$json$error$code, "E_TABLERO_HTML_SIN_VISOR")
  expect_null(captura$args)
})

test_that("GET paquete/resumen cuenta estados y estima sin escribir nada", {
  sid <- .tt_abrir()
  .tt_guardar(sid, 0L, .tt_documento(cruzar_dos = TRUE))
  antes <- length(session_get(sid)$files %||% list())
  r <- .tt_llamar(sid, "GET", "/api/dashboard/tablero/paquete/resumen")
  expect_identical(r$status, 200L)
  expect_identical(r$json$paginas, 1L)
  expect_identical(r$json$bloques, 3L)
  # M5_district (6) y E2_sex (3), cruzados: 1 + 9 + 18.
  expect_identical(r$json$estados, 28L)
  expect_false(r$json$pasa_tope)
  # 28 estados más los 2 archivos de "Comparar por" de la página, que el resumen cuenta desde e74c01d98.
  expect_identical(r$json$archivos_de_datos, 30L)
  # Cada archivo de datos viaja también como .js: el peso estimado cuenta los dos.
  expect_identical(r$json$archivos_js, 31L)
  expect_identical(r$json$peso_estimado_bytes, as.integer(round(2 * 30 * TABLERO_PUBLICAR_BYTES_POR_ARCHIVO)))
  expect_equal(r$json$segundos_estimados,
               round(TABLERO_PUBLICAR_SEG_BASE + 30 * TABLERO_PUBLICAR_SEG_POR_ARCHIVO, 1))
  expect_identical(length(session_get(sid)$files %||% list()), antes)
})

# --- Modo público -------------------------------------------------------------------

# Las rutas salen del router montado, no de una lista escrita a mano (K8 de la revisión de contratos del
# 2026-11-25: la lista tenía 6 rutas y no traía /mapa/grupos ni /diferencias). Una ruta nueva entra sola.
.tt_rutas_montadas <- function() {
  endpoints <- unlist(mount_dashboard_tablero(plumber::pr())$endpoints, recursive = FALSE)
  do.call(rbind, lapply(endpoints, function(e) data.frame(verbo = e$verbs, ruta = e$path, stringsAsFactors = FALSE)))
}

# Una petición como la recibe Plumber, sin cuerpo: pasa por los filtros antes de llegar a la ruta.
.tt_peticion_publica <- function(pr, verbo, ruta) {
  vacio <- raw(0)
  entrada <- list(read = function(...) vacio, rewind = function() invisible(0), read_lines = function(...) "")
  req <- as.environment(list(REQUEST_METHOD = verbo, PATH_INFO = ruta, QUERY_STRING = "", HTTP_X_PULSO_SESSION = "sin-sesion",
                             HEADERS = c(`x-pulso-session` = "sin-sesion"), rook.input = entrada))
  r <- pr$call(req)
  list(status = as.integer(r$status), cuerpo = paste(as.character(r$body), collapse = ""))
}

test_that("ninguna ruta montada del tablero responde en modo público, y el tablero se monta fuera de esa rama", {
  withr::local_envvar(PULSO_PUBLIC_MODE = "1")
  rutas <- .tt_rutas_montadas()
  # Todo lo que monta el router vive bajo su prefijo, y están las rutas que la lista de antes no traía.
  expect_true(all(startsWith(rutas$ruta, "/api/dashboard/tablero")))
  expect_gte(nrow(rutas), 20L)
  expect_true(all(c("POST /api/dashboard/tablero/mapa/grupos", "POST /api/dashboard/tablero/diferencias",
                    "GET /api/dashboard/tablero", "PUT /api/dashboard/tablero") %in% paste(rutas$verbo, rutas$ruta)))
  # Ninguna entrada de la lista del modo público es del tablero, tampoco una que aún no esté montada.
  expect_false(any(grepl(" /api/dashboard/tablero", PUBLIC_MODE_WHITELIST, fixed = TRUE)))
  pr <- apply_public_mode_filter(mount_dashboard_tablero(plumber::pr()))
  for (i in seq_len(nrow(rutas))) {
    verbo <- rutas$verbo[[i]]
    # Una ruta con parámetro se prueba como está declarada y con un valor en su lugar.
    for (ruta in unique(c(rutas$ruta[[i]], gsub("<[^>]+>", "x", rutas$ruta[[i]])))) {
      info <- paste(verbo, ruta)
      expect_false(public_request_allowed(verbo, ruta), info = info)
      r <- .tt_peticion_publica(pr, verbo, ruta)
      expect_identical(r$status, 403L, info = info)
      expect_match(r$cuerpo, "E_FORBIDDEN_PUBLIC", fixed = TRUE, info = info)
    }
  }
  fuente <- readLines(testthat::test_path("..", "..", "R", "plumber_app.R"), warn = FALSE)
  inicio <- grep("if (is_public_mode())", fuente, fixed = TRUE)[[1]]
  fin <- inicio + grep("^\\s*\\} else \\{", fuente[inicio:length(fuente)])[[1]] - 1L
  expect_false(any(grepl("mount_dashboard_tablero", fuente[inicio:fin], fixed = TRUE)))
  expect_true(any(grepl("mount_dashboard_tablero(pr)", fuente[(fin + 1L):length(fuente)], fixed = TRUE)))
})

test_that("todas las rutas del tablero usan su serializador: un NULL sale como null y no como {}", {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  rutas <- Filter(function(e) startsWith(e$path, "/api/dashboard/tablero"), endpoints)
  expect_gte(length(rutas), 6L)
  for (e in rutas) {
    expect_true(is.function(e$serializer), info = e$path)
    res <- new.env(parent = emptyenv())
    res$setHeader <- function(...) invisible(NULL)
    res$toResponse <- function() list(body = res$body)
    out <- e$serializer(list(a = NULL, b = stats::setNames(list(), character(0)), c = list()), list(), res,
                        function(req, res, err) stop(err))
    expect_identical(as.character(out$body), '{"a":null,"b":{},"c":[]}', info = e$path)
  }
})

# --- Plantillas y filtro de página (etapa E1) -----------------------------------------------

test_that("POST /plantilla devuelve un documento válido sin guardarlo; una clave desconocida es 400", {
  sid <- .tt_abrir()
  p <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/plantilla", list(clave = "panorama"))
  expect_identical(p$status, 200L)
  expect_true(isTRUE(p$json$ok))
  doc <- p$json$documento
  expect_identical(.tablero_normalizar(doc), doc)
  expect_identical(doc$paginas[[1]]$id, "panorama")
  expect_true(is.list(p$json$avisos))
  # No guarda ni marca el proyecto.
  expect_null(session_get(sid)$dashboard_tablero)
  expect_false(isTRUE(session_get(sid)$project_dirty))
  # La revisión del documento es la vigente: con ella se guarda.
  g <- .tt_guardar(sid, doc$revision, doc)
  expect_identical(g$status, 200L)

  malo <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/plantilla", list(clave = "informe"))
  expect_identical(malo$status, 400L)
  expect_identical(malo$json$error$code, "E_TABLERO_PLANTILLA")
  extra <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/plantilla", list(clave = "blanco", guardar = TRUE))
  expect_identical(extra$status, 400L)
})

test_that("POST /resolver de un documento guardado con filtro de página publica la cifra filtrada (etapa E3)", {
  sid <- .tt_abrir()
  doc <- .tt_documento()
  doc$paginas[[1]]$filtro <- list(variable = "M3_edu", codigo = "3")
  doc$agrupaciones <- list(M4_employment = list(list(id = "_otros", etiqueta = "Otros", codigos = list("98", "99"))))
  doc$paginas[[1]]$bloques[[3]]$consulta$comparar_total <- TRUE
  expect_identical(.tt_guardar(sid, 0L, doc)$status, 200L)
  fuente <- .tablero_fuente(sid)
  n_edu3 <- as.integer(sum(as.character(fuente$data$M3_edu) == "3"))
  r <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("edu", "empleo")))
  expect_identical(r$status, 200L)
  json <- jsonlite::fromJSON(.tablero_cuerpo_json(r$json), simplifyVector = FALSE)
  expect_identical(json$resultados$empleo$base, n_edu3)
  expect_identical(json$resultados$empleo$corte, list(list(variable = "M3_edu", codigo = "3")))
  # Agrupaciones y comparación con el total viajan por la ruta.
  expect_identical(json$resultados$empleo$grupos[[1]]$codigo, "_otros")
  expect_identical(json$resultados$empleo$total$base, 1283L)
  expect_true("valor_total" %in% names(json$resultados$empleo$celdas[[1]]))
  # La consulta suelta del editor también recibe las agrupaciones del documento.
  suelta <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(
    consultas = list(previa = list(medida = "conteo", items = list(
      list(id = "i_otros", medida = "frecuencia", variables = list("M4_employment"), codigo = "_otros"))))))
  expect_identical(suelta$status, 200L)
  expect_identical(suelta$json$consultas$previa$partes[[1]]$resultado$grupos[[1]]$codigo, "_otros")
  # Con dos filtros del lector la cifra sumaría tres variables con el de la página: 400 con su código.
  .tt_guardar(sid, 1L, modifyList(doc, list(cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = TRUE))))
  tres <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("edu"), corte = list(
    list(variable = "M5_district", codigo = "ate"), list(variable = "E2_sex", codigo = "1"))))
  expect_identical(tres$status, 400L)
  expect_identical(tres$json$error$code, "E_TABLERO_CORTE")
  expect_identical(tres$json$error$details$tope, 2L)
})

# --- Partes (etapa E2) ----------------------------------------------------------------------

test_that("POST /resolver con fila de cifras y escala devuelve partes por ítem y por pregunta; el tope es 400", {
  sid <- .tt_abrir()
  doc <- .tt_documento()
  doc$paginas[[1]]$bloques[[4]] <- list(id = "cifras", tipo = "fila_cifras",
    posicion = list(col = 0L, fila = 3L, ancho = 12L, alto = 2L),
    consulta = list(medida = "conteo", items = list(
      list(id = "i_casos", medida = "conteo", variables = list(), codigo = NULL),
      list(id = "i_mujeres", medida = "frecuencia", variables = list("E2_sex"), codigo = "2"))))
  doc$paginas[[1]]$bloques[[5]] <- list(id = "escala", tipo = "escala",
    posicion = list(col = 0L, fila = 5L, ancho = 12L, alto = 3L),
    consulta = list(medida = "frecuencia", variables = list("A1_leg", "A7_trust")))
  expect_identical(.tt_guardar(sid, 0L, doc)$status, 200L)
  corte <- list(list(variable = "E2_sex", codigo = "2"))
  r <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("cifras", "escala"), corte = corte))
  expect_identical(r$status, 200L)
  # El cuerpo que escribe la ruta, leído como lo lee el navegador.
  json <- jsonlite::fromJSON(.tablero_cuerpo_json(r$json), simplifyVector = FALSE)
  cifras <- json$resultados$cifras
  expect_identical(vapply(cifras$partes, `[[`, "", "clave"), c("i_casos", "i_mujeres"))
  expect_identical(cifras$celdas, list())
  expect_null(cifras$base)
  expect_identical(cifras$orden_filas, "consulta")
  mujeres <- cifras$partes[[2]]$resultado
  # La cifra de E2_sex no se parte por E2_sex: va sin filtro y lo avisa.
  expect_identical(mujeres$corte, list())
  expect_true("sin_su_propio_filtro" %in% vapply(mujeres$avisos, `[[`, "", "codigo"))
  expect_identical(cifras$partes[[1]]$resultado$corte, corte)
  escala <- json$resultados$escala
  expect_identical(vapply(escala$partes, `[[`, "", "clave"), c("A1_leg", "A7_trust"))
  for (pt in escala$partes) expect_identical(pt$resultado$corte, corte)
  # Un bloque de una sola pregunta no lleva la clave `partes`.
  edu <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(bloques = list("edu")))
  expect_false("partes" %in% names(jsonlite::fromJSON(.tablero_cuerpo_json(edu$json), simplifyVector = FALSE)$resultados$edu))

  # La consulta suelta del editor también va por partes, y el tope responde 400 con su código.
  suelta <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(
    consultas = list(previa = list(medida = "frecuencia", variables = list("A1_leg", "A2_leg_inv")))))
  expect_identical(suelta$status, 200L)
  expect_length(suelta$json$consultas$previa$partes, 2L)
  items <- lapply(seq_len(TABLERO_MAX_ITEMS + 1L), function(i)
    list(id = paste0("i", i), medida = "conteo", variables = list(), codigo = NULL))
  tope <- .tt_llamar(sid, "POST", "/api/dashboard/tablero/resolver", list(
    consultas = list(previa = list(medida = "conteo", items = items))))
  expect_identical(tope$status, 400L)
  expect_identical(tope$json$error$code, "E_TABLERO_CONSULTA")
  expect_identical(tope$json$error$details$tope, TABLERO_MAX_ITEMS)
})

# --- GET /fuente con filtro (contrato comparar-guardar-publicar, sección 6) ----------------------

# GET por el enrutador de Plumber, con la cadena de consulta tal como llega por HTTP: así se
# prueba que la ruta lee `filtro` (un handler con `...` se tragaría un parámetro que no lee).
.tt_get_http <- function(sid, path, query = "") {
  pr <- mount_dashboard_tablero(plumber::pr())
  req <- new.env(parent = emptyenv())
  req$REQUEST_METHOD <- "GET"
  req$PATH_INFO <- path
  req$QUERY_STRING <- query
  req$HTTP_X_PULSO_SESSION <- sid
  req$rook.input <- local({ e <- new.env(); e$read <- function(...) raw(0); e$rewind <- function() invisible(0L)
                            e$read_lines <- function(...) character(0); e })
  out <- pr$call(req)
  cuerpo <- if (is.raw(out$body)) rawToChar(out$body) else paste(as.character(out$body), collapse = "")
  list(status = as.integer(out$status), json = jsonlite::fromJSON(cuerpo, simplifyVector = FALSE))
}

.tt_n_de <- function(variables, variable) {
  v <- Filter(function(x) identical(x$variable, variable), variables)[[1]]
  stats::setNames(vapply(v$categorias, function(c) as.integer(c$n), 0L), vapply(v$categorias, `[[`, "", "codigo"))
}

test_that("GET fuente?filtro=: los n de cada categoría cuentan los casos del filtro; sin él, la respuesta de hoy", {
  sid <- .tt_abrir()
  sin <- .tt_get_http(sid, "/api/dashboard/tablero/fuente")
  expect_identical(sin$status, 200L)
  expect_null(sin$json$filtro)
  con <- .tt_get_http(sid, "/api/dashboard/tablero/fuente", "filtro=E2_sex%3A2")
  expect_identical(con$status, 200L)
  esperado <- .tablero_fuente_respuesta(sid, filtro = list(list(variable = "E2_sex", codigo = "2")))
  n_con <- .tt_n_de(con$json$variables, "M3_edu")
  expect_identical(n_con, .tt_n_de(esperado$variables, "M3_edu"))
  expect_false(identical(n_con, .tt_n_de(sin$json$variables, "M3_edu")))
  expect_identical(con$json$filtro, list(list(variable = "E2_sex", codigo = "2")))
  # La lista de categorías no cambia con el filtro.
  expect_identical(names(n_con), names(.tt_n_de(sin$json$variables, "M3_edu")))
  # Dos pares separados por coma, con el `:` sin codificar.
  dos <- .tt_get_http(sid, "/api/dashboard/tablero/fuente", "filtro=E2_sex:2,M3_edu:3")
  expect_identical(dos$status, 200L)
  expect_identical(length(dos$json$filtro), 2L)
  # Dos opciones de la misma pregunta son un filtro con varias opciones (O), no un error.
  varias <- .tt_get_http(sid, "/api/dashboard/tablero/fuente", "filtro=E2_sex:1,E2_sex:2")
  expect_identical(varias$status, 200L)
  # Sin el parámetro es lo mismo que la función sin filtro.
  expect_identical(.tt_n_de(sin$json$variables, "M3_edu"), .tt_n_de(.tablero_fuente_respuesta(sid)$variables, "M3_edu"))
})

test_that("GET fuente?filtro= mal escrito responde 400 E_TABLERO_CORTE con su causa", {
  sid <- .tt_abrir()
  for (q in c("filtro=E2_sex", "filtro=E2_sex%3A", "filtro=%3A2", "filtro=E2_sex:1,M3_edu:2,M4_employment:1",
              "filtro=NO_EXISTE:1", "filtro=D1_information:1", "filtro=E2_sex:99")) {
    r <- .tt_get_http(sid, "/api/dashboard/tablero/fuente", q)
    expect_identical(r$status, 400L, info = q)
    expect_identical(r$json$error$code %||% r$json$code, "E_TABLERO_CORTE", info = q)
  }
})

test_that(".tablero_param_filtro parte cada par en el primer ':'", {
  expect_null(.tablero_param_filtro(NULL))
  expect_null(.tablero_param_filtro(""))
  expect_identical(.tablero_param_filtro("E2_sex:2"), list(list(variable = "E2_sex", codigo = "2")))
  expect_identical(.tablero_param_filtro("hora:10:30"), list(list(variable = "hora", codigo = "10:30")))
  expect_identical(.tablero_param_filtro(" a : 1 , b:2 "),
                   list(list(variable = "a", codigo = "1"), list(variable = "b", codigo = "2")))
})
