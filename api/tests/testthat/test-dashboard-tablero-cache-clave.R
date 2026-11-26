# Clave de la caché de resultados del tablero (dashboard_tablero_cache.R, ADR 0151 §5).
#
# Lo que fija este archivo:
#   - cada campo que decide cifras cambia la clave del bloque (un caso por campo);
#   - mover, redimensionar, retitular, cambiar el tipo de gráfico, el tema, los logos o
#     el nombre de la página NO la cambia, y guardar así no recalcula;
#   - lo que la clave deja fuera no cambia el resultado que calcula el motor: si un día
#     el motor empieza a leerlo, este archivo se pone rojo antes de servir cifras viejas;
#   - el motor no lee de `aspecto` un campo que la clave no tenga;
#   - guardar no vacía los resultados, y las familias de estados solo se vacían si
#     cambió algo que decide cifras.

source("setup-load-all.R")

# --- Ayudas ----------------------------------------------------------------------

.tc_ruta <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tc_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tc_ruta("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tc_bloque <- function(id, col, consulta, tipo = "barras") {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta,
       aspecto = list(titulo = "Un título"))
}

.tc_documento <- function() {
  list(
    identidad = list(titulo = "Resultados"),
    cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = FALSE),
    paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
      .tc_bloque("edu", 0L, list(medida = "frecuencia", variables = list("M3_edu"))),
      .tc_bloque("empleo", 4L, list(medida = "frecuencia", variables = list("M4_employment"))),
      .tc_bloque("trust", 8L, list(medida = "frecuencia", variables = list("A7_trust")))))))
}

# Un estudio sin bases declaradas: todo se lee bajo la base única sin nombre.
.tc_info <- list(nombres = character(0), madre = character(0), nombres_comparables = FALSE, activa = NA_character_)

.tc_clave <- function(doc, id = "edu", corte = list(), grupo = TABLERO_BASE_SIN_ESTUDIO,
                      activa = TABLERO_BASE_SIN_ESTUDIO) {
  d <- .tablero_normalizar(doc)
  unname(.tablero_cache_claves(d, .tablero_bloques_por_id(d, id), grupo, list(grupo), corte,
                               .tablero_paginas_por_bloque(d), activa, .tc_info))
}

# Cambia el bloque `id` de la primera página.
.tc_con_bloque <- function(doc, id, cambio) {
  doc$paginas[[1]]$bloques <- lapply(doc$paginas[[1]]$bloques, function(b) if (identical(b$id, id)) cambio(b) else b)
  doc
}

# --- Lo que decide cifras cambia la clave ----------------------------------------

.tc_cambios_de_cifra <- list(
  "consulta: la pregunta" = function(d) .tc_con_bloque(d, "edu", function(b) { b$consulta$variables <- list("M4_employment"); b }),
  "consulta: la medida" = function(d) .tc_con_bloque(d, "edu", function(b) { b$consulta$medida <- "conteo"; b }),
  "consulta: el segmento del cruce" = function(d) .tc_con_bloque(d, "edu", function(b) { b$consulta$cruce <- "E2_sex"; b }),
  "consulta: el filtro fijo del bloque" = function(d) .tc_con_bloque(d, "edu", function(b) {
    b$consulta$filtro <- list(variable = "E2_sex", codigo = "1"); b }),
  "consulta: no responde al filtro del lector" = function(d) .tc_con_bloque(d, "edu", function(b) { b$consulta$cortes <- FALSE; b }),
  "consulta: comparar con el total" = function(d) .tc_con_bloque(d, "edu", function(b) { b$consulta$comparar_total <- TRUE; b }),
  "consulta: los ítems" = function(d) .tc_con_bloque(d, "edu", function(b) {
    b$consulta$items <- list(list(id = "i1", medida = "frecuencia", variables = list("M3_edu"), codigo = "1")); b }),
  "bloque: pasa a ser un mapa" = function(d) .tc_con_bloque(d, "edu", function(b) { b$tipo <- "areas"; b }),
  "bloque: la opción que ubica el mapa (aspecto.codigo)" = function(d) .tc_con_bloque(d, "edu", function(b) {
    b$aspecto$codigo <- "2"; b }),
  "página: el filtro fijo" = function(d) { d$paginas[[1]]$filtro <- list(variable = "E2_sex", codigo = "1"); d },
  "documento: los filtros declarados" = function(d) { d$cortes$variables <- list("M5_district"); d },
  "documento: permite cruzar dos filtros" = function(d) { d$cortes$cruzar_dos <- TRUE; d },
  "documento: el mínimo de casos para suprimir" = function(d) { d$minimo_casos <- list(suprimir = 6L, insuficiente = 30L); d },
  "documento: el mínimo de casos para base insuficiente" = function(d) { d$minimo_casos <- list(suprimir = 5L, insuficiente = 40L); d },
  "documento: la protección de cifras" = function(d) { d$proteccion <- "estricta"; d },
  "documento: mostrar los casos" = function(d) { d$mostrar_casos <- TRUE; d },
  "documento: las agrupaciones" = function(d) {
    d$agrupaciones <- list(M3_edu = list(list(id = "g1", etiqueta = "Con estudios", codigos = list("2", "3")))); d },
  "documento: las escalas confirmadas" = function(d) { d$escalas <- list(confirmadas = list("likert"), descartadas = list()); d },
  "documento: el territorio" = function(d) {
    d$territorio <- list(variable = "M5_district", nivel = "distrito", ambitos = list(list(codigo = "ate", ubigeo = "150103"))); d },
  "documento: el rótulo de la base" = function(d) {
    d$bases <- list(rotulos = stats::setNames(list("Hogares"), TABLERO_BASE_SIN_ESTUDIO)); d }
)

