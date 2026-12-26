# Carga > Revisión cuenta los códigos que la lista de su pregunta no tiene (recorrido de 10-12: un 7 en una escala
# 1 a 4 pasaba como "Coinciden con su lista").

instrumento_de_prueba <- function() {
  list(
    survey = data.frame(
      type = c("select_one", "select_multiple", "select_one or_other", "integer", "select_one"),
      name = c("acuerdo", "medios", "sexo", "edad", "externa"),
      list_name = c("acuerdo", "medios", "sexo", NA, "sin_lista"),
      stringsAsFactors = FALSE
    ),
    choices = data.frame(
      list_name = c(rep("acuerdo", 5), rep("medios", 3), rep("sexo", 2)),
      name = c("1", "2", "3", "4", "99", "1", "2", "3", "1", "2"),
      stringsAsFactors = FALSE
    )
  )
}

test_that("cuenta los casos con un código fuera de la lista de su pregunta", {
  data <- data.frame(
    acuerdo = c(1, 7, 99, NA, 7),
    medios = c("1 2", "3 8", "", NA, "9"),
    sexo = c("1", "other", "2", "1", "2"),
    edad = c(20, 30, 40, 50, 60),
    externa = c("a", "b", "c", "d", "e"),
    stringsAsFactors = FALSE
  )
  out <- .carga_review_codigos_fuera(data, instrumento_de_prueba())
  expect_equal(out$n, 2L)
  por_variable <- stats::setNames(out$preguntas, vapply(out$preguntas, `[[`, "", "variable"))
  expect_equal(por_variable$acuerdo$casos, 2L)
  expect_equal(unlist(por_variable$acuerdo$codigos), "7")
  expect_equal(por_variable$medios$casos, 2L)
  expect_equal(unlist(por_variable$medios$codigos), c("8", "9"))
  # `or_other` admite "other"; una lista que no está en `choices` no se juzga.
  expect_null(por_variable$sexo)
  expect_null(por_variable$externa)
})

test_that("una base sin códigos fuera de lista devuelve cero preguntas", {
  data <- data.frame(acuerdo = c(1, 2, 99), medios = c("1", "2 3", ""), stringsAsFactors = FALSE)
  out <- .carga_review_codigos_fuera(data, instrumento_de_prueba())
  expect_equal(out$n, 0L)
  expect_length(out$preguntas, 0L)
})

test_that("con el instrumento leído por reporte_instrumento(), \"other\" de or_other no cuenta como fuera de lista", {
  # El lector real parte `type` en tipo y lista y descarta `or_other` (hallazgo de revisión del PR 135).
  xlsx <- tempfile(fileext = ".xlsx")
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", data.frame(
    type = c("select_one sexo or_other", "select_one acuerdo"),
    name = c("sexo", "acuerdo"),
    label = c("Sexo", "Acuerdo"),
    stringsAsFactors = FALSE
  ))
  openxlsx::addWorksheet(wb, "choices")
  openxlsx::writeData(wb, "choices", data.frame(
    list_name = c("sexo", "sexo", "acuerdo", "acuerdo"),
    name = c("1", "2", "1", "2"),
    label = c("Mujer", "Hombre", "Sí", "No"),
    stringsAsFactors = FALSE
  ))
  openxlsx::saveWorkbook(wb, xlsx, overwrite = TRUE)
  instrumento <- suppressWarnings(reporte_instrumento(xlsx))
  expect_false(any(grepl("or_other", instrumento$survey$type, fixed = TRUE)))
  data <- data.frame(sexo = c("1", "other", "2"), acuerdo = c("1", "2", "7"), stringsAsFactors = FALSE)
  out <- .carga_review_codigos_fuera(data, instrumento)
  expect_equal(out$n, 1L)
  expect_equal(out$preguntas[[1]]$variable, "acuerdo")
})

.ccf_cerrada <- function(dir, accion) {
  d <- .m1_datos(); d$p4[c(2, 5)] <- 7
  sid <- .m1_sesion(dir, datos_personas = d)
  validacion_scope_set(sid, "Personas", "reglas_custom", list(.m1_regla("RC_001", "fuera_catalogo", list("p4"),
                                                                        list(valores = list("1", "2")))))
  .m2_auditar(sid, "Personas")
  decision <- c(list(source_id = "RC_001", status = "ready", rationale = "x"), accion)
  scope <- validacion_scope_get(sid, "Personas")
  validacion_scope_set(sid, "Personas", "limpieza_draft",
                       .limpieza_upsert_decision(list(), decision, scope = scope)$decisions)
  sid
}

test_that("un código vaciado o aceptado en Validación deja de estar por decidir al cerrar la base", {
  casos <- list(list(action_type = "nullify_fields", target_variable = "p4"), list(action_type = "ignore_rule"),
                list(action_type = "exclude_cases"))
  for (accion in casos) {
    sid <- .ccf_cerrada(withr::local_tempdir(), accion)
    antes <- .carga_review_payload(sid, "Personas", con_propias = FALSE)$codigos_fuera
    expect_identical(antes$n, 1L, info = accion$action_type)
    limpieza_finalize(sid, "Personas", validacion_scope_get(sid, "Personas"))
    despues <- .carga_review_payload(sid, "Personas", con_propias = FALSE)$codigos_fuera
    expect_identical(c(despues$n, despues$n_resueltas), c(0L, 1L), info = accion$action_type)
    expect_match(despues$resuelto_en, "^\\d{4}-\\d{2}-\\d{2}T")
    # Reabrir la base la devuelve a "por decidir".
    limpieza_revertir_promocion(sid, "Personas")
    expect_identical(.carga_review_payload(sid, "Personas", con_propias = FALSE)$codigos_fuera$n, 1L)
    session_delete(sid)
  }
})
