# Decisión D2 del Recorrido por GPS: la distancia GPS de un formulario se mide
# contra la manzana de SU UMP (la manzana en uso), no contra la manzana de la
# muestra más cercana. La más cercana queda como dato aparte.
#
# Caso con la misma forma que el formulario 8 de la UMP 67 de un estudio real
# (sin sus datos): el GPS cae a ~136 m de la manzana de la UMP 68 y a ~890 m de
# la manzana propia, ambas en Los Olivos (150117). La cartografía es la del
# INEI empaquetada; el punto GPS es sintético.

.dp_blocks <- function() {
  list(
    list(id_manzana = "150117026000180", ubigeo = "150117", distrito = "LOS OLIVOS",
         zona = "02600", manzana = "018", hoja_num = 67L, entrevistas = 8L, tipo_manzana = "titular"),
    list(id_manzana = "150117028000440", ubigeo = "150117", distrito = "LOS OLIVOS",
         zona = "02800", manzana = "044", hoja_num = 68L, entrevistas = 8L, tipo_manzana = "titular")
  )
}

.dp_data <- function(lat = -11.9886, lon = -77.0758, ump = "67") {
  data.frame(
    `Core/M5_district` = "los_olivos",
    `Core/M8_ump` = ump,
    `_geolocation` = sprintf("%s %s", lat, lon),
    consent = "1",
    `Core/E1_age` = 30,
    `_status` = "submitted_via_web",
    `_uuid` = "caso-08",
    `_submitted_by` = "enc1",
    start = "2026-11-10T16:40:00.000-05:00",
    end = "2026-11-10T16:58:12.000-05:00",
    check.names = FALSE,
    stringsAsFactors = FALSE
  )
}

.dp_cfg <- function(data) {
  cfg <- monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial", status = "active")), data)
  cfg$territorial$district_crosswalk <- list(list(kobo_code = "los_olivos", kobo_label = "Los Olivos", ubigeo = "150117", distrito = "LOS OLIVOS"))
  cfg$territorial$ump_var <- "Core/M8_ump"
  cfg
}

.dp_fila <- function(report) {
  audit <- report$response_audit
  if (is.data.frame(audit)) return(as.list(audit[1, , drop = FALSE]))
  audit[[1]]
}

test_that("el GPS junto a la manzana de otra UMP se mide contra la manzana propia", {
  skip_if_not_installed("sf")
  data <- .dp_data()
  cfg <- .dp_cfg(data)
  report <- monitoreo_territorial_reportes(data, cfg, list(phase = "field", blocks = .dp_blocks()), report_scope = "validation_summary")
  fila <- .dp_fila(report)

  expect_identical(as.character(fila$advance_block_id), "150117026000180")
  # La más cercana se conserva como dato aparte.
  expect_identical(as.character(fila$nearest_block_id), "150117028000440")
  expect_gt(as.numeric(fila$distance_m), 100)
  expect_lt(as.numeric(fila$distance_m), 150)
  # La propia: id de la API (15 caracteres) resuelto al IDMANZANA del INEI (14).
  expect_identical(as.character(fila$own_block_id), "150117026000180")
  expect_identical(as.character(fila$own_block_distance_source), "own_block")
  expect_gt(as.numeric(fila$own_block_distance_m), 850)
  expect_lt(as.numeric(fila$own_block_distance_m), 950)
  # El estado sigue a la propia: a ~890 m no es defendible (umbral 300 m).
  expect_identical(as.character(fila$geo_estado), "geo_no_defendible")
  expect_identical(as.character(fila$gps_effective_estado), "geo_no_defendible")
  expect_identical(as.character(fila$nearest_geo_estado), "geo_cerca")
  expect_match(as.character(fila$issues), "gps_no_defendible")
})

test_that("sin UMP reconocida cae a la más cercana y lo declara", {
  skip_if_not_installed("sf")
  data <- .dp_data(ump = "999")
  cfg <- .dp_cfg(data)
  fila <- .dp_fila(monitoreo_territorial_reportes(data, cfg, list(phase = "field", blocks = .dp_blocks()), report_scope = "validation_summary"))
  expect_identical(as.character(fila$own_block_distance_source), "nearest_fallback")
  expect_identical(as.character(fila$own_block_fallback_reason), "sin_ump")
  expect_true(is.na(fila$own_block_distance_m) || is.null(fila$own_block_distance_m))
  expect_identical(as.character(fila$geo_estado), "geo_cerca")
})

