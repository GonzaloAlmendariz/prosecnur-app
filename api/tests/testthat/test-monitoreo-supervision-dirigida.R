# Supervisión dirigida del telefónico (decisión de Gonzalo, 2026-11-17): la
# ronda lleva siempre a los sospechosos (cortas, efectivas sin envío y marcados
# por el analista) y sortea el resto. Fixture sintético: operadores "Op-0N",
# códigos DIR-0xx y proGres XYZ-26-8xxxxx inventados. Sin red.

dir_efectivas <- function(n = 20L, desde = 1L, cortas = integer(0)) {
  idx <- seq(desde, length.out = n)
  data.frame(
    CodPulso = sprintf("DIR-%03d", idx), Actor = "Norte",
    `Responsable plataforma` = rep(c("Op-01", "Op-01", "Op-02", "Op-03"), length.out = n),
    `Fecha Kobo` = sprintf("2026-11-%02d", 1L + (idx %% 15L)),
    `Duración segundos` = ifelse(idx %in% cortas, 240, 900),
    `Estado duración` = ifelse(idx %in% cortas, "corto", "esperada"),
    `Response ID` = sprintf("V%03d", idx), check.names = FALSE, stringsAsFactors = FALSE
  )
}

dir_base <- function(...) .monitoreo_supervision_base(dir_efectivas(...), list(monitoreo_profile = list()))

