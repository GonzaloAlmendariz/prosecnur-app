# Cronograma de envíos del estudio (ADR 0155 §5): modelo puro, lectura de la sesión, Excel en el formato de Pulso y
# contrato HTTP. Fixtures sintéticos: ningún proyecto de referencia trae campañas de correo con envíos.

.crono_err <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.crono_envio <- function(kind, date = NULL, audience = NULL, label = NULL, id = NULL) {
  Filter(Negate(is.null), list(send_id = id %||% kind, kind = kind, label = label, date = date, audience = audience))
}

# Dos públicos. Invitación el jueves 29 de octubre de 2026 a los dos; un recordatorio común el martes 3 de noviembre;
# uno solo de pregrado el miércoles 18; uno de pregrado sin fecha.
.crono_campanas <- function() {
  list(
    list(campaign_id = "pregrado", name = "Pregrado", actor = "Estudiantes", platform = "surveymonkey", sends = list(
      .crono_envio("invitacion", "2026-10-29", "todos", "Invitación"),
      .crono_envio("recordatorio", "2026-11-03", "sin_respuesta", "Recordatorio 1", "recordatorio-1"),
      .crono_envio("recordatorio", "2026-11-18", "ambos", "Recordatorio 2", "recordatorio-2"),
      .crono_envio("recordatorio", NULL, "parcial", "Recordatorio 3", "recordatorio-3"))),
    list(campaign_id = "docentes", name = "Docentes", actor = "", sends = list(
      .crono_envio("invitacion", "2026-10-29", "todos", "Invitación"),
      .crono_envio("recordatorio", "2026-11-03", "sin_respuesta", "Recordatorio 1", "recordatorio-1")))
  )
}

test_that("semanas de lunes a domingo, días con letra y mes al cambiar, envíos en su día", {
  m <- .cmail_crono_modelo(.crono_campanas(), estudio = "Estudio de prueba 2026")
  expect_identical(m$titulo, "Cronograma de envíos: Estudio de prueba 2026")
  expect_identical(m$rango, list(desde = "2026-10-26", hasta = "2026-11-22"))
  expect_identical(vapply(m$semanas, `[[`, "", "rotulo"),
                   c("S1: 26 oct-1 nov", "S2: 2-8 nov", "S3: 9-15 nov", "S4: 16-22 nov"))
  expect_length(m$dias, 28L)
  expect_identical(m$dias[[1]][c("fecha", "letra", "dia", "mes")], list(fecha = "2026-10-26", letra = "L", dia = 26L, mes = "oct"))
  expect_identical(m$dias[[2]]$mes, "")
  expect_identical(m$dias[[7]][c("fecha", "letra", "mes", "cambia_mes", "fin_de_semana")],
                   list(fecha = "2026-11-01", letra = "D", mes = "nov", cambia_mes = TRUE, fin_de_semana = TRUE))
  expect_identical(vapply(m$dias, `[[`, "", "letra")[1:7], c("L", "M", "M", "J", "V", "S", "D"))

  pre <- m$fases[[1]]$actividades
  expect_identical(vapply(pre, function(a) if (length(a$dias)) a$dias[[1]] else "", ""), c("2026-10-29", "2026-11-03", "2026-11-18", ""))
  expect_identical(vapply(pre, `[[`, "", "codigo"), c("1.1", "1.2", "1.3", "1.4"))
  expect_identical(pre[[1]]$destinatarios, "Destinatarios: todos")
  expect_identical(pre[[3]]$destinatarios, "Destinatarios: sin respuesta y parcial")
})

test_that("una fase por campaña, en su orden, con el público; alcance por día sobre las campañas con envíos fechados", {
  m <- .cmail_crono_modelo(.crono_campanas())
  expect_identical(m$titulo, "Cronograma de envíos")
  expect_identical(vapply(m$fases, `[[`, "", "titulo"), c("I. Pregrado (Estudiantes)", "II. Docentes"))
  expect_identical(vapply(m$fases, `[[`, "", "campaign_id"), c("pregrado", "docentes"))
  pre <- m$fases[[1]]$actividades
  expect_identical(pre[[2]]$alcance$tipo, "todos_los_publicos")
  expect_identical(pre[[2]]$alcance$n_publicos, 2L)
  expect_identical(pre[[3]]$alcance$tipo, "algunos_publicos")
  expect_identical(pre[[3]]$alcance$publicos, list("Estudiantes"))
  expect_identical(c(pre[[3]]$alcance$n_publicos, pre[[3]]$alcance$de_publicos), c(1L, 2L))
  expect_identical(m$resumen$a_algunos_publicos, 1L)
  expect_identical(m$resumen$publicos_con_envios_fechados, 2L)
})

