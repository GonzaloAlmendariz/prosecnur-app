# Publicación del tablero en segundo plano (ADR 0151 §10): el trabajo del job,
# su cierre en el proceso principal y el resumen previo.
#
# El trabajo se corre EN PROCESO, sin callr: es la misma función que el worker
# vuelve a resolver por nombre. Lo que el worker añade (cargar el paquete y el
# locale UTF-8) es de jobs.R y tiene sus propios tests; no se ejercita aquí
# porque exigiría el paquete instalado.

source("setup-load-all.R")

.tpu_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tpu_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tpu_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpu_doc <- function(identidad = list(titulo = "Resultados ola 1"), cruzar_dos = TRUE) {
  bl <- function(id, col, consulta) list(id = id, tipo = "barras",
                                         posicion = list(col = col, fila = 0L, ancho = 6L, alto = 2L), consulta = consulta)
  list(identidad = identidad,
       cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = cruzar_dos),
       paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
         bl("edu", 0L, list(medida = "frecuencia", variables = list("M3_edu"))),
         bl("info", 6L, list(medida = "multiple", variables = list("D1_information")))))))
}

# Visor simulado para el HTML único: el CI de R no tiene api/inst/visor.
.tpu_visor <- function(envir = parent.frame()) {
  d <- withr::local_tempdir(.local_envir = envir)
  writeLines(c("<!doctype html>", "<html lang=\"es\">", "  <head>", "    <title>Tablero</title>",
               "    <script defer src=\"./visor.js\"></script>", "    <link rel=\"stylesheet\" href=\"./visor.css\">",
               "  </head>", "  <body>", "    <div id=\"visor\"></div>", "  </body>", "</html>"), file.path(d, "index.html"))
  writeLines("window.__visor = 1;", file.path(d, "visor.js"))
  writeLines(".visor{margin:0}", file.path(d, "visor.css"))
  list(dir = d, archivos = c("index.html", "visor.css", "visor.js"))
}

# Corre el trabajo y su cierre como lo haría el job: worker y luego on_complete.
.tpu_publicar <- function(sid, formato = "zip") {
  s <- session_get(sid)
  documento <- .tablero_leer(s)
  filename <- .export_filename(sid, if (formato == "html") "dashboard_tablero_html" else "dashboard_tablero_paquete",
                               formato, detalle = documento$identidad$titulo)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  result_path <- file.path(s$dir, "jobs", paste0("job__", filename))
  dir.create(dirname(result_path), recursive = TRUE, showWarnings = FALSE)
  progress_path <- tempfile(fileext = ".progress")
  fases <- character(0)
  escritor <- job_progress_writer(progress_path)
  local_mocked_bindings(job_progress_writer = function(path) {
    function(phase = "running", ...) { fases <<- c(fases, phase); escritor(phase, ...) }
  }, .env = parent.frame())
  state_path <- job_save_rds(sid, "tablero_paquete_estado", s)
  datos <- tablero_paquete_job_runner(sid, state_path, carpeta, result_path, progress_path, formato = formato)
  zip_antes <- file.exists(result_path)
  publico <- .tablero_publicar_on_complete(sid, filename, carpeta, formato)(list(result_data = datos, result_path = result_path))
  list(datos = datos, publico = publico, carpeta = carpeta, result_path = result_path,
       filename = filename, fases = fases, zip_en_jobs = zip_antes)
}

