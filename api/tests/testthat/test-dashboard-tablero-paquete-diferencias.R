# Tarjeta de diferencias de las escenas en el paquete publicado
# (dashboard_tablero_paquete_diferencias.R; contrato E3, 21.3 y 21.4; tests 5, 6, 8 a 13 de 21.7).
#
#   5. Una función: la tarjeta de `diferencias~<escena>.json` es la proyección publicable del
#      cuerpo de POST /diferencias con la misma entrada (escena simple y comparación con
#      filtro de lado).
#   6. Ningún archivo trae `p`, `p_ajustado`, `regla` ni `nota`; la lista cerrada lo exige.
#   8. Varias bases: la tarjeta no nombra ninguna base por su nombre interno.
#   9. Una abstención viaja con su estado y sus líneas.
#  10. Un error del motor al publicar da E_TABLERO_RECORRIDO con diferencias_no_calcula y no
#      deja carpeta; la regla se lee una vez por base.
#  11. El resumen previo cuenta los archivos de tarjetas igual que el armado.
#  12. El detector de datos personales recorre el archivo de la tarjeta.
#  13. El trabajo de publicación arma la tarjeta con la sesión sembrada (en proceso y, con
#      PULSO_TEST_WORKER=1, con el worker callr real).

source("setup-load-all.R")

.tpd_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpd_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tpd_bloque <- function(id, col, consulta) {
  list(id = id, tipo = "barras", posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta)
}
.tpd_en <- function(bloque, lado = NULL, filtro = list()) list(bloque = bloque, lado = lado, filtro = filtro)
.tpd_e <- function(id, bloques, composicion = "uno-ancho", filtro = list(), diferencias = NULL) {
  list(id = id, composicion = composicion, encuadre = list(pagina = "p1", bloques = bloques),
       estado = list(filtro = filtro, diferencias = diferencias), nota = "Interno: no publicar esta nota")
}
.tpd_d <- function(bloque = "leg", lado = NULL, variable = "A1_leg", codigo = "4", por = "M5_district", otra = NULL) {
  list(bloque = bloque, lado = lado, variable = variable, codigo = codigo, por = por, otra = otra)
}
.TPD_SEXO_1 <- list(list(variable = "E2_sex", codigo = "1"))
.TPD_SEXO_2 <- list(list(variable = "E2_sex", codigo = "2"))

# Escena simple con filtro de la escena, comparación con filtro de lado y una abstención
# (el filtro fijo del bloque cae sobre el grupo: queda una sola categoría).
.tpd_escenas <- function() list(
  .tpd_e("e_simple", list(.tpd_en("leg")), filtro = .TPD_SEXO_1, diferencias = .tpd_d()),
  .tpd_e("e_lados", list(.tpd_en("leg", "a", .TPD_SEXO_1), .tpd_en("leg", "b", .TPD_SEXO_2)), composicion = "comparacion",
         diferencias = .tpd_d(lado = "b")),
  .tpd_e("e_abstencion", list(.tpd_en("leg_h")), diferencias = .tpd_d(bloque = "leg_h", por = "E2_sex")))

.tpd_doc <- function(escenas = .tpd_escenas()) list(
  identidad = list(titulo = "Resultados"),
  cortes = list(variables = list("M5_district", "E2_sex", "M3_edu"), cruzar_dos = FALSE),
  paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
    .tpd_bloque("leg", 0L, list(medida = "frecuencia", variables = list("A1_leg"))),
    .tpd_bloque("leg_h", 4L, list(medida = "frecuencia", variables = list("A1_leg"), filtro = list(variable = "E2_sex", codigo = "1")))))),
  recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = escenas)))

.tpd_guardar <- function(sid, doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)

# Las tarjetas de las escenas viajan en la entrega del recorrido r1, aparte del dashboard.
.tpd_armar <- function(sid, envir = parent.frame()) {
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  list(destino = destino, indice = .tablero_paquete_armar(sid, destino, recorrido = "r1"))
}

.tpd_tarjeta <- function(destino, escena) {
  .tablero_paquete_leer(file.path(destino, "datos", "_recorridos", "r1", paste0("diferencias~", escena, ".json")))
}

