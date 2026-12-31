# Enlace público del tablero en Cloudflare (dashboard_tablero_enlace.R), sin red.
#
# El trabajo del job se corre EN PROCESO, sin callr: es la misma función que el
# worker vuelve a resolver por nombre. Lo que el worker añade (cargar el paquete
# instalado y el locale UTF-8) es de jobs.R; el job real queda sin ejercitar aquí
# porque exigiría instalar el paquete. Cloudflare es el falso de helper-cloudflare-falso.R.
# Grupos 6 a 9 del contrato de publicación en Cloudflare.

source("setup-load-all.R")

.tce_nombre <- "resultados-2026-k3f9qa"
# El escritor de progreso real, guardado antes de que un test lo reemplace.
.tce_escritor_real <- job_progress_writer

.tce_sesion <- function(envir = parent.frame()) {
  sid <- session_create()
  withr::defer(session_delete(sid), envir = envir)
  # Con ruta de proyecto, para que session_set marque el proyecto como hace la app.
  session_set(sid, "project_path", file.path(tempdir(), "proyecto.pulso"))
  sid
}

# Armado falso: la carpeta del paquete con su forma (helper) y un índice mínimo.
.tce_armado <- function(sid, destino, progreso = NULL) {
  dir.create(destino, recursive = TRUE, showWarnings = FALSE)
  .cff_carpeta(destino)
  if (is.function(progreso)) {
    progreso("base", percent = 10, message = "Bases preparadas")
    progreso("estados", current = 1L, total = 2L, message = "Calculando estados: 1 de 2")
    progreso("estados", current = 2L, total = 2L, message = "Calculando estados: 2 de 2")
    progreso("lista", percent = 90, message = "Verificando la lista")
    progreso("datos_personales", percent = 94, message = "Revisando datos personales")
  }
  list(resumen = list(paginas = 1L, bloques = 2L, estados = 3L), archivos = list(list(ruta = "tablero.json")),
       peso_total_bytes = 100L, visor = TRUE)
}

# Corre el trabajo y su cierre como lo haría el job, capturando todo lo que imprime.
.tce_correr <- function(sid, nombre = .tce_nombre, reemplazar = FALSE, registrado = FALSE, armado = .tce_armado,
                        envir = parent.frame()) {
  s <- session_get(sid)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  result_path <- file.path(s$dir, "jobs", paste0(uuid::UUIDgenerate(), "__tablero.zip"))
  dir.create(dirname(result_path), recursive = TRUE, showWarnings = FALSE)
  progress_path <- tempfile(fileext = ".progress")
  fases <- character(0)
  progresos <- character(0)
  escritor <- .tce_escritor_real(progress_path)
  testthat::local_mocked_bindings(
    job_progress_writer = function(path) function(phase = "running", ...) {
      fases <<- c(fases, phase)
      escritor(phase, ...)
      progresos <<- c(progresos, readLines(progress_path, warn = FALSE))
    },
    .tablero_paquete_armar = armado,
    .env = envir)
  state_path <- job_save_rds(sid, "tablero_enlace_estado", s)
  secretos_path <- job_save_rds(sid, "tablero_enlace_secretos", list(token = .cff_token, account_id = .cff_cuenta))
  marca_path <- paste0(carpeta, "_desplegado.json")
  datos <- NULL
  salida <- NULL
  mensajes <- testthat::capture_messages(salida <- utils::capture.output(
    datos <- tablero_enlace_job_runner(sid, state_path, secretos_path, carpeta, nombre, reemplazar, registrado,
                                       marca_path, result_path, progress_path)))
  publico <- NULL
  mensajes <- c(mensajes, testthat::capture_messages(salida <- c(salida, utils::capture.output(
    publico <- .tablero_enlace_on_complete(sid, "tablero.zip", carpeta)(list(result_data = datos, result_path = result_path))))))
  list(datos = datos, publico = publico, fases = fases, progresos = progresos, mensajes = mensajes, salida = salida,
       secretos_path = secretos_path, carpeta = carpeta, result_path = result_path, marca_path = marca_path)
}

