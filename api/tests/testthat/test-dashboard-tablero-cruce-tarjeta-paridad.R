# Paridad entre el gráfico comparado y la tarjeta de diferencias (diseño de Comparar gráficos, decisión de Gonzalo
# del 2026-11-24: las cifras de cada grupo salen del cruce, como la tarjeta y las tablas de Cruces).
#
# Lo que fija este archivo, sobre acnur_acg, sin peso y con peso, y sin y con una exclusión de Cruces:
#   1. Para cada respuesta de la pregunta y cada grupo, el valor y la base que publica el cruce
#      (`.tablero_resolver_consulta`, medida "cruce") son los que publica la tarjeta (`.tablero_diferencias`).
#   2. Ningún grupo queda "no_cuadra": la prueba de la tarjeta cuenta los mismos casos y la misma proporción que el
#      cruce publicado (`.tablero_dif_cuadra`), y la tarjeta no lleva el aviso `no_cuadra`.
#   3. El Total que se dibuja junto a los grupos es el de la tarjeta: valor y base de la frecuencia sin comparar.

source("setup-load-all.R")

.tcp_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

# Peso (la edad como peso, como los demás tests ponderados del tablero) y exclusión de Ate en distrito.
.tcp_configurar <- function(sid, peso, excluir) {
  cfg <- .analitica_config_get(sid)
  if (peso) cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
  distrito <- if (excluir) list(name = "M5_district", excluidas = list("ate")) else list(name = "M5_district")
  cfg$cruces$cruces_vars <- list(distrito, list(name = "M3_edu"))
  .analitica_config_set(sid, cfg)
  doc <- list(cortes = list(variables = list("M3_edu"), cruzar_dos = FALSE),
              paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
                list(id = "leg", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 3L),
                     consulta = list(medida = "frecuencia", variables = list("A1_leg")))))))
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  invisible(sid)
}

.tcp_resolver <- function(sid, consulta) {
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  .tablero_resolver_consulta(f, consulta, NULL, ctx$documento$minimo_casos, filtros = ctx$documento$cortes)
}

.tcp_celda <- function(r, codigo, segmento = NA_character_) {
  hit <- Filter(function(c) identical(c$codigo, codigo) && identical(c$segmento_codigo %||% NA_character_, segmento), r$celdas)
  if (length(hit)) hit[[1]] else NULL
}

# Recorre cada respuesta y cada grupo. Devuelve cuántos grupos comparó (con casos).
.tcp_paridad <- function(sid, var = "A1_leg", por = "M3_edu", ponderado) {
  cruce <- .tcp_resolver(sid, list(medida = "cruce", variables = list(var), cruce = por))
  frec <- .tcp_resolver(sid, list(medida = "frecuencia", variables = list(var)))
  expect_identical(isTRUE(cruce$ponderado), ponderado)
  codigos <- unique(Filter(Negate(is.na), vapply(cruce$celdas, function(c) as.character(c$codigo %||% NA_character_), "")))
  expect_gt(length(codigos), 3L)
  segmentos <- unique(vapply(cruce$celdas, function(c) as.character(c$segmento_codigo), ""))
  comparados <- 0L
  for (cod in codigos) {
    t <- .tablero_diferencias(sid, .tablero_dif_entrada(list(variable = var, codigo = cod, por = por)))
    expect_identical(t$ponderado, ponderado, info = cod)
    expect_false("no_cuadra" %in% vapply(t$avisos, `[[`, "", "codigo"), info = cod)
    expect_false(identical(t$motivo, "no_cuadra"), info = cod)
    expect_identical(vapply(t$grupos, `[[`, "", "codigo"), segmentos, info = cod)
    for (g in t$grupos) {
      c <- .tcp_celda(cruce, cod, g$codigo)
      expect_false(is.null(c), info = paste(cod, g$codigo))
      expect_identical(g$base, as.integer(c$denominador), info = paste(cod, g$codigo))
      expect_false(identical(g$motivo, "no_cuadra"), info = paste(cod, g$codigo))
      if (identical(g$base, 0L)) next
      expect_identical(g$valor, c$valor, info = paste(cod, g$codigo))
      comparados <- comparados + 1L
    }
    # El Total junto a los grupos: la frecuencia sin comparar, la misma cifra y la misma base que la tarjeta.
    ct <- .tcp_celda(frec, cod)
    expect_identical(t$total$valor, ct$valor, info = cod)
    expect_identical(t$total$base, frec$base, info = cod)
  }
  comparados
}

test_that("cruce y tarjeta publican el mismo valor y la misma base en cada grupo, sin peso (acnur_acg)", {
  sid <- .tcp_abrir()
  .tcp_configurar(sid, peso = FALSE, excluir = FALSE)
  expect_gt(.tcp_paridad(sid, ponderado = FALSE), 10L)
})

test_that("cruce y tarjeta publican el mismo valor y la misma base en cada grupo, con peso (acnur_acg)", {
  sid <- .tcp_abrir()
  .tcp_configurar(sid, peso = TRUE, excluir = FALSE)
  expect_gt(.tcp_paridad(sid, ponderado = TRUE), 10L)
})

test_that("con una exclusión de Cruces, cruce y tarjeta siguen publicando lo mismo, sin peso y con peso (acnur_acg)", {
  sid <- .tcp_abrir()
  .tcp_configurar(sid, peso = FALSE, excluir = TRUE)
  expect_gt(.tcp_paridad(sid, ponderado = FALSE), 10L)
  sid2 <- .tcp_abrir()
  .tcp_configurar(sid2, peso = TRUE, excluir = TRUE)
  expect_gt(.tcp_paridad(sid2, ponderado = TRUE), 10L)
})
