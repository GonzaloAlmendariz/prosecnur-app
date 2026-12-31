# Revisión metodológica de Z23 y Z24 (2026-11-15) y restos de Z24 (ADR 0149).
# Cada bloque tiene el caso que lo ponía rojo antes del arreglo:
#   B1 no defendibles sin fuera del filtro ni sin edad; B2 brecha del distrito = faltante de su unidad;
#   B3 sin "provisional" y decisión atada a su par de manzanas; M1 una sola regla en Faltante; M2 fila del reemplazo
#   sin titular; M3 descartados y reservados publicados; M4 déficit sobre la unión; M5 GPS sin anuladas; M6 cabecera
#   con efectivas y sin_celda; cabecera del envío heredado; UMP por encuestador en Equipo; firma de coordinación.

.rz_sintetico <- local({
  memo <- NULL
  function() {
    if (!is.null(memo)) return(memo)
    copia <- tempfile(fileext = ".pulso")
    file.copy(reference_project_path("territorial_cuotas"), copia)
    Sys.chmod(copia, mode = "0644")
    sid <- suppressMessages(load_pulso(copia))$session_id
    s <- session_get(sid)
    cfg <- monitoreo_normalize_config(s$monitoreo_config, s$monitoreo_snapshot$data)
    data <- .monitoreo_territorial_filter_data_for_phase(s$monitoreo_snapshot$data, cfg, phase = "field")
    context <- .monitoreo_territorial_context(sid, cfg, phase = "field")
    r <- monitoreo_territorial_reportes(data, cfg, context, report_scope = "advance_summary")
    memo <<- list(sid = sid, cfg = cfg, data = data, context = context, r = r)
    memo
  }
})

.rz_dist <- function(dp, u) Filter(function(d) identical(d$ubigeo, u), dp)[[1]]

test_that("B1: los no defendibles no incluyen fuera del filtro ni sin edad; se publican al lado", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  r <- .rz_sintetico()$r
  comas <- .rz_dist(r$advance$district_progress, "150110")
  expect_identical(comas$no_defendibles, 0L)   # antes 3 = 2 fuera del filtro + 1 sin edad
  expect_identical(comas$no_elegibles, 2L)
  expect_identical(comas$sin_edad, 1L)
  expect_identical(r$kpis$no_defendibles, 0L) # antes 14
  expect_identical(r$kpis$no_elegibles, 10L)
  expect_identical(r$kpis$sin_edad, 4L)
  # no_validas = no_defendibles + no_elegibles + sin_edad, en el estudio y por distrito.
  expect_identical(r$advance$no_validas, r$kpis$no_defendibles + r$kpis$no_elegibles + r$kpis$sin_edad)
  for (d in c(r$advance$district_progress, r$district_progress)) {
    expect_identical(d$total - d$validas, d$no_defendibles + d$no_elegibles + d$sin_edad)
  }
  # La cuenta única desglosa también una persona o una UMP.
  a <- data.frame(advance_valid = c(TRUE, FALSE, FALSE, FALSE), advance_status = c("validada", "no_elegible", "sin_edad", "no_defendible"),
                  stringsAsFactors = FALSE)
  k <- .monitoreo_territorial_efectivas(a)
  expect_identical(unlist(k[c("efectivas", "no_validas", "no_defendibles", "no_elegibles", "sin_edad")]),
                   c(efectivas = 1L, no_validas = 3L, no_defendibles = 1L, no_elegibles = 1L, sin_edad = 1L))
})

test_that("B2: con cuotas la brecha del distrito es lo que falta en su unidad; en una sede, NA con falta_en", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  r <- .rz_sintetico()$r
  falta_de <- stats::setNames(vapply(r$cuotas$unidades, function(u) u$falta, 0L), vapply(r$cuotas$unidades, function(u) u$id, ""))
  for (dp in list(r$advance$district_progress, r$district_progress)) {
    expect_identical(.rz_dist(dp, "150110")$brecha, 19L)   # antes 17 = meta - válidas
    expect_identical(.rz_dist(dp, "150128")$brecha, unname(falta_de[["150128"]]))
    expect_identical(.rz_dist(dp, "150133")$brecha, unname(falta_de[["150133"]]))
    cusco <- .rz_dist(dp, "080101")
    expect_true(is.na(cusco$brecha))
    expect_identical(cusco$falta_en, "cusco")
  }
})

