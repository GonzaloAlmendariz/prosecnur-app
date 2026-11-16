# ADR 0149 (checklist de zonas, Z24): la manzana es la ficha de un encuestador y el reemplazo la sustituye.
# Casos mínimos tomados de la auditoría sobre acnur_acg: reemplazo con hoja corrida, titular en 0 con reemplazo
# completo, casos en las dos manzanas, declaración contra inferencia, reemplazo con otro encuestador, subsanación
# fuera de uso, segunda persona en una ficha y GPS agrupado por la UMP reportada.

.mu_bloques <- function() {
  data.frame(
    id_manzana = c("T1", "T2", "T3", "T4", "R1", "R2", "R3", "R4"),
    tipo_manzana = c(rep("titular", 4L), rep("reemplazo", 4L)),
    titular_id_manzana = c("", "", "", "", "T1", "T2", "T3", "T4"),
    # Chorrillos en acnur_acg: el reemplazo de la titular de hoja 3 trae hoja 2 (corrida). Se agrupa por id.
    hoja_num = c(1L, 2L, 3L, 4L, 1L, 2L, 2L, 4L),
    ump = c("1", "2", "3", "4", "1", "2", "2", "4"),
    replacement_order = c(NA, NA, NA, NA, 1L, 1L, 1L, 1L),
    entrevistas = rep(8L, 8L),
    ubigeo = rep("150108", 8L), distrito = rep("CHORRILLOS", 8L),
    stringsAsFactors = FALSE
  )
}

# T1: 0 casos y R1 8 (sustituida). T2: 8 y R2 0. T3: 1 y R3 8 (casos en ambas). T4: 0 y R4 0.
.mu_audit <- function() {
  bloque <- c(rep("R1", 8L), rep("T2", 8L), "T3", rep("R3", 8L))
  n <- length(bloque)
  data.frame(
    response_id = sprintf("c%02d", seq_len(n)), advance_block_id = bloque, advance_valid = rep(TRUE, n),
    advance_status = rep("validada", n), validation_status = rep("validada", n), observation_status = rep("sin_observacion", n),
    pulso_code = c(rep("P001", 8L), rep("P002", 8L), "P003", rep("P003", 6L), "P009", "P009"),
    enumerator_assigned = "", ubigeo = "150108",
    stringsAsFactors = FALSE
  )
}

.mu_uso <- function(ctx = list()) monitoreo_territorial_manzana_en_uso(.mu_bloques(), .mu_audit(), ctx)
.mu_de <- function(uso, id) Filter(function(u) identical(u$ump_id, id), uso$ump)[[1]]

test_that("1: el reemplazo va con su titular por titular_id_manzana aunque su hoja esté corrida", {
  b <- .mu_bloques()
  expect_identical(monitoreo_territorial_ump_clave(as.list(b[7, ])), "T3")
  expect_identical(monitoreo_territorial_ump_clave(as.list(b[3, ])), "T3")
  par <- monitoreo_territorial_parejas_ump(b)
  expect_identical(par$manzanas$ump_id[par$manzanas$id_manzana == "R3"], "T3")
  codigos <- vapply(par$avisos, function(a) a$code, "")
  expect_true("I_MONITOREO_REEMPLAZO_HOJA_DISTINTA" %in% codigos)
  # Con la clave de antes (número de hoja), R3 caía en la UMP 2.
  expect_false(identical(as.character(b$ump[7]), as.character(b$ump[3])))
})

test_that("1: un reemplazo sin titular_id_manzana se avisa y no se agrupa en silencio", {
  b <- .mu_bloques()
  b$titular_id_manzana[b$id_manzana == "R4"] <- ""
  par <- monitoreo_territorial_parejas_ump(b)
  aviso <- Filter(function(a) identical(a$code, "W_MONITOREO_REEMPLAZO_SIN_TITULAR"), par$avisos)
  expect_length(aviso, 1L)
  expect_identical(unlist(aviso[[1]]$manzanas), "R4")
  expect_identical(par$manzanas$ump_id[par$manzanas$id_manzana == "R4"], "sin_titular:R4")
})

