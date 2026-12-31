# collection_campaigns_territorial.R — campaña `territorial` de Material de campo
# (ADR 0118 §1 y §3, F1; ADR 0108 §1 fuente `ump_territorial_v1`).
#
# La campaña territorial lee la FOTO que Hojas de ruta envió
# (`hojas_ruta_runs[[fase]]$envio`, hojas_ruta_envio.R), nunca la muestra viva ni
# la fase activa: la fase queda fijada en `ref$fase` al crearla. Si la muestra
# viva de esa fase ya no tiene la huella de la foto, la lista sale `stale`.
#
# `.MCAMP_TERRITORIAL_HABILITADA` quedó en TRUE en F2 (el frontend ya pinta la
# campaña). En FALSE el tipo vuelve a no disponible y crear responde como antes;
# se lee por función para que los tests puedan forzar los dos lados.

.MCAMP_TERRITORIAL_HABILITADA <- TRUE
.MCAMP_TERRITORIAL_ID <- "territorial.principal"
.MCAMP_TERRITORIAL_SIN_ENVIO <- "Primero envía la muestra desde Hojas de ruta"
.MCAMP_TERRITORIAL_SOURCE <- "ump_territorial_v1"
.MCAMP_TERRITORIAL_UNIT_TYPE <- "territorial_ump"
.MCAMP_TERRITORIAL_UNIT_TYPE_ZONA <- "territorial_zona"  # envío por cuotas (ADR 0125 §2)

.mcamp_territorial_habilitada <- function() isTRUE(.MCAMP_TERRITORIAL_HABILITADA)

# Foto normalizada del envío de una fase; NULL si no hay.
.mcamp_territorial_envio <- function(s, fase) .mtrp_en_envio(s, fase, .mcamp_territorial_envio_foto(s, fase))

# La foto tal como la envió Hojas de ruta, sin los reemplazos puntuales entregados después (ADR 0170): solo para
# compararla con la muestra viva.
.mcamp_territorial_envio_foto <- function(s, fase) {
  runs <- s$hojas_ruta_runs
  if (!is.list(runs) || !is.character(fase) || length(fase) != 1L || !fase %in% names(runs)) return(NULL)
  run <- runs[[fase]]
  if (!is.list(run)) return(NULL)
  .hojas_ruta_envio_normalize(run[["envio"]])
}

# Fases con envío (para el motivo del tipo).
.mcamp_territorial_fases_con_envio <- function(s) {
  runs <- s$hojas_ruta_runs
  if (!is.list(runs)) return(character(0))
  Filter(function(f) !is.null(.mcamp_territorial_envio(s, f)), names(runs))
}

# Huella de la muestra viva de la fase frente a la de la foto.
.mcamp_territorial_stale <- function(s, fase, envio) {
  run <- s$hojas_ruta_runs[[fase]]
  if (identical(envio$kind, "cuotas")) {
    # En cuotas la huella es de las zonas que hoy saldrían de la configuración (hojas_ruta_envio_cuotas.R).
    vigente <- .hojas_ruta_cuotas_fingerprint(.hojas_ruta_zonas_vigentes(if (is.list(run)) run$config else list()))
    return(is.na(vigente) || !identical(vigente, envio$sample_fingerprint))
  }
  sample <- if (is.list(run)) .hojas_ruta_list_get(run$workspace_outputs, "sample") else NULL
  vigente <- .hojas_ruta_sample_fingerprint(sample)
  is.na(vigente) || !identical(vigente, envio$sample_fingerprint)
}

# La entrada territorial del registro (no se proyecta: sólo existe si se creó).
.mcamp_territorial_entry <- function(reg) {
  stored <- Filter(function(e) identical(e$tipo, "territorial"), reg$campaigns)
  if (length(stored)) list(entry = stored[[1]], persisted = TRUE) else NULL
}

.mcamp_territorial_fase_of <- function(entry) {
  fase <- entry$ref$fase
  if (is.character(fase) && length(fase) == 1L && fase %in% c("pilot", "field")) fase else "field"
}

.mcamp_territorial_estado <- function(s, entry) {
  fase <- .mcamp_territorial_fase_of(entry)
  envio <- .mcamp_territorial_envio(s, fase)
  if (is.null(envio)) {
    return(list(titulares = 0L, reemplazos = 0L, stale = TRUE, enviado_at = NA_character_))
  }
  stale <- .mcamp_territorial_stale(s, fase, envio)
  if (identical(envio$kind, "cuotas")) {
    return(list(kind = "cuotas", titulares = 0L, reemplazos = 0L, zonas = as.integer(envio$n_zonas),
                entrevistas = as.integer(envio$n_entrevistas), stale = stale, enviado_at = envio$enviado_at))
  }
  list(kind = "ump", titulares = as.integer(envio$n_titulares), reemplazos = as.integer(envio$n_reemplazos),
       stale = stale, enviado_at = envio$enviado_at)
}

.mcamp_territorial_public <- function(s, hit) {
  e <- hit$entry
  list(id = e$id, tipo = "territorial", name = e$name, created_at = e$created_at %||% NA_character_,
       archived = isTRUE(e$archived), persisted = TRUE,
       ref = list(store = "hojas_ruta_envio", fase = .mcamp_territorial_fase_of(e)),
       estado = .mcamp_territorial_estado(s, e))
}