test_that("el trabajo arma la carpeta y el zip, el zip trae exactamente lo del índice y queda registrado", {
  sid <- .tpu_abrir()
  .tablero_guardar(sid, .tpu_doc(), 0L)
  out <- .tpu_publicar(sid)
  expect_true(out$datos$ok)
  expect_true(out$zip_en_jobs)
  expect_true(out$publico$ok)
  expect_identical(out$publico$formato, "zip")
  expect_true("html" %in% names(out$publico))
  expect_null(out$publico$html)
  expect_identical(out$publico$carpeta, basename(out$carpeta))
  expect_false(grepl("/", out$publico$carpeta, fixed = TRUE))

  # La carpeta queda y el índice declara cada archivo.
  ix <- .tablero_paquete_leer(file.path(out$carpeta, "indice.json"))
  expect_identical(ix$resumen$estados, 28L)
  declarados <- c("indice.json", "indice.js", vapply(ix$archivos, function(a) a$ruta, ""))

  # El zip se registró como entregable de la sesión y trae lo mismo que la carpeta.
  meta <- session_get(sid)$files[[out$publico$file_id]]
  expect_identical(meta$kind, "dashboard_tablero_paquete")
  expect_true(file.exists(meta$path))
  expect_identical(meta$original_name, out$filename)
  # Contrato de entregable (ADR 0133): rótulo y módulo del catálogo en la respuesta.
  expect_identical(out$publico$rotulo, "Paquete del tablero")
  expect_true(is.character(out$publico$modulo) && nzchar(out$publico$modulo))
  expect_true(isTRUE(.entregable_fila("dashboard_tablero_paquete")$guardar))
  expect_identical(out$publico$size, as.integer(file.size(meta$path)))
  expect_false(file.exists(out$result_path))
  en_zip <- zip::zip_list(meta$path)$filename
  archivos_zip <- en_zip[!grepl("/$", en_zip)]
  expect_setequal(archivos_zip, declarados)
  # Cada entrada una sola vez: un zip con entradas repetidas abre en casi todos
  # los lectores, pero uno estricto lo rechaza.
  expect_identical(anyDuplicated(en_zip), 0L)
  expect_length(archivos_zip, length(declarados))
  expect_true(any(grepl("^recursos/?$", en_zip)))

  # Nombre: título sin caracteres raros y fecha.
  expect_match(out$filename, "_Resultados_ola_1_[0-9]{2}_[0-9]{2}_[0-9]{2}\\.zip$")
  # Progreso por etapas, en orden.
  etapas <- unique(out$fases)
  expect_identical(etapas, c("base", "estados", "lista", "datos_personales", "comprimir"))
})

test_that("un dato personal termina con su código y sin carpeta ni zip", {
  sid <- .tpu_abrir()
  .tablero_guardar(sid, .tpu_doc(identidad = list(titulo = "Escribir a analista@estudio.pe")), 0L)
  out <- .tpu_publicar(sid)
  expect_false(out$datos$ok)
  expect_identical(out$datos$error$code, "E_TABLERO_PAQUETE_PII")
  expect_identical(out$datos$error$status, 422L)
  expect_false(out$zip_en_jobs)
  expect_false(out$publico$ok)
  expect_identical(out$publico$error$code, "E_TABLERO_PAQUETE_PII")
  expect_false(dir.exists(out$carpeta))
  expect_false(file.exists(out$result_path))
  expect_false(any(vapply(session_get(sid)$files %||% list(), function(m) identical(m$kind, "dashboard_tablero_paquete"), logical(1))))
})

test_that("el tope también termina el trabajo con su código y sin archivos", {
  sid <- .tpu_abrir()
  .tablero_guardar(sid, .tpu_doc(), 0L)
  local_mocked_bindings(TABLERO_PAQUETE_MAX_ESTADOS = 10L)
  out <- .tpu_publicar(sid)
  expect_identical(out$datos$error$code, "E_TABLERO_PAQUETE_TOPE")
  expect_identical(out$datos$error$details$estados, 28L)
  expect_false(dir.exists(out$carpeta))
  expect_false(file.exists(out$result_path))
})

