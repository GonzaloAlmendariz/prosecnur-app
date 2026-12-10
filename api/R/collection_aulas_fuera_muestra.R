# collection_aulas_fuera_muestra.R — aulas que se cargan a mano en una campaña de aulas.
#
# Una campaña de aulas toma sus unidades de la selección de Cálculo de muestra o
# de la agenda de Monitoreo. A veces el estudio necesita además aulas que NO
# salieron de esa selección: el cliente entrega la lista de aulas de un ciclo
# (acreditación), o se aplica en un aula aparte para una prueba. Esas aulas
# necesitan su enlace y su QR igual que las demás, pero no son parte del diseño.
#
# Decisión (10-12): son unidades del mismo plan con `role = "fuera_de_muestra"`.
#   - Material las trata como cualquier aula: Accesos les arma el enlace con el
#     mismo formulario y las fichas les dibujan su QR.
#   - No vienen de la fuente, así que Origen no las compara con ella (no son
#     "bajas") y "Actualizar desde la fuente" las conserva.
#   - Monitoreo las recibe en la entrega, pero las guarda aparte
#     (`s$monitoreo_aulas_fuera_muestra`), nunca en `monitoreo_aulas_plan`: no
#     entran a metas, brechas ni al denominador del diseño. Sus respuestas se
#     cuentan en su propio bloque y dejan de figurar como huérfanas.

COLLECTION_ROL_FUERA_DE_MUESTRA <- "fuera_de_muestra"

.cafm_txt <- function(x) {
  v <- suppressWarnings(as.character(unlist(x %||% ""))[1])
  if (is.na(v)) "" else gsub("^[\t\r\n ]+|[\t\r\n ]+$", "", v, perl = TRUE)
}

.cafm_num <- function(x) {
  v <- suppressWarnings(as.numeric(gsub(",", ".", .cafm_txt(x), fixed = TRUE)))
  if (length(v) && is.finite(v)) v else NULL
}

#' ¿La unidad del plan es un aula fuera de la muestra?
#' @keywords internal
.collection_es_fuera_de_muestra <- function(u) {
  is.list(u) && identical(tolower(.cafm_txt(u$role)), COLLECTION_ROL_FUERA_DE_MUESTRA)
}

.collection_sin_fuera_de_muestra <- function(units) {
  Filter(function(u) !.collection_es_fuera_de_muestra(u), units %||% list())
}

# Misma canonicalización que usa Monitoreo para cruzar respuestas con aulas
# (`.monitoreo_aulas_clave_colector`): "CH 1" y "CH1" son la misma aula allá, así
# que aquí también chocan.
.cafm_clave <- function(x) {
  .monitoreo_aulas_clave_colector(as.character(unlist(x %||% character(0))))
}

# Los códigos que ya usa el plan (los del sorteo y los de las aulas agregadas).
.cafm_codigos_en_uso <- function(units) {
  vals <- unlist(lapply(units %||% list(), function(u) {
    d <- if (is.list(u$dimensions)) u$dimensions else list()
    c(.cafm_txt(d$legacy_ref), .cafm_txt(d$classroom_id))
  }))
  unique(.cafm_clave(vals[nzchar(vals)]))
}

# "FM 1", "FM 2"…: el siguiente libre cuando quien carga no trae código.
.cafm_siguiente_codigo <- function(en_uso) {
  n <- 1L
  while (.cafm_clave(sprintf("FM %d", n)) %in% en_uso) n <- n + 1L
  sprintf("FM %d", n)
}

#' Una unidad de plan a partir de un aula declarada a mano.
#' @keywords internal
.collection_unidad_fuera_de_muestra <- function(aula, codigo) {
  curso <- .cafm_txt(aula$curso %||% aula$course_name)
  ciclo <- .cafm_txt(aula$ciclo %||% aula$cycle)
  list(
    unit_id = .collection_stable_id("unit-aulas-fm", .cafm_clave(codigo)),
    label = if (nzchar(curso)) curso else codigo,
    role = COLLECTION_ROL_FUERA_DE_MUESTRA,
    group = "Fuera de la muestra",
    dimensions = list(
      legacy_ref = codigo,
      classroom_id = codigo,
      origen = "manual",
      faculty = .cafm_txt(aula$facultad %||% aula$faculty),
      program = .cafm_txt(aula$escuela %||% aula$program),
      course_name = curso,
      cycle = ciclo,
      schedule = .cafm_txt(aula$horario %||% aula$schedule),
      venue = .cafm_txt(aula$aula %||% aula$lugar %||% aula$venue),
      teacher = .cafm_txt(aula$docente %||% aula$teacher),
      enrolled_total = .cafm_num(aula$matriculados %||% aula$enrolled_total),
      sample_label = "Fuera de la muestra",
      replacement_for = ""
    ),
    scheduling = list(wave = "Fuera de la muestra")
  )
}

