# collection_telefonica_reparto_vigente.R — el reparto en uso de la campaña telefónica: qué operador tiene cada caso.
#
# Antes de empezar, el reparto sale entero de la semilla (collection_barrido_reparto.R). Desde que se descarga la base
# de barrido, o desde que Monitoreo lee la hoja de llamadas con su Responsable, hay un reparto en uso y cada cambio
# parte de él:
#   - Al leer, cada caso conserva a su operador. Solo se asignan los casos nuevos y los de quien ya no está, a quien le
#     falten más casos según su carga.
#   - Al cambiar operadores o cargas, en las cuotas que cambian se mueve lo que falta para igualar la carga. Un caso con
#     llamadas nunca deja a un operador que sigue en la campaña.
#   - Otra semilla vuelve a repartir al azar los casos sin llamadas.
# El cambio se puede ver antes de guardarlo (`previa`) y deshacer mientras no se descargue la base (`volver`).
#
# Estado: `material_telefonica_reparto`, por campaña: ronda, ids, responsable (alineados), desde, descargado_at y
# anterior (asignación, operadores y reparto de antes del último cambio).

.MTRV_LISTA_MAX <- 2000L

# ---- Motor puro -----------------------------------------------------------------------------------------

# Cuántos casos de la cuota le tocan a cada operador si ninguno puede bajar de los que ya tiene fijos. A igual resto,
# el caso extra se queda con quien hoy tiene más: es el que menos casos mueve.
.mtrv_metas <- function(n, decimos, fijos, actuales) {
  metas <- fijos
  libres <- seq_along(decimos)
  repeat {
    resto <- n - sum(fijos[-libres])
    if (!length(libres)) return(metas)
    prueba <- .mbr_cantidades(resto, decimos[libres], -actuales[libres])
    pasados <- prueba < fijos[libres]
    if (!any(pasados)) { metas[libres] <- prueba; return(as.integer(metas)) }
    metas[libres[pasados]] <- fijos[libres[pasados]]
    libres <- libres[!pasados]
  }
}

#' El reparto a partir del que está en uso (función pura).
#'
#' @param casos data.frame id, cuota.
#' @param operadores_por_cuota,carga,semilla los de `.mbr_repartir`.
#' @param vigente data.frame id, responsable del reparto en uso.
#' @param activos operadores de la campaña: los casos de otra persona quedan libres.
#' @param llamados ids de los casos con llamadas.
#' @param cambiadas cuotas cuyos operadores cambiaron: sus casos sin llamadas dejan a quien ya no la atiende.
#' @param igualar cuotas donde además se iguala la carga entre sus operadores.
#' @param barajar TRUE vuelve a repartir todos los casos sin llamadas.
#' @return lo mismo que `.mbr_repartir`.
#' @keywords internal
.mtrv_repartir <- function(casos, operadores_por_cuota, carga, semilla, vigente, activos, llamados = character(0),
                           cambiadas = character(0), igualar = character(0), barajar = FALSE) {
  ids <- as.character(casos$id); cuota <- as.character(casos$cuota)
  resp <- as.character(vigente$responsable)[match(ids, as.character(vigente$id))]
  resp[!resp %in% activos] <- NA_character_
  con_llamadas <- ids %in% llamados & !is.na(resp)
  valores <- sort(unique(cuota), method = "radix")
  valores <- c(setdiff(valores, .MBR_SIN_DATO), intersect(valores, .MBR_SIN_DATO))
  cantidades <- list(); sin_operadores <- character(0)
  for (q in valores) {
    filas <- which(cuota == q)
    filas <- filas[order(ids[filas], method = "radix")]
    ops <- .mbp_textos(operadores_por_cuota[[q]])
    if (barajar) resp[filas[!con_llamadas[filas]]] <- NA_character_
    if (q %in% cambiadas) resp[filas[!con_llamadas[filas] & !resp[filas] %in% ops]] <- NA_character_
    # El azar de la cuota: qué casos se sueltan y a quién va cada uno de los libres.
    filas <- filas[.cm_general_con_semilla(.cm_general_semilla_estrato(semilla, q), sample.int(length(filas)))]
    if (length(ops)) {
      cuenta <- function(f) vapply(ops, function(o) sum(resp[f] %in% o), integer(1))
      actuales <- cuenta(filas)
      fijos <- if (q %in% igualar) cuenta(filas[con_llamadas[filas]]) else actuales
      decimos <- vapply(ops, function(o) {
        d <- if (is.null(carga[[o]])) NA_integer_ else .mbr_decimos(carga[[o]])
        if (is.na(d)) .MBR_CARGA_DECIMOS[["defecto"]] else d
      }, integer(1))
      metas <- .mtrv_metas(sum(is.na(resp[filas])) + sum(actuales), decimos, fijos, actuales)
      for (i in which(actuales > metas)) {
        suyos <- filas[resp[filas] %in% ops[[i]] & !con_llamadas[filas]]
        resp[utils::tail(suyos, actuales[[i]] - metas[[i]])] <- NA_character_
      }
      resp[filas[is.na(resp[filas])]] <- rep(ops, pmax(0L, metas - actuales))
    } else if (anyNA(resp[filas])) {
      sin_operadores <- c(sin_operadores, q)
    }
    tienen <- c(ops, setdiff(activos, ops)[setdiff(activos, ops) %in% resp[filas]])
    if (length(tienen)) cantidades[[q]] <- stats::setNames(vapply(tienen, function(o) sum(resp[filas] %in% o), integer(1)), tienen)
  }
  list(cuotas = data.frame(valor = valores, casos = vapply(valores, function(q) sum(cuota == q), integer(1)),
                           stringsAsFactors = FALSE, row.names = NULL),
       cantidades = cantidades, ids = ids, responsable = resp,
       sin_operadores = sin_operadores, sin_asignar = sum(is.na(resp)))
}

