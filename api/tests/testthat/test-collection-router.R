test_that("router de Recopiladores declara exactamente las rutas V1 (diecinueve + nueve de correo + cuatro de secciones)", {
  source_path <- test_path("..", "..", "R", "router_recopiladores.R")
  text <- paste(readLines(source_path, warn = FALSE), collapse = "\n")
  routes <- regmatches(
    text,
    gregexpr("/api/recopiladores[[:alnum:]_/-]*", text, perl = TRUE)
  )[[1]]
  expect_setequal(unique(routes), c(
    "/api/recopiladores/state",
    "/api/recopiladores/seed",
    # Rehacer el plan con el sorteo vigente. Se anadio al reparar el plan de
    # recoleccion desfasado y esta lista cerrada no se actualizo con el: el rojo
    # vivio varios commits porque los gates iban filtrados por area y este
    # archivo no entraba en ninguno de los filtros que se usaron.
    "/api/recopiladores/reseed",
    "/api/recopiladores/origen",
    "/api/recopiladores/plan",
    "/api/recopiladores/deployment",
    "/api/recopiladores/deployment/prepare",
    "/api/recopiladores/reconcile",
    "/api/recopiladores/handoff",
    "/api/recopiladores/material-template",
    # Editor sobre la página real (ADR 0109 E1b): la cara compilada con el
    # borrador y una unidad del plan. Lectura pura.
    "/api/recopiladores/material-template/preview",
    # Catálogo › Tipos (ADR 0109 E1a): tipos de material y su miniatura real.
    "/api/recopiladores/material-catalog",
    "/api/recopiladores/material-catalog/preview",
    "/api/recopiladores/materials/instances",
    "/api/recopiladores/materials/render",
    # ADR 0170: qué ficha tiene cada aula de la agenda vigente y cuál falta actualizar.
    "/api/recopiladores/materials/fichas",
    # B6(b): subir al Drive del operativo un artefacto YA renderizado, por su
    # file_id del recibo. Escritura de estado (carpeta recordada + publicacion
    # anotada): exige expected_revision como el resto.
    "/api/recopiladores/materials/drive",
    # Ficha suelta con un colector inventado (`PRUEBA_2026`, `CAPACITACION`)
    # para escanear antes de imprimir el lote y para la capacitacion. No
    # persiste nada: entrar al plan moveria el conteo de unidades y el handoff.
    "/api/recopiladores/materials/prueba",
    # Y su historico: que enlace tenia cada una y cuando se hizo.
    "/api/recopiladores/materials/pruebas",
    "/api/recopiladores/provider-preflight",
    "/api/recopiladores/deployment/preview",
    # Correos para Mailchimp (ADR 0110 §2, E1f): la plantilla persiste en
    # collection_state; los destinatarios en files/contactos/ (ADR 0112).
    "/api/recopiladores/mail-presets",
    # Campañas tipadas (ADR 0111): lista, crear y meta (renombrar/archivar).
    "/api/recopiladores/campaigns",
    "/api/recopiladores/campaigns/meta",
    # Campaña territorial (ADR 0118): las UMP de la foto enviada y qué encuestador de la
    # lista de Monitoreo va a cada una (decisión I3). `unidades` faltaba desde F1.
    "/api/recopiladores/campaigns/territorial/unidades",
    "/api/recopiladores/campaigns/territorial/asignacion",
    "/api/recopiladores/campaigns/territorial/asignacion/excel",
    "/api/recopiladores/campaigns/territorial/asignacion/importar",
    "/api/recopiladores/campaigns/territorial/asignacion/estado",
    "/api/recopiladores/barrido/plantilla",
    # Etapa 3: la entrega de aulas de solo lectura y las plantillas del equipo de aulas.
    "/api/recopiladores/campaigns/aulas/entrega",
    "/api/recopiladores/campaigns/aulas/plantilla",
    # Vista previa de la plantilla de aulas (hojas, columnas y primeras filas).
    "/api/recopiladores/campaigns/aulas/plantilla/vista",
    # X7 detrás del interruptor por estudio: de dónde siembra Material su plan de aulas.
    "/api/recopiladores/campaigns/aulas/siembra",
    "/api/recopiladores/campaigns/telefonica/config",
    "/api/recopiladores/campaigns/telefonica/plantilla",
    # ADR 0125 (Material arma, Monitoreo sigue). A2: la base de barrido se siembra en el
    # Sheets del estudio, una pestaña por campaña telefónica y nunca en el documento de control.
    # A3: la campaña de supervisión de cada lote de Monitoreo, con sus columnas (PUT con
    # expected_revision), su salida en Excel o en un Sheets propio, y los documentos que Monitoreo
    # lee. Se montaron en c070da965, ca7e5052b y bb86b0252 sin actualizar esta lista cerrada.
    "/api/recopiladores/campaigns/telefonica/sheets",
    "/api/recopiladores/campaigns/telefonica/base-barrido",
    "/api/recopiladores/campaigns/supervision/columnas",
    "/api/recopiladores/campaigns/supervision/excel",
    "/api/recopiladores/campaigns/supervision/sheets",
    "/api/recopiladores/campaigns/supervision/documentos",
    "/api/recopiladores/campaigns/territorial/plan",
    "/api/recopiladores/campaigns/territorial/hoja-dia",
    "/api/recopiladores/campaigns/territorial/cuota-hoja",
    "/api/recopiladores/campaigns/territorial/formatos",
    "/api/recopiladores/campaigns/territorial/papel",
    # Campañas (E1h): lista, crear, duplicar, renombrar y borrar (POST con
    # confirm_name; no DELETE con cuerpo).
    "/api/recopiladores/mail-campaigns",
    "/api/recopiladores/mail-campaigns/duplicate",
    "/api/recopiladores/mail-campaigns/meta",
    "/api/recopiladores/mail-campaigns/delete",
    # «Aplicar a las campañas hermanas» (L16; ADR 0136).
    "/api/recopiladores/mail-campaigns/apply-siblings",
    "/api/recopiladores/mail-template",
    "/api/recopiladores/mail-template/preview",
    "/api/recopiladores/mail-template/review",
    "/api/recopiladores/mail-template/export",
    "/api/recopiladores/mail-template/import-html",
    # «Vista para revisión» y textos en Word: montadas sin actualizar esta lista cerrada.
    "/api/recopiladores/mail-revision",
    "/api/recopiladores/mail-textos-word",
    "/api/recopiladores/mail-recipients/import",
    "/api/recopiladores/mail-recipients/restaurar",
    "/api/recopiladores/mail-recipients",
    "/api/recopiladores/mail-recipients/mapping",
    # «Actualizar quién respondió» y Mailchimp (jobs con avance). Faltaban en
    # esta lista cerrada desde que se montaron: el rojo era anterior a ADR 0112.
    "/api/recopiladores/mail-sync/options",
    "/api/recopiladores/mail-sync/check",
    "/api/recopiladores/mail-sync",
    "/api/recopiladores/mail-sync/audience",
    "/api/recopiladores/mail-sync/campaign",
    # Pestaña Contactos (ADR 0112 §4): lista con correos, tablero por perfil,
    # variables de control y enlace personal a la encuesta.
    "/api/recopiladores/mail-contacts",
    "/api/recopiladores/mail-contacts/perfil",
    "/api/recopiladores/mail-contacts/control",
    "/api/recopiladores/mail-contacts/enlace",
    "/api/recopiladores/mail-contacts/kobo-forms",
    "/api/recopiladores/mail-contacts/kobo-form-check",
    # «Mis secciones» del correo viven en el estudio y se importan de otro .pulso (ADR 0113).
    "/api/recopiladores/mail-sections",
    "/api/recopiladores/mail-sections/delete",
    "/api/recopiladores/mail-sections/import/peek",
    "/api/recopiladores/mail-sections/import"
  ))
  expect_false(grepl("httr|curl|POST.*https|PATCH.*https|DELETE.*https", text, ignore.case = TRUE))
  expect_match(text, 'pr_get\\("/api/recopiladores/material-template"')
  expect_match(text, 'pr_handle\\("PUT", "/api/recopiladores/material-template"')
  expect_match(text, 'pr_post\\("/api/recopiladores/provider-preflight"')
  expect_match(text, 'pr_post\\("/api/recopiladores/deployment/preview"')
  expect_match(text, 'pr_post\\("/api/recopiladores/reseed"')
  # H26: la previsualizacion del descarte NO es ruta propia; es `dry_run` en el
  # body de /reseed, y el handler tiene que reenviarlo (un `...` lo tragaria).
  expect_match(text, "collection_state_reseed(session_header(req), body$expected_revision, dry_run = body$dry_run)", fixed = TRUE)
})

