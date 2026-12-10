# Uso del formulario, contrato de control por tipo de estudio, vínculo con Kobo y formularios de control de
# Material (xlsform_control_contrato.R, xlsform_kobo_vinculo.R, collection_formularios_control.R). Sin red: Kobo
# y el token se sustituyen.

fc_hoja <- function(columns, rows) list(columns = as.list(columns), rows = lapply(rows, as.list))

fc_consolidado <- function(con_intentos = TRUE, ump_tipo = "select_one ump", intentos_tipo = "integer", ump_nombre = "ump") {
  filas <- list(
    c("start", "start", ""),
    c("begin_group", "identificacion_consolidado", "Identificación"),
    c("select_one enc", "codigo_pulso", "Código Pulso"),
    c(ump_tipo, ump_nombre, "UMP"),
    c("end_group", "", ""),
    c("integer", "encuestas_efectivas", "Encuestas efectivas"),
    c("integer", "no_queria_participar", "No quería participar")
  )
  if (con_intentos) filas <- c(filas, list(c(intentos_tipo, "total_intentos", "Total de intentos")))
  list(
    survey = fc_hoja(c("type", "name", "label"), filas),
    choices = fc_hoja(c("list_name", "name", "label"), list(c("enc", "P001", "P001"), c("ump", "1", "UMP 1"))),
    settings = fc_hoja(c("form_title", "form_id"), list(c("Consolidado del recorrido", "consolidado")))
  )
}

fc_sesion <- function(familia = "territorial", workbook = fc_consolidado(), uso = NULL) {
  sid <- session_create()
  s <- session_get(sid)
  s$monitoreo_config <- list(monitoreo_profile = list(family = familia))
  entry <- .xlsform_forms_as_entry(list(workbook = workbook, source = list(kind = "editor")), id = "form-control")
  if (!is.null(uso)) entry$uso <- uso
  s <- .xlsform_forms_upsert(s, entry)
  .session_env[[sid]] <- s
  sid
}

test_that("sin uso declarado un formulario es la encuesta; el autosave no borra el uso ni el vínculo", {
  sid <- fc_sesion()
  expect_equal(xlsform_uso_de(.xlsform_forms_get(session_get(sid), "form-control")), "encuesta")
  xlsform_uso_declarar(sid, "form-control", "control")
  .xkv_guardar(sid, "form-control", "kobo", list(base_url = "https://kf.kobotoolbox.org", asset_uid = "aBc123"))
  # El autosave del editor reescribe la entrada sin uso ni kobo.
  s <- session_get(sid)
  s <- .xlsform_forms_upsert(s, .xlsform_forms_as_entry(list(workbook = fc_consolidado(), source = list()), id = "form-control"), cliente = TRUE)
  entry <- .xlsform_forms_get(s, "form-control")
  expect_equal(xlsform_uso_de(entry), "control")
  expect_equal(xlsform_kobo_de(entry)$asset_uid, "aBc123")
  listado <- .xlsform_forms_list(s)[[1]]
  expect_equal(listado$uso, "control")
  expect_match(listado$kobo$url, "#/forms/aBc123/landing$")
  expect_error(xlsform_uso_declarar(sid, "form-control", "bitacora"), class = "api_error")
})

test_that("el contrato de control depende del tipo de estudio y se empareja por nombre, alias y tipo", {
  completo <- xlsform_control_revisar(fc_consolidado(), "territorial")
  expect_true(completo$cumple)
  expect_equal(completo$titulo, "Consolidado del recorrido de la UMP")
  # El código va dentro de un grupo: se empareja por el último segmento del nombre.
  codigo <- Filter(function(x) x$nombre == "codigo_pulso", completo$obligatorios)[[1]]
  expect_equal(codigo$estado, "ok")
  opcional <- Filter(function(x) x$nombre == "no_queria_participar", completo$opcionales)[[1]]
  expect_equal(opcional$estado, "ok")

  sin_intentos <- xlsform_control_revisar(fc_consolidado(con_intentos = FALSE), "territorial")
  expect_false(sin_intentos$cumple)
  expect_equal(sin_intentos$faltan, "Total de intentos")

  # La UMP como nota no sirve: está, pero con otro tipo.
  tipo <- xlsform_control_revisar(fc_consolidado(ump_tipo = "calculate"), "territorial")
  ump <- Filter(function(x) x$nombre == "ump", tipo$obligatorios)[[1]]
  expect_equal(ump$estado, "tipo")
  expect_false(tipo$cumple)

  # El mismo formulario no cumple el contrato telefónico: el código Pulso sirve de código del caso (alias), pero
  # faltan quién verificó y el veredicto.
  tel <- xlsform_control_revisar(fc_consolidado(), "telefonico")
  expect_false(tel$cumple)
  expect_setequal(tel$faltan, c("Supervisor", "Veredicto"))

  # Sin familia declarada rige el contrato general.
  expect_equal(xlsform_control_revisar(fc_consolidado(), "")$familia, "digital_general")
})

