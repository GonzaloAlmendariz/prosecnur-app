# Lo que cambia al volver a publicar un formulario en Kobo (xlsform_kobo_comparar.R). Sin red.

xkc_hoja <- function(columnas, ...) list(columns = as.list(columnas), rows = lapply(list(...), as.list))

xkc_workbook <- function(survey, choices) list(
  survey = survey, choices = choices,
  settings = xkc_hoja(c("form_title", "form_id"), c("Hogares", "hogares"))
)

xkc_content <- function() list(
  survey = list(
    list(type = "start", name = "start"),
    list(type = "integer", name = "edad", label = list("Edad"), required = TRUE),
    list(type = "text", name = "barrio", label = list("Barrio")),
    list(type = "select_one", select_from_list_name = "si_no", name = "trabaja", label = list("¿Trabaja?")),
    list(type = "select_one", select_from_list_name = "agua", name = "agua", label = list("Fuente de agua")),
    list(type = "text", name = "nota_final", label = list("Observaciones"))
  ),
  choices = list(
    list(list_name = "si_no", name = "1", label = list("Sí")), list(list_name = "si_no", name = "2", label = list("No")),
    list(list_name = "agua", name = "1", label = list("Red pública")), list(list_name = "agua", name = "2", label = list("Pozo")),
    list(list_name = "agua", name = "3", label = list("Río"))
  )
)

xkc_igual <- function() xkc_workbook(
  xkc_hoja(c("type", "name", "label", "required"),
    c("start", "start", "", ""), c("integer", "edad", "Edad", "yes"), c("text", "barrio", "Barrio", ""),
    c("select_one si_no", "trabaja", "¿Trabaja?", ""), c("select_one agua", "agua", "Fuente de agua", ""),
    c("text", "nota_final", "Observaciones", "")),
  xkc_hoja(c("list_name", "name", "label"), c("si_no", "1", "Sí"), c("si_no", "2", "No"),
    c("agua", "1", "Red pública"), c("agua", "2", "Pozo"), c("agua", "3", "Río"))
)

xkc_dif <- function(wb) xlsform_kobo_diferencias(.xkc_desde_kobo(xkc_content()), .xkc_desde_hojas(xlsform_kobo_hojas(wb)))
xkc_clases <- function(dif) vapply(dif$afecta, function(d) d$clase, "")

test_that("el mismo formulario no tiene diferencias", {
  dif <- xkc_dif(xkc_igual())
  expect_length(dif$afecta, 0L)
  expect_equal(unlist(dif$nuevas), c(preguntas = 0L, opciones = 0L, textos = 0L, reglas = 0L))
  expect_equal(dif$n_comunes, 5L)
})

test_that("un código cambiado, una pregunta quitada y un tipo distinto afectan las respuestas recogidas", {
  wb <- xkc_igual()
  wb$survey$rows[[2]][[2]] <- "edad_anios"
  wb$survey$rows[[3]][[1]] <- "integer"
  wb$survey$rows[[6]] <- list("text", "email", "Correo", "")
  dif <- xkc_dif(wb)
  expect_setequal(xkc_clases(dif), c("codigo_pregunta", "tipo_pregunta", "pregunta_quitada"))
  codigo <- Filter(function(d) d$clase == "codigo_pregunta", dif$afecta)[[1]]
  expect_equal(c(codigo$de, codigo$a), c("edad", "edad_anios"))
  expect_equal(dif$nuevas$preguntas, 1L)
})

test_that("las opciones se comparan por código: renombrada, quitada, con otro texto y nueva", {
  wb <- xkc_igual()
  wb$choices$rows <- list(
    list("si_no", "si", "Sí"), list("si_no", "2", "No"),
    list("agua", "1", "Red pública"), list("agua", "2", "Camión cisterna"), list("agua", "4", "Lluvia"))
  dif <- xkc_dif(wb)
  expect_setequal(xkc_clases(dif), c("codigo_opcion", "opcion_quitada", "texto_opcion"))
  texto <- Filter(function(d) d$clase == "texto_opcion", dif$afecta)[[1]]
  expect_equal(c(texto$de, texto$antes, texto$texto), c("2", "Pozo", "Camión cisterna"))
  expect_equal(unlist(texto$preguntas), "agua")
  expect_equal(dif$nuevas$opciones, 1L)
})

test_that("una corrección de tilde o mayúscula en una opción no se señala, y el texto de una pregunta solo cuenta", {
  wb <- xkc_igual()
  wb$choices$rows[[5]][[3]] <- "RIO"
  wb$survey$rows[[2]][[3]] <- "Edad en años cumplidos"
  dif <- xkc_dif(wb)
  expect_length(dif$afecta, 0L)
  expect_equal(dif$nuevas$textos, 1L)
})

test_that("comparar lee las respuestas y la edición posterior, y dice qué se puede corregir desde el editor", {
  sid <- session_create()
  wb <- xkc_igual()
  wb$choices$rows <- wb$choices$rows[-5]
  s <- .xlsform_forms_upsert(session_get(sid), .xlsform_forms_as_entry(list(workbook = wb, source = list(kind = "editor")), id = "f1"))
  .session_env[[sid]] <- s
  expect_error(xlsform_kobo_comparar(sid, "f1"), class = "api_error")
  .xkv_guardar(sid, "f1", "kobo", list(base_url = "https://kf.kobotoolbox.org", asset_uid = "aB1", publicado_en = "2026-12-01T10:00:00Z"))
  local_mocked_bindings(
    .connections_token_require = function(...) "tok",
    .kobo_api_fetch_json = function(url, token) {
      expect_equal(url, "https://kf.kobotoolbox.org/api/v2/assets/aB1/?format=json")
      list(name = "Hogares", content = xkc_content(), deployment__submission_count = 120L, date_modified = "2026-12-02T10:00:00.123456Z")
    }
  )
  r <- xlsform_kobo_comparar(sid, "f1")
  expect_true(r$legible)
  expect_equal(r$respuestas, 120L)
  expect_equal(r$editado_en, "2026-12-02T10:00:00Z")
  expect_equal(xkc_clases(r), "opcion_quitada")
  expect_true(r$afecta[[1]]$corregible)
})

test_that("si Kobo no se puede leer, se dice el motivo y se da la descarga", {
  sid <- session_create()
  .session_env[[sid]] <- .xlsform_forms_upsert(session_get(sid), .xlsform_forms_as_entry(list(workbook = xkc_igual(), source = list()), id = "f1"))
  .xkv_guardar(sid, "f1", "kobo", list(base_url = "https://kf.kobotoolbox.org", asset_uid = "aB1"))
  local_mocked_bindings(
    .connections_token_require = function(...) "tok",
    .kobo_api_fetch_json = function(...) stop_api(404, "E_KOBO_NOT_FOUND", "Proyecto Kobo no encontrado.")
  )
  r <- xlsform_kobo_comparar(sid, "f1")
  expect_false(r$legible)
  expect_equal(r$motivo, "Proyecto Kobo no encontrado.")
  expect_equal(r$descarga, "https://kf.kobotoolbox.org/api/v2/assets/aB1.xls")
})
