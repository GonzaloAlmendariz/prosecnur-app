# collection_campaigns.R — campañas tipadas de Material de campo (ADR 0111).
#
# La campaña es la entidad de primer nivel del módulo: tipo cerrado
# (`aulas`, `territorial`, `correo`), nombre y sus elementos.
#
# Registro `material_campaigns/v1` en `s$material_campaigns` (persistible,
# session_schema.R):
#
#   { schema, revision, campaigns: [ { id, tipo, name, created_at?, archived, ref } ] }
#
# Guarda SOLO lo que no tiene otro dueño: hoy, la campaña de aulas (su plan,
# deployment y traspaso siguen en `collection_state`, singulares: §6). Las de
# correo NO se guardan aquí: se PROYECTAN de `collection_state$mail_campaigns`
# (`.cmail_campaigns_of`), que sigue siendo su única fuente; su nombre, actor y
# plataforma se escriben con las funciones de collection_mail_campaigns.R.
#
# Migración en lectura, sin dirty (§5):
# - Un plan de aulas sin entrada en el registro se proyecta como
#   `aulas.principal` (`persisted = FALSE`), con nombre derivado del plan.
# - Cada campaña de correo es `correo.<campaign_id>`. La campaña aún en
#   migración desde `mail_template` (persisted FALSE en `.cmail_campaigns_of`)
#   se muestra si tiene contenido real; ver `.mcamp_correo_visible`.
#   La virtual `correo-1` de un proyecto sin correos nunca es tarjeta.
#
# Ids: `^(aulas|territorial|correo)\.[a-z0-9][a-z0-9-]{0,39}$`.
# Revisiones: `registry_revision` (este registro) y `state_revision`
# (collection_state). Las escrituras de aulas comparan la primera; las de
# correo delegan con la segunda.

MATERIAL_CAMPAIGNS_SCHEMA <- "material_campaigns/v1"
.MCAMP_ID_RE <- "^(aulas|territorial|correo|telefonica|supervision)\\.[a-z0-9][a-z0-9-]{0,39}$"
.MCAMP_TIPOS <- c("aulas", "territorial", "correo", "telefonica", "supervision")
.MCAMP_AULAS_ID <- "aulas.principal"
.MCAMP_TERRITORIAL_MOTIVO <- "Requiere leer las UMP de Hojas de ruta"
# `relacion` (ADR 0125 anexo A3/A4): de qué campaña viene una supervisión y, en acreditación, su público y ronda.
# `proposito` (A4): "acreditacion" cuando el estudio es de acreditación; se fija al crear la campaña.
.MCAMP_ENTRY_KEYS <- c("id", "tipo", "name", "created_at", "archived", "ref", "relacion", "proposito")

# El propósito que el Planner fija hoy (ADR 0125 A4): "acreditacion" o NULL. Nunca falla hacia arriba.
.mcamp_proposito <- function(s) {
  p <- tryCatch(.planner_modos(s)$material$proposito, error = function(e) NULL)
  if (identical(.mtf_txt(p), "acreditacion")) "acreditacion" else NULL
}

# ---- lectura ------------------------------------------------------------------

# Registro tolerante: lo que no tenga forma de entrada se ignora al leer.
.mcamp_registry <- function(s) {
  reg <- s$material_campaigns
  if (!is.list(reg)) reg <- list()
  entries <- Filter(function(e) {
    is.list(e) && .mcamp_id_ok(e$id) && (e$tipo %||% "") %in% c("aulas", "territorial", "telefonica", "supervision") &&
      startsWith(e$id, paste0(e$tipo, "."))
  }, unname(reg$campaigns %||% list()))
  rev <- suppressWarnings(as.integer(unlist(reg$revision)))
  list(schema = MATERIAL_CAMPAIGNS_SCHEMA,
       revision = if (length(rev) && !is.na(rev[[1]]) && rev[[1]] >= 0L) rev[[1]] else 0L,
       campaigns = entries)
}

