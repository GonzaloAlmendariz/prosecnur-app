# collection_territorial_reemplazos.R: el registro de los reemplazos puntuales (ADR 0170).
#
# Un reemplazo puntual es la manzana nueva que se pide cuando una titular falla en campo y ya no alcanza con el
# reemplazo que trae la muestra. Antes solo salía un PDF: la app no recordaba la manzana, una segunda petición podía
# repetirla y Monitoreo la contaba fuera de la muestra. Ahora cada manzana entregada queda registrada con su titular,
# su motivo y su fecha, y se suma en lectura a los reemplazos del envío (`.mcamp_territorial_envio`), de donde leen la
# asignación, las hojas, el Excel y Monitoreo.
#
# La foto enviada y su huella no cambian: la selección aleatoria es la misma. Un reemplazo cuya titular ya no está en
# la muestra enviada (se reenvió otra) no se suma.
#
# Clave de sesión `material_territorial_reemplazos` (persistible):
#   list(schema, items = list(list(fase, id_manzana, titular_id_manzana, motivo, en, bloque)))

MATERIAL_TERRITORIAL_REEMPLAZOS_SCHEMA <- "material_territorial_reemplazos/v1"
.MTRP_MOTIVO_MAX <- 160L

# Lo guardado y limpio, con los que se quitaron: se conservan marcados para poder deshacer.
.mtrp_todos <- function(s) {
  x <- s[["material_territorial_reemplazos"]]
  if (!is.list(x) || !identical(as.character(x$schema %||% ""), MATERIAL_TERRITORIAL_REEMPLAZOS_SCHEMA)) return(list())
  Filter(function(i) {
    is.list(i) && is.list(i$bloque) && nzchar(.hojas_ruta_envio_chr(i$id_manzana)) &&
      nzchar(.hojas_ruta_envio_chr(i$titular_id_manzana))
  }, x$items %||% list())
}

# Los registrados de la fase pedida (NULL: de todas), sin los quitados.
.mtrp_items <- function(s, fase = NULL) {
  Filter(function(i) !isTRUE(unlist(i$quitado)) && (is.null(fase) || identical(.hojas_ruta_envio_chr(i$fase), fase)), .mtrp_todos(s))
}

.mtrp_ids <- function(filas, campo = "id_manzana") vapply(filas, function(b) .hojas_ruta_envio_chr(b[[campo]]), "")

# Los registrados que valen para una muestra: su titular está en ella y la manzana no.
.mtrp_vigentes <- function(s, fase, sample) {
  items <- .mtrp_items(s, fase)
  if (!length(items) || !is.list(sample)) return(list())
  titulares <- .mtrp_ids(.hojas_ruta_envio_rows(sample[["blocks"]]))
  ya <- c(titulares, .mtrp_ids(.hojas_ruta_envio_rows(sample[["replacement_blocks"]])))
  Filter(function(i) .hojas_ruta_envio_chr(i$titular_id_manzana) %in% titulares && !.hojas_ruta_envio_chr(i$id_manzana) %in% ya, items)
}

#' La muestra con los reemplazos puntuales registrados al final de sus reemplazos.
#' @keywords internal
material_territorial_con_puntuales <- function(s, fase, sample) {
  items <- .mtrp_vigentes(s, fase, sample)
  if (!length(items)) return(sample)
  sample[["replacement_blocks"]] <- c(.hojas_ruta_envio_rows(sample[["replacement_blocks"]]), lapply(items, `[[`, "bloque"))
  sample
}

# La muestra guardada de Hojas de ruta con los puntuales de la fase activa, para la ficha y la hoja de zona.
.mtrp_muestra_guardada <- function(sid, sample) {
  material_territorial_con_puntuales(session_get(sid), .hojas_ruta_active_run(sid)$phase, sample)
}

# El envío de Material con los puntuales sumados. `puntuales` lleva sus identificadores: Monitoreo los usa en la
# firma de su caché, porque la huella de la foto no cambia.
.mtrp_en_envio <- function(s, fase, envio) {
  if (is.null(envio) || !identical(envio$kind, "ump")) return(envio)
  items <- .mtrp_vigentes(s, fase, envio[["sample"]])
  if (!length(items)) return(envio)
  envio[["sample"]] <- material_territorial_con_puntuales(s, fase, envio[["sample"]])
  envio$n_reemplazos <- length(.hojas_ruta_envio_rows(envio[["sample"]][["replacement_blocks"]]))
  envio$puntuales <- .mtrp_ids(items)
  envio
}

#' Numera los reemplazos nuevos a continuación de los que su titular ya tiene, para que "R 5.2" no se repita.
#' @param nuevos data.frame de reemplazos recién elegidos.
#' @param previos data.frame de reemplazos que ya tiene la muestra, con los puntuales entregados.
#' @keywords internal
material_territorial_continuar_orden <- function(nuevos, previos) {
  if (!is.data.frame(nuevos) || !nrow(nuevos) || !is.data.frame(previos) || !nrow(previos) || !"titular_id_manzana" %in% names(previos)) return(nuevos)
  tiene <- table(as.character(previos$titular_id_manzana))
  suma <- as.integer(tiene[as.character(nuevos$titular_id_manzana)])
  suma[is.na(suma)] <- 0L
  nuevos$replacement_order <- suppressWarnings(as.integer(nuevos$replacement_order)) + suma
  nuevos$replacement_total <- suppressWarnings(as.integer(nuevos$replacement_total)) + suma
  nuevos$replacement_label <- .hojas_ruta_replacement_range_label(nuevos$rango_inicio, nuevos$rango_fin, nuevos$replacement_order,
                                                                  nuevos$replacement_total, nuevos$titular_id_manzana)
  nuevos
}

