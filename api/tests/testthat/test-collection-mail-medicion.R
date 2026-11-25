# Medición de envíos de Seguimiento: flujo de respuesta, prueba de horarios por
# recordatorio y prueba de canal. Funciones puras, sin red.

t_utc <- function(x) as.POSIXct(x, tz = "UTC")

# Dos públicos, dos brazos por hora, una campaña personal. 400 personas.
medicion_datos <- function() {
  set.seed(1)
  v <- .mmed_vacias()
  tok <- sprintf("tk%08d", 1:400)
  publico <- rep(c("Estudiantes", "Profesores"), each = 200)
  grupo <- rep(c("A", "B"), 200)
  v$personas <- data.frame(token = tok, publico = publico, grupo = grupo, en_prueba = TRUE,
                           brazo_canal = ifelse(seq_along(tok) %% 5 == 0, "control", "personal"), stringsAsFactors = FALSE)
  v$personas$en_prueba[1:2] <- FALSE
  v$envios <- data.frame(
    campana = c("cmA1", "cmA2", "cmB1", "cmB2", "cmP1"),
    titulo = c("R3 Estudiantes, mañana", "R3 Profesores, mañana", "R3 Estudiantes, tarde", "R3 Profesores, tarde",
               "R4 Egresados, correo personal"),
    enviado = t_utc(c("2026-11-09 14:30:00", "2026-11-09 14:30:00", "2026-11-10 01:00:00", "2026-11-10 01:00:00",
                      "2026-11-11 20:00:00")),
    stringsAsFactors = FALSE)
  camp <- ifelse(grupo == "A", ifelse(publico == "Estudiantes", "cmA1", "cmA2"), ifelse(publico == "Estudiantes", "cmB1", "cmB2"))
  v$recibidos <- rbind(
    data.frame(campana = camp, token = tok, via = "institucional", stringsAsFactors = FALSE),
    data.frame(campana = "cmP1", token = tok[v$personas$brazo_canal == "personal"], via = "personal", stringsAsFactors = FALSE))
  t0 <- v$envios$enviado[match(camp, v$envios$campana)]
  # Completas: grupo A 10 % en 2 h, grupo B 20 % en 2 h; tres completan antes del envío.
  fin <- rep(as.POSIXct(NA, tz = "UTC"), 400)
  a <- which(grupo == "A"); b <- which(grupo == "B")
  fin[a[seq(3, 200, by = 10)]] <- t0[a[seq(3, 200, by = 10)]] + 3600
  fin[b[seq(3, 200, by = 5)]] <- t0[b[seq(3, 200, by = 5)]] + 1800
  fin[b[seq(4, 200, by = 20)]] <- t0[b[seq(4, 200, by = 20)]] + 30 * 3600   # fuera de 24 h
  fin[c(5, 7, 9)] <- t_utc("2026-11-01 12:00:00")                           # antes del envío
  v$completas <- data.frame(token = tok[!is.na(fin)], fin = fin[!is.na(fin)], stringsAsFactors = FALSE)
  # Clics: todos los que completan hicieron clic un minuto antes en su correo institucional.
  # Nadie completa después de cmP1, así que la serie del correo personal queda en 0 %.
  cl <- v$completas
  cl$campana <- camp[match(cl$token, tok)]
  cl$t <- cl$fin - 60
  cl$via <- "institucional"
  v$clics <- cl[, c("campana", "token", "t", "via")]
  v
}

test_that("comparar: con dos públicos usa CMH y coincide con mantelhaen.test", {
  est <- data.frame(publico = c("x", "y"), xA = c(30, 12), nA = c(1000, 400), xB = c(45, 10), nB = c(1000, 410))
  m <- .mmed_comparar(est)
  expect_equal(m$metodo, "cmh")
  tab <- array(c(est$xA[1], est$xB[1], est$nA[1] - est$xA[1], est$nB[1] - est$xB[1],
                 est$xA[2], est$xB[2], est$nA[2] - est$xA[2], est$nB[2] - est$xB[2]), dim = c(2, 2, 2))
  ref <- stats::mantelhaen.test(tab)
  expect_equal(m$p, ref$p.value, tolerance = 1e-8)
  expect_equal(m$or_ab, unname(ref$estimate), tolerance = 1e-8)
})

