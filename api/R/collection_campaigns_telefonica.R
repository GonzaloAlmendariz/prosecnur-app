# collection_campaigns_telefonica.R — la campaña telefónica de Material (P10, etapa 4 del
# plan conjunto; aprobada por Gonzalo el 31 oct). Un tipo de campaña más, junto a aulas,
# territorial y correo: el barrido telefónico de un listado de casos.
#
# La base del cliente de cada ronda (nombres, teléfonos y demás columnas del listado) viaja en el `.pulso`, solo en
# `files/base_cliente/<campaign_id>/<ronda>.rds` con `sensitivity: personal_data` (ADR 0156,
# collection_telefonica_base_cliente.R); al libro de los operadores van, de esos datos, solo nombre y teléfonos. En
# el estado no hay datos personales: de cada ronda solo su número, estado, fecha y la metadata de su base (conteos,
# nombres de columna, archivo y huella). Aquí se guarda la configuración con que se arma la plantilla
# (collection_barrido_plantilla.R):
#   llave del caso, estratos declarados, teléfonos por caso, reemplazo, casos de muestra y
#   de backup (números), responsables, el catálogo de estados (código, etiqueta, clase y
#   definición opcional) y, desde el libro de la etapa 4 (ADR 0155 §4), los textos de la hoja
#   Información, "Teléfono de la encuesta" (apagada por defecto), el orden de las columnas y las
#   opciones de la hoja; desde la etapa 5, la asignación por cuota (variable de cuota, semilla, operadores por
#   cuota y carga; collection_barrido_reparto.R). Una configuración anterior sin esas claves se lee con sus
#   defectos.
# Monitoreo telefónico sigue leyendo el Sheets como hoy: la plantilla conserva los
# nombres de columna que lee (llave, estrato, Status, Responsable, Intentos, Fecha).

.MCAMP_TELEFONICA_ID <- "telefonica.principal"
MATERIAL_TELEFONICA_CONFIG_SCHEMA <- "material_telefonica_config/v1"

.mcamp_telefonica_entry <- function(reg) {
  stored <- Filter(function(e) identical(e$tipo, "telefonica"), reg$campaigns)
  if (length(stored)) list(entry = stored[[1]], persisted = TRUE) else NULL
}

# Todas: en acreditación hay una por público y ronda (collection_campaigns_acreditacion.R).
.mcamp_telefonica_entries <- function(reg) {
  lapply(Filter(function(e) identical(e$tipo, "telefonica"), reg$campaigns), function(e) list(entry = e, persisted = TRUE))
}

# La configuración cruda de una campaña. La primera que se configuró vive arriba (la forma de siempre, la
# que leen el Planner y los .pulso viejos); las demás, en `por_campana`.
.mtel_config_cruda <- function(x, campaign_id) {
  if (!is.list(x) || !identical(.mtf_txt(x$schema), MATERIAL_TELEFONICA_CONFIG_SCHEMA)) return(NULL)
  if (identical(.mtf_txt(x$campaign_id), campaign_id)) return(x)
  otra <- (x$por_campana %||% list())[[campaign_id]]
  if (is.list(otra)) otra else NULL
}

# La configuración guardada, normalizada al leer; sin clave, los valores por defecto.
.mtel_config <- function(s, campaign_id) {
  x <- .mtel_config_cruda(s$material_telefonica_config, campaign_id)
  base <- c(list(llave = "Código", estratos = list(), telefonos = 2L, reemplazo = FALSE, muestra = 0L, backup = 0L,
               responsables = list(), responsables_propios = FALSE, status = NULL, observacion = .MBP_OBSERVACION,
               sensibles = list(), revision = 0L), .mtel_libro_leer(NULL, list()))
  if (is.null(x)) return(.mtel_con_asignacion(s, .mtel_responsables_del_padron(s, base), NULL, campaign_id))
  entero <- function(v, defecto) { n <- suppressWarnings(as.integer(.mtf_txt(v))); if (is.na(n) || n < 0L) defecto else n }
  cfg <- list(llave = if (nzchar(.mtf_txt(x$llave))) .mtf_txt(x$llave) else "Código",
       estratos = as.list(.mbp_textos(x$estratos)), telefonos = entero(x$telefonos, 2L),
       reemplazo = isTRUE(x$reemplazo), muestra = entero(x$muestra, 0L), backup = entero(x$backup, 0L),
       responsables = as.list(.mbp_textos(x$responsables)),
       # Una configuración anterior al indicador: lista propia si la guardó con nombres, como se leía antes.
       responsables_propios = if (is.null(x$responsables_propios)) length(.mbp_textos(x$responsables)) > 0L
                              else isTRUE(x$responsables_propios),
       status = if (is.list(x$status) && length(x$status)) x$status else NULL,
       observacion = if (nzchar(.mtf_txt(x$observacion))) .mtf_txt(x$observacion) else .MBP_OBSERVACION,
       sensibles = as.list(intersect(.mbp_textos(x$sensibles), .mbp_textos(x$estratos))),
       revision = entero(x$revision, 0L)) |>
    c(.mtel_libro_leer(x, .mbp_textos(x$estratos))) |>
    (\(cfg) .mtel_responsables_del_padron(s, cfg))()
  .mtel_con_asignacion(s, cfg, x$asignacion, campaign_id)
}