test_that("el resumen previo tiene el mismo número de estados que después arma el paquete", {
  sid <- .tpu_abrir()
  for (cruzar in c(FALSE, TRUE)) {
    rev <- .tablero_leer(session_get(sid))$revision
    .tablero_guardar(sid, .tpu_doc(cruzar_dos = cruzar), rev)
    resumen <- .tablero_publicar_resumen(sid)
    destino <- file.path(withr::local_tempdir(), "paquete")
    indice <- .tablero_paquete_armar(sid, destino)
    expect_identical(resumen$estados, indice$resumen$estados, info = paste("cruzar_dos =", cruzar))
    datos <- grep("^datos/.*\\.json$", vapply(indice$archivos, `[[`, "", "ruta"), value = TRUE)
    expect_identical(resumen$archivos_de_datos, length(datos), info = paste("cruzar_dos =", cruzar))
  }
  # Sin páginas: ceros, sin preparar la base.
  vacia <- session_create()
  withr::defer(session_delete(vacia))
  r <- .tablero_publicar_resumen(vacia)
  expect_identical(r$estados, 0L)
  expect_identical(r$paginas, 0L)
})

test_that("una fila sin código del instrumento viaja sin rótulo y el aviso sin la lista de valores", {
  r <- list(medida = "frecuencia",
            avisos = list(list(codigo = "fila_sin_codigo", mensaje = "1 fila", etiquetas = list("mi vecino Juan"))),
            celdas = list(list(codigo = NA_character_, etiqueta = "mi vecino Juan", n = 7L),
                          list(codigo = "1", etiqueta = "Redes sociales", n = 40L)))
  s <- .tablero_paquete_sanear(list(b = r, texto = NULL))
  expect_true(is.na(s$b$celdas[[1]]$etiqueta))
  expect_identical(s$b$celdas[[2]]$etiqueta, "Redes sociales")
  expect_null(s$b$avisos[[1]]$etiquetas)
  expect_identical(s$b$avisos[[1]]$mensaje, "1 fila")
  expect_true("texto" %in% names(s))
})

test_that("resumen previo: qué viaja, archivos exactos con sus copias .js y el efecto en el estudio por modo (acnur_acg)", {
  sid <- .tpu_abrir()
  doc <- .tpu_doc(cruzar_dos = TRUE)
  .tablero_guardar(sid, doc, 0L)
  r <- .tablero_publicar_resumen(sid)
  expect_identical(r$estados, 28L)
  expect_identical(r$archivos_js, r$archivos_de_datos + 1L)
  expect_identical(r$viaja$paginas, 1L)
  expect_identical(r$viaja$recorridos, 0L)
  expect_false(r$viaja$geo)
  expect_identical(r$recorridos$total, 0L)
  expect_length(r$omitidos, 0L)
  # Modo aviso (por defecto): grupos con base pequeña, contados por otro camino.
  ef <- r$efecto
  expect_identical(ef$modo, "aviso")
  expect_identical(ef$grupos, 27L)
  d <- .tablero_fuente(sid)$data
  w <- .peso_vec(d) > 0
  n_de <- function(corte) sum(w & Reduce(`&`, lapply(corte, function(p) !is.na(d[[p[[1]]]]) & as.character(d[[p[[1]]]]) == p[[2]])))
  cortes <- c(lapply(c("ate", "chorrillos", "olivos", "sjl", "sjm", "smp"), function(c) list(list("M5_district", c))),
              lapply(c("1", "2", "3"), function(c) list(list("E2_sex", c))))
  for (a in c("ate", "chorrillos", "olivos", "sjl", "sjm", "smp")) for (b in c("1", "2", "3"))
    cortes[[length(cortes) + 1L]] <- list(list("M5_district", a), list("E2_sex", b))
  n <- vapply(cortes, n_de, integer(1))
  expect_identical(ef$base_pequena, sum(n > 0L & n < 30L))
  expect_identical(ef$sin_casos, sum(n == 0L))
  expect_gt(ef$base_pequena, 0L)   # Sexo "Otro" tiene 2 casos
  expect_null(ef$completas)
  # Modo estricto: combinaciones completas, con solo conteos y sin publicar.
  doc$proteccion <- "estricta"
  .tablero_guardar(sid, doc, 1L)
  ef <- .tablero_publicar_resumen(sid)$efecto
  expect_identical(ef$modo, "estricta")
  expect_identical(ef$completas, sum(n >= 30L))
  expect_identical(ef$base_insuficiente, sum(n >= 5L & n < 30L))
  expect_identical(ef$sin_publicar, sum(n < 5L))
  expect_null(ef$base_pequena)
  # Sobre el tope: el número de estados y sin plan.
  local_mocked_bindings(TABLERO_PAQUETE_MAX_ESTADOS = 10L)
  r <- .tablero_publicar_resumen(sid)
  expect_true(r$pasa_tope)
  expect_identical(r$archivos_de_datos, 0L)
})