.mcamp_id_ok <- function(x) {
  is.character(x) && length(x) == 1L && !is.na(x) && grepl(.MCAMP_ID_RE, x)
}

.mcamp_revision_of <- function(reg) {
  r <- reg$revision
  if (is.null(r) || is.na(r)) 0L else as.integer(r)
}

# Estado de Recopiladores sin validar (lectura de lista: no escribe y no debe
# costar la validación entera del plan).
.mcamp_state <- function(s) {
  state <- s$collection_state
  if (!is.list(state)) return(.collection_empty_state())
  state$state_revision <- as.integer(state$state_revision %||% 0L)
  state
}

# Nombre de la campaña de aulas proyectada, derivado del plan.
.mcamp_aulas_name_from_plan <- function(plan) {
  tipo <- .cm_aulas_scalar(plan$unit_type %||% "", "")
  switch(tipo,
         classroom_course_schedule = "Campo en aulas",
         "Campo en aulas")
}

# Conteos de la campaña de aulas, leídos del plan y del deployment de
# `collection_state` (su único dueño). NO de `s$monitoreo_aulas_plan`: esa es
# la proyección de Monitoreo y solo existe tras el traspaso, así que un plan
# sembrado y con accesos preparados salía con 0 titulares y 0 con enlace.
#
# - titulares: unidades del plan con `role == "titular"`.
# - con_enlace: unidades de la base (titulares; todas si el plan no tiene
#   titulares, como el respaldo del cliente) con al menos un binding `ready`
#   en el deployment. `ready` es la misma regla de
#   `deployment$coverage$units_with_access` (Accesos/Entrega): un binding
#   `blocked` no lleva `access_ref`.
# Barato: recorre listas, no construye unidades.
.mcamp_aulas_conteos <- function(plan, deployment) {
  units <- if (is.list(plan)) plan$units %||% list() else list()
  ids <- .mcamp_campo_texto(units, "unit_id")
  titular <- .mcamp_campo_texto(units, "role") == "titular"
  base <- if (any(titular)) ids[titular] else ids
  bindings <- if (is.list(deployment)) deployment$bindings %||% list() else list()
  ready <- vapply(bindings, function(b) is.list(b) && .collection_binding_con_acceso(b), logical(1))
  con_acceso <- .mcamp_campo_texto(bindings, "unit_id")[ready]
  list(
    unidades = length(units),
    titulares = sum(titular),
    con_enlace = sum(nzchar(base) & base %in% con_acceso)
  )
}

# El campo de texto escalar `campo` de cada elemento de `xs`; "" donde no lo
# es. Vectorial a propósito: `trimws` por elemento costaba ~40 ms en 2.373
# unidades.
.mcamp_campo_texto <- function(xs, campo) {
  v <- vapply(xs, function(x) {
    v <- if (is.list(x)) x[[campo]] else NULL
    if (is.character(v) && length(v) == 1L && !is.na(v)) v else ""
  }, character(1), USE.NAMES = FALSE)
  trimws(v)
}

.mcamp_aulas_estado <- function(s, state) {
  plan <- state$plan
  conteos <- .mcamp_aulas_conteos(plan, state$deployment)
  vig <- tryCatch(.collection_source_vigente(s, state), error = function(e) NULL)
  list(
    unidades = as.integer(conteos$unidades),
    titulares = as.integer(conteos$titulares),
    fuera_de_muestra = sum(vapply(plan$units %||% list(), .collection_es_fuera_de_muestra, logical(1))),
    con_enlace = as.integer(conteos$con_enlace),
    deployment_status = if (is.list(state$deployment)) .cm_aulas_scalar(state$deployment$status %||% "", "") else NA_character_,
    plan_desfasado = isTRUE(vig$desfasado)
  )
}

