# Modo de las cifras del tablero (decisión P20 del dueño; dashboard_tablero_modo.R).
#
# Lo que fija este archivo:
#   1. El documento trae `proteccion` ("aviso" por defecto, también si falta) y
#      `mostrar_casos` (FALSE por defecto); otro valor falla con E_TABLERO_INVALIDO.
#   2. En modo aviso no se oculta nada, con uno y con dos filtros: toda celda es
#      publicable con su valor y la base viaja.
#   3. `n` y `denominador` van null sin `mostrar_casos` y presentes con él, también
#      en el paquete; la base de un segmento (`denominador` de una celda con segmento)
#      viaja siempre (test-dashboard-tablero-base-grupo.R).
#   4. Base de 1 a 29: aviso `base_pequena` con base y umbral. Base 0: sin celdas y
#      aviso `sin_casos`.
#   5. El modo estricto sigue ocultando como antes, y la caché no mezcla modos.

source("setup-load-all.R")

.tmo_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tmo_bloque <- function(id, fila, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 3L), consulta = consulta)
}

# Documento con los bloques que más protección tenían: frecuencias, múltiple,
# cruce, promedio de escala, media y conteo, con tres filtros declarados.
.tmo_doc <- function(proteccion = NULL, mostrar_casos = NULL) {
  doc <- list(
    cortes = list(variables = list("M5_district", "E2_sex", "M3_edu"), cruzar_dos = TRUE),
    escalas = list(confirmadas = list("likert"), descartadas = list()),
    agrupaciones = list(A7_trust = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))),
    paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
      .tmo_bloque("trust", 0L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))),
      .tmo_bloque("empleo", 3L, "barras", list(medida = "frecuencia", variables = list("M4_employment"))),
      .tmo_bloque("info", 6L, "multiple", list(medida = "multiple", variables = list("D1_information"))),
      .tmo_bloque("cruce", 9L, "cruce", list(medida = "cruce", variables = list("A1_leg"), cruce = "M3_edu")),
      .tmo_bloque("prom", 12L, "cifra", list(medida = "promedio", variables = list("A7_trust"))),
      .tmo_bloque("edad", 15L, "cifra", list(medida = "media", variables = list("E1_age"))),
      .tmo_bloque("casos", 18L, "cifra", list(medida = "conteo", variables = list()))))))
  if (!is.null(proteccion)) doc$proteccion <- proteccion
  if (!is.null(mostrar_casos)) doc$mostrar_casos <- mostrar_casos
  doc
}

# Con dos filtros el cruce pasaría el tope de dos variables (segmento y dos
# filtros) y falla con E_TABLERO_CORTE en cualquier modo: no se pide.
.tmo_resolver <- function(sid, corte = NULL) {
  ids <- c("trust", "empleo", "info", "cruce", "prom", "edad", "casos")
  if (length(corte) >= 2L) ids <- setdiff(ids, "cruce")
  .tablero_resolver_documento(sid, ids, corte)$resultados
}

.tmo_avisos <- function(r) vapply(r$avisos, `[[`, "", "codigo")

.TMO_PROTECCION <- c("base_suprimida", "grupo_protege_opcion", "promedio_con_opcion_oculta",
                     "media_protege_otro_estado", "dos_variables_no_se_publica", "estado_protege_otro")

test_that("el documento trae proteccion 'aviso' y mostrar_casos false por defecto; otro valor falla", {
  d <- .tablero_normalizar(list())
  expect_identical(d$proteccion, "aviso")
  expect_false(d$mostrar_casos)
  d2 <- .tablero_normalizar(list(proteccion = NULL, mostrar_casos = NULL))
  expect_identical(d2$proteccion, "aviso")
  e <- .tablero_normalizar(list(proteccion = "estricta", mostrar_casos = TRUE))
  expect_identical(e$proteccion, "estricta")
  expect_true(e$mostrar_casos)
  expect_identical(.tablero_normalizar(e), e)
  err <- tryCatch(.tablero_normalizar(list(proteccion = "laxa")), api_error = function(e) e)
  expect_identical(err$code, "E_TABLERO_INVALIDO")
  expect_identical(err$details$campo, "proteccion")
  err2 <- tryCatch(.tablero_normalizar(list(mostrar_casos = "si")), api_error = function(e) e)
  expect_identical(err2$code, "E_TABLERO_INVALIDO")
  expect_identical(err2$details$campo, "mostrar_casos")
  # Las plantillas arman documentos en modo aviso.
  expect_identical(.tablero_plantilla_documento(list())$proteccion, "aviso")
  expect_false(.tablero_plantilla_documento(list())$mostrar_casos)
})