test_that("comparar: con un solo público usa la prueba exacta de Fisher", {
  est <- data.frame(publico = "x", xA = 4, nA = 746, xB = 13, nB = 769)
  m <- .mmed_comparar(est)
  expect_equal(m$metodo, "fisher")
  ref <- stats::fisher.test(matrix(c(4, 742, 13, 756), nrow = 2, byrow = TRUE))
  expect_equal(m$p, ref$p.value)
  # Un estrato sin base en un brazo no cuenta.
  m2 <- .mmed_comparar(rbind(est, data.frame(publico = "y", xA = 3, nA = 100, xB = 0, nB = 0)))
  expect_equal(m2$metodo, "fisher")
})

test_that("la razón de odds se informa a favor de quien respondió más, sin importar el orden", {
  est <- data.frame(publico = c("x", "y"), xA = c(30, 12), nA = c(1000, 400), xB = c(45, 20), nB = c(1000, 410))
  f1 <- .mmed_or_a_favor(.mmed_comparar(est), "mañana", "noche")
  inv <- data.frame(publico = est$publico, xA = est$xB, nA = est$nB, xB = est$xA, nB = est$nA)
  f2 <- .mmed_or_a_favor(.mmed_comparar(inv), "noche", "mañana")
  expect_equal(f1$favor, "noche"); expect_equal(f2$favor, "noche")
  expect_equal(f1$or, f2$or, tolerance = 1e-10)
  expect_gt(f1$or, 1)
})

test_that("recordatorio: base del sent-to sin completas previas ni personas fuera de la prueba, ventanas 2 y 24 h", {
  v <- medicion_datos()
  rec <- list(ronda = 3L, etiqueta = "R3",
              brazos = list(list(nombre = "", campanas = c("cmA1", "cmA2")), list(nombre = "", campanas = c("cmB1", "cmB2"))))
  r <- .mmed_recordatorio(rec, v, corte = t_utc("2026-11-20 12:00:00"))
  expect_true(r$comparable)
  expect_equal(r$brazoA, "9:30 a. m."); expect_equal(r$brazoB, "8:00 p. m.")
  expect_equal(r$descartados$fuera_de_la_prueba, 2L)
  expect_equal(r$descartados$completas_previas, 3L)
  h2 <- r$ventanas$h2; h24 <- r$ventanas$h24
  # Brazo A: 200 personas, 2 fuera de la prueba (tokens 1 y 2 son A y B), previas: 5, 7, 9 (todas A).
  expect_equal(h2$total$nA, 200 - 1 - 3)
  expect_equal(h2$total$nB, 200 - 1)
  # La persona 5 del brazo A completó antes del envío: quedan 19.
  expect_equal(h2$total$xA, 19)
  expect_equal(h2$total$xB, 40)
  # A las 24 h no entran las completas de las 30 h.
  expect_equal(h24$total$xB, 40)
  expect_equal(h24$metodo, "cmh")
  expect_equal(h24$ganador, "8:00 p. m.")
  expect_true(h24$completa)
  expect_length(r$curva, 25)
})

test_that("recordatorio: un público con un solo brazo queda excluido con su motivo", {
  v <- medicion_datos()
  rec <- list(ronda = 3L, etiqueta = "R3",
              brazos = list(list(nombre = "Mañana", campanas = c("cmA1", "cmA2")), list(nombre = "Noche", campanas = "cmB1")))
  r <- .mmed_recordatorio(rec, v, corte = t_utc("2026-11-20 12:00:00"))
  expect_equal(vapply(r$excluidos, function(e) e$publico, ""), "Profesores")
  expect_match(r$excluidos[[1]]$motivo, "solo recibió uno de los dos correos (Mañana)", fixed = TRUE)
  expect_equal(r$ventanas$h24$metodo, "fisher")
})

test_that("recordatorio en curso: la ventana de 24 h se marca incompleta", {
  v <- medicion_datos()
  rec <- list(ronda = 3L, etiqueta = "R3",
              brazos = list(list(nombre = "", campanas = c("cmA1", "cmA2")), list(nombre = "", campanas = c("cmB1", "cmB2"))))
  r <- .mmed_recordatorio(rec, v, corte = t_utc("2026-11-10 06:00:00"))
  expect_true(r$ventanas$h2$completa)
  expect_false(r$ventanas$h24$completa)
})