test_that("cada campo que decide cifras cambia la clave del bloque", {
  base <- .tc_clave(.tc_documento())
  expect_identical(.tc_clave(.tc_documento()), base)   # la clave es estable
  for (nombre in names(.tc_cambios_de_cifra)) {
    expect_false(identical(.tc_clave(.tc_cambios_de_cifra[[nombre]](.tc_documento())), base), info = nombre)
  }
})

test_that("el pedido también entra en la clave: base, filtro del lector y base activa", {
  doc <- .tc_documento()
  base <- .tc_clave(doc)
  expect_false(identical(.tc_clave(doc, corte = list(list(variable = "E2_sex", codigo = "1"))), base))
  expect_false(identical(.tc_clave(doc, corte = list(list(variable = "E2_sex", codigo = "1"))),
                         .tc_clave(doc, corte = list(list(variable = "E2_sex", codigo = "2")))))
  expect_false(identical(.tc_clave(doc, grupo = "otra"), base))
  expect_false(identical(.tc_clave(doc, activa = "otra"), base))
  # Un bloque que no responde al filtro del lector guarda un solo resultado para todos los filtros.
  fijo <- .tc_con_bloque(doc, "edu", function(b) { b$consulta$cortes <- FALSE; b })
  expect_identical(.tc_clave(fijo, corte = list(list(variable = "E2_sex", codigo = "1"))), .tc_clave(fijo))
})

test_that("el cruce de otro bloque sobre la misma pregunta cambia la clave solo con protección estricta", {
  con_cruce <- function(d) {
    d$paginas[[1]]$bloques[[2]] <- .tc_bloque("empleo", 4L, list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"),
                                              tipo = "cruce")
    d
  }
  aviso <- .tc_documento()
  expect_identical(.tc_clave(con_cruce(aviso)), .tc_clave(aviso))
  estricta <- .tc_documento()
  estricta$proteccion <- "estricta"
  expect_false(identical(.tc_clave(con_cruce(estricta)), .tc_clave(estricta)))
  # La clave lleva los segmentos de toda la base, no solo los de la pregunta del bloque:
  # en modo estricto se acepta recalcular de más.
  expect_false(identical(.tc_clave(con_cruce(estricta), id = "trust"), .tc_clave(estricta, id = "trust")))
})

# --- Lo que no decide cifras no cambia la clave ----------------------------------

