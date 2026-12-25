# collection_mail_enlaces.R — aviso `link_text`: cada enlace dice adónde lleva
# (revisión de las plantillas de Material de campo, 2026-12-09).
#
# Quien usa lector de pantalla suele saltar de enlace en enlace y oye solo su
# texto: "aquí", "clic aquí" o una dirección completa no dicen nada (WCAG 2.4.4).
# Lo mismo un botón que dice "Aquí" o una imagen enlazada sin descripción, que
# el lector anuncia por su dirección. Se revisa el correo ya escrito (datos de la
# campaña reemplazados): los enlaces `[texto](url)` de cada texto que admite
# enlaces, el texto de cada botón y cada imagen con enlace. Aviso, no bloquea.

.CMAIL_LINK_GENERIC <- c(
  "aqui", "aca", "clic", "click", "clic aqui", "click aqui", "haz clic aqui", "haga clic aqui", "haz click aqui",
  "haga click aqui", "pulse aqui", "pulsa aqui", "presione aqui", "presiona aqui", "ingrese aqui", "ingresa aqui",
  "entre aqui", "entra aqui", "este enlace", "el enlace", "enlace", "link", "este link", "el link", "mas",
  "ver mas", "leer mas", "mas informacion", "siguiente enlace", "en este enlace", "en el siguiente enlace"
)

.cmail_link_norm <- function(x) {
  x <- tolower(.cmail_marks_strip(as.character(x)))
  x <- iconv(x, "UTF-8", "ASCII//TRANSLIT")
  # En macOS y conda la tilde sale como un signo suelto ("aqu'i").
  x <- gsub("['`^~\"]", "", x)
  x <- gsub("[^a-z0-9 ]+", " ", x)
  trimws(gsub("\\s+", " ", x))
}

#' ¿El texto de este enlace no dice adónde lleva?
#' @keywords internal
.cmail_link_label_vacio <- function(label) {
  label <- trimws(as.character(label %||% ""))
  if (!nzchar(label)) return(TRUE)
  if (grepl("^(https?://|www\\.)", label, ignore.case = TRUE)) return(TRUE)
  .cmail_link_norm(label) %in% .CMAIL_LINK_GENERIC
}

#' Los sitios del correo efectivo con un enlace que no dice adónde lleva.
#' @keywords internal
.cmail_enlaces_mudos <- function(tpl) {
  t <- .cmail_constants_apply(tpl)
  hits <- list()
  add <- function(id, prop, que) hits[[length(hits) + 1L]] <<- list(block_id = id, prop = prop, que = que)
  for (b in t$blocks %||% list()) {
    id <- .cmail_one(b$block_id)
    type <- as.character(b$type %||% "")
    for (p in .CMAIL_LINK_PROPS[[type]] %||% character(0)) {
      for (txt in unlist(b[[p]] %||% list(), use.names = FALSE)) {
        for (l in .cmail_links(as.character(txt))) if (.cmail_link_label_vacio(l$label)) add(id, p, "enlace")
      }
    }
    for (e in b$entries %||% list()) for (txt in unlist(e$text %||% list(), use.names = FALSE)) {
      for (l in .cmail_links(as.character(txt))) if (.cmail_link_label_vacio(l$label)) add(id, "entries", "enlace")
    }
    if (identical(type, "button") && .cmail_link_label_vacio(.cmail_one(b$text))) add(id, "text", "boton")
    # Las secciones con llamado (feature, deadline) pintan `button_text` como botón enlazado.
    bt <- .cmail_one(b$button_text)
    if (!is.null(bt) && nzchar(trimws(bt)) && .cmail_link_label_vacio(bt)) add(id, "button_text", "boton")
    if (identical(type, "image")) {
      url <- .cmail_one(b$url)
      alt <- if (isTRUE(unlist(b$decorative))) "" else .cmail_one(b$alt) %||% ""
      if (!is.null(url) && nzchar(trimws(url)) && !nzchar(trimws(alt))) add(id, "alt", "imagen")
    }
  }
  hits
}

#' Aviso `link_text`.
#' @keywords internal
.cmail_link_text_check <- function(tpl) {
  hits <- .cmail_enlaces_mudos(tpl)
  if (!length(hits)) return(.cmail_check("link_text", "ok", 0L, "Cada enlace dice adónde lleva."))
  que <- unique(vapply(hits, `[[`, "", "que"))
  partes <- c(
    if ("enlace" %in% que) "un enlace que dice \"aquí\" o muestra la dirección",
    if ("boton" %in% que) "un botón sin texto propio",
    if ("imagen" %in% que) "una imagen con enlace y sin descripción"
  )
  partes <- if (length(partes) > 1L) paste(paste(partes[-length(partes)], collapse = ", "), "y", partes[length(partes)]) else partes
  .cmail_check("link_text", "warning", length(hits),
    sprintf("Hay %s: el lector de pantalla lee solo ese texto y no dice adónde lleva.", partes),
    targets = lapply(hits, function(h) .cmail_target(h$block_id, h$prop)))
}
