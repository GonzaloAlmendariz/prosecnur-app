# Publicados del tablero que siguen junto al proyecto (dashboard_tablero_publicados_carpeta.R).
#
# Lo que fija este archivo:
#   1. Un zip y un HTML único publicados en una sesión siguen en la lista después de cerrar y volver a abrir
#      el proyecto: GET /publicados los lee de Entregables/Dashboard con su fecha, su peso y las cifras de su
#      índice, `origen: "carpeta"` y `alcance: "proyecto"`, y se descargan desde esa ruta. Pedir la lista dos
#      veces no los repite ni marca el proyecto como modificado, y el .pulso no los lleva.
#   2. En la carpeta, solo los archivos con el nombre del tablero son publicados; uno con ese nombre que no se
#      puede leer se lista no disponible y con su aviso.
#   3. Sin proyecto guardado no hay carpeta que leer: `alcance: "sesion"`.
#
# El trabajo de publicar se corre en proceso, como en test-dashboard-tablero-publicar.R.

source("setup-load-all.R")

.tpk_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

# Copia del proyecto de referencia en una carpeta temporal: es la "carpeta del proyecto".
.tpk_copia <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tpk_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  dir <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(dir, "ref.pulso"))
  file.path(dir, "ref.pulso")
}

.tpk_abrir <- function(path, envir = parent.frame()) {
  ld <- suppressMessages(load_pulso(path))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tpk_doc <- function() {
  list(identidad = list(titulo = "Resultados ola 1"),
       cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
       paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
         list(id = "edu", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 2L),
              consulta = list(medida = "frecuencia", variables = list("M3_edu")))))))
}

.tpk_visor <- function(envir = parent.frame()) {
  d <- withr::local_tempdir(.local_envir = envir)
  writeLines(c("<!doctype html>", "<html lang=\"es\">", "  <head>", "    <title>Tablero</title>",
               "    <script defer src=\"./visor.js\"></script>", "    <link rel=\"stylesheet\" href=\"./visor.css\">",
               "  </head>", "  <body>", "    <div id=\"visor\"></div>", "  </body>", "</html>"), file.path(d, "index.html"))
  writeLines("window.__visor = 1;", file.path(d, "visor.js"))
  writeLines(".visor{margin:0}", file.path(d, "visor.css"))
  list(dir = d, archivos = c("index.html", "visor.css", "visor.js"))
}

# El trabajo y su cierre como los corre el job (worker y luego on_complete).
.tpk_publicar <- function(sid, formato = "zip") {
  s <- session_get(sid)
  filename <- .export_filename(sid, if (formato == "html") TABLERO_HTML_ENTREGABLE else TABLERO_PUBLICAR_ENTREGABLE,
                               formato, detalle = .tablero_leer(s)$identidad$titulo)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  result_path <- file.path(s$dir, "jobs", paste0("job__", filename))
  dir.create(dirname(result_path), recursive = TRUE, showWarnings = FALSE)
  state_path <- job_save_rds(sid, "tablero_paquete_estado", s)
  datos <- tablero_paquete_job_runner(sid, state_path, carpeta, result_path, tempfile(fileext = ".progress"), formato = formato)
  .tablero_publicar_on_complete(sid, filename, carpeta, formato)(list(result_data = datos, result_path = result_path))
}

.tpk_get_publicados <- function(sid) {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, "/api/dashboard/tablero/publicados") && "GET" %in% e$verbs,
                      logical(1)))
  expect_length(hit, 1L)
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)
  list(status = as.integer(res$status), json = jsonlite::fromJSON(.tablero_cuerpo_json(out), simplifyVector = FALSE))
}

test_that("un zip y un HTML publicados siguen en la lista al volver a abrir el proyecto, leídos de Entregables/Dashboard (acnur_acg)", {
  pulso <- .tpk_copia()
  visor <- .tpk_visor()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)

  # Primera sesión: publica un zip y un HTML; las copias quedan junto al proyecto.
  sid1 <- .tpk_abrir(pulso)
  .tablero_guardar(sid1, .tpk_doc(), 0L)
  zip <- .tpk_publicar(sid1, "zip")
  html <- .tpk_publicar(sid1, "html")
  copias <- c(html = html$guardado_en, zip = zip$guardado_en)
  expect_true(all(file.exists(copias)))
  expect_identical(normalizePath(dirname(copias), mustWork = TRUE),
                   rep(normalizePath(file.path(dirname(pulso), "Entregables", "Dashboard")), 2L))
  antes <- .tpk_get_publicados(sid1)$json
  expect_identical(antes$alcance, "proyecto")
  # Los de la sesión no se duplican con su propia copia en la carpeta.
  expect_length(antes$publicados, 2L)
  expect_identical(unique(vapply(antes$publicados, `[[`, "", "origen")), "sesion")
  expect_identical(.tablero_publicados_desde_carpeta(sid1)$registrados, 0L)
  # Las combinaciones de filtro de cada publicado, como las lee la sesión que lo publicó.
  combinaciones <- stats::setNames(vapply(antes$publicados, function(p) as.integer(p$combinaciones), integer(1)),
                                   vapply(antes$publicados, `[[`, "", "formato"))
  session_delete(sid1)

  # El proyecto se vuelve a abrir: la sesión nueva no tiene registro, la carpeta sí tiene los archivos.
  sid2 <- .tpk_abrir(pulso)
  kinds <- vapply(session_get(sid2)$files %||% list(), function(m) as.character(m$kind %||% ""), "")
  expect_false(any(kinds %in% c(TABLERO_PUBLICAR_ENTREGABLE, TABLERO_HTML_ENTREGABLE)))
  sucio <- isTRUE(session_get(sid2)$project_dirty)
  r <- .tpk_get_publicados(sid2)
  expect_identical(r$status, 200L)
  expect_identical(r$json$alcance, "proyecto")
  pub <- r$json$publicados
  expect_length(pub, 2L)
  por_archivo <- stats::setNames(pub, vapply(pub, `[[`, "", "archivo"))
  expect_setequal(names(por_archivo), basename(copias))
  for (fmt in c("zip", "html")) {
    p <- por_archivo[[basename(copias[[fmt]])]]
    expect_identical(p$formato, fmt)
    expect_identical(p$origen, "carpeta")
    expect_true(p$disponible)
    expect_identical(p$paginas, 1L)
    expect_identical(p$bloques, 1L)
    expect_identical(p$combinaciones, combinaciones[[fmt]])
    expect_identical(p$peso_bytes, as.integer(file.size(copias[[fmt]])))
    expect_identical(p$fecha, format(file.mtime(copias[[fmt]]), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))
    expect_identical(normalizePath(p$guardado_en), normalizePath(copias[[fmt]]))
    # Se descarga desde la carpeta, sin copiarlo a la sesión.
    expect_identical(normalizePath(get_file(sid2, p$file_id)$path), normalizePath(copias[[fmt]]))
  }
  expect_identical(r$json$avisos, list())
  # Pedir la lista otra vez no repite nada ni marca el proyecto como modificado.
  otra <- .tpk_get_publicados(sid2)$json
  expect_setequal(vapply(otra$publicados, `[[`, "", "file_id"), vapply(pub, `[[`, "", "file_id"))
  expect_identical(isTRUE(session_get(sid2)$project_dirty), sucio)
  # El .pulso guardado no lleva los publicados.
  guardado <- file.path(withr::local_tempdir(), "guardado.pulso")
  build_pulso(sid2, guardado)
  en_pulso <- zip::zip_list(guardado)$filename
  expect_false(any(grepl("Tablero_HTML|Paquete_del_tablero", en_pulso, ignore.case = TRUE)))
})

