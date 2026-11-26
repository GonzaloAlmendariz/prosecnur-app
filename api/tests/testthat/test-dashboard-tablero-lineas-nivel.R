# Total y línea por nivel en el tablero (dashboard_tablero_lineas_nivel.R; diseño de los gráficos de resumen,
# 2026-11-25).
#
# Lo que fija este archivo:
#   1. Cada punto es la celda del cruce del resolver: la cifra de Cruces (Q1, A), con su base por nivel. Con un 98 sin
#      rótulo, Cruces no lo cuenta en la base; la frecuencia suelta sí.
#   2. La barra del total de cada serie es la columna Total de la misma tabla de Cruces.
#   3. Un nivel con menos de 5 casos va sin cifra; uno de 5 a 29, con trama y aviso. En modo estricto el total no se
#      publica si un nivel oculto se despejaría restando.
#   4. La consulta mal formada falla con su causa; sin series, la primera agrupación declarada.

source("setup-load-all.R")

.tl_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tl_fuente <- function(sid, proteccion = "estricta") {
  f <- .tablero_fuente(sid)
  f$escalas <- list(confirmadas = list("likert"), descartadas = list())
  f$proteccion <- proteccion
  f
}

.tl_favorable <- function() {
  .tablero_norm_agrupaciones(list(A7_trust = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))))
}

.tl_consulta <- function(cruce = "M3_edu", series = list("favorable", "1"), ...) {
  c(list(medida = "cruce", variables = list("A7_trust"), cruce = cruce, lineas_nivel = list(series = series)), list(...))
}

.tl_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tl_serie <- function(res, codigo) Find(function(s) identical(s$codigo, codigo), res$lineas_nivel$series)

# Un 98 sin rótulo en 150 respuestas de A7_trust, en la base analítica y en la de Cruces (como en la brecha).
.tl_con_98 <- function(fuente, segmento = "M3_edu") {
  fc <- .tablero_fuente_cruces(fuente, segmento)
  i <- which(!is.na(fc$data$A7_trust))[1:150]
  fc$data$A7_trust[i] <- 98
  fuente$cache <- new.env(parent = emptyenv())
  fuente$memoria <- NULL
  assign(paste0("cruces::", segmento), fc, envir = fuente$cache)
  j <- which(!is.na(fuente$data$A7_trust))[1:150]
  fuente$data$A7_trust[j] <- 98
  fuente
}

test_that("cada punto es la celda de Cruces de su nivel y el total es la columna Total, no la frecuencia suelta, con un 98 sin rótulo (acnur_acg)", {
  sid <- .tl_abrir()
  fuente <- .tl_con_98(.tl_fuente(sid, "aviso"))
  ag <- .tl_favorable()
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(), agrupaciones = ag)
  ln <- res$lineas_nivel
  expect_identical(vapply(ln$niveles, `[[`, "", "codigo"), c("1", "2", "3"))
  # A mano, en la base de Cruces: casos del nivel con una respuesta de la lista (el 98 sin rótulo no cuenta), con peso.
  fc <- .tablero_fuente_cruces(fuente, "M3_edu")
  x <- as.character(fc$data$A7_trust); g <- as.character(fc$data$M3_edu); w <- .peso_vec(fc$data)
  valido <- !is.na(x) & x %in% c("1", "2", "3", "4", "5")
  pct <- function(dentro, codigos) .pulso_round_half_up(100 * sum(w[dentro & valido & x %in% codigos]) / sum(w[dentro & valido]), 1L)
  fav <- .tl_serie(res, "favorable")
  expect_identical(fav$tipo, "agrupacion")
  expect_equal(vapply(fav$puntos, function(p) p$valor, numeric(1)),
               vapply(c("1", "2", "3"), function(k) pct(!is.na(g) & g == k, c("4", "5")), numeric(1), USE.NAMES = FALSE))
  expect_equal(fav$total, pct(rep(TRUE, length(x)), c("4", "5")))
  uno <- .tl_serie(res, "1")
  expect_identical(uno$tipo, "opcion")
  expect_equal(uno$total, pct(rep(TRUE, length(x)), "1"))
  # Las bases por nivel son las de Cruces, sin el 98.
  expect_identical(vapply(ln$niveles, `[[`, 0L, "base"),
                   vapply(c("1", "2", "3"), function(k) as.integer(sum(!is.na(g) & g == k & valido & w > 0)), 0L, USE.NAMES = FALSE))
  # La frecuencia suelta cuenta el 98 en su base: es otra cifra y no es la barra del total.
  barras <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust")), agrupaciones = ag)
  suelta <- Find(function(c) identical(c$codigo, "favorable"), barras$grupos)
  expect_false(isTRUE(all.equal(.pulso_round_half_up(100 * suelta$valor, 1L), fav$total)))
})