test_that("2 y 3: sin declaración, titular sin casos y reemplazo con casos: la UMP muestra el reemplazo", {
  uso <- .mu_uso()
  u1 <- .mu_de(uso, "T1")
  expect_identical(u1$manzana_en_uso, "R1")
  expect_identical(u1$en_uso_rotulo, "Reemplazo")
  expect_identical(u1$sustitucion_origen, "inferido")
  expect_identical(u1$cuentan, 8L)
  u2 <- .mu_de(uso, "T2")
  expect_identical(u2$manzana_en_uso, "T2")
  expect_identical(u2$sustitucion_origen, "sin_sustitucion")
  expect_identical(.mu_de(uso, "T4")$cuentan, 0L)
  # T1 inferida. T3 (1 caso en la titular y 8 en el reemplazo) sigue con la titular sin declaración (revisión de Z24, B3).
  expect_identical(uso$resumen$sustituidas, 1L)
  expect_identical(.mu_de(uso, "T3")$sustitucion_origen, "sin_declaracion")
})

test_that("2: lo declarado manda y se avisa cuando no coincide con lo inferido", {
  ctx <- list(declaraciones = list(T1 = list(sustituir = FALSE, motivo = "", at = "")),
              registro = list(T2 = "Sí"))
  uso <- .mu_uso(ctx)
  u1 <- .mu_de(uso, "T1")
  expect_identical(u1$manzana_en_uso, "T1")
  expect_identical(u1$sustitucion_origen, "declarado")
  expect_true(u1$discrepancia)
  expect_true("W_MONITOREO_SUSTITUCION_DISCREPA" %in% vapply(u1$avisos, function(a) a$code, ""))
  # El "¿Se reemplaza?" del registro de Material también es declaración.
  u2 <- .mu_de(uso, "T2")
  expect_identical(u2$manzana_en_uso, "R2")
  expect_identical(u2$declarado_fuente, "registro")
  expect_true(u2$discrepancia)
  # Monitoreo y el registro dicen cosas distintas: manda Monitoreo, con aviso.
  ctx2 <- list(declaraciones = list(T2 = list(sustituir = FALSE, motivo = "", at = "")), registro = list(T2 = "Sí"))
  u2b <- .mu_de(.mu_uso(ctx2), "T2")
  expect_identical(u2b$manzana_en_uso, "T2")
  expect_true("W_MONITOREO_SUSTITUCION_REGISTRO_DISTINTO" %in% vapply(u2b$avisos, function(a) a$code, ""))
})

test_that("4: casos en la titular y en su reemplazo suman con aviso y dejan la consulta pendiente", {
  uso <- .mu_uso()
  u3 <- .mu_de(uso, "T3")
  expect_identical(u3$manzana_en_uso, "T3")
  expect_identical(u3$sustitucion_origen, "sin_declaracion")
  expect_identical(u3$cuentan, 9L)
  expect_identical(u3$consulta$estado, "pendiente")
  expect_identical(u3$consulta$manzana_fuera_de_uso, "R3")
  expect_true(u3$consulta$declarar_manzana)
  expect_setequal(vapply(u3$consulta$opciones, function(o) o$decision, ""), c("descartar", "reservar", "complementar"))
  expect_identical(uso$resumen$consultas_pendientes, 1L)
  expect_true("W_MONITOREO_CONSULTAS_MANZANA_PENDIENTES" %in% vapply(uso$avisos, function(a) a$code, ""))
  # Coordinación decide: reservar no suma a la UMP y publica los casos reservados.
  r <- .mu_de(.mu_uso(list(decisiones = list(T3 = list(decision = "reservar", motivo = "", at = "")))), "T3")
  expect_identical(r$cuentan, 1L)
  expect_identical(unlist(r$reservados), sprintf("c%02d", 18:25))
  expect_identical(r$consulta$estado, "decidida")
  expect_identical(.mu_de(.mu_uso(list(decisiones = list(T3 = list(decision = "complementar")))), "T3")$cuentan, 9L)
  expect_identical(.mu_de(.mu_uso(list(decisiones = list(T3 = list(decision = "descartar")))), "T3")$cuentan, 1L)
})