test_that("en Mailchimp un recordatorio dice que va a quien no completó, sea cual sea la opción guardada", {
  m <- .cmail_crono_modelo(.crono_campanas(), estudio = "E")
  # Docentes sale por Mailchimp (la plataforma por defecto): Mailchimp no sabe quién la dejó a medias.
  doc <- m$fases[[2]]$actividades
  expect_identical(vapply(doc, `[[`, "", "destinatarios"),
                   c("Destinatarios: todos", "Destinatarios: no completaron la encuesta"))
  # Pregrado sale por SurveyMonkey: conserva su opción.
  expect_identical(m$fases[[1]]$actividades[[2]]$destinatarios, "Destinatarios: sin respuesta")
})

test_that("un envío sin fecha queda en su fase y se avisa; una fecha ilegible también", {
  camp <- .crono_campanas()
  camp[[2]]$sends[[2]]$date <- "2026-11-31"
  m <- .cmail_crono_modelo(camp)
  sin <- m$fases[[1]]$actividades[[4]]
  expect_true(sin$sin_fecha)
  expect_null(sin$alcance)
  expect_length(sin$dias, 0L)
  expect_true(m$fases[[2]]$actividades[[2]]$fecha_ilegible)
  expect_identical(m$resumen$sin_fecha, 2L)
  codigos <- vapply(m$avisos, `[[`, "", "code")
  expect_true(all(c("envios_sin_fecha", "fechas_ilegibles") %in% codigos))
  expect_match(m$avisos[[which(codigos == "envios_sin_fecha")]]$detail, "^2 envíos sin fecha prevista")
})

test_that("sin tope de recordatorios: catorce recordatorios salen los catorce", {
  sends <- c(list(.crono_envio("invitacion", "2026-10-29", "todos", "Invitación")),
             lapply(1:14, function(k) .crono_envio("recordatorio", format(as.Date("2026-11-02") + 2L * (k - 1L)),
                                                   "sin_respuesta", sprintf("Recordatorio %d", k), sprintf("recordatorio-%d", k))))
  m <- .cmail_crono_modelo(list(list(campaign_id = "uno", name = "Uno", actor = "", sends = sends)))
  expect_length(m$fases[[1]]$actividades, 15L)
  expect_identical(m$resumen$recordatorios, 14L)
  expect_identical(m$fases[[1]]$actividades[[15]]$dias, list("2026-11-28"))
})

test_that("sin calendario académico se dice que falta; con eventos se marca como referencia", {
  m <- .cmail_crono_modelo(.crono_campanas())
  expect_false(m$calendario_academico$disponible)
  expect_match(m$calendario_academico$aviso, "^Falta el calendario académico")
  expect_true("sin_calendario_academico" %in% vapply(m$avisos, `[[`, "", "code"))

  cal <- list(list(label = "Exámenes finales", desde = "2026-11-30", hasta = "2026-12-05"))
  m2 <- .cmail_crono_modelo(.crono_campanas(), calendario = cal)
  expect_true(m2$calendario_academico$disponible)
  expect_length(m2$calendario_academico$eventos[[1]]$dias, 6L)
  expect_identical(m2$rango$hasta, "2026-12-06")
  expect_false("sin_calendario_academico" %in% vapply(m2$avisos, `[[`, "", "code"))
  e <- .crono_err(.cmail_crono_modelo(.crono_campanas(), calendario = list(list(label = "x", desde = "2026-13-01"))))
  expect_identical(e$code, "E_MAIL_CRONOGRAMA_CALENDARIO")
})

test_that("un envío en un día del calendario académico se avisa con su campaña y su fecha", {
  # Rojo sin el aviso: el Recordatorio 1 del 3 de noviembre cae en el feriado, en las dos campañas.
  cal <- list(list(label = "Feriado", desde = "2026-11-02", hasta = "2026-11-03"),
              list(label = "", desde = "2026-11-18", hasta = "2026-11-18"))
  m <- .cmail_crono_modelo(.crono_campanas(), calendario = cal)
  choques <- Filter(function(a) identical(a$code, "envio_en_calendario"), m$avisos)
  expect_length(choques, 3L)
  expect_identical(vapply(choques, `[[`, "", "campaign_id"), c("pregrado", "pregrado", "docentes"))
  expect_identical(choques[[1]]$detail, "Recordatorio 1 de \"Pregrado\" cae el 3 nov, en \"Feriado\" del calendario académico.")
  expect_identical(choques[[2]]$detail, "Recordatorio 2 de \"Pregrado\" cae el 18 nov, en una fecha del calendario académico.")
  # Sin choque (fechas fuera de los envíos) no hay aviso; el envío sin fecha nunca choca.
  m2 <- .cmail_crono_modelo(.crono_campanas(), calendario = list(list(label = "Exámenes", desde = "2026-11-30", hasta = "2026-12-05")))
  expect_false("envio_en_calendario" %in% vapply(m2$avisos, `[[`, "", "code"))
})

