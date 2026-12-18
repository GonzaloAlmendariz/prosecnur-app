# Datos del estudio en el paquete (contrato E3, sección 16; dashboard_tablero_paquete_estudio.R).
#
# Lo que fija este archivo:
#   1. Las láminas que piden la ficha técnica son las de `piezasDeLamina` en el
#      frontend (`ficha: true`): un test lee maquetas.ts.
#   2. Con una lámina de cierre o de metodología el paquete trae `ficha.json` (y su
#      .js), aunque ninguna página tenga un bloque Ficha técnica. Es la misma cifra
#      que el bloque: si el tablero tiene uno, los dos resultados son idénticos. Sin
#      esas láminas no viaja, y el índice dice `ficha: null`.
#   3. `indice.resumen.casos` son los casos del estudio sin filtro con la definición
#      del bloque de conteo: igual al valor de un bloque Cifra de casos cuando lo hay,
#      y presente aunque no lo haya. Con varias bases, `casos_por_base` por código.
#   4. El resumen previo cuenta la ficha en `viaja` y en las copias .js.

source("setup-load-all.R")

.tpe_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tpe_bloque <- function(id, tipo, consulta, col = 0L) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta)
}

.tpe_conteo <- function(id, col = 0L) .tpe_bloque(id, "cifra", list(medida = "conteo", variables = list()), col)
.tpe_ficha <- function(id, col = 0L) .tpe_bloque(id, "ficha_tecnica", NULL, col)

.tpe_recorrido <- function(maquetas) {
  list(list(id = "r1", nombre = "Gerencia", pasos = lapply(seq_along(maquetas), function(i) {
    list(id = paste0("s", i), maqueta = maquetas[[i]], pagina = "p1")
  })))
}

.tpe_guardar <- function(sid, doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)

# Las láminas de cierre y de metodología son escenas del recorrido r1: viajan en su entrega, aparte del dashboard.
# `recorrido = NULL` arma el dashboard.
.tpe_armar <- function(sid, recorrido = "r1", envir = parent.frame()) {
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  list(destino = destino, indice = .tablero_paquete_armar(sid, destino, recorrido = recorrido))
}

.tpe_resultado <- function(destino, pagina, bloque) {
  todos <- .tablero_paquete_leer(file.path(destino, "datos", pagina, "todos.json"))
  ids <- vapply(todos$resultados, `[[`, "", "bloque")
  todos$resultados[[match(bloque, ids)]]$resultado
}

.tpe_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("las láminas que piden la ficha técnica son las de piezasDeLamina en el frontend", {
  ts <- testthat::test_path("..", "..", "..", "frontend", "src", "features", "dashboard", "tablero", "modelo", "maquetas.ts")
  testthat::skip_if_not(file.exists(ts), "sin el frontend")
  lineas <- readLines(ts, warn = FALSE, encoding = "UTF-8")
  linea <- grep("ficha: true", lineas, fixed = TRUE, value = TRUE)
  expect_length(linea, 1L)
  front <- regmatches(linea, gregexpr('m === "([a-z-]+)"', linea))[[1]]
  front <- sub('^m === "([a-z-]+)"$', "\\1", front)
  expect_setequal(TABLERO_MAQUETAS_CON_FICHA, front)
  expect_true(all(TABLERO_MAQUETAS_CON_FICHA %in% TABLERO_MAQUETAS))
})