.tce_sin_token <- function(out) {
  todo <- c(as.character(jsonlite::toJSON(out$datos, auto_unbox = TRUE, null = "null", force = TRUE)),
            as.character(jsonlite::toJSON(out$publico, auto_unbox = TRUE, null = "null", force = TRUE)),
            out$progresos, out$mensajes, out$salida)
  for (secreto in c(.cff_token, .cff_jwt_subida, .cff_jwt_completado)) {
    expect_false(any(grepl(secreto, todo, fixed = TRUE)), info = paste("aparece", secreto))
  }
}

# --- Nombre (grupo 9) ------------------------------------------------------------------

test_that("nombre: parte legible normalizada más un sufijo de 6 que no cambia mientras se escribe", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  a <- .tablero_enlace_nombre_propuesta(sid, "Resultados Ñandú 2026!")
  expect_true(a$valido)
  expect_match(a$nombre, "^resultados-nandu-2026-[a-z0-9]{6}$")
  b <- .tablero_enlace_nombre_propuesta(sid, "Resultados Ñandú 2026")
  expect_identical(sub("^.*-", "", a$nombre), sub("^.*-", "", b$nombre))
  expect_null(a$ocupado_por)
  # Sin subdominio leído todavía, la URL no se inventa.
  expect_null(a$url)
  .cf_cuenta_guardar(.cff_cuenta, "otra-organizacion")
  c <- .tablero_enlace_nombre_propuesta(sid, "resultados")
  expect_identical(c$url, sprintf("https://%s.otra-organizacion.workers.dev", c$nombre))
  # Otra sesión, otro sufijo; el sufijo sale del generador criptográfico, no del RNG de R.
  set.seed(1); s1 <- .tablero_enlace_sufijo_nuevo(); set.seed(1); s2 <- .tablero_enlace_sufijo_nuevo()
  expect_false(identical(s1, s2))
  expect_length(falso$llamadas, 0L)
})

test_that("nombre: la regla de una etiqueta DNS, con el sufijo puesto", {
  expect_true(.tablero_enlace_regla("servicios-2026-k3f9qa")$valido)
  largo <- paste0(strrep("a", 56), "-k3f9qa")
  expect_identical(nchar(largo), 63L)
  expect_true(.tablero_enlace_regla(largo)$valido)
  expect_false(.tablero_enlace_regla(paste0("a", largo))$valido)
  expect_match(.tablero_enlace_regla(paste0("a", largo))$motivo, "64 caracteres")
  expect_false(.tablero_enlace_regla("Servicios-2026-k3f9qa")$valido)
  expect_false(.tablero_enlace_regla("servicios_2026-k3f9qa")$valido)
  expect_false(.tablero_enlace_regla("-servicios-k3f9qa")$valido)
  expect_false(.tablero_enlace_regla("servicios-k3f9qa-")$valido)
  expect_false(.tablero_enlace_regla("servicios-k3f9")$valido)
  expect_false(.tablero_enlace_regla("ab-k3f9qa")$valido)
  expect_false(.tablero_enlace_regla(NULL)$valido)

  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  corto <- .tablero_enlace_nombre_propuesta(sid, "¡a!")
  expect_false(corto$valido)
  expect_null(corto$nombre)
  expect_match(corto$motivo, "al menos 3")
  largo <- .tablero_enlace_nombre_propuesta(sid, strrep("x", 41))
  expect_match(largo$motivo, "41 caracteres y el máximo es 40")
  # El tope de la parte legible deja el nombre completo dentro de 63.
  justo <- .tablero_enlace_nombre_propuesta(sid, strrep("x", 40))
  expect_true(justo$valido)
  expect_identical(nchar(justo$nombre), 47L)
  vacio <- .tablero_enlace_nombre_propuesta(sid, NULL)
  expect_false(vacio$valido)
  expect_match(vacio$motivo, "resultados-2026")
})

test_that("nombre: sin propuesta devuelve el enlace que el tablero ya tiene, marcado como suyo", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  .tablero_enlaces_registrar(sid, list(nombre = .tce_nombre, url = "https://x", subdominio = .cff_sub))
  out <- .tablero_enlace_nombre_propuesta(sid, "")
  expect_identical(out$nombre, .tce_nombre)
  expect_identical(out$ocupado_por, "este_tablero")
  expect_identical(.tablero_enlace_nombre_propuesta(sid, .tce_nombre)$ocupado_por, "este_tablero")
})