test_that("un recordatorio antes de la invitación y dos envíos el mismo día se avisan; el orden normal no", {
  # El orden de .crono_campanas() es el normal: invitación primero y un envío por día.
  codigos <- function(m) vapply(m$avisos, `[[`, "", "code")
  m <- .cmail_crono_modelo(.crono_campanas())
  expect_false(any(c("recordatorio_antes_de_invitacion", "envios_mismo_dia") %in% codigos(m)))
  cps <- .crono_campanas()
  cps[[1]]$sends[[2]]$date <- "2026-10-27"   # Recordatorio 1 de Pregrado, dos días antes de la invitación
  cps[[2]]$sends[[2]]$date <- "2026-10-29"   # Recordatorio 1 de Docentes, el mismo día que su invitación
  m <- .cmail_crono_modelo(cps)
  antes <- Filter(function(a) identical(a$code, "recordatorio_antes_de_invitacion"), m$avisos)
  expect_length(antes, 1L)
  expect_identical(antes[[1]]$campaign_id, "pregrado")
  expect_identical(antes[[1]]$detail, "Recordatorio 1 de \"Pregrado\" cae el 27 oct, antes de la invitación (29 oct).")
  juntos <- Filter(function(a) identical(a$code, "envios_mismo_dia"), m$avisos)
  expect_length(juntos, 1L)
  expect_identical(unlist(juntos[[1]]$send_ids), c("invitacion", "recordatorio-1"))
  expect_identical(juntos[[1]]$detail, "2 envíos de \"Docentes\" caen el mismo día, el 29 oct: Invitación y Recordatorio 1.")
})

test_that("una audiencia guardada que el cronograma no conoce falla con su causa", {
  camp <- .crono_campanas()
  camp[[1]]$sends[[2]]$audience <- "respondieron"
  e <- .crono_err(.cmail_crono_modelo(camp))
  expect_identical(e$code, "E_MAIL_CRONOGRAMA_AUDIENCIA")
  expect_identical(e$details$audience, "respondieron")
  expect_identical(e$details$send_id, "recordatorio-1")
})

test_that("sin campañas: el GET avisa y el Excel responde 409", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_mail_cronograma_get(sid)
  expect_true(g$ok)
  expect_length(g$fases, 0L)
  expect_identical(g$avisos[[1]]$code, "sin_campanas")
  expect_identical(.crono_err(collection_mail_cronograma_xlsx(sid))$code, "E_MAIL_CRONOGRAMA_SIN_ENVIOS")
})

# Sesión con dos campañas reales del motor de correo y sus envíos guardados por la API.
.crono_sesion <- function() {
  sid <- session_create()
  rev <- function() collection_mail_campaigns_get(sid)$state_revision
  collection_mail_campaign_create(sid, rev(), name = "Pregrado", actor = "Estudiantes")
  collection_mail_campaign_create(sid, rev(), name = "Docentes")
  collection_mail_template_put(sid, NULL, rev(), campaign_id = "pregrado", sends = list(
    list(date = "2026-10-29"),
    list(date = "2026-11-03", audience = "sin_respuesta"),
    list(date = "2026-11-18", audience = "ambos"),
    list(audience = "parcial")))
  collection_mail_template_put(sid, NULL, rev(), campaign_id = "docentes", sends = list(
    list(date = "2026-10-29"), list(date = "2026-11-03")))
  sid
}

test_that("el GET lee las campañas guardadas y no escribe estado", {
  sid <- .crono_sesion(); on.exit(session_delete(sid), add = TRUE)
  antes <- collection_mail_campaigns_get(sid)$state_revision
  g <- collection_mail_cronograma_get(sid)
  expect_identical(collection_mail_campaigns_get(sid)$state_revision, antes)
  expect_identical(vapply(g$fases, `[[`, "", "titulo"), c("I. Pregrado (Estudiantes)", "II. Docentes"))
  expect_identical(g$resumen[c("campanas", "invitaciones", "recordatorios", "sin_fecha")],
                   list(campanas = 2L, invitaciones = 2L, recordatorios = 4L, sin_fecha = 1L))
  expect_identical(g$fases[[1]]$actividades[[3]]$alcance$tipo, "algunos_publicos")
})