test_that("5: la UMP se atribuye al encuestador asignado; lo observado va en Llegaron y el reemplazo con otro se avisa", {
  ctx <- list(asignacion = list(T1 = list(codigo = "P050", origen = "explicita"), R1 = list(codigo = "P051", origen = "explicita"),
                                T3 = list(codigo = "P003", origen = "explicita"), R3 = list(codigo = "P003", origen = "heredada")),
              nombres = c(P050 = "Ana", P001 = "Luis"))
  uso <- .mu_uso(ctx)
  u1 <- .mu_de(uso, "T1")
  expect_identical(u1$encuestador$codigo, "P050")
  expect_identical(u1$encuestador$origen, "asignado")
  expect_identical(u1$llegaron[[1]]$codigo, "P001")
  expect_identical(u1$llegaron_texto, "Llegaron: P001 Luis (8)")
  expect_true("W_MONITOREO_REEMPLAZO_OTRO_ENCUESTADOR" %in% vapply(u1$avisos, function(a) a$code, ""))
  u3 <- .mu_de(uso, "T3")
  expect_false("W_MONITOREO_REEMPLAZO_OTRO_ENCUESTADOR" %in% vapply(u3$avisos, function(a) a$code, ""))
  expect_identical(vapply(u3$llegaron, function(x) x$codigo, ""), c("P003", "P009"))
  # Sin asignación, una UMP se atribuye una sola vez: la suma de UMP por encuestador da las UMP con casos.
  sin <- .mu_uso()
  con <- Filter(function(u) u$cuentan > 0L, sin$ump)
  expect_identical(sum(table(vapply(con, function(u) u$encuestador$codigo, ""))), length(con))
})

test_that("3: Avance › UMPs, hoja del cliente y bandeja: una fila por UMP con la manzana en uso", {
  b <- .mu_bloques()
  audit <- .mu_audit()
  tit <- b[b$tipo_manzana == "titular", , drop = FALSE]
  filas <- .monitoreo_territorial_block_progress(tit, audit, status_col = "advance_status", block_key_col = "advance_block_id")
  expect_identical(.monitoreo_int(filas[[1]]$validas), 0L)  # antes: la titular sustituida en 0/8
  out <- monitoreo_territorial_ump_en_uso_filas(filas, b, audit, list(), status_col = "advance_status")
  expect_length(out, 4L)
  f1 <- out[[1]]
  expect_identical(f1$id_manzana, "R1")
  expect_identical(f1$tipo_manzana, "reemplazo")
  expect_identical(f1$en_uso_rotulo, "Reemplazo")
  expect_identical(f1$ump_id, "T1")
  expect_identical(f1$ump, "1")
  expect_identical(f1$validas, 8L)
  expect_identical(f1$brecha, 0L)
  # La bandeja ya no pide cerrar la titular sustituida; la consulta de T3 queda en la bandeja.
  incompletas <- .monitoreo_territorial_incomplete_block_cases(out)
  expect_false(any(vapply(incompletas, function(x) identical(x$id_manzana, "T1"), TRUE)))
  antes <- .monitoreo_territorial_incomplete_block_cases(filas)
  expect_true(any(vapply(antes, function(x) identical(x$id_manzana, "T3"), TRUE)))
  consultas <- .monitoreo_territorial_consultas_manzana(out)
  expect_length(consultas, 1L)
  expect_identical(consultas[[1]]$ump_id, "T3")
})