# Qué cuotas cambian entre dos asignaciones y en cuáles hay que igualar: donde entra alguien o cambia una carga. Donde
# solo sale alguien, los demás conservan los suyos y reciben los que deja.
.mtrv_cambios <- function(antes, despues, cuotas) {
  ops <- function(cfg, q) .mbp_textos(.mbr_operadores_efectivos(cfg$asignacion, cfg$responsables)[[q]])
  carga <- function(cfg, o) .mbr_decimos(cfg$asignacion$carga[[o]] %||% 1)
  otra_variable <- !identical(antes$asignacion$variable_cuota, despues$asignacion$variable_cuota)
  cambia <- vapply(cuotas, function(q) otra_variable || !setequal(ops(antes, q), ops(despues, q)), NA)
  iguala <- vapply(cuotas, function(q) {
    a <- ops(antes, q); b <- ops(despues, q)
    siguen <- intersect(a, b)
    otra_variable || length(setdiff(b, a)) > 0L || any(vapply(siguen, function(o) !identical(carga(antes, o), carga(despues, o)), NA))
  }, NA)
  list(cambiadas = cuotas[cambia | iguala], igualar = cuotas[iguala],
       barajar = !identical(antes$asignacion$semilla, despues$asignacion$semilla))
}

# Un cambio de nombre: la misma lista con un solo nombre distinto, en su sitio. NULL si es otra cosa.
.mtrv_renombre <- function(antes, despues) {
  a <- .mbp_textos(antes); b <- .mbp_textos(despues)
  if (length(a) != length(b)) return(NULL)
  k <- which(a != b)
  if (length(k) == 1L && !b[[k]] %in% a) list(de = a[[k]], a = b[[k]]) else NULL
}

# La asignación guardada con el nombre nuevo: conserva sus cuotas y su carga.
.mtrv_renombrar_asignacion <- function(x, ren) {
  if (is.null(ren) || !is.list(x)) return(x)
  x$operadores_por_cuota <- lapply(x$operadores_por_cuota, function(ops) {
    ops <- .mbp_textos(ops); ops[ops == ren$de] <- ren$a; as.list(ops)
  })
  names(x$carga)[names(x$carga) == ren$de] <- ren$a
  x
}

# ---- Estado ---------------------------------------------------------------------------------------------

.mtrv_ronda <- function(s, id) as.integer(.mtbc_ronda_actual(.mtbc_rondas(s, id)))

.mtrv_guardado <- function(s, id) {
  x <- s$material_telefonica_reparto
  if (is.list(x) && is.list(x[[id]])) x[[id]] else NULL
}

.mtrv_guardar <- function(sid, id, x) {
  todos <- session_get(sid)$material_telefonica_reparto
  if (!is.list(todos)) todos <- list()
  todos[[id]] <- x
  session_set(sid, "material_telefonica_reparto", todos)
}