.mcamp_territorial_tipo <- function(s, territorial_hit) {
  con_envio <- length(.mcamp_territorial_fases_con_envio(s)) > 0L
  if (!.mcamp_territorial_habilitada()) {
    return(list(tipo = "territorial", disponible = FALSE,
                motivo = if (con_envio) .MCAMP_TERRITORIAL_MOTIVO else .MCAMP_TERRITORIAL_SIN_ENVIO))
  }
  if (!is.null(territorial_hit)) {
    return(list(tipo = "territorial", disponible = FALSE,
                motivo = if (isTRUE(territorial_hit$entry$archived)) "El proyecto ya tiene su campaña territorial (archivada): reábrela."
                         else "El proyecto ya tiene su campaña territorial."))
  }
  if (!con_envio) return(list(tipo = "territorial", disponible = FALSE, motivo = .MCAMP_TERRITORIAL_SIN_ENVIO))
  list(tipo = "territorial", disponible = TRUE)
}

.mcamp_territorial_fase_arg <- function(s, fase) {
  if (is.null(fase) || !length(fase)) {
    return(.hojas_ruta_etapa(s)$fase)  # la corrida que se mira en Hojas (ADR 0123 §6, hojas_ruta_etapa.R)
  }
  value <- .hojas_ruta_phase_normalize(fase, default = "")
  if (!nzchar(value)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID", "fase es «pilot» o «field».")
  }
  value
}

# Crea `territorial.principal` (una por proyecto) con la fase fijada.
.mcamp_territorial_create <- function(sid, name, fase, extras, expected_registry_revision) {
  s <- session_get(sid)
  l <- .mcamp_list(s)
  .mcamp_assert_registry_revision(l$reg, expected_registry_revision)
  if (!is.null(l$territorial)) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_TERRITORIAL_UNICA",
             "El proyecto ya tiene su campaña territorial.",
             details = list(id = l$territorial$entry$id, archived = isTRUE(l$territorial$entry$archived)))
  }
  sobran <- names(Filter(Negate(is.null), extras))
  if (length(sobran)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID",
             sprintf("%s solo aplica a campañas de correo.", paste0("`", sobran, "`", collapse = ", ")))
  }
  fase <- .mcamp_territorial_fase_arg(s, fase)
  if (is.null(.mcamp_territorial_envio(s, fase))) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_TERRITORIAL_SIN_ENVIO", .MCAMP_TERRITORIAL_SIN_ENVIO,
             details = list(fase = fase))
  }
  name <- .cmail_campaign_text(name, "name", 1L, 80L)
  entry <- list(id = .MCAMP_TERRITORIAL_ID, tipo = "territorial", name = name, created_at = .collection_now_iso(),
                archived = FALSE, ref = list(store = "hojas_ruta_envio", fase = fase))
  .mcamp_registry_commit(sid, l$reg, c(l$reg$campaigns, list(entry)))
  .mcamp_response(sid, .MCAMP_TERRITORIAL_ID)
}

.mcamp_territorial_unidad <- function(block, role) {
  chr <- function(x) { v <- .hojas_ruta_envio_chr(x); if (nzchar(v)) v else NA_character_ }
  titular_id <- if (identical(role, "reemplazo")) chr(block[["titular_id_manzana"]]) else NA_character_
  list(
    unit_id = .hojas_ruta_envio_chr(block[["id_manzana"]]),
    unit_type = .MCAMP_TERRITORIAL_UNIT_TYPE,
    label = .hojas_ruta_operational_code(block, role),
    role = role,
    titular_id = titular_id,
    distrito = chr(block[["distrito"]]),
    ubigeo = chr(block[["ubigeo"]]),
    zona = chr(block[["zona"]]),
    manzana = chr(block[["manzana"]]),
    rango_inicio = .hojas_ruta_envio_int(block[["rango_inicio"]]),
    rango_fin = .hojas_ruta_envio_int(block[["rango_fin"]]),
    viviendas = .hojas_ruta_envio_int(block[["viviendas"]])
  )
}

# Cuota de una hoja por sexo y por edad, la misma que imprime la ficha (hojas_ruta_ficha_modelo), con sus rótulos
# ("18 a 29", "60 a más"). NULL si el motor no la puede calcular: la maqueta deja la tabla en esqueleto, sin inventar
# cifras. Se pide de a una UMP (collection_territorial_cuota_hoja): para las 200 de una muestra cuesta ~3 s y la lista
# de unidades se lee al abrir la campaña.
.mcamp_territorial_cuota_de_hoja <- function(block, cfg) {
  m <- tryCatch(.hojas_ruta_reference_quota_marginals(block, cfg), error = function(e) NULL)
  if (is.null(m) || !length(m$defs)) return(NULL)
  rotulos <- vapply(m$defs, function(d) {
    lab <- .hojas_ruta_envio_chr(d$label)
    lab <- sub("^([0-9]+)-([0-9]+)$", "\\1 a \\2", lab)
    sub("^([0-9]+)\\+$", "\\1 a más", lab)
  }, character(1))
  list(hombres = as.integer(m$hombre_total), mujeres = as.integer(m$mujer_total), total = as.integer(m$entrevistas),
       edad = lapply(seq_along(rotulos), function(i) list(rango = rotulos[[i]], n = as.integer(m$age_totals[[i]]))))
}

