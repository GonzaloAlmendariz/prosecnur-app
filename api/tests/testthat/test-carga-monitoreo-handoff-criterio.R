# Carga trae las respuestas que cuentan en Monitoreo, con la regla del modo, y dice por qué deja fuera las demás.

.hc_sesion <- function(data, config) {
  sid <- session_create()
  s <- session_get(sid)
  s$monitoreo_snapshot <- list(synced_at = "2026-12-03T18:00:00Z", data = data)
  s$monitoreo_config <- config
  s$monitoreo_sources <- list(list(id = "k", kind = "kobo", label = "Aplicación", enabled = TRUE, asset_uid = "ASSET9"))
  .session_env[[sid]] <- s
  sid
}

.hc_aulas <- function(status, aula = rep("A1", length(status))) {
  .hc_sesion(
    data.frame(`_id` = seq_along(status), collectorID = aula, `_validation_status` = status, edad = "20",
               .source_id = "k", .source_kind = "kobo", .source_role = "respuestas",
               check.names = FALSE, stringsAsFactors = FALSE),
    list(status_var = "_validation_status", valid_statuses = list("completed", "Completa"),
         monitoreo_profile = list(family = "aulas_universitarias"),
         aulas_universitarias = list(plan = list(list(classroom_id = "A1", operational_code = "A1", faculty = "Letras")))))
}

.hc_motivos <- function(x) stats::setNames(vapply(x, `[[`, 1L, "respuestas"), vapply(x, `[[`, "", "motivo"))

test_that("aulas: entran las aprobadas en Kobo que tienen un aula del plan", {
  ok <- "validation_status_approved"
  sid <- .hc_aulas(c(ok, ok, ok, "validation_status_not_approved", ok), c("A1", "A1", "A1", "A1", "ZZ"))
  on.exit(session_delete(sid), add = TRUE)
  out <- .carga_monitoreo_handoff_status(sid)
  expect_true(out$detected)
  expect_equal(out$counts$processable, 3L)
  expect_equal(out$counts$total, 5L)
  expect_equal(.hc_motivos(out$sources[[1]]$excluidas)[c("No aprobadas en Kobo", "Sin un aula del plan")],
               c("No aprobadas en Kobo" = 1L, "Sin un aula del plan" = 1L))
})

test_that("telefónico: quien no aceptó participar no entra a la base, con hoja de barrido y sin ella", {
  respuestas <- data.frame(`_id` = 1:3, CodPulso = c("P1", "P2", "P3"), acepta = c("Sí", "No", "Sí"),
                           response_status = "completed", Status = NA_character_,
                           .source_id = "k", .source_kind = "kobo", .source_role = "respuestas",
                           check.names = FALSE, stringsAsFactors = FALSE)
  barrido <- data.frame(`_id` = NA_integer_, CodPulso = c("P1", "P2", "P3"), acepta = NA_character_,
                        response_status = NA_character_, Status = "Efectivo",
                        .source_id = "b", .source_kind = "google_sheets", .source_role = "barrido",
                        check.names = FALSE, stringsAsFactors = FALSE)
  config <- list(monitoreo_profile = list(
    family = "telefonico", 
    platform_effective_filter = list(enabled = TRUE, variable = "acepta", values = list("Sí"))))
  for (d in list(rbind(barrido, respuestas), respuestas)) {
    sid <- .hc_sesion(d, config)
    out <- .carga_monitoreo_handoff_status(sid)
    session_delete(sid)
    expect_equal(out$counts$processable, 2L)
    expect_equal(out$counts$total, 3L)
    expect_equal(.hc_motivos(out$sources[[1]]$excluidas), c("No cumplen el filtro de efectivas, como aceptar participar" = 1L))
  }
})

