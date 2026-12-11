# monitoreo_fuente_desde_material.R — Monitoreo toma el barrido de Material (ADR 0155 §3, etapa 7).
#
# Material guarda qué Sheets es el libro de barrido y qué pestaña es de cada campaña telefónica
# (`s$material_telefonica_sheets`, collection_barrido_sheets.R). Si Monitoreo no tiene una fuente Google Sheets con
# rol `barrido` conectada a mano, lee esas pestañas como fuentes virtuales de solo lectura: el analista no tiene que
# volver a pegar el enlace que Material ya creó.
#
# Se cruza por identificador (id del documento y nombre de la pestaña), nunca por rótulo:
#   - una fuente manual con rol barrido que apunta al mismo documento y pestaña queda tal cual y se marca
#     `origen: "material"`;
#   - una fuente manual con rol barrido que apunta a otro documento (u otra pestaña) gana, lleva el aviso
#     "Distinto al barrido de Material" y no se agrega ninguna virtual: con dos barridos se contaría dos veces;
#   - sin fuente manual de barrido, se agrega una virtual por pestaña de Material.
# Nada de esto escribe en `monitoreo_sources`: nunca se borra ni se migra una conexión manual.
#
# La virtual lleva el mismo id que tendría la fuente si se conectara a mano (el que deriva
# monitoreo_normalize_sources del documento y la pestaña). Así, si el sync la guarda con su fecha de lectura o el
# analista la conecta después a mano, es la misma fuente y sus filas no se duplican.

.MFM_AVISO_DISTINTO <- "Distinto al barrido de Material"

.mfm_clave <- function(spreadsheet_id, sheet_name) paste(spreadsheet_id, sheet_name, sep = "\r")

.mfm_url <- function(id) sprintf("https://docs.google.com/spreadsheets/d/%s/edit", id)

# Las pestañas de barrido que Material construyó: una por campaña, todas en el documento del estudio.
.mfm_barridos_de_material <- function(s) {
  b <- (s %||% list())$material_telefonica_sheets %||% list()
  id <- .monitoreo_extract_spreadsheet_id(.monitoreo_scalar(b$spreadsheet_id, ""))
  pestanas <- b$pestanas %||% list()
  if (!nzchar(id) || !is.list(pestanas) || !length(pestanas)) return(list())
  out <- list()
  for (campana in names(pestanas)) {
    hoja <- .monitoreo_scalar(pestanas[[campana]], "")
    if (nzchar(campana) && nzchar(hoja)) {
      out[[length(out) + 1L]] <- list(campaign_id = campana, spreadsheet_id = id, sheet_name = hoja,
                                      actualizado_en = .monitoreo_scalar(b$actualizado_en, ""))
    }
  }
  out
}

.mfm_fuente_virtual <- function(b, publico = "") {
  src <- monitoreo_normalize_sources(list(list(
    kind = "google_sheets", role = "barrido", integration_mode = "connected_read", enabled = TRUE,
    label = if (identical(b$sheet_name, .MBP_HOJA)) "Libro de barrido" else sprintf("Libro de barrido (%s)", b$sheet_name),
    sheet_binding = list(spreadsheet_id = b$spreadsheet_id, sheet_name = b$sheet_name),
    # Fecha estable: con "ahora" la llave de la caché del estado cambiaría en cada lectura.
    created_at = b$actualizado_en
  )))[[1]]
  out <- c(src, list(origen = "material", solo_lectura = TRUE, campaign_id = b$campaign_id, url = .mfm_url(b$spreadsheet_id)))
  # En multiactor la campaña es de un público: la pestaña es SU barrido. Se agrega después de normalizar para que el
  # id siga siendo el del documento y la pestaña. Sin público (estudio telefónico) no se inventa uno.
  if (nzchar(publico)) out$dimensions <- utils::modifyList(out$dimensions %||% list(), list(actor = publico))
  out
}

# El público de cada campaña telefónica de Material (`relacion$publico`), por id de campaña.
.mfm_publico_de_campana <- function(s) {
  campanas <- ((s %||% list())$material_campaigns %||% list())$campaigns %||% list()
  out <- list()
  for (c in campanas) {
    if (!is.list(c)) next
    id <- .monitoreo_scalar(c$id, "")
    publico <- .monitoreo_scalar((c$relacion %||% list())$publico, "")
    if (nzchar(id) && nzchar(publico)) out[[id]] <- publico
  }
  out
}

