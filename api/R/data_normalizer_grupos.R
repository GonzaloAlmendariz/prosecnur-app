# Encabezados con la ruta del grupo (casos limite, 2026-12-09).
#
# La exportacion de Kobo a archivo con "Incluir grupos en los encabezados" (y la
# de ODK Central) nombra cada columna con la ruta de sus grupos:
# `datos/edad`, `datos/colores/rojo`. Con `.` como separador sale
# `datos.edad`, y `read.csv` tambien convierte la `/` en `.`. La importacion
# por API ya se queda con la hoja (kobo_api.R), pero el archivo no: la base se
# rechazaba como "no calza" aunque cada pregunta estuviera ahi.
#
# Aqui se quita la ruta solo cuando todos sus tramos son grupos o repeticiones
# del formulario y lo que queda empieza por una pregunta del formulario (la
# pregunta misma o la dummy `<pregunta>/<opcion>` de una seleccion multiple,
# que reconstruye el paso de select_multiple). Nunca pisa una columna que ya
# existe ni junta dos columnas en una: con dos candidatas para el mismo nombre
# no se toca ninguna.

.dn_nombres_grupo <- function(survey) {
  tipo <- tolower(trimws(as.character(survey$type %||% character(0))))
  es_grupo <- grepl("^begin[ _](group|repeat)\\b", tipo)
  nm <- as.character(survey$name)[es_grupo]
  unique(nm[!is.na(nm) & nzchar(nm)])
}

# Nombre sin la ruta de grupos, o NA si la columna no tiene esa forma.
.dn_sin_ruta_de_grupos <- function(col, grupos, preguntas) {
  tramos <- strsplit(col, "[/.]")[[1]]
  if (length(tramos) < 2L) return(NA_character_)
  k <- 0L
  while (k < length(tramos) - 1L && tramos[k + 1L] %in% grupos) k <- k + 1L
  if (k == 0L) return(NA_character_)
  resto <- tramos[(k + 1L):length(tramos)]
  if (!resto[1] %in% preguntas) return(NA_character_)
  sep <- if (grepl("/", col, fixed = TRUE)) "/" else "."
  paste(resto, collapse = sep)
}

.dn_quitar_ruta_de_grupos <- function(data, survey) {
  sin_cambio <- list(data = data, aliased = character(0), dropped = character(0))
  if (!is.data.frame(data) || !ncol(data) || is.null(survey) || !nrow(survey)) return(sin_cambio)
  grupos <- .dn_nombres_grupo(survey)
  if (!length(grupos)) return(sin_cambio)
  preguntas <- setdiff(.dn_survey_names(survey), c(grupos, ""))
  cols <- names(data)
  nuevo <- vapply(cols, .dn_sin_ruta_de_grupos, character(1), grupos = grupos, preguntas = preguntas,
                  USE.NAMES = FALSE)
  # Una columna que ya es una pregunta (un nombre con punto) se queda como esta.
  ok <- !is.na(nuevo) & !(nuevo %in% cols) & !(cols %in% preguntas)
  repetidos <- nuevo[ok][duplicated(nuevo[ok])]
  ok <- ok & !(nuevo %in% repetidos)
  if (!any(ok)) return(sin_cambio)
  names(data)[ok] <- nuevo[ok]
  list(data = data, aliased = stats::setNames(cols[ok], nuevo[ok]), dropped = character(0))
}
