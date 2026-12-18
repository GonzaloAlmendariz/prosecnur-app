# Integridad de los recorridos (plan del Dashboard, etapa E7; dashboard_tablero_recorridos.R).
#
# Lo que fija este archivo:
#   1. Error al guardar: lo que se comprueba con el documento solo (página, bloque,
#      ítem, logo, filtro declarado). Borrar un bloque que un paso muestra sin quitar
#      el paso hace fallar el guardado. Los pasos se escriben como láminas: así este
#      archivo prueba también que una lámina guardada se lee como escena.
#   2. Aviso por paso: lo que necesita la base o quedó huérfano por un cambio
#      posterior (categoría del filtro, ancla, énfasis, tope de dos preguntas,
#      filtro fijo que prevalece, imagen borrada). Nada se descarta: se lista.
#   3. El paquete no se arma con avisos (E_TABLERO_RECORRIDO, sin carpeta) y, sin
#      ellos, trae el recorrido sin la nota del expositor y cada archivo que el
#      visor pide para los bloques de cada paso.

source("setup-load-all.R")

.trc_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.trc_bloque <- function(id, col, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta)
}

.trc_paso <- function(id, ...) c(list(id = id, maqueta = "grafico"), list(...))

# Dos páginas: la segunda con filtro fijo; tres filtros declarados que se cruzan.
.trc_doc <- function(pasos) list(
  cortes = list(variables = list("M5_district", "E2_sex", "M3_edu"), cruzar_dos = TRUE),
  escalas = list(confirmadas = list("likert")),
  agrupaciones = list(A7_trust = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))),
  paginas = list(
    list(id = "p1", nombre = "Panorama", bloques = list(
      .trc_bloque("confianza", 0L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))),
      .trc_bloque("sexo", 4L, "dona", list(medida = "frecuencia", variables = list("E2_sex"))),
      .trc_bloque("empleo", 8L, "cruce", list(medida = "cruce", variables = list("M4_employment"), cruce = "M3_edu")))),
    list(id = "p2", nombre = "Mujeres", filtro = list(variable = "E2_sex", codigo = "2"), bloques = list(
      .trc_bloque("conf_m", 0L, "barras", list(medida = "frecuencia", variables = list("A7_trust"),
                                               filtro = list(variable = "M3_edu", codigo = "3")))))),
  recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = pasos)))

.trc_pasos_validos <- function() list(
  .trc_paso("s_portada", maqueta = "portada", pagina = "p1", nota = "Interno: abrir con el objetivo"),
  .trc_paso("s_conf", pagina = "p1", foco = "confianza", filtro = list(list(variable = "M5_district", codigo = "sjl")),
            enfasis = "favorable",
            anotaciones = list(list(id = "a1", tipo = "llamada", ancla = "5"),
                               list(id = "a2", tipo = "corchete", ancla = "4", ancla_fin = "5"))),
  .trc_paso("s_comp", maqueta = "comparacion", pagina = "p1", foco = "sexo", foco_b = "confianza", comparar = "filtros",
            filtro_a = list(list(variable = "M5_district", codigo = "ate")),
            filtro_b = list(list(variable = "M5_district", codigo = "sjm")),
            anotaciones = list(list(id = "a3", tipo = "referencia", ancla = "2", lado = "b"))),
  .trc_paso("s_cruce", pagina = "p1", foco = "empleo", filtro = list(list(variable = "M5_district", codigo = "smp")),
            anotaciones = list(list(id = "a4", tipo = "llamada", ancla = "1"))),
  .trc_paso("s_mujeres", pagina = "p2", foco = "conf_m"))

.trc_guardar <- function(sid, doc) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
}

.trc_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.trc_avisos <- function(rev) {
  unlist(lapply(rev$recorridos, function(r) lapply(r$pasos, function(p) {
    vapply(p$avisos, function(a) paste(p$paso, a$codigo, a$valor %||% "", sep = "|"), "")
  })))
}

