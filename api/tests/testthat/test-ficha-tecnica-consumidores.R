# Ficha técnica única, fase 2: la ficha del Word y de la hoja XLSX de Analítica y
# la lámina de ficha del PPT toman sus cifras de `estudio_ficha_tecnica()`
# (ficha_tecnica_consumidores.R). Los esperados se leen de las piezas, no se
# copian del estudio.

source("setup-load-all.R")

.ftc_abrir <- function(slug, envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

# La configuración de la ficha como la arma POST /api/analitica/ficha-tecnica/export.
.ftc_cfg_export <- function(sid) {
  cfg <- .analitica_ficha_contextual_cfg(sid, .analitica_get_config(sid), include_panel = FALSE)
  .ficha_consumidor_cfg_export(sid, .analitica_cfg_with_effective_source(sid, cfg))
}

.ftc_textos <- function(cfg, data = NULL) {
  cfg <- .ficha_tecnica_cfg_with_hojas_ruta(cfg, data = data)
  ft <- cfg$ficha_tecnica
  sub <- unlist(lapply(ft$subtables %||% list(), function(t) c(names(t$data), unlist(t$data, use.names = FALSE))))
  list(cfg = cfg, ft = ft, celdas = as.character(sub),
       texto = paste(unlist(ft[vapply(ft, is.character, logical(1))]), collapse = "\n"))
}

test_that("acnur_acg: la ficha no publica ningún 0 de muestra ni la 'Muestra calculada'", {
  sid <- .ftc_abrir("acnur_acg")
  x <- .ftc_textos(.ftc_cfg_export(sid))
  expect_false(grepl("\\b0 casos", x$texto))
  # Subtabla de componentes de Cálculo: marco y muestra objetivo vacíos, no "0".
  comp <- x$ft$subtables$tamano_de_la_muestra$data
  if (!is.null(comp) && "Muestra objetivo" %in% names(comp)) expect_false(any(comp$`Muestra objetivo` == "0"))
  expect_false(any(x$celdas == "0"))

  # Sin Hojas de ruta manda el texto de Cálculo: con objetivos vacíos no dice "0 casos".
  session_set(sid, "hojas_ruta_workspace_outputs", NULL)
  cfg <- .ftc_cfg_export(sid)
  cfg$ficha_tecnica$hojas_ruta_context <- NULL
  y <- .ftc_textos(cfg)
  expect_match(y$ft$tamano_de_la_muestra, "componente\\(s\\) de análisis")
  expect_false(grepl("\\b0 casos", y$ft$tamano_de_la_muestra))
  expect_false(any(y$ft$subtables$tamano_de_la_muestra$data$`Muestra objetivo` == "0"))
})

test_that("acnur_acg: márgenes y efectos de diseño con nombre propio, cifras de las piezas", {
  sid <- .ftc_abrir("acnur_acg")
  f <- estudio_ficha_tecnica(sid)
  p <- f$piezas
  x <- .ftc_textos(.ftc_cfg_export(sid))
  nivel <- x$ft$nivel_representatividad
  pp <- p$precision_prevista$valor
  expect_match(nivel, sprintf("Para la muestra programada inicial de %s entrevistas, la precisión prevista es de %s",
                              .ficha_tecnica_fmt_int(pp$n_programado), .ficha_tecnica_fmt_margen(pp$valor)), fixed = TRUE)
  expect_false(grepl("margen de error total estimado", nivel, fixed = TRUE))
  ml <- p$margen_logrado$valor
  expect_match(nivel, sprintf("El margen con la muestra lograda, de %s casos, es de %s",
                              .ficha_tecnica_fmt_int(ml$n), .ficha_tecnica_fmt_margen(ml$valor)), fixed = TRUE)
  prec <- x$ft$subtables$tamano_de_la_muestra$data
  expect_true("Precisión prevista" %in% names(prec))
  expect_false("Margen de error estimado" %in% names(prec))
  expect_identical(prec$`Encuestas programadas`[[1]], .ficha_tecnica_fmt_int(p$n_programado$valor))

  # Texto de Cálculo (sin Hojas de ruta): "margen de diseño" y "efecto de diseño previsto".
  session_set(sid, "hojas_ruta_workspace_outputs", NULL)
  cfg <- .ftc_cfg_export(sid)
  cfg$ficha_tecnica$hojas_ruta_context <- NULL
  calc_nivel <- .ftc_textos(cfg)$ft$nivel_representatividad
  d <- vapply(p$deff_diseno$valor, `[[`, 0, "valor")
  expect_match(calc_nivel, paste0("margen de diseño ", paste(unique(vapply(p$margen_diseno$valor, function(m) .ficha_tecnica_fmt_margen(m$valor), "")), collapse = " y ")), fixed = TRUE)
  expect_match(calc_nivel, paste0("efecto de diseño previsto ", paste(d, collapse = "/")), fixed = TRUE)
  expect_false(grepl("efecto de diseño [0-9]", calc_nivel))
  expect_false(grepl("margen de error [0-9]", calc_nivel))
})

test_that("un peso en 0 baja los casos en 1 en los KPIs, el Word y la hoja XLSX; filas no cambian", {
  sid <- .ftc_abrir("acnur_acg")
  original <- .tablero_fuente
  casos_ficha <- function() estudio_ficha_tecnica(sid)$piezas$casos$valor
  kpi_casos <- function() {
    k <- .analitica_ficha_info(sid, .analitica_get_config(sid))$kpis
    as.integer(gsub(",", "", k[[match("Casos", vapply(k, `[[`, "", "label"))]]$value))
  }
  fila_casos <- function(cfg, data) {
    rows <- .ficha_tecnica_rows(data = data, cfg = cfg)
    as.integer(gsub(",", "", sub("^Base de análisis del entregable: ([0-9,]+) casos.*$", "\\1",
                                  rows$Detalle[rows$Campo == "Tamaño de la muestra"])))
  }
  data <- .tablero_fuente(sid)$data
  antes <- list(ficha = casos_ficha(), kpi = kpi_casos(), fila = fila_casos(.ftc_cfg_export(sid), data))
  expect_identical(antes$kpi, antes$ficha)
  expect_identical(antes$fila, antes$ficha)

  local_mocked_bindings(.tablero_fuente = function(sid, base_datos = NULL, preparadas = NULL) {
    x <- original(sid, base_datos, preparadas)
    x$data$peso <- 1
    x$data$peso[1] <- 0
    x
  })
  expect_identical(casos_ficha(), antes$ficha - 1L)
  expect_identical(kpi_casos(), antes$ficha - 1L)
  expect_identical(fila_casos(.ftc_cfg_export(sid), data), antes$ficha - 1L)
  expect_identical(estudio_ficha_tecnica(sid)$piezas$filas$valor, nrow(data))

  # Hoja XLSX embebida en un libro de tablas (sin sesión): la misma regla sobre la base escrita.
  d0 <- data
  d0$peso <- 1
  d0$peso[1] <- 0
  expect_identical(fila_casos(list(), d0), nrow(d0) - 1L)
})

test_that("lámina de ficha del PPT: la fila Ponderación lleva el n efectivo de la pieza `ponderacion`", {
  # Las demás filas de la lámina las escribe el analista; la única cifra del motor
  # es el n efectivo, y sale del mismo estado de ponderación que la pieza.
  sid <- .ftc_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  data <- fuente$data
  attr(data, "ponderacion_estado") <- list(status = "aplicada", modo = "calibracion", n = nrow(data), n_eff = 911.2, deff = nrow(data) / 911.2)
  f <- estudio_ficha_tecnica(sid, fuente$base, data)
  tabla <- data.frame(Criterio = "Universo", Detalle = "Texto del analista", stringsAsFactors = FALSE)
  lam <- .lam_ficha_con_ponderacion(tabla, list(default = data))
  fila <- lam$Detalle[lam$Criterio == "Ponderación"]
  expect_identical(fila, sprintf("Resultados ponderados (n efectivo = %s)",
                                 format(round(f$piezas$ponderacion$valor$n_efectivo), big.mark = ",", trim = TRUE)))
  expect_identical(lam$Detalle[[1]], "Texto del analista")
})

test_that("con un .pulso externo como contexto, las piezas son las de ese contexto y no las de la sesión", {
  sid <- .ftc_abrir("acnur_acg")
  cfg <- .analitica_get_config(sid)
  cfg$ficha_tecnica$hojas_ruta_pulso_path <- "/no/existe.pulso"
  expect_false(.ficha_consumidor_contexto_propio(cfg$ficha_tecnica))
  expect_null(.ficha_consumidor_cfg_export(sid, cfg)$ficha_tecnica$estudio_ficha)
  expect_true(.ficha_consumidor_contexto_propio(list(hojas_ruta_context = list(a = 1))))
})

test_that("un margen se escribe con un decimal y en puntos porcentuales, sin confundirse con el del diseño", {
  expect_identical(.ficha_tecnica_fmt_margen(0.0454), "±4.5 puntos porcentuales")
  expect_identical(.ficha_tecnica_fmt_margen(0.05, corto = TRUE), "±5.0 pp")
  expect_identical(.ficha_tecnica_fmt_margen(0.05, media = TRUE), "±5.0 % de la media")
  expect_identical(.ficha_tecnica_fmt_margen(NA), "")
})
