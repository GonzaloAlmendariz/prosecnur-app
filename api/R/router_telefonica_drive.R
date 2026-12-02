# router_telefonica_drive.R — Material de campo › Telefónica: "Generar y subir a Drive" (ADR 0155 §3, etapa 7). Crea el
# Sheets en la carpeta del estudio en Drive y lo siembra; con documento ya guardado, sólo siembra lo que falte.
#
#   POST /api/recopiladores/campaigns/telefonica/sheets/drive              {id}: el libro de barrido
#   POST /api/recopiladores/campaigns/telefonica/supervision/sheets/drive  {id, corte}: la base de supervisión del corte
#
# La lógica vive en collection_barrido_sheets.R, collection_telefonica_supervision.R y collection_drive.R. Fuera del
# modo público: plumber_app.R lo monta solo en la app local.

mount_telefonica_drive <- function(pr) {
  B <- "/api/recopiladores/campaigns/telefonica"
  pr |>
    plumber::pr_post(paste0(B, "/sheets/drive"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_sheets_generar(session_header(req), b[["id"]])
    })) |>
    plumber::pr_post(paste0(B, "/supervision/sheets/drive"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_supervision_sheets_generar(session_header(req), b[["id"]], b[["corte"]])
    }))
}