# --- Lanzamiento -------------------------------------------------------------------------

.tce_con_documento <- function(envir = parent.frame()) {
  testthat::local_mocked_bindings(
    .tablero_leer = function(s) list(paginas = list(list(id = "p1")), identidad = list(titulo = "Ola 1"), revision = 3L),
    .tablero_exigir_base_fijada = function(...) invisible(NULL),
    .tablero_bases_info = function(...) list(),
    .env = envir)
}

test_that("lanzar: valida sin red el nombre, la credencial y la confirmación de reemplazo; el token viaja en un insumo que se borra", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso, credencial = FALSE)
  .tce_con_documento()
  enviado <- NULL
  testthat::local_mocked_bindings(job_submit = function(...) { enviado <<- list(...); "job-1" })

  err <- tryCatch(.tablero_enlace_lanzar(sid, "Mal Nombre", FALSE), api_error = function(e) e)
  expect_identical(err$code, "E_CLOUDFLARE_NOMBRE")
  err <- tryCatch(.tablero_enlace_lanzar(sid, .tce_nombre, FALSE), api_error = function(e) e)
  expect_identical(err$code, "E_CLOUDFLARE_SIN_CREDENCIAL")
  expect_identical(conditionMessage(err), "Falta conectar Cloudflare en Ajustes, Cuentas conectadas.")
  expect_null(enviado)

  .cf_credencial_guardar(.cff_token, .cff_cuenta)
  .tablero_enlaces_registrar(sid, list(nombre = .tce_nombre, url = "https://x"))
  err <- tryCatch(.tablero_enlace_lanzar(sid, .tce_nombre, FALSE), api_error = function(e) e)
  expect_identical(err$code, "E_CLOUDFLARE_NOMBRE_OCUPADO")
  expect_identical(err$details$ocupado_por, "este_tablero")

  out <- .tablero_enlace_lanzar(sid, .tce_nombre, TRUE)
  expect_identical(out[c("ok", "job_id", "kind")], list(ok = TRUE, job_id = "job-1", kind = "dashboard.tablero_enlace"))
  expect_identical(enviado$kind, "dashboard.tablero_enlace")
  expect_identical(enviado$dedupe_key, "tablero_enlace")
  expect_identical(attr(enviado$func, "prosecnur_job_function_name"), "tablero_enlace_job_runner")
  expect_true(enviado$args$registrado)
  expect_true(enviado$args$reemplazar)
  # Los argumentos del worker no llevan el token: solo la ruta del insumo.
  expect_false(grepl(.cff_token, paste(unlist(enviado$args), collapse = " "), fixed = TRUE))
  insumo <- readRDS(enviado$args$secretos_path)
  expect_identical(insumo, list(token = .cff_token, account_id = .cff_cuenta))
  expect_true(file.exists(enviado$args$state_path))
  # on_cleanup borra los dos insumos en cualquier final (también al deduplicar).
  enviado$on_cleanup(list(status = "deduplicado"))
  expect_false(file.exists(enviado$args$secretos_path))
  expect_false(file.exists(enviado$args$state_path))
  expect_length(falso$llamadas, 0L)
})

# --- Worker: publicación completa ----------------------------------------------------------

