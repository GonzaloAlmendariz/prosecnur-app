# Agrupaciones dentro de un cruce y partes cuyo resultado es un cruce (plan del
# Dashboard, etapa E4; dashboard_tablero_agrupaciones.R y
# dashboard_tablero_resolver_partes.R).
#
# Lo que fija este archivo:
#   1. Cada grupo de un cruce es, en cada columna, la suma de las filas de esa
#      columna: n contra un conteo por otro camino sobre la base de Cruces, valor
#      contra las celdas de la misma tabla y denominador = base de la columna.
#   2. El mínimo se aplica después de sumar; un grupo no despeja una opción oculta
#      de su columna; entre columnas, la regla de filas del cruce.
#   3. Con la red de la pregunta, el grupo de una columna tiene el mismo estado que
#      el grupo de la frecuencia con ese filtro: la misma celda, pida quien la pida.
#   4. Un mapa de calor (varias preguntas con un segmento) es un cruce por parte,
#      cada parte con sus grupos, y respeta el tope de dos variables por cifra.

source("setup-load-all.R")

.tcg_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tcg_fuente <- function(sid) {
  f <- .tablero_fuente(sid)
  f$escalas <- list(confirmadas = list("likert"), descartadas = list())
  f
}

.tcg_grupo <- function(id, codigos, etiqueta = id) list(id = id, etiqueta = etiqueta, codigos = as.list(codigos))

.tcg_ag <- function() .tablero_norm_agrupaciones(list(
  A7_trust = list(.tcg_grupo("favorable", c("4", "5"), "De acuerdo"), .tcg_grupo("desfavorable", c("1", "2"), "En desacuerdo")),
  M4_employment = list(.tcg_grupo("_otros", c("98", "99"), "Otros"))))

.tcg_cruce <- function(fuente, var, seg, corte = NULL, filtros = NULL, minimo = NULL, comparar_total = FALSE) {
  .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list(var), cruce = seg,
                                          comparar_total = comparar_total), corte,
                             minimo = minimo %||% TABLERO_MINIMO_DEFECTO, filtros = filtros, agrupaciones = .tcg_ag())
}

.tcg_clave <- function(c) paste(c$codigo, c$segmento_codigo, sep = "|")

test_that("cada grupo del cruce suma, columna por columna, las filas de su columna (acnur_acg)", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  todo <- list(suprimir = 1L, insuficiente = 1L)
  r <- .tcg_cruce(fuente, "A7_trust", "M3_edu", minimo = todo)
  expect_false("agrupaciones_no_calculadas" %in% vapply(r$avisos, `[[`, "", "codigo"))
  cols <- unique(vapply(r$celdas, `[[`, "", "segmento_codigo"))
  expect_length(r$grupos, 2L * length(cols))
  # Orden: columna por columna, en el orden de las columnas; dentro, el del documento.
  expect_identical(vapply(r$grupos, `[[`, "", "segmento_codigo"), rep(cols, each = 2L))
  expect_identical(vapply(r$grupos, `[[`, "", "codigo"), rep(c("favorable", "desfavorable"), length(cols)))
  fc <- .tablero_fuente_cruces(fuente, "M3_edu")
  d <- fc$data
  con_peso <- .peso_vec(d) > 0
  celdas <- stats::setNames(r$celdas, vapply(r$celdas, .tcg_clave, ""))
  for (g in r$grupos) {
    cods <- unlist(g$codigos)
    n_directo <- sum(con_peso & as.character(d$M3_edu) %in% g$segmento_codigo & as.character(d$A7_trust) %in% cods)
    expect_identical(g$n, as.integer(n_directo), info = .tcg_clave(g))
    de_columna <- Filter(function(c) identical(c$segmento_codigo, g$segmento_codigo), r$celdas)
    expect_identical(g$denominador, de_columna[[1]]$denominador, info = .tcg_clave(g))
    suma <- sum(vapply(celdas[paste(cods, g$segmento_codigo, sep = "|")], function(c) as.numeric(c$valor), 0))
    expect_equal(g$valor, suma, tolerance = 1e-12, info = .tcg_clave(g))
    expect_identical(g$estado, "publicable")
    expect_identical(g$segmento_etiqueta, de_columna[[1]]$segmento_etiqueta)
  }
})

.tcg_res_sintetico <- function(n, cols, base = 100L) {
  k <- length(n) / length(cols)
  list(crudo = list(codigos = rep(as.character(seq_len(k)), length(cols)), etiquetas = rep(paste("op", seq_len(k)), length(cols)),
                    n = n, pct = n / base, estado = .tablero_estado_celdas(n, base, TABLERO_MINIMO_DEFECTO),
                    denominador = rep(base, length(n)),
                    segmento_codigo = rep(cols, each = k), segmento_etiqueta = rep(toupper(cols), each = k),
                    columnas = list(codigo = cols, etiqueta = toupper(cols))))
}

