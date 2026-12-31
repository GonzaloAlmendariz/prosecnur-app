# collection_mail_reglas_carry.R — reimportar la lista de contactos conserva
# "Siempre reciben" y el grupo de control (collection_mail_reglas.R).
#
# Antes, `collection_mail_recipients_import` armaba el store nuevo y solo
# arrastraba tokens, enlace y quién respondió: las reglas se perdían sin aviso.
# Con el grupo de control ya elegido (el porcentaje queda bloqueado), el grupo
# quedaba vacío y la siguiente carga de audiencia le mandaba la invitación a
# todos; y sin el histórico, la etiqueta "Grupo de control" de Mailchimp no se
# quitaba a nadie (revisión de la práctica del correo, 2026-12-09).
#
# Al reimportar:
#   - "Siempre reciben": se conservan las entradas escritas y, si la regla
#     estaba activa (había claves), se vuelven a buscar en la lista nueva.
#   - Grupo de control: cada persona que sigue en la lista conserva su grupo;
#     las nuevas no entran (volver a elegir el grupo se pide explícitamente).
#   - Lo último que se cargó en Mailchimp, para decir qué cambió en la lista
#     nueva, y la decisión de público de quien figura en dos listas.
#   - Histórico del grupo: se conserva entero, con el grupo anterior incluido,
#     para que la carga de audiencia le quite la etiqueta a quien salió.

#' @keywords internal
.cmail_reglas_carry <- function(store, previous) {
  if (is.null(previous)) return(store)
  entradas <- as.character(previous$siempre_entradas %||% character(0))
  if (length(entradas)) store$siempre_entradas <- entradas
  if (length(previous$siempre_reciben %||% character(0)) && length(entradas)) {
    store$siempre_reciben <- .mreg_resolver_siempre(store, entradas)$claves
  }
  control <- as.character(previous$grupo_control %||% character(0))
  historico <- unique(c(as.character(previous$control_historico %||% character(0)), control))
  if (length(control)) {
    vigentes <- unique(.cmail_contact_frame(store)$key)
    store$grupo_control <- intersect(control, vigentes)
  }
  if (length(historico)) store$control_historico <- historico
  # La última carga y el público elegido de cada correo repetido (collection_mail_etiquetas.R).
  store$cargado <- previous$cargado
  # Desde cuándo está cada correo en Mailchimp y a quiénes se invitó después (collection_mail_ingresos.R).
  store$primera_carga <- previous$primera_carga
  store$ingresos <- previous$ingresos
  store$publico_elegido <- previous$publico_elegido
  store
}
