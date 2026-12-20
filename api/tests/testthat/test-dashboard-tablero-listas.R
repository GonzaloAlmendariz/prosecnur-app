# Listas de opciones del tablero (contrato E3, sección 14): la marca de opción no
# sustantiva en `GET /fuente` y la lista de opciones de cada pregunta que viaja en
# el paquete para que el visor pinte los colores por lista como la app.
#
# Lo que fija este archivo:
# - `no_sustantiva` (TRUE/FALSE) va en toda lista de opciones y sale del detector
#   único que usa el promedio (`.tablero_promedio_no_sustantivos`,
#   `.graficos_no_sustantivos_escala`) más los códigos especiales de Analítica.
#   En una lista que no se pinta como escala, una categoría residual con
#   contenido ("Otro", "Ninguna de las anteriores") no se marca: el detector de
#   escalas la marca por no ser un punto de la escala, y en Sexo "Otro" es una
#   categoría. Solo la marca si Analítica o `choices$especial` la declaran.
# - La regla de "se pinta como escala" es la de la app (`listasDeLaFuente` de
#   paletas.ts): confirmada, o detectada por Analítica y no descartada.
# - El paquete lleva, por pregunta usada en el tablero, su lista, si se pinta como
#   escala, si está confirmada y sus opciones en orden con código, rótulo y la
#   marca. Sin número de casos.

source("setup-load-all.R")

.tl_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tl_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tl_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tl_bloque <- function(id, col, consulta, tipo = "barras") {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 2L), consulta = consulta)
}

.tl_doc <- function(confirmadas = list("likert"), descartadas = list()) {
  list(
    identidad = list(titulo = "Resultados"),
    cortes = list(variables = list("M5_district"), cruzar_dos = FALSE),
    escalas = list(confirmadas = confirmadas, descartadas = descartadas),
    paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
      .tl_bloque("empleo", 0L, list(medida = "frecuencia", variables = list("M4_employment"))),
      .tl_bloque("acuerdo", 4L, list(medida = "frecuencia", variables = list("A1_leg", "A2_leg_inv")), tipo = "escala"),
      .tl_bloque("sexo_edu", 8L, list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"), tipo = "cruce")
    )))
  )
}

.tl_variable <- function(resumen, v) Filter(function(x) identical(x$variable, v), resumen$variables)[[1]]
.tl_marcas <- function(var) {
  stats::setNames(vapply(var$opciones, function(o) as.logical(o$no_sustantiva), NA), vapply(var$opciones, `[[`, "", "codigo"))
}

.tl_llamar_fuente <- function(sid) {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, "/api/dashboard/tablero/fuente") && "GET" %in% e$verbs,
                      logical(1)))
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)
  jsonlite::fromJSON(.tablero_cuerpo_json(out), simplifyVector = FALSE)
}