test_that("M6: la cabecera publica aportan y sin_celda y sus invariantes cuadran", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  cab <- .rz_sintetico()$r$advance$cuotas_cabecera
  expect_identical(cab$aportan, 710L)
  expect_identical(cab$sin_celda, 5L)
  expect_identical(cab$meta, cab$aportan + cab$faltan)
  expect_identical(cab$efectivas, cab$cuentan_para_la_meta + cab$excedente + cab$sin_celda)
})

test_that("BAJA: fuera del filtro por unidad y la unidad del avance general es el distrito", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  r <- .rz_sintetico()$r
  fuera <- vapply(r$cuotas$unidades, function(u) u$fuera_del_filtro, 0L)
  expect_identical(sum(fuera), r$cuotas$fuera_del_filtro$n)
  expect_identical(fuera[[which(vapply(r$cuotas$unidades, function(u) u$id, "") == "cusco")]], 3L)
  expect_true(all(vapply(r$advance$sin_edad$por_unidad, function(p) identical(p$tipo, "distrito"), TRUE)))
})

test_that("BAJA: una encuesta sin código en una ficha no es una segunda persona", {
  cs <- list(codigo = c("P1", "P1", ""))
  p <- .mtcf_personas(cs, c(TRUE, TRUE, TRUE))
  expect_length(p, 1L)
  expect_identical(p[[1]]$codigo, "P1")
  expect_identical(.mtcf_sin_codigo(cs, c(TRUE, TRUE, TRUE)), 1L)
})

# --- B3, M1 a M4: la regla única de la UMP --------------------------------------------------------------------

.rz_bloques <- function() {
  data.frame(id_manzana = c("T1", "R1"), tipo_manzana = c("titular", "reemplazo"), titular_id_manzana = c("", "T1"),
             hoja_num = c(1L, 1L), ump = c("1", "1"), replacement_order = c(NA, 1L), entrevistas = c(8L, 8L),
             stringsAsFactors = FALSE)
}
.rz_audit <- function(bloques) {
  data.frame(response_id = sprintf("c%02d", seq_along(bloques)), advance_block_id = bloques, advance_valid = TRUE,
             pulso_code = "P001", enumerator_assigned = "", stringsAsFactors = FALSE)
}

test_that("B3: sin declaración sigue la titular; decidir guarda el par; si cambia la manzana en uso vuelve a pendiente", {
  b <- .rz_bloques()
  a <- .rz_audit(c("T1", rep("R1", 9L)))   # titular 1 caso, reemplazo 9
  u <- monitoreo_territorial_manzana_en_uso(b, a, list())$ump[[1]]
  expect_identical(u$manzana_en_uso, "T1")             # antes: R1 "provisional" por mayoría
  expect_identical(u$sustitucion_origen, "sin_declaracion")
  expect_identical(u$casos_en_uso, 1L)                 # 1/8 en la titular
  expect_identical(u$cuentan, 10L)                     # suman mientras la consulta está pendiente
  expect_true(u$consulta$declarar_manzana)
  # Coordinación decide descartar con T1 en uso: el par queda guardado y los 9 del reemplazo no suman.
  g <- monitoreo_territorial_manzana_uso_aplicar(list(declaraciones = list(), decisiones = list()),
                                                 list(accion = "decidir", ump_id = "T1", decision = "descartar"), "T1",
                                                 consultas = list(T1 = u$consulta[c("manzana_en_uso", "manzana_fuera_de_uso")]))
  expect_identical(g$decisiones$T1$manzana_en_uso, "T1")
  u2 <- monitoreo_territorial_manzana_en_uso(b, a, g)$ump[[1]]
  expect_identical(u2$cuentan, 1L)
  expect_identical(u2$consulta$estado, "decidida")
  # Después se declara la sustitución: la decisión era sobre otro par, deja de aplicarse y la consulta vuelve.
  g$declaraciones$T1 <- list(sustituir = TRUE, motivo = "Vivienda cerrada", at = "")
  u3 <- monitoreo_territorial_manzana_en_uso(b, a, g)$ump[[1]]
  expect_identical(u3$manzana_en_uso, "R1")
  expect_identical(u3$consulta$estado, "pendiente")
  expect_identical(u3$consulta$decision_anterior, "descartar")
  expect_identical(u3$cuentan, 10L)                    # 10/8: vuelven a sumar mientras se decide de nuevo
  expect_true("W_MONITOREO_DECISION_MANZANA_CAMBIO" %in% vapply(u3$avisos, function(x) x$code, ""))
})