# Mismo camino de serialización que el paquete.
.tpd_ida_vuelta <- function(x) {
  jsonlite::fromJSON(as.character(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", na = "null", digits = NA)),
                     simplifyVector = FALSE)
}

# Cuerpo de POST /diferencias tal como lo devuelve la ruta (antes de serializar).
.tpd_post <- function(sid, body) {
  pr <- mount_dashboard_tablero(plumber::pr())
  ep <- Filter(function(e) identical(e$path, "/api/dashboard/tablero/diferencias") && "POST" %in% e$verbs,
               unlist(pr$endpoints, recursive = FALSE))[[1]]
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  req$postBody <- as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- ep$getFunc()(req, res)
  expect_identical(as.integer(res$status), 200L)
  out
}

# Claves de todos los niveles de un JSON leído.
.tpd_claves <- function(x) {
  if (!is.list(x)) return(character(0))
  c(names(x), unlist(lapply(x, .tpd_claves), use.names = FALSE))
}

# --- 5. Una función ------------------------------------------------------------------------

test_that("una función: la tarjeta del paquete es la proyección del cuerpo de POST /diferencias con la misma entrada (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir()
  .tpd_guardar(sid, .tpd_doc())
  p <- .tpd_armar(sid)
  rutas <- vapply(p$indice$archivos, `[[`, "", "ruta")
  for (e in c("e_simple", "e_lados", "e_abstencion")) {
    ruta <- file.path("datos", "_recorridos", "r1", paste0("diferencias~", e, ".json"))
    expect_true(ruta %in% rutas, info = ruta)
    expect_true(sub("\\.json$", ".js", ruta) %in% rutas, info = ruta)
  }
  simple <- .tpd_tarjeta(p$destino, "e_simple")
  expect_identical(simple[c("recorrido", "escena")], list(recorrido = "r1", escena = "e_simple"))
  vivo <- .tpd_post(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district", corte = .TPD_SEXO_1, bloque = "leg"))
  expect_identical(simple$diferencias, .tpd_ida_vuelta(.tablero_dif_publicable(vivo)))
  expect_identical(simple$diferencias$corte, .TPD_SEXO_1)
  expect_identical(simple$diferencias$estado, "con_marcas")   # la tarjeta no es igual por ser vacía
  expect_gt(length(simple$diferencias$grupos), 1L)
  # En la comparación, el corte es el filtro de la escena más el de su lado (b: mujeres).
  lados <- .tpd_tarjeta(p$destino, "e_lados")
  vivo_b <- .tpd_post(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district", corte = .TPD_SEXO_2, bloque = "leg"))
  expect_identical(lados$diferencias, .tpd_ida_vuelta(.tablero_dif_publicable(vivo_b)))
  expect_identical(lados$diferencias$corte, .TPD_SEXO_2)
  # Discriminante: sin el filtro del lado la tarjeta sería otra.
  sin_lado <- .tpd_post(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district", bloque = "leg"))
  expect_false(identical(lados$diferencias, .tpd_ida_vuelta(.tablero_dif_publicable(sin_lado))))
  # La entrada del armado es la de la escena, con el filtro de su lado.
  e_lados <- .tablero_leer(session_get(sid))$recorridos[[1]]$pasos[[2]]
  expect_identical(.tablero_paquete_diferencias_entrada(e_lados)$corte, .TPD_SEXO_2)
  # El documento publicado lleva la tarjeta guardada; la nota del expositor no viaja.
  t <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  expect_identical(t$recorridos[[1]]$pasos[[1]]$estado$diferencias$por, "M5_district")
  texto <- paste(vapply(list.files(p$destino, recursive = TRUE, full.names = TRUE),
                        function(f) paste(readLines(f, warn = FALSE), collapse = ""), ""), collapse = "")
  expect_false(grepl("Interno: no publicar", texto, fixed = TRUE))
})

# --- 6. Lo que no viaja ------------------------------------------------------------------------

test_that("ningún archivo trae p, p ajustado, regla ni nota; si apareciera, la lista cerrada lo detiene (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  for (k in c("nota", "p", "p_ajustado", "regla", "ok")) expect_false(k %in% TABLERO_PAQUETE_CLAVES, info = k)
  for (k in c("diferencias", "otra", "etiqueta_otra", "por", "etiqueta_por", "omitidos", "estado_celda", "valor_otra",
              "resto", "veredicto", "direccion", "marca", "motivo_texto", "lineas")) {
    expect_true(k %in% TABLERO_PAQUETE_CLAVES, info = k)
  }
  sid <- .tpd_abrir()
  .tpd_guardar(sid, .tpd_doc())
  p <- .tpd_armar(sid)
  for (f in list.files(p$destino, pattern = "\\.json$", recursive = TRUE)) {
    claves <- .tpd_claves(.tablero_paquete_leer(file.path(p$destino, f)))
    expect_length(intersect(claves, c("p", "p_ajustado", "regla", "nota")), 0L)
  }
  simple <- .tpd_tarjeta(p$destino, "e_simple")
  expect_true(length(simple$diferencias$lineas) >= 1L)
  expect_identical(names(simple$diferencias), .TABLERO_DIF_PUBLICABLE_ARRIBA)
  for (a in simple$diferencias$avisos) expect_identical(names(a), c("codigo", "mensaje"))
  # Discriminante: un p que se colara en la tarjeta detiene el paquete con su clave.
  ruta <- file.path("datos", "_recorridos", "r1", "diferencias~e_simple.json")
  mal <- simple
  mal$diferencias$grupos[[1]]$p <- 0.01
  .tablero_paquete_json(mal, file.path(p$destino, ruta))
  .tablero_paquete_escribir_js(p$destino, ruta)
  e <- .tpd_error(.tablero_paquete_verificar_lista(p$destino))
  expect_identical(c(e$code, e$details$clave), c("E_TABLERO_PAQUETE_LISTA", "p"))
  mal <- simple
  mal$diferencias$nota <- list("Nota del motor")
  .tablero_paquete_json(mal, file.path(p$destino, ruta))
  .tablero_paquete_escribir_js(p$destino, ruta)
  e <- .tpd_error(.tablero_paquete_verificar_lista(p$destino))
  expect_identical(c(e$code, e$details$clave), c("E_TABLERO_PAQUETE_LISTA", "nota"))
})

# --- 8. Varias bases ---------------------------------------------------------------------------

.TPD_BASES <- c("docentes", "estudiantes", "egresados", "administrativos")

test_that("varias bases: el archivo de la tarjeta no nombra ninguna base por su nombre interno (acrconta_mazo)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir("acrconta_mazo")
  .tpd_guardar(sid, list(identidad = list(titulo = "Públicos"), bases = list(predeterminada = "estudiantes")))
  ctx <- .tablero_ctx(sid)
  r <- .tablero_fuente_resumen(.tablero_ctx_fuente(ctx, "estudiantes"))
  por_var <- stats::setNames(r$variables, vapply(r$variables, `[[`, "", "variable"))
  codigo <- por_var$p13_1$opciones[[1]]$codigo
  doc <- list(
    identidad = list(titulo = "Públicos"), bases = list(predeterminada = "estudiantes"),
    cortes = list(variables = list("p5"), origen = list(p5 = "estudiantes")),
    paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
      .tpd_bloque("b_est", 0L, list(medida = "frecuencia", variables = list("p13_1")))))),
    recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = list(
      .tpd_e("e1", list(.tpd_en("b_est")), diferencias = .tpd_d(bloque = "b_est", variable = "p13_1", codigo = codigo, por = "p5"))))))
  .tpd_guardar(sid, doc)
  p <- .tpd_armar(sid)
  ruta <- file.path(p$destino, "datos", "_recorridos", "r1", "diferencias~e1.json")
  expect_true(file.exists(ruta))
  for (f in c(ruta, sub("\\.json$", ".js", ruta))) {
    txt <- paste(readLines(f, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    for (b in .TPD_BASES) expect_false(grepl(sprintf('"%s"', b), txt, fixed = TRUE), info = paste(basename(f), b))
  }
  expect_false("base_datos" %in% .tpd_claves(.tablero_paquete_leer(ruta)))
  # Discriminante: con el nombre interno de la base, la comprobación final se pone roja.
  x <- .tablero_paquete_leer(ruta)
  x$diferencias$base_datos <- "estudiantes"
  .tablero_paquete_json(x, ruta)
  expect_identical(.tpd_error(.tablero_paquete_exigir_bases_codificadas(p$destino))$code, "E_TABLERO_PAQUETE_LISTA")
})