test_that("GET /fuente marca la opción no sustantiva en toda lista con el detector único; fuera de una escala, Otro es categoría (acnur_acg)", {
  sid <- .tl_abrir()
  .tablero_guardar(sid, .tl_doc(), 0L)
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  r <- .tablero_fuente_resumen(fuente)
  # employment_status la detecta Analítica como ordinal (no confirmada): 98 "No sabe" y 99 "Prefiere no responder".
  expect_identical(.tl_marcas(.tl_variable(r, "M4_employment")),
                   c(`1` = FALSE, `2` = FALSE, `3` = FALSE, `4` = FALSE, `98` = TRUE, `99` = TRUE))
  # likert confirmada: ninguna opción residual.
  expect_true(all(!.tl_marcas(.tl_variable(r, "A1_leg"))))
  # Listas sin orden: la no respuesta se marca con la misma regla.
  e7 <- .tl_variable(r, "E7_foreigners")
  expect_false(isTRUE(.tablero_escala_pintada(fuente, e7$lista)))
  m7 <- .tl_marcas(e7)
  expect_true(all(!is.na(m7)))
  expect_identical(names(m7)[m7], "98")   # "No sabe / No opina"
  m2 <- .tl_marcas(.tl_variable(r, "D2_activity"))
  expect_identical(names(m2)[m2], "3")    # "No recuerda"
  m1 <- .tl_marcas(.tl_variable(r, "D1_messages"))
  expect_identical(names(m1)[m1], "99")   # "Prefiere no responder"
  # Sexo no es escala: el detector de escalas marcaría "3" (Otro), discriminante; aquí es una categoría.
  expect_identical(.tablero_promedio_no_sustantivos(fuente, "E2_sex"), "3")
  expect_identical(.tl_marcas(.tl_variable(r, "E2_sex")), c(`1` = FALSE, `2` = FALSE, `3` = FALSE))
  # Una múltiple tampoco es escala: "96 Otro" es una categoría (el código 96 solo no la vuelve no respuesta).
  mi <- .tl_marcas(.tl_variable(r, "D1_information"))
  expect_true(all(!is.na(mi)))
  expect_false(mi[["96"]])

  # Si Analítica no la tiene por ordinal, employment_status deja de pintarse como escala y sus no respuestas siguen
  # marcadas (la escala se declara solo en Analítica desde el 2026-12-10).
  fuente_d <- .tablero_fuente(sid)
  fuente_d$ordinal_lists <- setdiff(as.character(fuente_d$ordinal_lists), "employment_status")
  expect_false(isTRUE(.tablero_escala_pintada(fuente_d, "employment_status")))
  expect_identical(.tl_marcas(.tl_variable(.tablero_fuente_resumen(fuente_d), "M4_employment")),
                   c(`1` = FALSE, `2` = FALSE, `3` = FALSE, `4` = FALSE, `98` = TRUE, `99` = TRUE))

  # Un código especial configurado en Analítica cuenta aunque su rótulo sea sustantivo, también fuera de una escala.
  fuente_e <- fuente
  fuente_e$codigos_especiales <- list("5", "3")
  expect_identical(.tl_marcas(.tl_variable(.tablero_fuente_resumen(fuente_e), "A1_leg")),
                   c(`1` = FALSE, `2` = FALSE, `3` = TRUE, `4` = FALSE, `5` = TRUE))
  expect_identical(.tl_marcas(.tl_variable(.tablero_fuente_resumen(fuente_e), "E2_sex")),
                   c(`1` = FALSE, `2` = FALSE, `3` = TRUE))
  # Lo mismo si `choices` declara la opción especial.
  fuente_m <- fuente
  ch <- fuente_m$instrumento$choices
  ch$especial <- ifelse(as.character(ch$list_name) == "sex" & as.character(ch$name) == "3", "si", "")
  fuente_m$instrumento$choices <- ch
  expect_identical(.tl_marcas(.tl_variable(.tablero_fuente_resumen(fuente_m), "E2_sex")),
                   c(`1` = FALSE, `2` = FALSE, `3` = TRUE))

  # Por la ruta: el campo viaja por opción, TRUE o FALSE, también en una lista sin orden.
  http <- .tl_llamar_fuente(sid)
  sexo <- Filter(function(x) identical(x$variable, "E2_sex"), http$variables)[[1]]
  expect_identical(vapply(sexo$opciones, function(o) o$no_sustantiva, NA), c(FALSE, FALSE, FALSE))
  empleo <- Filter(function(x) identical(x$variable, "M4_employment"), http$variables)[[1]]
  # employment_status quedó descartada en el último guardado y sus no respuestas siguen marcadas.
  expect_identical(vapply(empleo$opciones, function(o) o$no_sustantiva, NA), c(FALSE, FALSE, FALSE, FALSE, TRUE, TRUE))
  extr <- Filter(function(x) identical(x$variable, "E7_foreigners"), http$variables)[[1]]
  expect_true(all(vapply(extr$opciones, function(o) is.logical(o$no_sustantiva) && length(o$no_sustantiva) == 1L, NA)))
  acuerdo <- Filter(function(x) identical(x$variable, "A1_leg"), http$variables)[[1]]
  expect_identical(vapply(acuerdo$opciones, function(o) o$no_sustantiva, NA), rep(FALSE, 5L))
})

test_that("las categorías residuales con contenido son las que el detector de escalas marca por rótulo", {
  residuales <- c("Otro", "Otros", "Otra", "Otro obstáculo", "Ninguna de las anteriores", "Ninguno de los anteriores")
  no_respuesta <- c("No sabe", "No sabe / No opina", "Prefiere no responder", "No recuerda", "Ninguno", "Ninguna confianza")
  es_residual <- function(e) any(grepl(.TABLERO_RESIDUALES_DE_CONTENIDO, .graficos_no_sustantivos_formas(e), perl = TRUE))
  # Si el detector deja de marcarlas, la excepción sobra; si las marca y la excepción no las ve, "Otro" sería no respuesta.
  expect_true(all(.graficos_no_sustantivos_escala(seq_along(residuales), residuales)))
  expect_true(all(vapply(residuales, es_residual, NA)))
  expect_false(any(vapply(no_respuesta, es_residual, NA)))
})