test_that("la dirección de Kobo se lee de la pantalla del proyecto o de la API", {
  expect_equal(xlsform_kobo_leer_direccion("https://kf.kobotoolbox.org/#/forms/aXyZ9/landing"),
               list(base_url = "https://kf.kobotoolbox.org", asset_uid = "aXyZ9"))
  expect_equal(xlsform_kobo_leer_direccion("https://eu.kobotoolbox.org/api/v2/assets/q1W2/?format=json")$asset_uid, "q1W2")
  expect_null(xlsform_kobo_leer_direccion("https://docs.google.com/spreadsheets/d/abc"))
  expect_null(xlsform_kobo_leer_direccion("kf.kobotoolbox.org/#/forms/a"))
})

test_that("publicar en Kobo importa el XLSForm limpio, despliega y guarda el vínculo; volver a publicar reemplaza", {
  sid <- fc_sesion(uso = "control")
  llamadas <- list()
  local_mocked_bindings(
    .connections_token_require = function(...) "tok",
    .connections_profile_base_url = function(...) "https://kf.kobotoolbox.org",
    kobo_api_import_xlsform = function(path, token, base_url, destination = "", ...) {
      hojas <- openxlsx::getSheetNames(path)
      survey <- openxlsx::read.xlsx(path, "survey")
      llamadas[[length(llamadas) + 1L]] <<- list(destination = destination, hojas = hojas, nombres = survey$name)
      list(uid = "imp1", status = "processing")
    },
    kobo_api_poll_import = function(payload, ...) list(status = "complete", messages = list(created = list(list(uid = "asset9")))),
    kobo_api_deploy_asset = function(uid, ...) list(asset = list(uid = uid), active = TRUE, version_id = "v1")
  )
  out <- xlsform_kobo_publicar(sid, "form-control")
  expect_equal(out$kobo$asset_uid, "asset9")
  expect_equal(out$kobo$origen, "publicado")
  expect_false(out$reemplazado)
  expect_equal(llamadas[[1]]$destination, "")
  expect_equal(llamadas[[1]]$hojas[1:3], c("survey", "choices", "settings"))
  expect_true("encuestas_efectivas" %in% llamadas[[1]]$nombres)

  otra <- xlsform_kobo_publicar(sid, "form-control")
  expect_true(otra$reemplazado)
  expect_equal(llamadas[[2]]$destination, "https://kf.kobotoolbox.org/api/v2/assets/asset9/")
  expect_equal(otra$kobo$asset_uid, "asset9")
})

test_that("el consolidado acepta el total calculado y solo los alias que lee Monitoreo", {
  # El exportador territorial arma total_intentos como calculate (efectivas + no efectivas).
  calculado <- xlsform_control_revisar(fc_consolidado(intentos_tipo = "calculate"), "territorial")
  expect_true(calculado$cumple)
  # `unidad_muestreo` no lo reconoce el lector del consolidado: no puede cumplir como UMP.
  otro_nombre <- xlsform_control_revisar(fc_consolidado(ump_nombre = "unidad_muestreo"), "territorial")
  expect_false(otro_nombre$cumple)
  expect_true("UMP" %in% otro_nombre$faltan)
  # Cada alias aceptado del contrato territorial lo resuelve el lector al mismo campo.
  for (campo in xlsform_contrato_control("territorial")$obligatorios) {
    canon <- .monitoreo_territorial_occurrence_canonical_field(campo$nombre)
    for (a in campo$alias) expect_equal(.monitoreo_territorial_occurrence_canonical_field(a), canon)
  }
})