test_that("en el cruce el mínimo va después de sumar: dos opciones ocultas que suman 5 se publican como grupo", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  # 1 y 2 con 3 y 2 casos (ocultas): "desfavorable" suma 5. Con dos ocultas solo se conoce su suma (P13).
  g <- .tablero_grupos_cruce(fuente, "A7_trust", .tcg_ag()$A7_trust,
                             .tcg_res_sintetico(c(3L, 2L, 40L, 30L, 25L), "a"), TABLERO_MINIMO_DEFECTO)
  por <- stats::setNames(g$grupos, vapply(g$grupos, .tcg_clave, ""))
  expect_identical(por[["desfavorable|a"]]$estado, "publicable")
  expect_identical(por[["desfavorable|a"]]$n, 5L)
  expect_equal(por[["desfavorable|a"]]$valor, 0.05)
  expect_identical(por[["desfavorable|a"]]$denominador, 100L)
  expect_identical(g$avisos, list())
})

test_that("en el cruce un grupo no despeja la opción oculta de su columna, y la regla de filas lo sigue en las demás", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  # Columna b: 1 (2 casos) y 4 (3 casos) ocultas. "desfavorable" (1, 2) tiene una sola oculta: con el
  # grupo y la opción 2 publicada se despejaría la 1; igual "favorable" (4, 5). Los dos se ocultan en b,
  # y entonces en a (el visible de menor n de su fila), porque el grupo del total menos a daría b.
  g <- .tablero_grupos_cruce(fuente, "A7_trust", .tcg_ag()$A7_trust,
                             .tcg_res_sintetico(c(3L, 2L, 40L, 30L, 25L, 2L, 30L, 30L, 3L, 35L), c("a", "b")),
                             TABLERO_MINIMO_DEFECTO)
  estados <- stats::setNames(vapply(g$grupos, `[[`, "", "estado"), vapply(g$grupos, .tcg_clave, ""))
  expect_identical(estados[["desfavorable|b"]], "suprimida")
  expect_identical(estados[["favorable|b"]], "suprimida")
  expect_identical(estados[["desfavorable|a"]], "suprimida")
  expect_identical(estados[["favorable|a"]], "suprimida")
  expect_null(Filter(function(x) identical(.tcg_clave(x), "favorable|b"), g$grupos)[[1]]$n %||% NULL)
  expect_identical(vapply(g$avisos, `[[`, "", "codigo"), "grupo_protege_opcion")
  expect_setequal(unlist(g$avisos[[1]]$codigos), c("favorable", "desfavorable"))
})

test_that("entre columnas: un grupo oculto en una sola columna oculta además el visible de menor n", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  grupos <- list(.tcg_grupo("_otros", c("4", "5"), "Otros"))
  # Columna a: 4 y 5 con 1 y 2 casos: el grupo suma 3 (menos de 5) y queda oculto.
  # Columna b y c: el grupo se publica (20 y 30). Sin regla de filas, total - b - c = a.
  # Sin opciones ocultas en b y c, para aislar la regla entre columnas.
  res <- .tcg_res_sintetico(c(50L, 30L, 17L, 1L, 2L, 30L, 30L, 20L, 10L, 10L, 20L, 20L, 30L, 15L, 15L), c("a", "b", "c"))
  g <- .tablero_grupos_cruce(fuente, "A7_trust", grupos, res, TABLERO_MINIMO_DEFECTO)
  estados <- stats::setNames(vapply(g$grupos, `[[`, "", "estado"), vapply(g$grupos, `[[`, "", "segmento_codigo"))
  expect_identical(estados[["a"]], "suprimida")
  expect_identical(estados[["b"]], "suprimida")   # 20 < 30: el visible de menor n
  expect_identical(estados[["c"]], "publicable")
  expect_identical(unlist(g$avisos[[1]]$codigos), "_otros")
})

test_that("con la red de la pregunta, el grupo de una columna es el mismo que el de la frecuencia con ese filtro (acnur_acg)", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  filtros <- list(variables = list("M3_edu", "E2_sex"), cruzar_dos = FALSE)
  fuente$segmentos <- list(A7_trust = "M3_edu")
  r <- .tcg_cruce(fuente, "A7_trust", "M3_edu", filtros = filtros)
  expect_gt(length(r$grupos), 0L)
  for (g in r$grupos) {
    f <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust")),
                                    list(list(variable = "M3_edu", codigo = g$segmento_codigo)),
                                    filtros = filtros, agrupaciones = .tcg_ag())
    gf <- Filter(function(x) identical(x$codigo, g$codigo), f$grupos)
    if (is.na(f$base)) { expect_identical(g$estado, "suprimida"); next }
    expect_length(gf, 1L)
    expect_identical(g$estado, gf[[1]]$estado, info = .tcg_clave(g))
    if (identical(g$estado, "publicable")) expect_identical(g$n, gf[[1]]$n, info = .tcg_clave(g))
  }
})