.mtrp_guardar <- function(sid, items) {
  session_set(sid, "material_territorial_reemplazos",
              if (length(items)) list(schema = MATERIAL_TERRITORIAL_REEMPLAZOS_SCHEMA, items = unname(items)) else NULL)
  .monitoreo_invalidate_dashboard_caches(sid)
}

#' Registra las manzanas que trajo un PDF de reemplazos puntuales.
#' @keywords internal
material_territorial_reemplazos_registrar <- function(sid, fase, bloques, motivo = "") {
  s <- session_get(sid)
  previos <- .mtrp_ids(.mtrp_items(s, fase))
  ahora <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  nuevos <- lapply(Filter(function(b) !.hojas_ruta_envio_chr(b[["id_manzana"]]) %in% previos, .hojas_ruta_envio_rows(bloques)), function(b) {
    list(fase = fase, id_manzana = .hojas_ruta_envio_chr(b[["id_manzana"]]), titular_id_manzana = .hojas_ruta_envio_chr(b[["titular_id_manzana"]]),
         motivo = substr(trimws(.hojas_ruta_envio_chr(motivo)), 1L, .MTRP_MOTIVO_MAX), en = ahora, bloque = b)
  })
  # Una manzana quitada que vuelve a salir se registra de nuevo, con su fecha y su motivo de ahora.
  otros <- Filter(function(i) !(identical(.hojas_ruta_envio_chr(i$fase), fase) && .hojas_ruta_envio_chr(i$id_manzana) %in% .mtrp_ids(nuevos)), .mtrp_todos(s))
  if (length(nuevos)) .mtrp_guardar(sid, c(otros, nuevos))
  length(nuevos)
}

#' Los reemplazos puntuales entregados en la fase de la campaña, con su titular y su motivo (lectura pura).
#' @keywords internal
collection_territorial_reemplazos_get <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  fase <- .mcamp_territorial_fase_of(hit$entry)
  envio <- .mcamp_territorial_envio(s, fase)
  por_id <- list()
  for (u in .mta_unidades(envio)) por_id[[u$unit_id]] <- u
  reemplazos <- lapply(.mtrp_items(s, fase), function(i) {
    u <- por_id[[i$id_manzana]]
    t <- por_id[[i$titular_id_manzana]]
    list(id_manzana = i$id_manzana, label = u$label %||% "", titular_id = i$titular_id_manzana, titular_label = t$label %||% "",
         distrito = .hojas_ruta_envio_chr(i$bloque[["distrito"]]), zona = .hojas_ruta_envio_chr(i$bloque[["zona"]]),
         manzana = .hojas_ruta_envio_chr(i$bloque[["manzana"]]), motivo = .hojas_ruta_envio_chr(i$motivo), en = .hojas_ruta_envio_chr(i$en),
         # Fuera de la muestra vigente: se reenvió otra y su titular ya no está.
         vigente = !is.null(u) && !is.null(t))
  })
  list(ok = TRUE, campaign_id = hit$entry$id, fase = fase, reemplazos = reemplazos)
}

#' Quita del registro un reemplazo puntual que no se usó, o lo devuelve. Devuelve la lista que queda.
#' @keywords internal
collection_territorial_reemplazos_quitar <- function(sid, campaign_id = NULL, id_manzana = NULL, restaurar = FALSE) {
  s <- session_get(sid)
  fase <- .mcamp_territorial_fase_of(.mta_campana(s, campaign_id)$entry)
  id <- .hojas_ruta_envio_chr(id_manzana)
  items <- .mtrp_todos(s)
  es <- vapply(items, function(i) identical(isTRUE(unlist(i$quitado)), isTRUE(restaurar)) && identical(.hojas_ruta_envio_chr(i$fase), fase) && identical(.hojas_ruta_envio_chr(i$id_manzana), id), TRUE)
  if (!any(es)) {
    stop_api(404, "E_COLLECTION_TERRITORIAL_REEMPLAZO", "Esa manzana no está entre los reemplazos puntuales entregados.", details = list(id_manzana = id))
  }
  items[es] <- lapply(items[es], function(i) { i$quitado <- if (isTRUE(restaurar)) NULL else TRUE; i })
  .mtrp_guardar(sid, items)
  collection_territorial_reemplazos_get(sid, campaign_id)
}

mount_territorial_reemplazos <- function(pr) {
  B <- "/api/recopiladores/campaigns/territorial/reemplazos"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_reemplazos_get(session_header(req), id)
    })) |>
    plumber::pr_post(paste0(B, "/quitar"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_territorial_reemplazos_quitar(session_header(req), b[["id"]], b[["id_manzana"]], isTRUE(unlist(b[["restaurar"]])))
    }))
}