test_that("el Excel sale en el formato de Pulso y queda registrado como entregable", {
  sid <- .crono_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_mail_cronograma_xlsx(sid)
  expect_true(r$ok)
  expect_match(r$file$filename, "Cronograma_de_envios.*\\.xlsx$")
  expect_match(r$file$sha256, "^sha256:")
  meta <- session_get(sid)$files[[r$file$file_id]]
  expect_identical(meta$kind, "mail_cronograma")
  expect_true(file.exists(meta$path))
  expect_false(grepl(tempdir(), r$file$filename, fixed = TRUE))

  x <- openxlsx::read.xlsx(meta$path, sheet = "Cronograma", colNames = FALSE, skipEmptyRows = FALSE,
                           skipEmptyCols = FALSE)
  expect_identical(openxlsx::getSheetNames(meta$path), "Cronograma")
  expect_identical(x[1, 1], "Cronograma de envíos")
  expect_identical(x[2, 1], "Fases y actividades")
  expect_false("Responsable" %in% unlist(x[2, ]))
  expect_identical(x[2, 2], "S1: 26 oct-1 nov")
  expect_identical(x[2, 9], "S2: 2-8 nov")
  expect_identical(x[3, 2], "L\n26 oct")
  expect_identical(x[3, 8], "D\n1 nov")
  # Las filas de la pantalla: la invitación y el recordatorio común ocupan una fila cada uno.
  expect_identical(x[4:8, 1], c("I. Envíos de correo", "1.1  Invitación\n2 de 2 públicos", "1.2  Recordatorio 1\n2 de 2 públicos",
                                "1.3  Recordatorio 2\nEstudiantes", "1.4  Recordatorio 3\nEstudiantes. Sin fecha prevista"))
  # 29 oct = columna 2 + 3; 3 nov = 2 + 8; 18 nov = 2 + 23.
  expect_identical(x[5, 5], "X")
  expect_identical(x[6, 10], "X")
  expect_identical(x[7, 25], "X")
  expect_identical(sum(x[5, 2:29] %in% "X"), 1L)
  expect_false(any(x[8, 2:29] %in% "X"))
  leyenda <- unlist(x[, 3])
  # Las fechas ya pasaron y nada consta como enviado: es lo que dice el color de las tres.
  expect_true("Fecha pasada sin envío registrado" %in% leyenda)
  expect_false("Calendario académico (referencial)" %in% leyenda)
})