test_that("M1: Faltante y Avance cuentan lo mismo con dos reemplazos con casos", {
  b <- rbind(.rz_bloques(), data.frame(id_manzana = "R2", tipo_manzana = "reemplazo", titular_id_manzana = "T1", hoja_num = 1L,
                                       ump = "1", replacement_order = 2L, entrevistas = 8L))
  a <- .rz_audit(c("T1", "T1", "R1", "R1", "R1", rep("R2", 4L)))
  u <- monitoreo_territorial_manzana_en_uso(b, a, list())$ump[[1]]
  items <- list(list(id_manzana = "T1", tipo_manzana = "titular", validas = 2L),
                list(id_manzana = "R1", tipo_manzana = "reemplazo", validas = 3L, replacement_order = 1L),
                list(id_manzana = "R2", tipo_manzana = "reemplazo", validas = 4L, replacement_order = 2L))
  rg <- monitoreo_territorial_ump_regla_items(items, "T1", list())
  expect_identical(u$cuentan, 5L)
  expect_identical(rg$cuentan, u$cuentan)              # antes Faltante sumaba 9
  expect_identical(items[[rg$indice]]$id_manzana, u$manzana_en_uso)
  expect_identical(rg$no_elegidos, 4L)
  expect_identical(u$casos_no_elegidos, 4L)
  expect_identical(monitoreo_territorial_ump_en_uso_validas(items, rg$indice, "T1", list()), 5L)
})

test_that("M2 y M3: el reemplazo sin titular tiene fila y la suma por UMP cuadra con las válidas del estudio", {
  b <- rbind(.rz_bloques(), data.frame(id_manzana = c("T2", "R2", "R9"), tipo_manzana = c("titular", "reemplazo", "reemplazo"),
                                       titular_id_manzana = c("", "T2", ""), hoja_num = c(2L, 2L, 3L), ump = c("2", "2", "3"),
                                       replacement_order = c(NA, 1L, 1L), entrevistas = 8L))
  a <- .rz_audit(c("T1", rep("R1", 9L), rep("T2", 3L), rep("R2", 2L), rep("R9", 4L)))
  a$advance_status <- "validada"
  ctx <- list(manzana_uso = list(decisiones = list(
    T1 = list(decision = "reservar", manzana_en_uso = "T1", manzana_fuera_de_uso = "R1"),
    T2 = list(decision = "descartar", manzana_en_uso = "T2", manzana_fuera_de_uso = "R2"))))
  tit <- b[b$tipo_manzana == "titular", , drop = FALSE]
  filas <- .monitoreo_territorial_block_progress(tit, a, status_col = "advance_status", block_key_col = "advance_block_id")
  out <- monitoreo_territorial_ump_en_uso_filas(filas, b, a, ctx, status_col = "advance_status")
  expect_length(out, 3L)                               # antes 2: R9 no tenía fila
  r9 <- Filter(function(f) identical(f$ump_id, "sin_titular:R9"), out)
  expect_length(r9, 1L)
  expect_identical(r9[[1]]$validas, 4L)
  # La hoja del cliente lee "Total" de la fila: el reemplazo trae el suyo (antes leía replacement_total = 1).
  r1 <- Filter(function(f) identical(f$ump_id, "T1"), out)[[1]]
  expect_identical(r1$total, r1$validas)
  pub <- .monitoreo_publication_territorial_progress_df(out, "ump")
  expect_identical(pub$Total, pub$Efectivas)
  uso <- monitoreo_territorial_manzana_en_uso(b, a, ctx$manzana_uso)
  expect_identical(uso$resumen$reservados, 9L)
  expect_identical(uso$resumen$descartados, 2L)
  suma <- sum(vapply(out, function(f) f$validas, 0L))
  expect_identical(suma + uso$resumen$no_elegidos + uso$resumen$descartados + uso$resumen$reservados,
                   as.integer(sum(a$advance_valid)))
})