test_that("error al guardar: un paso que nombra un bloque, una página, un ítem, un logo o un filtro que el documento no tiene", {
  base <- .trc_doc(.trc_pasos_validos())
  casos <- list(
    list(bloque_borrado = function(d) { d$paginas[[1]]$bloques[[1]] <- NULL; d }, code = "E_TABLERO_INVALIDO"),
    list(otra_pagina = function(d) { d$recorridos[[1]]$pasos[[5]]$pagina <- "p1"; d }, code = "E_TABLERO_INVALIDO"),
    list(pagina = function(d) { d$recorridos[[1]]$pasos[[1]]$pagina <- "p9"; d }, code = "E_TABLERO_INVALIDO"),
    list(item = function(d) { d$recorridos[[1]]$pasos[[2]]$item <- "i_x"; d }, code = "E_TABLERO_INVALIDO"),
    list(logo = function(d) { d$recorridos[[1]]$pasos[[1]]$imagen <- "sin-logo"; d }, code = "E_TABLERO_INVALIDO"),
    list(no_declarado = function(d) {
      d$recorridos[[1]]$pasos[[2]]$filtro <- list(list(variable = "A1_leg", codigo = "1")); d }, code = "E_TABLERO_CORTE"))
  expect_silent(.tablero_normalizar(base))
  for (caso in casos) {
    e <- .trc_error(.tablero_normalizar(caso[[1]](base)))
    expect_s3_class(e, "api_error")
    expect_identical(e$code, caso$code, info = names(caso)[[1]])
    if (identical(caso$code, "E_TABLERO_INVALIDO")) expect_identical(e$details$recorrido, "r1", info = names(caso)[[1]])
  }
})

test_that("sin referencias rotas: revisión en cero y el paquete trae el recorrido y cada archivo que piden sus pasos (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .trc_abrir()
  doc <- .trc_guardar(sid, .trc_doc(.trc_pasos_validos()))
  rev <- .tablero_recorridos_revision(sid)
  expect_identical(rev$total, 0L)
  expect_identical(rev$recorridos, list())
  destino <- file.path(withr::local_tempdir(), "paquete")
  # El recorrido viaja en su propia entrega; el dashboard no lo lleva.
  ix <- .tablero_paquete_armar(sid, destino, recorrido = "r1")
  expect_identical(ix$resumen$recorridos, 1L)
  expect_identical(ix$entrega, list(tipo = "recorrido", recorrido = "r1"))
  t <- .tablero_paquete_leer(file.path(destino, "tablero.json"))
  expect_identical(vapply(t$recorridos[[1]]$pasos, `[[`, "", "id"), vapply(doc$recorridos[[1]]$pasos, `[[`, "", "id"))
  expect_false(any(vapply(t$recorridos[[1]]$pasos, function(p) "nota" %in% names(p), logical(1))))
  expect_false(grepl("Interno: abrir", paste(readLines(file.path(destino, "tablero.js"), warn = FALSE), collapse = ""), fixed = TRUE))
  # Cada estado de cada paso: el archivo que el visor pide para cada bloque de su página existe y lo trae.
  declaradas <- as.character(unlist(doc$cortes$variables))
  vistos <- 0L
  for (paso in doc$recorridos[[1]]$pasos) {
    # Cada escena con página: el filtro de la escena y, en una comparación, el de cada lado.
    if (is.null(paso$encuadre$pagina)) next
    pg <- Filter(function(p) identical(p$id, paso$encuadre$pagina), doc$paginas)[[1]]
    filtros <- c(list(paso$estado$filtro),
                 lapply(paso$encuadre$bloques, function(e) .tablero_filtros_del_lado(paso$estado$filtro, e$filtro)))
    for (filtro in filtros) for (b in pg$bloques) {
      cb <- .tablero_visor_corte_del_bloque(b, pg, filtro, .tablero_territorio_del_bloque(doc, pg, b, estudio_active_base(sid)))
      ruta <- file.path(destino, "datos", pg$id, .tablero_paquete_nombre_estado(.tablero_visor_ordenar_corte(cb$aplica, declaradas)))
      expect_true(file.exists(ruta), info = paste(paso$id, b$id))
      expect_true(file.exists(sub("\\.json$", ".js", ruta)), info = paste(paso$id, b$id))
      expect_true(b$id %in% vapply(.tablero_paquete_leer(ruta)$resultados, `[[`, "", "bloque"), info = paste(paso$id, b$id))
      vistos <- vistos + 1L
    }
  }
  expect_gt(vistos, 10L)
  # El paso de la página con filtro fijo (Sexo = Mujer) y bloque con filtro fijo (Educación = 3)
  # lee el archivo con los dos fijos.
  expect_true(file.exists(file.path(destino, "datos", "p2", "E2_sex=2+M3_edu=3.json")))
})