test_that("GET /paquete/resumen por la ruta: modo y efecto viajan con el serializador del tablero (acnur_acg)", {
  sid <- .tpu_abrir()
  .tablero_guardar(sid, .tpu_doc(), 0L)
  cuerpo <- jsonlite::fromJSON(.tablero_cuerpo_json(c(list(ok = TRUE), .tablero_publicar_resumen(sid))), simplifyVector = FALSE)
  expect_true(cuerpo$ok)
  expect_identical(cuerpo$efecto$modo, "aviso")
  expect_null(cuerpo$efecto$completas)
  expect_identical(cuerpo$recorridos$recorridos, list())
})

# --- Publicados (contrato E3, sección 14.4) ------------------------------------------------

.tpu_get_publicados <- function(sid) {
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

test_that("GET /publicados lista los paquetes registrados en la sesión, del más reciente al más antiguo, con lo que dice su índice (acnur_acg)", {
  sid <- .tpu_abrir()
  vacia <- .tpu_get_publicados(sid)
  expect_identical(vacia$status, 200L)
  expect_identical(vacia$json$publicados, list())
  # El proyecto está guardado: la lista también lee su carpeta de Entregables (test-dashboard-tablero-publicar-carpeta.R).
  expect_identical(vacia$json$alcance, "proyecto")

  .tablero_guardar(sid, .tpu_doc(cruzar_dos = TRUE), 0L)
  primero <- .tpu_publicar(sid)
  .tablero_guardar(sid, .tpu_doc(cruzar_dos = FALSE), 1L)
  segundo <- .tpu_publicar(sid)
  # Otro entregable de la sesión (no es un paquete del tablero) no se lista.
  otro <- tempfile(fileext = ".xlsx")
  writeLines("x", otro)
  .register_output_file(sid, "dashboard_base_datos", otro, copiar = FALSE)

  r <- .tpu_get_publicados(sid)
  expect_identical(r$status, 200L)
  pub <- r$json$publicados
  expect_identical(vapply(pub, `[[`, "", "file_id"), c(segundo$publico$file_id, primero$publico$file_id))
  expect_identical(names(pub[[1]]), c("file_id", "archivo", "formato", "entrega", "fecha", "peso_bytes", "disponible",
                                      "paginas", "bloques", "combinaciones", "guardado_en", "origen", "titulo", "revision",
                                      "desactualizado"))
  expect_identical(vapply(pub, `[[`, "", "origen"), c("sesion", "sesion"))
  # Los dos son paquetes del dashboard, no de un recorrido publicado aparte.
  expect_identical(vapply(pub, `[[`, "", "entrega"), c("tablero", "tablero"))
  expect_identical(vapply(pub, `[[`, "", "formato"), c("zip", "zip"))
  meta <- session_get(sid)$files[[primero$publico$file_id]]
  expect_identical(pub[[2]]$archivo, meta$original_name)
  expect_identical(pub[[2]]$fecha, meta$uploaded_at)
  expect_identical(pub[[2]]$peso_bytes, as.integer(file.size(meta$path)))
  expect_true(pub[[2]]$disponible)
  expect_identical(pub[[2]]$paginas, 1L)
  expect_identical(pub[[2]]$bloques, 2L)
  # Combinaciones de filtro: los estados del índice (28 cruzando dos filtros; 10 sin cruzar).
  expect_identical(pub[[2]]$combinaciones, primero$datos$resumen$estados)
  expect_identical(pub[[2]]$combinaciones, 28L)
  expect_identical(pub[[1]]$combinaciones, 10L)
  expect_identical(r$json$avisos, list())

  # Un zip que ya no está: se lista igual, sin las cifras de su índice, y se avisa con su causa.
  unlink(meta$path)
  r <- .tpu_get_publicados(sid)
  falta <- r$json$publicados[[2]]
  expect_false(falta$disponible)
  expect_null(falta$paginas)
  expect_null(falta$combinaciones)
  expect_identical(falta$archivo, meta$original_name)
  expect_length(r$json$avisos, 1L)
  expect_identical(r$json$avisos[[1]]$codigo, "paquete_sin_archivo")
  expect_identical(r$json$avisos[[1]]$file_id, primero$publico$file_id)
})

# --- Archivo HTML único (contrato del HTML único, 3.2 y 4.3) ------------------------------------

test_that("con formato html el trabajo arma el HTML único, lo registra como entregable propio y no deja la carpeta (acnur_acg)", {
  sid <- .tpu_abrir()
  visor <- .tpu_visor()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)
  .tablero_guardar(sid, .tpu_doc(cruzar_dos = FALSE), 0L)
  out <- .tpu_publicar(sid, "html")
  expect_true(out$datos$ok)
  expect_true(out$publico$ok)
  expect_identical(out$publico$formato, "html")
  expect_null(out$publico$carpeta)
  expect_false(dir.exists(out$carpeta))
  expect_false(file.exists(out$result_path))
  meta <- session_get(sid)$files[[out$publico$file_id]]
  expect_identical(meta$kind, "dashboard_tablero_html")
  expect_identical(out$publico$rotulo, "Tablero HTML")
  expect_true(isTRUE(.entregable_fila("dashboard_tablero_html")$guardar))
  expect_match(out$filename, "_Resultados_ola_1_[0-9]{2}_[0-9]{2}_[0-9]{2}\\.html$")
  expect_identical(tolower(tools::file_ext(meta$path)), "html")
  # Peso real y nivel sobre él; partes que suman el archivo.
  h <- out$publico$html
  expect_identical(names(h), c("peso_bytes", "nivel", "umbral_aviso_bytes", "partes", "imagenes"))
  expect_identical(h$peso_bytes, as.numeric(file.size(meta$path)))
  expect_identical(out$publico$size, as.integer(file.size(meta$path)))
  expect_equal(sum(unlist(h$partes)), h$peso_bytes)
  expect_identical(h$nivel, "normal")
  expect_identical(h$umbral_aviso_bytes, 10485760L)
  expect_identical(unique(out$fases), c("base", "estados", "lista", "datos_personales", "html", "html_revision"))
  # El índice del HTML es el del paquete.
  ix <- .tablero_html_unico_indice(meta$path)
  expect_identical(ix$resumen$estados, out$datos$resumen$estados)
  # Con un umbral simulado, el peso real cruza el aviso.
  local_mocked_bindings(TABLERO_HTML_UMBRAL_AVISO_BYTES = 1000L)
  .tablero_guardar(sid, .tpu_doc(cruzar_dos = FALSE), 1L)
  expect_identical(.tpu_publicar(sid, "html")$publico$html$nivel, "aviso")
})