test_that("M4: con la consulta pendiente el déficit se mide sobre la unión de las dos manzanas", {
  items <- list(
    list(id_manzana = "T1", tipo_manzana = "titular", validas = 3L, target = 8L, status = "in_field", missing_total = 5L,
         sex = list(list(label = "Hombre", target = 4L, achieved = 2L, missing = 2L), list(label = "Mujer", target = 4L, achieved = 1L, missing = 3L))),
    list(id_manzana = "R1", tipo_manzana = "reemplazo", titular_id_manzana = "T1", validas = 5L, target = 8L, replacement_order = 1L,
         status = "in_field", missing_total = 3L,
         sex = list(list(label = "Hombre", target = 4L, achieved = 2L, missing = 2L), list(label = "Mujer", target = 4L, achieved = 3L, missing = 1L))))
  rg <- monitoreo_territorial_ump_regla_items(items, "T1", list())
  grupos <- list(list(ump_id = "T1", manzana_fuera_de_uso = rg$fuera_id, cuenta_fuera = rg$suma_fuera, decision_manzanas = rg$decision))
  marcados <- lapply(items, monitoreo_territorial_ump_marcar_bloque, selected_id = rg$en_uso_id, context = list(), grupos = grupos)
  expect_true(marcados[[2]]$manzana_suma_a_uso)
  expect_null(monitoreo_territorial_bloque_deficit(marcados[[2]], marcados))
  d <- monitoreo_territorial_bloque_deficit(marcados[[1]], marcados)
  expect_identical(d$validas, 8L)
  expect_identical(d$missing_total, 0L)               # antes: déficit de 5 sobre la titular sola
  expect_identical(vapply(d$sex, function(x) x$missing, 0L), c(0L, 0L))
  expect_identical(d$status, "complete")
  # Con "descartar" decidido sobre ese par, el déficit vuelve a medirse sólo en la titular.
  ctx <- list(manzana_uso = list(decisiones = list(T1 = list(decision = "descartar", manzana_en_uso = "T1", manzana_fuera_de_uso = "R1"))))
  rg2 <- monitoreo_territorial_ump_regla_items(items, "T1", ctx)
  g2 <- list(list(ump_id = "T1", manzana_fuera_de_uso = rg2$fuera_id, cuenta_fuera = rg2$suma_fuera, decision_manzanas = rg2$decision))
  m2 <- lapply(items, monitoreo_territorial_ump_marcar_bloque, selected_id = rg2$en_uso_id, context = ctx, grupos = g2)
  expect_identical(monitoreo_territorial_bloque_deficit(m2[[1]], m2)$missing_total, 5L)
})

test_that("M5: los puntos GPS descuentan las anuladas como el avance", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  base <- .rz_sintetico()
  cfg <- base$cfg
  gps0 <- .monitoreo_territorial_gps_entry(base$data, cfg, base$context, "ruta", "gps", phase = "field")$geo_results
  expect_identical(as.integer(sum(gps0$advance_valid %in% TRUE)), base$r$advance$validas)
  rid <- as.character(gps0$response_id[which(gps0$advance_valid %in% TRUE)[[1]]])
  cfg$territorial$production_annulments <- list(field = list(list(
    id = "a1", scope = "response", response_id = rid, status = "active", reason = "prueba", created_at = "2026-11-15T00:00:00Z")))
  r <- monitoreo_territorial_reportes(base$data, cfg, base$context, report_scope = "advance_summary")
  expect_identical(r$advance$validas, base$r$advance$validas - 1L)
  gps <- .monitoreo_territorial_gps_entry(base$data, cfg, base$context, "ruta", "gps", phase = "field")
  expect_identical(as.integer(sum(gps$geo_results$advance_valid %in% TRUE)), r$advance$validas)  # antes 719 contra 718
  expect_identical(as.integer(sum(gps$geo_results$production_annulled %in% TRUE)), 1L)
})