test_that("la marca no cambia ninguna cifra ni qué se pinta como escala (acnur_acg)", {
  sid <- .tl_abrir()
  .tablero_guardar(sid, .tl_doc(), 0L)
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  r <- .tablero_fuente_resumen(fuente)
  escalas <- vapply(Filter(function(v) !is.na(v$lista), r$variables), function(v) isTRUE(.tablero_escala_pintada(fuente, v$lista)), NA)
  expect_identical(sum(escalas) > 0, TRUE)
  # Las cifras no leen la marca: la frecuencia de una lista sin orden con "No sabe" es la misma con o sin ella.
  q <- list(medida = "frecuencia", variables = list("E7_foreigners"))
  a <- .tablero_resolver_consulta(fuente, q)
  b <- local({
    local_mocked_bindings(.tablero_opciones_no_sustantivas = function(fuente, var, codigos, lista) rep(NA, length(codigos)))
    .tablero_resolver_consulta(fuente, q)
  })
  expect_identical(a, b)
})

test_that("la regla de lista pintada como escala es la de la app (paletas.ts)", {
  raiz <- testthat::test_path("..", "..", "..", "frontend", "src", "features", "dashboard", "tablero", "modelo")
  skip_if_not(dir.exists(raiz), "sin el frontend en el árbol")
  paletas <- paste(readLines(file.path(raiz, "paletas.ts"), warn = FALSE), collapse = "\n")
  # Si el frontend cambia la regla, `.tablero_escala_pintada` tiene que cambiar con ella.
  expect_true(grepl("const escala = escalas.confirmadas.includes(v.lista);", paletas, fixed = TRUE))
  # Las opciones de una lista son las de su primera pregunta con dos o más opciones.
  expect_true(grepl("if (!v.lista || v.opciones.length < 2) continue;", paletas, fixed = TRUE))
  # Las escalas del documento ya no deciden: solo las listas ordinales de Analítica.
  f <- list(escalas = list(confirmadas = list("a"), descartadas = list("c")), ordinal_lists = c("b", "c"))
  expect_false(.tablero_escala_pintada(f, "a"))
  expect_true(.tablero_escala_pintada(f, "b"))
  expect_true(.tablero_escala_pintada(f, "c"))
  expect_false(.tablero_escala_pintada(f, "d"))
  expect_identical(.tablero_escala_pintada(f, NA_character_), NA)
})

test_that("el paquete lleva la lista de opciones de cada pregunta que usa el tablero, sin casos (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tl_abrir()
  .tablero_guardar(sid, .tl_doc(), 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)   # la lista cerrada y el detector de datos personales corren dentro
  ix <- .tablero_paquete_leer(file.path(destino, "indice.json"))
  listas <- ix$listas
  # Preguntas de los bloques, su segmento y el filtro declarado; en el orden del cuestionario.
  expect_identical(vapply(listas, `[[`, "", "variable"),
                   c("M5_district", "E2_sex", "M3_edu", "M4_employment", "A1_leg", "A2_leg_inv"))
  por_var <- stats::setNames(listas, vapply(listas, `[[`, "", "variable"))
  expect_identical(names(por_var$M4_employment), c("variable", "etiqueta", "lista", "escala", "confirmada", "opciones", "base_datos"))
  expect_identical(por_var$M4_employment$base_datos, "b1")
  expect_identical(por_var$M4_employment$lista, "employment_status")
  expect_true(por_var$M4_employment$escala)
  # Analítica la tiene por ordinal: es escala sin confirmarla en el Dashboard.
  expect_true(por_var$M4_employment$confirmada)
  expect_true(por_var$A1_leg$escala && por_var$A1_leg$confirmada)
  expect_identical(por_var$A2_leg_inv$lista, "likert")
  expect_false(por_var$E2_sex$escala)
  # Opciones en orden, por código y con el rótulo del instrumento; ninguna con casos.
  op <- por_var$M4_employment$opciones
  expect_identical(vapply(op, `[[`, "", "codigo"), c("1", "2", "3", "4", "98", "99"))
  expect_identical(vapply(op, function(o) o$no_sustantiva, NA), c(FALSE, FALSE, FALSE, FALSE, TRUE, TRUE))
  expect_true(all(vapply(listas, function(l) all(vapply(l$opciones, function(o) identical(names(o),
    c("codigo", "etiqueta", "no_sustantiva")), NA)), NA)))
  expect_identical(vapply(por_var$E2_sex$opciones, `[[`, "", "etiqueta"), c("Hombre", "Mujer", "Otro"))
  # Fuera de una escala la marca también viaja: "Otro" de Sexo es una categoría.
  expect_identical(vapply(por_var$E2_sex$opciones, function(o) o$no_sustantiva, NA), c(FALSE, FALSE, FALSE))
  # Lo mismo que GET /fuente para esa pregunta.
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  vivo <- .tl_variable(.tablero_fuente_resumen(fuente), "M4_employment")$opciones
  expect_identical(lapply(op, function(o) o[c("codigo", "etiqueta")]),
                   lapply(vivo, function(o) list(codigo = o$codigo, etiqueta = o$etiqueta)))
  # Una pregunta que el tablero no usa no viaja.
  expect_false("D2_activity" %in% names(por_var))
})

