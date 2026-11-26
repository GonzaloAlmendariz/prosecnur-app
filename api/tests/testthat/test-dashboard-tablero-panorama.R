# Panorama de públicos y fortalezas y alertas en el tablero (dashboard_tablero_panorama.R,
# dashboard_tablero_fortalezas.R; diseño de los gráficos de resumen, 2026-11-25).
#
# Lo que fija este archivo:
#   1. El indicador de cada pregunta es la celda que ya publica su parte: la misma cifra que unas barras de esa
#      pregunta con la misma agrupación (definición única, Q1 y Q2).
#   2. La mediana y el conteo bajo la referencia los publica el motor, sobre las cifras que se leen.
#   3. Una cifra que no se publica no entra en la mediana, en el conteo ni en las columnas.
#   4. Las fortalezas y alertas siguen la regla `extremos` de Gráficos, con su desempate.
#   5. La consulta mal formada falla con su causa.

source("setup-load-all.R")

.tp_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.TP_VARS <- c("A1_leg", "A3_int", "A4_eco", "A7_trust")

.tp_favorable <- function(vars = .TP_VARS) {
  .tablero_norm_agrupaciones(stats::setNames(lapply(vars, function(v) {
    list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))
  }), vars))
}

# Las agrupaciones de extremos de escala exigen la lista confirmada como escala (dashboard_tablero_agrupaciones.R).
.tp_fuente <- function(sid) {
  f <- .tablero_fuente(sid)
  f$escalas <- list(confirmadas = list("likert"), descartadas = list())
  f
}

.tp_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tp_consulta <- function(...) c(list(medida = "frecuencia", variables = as.list(.TP_VARS)), list(...))

# --- Panorama -------------------------------------------------------------------------------------------------

test_that("cada punto es la cifra de unas barras de su pregunta y la mediana y el conteo salen de las cifras leídas (acnur_acg)", {
  sid <- .tp_abrir()
  fuente <- .tp_fuente(sid)
  ag <- .tp_favorable()
  res <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 30)), agrupaciones = ag)
  p <- res$panorama
  expect_identical(p$indicador$codigo, "favorable")
  expect_identical(vapply(p$puntos, `[[`, "", "clave"), .TP_VARS)
  # Por otro camino: la misma pregunta suelta, como la resolvería un bloque de barras.
  esperados <- vapply(.TP_VARS, function(v) {
    b <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list(v)), agrupaciones = ag)
    .pulso_round_half_up(100 * Find(function(c) identical(c$codigo, "favorable"), b$grupos)$valor, 1L)
  }, numeric(1))
  expect_equal(vapply(p$puntos, function(x) x$valor, numeric(1)), unname(esperados))
  expect_equal(p$mediana, .pulso_round_half_up(stats::median(esperados), 1L))
  expect_identical(p$bajo, as.integer(sum(esperados < 30)))
  expect_identical(p$preguntas, length(.TP_VARS))
  expect_equal(p$referencia, 30)
})

test_that("una cifra que no se publica no entra en la mediana ni en el conteo", {
  sid <- .tp_abrir()
  fuente <- .tp_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 60)), agrupaciones = .tp_favorable(),
                                    minimo = list(suprimir = 5L, insuficiente = 100000L))
  p <- res$panorama
  expect_true(all(vapply(p$puntos, function(x) is.na(x$valor), logical(1))))
  expect_true(is.na(p$mediana))
  expect_identical(p$preguntas, 0L)
  # A mano: una parte con su cifra oculta queda fuera de la mediana.
  parte <- function(clave, valor, estado) list(clave = clave, etiqueta = clave, resultado = list(base = 100L, grupos = list(
    list(codigo = "favorable", etiqueta = "De acuerdo", valor = valor, estado = estado))))
  r <- list(partes = list(parte("a", 0.2, "publicable"), parte("b", 0.9, "base_insuficiente"), parte("c", 0.6, "publicable")))
  out <- .tablero_panorama_agregar(list(survey = NULL), list(panorama = list(referencia = 60)), r)$panorama
  expect_equal(out$mediana, 40)
  expect_identical(out$bajo, 1L)
  expect_identical(out$preguntas, 2L)
  expect_identical(out$puntos[[2]]$estado, "base_insuficiente"); expect_true(is.na(out$puntos[[2]]$valor))
})