test_that("si Kobo rechaza la importación al republicar, no se despliega el proyecto anterior", {
  sid <- fc_sesion(uso = "control")
  desplegados <- character(0)
  rechazar <- FALSE
  local_mocked_bindings(
    .connections_token_require = function(...) "tok",
    .connections_profile_base_url = function(...) "https://kf.kobotoolbox.org",
    kobo_api_import_xlsform = function(...) list(uid = "imp", status = "processing"),
    kobo_api_poll_import = function(payload, ...) {
      if (rechazar) stop("Kobo devolvio un resultado de importacion no valido: provider_reported_failure")
      list(status = "complete", messages = list(created = list(list(uid = "asset9"))))
    },
    kobo_api_deploy_asset = function(uid, ...) { desplegados <<- c(desplegados, uid); list(active = TRUE, version_id = "v1") }
  )
  xlsform_kobo_publicar(sid, "form-control")
  rechazar <- TRUE
  err <- tryCatch(xlsform_kobo_publicar(sid, "form-control"), api_error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_equal(desplegados, "asset9")
})

test_that("un formulario de control incompleto no se publica: se dice qué falta", {
  sid <- fc_sesion(workbook = fc_consolidado(con_intentos = FALSE), uso = "control")
  local_mocked_bindings(
    .connections_token_require = function(...) stop("no debía pedir el token"),
    kobo_api_import_xlsform = function(...) stop("no debía importar")
  )
  err <- tryCatch(xlsform_kobo_publicar(sid, "form-control"), api_error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_match(conditionMessage(err), "total de intentos")
})

test_that("vincular guarda el proyecto aunque la cuenta conectada no lo pueda leer", {
  sid <- fc_sesion()
  local_mocked_bindings(.connections_token_require = function(...) stop_api(400, "E_KOBO_TOKEN", "Falta token Kobo guardado."))
  out <- xlsform_kobo_vincular(sid, "form-control", "https://kf.kobotoolbox.org/#/forms/zz77/summary")
  expect_equal(out$kobo$asset_uid, "zz77")
  expect_false(out$nombre_leido)
  expect_error(xlsform_kobo_vincular(sid, "form-control", "no es una dirección"), class = "api_error")
  xlsform_kobo_desvincular(sid, "form-control")
  expect_null(xlsform_kobo_de(.xlsform_forms_get(session_get(sid), "form-control")))
})

test_that("Material asigna formularios de control a sus campañas y Monitoreo los ve con su campaña", {
  sid <- fc_sesion(uso = "control")
  local_mocked_bindings(.mcamp_list = function(s) list(campaigns = list(
    list(id = "territorial.principal", tipo = "territorial", name = "Campo Lima"),
    list(id = "correo.c1", tipo = "correo", name = "Invitación")
  )))
  get <- material_formularios_control_get(sid)
  expect_equal(vapply(get$campanas, function(c) c$id, ""), "territorial.principal")
  expect_length(get$formularios, 1L)

  out <- material_formularios_control_asignar(sid, "territorial.principal", "form-control")
  expect_equal(unlist(out$campanas[[1]]$formularios), "form-control")
  campanas <- material_formularios_control_campanas_de(session_get(sid), "form-control")
  expect_equal(campanas[[1]]$nombre, "Campo Lima")

  # Un correo no lleva formulario de campo; una encuesta no se asigna como control.
  expect_error(material_formularios_control_asignar(sid, "correo.c1", "form-control"), class = "api_error")
  xlsform_uso_declarar(sid, "form-control", "encuesta")
  expect_error(material_formularios_control_asignar(sid, "territorial.principal", "form-control"), class = "api_error")
  # Quitar sí se puede aunque ya no sea de control.
  out <- material_formularios_control_asignar(sid, "territorial.principal", "form-control", asignado = FALSE)
  expect_length(out$campanas[[1]]$formularios, 0L)
})

test_that("Monitoreo lista los formularios del estudio con su uso, su proyecto en Kobo y si ya está conectado", {
  sid <- fc_sesion(uso = "control")
  .xkv_guardar(sid, "form-control", "kobo", list(base_url = "https://kf.kobotoolbox.org", asset_uid = "asset9"))
  s <- session_get(sid)
  s$monitoreo_sources <- list(list(id = "k1", kind = "kobo", asset_uid = "asset9", role = "ocurrencias_campo"))
  forms <- monitoreo_formularios_del_estudio(s)
  expect_length(forms, 1L)
  expect_equal(forms[[1]]$uso, "control")
  expect_true(forms[[1]]$conectado)
  expect_true(forms[[1]]$cumple_control)
})

test_that("un formulario de control conectado en telefónico no entra al avance", {
  fuentes <- list(
    list(id = "enc", kind = "kobo", role = "respuestas", asset_uid = "a1", enabled = TRUE),
    list(id = "ver", kind = "kobo", role = "auditoria", asset_uid = "a2", enabled = TRUE)
  )
  elegidas <- monitoreo_fuentes_avance(fuentes, "telefonico")
  expect_equal(vapply(elegidas, function(f) f$id, ""), "enc")
  expect_equal(.monitoreo_source_role(list(role = "auditoria"), "kobo"), "auditoria")
})