test_that("referencias huérfanas: cada una se lista en su paso con su causa, sin descartar el paso (acnur_acg)", {
  sid <- .trc_abrir()
  pasos <- .trc_pasos_validos()
  pasos[[2]]$filtro <- list(list(variable = "M5_district", codigo = "zzz"))      # categoría que la base no tiene
  pasos[[2]]$anotaciones[[1]]$ancla <- "77"                                      # opción que la pregunta no tiene
  pasos[[3]]$anotaciones[[1]]$ancla <- "Mujer"                                   # un rótulo no es un código
  pasos[[4]]$anotaciones[[1]]$ancla <- "4"                                       # M4_employment sí tiene 4: válido
  # Una anotación en una portada no tenía dónde dibujarse: al leer la lámina como escena no pasa
  # (dashboard_tablero_escenas_migrar.R) y ya no es un aviso.
  pasos[[1]]$anotaciones <- list(list(id = "a0", tipo = "llamada", ancla = "1"))
  # Tope: la página fija Sexo y el bloque fija Educación; el paso suma Distrito.
  pasos[[5]]$filtro <- list(list(variable = "M5_district", codigo = "olivos"))
  # Filtro fijo que prevalece: el paso pide Educación = 1 donde el bloque fija Educación = 3.
  pasos[[6]] <- .trc_paso("s_fijo", pagina = "p2", foco = "conf_m", filtro = list(list(variable = "M3_edu", codigo = "1")))
  doc <- .trc_doc(pasos)
  .trc_guardar(sid, doc)
  rev <- .tablero_recorridos_revision(sid)
  avisos <- .trc_avisos(rev)
  expect_true("s_conf|filtro_sin_estado|zzz" %in% avisos)
  expect_true("s_conf|ancla_huerfana|77" %in% avisos)
  expect_true("s_comp|ancla_huerfana|Mujer" %in% avisos)
  expect_false(any(grepl("^s_portada", avisos)))
  expect_true("s_mujeres|filtro_fuera_del_tope|olivos" %in% avisos)
  expect_true("s_fijo|filtro_fijo_prevalece|1" %in% avisos)
  expect_false(any(grepl("^s_cruce", avisos)))
  expect_identical(rev$total, length(avisos))
  expect_true(all(sub("^[^|]*\\|([^|]*)\\|.*$", "\\1", avisos) %in% TABLERO_RECORRIDO_AVISOS))
  # Cada aviso dice su causa y nombra lo que falla.
  a <- Filter(function(p) identical(p$paso, "s_conf"), rev$recorridos[[1]]$pasos)[[1]]$avisos
  ancla <- Filter(function(x) identical(x$codigo, "ancla_huerfana"), a)[[1]]
  expect_identical(ancla$elemento, "a1")
  expect_identical(ancla$bloque, "confianza")
  expect_match(ancla$mensaje, "no es una opción", fixed = TRUE)

  # Énfasis huérfano por un cambio posterior: se quita la agrupación que destacaba.
  doc2 <- .trc_doc(.trc_pasos_validos())
  doc2$agrupaciones <- list()
  .trc_guardar(sid, doc2)
  expect_true("s_conf|enfasis_huerfano|favorable" %in% .trc_avisos(.tablero_recorridos_revision(sid)))

  # El paquete no se arma con avisos, y lo dice con la misma lista.
  .trc_guardar(sid, doc)
  destino <- file.path(withr::local_tempdir(), "paquete")
  e <- .trc_error(.tablero_paquete_armar(sid, destino, recorrido = "r1"))
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  expect_equal(e$status, 409)
  expect_identical(e$details$total, rev$total)
  expect_false(dir.exists(destino))
  # El resumen previo lista lo mismo antes de lanzar.
  expect_identical(.tablero_publicar_resumen(sid, recorrido = "r1")$recorridos$total, rev$total)
  # S13 de la segunda prueba: la revisión cuenta avisos, no recorridos, y lo dice su nombre;
  # cuántos recorridos viajan lo dice solo `viaja.recorridos`.
  expect_identical(rev$avisos, length(avisos))
  resumen <- .tablero_publicar_resumen(sid, recorrido = "r1")
  expect_identical(resumen$recorridos$avisos, rev$avisos)
  expect_identical(resumen$viaja$recorridos, 1L)
  # El resumen del dashboard no lleva el recorrido: ni lo cuenta ni lo revisa.
  tablero <- .tablero_publicar_resumen(sid)
  expect_identical(tablero$viaja$recorridos, 0L)
  expect_identical(tablero$recorridos$total, 0L)
})