.mtrv_tabla <- function(ids, responsable) {
  data.frame(id = as.character(unlist(ids)), responsable = as.character(unlist(responsable)), stringsAsFactors = FALSE)
}

# La hoja de llamadas de la última lectura de Monitoreo, con los nombres de Material y las llamadas de cada caso.
.mtrv_hoja <- function(s, entry, cfg) {
  publico <- .mtf_txt((entry$relacion %||% list())$publico)
  h <- tryCatch(.mtca_hoja(.mtca_datos_de_monitoreo(s), publico, cfg), error = function(e) NULL)
  if (is.null(h) || !nrow(h)) return(NULL)
  propios <- .mbp_textos(cfg$responsables)
  igual <- match(.monitoreo_text_key(h$responsable), .monitoreo_text_key(propios))
  h$responsable[!is.na(igual)] <- propios[igual[!is.na(igual)]]
  h
}

# Lo que la hoja y Material reparten igual: los casos cuyo Responsable atiende su cuota en Material. Los demás son la
# diferencia que ya avisa collection_telefonica_casos.R: hasta tomar el reparto de la hoja, los reparte Material.
.mtrv_hoja_en_material <- function(sid, s, entry, cfg, hoja) {
  casos <- tryCatch(.mtrv_casos(sid, s, entry$id, cfg), api_error = function(e) NULL)
  if (is.null(casos)) return(NULL)
  ops <- .mbr_operadores_efectivos(cfg$asignacion, cfg$responsables)
  cuota <- casos$cuota[match(hoja$id, casos$id)]
  atiende <- !is.na(cuota) & mapply(function(q, o) !is.na(q) && o %in% .mbp_textos(ops[[q]]), cuota, hoja$responsable, USE.NAMES = FALSE)
  hoja[atiende, c("id", "responsable"), drop = FALSE]
}

# La configuración con el reparto en uso, si lo hay. Con `desde_hoja`, el de la hoja entero aunque haya uno guardado.
.mtrv_config <- function(sid, s, entry, cfg = .mtel_config(s, entry$id), desde_hoja = FALSE) {
  hoja <- .mtrv_hoja(s, entry, cfg)
  g <- .mtrv_guardado(s, entry$id)
  cfg$numeracion <- .mten_numeracion(s, entry, cfg)
  cfg$llamadas <- if (is.null(hoja)) NULL else hoja[hoja$llamado, , drop = FALSE]
  if (!desde_hoja && !is.null(g)) {
    if (identical(as.integer(g$ronda), .mtrv_ronda(s, entry$id))) {
      cfg$reparto_vigente <- .mtrv_tabla(g$ids, g$responsable)
      cfg$reparto_desde <- .mtf_txt(g$desde)
      cfg$reparto_volver <- !is.null(g$anterior)
    }
    return(cfg)
  }
  if (!is.null(hoja)) {
    cfg$reparto_vigente <- if (desde_hoja) hoja[c("id", "responsable")] else .mtrv_hoja_en_material(sid, s, entry, cfg, hoja)
    if (is.null(cfg$reparto_vigente)) return(cfg)
    cfg$reparto_desde <- .mtf_txt(s$monitoreo_snapshot$synced_at)
    cfg$reparto_volver <- FALSE
  }
  cfg
}

# Los casos de muestra con su cuota, vengan de la base del cliente o de la selección.
.mtrv_casos <- function(sid, s, id, cfg) {
  fuente <- .mtbc_fuente(s, id)
  if (!is.null(fuente)) return(.mtbc_muestra_con_cuota(fuente, cfg))
  sel <- .mbb_corrida(s)
  .mbb_muestra_con_cuota(sel, cfg$asignacion$variable_cuota, if (nzchar(cfg$asignacion$variable_cuota)) .mbb_marco(sid, sel))
}

# El reparto que deja un cambio de configuración: `antes` lleva el reparto en uso, `despues` la asignación nueva.
# `hoy` es el que se ve ahora (`.mbb_repartir` con `antes`): también los casos que la hoja no trae parten de ahí.
.mtrv_siguiente <- function(casos, antes, despues, hoy = NULL) {
  if (!is.null(hoy)) antes$reparto_vigente <- .mtrv_tabla(hoy$ids, hoy$responsable)
  k <- .mtrv_cambios(antes, despues, unique(casos$cuota))
  a <- despues$asignacion
  .mtrv_repartir(casos, .mbr_operadores_efectivos(a, despues$responsables), a$carga, a$semilla, antes$reparto_vigente,
                 .mbp_textos(despues$responsables), antes$llamadas$id, k$cambiadas, k$igualar, k$barajar)
}