# Plan vacío para un estudio sin selección ni agenda: sólo con aulas cargadas a mano.
.cafm_plan_nuevo <- function(s) {
  plan <- list(
    schema = COLLECTION_PLAN_SCHEMA,
    plan_id = .collection_stable_id("plan-aulas", paste0("manual-", .collection_now_iso())),
    adapter = list(id = "aulas_v1", version = 1L),
    source_ref = list(module = "manual", run_id = "manual",
                      fingerprint = collection_fingerprint(list())),
    instrument_ref = .collection_instrument_ref(s, "manual"),
    unit_type = "classroom_course_schedule",
    units = list(),
    revision = 1L,
    input_fingerprint = paste0("sha256:", strrep("0", 64L))
  )
  plan
}

# El adapter con que se armó el despliegue, para dar acceso a las aulas nuevas
# con la misma regla que Accesos (mismo enlace base y mismo campo del QR).
.cafm_adapter_del_despliegue <- function(dep) {
  a <- .cafm_txt(dep$adapter_id)
  if (nzchar(a)) return(a)
  prov <- .cafm_txt(dep$target$provider)
  if (identical(prov, "kobo")) return("kobo_existing_v1")
  if (identical(prov, "surveymonkey")) {
    rec <- any(vapply(dep$bindings %||% list(), function(b) identical(b$access_kind, "recipient_link"), logical(1)))
    return(if (rec) "surveymonkey_recipient_existing_v1" else "surveymonkey_weblink_existing_v1")
  }
  "manual_links_v1"
}

.cafm_target_para_binding <- function(dep) {
  t <- dep$target %||% list()
  rr <- if (is.list(t$remote_ref)) t$remote_ref else list()
  for (k in c("asset_uid", "collector_id")) if (is.null(t[[k]]) && !is.null(rr[[k]])) t[[k]] <- rr[[k]]
  if (is.null(t$base_access_url) && length(dep$bindings)) {
    b <- dep$bindings[[1]]
    if (identical(b$access_kind, "parameterized_link")) t$base_access_url <- b$access_ref
  }
  t
}

# Un despliegue armado a mano ("Enlace por aula") no se deja rehacer con el adapter: no hay
# URL base en el target. Si todas las aulas comparten el mismo enlace parametrizado, el aula
# nueva toma ese molde: cada valor del enlace que era el id o el código del aula de molde pasa
# a ser el del aula nueva, y los demás (la ola, por ejemplo) se copian tal cual.
.cafm_binding_por_molde <- function(u, bindings, plan) {
  param <- Filter(function(b) is.list(b) && identical(b$access_kind, "parameterized_link") &&
                    nzchar(.cafm_txt(b$access_ref)) && length(b$prefill), bindings)
  if (!length(param)) return(NULL)
  refs <- unique(vapply(param, function(b) .cafm_txt(b$access_ref), ""))
  if (length(refs) != 1L) return(NULL)
  molde <- param[[1]]
  unidad_molde <- Filter(function(x) identical(x$unit_id, molde$unit_id), plan$units)
  dims_molde <- if (length(unidad_molde)) unidad_molde[[1]]$dimensions %||% list() else list()
  codigos_molde <- unique(c(.cafm_txt(dims_molde$legacy_ref), .cafm_txt(dims_molde$classroom_id)))
  codigos_molde <- codigos_molde[nzchar(codigos_molde)]
  prefill <- lapply(molde$prefill, function(v) {
    v <- .cafm_txt(v)
    if (identical(v, .cafm_txt(molde$unit_id))) return(u$unit_id)
    if (v %in% codigos_molde) return(u$dimensions$legacy_ref)
    v
  })
  list(
    access_id = .ca_id("access", paste("molde", u$unit_id, sep = "-")),
    logical_collector_id = .ca_id("logical", u$unit_id),
    unit_id = u$unit_id,
    provider_collector_id = NULL, recipient_id = NULL, operator_id = NULL,
    access_kind = "parameterized_link",
    access_ref = refs[[1]],
    prefill = prefill,
    status = "ready"
  )
}

