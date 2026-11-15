# router_monitoreo_territorial_dimensiones.R — el mapeo dimensión de cuota -> columna de la base (ADR 0147 §8).
#
#   GET  /api/monitoreo/territorial/dimensiones?fase=field
#     { ok, schema, fase, declarado, dimensiones: [{clave, etiqueta, tipo, niveles, fuente, columna,
#       columna_resuelta, estado, etiqueta_pregunta}], especiales: [...], filtro_edad, mapeo, columnas }
#   POST /api/monitoreo/territorial/dimensiones
#     { fase?, mapeo: { <clave>: <columna> | "" } }  ->  el mismo payload del GET
#
# El servicio vive en monitoreo_territorial_dimensiones.R; aquí sólo sesión, cuerpo y llamada. En modo público
# no se monta nada nuevo: la lista blanca de forbid_mutations.R no lo incluye.

mount_monitoreo_territorial_dimensiones <- function(pr) {
  pr |>
    plumber::pr_get("/api/monitoreo/territorial/dimensiones", wrap_endpoint(function(req, res, fase = "", ...) {
      sid <- .monitoreo_session(req, res)
      monitoreo_territorial_dimensiones_get(sid, if (nzchar(fase)) fase else NULL)
    })) |>
    plumber::pr_post("/api/monitoreo/territorial/dimensiones", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      monitoreo_territorial_dimensiones_guardar(sid, .monitoreo_parse_body(req))
    }))
}