test_that("una lámina de cierre publica la ficha del estudio sin bloque Ficha técnica; los casos del estudio van en el índice (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpe_abrir()
  doc <- list(
    cortes = list(variables = list("E2_sex")),
    paginas = list(list(id = "p1", nombre = "Panorama", bloques = list(
      .tpe_bloque("confianza", "barras", list(medida = "frecuencia", variables = list("A7_trust")))))),
    recorridos = .tpe_recorrido(c("portada", "cierre")))
  .tpe_guardar(sid, doc)
  r <- .tpe_armar(sid)
  ix <- r$indice
  # Ficha del estudio a nivel del paquete, declarada en el índice, con su copia .js.
  expect_identical(ix$ficha, "ficha.json")
  rutas <- vapply(ix$archivos, `[[`, "", "ruta")
  clases <- stats::setNames(vapply(ix$archivos, `[[`, "", "clase"), rutas)
  expect_identical(unname(clases[c("ficha.json", "ficha.js")]), c("ficha", "js"))
  f <- .tablero_paquete_leer(file.path(r$destino, "ficha.json"))
  expect_identical(names(f), "resultado")
  expect_identical(f$resultado$medida, "ficha")
  expect_identical(f$resultado$corte, list())
  expect_identical(f$resultado$ficha$casos, 1283L)
  expect_identical(f$resultado$ficha$base, "b1")
  expect_identical(f$resultado$ficha$base_datos, "b1")
  expect_null(f$resultado$ficha$bases)
  # Casos del estudio aunque la página no tenga un bloque de conteo.
  expect_identical(ix$resumen$casos, 1283L)
  expect_null(ix$resumen$casos_por_base)
  indice <- .tablero_paquete_leer(file.path(r$destino, "indice.json"))
  expect_identical(indice$resumen$casos, 1283L)
  expect_identical(indice$ficha, "ficha.json")
  # El resumen previo cuenta la ficha: qué viaja y cuántas copias .js.
  previo <- .tablero_publicar_resumen(sid, recorrido = "r1")
  expect_true(previo$viaja$ficha)
  # Desde e74c01d98 el resumen previo cuenta también las copias .js de "Comparar por" del lector: todas las del
  # paquete.
  expect_identical(previo$archivos_js, sum(clases == "js"))
  # El dashboard no lleva el recorrido: sin bloque Ficha técnica, la ficha no viaja, y los casos del estudio sí.
  tablero <- .tpe_armar(sid, recorrido = NULL)
  expect_null(.tablero_paquete_leer(file.path(tablero$destino, "indice.json"))$ficha)
  expect_false(file.exists(file.path(tablero$destino, "ficha.json")))
  expect_identical(tablero$indice$resumen$casos, 1283L)
  expect_false(.tablero_publicar_resumen(sid)$viaja$ficha)
})

test_that("con bloque Ficha técnica y bloque de conteo, ficha.json y los casos del índice son la misma cifra que esos bloques (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpe_abrir()
  doc <- list(
    paginas = list(list(id = "p1", nombre = "Panorama", bloques = list(
      .tpe_conteo("casos"), .tpe_ficha("ficha", 4L)))),
    recorridos = .tpe_recorrido("metodologia"))
  .tpe_guardar(sid, doc)
  r <- .tpe_armar(sid)
  f <- .tablero_paquete_leer(file.path(r$destino, "ficha.json"))
  expect_identical(f$resultado, .tpe_resultado(r$destino, "p1", "ficha"))
  conteo <- .tpe_resultado(r$destino, "p1", "casos")
  expect_identical(conteo$celdas[[1]]$estado, "publicable")
  expect_identical(r$indice$resumen$casos, as.integer(conteo$celdas[[1]]$valor))
})

test_that("sin láminas de cierre ni de metodología la ficha no viaja y el índice lo dice (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpe_abrir()
  doc <- list(
    paginas = list(list(id = "p1", nombre = "Panorama", bloques = list(
      .tpe_bloque("confianza", "barras", list(medida = "frecuencia", variables = list("A7_trust")))))),
    recorridos = .tpe_recorrido(c("portada", "texto")))
  .tpe_guardar(sid, doc)
  r <- .tpe_armar(sid)
  expect_false(file.exists(file.path(r$destino, "ficha.json")))
  expect_false(file.exists(file.path(r$destino, "ficha.js")))
  indice <- .tablero_paquete_leer(file.path(r$destino, "indice.json"))
  expect_true("ficha" %in% names(indice))
  expect_null(indice$ficha)
  expect_identical(indice$resumen$casos, 1283L)
  previo <- .tablero_publicar_resumen(sid, recorrido = "r1")
  expect_false(previo$viaja$ficha)
  expect_identical(previo$archivos_js, sum(vapply(r$indice$archivos, `[[`, "", "clase") == "js"))
})