# Rehace el despliegue tras cambiar las aulas fuera de la muestra: conserva los
# accesos de las demás, agrega los de las nuevas y quita los de las retiradas.
# Un despliegue entregado vuelve a "preparado": la entrega a Monitoreo se repite
# para que las aulas nuevas lleguen.
.cafm_despliegue_ajustado <- function(dep, plan, nuevas) {
  if (!is.list(dep)) return(dep)
  ids <- vapply(plan$units, function(u) u$unit_id, character(1))
  bindings <- Filter(function(b) is.list(b) && b$unit_id %in% ids, dep$bindings %||% list())
  adapter_id <- .cafm_adapter_del_despliegue(dep)
  target <- .cafm_target_para_binding(dep)
  for (u in nuevas) {
    if (any(vapply(bindings, function(b) identical(b$unit_id, u$unit_id), logical(1)))) next
    b <- .ca_binding(u, adapter_id = adapter_id, target = target)
    if (!identical(b$status, "ready")) b <- .cafm_binding_por_molde(u, bindings, plan) %||% b
    bindings[[length(bindings) + 1L]] <- b
  }
  dep$bindings <- bindings
  dep$plan_id <- plan$plan_id
  dep$plan_fingerprint <- plan$input_fingerprint
  dep$coverage <- .collection_coverage(plan, dep)
  dep["handoff"] <- list(NULL)
  dep$stale <- NULL
  completo <- dep$coverage$units_total > 0L && dep$coverage$units_missing_access == 0L
  dep$status <- if (completo) "prepared" else "draft"
  dep$deployment_fingerprint <- NULL
  dep$deployment_fingerprint <- .collection_deployment_fingerprint(dep)
  dep
}

.cafm_guardar <- function(sid, current, plan, nuevas) {
  plan$input_fingerprint <- .collection_plan_input_fingerprint(plan)
  next_state <- current
  if (is.null(next_state$schema)) next_state$schema <- COLLECTION_STATE_SCHEMA
  next_state$plan <- plan
  next_state$deployment <- .cafm_despliegue_ajustado(current$deployment, plan, nuevas)
  next_state$state_revision <- as.integer(current$state_revision %||% 0L) + 1L
  .collection_store(sid, next_state)
  .collection_con_vigencia(.collection_payload(next_state), sid)
}

#' Agrega aulas fuera de la muestra al plan de la campaña de aulas.
#'
#' @param aulas lista de objetos con `codigo` (opcional: sin él se asigna "FM n"),
#'   `curso`, `facultad`, `escuela`, `ciclo`, `docente`, `horario`, `aula`,
#'   `matriculados`.
#' @return payload de estado de Recopiladores, con `agregadas`.
#' @keywords internal
collection_aulas_fuera_muestra_agregar <- function(sid, aulas, expected_revision) {
  s <- session_get(sid)
  current <- .collection_current(s)
  .collection_assert_revision(current, expected_revision)
  if (is.list(aulas) && !is.null(names(aulas)) && !is.null(aulas$codigo %||% aulas$curso)) aulas <- list(aulas)
  aulas <- Filter(is.list, aulas %||% list())
  aulas <- Filter(function(a) any(nzchar(vapply(a, .cafm_txt, ""))), aulas)
  if (!length(aulas)) {
    stop_api(422, "E_COLLECTION_AULA_FUERA_INVALIDA", "No llegó ninguna aula para agregar.")
  }
  if (length(aulas) > 2000L) {
    stop_api(422, "E_COLLECTION_AULA_FUERA_INVALIDA", "Se pueden agregar hasta 2000 aulas a la vez.")
  }
  plan <- if (is.list(current$plan)) current$plan else .cafm_plan_nuevo(s)
  en_uso <- .cafm_codigos_en_uso(plan$units)
  nuevas <- list()
  repetidos <- character(0)
  for (a in aulas) {
    codigo <- .cafm_txt(a$codigo %||% a$code)
    if (!nzchar(codigo)) codigo <- .cafm_siguiente_codigo(en_uso)
    if (.cafm_clave(codigo) %in% en_uso) { repetidos <- c(repetidos, codigo); next }
    en_uso <- c(en_uso, .cafm_clave(codigo))
    nuevas[[length(nuevas) + 1L]] <- .collection_unidad_fuera_de_muestra(a, codigo)
  }
  if (length(repetidos)) {
    stop_api(422, "E_COLLECTION_AULA_FUERA_INVALIDA",
             sprintf("%s ya está en la lista de la campaña: cada aula necesita un código propio.",
                     paste(utils::head(unique(repetidos), 5L), collapse = ", ")),
             details = list(repetidos = as.list(unique(repetidos))))
  }
  plan$units <- c(plan$units %||% list(), nuevas)
  payload <- .cafm_guardar(sid, current, plan, nuevas)
  payload$agregadas <- length(nuevas)
  payload
}

