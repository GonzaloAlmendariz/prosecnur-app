# Lista de prueba del correo (Material de campo › Correo › Revisión, ADR 0155 §5): la lista del equipo como dato
# personal fuera de state.rds, la inclusión por campaña y la prueba real en Mailchimp con un doble (sin red).

.cmail_fx_usar_plantilla_de_lista()

.pru_err <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)
.pru_ok <- function(body = list()) list(status = 200L, body = body, headers = list())
.pru_key <- paste0(strrep("b", 32), "-us21")

.pru_sesion <- function() {
  sid <- .cmail_fx_session()
  .cmail_fx_import(sid, csv = .cmail_fx_recipients_csv())
  invisible(utils::capture.output(.cmail_fx_completar(sid)))
  sid
}
.pru_campana <- function(sid) collection_mail_campaigns_get(sid)$campaigns[[1]]$campaign_id

.pru_equipo <- list(list(nombre = "Coordinación de campo", equipo = "Pulso", correo = "campo@pulso.example"),
                    list(nombre = "Oficina de proyectos", equipo = "Cliente", correo = "OFICINA@cliente.example"))

test_that("la lista del equipo se guarda fuera de state.rds y cada campaña elige a quién incluye", {
  sid <- .pru_sesion(); on.exit(session_delete(sid), add = TRUE)
  cid <- .pru_campana(sid)
  r <- collection_mail_prueba_lista_put(sid, cid, .pru_equipo)
  expect_identical(vapply(r$personas, `[[`, "", "id"), c("p1", "p2"))
  expect_identical(r$personas[[2]]$correo, "oficina@cliente.example")
  expect_identical(r$incluidas, 2L)
  # Ningún correo en el estado de la sesión.
  expect_false(any(grepl("@", unlist(session_get(sid)$material_correo_prueba), fixed = TRUE)))
  r <- collection_mail_prueba_incluir(sid, cid, list("p2", "p9"))
  expect_identical(r$incluidas, 1L)
  expect_identical(unlist(session_get(sid)$material_correo_prueba$campanas[[cid]]$excluidos), "p2")
})

test_that("una lista inválida falla con su causa", {
  sid <- .pru_sesion(); on.exit(session_delete(sid), add = TRUE)
  cid <- .pru_campana(sid)
  expect_identical(.pru_err(collection_mail_prueba_lista_put(sid, cid, list(list(nombre = "Sin correo", correo = "x"))))$code, "E_MAIL_PRUEBA_LISTA")
  doble <- list(.pru_equipo[[1]], .pru_equipo[[1]])
  expect_identical(.pru_err(collection_mail_prueba_lista_put(sid, cid, doble))$code, "E_MAIL_PRUEBA_LISTA")
  expect_identical(.pru_err(collection_mail_prueba_preparar(sid, cid, NULL, "lst1", "PULSO", "pulso@ejemplo.org"))$code,
                   "E_MAIL_PRUEBA_SIN_PERSONAS")
})

test_that("la lista viaja en files/contactos/_prueba del .pulso y vuelve al abrir", {
  sid <- .pru_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_prueba_lista_put(sid, .pru_campana(sid), .pru_equipo)
  stage <- tempfile("stage"); dir.create(stage); on.exit(unlink(stage, recursive = TRUE), add = TRUE)
  m <- .cmail_contactos_pack(session_get(sid), stage)
  entrada <- Filter(function(e) grepl("_prueba/lista.rds$", e$path), m)
  expect_length(entrada, 1L)
  expect_identical(entrada[[1]]$sensitivity, "personal_data")
  otra <- session_create(); on.exit(session_delete(otra), add = TRUE)
  .cmail_contactos_unpack(stage, session_get(otra))
  expect_identical(length(.cmail_prueba_lista_load(session_get(otra))$personas), 2L)
})