test_that("recordatorio sin destinatarios leídos no se compara y dice por qué", {
  v <- medicion_datos()
  rec <- list(ronda = 1L, etiqueta = "R1", brazos = list(list(nombre = "", campanas = "zzz"), list(nombre = "", campanas = "cmB1")))
  r <- .mmed_recordatorio(rec, v, corte = Sys.time())
  expect_false(r$comparable)
  expect_match(r$motivo, "reporte de destinatarios")
})

test_that("atribución: último clic antes de completar; sin clic, la última campaña recibida", {
  v <- medicion_datos()
  tk <- v$completas$token[v$completas$token %in% v$personas$token[v$personas$brazo_canal == "personal"]][1:2]
  extra <- data.frame(campana = "cmP1", token = tk, t = v$completas$fin[match(tk, v$completas$token)] - 10, via = "personal")
  v$clics <- rbind(v$clics, extra)
  # Un clic después de completar (más allá de la holgura) no cuenta.
  tarde <- v$completas$token[30]
  v$clics <- rbind(v$clics, data.frame(campana = "cmP1", token = tarde, t = v$completas$fin[30] + 3600, via = "personal"))
  sin <- v$completas$token[40]
  v$clics <- v$clics[v$clics$token != sin, ]
  at <- .mmed_atribuir(v)
  expect_equal(at$via[match(tk, at$token)], c("personal", "personal"))
  expect_equal(at$via[match(tarde, at$token)], "institucional")
  expect_equal(at$tipo[match(sin, at$token)], "sin_clic")
  expect_false(is.na(at$campana[match(sin, at$token)]))
})

test_that("serie: envíos, completas atribuidas, ventanas y curva; filtro por dirección", {
  v <- medicion_datos()
  at <- .mmed_atribuir(v)
  s <- .mmed_serie(list(id = "inst", nombre = "Institucional", campanas = c("cmA1", "cmA2", "cmB1", "cmB2"), via = "institucional"),
                   v, at, corte = t_utc("2026-11-20 12:00:00"))
  expect_equal(s$n, 400 - 3)
  expect_equal(s$k, 69)
  expect_equal(s$k2, 59)
  expect_equal(s$k24, 59)
  expect_equal(s$mediana_h, 0.5)
  expect_length(s$curva, 73)
  expect_equal(sum(s$hora_del_dia), s$k)
  p <- .mmed_serie(list(id = "p", nombre = "Personal", campanas = c("cmA1", "cmP1"), via = "personal"), v, at,
                   corte = t_utc("2026-11-20 12:00:00"))
  expect_equal(p$k, 0)
  expect_true(all(p$horas_envio == "3:00 p. m."))
})

test_that("series rápidas por dirección, público, recordatorio, hora y día", {
  v <- medicion_datos()
  ids <- v$envios$campana
  expect_equal(vapply(.mmed_series_rapidas(ids, "via", v), function(s) s$nombre, ""), c("Correo institucional", "Correo personal"))
  expect_equal(vapply(.mmed_series_rapidas(ids, "publico", v), function(s) s$nombre, ""), c("Estudiantes", "Profesores"))
  expect_equal(vapply(.mmed_series_rapidas(ids, "recordatorio", v), function(s) s$nombre, ""), c("R3", "R4"))
  expect_equal(vapply(.mmed_series_rapidas(ids, "hora", v), function(s) s$nombre, ""), c("9:30 a. m.", "3:00 p. m.", "8:00 p. m."))
  expect_equal(vapply(.mmed_series_rapidas(ids, "dia", v), function(s) s$nombre, ""), c("Lunes", "Miércoles"))
})

