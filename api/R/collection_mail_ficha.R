# collection_mail_ficha.R — una campaña nueva desde una plantilla de partida
# trae ya los datos que la Ficha del estudio declara.
#
# Las plantillas de partida llevan entre corchetes lo que cada estudio pone
# ("[nombre del estudio]", "[unidad solicitante]"), y la revisión bloquea el
# envío mientras quede alguno (collection_mail_pendientes.R). El nombre, el
# cliente y el objetivo ya se escribieron una vez en la Ficha del estudio
# (`.planner_identidad()`): al crear la campaña se copian en esos rellenos, en
# el asunto, la vista previa, el texto alternativo de los logos y los bloques.
# Un dato que la Ficha no trae deja su relleno como estaba. Solo al crear: una
# campaña existente no cambia si después se edita la Ficha.

# Relleno de la plantilla -> dato de la Ficha. Se reemplaza la frase exacta,
# con corchetes, sin distinguir la mayúscula inicial.
.CMAIL_FICHA_RELLENOS <- list(
  nombre = c("nombre del estudio"),
  cliente = c("unidad solicitante", "institución socia"),
  objetivo = c("objetivo del estudio")
)

#' Lo que la Ficha declara, limpio, para los rellenos del correo.
#' El objetivo va en minúscula inicial y sin punto final: en las plantillas
#' sigue a "con la finalidad de".
#' @keywords internal
.cmail_ficha_valores <- function(identidad) {
  txt <- function(x) {
    x <- .cmail_one(x)
    if (is.null(x)) return(NULL)
    x <- trimws(gsub("\\s+", " ", x))
    if (nzchar(x)) x else NULL
  }
  out <- list(nombre = txt(identidad$nombre), cliente = txt(identidad$cliente), objetivo = txt(identidad$objetivo))
  if (!is.null(out$objetivo)) {
    o <- sub("[.;:]+$", "", out$objetivo)
    out$objetivo <- paste0(tolower(substr(o, 1L, 1L)), substr(o, 2L, nchar(o)))
  }
  Filter(Negate(is.null), out)
}

# Reemplaza cada "[frase]" de `rellenos` (sin distinguir la mayúscula inicial) por su valor.
.cmail_ficha_en_texto <- function(x, valores) {
  for (k in names(valores)) {
    for (frase in .CMAIL_FICHA_RELLENOS[[k]]) {
      inicial <- substr(frase, 1L, 1L)
      patron <- sprintf("\\[[%s%s]%s\\]", tolower(inicial), toupper(inicial),
                        gsub("([.()])", "\\\\\\1", substr(frase, 2L, nchar(frase))))
      x <- gsub(patron, valores[[k]], x, perl = TRUE)
    }
  }
  x
}

# Recorre listas y vectores de texto.
.cmail_ficha_walk <- function(x, valores) {
  if (is.character(x)) return(.cmail_ficha_en_texto(x, valores))
  if (is.list(x)) {
    at <- attributes(x)
    x <- lapply(x, .cmail_ficha_walk, valores = valores)
    attributes(x) <- at
  }
  x
}

#' Copia en la plantilla los datos de la Ficha del estudio.
#' @return la plantilla con los rellenos que la Ficha permite completar.
#' @keywords internal
.cmail_rellenar_desde_ficha <- function(template, identidad) {
  valores <- .cmail_ficha_valores(identidad %||% list())
  if (!length(valores)) return(template)
  for (k in c("subject", "preheader", "images", "blocks")) {
    if (!is.null(template[[k]])) template[[k]] <- .cmail_ficha_walk(template[[k]], valores)
  }
  template
}

#' La identidad declarada en la Ficha de esta sesión, o una lista vacía.
#' @keywords internal
.cmail_ficha_de_sesion <- function(session) {
  id <- tryCatch(.planner_identidad(session), error = function(e) NULL)
  if (is.null(id) || !identical(id$origen, "declarado")) return(list())
  id
}