# La asignación por cuota de la etapa 5 (collection_barrido_reparto.R), normalizada contra los estratos y los
# responsables efectivos (también los sembrados del padrón). Sin la clave, los defectos.
.mtel_con_asignacion <- function(s, cfg, guardada, campaign_id = NULL) {
  cfg$asignacion <- .mbr_asignacion_leer(guardada, cfg$estratos, cfg$responsables, .mbr_semilla_defecto(s, campaign_id))
  cfg
}

# Lo del libro de la etapa 4, normalizado al leer: textos de Información, "Teléfono de la encuesta"
# (sin la clave, apagada: en PDM quedó casi siempre vacía), el orden guardado y las opciones de la hoja.
.mtel_libro_leer <- function(x, estratos) {
  x <- if (is.list(x)) x else list()
  c(.mbl_informacion_leer(x),
    list(telefono_encuesta = isTRUE(x$telefono_encuesta),
         columnas_orden = as.list(.mbp_textos(x$columnas_orden)), columnas_excluidas = as.list(.mbp_textos(x$columnas_excluidas)),
         opciones = .mbl_opciones_leer(x$opciones, estratos)))
}

# Los parámetros del libro con la configuración de la campaña: lo usan la plantilla, la base, el Sheets y
# el PUT (que valida con ellos), así los tres productores arman el mismo libro.
.mtel_parametros <- function(cfg, estudio = "", filas = 2000L) {
  .mbp_parametros(estudio, cfg$llave, cfg$estratos, cfg$telefonos, cfg$reemplazo, cfg$responsables, cfg$status, filas,
                  cfg$observacion, cfg$sensibles, telefono_encuesta = cfg$telefono_encuesta,
                  columnas_orden = cfg$columnas_orden, columnas_excluidas = cfg$columnas_excluidas,
                  opciones = cfg$opciones, informacion = cfg[vapply(.MBL_INFO_CAMPOS, `[[`, "", "clave")])
}

# Sin lista propia, los responsables del padrón de Monitoreo (cola de coordinación, punto 4): se siembran,
# no se guardan; en cuanto el analista guarda su lista, manda la suya, aunque la deje vacía.
.mtel_responsables_del_padron <- function(s, cfg) {
  cfg$responsables_del_padron <- FALSE
  if (isTRUE(cfg$responsables_propios) || length(cfg$responsables)) return(cfg)
  p <- tryCatch(monitoreo_equipo_padron(s), error = function(e) NULL)
  if (!is.list(p) || !p$familia %in% c("telefonico", "acreditacion")) return(cfg)
  nombres <- .mbp_textos(lapply(Filter(function(x) isTRUE(x$activo), p$personas %||% list()), function(x) x$nombre))
  if (!length(nombres)) return(cfg)
  cfg$responsables <- as.list(nombres)
  cfg$responsables_del_padron <- TRUE
  cfg
}

.mcamp_telefonica_estado <- function(s, entry) {
  cfg <- .mtel_config(s, entry$id)
  list(muestra = cfg$muestra, backup = cfg$backup, casos = cfg$muestra + cfg$backup,
       llave = cfg$llave, configurada = cfg$revision > 0L)
}

