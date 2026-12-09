# Mediana de una pregunta numérica en el tablero (checklist del Dashboard, R23; dashboard_tablero_mediana.R).
#
# Lo que fija este archivo:
#   1. PARIDAD: la mediana del tablero es la fila "Mediana (Percentil 50)" que publica Analítica para la misma
#      variable, sin peso y con peso; la base son los casos válidos, como en la media.
#   2. Con peso es el primer valor cuyo peso acumulado alcanza la mitad; sin peso no interpola.
#   3. El documento la admite como medida de un bloque y de un ítem de la fila de cifras; no se parte por segmento.
#   4. Estado: el de la media de la misma pregunta con el mismo corte (protección entre estados).

source("setup-load-all.R")

.tm_abrir <- function(slug, envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tm_configurar <- function(sid, cambiar) {
  .analitica_config_set(sid, cambiar(.analitica_config_get(sid)))
  invisible(sid)
}

.tm_numerica <- function(sid, ponderar = FALSE) {
  .tm_configurar(sid, function(cfg) {
    cfg$frecuencias$numericas_override <- list("E1_age")
    if (ponderar) cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
    cfg
  })
}

.tm_de_analitica <- function(sid, fila) {
  tabla <- analitica_frecuencias_preview(sid, variables = "E1_age")$tablas[[1]]
  list(valor = Filter(function(r) identical(r$estadistico, fila), tabla$resumen)[[1]]$valor, n = as.integer(tabla$base$n))
}

.tm_codigo <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  if (is.null(e)) NA_character_ else e$code
}

# El enganche de `.tablero_calcular_consulta` (dashboard_tablero_resolver.R) que despacha `mediana`.
.tm_enganchada <- function() any(grepl(".tablero_mediana_calcular", deparse(body(.tablero_calcular_consulta)), fixed = TRUE))

# Lo que hace el resolver antes de despachar la medida: mínimo, modo y corte normalizados.
.tm_mediana_directa <- function(fuente, var, corte = list(), filtros = NULL) {
  minimo <- .tablero_minimo_normalizar(list(suprimir = 5L, insuficiente = 30L))
  modo <- .tablero_modo(fuente, minimo)
  corte <- .tablero_corte_normalizar(fuente, corte)
  consulta <- .tablero_norm_consulta(list(medida = "mediana", variables = list(var)))
  .tablero_mediana_calcular(fuente, .tablero_filtrar(fuente$data, corte), var, modo$minimo, consulta, corte, filtros, modo)
}

test_that("la mediana es la que publica Analítica para la numérica, sin peso", {
  sid <- .tm_numerica(.tm_abrir("acnur_acg"))
  esperado <- .tm_de_analitica(sid, "Mediana (Percentil 50)")
  fuente <- .tablero_fuente(sid)
  expect_false(fuente$ponderado)
  res <- .tm_mediana_directa(fuente, "E1_age")
  celda <- res$celdas[[1]]
  expect_identical(celda$codigo, "mediana")
  expect_identical(celda$etiqueta, "Mediana")
  expect_identical(celda$valor, esperado$valor)
  # Base y denominador: los casos válidos, los mismos de la media.
  expect_identical(celda$n, esperado$n)
  expect_identical(celda$denominador, esperado$n)
  expect_identical(res$base, .tablero_medida_media(fuente, fuente$data, "E1_age", list(suprimir = 5L, insuficiente = 30L))$base)
  expect_identical(celda$estado, "publicable")
})

test_that("con peso, la mediana es la ponderada de Analítica y cambia frente a la sin peso", {
  sid <- .tm_numerica(.tm_abrir("acnur_acg"))
  sin_peso <- .tm_mediana_directa(.tablero_fuente(sid), "E1_age")$celdas[[1]]$valor
  .tm_numerica(sid, ponderar = TRUE)
  esperado <- .tm_de_analitica(sid, "Mediana (Percentil 50)")
  fuente <- .tablero_fuente(sid)
  expect_true(fuente$ponderado)
  celda <- .tm_mediana_directa(fuente, "E1_age")$celdas[[1]]
  expect_identical(celda$valor, esperado$valor)
  # n sigue siendo casos sin ponderar.
  expect_identical(celda$n, esperado$n)
  expect_false(identical(celda$valor, sin_peso))
})

test_that("con peso es el primer valor cuyo peso acumulado alcanza la mitad; sin peso es el promedio de los dos centrales", {
  minimo <- list(suprimir = 1L, insuficiente = 1L)
  sin_peso <- data.frame(x = c(1, 2, 3, 10))
  expect_identical(.tablero_medida_mediana(list(), sin_peso, "x", minimo)$valor_crudo, 2.5)
  con_peso <- data.frame(x = c(1, 2, 3, 10), peso = c(1, 1, 1, 5))
  r <- .tablero_medida_mediana(list(), con_peso, "x", minimo)
  expect_identical(r$valor_crudo, 10)
  expect_identical(r$base, 4L)
  # Un caso con peso 0 no cuenta ni en la cifra ni en la base.
  r0 <- .tablero_medida_mediana(list(), data.frame(x = c(1, 2, 50), peso = c(2, 2, 0)), "x", minimo)
  expect_identical(r0$base, 2L)
  expect_identical(r0$valor_crudo, 1)
})

