# Aulas, Accesos: el formulario con que se arman los enlaces, en una fila con nombre, plataforma y última lectura.
#
# El deployment solo guarda el identificador de la plataforma. El nombre y la fecha de lectura los tiene la fuente que
# Monitoreo lee, y las dos se cruzan por identificador (formulario de Kobo, encuesta o recopilador de SurveyMonkey).
# Si ninguna fuente lee ese formulario, el nombre y la fecha van vacíos: la interfaz lo dice y no se supone nada.

.cfcap_texto <- function(x) {
  x <- unlist(x, use.names = FALSE)
  if (!length(x) || is.na(x[[1L]])) return("")
  trimws(as.character(x[[1L]]))
}

# Identificadores del destino del deployment, en el primer nivel o en `remote_ref`.
.cfcap_ids_del_destino <- function(target) {
  ref <- if (is.list(target$remote_ref)) target$remote_ref else list()
  ids <- vapply(c("asset_uid", "collector_id", "survey_id"), function(k) {
    v <- .cfcap_texto(target[[k]])
    if (nzchar(v)) v else .cfcap_texto(ref[[k]])
  }, character(1))
  unname(ids[nzchar(ids)])
}

.cfcap_ids_de_la_fuente <- function(fuente) {
  recopiladores <- if (is.list(fuente$collectors)) fuente$collectors else list()
  ids <- c(
    .cfcap_texto(fuente$asset_uid), .cfcap_texto(fuente$survey_id), .cfcap_texto(fuente$collector_id),
    vapply(recopiladores, function(x) if (is.list(x)) .cfcap_texto(x$id %||% x$collector_id) else "", character(1))
  )
  unique(ids[nzchar(ids)])
}

collection_formulario_de_captura <- function(deployment, fuentes) {
  target <- if (is.list(deployment)) deployment$target else NULL
  if (!is.list(target)) return(NULL)
  proveedor <- .cfcap_texto(target$provider)
  ids <- .cfcap_ids_del_destino(target)
  fuentes <- Filter(function(x) {
    is.list(x) && identical(.cfcap_texto(x$kind), proveedor) && any(.cfcap_ids_de_la_fuente(x) %in% ids)
  }, fuentes %||% list())
  fuente <- if (length(fuentes)) fuentes[[1L]] else list()
  list(
    proveedor = proveedor,
    id = if (length(ids)) ids[[1L]] else "",
    nombre = .cfcap_texto(fuente$label),
    ultima_lectura = .cfcap_texto(fuente$last_sync_at)
  )
}