test_that("contrato HTTP: GET del modelo y POST del Excel", {
  sid <- .crono_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_mail_cronograma(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  g <- .cmail_fx_call(pr, sid, "GET", "/api/recopiladores/correo/cronograma")
  expect_identical(g$status, 200L)
  expect_identical(g$body$schema, "collection_mail_cronograma/v1")
  expect_length(g$body$semanas, 4L)
  expect_identical(g$body$fases[[2]]$titulo, "II. Docentes")
  p <- .cmail_fx_call(pr, sid, "POST", "/api/recopiladores/correo/cronograma/excel", "{}")
  expect_identical(p$status, 200L)
  expect_match(p$body$file$filename, "\\.xlsx$")
  vacio <- session_create(); on.exit(session_delete(vacio), add = TRUE)
  p0 <- .cmail_fx_call(pr, vacio, "POST", "/api/recopiladores/correo/cronograma/excel", "{}")
  expect_identical(p0$status, 409L)
  expect_identical(p0$body$error$code %||% p0$body$code, "E_MAIL_CRONOGRAMA_SIN_ENVIOS")
})

test_that("el calendario académico se guarda por PUT, sale en el GET y el Excel lo pinta en gris", {
  sid <- .crono_sesion(); on.exit(session_delete(sid), add = TRUE)
  g0 <- collection_mail_cronograma_get(sid)
  expect_false(g0$calendario_academico$disponible)
  expect_identical(g0$calendario_academico$revision, 0L)
  ev <- list(list(nombre = "Exámenes finales", desde = "2026-11-30", hasta = "2026-12-05"))
  r <- collection_mail_calendario_put(sid, 0L, ev)
  expect_true(r$calendario_academico$disponible)
  expect_identical(r$calendario_academico$revision, 1L)
  expect_identical(r$calendario_academico$eventos[[1]]$label, "Exámenes finales")
  expect_length(r$calendario_academico$eventos[[1]]$dias, 6L)
  expect_identical(session_get(sid)$material_correo_calendario$eventos[[1]]$id, "fecha-1")
  # Revisión vieja: 409; lista vacía vuelve a "falta".
  expect_identical(.crono_err(collection_mail_calendario_put(sid, 0L, ev))$code, "E_MAIL_CRONOGRAMA_REVISION")
  expect_false(collection_mail_calendario_put(sid, 1L, list())$calendario_academico$disponible)
  collection_mail_calendario_put(sid, 2L, ev)
  fid <- collection_mail_cronograma_xlsx(sid)$file$file_id
  meta <- session_get(sid)$files[[fid]]
  x <- openxlsx::read.xlsx(meta$path, sheet = "Cronograma", colNames = FALSE, skipEmptyRows = FALSE, skipEmptyCols = FALSE)
  expect_true(any(grepl("Calendario académico \\(referencial\\)", unlist(x[, 1]))))
})

test_that("PUT del calendario devuelve 422 con details.problemas y no guarda nada", {
  sid <- .crono_sesion(); on.exit(session_delete(sid), add = TRUE)
  malo <- list(list(nombre = "", desde = "2026-11-30", hasta = "2026-11-01"),
               list(nombre = strrep("a", 81), desde = "2026-13-01", hasta = "2026-12-01"))
  e <- .crono_err(collection_mail_calendario_put(sid, 0L, malo))
  expect_identical(e$code, "E_MAIL_CRONOGRAMA_CALENDARIO")
  expect_equal(e$status, 422L)
  codes <- vapply(e$details$problemas, `[[`, "", "code")
  expect_true(all(c("required", "range_inverted", "text_too_long", "bad_date") %in% codes))
  expect_null(session_get(sid)$material_correo_calendario)
  pr <- mount_mail_cronograma(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  h <- .cmail_fx_call(pr, sid, "PUT", "/api/recopiladores/correo/cronograma/calendario",
                      '{"expected_revision":0,"eventos":[{"nombre":"Feriado","desde":"2026-12-08","hasta":"2026-12-08"}]}')
  expect_identical(h$status, 200L)
  expect_identical(h$body$calendario_academico$eventos[[1]]$desde, "2026-12-08")
})

test_that("con dos rondas el alcance se cuenta sobre los públicos, y los envíos iguales del día son una fila", {
  # Rojo con la cuenta por campañas: cuatro públicos y cinco campañas dejaban la ronda 1 como parcial.
  cp <- function(id, publico, ronda, dias) list(
    campaign_id = id, name = paste(publico, "ronda", ronda), actor = publico, relacion = list(publico = tolower(publico), ronda = ronda),
    sends = list(.crono_envio("invitacion", dias[[1]], "todos", "Invitación"),
                 .crono_envio("recordatorio", dias[[2]], "sin_respuesta", "Recordatorio 1", "recordatorio-1")))
  r1 <- c("2026-11-30", "2026-12-03")
  camp <- list(cp("a1", "Estudiantes", 1L, r1), cp("b1", "Docentes", 1L, r1), cp("c1", "Administrativos", 1L, r1),
               cp("d1", "Egresados", 1L, r1), cp("d2", "Egresados", 2L, c("2026-12-09", "2026-12-14")))
  m <- .cmail_crono_modelo(camp, hoy = as.Date("2026-12-10"),
                           registrados = list(a1 = c("invitacion", "recordatorio-1"), b1 = c("invitacion", "recordatorio-1"),
                                              c1 = c("invitacion", "recordatorio-1"), d1 = "invitacion", d2 = "invitacion"))
  expect_identical(vapply(m$filas, `[[`, "", "nombre"),
                   c("Invitación, ronda 1", "Recordatorio 1, ronda 1", "Invitación, ronda 2", "Recordatorio 1, ronda 2"))
  expect_identical(vapply(m$filas, `[[`, "", "publicos_rotulo"), c("4 de 4 públicos", "4 de 4 públicos", "Egresados", "Egresados"))
  expect_identical(vapply(m$filas, function(f) f$alcance$tipo, ""),
                   c("todos_los_publicos", "todos_los_publicos", "algunos_publicos", "algunos_publicos"))
  # Solo falta registro donde la fecha ya pasó: el del 14 todavía no llega.
  expect_identical(lapply(m$filas, function(f) unlist(f$sin_registro)), list(NULL, "Egresados", NULL, NULL))
  expect_identical(m$resumen[c("a_algunos_publicos", "sin_registro", "publicos_con_envios_fechados")],
                   list(a_algunos_publicos = 2L, sin_registro = 1L, publicos_con_envios_fechados = 4L))
  expect_identical(m$fases[[1]]$actividades[[1]]$alcance$tipo, "todos_los_publicos")
})