# Después de guardar la configuración: si hay un reparto en uso y cambian operadores, cargas o semilla, guarda el que
# resulta y el anterior para poder volver. Sin reparto en uso, o si los casos no se pueden leer, no hace nada.
.mtrv_aplicar <- function(sid, s_antes, entry, desde_hoja = FALSE) {
  id <- entry$id
  antes <- .mtrv_config(sid, s_antes, entry, desde_hoja = desde_hoja)
  if (is.null(antes$reparto_vigente)) return(invisible())
  s <- session_get(sid)
  despues <- .mtel_config(s, id)
  if (!desde_hoja && identical(antes$asignacion, despues$asignacion) &&
      identical(.mbp_textos(antes$responsables), .mbp_textos(despues$responsables))) return(invisible())
  ren <- .mtrv_renombre(antes$responsables, despues$responsables)
  if (!is.null(ren)) {
    antes$reparto_vigente$responsable[antes$reparto_vigente$responsable %in% ren$de] <- ren$a
    antes$responsables <- despues$responsables
    antes$asignacion <- .mbr_asignacion_leer(.mtrv_renombrar_asignacion(antes$asignacion, ren), antes$estratos,
                                             antes$responsables, antes$asignacion$semilla)
  }
  nuevo <- tryCatch({
    despues$reparto_vigente <- antes$reparto_vigente
    casos <- .mtrv_casos(sid, s, id, despues)
    hoy <- if (!desde_hoja) .mbb_repartir(.mtrv_casos(sid, s_antes, id, antes), antes)
    if (desde_hoja) .mbb_repartir(casos, despues) else .mtrv_siguiente(casos, antes, despues, hoy)
  }, api_error = function(e) NULL)
  if (is.null(nuevo)) return(invisible())
  previo <- .mtrv_guardado(s_antes, id)
  previo$anterior <- NULL # se puede volver un paso
  guardada <- .mtel_config_cruda(s_antes$material_telefonica_config, id)
  .mtrv_guardar(sid, id, list(ronda = .mtrv_ronda(s, id), ids = nuevo$ids, responsable = nuevo$responsable,
                              desde = .collection_now_iso(),
                              anterior = list(asignacion = guardada$asignacion, responsables = guardada$responsables,
                                              responsables_propios = isTRUE(guardada$responsables_propios),
                                              guardado = previo)))
  invisible()
}

# La base de barrido descargada fija el reparto en uso y cierra la vuelta al anterior.
.mtrv_descargado <- function(sid, id, reparto) {
  s <- session_get(sid)
  .mtrv_guardar(sid, id, list(ronda = .mtrv_ronda(s, id), ids = reparto$ids, responsable = reparto$responsable,
                              desde = .collection_now_iso(), descargado_at = .collection_now_iso()))
}

# ---- Endpoints ------------------------------------------------------------------------------------------