test_that("Punto 2: el envío heredado (sexo por rango de edad) publica su cabecera con la misma regla de celdas", {
  envio <- list(kind = "cuotas", zonas = list(
    list(id_zona = "150110", ubigeo = "150110", nombre = "Comas", n = 4L,
         cuotas = list(list(sexo = "Hombre", rango_id = "r1", rango_edad = "18 a 29", n = 2L),
                       list(sexo = "Mujer", rango_id = "r1", rango_edad = "18 a 29", n = 2L)))))
  audit <- data.frame(ubigeo = c("150110", "150110", "150110", "150110"), sex = c("1", "1", "1", "2"),
                      age = c(20, 21, 22, 70), advance_valid = TRUE, observation_status = "sin_observacion",
                      stringsAsFactors = FALSE)
  cu <- monitoreo_territorial_avance_cuotas(envio, audit)
  expect_null(cu$total$falta)                          # el heredado no trae el faltante en su total
  cab <- monitoreo_territorial_cabecera_cuotas(cu)
  expect_false(is.null(cab))                           # antes: sin cabecera
  expect_identical(cab$faltan, 2L)                     # Hombre 3/2 no compensa a Mujer 0/2
  expect_identical(cab$excedente, 1L)
  expect_identical(cab$sin_celda, 1L)                  # la mujer de 70 años
  expect_identical(cab$origen, "unidades")
  expect_identical(cab$meta, cab$aportan + cab$faltan)
  expect_identical(cab$efectivas, cab$cuentan_para_la_meta + cab$excedente + cab$sin_celda)
  out <- monitoreo_territorial_cabecera_cuotas_publicar(list(cuotas = cu, advance = list(brecha = 0L,
    district_progress = list(list(ubigeo = "150110", brecha = 0L)))))
  expect_identical(out$advance$brecha, 2L)
  expect_identical(out$advance$district_progress[[1]]$brecha, 2L)
  # Sin zonas no hay de dónde sacar el faltante: sin cabecera y con su razón, nunca un 0.
  vacio <- monitoreo_territorial_cabecera_cuotas_publicar(list(cuotas = list(kind = "cuotas", total = list(meta = 0L), zonas = list()),
                                                               advance = list(brecha = 5L)))
  expect_null(vacio$advance[["cuotas_cabecera"]])
  expect_identical(vacio$advance$cabecera_cuotas_ausente$razon, "sin_faltante_por_unidad")
  expect_identical(vacio$advance$brecha, 5L)
})

test_that("Punto 1: en Equipo cada UMP cuenta una vez, para el encuestador asignado o el que más llenó", {
  b <- rbind(.rz_bloques(), data.frame(id_manzana = c("T2", "R2"), tipo_manzana = c("titular", "reemplazo"),
                                       titular_id_manzana = c("", "T2"), hoja_num = c(2L, 3L), ump = c("2", "3"),
                                       replacement_order = c(NA, 1L), entrevistas = 8L))
  a <- .rz_audit(c("T1", "T1", "R1", "T2", "R2", "R2"))
  a$pulso_code <- c("P001", "P001", "P002", "P002", "P002", "P001")
  uso <- monitoreo_territorial_manzana_en_uso(b, a, list(asignacion = list(T1 = list(codigo = "P001", origen = "explicita"))))
  pa <- list(responsibles = list(list(key = "p001", pulso_code = "P001", umps = 3L),
                                 list(key = "p002", pulso_code = "p002", umps = 3L)))
  out <- monitoreo_territorial_equipo_umps(pa, uso)
  por <- stats::setNames(vapply(out$responsibles, function(r) r$umps, 0L), c("P001", "P002"))
  expect_identical(unname(por), c(1L, 1L))            # antes 3 y 3: manzanas tocadas, con el reemplazo corrido
  expect_identical(out$responsibles[[1]]$umps_asignadas, 1L)
  expect_identical(out$responsibles[[2]]$umps_observadas, 1L)
  expect_identical(out$responsibles[[1]]$umps_con_casos, 3L)
  expect_identical(sum(por), out$umps_resumen$atribuidas)
  expect_identical(out$umps_resumen$total, out$umps_resumen$atribuidas + out$umps_resumen$a_codigos_sin_fila + out$umps_resumen$sin_atribuir)
})

test_that("Punto 3: lo que declara coordinación o registra Material cambia la clave del reporte guardado", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  sid <- .rz_sintetico()$sid
  antes <- .monitoreo_territorial_coordinacion_firma(sid)
  s <- session_get(sid)
  s$material_territorial_asignacion <- list(schema = "x", estados = list(list(id_manzana = "T1", se_reemplaza = "Sí")))
  .session_env[[sid]] <- s
  expect_false(identical(.monitoreo_territorial_coordinacion_firma(sid), antes))
  # El guardado de la asignación (donde vive el "¿Se reemplaza?" del registro) invalida el tablero de Monitoreo.
  cuerpo <- deparse(body(collection_territorial_asignacion_put))
  expect_true(any(grepl(".monitoreo_invalidate_dashboard_caches(sid)", cuerpo, fixed = TRUE)))
})