# Dos casos que la hoja marca Efectivo sin envío y uno que se sacó ("No cuenta").
dir_discrepancias <- function() {
  data.frame(
    Sentido = c("hoja_sin_kobo", "hoja_sin_kobo", "kobo_sin_hoja"),
    CodPulso = c("DIR-901", "DIR-902", "DIR-950"), proGres = c("XYZ-26-800901", "", ""),
    Responsable = c("Op-02", "Sin responsable", "Op-01"), `Fecha Kobo` = c("", "", "2026-11-04"),
    `Enumerador Kobo` = c("", "", "Op-01"), `Response ID` = c("", "", "V950"),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

dir_cfg <- function() list(supervision_n = 6L, supervision_seed = 20260514L, monitoreo_profile = list())

dir_ronda <- function(base, guardadas = list(), ..., semilla = 11L) {
  .monitoreo_supervision_ronda_nueva(base, guardadas, dir_cfg(), semilla = semilla, ahora = "2026-11-17T10:00:00Z",
                                     externos = .monitoreo_supervision_externos(dir_discrepancias(), base), ...)
}

test_that("corta es la regla de esEnvioCorto: estado corto o muy corto, o menos de 300 s", {
  expect_identical(
    .monitoreo_supervision_es_corta(c("muy_corto", "corto", "esperada", "", "", "larga", "Corto"), c("", "", "120", "299.9", "300", "", "1,200")),
    c(TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, TRUE)
  )
  # Un código con dos envíos es corto si uno lo es; la base guarda la bandera.
  ef <- rbind(dir_efectivas(4L), transform(dir_efectivas(1L, desde = 2L, cortas = 2L), `Response ID` = "V002b", check.names = FALSE))
  base <- .monitoreo_supervision_base(ef, list(monitoreo_profile = list()))
  expect_identical(nrow(base), 4L)
  expect_identical(base$Corta, c(FALSE, TRUE, FALSE, FALSE))
})

test_that("los sospechosos entran siempre y el resto se sortea hasta el 30 % por defecto", {
  base <- dir_base(n = 40L, cortas = c(3L, 17L, 29L))
  r <- dir_ronda(base, marcados = "DIR-008")
  expect_identical(r$porcentaje, 30)
  expect_identical(r$cantidad, 12L) # ceiling(40 × 30 %)
  expect_identical(r$seleccion, "dirigida")
  casos <- r$casos
  motivo <- stats::setNames(casos$motivo_seleccion, casos$CodPulso)
  expect_identical(unname(motivo[c("DIR-003", "DIR-017", "DIR-029")]), rep("corta", 3L))
  expect_identical(unname(motivo[c("DIR-901", "DIR-902")]), rep("efectiva_sin_envio", 2L))
  expect_identical(unname(motivo[["DIR-008"]]), "marcado")
  # La sacada ("No cuenta") no es sospechosa por sí sola.
  expect_false("DIR-950" %in% casos$CodPulso)
  # 6 por sospecha + 6 al azar = 12, con mínimo 1 por operador en el azar.
  conteo <- .monitoreo_supervision_conteo_motivos(casos)
  expect_identical(conteo, c(corta = 3L, efectiva_sin_envio = 2L, marcado = 1L, sospecha = 0L, aleatorio = 6L))
  expect_identical(nrow(casos), 12L)
  azar <- casos[casos$motivo_seleccion == "aleatorio", ]
  expect_setequal(unique(azar$Enumerador), c("Op-01", "Op-02", "Op-03"))
  expect_false(any(azar$CodPulso %in% c("DIR-003", "DIR-017", "DIR-029", "DIR-008")))
  expect_identical(sum(r$reparto$Casos), nrow(azar))
  # Origen dice quién eligió; los sospechosos van primero, por motivo.
  expect_identical(unique(casos$Origen), c("sospecha", "analista", "sorteo"))
  expect_identical(casos$N, seq_len(12L))
  expect_identical(casos$motivo_seleccion[1:6], c(rep("corta", 3L), rep("efectiva_sin_envio", 2L), "marcado"))
  # La hoja sin envío entra con su responsable y su proGres.
  sin_envio <- casos[casos$CodPulso == "DIR-902", ]
  expect_identical(sin_envio$Enumerador, "Sin enumerador")
  expect_identical(casos$proGres[casos$CodPulso == "DIR-901"], "XYZ-26-800901")
  expect_identical(.monitoreo_supervision_linea_motivos(conteo), "6 por sospecha (3 cortas, 2 sin envío, 1 marcado) y 6 al azar")
})

test_that("un caso con varios motivos lleva el primero y la lista completa", {
  base <- dir_base(n = 20L, cortas = 5L)
  r <- dir_ronda(base, marcados = c("DIR-005", "DIR-901"))
  uno <- r$casos[r$casos$CodPulso == "DIR-005", ]
  expect_identical(uno$motivo_seleccion, "corta")
  expect_identical(uno$motivos, "corta|marcado")
  dos <- r$casos[r$casos$CodPulso == "DIR-901", ]
  expect_identical(dos$motivos, "efectiva_sin_envio|marcado")
  expect_identical(sum(r$casos$CodPulso == "DIR-005"), 1L)
  # En el payload, `motivos` viaja como lista.
  pay <- .monitoreo_supervision_ronda_payload(r)
  caso <- Filter(function(c) identical(c$CodPulso, "DIR-005"), pay$casos)[[1]]
  expect_identical(caso$motivos, list("corta", "marcado"))
  expect_identical(pay$por_motivo$corta, 1L)
})

test_that("el relleno al azar es reproducible con la semilla de la ronda", {
  base <- dir_base(n = 60L, cortas = c(2L, 9L))
  a <- dir_ronda(base, semilla = 31L)
  b <- dir_ronda(base, semilla = 31L)
  otra <- dir_ronda(base, semilla = 32L)
  expect_identical(a$casos$CodPulso, b$casos$CodPulso)
  azar <- function(r) r$casos$CodPulso[r$casos$motivo_seleccion == "aleatorio"]
  expect_false(identical(azar(a), azar(otra)))
  # Los sospechosos no dependen de la semilla.
  expect_identical(setdiff(a$casos$CodPulso, azar(a)), setdiff(otra$casos$CodPulso, azar(otra)))
  # Sin semilla: la del proyecto más el número de ronda menos uno.
  expect_identical(dir_ronda(base, semilla = NULL)$semilla, 20260514L)
})

test_that("si los sospechosos superan el tamaño, entran todos y el azar solo pone uno por operador", {
  base <- dir_base(n = 20L, cortas = c(1:8))
  r <- dir_ronda(base, porcentaje = 10, marcados = c("DIR-010", "DIR-011"))
  expect_identical(r$cantidad, 2L) # ceiling(20 × 10 %)
  conteo <- .monitoreo_supervision_conteo_motivos(r$casos)
  expect_identical(conteo[["corta"]], 8L)
  expect_identical(conteo[["efectiva_sin_envio"]], 2L)
  expect_identical(conteo[["marcado"]], 2L)
  azar <- r$casos[r$casos$motivo_seleccion == "aleatorio", ]
  expect_identical(nrow(azar), 3L) # uno por cada operador con efectivas nuevas no sospechosas
  expect_setequal(azar$Enumerador, c("Op-01", "Op-02", "Op-03"))
  expect_true(all(r$reparto$`Mínimo`))
  expect_identical(nrow(r$casos), 15L)
  # Con 0 % no se sortea nada: solo los sospechosos.
  cero <- dir_ronda(base, porcentaje = 0)
  expect_true(all(cero$casos$motivo_seleccion != "aleatorio"))
  expect_identical(nrow(cero$casos), 10L)
})

test_that("nunca se repite un caso: lo supervisado no vuelve como sospechoso ni como marcado", {
  base1 <- dir_base(n = 20L, cortas = c(4L, 12L))
  r1 <- dir_ronda(base1)
  guardadas <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(r1)))
  base2 <- dir_base(n = 30L, cortas = c(4L, 12L, 25L))
  r2 <- dir_ronda(base2, guardadas)
  expect_identical(r2$numero, 2L)
  expect_identical(r2$universo, 10L)
  expect_false(any(r2$casos$CodPulso %in% r1$casos$CodPulso))
  expect_identical(r2$casos$CodPulso[r2$casos$motivo_seleccion == "corta"], "DIR-025")
  # Un marcado que ya salió no es error: se ignora en la selección y se consume al guardar.
  ya <- r1$casos$CodPulso[[1]]
  r2b <- dir_ronda(base2, guardadas, marcados = ya)
  expect_false(ya %in% r2b$casos$CodPulso)
  consumo <- .monitoreo_supervision_marcados_consumir(list(list(codigo = ya, nota = "", marcado_en = "")),
                                                       c(guardadas, list(r2b)))
  expect_length(consumo$quedan, 0L)
  # Agregado a mano que ya salió: 409, como antes.
  err <- tryCatch(dir_ronda(base2, guardadas, agregados = ya), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_REPETIDO")
  # Un marcado que ya no está en el corte: 409 con la causa.
  err <- tryCatch(dir_ronda(base2, guardadas, marcados = "DIR-777"), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_MARCADO_AUSENTE")
  expect_equal(err$status, 409)
})

test_that("marcar: idempotente, por clave, 422 si no está en el corte y 409 si ya salió", {
  base <- dir_base(n = 10L)
  conocidos <- .monitoreo_supervision_conocidos(base, .monitoreo_supervision_externos(dir_discrepancias(), base))
  m <- monitoreo_supervision_marcar(list(), "dir 003", nota = "Respuestas iguales", conocidos = conocidos, ahora = "t1")
  expect_true(m$cambio)
  expect_identical(m$marcado, list(codigo = "DIR-003", nota = "Respuestas iguales", marcado_en = "t1"))
  otra <- monitoreo_supervision_marcar(m$marcados, "DIR-003", conocidos = conocidos, ahora = "t2")
  expect_false(otra$cambio)
  expect_length(otra$marcados, 1L)
  expect_identical(otra$marcados[[1]]$marcado_en, "t1")
  nota <- monitoreo_supervision_marcar(m$marcados, "DIR003", nota = "Otra nota", conocidos = conocidos)
  expect_true(nota$cambio)
  expect_identical(nota$marcados[[1]]$nota, "Otra nota")
  # Un caso de la hoja sin envío también se marca; por Response ID, la efectiva.
  expect_identical(monitoreo_supervision_marcar(list(), "DIR-902", conocidos = conocidos)$marcado$codigo, "DIR-902")
  expect_identical(monitoreo_supervision_marcar(list(), "V007", conocidos = conocidos)$marcado$codigo, "DIR-007")
  err <- tryCatch(monitoreo_supervision_marcar(list(), "NO-EXISTE", conocidos = conocidos), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_MARCADO_DESCONOCIDO")
  expect_equal(err$status, 422)
  err <- tryCatch(monitoreo_supervision_marcar(list(), "DIR-003", conocidos = conocidos, ya = "dir003"), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_REPETIDO")
  err <- tryCatch(monitoreo_supervision_marcar(list(), "  ", conocidos = conocidos), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_MARCADO_CODIGO")
  fuera <- monitoreo_supervision_desmarcar(nota$marcados, "dir-003")
  expect_true(fuera$quitado)
  expect_length(fuera$marcados, 0L)
  expect_false(monitoreo_supervision_desmarcar(list(), "DIR-003")$quitado)
})

test_that("marcar varios casos conserva los anteriores y dice cuáles no se pudieron marcar", {
  conocidos <- .monitoreo_supervision_conocidos(dir_base(6L))
  previos <- list(list(codigo = "DIR-001", nota = "Voz distinta", marcado_en = "t1"))
  hecho <- monitoreo_supervision_marcar_varios(previos, c("DIR-001", "DIR-002", "DIR-003", "DIR-777"), conocidos,
                                               ya = .monitoreo_nombre_clave("DIR-003"))
  expect_identical(vapply(hecho$marcados, `[[`, "", "codigo"), c("DIR-001", "DIR-002"))
  expect_identical(hecho$marcados[[1]]$nota, "Voz distinta")
  expect_identical(vapply(hecho$omitidos, `[[`, "", "codigo"), c("DIR-003", "DIR-777"))
  expect_match(hecho$omitidos[[1]]$motivo, "ya se supervisó")
  expect_identical(.monitoreo_supervision_marcados_codigos_de(list(codigos = list("A", " A ", "", "B"))), c("A", "B"))
})

test_that("los marcados que entraron a la ronda salen de la lista; los demás quedan", {
  base <- dir_base(n = 20L)
  marcados <- list(list(codigo = "DIR-002", nota = "a", marcado_en = "t"), list(codigo = "DIR-901", nota = "", marcado_en = "t"))
  r <- dir_ronda(base, marcados = "DIR-002")
  consumo <- .monitoreo_supervision_marcados_consumir(marcados, list(r))
  # DIR-901 también entró, por sin envío: sale aunque no se pasara como marcado.
  expect_setequal(vapply(consumo$consumidos, function(m) m$codigo, ""), c("DIR-002", "DIR-901"))
  expect_length(consumo$quedan, 0L)
  solo <- .monitoreo_supervision_marcados_consumir(list(list(codigo = "DIR-019", nota = "", marcado_en = "t")), list(r))
  expect_identical(length(solo$quedan), as.integer(!"DIR-019" %in% r$casos$CodPulso))
})

test_that("una ronda de un .pulso anterior sin motivo se lee como aleatorio (o marcado si la agregó el analista)", {
  vieja <- list(
    numero = 1L, generada_el = "2026-10-24T10:00:00Z", semilla = 7L, porcentaje = 10, cantidad = 2L, universo = 20L,
    casos = data.frame(N = 1:3, CodPulso = c("DIR-001", "DIR-002", "DIR-003"), proGres = "", Enumerador = "Op-01",
                       `Categoría` = "", `Fecha Kobo` = "", `Response ID` = "", Origen = c("sorteo", "sorteo", "analista"),
                       check.names = FALSE, stringsAsFactors = FALSE),
    reparto = data.frame()
  )
  r <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(vieja)))[[1]]
  expect_identical(r$seleccion, "sorteo")
  expect_identical(r$casos$motivo_seleccion, c("aleatorio", "aleatorio", "marcado"))
  expect_identical(r$casos$motivos, c("aleatorio", "aleatorio", "marcado"))
  # Normalizar dos veces no cambia nada.
  expect_identical(.monitoreo_supervision_rondas_normalizar(list(rondas = list(r))), list(r))
  df <- .monitoreo_supervision_rondas_df(list(r))
  expect_identical(df$`Selección`, "sorteo")
  expect_identical(c(df$Cortas, df$`Sin envío`, df$Marcados, df$`Sospecha sin motivo`, df$`Al azar`), c(0L, 0L, 1L, 0L, 2L))
  # Un caso con Origen "sospecha" que perdió su motivo no se lee como al azar.
  sin_motivo <- vieja
  sin_motivo$casos$Origen <- c("sospecha", "sorteo", "analista")
  r2 <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(sin_motivo)))[[1]]
  expect_identical(r2$casos$motivo_seleccion, c("sospecha", "aleatorio", "marcado"))
  conteo <- .monitoreo_supervision_conteo_motivos(r2$casos)
  expect_identical(conteo[["sospecha"]], 1L)
  expect_identical(.monitoreo_supervision_linea_motivos(conteo), "2 por sospecha (0 cortas, 0 sin envío, 1 marcado, 1 sin motivo registrado) y 1 al azar")
  # El lote de una ronda vieja dice lo de siempre; el de una dirigida, la línea de motivos.
  expect_match(.monitoreo_supervision_lote_criterio(r), "1 agregado por el analista")
  nueva <- dir_ronda(dir_base(n = 20L, cortas = 3L))
  expect_match(.monitoreo_supervision_lote_criterio(nueva), "30 % de 20 efectivas nuevas, por enumerador con mínimo 1: 3 por sospecha \\(1 corta, 2 sin envío, 0 marcados\\)")
})

test_that("la vista previa cuenta los marcados que ya eran sospechosos", {
  base <- dir_base(n = 20L, cortas = c(3L, 6L))
  ctx <- list(base = base, rondas = list(), cfg = dir_cfg(), externos = NULL, avisos = character(0))
  corta <- base$CodPulso[base$Corta][[1]]
  otra <- base$CodPulso[!base$Corta][[1]]
  previa <- .monitoreo_supervision_previa(ctx, marcados = c(corta, otra))
  expect_identical(previa$por_motivo$corta, 2L)
  expect_identical(previa$por_motivo$marcado, 1L)
  expect_identical(previa$marcados_con_sospecha, 1L)
  expect_identical(.monitoreo_supervision_previa(ctx)$marcados_con_sospecha, 0L)
})

test_that("los bloques publican el motivo por caso y la cuenta por ronda", {
  ef <- dir_efectivas(n = 20L, cortas = c(6L, 14L))
  base <- .monitoreo_supervision_base(ef, dir_cfg())
  r1 <- dir_ronda(base)
  cfg <- .monitoreo_supervision_rondas_en_cfg(dir_cfg(), list(monitoreo_supervision_rondas = list(rondas = list(r1))))
  b <- .monitoreo_supervision_estratificada_blocks(ef, cfg)
  b <- stats::setNames(b, vapply(b, function(x) x$id, ""))
  casos <- do.call(rbind, lapply(b$supervision_casos$rows, as.data.frame, check.names = FALSE))
  expect_identical(casos$CodPulso, r1$casos$CodPulso)
  expect_identical(casos$Motivo, r1$casos$motivo_seleccion)
  rondas <- b$supervision_rondas$rows[[1]]
  expect_identical(rondas$`Selección`, "dirigida")
  expect_identical(c(rondas$Cortas, rondas$`Sin envío`, rondas$Marcados), c(2L, 2L, 0L))
  base_b <- do.call(rbind, lapply(b$supervision_base$rows, as.data.frame, check.names = FALSE))
  expect_identical(sum(base_b$Corta), 2L)
})

test_that("monitoreo_supervision_marcados viaja en el .pulso ida y vuelta", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  marcados <- list(list(codigo = "DIR-004", nota = "Duración rara", marcado_en = "2026-11-17T10:00:00Z"))
  session_set(sid, "monitoreo_supervision_marcados", marcados)
  destino <- tempfile(fileext = ".pulso")
  on.exit(unlink(destino), add = TRUE)
  expect_true(build_pulso(sid, destino, project_name = "Marcados")$ok)
  sid2 <- load_pulso(destino)$session_id
  on.exit(session_delete(sid2), add = TRUE)
  expect_identical(.monitoreo_supervision_marcados_de_sesion(session_get(sid2)), marcados)
  # Un .pulso anterior no la trae: lista vacía.
  expect_identical(.monitoreo_supervision_marcados_de_sesion(list()), list())
})