test_that("una pregunta sin la agrupación del indicador no lleva punto y se avisa", {
  sid <- .tp_abrir()
  fuente <- .tp_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 60)), agrupaciones = .tp_favorable(.TP_VARS[1:3]))
  ultimo <- res$panorama$puntos[[4]]
  expect_identical(ultimo$estado, "sin_indicador")
  expect_true(is.na(ultimo$valor))
  expect_identical(res$panorama$preguntas, 3L)
  expect_match(Find(function(a) identical(a$codigo, "sin_indicador"), res$avisos)$mensaje, "no tiene la agrupación \"favorable\": no lleva punto")
  # Con un código de opción como indicador, la celda de esa opción.
  r5 <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(indicador = "5")), agrupaciones = .tp_favorable())
  expect_identical(r5$panorama$indicador$tipo, "opcion")
})

test_that("la consulta del panorama falla con su causa", {
  e <- function(...) .tp_error(.tablero_norm_consulta(.tp_consulta(...)))
  expect_identical(e(panorama = "si")$code, "E_TABLERO_CONSULTA")
  expect_identical(e(panorama = list(referencia = 120))$code, "E_TABLERO_CONSULTA")
  expect_identical(e(panorama = list(color = "rojo"))$code, "E_TABLERO_CONSULTA")
  expect_identical(e(panorama = list(referencia = 60), cruce = "E2_sex")$code, "E_TABLERO_CONSULTA")
  expect_identical(.tp_error(.tablero_norm_consulta(list(medida = "frecuencia", variables = list("A1_leg"), panorama = list(referencia = 60))))$code,
                   "E_TABLERO_CONSULTA")
  expect_identical(.tp_error(.tablero_norm_consulta(list(medida = "media", variables = as.list(.TP_VARS), panorama = list(referencia = 60))))$code,
                   "E_TABLERO_MEDIDA")
  q <- .tablero_norm_consulta(.tp_consulta(panorama = list(referencia = 60)))
  expect_identical(q$panorama, list(referencia = 60))
  expect_true(all(c("panorama", "mediana", "bajo", "referencia", "extremos", "altas", "bajas") %in% TABLERO_PAQUETE_CLAVES))
})

# --- Fortalezas y alertas ---------------------------------------------------------------------------------------

test_that("altas y bajas con la regla de Gráficos: n de cada lado, desempate por la cifra sin redondear y luego por el orden", {
  v <- c(40, 40, 10, 70, 20, NA, 55)
  f <- c(40.04, 40.01, 10, 70, 20, NA, 55)
  e <- .tablero_extremos_elegir(v, f, 2L)
  expect_identical(e$altas, c(4L, 7L))
  expect_identical(e$bajas, c(3L, 5L))
  # Empate leído: gana la cifra sin redondear mayor; empate completo, el orden de la consulta.
  e1 <- .tablero_extremos_elegir(v, f, 3L)
  expect_identical(e1$altas, c(4L, 7L, 1L))
  e2 <- .tablero_extremos_elegir(c(5, 5, 5), c(5, 5, 5), 1L)
  expect_identical(e2$altas, 1L); expect_identical(e2$bajas, 2L)
  # Con menos de 2n preguntas, cada columna lleva la mitad: la más baja nunca queda entre las más altas.
  e3 <- .tablero_extremos_elegir(c(1, 2, 3), c(1, 2, 3), 5L)
  expect_identical(e3$altas, c(3L, 2L)); expect_identical(e3$bajas, 1L)
  e4 <- .tablero_extremos_elegir(c(10, 20), c(10, 20), 5L)
  expect_identical(e4$altas, 2L); expect_identical(e4$bajas, 1L)
})