test_that("canal: intención de tratar desde el primer envío y dirección de las completas", {
  v <- medicion_datos()
  at <- .mmed_atribuir(v)
  c <- .mmed_canal(v, at, desde = t_utc("2026-11-09 00:00:00"), corte = t_utc("2026-11-20 12:00:00"))
  expect_true(c$hay)
  expect_equal(c$completas_previas, 3L)
  expect_equal(c$total$nA + c$total$nB, 400 - 3)
  expect_equal(c$via_personal$total, c$total$xA)
  expect_equal(c$via_personal$institucional, c$total$xA)
  v2 <- v; v2$personas$brazo_canal <- ""
  sin <- .mmed_canal(v2, at, desde = Sys.time(), corte = Sys.time())
  expect_false(sin$hay)
})

test_that("conclusiones: dicen quién ganó con sus cifras y no inventan una ventaja sin datos", {
  v <- medicion_datos()
  rec <- list(ronda = 3L, etiqueta = "R3", brazos = list(list(nombre = "", campanas = c("cmA1", "cmA2")),
                                                          list(nombre = "", campanas = c("cmB1", "cmB2"))))
  r <- .mmed_recordatorio(rec, v, corte = t_utc("2026-11-20 12:00:00"))
  txt <- .mmed_conclusiones(list(r))
  # La evidencia va en cifras: diferencia, intervalo, p y p ajustado; sin rótulos verbales.
  # Una línea corta por análisis, con la cifra; sin rótulos verbales.
  expect_true(any(grepl("^Hora: en 1 de 1 recordatorios la diferencia se mantiene .* En el R3, 8:00 p. m. supera a 9:30 a. m. por [0-9.]+ puntos \\(rango probable de", txt)))
  expect_false(any(grepl("diferencia clara|puede ser azar|no es concluyente", txt)))
  expect_false(any(grepl("·|—", txt)))
  expect_length(.mmed_conclusiones(list()), 0)
})

test_that("asignación importada: columnas por nombre, fuera de la prueba y brazo del canal", {
  df <- data.frame(Token = c("a1", "a2", "a3", "a3"), Público = c("Egresados", "Egresados", "Profesores", "Profesores"),
                   grupo = c("Mañana 9:30", "Fuera de la prueba (mañana)", "", ""), brazo = c("Correo personal", "Control", "", ""),
                   check.names = FALSE)
  n <- .mmed_asignacion_normalizar(df)
  expect_equal(n$duplicados, 1L)
  expect_equal(n$personas$en_prueba, c(TRUE, FALSE, FALSE))
  expect_equal(n$personas$brazo_canal, c("personal", "control", ""))
  expect_error(.mmed_asignacion_normalizar(data.frame(x = 1)), class = "api_error")
})

test_that("unir asignaciones: la nueva manda solo en las columnas que trae", {
  a <- .mmed_asignacion_normalizar(data.frame(token = c("a", "b"), publico = c("P", "Q"), grupo = c("A", "B")))
  b <- .mmed_asignacion_normalizar(data.frame(id = c("b", "c"), brazo = c("Control", "Correo personal")))
  u <- .mmed_asignacion_unir(a$personas, b$personas, b$columnas)
  expect_equal(u$token, c("a", "b", "c"))
  expect_equal(u$publico[u$token == "b"], "Q")
  expect_equal(u$brazo_canal, c("", "control", "personal"))
})

test_that("dominios institucionales: los pedidos o el más frecuente con sus hermanos", {
  expect_equal(.mmed_dominios_inferir(c("pucp.edu.pe", "pucp.edu.pe", "pucp.pe", "gmail.com")), c("pucp.edu.pe", "pucp.pe"))
  expect_equal(.mmed_dominios_inferir(c("gmail.com"), "uni.edu"), "uni.edu")
})

test_that("ronda desde el título de la campaña", {
  expect_equal(.mmed_ronda_de_titulo(c("R3 Egresados, mañana", "Recordatorio 2 profesores", "Invitación")), c("R3", "R2", NA))
})