.mcamp_telefonica_public <- function(s, hit) {
  e <- hit$entry
  list(id = e$id, tipo = "telefonica", name = e$name, created_at = e$created_at %||% NA_character_,
       archived = isTRUE(e$archived), persisted = TRUE, ref = list(store = "material_telefonica_config"),
       proposito = e$proposito %||% NULL, relacion = e$relacion %||% NULL, estado = .mcamp_telefonica_estado(s, e))
}

.mcamp_telefonica_tipo <- function(hit, s = NULL, reg = NULL) {
  # ADR 0125 §5: en acreditación, disponible mientras haya una ronda telefónica del Modelo sin su campaña.
  if (!is.null(s) && .macr_por_rondas(s)) {
    libres <- .macr_rondas_libres(s, reg, "telefonica")
    if (!length(libres)) {
      return(list(tipo = "telefonica", disponible = FALSE, motivo = "Cada ronda telefónica del Modelo ya tiene su campaña."))
    }
    return(list(tipo = "telefonica", disponible = TRUE,
                rondas_libres = lapply(libres, function(r) r[c("publico", "etiqueta", "ronda", "id", "viene_de")])))
  }
  if (is.null(hit)) return(list(tipo = "telefonica", disponible = TRUE))
  list(tipo = "telefonica", disponible = FALSE,
       motivo = if (isTRUE(hit$entry$archived)) "El proyecto ya tiene su campaña telefónica (archivada): reábrela."
                else "El proyecto ya tiene su campaña telefónica.")
}

.mcamp_telefonica_create <- function(sid, name, extras, expected_registry_revision, publico = NULL, ronda = NULL) {
  s <- session_get(sid)
  l <- .mcamp_list(s)
  .mcamp_assert_registry_revision(l$reg, expected_registry_revision)
  if (.macr_por_rondas(s)) return(.mtel_create_por_ronda(sid, s, l, name, extras, publico, ronda))
  if (!is.null(l$telefonica)) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_TELEFONICA_UNICA", "El proyecto ya tiene su campaña telefónica.",
             details = list(id = l$telefonica$entry$id, archived = isTRUE(l$telefonica$entry$archived)))
  }
  sobran <- names(Filter(Negate(is.null), extras))
  if (length(sobran)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID",
             sprintf("%s solo aplica a campañas de correo.", paste0("`", sobran, "`", collapse = ", ")))
  }
  name <- .cmail_campaign_text(name, "name", 1L, 80L)
  entry <- list(id = .MCAMP_TELEFONICA_ID, tipo = "telefonica", name = name, created_at = .collection_now_iso(),
                archived = FALSE, ref = list(store = "material_telefonica_config"))
  entry$proposito <- .mcamp_proposito(session_get(sid))  # ADR 0125 A4; NULL no deja la clave
  .mcamp_registry_commit(sid, l$reg, c(l$reg$campaigns, list(entry)))
  .mtel_tomar_barrido_de_monitoreo(sid, .MCAMP_TELEFONICA_ID)
  .mcamp_response(sid, .MCAMP_TELEFONICA_ID)
}

# Una telefónica de acreditación: la ronda del Modelo elegida (o la única libre), con su relación.
.mtel_create_por_ronda <- function(sid, s, l, name, extras, publico, ronda) {
  sobran <- names(Filter(Negate(is.null), extras))
  if (length(sobran)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_INVALID",
             sprintf("%s solo aplica a campañas de correo.", paste0("`", sobran, "`", collapse = ", ")))
  }
  libres <- .macr_rondas_libres(s, l$reg, "telefonica")
  p <- .mtf_txt(publico); n <- suppressWarnings(as.integer(.mtf_txt(ronda)))
  elegida <- if (nzchar(p) || !is.na(n)) {
    Find(function(r) identical(r$publico, p) && identical(r$ronda, n), libres)
  } else if (length(libres) == 1L) libres[[1]] else NULL
  if (is.null(elegida)) {
    stop_api(409, "E_COLLECTION_CAMPAIGN_TELEFONICA_SIN_RONDA",
             if (length(libres)) "Elige el público y la ronda del Modelo que abre esta campaña."
             else "Cada ronda telefónica ya tiene su campaña: suma una ronda en Canales por público.",
             details = list(publico = p, ronda = if (is.na(n)) NULL else n,
                            libres = lapply(libres, function(r) r[c("publico", "ronda")])))
  }
  name <- .cmail_campaign_text(name, "name", 1L, 80L)
  entry <- list(id = elegida$id, tipo = "telefonica", name = name, created_at = .collection_now_iso(), archived = FALSE,
                ref = list(store = "material_telefonica_config"), proposito = "acreditacion",
                relacion = list(publico = elegida$publico, ronda = elegida$ronda, viene_de = elegida$viene_de))
  .mcamp_registry_commit(sid, l$reg, c(l$reg$campaigns, list(entry)))
  .mtel_tomar_barrido_de_monitoreo(sid, elegida$id)
  .mcamp_response(sid, elegida$id)
}

