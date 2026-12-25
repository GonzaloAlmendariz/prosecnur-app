# Aulas › Paquetes (ADR 0170): elegir fichas, el aula de la agenda y la entrega por aplicador.

.cmsel_seed <- function(aulas = 3L) {
  sid <- session_create()
  session_set(sid, "project_name", "Estudio de prueba")
  session_set(sid, "monitoreo_aulas_plan", lapply(seq_len(aulas), function(i) list(
    selection_run_id = "sel-1", operational_code = sprintf("CH %d", i), label = sprintf("MAT%d_01", i),
    wave = "M1", faculty = if (i %% 2L) "Ingeniería" else "Derecho", course_id = sprintf("MAT%d", i), course_name = sprintf("Curso %d", i),
    sample_role = "titular", schedule = "LUN 08:00", venue = sprintf("A-10%d", i), teacher = "Docente", eligible_n = 20L + i,
    link = sprintf("https://ejemplo.org/x/form?d%%5BcollectorID%%5D=CH%d", i)
  )))
  seeded <- collection_state_seed(sid)
  created <- collection_material_instance_create(sid, seeded$state_revision)
  list(sid = sid, instance = created$instance$instance_id, ids = unlist(created$instance$unit_refs))
}
# La agenda que Monitoreo escribe después de sembrado el plan de Material.
.cmsel_agendar <- function(fx, citas) {
  plan <- session_get(fx$sid)$monitoreo_aulas_plan
  for (codigo in names(citas)) {
    k <- which(vapply(plan, function(f) identical(f$operational_code, codigo), TRUE))
    plan[[k]] <- utils::modifyList(plan[[k]], citas[[codigo]])
  }
  session_set(fx$sid, "monitoreo_aulas_plan", plan)
}

test_that("la lectura da fecha, hora y aula de la agenda, y el lugar del plan si la agenda no trae aula", {
  fx <- .cmsel_seed(); on.exit(session_delete(fx$sid), add = TRUE)
  .cmsel_agendar(fx, list(`CH 2` = list(scheduled_date = "2026-12-01", scheduled_time = "08:00", scheduled_venue = "C-305")))
  r <- collection_material_fichas_get(fx$sid)
  por <- stats::setNames(r$fichas, vapply(r$fichas, `[[`, "", "unit_id"))
  expect_identical(por[[fx$ids[[2]]]][c("fecha", "hora", "aula")], list(fecha = "2026-12-01", hora = "08:00", aula = "C-305"))
  expect_identical(por[[fx$ids[[1]]]][c("fecha", "aula")], list(fecha = "", aula = "A-101"))
  expect_true(r$con_agenda); expect_false(r$con_reparto)
  expect_identical(unique(vapply(r$fichas, `[[`, "", "estado")), "sin_generar")
})

test_that("la ficha sale con el aula agendada y no con la del plan sembrado", {
  fx <- .cmsel_seed(); on.exit(session_delete(fx$sid), add = TRUE)
  .cmsel_agendar(fx, list(`CH 2` = list(scheduled_venue = "C-305")))
  snap <- collection_material_render_snapshot(fx$sid, fx$instance)
  expect_identical(vapply(snap$plan$units, function(u) u$dimensions$venue, ""), c("A-101", "C-305", "A-103"))
  # El plan guardado no cambia: la agenda es de Monitoreo.
  expect_identical(session_get(fx$sid)$collection_state$plan$units[[2]]$dimensions$venue, "A-102")
})

test_that("se dibujan solo las unidades elegidas, en el orden pedido", {
  fx <- .cmsel_seed(); on.exit(session_delete(fx$sid), add = TRUE)
  snap <- collection_material_render_snapshot(fx$sid, fx$instance, unit_refs = rev(fx$ids)[1:2])
  ruta <- withr::local_tempfile(fileext = ".rds"); saveRDS(snap, ruta)
  pdf <- withr::local_tempfile(fileext = ".pdf")
  r <- collection_material_render_job(ruta, "pdf", pdf)
  por_unidad <- length(snap$template$pages)
  expect_identical(unique(vapply(r$page_map, `[[`, "", "unit_id")), unname(rev(fx$ids)[1:2]))
  expect_identical(qpdf::pdf_length(pdf), 2L * por_unidad)
})

test_that("una elección vacía, repetida o ajena al plan se rechaza", {
  fx <- .cmsel_seed(); on.exit(session_delete(fx$sid), add = TRUE)
  pedir <- function(refs) tryCatch(collection_material_render_snapshot(fx$sid, fx$instance, unit_refs = refs), error = function(e) e$code %||% conditionMessage(e))
  for (refs in list(list(), fx$ids[c(1, 1)], "unit-que-no-existe")) expect_match(pedir(refs), "E_COLLECTION_MATERIAL_RENDER_INVALID")
})

