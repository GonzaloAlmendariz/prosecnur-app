# router_recopiladores_medicion.R — Material de campo › Correo › Seguimiento › medición de envíos
#
#   GET  /api/recopiladores/mail-seguimiento/medicion                  configuración y resumen de lo leído
#   PUT  /api/recopiladores/mail-seguimiento/medicion                  series, recordatorios, canal, encuestas, corte
#   POST /api/recopiladores/mail-seguimiento/medicion/importar         asignación hecha fuera de la app (CSV, XLSX, RDS)
#   POST /api/recopiladores/mail-seguimiento/medicion/desde-plan       recordatorios desde el plan de horarios
#   POST /api/recopiladores/mail-seguimiento/medicion/leer             destinatarios, clics y completas (job, solo GET)
#   GET  /api/recopiladores/mail-seguimiento/medicion/resultados       flujo, recordatorios, canal y conclusiones
#   POST /api/recopiladores/mail-seguimiento/medicion/series-rapidas   series propuestas por un criterio
#   POST /api/recopiladores/mail-seguimiento/medicion/informe          informe PDF
#
# Ninguna ruta envía ni programa campañas. Ninguna respuesta trae correos.

mount_recopiladores_medicion <- function(pr) {
  B <- "/api/recopiladores/mail-seguimiento/medicion"
  body_of <- function(req) .collection_parse_body(req)
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, ...) {
      collection_mail_medicion_estado(session_header(req))
    })) |>
    plumber::pr_handle("PUT", B, wrap_endpoint(function(req, res, ...) {
      b <- body_of(req)
      collection_mail_medicion_config(session_header(req), series = b$series, recordatorios = b$recordatorios,
                                      canal = b$canal, encuestas = b$encuestas, variable = b$variable,
                                      dominios = b$dominios, corte = b$corte)
    })) |>
    plumber::pr_post(paste0(B, "/importar"), wrap_endpoint(function(req, res, ...) {
      input <- .cmail_import_request(req)
      collection_mail_medicion_importar(session_header(req), file_raw = input$file_raw, file_name = input$file_name,
                                        content_base64 = input$content_base64)
    })) |>
    plumber::pr_post(paste0(B, "/desde-plan"), wrap_endpoint(function(req, res, ...) {
      collection_mail_medicion_desde_plan(session_header(req))
    })) |>
    plumber::pr_post(paste0(B, "/leer"), wrap_endpoint(function(req, res, ...) {
      b <- body_of(req)
      collection_mail_medicion_leer_submit(session_header(req), todas = isTRUE(b$todas))
    })) |>
    plumber::pr_get(paste0(B, "/resultados"), wrap_endpoint(function(req, res, ...) {
      collection_mail_medicion_resultados(session_header(req))
    })) |>
    plumber::pr_post(paste0(B, "/series-rapidas"), wrap_endpoint(function(req, res, ...) {
      b <- body_of(req)
      collection_mail_medicion_series_rapidas(session_header(req), campanas = b$campanas, por = b$por)
    })) |>
    plumber::pr_post(paste0(B, "/informe"), wrap_endpoint(function(req, res, ...) {
      collection_mail_medicion_informe(session_header(req))
    }))
}
