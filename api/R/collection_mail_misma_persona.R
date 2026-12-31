# collection_mail_misma_persona.R — una lista corregida trae a la misma persona con otro correo.
#
# Todo lo que la campaña sabe de una persona está guardado por su correo: su código personal, si respondió, si pidió
# no recibir más correos, su grupo de control. Cuando el cliente corrige una dirección y se importa la lista de nuevo,
# esa persona salía como alguien que se va y alguien que entra: volvía a recibir quien ya respondió o pidió no
# recibir, y su enlace nuevo admitía una segunda respuesta. Aquí se la reconoce y lo suyo pasa al correo nuevo.
#
# Se la reconoce solo entre quienes salen y quienes entran, por un identificador que las dos listas traen con el mismo
# encabezado (código, DNI, matrícula) y que no se repite en ninguna, siempre que el nombre no lo desmienta. Un número
# de orden no sirve: cambia al agregar una fila. Sin identificador, por el nombre completo si es igual, tiene tres
# palabras o más y no se repite. Ante la duda no se reconoce a nadie.
#
# Lo que se cargó en Mailchimp no pasa al correo nuevo: a esa dirección todavía no se le ha escrito.

.CMAIL_ID_HEADER_RE <- "(^|_)(cod|codigo|codpulso|dni|documento|doc|carnet|ce|matricula|expediente|legajo)($|_)"

.cmail_palabras <- function(x) {
  x <- .cmail_norm_header(x)
  lapply(strsplit(x, "_", fixed = TRUE), function(p) sort(unique(p[nchar(p) > 1L])))
}

# Emparejamientos únicos de dos vectores de valores: índices de `a` por cada elemento de `b`, o NA.
.cmail_empareja <- function(a, b, sirve_a = nzchar(a), sirve_b = nzchar(b)) {
  unico <- function(v) !(duplicated(v) | duplicated(v, fromLast = TRUE))
  a[!sirve_a] <- NA; b[!sirve_b] <- NA
  i <- match(b, a)
  i[is.na(b) | !unico(b) | !unico(a)[ifelse(is.na(i), 1L, i)]] <- NA_integer_
  i
}

#' Personas que siguen en la lista con otro correo.
#' @param antes,ahora store de destinatarios.
#' @return vector con nombre: correo anterior -> correo nuevo, en minúsculas.
#' @keywords internal
.cmail_misma_persona <- function(antes, ahora) {
  nadie <- stats::setNames(character(0), character(0))
  if (is.null(antes) || is.null(ahora)) return(nadie)
  a <- .cmail_contact_frame(antes); b <- .cmail_contact_frame(ahora)
  ia <- which(a$efectivo); ib <- which(b$efectivo)
  sale <- !a$key[ia] %in% b$key[ib]; entra <- !b$key[ib] %in% a$key[ia]
  if (!any(sale) || !any(entra)) return(nadie)
  pa <- .cmail_palabras(a$nombre[ia]); pb <- .cmail_palabras(b$nombre[ib])
  par <- rep(NA_integer_, length(ib))
  ids <- intersect(names(antes$rows), names(ahora$rows))
  ids <- ids[grepl(.CMAIL_ID_HEADER_RE, .cmail_norm_header(ids))]
  for (col in ids) {
    va <- toupper(gsub("[[:space:].-]", "", .cmail_value(antes$rows[[col]][ia])))
    vb <- toupper(gsub("[[:space:].-]", "", .cmail_value(ahora$rows[[col]][ib])))
    i <- .cmail_empareja(va, vb)
    for (j in which(!is.na(i) & is.na(par))) {
      nombres <- list(pa[[i[[j]]]], pb[[j]])
      if (all(lengths(nombres) > 0L) && !length(intersect(nombres[[1L]], nombres[[2L]]))) next
      par[[j]] <- i[[j]]
    }
  }
  na <- vapply(pa, paste, "", collapse = " "); nb <- vapply(pb, paste, "", collapse = " ")
  # Con un identificador en las dos listas, dos personas del mismo nombre son dos personas.
  if (!length(ids)) par <- .cmail_empareja(na, nb, lengths(pa) >= 3L, lengths(pb) >= 3L)
  ok <- which(!is.na(par) & entra)
  ok <- ok[sale[par[ok]] & !duplicated(par[ok])]
  stats::setNames(b$key[ib][ok], a$key[ia][par[ok]])
}

#' El store anterior con los correos nuevos de esas personas, para que la importación lo arrastre como siempre.
#' @keywords internal
.cmail_pasar_al_correo_nuevo <- function(previous, cambian) {
  if (!length(cambian)) return(previous)
  pasa <- function(v) { m <- unname(cambian[tolower(v)]); ifelse(is.na(m), v, m) }
  for (k in c("tokens", "respondio", "respondio_en", "completo_en", "publico_elegido", "grupo_horario")) {
    if (length(names(previous[[k]]))) names(previous[[k]]) <- pasa(names(previous[[k]]))
  }
  for (k in c("parcial", "grupo_control", "control_historico", "siempre_reciben")) {
    if (is.character(previous[[k]])) {
      # El histórico conserva también el correo anterior: su etiqueta de control se retira de los dos.
      previous[[k]] <- if (identical(k, "control_historico")) unique(c(previous[[k]], pasa(previous[[k]]))) else pasa(previous[[k]])
    }
  }
  # Lo escrito en "Siempre reciben" puede ser un correo.
  if (length(previous$siempre_entradas)) previous$siempre_entradas <- pasa(as.character(previous$siempre_entradas))
  if (is.data.frame(previous$no_contactar)) previous$no_contactar$correo <- pasa(previous$no_contactar$correo)
  if (is.data.frame(previous$segundo_correo)) previous$segundo_correo$clave <- pasa(previous$segundo_correo$clave)
  previous
}
