# Brecha entre grupos en el tablero (dashboard_tablero_brecha.R; diseño de los gráficos de resumen, 2026-11-25).
#
# Lo que fija este archivo:
#   1. La cifra de cada grupo es la del cruce del resolver con la agrupación por código del documento: la de
#      Cruces (pregunta 1, opción A). Con un código fuera de la lista del instrumento (un 98 sin rótulo), Cruces
#      no lo cuenta en la base y `.radar_mb_pct` (la opción descartada) sí: las cifras difieren.
#   2. La diferencia se resta entre las cifras redondeadas a un decimal: dos grupos, primero menos segundo con
#      signo; tres o cuatro, mayor menos menor.
#   3. Sin todas las cifras de la fila no hay diferencia, y la fila dice por qué (su estado).
#   4. Con menos de 2 o más de 4 grupos no hay diferencia y se avisa con la causa.
#   5. Con varias preguntas, el orden de las partes por diferencia absoluta viaja en el resultado.
#   6. La raya del total es la columna Total de Cruces y se protege como una celda más (modo estricto).
#   7. Con un grupo de menos de 5 casos la fila va sin diferencia; con uno de 5 a 29, con trama y aviso.

source("setup-load-all.R")

.tb_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tb_fuente <- function(sid) {
  f <- .tablero_fuente(sid)
  f$escalas <- list(confirmadas = list("likert"), descartadas = list())
  f
}

.tb_favorable <- function(...) {
  vars <- c(...)
  .tablero_norm_agrupaciones(stats::setNames(lapply(vars, function(v) {
    list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))
  }), vars))
}

.tb_fila <- function(brecha, codigo, tipo = "agrupacion") {
  Find(function(f) identical(f$codigo, codigo) && identical(f$tipo, tipo), brecha$filas)
}

.tb_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

# --- Cifra de cada grupo y diferencia ---------------------------------------------------------------------

# Fuente con un 98 sin rótulo en 200 respuestas de A7_trust del grupo "0" de E5_unhcr (el grupo "1" conserva sus
# 37 casos), en la base analítica y en la de Cruces.
.tb_con_98 <- function(fuente, var = "A7_trust", segmento = "E5_unhcr") {
  fc <- .tablero_fuente_cruces(fuente, segmento)
  i <- which(!is.na(fc$data[[var]]) & as.character(fc$data[[segmento]]) %in% "0")[1:200]
  fc$data[[var]][i] <- 98
  fuente$cache <- new.env(parent = emptyenv())
  fuente$memoria <- NULL
  assign(paste0("cruces::", segmento), fc, envir = fuente$cache)
  j <- which(!is.na(fuente$data[[var]]) & as.character(fuente$data[[segmento]]) %in% "0")[1:200]
  fuente$data[[var]][j] <- 98
  fuente
}

# Porcentaje de códigos entre las respuestas de la lista del instrumento, con peso: lo que hace Cruces a mano.
.tb_a_mano <- function(x, pesos, codigos, lista = c("1", "2", "3", "4", "5")) {
  x <- as.character(x)
  valido <- !is.na(x) & x %in% lista
  100 * sum(pesos[valido & x %in% codigos]) / sum(pesos[valido])
}

