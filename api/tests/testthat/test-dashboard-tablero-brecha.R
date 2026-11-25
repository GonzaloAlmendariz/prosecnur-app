# Brecha entre grupos en el tablero (dashboard_tablero_brecha.R; diseño de los gráficos de resumen, 2026-11-25).
#
# Lo que fija este archivo:
#   1. La cifra de cada grupo es la del cruce del resolver con la agrupación por código del documento, y es la
#      misma que da Gráficos (`.radar_mb_pct`) con los mismos códigos: una sola definición (pregunta 1).
#   2. La diferencia se resta entre las cifras redondeadas a un decimal: dos grupos, primero menos segundo con
#      signo; tres o cuatro, mayor menos menor.
#   3. Sin todas las cifras de la fila no hay diferencia, y la fila dice por qué (su estado).
#   4. Con menos de 2 o más de 4 grupos no hay diferencia y se avisa con la causa.
#   5. Con varias preguntas, el orden de las partes por diferencia absoluta viaja en el resultado.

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

test_that("dos grupos: cada cifra es la de Gráficos con los mismos códigos y la diferencia es primero menos segundo, redondeado antes de restar (acnur_acg)", {
  sid <- .tb_abrir()
  fuente <- .tb_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr",
                                                 brecha = TRUE),
                                    agrupaciones = .tb_favorable("A7_trust"))
  b <- res$brecha
  expect_identical(b$calculo, "primero_menos_segundo")
  cods <- vapply(b$grupos, `[[`, "", "codigo")
  expect_length(cods, 2L)
  fila <- .tb_fila(b, "favorable")
  expect_identical(fila$estado, "publicable")
  # Por otro camino: la función de Gráficos sobre los casos de cada grupo.
  g <- as.character(fuente$data$E5_unhcr)
  esperados <- vapply(cods, function(k) {
    dentro <- !is.na(g) & g == k
    .pulso_round_half_up(.radar_mb_pct(fuente$data$A7_trust[dentro], c("4", "5"), pesos = .peso_vec(fuente$data)[dentro])$valor, 1L)
  }, numeric(1))
  expect_equal(unlist(fila$porcentajes), unname(esperados))
  expect_equal(fila$puntos, .pulso_round_half_up(esperados[[1]] - esperados[[2]], 1L))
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
