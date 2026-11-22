# Listas de opciones del tablero (contrato E3, sección 14): la marca de opción no
# sustantiva en `GET /fuente` y la lista de opciones de cada pregunta que viaja en
# el paquete para que el visor pinte los colores por lista como la app.
#
# Lo que fija este archivo:
# - `no_sustantiva` sale del detector único que usa el promedio
#   (`.tablero_promedio_no_sustantivos`, `.graficos_no_sustantivos_escala`) más
#   los códigos especiales de Analítica, y solo en una lista que se pinta como
#   escala. En una lista sin orden va null: el detector de escalas marca "Otro"
#   como residual, y en Sexo "Otro" es una categoría.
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

test_that("GET /fuente marca la opción no sustantiva con el detector único y solo en las listas que se pintan como escala (acnur_acg)", {
  sid <- .tl_abrir()
  .tablero_guardar(sid, .tl_doc(), 0L)
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  r <- .tablero_fuente_resumen(fuente)
  # employment_status la detecta Analítica como ordinal (no confirmada): 98 "No sabe" y 99 "Prefiere no responder".
  expect_identical(.tl_marcas(.tl_variable(r, "M4_employment")),
                   c(`1` = FALSE, `2` = FALSE, `3` = FALSE, `4` = FALSE, `98` = TRUE, `99` = TRUE))
  # likert confirmada: ninguna opción residual.
  expect_true(all(!.tl_marcas(.tl_variable(r, "A1_leg"))))
  # Sexo no es escala: null en todas. El detector de escalas marcaría "3" (Otro): discriminante.
  expect_identical(.tablero_promedio_no_sustantivos(fuente, "E2_sex"), "3")
  expect_true(all(is.na(.tl_marcas(.tl_variable(r, "E2_sex")))))
  # Una múltiple no es escala.
  expect_true(all(is.na(.tl_marcas(.tl_variable(r, "D1_information")))))
  # Una numérica no tiene opciones y no lleva nada que marcar.

  # Descartada en Datos, la detectada deja de pintarse como escala.
  .tablero_guardar(sid, .tl_doc(descartadas = list("employment_status")), 1L)
  fuente_d <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  expect_true(all(is.na(.tl_marcas(.tl_variable(.tablero_fuente_resumen(fuente_d), "M4_employment")))))

  # Un código especial configurado en Analítica cuenta aunque su rótulo sea sustantivo.
  fuente_e <- fuente
  fuente_e$codigos_especiales <- list("5")
  expect_identical(.tl_marcas(.tl_variable(.tablero_fuente_resumen(fuente_e), "A1_leg")),
                   c(`1` = FALSE, `2` = FALSE, `3` = FALSE, `4` = FALSE, `5` = TRUE))

  # Por la ruta: el campo viaja por opción, con null en una lista sin orden.
  http <- .tl_llamar_fuente(sid)
  sexo <- Filter(function(x) identical(x$variable, "E2_sex"), http$variables)[[1]]
  expect_true(all(vapply(sexo$opciones, function(o) "no_sustantiva" %in% names(o) && is.null(o$no_sustantiva), NA)))
  empleo <- Filter(function(x) identical(x$variable, "M4_employment"), http$variables)[[1]]
  # employment_status quedó descartada en el último guardado: tampoco se marca.
  expect_true(all(vapply(empleo$opciones, function(o) is.null(o$no_sustantiva), NA)))
  acuerdo <- Filter(function(x) identical(x$variable, "A1_leg"), http$variables)[[1]]
  expect_identical(vapply(acuerdo$opciones, function(o) o$no_sustantiva, NA), rep(FALSE, 5L))
})

test_that("la regla de lista pintada como escala es la de la app (paletas.ts)", {
  raiz <- testthat::test_path("..", "..", "..", "frontend", "src", "features", "dashboard", "tablero", "modelo")
  skip_if_not(dir.exists(raiz), "sin el frontend en el árbol")
  paletas <- paste(readLines(file.path(raiz, "paletas.ts"), warn = FALSE), collapse = "\n")
  # Si el frontend cambia la regla, `.tablero_escala_pintada` tiene que cambiar con ella.
  expect_true(grepl("escalas.confirmadas.includes(v.lista) || (v.escala_detectada === true && !escalas.descartadas.includes(v.lista))",
                    paletas, fixed = TRUE))
  # Las opciones de una lista son las de su primera pregunta con dos o más opciones.
  expect_true(grepl("if (!v.lista || v.opciones.length < 2) continue;", paletas, fixed = TRUE))
  f <- list(escalas = list(confirmadas = list("a"), descartadas = list("c")), ordinal_lists = c("b", "c"))
  expect_true(.tablero_escala_pintada(f, "a"))
  expect_true(.tablero_escala_pintada(f, "b"))
  expect_false(.tablero_escala_pintada(f, "c"))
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
  expect_identical(names(por_var$M4_employment), c("variable", "lista", "escala", "confirmada", "opciones", "base_datos"))
  expect_identical(por_var$M4_employment$base_datos, "b1")
  expect_identical(por_var$M4_employment$lista, "employment_status")
  expect_true(por_var$M4_employment$escala)
  expect_false(por_var$M4_employment$confirmada)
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
  expect_true(all(vapply(por_var$E2_sex$opciones, function(o) is.null(o$no_sustantiva), NA)))
  # Lo mismo que GET /fuente para esa pregunta.
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), .tablero_leer(session_get(sid)))
  vivo <- .tl_variable(.tablero_fuente_resumen(fuente), "M4_employment")$opciones
  expect_identical(lapply(op, function(o) o[c("codigo", "etiqueta")]),
                   lapply(vivo, function(o) list(codigo = o$codigo, etiqueta = o$etiqueta)))
  # Una pregunta que el tablero no usa no viaja.
  expect_false("D2_activity" %in% names(por_var))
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