test_that("dos grupos: cada cifra es la de Cruces y la diferencia es primero menos segundo, redondeado antes de restar, distinta de la de Gráficos con un 98 (acnur_acg)", {
  sid <- .tb_abrir()
  fuente <- .tb_con_98(.tb_fuente(sid))
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr",
                                                 brecha = TRUE),
                                    agrupaciones = .tb_favorable("A7_trust"))
  b <- res$brecha
  expect_identical(b$calculo, "primero_menos_segundo")
  cods <- vapply(b$grupos, `[[`, "", "codigo")
  expect_length(cods, 2L)
  fila <- .tb_fila(b, "favorable")
  expect_identical(fila$estado, "publicable")
  # Por otro camino: a mano sobre los casos de cada grupo en la base de Cruces, sin el 98 en la base.
  fc <- .tablero_fuente_cruces(fuente, "E5_unhcr")
  g <- as.character(fc$data$E5_unhcr)
  w <- .peso_vec(fc$data)
  esperados <- vapply(cods, function(k) {
    dentro <- !is.na(g) & g == k
    .pulso_round_half_up(.tb_a_mano(fc$data$A7_trust[dentro], w[dentro], c("4", "5")), 1L)
  }, numeric(1))
  expect_equal(unlist(fila$porcentajes), unname(esperados))
  expect_equal(fila$puntos, .pulso_round_half_up(esperados[[1]] - esperados[[2]], 1L))
  # La opción descartada (`.radar_mb_pct`, el 98 dentro de la base) da otra cifra.
  radar <- vapply(cods, function(k) {
    dentro <- !is.na(g) & g == k
    .pulso_round_half_up(.radar_mb_pct(fc$data$A7_trust[dentro], c("4", "5"), pesos = w[dentro])$valor, 1L)
  }, numeric(1))
  expect_false(isTRUE(all.equal(unname(radar), unname(esperados))))
  # La misma cifra que la celda del grupo que publica el resolver.
  celda <- Find(function(c) identical(c$codigo, "favorable") && identical(c$segmento_codigo, cods[[1]]), res$grupos)
  expect_equal(fila$porcentajes[[1]], .pulso_round_half_up(100 * celda$valor, 1L))
  # Las opciones también tienen su fila, y el sentido nombra los grupos.
  expect_false(is.null(.tb_fila(b, "4", "opcion")))
  expect_match(b$sentido, " menos ")
})

test_that("tres grupos: la diferencia es el mayor menos el menor, sin signo (acnur_acg)", {
  sid <- .tb_abrir()
  fuente <- .tb_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E2_sex",
                                                 brecha = TRUE),
                                    minimo = list(suprimir = 1L, insuficiente = 1L), agrupaciones = .tb_favorable("A7_trust"))
  b <- res$brecha
  expect_length(b$grupos, 3L)
  expect_identical(b$calculo, "mayor_menos_menor")
  fila <- .tb_fila(b, "favorable")
  v <- unlist(fila$porcentajes)
  expect_equal(fila$puntos, .pulso_round_half_up(max(v) - min(v), 1L))
  expect_gte(fila$puntos, 0)
})

test_that("la diferencia resta las cifras que se leen, no las crudas", {
  # 20.449 se lee 20.4 y 18.551 se lee 18.6: la diferencia leída es 1.8; la cruda redondeada sería 1.9.
  res <- list(medida = "cruce", celdas = list(
    list(codigo = "1", etiqueta = "Sí", segmento_codigo = "a", segmento_etiqueta = "A", valor = 0.20449, estado = "publicable"),
    list(codigo = "1", etiqueta = "Sí", segmento_codigo = "b", segmento_etiqueta = "B", valor = 0.18551, estado = "publicable")))
  b <- .tablero_brecha_de_cruce(list(survey = NULL), res, "seg")$brecha
  expect_equal(unlist(b$filas[[1]]$porcentajes), c(20.4, 18.6))
  expect_equal(b$filas[[1]]$puntos, 1.8)
  expect_identical(b$sentido, "A menos B")
  # Con signo: el segundo mayor da una diferencia negativa.
  res$celdas[[1]]$valor <- 0.1
  expect_equal(.tablero_brecha_de_cruce(list(survey = NULL), res, "seg")$brecha$filas[[1]]$puntos, -8.6)
})

test_that("sin todas las cifras de la fila no hay diferencia y la fila lleva el peor estado", {
  celda <- function(seg, valor, estado, ...) list(codigo = "1", etiqueta = "Sí", segmento_codigo = seg, segmento_etiqueta = seg,
                                                  valor = valor, estado = estado, ...)
  b <- function(...) .tablero_brecha_de_cruce(list(survey = NULL), list(medida = "cruce", celdas = list(...)), "seg")$brecha$filas[[1]]
  f <- b(celda("a", 0.5, "publicable"), celda("b", NA_real_, "suprimida"))
  expect_true(is.na(f$puntos)); expect_identical(f$estado, "suprimida")
  f <- b(celda("a", 0.5, "publicable"), celda("b", NA_real_, "base_insuficiente"), celda("c", 0.2, "publicable"))
  expect_true(is.na(f$puntos)); expect_identical(f$estado, "base_insuficiente")
  f <- b(celda("a", 0.5, "publicable"), celda("b", NA_real_, "publicable", sin_casos = TRUE))
  expect_true(is.na(f$puntos)); expect_identical(f$estado, "sin_casos")
})