test_that("la distancia propia resuelve el sufijo de manzana y declara la geometría faltante", {
  skip_if_not_installed("sf")
  cuadro <- function(x0, y0, lado = 0.001) {
    sf::st_polygon(list(rbind(c(x0, y0), c(x0 + lado, y0), c(x0 + lado, y0 + lado), c(x0, y0 + lado), c(x0, y0))))
  }
  leer <- function(ub) {
    out <- sf::st_sf(
      IDMANZANA = c("15011702600018", "15011702600019C"),
      UBIGEO = ub,
      geometry = sf::st_sfc(cuadro(-77.000, -12.000), cuadro(-77.010, -12.000), crs = 4326)
    )
    out$.__id_manzana <- out$IDMANZANA
    out$.__id_norm <- sub("0$", "", out$.__id_manzana)
    out$.__ubigeo <- ub
    out
  }
  geo <- data.frame(
    lat = c(-11.9995, -11.9995, -11.9995, NA),
    lon = c(-76.9995, -76.9995, -76.9995, NA),
    gps_parseable = c(TRUE, TRUE, TRUE, FALSE),
    geo_estado = c("geo_ok", "geo_ok", "geo_ok", "geo_sin_gps"),
    stringsAsFactors = FALSE
  )
  blocks <- list(
    list(id_manzana = "150117026000180", ubigeo = "150117"),
    list(id_manzana = "15011702600019C", ubigeo = "150117"),
    list(id_manzana = "150117099000990", ubigeo = "150117")
  )
  own <- c("150117026000180", "15011702600019C", "150117099000990", "150117026000180")
  out <- monitoreo_territorial_distancia_propia(geo, own, operational_blocks = blocks, leer_distrito = leer)

  expect_identical(out$own_block_distance_m[[1]], 0)
  expect_identical(out$geo_estado[[1]], "geo_ok")
  # "C" se conserva: el punto queda a ~1 km de esa manzana.
  expect_gt(out$own_block_distance_m[[2]], 900)
  expect_identical(out$geo_estado[[2]], "geo_no_defendible")
  # Manzana sin polígono: cae a la regla de la más cercana y dice por qué.
  expect_identical(out$own_block_distance_source[[3]], "nearest_fallback")
  expect_identical(out$own_block_fallback_reason[[3]], "sin_geometria")
  expect_identical(out$geo_estado[[3]], "geo_ok")
  expect_identical(out$own_block_fallback_reason[[4]], "sin_gps")

  # Idempotente: una segunda pasada parte del estado de la más cercana.
  otra <- monitoreo_territorial_distancia_propia(out, own, operational_blocks = blocks, leer_distrito = leer)
  expect_identical(otra$geo_estado, out$geo_estado)
  expect_identical(otra$nearest_geo_estado, c("geo_ok", "geo_ok", "geo_ok", "geo_sin_gps"))
})

test_that("casos-ump entrega distancia propia, cercana y hora en 24 h de Lima", {
  auditoria <- data.frame(
    response_id = "caso-08",
    advance_block_ump = "67",
    advance_block_id = "150117026000180",
    declared_ump_normalized = "67",
    submission_date_iso = "2026-11-10",
    submission_hour = "04:58pm",
    submission_time = "2026-11-10T16:58:12.000-05:00",
    lat = -11.9886, lon = -77.0758,
    gps_effective_lat = -11.9886, gps_effective_lon = -77.0758,
    distance_m = 136.3, gps_effective_distance_m = 136.3,
    nearest_block_id = "15011702800044", gps_effective_nearest_block_id = "15011702800044",
    own_block_distance_m = 894.1,
    geo_estado = "geo_no_defendible", gps_effective_estado = "geo_no_defendible",
    advance_valid = TRUE, validation_status = "validada", observation_status = "sin_observacion",
    source_effective = TRUE,
    stringsAsFactors = FALSE
  )
  r <- monitoreo_territorial_casos_ump_desde_auditoria(auditoria, list(), "field", "67")
  caso <- r$casos[[1]]
  expect_identical(caso$hora_24, "16:58")
  expect_identical(caso$distancia_propia_m, 894.1)
  expect_identical(caso$manzana_cercana_id, "15011702800044")
  expect_identical(caso$distancia_cercana_m, 136.3)
  # Los campos actuales se conservan.
  expect_identical(caso$hora, "04:58pm")
  expect_identical(caso$distancia_m, 136.3)

  # Sin zona horaria se toma la hora tal cual; UTC con Z se lleva a Lima.
  expect_identical(.casos_ump_hora_24(c("2026-11-10T21:58:00Z", "2026-11-10 07:05:00", "", "sin hora")), c("16:58", "07:05", "", ""))
})