test_that("por aplicador: cada quien en el orden de su agenda, con lo no asignado aparte", {
  fx <- .cmsel_seed(4L); on.exit(session_delete(fx$sid), add = TRUE)
  agenda <- stats::setNames(list(
    list(fecha = "2026-12-03", hora = "10:00", aula = "", aplicador = "Rosa Huamán"),
    list(fecha = "2026-12-01", hora = "08:00", aula = "", aplicador = "Rosa Huamán"),
    list(fecha = "", hora = "", aula = "", aplicador = ""),
    list(fecha = "2026-12-01", hora = "18:00", aula = "", aplicador = "Ana Díaz")
  ), fx$ids)
  snap <- collection_material_render_snapshot(fx$sid, fx$instance)
  entregas <- .cmsel_entregas(snap$plan, snap$instance, agenda)
  expect_identical(vapply(entregas, `[[`, "", "nombre"), c("Ana Díaz", "Rosa Huamán", "Sin aplicador"))
  expect_identical(vapply(entregas[[2]]$filas, `[[`, "", "codigo"), c("CH 2", "CH 1"))

  snap$entregas <- entregas; snap$agrupar <- "aplicador"
  ruta <- withr::local_tempfile(fileext = ".rds"); saveRDS(snap, ruta)
  zip <- withr::local_tempfile(fileext = ".zip"); pdf <- withr::local_tempfile(fileext = ".pdf")
  r <- collection_material_render_job(ruta, "bundle", zip)
  expect_identical(sort(zip::zip_list(zip)$filename), sort(c("Ana Díaz.pdf", "Rosa Huamán.pdf", "Sin aplicador.pdf")))
  unidades <- unlist(lapply(r$page_map, `[[`, "unit_id"))
  expect_setequal(unidades, fx$ids)
  # En un solo PDF, el recibo cuenta también las páginas de la relación.
  r2 <- collection_material_render_job(ruta, "pdf", pdf)
  expect_identical(r2$page_count, qpdf::pdf_length(pdf))
  texto <- if (requireNamespace("pdftools", quietly = TRUE)) pdftools::pdf_text(pdf)[[1]] else NULL
  if (!is.null(texto)) { expect_match(texto, "Ana D"); expect_match(texto, "mar 1 dic") }
})

test_that("sin reparto no hay entrega por aplicador", {
  fx <- .cmsel_seed(); on.exit(session_delete(fx$sid), add = TRUE)
  e <- tryCatch(collection_material_render_snapshot(fx$sid, fx$instance, agrupar = "aplicador"), error = identity)
  expect_match(paste(e$code, conditionMessage(e)), "E_COLLECTION_MATERIAL_SIN_REPARTO")
})

test_that("una ficha generada pasa a cambiada si la agenda mueve el aula", {
  fx <- .cmsel_seed(2L); on.exit(session_delete(fx$sid), add = TRUE)
  estado <- function() vapply(collection_material_fichas_get(fx$sid)$fichas, `[[`, "", "estado")
  snap <- collection_material_render_snapshot(fx$sid, fx$instance, unit_refs = fx$ids[1])
  snap$audience <- "field_team"; snap$output_filename <- "fichas.pdf"
  ruta <- withr::local_tempfile(fileext = ".rds"); saveRDS(snap, ruta)
  pdf <- withr::local_tempfile(fileext = ".pdf")
  r <- collection_material_render_job(ruta, "pdf", pdf)
  publico <- collection_material_render_on_complete(list(sid = fx$sid, result_data = r, result_path = pdf))
  expect_identical(estado(), c("al_dia", "sin_generar"))
  .cmsel_agendar(fx, list(`CH 1` = list(scheduled_venue = "C-305")))
  expect_identical(estado(), c("cambio", "sin_generar"))
  expect_identical(collection_material_fichas_get(fx$sid)$fichas[[1]]$cambios, list("aula"))
})

test_that("dice qué aulas ya no se visitan: las aplicadas según su parte o sus respuestas, las reemplazadas y las que rechazaron", {
  fx <- .cmsel_seed(5L); on.exit(session_delete(fx$sid), add = TRUE)
  visitas <- function() vapply(collection_material_fichas_get(fx$sid)$fichas, `[[`, "", "visita")
  expect_identical(visitas(), rep("", 5L))
  # El estado del circuito no prueba que se aplicó: lo prueba el parte.
  .cmsel_agendar(fx, list(`CH 2` = list(sample_status = "reemplazada"), `CH 3` = list(sample_status = "RECHAZO"),
                          `CH 4` = list(sample_status = "agendada", operational_status = "aplicada")))
  session_set(fx$sid, "monitoreo_aulas_partes_campo", list(list(
    operational_code = "CH 1", application_status = "APLICADA", applied_date = "2026-12-01", applied_by = "Ana Díaz"
  )))
  expect_identical(visitas(), c("aplicada", "reemplazada", "rechazo", "", ""))
})

test_that("la columna Observaciones de las relaciones de entrega da para escribir a mano", {
  ancho <- 1 - 2 * pulso_pdf_geo("portrait")$margin
  for (w in list(.cmsel_columnas(ancho), .mtpe_columnas(FALSE, TRUE, ancho), .mtpe_columnas(TRUE, FALSE, ancho))) {
    expect_equal(sum(w), ancho)
    # Un quinto de una A4 son 4 cm.
    expect_gte(w[["Observaciones"]], 0.2)
  }
})
