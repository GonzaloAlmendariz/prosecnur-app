# Proyecto de referencia sintético territorial por cuotas (checklist de zonas, Z13; ADR 0147).
#
# Abre el .pulso versionado, corre el motor por las mismas funciones que usan los routers (envío canónico,
# unidades de Material, tablero de cuotas declaradas y avance general con filtro de edad) y compara con el
# oráculo del manifiesto, que el generador calcula contando sobre la tabla de casos sin llamar al motor.
#
# A diferencia de los fixtures anonimizados, éste se genera desde el repo: si falta, el test falla (no se salta).

.tcr_slug <- "territorial_cuotas"

.tcr_manifest <- function() {
  path <- reference_project_path(.tcr_slug)
  expect_true(file.exists(path), info = sprintf("falta el fixture %s: corre api/scripts/reference_project_territorial_cuotas.R", path))
  testthat::skip_if_not(file.exists(path))
  jsonlite::fromJSON(file.path(dirname(path), "reference-project.json"), simplifyVector = FALSE)
}

# Abre el fixture en una sesión nueva y la cierra al salir del test.
.tcr_abrir <- function(env = parent.frame()) {
  copia <- withr::local_tempfile(fileext = ".pulso", .local_envir = env)
  file.copy(reference_project_path(.tcr_slug), copia)
  Sys.chmod(copia, mode = "0644")
  ld <- suppressMessages(load_pulso(copia))
  withr::defer(session_delete(ld$session_id), envir = env)
  ld$session_id
}

# El reporte territorial del avance tal como lo arma el router (`.monitoreo_territorial_context` + motor).
.tcr_reporte <- function(sid, report_scope = "advance_summary") {
  s <- session_get(sid)
  data <- s$monitoreo_snapshot$data
  cfg <- monitoreo_normalize_config(s$monitoreo_config, data)
  data <- .monitoreo_territorial_filter_data_for_phase(data, cfg, phase = "field")
  context <- .monitoreo_territorial_context(sid, cfg, phase = "field")
  monitoreo_territorial_reportes(data, cfg, context, report_scope = report_scope)
}

.tcr_celda <- function(celda) paste(sprintf("%s=%s", names(celda), unlist(celda)), collapse = ",")

test_that("el catálogo registra el sintético con su generador y el manifiesto declara su oráculo", {
  meta <- .reference_project_meta(.tcr_slug)
  expect_true(isTRUE(meta$sintetico))
  expect_true(file.exists(testthat::test_path("..", "..", "..", meta$generador)))
  m <- .tcr_manifest()
  expect_true(isTRUE(m$sintetico))
  expect_false(isTRUE(m$anonimizado))
  expect_true(all(c("hojas_ruta", "monitoreo") %in% unlist(m$modulos_cubiertos)))
  expect_identical(m$oraculo$fuera_del_filtro$n, 10L)
})

test_that("el .pulso pide la capacidad de dimensiones declaradas y la Ficha da el modo cuotas", {
  .tcr_manifest()
  stage <- withr::local_tempdir()
  zip::unzip(reference_project_path(.tcr_slug), files = "manifest.json", exdir = stage)
  man <- jsonlite::fromJSON(file.path(stage, "manifest.json"), simplifyVector = FALSE)
  expect_identical(unlist(man$requiere$hojas_ruta_cuotas_dimensiones), "hojas_ruta_cuotas_dimensiones/v1")
  sid <- .tcr_abrir()
  perfiles <- .planner_leer(session_get(sid))$secciones$perfiles$valor
  expect_identical(perfiles[[1]]$tipo, "territorial")
  expect_identical(perfiles[[1]]$diseno, "cuotas")
})