test_that("router parsea JSON y exige body explícito en PUT", {
  req <- list(bodyRaw = charToRaw('{"expected_revision":1,"plan":{"schema":"collection_plan/v1"}}'))
  parsed <- .collection_parse_body(req)
  expect_identical(parsed$expected_revision, 1L)
  expect_identical(parsed$plan$schema, "collection_plan/v1")

  bad <- tryCatch(
    .collection_parse_body(list(bodyRaw = charToRaw("{"))),
    error = function(e) e
  )
  expect_s3_class(bad, "api_error")
  expect_identical(bad$code, "E_COLLECTION_BAD_JSON")
})

test_that("plumber_app monta Recopiladores solo en runtime privado", {
  source_path <- test_path("..", "..", "R", "plumber_app.R")
  lines <- readLines(source_path, warn = FALSE)
  mount_line <- grep("mount_recopiladores(", lines, fixed = TRUE)
  public_branch <- grep("if (is_public_mode())", lines, fixed = TRUE)
  private_else <- grep("} else {", lines, fixed = TRUE)
  expect_length(mount_line, 1L)
  expect_true(mount_line > private_else[[1]])
  expect_true(mount_line > min(public_branch))
})

test_that("preflight y preview de provider usan solo el registry puro", {
  adapter <- .collection_adapter_or_stop("kobo_existing_v1")
  inspected <- adapter$inspect_target(
    connection_ref = list(connection_profile_id = "profile-1"),
    target_ref = list(
      provider = "kobo", asset_uid = "asset-1", asset_type = "survey",
      deployment_active = TRUE, base_access_url = "https://kf.kobotoolbox.org/x/form",
      prefill_field = "collectorID"
    )
  )
  preflight <- adapter$capability_preflight(
    operation = "local_generation",
    target = list(target = inspected$target)
  )
  expect_identical(inspected$mode, "read_only")
  expect_true(is.list(preflight))

  plan <- list(
    schema = "collection_plan/v1", plan_id = "plan-preview",
    adapter = list(id = "kobo_existing_v1", version = 1L),
    units = list(list(unit_id = "unit-1", label = "Unidad 1", link_key = "U1"))
  )
  preview <- adapter$preview_deployment(plan, inspected$target)
  expect_identical(preview$target$provider, "kobo")
  expect_false(isTRUE(preview$capabilities$remote_write$observed))

  unknown <- tryCatch(.collection_adapter_or_stop("desconocido"), error = function(e) e)
  expect_s3_class(unknown, "api_error")
  expect_identical(unknown$code, "E_COLLECTION_ADAPTER_UNKNOWN")
})
