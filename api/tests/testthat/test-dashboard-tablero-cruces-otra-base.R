# Un cruce en una base que no es la activa de Analítica se calcula con la configuración de ESA base
# (dashboard_tablero_cruces_otra_base.R, enmienda del ADR 0151 del 2026-12-19). Antes fallaba con
# E_TABLERO_BASE (`cruce_fuera_de_la_activa`) y un estudio multiactor solo podía mostrar una barra que junta
# a todos los públicos de una base.

source("setup-load-all.R")

.tco_abrir <- function(slug, envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tco_celdas <- function(r) {
  vapply(r$celdas, function(c) paste(c$codigo, c$segmento_codigo, format(c$valor %||% NA, digits = 12), c$estado), "")
}

.tco_comparar <- function(sid, q, minimo = list(suprimir = 1L, insuficiente = 1L)) {
  f <- .tablero_fuente(sid, "docentes", preparadas = .tablero_fuentes_preparadas(sid))
  expect_true(.tablero_cruce_en_otra_base(f))
  fuera <- .tablero_resolver_consulta(f, q, minimo = minimo)
  activa <- estudio_active_base(sid)
  estudio_active_base_set(sid, "docentes")
  .tablero_cache_invalidar(sid)
  f2 <- .tablero_fuente(sid, "docentes", preparadas = .tablero_fuentes_preparadas(sid))
  expect_false(.tablero_cruce_en_otra_base(f2))
  dentro <- .tablero_resolver_consulta(f2, q, minimo = minimo)
  estudio_active_base_set(sid, activa)
  .tablero_cache_invalidar(sid)
  list(fuera = fuera, dentro = dentro)
}

test_that("un cruce de otra base es el mismo que con esa base activa en Analítica (acrconta_mazo)", {
  sid <- .tco_abrir("acrconta_mazo")
  expect_identical(estudio_active_base(sid), "estudiantes")
  expect_true(.analitica_config_es_por_base(sid))
  r <- .tco_comparar(sid, list(medida = "frecuencia", variables = list("p14_1"), cruce = "Catdoc"))
  segmentos <- unique(vapply(r$fuera$celdas, function(c) c$segmento_codigo %||% "", ""))
  expect_gte(length(segmentos), 2L)
  expect_identical(r$fuera$base, r$dentro$base)
  expect_identical(.tco_celdas(r$fuera), .tco_celdas(r$dentro))
  expect_identical(vapply(r$fuera$avisos, `[[`, "", "codigo"), vapply(r$dentro$avisos, `[[`, "", "codigo"))
  expect_true("sin_configuracion_de_cruces" %in% vapply(r$fuera$avisos, `[[`, "", "codigo"))
})

test_that("con variables de cruce configuradas en esa base, sus exclusiones también aplican fuera de la activa (acrconta_mazo)", {
  sid <- .tco_abrir("acrconta_mazo")
  f <- .tablero_fuente(sid, "docentes", preparadas = .tablero_fuentes_preparadas(sid))
  valores <- sort(unique(stats::na.omit(as.character(f$data$Catdoc))))
  expect_gte(length(valores), 2L)
  q <- list(medida = "frecuencia", variables = list("p14_1"), cruce = "Catdoc")
  sin_exclusion <- .tablero_resolver_consulta(f, q, minimo = list(suprimir = 1L, insuficiente = 1L))$base
  s <- session_get(sid)
  s$analitica_config_por_base$docentes$cruces$cruces_vars <- list(list(name = "Catdoc", excluidas = list(valores[[1]])))
  .session_env[[sid]] <- s
  .tablero_cache_invalidar(sid)
  r <- .tco_comparar(sid, q)
  # La exclusión quita esas filas de la base del cruce, igual que en la activa.
  expect_lt(r$fuera$base, sin_exclusion)
  expect_identical(r$fuera$base, r$dentro$base)
  expect_identical(.tco_celdas(r$fuera), .tco_celdas(r$dentro))
  expect_false("sin_configuracion_de_cruces" %in% vapply(r$fuera$avisos, `[[`, "", "codigo"))
})

test_that("las bases con cruce son todas menos una hija de repeats que no es la activa (acnur_pdm)", {
  sid <- .tco_abrir("acnur_pdm")
  info <- .tablero_bases_info(sid)
  hijas <- info$nombres[!is.na(info$madre)]
  testthat::skip_if(!length(hijas), "acnur_pdm sin hijas de repeats")
  con <- .tablero_bases_con_cruce(sid, info$activa)
  if (.analitica_config_es_por_base(sid)) {
    expect_false(any(setdiff(hijas, info$activa) %in% con))
  } else {
    expect_setequal(con, info$nombres)
  }
  expect_true(all(setdiff(info$nombres, hijas) %in% con))
})
