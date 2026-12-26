# router_telefonica_supervision.R — Material de campo › Telefónica › Supervisión: los cortes fechados y la base del
# supervisor de cada corte (ADR 0155 §2, etapa 6). La lógica vive en collection_telefonica_supervision.R.
#
#   GET  /api/recopiladores/campaigns/telefonica/supervision?id=             cortes con estado, libro y enlaces
#   PUT  /api/recopiladores/campaigns/telefonica/supervision                 {id, expected_revision, cortes?, libro?,
#                                                                              formulario?, encuesta?}
#   GET  /api/recopiladores/campaigns/telefonica/supervision/casos?id=&corte= los casos que Monitoreo eligió, con motivo
#   POST /api/recopiladores/campaigns/telefonica/supervision/seleccion       {id, corte, llaves, supervisar}: qué
#                                                                              sospechosos entran en la base
#   POST /api/recopiladores/campaigns/telefonica/supervision/excel           {id, corte}: el Excel de la base (entregable)
#   POST /api/recopiladores/campaigns/telefonica/supervision/sheets          {id, corte, enlace?}: la pestaña en Sheets
#
# Las columnas elegidas se leen y guardan con /api/recopiladores/campaigns/supervision/columnas?id=<id telefónica>.
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_telefonica_supervision <- function(pr) {
  B <- "/api/recopiladores/campaigns/telefonica/supervision"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_telefonica_supervision_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_supervision_put(session_header(req), campaign_id = b[["id"]], expected_revision = b[["expected_revision"]],
                                            cortes = b[["cortes"]], libro = b[["libro"]], formulario = b[["formulario"]],
                                            encuesta = b[["encuesta"]])
    })) |>
    plumber::pr_get(paste0(B, "/casos"), wrap_endpoint(function(req, res, id = NULL, corte = NULL, ...) {
      collection_telefonica_supervision_casos(session_header(req), id, corte)
    })) |>
    plumber::pr_post(paste0(B, "/seleccion"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_supervision_elegir(session_header(req), b[["id"]], b[["corte"]], b[["llaves"]], b[["supervisar"]])
    })) |>
    plumber::pr_post(paste0(B, "/excel"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_supervision_excel(session_header(req), b[["id"]], b[["corte"]])
    })) |>
    plumber::pr_post(paste0(B, "/sheets"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_supervision_sheets(session_header(req), b[["id"]], b[["corte"]], b[["enlace"]])
    }))
}