test_that("el almacén de la medición viaja en files/contactos/seguimiento/ y vuelve al abrir", {
  s1 <- list(dir = withr::local_tempdir())
  st <- .mmed_store_vacio()
  st$personas <- data.frame(token = "a1", publico = "P", estrato = "", grupo = "A", en_prueba = TRUE, brazo_canal = "")
  st$campanas$cm1 <- list(recibidos = data.frame(token = "a1", dominio = "pucp.edu.pe"), clics = data.frame(token = character(0), dominio = character(0), t = numeric(0)))
  .mmed_store_save(s1, st)
  stage <- withr::local_tempdir()
  ent <- .mmed_store_pack(s1, stage, .CMAIL_CONTACTOS_ZIP_DIR)
  expect_equal(ent$path, "files/contactos/seguimiento/medicion.rds")
  expect_equal(ent$sensitivity, "personal_data")
  expect_true(file.exists(file.path(stage, ent$path)))
  # El bucle de campañas de .cmail_contactos_unpack no la toma por una campaña.
  s2 <- list(dir = withr::local_tempdir())
  expect_true(.mmed_store_unpack(stage, s2, .CMAIL_CONTACTOS_ZIP_DIR))
  expect_equal(.mmed_store_load(s2)$personas$token, "a1")
  # Sin almacén no se empaca nada.
  expect_null(.mmed_store_pack(list(dir = withr::local_tempdir()), stage, .CMAIL_CONTACTOS_ZIP_DIR))
})

test_that("estado sin medición configurada responde vacío en vez de E_INTERNAL", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  st <- collection_mail_medicion_estado(sid)
  expect_true(st$ok)
  expect_identical(as.character(st$encuestas), character(0))
  expect_identical(as.character(st$dominios), character(0))
  expect_equal(st$resumen$campanas_leidas, 0L)
})

test_that("conclusión de la hora: la diferencia es la misma cifra de la tabla (dif_pp)", {
  v <- medicion_datos()
  rec <- list(ronda = 4L, etiqueta = "R4", cruce = TRUE,
              brazos = list(list(nombre = "", campanas = "cmA1"), list(nombre = "", campanas = "cmB1")))
  r <- .mmed_recordatorio(rec, v, corte = t_utc("2026-11-20 12:00:00"))
  esperado <- formatC(abs(r$ventanas$h24$total$dif_pp), format = "f", digits = 2)
  linea <- grep("^Hora:", .mmed_conclusiones(list(r)), value = TRUE)
  expect_length(linea, 1L)
  expect_true(grepl(paste0("por ", esperado, " puntos"), linea, fixed = TRUE))
})

test_that("las completas de la portada se cuentan hasta el corte, igual que la hora del día", {
  v <- medicion_datos()
  corte <- t_utc("2026-11-09 15:00:00")   # deja fuera las completas de la noche y del día siguiente
  res <- .mmed_resultados(v, list(), corte)
  expect_lt(res$atribucion$completas, nrow(v$completas))
  expect_equal(res$atribucion$completas, sum(v$completas$fin <= corte))
  expect_equal(res$atribucion$completas, res$hora_del_dia$total)
})

test_that("los miles llevan coma, como en pantalla", {
  expect_identical(.mmed_n_txt(2269), "2,269")
  expect_identical(.mmed_k_de_n(41, 2269), "41 de 2,269")
})

# Contrato de artefactos del informe (patrón expect_report_artifacts_registered): la medición
# sembrada en una sesión sale por el endpoint como PDF registrado en Entregables.
.mmed_fx_sembrar <- function(sid) {
  v <- medicion_datos()
  dom <- function(via) ifelse(via == "personal", "gmail.com", "pucp.edu.pe")
  campanas <- lapply(setNames(v$envios$campana, v$envios$campana), function(id) {
    r <- v$recibidos[v$recibidos$campana == id, , drop = FALSE]
    cl <- v$clics[v$clics$campana == id, , drop = FALSE]
    list(recibidos = data.frame(token = r$token, dominio = dom(r$via), stringsAsFactors = FALSE),
         clics = data.frame(token = cl$token, dominio = dom(cl$via), t = as.numeric(cl$t), stringsAsFactors = FALSE))
  })
  store <- list(schema = .MMED_SCHEMA, campanas = campanas,
                personas = cbind(v$personas, estrato = ""),
                completas = data.frame(token = v$completas$token, fin = as.numeric(v$completas$fin), stringsAsFactors = FALSE))
  .mmed_store_save(session_get(sid), store)
  m <- .mmed_cfg(list())
  m$catalogo <- lapply(seq_len(nrow(v$envios)), function(i) list(
    id = v$envios$campana[i], titulo = v$envios$titulo[i], enviados = 200L,
    enviado = format(v$envios$enviado[i], "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")))
  m$dominios <- list("pucp.edu.pe")
  # Sin el normalizador: los ids del fixture ("cmA1") son más cortos que los de Mailchimp.
  m$recordatorios <- list(list(ronda = 3L, etiqueta = "R3", cruce = FALSE,
    brazos = list(list(nombre = "", campanas = c("cmA1", "cmA2")), list(nombre = "", campanas = c("cmB1", "cmB2")))))
  m$corte <- "2026-11-20T07:00"
  .mmed_put_cfg(sid, m)
  invisible(m)
}