test_that("cada lista trae el enunciado de su pregunta, también la de \"comparar por\" que no es un filtro declarado (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tl_abrir()
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  enunciado <- function(v) .tablero_enunciado(fuente, v)
  # D2_activity no la usa ningún bloque ni filtro: solo la nombra el "comparar por" de una escena.
  doc <- .tl_doc()
  expect_false("D2_activity" %in% .tablero_paquete_variables_usadas(doc))
  sin <- .tablero_paquete_listas(fuente, doc)
  expect_false("D2_activity" %in% vapply(sin, `[[`, "", "variable"))
  doc$recorridos <- list(list(id = "r1", pasos = list(list(id = "e1", estado = list(comparar = "D2_activity")))))
  con <- stats::setNames(.tablero_paquete_listas(fuente, doc), NULL)
  por_var <- stats::setNames(con, vapply(con, `[[`, "", "variable"))
  expect_true("D2_activity" %in% names(por_var))
  # El enunciado es el del instrumento, nunca el nombre de la columna, y no queda vacío.
  expect_identical(por_var$D2_activity$etiqueta, enunciado("D2_activity"))
  expect_true(nzchar(por_var$D2_activity$etiqueta))
  expect_false(identical(por_var$D2_activity$etiqueta, "D2_activity"))
  for (l in con) expect_identical(l$etiqueta, enunciado(l$variable), info = l$variable)
})

test_that("las claves de las listas entran a la lista cerrada y una de más la pone roja (discriminante)", {
  opcion <- list(codigo = "1", etiqueta = "Uno", no_sustantiva = FALSE)
  x <- list(listas = list(list(variable = "v", lista = "l", escala = TRUE, confirmada = FALSE, opciones = list(opcion))))
  expect_true(.tablero_paquete_claves_json(x, "indice.json"))
  x$listas[[1]]$opciones[[1]]$frecuencia <- 3L
  e <- tryCatch(.tablero_paquete_claves_json(x, "indice.json"), api_error = function(e) e)
  expect_true(inherits(e, "api_error"))
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$clave, "frecuencia")
})

test_that("sin territorio propio, la pregunta de lugar del estudio cuenta como usada; con territorio propio, manda el suyo", {
  local_mocked_bindings(.tablero_territorio_del_estudio = function(fuente) list(variable = "D2_activity", nivel = "departamento", ambitos = list()))
  doc <- list(paginas = list(), territorio = NULL)
  expect_false("D2_activity" %in% .tablero_paquete_variables_usadas(doc))
  expect_true("D2_activity" %in% .tablero_paquete_variables_usadas(doc, fuente = list(sid = "x", base = "b")))
  doc$territorio <- list(variable = "M5_district", nivel = "distrito", ambitos = list())
  usadas <- .tablero_paquete_variables_usadas(doc, fuente = list(sid = "x", base = "b"))
  expect_true("M5_district" %in% usadas)
  expect_false("D2_activity" %in% usadas)
})
