.dv_wb <- function(con_xml = TRUE, form = "enc") {
  filas <- list(list("text", "codigo", "Código", ""), list("text", "veredicto_txt", "Veredicto", ""))
  if (con_xml) filas <- c(list(list("xml-external", "encuesta", "", form)), filas)
  list(survey = list(columns = list("type", "name", "label", "pulso_formulario"), rows = filas),
       choices = list(columns = list("list_name", "name", "label"), rows = list()),
       settings = list(columns = list("form_title", "form_id", "version"), rows = list(list("Control", "control", "1"))))
}

.dv_sesion <- function(kobo_enc = list(base_url = "https://kf.kobotoolbox.org", asset_uid = "encUID")) {
  sid <- session_create()
  s <- session_get(sid)
  enc <- .xlsform_forms_as_entry(list(workbook = .dv_wb(FALSE)), id = "enc", name = "Encuesta")
  enc$kobo <- kobo_enc
  s <- .xlsform_forms_upsert(s, enc)
  ctl <- .xlsform_forms_as_entry(list(workbook = .dv_wb(TRUE)), id = "ctl", name = "Control")
  s <- .xlsform_forms_upsert(s, ctl)
  .session_env[[sid]] <- s
  sid
}

test_that("las filas xml-external con su formulario se leen del workbook", {
  v <- xlsform_datos_vinculados_de(.dv_wb())
  expect_equal(v, list(list(nombre = "encuesta", form_id = "enc")))
  expect_length(xlsform_datos_vinculados_de(.dv_wb(FALSE)), 0)
})

test_that("publicar el control enlaza los datos de la encuesta antes de desplegar", {
  sid <- .dv_sesion()
  on.exit(session_delete(sid), add = TRUE)
  orden <- character(0)
  local_mocked_bindings(
    .connections_token_require = function(...) "tok",
    .connections_profile_base_url = function(...) "https://kf.kobotoolbox.org",
    kobo_api_import_xlsform = function(path, ...) {
      survey <- openxlsx::read.xlsx(path, "survey")
      expect_false("pulso_formulario" %in% names(survey))
      orden <<- c(orden, "import"); list(uid = "imp")
    },
    kobo_api_poll_import = function(payload, ...) list(status = "complete", messages = list(created = list(list(uid = "ctlUID")))),
    kobo_api_compartir_datos = function(uid, ...) { orden <<- c(orden, paste0("compartir:", uid)); NULL },
    kobo_api_enlazar_datos = function(uid, fuente, nombre, ...) { orden <<- c(orden, sprintf("enlazar:%s<-%s:%s", uid, fuente, nombre)); "creado" },
    kobo_api_deploy_asset = function(uid, ...) { orden <<- c(orden, "deploy"); list(version_id = "v1") }
  )
  out <- xlsform_kobo_publicar(sid, "ctl")
  expect_equal(out$kobo$asset_uid, "ctlUID")
  expect_equal(orden, c("import", "compartir:encUID", "enlazar:ctlUID<-encUID:encuesta", "deploy"))
})

test_that("si la encuesta no está publicada en Kobo, el control no se publica y se dice cuál", {
  sid <- .dv_sesion(kobo_enc = NULL)
  on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(
    .connections_profile_base_url = function(...) "https://kf.kobotoolbox.org",
    .connections_token_require = function(...) stop("no debía pedir el token"),
    kobo_api_import_xlsform = function(...) stop("no debía importar")
  )
  err <- tryCatch(xlsform_kobo_publicar(sid, "ctl"), api_error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_match(conditionMessage(err), "Publica primero \"Encuesta\"")
})

test_that("enlazar datos no repite un enlace que ya existe", {
  llamadas <- list()
  local_mocked_bindings(.kobo_api_request_json = function(url, token, method = "GET", json_body = NULL, ...) {
    llamadas[[length(llamadas) + 1L]] <<- list(url = url, method = method, body = json_body)
    if (identical(method, "GET")) {
      return(list(ok = TRUE, parsed = list(results = list(list(filename = "encuesta",
                                                                source = "https://kf.kobotoolbox.org/api/v2/assets/encUID/")))))
    }
    list(ok = TRUE, parsed = list())
  })
  expect_equal(kobo_api_enlazar_datos("ctlUID", "encUID", "encuesta", "tok", "https://kf.kobotoolbox.org"), "existente")
  expect_equal(kobo_api_enlazar_datos("ctlUID", "encUID", "otra", "tok", "https://kf.kobotoolbox.org"), "creado")
  post <- llamadas[[length(llamadas)]]
  expect_equal(post$method, "POST")
  expect_equal(post$url, "https://kf.kobotoolbox.org/api/v2/assets/ctlUID/paired-data/")
  expect_equal(post$body$source, "https://kf.kobotoolbox.org/api/v2/assets/encUID/")
  expect_equal(post$body$filename, "otra")
  kobo_api_compartir_datos("encUID", "tok", "https://kf.kobotoolbox.org")
  patch <- llamadas[[length(llamadas)]]
  expect_equal(patch$method, "PATCH")
  expect_true(isTRUE(patch$body$data_sharing$enabled))
})