#' Quita un aula fuera de la muestra. Las aulas del sorteo no se quitan desde aquí.
#' @keywords internal
collection_aulas_fuera_muestra_quitar <- function(sid, unit_id, expected_revision) {
  s <- session_get(sid)
  current <- .collection_current(s)
  .collection_assert_revision(current, expected_revision)
  unit_id <- .cafm_txt(unit_id)
  units <- (current$plan %||% list())$units %||% list()
  idx <- which(vapply(units, function(u) identical(.cafm_txt(u$unit_id), unit_id), logical(1)))
  if (!length(idx) || !.collection_es_fuera_de_muestra(units[[idx[[1]]]])) {
    stop_api(422, "E_COLLECTION_AULA_FUERA_INVALIDA",
             "Esa aula no es una de las agregadas fuera de la muestra; las seleccionadas cambian desde su fuente.")
  }
  plan <- current$plan
  plan$units <- units[-idx[[1]]]
  .cafm_guardar(sid, current, plan, list())
}

#' Al rehacer el plan desde la fuente, las aulas fuera de la muestra se quedan.
#' @keywords internal
.collection_reseed_con_fuera_de_muestra <- function(nuevo, current) {
  fuera <- Filter(.collection_es_fuera_de_muestra, (current$plan %||% list())$units %||% list())
  if (!length(fuera) || !is.list(nuevo$plan)) return(nuevo)
  en_uso <- .cafm_codigos_en_uso(nuevo$plan$units)
  ids <- vapply(nuevo$plan$units %||% list(), function(u) u$unit_id, character(1))
  # Un aula agregada nunca se descarta en silencio: su enlace y su QR ya pueden
  # estar repartidos. Si la selección nueva trae su mismo código, se avisa y no
  # se rehace hasta que alguien cambie o quite esa aula.
  choca <- vapply(fuera, function(u) {
    d <- if (is.list(u$dimensions)) u$dimensions else list()
    u$unit_id %in% ids || any(.cafm_clave(c(.cafm_txt(d$legacy_ref), .cafm_txt(d$classroom_id))) %in% en_uso)
  }, logical(1))
  if (any(choca)) {
    codigos <- vapply(fuera[choca], function(u) .cafm_txt(u$dimensions$legacy_ref), character(1))
    stop_api(409, "E_COLLECTION_AULA_FUERA_CHOCA",
             paste0("La selección nueva usa el código de ",
                    if (length(codigos) == 1L) "un aula agregada fuera de la muestra" else "aulas agregadas fuera de la muestra",
                    " (", paste(codigos, collapse = ", "), "). Cambia o quita esa aula antes de rehacer el plan."))
  }
  quedan <- fuera
  nuevo$plan$units <- c(nuevo$plan$units, quedan)
  nuevo$plan$input_fingerprint <- .collection_plan_input_fingerprint(nuevo$plan)
  if (is.list(nuevo$deployment)) {
    nuevo$deployment$plan_fingerprint <- nuevo$plan$input_fingerprint
    nuevo$deployment$coverage <- .collection_coverage(nuevo$plan, nuevo$deployment)
    if (nuevo$deployment$coverage$units_missing_access > 0L) nuevo$deployment$status <- "draft"
    nuevo$deployment$deployment_fingerprint <- NULL
    nuevo$deployment$deployment_fingerprint <- .collection_deployment_fingerprint(nuevo$deployment)
  }
  nuevo
}

mount_recopiladores_fuera_muestra <- function(pr) {
  pr |>
    plumber::pr_post("/api/recopiladores/aulas/fuera-de-muestra", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_aulas_fuera_muestra_agregar(
        session_header(req), aulas = body$aulas, expected_revision = body$expected_revision
      )
    })) |>
    plumber::pr_handle("DELETE", "/api/recopiladores/aulas/fuera-de-muestra", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_aulas_fuera_muestra_quitar(
        session_header(req), unit_id = body$unit_id, expected_revision = body$expected_revision
      )
    }))
}