test_that("si ninguna respuesta cuenta, no se traen todas: se dice la causa", {
  sid <- .hc_aulas(rep("validation_status_not_approved", 2))
  on.exit(session_delete(sid), add = TRUE)
  out <- .carga_monitoreo_handoff_status(sid)
  expect_false(out$detected)
  expect_equal(out$counts$total, 2L)
  err <- tryCatch(.carga_monitoreo_handoff_promote(sid), error = identity)
  expect_equal(err$code, "E_MONITOREO_HANDOFF_SIN_EFECTIVAS")
})

test_that("multiactor: una fila por público, con sus dos canales reunidos y las efectivas de Monitoreo", {
  n <- 6L
  base <- data.frame(CodPulso = paste0("D", 1:n), response_id = NA_character_, response_status = NA_character_,
                     dim_actor = "Docentes", dim_canal = NA_character_, .source_id = "u", .source_kind = "google_sheets", .source_role = "universo",
                     check.names = FALSE, stringsAsFactors = FALSE)
  correo <- transform(base[1:3, ], response_id = paste0("sm", 1:3), response_status = c("completed", "completed", "partial"),
                      dim_canal = "Correo", .source_id = "sm", .source_kind = "surveymonkey", .source_role = "respuestas")
  llamadas <- transform(base[4:5, ], response_id = paste0("k", 4:5), response_status = "completed",
                        dim_canal = "Teléfono", .source_id = "ko", .source_kind = "kobo", .source_role = "respuestas")
  sid <- .hc_sesion(rbind(base, correo, llamadas), list(monitoreo_profile = list(
    family = "acreditacion", units = list(list(id = "docentes", actor = "Docentes")))))
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  fuente <- function(id, kind, role, canal) list(id = id, kind = kind, label = id, enabled = TRUE, role = role,
                                                 asset_uid = id, survey_id = id, dimensions = list(actor = "Docentes", canal = canal))
  s$monitoreo_sources <- list(fuente("u", "google_sheets", "universo", ""), fuente("sm", "surveymonkey", "respuestas", "Correo"),
                              fuente("ko", "kobo", "respuestas", "Teléfono"))
  .session_env[[sid]] <- s
  out <- .carga_monitoreo_handoff_status(sid)
  expect_length(out$publicos, 1L)
  docentes <- out$publicos[[1]]
  expect_equal(docentes$actor, "Docentes")
  expect_setequal(unlist(docentes$canales), c("Correo", "Telefónico"))
  expect_equal(docentes$respuestas, 5L)
  expect_equal(docentes$efectivas, 4L)
  expect_equal(.hc_motivos(docentes$excluidas), c("Parciales" = 1L))
  expect_equal(out$counts$processable, 4L)
  # Sin preguntas numeradas de SurveyMonkey no hay vínculo que exigir.
  expect_length(docentes$formularios_sin_vinculo, 0L)
  # Sin conciliación guardada el lote la calcula, en vez de pedir que se abra Monitoreo.
  sel <- .acb_selected_cases(.acb_cache_context(session_get(sid)))
  expect_equal(nrow(sel$selected), 4L)
  # Al inicio del campo el corte puede traer una sola respuesta.
  s$monitoreo_snapshot$data <- rbind(base, correo[1, ])
  .session_env[[sid]] <- s
  expect_equal(.carga_monitoreo_handoff_status(sid)$publicos[[1]]$respuestas, 1L)
})

test_that("un formulario que no declara la encuesta de SurveyMonkey del público se señala antes de crear la base", {
  revisiones <- list(
    a = list(revision_id = "a", source = list(kind = "xlsform")),
    b = list(revision_id = "b", source = list(survey_id = "s1")),
    c = list(revision_id = "c", source = list(survey_id = "s1", variants = list(s2 = list(survey_id = "s2"))))
  )
  expect_equal(.carga_handoff_sin_vinculo(revisiones, c("s1", "s2")), list("a", "b"))
  expect_equal(.carga_handoff_sin_vinculo(revisiones, "s1"), list("a"))
  expect_equal(.carga_handoff_sin_vinculo(revisiones, NULL), list())
})