# Pedido de Gonzalo (11-12): una campaña nueva en un estudio que ya trabaja su barrido en un Sheets conectado en
# Monitoreo toma ese documento en vez de partir vacía (collection_barrido_adoptar.R). La campaña ya quedó creada: un
# fallo al tomarlo no la deshace, deja la campaña sin barrido y el botón "Usar el Sheets que lee Monitoreo" lo repite
# con su mensaje.
.mtel_tomar_barrido_de_monitoreo <- function(sid, campaign_id) {
  tryCatch(collection_telefonica_barrido_adoptar(sid, campaign_id, silencioso = TRUE), error = function(e) NULL)
  invisible()
}

.mtel_campana <- function(s, campaign_id) {
  id <- .mtf_txt(campaign_id)
  hits <- .mcamp_telefonica_entries(.mcamp_registry(s))
  if (!nzchar(id)) id <- if (length(hits)) hits[[1]]$entry$id else .MCAMP_TELEFONICA_ID
  hit <- Find(function(h) identical(h$entry$id, id), hits)
  if (is.null(hit)) {
    stop_api(404, "E_COLLECTION_CAMPAIGN_NOT_FOUND", "La campaña no existe en este proyecto.", details = list(id = id))
  }
  hit
}

.mtel_publica <- function(cfg, campaign_id) {
  catalogo <- if (is.null(cfg$status)) .MBP_STATUS else cfg$status
  # Un catálogo guardado antes de la definición abre con ella vacía: el contrato trae siempre los cuatro campos.
  catalogo <- lapply(catalogo, function(st) { st$definicion <- .mbp_definicion(st$definicion); st })
  list(ok = TRUE, campaign_id = campaign_id, schema = MATERIAL_TELEFONICA_CONFIG_SCHEMA,
       llave = cfg$llave, estratos = cfg$estratos, telefonos = cfg$telefonos, reemplazo = cfg$reemplazo,
       muestra = cfg$muestra, backup = cfg$backup, responsables = cfg$responsables,
       responsables_del_padron = isTRUE(cfg$responsables_del_padron),
       responsables_propios = isTRUE(cfg$responsables_propios),
       status = catalogo, status_propio = !is.null(cfg$status), definiciones_estandar = .mbp_definiciones_estandar(),
       revision = cfg$revision,
       observacion = cfg$observacion, sensibles = cfg$sensibles, telefonos_max = .MBP_TELEFONOS_MAX,
       fecha_campo = cfg$fecha_campo, enlace_encuesta = cfg$enlace_encuesta, mas_informacion = cfg$mas_informacion,
       speech_whatsapp = cfg$speech_whatsapp, telefono_encuesta = isTRUE(cfg$telefono_encuesta),
       columnas = .mbl_columnas_efectivas(cfg), opciones = cfg$opciones, asignacion = cfg$asignacion,
       # Lo que Monitoreo telefónico lee del Sheets: no se cambia de nombre. Con reemplazo, la cola y los
       # no barridos separan muestra de backup por "Origen" (monitoreo_telefonico_cola.R).
       lee_monitoreo = c(list(cfg$llave, "Status", "Responsable", "Intentos", "Fecha"),
                         if (isTRUE(cfg$reemplazo)) list("Origen")))
}