test_that("las fortalezas y alertas de una batería, con la cifra de cada pregunta y nunca una oculta (acnur_acg)", {
  sid <- .tp_abrir()
  fuente <- .tp_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .tp_consulta(extremos = list(n = 2)), agrupaciones = .tp_favorable())
  x <- res$extremos
  v <- stats::setNames(vapply(x$puntos, function(p) p$valor, numeric(1)), .TP_VARS)
  expect_identical(unlist(x$altas), names(sort(v, decreasing = TRUE))[1:2])
  expect_identical(unlist(x$bajas), names(sort(v))[1:2])
  expect_identical(x$intermedias, 0L)
  oculto <- .tablero_resolver_consulta(fuente, .tp_consulta(extremos = list(n = 2)), agrupaciones = .tp_favorable(),
                                       minimo = list(suprimir = 5L, insuficiente = 100000L))$extremos
  expect_length(oculto$altas, 0L); expect_length(oculto$bajas, 0L)
})

test_that("la consulta de fortalezas y alertas falla con su causa", {
  e <- function(...) .tp_error(.tablero_norm_consulta(.tp_consulta(...)))
  expect_identical(e(extremos = list(n = 7))$code, "E_TABLERO_CONSULTA")
  expect_identical(e(extremos = list(n = 2.5))$code, "E_TABLERO_CONSULTA")
  expect_identical(e(extremos = list(n = 5), panorama = list(referencia = 60))$code, "E_TABLERO_CONSULTA")
  expect_identical(.tablero_norm_consulta(.tp_consulta(extremos = list(n = 5)))$extremos, list(n = 5L))
})

# --- Varios públicos --------------------------------------------------------------------------------------

.tp_varios <- function(docentes = list("p15_1", "p15_2", "p15_3"), estudiantes = list("p13_1", "p13_2", "p13_3", "p13_4"),
                       indicador = "4") {
  list(medida = "frecuencia", panorama = list(referencia = 60, indicador = indicador), comparar_bases = list(
    list(base_datos = "docentes", variable = docentes[[1]], variables = docentes),
    list(base_datos = "estudiantes", variable = estudiantes[[1]], variables = estudiantes)))
}

test_that("varios públicos: cada uno es el panorama de su batería en su base, arriba y en el orden de la consulta (acrconta_mazo)", {
  sid <- .tp_abrir("acrconta_mazo")
  ctx <- .tablero_ctx(sid)
  q <- .tablero_norm_consulta(.tp_varios())
  res <- .tablero_resolver_comparar_bases(ctx, q, list(), ctx$documento$minimo_casos)
  p <- res$panorama
  expect_identical(vapply(p$publicos, `[[`, "", "base_datos"), c("docentes", "estudiantes"))
  expect_identical(vapply(p$publicos, `[[`, "", "rotulo_base"), c("Docentes", "Estudiantes"))
  expect_identical(p$indicador$codigo, "4")
  expect_equal(p$referencia, 60)
  # Por otro camino: el panorama de un público con su batería, resuelto en su base.
  for (i in seq_along(q$comparar_bases)) {
    cb <- q$comparar_bases[[i]]
    solo <- .tablero_resolver_consulta(.tablero_ctx_fuente(ctx, cb$base_datos),
                                       list(medida = "frecuencia", variables = cb$variables, panorama = list(referencia = 60, indicador = "4")),
                                       minimo = ctx$documento$minimo_casos)$panorama
    expect_identical(p$publicos[[i]]$mediana, solo$mediana, info = cb$base_datos)
    expect_identical(p$publicos[[i]]$bajo, solo$bajo, info = cb$base_datos)
    expect_identical(p$publicos[[i]]$preguntas, solo$preguntas, info = cb$base_datos)
    expect_identical(p$publicos[[i]]$puntos, solo$puntos, info = cb$base_datos)
  }
  # Una sola fuente de las cifras: las partes no repiten el panorama.
  expect_true(all(vapply(res$partes, function(x) is.null(x$resultado$panorama), logical(1))))
  # Una pregunta sin el indicador se avisa con el nombre de su público.
  r2 <- .tablero_resolver_comparar_bases(ctx, .tablero_norm_consulta(.tp_varios(indicador = "9")), list(), ctx$documento$minimo_casos)
  av <- Filter(function(a) identical(a$codigo, "sin_indicador"), r2$avisos)
  expect_length(av, 2L)
  expect_match(av[[1]]$mensaje, "^Docentes: ")
})