# --- Correcciones del revisor metodológico (D2, opción C) ---------------------

.dp_blocks_dos_distritos <- function() {
  c(.dp_blocks(), list(
    list(id_manzana = "150135045000200", ubigeo = "150135", distrito = "SAN MARTIN DE PORRES",
         zona = "04500", manzana = "020", hoja_num = 90L, entrevistas = 8L, tipo_manzana = "titular")
  ))
}

.dp_cfg_dos_distritos <- function(data) {
  cfg <- .dp_cfg(data)
  cfg$territorial$district_crosswalk <- list(
    list(kobo_code = "los_olivos", kobo_label = "Los Olivos", ubigeo = "150117", distrito = "LOS OLIVOS"),
    list(kobo_code = "smp", kobo_label = "San Martín de Porres", ubigeo = "150135", distrito = "SAN MARTIN DE PORRES")
  )
  cfg
}

.dp_data_varias <- function() {
  rbind(
    # Junto a la manzana de la UMP 68, a ~900 m de la suya (UMP 67).
    .dp_data(),
    # Dentro de su manzana.
    transform(.dp_data(lat = -11.9890, lon = -77.0675), `_uuid` = "caso-02", check.names = FALSE),
    # UMP que no está en la muestra.
    transform(.dp_data(ump = "999"), `_uuid` = "caso-03", check.names = FALSE),
    # Distrito declarado distinto al de su UMP, GPS dentro de su manzana.
    transform(.dp_data(lat = -11.9890, lon = -77.0675), `_uuid` = "caso-04", `Core/M5_district` = "smp", check.names = FALSE),
    # Distrito fuera del cruce (ubigeo vacío) con UMP válida.
    transform(.dp_data(lat = -11.9890, lon = -77.0675), `_uuid` = "caso-05", `Core/M5_district` = "otro", check.names = FALSE)
  )
}

.dp_audit_df <- function(report) .casos_ump_registros_df(report$response_audit)

test_that("la regla nueva no cambia qué formularios son válidos ni las efectivas", {
  skip_if_not_installed("sf")
  data <- .dp_data_varias()
  cfg <- .dp_cfg_dos_distritos(data)
  ctx <- list(phase = "field", blocks = .dp_blocks_dos_distritos())
  nuevo <- monitoreo_territorial_reportes(data, cfg, ctx, report_scope = "full")
  anterior <- local({
    local_mocked_bindings(monitoreo_territorial_distancia_propia = function(geo, ...) geo)
    monitoreo_territorial_reportes(data, cfg, ctx, report_scope = "full")
  })
  a_nuevo <- .dp_audit_df(nuevo)
  a_anterior <- .dp_audit_df(anterior)
  expect_identical(a_nuevo$response_id, a_anterior$response_id)
  expect_identical(as.logical(a_nuevo$advance_valid), as.logical(a_anterior$advance_valid))
  expect_identical(nuevo$kpis$efectivas, anterior$kpis$efectivas)
  expect_identical(nuevo$kpis$validas, anterior$kpis$validas)
  # El estado sí cambia: el caso 1 pasa de "cerca" a no defendible.
  expect_identical(a_anterior$geo_estado[[1]], "geo_cerca")
  expect_identical(a_nuevo$geo_estado[[1]], "geo_no_defendible")
})

test_that("con el distrito declarado distinto al de su UMP, la propia sale de observación", {
  skip_if_not_installed("sf")
  data <- .dp_data_varias()
  cfg <- .dp_cfg_dos_distritos(data)
  a <- .dp_audit_df(monitoreo_territorial_reportes(data, cfg, list(phase = "field", blocks = .dp_blocks_dos_distritos()), report_scope = "validation_summary"))
  fila <- a[a$response_id == "caso-04", , drop = FALSE]
  expect_identical(fila$ubigeo, "150135")
  expect_identical(fila$advance_block_id, "150117026000180")
  # La regla anterior buscaba solo en el distrito declarado: la "cercana" está a ~2.5 km.
  expect_identical(fila$nearest_geo_estado, "geo_no_defendible")
  expect_gt(as.numeric(fila$distance_m), 2000)
  expect_identical(as.numeric(fila$own_block_distance_m), 0)
  expect_lt(as.numeric(fila$own_block_distance_m), as.numeric(fila$distance_m))
  expect_identical(fila$geo_estado, "geo_ok")
  expect_identical(fila$observation_status, "sin_observacion")
})