test_that("informe: sin nada que informar responde 409 con su código", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  err <- tryCatch(collection_mail_medicion_informe(sid), error = function(e) e)
  expect_identical(err$code %||% err$api_code %||% attr(err, "code"), "E_MAIL_MEDICION_SIN_DATOS")
})

test_that("informe: el PDF sale registrado como entregable y es un PDF de varias páginas", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  .mmed_fx_sembrar(sid)
  res <- collection_mail_medicion_informe(sid)
  expect_true(isTRUE(res$ok))
  expect_true(nzchar(res$file_id %||% ""))
  expect_identical(res$filename, "pruebas_de_envio.pdf")
  expect_gt(res$size, 10000)
  pdf <- list.files(file.path(session_get(sid)$dir, "downloads"), pattern = "pruebas_de_envio\\.pdf$", full.names = TRUE)
  expect_length(pdf, 1L)
  expect_identical(readBin(pdf, "raw", 5L), charToRaw("%PDF-"))
  if (requireNamespace("pdftools", quietly = TRUE)) {
    txt <- paste(pdftools::pdf_text(pdf), collapse = "\n")
    expect_gte(pdftools::pdf_info(pdf)$pages, 2L)
    expect_match(txt, "Pruebas de envío de los recordatorios", fixed = TRUE)
    expect_match(txt, "Efecto de la hora en cada recordatorio", fixed = TRUE)
  }
})


# ---- análisis: efectos, franjas, rendimiento y diferencia mínima detectable -------------------------

.mmed_fx_rec <- function(etiqueta, ronda, a, b, cruce = FALSE) {
  list(ronda = ronda, etiqueta = etiqueta, cruce = cruce,
       brazos = list(list(nombre = "", campanas = a), list(nombre = "", campanas = b)))
}

test_that("efectos: tarde menos temprana, con intervalo y relativo, sin importar el orden de los brazos", {
  v <- medicion_datos(); corte <- t_utc("2026-11-20 12:00:00")
  r1 <- .mmed_recordatorio(.mmed_fx_rec("R3", 3L, c("cmA1", "cmA2"), c("cmB1", "cmB2")), v, corte)
  r2 <- .mmed_recordatorio(.mmed_fx_rec("R3", 3L, c("cmB1", "cmB2"), c("cmA1", "cmA2")), v, corte)
  e1 <- .mmed_efectos(list(r1))[[1]]; e2 <- .mmed_efectos(list(r2))[[1]]
  # La noche (8:00 p. m.) respondió el doble que la mañana: diferencia positiva en los dos órdenes.
  expect_equal(e1$temprana, "9:30 a. m."); expect_equal(e1$tarde, "8:00 p. m.")
  expect_gt(e1$dif, 0); expect_equal(e1$dif, e2$dif); expect_equal(e1$li, e2$li); expect_equal(e1$ls, e2$ls)
  expect_true(e1$li <= e1$dif && e1$dif <= e1$ls)
  expect_equal(e1$dif, round(e1$pct_tarde - e1$pct_temprana, 2), tolerance = 0.02)
  expect_equal(e1$relativo, 100 * ((e1$x_tarde / e1$n_tarde) / (e1$x_temprana / e1$n_temprana) - 1))
  expect_gt(e1$dmd, 0)
})