test_that("un nivel con menos de 5 casos va sin cifra y con aviso, también en modo aviso (acnur_acg, E2_sex nivel 3)", {
  sid <- .tl_abrir()
  fuente <- .tl_fuente(sid, "aviso")
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(cruce = "E2_sex"), agrupaciones = .tl_favorable())
  bases <- vapply(res$lineas_nivel$niveles, function(n) as.numeric(n$base), numeric(1))
  chico <- which(bases < 5)
  expect_length(chico, 1L)
  for (s in res$lineas_nivel$series) {
    expect_identical(s$puntos[[chico]]$estado, "base_pequena_grupo")
    expect_true(is.na(s$puntos[[chico]]$valor))
    expect_false(any(is.na(vapply(s$puntos[-chico], function(p) p$valor, numeric(1)))))
  }
  aviso <- Find(function(a) identical(a$codigo, "nivel_base_pequena"), res$avisos)
  expect_identical(aviso$mensaje, "1 nivel tiene menos de 5 casos: va sin cifra.")
})

test_that("un nivel de 5 a 29 casos lleva su cifra con trama y aviso", {
  celda <- function(seg, valor, base) list(codigo = "1", etiqueta = "Sí", segmento_codigo = seg, segmento_etiqueta = seg,
                                           valor = valor, n = round(valor * base), denominador = base, estado = "publicable")
  niveles <- list(list(codigo = "a", base = 400L), list(codigo = "b", base = 12L), list(codigo = "c", base = 30L))
  s <- .tablero_lineas_nivel_serie(list(tipo = "opcion", celdas = list(celda("a", 0.5, 400), celda("b", 0.25, 12), celda("c", 0.4, 30))),
                                   niveles, TABLERO_MINIMO_DEFECTO)
  expect_identical(vapply(s$puntos, `[[`, "", "estado"), c("publicable", "grupo_chico", "publicable"))
  expect_equal(vapply(s$puntos, function(p) p$valor, numeric(1)), c(50, 25, 40))
  av <- .tablero_lineas_nivel_avisos(niveles, TABLERO_MINIMO_DEFECTO, estricta = FALSE)
  expect_identical(av[[1]]$mensaje, "1 nivel tiene menos de 30 casos: va con trama.")
  expect_length(.tablero_lineas_nivel_avisos(niveles, TABLERO_MINIMO_DEFECTO, estricta = TRUE), 0L)
})

test_that("en modo estricto el total no se publica si restar los niveles despeja uno oculto (acnur_acg, E2_sex nivel 3)", {
  sid <- .tl_abrir()
  fuente <- .tl_fuente(sid, "estricta")
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(cruce = "E2_sex", series = list("1")), agrupaciones = .tl_favorable())
  s <- .tl_serie(res, "1")
  bases <- vapply(res$lineas_nivel$niveles, function(n) as.numeric(n$base), numeric(1))
  expect_true(any(is.na(bases) | bases < 5))
  expect_true(is.na(s$total))
  # Sin nivel oculto (M3_edu), el total se publica.
  res2 <- .tablero_resolver_consulta(fuente, .tl_consulta(series = list("1")), agrupaciones = .tl_favorable())
  expect_false(is.na(.tl_serie(res2, "1")$total))
})

test_that("la consulta se valida y sin series toma la primera agrupación declarada (acnur_acg)", {
  sid <- .tl_abrir()
  fuente <- .tl_fuente(sid, "aviso")
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(series = list()), agrupaciones = .tl_favorable())
  expect_identical(vapply(res$lineas_nivel$series, `[[`, "", "codigo"), "favorable")
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(series = list("favorable", "9")), agrupaciones = .tl_favorable())
  expect_length(res$lineas_nivel$series, 1L)
  expect_match(Find(function(a) identical(a$codigo, "sin_serie"), res$avisos)$mensaje, "no tiene la agrupación o la opción \"9\"")
  q <- .tablero_norm_consulta(.tl_consulta())
  expect_identical(q$lineas_nivel$series, list("favorable", "1"))
  expect_null(.tablero_norm_consulta(list(medida = "cruce", variables = list("A7_trust"), cruce = "M3_edu"))$lineas_nivel)
  malas <- list(
    .tl_consulta(series = list("1", "2", "3", "4")),
    .tl_consulta(series = list("1", "1")),
    .tl_consulta(series = list("")),
    list(medida = "frecuencia", variables = list("A7_trust"), lineas_nivel = list(series = list("1"))),
    list(medida = "cruce", variables = list("A7_trust", "A1_leg"), cruce = "M3_edu", lineas_nivel = list(series = list("1"))),
    .tl_consulta(brecha = TRUE),
    list(medida = "cruce", variables = list("A7_trust"), cruce = "M3_edu", lineas_nivel = list(series = list("1"), otra = 1)))
  for (m in malas) {
    e <- .tl_error(.tablero_norm_consulta(m))
    expect_false(is.null(e))
    expect_identical(e$code, "E_TABLERO_CONSULTA")
  }
})

