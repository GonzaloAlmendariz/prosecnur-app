# Ficha técnica única del estudio (estudio_ficha_tecnica.R), fase 1 de 2.
#
# Lo que fija este archivo: la ficha sale de una sola función; el tablero la
# envuelve (mismas cifras); lo deducido se publica con `declarado = FALSE`; nunca
# se publica un 0 como muestra programada; los dos márgenes y los dos efectos
# de diseño llevan nombre propio; el margen logrado sigue su fórmula. Los
# valores esperados se leen de las fuentes del proyecto, no se copian del
# estudio.

source("setup-load-all.R")

.ftp_abrir <- function(slug, envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.ftp_faltan <- function(ficha) vapply(ficha$faltan, `[[`, "", "pieza")

test_that("los casos del tablero son los de la función; filas es solo nrow (acnur_acg y acrconta)", {
  for (slug in c("acnur_acg", "acrconta")) {
    sid <- .ftp_abrir(slug)
    fuente <- .tablero_fuente(sid)
    f <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
    expect_identical(names(f), c("piezas", "faltan"))
    expect_identical(f$piezas$casos$valor, .frecuencias_base_con_peso(fuente$data), label = slug)
    expect_identical(f$piezas$casos$fuente, "dato")
    expect_identical(f$piezas$filas$valor, nrow(fuente$data))
    expect_identical(.tablero_ficha_datos(fuente)$casos, f$piezas$casos$valor, label = slug)
    # Sin data, la función prepara la misma base que el tablero.
    expect_identical(estudio_ficha_tecnica(sid)$piezas$casos$valor, f$piezas$casos$valor)
    # Toda pieza trae sus cuatro campos.
    for (k in names(f$piezas)) {
      expect_true(all(c("valor", "fuente", "declarado", "definicion") %in% names(f$piezas[[k]])), label = k)
      expect_true(f$piezas[[k]]$fuente %in% ESTUDIO_FICHA_FUENTES, label = k)
    }
  }
})

test_that("con un peso en 0, casos baja en 1 y filas no (acnur_acg)", {
  sid <- .ftp_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  data <- fuente$data
  data$peso <- 1
  antes <- estudio_ficha_tecnica(sid, fuente$base, data)
  data$peso[1] <- 0
  despues <- estudio_ficha_tecnica(sid, fuente$base, data)
  expect_identical(despues$piezas$casos$valor, antes$piezas$casos$valor - 1L)
  expect_identical(despues$piezas$filas$valor, antes$piezas$filas$valor)
})

test_that("n_programado sale de Hojas de ruta; sin ella, Cálculo con 0 no publica un 0 (acnur_acg)", {
  sid <- .ftp_abrir("acnur_acg")
  s <- session_get(sid)
  hr <- .ficha_tecnica_hojas_ruta_summary(list(hojas_ruta_config = s$hojas_ruta_config,
                                               hojas_ruta_workspace_outputs = s$hojas_ruta_workspace_outputs))
  calc <- .ficha_tecnica_calc_muestra_summary(list(calc_muestra_estudio = s$calc_muestra_estudio))
  expect_gt(hr$total_interviews, 0)
  expect_identical(calc$total_n_objetivo, 0)
  f <- estudio_ficha_tecnica(sid)
  expect_identical(f$piezas$n_programado$valor, as.integer(hr$total_interviews))
  expect_identical(f$piezas$n_programado$fuente, "hojas_ruta")
  expect_true(f$piezas$n_programado$declarado)
  # La precisión prevista de Hojas de ruta no es un margen: lleva su n programado.
  expect_equal(f$piezas$precision_prevista$valor$valor, hr$margin_total_estimated)
  expect_identical(f$piezas$precision_prevista$valor$n_programado, as.integer(hr$total_interviews))

  session_set(sid, "hojas_ruta_workspace_outputs", NULL)
  sin_hr <- estudio_ficha_tecnica(sid)
  expect_null(sin_hr$piezas$n_programado)
  expect_true("n_programado" %in% .ftp_faltan(sin_hr))
  expect_null(.tablero_ficha_datos(.tablero_fuente(sid))$n_programado)
})

test_that("tipo deducido con declarado = FALSE; el declarado manda (acnur_acg territorial, acrconta acreditación)", {
  esperados <- c(acnur_acg = "territorial", acrconta = "acreditacion")
  for (slug in names(esperados)) {
    sid <- .ftp_abrir(slug)
    expect_null(.planner_leer(session_get(sid))$secciones$perfiles)
    f <- estudio_ficha_tecnica(sid)
    expect_identical(f$piezas$tipo$valor, esperados[[slug]], label = slug)
    expect_false(f$piezas$tipo$declarado)
    t <- .tablero_ficha_datos(.tablero_fuente(sid))
    expect_identical(t$tipo, esperados[[slug]])
    expect_true("tipo" %in% unlist(t$deducidos))
    expect_false("tipo" %in% unlist(t$faltan))
  }
  sid <- .ftp_abrir("acnur_acg")
  .planner_declarar(sid, "perfiles", list(list(tipo = "aulas")), .planner_leer(session_get(sid))$revision)
  f <- estudio_ficha_tecnica(sid)
  expect_identical(f$piezas$tipo$valor, "aulas")
  expect_true(f$piezas$tipo$declarado)
  expect_identical(f$piezas$tipo$fuente, "ficha_estudio")
})

test_that("campo deducido de la fecha de Monitoreo sobre los casos que cuentan; ilegible queda en faltan", {
  sid <- .ftp_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  dv <- session_get(sid)$monitoreo_config$date_var
  expect_true(dv %in% names(fuente$data))
  fechas <- substr(as.character(fuente$data[[dv]][.peso_vec(fuente$data) > 0]), 1, 10)
  f <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  expect_identical(f$piezas$campo$valor, list(inicio = min(fechas), fin = max(fechas)))
  expect_identical(f$piezas$campo$fuente, "monitoreo")
  expect_false(f$piezas$campo$declarado)
  # Solo los casos que cuentan: sin el caso de la fecha mínima, el inicio cambia.
  data <- fuente$data
  data$peso <- ifelse(substr(as.character(data[[dv]]), 1, 10) == min(fechas), 0, 1)
  expect_gt(estudio_ficha_tecnica(sid, fuente$base, data)$piezas$campo$valor$inicio, min(fechas))
  # Una fecha que no se lee: no se publica un rango recortado.
  data <- fuente$data
  data[[dv]] <- as.character(data[[dv]])
  data[[dv]][which(.peso_vec(data) > 0)[1]] <- "fecha rota"
  g <- estudio_ficha_tecnica(sid, fuente$base, data)
  expect_null(g$piezas$campo)
  expect_match(Filter(function(x) identical(x$pieza, "campo"), g$faltan)[[1]]$motivo, "no se pudo leer como fecha en 1 de")
  # La declarada manda.
  .planner_declarar(sid, "ventana", list(inicio = "2026-03-02", fin = "2026-03-21"), .planner_leer(session_get(sid))$revision)
  d <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  expect_identical(d$piezas$campo$valor, list(inicio = "2026-03-02", fin = "2026-03-21"))
  expect_true(d$piezas$campo$declarado)

})

test_that("campo de una fecha de SurveyMonkey (mes/día/año con hora y AM/PM) en acrconta", {
  sid <- .ftp_abrir("acrconta")
  fuente <- .tablero_fuente(sid)
  dv <- session_get(sid)$monitoreo_config$date_var
  x <- as.character(fuente$data[[dv]][.peso_vec(fuente$data) > 0])
  # Esperado leído de la base: AAAA-MM-DD armado de cada texto mes/día/año.
  partes <- regmatches(x, regexec("^(\\d{2})/(\\d{2})/(\\d{4})", x))
  iso <- vapply(partes, function(p) sprintf("%s-%s-%s", p[[4]], p[[2]], p[[3]]), "")
  expect_length(iso, .frecuencias_base_con_peso(fuente$data))
  f <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  expect_identical(f$piezas$campo$valor, list(inicio = min(iso), fin = max(iso)))
  expect_identical(f$piezas$campo$fuente, "monitoreo")
  expect_false(f$piezas$campo$declarado)
  expect_false("campo" %in% .ftp_faltan(f))
  t <- .tablero_ficha_datos(fuente)
  expect_identical(t$campo, f$piezas$campo$valor)
  expect_true("campo" %in% unlist(t$deducidos))
})

test_that("lector de fechas con barras: la columna decide el orden; si admite las dos lecturas, no se adivina", {
  leer <- .estudio_ficha_leer_fechas
  # mes/día/año: un 26 en la segunda posición lo decide.
  a <- leer(c("05/26/2026 08:57:58 PM", "06/02/2026 07:37:00 AM", "2026-06-10T10:00:00Z"))
  expect_identical(format(a$fechas, "%Y-%m-%d"), c("2026-05-26", "2026-06-02", "2026-06-10"))
  expect_identical(a$orden, "mes/día/año")
  # día/mes/año: un 26 en la primera posición lo decide.
  b <- leer(c("26/05/2026", "02/06/2026 14:05"))
  expect_identical(format(b$fechas, "%Y-%m-%d"), c("2026-05-26", "2026-06-02"))
  expect_identical(b$orden, "día/mes/año")
  # Las dos lecturas valen y dan fechas distintas: ambigua, sin fechas.
  c1 <- leer(c("05/06/2026", "07/08/2026 10:00:00 AM"))
  expect_true(c1$ambigua)
  expect_true(all(is.na(c1$fechas)))
  # Día y mes iguales en todos: las dos lecturas coinciden y no hay ambigüedad.
  d <- leer(c("05/05/2026", "07/07/2026"))
  expect_false(d$ambigua)
  expect_identical(format(d$fechas, "%Y-%m-%d"), c("2026-05-05", "2026-07-07"))
  # Una columna que mezcla los dos órdenes no se lee: ninguna lectura vale para todas.
  e <- leer(c("26/05/2026", "05/27/2026"))
  expect_false(e$ambigua)
  expect_true(all(is.na(e$fechas)))
  # Fecha imposible y texto que no es fecha.
  expect_true(is.na(leer("02/30/2026")$fechas))
  expect_true(is.na(leer("mañana")$fechas))

  # En la ficha: una columna ambigua queda en faltan con su causa.
  sid <- .ftp_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  dv <- session_get(sid)$monitoreo_config$date_var
  data <- fuente$data
  data[[dv]] <- rep_len(c("05/06/2026", "07/08/2026"), nrow(data))
  f <- estudio_ficha_tecnica(sid, fuente$base, data)
  expect_null(f$piezas$campo)
  expect_match(Filter(function(x) identical(x$pieza, "campo"), f$faltan)[[1]]$motivo, "las dos lecturas")
})

test_that("margen logrado con su fórmula, con y sin población finita; sin z queda en faltan", {
  sid <- .ftp_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  calc <- .ficha_tecnica_calc_muestra_summary(list(calc_muestra_estudio = session_get(sid)$calc_muestra_estudio))
  z <- as.numeric(calc$z)
  expect_length(z, 1L)
  # Sin Hojas de ruta no hay población del marco: universo sin número, sin corrección.
  session_set(sid, "hojas_ruta_workspace_outputs", NULL)
  f <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  n <- f$piezas$casos$valor
  # D5 (2026-12-19): acnur_acg es por conglomerados; el margen lleva el efecto de diseño que supuso Cálculo de muestra.
  dz <- f$piezas$margen_logrado$valor$deff_diseno
  expect_true(is.numeric(dz) && dz >= 1)
  expect_equal(f$piezas$margen_logrado$valor$valor, z * sqrt(0.25 * dz / n), tolerance = 1e-9)
  expect_equal(f$piezas$margen_logrado$valor$n_efectivo, as.numeric(n) / dz)
  expect_null(f$piezas$margen_logrado$valor$poblacion)
  expect_equal(f$piezas$confianza$valor$z, z)

  # Con universo declarado (número conocido), corrección por población finita.
  session_set(sid, "calc_muestra_representatividad",
              list(schema = "representatividad_v1",
                   universo = list(nivel = "distrito", etiqueta = "Distrito A", poblacion = 15000, inferido = FALSE)))
  g <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  N <- 15000
  expect_equal(g$piezas$margen_logrado$valor$valor,
               calc_e_desde_n_muestra(n = n, N = N, p = 0.5, z = z, deff = dz), tolerance = 1e-9)

  # Con pesos: n efectivo de Kish de la ponderación.
  data <- fuente$data
  attr(data, "ponderacion_estado") <- list(status = "aplicada", modo = "raking", n_eff = 911.2, deff = n / 911.2)
  h <- estudio_ficha_tecnica(sid, fuente$base, data)
  expect_equal(h$piezas$margen_logrado$valor$valor,
               calc_e_desde_n_muestra(n = n, N = N, p = 0.5, z = z, deff = dz * n / 911.2), tolerance = 1e-9)

  # acrconta: sin Cálculo ni Hojas de ruta no hay z; no se inventa un 1.96.
  sid2 <- .ftp_abrir("acrconta")
  f2 <- estudio_ficha_tecnica(sid2)
  expect_null(f2$piezas$margen_logrado)
  expect_null(f2$piezas$confianza)
  expect_true(all(c("margen_logrado", "confianza") %in% .ftp_faltan(f2)))
})

test_that("margen de diseño por componente; efecto de diseño de los pesos y del cálculo con nombres distintos (acnur_acg)", {
  sid <- .ftp_abrir("acnur_acg")
  calc <- .ficha_tecnica_calc_muestra_summary(list(calc_muestra_estudio = session_get(sid)$calc_muestra_estudio))
  f <- estudio_ficha_tecnica(sid)
  md <- f$piezas$margen_diseno$valor
  expect_length(md, length(calc$components))
  expect_identical(vapply(md, `[[`, "", "componente"),
                   vapply(seq_along(calc$components), function(i) .ficha_tecnica_calc_component_label(calc$components[[i]], i), ""))
  expect_equal(vapply(md, `[[`, 0, "valor"), as.numeric(calc$e))
  expect_identical(f$piezas$margen_diseno$fuente, "calculo")
  expect_equal(vapply(f$piezas$deff_diseno$valor, `[[`, 0, "valor"), as.numeric(calc$deff))
  # Sin ponderación aplicada no hay efecto de diseño de los pesos, y se dice.
  expect_null(f$piezas$deff_pesos)
  expect_true("deff_pesos" %in% .ftp_faltan(f))
  expect_false("deff" %in% names(f$piezas))

  fuente <- .tablero_fuente(sid)
  data <- fuente$data
  attr(data, "ponderacion_estado") <- list(status = "aplicada", modo = "raking", n_eff = 1200, deff = 1.069)
  g <- estudio_ficha_tecnica(sid, fuente$base, data)
  expect_equal(g$piezas$deff_pesos$valor, 1.069)
  expect_identical(g$piezas$ponderacion$valor$deff_pesos, 1.069)
  expect_false(identical(g$piezas$deff_pesos$definicion, g$piezas$deff_diseno$definicion))
  # En el tablero: margen de diseño, confianza y n programado viajan; el deff de los pesos sigue en ponderacion.
  t <- .tablero_ficha_datos(fuente)
  expect_identical(vapply(t$margen_diseno, `[[`, "", "componente"), vapply(md, `[[`, "", "componente"))
  expect_equal(t$confianza, round(2 * stats::pnorm(as.numeric(calc$z)) - 1, 4))
  expect_equal(t$margen_logrado, f$piezas$margen_logrado$valor$valor)
})

test_that("universo: el marco de Cálculo solo si es un número único mayor que 0; si no, faltan con su causa", {
  sid <- .ftp_abrir("acnur_acg")
  # Sin Hojas de ruta (la última fuente), ni Cálculo ni Analítica dan el universo.
  session_set(sid, "hojas_ruta_workspace_outputs", NULL)
  f <- estudio_ficha_tecnica(sid)
  expect_null(f$piezas$universo)
  expect_true("universo" %in% .ftp_faltan(f))
  # Un marco único en Cálculo se publica como deducido.
  est <- session_get(sid)$calc_muestra_estudio
  est$componentes <- lapply(est$componentes, function(c) { c$marco$marco_validado <- 4200L; c })
  session_set(sid, "calc_muestra_estudio", est)
  g <- estudio_ficha_tecnica(sid)
  expect_identical(g$piezas$universo$valor$poblacion, 4200L)
  expect_identical(g$piezas$universo$fuente, "calculo")
  expect_false(g$piezas$universo$declarado)
  # Marcos distintos por componente: no se suman ni se elige uno.
  est$componentes[[2]]$marco$marco_validado <- 900L
  session_set(sid, "calc_muestra_estudio", est)
  h <- estudio_ficha_tecnica(sid)
  expect_null(h$piezas$universo)
  expect_match(Filter(function(x) identical(x$pieza, "universo"), h$faltan)[[1]]$motivo, "marcos distintos")
})

test_that("universo desde la población del marco de Hojas de ruta, como última fuente (acnur_acg)", {
  sid <- .ftp_abrir("acnur_acg")
  s <- session_get(sid)
  hr <- .ficha_tecnica_hojas_ruta_summary(list(hojas_ruta_config = s$hojas_ruta_config,
                                               hojas_ruta_workspace_outputs = s$hojas_ruta_workspace_outputs))
  pob <- as.integer(hr$frame_poblacion)
  expect_length(pob, 1L)
  expect_gt(pob, 0L)
  fuente <- .tablero_fuente(sid)
  f <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  expect_identical(f$piezas$universo$valor, list(nivel = NULL, etiqueta = "Población del marco", poblacion = pob))
  expect_identical(f$piezas$universo$fuente, "hojas_ruta")
  expect_false(f$piezas$universo$declarado)
  expect_false("universo" %in% .ftp_faltan(f))
  # El margen logrado usa la corrección por población finita con esa población.
  n <- f$piezas$casos$valor
  z <- f$piezas$confianza$valor$z
  dz <- f$piezas$margen_logrado$valor$deff_diseno   # D5: con el efecto de diseño de Cálculo de muestra
  expect_equal(f$piezas$margen_logrado$valor$valor,
               calc_e_desde_n_muestra(n = n, N = pob, p = 0.5, z = z, deff = dz), tolerance = 1e-12)
  expect_identical(f$piezas$margen_logrado$valor$poblacion, as.numeric(pob))
  t <- .tablero_ficha_datos(fuente)
  expect_identical(t$universo, list(nivel = NULL, etiqueta = "Población del marco", poblacion = pob))
  expect_true("universo" %in% unlist(t$deducidos))

  # Antes que Hojas de ruta van el texto de Analítica y el marco de Cálculo.
  local({
    original <- .analitica_get_config
    local_mocked_bindings(.analitica_get_config = function(sid) {
      cfg <- original(sid)
      cfg$ficha_tecnica$universo_estudio <- "Residentes de Lima"
      cfg
    })
    expect_identical(estudio_ficha_tecnica(sid, fuente$base, fuente$data)$piezas$universo$fuente, "analitica")
  })
  est <- s$calc_muestra_estudio
  est$componentes <- lapply(est$componentes, function(c) { c$marco$marco_validado <- 4200L; c })
  session_set(sid, "calc_muestra_estudio", est)
  expect_identical(estudio_ficha_tecnica(sid, fuente$base, fuente$data)$piezas$universo$fuente, "calculo")
  session_set(sid, "calc_muestra_estudio", s$calc_muestra_estudio)

  # Solo un número único mayor que 0.
  out <- s$hojas_ruta_workspace_outputs
  out$sample$frame_meta$poblacion <- 0L
  session_set(sid, "hojas_ruta_workspace_outputs", out)
  g <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  expect_null(g$piezas$universo)
  expect_true("universo" %in% .ftp_faltan(g))
  out$sample$frame_meta$poblacion <- c(100L, 200L)
  session_set(sid, "hojas_ruta_workspace_outputs", out)
  h <- estudio_ficha_tecnica(sid, fuente$base, fuente$data)
  expect_null(h$piezas$universo)
  expect_match(Filter(function(x) identical(x$pieza, "universo"), h$faltan)[[1]]$motivo, "Hojas de ruta")
})

test_that("fase 2: los KPIs de la ficha de Analítica son las piezas de la función (acnur_acg y acrconta)", {
  # Antes de la fase 2, Analítica publicaba "Muestra calculada = 0" en acnur_acg
  # (suma de `n_objetivo` vacíos de Cálculo) y rotulaba "Margen estimado" la
  # precisión de Hojas de ruta.
  pct <- function(v) as.numeric(sub("%", "", v, fixed = TRUE)) / 100
  for (slug in c("acnur_acg", "acrconta")) {
    sid <- .ftp_abrir(slug)
    kpis <- .analitica_ficha_info(sid, .analitica_get_config(sid))$kpis
    etiquetas <- vapply(kpis, `[[`, "", "label")
    valor <- function(label) kpis[[match(label, etiquetas)]]$value
    f <- estudio_ficha_tecnica(sid)
    p <- f$piezas
    expect_false(any(c("Muestra calculada", "Margen estimado") %in% etiquetas), label = slug)
    expect_false(any(vapply(kpis, function(k) k$value %in% c("0", "0.0%"), logical(1))), label = slug)
    expect_identical(as.integer(gsub(",", "", valor("Casos"))), p$casos$valor, label = slug)
    if (!is.null(p$n_programado)) {
      expect_identical(as.integer(gsub(",", "", valor("Encuestas programadas"))), p$n_programado$valor)
    } else {
      expect_false(any(c("Encuestas programadas", "Muestra objetivo") %in% etiquetas))
    }
    if (!is.null(p$precision_prevista)) {
      lab <- sprintf("Precisión prevista con %s encuestas programadas",
                     format(p$precision_prevista$valor$n_programado, big.mark = ","))
      expect_true(lab %in% etiquetas)
      expect_equal(pct(valor(lab)), p$precision_prevista$valor$valor, tolerance = 0.0005 / p$precision_prevista$valor$valor)
    }
    md <- p$margen_diseno$valor %||% list()
    for (m in md) {
      lab <- if (length(md) == 1L) "Margen de diseño" else sprintf("Margen de diseño, %s", m$componente)
      expect_equal(pct(valor(lab)), m$valor, tolerance = 1e-9)
    }
    if (!is.null(p$margen_logrado)) {
      expect_equal(pct(valor("Margen con la muestra lograda")), round(p$margen_logrado$valor$valor, 3), tolerance = 1e-9)
    } else {
      expect_false("Margen con la muestra lograda" %in% etiquetas)
    }
    # Las cifras salen de la ficha única: la misma lista con la ficha pasada a mano.
    cfg <- .analitica_ficha_suggestions_cfg(.analitica_ficha_contextual_cfg(sid, .analitica_get_config(sid), include_panel = FALSE))
    expect_identical(.analitica_ficha_kpis(cfg, f), kpis, label = slug)
  }
})