test_that("efectos: el p ajustado es el de Holm sobre los recordatorios comparados", {
  v <- medicion_datos(); corte <- t_utc("2026-11-20 12:00:00")
  recs <- list(.mmed_recordatorio(.mmed_fx_rec("R3", 3L, c("cmA1", "cmA2"), c("cmB1", "cmB2")), v, corte),
               .mmed_recordatorio(.mmed_fx_rec("R4", 4L, "cmA1", "cmB1"), v, corte))
  ef <- .mmed_efectos(recs)
  p <- vapply(ef, function(e) e$p, 0)
  expect_equal(vapply(ef, function(e) e$p_holm, 0), stats::p.adjust(p, "holm"))
})

test_that("diferencia de Mantel-Haenszel: con un estrato es la diferencia simple; combina estratos entre la menor y la mayor", {
  uno <- .mmed_mh_diferencia(data.frame(xA = 10, nA = 100, xB = 20, nB = 100))
  expect_equal(uno$dif, 10)
  dos <- .mmed_mh_diferencia(data.frame(xA = c(10, 5), nA = c(100, 100), xB = c(20, 25), nB = c(100, 100)))
  expect_true(dos$dif > 10 && dos$dif < 20)
  expect_true(dos$li < dos$dif && dos$dif < dos$ls)
})

test_that("franjas combinadas: junta los recordatorios del mismo par de franjas y ajusta por Holm", {
  v <- medicion_datos(); corte <- t_utc("2026-11-20 12:00:00")
  recs <- list(.mmed_recordatorio(.mmed_fx_rec("R3", 3L, c("cmA1", "cmA2"), c("cmB1", "cmB2")), v, corte),
               .mmed_recordatorio(.mmed_fx_rec("R4", 4L, "cmA1", "cmB1"), v, corte))
  f <- .mmed_franjas_combinadas(recs)
  expect_length(f, 1L)
  expect_equal(c(f[[1]]$franja_temprana, f[[1]]$franja_tarde), c("mañana", "noche"))
  expect_equal(as.character(f[[1]]$recordatorios), c("R3", "R4"))
  expect_gt(f[[1]]$dif, 0)
  expect_equal(f[[1]]$p_holm, f[[1]]$p)
  # Por público: una fila por público con los dos brazos.
  fp <- .mmed_franjas_combinadas(recs, por_publico = TRUE)
  expect_setequal(vapply(fp, function(x) x$publico, ""), c("Estudiantes", "Profesores"))
  # Dos horas de la misma franja no forman par.
  expect_null(.mmed_par_franjas("mañana", "mañana"))
})

test_that("rendimiento: destinatarios, completas a 24 horas y tasa por ronda, en orden de envío", {
  v <- medicion_datos(); corte <- t_utc("2026-11-20 12:00:00")
  cfg <- list(.mmed_fx_rec("R3", 3L, c("cmA1", "cmA2"), c("cmB1", "cmB2")), .mmed_fx_rec("R4", 4L, "cmP1", character(0)))
  at <- .mmed_atribuir(v)
  ren <- .mmed_rendimiento(cfg, v, at, corte)
  expect_equal(vapply(ren, function(r) r$etiqueta, ""), c("R3", "R4"))
  r3 <- ren[[1]]
  expect_equal(r3$tasa_24, .prueba_pct(r3$completas_24, r3$destinatarios))
  expect_equal(r3$destinatarios, 400L - 3L)    # 400 personas menos las 3 que completaron antes del envío
  expect_true(is.na(r3$cambio_relativo))
  expect_false(is.na(ren[[2]]$cambio_relativo))
})

test_that("diferencia mínima detectable: baja al crecer la base", {
  expect_gt(.mmed_dmd(10, 500, 10, 500), .mmed_dmd(100, 5000, 100, 5000))
  expect_true(is.na(.mmed_dmd(0, 0, 1, 10)))
})

test_that("rendimiento sin pruebas: la invitación entra como su propio envío, antes de los recordatorios", {
  v <- medicion_datos(); corte <- t_utc("2026-11-20 12:00:00")
  v$envios$titulo[v$envios$campana == "cmP1"] <- "Egresados, invitación"
  v$envios$enviado[v$envios$campana == "cmP1"] <- t_utc("2026-11-08 20:00:00")
  ren <- .mmed_rendimiento(list(), v, .mmed_atribuir(v), corte)
  expect_equal(vapply(ren, function(r) r$etiqueta, ""), c("Invitación", "R3"))
  expect_true(is.na(ren[[1]]$cambio_relativo))
})