#' Qué casos cambiarían de operador con otra asignación u otra lista de operadores (lectura pura).
#' @keywords internal
collection_telefonica_reparto_previa <- function(sid, campaign_id = NULL, asignacion = NULL, responsables = NULL) {
  s <- session_get(sid)
  entry <- .mtel_campana(s, campaign_id)$entry
  antes <- .mtrv_config(sid, s, entry)
  if (is.null(antes$reparto_vigente)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SIN_REPARTO", "La campaña todavía no tiene un reparto en uso.")
  }
  despues <- antes
  if (!is.null(responsables)) despues$responsables <- as.list(.mbp_textos(responsables))
  cruda <- .mtel_config_cruda(s$material_telefonica_config, entry$id)$asignacion
  if (!is.null(asignacion)) {
    r <- .mbr_asignacion_pedida(asignacion, despues$estratos, despues$responsables, antes$asignacion$semilla)
    if (length(r$problemas)) {
      stop_api(422, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", r$problemas[[1]], details = list(problemas = as.list(r$problemas)))
    }
    cruda <- r$asignacion
  }
  despues$asignacion <- .mbr_asignacion_leer(cruda, despues$estratos, despues$responsables, antes$asignacion$semilla)
  con_cuota <- .mtrv_casos(sid, s, entry$id, antes)
  hoy <- .mbb_repartir(con_cuota, antes)
  misma <- identical(antes$asignacion$variable_cuota, despues$asignacion$variable_cuota)
  nuevos <- if (misma) con_cuota else .mtrv_casos(sid, s, entry$id, despues)
  r <- .mtrv_siguiente(nuevos, antes, despues, hoy)
  actual <- hoy$responsable[match(r$ids, hoy$ids)]
  cambia <- !mapply(identical, actual, r$responsable, USE.NAMES = FALSE)
  llamada <- match(r$ids, antes$llamadas$id)
  quienes <- unique(c(.mbp_textos(antes$responsables), .mbp_textos(despues$responsables)))
  # Casos con llamadas que siguen con quien ya no atiende su cuota.
  ops <- .mbr_operadores_efectivos(despues$asignacion, despues$responsables)
  k <- .mtrv_cambios(antes, despues, unique(nuevos$cuota))
  fuera <- nuevos$cuota %in% k$cambiadas & !is.na(r$responsable) & !is.na(llamada) &
    !mapply(function(o, q) o %in% .mbp_textos(ops[[q]]), r$responsable, nuevos$cuota, USE.NAMES = FALSE)
  txt <- function(x) ifelse(is.na(x), "", as.character(x))
  i <- utils::head(which(cambia), .MTRV_LISTA_MAX)
  list(ok = TRUE, total = length(r$ids), cambian = as.integer(sum(cambia)),
       con_llamadas = as.integer(sum(cambia & !is.na(llamada))), conservan_fuera = as.integer(sum(fuera)),
       sin_asignar = as.integer(sum(is.na(r$responsable))),
       por_operador = lapply(quienes, function(o) {
         list(operador = o, sigue = o %in% .mbp_textos(despues$responsables), actuales = sum(actual %in% o),
              entrega = sum(actual %in% o & cambia), recibe = sum(r$responsable %in% o & cambia), nuevos = sum(r$responsable %in% o))
       }),
       casos = lapply(i, function(j) {
         list(caso = r$ids[[j]], cuota = nuevos$cuota[[j]], de = txt(actual[[j]]), a = txt(r$responsable[[j]]),
              intentos = if (is.na(llamada[[j]])) 0L else antes$llamadas$intentos[[llamada[[j]]]],
              status = if (is.na(llamada[[j]])) "" else antes$llamadas$status[[llamada[[j]]]])
       }))
}

#' Vuelve al reparto de antes del último cambio, mientras no se haya descargado la base.
#' @keywords internal
collection_telefonica_reparto_volver <- function(sid, campaign_id = NULL, expected_revision = NULL) {
  s <- session_get(sid)
  id <- .mtel_campana(s, campaign_id)$entry$id
  g <- .mtrv_guardado(s, id)
  if (is.null(g$anterior)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SIN_REPARTO", "No hay un reparto anterior: la base de barrido ya se descargó con el actual.")
  }
  guardada <- .mtel_config_cruda(s$material_telefonica_config, id)
  revision <- .mtel_config(s, id)$revision
  esperada <- suppressWarnings(as.integer(.mtf_txt(expected_revision)))
  if (!is.na(esperada) && !identical(esperada, revision)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_CONFIG_STALE", "La configuración cambió desde que se abrió la pantalla.",
             details = list(expected = esperada, current = revision))
  }
  a <- g$anterior
  guardada["asignacion"] <- list(a$asignacion)
  guardada["responsables"] <- list(a$responsables)
  guardada$responsables_propios <- isTRUE(a$responsables_propios)
  guardada$revision <- revision + 1L
  guardada$updated_at <- .collection_now_iso()
  guardada$schema <- NULL; guardada$por_campana <- NULL
  session_set(sid, "material_telefonica_config", .mtel_config_con(s$material_telefonica_config, id, guardada))
  .mtrv_guardar(sid, id, a$guardado)
  collection_telefonica_config_get(sid, id)
}

mount_collection_telefonica_reparto <- function(pr) {
  pr |>
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/reparto/previa", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_telefonica_reparto_previa(session_header(req), body[["id"]], body[["asignacion"]], body[["responsables"]])
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/reparto/volver", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_telefonica_reparto_volver(session_header(req), body[["id"]], body[["expected_revision"]])
    }))
}
