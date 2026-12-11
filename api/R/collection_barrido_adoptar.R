# collection_barrido_adoptar.R — Telefónica: la campaña toma el Sheets de barrido que Monitoreo ya lee.
#
# Un estudio que ya trabajaba su barrido en un Sheets (conectado a mano en Monitoreo con papel `barrido`) no tiene que
# empezar Material de cero ni crear otro documento: al crear la campaña telefónica, o con "Usar el Sheets que lee
# Monitoreo", Material guarda ese documento y su pestaña como el barrido de la campaña. Es solo lectura: la app no
# siembra pestañas en ese documento, porque es del cliente (ver el freno en collection_barrido_sheets.R y en la base
# de supervisión "dentro" del libro). Seguimiento arma sus cortes con lo que Monitoreo lee de ahí.
#
# Se cruza por identificador (id del documento y nombre de la pestaña), nunca por rótulo. Con barridos conectados en
# más de un documento no se elige ninguno: el estudio tiene un solo documento de barrido y adivinar cuál sería
# inventar.

# Las pestañas de barrido conectadas a mano en Monitoreo (no las virtuales que vienen de Material), por documento.
.mba_barridos_de_monitoreo <- function(s) {
  fuentes <- monitoreo_normalize_sources((s %||% list())$monitoreo_sources %||% list())
  out <- list()
  for (f in fuentes) {
    if (!identical(.monitoreo_scalar(f$kind, ""), "google_sheets")) next
    if (!identical(.monitoreo_scalar(f$role, ""), "barrido")) next
    if (!isTRUE(f$enabled)) next
    b <- .monitoreo_sheet_binding(f)
    if (!nzchar(b$spreadsheet_id) || !nzchar(b$sheet_name)) next
    out[[length(out) + 1L]] <- list(spreadsheet_id = b$spreadsheet_id, sheet_name = b$sheet_name,
                                    label = .monitoreo_scalar(f$label, ""))
  }
  out
}

#' Qué Sheets de Monitoreo puede tomar una campaña telefónica, o por qué no.
#'
#' @return `{disponible, motivo, spreadsheet_id, pestana, url}`. `motivo` es `NULL` cuando está disponible; si no,
#'   uno de `sin_barrido`, `varios_documentos`, `otro_documento` (Material ya tiene otro) o `sin_pestana_libre`.
#' @keywords internal
.mba_candidato <- function(s, campaign_id) {
  no <- function(motivo) list(disponible = FALSE, motivo = motivo, spreadsheet_id = NULL, pestana = NULL, url = NULL)
  barridos <- .mba_barridos_de_monitoreo(s)
  if (!length(barridos)) return(no("sin_barrido"))
  docs <- unique(vapply(barridos, `[[`, "", "spreadsheet_id"))
  if (length(docs) > 1L) return(no("varios_documentos"))
  m <- s$material_telefonica_sheets %||% list()
  propio <- .mtf_txt(m$spreadsheet_id)
  if (nzchar(propio) && !identical(propio, docs[[1]])) return(no("otro_documento"))
  # Una pestaña por campaña: la que ya tomó otra campaña no se repite.
  tomadas <- unlist(lapply(names(m$pestanas %||% list()), function(k) if (!identical(k, campaign_id)) .mtf_txt(m$pestanas[[k]])))
  libres <- setdiff(vapply(barridos, `[[`, "", "sheet_name"), tomadas)
  if (!length(libres)) return(no("sin_pestana_libre"))
  list(disponible = TRUE, motivo = NULL, spreadsheet_id = docs[[1]], pestana = libres[[1]], url = .mfm_url(docs[[1]]))
}

#' ¿El barrido del estudio es un Sheets del cliente que la app solo lee?
#' @keywords internal
.mba_es_del_cliente <- function(s) {
  isTRUE(((s %||% list())$material_telefonica_sheets %||% list())$del_cliente)
}