test_that("worker: sube, despliega, activa y comprueba; registra el enlace en el proyecto y el zip; el token no sale", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  session_set(sid, "project_dirty", FALSE)
  out <- .tce_correr(sid)
  d <- out$datos
  expect_true(d$ok)
  expect_true(d$desplegado)
  expect_identical(d$url, "https://resultados-2026-k3f9qa.cuenta-de-prueba.workers.dev")
  expect_identical(d$subdominio, .cff_sub)
  expect_true(d$comprobado)
  expect_null(d$aviso)
  expect_identical(d$archivos, 10L)
  expect_identical(d$omitidos$js_gemelos, 6L)
  expect_identical(.cff_etapas_llamadas(falso),
                   c("subdominio", "listar", "sesion", "lote", "lote", "lote", "lote", "desplegar", "activar", "comprobar"))
  # La comprobación del nombre lista la cuenta entera.
  expect_identical(falso$llamadas[[2]]$query, "")
  # Fases en orden, con las del armado primero.
  expect_identical(unique(out$fases), c("base", "estados", "lista", "datos_personales", "comprimir", "preparar", "subir",
                                        "activar", "comprobar"))
  ultimo_subir <- jsonlite::fromJSON(out$progresos[max(which(out$fases == "subir"))])
  expect_identical(ultimo_subir$current, 10L)
  expect_identical(ultimo_subir$total, 10L)
  expect_identical(ultimo_subir$step, 4L)
  expect_identical(ultimo_subir$steps, 4L)
  expect_identical(ultimo_subir$message, "Subida: 10 de 10 archivos")
  pct <- vapply(out$progresos, function(x) as.numeric(jsonlite::fromJSON(x)$percent %||% NA), numeric(1))
  expect_false(is.unsorted(pct[!is.na(pct)]))

  # El insumo con el token se borró en cuanto el worker lo leyó.
  expect_false(file.exists(out$secretos_path))
  .tce_sin_token(out)

  p <- out$publico
  expect_true(p$ok)
  expect_identical(p$url, d$url)
  expect_true(nzchar(p$file_id))
  expect_identical(session_get(sid)$files[[p$file_id]]$kind, "dashboard_tablero_paquete")
  reg <- session_get(sid)$tablero_enlaces
  expect_length(reg, 1L)
  expect_identical(sort(names(reg[[1]])),
                   sort(c("nombre", "url", "subdominio", "publicado_en", "revision_publicada", "archivos", "peso_bytes")))
  expect_identical(reg[[1]]$nombre, .tce_nombre)
  expect_identical(reg[[1]]$url, d$url)
  expect_true(isTRUE(session_get(sid)$project_dirty))
  # Ni el token ni la cuenta quedan en la sesión (que es lo que viaja en el .pulso).
  sesion_txt <- paste(capture.output(str(session_get(sid), list.len = 1e4, nchar.max = 1e4)), collapse = "\n")
  expect_false(grepl(.cff_token, sesion_txt, fixed = TRUE))
  expect_false(grepl(.cff_cuenta, sesion_txt, fixed = TRUE))

  # Republicar el mismo tablero reutiliza el nombre y reemplaza la entrada.
  falso2 <- .cff_nuevo(list(listar = .cff_ok(list(list(id = .tce_nombre)))))
  .cff_instalar(falso2)
  otra <- .tce_correr(sid, reemplazar = TRUE, registrado = TRUE)
  expect_true(otra$datos$ok)
  expect_length(session_get(sid)$tablero_enlaces, 1L)
})

test_that("worker: un nombre que ya existe en la cuenta y no es de este tablero falla antes de armar nada", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(listar = .cff_ok(list(list(id = .tce_nombre)))))
  .cff_instalar(falso)
  armado <- 0L
  out <- .tce_correr(sid, armado = function(...) { armado <<- armado + 1L; .tce_armado(...) })
  expect_false(out$datos$ok)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_NOMBRE_OCUPADO")
  expect_identical(out$datos$error$details$ocupado_por, "otro")
  expect_identical(armado, 0L)
  expect_identical(.cff_etapas_llamadas(falso), c("subdominio", "listar"))
  expect_false(out$publico$ok)
  expect_null(session_get(sid)$tablero_enlaces)
  # Registrado pero sin confirmar el reemplazo, tampoco.
  falso <- .cff_nuevo(list(listar = .cff_ok(list(list(id = .tce_nombre)))))
  .cff_instalar(falso)
  expect_identical(.tce_correr(sid, registrado = TRUE, reemplazar = FALSE)$datos$error$code, "E_CLOUDFLARE_NOMBRE_OCUPADO")
})