# --- 9. Abstención -----------------------------------------------------------------------------

test_that("una tarjeta en abstención (filtro fijo sobre el grupo) se publica con su estado y sus líneas (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir()
  .tpd_guardar(sid, .tpd_doc())
  p <- .tpd_armar(sid)
  a <- .tpd_tarjeta(p$destino, "e_abstencion")$diferencias
  expect_identical(a$estado, "abstencion")
  expect_identical(a$motivo, "menos_de_dos_grupos")
  expect_identical(a$lineas, list(.sig_texto_abstencion("menos_de_dos_grupos")))
  expect_identical(a$corte, .TPD_SEXO_1)   # el filtro fijo del bloque
})

# --- 10. Un error del motor al publicar -----------------------------------------------------------

test_that("un error del motor da E_TABLERO_RECORRIDO con diferencias_no_calcula y no deja carpeta; la regla se lee una vez por base (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir()
  .tpd_guardar(sid, .tpd_doc())
  original <- .tablero_dif_regla
  llamadas <- 0L
  local_mocked_bindings(.tablero_dif_regla = function(...) { llamadas <<- llamadas + 1L; original(...) })
  .tpd_armar(sid)
  expect_identical(llamadas, 1L)   # tres tarjetas de la misma base, una lectura de la regla
  local_mocked_bindings(.tablero_dif_regla = function(...) {
    stop_api(409, "E_TABLERO_DIFERENCIAS", "La regla de diferencias no tiene la base 'x' entre las de Gráficos.")
  })
  destino <- file.path(withr::local_tempdir(), "paquete")
  e <- .tpd_error(.tablero_paquete_armar(sid, destino, recorrido = "r1"))
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  expect_equal(e$status, 409)
  expect_false(dir.exists(destino))
  expect_identical(e$details$total, 3L)
  pasos <- e$details$recorridos[[1]]$pasos
  expect_identical(vapply(pasos, `[[`, "", "paso"), c("e_simple", "e_lados", "e_abstencion"))
  a <- pasos[[2]]$avisos[[1]]
  expect_identical(a[c("codigo", "motivo", "campo", "bloque", "lado")],
                   list(codigo = "diferencias_no_calcula", motivo = "E_TABLERO_DIFERENCIAS", campo = "estado.diferencias",
                        bloque = "leg", lado = "b"))
  expect_match(a$mensaje, "no tiene la base 'x'", fixed = TRUE)
  expect_true(all(vapply(pasos, function(p) p$avisos[[1]]$codigo, "") %in% TABLERO_RECORRIDO_AVISOS))
  # Un error que no es del motor sigue su camino (la ruta lo da como E_INTERNAL) y tampoco deja carpeta.
  local_mocked_bindings(.tablero_dif_regla = function(...) stop("falla interna de prueba"))
  e2 <- tryCatch(.tablero_paquete_armar(sid, destino, recorrido = "r1"), error = function(e) e)
  expect_false(inherits(e2, "api_error"))
  expect_match(conditionMessage(e2), "falla interna de prueba", fixed = TRUE)
  expect_false(dir.exists(destino))
})

