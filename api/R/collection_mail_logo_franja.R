# collection_mail_logo_franja.R — aviso de revisión `logo_franja_oscura`.
#
# En una cabecera de logos con franja oscura y "Logos a color", un logo de
# tinta oscura con fondo transparente queda oscuro sobre oscuro y no se ve, en
# cualquier cliente y en modo claro. La app no lo corrige sola: el derivado en
# blanco no tiene dirección web y SurveyMonkey necesita una, y un logo de color
# no siempre se puede pasar a blanco. Avisa y dice qué elegir.
#
# Mismo criterio que el aplanado de la franja clara (collection_mail_logo_fondo.R):
# al menos un cuarto de la tinta por debajo de 3:1 contra el color de la franja.
# Un logo sin archivo (solo URL) no se mide.

.CMAIL_LOGO_FRANJA_DETAIL <- paste(
  "Un logo con fondo transparente y tinta de un tono parecido al de la franja de la cabecera no se ve:",
  "quien lee solo ve el color de la franja."
)

#' Color de la franja oscura tal como la pinta el render (color propio o acento).
#' @keywords internal
.cmail_franja_color <- function(tpl) {
  h <- tpl$header %||% list()
  propio <- .cmail_one(h$color)
  if (!is.null(propio) && .cmail_hex_ok(propio)) return(tolower(propio))
  acc <- .cmail_one(tpl$theme$accent)
  if (!is.null(acc) && .cmail_hex_ok(acc)) tolower(acc) else .CMAIL_DEFAULT_ACCENT
}

#' Chequeo `logo_franja_oscura`: NULL cuando no aplica (no se publica un "ok").
#' @keywords internal
.cmail_logo_franja_check <- function(tpl, images) {
  h <- tpl$header %||% list()
  if (!identical(.cmail_one(h$kind), "logos") || !identical(.cmail_one(h$background), "dark")) return(NULL)
  if (identical(.cmail_one(h$logo_tone), "blanco")) return(NULL)
  fondo <- .cmail_franja_color(tpl)
  ids <- unique(as.character(unlist(h$logo_ids %||% list(), use.names = FALSE)))
  perdidos <- Filter(function(id) {
    img <- images[[id]]
    if (is.null(img) || is.null(img$path) || !file.exists(img$path) || !identical(img$type, "png")) return(FALSE)
    px <- tryCatch(.cmail_decode(readBin(img$path, "raw", file.info(img$path)$size), "png"), error = function(e) NULL)
    isTRUE(tryCatch(.cmail_logo_se_pierde(px, fondo), error = function(e) FALSE))
  }, ids)
  if (!length(perdidos)) return(NULL)
  .cmail_check("logo_franja_oscura", "warning", length(perdidos), .CMAIL_LOGO_FRANJA_DETAIL,
               extra = as.list(perdidos), targets = list(.cmail_target("__cabecera")))
}