#' Resuelve qué barrido lee Monitoreo, fuente por fuente y campaña por campaña.
#'
#' @param s la sesión.
#' @param fuentes las fuentes guardadas, ya normalizadas.
#' @return `{fuentes, por_campana}`: las fuentes efectivas (las guardadas, marcadas, más las virtuales) y, por
#'   campaña de Material, `"material"` (la lee, virtual o conectada a mano al mismo documento), `"otro_documento"`
#'   (gana una conexión manual distinta) u `"otro_papel"` (esa pestaña ya está conectada con otro rol).
#' @keywords internal
monitoreo_fuente_material_resolver <- function(s, fuentes = monitoreo_normalize_sources((s %||% list())$monitoreo_sources %||% list())) {
  barridos <- .mfm_barridos_de_material(s)
  if (!length(barridos)) return(list(fuentes = fuentes, por_campana = list()))
  de_material <- vapply(barridos, function(b) .mfm_clave(b$spreadsheet_id, b$sheet_name), "")
  clave_de <- function(f) .mfm_clave(.monitoreo_scalar(f$sheet_binding$spreadsheet_id, ""), .monitoreo_scalar(f$sheet_binding$sheet_name, ""))
  es_hoja <- vapply(fuentes, function(f) identical(.monitoreo_scalar(f$kind, ""), "google_sheets"), logical(1))
  es_barrido <- es_hoja & vapply(fuentes, function(f) identical(.monitoreo_scalar(f$role, ""), "barrido"), logical(1))
  claves <- vapply(fuentes, clave_de, "")
  distintas <- which(es_barrido & !claves %in% de_material)
  for (i in which(es_barrido & claves %in% de_material)) {
    b <- barridos[[match(claves[[i]], de_material)]]
    fuentes[[i]][c("origen", "campaign_id", "url")] <- list("material", b$campaign_id, .mfm_url(b$spreadsheet_id))
  }
  # Qué campañas de Material reemplaza cada barrido manual distinto. En multiactor el barrido es de un público: el
  # que se hizo a mano en Drive para Egresados no reemplaza el de Docentes que armó Material. Uno sin público, o una
  # campaña cuyo público no se conoce, reemplaza como antes (estudio telefónico: un solo barrido).
  publico_de <- .mfm_publico_de_campana(s)
  reemplaza <- function(i, b) {
    actor <- .monitoreo_actor_key(.monitoreo_scalar((fuentes[[i]]$dimensions %||% list())$actor, ""))
    publico <- .monitoreo_actor_key(publico_de[[b$campaign_id]] %||% "")
    !nzchar(actor) || !nzchar(publico) || identical(actor, publico)
  }
  desplazadas <- character(0)
  for (i in distintas) {
    suyas <- Filter(function(b) reemplaza(i, b), barridos)
    desplazadas <- c(desplazadas, vapply(suyas, function(b) b$campaign_id, ""))
    if (!length(suyas)) {
      fuentes[[i]]$origen <- "manual"
      next
    }
    fuentes[[i]][c("origen", "aviso_material", "barrido_material")] <- list(
      "manual", .MFM_AVISO_DISTINTO,
      lapply(suyas, function(b) list(campaign_id = b$campaign_id, url = .mfm_url(b$spreadsheet_id), pestana = b$sheet_name)))
  }
  ids <- vapply(fuentes, function(f) .monitoreo_scalar(f$id, ""), "")
  por_campana <- list()
  virtuales <- list()
  for (b in barridos) {
    k <- .mfm_clave(b$spreadsheet_id, b$sheet_name)
    estado <- if (k %in% claves[es_barrido]) {
      "material"
    } else if (b$campaign_id %in% desplazadas) {
      "otro_documento"
    } else {
      v <- .mfm_fuente_virtual(b, .monitoreo_scalar(publico_de[[b$campaign_id]], ""))
      # La misma pestaña conectada con otro rol (universo, por ejemplo) ya tiene ese id: no se lee dos veces.
      if (v$id %in% ids || k %in% claves[es_hoja]) {
        "otro_papel"
      } else {
        virtuales[[length(virtuales) + 1L]] <- v
        ids <- c(ids, v$id)
        "material"
      }
    }
    por_campana[[b$campaign_id]] <- estado
  }
  list(fuentes = c(fuentes, virtuales), por_campana = por_campana)
}

#' Las fuentes que Monitoreo lista y lee: las guardadas más el barrido de Material cuando no hay conexión manual.
#'
#' Es lo que usan el estado (`sources` de la respuesta) y los dos sincronizadores; las demás lecturas de
#' `monitoreo_sources` siguen viendo sólo lo guardado.
#' @keywords internal
monitoreo_fuentes_con_material <- function(s) {
  fuentes <- monitoreo_fuente_material_resolver(s)$fuentes
  # + el universo desde la base del cliente (monitoreo_universo_desde_material.R).
  universo <- tryCatch(monitoreo_universo_material_fuente(s, fuentes), error = function(e) NULL)
  if (is.null(universo)) fuentes else c(fuentes, list(universo))
}