.tc_cambios_de_aspecto <- list(
  "mover el bloque" = function(d) .tc_con_bloque(d, "edu", function(b) { b$posicion$fila <- 5L; b }),
  "cambiar su tamaño" = function(d) .tc_con_bloque(d, "edu", function(b) { b$posicion$alto <- 6L; b$posicion$ancho <- 3L; b }),
  "cambiar su título" = function(d) .tc_con_bloque(d, "edu", function(b) { b$aspecto$titulo <- "Otro título"; b }),
  "cambiar su formato" = function(d) .tc_con_bloque(d, "edu", function(b) { b$aspecto$formato <- list(decimales = 2L); b }),
  "cambiar el tipo de gráfico" = function(d) .tc_con_bloque(d, "edu", function(b) { b$tipo <- "ranking"; b }),
  "cambiar su interacción" = function(d) .tc_con_bloque(d, "edu", function(b) { b$interaccion <- list(modo = "filtra"); b }),
  "cambiar su animación" = function(d) .tc_con_bloque(d, "edu", function(b) { b$animacion <- list(entrada = "suave"); b }),
  "mover otro bloque" = function(d) .tc_con_bloque(d, "trust", function(b) { b$posicion$fila <- 9L; b }),
  "cambiar la pregunta de otro bloque" = function(d) .tc_con_bloque(d, "trust", function(b) {
    b$consulta$variables <- list("M4_employment"); b }),
  "quitar otro bloque" = function(d) { d$paginas[[1]]$bloques <- d$paginas[[1]]$bloques[1:2]; d },
  "renombrar la página" = function(d) { d$paginas[[1]]$nombre <- "Otra"; d$paginas[[1]]$icono <- "mapa"; d },
  "cambiar el título y el subtítulo del tablero" = function(d) { d$identidad <- list(titulo = "Otro", subtitulo = "Más"); d },
  "cambiar el tema" = function(d) { d$tema <- list(acento = "#112233", animacion_comparar = "fundido"); d },
  "cambiar una paleta" = function(d) { d$paletas <- list(likert = list("1" = "#112233")); d },
  "agregar una vista" = function(d) { d$vistas <- list(list(id = "v1", nombre = "Vista", pagina = "p1", filtro = list())); d },
  "subir la revisión" = function(d) { d$revision <- 41L; d }
)

test_that("mover, redimensionar, retitular o cambiar el aspecto no cambia la clave", {
  base <- .tc_clave(.tc_documento())
  for (nombre in names(.tc_cambios_de_aspecto)) {
    expect_identical(.tc_clave(.tc_cambios_de_aspecto[[nombre]](.tc_documento())), base, info = nombre)
  }
})

test_that("lo que la clave deja fuera no cambia el resultado que calcula el motor (acnur_acg)", {
  sid <- .tc_abrir()
  # Sin caché ni memoria entre una corrida y otra: el resultado sale del motor cada vez.
  fresco <- function(doc) {
    .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
    .tablero_cache_invalidar(sid)
    .tablero_resolver_documento(sid, "edu", list(list(variable = "E2_sex", codigo = "1")))$resultados$edu
  }
  for (proteccion in c("aviso", "estricta")) {
    doc <- .tc_documento()
    doc$proteccion <- proteccion
    base <- fresco(doc)
    expect_gt(length(base$celdas), 0L)
    for (nombre in setdiff(names(.tc_cambios_de_aspecto), "subir la revisión")) {
      expect_identical(fresco(.tc_cambios_de_aspecto[[nombre]](doc)), base, info = paste(proteccion, nombre))
    }
  }
})

test_that("el motor no lee de aspecto un campo que la clave no tenga", {
  # Los archivos que arman un entregable (paquete, HTML único, plantillas, escenas,
  # recorridos, publicación, imágenes) y el modelo no resuelven bloques con caché.
  dir <- .tc_ruta("R")
  if (!dir.exists(dir)) dir <- testthat::test_path("..", "..", "R")
  archivos <- list.files(dir, "^dashboard_tablero_.*[.]R$", full.names = TRUE)
  archivos <- archivos[!grepl("_(paquete|html_unico|plantillas|escenas|recorridos|publicar|imagenes|enlace|modelo)", basename(archivos))]
  expect_gt(length(archivos), 20L)
  leidos <- unlist(lapply(archivos, function(a) {
    lineas <- readLines(a, warn = FALSE, encoding = "UTF-8")
    lineas <- lineas[!grepl("^\\s*#", lineas)]
    unlist(regmatches(lineas, gregexpr("aspecto\\$[A-Za-z_]+", lineas)))
  }))
  campos <- unique(sub("^aspecto\\$", "", leidos))
  # `todas_las_bases` es de la ficha técnica, que se resuelve siempre y no se guarda.
  expect_setequal(setdiff(campos, "todas_las_bases"), .TABLERO_CLAVE_ASPECTO)
})

# --- Guardar ---------------------------------------------------------------------

