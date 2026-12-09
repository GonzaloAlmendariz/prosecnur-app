# router_mail_audiencia_columnas.R — Material de campo › Correo › Entrega › Audiencia: vista previa de lo que la
# carga sube a Mailchimp. La lógica vive en collection_mail_audiencia_columnas.R.
#
#   GET /api/recopiladores/mail-sync/audience/columnas?campaign_id=
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_mail_audiencia_columnas <- function(pr) {
  plumber::pr_get(pr, "/api/recopiladores/mail-sync/audience/columnas", wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
    collection_mail_audiencia_columnas(session_header(req), campaign_id)
  }))
}