test_that("con agrupaciones, la columna del cruce y la frecuencia con ese filtro leen la misma red: mismas celdas y grupos (acnur_acg)", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  # Con el mínimo en 25 los grupos de A1_leg agregan ecuaciones a la auditoría de la
  # red: si el cruce armara su red sin ellos, una celda de M3_edu saldría distinta.
  minimo <- list(suprimir = 25L, insuficiente = 30L)
  filtros <- list(variables = list("M3_edu", "E2_sex", "M5_district"), cruzar_dos = FALSE)
  fuente$segmentos <- list(A1_leg = "M3_edu")
  ag <- .tablero_norm_agrupaciones(list(A1_leg = list(.tcg_grupo("favorable", c("4", "5")),
                                                      .tcg_grupo("desfavorable", c("1", "2")))))
  r <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("A1_leg"), cruce = "M3_edu"),
                                  minimo = minimo, filtros = filtros, agrupaciones = ag)
  comparadas <- 0L
  for (col in unique(vapply(r$celdas, `[[`, "", "segmento_codigo"))) {
    f <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A1_leg")),
                                    list(list(variable = "M3_edu", codigo = col)),
                                    minimo = minimo, filtros = filtros, agrupaciones = ag)
    fe <- stats::setNames(vapply(f$celdas, `[[`, "", "estado"), vapply(f$celdas, `[[`, "", "codigo"))
    for (x in Filter(function(x) identical(x$segmento_codigo, col), r$celdas)) {
      if (is.na(x$codigo) || !x$codigo %in% names(fe)) next
      expect_identical(x$estado, fe[[x$codigo]], info = .tcg_clave(x)); comparadas <- comparadas + 1L
    }
    fg <- stats::setNames(vapply(f$grupos %||% list(), `[[`, "", "estado"), vapply(f$grupos %||% list(), `[[`, "", "codigo"))
    for (x in Filter(function(x) identical(x$segmento_codigo, col), r$grupos)) {
      if (!x$codigo %in% names(fg)) next
      expect_identical(x$estado, fg[[x$codigo]], info = .tcg_clave(x)); comparadas <- comparadas + 1L
    }
  }
  expect_gt(comparadas, 20L)
})

test_that("comparar con el total en un cruce con grupos: valor_total y diferencia por grupo y columna (acnur_acg)", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  r <- .tcg_cruce(fuente, "A7_trust", "M3_edu", corte = list(list(variable = "E2_sex", codigo = "1")),
                  comparar_total = TRUE)
  expect_false(is.null(r$total$grupos))
  tot <- stats::setNames(r$total$grupos, vapply(r$total$grupos, .tcg_clave, ""))
  for (g in r$grupos) {
    t <- tot[[.tcg_clave(g)]]
    vt <- if (identical(t$estado, "publicable")) t$valor else NA_real_
    expect_identical(g$valor_total, vt, info = .tcg_clave(g))
    if (identical(g$estado, "publicable") && !is.na(vt)) expect_equal(g$diferencia, g$valor - vt)
  }
})

test_that("un cruce con base menor que el mínimo no publica grupos", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  r <- .tcg_cruce(fuente, "A7_trust", "M3_edu", corte = list(list(variable = "E2_sex", codigo = "3")))
  expect_identical(r$celdas, list())
  expect_identical(r$grupos, list())
})

test_that("mapa de calor: un cruce por pregunta con sus grupos, igual al cruce suelto, y dentro del tope (acnur_acg)", {
  sid <- .tcg_abrir()
  fuente <- .tcg_fuente(sid)
  q <- list(medida = "cruce", variables = list("A1_leg", "A7_trust"), cruce = "M3_edu")
  r <- .tablero_resolver_consulta(fuente, q, agrupaciones = .tcg_ag())
  expect_identical(vapply(r$partes, `[[`, "", "clave"), c("A1_leg", "A7_trust"))
  expect_identical(r$cruce, "M3_edu")
  expect_identical(r$celdas, list())
  for (p in r$partes) {
    suelto <- .tcg_cruce(fuente, p$clave, "M3_edu")
    expect_identical(p$resultado, suelto, info = p$clave)
    expect_true(all(!is.na(vapply(p$resultado$celdas, `[[`, "", "segmento_codigo"))))
  }
  expect_length(r$partes[[2]]$resultado$grupos, 2L * length(unique(vapply(r$partes[[2]]$resultado$celdas, `[[`, "", "segmento_codigo"))))
  # Un filtro del lector: segmento más filtro, dos variables.
  con <- .tablero_resolver_consulta(fuente, q, list(list(variable = "E2_sex", codigo = "1")), agrupaciones = .tcg_ag())
  expect_identical(con$partes[[1]]$resultado$corte, list(list(variable = "E2_sex", codigo = "1")))
  # Dos filtros y el segmento son tres variables: no se calcula.
  e <- tryCatch(.tablero_resolver_consulta(fuente, q, list(list(variable = "E2_sex", codigo = "1"),
                                                            list(variable = "M5_district", codigo = "ate")),
                                           agrupaciones = .tcg_ag()), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$tope, TABLERO_TOPE_VARIABLES)
  # La parte cuya pregunta es el filtro se calcula sin ese filtro y lo dice.
  con_propia <- .tablero_resolver_consulta(fuente, q, list(list(variable = "A1_leg", codigo = "1")), agrupaciones = .tcg_ag())
  expect_identical(con_propia$partes[[1]]$resultado$corte, list())
  expect_true("sin_su_propio_filtro" %in% vapply(con_propia$partes[[1]]$resultado$avisos, `[[`, "", "codigo"))
})
