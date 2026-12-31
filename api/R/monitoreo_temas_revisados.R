# =============================================================================
# monitoreo_temas_revisados.R: los temas del corte que alguien ya revisó
# =============================================================================
#
#   POST /api/monitoreo/corte/temas-revisados   { tema, revisado }
#
# Avance, Entregas lista lo que el corte deja abierto (discrepancias, entrevistas
# cortas, casos por resolver) antes de entregarlo. Un tema revisado se marca aquí
# y no vuelve a salir en ESE corte: la lista guarda la fecha del corte y con uno
# nuevo se lee vacía. No impide generar ninguna salida.
# =============================================================================

.MONITOREO_TEMAS_DEL_CORTE <- c(
  "antiguedad", "cambios", "discrepancias", "cortas", "por-resolver", "metas",
  "observacion", "sin-celda", "titulares"
)

#' Los temas revisados del corte vigente.
#' @param s la sesión (o su lista de estado).
#' @return vector de claves; vacío si la lista es de otro corte.
#' @keywords internal
monitoreo_temas_revisados <- function(s) {
  guardado <- s[["monitoreo_temas_revisados"]]
  corte <- .monitoreo_scalar((s[["monitoreo_snapshot"]] %||% list())$synced_at, "")
  if (!is.list(guardado) || !nzchar(corte) || !identical(.monitoreo_scalar(guardado$corte, ""), corte)) return(character(0))
  intersect(as.character(unlist(guardado$temas)), .MONITOREO_TEMAS_DEL_CORTE)
}

#' Marca o desmarca un tema en el corte vigente.
#' @param s la sesión.
#' @param tema una clave de `.MONITOREO_TEMAS_DEL_CORTE`.
#' @param revisado TRUE para marcarlo, FALSE para que vuelva a la lista.
#' @return list(corte, temas) para guardar en la sesión.
#' @keywords internal
monitoreo_temas_revisados_marcar <- function(s, tema, revisado = TRUE) {
  corte <- .monitoreo_scalar((s[["monitoreo_snapshot"]] %||% list())$synced_at, "")
  if (!nzchar(corte)) stop_api(409, "E_MONITOREO_TEMA_SIN_CORTE", "Todavía no hay un corte cuyos temas revisar.")
  tema <- .monitoreo_scalar(tema, "")
  if (!tema %in% .MONITOREO_TEMAS_DEL_CORTE) {
    stop_api(422, "E_MONITOREO_TEMA_DESCONOCIDO", "Ese tema no es de los que Entregas lista para revisar.", details = list(tema = tema))
  }
  previos <- monitoreo_temas_revisados(s)
  temas <- if (isTRUE(revisado)) union(previos, tema) else setdiff(previos, tema)
  list(corte = corte, temas = as.list(temas))
}

mount_monitoreo_temas_revisados <- function(pr) {
  ruta <- "/api/monitoreo/corte/temas-revisados"
  pr |>
    plumber::pr_get(ruta, wrap_endpoint(function(req, res, ...) {
      list(ok = TRUE, temas = as.list(monitoreo_temas_revisados(session_get(.monitoreo_session(req, res)))))
    })) |>
    plumber::pr_post(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      guardado <- monitoreo_temas_revisados_marcar(session_get(sid), parsed$tema, !identical(parsed$revisado, FALSE))
      session_set(sid, "monitoreo_temas_revisados", guardado)
      list(ok = TRUE, temas = guardado$temas)
    }))
}
