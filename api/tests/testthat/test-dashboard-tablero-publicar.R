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

# Corre el trabajo y su cierre como lo haría el job: worker y luego on_complete.
.tpu_publicar <- function(sid) {
  s <- session_get(sid)
  documento <- .tablero_leer(s)
  filename <- .export_filename(sid, "dashboard_tablero_paquete", "zip", detalle = documento$identidad$titulo)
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
  datos <- tablero_paquete_job_runner(sid, state_path, carpeta, result_path, progress_path)
  zip_antes <- file.exists(result_path)
  publico <- .tablero_publicar_on_complete(sid, filename, carpeta)(list(result_data = datos, result_path = result_path))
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
  expect_identical(out$publico$carpeta, basename(out$carpeta))
  expect_false(grepl("/", out$publico$carpeta, fixed = TRUE))

  # La carpeta queda y el índice declara cada archivo.
  ix <- .tablero_paquete_leer(file.path(out$carpeta, "indice.json"))
  expect_identical(ix$resumen$estados, 28L)
  declarados <- c("indice.json", vapply(ix$archivos, function(a) a$ruta, ""))

  # El zip se registró como entregable de la sesión y trae lo mismo que la carpeta.
  meta <- session_get(sid)$files[[out$publico$file_id]]
  expect_identical(meta$kind, "dashboard_tablero_paquete")
  expect_true(file.exists(meta$path))
  expect_identical(meta$original_name, out$filename)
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
    expect_identical(resumen$estados, indice$resumen$estados, info = cruzar)
    datos <- grep("^datos/", vapply(indice$archivos, `[[`, "", "ruta"), value = TRUE)
    expect_identical(resumen$archivos_de_datos, length(datos), info = cruzar)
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