test_that("el paquete escribe la base de cada público como código", {
  r <- list(comparar_bases = list(list(base_datos = "docentes", variable = "p15_1")),
            partes = list(list(clave = "docentes", base_datos = "docentes", resultado = list())),
            panorama = list(publicos = list(list(base_datos = "docentes", rotulo_base = "Docentes"))))
  out <- .tablero_paquete_resultado_codificado(r, c(docentes = "b1"))
  expect_identical(out$panorama$publicos[[1]]$base_datos, "b1")
})

test_that("una batería por base va solo en un panorama, en todas sus bases y con su primera pregunta como pregunta", {
  e <- function(q) .tp_error(.tablero_norm_consulta(q))
  sin_panorama <- .tp_varios(); sin_panorama$panorama <- NULL
  expect_identical(e(sin_panorama)$code, "E_TABLERO_CONSULTA")
  mezcla <- .tp_varios(); mezcla$comparar_bases[[2]]$variables <- NULL
  expect_identical(e(mezcla)$code, "E_TABLERO_CONSULTA")
  corta <- .tp_varios(docentes = list("p15_1"))
  expect_identical(e(corta)$code, "E_TABLERO_CONSULTA")
  otra <- .tp_varios(); otra$comparar_bases[[1]]$variable <- "p15_2"
  expect_identical(e(otra)$code, "E_TABLERO_CONSULTA")
  con_vars <- .tp_varios(); con_vars$variables <- list("p15_1", "p15_2")
  expect_identical(e(con_vars)$code, "E_TABLERO_CONSULTA")
  extremos <- .tp_varios(); extremos$panorama <- NULL; extremos$extremos <- list(n = 2)
  expect_identical(e(extremos)$code, "E_TABLERO_CONSULTA")
  q <- .tablero_norm_consulta(.tp_varios())
  expect_identical(q$comparar_bases[[1]]$variables, list("p15_1", "p15_2", "p15_3"))
})

# --- Revisión metodológica 2 ------------------------------------------------------------------------------

test_that("sin indicador, todas las preguntas toman el id de la agrupación de la primera; la que no lo tiene va sin punto (acnur_acg, A3_int con desfavorable primero)", {
  sid <- .tp_abrir()
  fuente <- .tp_fuente(sid)
  ag <- .tp_favorable()
  ag$A3_int <- .tablero_norm_agrupaciones(list(A3_int = list(
    list(id = "desfavorable", etiqueta = "En desacuerdo", codigos = list("1", "2")),
    list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))))$A3_int
  con <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 60)), agrupaciones = ag)$panorama
  pedido <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 60, indicador = "favorable")), agrupaciones = ag)$panorama
  expect_identical(con$indicador$codigo, "favorable")
  expect_identical(vapply(con$puntos, function(p) p$valor, numeric(1)), vapply(pedido$puntos, function(p) p$valor, numeric(1)))
  expect_identical(con$mediana, pedido$mediana)
  # Una pregunta sin ese id queda sin punto.
  ag2 <- .tp_favorable(c("A1_leg", "A4_eco", "A7_trust"))
  ag2$A3_int <- .tablero_norm_agrupaciones(list(A3_int = list(list(id = "desfavorable", etiqueta = "En desacuerdo", codigos = list("1", "2")))))$A3_int
  p2 <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 60)), agrupaciones = ag2)$panorama
  a3 <- Find(function(p) identical(p$clave, "A3_int"), p2$puntos)
  expect_identical(a3$estado, "sin_indicador")
  expect_true(is.na(a3$valor))
  # Lo mismo en fortalezas y alertas.
  x <- .tablero_resolver_consulta(fuente, .tp_consulta(extremos = list(n = 2)), agrupaciones = ag2)$extremos
  expect_identical(x$indicador$codigo, "favorable")
  expect_false("A3_int" %in% c(unlist(x$altas), unlist(x$bajas)))
})