#' Toma para la campaña el Sheets de barrido que Monitoreo ya lee. No escribe en Google: solo guarda el id del
#' documento y la pestaña. Con `silencioso`, si no hay qué tomar devuelve `NULL` en vez de fallar (al crear la
#' campaña, que no debe caerse por esto).
#' @keywords internal
collection_telefonica_barrido_adoptar <- function(sid, campaign_id = NULL, silencioso = FALSE) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  id_campana <- hit$entry$id
  m <- s$material_telefonica_sheets %||% list()
  ya <- .mtf_txt((m$pestanas %||% list())[[id_campana]])
  if (nzchar(ya)) {
    if (silencioso) return(NULL)
    stop_api(409, "E_COLLECTION_BARRIDO_YA_TIENE_DOCUMENTO",
             sprintf("La campaña ya tiene su barrido en la pestaña \"%s\".", ya), details = list(pestana = ya))
  }
  c_ <- .mba_candidato(s, id_campana)
  if (!isTRUE(c_$disponible)) {
    if (silencioso) return(NULL)
    mensaje <- switch(c_$motivo,
      sin_barrido = "Monitoreo no tiene un barrido de Google Sheets conectado: conéctalo en Insumos › Fuentes o construye el barrido aquí.",
      varios_documentos = "Monitoreo lee barridos en más de un Sheets. El estudio tiene un solo documento de barrido: deja conectado el que corresponde.",
      otro_documento = "El estudio ya tiene otro documento de barrido en Material.",
      sin_pestana_libre = "Cada pestaña de barrido que lee Monitoreo ya es de otra campaña.")
    stop_api(409, "E_COLLECTION_BARRIDO_SIN_DOCUMENTO_DE_MONITOREO", mensaje, details = list(motivo = c_$motivo))
  }
  pestanas <- m$pestanas %||% list()
  pestanas[[id_campana]] <- c_$pestana
  # El documento sigue siendo del cliente aunque Material ya lo tuviera guardado por otra campaña tomada así.
  m[c("campaign_id", "spreadsheet_id", "pestanas", "actualizado_en", "del_cliente")] <- list(
    m$campaign_id %||% id_campana, c_$spreadsheet_id, pestanas, .collection_now_iso(),
    if (nzchar(.mtf_txt(m$spreadsheet_id))) isTRUE(m$del_cliente) else TRUE)
  session_set(sid, "material_telefonica_sheets", m)
  list(ok = TRUE, campaign_id = id_campana, spreadsheet_id = c_$spreadsheet_id, pestana = c_$pestana, url = c_$url,
       del_cliente = isTRUE(m$del_cliente))
}

#' Deja de usar el Sheets del cliente como barrido de la campaña. No toca Google ni la fuente de Monitoreo: la campaña
#' vuelve a no tener barrido y se puede construir uno propio.
#' @keywords internal
collection_telefonica_barrido_soltar <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  m <- s$material_telefonica_sheets %||% list()
  if (!isTRUE(m$del_cliente)) {
    stop_api(409, "E_COLLECTION_BARRIDO_NO_ES_DEL_CLIENTE",
             "El barrido de esta campaña lo construyó la app: no hay un Sheets tomado que soltar.")
  }
  m$pestanas[[hit$entry$id]] <- NULL
  if (!length(m$pestanas)) m <- list()  # sin campañas que lo usen, el estudio no tiene documento de barrido
  session_set(sid, "material_telefonica_sheets", m)
  list(ok = TRUE, campaign_id = hit$entry$id)
}

# El freno de escritura: el Sheets del cliente no recibe pestañas de la app.
.mba_frenar_escritura <- function(s, que) {
  if (!.mba_es_del_cliente(s)) return(invisible())
  stop_api(409, "E_COLLECTION_BARRIDO_SHEETS_DEL_CLIENTE",
           sprintf("El barrido es el Sheets que ya lee Monitoreo y la app no escribe en él. %s", que),
           details = list(spreadsheet_id = .mtf_txt(s$material_telefonica_sheets$spreadsheet_id)))
}