test_that("acnur_pdm: los sospechosos del corte entran a la ronda y los marcados se consumen", {
  pulso <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_pdm", "acnur_pdm.pulso")
  skip_if_not(file.exists(pulso), "acnur_pdm.pulso no esta en inst/reference_projects")
  sid <- load_pulso(pulso)$session_id
  on.exit(session_delete(sid), add = TRUE)
  ctx <- .monitoreo_supervision_contexto(sid)
  expect_identical(nrow(ctx$externos[ctx$externos$`Sin envío`, ]), 3L)
  marcado <- ctx$base$CodPulso[!ctx$base$Corta][[1]]
  previa <- .monitoreo_supervision_previa(ctx, marcados = marcado)
  r <- .monitoreo_supervision_ronda_nueva(ctx$base, ctx$rondas, ctx$cfg, porcentaje = 30, externos = ctx$externos,
                                          marcados = marcado)
  conteo <- .monitoreo_supervision_conteo_motivos(r$casos)
  expect_identical(previa$por_motivo, as.list(conteo))
  expect_identical(conteo[["corta"]], sum(ctx$base$Corta))
  expect_identical(conteo[["efectiva_sin_envio"]], 3L)
  expect_identical(conteo[["marcado"]], 1L)
  expect_gte(nrow(r$casos), r$cantidad)
})