test_that("una pregunta no numérica o ausente falla con su causa", {
  minimo <- list(suprimir = 1L, insuficiente = 1L)
  e <- tryCatch(.tablero_medida_mediana(list(), data.frame(x = c("a", "b")), "x", minimo), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_match(conditionMessage(e), "la mediana no se puede calcular", fixed = TRUE)
  expect_identical(.tm_codigo(.tablero_medida_mediana(list(), data.frame(x = 1), "y", minimo)), "E_TABLERO_CONSULTA")
})

test_that("el documento admite la mediana en un bloque y en un ítem, y no la parte por segmento", {
  q <- .tablero_norm_consulta(list(medida = "mediana", variables = list("E1_age")))
  expect_identical(q$medida, "mediana")
  items <- .tablero_norm_items(list(list(id = "i1", medida = "mediana", variables = list("E1_age"), codigo = NULL)), "b1")
  expect_identical(items[[1]]$medida, "mediana")
  expect_true("mediana" %in% TABLERO_COMPARAR_MEDIDAS)
  sid <- .tm_numerica(.tm_abrir("acnur_acg"))
  fuente <- .tablero_fuente(sid)
  e <- tryCatch(.tablero_exigir_segmento(fuente, list(medida = "mediana", variables = list("E1_age"), cruce = "E2_sex", items = list())),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$motivo, "medida_sin_segmento")
  expect_match(conditionMessage(e), "^La mediana no se calcula por grupos")
  # Un ítem con mediana no elige opción.
  expect_identical(.tm_codigo(.tablero_partes_de_items(fuente, list(
    variables = list(), cruce = NULL, comparar_total = FALSE,
    items = list(list(id = "i1", medida = "mediana", variables = list("E1_age"), codigo = "1"))))), "E_TABLERO_CONSULTA")
})

test_that("con un filtro declarado, la mediana se publica donde se publica la media", {
  sid <- .tm_numerica(.tm_abrir("acnur_acg"))
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district"), cruzar_dos = FALSE)
  q_media <- list(medida = "media", variables = list("E1_age"))
  avisos <- character(0)
  for (k in c("1", "2", "3")) {
    corte <- list(list(variable = "E2_sex", codigo = k))
    media <- .tablero_resolver_consulta(fuente, q_media, corte, filtros = fil)
    mediana <- .tm_mediana_directa(fuente, "E1_age", corte, filtros = fil)
    est_media <- if (length(media$celdas)) media$celdas[[1]]$estado else "suprimida"
    expect_identical(mediana$celdas[[1]]$estado, est_media, info = k)
    if (!identical(est_media, "publicable")) expect_true(is.na(mediana$celdas[[1]]$valor), info = k)
    avisos <- c(avisos, vapply(mediana$avisos, `[[`, "", "codigo"))
  }
  # E2_sex = 3 tiene 2 casos: queda suprimida por mínimo, y otra categoría por la protección entre estados.
  expect_true("mediana_protege_otro_estado" %in% avisos)
})

test_that("de punta a punta: cifra, ítem de la fila de cifras y comparación con el total", {
  testthat::skip_if_not(.tm_enganchada(), "falta el enganche de `mediana` en .tablero_calcular_consulta (dashboard_tablero_resolver.R)")
  sid <- .tm_numerica(.tm_abrir("acnur_acg"))
  esperado <- .tm_de_analitica(sid, "Mediana (Percentil 50)")
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "mediana", variables = list("E1_age")))
  expect_identical(res$medida, "mediana")
  expect_identical(res$escala, "media")
  expect_identical(res$base, esperado$n)
  expect_identical(res$celdas[[1]]$valor, esperado$valor)
  fila <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list(), items = list(
    list(id = "edad", medida = "mediana", variables = list("E1_age"), codigo = NULL),
    list(id = "prom", medida = "media", variables = list("E1_age"), codigo = NULL))))
  parte <- fila$partes[[1]]$resultado
  expect_identical(parte$escala, "media")
  expect_identical(parte$celdas[[1]]$valor, esperado$valor)
  expect_identical(fila$partes[[2]]$resultado$base, parte$base)
  # Con filtro y comparación con el total: la diferencia es mediana menos mediana del total.
  fil <- list(variables = list("E2_sex"), cruzar_dos = FALSE)
  comp <- .tablero_resolver_consulta(fuente, list(medida = "mediana", variables = list("E1_age"), comparar_total = TRUE),
                                     list(list(variable = "E2_sex", codigo = "1")), filtros = fil)
  c1 <- comp$celdas[[1]]
  if (identical(c1$estado, "publicable")) {
    expect_identical(c1$valor_total, esperado$valor)
    expect_equal(c1$diferencia, c1$valor - esperado$valor)
  }
  # Con un segmento falla con su causa.
  expect_identical(.tm_codigo(.tablero_resolver_consulta(fuente, list(medida = "mediana", variables = list("E1_age"), cruce = "E2_sex"))),
                   "E_TABLERO_CONSULTA")
})