#' Unidades de la campaña territorial (`ump_territorial_v1`, ADR 0118 §3).
#'
#' Proyección pura de la foto enviada en la fase de la campaña: no escribe ni
#' marca el proyecto. Sin foto (p. ej. `field/from-pilot` recreó el run de campo)
#' responde 409, no una lista vacía.
#' @keywords internal
collection_territorial_unidades <- function(sid, campaign_id) {
  id <- .mcamp_id_arg(campaign_id)
  s <- session_get(sid)
  l <- .mcamp_list(s)
  hit <- if (startsWith(id, "territorial.")) l$territorial else NULL
  if (is.null(hit) || !identical(hit$entry$id, id)) {
    stop_api(404, "E_COLLECTION_CAMPAIGN_NOT_FOUND", "La campaña no existe en este proyecto.",
             details = list(id = id))
  }
  fase <- .mcamp_territorial_fase_of(hit$entry)
  envio <- .mcamp_territorial_envio(s, fase)
  if (is.null(envio)) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_SIN_FUENTE",
             "La muestra enviada desde Hojas de ruta ya no está: vuelve a enviarla.",
             details = list(id = id, fase = fase))
  }
  stale <- .mcamp_territorial_stale(s, fase, envio)
  if (identical(envio$kind, "cuotas")) {
    # ADR 0147 §7: sólo con el lector canónico (collection_territorial_cuotas.R).
    lectura <- collection_territorial_cuotas_lectura(envio)
    canon <- lectura$canon
    return(list(ok = TRUE, campaign_id = id, fase = fase, kind = "cuotas", source = .MCAMP_TERRITORIAL_SOURCE,
                unit_type = if (length(lectura$fichas)) .MCAMP_TERRITORIAL_UNIT_TYPE_FICHA else .MCAMP_TERRITORIAL_UNIT_TYPE_ZONA,
                units = lectura$asignables,
                unidades_cuota = lectura$unidades_cuota,
                declarado = isTRUE(canon$declarado), dimensiones = canon$dimensiones, filtro_edad = canon$filtro_edad,
                sedes = canon$sedes, n_fichas = length(lectura$fichas), avisos = canon$avisos,
                centros_poblados = collection_territorial_centros_poblados(lectura),
                muestra_rural = collection_territorial_muestra_rural(s),  # ADR 0158 §8
                n_titulares = 0L, n_reemplazos = 0L,
                n_zonas = as.integer(envio$n_zonas), n_entrevistas = as.integer(envio$n_entrevistas),
                enviado_at = envio$enviado_at, sample_fingerprint = envio$sample_fingerprint, stale = stale))
  }
  units <- c(
    lapply(.hojas_ruta_envio_rows(envio[["sample"]]$blocks), .mcamp_territorial_unidad, role = "titular"),
    lapply(.hojas_ruta_envio_rows(envio[["sample"]]$replacement_blocks), .mcamp_territorial_unidad, role = "reemplazo")
  )
  units <- .mtco_en_unidades(s, id, units)
  list(ok = TRUE, campaign_id = id, fase = fase, kind = "ump", source = .MCAMP_TERRITORIAL_SOURCE,
       unit_type = .MCAMP_TERRITORIAL_UNIT_TYPE, units = units,
       n_titulares = as.integer(envio$n_titulares), n_reemplazos = as.integer(envio$n_reemplazos),
       muestra_rural = collection_territorial_muestra_rural(s),  # ADR 0158 §8
       enviado_at = envio$enviado_at, sample_fingerprint = envio$sample_fingerprint,
       stale = stale)
}

#' Cuota de la hoja de una UMP de la campaña (QA de la demo de Lima, 17/11/2026: la sección B de la maqueta salía
#' vacía). Lectura pura sobre la foto enviada; `cuota` es NULL si la UMP no está en la foto o el motor no la calcula.
#' @keywords internal
collection_territorial_cuota_hoja <- function(sid, campaign_id, unit_id) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  envio <- .mcamp_territorial_envio(s, .mcamp_territorial_fase_of(hit$entry))
  id <- .hojas_ruta_envio_chr(unit_id)
  bloques <- if (is.null(envio)) list() else c(.hojas_ruta_envio_rows(envio[["sample"]]$blocks),
                                              .hojas_ruta_envio_rows(envio[["sample"]]$replacement_blocks))
  block <- Find(function(b) identical(.hojas_ruta_envio_chr(b[["id_manzana"]]), id), bloques)
  cuota <- if (is.null(block) || !nzchar(id)) NULL else .mcamp_territorial_cuota_de_hoja(block, envio[["sample"]]$config %||% list())
  list(ok = TRUE, campaign_id = hit$entry$id, unit_id = id, cuota = cuota)
}
