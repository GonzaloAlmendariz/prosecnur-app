.wb_ne <- function(nombres) list(
  survey = list(columns = list("type", "name", "label"),
                rows = c(list(list("begin_group", "g", "Grupo")),
                         lapply(nombres, function(n) list("text", n, n)),
                         list(list("end_group", "", "")))),
  choices = list(columns = list("list_name", "name", "label"), rows = list()),
  settings = list(columns = list("form_title", "form_id", "version"), rows = list(list("F", "f", "1")))
)

test_that("renombrar una variable publicada avisa con el nombre y sugiere el nuevo", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  wb <- .wb_ne(c("edad", "sexo"))
  s <- .xlsform_forms_upsert(session_get(sid), .xlsform_forms_as_entry(list(workbook = wb), id = "f1"))
  .session_env[[sid]] <- s
  rev <- xlsform_revision_publish(sid, "f1", .xlsform_revision_hash(wb))$revision
  expect_equal(unlist(rev$variables), c("edad", "sexo"))
  expect_equal(xlsform_nombres_de_variables(wb), c("edad", "sexo"))

  s <- session_get(sid)
  # Sin cambios de nombre no hay aviso.
  expect_length(xlsform_nombres_estables_avisos(s, wb, rev), 0)
  renombrado <- .wb_ne(c("edad_anios", "sexo"))
  avisos <- xlsform_nombres_estables_avisos(s, renombrado, rev)
  expect_length(avisos, 1)
  expect_equal(avisos[[1]]$id, "nombres-publicados-cambiados")
  expect_match(avisos[[1]]$detail, "\"edad\"")
  expect_match(avisos[[1]]$detail, "\"edad_anios\"")

  # La publicación del borrador lleva el aviso entre sus advertencias, sin bloquear.
  entry <- s$xlsform_forms[["f1"]]
  entry$workbook <- renombrado
  pub <- .xlsform_revision_publication(s, entry)
  expect_true("nombres-publicados-cambiados" %in% vapply(pub$warnings, function(w) as.character(w$id), ""))
  expect_true(isTRUE(pub$can_publish))
})

test_that("una revisión sin nombres guardados los lee de su XLSX", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  wb <- .wb_ne(c("a", "b"))
  s <- .xlsform_forms_upsert(session_get(sid), .xlsform_forms_as_entry(list(workbook = wb), id = "f2"))
  .session_env[[sid]] <- s
  rev <- xlsform_revision_publish(sid, "f2", .xlsform_revision_hash(wb))$revision
  rev$variables <- NULL
  avisos <- xlsform_nombres_estables_avisos(session_get(sid), .wb_ne("a"), rev)
  expect_length(avisos, 1)
  expect_match(avisos[[1]]$title, "una variable")
  expect_length(xlsform_nombres_estables_avisos(session_get(sid), wb, NULL), 0)
})

test_that("la hora de fin guarda datos y la fila xml-external no", {
  wb <- list(survey = list(columns = list("type", "name"), rows = list(
    list("end", "fin"), list("begin group", "g"), list("text", "q"), list("end group", ""),
    list("xml-external", "encuesta"), list("select_one sexo", "sexo")
  )))
  expect_equal(xlsform_nombres_de_variables(wb), c("fin", "q", "sexo"))
})
