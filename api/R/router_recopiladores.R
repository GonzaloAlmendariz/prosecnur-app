# Router propio de Recopiladores (ADR 0046, unidades 5-7).
# Valida la forma HTTP y delega todas las transiciones al engine.

.collection_parse_body <- function(req) {
  body_raw <- if (!is.null(req$bodyRaw) && length(req$bodyRaw)) {
    rawToChar(req$bodyRaw)
  } else {
    req$postBody %||% "{}"
  }
  Encoding(body_raw) <- "UTF-8"
  if (!nzchar(trimws(body_raw))) body_raw <- "{}"
  tryCatch(
    jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
    error = function(e) stop_api(400, "E_COLLECTION_BAD_JSON", "El body no contiene JSON válido.")
  )
}

.collection_adapter_or_stop <- function(adapter_id) {
  adapter <- collection_adapter_get(adapter_id)
  if (is.null(adapter)) {
    stop_api(422, "E_COLLECTION_ADAPTER_UNKNOWN", "adapter_id no pertenece al registry V1 de Recopiladores.")
  }
  adapter
}

mount_recopiladores <- function(pr) {
  pr |>
    plumber::pr_get("/api/recopiladores/state", wrap_endpoint(function(req, res, ...) {
      collection_state_get(session_header(req))
    })) |>
    plumber::pr_post("/api/recopiladores/seed", wrap_endpoint(function(req, res, ...) {
      collection_state_seed(session_header(req))
    })) |>
    # Rehacer el plan desde el sorteo vigente. `seed` no sirve para esto: no hace
    # nada si el plan ya existe, y sin este camino un proyecto se queda con el
    # plan de la primera corrida para siempre (medido: veinte dias de desfase en
    # HSVG2026). Exige `expected_revision` como el resto de escrituras.
    # `dry_run: true` previsualiza: el mismo `descartado`, sin mutar nada.
    # `expected_source_fingerprint` (opcional, E1e) es el `fingerprint_actual`
    # que Origen enseño: si la fuente cambio desde entonces, 409
    # E_COLLECTION_ORIGEN_CAMBIO en vez de rehacer con otra cosa.
    plumber::pr_post("/api/recopiladores/reseed", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_origen_assert_huella(session_header(req), body$expected_source_fingerprint)
      collection_state_reseed(session_header(req), body$expected_revision, dry_run = body$dry_run)
    })) |>
    # Unidades › Origen (E1e): de donde salen las unidades y que cambio en la
    # fuente desde que se sembro el plan. Lectura pura.
    plumber::pr_get("/api/recopiladores/origen", wrap_endpoint(function(req, res, nivel = "diferencias",
                                                                  limite = "200", ...) {
      collection_origen_get(session_header(req), nivel = nivel, limite = limite)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/plan", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_plan_put(
        session_header(req),
        plan = body$plan %||% body$collection_plan,
        expected_revision = body$expected_revision
      )
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/deployment", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_deployment_put(
        session_header(req),
        deployment = body$deployment %||% body$collection_deployment,
        expected_revision = body$expected_revision
      )
    })) |>
    plumber::pr_post("/api/recopiladores/deployment/prepare", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_deployment_prepare(
        session_header(req),
        expected_revision = body$expected_revision,
        deployment = body$deployment %||% body$collection_deployment
      )
    })) |>
    plumber::pr_post("/api/recopiladores/reconcile", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_reconcile(
        session_header(req),
        expected_revision = body$expected_revision,
        observed = body$observed %||% list(
          plan_fingerprint = body$plan_fingerprint,
          instrument_sha256 = body$instrument_sha256,
          target_fingerprint = body$target_fingerprint,
          target = body$target,
          remote_ref = body$remote_ref
        )
      )
    })) |>
    plumber::pr_post("/api/recopiladores/handoff", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_handoff(
        session_header(req),
        expected_revision = body$expected_revision,
        deployment_fingerprint = body$deployment_fingerprint
      )
    })) |>
    plumber::pr_get("/api/recopiladores/material-template", wrap_endpoint(function(req, res, ...) {
      collection_material_template_get(session_header(req))
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/material-template", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_material_template_put(
        session_header(req),
        template = body$template,
        expected_revision = body$expected_revision
      )
    })) |>
    # Editor sobre la página real (ADR 0109 E1b): la cara pedida, compilada con
    # el borrador de la receta y una unidad del plan, más las zonas de cada
    # bloque. Lectura pura: sin expected_revision y sin tocar el estado.
    plumber::pr_post("/api/recopiladores/material-template/preview", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_material_template_preview(
        session_header(req),
        page = body$page %||% 1L,
        template = body$template,
        unit_id = body$unit_id,
        dpi = body$dpi
      )
    })) |>
    # Campañas tipadas del módulo (ADR 0111): aulas, territorial y correo. La
    # lista proyecta las de correo de mail_campaigns; crear y renombrar un
    # correo delegan en su engine (collection_campaigns.R).
    plumber::pr_get("/api/recopiladores/campaigns", wrap_endpoint(function(req, res, ...) {
      collection_campaigns_get(session_header(req))
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_campaign_create(session_header(req), tipo = body$tipo, name = body$name, actor = body$actor,
                                 platform = body$platform, preset_id = body$preset_id, template = body$template,
                                 import_id = body$import_id,
                                 expected_state_revision = body$expected_state_revision,
                                 expected_registry_revision = body$expected_registry_revision,
                                 fase = body$fase, lote = body$lote, publico = body$publico, ronda = body$ronda)
    })) |>
    # Unidades de la campaña territorial: la foto enviada desde Hojas de ruta
    # (ADR 0118 §3). Lectura pura.
    plumber::pr_get("/api/recopiladores/campaigns/territorial/unidades", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_unidades(session_header(req), id)
    })) |>
    # Qué encuestador (del equipo de Monitoreo) va a cada UMP de la campaña territorial
    # (decisión I3; collection_territorial_asignacion.R). GET puro, lo lee también Monitoreo.
    plumber::pr_get("/api/recopiladores/campaigns/territorial/asignacion", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_asignacion_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/campaigns/territorial/asignacion", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_asignacion_put(session_header(req), campaign_id = body$id, asignacion = body$asignacion,
                                            expected_revision = body$expected_revision, estados = body[["estados"]],
                                            supervisores = body[["supervisores"]])
    })) |>
    # El Excel con el que campo asigna y reasigna (C1/C3, collection_territorial_excel.R):
    # generarlo y leerlo de vuelta. Leer es puro; guarda el PUT de arriba.
    plumber::pr_post("/api/recopiladores/campaigns/territorial/asignacion/excel", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_asignacion_excel(session_header(req), body$id)
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/territorial/asignacion/importar", wrap_endpoint(function(req, res, ...) {
      input <- .mtx_import_request(req)
      collection_territorial_asignacion_importar(session_header(req), input$id, file_raw = input$file_raw,
                                                 file_name = input$file_name, content_base64 = input$content_base64)
    })) |>
    # Plan de campo y Hoja del día sobre la foto enviada (P6, collection_territorial_plan.R).
    plumber::pr_post("/api/recopiladores/campaigns/territorial/plan", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_plan(session_header(req), campaign_id = body[["id"]], supuestos = body[["supuestos"]])
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/territorial/hoja-dia", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_hoja_dia(session_header(req), campaign_id = body[["id"]], jornada = body[["jornada"]],
                                      supuestos = body[["supuestos"]])
    })) |>
    # Campaña telefónica (P10, collection_campaigns_telefonica.R): su configuración y la
    # plantilla del barrido armada con ella.
    plumber::pr_get("/api/recopiladores/campaigns/telefonica/config", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_telefonica_config_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/campaigns/telefonica/config", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_telefonica_config_put(session_header(req), campaign_id = body[["id"]], llave = body[["llave"]],
                                       estratos = body[["estratos"]], telefonos = body[["telefonos"]],
                                       reemplazo = body[["reemplazo"]], muestra = body[["muestra"]], backup = body[["backup"]],
                                       responsables = body[["responsables"]], status = body[["status"]],
                                       expected_revision = body[["expected_revision"]],
                                       observacion = body[["observacion"]], sensibles = body[["sensibles"]],
                                       fecha_campo = body[["fecha_campo"]], enlace_encuesta = body[["enlace_encuesta"]],
                                       mas_informacion = body[["mas_informacion"]], speech_whatsapp = body[["speech_whatsapp"]],
                                       telefono_encuesta = body[["telefono_encuesta"]], columnas = body[["columnas"]],
                                       opciones = body[["opciones"]], asignacion = body[["asignacion"]],
                                       reparto_de_la_hoja = body[["reparto_de_la_hoja"]])
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/plantilla", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_telefonica_plantilla(session_header(req), body[["id"]])
    })) |>
    # La base de barrido llena con la selección de Cálculo de muestra (collection_barrido_base.R): cuántos
    # casos saldrían (lectura pura) y el libro.
    plumber::pr_get("/api/recopiladores/campaigns/telefonica/base-barrido", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_telefonica_base_barrido_resumen(session_header(req), id)
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/base-barrido", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_telefonica_base_barrido(session_header(req), body[["id"]], componente_id = body[["componente_id"]])
    })) |>
    # La base de barrido construida en el Sheets del estudio (collection_barrido_sheets.R): sólo
    # siembra las pestañas que faltan; una que existe es del equipo y no se toca.
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/sheets", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_telefonica_sheets_sembrar(session_header(req), body[["id"]], body[["enlace"]], body[["con_casos"]])
    })) |>
    # La base de supervisión de un lote de Monitoreo (collection_supervision_base.R, ADR 0125 A3): qué
    # columnas lleva y el Excel con una fila por caso del lote.
    plumber::pr_get("/api/recopiladores/campaigns/supervision/columnas", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_supervision_columnas_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/campaigns/supervision/columnas", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_supervision_columnas_put(session_header(req), body[["id"]], barrido = body[["barrido"]],
                                          resultados = body[["resultados"]], expected_revision = body[["expected_revision"]])
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/supervision/excel", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_supervision_excel(session_header(req), body[["id"]])
    })) |>
    # La base en su propio Sheets, con nombre y teléfono por fórmula desde el barrido
    # (collection_supervision_sheets.R); y los documentos que Monitoreo lee en vez de sus «Ronda N».
    plumber::pr_post("/api/recopiladores/campaigns/supervision/sheets", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_supervision_sheets_sembrar(session_header(req), body[["id"]], body[["enlace"]])
    })) |>
    plumber::pr_get("/api/recopiladores/campaigns/supervision/documentos", wrap_endpoint(function(req, res, ...) {
      list(ok = TRUE, documentos = collection_supervision_documentos(session_get(session_header(req))))
    })) |>
    # Plantilla del barrido telefónico (C8, collection_barrido_plantilla.R): sólo genera el
    # libro; dónde vive el barrido en Material (P10) está por decidir.
    # Etapa 3 (collection_aulas_material.R): la entrega de aulas de solo lectura, para
    # Monitoreo, y las plantillas del equipo de aulas.
    plumber::pr_get("/api/recopiladores/campaigns/aulas/entrega", wrap_endpoint(function(req, res, ...) {
      collection_aulas_entrega_get(session_header(req))
    })) |>
    plumber::pr_get("/api/recopiladores/campaigns/aulas/siembra", wrap_endpoint(function(req, res, ...) {
      collection_aulas_siembra_get(session_header(req))
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/campaigns/aulas/siembra", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_aulas_siembra_put(session_header(req), modo = body[["modo"]])
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/aulas/plantilla", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_aulas_plantilla(session_header(req), pieza = body[["pieza"]], body = body)
    })) |>
    # Vista previa de la plantilla: hojas, columnas y primeras filas (collection_aulas_plantilla_vista.R).
    plumber::pr_get("/api/recopiladores/campaigns/aulas/plantilla/vista", wrap_endpoint(function(req, res, pieza = NULL, ...) {
      collection_aulas_plantilla_vista(session_header(req), pieza = pieza %||% "libro")
    })) |>
    plumber::pr_post("/api/recopiladores/barrido/plantilla", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_barrido_plantilla(session_header(req), estudio = body[["estudio"]], llave = body[["llave"]],
                                   estratos = body[["estratos"]], telefonos = body[["telefonos"]], reemplazo = body[["reemplazo"]],
                                   responsables = body[["responsables"]], status = body[["status"]], filas = body[["filas"]],
                                   observacion = body[["observacion"]], sensibles = body[["sensibles"]])
    })) |>
    # La cuota de la hoja de una UMP, la de la ficha impresa, para la maqueta (collection_campaigns_territorial.R).
    plumber::pr_get("/api/recopiladores/campaigns/territorial/cuota-hoja", wrap_endpoint(function(req, res, id = NULL, unidad = NULL, ...) {
      collection_territorial_cuota_hoja(session_header(req), id, unidad)
    })) |>
    # El Estado que declara campo en el Excel, por UMP, para Monitoreo (C7, collection_territorial_estado.R).
    plumber::pr_get("/api/recopiladores/campaigns/territorial/asignacion/estado", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_estado_get(session_header(req), id)
    })) |>
    # Hoja de ruteo y hoja de consolidados por UMP (D1, collection_territorial_papel.R).
    plumber::pr_post("/api/recopiladores/campaigns/territorial/papel", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_papel(session_header(req), campaign_id = body[["id"]], pieza = body[["pieza"]],
                                   unidad = body[["unidad"]], alcance = body[["alcance"]], dim_columnas = body[["dim_columnas"]])
    })) |>
    # Códigos de resultado del estudio y formato de las hojas de campo (D1,
    # collection_territorial_formatos.R). GET puro: lo leen las hojas y Monitoreo.
    plumber::pr_get("/api/recopiladores/campaigns/territorial/formatos", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_formatos_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/campaigns/territorial/formatos", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_formatos_put(session_header(req), campaign_id = body[["id"]], rotulos = body[["rotulos"]],
                                          con_99 = body[["con_99"]], columna_criterio = body[["columna_criterio"]],
                                          caras_ruteo = body[["caras_ruteo"]], expected_revision = body[["expected_revision"]],
                                          extras_consolidado = body[["extras_consolidado"]], extras_ruteo = body[["extras_ruteo"]],
                                          en_uso = body[["en_uso"]], propios = body[["propios"]])
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/campaigns/meta", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_campaign_meta_put(session_header(req), id = body$id, name = body$name, actor = body$actor,
                                   platform = body$platform, archived = body$archived,
                                   expected_state_revision = body$expected_state_revision,
                                   expected_registry_revision = body$expected_registry_revision)
    })) |>
    # Correos para Mailchimp y SurveyMonkey (ADR 0110 §2, E1f; campañas E1h;
    # plataforma, envíos e importación de HTML E1j-E1l). Cada plantilla
    # vive en su campaña de collection_state$mail_campaigns; los destinatarios
    # en el tempdir de la sesión, por campaña, y en files/contactos/ del .pulso
    # (ADR 0112; nunca en state.rds). `campaign_id` va por consulta en GET/DELETE, en el cuerpo en
    # POST/PUT y como parte del multipart al importar.
    plumber::pr_get("/api/recopiladores/mail-presets", wrap_endpoint(function(req, res, ...) {
      collection_mail_presets_get(session_header(req))
    })) |>
    plumber::pr_get("/api/recopiladores/mail-campaigns", wrap_endpoint(function(req, res, ...) {
      collection_mail_campaigns_get(session_header(req))
    })) |>
    plumber::pr_post("/api/recopiladores/mail-campaigns", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_campaign_create(session_header(req), expected_revision = body$expected_revision,
                                      name = body$name, actor = body$actor, preset_id = body$preset_id,
                                      platform = body$platform, template = body$template, import_id = body$import_id,
                                      publico = body$publico, ronda = body$ronda)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-campaigns/duplicate", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_campaign_duplicate(session_header(req), expected_revision = body$expected_revision,
                                         campaign_id = body$campaign_id, name = body$name, actor = body$actor,
                                         registro = body$registro)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-campaigns/meta", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_campaign_meta_put(session_header(req), expected_revision = body$expected_revision,
                                        campaign_id = body$campaign_id, name = body$name, actor = body$actor,
                                        platform = body$platform)
    })) |>
    # «Aplicar a las campañas hermanas» (L16): con dry_run sólo dice qué cambiaría.
    plumber::pr_post("/api/recopiladores/mail-campaigns/apply-siblings", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_campaigns_apply_siblings(session_header(req), expected_revision = body$expected_revision,
                                               campaign_id = body$campaign_id, target_ids = body$target_ids,
                                               partes = body$partes, dry_run = isTRUE(body$dry_run))
    })) |>
    # Borrar es POST (no DELETE con cuerpo); confirm_name es la segunda confirmación.
    plumber::pr_post("/api/recopiladores/mail-campaigns/delete", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_campaign_delete(session_header(req), expected_revision = body$expected_revision,
                                      campaign_id = body$campaign_id, confirm_name = body$confirm_name)
    })) |>
    # «Mis secciones» del correo (ADR 0113): viven en el estudio. Borrar es POST, como las campañas.
    plumber::pr_get("/api/recopiladores/mail-sections", wrap_endpoint(function(req, res, ...) {
      collection_mail_sections_get(session_header(req))
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sections", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_section_create(session_header(req), expected_revision = body$expected_revision,
                                     name = body$name, block = body$block, images = body$images,
                                     campaign_id = body$campaign_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sections/delete", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_section_delete(session_header(req), expected_revision = body$expected_revision,
                                     section_id = body$section_id)
    })) |>
    # «Importar de otro estudio…» (ADR 0113): leer otro .pulso y copiar sus secciones con sus fotos.
    plumber::pr_post("/api/recopiladores/mail-sections/import/peek", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_sections_import_peek(session_header(req), path = body$path)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sections/import", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_sections_import(session_header(req), expected_revision = body$expected_revision,
                                      path = body$path, section_ids = body$section_ids)
    })) |>
    # «Actualizar quién respondió»: SurveyMonkey → etiqueta en Mailchimp.
    plumber::pr_get("/api/recopiladores/mail-sync/options", wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
      collection_mail_mailchimp_options(session_header(req), campaign_id = campaign_id)
    })) |>
    # ¿La encuesta recibe la variable con que la campaña genera los enlaces?
    plumber::pr_get("/api/recopiladores/mail-sync/check", wrap_endpoint(function(req, res, campaign_id = NULL,
                                                                          survey_id = NULL, ...) {
      collection_mail_mailchimp_check(session_header(req), campaign_id = campaign_id, survey_id = survey_id)
    })) |>
    # Job con avance: responde {ok, job_id}; el resultado se lee en /api/jobs/<id>.
    plumber::pr_post("/api/recopiladores/mail-sync", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      # `solo_marcar` (ADR 0112 §3) es el alias de `dry_run`: guarda quién
      # respondió en los contactos sin tocar Mailchimp ni pedir su clave.
      collection_mail_mailchimp_sync_submit(session_header(req), campaign_id = body$campaign_id, survey_id = body$survey_id,
                                            list_id = body$list_id, tag = body$tag,
                                            dry_run = isTRUE(body$dry_run) || isTRUE(body$solo_marcar),
                                            archive = isTRUE(body$archive) || isTRUE(body$archivar))
    })) |>
    # Cargar la audiencia de la campaña en Mailchimp (job con avance).
    plumber::pr_post("/api/recopiladores/mail-sync/audience", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_mailchimp_audience_submit(session_header(req), campaign_id = body$campaign_id,
                                                list_id = body$list_id, tag = body$tag)
    })) |>
    # Crear el envío como BORRADOR en Mailchimp. No hay ruta que envíe ni programe.
    plumber::pr_post("/api/recopiladores/mail-sync/campaign", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_mailchimp_campaign_draft(session_header(req), campaign_id = body$campaign_id,
                                               send_id = body$send_id, list_id = body$list_id,
                                               from_name = body$from_name, reply_to = body$reply_to,
                                               tag = body$tag, exclude_tag = body$exclude_tag, registrar = TRUE)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-template", wrap_endpoint(function(req, res, ...) {
      collection_mail_template_get(session_header(req), campaign_id = .cmail_query_campaign(req))
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-template", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_template_put(session_header(req), template = body$template,
                                   expected_revision = body$expected_revision, campaign_id = body$campaign_id,
                                   sends = body$sends, import_id = body$import_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-template/preview", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_preview(session_header(req), mode = body$mode %||% "preview",
                              recipient_index = body$recipient_index, template = body$template,
                              campaign_id = body$campaign_id, send_id = body$send_id, send = body$send,
                              ejemplo = body$ejemplo)
    })) |>
    # Vista para revisión (L9): HTML con los correos de las campañas elegidas, para quien aprueba.
    plumber::pr_post("/api/recopiladores/mail-revision", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_revision(session_header(req), campaign_ids = body$campaign_ids,
                               ejemplo = body$ejemplo, titulo = body$titulo, envio = body$envio)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-textos-word", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_textos_word(session_header(req), campaign_ids = body$campaign_ids, titulo = body$titulo)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-template/review", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_review(session_header(req), template = body$template, campaign_id = body$campaign_id,
                             scope = body$scope, send_id = body$send_id, send = body$send)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-template/export", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_export(session_header(req), expected_revision = body$expected_revision,
                             campaign_id = body$campaign_id, scope = body$scope, send_id = body$send_id)
    })) |>
    # Importar un HTML existente (E1l): lectura pura, no escribe el estado. JSON
    # {html, file_name, subject?} o multipart con la parte `file`.
    plumber::pr_post("/api/recopiladores/mail-template/import-html", wrap_endpoint(function(req, res, ...) {
      input <- .cmail_import_html_request(req)
      collection_mail_import_html(session_header(req), html = input$html, file_name = input$file_name,
                                  subject = input$subject, raw = input$raw)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-recipients/import", wrap_endpoint(function(req, res, ...) {
      input <- .cmail_import_request(req)
      collection_mail_recipients_import(
        session_header(req), file_raw = input$file_raw, file_name = input$file_name,
        content_base64 = input$content_base64, mapping = input$mapping, campaign_id = input$campaign_id,
        hoja = input$hoja
      )
    })) |>
    plumber::pr_post("/api/recopiladores/mail-recipients/restaurar", wrap_endpoint(function(req, res, ...) {
      collection_mail_recipients_restaurar(session_header(req), campaign_id = .collection_parse_body(req)$campaign_id)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-recipients", wrap_endpoint(function(req, res, ...) {
      collection_mail_recipients_get(session_header(req), campaign_id = .cmail_query_campaign(req))
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-recipients/mapping", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_recipients_mapping_put(session_header(req), mapping = body$mapping,
                                             campaign_id = body$campaign_id)
    })) |>
    plumber::pr_handle("DELETE", "/api/recopiladores/mail-recipients", wrap_endpoint(function(req, res, ...) {
      collection_mail_recipients_delete(session_header(req), campaign_id = .cmail_query_campaign(req))
    })) |>
    # Pestaña Contactos (ADR 0112 §4): la lista CON correos (app local; el modo
    # público no monta este router), el tablero por variables de control, la
    # elección de esas variables y el enlace personal a la encuesta.
    plumber::pr_get("/api/recopiladores/mail-contacts", wrap_endpoint(function(req, res, campaign_id = NULL, q = NULL,
                                                                         estado = NULL, filtros = NULL,
                                                                         respondio = NULL, page = NULL,
                                                                         per_page = NULL, ...) {
      collection_mail_contacts_list(session_header(req), campaign_id = campaign_id, q = q, estado = estado,
                                    filtros = filtros, respondio = respondio, page = page, per_page = per_page)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-contacts/perfil", wrap_endpoint(function(req, res, campaign_id = NULL,
                                                                                filtros = NULL, cruce = NULL, ...) {
      collection_mail_contacts_perfil(session_header(req), campaign_id = campaign_id, filtros = filtros, cruce = cruce)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-contacts/control", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_contacts_control_put(session_header(req), campaign_id = body$campaign_id,
                                           variables = body$variables)
    })) |>
    # Formularios de Kobo para el enlace personal (ADR 0150).
    plumber::pr_get("/api/recopiladores/mail-contacts/kobo-forms", wrap_endpoint(function(req, res, ...) {
      collection_mail_kobo_forms(session_header(req))
    })) |>
    # Revisión del formulario de Kobo elegido, antes de generar los enlaces (solo lectura).
    plumber::pr_get("/api/recopiladores/mail-contacts/kobo-form-check", wrap_endpoint(function(req, res, formulario = NULL,
                                                                                    perfil = NULL, variable = NULL, ...) {
      collection_mail_kobo_form_check(session_header(req), formulario = formulario, perfil = perfil, variable = variable)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-contacts/enlace", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_enlace_put(session_header(req), campaign_id = body$campaign_id, url = body$url,
                                 variable = body$variable, plataforma = body$plataforma,
                                 formulario = body$formulario, perfil = body$perfil)
    })) |>
    # Catálogo › Tipos (ADR 0109 E1a): los tipos de material y su miniatura,
    # compilada por el MISMO motor del PDF contra una unidad de prueba. Lectura
    # pura: no toca el estado ni necesita expected_revision.
    plumber::pr_get("/api/recopiladores/material-catalog", wrap_endpoint(function(req, res, ...) {
      collection_material_catalog_get(session_header(req))
    })) |>
    plumber::pr_post("/api/recopiladores/material-catalog/preview", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_material_catalog_preview(
        session_header(req),
        preset_id = body$preset_id,
        page = body$page %||% 1L
      )
    })) |>
    plumber::pr_post("/api/recopiladores/materials/instances", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_material_instance_create(
        session_header(req),
        expected_revision = body$expected_revision,
        unit_refs = body$unit_refs,
        access_refs = body$access_refs,
        locale = body$locale %||% "es-PE"
      )
    })) |>
    plumber::pr_post("/api/recopiladores/materials/render", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_material_render_start(
        session_header(req),
        instance_id = body$instance_id,
        format = body$format,
        page = body$page %||% 1L,
        resolved_access = body$resolved_access,
        audience = body$audience %||% "field_team",
        unit_refs = body$unit_refs,
        agrupar = body$agrupar %||% "facultad"
      )
    })) |>
    # Aulas › Paquetes: agenda, aplicador y estado de la ficha de cada unidad, para elegir qué se imprime (ADR 0170).
    plumber::pr_get("/api/recopiladores/materials/fichas", wrap_endpoint(function(req, res, ...) {
      collection_material_fichas_get(session_header(req))
    })) |>
    # B6(b): subir al Drive del operativo un artefacto YA renderizado (por su
    # file_id del recibo). Escritura de estado: exige expected_revision.
    plumber::pr_post("/api/recopiladores/materials/drive", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_drive_publicar(
        session_header(req),
        file_id = body$file_id,
        expected_revision = body$expected_revision
      )
    })) |>
    # El historico de fichas de prueba: que enlace tenia `CAPACITACION` y cuando
    # se hizo, para poder volver a abrirlo o reimprimir la hoja del taller.
    plumber::pr_get("/api/recopiladores/materials/pruebas", wrap_endpoint(function(req, res, ...) {
      collection_prueba_historico(session_header(req))
    })) |>
    # Ficha suelta con un identificador inventado (`PRUEBA_2026`,
    # `CAPACITACION`): mismo enlace del operativo, otro colector. NO pasa por
    # `materials/instances`, porque una ficha de prueba dentro de `plan$units`
    # moveria el conteo de unidades y el handoff. Queda en
    # `collection_state$pruebas`, que es una lista hermana.
    plumber::pr_post("/api/recopiladores/materials/prueba", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_material_prueba_start(
        session_header(req),
        codigo = body$codigo %||% body$code,
        etiqueta = body$etiqueta %||% body$label
      )
    })) |>
    plumber::pr_post("/api/recopiladores/provider-preflight", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      adapter <- .collection_adapter_or_stop(body$adapter_id)
      inspected <- adapter$inspect_target(
        connection_ref = body$connection_ref %||% list(),
        target_ref = body$target_ref %||% list()
      )
      preflight <- adapter$capability_preflight(
        operation = body$operation,
        target = list(
          connection_ref = body$connection_ref %||% list(),
          target = body$target_ref %||% list()
        )
      )
      list(
        ok = isTRUE(inspected$ok) && isTRUE(preflight$ok),
        adapter_id = body$adapter_id,
        inspect_target = inspected,
        capability_preflight = preflight
      )
    })) |>
    plumber::pr_post("/api/recopiladores/deployment/preview", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      sid <- session_header(req)
      adapter <- .collection_adapter_or_stop(body$adapter_id)
      plan <- body$plan %||% .collection_current(session_get(sid))$plan
      preview <- adapter$preview_deployment(plan = plan, target = body$target %||% list())
      list(ok = TRUE, adapter_id = body$adapter_id, deployment = preview)
    }))
}