.mcamp_aulas_ref <- function(state) {
  plan <- state$plan
  list(store = "collection_state",
       plan_id = if (is.list(plan)) .cm_aulas_scalar(plan$plan_id %||% "", "") else NA_character_)
}

# La entrada de aulas: la del registro o la proyectada del plan. NULL si no hay.
.mcamp_aulas_entry <- function(s, state, reg) {
  stored <- Filter(function(e) identical(e$tipo, "aulas"), reg$campaigns)
  if (length(stored)) return(list(entry = stored[[1]], persisted = TRUE))
  if (.collection_tiene_plan(state)) {
    return(list(entry = list(id = .MCAMP_AULAS_ID, tipo = "aulas", name = .mcamp_aulas_name_from_plan(state$plan),
                             archived = FALSE),
                persisted = FALSE))
  }
  NULL
}

.mcamp_aulas_public <- function(s, state, hit) {
  e <- hit$entry
  list(id = e$id, tipo = "aulas", name = e$name, created_at = e$created_at %||% NA_character_,
       archived = isTRUE(e$archived), persisted = isTRUE(hit$persisted), ref = .mcamp_aulas_ref(state),
       proposito = e$proposito %||% NULL, estado = .mcamp_aulas_estado(s, state))
}

# La campaña de correo en migración (persisted FALSE) es tarjeta solo con
# contenido real. Evidencia (2026-10-20): `mail_template` lo escribía
# únicamente el PUT explícito del editor de E1f, cuyo «Guardar» estaba
# deshabilitado sin cambios respecto de la plantilla de fábrica; el export no
# guardaba. Así que en la práctica un `mail_template` legado siempre es trabajo
# del usuario. La regla igual se declara: si su material es idéntico a la
# plantilla de fábrica vigente, no hay contenido que mostrar.
.mcamp_correo_visible <- function(campaign, set) {
  if (isTRUE(set$persisted)) return(TRUE)
  tpl <- campaign$template
  if (!is.list(tpl)) return(FALSE)
  builtin <- .cmail_campaign_template(.cmail_builtin_template(), campaign$campaign_id)
  !identical(.cmail_template_material(tpl), .cmail_template_material(builtin))
}

# Borradores creados en Mailchimp desde Entrega › Envío por Mailchimp, por envío (`send_id` -> fecha ISO). Se leen
# del registro de la ruta en `mail_seguimiento` (viaja en el .pulso); el estado vivo en Mailchimp (programado,
# enviado) lo lee la ruta al abrirse, no la lista de campañas, que no llama a Mailchimp.
.mcamp_correo_borradores <- function(session, campaign_id) {
  cfg <- session$mail_seguimiento
  if (!is.list(cfg) || !identical(cfg$schema, .MSEG_SCHEMA)) return(list())
  b <- (.mruta_de(cfg, campaign_id))$borradores
  if (!is.list(b)) return(list())
  out <- list()
  for (id in names(b)) {
    at <- .cmail_one(b[[id]]$at)
    if (!is.null(at) && !is.na(at) && nzchar(at)) out[[id]] <- at
  }
  out
}

# `fuera`: las rondas de Mailchimp fuera del plan por campaña (`.mcamp_correo_fuera`). Recorren todo el universo, así
# que quien arma varias campañas las calcula una vez y las pasa.
.mcamp_correo_estado <- function(session, campaign, fuera = .mcamp_correo_fuera(session)) {
  summary <- .cmail_campaign_summary(session, campaign)
  sends <- .cmail_sends_of(campaign)
  borradores <- .mcamp_correo_borradores(session, campaign$campaign_id)
  # Lo que Mailchimp ya envió según la última lectura de Monitoreo (collection_campaigns_conjunto.R).
  enviados <- .mcamp_correo_enviados(session, campaign$campaign_id)
  rondas <- fuera[[campaign$campaign_id]] %||% list()
  list(
    platform = summary$platform,
    envios = length(sends),
    bloques = as.integer(summary$blocks %||% 0L),
    recipients_loaded = isTRUE(summary$recipients_loaded),
    # Rondas que Mailchimp envió fuera del plan de la app (por la etiqueta del público): la tarjeta lo dice.
    rondas_mailchimp = length(rondas),
    ultima_ronda_mailchimp = if (length(rondas)) rondas[[length(rondas)]]$dia else NA_character_,
    envios_detalle = lapply(sends, function(x) list(
      send_id = x$send_id, label = x$label %||% "",
      last_export_at = .cmail_one(x$last_export_at) %||% NA_character_,
      last_export_platform = .cmail_one(x$last_export_platform) %||% NA_character_,
      borrador_at = borradores[[x$send_id]] %||% NA_character_,
      enviado_at = enviados[[x$send_id]] %||% NA_character_
    ))
  )
}