test_that("con un grupo o con cinco no hay diferencia y se avisa con la causa", {
  celdas <- lapply(letters[1:5], function(s) list(codigo = "1", etiqueta = "Sí", segmento_codigo = s, segmento_etiqueta = s,
                                                  valor = 0.5, estado = "publicable"))
  r5 <- .tablero_brecha_de_cruce(list(survey = NULL), list(medida = "cruce", celdas = celdas), "seg")
  expect_length(r5$brecha$filas, 0L)
  expect_identical(r5$avisos[[1]]$codigo, "brecha_no_calculada")
  expect_match(r5$avisos[[1]]$mensaje, "2 a 4 grupos y esta pregunta tiene 5 grupos")
  r1 <- .tablero_brecha_de_cruce(list(survey = NULL), list(medida = "cruce", celdas = celdas[1]), "seg")
  expect_match(r1$avisos[[1]]$mensaje, "tiene 1 grupo: no se calcula")
  # Sin celdas (base suprimida) no hay grupos ni aviso propio: el resultado ya dice por qué.
  r0 <- .tablero_brecha_de_cruce(list(survey = NULL), list(medida = "cruce", celdas = list()), "seg")
  expect_length(r0$avisos, 0L)
})

# --- Raya del total --------------------------------------------------------------------------------------

test_that("el total de cada fila es la columna Total de Cruces, no la frecuencia suelta, con un 98 sin rótulo (acnur_acg)", {
  sid <- .tb_abrir()
  fuente <- .tb_con_98(.tb_fuente(sid))
  ag <- .tb_favorable("A7_trust")
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr",
                                                 brecha = TRUE), agrupaciones = ag)
  fc <- .tablero_fuente_cruces(fuente, "E5_unhcr")
  w <- .peso_vec(fc$data)
  esperado <- .pulso_round_half_up(.tb_a_mano(fc$data$A7_trust, w, c("4", "5")), 1L)
  expect_equal(.tb_fila(res$brecha, "favorable")$total, esperado)
  expect_equal(.tb_fila(res$brecha, "4", "opcion")$total, .pulso_round_half_up(.tb_a_mano(fc$data$A7_trust, w, "4"), 1L))
  # La frecuencia suelta cuenta el 98 en su base: es otra cifra y no es la raya.
  barras <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust")), agrupaciones = ag)
  fav <- Find(function(c) identical(c$codigo, "favorable"), barras$grupos)
  expect_false(isTRUE(all.equal(.pulso_round_half_up(100 * fav$valor, 1L), esperado)))
})

test_that("en modo estricto el total no se publica si restar los grupos despeja una celda chica", {
  f <- list(estado = "publicable")
  m <- list(suprimir = 5L, insuficiente = 30L)
  expect_true(.tablero_brecha_total_publica(f, 50, 100, c(20, 30), TRUE, m))      # nada fuera de los grupos
  expect_true(.tablero_brecha_total_publica(f, 55, 100, c(20, 30), TRUE, m))      # 5 fuera: publicable
  expect_false(.tablero_brecha_total_publica(f, 53, 100, c(20, 30), TRUE, m))     # 3 fuera: se despejan
  expect_false(.tablero_brecha_total_publica(f, 3, 100, c(1, 2), TRUE, m))        # el total mismo es chico
  expect_false(.tablero_brecha_total_publica(f, 50, 20, c(20, 30), TRUE, m))      # base del total chica
  expect_false(.tablero_brecha_total_publica(list(estado = "suprimida"), 50, 100, c(20, 30), TRUE, m))
  expect_false(.tablero_brecha_total_publica(f, 50, 100, c(20, NA), TRUE, m))     # un grupo sin n
  expect_true(.tablero_brecha_total_publica(f, 53, 100, c(NA, NA), FALSE, m))     # modo aviso: todo se publica
})

