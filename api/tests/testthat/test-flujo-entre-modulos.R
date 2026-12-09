# Recorrido de un estudio telefónico sintético por todos los módulos (2026-12-09):
# lo que un módulo declaraba y otro no veía.

test_that("la tarjeta de Monitoreo del Home toma el tipo declarado en la Ficha", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.project_overview_payload(sid)$facts$monitoreo$family, "")
  .planner_declarar(sid, "perfiles", list(list(tipo = "telefonico")), 0L)
  expect_identical(.project_overview_payload(sid)$facts$monitoreo$family, "telefonico")
  # Lo que Monitoreo guarda en su perfil manda sobre la Ficha.
  s <- session_get(sid)
  s$monitoreo_config <- list(monitoreo_profile = list(family = "acreditacion"))
  .session_env[[sid]] <- s
  expect_identical(.project_overview_payload(sid)$facts$monitoreo$family, "acreditacion")
})

test_that("un tablero que nunca se guardó toma el nombre del estudio de la Ficha", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.tablero_leer(session_get(sid))$identidad$titulo, "")
  .planner_declarar(sid, "estudio", list(nombre = "Satisfacción de usuarios 2026"), 0L)
  expect_identical(.tablero_leer(session_get(sid))$identidad$titulo, "Satisfacción de usuarios 2026")
  # Uno guardado conserva su título, aunque sea vacío.
  s <- session_get(sid)
  s$dashboard_tablero <- .tablero_vacio()
  expect_identical(.tablero_leer(s)$identidad$titulo, "")
})

.revisiones_de_prueba <- function() {
  list(
    list(revision_id = "r1", form_id = "form-a", revision_no = 1L),
    list(revision_id = "r2", form_id = "form-a", revision_no = 2L),
    list(revision_id = "rb", form_id = "form-b", revision_no = 1L)
  )
}

test_that("el instrumento del estudio dice de qué formulario de la biblioteca sale", {
  s <- list(instrument_revisions = .revisiones_de_prueba())
  expect_identical(.xlsform_instrumento_form_id(s, "r1"), "form-a")
  expect_identical(.xlsform_instrumento_form_id(s, "rb"), "form-b")
  expect_null(.xlsform_instrumento_form_id(s, "otra"))
  expect_null(.xlsform_instrumento_form_id(s, NULL))
})

test_that("la base sabe si usa la última revisión publicada de su formulario", {
  s <- list(instrument_revisions = .revisiones_de_prueba())
  atrasada <- .instrument_revision_vigencia(s, list(instrument_revision_id = "r1"))
  expect_identical(atrasada$revision_no, 1L)
  expect_identical(atrasada$ultima_no, 2L)
  expect_false(atrasada$al_dia)
  expect_true(.instrument_revision_vigencia(s, list(instrument_revision_id = "r2"))$al_dia)
  # Otra revisión 1 de otro formulario no cuenta.
  expect_true(.instrument_revision_vigencia(s, list(instrument_revision_id = "rb"))$al_dia)
  expect_null(.instrument_revision_vigencia(s, list()))
  expect_null(.instrument_revision_vigencia(s, list(instrument_revision_id = "no-existe")))
})