test_that("modo aviso: con uno y con dos filtros no se oculta nada y la base viaja (acnur_acg)", {
  sid <- .tmo_abrir()
  .tablero_guardar(sid, .tmo_doc(), 0L)
  cortes <- list(list(list(variable = "M5_district", codigo = "smp")),
                 list(list(variable = "M5_district", codigo = "smp"), list(variable = "E2_sex", codigo = "2")),
                 list(list(variable = "M3_edu", codigo = "1"), list(variable = "E2_sex", codigo = "1")))
  vistas <- 0L
  for (corte in cortes) {
    res <- .tmo_resolver(sid, corte)
    for (id in names(res)) {
      r <- res[[id]]
      expect_false(any(.tmo_avisos(r) %in% .TMO_PROTECCION), info = id)
      expect_true(is.integer(r$base) && r$base > 0L, info = id)
      for (c in c(r$celdas, r$grupos %||% list())) {
        expect_identical(c$estado, "publicable", info = paste(id, c$codigo))
        vistas <- vistas + 1L
      }
    }
    # Cifras que en modo estricto salían ocultas tienen valor (frecuencia de empleo en smp).
    vals <- vapply(res$empleo$celdas, function(c) as.numeric(c$valor %||% NA_real_), 0)
    expect_false(anyNA(vals))
  }
  expect_gt(vistas, 50L)
  # El cruce con dos variables (segmento y un filtro) tampoco oculta.
  r <- .tmo_resolver(sid, list(list(variable = "E2_sex", codigo = "1")))$cruce
  expect_true(all(vapply(r$celdas, `[[`, "", "estado") == "publicable"))
})

test_that("modo estricto: el mismo documento sigue ocultando (acnur_acg)", {
  sid <- .tmo_abrir()
  .tablero_guardar(sid, .tmo_doc(proteccion = "estricta"), 0L)
  r <- .tmo_resolver(sid, list(list(variable = "M5_district", codigo = "smp"), list(variable = "E2_sex", codigo = "2")))
  estados <- unlist(lapply(r, function(x) vapply(x$celdas, `[[`, "", "estado")))
  expect_true(any(estados == "suprimida"))
  expect_false(is.null(r$trust$celdas[[1]]$n))
})

test_that("sin mostrar_casos, n va null y denominador solo viaja como base de un segmento; con él viajan (acnur_acg)", {
  sid <- .tmo_abrir()
  .tablero_guardar(sid, .tmo_doc(), 0L)
  sin <- .tmo_resolver(sid)
  for (id in setdiff(names(sin), "casos")) {
    for (c in c(sin[[id]]$celdas, sin[[id]]$grupos %||% list())) {
      expect_true(is.na(c$n), info = paste(id, c$codigo))
      # La base de cada grupo de una comparación se publica siempre (decisión del 2026-11-23).
      if (identical(id, "cruce")) expect_false(is.na(c$denominador), info = paste(id, c$codigo))
      else expect_true(is.na(c$denominador), info = paste(id, c$codigo))
    }
  }
  # En el conteo el valor es el número de casos; la base siempre viaja.
  expect_identical(as.integer(sin$casos$celdas[[1]]$valor), sin$casos$base)
  expect_identical(sin$trust$base, 1283L)
  doc <- .tablero_leer(session_get(sid))
  .tablero_guardar(sid, .tmo_doc(mostrar_casos = TRUE), doc$revision)
  con <- .tmo_resolver(sid)
  for (id in setdiff(names(con), "casos")) {
    for (c in con[[id]]$celdas) expect_false(is.na(c$n), info = paste(id, c$codigo))
  }
  expect_identical(sum(vapply(con$trust$celdas, `[[`, integer(1), "n")), 1283L)
  # Mismo documento salvo el modo: la clave de caché no los mezcla.
  clave <- function(...) {
    d <- .tablero_normalizar(.tmo_doc(...))
    b <- d$paginas[[1]]$bloques[1]
    .tablero_cache_claves(d, b, "default", list("default"), list(), .tablero_paginas_por_bloque(d), "default",
                          list(nombres = character(0), madre = character(0), nombres_comparables = FALSE,
                               activa = NA_character_))
  }
  expect_false(identical(clave(), clave(mostrar_casos = TRUE)))
  expect_false(identical(clave(), clave(proteccion = "estricta")))
})