test_that("con ubigeo vacío y UMP válida recibe estado GPS pero no se vuelve efectiva", {
  skip_if_not_installed("sf")
  data <- .dp_data_varias()
  cfg <- .dp_cfg_dos_distritos(data)
  a <- .dp_audit_df(monitoreo_territorial_reportes(data, cfg, list(phase = "field", blocks = .dp_blocks_dos_distritos()), report_scope = "validation_summary"))
  fila <- a[a$response_id == "caso-05", , drop = FALSE]
  expect_identical(fila$ubigeo, "")
  expect_identical(fila$nearest_geo_estado, "geo_sin_cruce")
  expect_identical(fila$own_block_distance_source, "own_block")
  expect_identical(fila$geo_estado, "geo_ok")
  expect_false(as.logical(fila$advance_valid))
  expect_match(fila$issues, "distrito_fuera_marco")
})

test_that("adjuntar con cero filas deja las columnas, vacías", {
  audit <- data.frame(response_id = character(0), stringsAsFactors = FALSE)
  geo <- monitoreo_territorial_distancia_propia(data.frame(lat = numeric(0), lon = numeric(0), geo_estado = character(0)), character(0))
  out <- monitoreo_territorial_distancia_propia_adjuntar(audit, geo)
  expect_identical(nrow(out), 0L)
  expect_true(all(c("own_block_id", "own_block_distance_m", "own_block_distance_source", "own_block_fallback_reason", "nearest_geo_estado") %in% names(out)))
  expect_type(out$own_block_distance_m, "double")
})

test_that("la sugerencia espacial puntúa la cercanía a la candidata, no a la manzana propia", {
  blocks <- data.frame(
    id_manzana = c("B1", "B2"), ump = c("1", "2"), distrito = c("ATE", "ATE"),
    ubigeo = c("150103", "150103"), zona = c("001", "002"), manzana = c("0100", "0200"),
    tipo_manzana = c("titular", "titular"), responsable = c("P1 - Ana", "P2 - Luis"),
    entrevistas = c(8L, 8L), stringsAsFactors = FALSE
  )
  # Un formulario de la UMP 1 hecho junto a la manzana de la UMP 2: a 24 m de
  # la candidata (geo_ok contra la más cercana) y lejos de la suya.
  previo <- data.frame(
    response_id = "r1", row_index = 1L, declared_ump_raw = "1", declared_ump_normalized = "1",
    advance_block_id = "B1", advance_block_ump = "1", advance_block_distrito = "ATE",
    advance_block_ubigeo = "150103", advance_block_zona = "001", advance_block_manzana = "0100",
    nearest_block_id = "B2", distance_m = 24, responsible_display = "P1 - Ana",
    advance_valid = TRUE, gps_parseable = TRUE, geo_estado = "geo_ok",
    stringsAsFactors = FALSE
  )
  d2 <- previo
  d2$geo_estado <- "geo_no_defendible"
  d2$nearest_geo_estado <- "geo_ok"
  d2$own_block_distance_m <- 900
  quota <- list(blocks = list(
    list(id_manzana = "B1", target = 8L, validas = 7L, status = "pending"),
    list(id_manzana = "B2", target = 8L, validas = 7L, status = "pending")
  ))
  tcfg <- monitoreo_territorial_default_config(data.frame())
  tcfg$active_route_phase <- "field"
  p_previo <- .monitoreo_territorial_spatial_reconciliation_payload(previo, blocks, quota, tcfg, phase = "field")
  p_d2 <- .monitoreo_territorial_spatial_reconciliation_payload(d2, blocks, quota, tcfg, phase = "field")
  # 45 (geo_ok) + 15 (<=30 m) - 15 (otro responsable) + 5 + 10 + 10 = 70.
  expect_length(p_d2$candidates, 1L)
  expect_identical(p_d2$candidates[[1]]$score, 70L)
  expect_identical(p_d2$candidates[[1]]$geo_estado, "geo_ok")
  # Mismo hash que antes de D2: un descarte guardado sigue descartado.
  expect_identical(p_d2$candidates[[1]]$evidence_hash, p_previo$candidates[[1]]$evidence_hash)
})

