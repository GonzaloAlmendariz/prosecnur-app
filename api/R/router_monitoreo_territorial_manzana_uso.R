# router_monitoreo_territorial_manzana_uso.R — coordinación declara la manzana en uso y decide la consulta de casos
# en ambas manzanas (ADR 0149 §2 y §4). Router delgado: la lógica vive en monitoreo_territorial_manzana_en_uso.R.
#
#   GET  /api/monitoreo/territorial/manzana-en-uso?fase=   -> lo declarado y decidido de la fase.
#   POST /api/monitoreo/territorial/manzana-en-uso          -> body {fase?, accion, ump_id, sustituir?, decision?, motivo?, que?}
#        accion = "declarar"  (sustituir TRUE/FALSE; activar el reemplazo pide motivo),
#                 "decidir"   (decision = descartar | reservar | complementar),
#                 "deshacer"  (que = todo | declaracion | decision).
# En modo público el POST queda bloqueado por el filtro de mutaciones (forbid_mutations.R).

mount_monitoreo_territorial_manzana_uso <- function(pr) {
  pr |>
    plumber::pr_get("/api/monitoreo/territorial/manzana-en-uso", wrap_endpoint(function(req, res, fase = "", ...) {
      sid <- .monitoreo_session(req, res)
      monitoreo_territorial_manzana_uso_get(sid, if (nzchar(fase)) fase else NULL)
    })) |>
    plumber::pr_post("/api/monitoreo/territorial/manzana-en-uso", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      monitoreo_territorial_manzana_uso_guardar(sid, .monitoreo_parse_body(req))
    }))
}
