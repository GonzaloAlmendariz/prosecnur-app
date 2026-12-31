# collection_territorial_contacto.R — el contacto de confirmación de las credenciales y las cartas territoriales.
#
# Es a quien llama o escribe un vecino para comprobar que el encuestador es quien dice ser. Lo escribe una persona: la
# app no completa teléfonos ni correos. Uno por campaña; lo que falta sale en blanco, para llenar a mano.
#
# Clave de sesión persistible `material_territorial_contacto`: {<campaign_id>: {nombre, telefono, correo}}.
#
#   GET /api/recopiladores/campaigns/territorial/contacto?id=   {ok, contacto: {nombre, telefono, correo}}
#   PUT /api/recopiladores/campaigns/territorial/contacto       {id, nombre, telefono, correo}: los tres; vacíos, lo quita

.mtct_de_sesion <- function(s, campaign_id) {
  x <- if (is.list(s$material_territorial_contacto)) s$material_territorial_contacto[[campaign_id]] else NULL
  list(nombre = .mtf_txt(x$nombre), telefono = .mtf_txt(x$telefono), correo = .mtf_txt(x$correo))
}

.mtct_problema <- function(contacto) {
  if (nchar(contacto$nombre) > 80L) return("El nombre lleva hasta 80 caracteres.")
  digitos <- nchar(gsub("[^0-9]", "", contacto$telefono))
  if (nzchar(contacto$telefono) && (!grepl("^[0-9+() -]+$", contacto$telefono) || nchar(contacto$telefono) > 24L || digitos < 6L)) {
    return("El teléfono lleva solo números, con espacios o guiones.")
  }
  if (nzchar(contacto$correo) && (!grepl("^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$", contacto$correo) || nchar(contacto$correo) > 80L)) {
    return("El correo no tiene la forma nombre@dominio.")
  }
  NULL
}

#' El contacto de confirmación de una campaña territorial; campos vacíos si no se escribió.
#' @keywords internal
collection_territorial_contacto_get <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  id <- .mta_campana(s, campaign_id)$entry$id
  list(ok = TRUE, campaign_id = id, contacto = .mtct_de_sesion(s, id))
}

#' Guarda el contacto entero; con los tres campos vacíos, lo quita y los documentos vuelven a salir en blanco.
#' @keywords internal
collection_territorial_contacto_put <- function(sid, campaign_id = NULL, nombre = NULL, telefono = NULL, correo = NULL) {
  s <- session_get(sid)
  id <- .mta_campana(s, campaign_id)$entry$id
  nuevo <- list(nombre = .mtf_txt(nombre), telefono = .mtf_txt(telefono), correo = .mtf_txt(correo))
  problema <- .mtct_problema(nuevo)
  if (!is.null(problema)) stop_api(422, "E_COLLECTION_TERRITORIAL_CONTACTO_INVALIDO", problema)
  x <- if (is.list(s$material_territorial_contacto)) s$material_territorial_contacto else list()
  x[[id]] <- if (any(nzchar(unlist(nuevo)))) nuevo else NULL
  session_set(sid, "material_territorial_contacto", x)
  collection_territorial_contacto_get(sid, id)
}

mount_territorial_contacto <- function(pr) {
  B <- "/api/recopiladores/campaigns/territorial/contacto"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_contacto_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_territorial_contacto_put(session_header(req), b[["id"]], b[["nombre"]], b[["telefono"]], b[["correo"]])
    }))
}