test_that("HTTP: marcados vacíos, marcar sin corte, código vacío y quitar lo que no está", {
  srv <- http_contract_server()
  sid <- http_post_json(srv, "/api/session", body = list(fresh = TRUE))$json$session_id
  vacios <- http_get(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid)
  expect_identical(vacios$status, 200L)
  expect_length(vacios$json$marcados, 0L)
  sin_codigo <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list(codigo = " "))
  expect_identical(sin_codigo$status, 400L)
  expect_identical(sin_codigo$json$error$code, "E_MONITOREO_SUPERVISION_MARCADO_CODIGO")
  sin_corte <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list(codigo = "X1"))
  expect_identical(sin_corte$status, 409L)
  expect_identical(sin_corte$json$error$code, "E_MONITOREO_NO_SNAPSHOT")
  quitar <- http_delete_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list(codigo = "X1"))
  expect_identical(quitar$status, 200L)
  expect_false(isTRUE(quitar$json$quitado))
  quitar_vacio <- http_delete_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list())
  expect_identical(quitar_vacio$json$error$code, "E_MONITOREO_SUPERVISION_MARCADO_CODIGO")
})

test_that("HTTP: con el demo telefónico, marcar, 422 por código ajeno, vista previa y ronda que consume", {
  srv <- http_contract_server()
  pulso <- testthat::test_path("..", "..", "inst", "reference_projects", "demo_telefonico", "demo_telefonico.pulso")
  skip_if_not(file.exists(pulso), "sin el proyecto demo_telefonico")
  copia <- withr::local_tempdir()
  file.copy(pulso, file.path(copia, "ref.pulso"))
  abierto <- http_post_json(srv, "/api/project/open", body = list(path = file.path(copia, "ref.pulso")))
  expect_identical(abierto$status, 200L)
  sid <- abierto$json$session_id
  ajeno <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list(codigo = "NO-ES-DEL-ESTUDIO"))
  expect_identical(ajeno$status, 422L)
  expect_identical(ajeno$json$error$code, "E_MONITOREO_SUPERVISION_MARCADO_DESCONOCIDO")
  previa <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/ronda/previa", sid = sid, body = list())
  expect_identical(previa$status, 200L)
  expect_identical(as.numeric(previa$json$previa$porcentaje), 30)
  # Un código del corte que no salió en una ronda ni es sospechoso: del mismo demo, cargado aquí.
  local_sid <- load_pulso(pulso)$session_id
  on.exit(session_delete(local_sid), add = TRUE)
  ctx <- .monitoreo_supervision_contexto(local_sid)
  ya <- .monitoreo_supervision_ya_supervisados(ctx$rondas)
  libres <- ctx$base$CodPulso[!ctx$base$Corta & !.monitoreo_nombre_clave(ctx$base$CodPulso) %in% ya]
  skip_if(!length(libres), "el demo no tiene efectivas sin supervisar")
  candidato <- libres[[1]]
  marcar <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list(codigo = candidato, nota = "Duración rara"))
  expect_identical(marcar$status, 200L)
  expect_identical(marcar$json$marcado$nota, "Duración rara")
  dos <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid, body = list(codigo = candidato))
  expect_length(dos$json$marcados, 1L)
  ronda <- http_post_json(srv, "/api/monitoreo/telefonico/supervision/ronda", sid = sid, body = list(porcentaje = 30))
  expect_identical(ronda$status, 200L)
  # Guardar la ronda no arma el estado completo: el frente lo pide detrás, sin bloquear el diálogo.
  expect_null(ronda$json$state)
  expect_true(length(ronda$json$supervisados) >= length(ronda$json$ronda$casos))
  nueva <- ronda$json$ronda
  caso <- Filter(function(c) identical(c$CodPulso, marcar$json$marcado$codigo), nueva$casos)
  expect_length(caso, 1L)
  expect_true("marcado" %in% unlist(caso[[1]]$motivos))
  expect_length(ronda$json$marcados, 0L)
  despues <- http_get(srv, "/api/monitoreo/telefonico/supervision/marcados", sid = sid)
  expect_length(despues$json$marcados, 0L)
  ya <- Filter(function(x) identical(x$codigo, marcar$json$marcado$codigo), despues$json$supervisados)
  expect_identical(as.integer(ya[[1]]$ronda), as.integer(nueva$numero))
})