# --- Grupos chicos -------------------------------------------------------------------------------------------

test_that("con un grupo de menos de 5 casos la fila va sin diferencia, también en modo aviso (acnur_acg, E2_sex grupo 3)", {
  sid <- .tb_abrir()
  fuente <- .tb_fuente(sid)
  fuente$proteccion <- "aviso"
  fuente$mostrar_casos <- FALSE
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E2_sex", brecha = TRUE),
                                    agrupaciones = .tb_favorable("A7_trust"))
  bases <- vapply(Filter(function(c) identical(c$codigo, "favorable"), res$grupos), function(c) as.numeric(c$denominador), numeric(1))
  expect_lt(min(bases), 5)
  fila <- .tb_fila(res$brecha, "favorable")
  expect_identical(fila$estado, "base_pequena_grupo")
  expect_true(is.na(fila$puntos))
  aviso <- Find(function(a) identical(a$codigo, "brecha_base_pequena_grupo"), res$avisos)
  expect_match(aviso$mensaje, "un grupo tiene menos de 5 casos")
  # El aviso nombra el grupo chico y el umbral, para que el pie diga por qué la columna va sin diferencia. Por otro
  # camino: el rótulo del grupo cuya celda tiene menos de 5 casos.
  chicas <- Filter(function(c) identical(c$codigo, "favorable") && as.numeric(c$denominador) < 5, res$grupos)
  expect_identical(unlist(aviso$etiquetas), unique(vapply(chicas, `[[`, "", "segmento_etiqueta")))
  expect_equal(aviso$umbral, 5)
  # Con varias preguntas, una vez por bloque y con el mismo grupo.
  vars <- list("A1_leg", "A3_int", "A4_eco", "A7_trust")
  varias <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = vars, cruce = "E2_sex", brecha = TRUE),
                                       agrupaciones = do.call(.tb_favorable, vars))
  av <- Filter(function(a) identical(a$codigo, "brecha_base_pequena_grupo"), varias$avisos)
  expect_length(av, 1L)
  expect_identical(unlist(av[[1]]$etiquetas), unlist(aviso$etiquetas))
})

test_that("con el grupo más chico de 5 a 29 casos la diferencia se publica como grupo chico, con su aviso", {
  celda <- function(seg, valor, base) list(codigo = "1", etiqueta = "Sí", segmento_codigo = seg, segmento_etiqueta = seg,
                                           valor = valor, denominador = base, estado = "publicable")
  f <- function(...) .tablero_brecha_de_cruce(list(survey = NULL), list(medida = "cruce", celdas = list(...)), "seg")$brecha$filas[[1]]
  x <- f(celda("a", 0.5, 400), celda("b", 0.3, 12))
  expect_identical(x$estado, "grupo_chico"); expect_equal(x$puntos, 20)
  x <- f(celda("a", 0.5, 400), celda("b", 0.3, 4), celda("c", 0.2, 12))
  expect_identical(x$estado, "base_pequena_grupo"); expect_true(is.na(x$puntos))
  x <- f(celda("a", 0.5, 400), celda("b", 0.3, 30))
  expect_identical(x$estado, "publicable")
  av <- .tablero_brecha_avisos_grupo(list(list(estado = "grupo_chico"), list(estado = "grupo_chico")), TABLERO_MINIMO_DEFECTO)
  expect_identical(av[[1]]$mensaje, "En 2 filas un grupo tiene menos de 30 casos: su diferencia va con trama.")
  expect_equal(av[[1]]$umbral, 30)
  # Los grupos chicos de las celdas: los de menos de 5 para la fila sin diferencia, los de 5 a 29 para la trama.
  celdas <- list(celda("a", 0.5, 400), celda("b", 0.3, 4), celda("c", 0.2, 12))
  expect_identical(.tablero_brecha_grupos_bajo(celdas, 5), "b")
  expect_identical(.tablero_brecha_grupos_bajo(celdas, 30), c("b", "c"))
})

