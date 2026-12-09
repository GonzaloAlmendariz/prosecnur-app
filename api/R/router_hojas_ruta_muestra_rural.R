# Muestra rural por centros poblados de un distrito (ADR 0158).
#
#   GET    /api/hojas-ruta/muestra-rural?ubigeo=140308   la guardada (o todas sin ubigeo)
#   POST   /api/hojas-ruta/muestra-rural                 { ubigeo, n, k, semilla, icc, solo_rurales }
#   DELETE /api/hojas-ruta/muestra-rural?ubigeo=140308
#
# Router delgado: el servicio vive en hojas_ruta_muestra_rural_servicio.R.

mount_hojas_ruta_muestra_rural <- function(pr) {
  ubigeo_de <- function(ubigeo) {
    u <- trimws(as.character(ubigeo %||% ""))
    if (nzchar(u) && !grepl("^[0-9]{6}$", u)) stop_api(400, "E_NO_UBIGEO", "El ubigeo del distrito tiene 6 dígitos.")
    u
  }
  pr |>
    plumber::pr_get("/api/hojas-ruta/muestra-rural", wrap_endpoint(function(req, res, ubigeo = NULL) {
      sid <- session_header(req)
      hojas_ruta_muestra_rural_get(sid, ubigeo_de(ubigeo))
    })) |>
    plumber::pr_post("/api/hojas-ruta/muestra-rural", wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      hojas_ruta_muestra_rural_calcular(sid, .hojas_ruta_parse_body(req))
    })) |>
    plumber::pr_delete("/api/hojas-ruta/muestra-rural", wrap_endpoint(function(req, res, ubigeo = NULL) {
      sid <- session_header(req)
      u <- ubigeo_de(ubigeo)
      if (!nzchar(u)) stop_api(400, "E_NO_UBIGEO", "Falta el ubigeo del distrito.")
      hojas_ruta_muestra_rural_quitar(sid, u)
    }))
}
