# Centros poblados del Censo 2017 de un distrito.
# Router delgado: valida el ubigeo y sirve lo que arma
# `hojas_ruta_centros_poblados()` (hojas_ruta_centros_poblados.R).

mount_hojas_ruta_centros_poblados <- function(pr) {
  pr |>
    plumber::pr_get("/api/hojas-ruta/centros-poblados", wrap_endpoint(function(req, res, ubigeo = NULL, area = NULL) {
      session_header(req)
      ubigeo <- trimws(as.character(ubigeo %||% ""))
      if (!nzchar(ubigeo) || !grepl("^[0-9]{6}$", ubigeo)) {
        stop_api(400, "E_NO_UBIGEO", "Falta el ubigeo del distrito.")
      }
      area <- trimws(as.character(area %||% ""))
      if (nzchar(area) && !area %in% c("urbana", "rural")) {
        stop_api(400, "E_BAD_REQUEST", "El area del centro poblado es urbana o rural.")
      }
      out <- hojas_ruta_centros_poblados(ubigeo, area = if (nzchar(area)) area else NULL)
      out$centros <- lapply(seq_len(nrow(out$centros)), function(i) as.list(out$centros[i, , drop = FALSE]))
      out
    }))
}