# --- Varias preguntas --------------------------------------------------------------------------------------

test_that("con varias preguntas cada parte trae su brecha y el orden va de mayor a menor diferencia absoluta (acnur_acg)", {
  sid <- .tb_abrir()
  fuente <- .tb_fuente(sid)
  vars <- c("A1_leg", "A3_int", "A4_eco", "A7_trust")
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = as.list(vars), cruce = "E5_unhcr", brecha = TRUE),
                                    agrupaciones = do.call(.tb_favorable, as.list(vars)))
  expect_length(res$partes, 4L)
  dif <- vapply(res$partes, function(p) .tb_fila(p$resultado$brecha, "favorable")$puntos, numeric(1))
  orden <- Find(function(o) identical(o$codigo, "favorable") && identical(o$tipo, "agrupacion"), res$brecha$orden)
  esperado <- vars[order(-abs(dif), seq_along(dif))]
  expect_identical(unlist(orden$claves), esperado)
})

test_that("el orden deja al final una parte sin diferencia y conserva el de la consulta en un empate", {
  parte <- function(clave, dif) list(clave = clave, resultado = list(brecha = list(filas = list(
    list(codigo = "favorable", etiqueta = "De acuerdo", tipo = "agrupacion", puntos = dif)))))
  o <- .tablero_brecha_orden(list(parte("a", NA_real_), parte("b", -3), parte("c", 3), parte("d", 5)))
  expect_identical(unlist(o[[1]]$claves), c("d", "b", "c", "a"))
})

# --- Consulta -----------------------------------------------------------------------------------------------

test_that("la consulta con brecha necesita grupos y se escribe solo si se pide", {
  q <- .tablero_norm_consulta(list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE))
  expect_true(q$brecha)
  sin <- .tablero_norm_consulta(list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = FALSE))
  expect_false("brecha" %in% names(sin))
  e <- .tb_error(.tablero_norm_consulta(list(medida = "frecuencia", variables = list("A7_trust"), brecha = TRUE)))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  e <- .tb_error(.tablero_norm_consulta(list(medida = "promedio", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE)))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  e <- .tb_error(.tablero_norm_consulta(list(medida = "cruce", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = "si")))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_true(all(c("brecha", "calculo", "sentido", "filas", "porcentajes", "puntos") %in% TABLERO_PAQUETE_CLAVES))
})

# --- Revisión metodológica 2 ------------------------------------------------------------------------------

# Fuente con unos casos de A7_trust = 1 del grupo "0" sacados de todo grupo de E5_unhcr (caso del revisor, c_total4).
.tb_sin_grupo <- function(fuente, k) {
  quitar <- function(x) {
    i <- which(as.character(x$A7_trust) == "1" & as.character(x$E5_unhcr) == "0")[seq_len(k)]
    x$E5_unhcr[i] <- NA
    x
  }
  fc <- .tablero_fuente_cruces(fuente, "E5_unhcr")
  fc$data <- quitar(fc$data)
  fuente$cache <- new.env(parent = emptyenv())
  fuente$memoria <- NULL
  assign("cruces::E5_unhcr", fc, envir = fuente$cache)
  fuente$data <- quitar(fuente$data)
  fuente
}

test_that("en modo estricto, con 1 a 4 casos fuera de los grupos, ningún total de la parte se publica: ninguno se despeja restando (acnur_acg, 3 sin grupo)", {
  sid <- .tb_abrir()
  fuente <- .tb_sin_grupo(.tb_fuente(sid), 3L)
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE),
                                    agrupaciones = .tb_favorable("A7_trust"))
  totales <- vapply(res$brecha$filas, function(f) as.numeric(f$total), numeric(1))
  expect_true(all(is.na(totales)))
  # Con 6 fuera de los grupos la columna ya no despeja una celda chica: los totales vuelven.
  res6 <- .tablero_resolver_consulta(.tb_sin_grupo(.tb_fuente(sid), 6L),
                                     list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE),
                                     agrupaciones = .tb_favorable("A7_trust"))
  expect_false(all(is.na(vapply(res6$brecha$filas, function(f) as.numeric(f$total), numeric(1)))))
})