test_that("en la carpeta solo cuentan los nombres del tablero; uno ilegible se lista no disponible con su aviso", {
  pulso <- .tpk_copia()
  sid <- .tpk_abrir(pulso)
  carpeta <- file.path(dirname(pulso), "Entregables", "Dashboard")
  dir.create(carpeta, recursive = TRUE)
  writeLines("x", file.path(carpeta, "ref_Base_de_datos_del_dashboard_08_12_26.xlsx"))
  writeLines("x", file.path(carpeta, "notas.txt"))
  writeLines("x", file.path(carpeta, "Tablero_HTML.html"))
  roto <- "ref_Paquete_del_tablero_Resultados_08_12_26_2.zip"
  writeLines("no es un zip", file.path(carpeta, roto))
  expect_identical(basename(.tablero_publicados_archivos(carpeta)$path), roto)
  r <- .tpk_get_publicados(sid)$json
  expect_length(r$publicados, 1L)
  expect_identical(r$publicados[[1]]$archivo, roto)
  expect_identical(r$publicados[[1]]$formato, "zip")
  expect_false(r$publicados[[1]]$disponible)
  expect_null(r$publicados[[1]]$paginas)
  expect_length(r$avisos, 1L)
  expect_identical(r$avisos[[1]]$codigo, "paquete_sin_archivo")
  expect_match(r$avisos[[1]]$mensaje, "Entregables/Dashboard junto al proyecto", fixed = TRUE)
})

test_that("sin proyecto guardado no hay carpeta que leer y el alcance es la sesión", {
  pulso <- .tpk_copia()
  sid <- .tpk_abrir(pulso)
  carpeta <- file.path(dirname(pulso), "Entregables", "Dashboard")
  dir.create(carpeta, recursive = TRUE)
  writeLines("x", file.path(carpeta, "ref_Tablero_HTML_Resultados_08_12_26.html"))
  session_set_cache(sid, "project_path", NULL)
  r <- .tpk_get_publicados(sid)$json
  expect_identical(r$alcance, "sesion")
  expect_identical(r$publicados, list())
})

test_that("un zip o un HTML armado antes del último cambio del tablero se lista como desactualizado (acnur_acg)", {
  pulso <- .tpk_copia()
  visor <- .tpk_visor()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)
  sid <- .tpk_abrir(pulso)
  withr::defer(session_delete(sid))
  rev <- .tablero_guardar(sid, .tpk_doc(), 0L)$revision
  .tpk_publicar(sid, "zip")
  .tpk_publicar(sid, "html")
  pub <- .tpk_get_publicados(sid)$json$publicados
  expect_length(pub, 2L)
  for (p in pub) {
    expect_identical(p$revision, as.integer(rev), info = p$formato)
    expect_false(p$desactualizado, info = p$formato)
    # El título sale del archivo: un paquete leído de la carpeta no queda solo con su nombre.
    expect_identical(p$titulo, "Resultados ola 1", info = p$formato)
  }
  # El analista cambia el tablero: los dos publicados quedan atrás.
  doc <- .tablero_leer(session_get(sid)); doc$identidad$titulo <- "Otro título"
  .tablero_guardar(sid, doc, rev)
  for (p in .tpk_get_publicados(sid)$json$publicados) expect_true(p$desactualizado, info = p$formato)
  # Un archivo que no se lee no se declara desactualizado.
  expect_identical(.tablero_publicado_revision(tempfile(), "zip"), NA_integer_)
  expect_identical(.tablero_publicado_documento(tempfile(), "zip")$titulo, NA_character_)
  expect_false(.tablero_publicado_desactualizado(NA_integer_, 5L))
})