test_that("envío canónico: 3 zonas de Lima con 4 celdas de 50, la sede Cusco con 38 y 12 por celda, 100 fichas y huella vigente", {
  m <- .tcr_manifest()
  sid <- .tcr_abrir()
  s <- session_get(sid)
  meta <- hojas_ruta_envio_meta(s$hojas_ruta_runs$field)
  expect_identical(meta$kind, "cuotas")
  expect_false(meta$desactualizado)
  expect_identical(meta$n_entrevistas, m$oraculo$envio$n_entrevistas)
  canon <- hojas_ruta_cuotas_canonicas(.mcamp_territorial_envio(s, "field"))
  expect_true(canon$declarado)
  # Por identificador, no por posición: el lector ordena las unidades por su código.
  unidades <- stats::setNames(canon$unidades, vapply(canon$unidades, function(u) u$id, ""))
  expect_setequal(names(unidades), c("150128", "150133", "150110", "cusco"))
  for (id in c("150128", "150133", "150110")) {
    expect_identical(vapply(unidades[[id]]$cuotas, function(q) as.integer(q$n), 0L), rep(50L, 4L), info = id)
  }
  cusco <- unidades[["cusco"]]
  expect_identical(cusco$tipo, "sede")
  ns <- vapply(cusco$cuotas, function(q) as.integer(q$n), 0L)
  lugar <- vapply(cusco$cuotas, function(q) q$celda$lugar_nacimiento, "")
  expect_identical(unname(ns[lugar == "urbano"]), rep(38L, 4L))
  expect_identical(unname(ns[lugar == "periurbano"]), rep(12L, 4L))
  expect_length(canon$fichas, m$oraculo$envio$fichas)
  destinos <- table(vapply(canon$fichas, function(f) as.character(f$zona_o_area), ""))
  expect_identical(as.integer(destinos[c("150128", "150133", "150110", "080101", "080104", "080105", "080108", "periurbano")]),
                   c(25L, 25L, 25L, 5L, 5L, 5L, 4L, 6L))
  expect_identical(canon$filtro_edad, list(min = 18L, max = 25L))
})

test_that("Material: 100 fichas como unidades, 96 con encuestador y 4 sin él, sobre el envío vigente", {
  m <- .tcr_manifest()
  sid <- .tcr_abrir()
  g <- .mta_guardada(session_get(sid))
  r <- collection_territorial_unidades(sid, g$campaign_id)
  expect_false(r$stale)
  expect_identical(r$unit_type, "territorial_ficha")
  expect_length(r$units, m$oraculo$material$fichas)
  expect_length(g$asignacion, m$oraculo$material$asignadas)
  sin <- setdiff(vapply(r$units, function(u) u$unit_id, ""), vapply(g$asignacion, function(a) a$id_manzana, ""))
  expect_length(sin, m$oraculo$material$sin_encuestador)
  peri <- Filter(function(u) identical(u$zona_o_area, "periurbano"), r$units)[[1]]
  expect_identical(peri$tope_por_punto, 10L)
  expect_length(peri$area_asignada, 6L)
})

test_that("tablero de cuotas declaradas: efectivas por unidad y celda, fichas, topes y avisos iguales al oráculo", {
  m <- .tcr_manifest()
  o <- m$oraculo
  sid <- .tcr_abrir()
  cu <- .tcr_reporte(sid)$cuotas
  expect_identical(cu$schema, "monitoreo_territorial_cuotas_v2")
  por_id <- stats::setNames(cu$unidades, vapply(cu$unidades, function(u) u$id, ""))
  for (esperada in o$unidades) {
    u <- por_id[[esperada$id]]
    expect_identical(u$meta, esperada$meta, info = esperada$id)
    expect_identical(u$efectivas, esperada$efectivas, info = esperada$id)
    expect_identical(u$sin_celda, esperada$sin_celda, info = esperada$id)
    # Z23 f: lo que falta por unidad (celdas sin compensar) y las sin edad de la unidad.
    expect_identical(u$falta, esperada$falta, info = esperada$id)
    expect_identical(u$sin_edad, esperada$sin_edad, info = esperada$id)
    celdas <- stats::setNames(u$celdas, vapply(u$celdas, function(c) .tcr_celda(c$celda), ""))
    for (ce in esperada$celdas) {
      expect_identical(celdas[[ce$celda]]$efectivas, ce$efectivas, info = paste(esperada$id, ce$celda))
      expect_identical(celdas[[ce$celda]]$falta, ce$falta, info = paste(esperada$id, ce$celda))
    }
  }
  expect_identical(cu$total$meta, o$total$meta)
  expect_identical(cu$total$efectivas, o$total$efectivas)
  expect_identical(cu$sin_zona, o$sin_zona)
  expect_identical(cu$sin_celda, o$sin_celda)
  expect_identical(lapply(cu$sin_celda_por_dimension, as.integer), o$sin_celda_por_dimension)
  expect_identical(cu$fuera_del_filtro$n, o$fuera_del_filtro$n)
  expect_identical(cu$fuera_del_filtro$sin_edad, o$fuera_del_filtro$sin_edad)
  # Z23 f: `sin_edad` es clave hermana de `fuera_del_filtro`, con su conteo por unidad (sólo las que tienen).
  expect_identical(cu$sin_edad$n, o$sin_edad$n)
  esperado <- Filter(function(x) x$n > 0L, o$sin_edad$por_unidad)
  por_id <- function(xs) { v <- stats::setNames(vapply(xs, function(x) x$n, 0L), vapply(xs, function(x) x$id, "")); v[order(names(v))] }
  expect_identical(por_id(cu$sin_edad$por_unidad), por_id(esperado))
  expect_identical(cu$total$falta, o$total$falta)
  # Fichas: completas, en curso, sin iniciar y la del excedente.
  expect_identical(c(cu$fichas$total, cu$fichas$completas, cu$fichas$en_curso, cu$fichas$sin_iniciar),
                   c(o$fichas$total, o$fichas$completas, o$fichas$en_curso, o$fichas$sin_iniciar))
  items <- stats::setNames(cu$fichas$items, vapply(cu$fichas$items, function(f) f$id, ""))
  for (f in o$fichas$items) {
    expect_identical(items[[f$id]]$estado, f$estado, info = f$id)
    expect_identical(items[[f$id]]$efectivas, f$efectivas, info = f$id)
  }
  for (f in o$fichas$con_excedente) expect_identical(items[[f$id]]$excedente, f$excedente, info = f$id)
  # Tope por centro poblado.
  tope <- cu$topes[[1]]
  expect_identical(tope$excedidos, o$topes[[1]]$excedidos)
  expect_identical(tope$sin_centro, o$topes[[1]]$sin_centro)
  expect_identical(vapply(tope$centros, function(c) c$efectivas, 0L),
                   vapply(o$topes[[1]]$centros, function(c) c$efectivas, 0L))
  # Avisos esperados, con su causa.
  codigos <- vapply(cu$avisos, function(a) a$code, "")
  for (k in unlist(o$avisos)) expect_true(k %in% codigos, info = k)
  expect_false("W_MONITOREO_CUOTA_DIMENSION_SIN_VARIABLE" %in% codigos)
})