test_that("en modo estricto los totales de una parte van todos o ninguno", {
  m <- list(suprimir = 5L, insuficiente = 30L)
  expect_true(.tablero_brecha_totales_todos(c(TRUE, TRUE), base_total = 100, bases_grupos = c(60, 40), estricta = TRUE, minimo = m))
  expect_false(.tablero_brecha_totales_todos(c(TRUE, TRUE), base_total = 103, bases_grupos = c(60, 40), estricta = TRUE, minimo = m))
  expect_true(.tablero_brecha_totales_todos(c(TRUE, TRUE), base_total = 105, bases_grupos = c(60, 40), estricta = TRUE, minimo = m))
  expect_false(.tablero_brecha_totales_todos(c(TRUE, FALSE), base_total = 100, bases_grupos = c(60, 40), estricta = TRUE, minimo = m))
  expect_false(.tablero_brecha_totales_todos(c(TRUE, TRUE), base_total = 100, bases_grupos = c(60, NA), estricta = TRUE, minimo = m))
  expect_true(.tablero_brecha_totales_todos(c(TRUE, FALSE), base_total = 103, bases_grupos = c(60, 40), estricta = FALSE, minimo = m))
})

test_that("las respuestas con un código fuera de la lista se avisan: no entran en estas cifras (acnur_acg, 98 sin rótulo)", {
  sid <- .tb_abrir()
  fuente <- .tb_con_98(.tb_fuente(sid))
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE),
                                    agrupaciones = .tb_favorable("A7_trust"))
  fc <- .tablero_fuente_cruces(fuente, "E5_unhcr")
  v <- as.character(fc$data$A7_trust)
  k <- sum(!is.na(v) & nzchar(v) & !v %in% c("1", "2", "3", "4", "5") & .peso_vec(fc$data) > 0)
  expect_gt(k, 0L)
  a <- Find(function(a) identical(a$codigo, "codigos_fuera_de_lista"), res$avisos)
  expect_identical(a$mensaje, sprintf("%s respuestas con un código fuera de la lista no entran en estas cifras.", .tablero_aviso_cifra(k)))
  expect_identical(a$casos, as.integer(k))
  # Sin códigos fuera de la lista no hay aviso.
  limpio <- .tablero_resolver_consulta(.tb_fuente(sid), list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE),
                                       agrupaciones = .tb_favorable("A7_trust"))
  expect_null(Find(function(a) identical(a$codigo, "codigos_fuera_de_lista"), limpio$avisos))
  expect_identical(.tablero_aviso_codigos_fuera(1L)$mensaje, "1 respuesta con un código fuera de la lista no entra en estas cifras.")
})

test_that("el cruce comparado avisa una vez las respuestas con un código fuera de la lista, y la brecha no lo repite", {
  sid <- .tb_abrir()
  fuente <- .tb_con_98(.tb_fuente(sid))
  res <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("A7_trust"), cruce = "E5_unhcr"))
  avisos <- Filter(function(a) identical(a$codigo, "codigos_fuera_de_lista"), c(res$avisos, unlist(lapply(res$partes, `[[`, "avisos"), recursive = FALSE)))
  expect_length(avisos, 1L)
  expect_gt(avisos[[1]]$casos, 0L)
  limpio <- .tablero_resolver_consulta(.tb_fuente(sid), list(medida = "cruce", variables = list("A7_trust"), cruce = "E5_unhcr"))
  expect_length(Filter(function(a) identical(a$codigo, "codigos_fuera_de_lista"), c(limpio$avisos, unlist(lapply(limpio$partes, `[[`, "avisos"), recursive = FALSE))), 0L)
  br <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE),
                                   agrupaciones = .tb_favorable("A7_trust"))
  todos <- c(br$avisos, unlist(lapply(br$partes, function(p) p$resultado$avisos), recursive = FALSE))
  expect_length(Filter(function(a) identical(a$codigo, "codigos_fuera_de_lista"), todos), 1L)
})