test_that("1, 4 y 6: en el avance de cuota la manzana en uso sale por declaración o regla y la subsanación sólo mide en uso", {
  items <- list(list(id_manzana = "T3", tipo_manzana = "titular", validas = 1L),
                list(id_manzana = "R3", tipo_manzana = "reemplazo", titular_id_manzana = "T3", validas = 8L, replacement_order = 1L))
  expect_identical(monitoreo_territorial_ump_en_uso_indice(items, "T3"), 1L)  # sin declaración sigue la titular (B3)
  ctx <- list(manzana_uso = list(declaraciones = list(T3 = list(sustituir = TRUE, motivo = "x"))))
  expect_identical(monitoreo_territorial_ump_en_uso_indice(items, "T3", ctx), 2L)
  expect_identical(monitoreo_territorial_ump_en_uso_validas(items, 2L, "T3"), 9L)
  ctx_r <- list(manzana_uso = list(declaraciones = list(T3 = list(sustituir = TRUE, motivo = "x")),
                                   decisiones = list(T3 = list(decision = "reservar"))))
  expect_identical(monitoreo_territorial_ump_en_uso_validas(items, 2L, "T3", ctx_r), 8L)
  t3 <- monitoreo_territorial_ump_marcar_bloque(items[[1]], "R3", ctx_r)
  r3 <- monitoreo_territorial_ump_marcar_bloque(items[[2]], "R3", ctx_r)
  expect_false(monitoreo_territorial_manzana_mide_deficit(t3))
  expect_true(monitoreo_territorial_manzana_mide_deficit(r3))
  expect_true(t3$manzana_reservada)
  expect_true(monitoreo_territorial_manzana_origen_subsanacion(t3))
  t3_sin <- monitoreo_territorial_ump_marcar_bloque(items[[1]], "R3", list())
  expect_false(monitoreo_territorial_manzana_origen_subsanacion(t3_sin))
  expect_identical(monitoreo_territorial_ump_rotulo(list(list(tipo_manzana = "titular", ump = "43")), "T3"), "43")
})

test_that("8: el GPS de la jornada se agrupa por la UMP reportada y señala el punto que no calza", {
  geo <- data.frame(
    advance_block_id = c("R1", "R1", "T2", ""), declared_ump_raw = c("1", "1", "2", "99"),
    gps_effective_nearest_block_id = c("R1", "T2", "T2", ""), nearest_block_id = c("R1", "T2", "T2", ""),
    geo_estado = c("geo_ok", "geo_ok", "geo_ok", "geo_sin_gps"), stringsAsFactors = FALSE)
  out <- monitoreo_territorial_gps_jornada_marcar(geo, .mu_bloques())
  expect_identical(out$recorrido_grupo, c("T1", "T1", "T2", "sin_ump"))
  expect_identical(out$ump_no_calza, c(FALSE, TRUE, FALSE, TRUE))
  expect_identical(out$ump_no_calza_motivo, c("", "gps_en_otra_ump", "", "ump_reportada_fuera_de_muestra"))
})

test_that("persistencia: declarar pide motivo, decidir valida la opción y la UMP debe ser titular de la fase", {
  g <- list(declaraciones = list(), decisiones = list())
  expect_error(monitoreo_territorial_manzana_uso_aplicar(g, list(accion = "declarar", ump_id = "T1", sustituir = TRUE), c("T1")),
               class = "api_error")
  out <- monitoreo_territorial_manzana_uso_aplicar(g, list(accion = "declarar", ump_id = "T1", sustituir = TRUE, motivo = "Vivienda cerrada"), c("T1"))
  expect_true(out$declaraciones$T1$sustituir)
  expect_error(monitoreo_territorial_manzana_uso_aplicar(g, list(accion = "decidir", ump_id = "T1", decision = "borrar"), c("T1")),
               class = "api_error")
  expect_error(monitoreo_territorial_manzana_uso_aplicar(g, list(accion = "decidir", ump_id = "X9", decision = "reservar"), c("T1")),
               class = "api_error")
  out <- monitoreo_territorial_manzana_uso_aplicar(out, list(accion = "decidir", ump_id = "T1", decision = "reservar"), c("T1"),
                                                     consultas = list(T1 = list(manzana_en_uso = "R1", manzana_fuera_de_uso = "T1")))
  expect_identical(out$decisiones$T1$decision, "reservar")
  expect_identical(out$decisiones$T1$manzana_fuera_de_uso, "T1")
  # Sin consulta abierta no hay nada que decidir: 400 con su código registrado.
  sin <- tryCatch(monitoreo_territorial_manzana_uso_aplicar(out, list(accion = "decidir", ump_id = "T1", decision = "reservar"), c("T1"),
                                                           consultas = list()), api_error = function(e) e)
  expect_identical(sin$code, "E_MONITOREO_TERRITORIAL_MANZANA_ACCION_INVALIDA")
  expect_identical(sin$details$motivo, "sin_consulta")
  out <- monitoreo_territorial_manzana_uso_aplicar(out, list(accion = "deshacer", ump_id = "T1", que = "decision"), c("T1"))
  expect_null(out$decisiones$T1)
  expect_true(out$declaraciones$T1$sustituir)
  # Lo guardado se normaliza: un .pulso sin la clave se lee vacío; una decisión inválida no entra.
  n <- monitoreo_territorial_manzana_uso_normalizar(list(field = list(decisiones = list(T1 = list(decision = "otra")))))
  expect_identical(n$schema, "monitoreo_territorial_manzana_uso_v1")
  expect_length(n$field$decisiones, 0L)
})