test_that("la nota de un marcado pasa por el gate de PII y el anonimizador la vacía", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "monitoreo_supervision_marcados", list(
    list(codigo = "DIR-004", nota = "Dijo que la llamó jperez@pucp.edu.pe", marcado_en = "2026-11-17T10:00:00Z"),
    list(codigo = "DIR-005", nota = "", marcado_en = "2026-11-17T10:05:00Z")
  ))
  origen <- tempfile(fileext = ".pulso")
  destino <- tempfile(fileext = ".pulso")
  on.exit(unlink(c(origen, destino)), add = TRUE)
  expect_true(build_pulso(sid, origen, project_name = "Marcados con nota")$ok)
  hallazgos <- pulso_detectar_pii(origen)
  expect_true(any(hallazgos$ruta == "state$monitoreo_supervision_marcados" & hallazgos$tipo == "correo"))
  pulso_anonimizar_archivo(origen, destino, sal = "sal-marcados", slug = "marcados")
  expect_equal(nrow(pulso_detectar_pii(destino)), 0L)
  dir <- tempfile()
  zip::unzip(destino, exdir = dir)
  marcados <- .monitoreo_supervision_marcados_normalizar(readRDS(file.path(dir, "state.rds"))$monitoreo_supervision_marcados)
  expect_identical(vapply(marcados, function(m) m$codigo, ""), c("DIR-004", "DIR-005"))
  expect_identical(vapply(marcados, function(m) m$nota, ""), c("", ""))
})