test_that("una imagen de un paso que ya no está en el proyecto es un aviso, no un paquete con un logo roto (acnur_acg)", {
  sid <- .trc_abrir()
  # Una imagen mínima válida de 16 x 16 se registra por la ruta del motor.
  f <- tempfile(fileext = ".png")
  grDevices::png(f, width = 16, height = 16); graphics::par(mar = c(0, 0, 0, 0)); graphics::plot.new(); grDevices::dev.off()
  datos <- paste0("data:image/png;base64,", jsonlite::base64_enc(readBin(f, "raw", file.size(f))))
  img <- .tablero_imagen_registrar(sid, "logo.png", datos)
  doc <- .trc_doc(.trc_pasos_validos())
  doc$identidad <- list(titulo = "Resultados", logos = list(list(id = img$id, alt = "Logo")))
  doc$recorridos[[1]]$pasos[[1]]$imagen <- img$id
  .trc_guardar(sid, doc)
  expect_identical(.tablero_recorridos_revision(sid)$total, 0L)
  unlink(session_get(sid)$files[[img$id]]$path)
  expect_true("s_portada|imagen_no_existe|" %in% sub("\\|[^|]*$", "|", .trc_avisos(.tablero_recorridos_revision(sid))))
})

test_that("GET /recorridos/revision por la ruta: lista vacía sin recorridos y los avisos con recorridos (acnur_acg)", {
  sid <- .trc_abrir()
  llamar <- function() {
    pr <- mount_dashboard_tablero(plumber::pr())
    endpoints <- unlist(pr$endpoints, recursive = FALSE)
    hit <- which(vapply(endpoints, function(e) identical(e$path, "/api/dashboard/tablero/recorridos/revision") &&
                          "GET" %in% e$verbs, logical(1)))
    expect_length(hit, 1L)
    req <- new.env(parent = emptyenv()); req$HTTP_X_PULSO_SESSION <- sid
    res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
    out <- endpoints[[hit]]$getFunc()(req, res)
    list(status = as.integer(res$status), cuerpo = jsonlite::fromJSON(.tablero_cuerpo_json(out), simplifyVector = FALSE))
  }
  r <- llamar()
  expect_identical(r$status, 200L)
  expect_identical(r$cuerpo$total, 0L)
  expect_identical(r$cuerpo$avisos, 0L)
  expect_identical(r$cuerpo$recorridos, list())
  pasos <- .trc_pasos_validos()
  pasos[[2]]$anotaciones[[1]]$ancla <- "77"
  .trc_guardar(sid, .trc_doc(pasos))
  r <- llamar()
  expect_true(r$cuerpo$ok)
  expect_identical(r$cuerpo$total, 1L)
  expect_identical(r$cuerpo$avisos, 1L)
  expect_identical(r$cuerpo$recorridos[[1]]$pasos[[1]]$avisos[[1]]$codigo, "ancla_huerfana")
})