test_that("worker: una cuenta con 100 Workers da E_CLOUDFLARE_LIMITE para un nombre nuevo", {
  sid <- .tce_sesion()
  cien <- lapply(seq_len(100), function(i) list(id = sprintf("w%03d-aaaaaa", i)))
  falso <- .cff_nuevo(list(listar = .cff_ok(cien)))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_LIMITE")
  expect_identical(out$datos$error$details$workers, 100L)
  expect_match(out$datos$error$message, "100 Workers")
})

test_that("worker: un archivo de más de 25 MiB da E_CLOUDFLARE_LIMITE sin tocar la cuenta y sin dejar carpeta ni zip", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  out <- .tce_correr(sid, armado = function(sid, destino, progreso = NULL) {
    r <- .tce_armado(sid, destino, progreso)
    con <- file(file.path(destino, "datos", "p1", "grande.json"), "wb")
    seek(con, CF_MAX_BYTES_ARCHIVO, rw = "write"); writeBin(as.raw(0), con); close(con)
    r
  })
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_LIMITE")
  # Solo las lecturas previas del nombre: ninguna sesión de subida ni despliegue.
  expect_identical(.cff_etapas_llamadas(falso), c("subdominio", "listar"))
  expect_false(dir.exists(out$carpeta))
  expect_false(file.exists(out$result_path))
})

test_that("worker: un lote que no sube da E_CLOUDFLARE_SUBIDA; no hay PUT ni registro", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(lote = .cff_fallo(503L)))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_SUBIDA")
  expect_false(out$datos$desplegado)
  expect_false("desplegar" %in% .cff_etapas_llamadas(falso))
  expect_identical(out$publico$error$code, "E_CLOUDFLARE_SUBIDA")
  expect_null(session_get(sid)$tablero_enlaces)
  expect_false(dir.exists(out$carpeta))
  .tce_sin_token(out)
})

test_that("worker: un error en el PUT da E_CLOUDFLARE_ACTIVACION y no se escribe s$tablero_enlaces", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(desplegar = .cff_fallo(400L, 10021L, "At least one module must be present")))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_ACTIVACION")
  expect_false(out$datos$desplegado)
  expect_false(out$publico$ok)
  expect_null(session_get(sid)$tablero_enlaces)
  expect_false(file.exists(out$marca_path))
  expect_false(file.exists(out$result_path))
  .tce_sin_token(out)
})

test_that("worker: si falla workers.dev después del PUT, el Worker ya existe: se registra y el resultado dice el error", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(activar = .cff_fallo(500L)))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_false(out$datos$ok)
  expect_true(out$datos$desplegado)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_ACTIVACION")
  expect_false(out$publico$ok)
  expect_identical(out$publico$error$code, "E_CLOUDFLARE_ACTIVACION")
  expect_identical(out$publico$url, "https://resultados-2026-k3f9qa.cuenta-de-prueba.workers.dev")
  expect_length(session_get(sid)$tablero_enlaces, 1L)
})

test_that("worker: tiempo agotado al abrir la sesión es E_CLOUDFLARE_RED; la comprobación sin respuesta deja el aviso", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(sesion = simpleError("Timeout was reached: Operation timed out after 120000 milliseconds")))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_RED")
  expect_identical(sum(.cff_etapas_llamadas(falso) == "sesion"), 4L)

  falso <- .cff_nuevo(list(comprobar = list(status = 404L, body = list(), headers = list())))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_true(out$datos$ok)
  expect_false(out$publico$comprobado)
  expect_identical(out$publico$aviso, "El enlace puede tardar unos minutos en responder.")
})

test_that("worker: credencial inválida es E_CLOUDFLARE_TOKEN; un error interno sale con referencia y sin el token", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(subdominio = .cff_fallo(401L)))
  .cff_instalar(falso)
  out <- .tce_correr(sid)
  expect_identical(out$datos$error$code, "E_CLOUDFLARE_TOKEN")
  .tce_sin_token(out)

  falso <- .cff_nuevo()
  .cff_instalar(falso)
  out <- .tce_correr(sid, armado = function(...) stop("fallo interno con ", .cff_token))
  expect_identical(out$datos$error$code, "E_TABLERO_ENLACE_FALLO")
  expect_match(out$datos$error$message, "^No se pudo publicar el enlace del tablero \\(ref\\. [0-9A-F]{8}\\)\\.$")
  expect_true(any(grepl("E_TABLERO_ENLACE_FALLO", out$mensajes, fixed = TRUE)))
  .tce_sin_token(out)
})