test_that("en modo aviso un punto con menos de 5 casos no entra en la mediana, el conteo ni las columnas; de 5 a 29 va con trama y aviso (acnur_acg, E2_sex = 3)", {
  sid <- .tp_abrir()
  fuente <- .tp_fuente(sid)
  fuente$proteccion <- "aviso"
  corte <- list(list(variable = "E2_sex", codigo = "3"))
  res <- .tablero_resolver_consulta(fuente, .tp_consulta(panorama = list(referencia = 60)), corte = corte, agrupaciones = .tp_favorable())
  p <- res$panorama
  expect_true(all(vapply(p$puntos, function(x) x$base < 5, logical(1))))
  expect_true(all(vapply(p$puntos, function(x) is.na(x$valor), logical(1))))
  expect_true(all(vapply(p$puntos, `[[`, "", "estado") == "base_pequena_grupo"))
  expect_true(is.na(p$mediana))
  expect_identical(p$preguntas, 0L)
  expect_match(Find(function(a) identical(a$codigo, "indicador_base_pequena"), res$avisos)$mensaje, "menos de 5 casos")
  x <- .tablero_resolver_consulta(fuente, .tp_consulta(extremos = list(n = 2)), corte = corte, agrupaciones = .tp_favorable())$extremos
  expect_length(x$altas, 0L); expect_length(x$bajas, 0L)
  # De 5 a 29: con cifra, en la mediana, con estado de grupo chico y su aviso.
  parte <- function(clave, valor, base) list(clave = clave, etiqueta = clave, resultado = list(base = base, grupos = list(
    list(codigo = "favorable", etiqueta = "De acuerdo", valor = valor, estado = "publicable"))))
  r <- list(partes = list(parte("a", 0.2, 12L), parte("b", 0.9, 3L), parte("c", 0.6, 300L)), avisos = list())
  out <- .tablero_panorama_agregar(list(survey = NULL), list(panorama = list(referencia = 60)), r)
  estados <- vapply(out$panorama$puntos, `[[`, "", "estado")
  expect_identical(estados, c("grupo_chico", "base_pequena_grupo", "publicable"))
  expect_equal(out$panorama$mediana, 40)
  expect_identical(out$panorama$preguntas, 2L)
  codigos <- vapply(out$avisos, `[[`, "", "codigo")
  expect_true(all(c("indicador_base_pequena", "indicador_grupo_chico") %in% codigos))
})

# --- Revisión metodológica 3 ------------------------------------------------------------------------------

# Docentes declara primero "sat" y Estudiantes primero "ins": el bloque lee una sola agrupación.
.tp_doc_sat_ins <- function(sid, etiqueta_sat_estudiantes = "Satisfecho") {
  doc <- .tablero_leer(session_get(sid))
  g <- function(id, et, cods) list(id = id, etiqueta = et, codigos = as.list(cods))
  doc$agrupaciones <- list(
    docentes = stats::setNames(rep(list(list(g("sat", "Satisfecho", "3"), g("ins", "Insatisfecho", c("1", "2")))), 3),
                               c("p15_1", "p15_2", "p15_3")),
    estudiantes = stats::setNames(rep(list(list(g("ins", "Insatisfecho", c("1", "2")), g("sat", etiqueta_sat_estudiantes, "3"))), 4),
                                  c("p13_1", "p13_2", "p13_3", "p13_4")))
  doc
}

test_that("varios públicos sin indicador: todos leen la agrupación de la primera pregunta del primer público (acrconta_mazo, Docentes sat y Estudiantes ins)", {
  sid <- .tp_abrir("acrconta_mazo")
  doc <- .tp_doc_sat_ins(sid)
  ctx <- .tablero_ctx(sid, doc)
  res <- .tablero_resolver_comparar_bases(ctx, .tablero_norm_consulta(.tp_varios(indicador = NULL)), list(), doc$minimo_casos)
  p <- res$panorama
  expect_identical(p$indicador$codigo, "sat")
  est <- p$publicos[[2]]
  # A mano: el porcentaje de 3 ("Satisfecho") en cada pregunta de Estudiantes, con peso, sobre las respuestas de su lista.
  expect_equal(vapply(est$puntos, function(x) x$valor, numeric(1)), c(61.7, 52.1, 61.3, 60.8))
  # Lo mismo que pedir "sat" por su id.
  pedido <- .tablero_resolver_comparar_bases(ctx, .tablero_norm_consulta(.tp_varios(indicador = "sat")), list(), doc$minimo_casos)$panorama
  expect_identical(lapply(p$publicos, `[[`, "puntos"), lapply(pedido$publicos, `[[`, "puntos"))
  # Un público sin esa agrupación va sin punto, con su aviso.
  doc2 <- doc
  doc2$agrupaciones$estudiantes <- lapply(doc2$agrupaciones$estudiantes, function(a) a[1])
  ctx2 <- .tablero_ctx(sid, doc2)
  r2 <- .tablero_resolver_comparar_bases(ctx2, .tablero_norm_consulta(.tp_varios(indicador = NULL)), list(), doc2$minimo_casos)
  expect_true(all(vapply(r2$panorama$publicos[[2]]$puntos, `[[`, "", "estado") == "sin_indicador"))
  expect_match(Find(function(a) identical(a$codigo, "sin_indicador"), r2$avisos)$mensaje, "^Estudiantes: ")
})