test_that("los casos del estudio no se publican cuando el bloque de conteo tampoco los publicaría", {
  fuente <- list()
  local_mocked_bindings(.tablero_resolver_consulta = function(...) {
    list(celdas = list(list(codigo = "casos", valor = NA_real_, estado = "suprimida")))
  })
  expect_identical(.tablero_paquete_casos_de_base(fuente, TABLERO_MINIMO_DEFECTO), NA_integer_)
  local_mocked_bindings(.tablero_resolver_consulta = function(...) list(celdas = list()))
  expect_identical(.tablero_paquete_casos_de_base(fuente, TABLERO_MINIMO_DEFECTO), NA_integer_)
  local_mocked_bindings(.tablero_resolver_consulta = function(...) {
    list(celdas = list(list(codigo = "casos", valor = 22, estado = "publicable")))
  })
  expect_identical(.tablero_paquete_casos_de_base(fuente, TABLERO_MINIMO_DEFECTO), 22L)
})

test_that("con varias bases: ficha del estudio con una ficha por base y casos por base, todo por código (acrconta_mazo)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpe_abrir("acrconta_mazo")
  doc <- list(
    bases = list(predeterminada = "estudiantes"),
    paginas = list(
      list(id = "p1", bloques = list(.tpe_conteo("c_est"))),
      list(id = "p_doc", base_datos = "docentes", bloques = list(.tpe_conteo("c_doc")))),
    recorridos = .tpe_recorrido("cierre"))
  .tpe_guardar(sid, doc)
  r <- .tpe_armar(sid)
  f <- .tablero_paquete_leer(file.path(r$destino, "ficha.json"))
  expect_identical(f$resultado$ficha$base, "b1")
  expect_identical(vapply(f$resultado$ficha$bases, `[[`, "", "base"), c("b1", "b2"))
  expect_identical(vapply(f$resultado$ficha$bases, `[[`, "", "rotulo_base"), c("Estudiantes", "Docentes"))
  # Casos por base: los mismos que el bloque de conteo de cada base.
  esperado_b1 <- as.integer(.tpe_resultado(r$destino, "p1", "c_est")$celdas[[1]]$valor)
  esperado_b2 <- as.integer(.tpe_resultado(r$destino, "p_doc", "c_doc")$celdas[[1]]$valor)
  expect_false(identical(esperado_b1, esperado_b2))
  ix <- r$indice
  expect_identical(ix$resumen$casos, esperado_b1)
  expect_identical(ix$resumen$casos_por_base,
                   list(list(base_datos = "b1", casos = esperado_b1), list(base_datos = "b2", casos = esperado_b2)))
  # Ningún archivo nombra una base por su nombre interno.
  for (f in list.files(r$destino, recursive = TRUE, pattern = "\\.(json|js)$")) {
    txt <- paste(readLines(file.path(r$destino, f), warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    for (b in c("estudiantes", "docentes")) expect_false(grepl(sprintf('"%s"', b), txt, fixed = TRUE), info = paste(f, b))
  }
})

test_that("ficha.json pasa por la lista cerrada y por la comprobación de bases: una base con su nombre interno lo pone rojo (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpe_abrir()
  .tpe_guardar(sid, list(paginas = list(list(id = "p1", bloques = list(.tpe_conteo("casos")))),
                         recorridos = .tpe_recorrido("cierre")))
  r <- .tpe_armar(sid)
  f <- .tablero_paquete_leer(file.path(r$destino, "ficha.json"))
  expect_silent(.tablero_paquete_claves_json(f, "ficha.json"))
  f$resultado$ficha$base <- "Monitoreo territorial"
  .tablero_paquete_json(f, file.path(r$destino, "ficha.json"))
  expect_identical(.tpe_error(.tablero_paquete_exigir_bases_codificadas(r$destino))$code, "E_TABLERO_PAQUETE_LISTA")
  # Una clave fuera de la lista en el índice también se detiene.
  ix <- .tablero_paquete_leer(file.path(r$destino, "indice.json"))
  ix$resumen$casos_otra <- 1L
  expect_identical(.tpe_error(.tablero_paquete_claves_json(ix, "indice.json"))$code, "E_TABLERO_PAQUETE_LISTA")
})