test_that("avance general con el filtro de edad del envío: mismas efectivas y mismos fuera del filtro que el tablero", {
  m <- .tcr_manifest()
  o <- m$oraculo
  sid <- .tcr_abrir()
  r <- .tcr_reporte(sid)
  expect_identical(r$advance$fuera_del_filtro$n, o$fuera_del_filtro$n)
  expect_identical(r$advance$fuera_del_filtro$sin_edad, o$fuera_del_filtro$sin_edad)
  expect_identical(r$advance$sin_edad$n, o$sin_edad$n)
  expect_identical(as.integer(r$advance$validas), o$avance_general$validas)
  expect_identical(as.integer(r$advance$no_validas), o$avance_general$no_validas)
  for (u in o$unidades[vapply(o$unidades, function(u) identical(u$tipo, "zona"), TRUE)]) {
    d <- Filter(function(x) identical(as.character(x$ubigeo), u$id), r$advance$district_progress)
    expect_length(d, 1L)
    expect_identical(as.integer(d[[1]]$validas), u$efectivas, info = u$id)
  }
})

test_that("Z23 a y f: el resumen de ruta (Modelo) y el avance publican las mismas válidas, con el mismo oráculo", {
  m <- .tcr_manifest()
  o <- m$oraculo
  expect_true(all(c("advance_summary", "route_summary") %in% unlist(o$avance_general$report_scope)))
  sid <- .tcr_abrir()
  for (scope in unlist(o$avance_general$report_scope)) {
    r <- .tcr_reporte(sid, scope)
    expect_identical(as.integer(r$kpis$validas), o$avance_general$validas, info = scope)
    expect_identical(as.integer(r$advance$validas), o$avance_general$validas, info = scope)
  }
})