test_that("HTTP: declarar y decidir sobre una UMP de acnur_acg persiste por fase, marca el proyecto y responde con su código", {
  path <- reference_project_path("acnur_acg")
  testthat::skip_if_not(file.exists(path))
  copia <- withr::local_tempfile(fileext = ".pulso")
  file.copy(path, copia); Sys.chmod(copia, mode = "0644")
  sid <- suppressMessages(load_pulso(copia))$session_id
  withr::defer(session_delete(sid))
  pr <- mount_monitoreo_territorial_manzana_uso(plumber::pr())
  g <- .hre_call(pr, sid, "GET", "/api/monitoreo/territorial/manzana-en-uso")
  expect_identical(g$status, 200L)
  expect_identical(unlist(g$body$schema), "monitoreo_territorial_manzana_uso_v1")
  fase <- unlist(g$body$fase)
  # UMP 15011700400053C: titular con 1 caso y su reemplazo con 8 (consulta de casos en ambas manzanas).
  p <- .hre_call(pr, sid, "POST", "/api/monitoreo/territorial/manzana-en-uso",
                 body = .hre_json(list(accion = "decidir", ump_id = "15011700400053C", decision = "reservar", motivo = "La titular se visitó por error")))
  expect_identical(p$status, 200L)
  expect_identical(unlist(p$body$decisiones[["15011700400053C"]]$decision), "reservar")
  expect_true(isTRUE(session_get(sid)$project_dirty))
  guardado <- monitoreo_territorial_manzana_uso_fase(session_get(sid), fase)
  expect_identical(guardado$decisiones[["15011700400053C"]]$decision, "reservar")
  # Un reemplazo no es una UMP: 404 con su código.
  mal <- .hre_call(pr, sid, "POST", "/api/monitoreo/territorial/manzana-en-uso",
                   body = .hre_json(list(accion = "decidir", ump_id = "150117003000170", decision = "reservar")))
  expect_identical(mal$status, 404L)
  expect_identical(unlist(mal$body$error$code %||% mal$body$code), "E_MONITOREO_TERRITORIAL_MANZANA_UMP_DESCONOCIDA")
  sin_motivo <- .hre_call(pr, sid, "POST", "/api/monitoreo/territorial/manzana-en-uso",
                          body = .hre_json(list(accion = "declarar", ump_id = "150103014000020", sustituir = TRUE)))
  expect_identical(sin_motivo$status, 400L)
  expect_identical(unlist(sin_motivo$body$error$code %||% sin_motivo$body$code), "E_MONITOREO_TERRITORIAL_MANZANA_MOTIVO_REQUERIDO")
  # El contexto territorial lleva lo decidido al motor.
  s <- session_get(sid)
  cfg <- monitoreo_normalize_config(s$monitoreo_config, s$monitoreo_snapshot$data)
  ctx <- .monitoreo_territorial_context(sid, cfg, phase = fase)
  expect_identical(ctx$manzana_uso$decisiones[["15011700400053C"]]$decision, "reservar")
  expect_identical(ctx$manzana_uso$asignacion_estado, "sin_campana")
  # Guardar y abrir el .pulso conserva lo decidido.
  destino <- withr::local_tempfile(fileext = ".pulso")
  suppressMessages(build_pulso(sid, destino, project_name = "prueba", allow_empty_overwrite = TRUE))
  sid2 <- suppressMessages(load_pulso(destino))$session_id
  withr::defer(session_delete(sid2))
  expect_identical(monitoreo_territorial_manzana_uso_fase(session_get(sid2), fase)$decisiones[["15011700400053C"]]$decision, "reservar")
})

test_that("el endpoint queda fuera del modo público", {
  expect_false(any(grepl("/api/monitoreo/territorial/manzana-en-uso", PUBLIC_MODE_WHITELIST, fixed = TRUE)))
})