test_that("cancelar después del PUT: on_cleanup registra el enlace con la marca del worker", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  marca <- tempfile(fileext = ".json")
  writeLines(as.character(jsonlite::toJSON(list(desplegado = TRUE, nombre = .tce_nombre, url = "https://u",
                                                subdominio = .cff_sub, revision_publicada = 2L, archivos = 9L,
                                                peso_bytes = 10, publicado_en = "2026-11-23T00:00:00Z"),
                                           auto_unbox = TRUE)), marca)
  limpieza <- .tablero_enlace_on_cleanup(sid, tempfile(), tempfile(), marca)
  limpieza(list(status = "cancelled"))
  reg <- session_get(sid)$tablero_enlaces
  expect_identical(reg[[1]]$nombre, .tce_nombre)
  expect_identical(reg[[1]]$revision_publicada, 2L)
  expect_false(file.exists(marca))
  # Cancelado antes del PUT (sin marca): nada se registra.
  sid2 <- .tce_sesion()
  .tablero_enlace_on_cleanup(sid2, tempfile(), tempfile(), tempfile())(list(status = "cancelled"))
  expect_null(session_get(sid2)$tablero_enlaces)
})

# --- Lista y retiro (grupo 8) --------------------------------------------------------------

test_that("lista: une la cuenta con el registro (en_la_cuenta, en_este_proyecto, desactualizado)", {
  sid <- .tce_sesion()
  ajeno <- list(id = "de-otro-proyecto-zzzzzz", created_on = "2026-10-01T00:00:00Z",
                modified_on = "2026-10-02T00:00:00Z", has_assets = TRUE, tags = list("prosecnur-tablero"))
  propio <- list(id = .tce_nombre, created_on = "2026-11-01T00:00:00Z", modified_on = "2026-11-20T00:00:00Z",
                 has_assets = TRUE, tags = list("prosecnur-tablero"))
  falso <- .cff_nuevo(list(listar = function(ll, n) {
    if (grepl("tags=", ll$query, fixed = TRUE)) .cff_ok(list(propio, ajeno)) else .cff_ok(list(propio, ajeno))
  }))
  .cff_instalar(falso)
  revision <- .tablero_leer(session_get(sid))$revision
  .tablero_enlaces_registrar(sid, list(nombre = .tce_nombre, url = "https://resultados-2026-k3f9qa.cuenta-de-prueba.workers.dev",
                                       subdominio = .cff_sub, publicado_en = "2026-11-20T00:00:00Z",
                                       revision_publicada = revision, archivos = 10L, peso_bytes = 2048))
  .tablero_enlaces_registrar(sid, list(nombre = "borrado-en-el-panel-yyyyyy", url = "https://b", subdominio = .cff_sub,
                                       publicado_en = "2026-11-10T00:00:00Z", revision_publicada = revision - 1L))
  out <- .tablero_enlaces_lista(sid)
  expect_identical(out$cuenta, list(subdominio = .cff_sub))
  expect_length(out$avisos, 0L)
  # Primero el filtro por etiqueta; como un registrado no aparece, se lista la cuenta entera.
  listados <- Filter(function(l) l$etapa == "listar", falso$llamadas)
  expect_identical(vapply(listados, `[[`, "", "query"), c("tags=prosecnur-tablero:yes", ""))
  por <- stats::setNames(out$enlaces, vapply(out$enlaces, `[[`, "", "nombre"))
  expect_identical(names(por), c(.tce_nombre, "borrado-en-el-panel-yyyyyy", "de-otro-proyecto-zzzzzz"))
  campos <- c("nombre", "url", "publicado_en", "modificado_en", "revision_publicada", "revision_actual", "desactualizado",
              "peso_bytes", "archivos", "en_la_cuenta", "en_este_proyecto")
  for (e in out$enlaces) expect_identical(names(e), campos)
  expect_true(por[[.tce_nombre]]$en_la_cuenta)
  expect_true(por[[.tce_nombre]]$en_este_proyecto)
  expect_false(por[[.tce_nombre]]$desactualizado)
  expect_identical(por[[.tce_nombre]]$modificado_en, "2026-11-20T00:00:00Z")
  expect_false(por[["borrado-en-el-panel-yyyyyy"]]$en_la_cuenta)
  expect_true(por[["borrado-en-el-panel-yyyyyy"]]$desactualizado)
  expect_false(por[["de-otro-proyecto-zzzzzz"]]$en_este_proyecto)
  expect_identical(por[["de-otro-proyecto-zzzzzz"]]$url, "https://de-otro-proyecto-zzzzzz.cuenta-de-prueba.workers.dev")
  # El cuerpo serializado: null y no {} para lo desconocido.
  json <- .tablero_cuerpo_json(c(list(ok = TRUE), out))
  expect_true(grepl("\"revision_publicada\":null", json, fixed = TRUE))
})

