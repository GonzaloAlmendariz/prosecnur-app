# router_telefonica_base_cliente.R — Material de campo › Telefónica › Origen › Casos: la base del cliente de cada
# ronda y las rondas de la campaña (ADR 0156). La lógica vive en collection_telefonica_base_cliente.R.
#
#   GET    /api/recopiladores/campaigns/telefonica/base-cliente?id=&ronda=  resumen, o {disponible: false, motivo}
#   POST   /api/recopiladores/campaigns/telefonica/base-cliente   {id, ronda, file_id?, hoja?, usos?, columnas?}: lee, valida y
#                                                                 guarda. `usos` dice para qué es cada columna del Excel
#                                                                 y configura la campaña; sin `file_id`, se aplican a la
#                                                                 base que ya tiene la ronda. `columnas` empareja solo
#                                                                 las que pide la campaña
#   POST   /api/recopiladores/campaigns/telefonica/base-cliente/columnas  {id, file_id?, ronda?, hoja?}: las columnas del Excel (o
#                                                                 de la base de la ronda) con el uso propuesto
#   DELETE /api/recopiladores/campaigns/telefonica/base-cliente             {id, ronda}: quita la base de la ronda
#   POST   /api/recopiladores/campaigns/telefonica/base-cliente/formato     {id}: el Excel del formato (entregable)
#   POST   /api/recopiladores/campaigns/telefonica/rondas                   {id}: abre la ronda siguiente
#   DELETE /api/recopiladores/campaigns/telefonica/rondas                   {id}: quita la ronda en curso si no tiene base
#
# El Excel llenado se sube antes por /api/files/upload con kind `telefonica_base_cliente`. Fuera del modo público:
# plumber_app.R lo monta solo en la app local.

mount_telefonica_base_cliente <- function(pr) {
  B <- "/api/recopiladores/campaigns/telefonica/base-cliente"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, id = NULL, ronda = NULL, ...) {
      collection_telefonica_base_cliente_get(session_header(req), id, ronda)
    })) |>
    plumber::pr_post(B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_base_cliente_subir(session_header(req), campaign_id = b[["id"]], ronda = b[["ronda"]],
                                               file_id = b[["file_id"]], columnas = b[["columnas"]],
                                               usos = b[["usos"]], hoja = b[["hoja"]])
    })) |>
    plumber::pr_post(paste0(B, "/columnas"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_base_cliente_columnas(session_header(req), campaign_id = b[["id"]], file_id = b[["file_id"]],
                                                  ronda = b[["ronda"]], hoja = b[["hoja"]])
    })) |>
    plumber::pr_delete(B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_base_cliente_quitar(session_header(req), campaign_id = b[["id"]], ronda = b[["ronda"]])
    })) |>
    plumber::pr_post(paste0(B, "/formato"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_base_cliente_formato(session_header(req), b[["id"]])
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/rondas", wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_rondas_nueva(session_header(req), b[["id"]])
    })) |>
    plumber::pr_delete("/api/recopiladores/campaigns/telefonica/rondas", wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_rondas_quitar(session_header(req), b[["id"]])
    }))
}