test_that("base de 2 casos: todo publicable y aviso base_pequena con base y umbral (acnur_acg)", {
  sid <- .tmo_abrir()
  .tablero_guardar(sid, .tmo_doc(), 0L)
  r <- .tmo_resolver(sid, list(list(variable = "E2_sex", codigo = "3")))$trust
  expect_identical(r$base, 2L)
  expect_gt(length(r$celdas), 0L)
  expect_true(all(vapply(r$celdas, `[[`, "", "estado") == "publicable"))
  av <- Filter(function(a) identical(a$codigo, "base_pequena"), r$avisos)
  expect_length(av, 1L)
  expect_identical(av[[1]]$base, 2L)
  expect_identical(av[[1]]$umbral, 30L)
  expect_match(av[[1]]$mensaje, "2 casos", fixed = TRUE)
  expect_false("base_suprimida" %in% .tmo_avisos(r))
  # Con 30 o más no hay aviso.
  t <- .tmo_resolver(sid)$trust
  expect_false("base_pequena" %in% .tmo_avisos(t))
})

test_that("base 0: sin celdas, base 0 y aviso sin_casos (acnur_acg)", {
  sid <- .tmo_abrir()
  .tablero_guardar(sid, .tmo_doc(), 0L)
  d <- .tablero_fuente(sid)$data
  # Una combinación de dos filtros sin casos, buscada en la base (no supuesta).
  vacia <- NULL
  for (k in sort(unique(as.character(d$M5_district)))) {
    if (!sum(as.character(d$E2_sex) == "3" & as.character(d$M5_district) == k, na.rm = TRUE)) { vacia <- k; break }
  }
  testthat::skip_if(is.null(vacia), "toda combinación tiene casos")
  r <- .tmo_resolver(sid, list(list(variable = "M5_district", codigo = vacia), list(variable = "E2_sex", codigo = "3")))$trust
  expect_identical(r$base, 0L)
  expect_identical(r$celdas, list())
  expect_identical(r$grupos, list())
  expect_true("sin_casos" %in% .tmo_avisos(r))
  expect_false("base_pequena" %in% .tmo_avisos(r))
})

test_that("en modo aviso una categoría de filtro se marca menos_del_minimo bajo 30 casos (acnur_acg)", {
  sid <- .tmo_abrir()
  doc <- .tablero_guardar(sid, .tmo_doc(), 0L)
  f <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc)
  cats <- Filter(function(v) identical(v$variable, "E2_sex"), .tablero_fuente_resumen(f, doc$minimo_casos)$variables)[[1]]$categorias
  for (c in cats) expect_identical(c$menos_del_minimo, c$n < 30L, info = c$codigo)
  f$proteccion <- "estricta"
  cats_e <- Filter(function(v) identical(v$variable, "E2_sex"), .tablero_fuente_resumen(f, doc$minimo_casos)$variables)[[1]]$categorias
  for (c in cats_e) expect_identical(c$menos_del_minimo, c$n < 5L, info = c$codigo)
})