test_that("lista: sin credencial sale solo del proyecto con el aviso sin_credencial; si la cuenta falla, cuenta_no_disponible", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso, credencial = FALSE)
  .tablero_enlaces_registrar(sid, list(nombre = .tce_nombre, url = "https://u", publicado_en = "2026-11-20T00:00:00Z"))
  out <- .tablero_enlaces_lista(sid)
  expect_null(out$cuenta)
  expect_identical(out$avisos[[1]]$codigo, "sin_credencial")
  expect_length(out$enlaces, 1L)
  expect_true(is.na(out$enlaces[[1]]$en_la_cuenta))
  expect_length(falso$llamadas, 0L)

  falso <- .cff_nuevo(list(listar = .cff_fallo(403L)))
  .cff_instalar(falso)
  out <- .tablero_enlaces_lista(sid)
  expect_null(out$cuenta)
  expect_identical(out$avisos[[1]]$codigo, "cuenta_no_disponible")
  expect_identical(out$avisos[[1]]$code, "E_CLOUDFLARE_TOKEN")
  expect_length(out$enlaces, 1L)
})

test_that("retiro: borra un enlace del registro aunque Cloudflare responda 404; nunca un Worker que la app no creó", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo(list(borrar = .cff_fallo(404L)))
  .cff_instalar(falso)
  session_set(sid, "project_dirty", FALSE)
  .tablero_enlaces_registrar(sid, list(nombre = .tce_nombre, url = "https://u"))
  out <- .tablero_enlace_retirar(sid, .tce_nombre)
  expect_identical(out, list(ok = TRUE, retirado = .tce_nombre, ya_no_estaba = TRUE))
  expect_length(session_get(sid)$tablero_enlaces, 0L)
  expect_true(isTRUE(session_get(sid)$project_dirty))
  expect_identical(.cff_etapas_llamadas(falso), "borrar")

  # Ni registrado ni con la etiqueta: no se borra.
  falso <- .cff_nuevo(list(listar = .cff_ok(list())))
  .cff_instalar(falso)
  err <- tryCatch(.tablero_enlace_retirar(sid, "ajeno-del-panel-aaaaaa"), api_error = function(e) e)
  expect_identical(err$code, "E_CLOUDFLARE_NOMBRE_OCUPADO")
  expect_false("borrar" %in% .cff_etapas_llamadas(falso))
  # Con la etiqueta (de otro proyecto), sí.
  falso <- .cff_nuevo(list(listar = .cff_ok(list(list(id = "de-otro-proyecto-zzzzzz", tags = list("prosecnur-tablero"))))))
  .cff_instalar(falso)
  expect_true(.tablero_enlace_retirar(sid, "de-otro-proyecto-zzzzzz")$ok)
  expect_identical(.cff_etapas_llamadas(falso), c("listar", "borrar"))
  expect_identical(tryCatch(.tablero_enlace_retirar(sid, "No Vale"), api_error = function(e) e$code),
                   "E_CLOUDFLARE_NOMBRE")
})

# --- Rutas ---------------------------------------------------------------------------------

.tce_llamar <- function(sid, verbo, path, body = NULL, ...) {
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
  out <- endpoints[[hit]]$getFunc()(req, res, ...)
  list(status = as.integer(res$status), json = out)
}