# --- 11. Resumen previo ----------------------------------------------------------------------------

test_that("el resumen previo cuenta los archivos de tarjetas igual que el armado (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir()
  doc <- .tpd_guardar(sid, .tpd_doc())
  p <- .tpd_armar(sid)
  # Desde e74c01d98 el resumen previo cuenta también los datos de "Comparar por" (clase "comparar").
  datos <- sum(vapply(p$indice$archivos, function(a) a$clase %in% c("datos", "comparar"), logical(1)))
  tarjetas <- grep("diferencias~", vapply(p$indice$archivos, `[[`, "", "ruta"), value = TRUE, fixed = TRUE)
  expect_length(tarjetas, 6L)   # tres tarjetas y sus copias .js
  res <- .tablero_publicar_resumen(sid, recorrido = "r1")
  expect_identical(res$archivos_de_datos, as.integer(datos))
  rutas <- .tablero_paquete_escenas_rutas(doc, .tablero_paquete_categorias_bases(.tablero_ctx(sid)))
  expect_identical(sum(grepl("diferencias~", rutas, fixed = TRUE)), 3L)
  # Las preguntas de la tarjeta cuentan como usadas (listas de opciones del índice).
  expect_true(all(c("A1_leg", "M5_district", "E2_sex") %in% .tablero_paquete_variables_usadas(doc)))
  total <- doc
  total$recorridos[[1]]$pasos[[1]]$estado$diferencias$por <- "total"
  expect_false("total" %in% .tablero_paquete_variables_usadas(total))
})