#' Configuración de la campaña telefónica (lectura pura).
#' @keywords internal
#' `componente_id` es el mismo que acepta la base de barrido: con más de una selección telefónica en Cálculo, el
#' reparto se calcula sobre la de ese componente; sin él, la causa lo dice como lo diría la base.
collection_telefonica_config_get <- function(sid, campaign_id = NULL, componente_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtel_config(s, hit$entry$id)
  out <- .mtel_publica(cfg, hit$entry$id)
  out$barrido <- .mtel_barrido_estado(s, hit$entry$id)
  en_uso <- .mtrv_config(sid, s, hit$entry, cfg)
  # Cuántos casos de muestra tiene cada operador por cuota: del reparto en uso o, antes de empezar, de la semilla.
  out$reparto <- .mbb_reparto_publico(sid, s, en_uso, componente_id, hit$entry$id)
  out$reparto_en_uso <- list(desde = en_uso$reparto_desde %||% "", se_puede_volver = isTRUE(en_uso$reparto_volver))
  # ADR 0156: las rondas de la campaña; sin rondas declaradas, la ronda 1 en curso.
  rondas <- .mtbc_rondas(s, hit$entry$id)
  out$rondas <- .mtbc_rondas_publicas(rondas)
  out$ronda_actual <- .mtbc_ronda_actual(rondas)
  out
}

#' Guarda la configuración: se valida con las mismas reglas de la plantilla, de modo que
#' lo guardado siempre arma un libro.
#' @keywords internal
collection_telefonica_config_put <- function(sid, campaign_id = NULL, llave = NULL, estratos = NULL, telefonos = NULL,
                                             reemplazo = NULL, muestra = NULL, backup = NULL, responsables = NULL,
                                             status = NULL, expected_revision = NULL, observacion = NULL, sensibles = NULL,
                                             fecha_campo = NULL, enlace_encuesta = NULL, mas_informacion = NULL,
                                             speech_whatsapp = NULL, telefono_encuesta = NULL, columnas = NULL, opciones = NULL,
                                             asignacion = NULL, reparto_de_la_hoja = FALSE) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtel_config(s, hit$entry$id)
  if (!is.null(expected_revision) && length(expected_revision)) {
    esperada <- suppressWarnings(as.integer(unlist(expected_revision)[1]))
    if (is.na(esperada) || !identical(esperada, cfg$revision)) {
      stop_api(409, "E_COLLECTION_TELEFONICA_CONFIG_STALE", "La configuración cambió desde que se abrió la pantalla.",
               details = list(expected = if (is.na(esperada)) NULL else esperada, current = cfg$revision))
    }
  }
  casos <- function(v, actual, que) {
    if (is.null(v)) return(actual)
    n <- suppressWarnings(as.numeric(.mtf_txt(v)))
    if (is.na(n) || n < 0 || n != floor(n) || n > .MBP_FILAS_MAX) {
      stop_api(422, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", sprintf("Los casos de %s van de 0 a %d.", que, .MBP_FILAS_MAX))
    }
    as.integer(n)
  }
  pedida <- cfg
  # Lo sembrado del padrón no se guarda como si el analista lo hubiera tecleado: sigue al padrón.
  if (isTRUE(cfg$responsables_del_padron)) pedida$responsables <- list()
  resp <- .mtel_responsables_pedidos(cfg, responsables, pedida$responsables)
  pedida$responsables <- resp$lista; pedida$responsables_propios <- resp$propios
  if (!is.null(llave)) pedida$llave <- .mtf_txt(llave)
  if (!is.null(estratos)) pedida$estratos <- as.list(.mbp_textos(estratos))
  if (!is.null(telefonos)) pedida$telefonos <- suppressWarnings(as.integer(.mtf_txt(telefonos)))
  if (!is.null(reemplazo)) pedida$reemplazo <- isTRUE(as.logical(.mtf_txt(reemplazo)))
  pedida$muestra <- casos(muestra, cfg$muestra, "muestra"); pedida$backup <- casos(backup, cfg$backup, "backup")
  if (!is.null(status)) pedida$status <- if (length(status)) status else NULL
  if (!is.null(observacion)) pedida$observacion <- .mtf_txt(observacion)
  if (!is.null(sensibles)) pedida$sensibles <- as.list(.mbp_textos(sensibles))
  pedida <- .mtel_libro_pedido(pedida, list(fecha_campo = fecha_campo, enlace_encuesta = enlace_encuesta,
                                            mas_informacion = mas_informacion, speech_whatsapp = speech_whatsapp),
                               telefono_encuesta, columnas, opciones, antes = .mbl_columnas_efectivas(cfg))
  # Las reglas de la plantilla deciden: lo que no arma un libro no se guarda.
  p <- tryCatch(.mtel_parametros(pedida, "", max(1L, pedida$muestra + pedida$backup)),
                api_error = function(e) stop_api(422, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", conditionMessage(e),
                                                 details = e$details))
  asig <- .mtel_asignacion_pedida(cfg, pedida, p, asignacion,
                                  guardada = .mtrv_renombrar_asignacion(
                                    .mtel_config_cruda(s$material_telefonica_config, hit$entry$id)$asignacion,
                                    .mtrv_renombre(cfg$responsables, pedida$responsables)))
  guardado <- list(campaign_id = hit$entry$id, llave = p$llave,
                   estratos = as.list(p$estratos), telefonos = p$telefonos, reemplazo = p$reemplazo,
                   muestra = pedida$muestra, backup = pedida$backup, responsables = as.list(p$responsables),
                   responsables_propios = isTRUE(pedida$responsables_propios),
                   status = if (is.null(pedida$status)) NULL else p$status,
                   observacion = p$observacion, sensibles = as.list(p$sensibles),
                   fecha_campo = p$informacion$fecha_campo, enlace_encuesta = p$informacion$enlace_encuesta,
                   mas_informacion = p$informacion$mas_informacion, speech_whatsapp = p$informacion$speech_whatsapp,
                   telefono_encuesta = p$telefono_encuesta,
                   columnas_orden = if (length(p$columnas_orden)) as.list(p$columnas_orden),
                   columnas_excluidas = if (length(p$columnas_excluidas)) as.list(p$columnas_excluidas),
                   opciones = p$opciones, asignacion = asig,
                   revision = cfg$revision + 1L, updated_at = .collection_now_iso())
  # Las rondas (y la metadata de su base del cliente) no se editan aquí: se conservan tal cual (ADR 0156).
  rondas <- .mtel_config_cruda(s$material_telefonica_config, hit$entry$id)$rondas
  if (!is.null(rondas)) guardado$rondas <- rondas
  # Igual con la diferencia frente a la hoja que se decidió conservar (collection_telefonica_casos.R).
  guardado$hoja_conservada <- .mtel_config_cruda(s$material_telefonica_config, hit$entry$id)$hoja_conservada
  session_set(sid, "material_telefonica_config", .mtel_config_con(s$material_telefonica_config, hit$entry$id, guardado))
  .mtrv_aplicar(sid, s, hit$entry, desde_hoja = isTRUE(reparto_de_la_hoja))
  collection_telefonica_config_get(sid, hit$entry$id)
}