test_that("un indicador con otra etiqueta en otra base falla con su causa", {
  sid <- .tp_abrir("acrconta_mazo")
  doc <- .tp_doc_sat_ins(sid, etiqueta_sat_estudiantes = "Muy satisfecho")
  ctx <- .tablero_ctx(sid, doc)
  e <- .tp_error(.tablero_resolver_comparar_bases(ctx, .tablero_norm_consulta(.tp_varios(indicador = "sat")), list(), doc$minimo_casos))
  expect_identical(e$code, "E_TABLERO_COMPARAR_BASES")
  expect_match(e$message, "\"Satisfecho\" en Docentes y \"Muy satisfecho\" en Estudiantes", fixed = TRUE)
  # Por código de opción: la misma regla.
  pub <- function(rotulo, etiqueta) list(rotulo_base = rotulo, indicador = list(codigo = "4", etiqueta = etiqueta, tipo = "opcion"))
  expect_null(.tp_error(.tablero_comparar_indicador_coincide(list(pub("Docentes", "Muy satisfecho"), pub("Estudiantes", "Muy satisfecho")))))
  e2 <- .tp_error(.tablero_comparar_indicador_coincide(list(pub("Docentes", "Muy satisfecho"), pub("Estudiantes", "Totalmente satisfecho"))))
  expect_identical(e2$code, "E_TABLERO_COMPARAR_BASES")
})

test_that("varios públicos: los avisos de cada público suben con su nombre, una vez (acrconta_mazo, filtro de Estudiantes y mínimos)", {
  sid <- .tp_abrir("acrconta_mazo")
  doc <- .tp_doc_sat_ins(sid)
  doc$cortes <- list(variables = list("p5"), origen = list(p5 = "estudiantes"))
  ctx <- .tablero_ctx(sid, doc)
  fe <- .tablero_ctx_fuente(ctx, "estudiantes")
  c5 <- names(sort(table(fe$data$p5), decreasing = TRUE))[1]
  res <- .tablero_resolver_comparar_bases(ctx, .tablero_norm_consulta(.tp_varios(indicador = "sat")), list(list(variable = "p5", codigo = c5)),
                                          doc$minimo_casos)
  codigos <- vapply(res$avisos, `[[`, "", "codigo")
  filtro <- Filter(function(a) identical(a$codigo, "filtro_no_aplica"), res$avisos)
  expect_length(filtro, 1L)
  expect_match(filtro[[1]]$mensaje, "^Docentes: ")
  chico <- Filter(function(a) identical(a$codigo, "indicador_grupo_chico"), res$avisos)
  expect_identical(vapply(chico, function(a) sub(":.*", "", a$mensaje), ""), c("Docentes", "Estudiantes"))
  # Sin duplicar: las partes no repiten lo que ya va arriba.
  expect_true(all(vapply(res$partes, function(x) length(x$resultado$avisos) == 0L, logical(1))))
  expect_false(anyDuplicated(vapply(res$avisos, function(a) paste(a$codigo, a$mensaje), "")) > 0)
  # Base pequeña: el mínimo del documento.
  doc2 <- doc; doc2$minimo_casos <- list(suprimir = 150L, insuficiente = 100000L)
  ctx2 <- .tablero_ctx(sid, doc2)
  r2 <- .tablero_resolver_comparar_bases(ctx2, .tablero_norm_consulta(.tp_varios(indicador = "sat")), list(), doc2$minimo_casos)
  pequena <- Filter(function(a) identical(a$codigo, "indicador_base_pequena"), r2$avisos)
  expect_identical(vapply(pequena, function(a) sub(":.*", "", a$mensaje), ""), c("Docentes", "Estudiantes"))
})
