# Dimensiones de cuota declaradas por estudio (ADR 0147). Router delgado: fase, cuerpo y llamada al servicio
# de hojas_ruta_dimensiones_cuota.R. La vista previa usa la misma función que el envío y su huella.

mount_hojas_ruta_dimensiones <- function(pr) {
  pr |>
    plumber::pr_post("/api/hojas-ruta/cuotas/dimensiones", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      parsed <- .hojas_ruta_parse_body(req)
      # `dimensiones_cuota = null` (o sin dimensiones) quita la declaración y vuelve a sexo × rango de edad.
      hojas_ruta_dimensiones_guardar(sid, parsed[["dimensiones_cuota"]], parsed[["fase"]], parsed[["caracter_cuotas"]])
    })) |>
    plumber::pr_get("/api/hojas-ruta/cuotas/zonas", wrap_endpoint(function(req, res, fase = NULL) {
      hojas_ruta_dimensiones_vista_previa_sesion(session_header(req), fase)
    }))
}