test_that("los campos de la prueba llevan el nombre, un enlace de prueba y vacío en lo demás", {
  aud <- list(merge = list(FNAME = c("Ana", "Luis"), CARRERA = c("Sociología", "Economía"),
                           ENLACE = c("https://ejemplo.org/r/A?t=tokana01", "https://ejemplo.org/r/A?t=tokcar02")))
  m <- .cmail_prueba_merge(aud, list(list(id = "p1", nombre = "Coordinación de campo")), "https://ejemplo.org/r/A", "t")
  expect_identical(m$FNAME, "Coordinación de campo")
  expect_identical(m$CARRERA, "")
  expect_identical(m$ENLACE, "https://ejemplo.org/r/A?t=prueba-p1")
})

test_that("preparar la prueba real sube al equipo con su etiqueta y crea el borrador para ese segmento", {
  sid <- .pru_sesion(); on.exit(session_delete(sid), add = TRUE)
  cid <- .pru_campana(sid)
  collection_mail_prueba_lista_put(sid, cid, .pru_equipo)
  calls <- list(); segs <- list(list(id = 41L, name = "Recuperación de estudiantes"))
  http <- function(method, url, key, body = NULL) {
    calls[[length(calls) + 1L]] <<- list(method = method, url = url, body = body)
    path <- sub("^https://us21\\.api\\.mailchimp\\.com/3\\.0", "", sub("\\?.*$", "", url))
    if (method == "GET" && grepl("/segments$", path)) return(.pru_ok(list(segments = segs)))
    if (method == "POST" && grepl("/segments$", path)) { segs[[length(segs) + 1L]] <<- list(id = 77L, name = body$name); return(.pru_ok(list(id = 77L))) }
    if (method == "GET" && grepl("/segments/[0-9]+/members$", path)) return(.pru_ok(list(members = list(), total_items = 0L)))
    if (method == "POST" && grepl("/segments/[0-9]+$", path)) return(.pru_ok(list(total_added = length(body$members_to_add), errors = list())))
    if (method == "GET" && grepl("/merge-fields$", path)) return(.pru_ok(list(merge_fields = list(list(tag = "FNAME", name = "First Name")))))
    if (method == "POST" && grepl("/merge-fields$", path)) return(.pru_ok(list(tag = body$tag)))
    if (method == "POST" && grepl("^/lists/[^/]+$", path)) return(.pru_ok(list(total_created = length(body$members), total_updated = 0L, error_count = 0L, errors = list())))
    if (method == "POST" && path == "/file-manager/files") return(.pru_ok(list(full_size_url = sprintf("https://mcusercontent.com/x/%s", body$name))))
    if (method == "POST" && path == "/campaigns") return(.pru_ok(list(id = "c0ffee", web_id = 123456L)))
    if (method == "PUT" && grepl("/content$", path)) return(.pru_ok(list()))
    if (method == "GET" && grepl("^/campaigns/[^/]+$", path)) return(.pru_ok(list(recipients = list(recipient_count = 2L))))
    stop("llamada inesperada: ", method, " ", url)
  }
  local_mocked_bindings(.connections_token_require = function(...) .pru_key, .mc_http = http, .mc_sleep = function(...) NULL)
  r <- collection_mail_prueba_preparar(sid, cid, NULL, "lst1", "PULSO PUCP", "pulso@ejemplo.org")
  expect_identical(r$borrador$edit_url, "https://us21.admin.mailchimp.com/campaigns/edit?id=123456")
  expect_identical(r$ultima$personas, 2L)
  subida <- Filter(function(x) x$method == "POST" && grepl("/lists/lst1$", x$url), calls)[[1]]$body$members
  expect_identical(vapply(subida, function(m) m$email_address, ""), c("campo@pulso.example", "oficina@cliente.example"))
  expect_identical(subida[[1]]$merge_fields$FNAME, "Coordinación de campo")
  # El borrador va al segmento de la etiqueta de prueba, nunca al público de la campaña.
  camp <- Filter(function(x) x$method == "POST" && grepl("/campaigns$", x$url), calls)[[1]]$body
  expect_identical(camp$recipients$segment_opts$conditions[[1]]$value, 77L)
  expect_match(camp$settings$title, "\\(prueba\\)$")
  expect_length(Filter(function(x) grepl("/actions/(send|schedule|test)", x$url), calls), 0L)
})
