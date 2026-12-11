# Total leído de una fuente tras un Avance incremental.
#
# En un Avance la plataforma solo entrega lo nuevo, así que el cursor del worker
# trae `fetched_count` y `remote_total` iguales al delta (Kobo y SurveyMonkey
# devuelven el `count` de la consulta filtrada). Insumos › Fuentes muestra
# "Filas leídas" con ese cursor y decía 2 en una encuesta con miles de
# respuestas. `fetched_count` sigue siendo el delta (lo lee el no-op de 3.10);
# `remote_total` pasa a ser lo que la fuente tiene en la base unida.
.monitoreo_sources_con_total_unido <- function(sources, combined_data, incremental_source_ids = character(0)) {
  ids <- unique(as.character(incremental_source_ids %||% character(0)))
  ids <- ids[nzchar(ids)]
  if (!length(ids) || !is.list(sources) || !is.data.frame(combined_data) || !".source_id" %in% names(combined_data)) {
    return(sources)
  }
  por_fuente <- table(as.character(combined_data$.source_id))
  lapply(sources, function(src) {
    id <- .monitoreo_scalar(src$id, "")
    if (!id %in% ids || !is.list(src$sync_cursor)) return(src)
    total <- if (id %in% names(por_fuente)) as.integer(por_fuente[[id]]) else 0L
    if (total > 0L) src$sync_cursor$remote_total <- total
    src
  })
}