test_that("rutas: las cuatro del enlace existen con el serializador del tablero y validan su entrada", {
  sid <- .tce_sesion()
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  r <- .tce_llamar(sid, "GET", "/api/dashboard/tablero/enlace/nombre", propuesto = "Resultados 2026")
  expect_identical(r$status, 200L)
  expect_true(r$json$ok)
  expect_match(r$json$nombre, "^resultados-2026-[a-z0-9]{6}$")
  expect_true(grepl("\"ocupado_por\":null", .tablero_cuerpo_json(r$json), fixed = TRUE))

  r <- .tce_llamar(sid, "POST", "/api/dashboard/tablero/enlace", body = list(nombre = .tce_nombre, reemplazar = "si"))
  expect_identical(r$status, 400L)
  expect_identical(r$json$error$code, "E_BAD_REQUEST")
  r <- .tce_llamar(sid, "POST", "/api/dashboard/tablero/enlace", body = list(nombre = .tce_nombre, otro = 1))
  expect_identical(r$status, 400L)
  r <- .tce_llamar(sid, "POST", "/api/dashboard/tablero/enlace", body = list(nombre = "MAL"))
  expect_identical(r$json$error$code, "E_CLOUDFLARE_NOMBRE")

  r <- .tce_llamar(sid, "GET", "/api/dashboard/tablero/enlaces")
  expect_true(r$json$ok)
  expect_identical(r$json$cuenta$subdominio, .cff_sub)

  .tablero_enlaces_registrar(sid, list(nombre = .tce_nombre, url = "https://u"))
  r <- .tce_llamar(sid, "DELETE", "/api/dashboard/tablero/enlaces/<nombre>", nombre = .tce_nombre)
  expect_identical(r$json, list(ok = TRUE, retirado = .tce_nombre, ya_no_estaba = FALSE))
})

# --- Con un paquete real (acnur_acg) ------------------------------------------------------

test_that("con el paquete real: no sube las copias .js, sube los nombres con = y ~ tal cual y deja el enlace registrado", {
  ruta <- system.file("reference_projects", "acnur_acg", "acnur_acg.pulso", package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_acg", "acnur_acg.pulso")
  testthat::skip_if_not(file.exists(ruta), "sin el proyecto acnur_acg")
  copia <- withr::local_tempdir()
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  sid <- ld$session_id
  withr::defer(session_delete(sid))
  bl <- function(id, col, consulta) list(id = id, tipo = "barras",
                                         posicion = list(col = col, fila = 0L, ancho = 6L, alto = 2L), consulta = consulta)
  .tablero_guardar(sid, list(identidad = list(titulo = "Ola 1"),
                             cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
                             paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
                               bl("edu", 0L, list(medida = "frecuencia", variables = list("M3_edu"))))))), 0L)
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  out <- .tce_correr(sid, armado = .tablero_paquete_armar)
  expect_true(out$datos$ok)
  sesion <- Filter(function(l) l$etapa == "sesion", falso$llamadas)[[1]]
  rutas <- names(sesion$body$manifest)
  presentes <- list.files(out$carpeta, recursive = TRUE)
  copias_js <- presentes[grepl("\\.js$", presentes) & sub("\\.js$", ".json", presentes) %in% presentes]
  expect_gt(length(copias_js), 0L)
  expect_false(any(paste0("/", copias_js) %in% rutas))
  expect_true(all(c("/tablero.json", "/indice.json") %in% rutas))
  expect_true(any(grepl("^/datos/p1/E2_sex=[^/]+\\.json$", rutas)))
  expect_identical(length(rutas), length(presentes) - length(copias_js))
  subidos <- unlist(lapply(Filter(function(l) l$etapa == "lote", falso$llamadas), function(l) names(l$partes)))
  expect_setequal(subidos, unique(vapply(sesion$body$manifest, `[[`, "", "hash")))
  expect_identical(session_get(sid)$tablero_enlaces[[1]]$revision_publicada, .tablero_leer(session_get(sid))$revision)
  .tce_sin_token(out)
})