test_that("la nota tiene tope de largo", {
  base <- dir_base(n = 5L)
  conocidos <- .monitoreo_supervision_conocidos(base)
  larga <- strrep("a", .MONITOREO_SUPERVISION_NOTA_MAX + 1L)
  err <- tryCatch(monitoreo_supervision_marcar(list(), "DIR-001", nota = larga, conocidos = conocidos), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_MARCADO_NOTA")
  expect_equal(err$status, 400)
  justa <- strrep("a", .MONITOREO_SUPERVISION_NOTA_MAX)
  expect_identical(monitoreo_supervision_marcar(list(), "DIR-001", nota = justa, conocidos = conocidos)$marcado$nota, justa)
})

test_that("con la lista de discrepancias en su tope, un marcado que falta se avisa y no bloquea la ronda", {
  base <- dir_base(n = 20L)
  r <- dir_ronda(base, marcados = c("DIR-003", "DIR-777"), externos_truncados = TRUE)
  expect_true("DIR-003" %in% r$casos$CodPulso)
  expect_false("DIR-777" %in% r$casos$CodPulso)
  expect_length(r$avisos, 1L)
  expect_match(r$avisos, "DIR-777 está marcado")
  # El marcado que no entró sigue en la lista.
  consumo <- .monitoreo_supervision_marcados_consumir(list(list(codigo = "DIR-777", nota = "", marcado_en = "t")), list(r))
  expect_length(consumo$quedan, 1L)
  # Sin tope, el mismo caso es un 409 con su causa.
  err <- tryCatch(dir_ronda(base, marcados = "DIR-777"), api_error = function(e) e)
  expect_identical(err$code, "E_MONITOREO_SUPERVISION_MARCADO_AUSENTE")
})

test_that("acnur_pdm: la base sale del reporte ya armado del corte sin rehacerlo, y la caché se suelta", {
  pulso <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_pdm", "acnur_pdm.pulso")
  skip_if_not(file.exists(pulso), "acnur_pdm.pulso no esta en inst/reference_projects")
  sid <- load_pulso(pulso)$session_id
  on.exit(session_delete(sid), add = TRUE)
  # Lo que hace la pestaña al abrirse: arma el reporte del scope telefónico.
  invisible(.monitoreo_state_payload(sid, report_scope = "phone_summary"))
  monitoreo_supervision_corte_invalidate(sid)
  rehecha <- local({
    ctx <- .monitoreo_supervision_contexto(sid)
    monitoreo_supervision_corte_invalidate(sid)
    ctx
  })
  testthat::local_mocked_bindings(.monitoreo_report_phone_blocks = function(...) stop("no debía rehacer el reporte"))
  ctx <- .monitoreo_supervision_contexto(sid)
  expect_identical(ctx$base, rehecha$base)
  expect_identical(ctx$externos, rehecha$externos)
  guardado <- get0(sid, envir = .monitoreo_supervision_corte_cache, inherits = FALSE)
  expect_match(guardado$corte$origen, "^dashboard:")
  # La invalidación general del dashboard y el borrado de la sesión la sueltan.
  .monitoreo_invalidate_dashboard_caches(sid)
  expect_false(exists(sid, envir = .monitoreo_supervision_corte_cache, inherits = FALSE))
  assign(sid, list(clave = "x", corte = list()), envir = .monitoreo_supervision_corte_cache)
  session_delete(sid)
  expect_false(exists(sid, envir = .monitoreo_supervision_corte_cache, inherits = FALSE))
})

test_that("el reparto de una ronda dirigida cuenta todos sus casos por operador, también sin azar", {
  base <- dir_base(n = 20L, cortas = c(1:8))
  r <- dir_ronda(base, porcentaje = 0)
  rep <- .monitoreo_supervision_reparto_de_ronda(r)
  expect_identical(names(rep), c("Enumerador", "Efectivas", "Casos", "Mínimo", "Por sospecha", "Al azar"))
  expect_identical(sum(rep$Casos), nrow(r$casos))
  expect_identical(sum(rep$`Por sospecha`), nrow(r$casos))
  expect_identical(sum(rep$`Al azar`), 0L)
  op1 <- rep[rep$Enumerador == "Op-01", ]
  expect_identical(op1$Casos, sum(r$casos$Enumerador == "Op-01"))
  # El bloque y el payload usan el mismo reparto.
  cfg <- .monitoreo_supervision_rondas_en_cfg(dir_cfg(), list(monitoreo_supervision_rondas = list(rondas = list(r))))
  b <- .monitoreo_supervision_estratificada_blocks(dir_efectivas(n = 20L, cortas = c(1:8)), cfg)
  b <- stats::setNames(b, vapply(b, function(x) x$id, ""))
  bloque <- do.call(rbind, lapply(b$supervision_reparto$rows, as.data.frame, check.names = FALSE))
  expect_identical(sum(bloque$Casos), nrow(r$casos))
  expect_identical(length(.monitoreo_supervision_ronda_payload(r)$reparto), nrow(rep))
  # Una ronda al azar se queda como estaba: el reparto del sorteo.
  vieja <- .monitoreo_supervision_ronda_virtual(base, dir_cfg())
  expect_identical(.monitoreo_supervision_reparto_de_ronda(vieja)$Casos, vieja$reparto$Casos)
})

test_that("los casos que ya salieron en una ronda se publican con su número", {
  base <- dir_base(n = 20L, cortas = 3L)
  r1 <- dir_ronda(base)
  sup <- .monitoreo_supervision_supervisados(list(r1))
  expect_length(sup, nrow(r1$casos))
  uno <- Filter(function(x) identical(x$codigo, "DIR-003"), sup)[[1]]
  expect_identical(uno$ronda, 1L)
  expect_identical(.monitoreo_supervision_supervisados(list()), list())
})