.mcamp_correo_public <- function(session, campaign, set, reg = NULL, fuera = .mcamp_correo_fuera(session)) {
  out <- list(id = paste0("correo.", campaign$campaign_id), tipo = "correo", name = campaign$name %||% "",
       actor = campaign$actor %||% "", created_at = campaign$created_at %||% NA_character_,
       archived = FALSE, persisted = isTRUE(set$persisted),
       ref = list(store = "collection_state.mail_campaigns", campaign_id = campaign$campaign_id),
       estado = .mcamp_correo_estado(session, campaign, fuera))
  # ADR 0161: en acreditación, la ronda del público que abre este correo y la campaña de la ronda anterior.
  if (!is.null(reg) && identical(.mcamp_proposito(session), "acreditacion")) {
    out$relacion <- .macr_relacion_de_correo(session, reg, campaign$campaign_id)
  }
  out
}

.mcamp_correo_visibles <- function(state) {
  set <- .cmail_campaigns_of(state)
  list(set = set, campaigns = Filter(function(c) .mcamp_correo_visible(c, set), set$campaigns))
}

.mcamp_tipos <- function(aulas_hit, n_correo, territorial_tipo = list(tipo = "territorial", disponible = FALSE,
                                                                      motivo = .MCAMP_TERRITORIAL_MOTIVO),
                         telefonica_tipo = .mcamp_telefonica_tipo(NULL),
                         supervision_tipo = list(tipo = "supervision", disponible = FALSE, motivo = .MCAMP_SUPERVISION_SIN_TELEFONICA),
                         correo_tipo = NULL) {
  list(
    if (is.null(aulas_hit)) list(tipo = "aulas", disponible = TRUE)
    else list(tipo = "aulas", disponible = FALSE,
              motivo = if (isTRUE(aulas_hit$entry$archived)) "El proyecto ya tiene su campaña de aulas (archivada): reábrela."
                       else "El proyecto ya tiene su campaña de aulas."),
    territorial_tipo,
    if (!is.null(correo_tipo) && n_correo < .CMAIL_CAMPAIGNS_MAX) correo_tipo
    else if (n_correo < .CMAIL_CAMPAIGNS_MAX) list(tipo = "correo", disponible = TRUE)
    else list(tipo = "correo", disponible = FALSE,
              motivo = sprintf("Un proyecto admite hasta %d campañas de correo.", .CMAIL_CAMPAIGNS_MAX)),
    telefonica_tipo,
    supervision_tipo
  )
}

