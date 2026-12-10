# collection_campaigns_por_orden.R — Plan del estudio: envíos del plan sin registro de la app y rondas de Mailchimp.
#
# Un envío del plan se da por enviado cuando el registro envío <-> campaña de Mailchimp lo dice, por id
# (`conciliado_por = "id"`). Cuando el equipo armó y envió las rondas directamente en Mailchimp, ningún envío del plan
# tiene registro y todas las rondas quedaban fuera del plan, con el plan entero "previsto". Para ese caso, por
# público, las rondas sin registro, en orden de fecha, ocupan en orden los envíos del plan que no tienen registro ni
# borrador (la primera ronda es la invitación). Lo que sobra sigue como ronda fuera del plan. Solo en un público
# donde la app no registró ningún envío (ni siquiera uno que luego salió del plan) ni dejó borrador: si el equipo usó la app para ese público, una ronda sin
# registro es un envío extra, no uno del plan.
#
# Es un emparejamiento por posición y se declara así (`conciliado_por = "orden"`): la vista dice que salió de la
# fecha y no de un registro. Un envío con borrador en Mailchimp no se ocupa: su envío quedará registrado por id.

.MCAMP_CONJ_LIBRES <- c("previsto", "exportado")

#' Empareja por orden las rondas fuera del plan de un público con sus envíos del plan sin registro. Puro.
#' @param p un público del conjunto (envios, fuera_del_plan con dia y mc_ids).
#' @param fecha_de función mc_id -> ISO de envío ("" si no se sabe).
#' @param registrados ids de Mailchimp que la app registró como envío de un plan (aunque luego salieran del plan).
#' @keywords internal
.mcamp_conj_por_orden <- function(p, fecha_de = function(id) "", registrados = character(0)) {
  envios <- lapply(p$envios %||% list(), function(e) {
    e$conciliado_por <- if (identical(e$estado, "enviado")) "id" else NA_character_
    e
  })
  rondas <- p$fuera_del_plan %||% list()
  if (length(rondas)) rondas <- rondas[order(vapply(rondas, function(r) .mcamp_conj_txt(r$dia), ""))]
  estados <- vapply(envios, function(e) .mcamp_conj_txt(e$estado), "")
  p$envios <- envios
  # Un envío registrado que salió del plan también dice que el equipo usó la app en este público: no se empareja.
  hay_registrados <- any(unlist(lapply(rondas, function(r) as.character(unlist(r$mc_ids)))) %in% registrados)
  if (any(estados %in% c("enviado", "borrador")) || hay_registrados || !length(rondas)) return(p)
  libres <- which(vapply(envios, function(e) .mcamp_conj_txt(e$estado) %in% .MCAMP_CONJ_LIBRES, logical(1)))
  n <- min(length(libres), length(rondas))
  for (j in seq_len(n)) {
    r <- rondas[[j]]
    ids <- as.character(unlist(r$mc_ids))
    fechas <- sort(Filter(nzchar, vapply(ids, function(id) .mcamp_conj_txt(fecha_de(id)), "", USE.NAMES = FALSE)))
    e <- envios[[libres[[j]]]]
    e$estado <- "enviado"
    e$enviado_at <- if (length(fechas)) fechas[[1]] else NA_character_
    e$enviados <- r$enviados
    e$grupos <- length(ids)
    e$mc_ids <- as.list(ids)
    e$conciliado_por <- "orden"
    envios[[libres[[j]]]] <- e
  }
  p$envios <- envios
  p$fuera_del_plan <- if (n) rondas[-seq_len(n)] else rondas
  p
}