test_that("la línea por nivel avisa una sola vez las respuestas con un código fuera de la lista (acnur_acg, 98 sin rótulo)", {
  sid <- .tl_abrir()
  fuente <- .tl_con_98(.tl_fuente(sid, "aviso"))
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(), agrupaciones = .tl_favorable())
  avisos <- Filter(function(a) identical(a$codigo, "codigos_fuera_de_lista"), res$avisos)
  expect_length(avisos, 1L)
  expect_gt(avisos[[1]]$casos, 0L)
})

# --- Revisión metodológica 3 ------------------------------------------------------------------------------

# A7_trust en {1, 2, 3} con al menos 5 casos por nivel; 12 casos sin nivel: 5 con opción 1, 5 con 2 y 2 con 3.
.tl_densa <- function(fuente, segmento = "M3_edu") {
  fn <- function(x) {
    ok <- !is.na(x$A7_trust)
    set.seed(1); x$A7_trust[ok] <- sample(c(1, 2, 3), sum(ok), replace = TRUE)
    m <- as.character(x$M3_edu)
    for (o in 1:3) { i <- which(ok & m == "2" & x$A7_trust == o)[seq_len(c(5L, 5L, 2L)[o])]; x$M3_edu[i] <- NA }
    x
  }
  fc <- .tablero_fuente_cruces(fuente, segmento)
  fc$data <- fn(fc$data)
  fuente$cache <- new.env(parent = emptyenv())
  fuente$memoria <- NULL
  assign(paste0("cruces::", segmento), fc, envir = fuente$cache)
  fuente$data <- fn(fuente$data)
  fuente
}

test_that("en modo estricto ningún total se publica si una opción no pedida tiene de 1 a 4 casos sin nivel (acnur_acg, 2 casos de la opción 3)", {
  sid <- .tl_abrir()
  fuente <- .tl_densa(.tl_fuente(sid, "estricta"))
  res <- .tablero_resolver_consulta(fuente, .tl_consulta(series = list("1", "2")), agrupaciones = .tl_favorable())
  # A mano: la opción 3 tiene 2 casos sin nivel. 100 menos los dos totales menos sus niveles los despejaría.
  tot <- .tablero_brecha_total_cruces(fuente, "A7_trust", "M3_edu", list())
  fc <- .tablero_fuente_cruces(fuente, "M3_edu")
  sin_nivel <- sum(as.character(fc$data$A7_trust) %in% "3" & is.na(fc$data$M3_edu) & .peso_vec(fc$data) > 0)
  expect_identical(as.integer(sin_nivel), 2L)
  expect_identical(tot$n[match("3", tot$codigos)] - 2L,
                   as.integer(sum(as.character(fc$data$A7_trust) %in% "3" & !is.na(fc$data$M3_edu) & .peso_vec(fc$data) > 0)))
  for (s in res$lineas_nivel$series) expect_true(is.na(s$total), info = s$codigo)
  # Con 5 casos de cada opción sin nivel, los totales se publican.
  fuente5 <- .tl_fuente(sid, "estricta")
  fn5 <- function(x) {
    ok <- !is.na(x$A7_trust)
    set.seed(1); x$A7_trust[ok] <- sample(c(1, 2, 3), sum(ok), replace = TRUE)
    m <- as.character(x$M3_edu)
    for (o in 1:3) { i <- which(ok & m == "2" & x$A7_trust == o)[1:5]; x$M3_edu[i] <- NA }
    x
  }
  fc5 <- .tablero_fuente_cruces(fuente5, "M3_edu"); fc5$data <- fn5(fc5$data)
  fuente5$cache <- new.env(parent = emptyenv()); fuente5$memoria <- NULL
  assign("cruces::M3_edu", fc5, envir = fuente5$cache); fuente5$data <- fn5(fuente5$data)
  r5 <- .tablero_resolver_consulta(fuente5, .tl_consulta(series = list("1", "2")), agrupaciones = .tl_favorable())
  for (s in r5$lineas_nivel$series) expect_false(is.na(s$total), info = s$codigo)
  # En modo aviso se publican.
  fa <- .tl_densa(.tl_fuente(sid, "aviso"))
  ra <- .tablero_resolver_consulta(fa, .tl_consulta(series = list("1", "2")), agrupaciones = .tl_favorable())
  for (s in ra$lineas_nivel$series) expect_false(is.na(s$total), info = s$codigo)
})