# Lista proyectada de una sesión (pura: no escribe, no marca dirty).
.mcamp_list <- function(s) {
  state <- .mcamp_state(s)
  reg <- .mcamp_registry(s)
  aulas <- .mcamp_aulas_entry(s, state, reg)
  territorial <- .mcamp_territorial_entry(reg)
  telefonica <- .mcamp_telefonica_entry(reg)
  telefonicas <- .mcamp_telefonica_entries(reg)  # en acreditación, una por público y ronda
  supervision <- .mcamp_supervision_entries(reg)  # collection_campaigns_supervision.R
  correo <- .mcamp_correo_visibles(state)
  fuera <- if (length(correo$campaigns)) .mcamp_correo_fuera(s) else list()
  campaigns <- c(
    if (!is.null(aulas)) list(.mcamp_aulas_public(s, state, aulas)),
    if (!is.null(territorial)) list(.mcamp_territorial_public(s, territorial)),
    lapply(telefonicas, function(h) .mcamp_telefonica_public(s, h)),
    lapply(supervision, function(h) .mcamp_supervision_public(s, h)),
    lapply(correo$campaigns, function(c) .mcamp_correo_public(s, c, correo$set, reg, fuera))
  )
  list(state = state, reg = reg, aulas = aulas, territorial = territorial, telefonica = telefonica, correo = correo,
       supervision = supervision, campaigns = campaigns,
       tipos = .mcamp_tipos(aulas, length(correo$set$campaigns), .mcamp_territorial_tipo(s, territorial),
                            .mcamp_telefonica_tipo(telefonica, s, reg), .mcamp_supervision_tipo(s, telefonica, supervision),
                            correo_tipo = .mcamp_correo_tipo_por_rondas(s, reg)))
}

#' Campañas del proyecto (ADR 0111): GET /api/recopiladores/campaigns.
#' @keywords internal
collection_campaigns_get <- function(sid) {
  s <- session_get(sid)
  l <- .mcamp_list(s)
  # ADR 0122 P2: qué tipos declara el estudio en el Planner (collection_campaigns_planner.R).
  m <- .mcamp_marcar_del_estudio(s, l$tipos, l$campaigns)
  list(ok = TRUE, schema = MATERIAL_CAMPAIGNS_SCHEMA,
       registry_revision = .mcamp_revision_of(l$reg),
       state_revision = as.integer(l$state$state_revision),
       campaigns = .mcec_anotar(s, .msc_anotar(s, m$campaigns)), tipos = m$tipos, tipos_del_estudio = m$tipos_del_estudio)
}

#' Resumen corto para la tarjeta del inicio del proyecto (ADR 0111 §9).
#' @keywords internal
.collection_campaigns_overview <- function(s) {
  lapply(.mcamp_list(s)$campaigns, function(c) {
    list(id = c$id, tipo = c$tipo, name = c$name, archived = isTRUE(c$archived), resumen = c$estado)
  })
}

# ---- escritura ----------------------------------------------------------------

.mcamp_tipo_arg <- function(tipo) {
  value <- .cmail_one(as.list(tipo %||% list(NA_character_)))
  if (is.null(value) || !(value %in% .MCAMP_TIPOS)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_TIPO", "tipo es aulas, territorial, correo, telefonica o supervision.",
             details = list(tipos = as.list(.MCAMP_TIPOS)))
  }
  value
}

.mcamp_territorial_stop <- function() {
  stop_api(409, "E_COLLECTION_CAMPAIGN_TIPO_NO_DISPONIBLE",
           "Las campañas territoriales aún no están disponibles.",
           details = list(tipo = "territorial", motivo = .MCAMP_TERRITORIAL_MOTIVO))
}

.mcamp_assert_registry_revision <- function(reg, expected) {
  if (is.null(expected) || !length(expected)) return(invisible(TRUE))
  parsed <- suppressWarnings(as.integer(unlist(expected)[1]))
  current <- .mcamp_revision_of(reg)
  if (is.na(parsed) || !identical(parsed, current)) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_STALE", "Las campañas cambiaron desde que se abrió la pantalla.",
             details = list(expected_registry_revision = if (is.na(parsed)) NULL else parsed,
                            current_registry_revision = current))
  }
  invisible(TRUE)
}

.mcamp_registry_commit <- function(sid, reg, entries) {
  next_reg <- list(schema = MATERIAL_CAMPAIGNS_SCHEMA, revision = .mcamp_revision_of(reg) + 1L,
                   campaigns = unname(lapply(entries, function(e) e[intersect(.MCAMP_ENTRY_KEYS, names(e))])))
  session_set(sid, "material_campaigns", next_reg)
  next_reg
}