#' La plantilla del barrido armada con la configuración de la campaña.
#' @keywords internal
collection_telefonica_plantilla <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtel_config(s, hit$entry$id)
  filas <- cfg$muestra + cfg$backup
  collection_barrido_plantilla(sid, estudio = hit$entry$name, llave = cfg$llave, estratos = cfg$estratos,
                               telefonos = cfg$telefonos, reemplazo = cfg$reemplazo, responsables = cfg$responsables,
                               status = cfg$status, filas = if (filas > 0L) filas else 2000L,
                               observacion = cfg$observacion, sensibles = cfg$sensibles,
                               muestra = cfg$muestra, backup = cfg$backup, telefono_encuesta = cfg$telefono_encuesta,
                               columnas_orden = cfg$columnas_orden, columnas_excluidas = cfg$columnas_excluidas,
                               opciones = cfg$opciones, informacion = cfg[vapply(.MBL_INFO_CAMPOS, `[[`, "", "clave")])
}

# Escribe la configuración de una campaña sin pisar las demás: arriba si es la primera (o la de siempre),
# en `por_campana` si arriba ya hay otra.
.mtel_config_con <- function(x, campaign_id, guardado) {
  valida <- is.list(x) && identical(.mtf_txt(x$schema), MATERIAL_TELEFONICA_CONFIG_SCHEMA)
  por_campana <- if (valida) x$por_campana %||% list() else list()
  arriba <- if (valida) .mtf_txt(x$campaign_id) else ""
  if (!nzchar(arriba) || identical(arriba, campaign_id)) {
    return(c(list(schema = MATERIAL_TELEFONICA_CONFIG_SCHEMA), guardado, if (length(por_campana)) list(por_campana = por_campana)))
  }
  x$por_campana <- por_campana
  x$por_campana[[campaign_id]] <- c(list(schema = MATERIAL_TELEFONICA_CONFIG_SCHEMA), guardado)
  x
}