test_that("acnur_acg: 17 reemplazos de Chorrillos con hoja corrida van con su titular y 11 UMP muestran el reemplazo", {
  path <- reference_project_path("acnur_acg")
  testthat::skip_if_not(file.exists(path))
  copia <- withr::local_tempfile(fileext = ".pulso")
  file.copy(path, copia); Sys.chmod(copia, mode = "0644")
  sid <- suppressMessages(load_pulso(copia))$session_id
  withr::defer(session_delete(sid))
  s <- session_get(sid)
  cfg <- monitoreo_normalize_config(s$monitoreo_config, s$monitoreo_snapshot$data)
  fase <- cfg$territorial$active_route_phase
  data <- .monitoreo_territorial_filter_data_for_phase(s$monitoreo_snapshot$data, cfg, phase = fase)
  ctx <- .monitoreo_territorial_context(sid, cfg, phase = fase)
  r <- monitoreo_territorial_reportes(data, cfg, ctx, report_scope = "advance_summary")
  qp <- r$route_quota_progress
  hoja_de <- stats::setNames(vapply(qp$blocks, function(b) as.character(b$ump %||% ""), ""), vapply(qp$blocks, function(b) b$id_manzana, ""))
  ch <- Filter(function(b) identical(b$distrito, "CHORRILLOS") && identical(b$tipo_manzana, "reemplazo"), qp$blocks)
  corridos <- Filter(function(b) !identical(as.character(b$ump), unname(hoja_de[b$titular_id_manzana])), ch)
  expect_length(corridos, 17L)   # con la clave por hoja caían en la UMP vecina
  expect_true(all(vapply(corridos, function(b) identical(b$ump_id, b$titular_id_manzana), TRUE)))
  uso <- r$advance$manzana_en_uso
  # 11 inferidas (titular sin casos). Las 5 con casos en las dos siguen con la titular hasta que coordinación declare
  # (revisión de Z24, B3; antes 3 de ellas pasaban al reemplazo por mayoría y daban 14).
  expect_identical(uso$resumen$sustituidas, 11L)
  expect_identical(uso$resumen$sin_declaracion, 5L)
  expect_identical(uso$resumen$consultas_pendientes, 5L)
  bp <- r$advance$block_progress
  expect_length(bp, 150L)
  sust <- Filter(function(f) identical(f$en_uso_tipo, "reemplazo"), bp)
  expect_length(sust, 11L)
  expect_true(all(vapply(sust, function(f) identical(f$tipo_manzana, "reemplazo") && identical(f$en_uso_rotulo, "Reemplazo"), TRUE)))
  # Ninguna titular sustituida queda como incompleta en la bandeja.
  incompletas <- .monitoreo_territorial_incomplete_block_cases(bp)
  sustituidas <- vapply(sust, function(f) f$ump_id, "")
  expect_false(any(vapply(incompletas, function(x) x$id_manzana %in% sustituidas, TRUE)))
  # Subsanaciones: ningún déficit en una manzana fuera de uso.
  en_uso <- vapply(Filter(function(b) isTRUE(b$operational_group_selected), qp$blocks), function(b) b$id_manzana, "")
  deficit <- unique(vapply(r$operational_adjustments$deficits, function(d) d$target_block_id %||% "", ""))
  expect_true(all(deficit %in% en_uso))
  # Cada UMP se atribuye una sola vez: la suma de UMP por encuestador son las UMP con casos.
  con <- Filter(function(u) u$cuentan > 0L, uso$ump)
  expect_identical(sum(table(vapply(con, function(u) u$encuestador$codigo, ""))), length(con))
  # Equipo: la suma de UMP por encuestador son las 150 UMP, cada una una vez (antes 207 manzanas tocadas).
  pa <- r$production_annulments
  expect_identical(sum(vapply(pa$responsibles, function(x) x$umps, 0L)), pa$umps_resumen$atribuidas)
  expect_identical(pa$umps_resumen$total, 150L)
  expect_identical(pa$umps_resumen$atribuidas + pa$umps_resumen$a_codigos_sin_fila + pa$umps_resumen$sin_atribuir, 150L)
})