# --- 12. Datos personales --------------------------------------------------------------------------

test_that("el detector de datos personales recorre el archivo de la tarjeta (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir()
  .tpd_guardar(sid, .tpd_doc())
  p <- .tpd_armar(sid)
  expect_identical(nrow(.tablero_paquete_detectar_pii(p$destino)), 0L)
  ruta <- file.path("datos", "_recorridos", "r1", "diferencias~e_simple.json")
  x <- .tablero_paquete_leer(file.path(p$destino, ruta))
  x$diferencias$grupos[[1]]$etiqueta <- "Grupo 12345678"
  .tablero_paquete_json(x, file.path(p$destino, ruta))
  .tablero_paquete_escribir_js(p$destino, ruta)
  e <- .tpd_error(.tablero_paquete_exigir_sin_pii(p$destino))
  expect_identical(e$code, "E_TABLERO_PAQUETE_PII")
  expect_identical(e$details$hallazgos[[1]]$archivo, ruta)
  expect_identical(e$details$hallazgos[[1]]$tipo, "dni_pe")
})

# --- 13. Trabajo de publicación ---------------------------------------------------------------------

.tpd_job_en_proceso <- function(sid) {
  s <- session_get(sid)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  result_path <- file.path(s$dir, "jobs", "tablero-prueba.zip")
  dir.create(dirname(result_path), recursive = TRUE, showWarnings = FALSE)
  state_path <- job_save_rds(sid, "tablero_paquete_estado", s)
  withr::defer(job_unlink_inputs(state_path), envir = parent.frame())
  list(datos = tablero_paquete_job_runner(sid, state_path, carpeta, result_path, NULL, recorrido = "r1"), carpeta = carpeta,
       zip = result_path)
}

test_that("el trabajo de publicación arma la tarjeta con la sesión sembrada desde el RDS (en proceso, acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpd_abrir()
  .tpd_guardar(sid, .tpd_doc())
  r <- .tpd_job_en_proceso(sid)
  expect_true(isTRUE(r$datos$ok), info = paste(r$datos$error$code, r$datos$error$message))
  en_zip <- utils::unzip(r$zip, list = TRUE)$Name
  expect_true("datos/_recorridos/r1/diferencias~e_simple.json" %in% en_zip)
  simple <- .tpd_tarjeta(r$carpeta, "e_simple")
  vivo <- .tpd_post(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district", corte = .TPD_SEXO_1, bloque = "leg"))
  expect_identical(simple$diferencias, .tpd_ida_vuelta(.tablero_dif_publicable(vivo)))
})

test_that("el job de publicación con el worker callr real arma la escena con tarjeta (acnur_acg)", {
  skip_if_not_installed("callr")
  skip_if(!identical(Sys.getenv("PULSO_TEST_WORKER"), "1"),
          "worker callr real: correr con PULSO_TEST_WORKER=1 (carga la fuente en el worker y tarda minutos)")
  sid <- .tpd_abrir()
  on.exit(jobs_kill_all(), add = TRUE)
  .tpd_guardar(sid, .tpd_doc())
  lanzado <- .tablero_publicar_lanzar(sid, recorrido = "r1")
  limite <- Sys.time() + 600
  repeat {
    job <- job_poll(lanzado$job_id)
    if (!identical(job$status, "running")) break
    if (Sys.time() > limite) fail("El job de publicación no terminó en 10 minutos.")
    Sys.sleep(1)
  }
  expect_identical(job$status, "done")
  expect_true(isTRUE(job$result_data$ok), info = paste(job$result_data$error$code, job$result_data$error$message))
  # El zip registrado en la sesión por el cierre del job (`.tablero_publicar_on_complete`).
  pub <- .tablero_publicados(session_get(sid))$publicados
  expect_length(pub, 1L)
  expect_identical(pub[[1]]$entrega, "recorrido")
  meta <- session_get(sid)$files[[pub[[1]]$file_id]]
  en_zip <- utils::unzip(meta$path, list = TRUE)$Name
  expect_true(all(sprintf("datos/_recorridos/r1/diferencias~%s.json", c("e_simple", "e_lados", "e_abstencion")) %in% en_zip))
})