.mcamp_bool_arg <- function(x, what) {
  v <- unlist(x)
  if (!is.logical(v) || length(v) != 1L || is.na(v)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID", sprintf("%s es verdadero o falso.", what))
  }
  v
}

.mcamp_id_arg <- function(id) {
  value <- .cmail_one(as.list(id %||% list(NA_character_)))
  if (is.null(value) || !.mcamp_id_ok(value)) {
    stop_api(404, "E_COLLECTION_CAMPAIGN_NOT_FOUND", "La campaña no existe en este proyecto.")
  }
  value
}

.mcamp_find_or_stop <- function(l, id) {
  for (c in l$campaigns) if (identical(c$id, id)) return(c)
  stop_api(404, "E_COLLECTION_CAMPAIGN_NOT_FOUND", "La campaña no existe en este proyecto.",
           details = list(id = id))
}

.mcamp_response <- function(sid, id) {
  out <- collection_campaigns_get(sid)
  campaign <- NULL
  for (c in out$campaigns) if (identical(c$id, id)) campaign <- c
  list(ok = TRUE, registry_revision = out$registry_revision, state_revision = out$state_revision,
       campaign = campaign)
}

#' Crea una campaña (POST /api/recopiladores/campaigns).
#'
#' `correo` delega en `collection_mail_campaign_create` (revisión de
#' collection_state); `aulas` escribe la entrada del registro (una sola por
#' proyecto); `territorial` (ADR 0118) crea `territorial.principal` sobre el
#' envío de Hojas de ruta de `fase`, sólo con la campaña habilitada (F2).
#' @keywords internal
collection_campaign_create <- function(sid, tipo, name, actor = NULL, platform = NULL, preset_id = NULL,
                                       template = NULL, import_id = NULL, expected_state_revision = NULL,
                                       expected_registry_revision = NULL, fase = NULL, lote = NULL,
                                       publico = NULL, ronda = NULL) {
  tipo <- .mcamp_tipo_arg(tipo)
  .mcamp_assert_del_estudio(session_get(sid), tipo)
  if (identical(tipo, "supervision")) {
    # ADR 0155 §1 y decisión de Gonzalo (2026-12-09): la supervisión ya no es una campaña. Monitoreo manda los cortes
    # y Material los arma en la sección Supervisión de la campaña telefónica. Las de antes se siguen abriendo.
    stop_api(409, "E_COLLECTION_SUPERVISION_RETIRADA", .MCAMP_SUPERVISION_RETIRADA)
  }
  if (identical(tipo, "territorial")) {
    if (!.mcamp_territorial_habilitada()) .mcamp_territorial_stop()
    return(.mcamp_territorial_create(sid, name, fase,
                                     list(actor = actor, platform = platform, preset_id = preset_id,
                                          template = template, import_id = import_id),
                                     expected_registry_revision))
  }
  if (identical(tipo, "telefonica")) {
    return(.mcamp_telefonica_create(sid, name, list(actor = actor, platform = platform, preset_id = preset_id,
                                                    template = template, import_id = import_id, fase = fase),
                                    expected_registry_revision, publico = publico, ronda = ronda))
  }
  if (identical(tipo, "correo")) {
    created <- collection_mail_campaign_create(sid, expected_revision = expected_state_revision, name = name,
                                               actor = actor, preset_id = preset_id, platform = platform,
                                               template = template, import_id = import_id, publico = publico, ronda = ronda)
    out <- .mcamp_response(sid, paste0("correo.", created$campaign$campaign_id))
    out$recipients_purged_virtual <- isTRUE(created$recipients_purged_virtual)
    return(out)
  }
  # aulas
  s <- session_get(sid)
  l <- .mcamp_list(s)
  .mcamp_assert_registry_revision(l$reg, expected_registry_revision)
  if (!is.null(l$aulas)) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_AULAS_UNICA",
             "El proyecto ya tiene su campaña de aulas; un proyecto tiene una sola mientras el plan sea único.",
             details = list(id = l$aulas$entry$id, archived = isTRUE(l$aulas$entry$archived)))
  }
  solo_correo <- list(actor = actor, platform = platform, preset_id = preset_id, template = template,
                      import_id = import_id)
  sobran <- names(Filter(Negate(is.null), solo_correo))
  if (length(sobran)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID",
             sprintf("%s solo aplica a campañas de correo.", paste0("`", sobran, "`", collapse = ", ")))
  }
  name <- .cmail_campaign_text(name, "name", 1L, 80L)
  entry <- list(id = .MCAMP_AULAS_ID, tipo = "aulas", name = name, created_at = .collection_now_iso(),
                archived = FALSE, ref = list(store = "collection_state"))
  entry$proposito <- .mcamp_proposito(s)  # ADR 0125 A4; NULL no deja la clave
  .mcamp_registry_commit(sid, l$reg, c(l$reg$campaigns, list(entry)))
  .mcamp_response(sid, .MCAMP_AULAS_ID)
}