test_that("el paquete en modo aviso: n null sin mostrar_casos, estados completos y el modo en tablero.json (acnur_acg)", {
  sid <- .tmo_abrir()
  doc <- .tmo_doc()
  doc$cortes <- list(variables = list("E2_sex"), cruzar_dos = FALSE)
  .tablero_guardar(sid, doc, 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  tablero <- .tablero_paquete_leer(file.path(destino, "tablero.json"))
  expect_identical(tablero$proteccion, "aviso")
  expect_false(tablero$mostrar_casos)
  chica <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "E2_sex=3.json"))
  por <- stats::setNames(chica$resultados, vapply(chica$resultados, `[[`, "", "bloque"))
  trust <- por$trust$resultado
  expect_identical(trust$base, 2L)
  expect_true("base_pequena" %in% vapply(trust$avisos, `[[`, "", "codigo"))
  for (c in trust$celdas) {
    expect_identical(c$estado, "publicable")
    expect_null(c$n)
    expect_null(c$denominador)
  }
  indice <- .tablero_paquete_leer(file.path(destino, "indice.json"))
  expect_identical(indice$resumen$sin_publicar, 0L)
  # Con mostrar_casos los casos viajan.
  doc$mostrar_casos <- TRUE
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino2 <- file.path(withr::local_tempdir(), "paquete2")
  .tablero_paquete_armar(sid, destino2)
  chica2 <- .tablero_paquete_leer(file.path(destino2, "datos", "p1", "E2_sex=3.json"))
  por2 <- stats::setNames(chica2$resultados, vapply(chica2$resultados, `[[`, "", "bloque"))
  expect_identical(sum(vapply(por2$trust$resultado$celdas, function(c) as.integer(c$n), integer(1))), 2L)
})

test_that("proteccion y mostrar_casos hacen la ida y vuelta por el .pulso (acnur_acg)", {
  sid <- .tmo_abrir()
  g <- .tablero_guardar(sid, .tmo_doc(proteccion = "estricta", mostrar_casos = TRUE), 0L)
  ruta <- file.path(withr::local_tempdir(), "modo.pulso")
  build_pulso(sid, ruta, project_name = "modo")
  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id))
  vuelto <- .tablero_leer(session_get(ld$session_id))
  expect_identical(vuelto$proteccion, "estricta")
  expect_true(vuelto$mostrar_casos)
  expect_identical(vuelto, g)
})

test_that("modo aviso: una columna de un cruce sin casos se declara con sin_casos y sin valor (acnur_acg)", {
  sid <- .tmo_abrir()
  doc <- .tmo_doc()
  doc$cortes <- list(variables = list("E2_sex"), cruzar_dos = FALSE)
  doc$paginas[[1]]$bloques <- list(
    .tmo_bloque("cruce", 0L, "cruce", list(medida = "cruce", variables = list("A7_trust"), cruce = "M5_district")))
  for (casos in c(FALSE, TRUE)) {
    rev <- .tablero_leer(session_get(sid))$revision
    doc$mostrar_casos <- casos
    .tablero_guardar(sid, doc, rev)
    # Sexo "Otro" tiene 2 casos: varios distritos quedan sin ninguno.
    r <- .tablero_resolver_documento(sid, NULL, list(list(variable = "E2_sex", codigo = "3")))$resultados$cruce
    cols <- unique(vapply(r$celdas, `[[`, "", "segmento_codigo"))
    vacias <- Filter(function(c) isTRUE(c$sin_casos), r$celdas)
    expect_gt(length(vacias), 0L)
    for (c in vacias) {
      expect_identical(c$estado, "publicable")   # aditivo: el estado no cambia
      expect_true(is.na(c$valor))
    }
    # Una columna con casos no lleva la marca.
    llenas <- Filter(function(c) !isTRUE(c$sin_casos), r$celdas)
    expect_gt(length(llenas), 0L)
    expect_true(all(vapply(llenas, function(c) is.null(c$sin_casos), logical(1))))
    expect_true(length(unique(vapply(vacias, `[[`, "", "segmento_codigo"))) < length(cols))
  }
})