test_that("GET /publicados lista el HTML único con su formato y sus cifras, y uno que ya no está con su aviso (acnur_acg)", {
  sid <- .tpu_abrir()
  visor <- .tpu_visor()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)
  .tablero_guardar(sid, .tpu_doc(cruzar_dos = FALSE), 0L)
  zip <- .tpu_publicar(sid)
  html <- .tpu_publicar(sid, "html")
  r <- .tpu_get_publicados(sid)
  pub <- r$json$publicados
  expect_identical(vapply(pub, `[[`, "", "file_id"), c(html$publico$file_id, zip$publico$file_id))
  expect_identical(vapply(pub, `[[`, "", "formato"), c("html", "zip"))
  expect_true(pub[[1]]$disponible)
  expect_identical(pub[[1]]$combinaciones, 10L)
  expect_identical(pub[[1]]$paginas, 1L)
  expect_identical(pub[[1]]$bloques, 2L)
  expect_identical(r$json$avisos, list())
  unlink(session_get(sid)$files[[html$publico$file_id]]$path)
  r <- .tpu_get_publicados(sid)
  expect_false(r$json$publicados[[1]]$disponible)
  expect_null(r$json$publicados[[1]]$combinaciones)
  expect_identical(r$json$publicados[[1]]$formato, "html")
  expect_length(r$json$avisos, 1L)
  expect_identical(r$json$avisos[[1]]$codigo, "paquete_sin_archivo")
  expect_identical(r$json$avisos[[1]]$file_id, html$publico$file_id)
})