# La lista de responsables que pide el PUT y si es propia. La pantalla reenvía la
# lista que muestra: si es la misma que ya tenía (sembrada del padrón, propia o vacía sin padrón), no
# cambia de origen. Si es otra, es la lista propia del analista, también cuando la deja vacía.
.mtel_responsables_pedidos <- function(cfg, responsables, actual) {
  propios <- isTRUE(cfg$responsables_propios)
  if (!is.null(responsables) && !identical(.mbp_textos(responsables), .mbp_textos(cfg$responsables))) {
    actual <- as.list(.mbp_textos(responsables))
    propios <- TRUE
  }
  list(lista = as.list(actual), propios = propios)
}

# La asignación por cuota que deja el PUT: sin `asignacion`, la guardada tal cual, o ninguna (así la semilla por
# defecto sigue a la selección de Cálculo); se normaliza al leer. Con ella, se valida entera contra los estratos y
# los responsables efectivos que deja el mismo PUT (los del padrón mientras el analista no guarde los suyos) y se
# reemplaza.
.mtel_asignacion_pedida <- function(cfg, pedida, p, asignacion, guardada = NULL) {
  if (is.null(asignacion)) return(guardada)
  responsables <- if (!isTRUE(pedida$responsables_propios) && isTRUE(cfg$responsables_del_padron)) cfg$responsables
                  else p$responsables
  r <- .mbr_asignacion_pedida(asignacion, p$estratos, responsables, cfg$asignacion$semilla)
  if (length(r$problemas)) {
    stop_api(422, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", r$problemas[[1]], details = list(problemas = as.list(r$problemas)))
  }
  r$asignacion
}

# Lo del libro que pide el PUT sobre la configuración en curso. Los textos se recortan (su tope lo revisa
# .mbp_parametros); "Teléfono de la encuesta" y las opciones van encendidas o apagadas. `columnas` trae los
# mismos nombres que la lista efectiva: la que deja el resto del mismo PUT (estratos, teléfonos, reemplazo,
# "Teléfono de la encuesta") o la que tenía la pantalla al abrir (`antes`). En el segundo caso lo que el
# mismo PUT agrega o quita se acomoda al leer, como cualquier cambio posterior: se guarda el orden.
.mtel_libro_pedido <- function(pedida, textos, telefono_encuesta, columnas, opciones, antes = list()) {
  invalida <- function(problemas) {
    stop_api(422, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", problemas[[1]], details = list(problemas = as.list(problemas)))
  }
  for (k in names(textos)) if (!is.null(textos[[k]])) pedida[[k]] <- .mbl_texto_info(textos[[k]])
  if (!is.null(telefono_encuesta)) {
    if (!is.logical(telefono_encuesta) || length(telefono_encuesta) != 1L || is.na(telefono_encuesta)) {
      invalida(sprintf("\"%s\" va encendida o apagada", .MBL_TELEFONO_ENCUESTA))
    }
    pedida$telefono_encuesta <- telefono_encuesta
  }
  estratos <- .mbp_textos(pedida$estratos)
  op <- .mbl_opciones_pedidas(opciones, .mbl_opciones_leer(pedida$opciones, estratos), estratos)
  if (length(op$problemas)) invalida(op$problemas)
  pedida$opciones <- op$opciones
  if (!is.null(columnas)) {
    col <- .mbl_columnas_pedidas(columnas, .mbl_columnas_efectivas(pedida))
    if (length(col$problemas) && length(antes)) {
      previa <- .mbl_columnas_pedidas(columnas, antes)
      if (!length(previa$problemas)) col <- previa
    }
    if (length(col$problemas)) invalida(col$problemas)
    pedida$columnas_orden <- as.list(col$orden)
    pedida$columnas_excluidas <- as.list(col$excluidas)
  }
  pedida
}