test_that("Z23 b: con envío por cuotas la cabecera cuenta la suma de las unidades y un solo Faltan, el de las celdas", {
  m <- .tcr_manifest()
  o <- m$oraculo
  sid <- .tcr_abrir()
  r <- .tcr_reporte(sid)
  cab <- r$advance$cuotas_cabecera
  expect_identical(cab$meta, o$total$meta)
  expect_identical(cab$efectivas, o$total$efectivas)
  # Una sola cifra de avance: lo que cuenta cierra una celda y completa la meta con lo que falta, en el estudio, en los
  # KPI y en cada zona (antes contaban también las efectivas sin celda y las que sobran en una celda cerrada).
  expect_identical(cab$cuentan_para_la_meta, cab$meta - cab$faltan)
  expect_identical(cab$cuentan_para_la_meta + cab$sin_celda + cab$excedente, cab$efectivas)
  expect_lt(cab$cuentan_para_la_meta, cab$efectivas)
  expect_identical(r$advance$cuentan, cab$cuentan_para_la_meta)
  expect_identical(r$kpis$cuentan, cab$cuentan_para_la_meta)
  expect_identical(r$advance$avance_pct, round(100 * cab$cuentan_para_la_meta / cab$meta, 1))
  zonas <- Filter(function(d) nzchar(d$falta_en %||% "") && !is.na(d$brecha), r$advance$district_progress)
  expect_gt(length(zonas), 0L)
  for (d in zonas) expect_identical(d$cuentan + d$brecha, as.integer(d$meta), info = d$distrito)
  hoja <- .monitoreo_publication_territorial_progress_df(r$advance$district_progress, "district")
  por_zona <- !is.na(hoja$Brecha)
  expect_identical((hoja$Efectivas + hoja$Brecha)[por_zona], hoja$Meta[por_zona])
  expect_identical(cab$sin_cuota, o$sin_zona)
  expect_identical(cab$faltan, o$total$falta)
  expect_identical(cab$faltan, sum(vapply(o$unidades, function(u) u$falta, 0L)))
  # Un solo "Faltan": la brecha del avance es la de las celdas, no meta menos válidas.
  expect_identical(as.integer(r$advance$brecha), o$total$falta)
  expect_false(identical(as.integer(r$advance$brecha), as.integer(cab$meta - r$advance$validas)))
  expect_identical(cab$efectivas + cab$sin_cuota, as.integer(r$advance$validas))
})

test_that("Z23 c y d: el caso de 17 años con filtro 18 a 25 es fuera del filtro (manda el filtro), con estado propio", {
  m <- .tcr_manifest()
  sid <- .tcr_abrir()
  data <- session_get(sid)$monitoreo_snapshot$data
  expect_true(17 %in% suppressWarnings(as.numeric(data$edad)))
  r <- .tcr_reporte(sid, "validation_summary")
  audit <- do.call(rbind, lapply(r$response_audit, function(x) data.frame(
    edad = suppressWarnings(as.numeric(x$age)), estado = x$validation_status, avance = x$advance_status,
    issues = x$issues %||% "", stringsAsFactors = FALSE)))
  menor <- audit[audit$edad %in% 17, , drop = FALSE]
  expect_identical(nrow(menor), 1L)
  expect_identical(menor$estado, "no_elegible")
  expect_identical(menor$avance, "no_elegible")
  expect_match(menor$issues, "fuera_filtro_edad")
  expect_false(grepl("menor_edad", menor$issues))
  expect_identical(monitoreo_territorial_validas_rotulo("no_elegible"), "Fuera del filtro de edad (no elegible)")
  # Ningún caso fuera del filtro queda como rechazo ni como "no defendible".
  fuera <- is.finite(audit$edad) & (audit$edad < 18 | audit$edad > 25)
  expect_identical(sum(fuera), m$oraculo$fuera_del_filtro$n)
  expect_true(all(audit$estado[fuera] == "no_elegible"))
  # Las sin edad: estado propio, no cuentan.
  sin <- audit[is.na(audit$edad), , drop = FALSE]
  expect_identical(nrow(sin), m$oraculo$sin_edad$n)
  expect_true(all(sin$estado == "sin_edad"))
  expect_match(r$advance$fuera_del_filtro$message %||% "", "ni en su zona")
})

test_that("Z23 a: los puntos GPS en caché marcan como válidos los mismos casos que el avance", {
  m <- .tcr_manifest()
  sid <- .tcr_abrir()
  s <- session_get(sid)
  cfg <- monitoreo_normalize_config(s$monitoreo_config, s$monitoreo_snapshot$data)
  data <- .monitoreo_territorial_filter_data_for_phase(s$monitoreo_snapshot$data, cfg, phase = "field")
  context <- .monitoreo_territorial_context(sid, cfg, phase = "field")
  gps <- .monitoreo_territorial_gps_entry(data, cfg, context, "ruta", "gps", phase = "field")
  expect_identical(as.integer(sum(gps$geo_results$advance_valid)), m$oraculo$avance_general$validas)
})