test_that("la hoja GPS interna juzga con la distancia propia y cae a la cercana si falta", {
  audit <- data.frame(own_block_distance_m = c(904.1, NA, 0), stringsAsFactors = FALSE)
  expect_identical(monitoreo_territorial_distancia_juzgada(audit, c(136.5, 40, 12)), c(904.1, 40, 0))
  expect_identical(monitoreo_territorial_distancia_juzgada(data.frame(x = 1:2), c(5, 6)), c(5, 6))
})

test_that("la banda Fuera de distrito se decide por ubigeo, no por metros", {
  route <- data.frame(
    id_manzana = c("150117026000180", "150117028000440", "150135045000200"),
    ubigeo = c("150117", "150117", "150135"),
    zona = c("02600", "02800", "04500"),
    stringsAsFactors = FALSE
  )
  # Formulario 8 de la UMP 67: a 904 m de su manzana, junto a la de la UMP 68,
  # todo en Los Olivos. Antes la regla de 900 m lo daba fuera de distrito.
  form8 <- list(
    advance_block_id = "150117026000180", own_block_id = "150117026000180", advance_block_ubigeo = "150117",
    nearest_block_id = "150117028000440", distance_m = 136.5, own_block_distance_m = 904.1
  )
  banda8 <- .monitoreo_publication_gps_band("geo_no_defendible", 904.1, form8, route)
  expect_identical(banda8$label, "Fuera de zona")
  expect_match(banda8$detail, "a más de 300 m de su manzana")

  # GPS en otro distrito: la manzana más cercana es de San Martín de Porres y
  # está más cerca que la propia.
  otro <- list(
    advance_block_id = "150117026000180", own_block_id = "150117026000180", advance_block_ubigeo = "150117",
    nearest_block_id = "150135045000200", distance_m = 40, own_block_distance_m = 2400
  )
  expect_identical(.monitoreo_publication_gps_band("geo_no_defendible", 2400, otro, route)$label, "Fuera de distrito")

  # Distrito mal declarado pero encuesta en su manzana: la "más cercana" del
  # distrito declarado es de otro ubigeo, pero la propia está más cerca.
  mal_declarado <- otro
  mal_declarado$distance_m <- 2492.8
  mal_declarado$own_block_distance_m <- 0
  expect_identical(.monitoreo_publication_gps_band("geo_ok", 0, mal_declarado, route)$label, "En zona")

  # El ubigeo del punto, cuando viene, manda.
  con_punto <- form8
  con_punto$spatial_ubigeo <- "150135"
  expect_identical(.monitoreo_publication_gps_band("geo_cerca", 20, con_punto, route)$label, "Fuera de distrito")

  # Por distancia propia, en el mismo distrito.
  expect_identical(.monitoreo_publication_gps_band("geo_cerca", 40, form8, route)$label, "En zona")
  expect_identical(.monitoreo_publication_gps_band("geo_revision", 200, form8, route)$label, "Fuera de zona")
})

test_that("la hoja GPS de publicación muestra la distancia a la manzana propia", {
  audit <- data.frame(
    response_id = "caso-08", advance_block_id = "150117026000180", own_block_id = "150117026000180",
    advance_block_ubigeo = "150117", nearest_block_id = "150117028000440",
    distance_m = 136.5, own_block_distance_m = 904.1,
    geo_estado = "geo_no_defendible", gps_parseable = TRUE, lat = -11.9886, lon = -77.0758,
    advance_valid = TRUE, validation_status = "validada", observation_status = "en_observacion",
    stringsAsFactors = FALSE
  )
  gps <- .monitoreo_publication_gps_df(list(response_audit = .monitoreo_territorial_df_rows(audit)), audience = "internal")
  expect_identical(nrow(gps), 1L)
  expect_identical(as.numeric(gps$`Distancia m`[[1]]), 904.1)
  expect_identical(gps$`Estado GPS por respuesta`[[1]], "Fuera de zona")
})

test_that("una cartografía ilegible deja rastro y cae a la más cercana", {
  skip_if_not_installed("sf")
  geo <- data.frame(lat = -12, lon = -77, gps_parseable = TRUE, geo_estado = "geo_cerca", stringsAsFactors = FALSE)
  leer <- function(ub) stop("archivo dañado")
  expect_message(
    out <- monitoreo_territorial_distancia_propia(geo, "150117026000180", "150117", leer_distrito = leer),
    "ubigeo 150117: archivo dañado"
  )
  expect_identical(out$own_block_fallback_reason, "sin_geometria")
  expect_identical(out$geo_estado, "geo_cerca")
})