test_that("la estimación de peso suma cada imagen y su copia .js, medidas como las escribe el paquete (acnur_acg)", {
  sid <- .tpu_abrir()
  doc <- .tpu_doc(cruzar_dos = FALSE)
  .tablero_guardar(sid, doc, 0L)
  sin <- .tablero_publicar_resumen(sid)
  # Un PNG que se recorre trozo por trozo, de unos 30 kB (sin metadatos: el paquete lo escribe igual).
  int32 <- function(x) writeBin(as.integer(x), raw(), size = 4L, endian = "big")
  trozo <- function(tipo, datos = raw(0)) {
    crc <- digest::digest(c(charToRaw(tipo), datos), algo = "crc32", serialize = FALSE)
    c(int32(length(datos)), charToRaw(tipo), datos, as.raw(strtoi(substring(crc, c(1, 3, 5, 7), c(2, 4, 6, 8)), 16L)))
  }
  png <- c(as.raw(c(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
           trozo("IHDR", c(int32(120L), int32(40L), as.raw(c(8, 6, 0, 0, 0)))),
           trozo("IDAT", as.raw(seq_len(30000) %% 251L)), trozo("IEND"))
  logo <- .tablero_imagen_registrar(sid, "logo.png", paste0("data:image/png;base64,", jsonlite::base64_enc(png)))$id
  doc$identidad$logos <- list(list(id = logo, alt = "Logo"))
  .tablero_guardar(sid, doc, 1L)
  con <- .tablero_publicar_resumen(sid)
  expect_identical(con$archivos_de_datos, sin$archivos_de_datos)
  # Lo que suma es exactamente la imagen y su copia .js tal como quedan en la carpeta.
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  ruta <- indice$recursos[[1]]$archivo
  real <- as.numeric(file.size(file.path(destino, ruta)) + file.size(file.path(destino, paste0(ruta, ".js"))))
  # Solo difiere por el redondeo del total a bytes enteros.
  expect_lte(abs(as.numeric(con$peso_estimado_bytes - sin$peso_estimado_bytes) - real), 1)
  expect_gt(real, 4 / 3 * length(png))
})

test_that("con un filtro a la vez el resumen estima lo que costaría combinar dos", {
  sid <- .tpu_abrir()
  .tablero_guardar(sid, .tpu_doc(cruzar_dos = FALSE), 0L)
  uno <- .tablero_publicar_resumen(sid)
  .tablero_guardar(sid, .tpu_doc(cruzar_dos = TRUE), 1L)
  dos <- .tablero_publicar_resumen(sid)
  expect_null(dos$con_dos_filtros)
  estimado <- uno$con_dos_filtros
  # La estimación dice lo mismo que el resumen del tablero que ya combina dos.
  expect_identical(estimado$combinaciones, dos$efecto$grupos)
  expect_identical(estimado$con_base_pequena, dos$efecto$base_pequena + dos$efecto$sin_casos)
  expect_gt(estimado$combinaciones, uno$efecto$grupos)
  expect_identical(estimado$peso_estimado_bytes, dos$peso_estimado_bytes)
  expect_equal(estimado$segundos_estimados, dos$segundos_estimados)
  expect_false(estimado$pasa_tope)
})