test_that("completas por día: un día por fecha desde el primer envío, con los envíos de cada día", {
  v <- medicion_datos(); corte <- t_utc("2026-11-12 12:00:00")
  pd <- .mmed_completas_por_dia(v, corte)
  expect_equal(pd[[1]]$dia, "2026-11-09")
  expect_equal(sum(vapply(pd, function(d) d$completas, 0)), sum(v$completas$fin >= t_utc("2026-11-09 05:00:00") & v$completas$fin <= corte))
  expect_true("R3" %in% unlist(pd[[1]]$envios))
  expect_equal(pd[[length(pd)]]$acumuladas, sum(vapply(pd, function(d) d$completas, 0)))
})

test_that("informe sin pruebas: con solo envíos y completas leídos, sale el PDF de rendimiento", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  .mmed_fx_sembrar(sid)
  m <- .mmed_cfg(.mseg_get(sid)); m$recordatorios <- list(); .mmed_put_cfg(sid, m)
  res <- collection_mail_medicion_informe(sid)
  expect_true(isTRUE(res$ok))
  pdf <- list.files(file.path(session_get(sid)$dir, "downloads"), pattern = "pruebas_de_envio\\.pdf$", full.names = TRUE)
  if (requireNamespace("pdftools", quietly = TRUE)) {
    txt <- paste(pdftools::pdf_text(pdf), collapse = "\n")
    expect_match(txt, "Rendimiento de los envíos por correo", fixed = TRUE)
    expect_false(grepl("p ajustado", txt, fixed = TRUE))
  }
})

test_that("lectura: además de las pedidas, lee todo envío del catálogo que no se leyó (invitación y recordatorios nuevos)", {
  viejo <- format(Sys.time() - 30 * 86400, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  hoy <- format(Sys.time() - 3600, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  cat_fx <- list(
    list(id = "inv0001", settings = list(title = "Profesores, invitación", subject_line = ""), send_time = viejo, emails_sent = 10),
    list(id = "r10001", settings = list(title = "R1 Profesores (10:00 a. m.)", subject_line = ""), send_time = viejo, emails_sent = 10),
    list(id = "r90001", settings = list(title = "R9 Profesores (8:00 p. m.)", subject_line = ""), send_time = hoy, emails_sent = 10),
    list(id = "prueba01", settings = list(title = "Prueba interna", subject_line = ""), send_time = viejo, emails_sent = 2))
  leidas_en_job <- character(0)
  testthat::local_mocked_bindings(
    .mcm_campanas_enviadas = function(key, list_id) cat_fx,
    .mmed_leer_campana = function(key, id) { leidas_en_job <<- c(leidas_en_job, id); list(recibidos = data.frame(), clics = data.frame()) },
    .package = "prosecnurapp")
  .mmed_leer_run(list(key = "k", list_id = "l", campanas = character(0), leidas = "r10001", encuestas = character(0), sm_token = ""))
  # La invitación (no leída) y el R9 (nuevo) se leen; el R1 ya leído y viejo no; una campaña que no es envío tampoco.
  expect_setequal(leidas_en_job, c("inv0001", "r90001"))
  expect_true(all(.mmed_es_envio(c("R9 Profesores", "Recordatorio 3 Egresados", "Egresados, invitación"))))
  expect_false(.mmed_es_envio("Prueba interna"))
})

test_that("corte: sin uno fijado, es la última lectura y no la hora actual", {
  m <- list(corte = "", leido_en = "2026-11-20T16:52:00Z")
  expect_equal(.mmed_corte(m, ahora = t_utc("2026-11-25 14:00:00")), t_utc("2026-11-20 16:52:00"))
  # Con corte fijado, manda el corte.
  expect_equal(format(.mmed_corte(list(corte = "2026-11-20T09:19", leido_en = "2026-11-20T16:52:00Z")), "%H:%M", tz = "America/Lima"), "09:19")
  # Sin lectura todavía, la hora actual.
  expect_equal(.mmed_corte(list(corte = "", leido_en = ""), ahora = t_utc("2026-11-25 14:00:00")), t_utc("2026-11-25 14:00:00"))
})