.tc_contador <- function(envir = parent.frame()) {
  cuenta <- new.env()
  cuenta$n <- 0L
  original <- .tablero_resolver_consulta
  testthat::local_mocked_bindings(.tablero_resolver_consulta = function(...) {
    cuenta$n <- cuenta$n + 1L
    original(...)
  }, .env = envir)
  cuenta
}

test_that("guardar tras mover, redimensionar o retitular no recalcula ningún bloque (acnur_acg)", {
  sid <- .tc_abrir()
  guardar <- function(doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  guardar(.tc_documento())
  cuenta <- .tc_contador()
  a <- .tablero_resolver_documento(sid)
  expect_identical(cuenta$n, 3L)
  movido <- .tc_documento()
  for (nombre in c("mover el bloque", "cambiar su tamaño", "cambiar su título", "cambiar el tipo de gráfico",
                   "renombrar la página", "cambiar el tema")) {
    movido <- .tc_cambios_de_aspecto[[nombre]](movido)
  }
  guardado <- guardar(movido)
  b <- .tablero_resolver_documento(sid)
  expect_identical(cuenta$n, 3L)
  expect_identical(b$resultados, a$resultados)
  # La respuesta lleva la revisión vigente aunque los resultados salgan de la caché.
  expect_identical(b$revision, guardado$revision)
  expect_identical(b$revision, a$revision + 1L)
})

test_that("guardar un cambio de cifras recalcula solo el bloque que cambió y sirve la cifra nueva (acnur_acg)", {
  sid <- .tc_abrir()
  guardar <- function(doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  guardar(.tc_documento())
  cuenta <- .tc_contador()
  a <- .tablero_resolver_documento(sid)
  expect_identical(cuenta$n, 3L)
  # Solo "edu" cambia de pregunta: los otros dos salen de la caché.
  guardar(.tc_con_bloque(.tc_documento(), "edu", function(b) { b$consulta$variables <- list("E2_sex"); b }))
  b <- .tablero_resolver_documento(sid)
  expect_identical(cuenta$n, 4L)
  expect_identical(b$resultados$edu$variables, list("E2_sex"))
  expect_false(identical(b$resultados$edu$celdas, a$resultados$edu$celdas))
  expect_identical(b$resultados$empleo, a$resultados$empleo)
  # Un ajuste del documento que decide cifras recalcula los tres, y la cifra es la del ajuste nuevo.
  con_casos <- .tc_documento()
  con_casos$mostrar_casos <- TRUE
  guardar(con_casos)
  c3 <- .tablero_resolver_documento(sid)
  expect_identical(cuenta$n, 7L)
  expect_true(is.na(a$resultados$edu$celdas[[1]]$n))
  expect_false(is.na(c3$resultados$edu$celdas[[1]]$n))
  # Volver al documento de antes reusa lo que ya estaba calculado.
  guardar(.tc_documento())
  d <- .tablero_resolver_documento(sid)
  expect_identical(cuenta$n, 7L)
  expect_identical(d$resultados, a$resultados)
})

test_that("las familias de estados se vacían al guardar solo si cambió algo que decide cifras (acnur_acg)", {
  sid <- .tc_abrir()
  guardar <- function(doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  estricta <- .tc_documento()
  estricta$proteccion <- "estricta"
  guardar(estricta)
  .tablero_resolver_documento(sid, "trust", list(list(variable = "M5_district", codigo = "ate")))
  memoria <- .tablero_fuente(sid)$memoria
  expect_gt(length(ls(memoria)), 0L)
  guardar(.tc_cambios_de_aspecto[["mover el bloque"]](estricta))
  expect_identical(.tablero_fuente(sid)$memoria, memoria)
  expect_gt(length(ls(.tablero_fuente(sid)$memoria)), 0L)
  guardar(.tc_cambios_de_cifra[["documento: las agrupaciones"]](estricta))
  expect_length(ls(.tablero_fuente(sid)$memoria), 0L)
})

test_that("un grupo no guarda más resultados que su tope", {
  sid <- session_create()
  withr::defer({ .tablero_cache_invalidar(sid); session_delete(sid) })
  n <- .TABLERO_CACHE_ENTRADAS_MAX + 5L
  .tablero_cache_guardar(sid, "firma", stats::setNames(as.list(seq_len(n)), paste0("k", seq_len(n))), "g")
  entradas <- .tablero_cache_entradas(sid, "firma", "g")
  expect_length(entradas, .TABLERO_CACHE_ENTRADAS_MAX)
  expect_identical(names(entradas)[[1]], "k6")
})