#' Renombra, cambia actor/plataforma o archiva (PUT /api/recopiladores/campaigns/meta).
#'
#' `correo` delega en `collection_mail_campaign_meta_put`; `archived` solo
#' aplica a aulas (un correo se borra con el endpoint existente). Escribir la
#' campaña de aulas proyectada la persiste en el registro.
#' @keywords internal
collection_campaign_meta_put <- function(sid, id, name = NULL, actor = NULL, platform = NULL, archived = NULL,
                                         expected_state_revision = NULL, expected_registry_revision = NULL) {
  id <- .mcamp_id_arg(id)
  tipo <- sub("\\..*$", "", id)
  l <- .mcamp_list(session_get(sid))
  if (identical(tipo, "territorial") && is.null(l$territorial) && !.mcamp_territorial_habilitada()) {
    .mcamp_territorial_stop()
  }
  .mcamp_find_or_stop(l, id)
  if (identical(tipo, "correo")) {
    if (!is.null(archived)) {
      stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID",
               "Una campaña de correo no se archiva: se borra con su nombre como confirmación.")
    }
    collection_mail_campaign_meta_put(sid, expected_revision = expected_state_revision,
                                      campaign_id = sub("^correo\\.", "", id), name = name, actor = actor,
                                      platform = platform)
    return(.mcamp_response(sid, id))
  }
  # aulas, territorial y telefonica: entradas del registro
  .mcamp_assert_registry_revision(l$reg, expected_registry_revision)
  if (!is.null(actor) || !is.null(platform)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID", "actor y platform solo aplican a campañas de correo.")
  }
  hit <- switch(tipo, territorial = l$territorial,
                telefonica = Find(function(h) identical(h$entry$id, id), .mcamp_telefonica_entries(l$reg)),
                supervision = Find(function(h) identical(h$entry$id, id), l$supervision), l$aulas)
  entry <- hit$entry
  next_entry <- entry
  if (!is.null(name)) next_entry$name <- .cmail_campaign_text(name, "name", 1L, 80L)
  if (!is.null(archived)) next_entry$archived <- .mcamp_bool_arg(archived, "archived")
  next_entry$archived <- isTRUE(next_entry$archived)
  if (is.null(next_entry$ref)) next_entry$ref <- list(store = "collection_state")
  if (isTRUE(hit$persisted) && identical(next_entry, entry)) {
    out <- .mcamp_response(sid, id)
    out$noop <- TRUE
    return(out)
  }
  others <- Filter(function(e) !identical(e$id, id), l$reg$campaigns)
  .mcamp_registry_commit(sid, l$reg, c(list(next_entry), others))
  out <- .mcamp_response(sid, id)
  out$noop <- FALSE
  out
}
