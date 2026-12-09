# Lo mínimo para que un formulario sirva en Carga, revisado al subirlo.
#
# Antes Carga aceptaba en silencio (medido 2026-12-09):
# - un formulario sin preguntas: "3 preguntas, 0 secciones" pasaba a ser
#   "0 preguntas" y la base no calzaba con nada después;
# - un `select_one lista` cuya lista no está en "choices": las respuestas de esa
#   pregunta quedaban sin rótulo y sin aviso en Procesamiento;
# - dos preguntas con el mismo nombre en el mismo grupo: la base trae una sola
#   columna con ese nombre y una de las dos se perdía al emparejar.
# Las tres cosas también las rechaza Kobo (pyxform) al publicar el formulario;
# aquí se dicen con nombre y apellido antes de seguir.

.CARGA_TIPOS_CON_LISTA <- c("select_one", "select_multiple", "rank")
.CARGA_TIPOS_SIN_RESPUESTA <- c("begin_group", "end_group", "begin_repeat", "end_repeat",
                                "begin", "end", "note", "calculate", "start", "end_time",
                                "today", "deviceid", "username", "simserial", "subscriberid",
                                "phonenumber", "audit", "hidden")

#' @keywords internal
.carga_tipo_normalizado <- function(tipo) {
  tipo <- tolower(trimws(as.character(tipo)))
  tipo[is.na(tipo)] <- ""
  # "begin group" y "begin_group" son lo mismo.
  sub("^(begin|end)[ _]+(group|repeat)\\b", "\\1_\\2", tipo)
}

#' Revisa el formulario leído por `leer_instrumento_xlsform()`; si no sirve,
#' responde 400 `E_XLSFORM_SURVEY_INVALIDO` con la causa.
#' @keywords internal
.carga_instrumento_utilizable <- function(inst) {
  survey <- inst$survey
  choices <- inst$choices
  if (!is.data.frame(survey)) return(invisible(inst))
  tipo <- .carga_tipo_normalizado(survey$type %||% rep("", nrow(survey)))
  base <- sub("\\s.*$", "", tipo)
  nombre <- trimws(as.character(survey$name %||% rep(NA_character_, nrow(survey))))
  nombre[is.na(nombre)] <- ""

  con_respuesta <- nzchar(base) & !(base %in% .CARGA_TIPOS_SIN_RESPUESTA) & nzchar(nombre)
  if (!any(con_respuesta)) {
    stop_api(400, "E_XLSFORM_SURVEY_INVALIDO",
             "El formulario no tiene preguntas: la hoja \"survey\" está vacía o solo trae grupos, notas y cálculos.")
  }

  # Listas que piden las preguntas de opciones y no están en "choices".
  usa_lista <- base %in% .CARGA_TIPOS_CON_LISTA
  if (any(usa_lista)) {
    lista <- trimws(sub("^\\S+\\s+", "", tipo[usa_lista]))
    lista <- sub("\\s.*$", "", lista)
    declaradas <- tolower(trimws(as.character((choices %||% list())$list_name %||% character(0))))
    falta <- usa_lista
    falta[usa_lista] <- nzchar(lista) & !(lista %in% declaradas)
    if (any(falta)) {
      pares <- unique(sprintf("\"%s\" (lista \"%s\")", nombre[falta],
                              trimws(sub("\\s.*$", "", sub("^\\S+\\s+", "", tipo[falta])))))
      stop_api(400, "E_XLSFORM_SURVEY_INVALIDO", sprintf(
        "%s usa%s una lista de opciones que no está en la hoja \"choices\": %s. Agrega la lista o corrige el nombre en la columna \"type\".",
        if (length(pares) == 1L) "Una pregunta" else sprintf("%d preguntas", length(pares)),
        if (length(pares) == 1L) "" else "n",
        .carga_enumerar(pares)
      ))
    }
  }

  # Nombres repetidos dentro del mismo grupo (en grupos distintos Kobo los admite).
  grupo <- character(nrow(survey))
  pila <- character(0)
  for (i in seq_len(nrow(survey))) {
    if (base[i] %in% c("begin_group", "begin_repeat")) {
      grupo[i] <- paste(pila, collapse = "/")
      pila <- c(pila, if (nzchar(nombre[i])) nombre[i] else sprintf("#%d", i))
      next
    }
    if (base[i] %in% c("end_group", "end_repeat")) {
      if (length(pila)) pila <- pila[-length(pila)]
      next
    }
    grupo[i] <- paste(pila, collapse = "/")
  }
  # Solo preguntas con respuesta: un grupo, una nota o un cálculo repetidos no
  # se emparejan con columnas (y la traducción de SurveyMonkey abre su grupo
  # auxiliar más de una vez con el mismo nombre).
  candidatos <- con_respuesta
  clave <- paste(grupo[candidatos], tolower(nombre[candidatos]), sep = "\r")
  repetidos <- unique(nombre[candidatos][duplicated(clave)])
  if (length(repetidos)) {
    stop_api(400, "E_XLSFORM_SURVEY_INVALIDO", sprintf(
      "El formulario repite %s en el mismo grupo: %s. Cada pregunta necesita un nombre propio para emparejarla con su columna de la base.",
      if (length(repetidos) == 1L) "un nombre" else "nombres",
      .carga_enumerar(sprintf("\"%s\"", repetidos))
    ))
  }
  invisible(inst)
}

#' "a", "a y b", "a, b y c"; con más de 5, los 5 primeros y cuántos más.
#' @keywords internal
.carga_enumerar <- function(x) {
  x <- as.character(x)
  extra <- 0L
  if (length(x) > 5L) {
    extra <- length(x) - 5L
    x <- x[1:5]
  }
  texto <- if (length(x) <= 1L) paste(x, collapse = "") else
    paste0(paste(x[-length(x)], collapse = ", "), " y ", x[length(x)])
  if (extra > 0L) texto <- sprintf("%s (y %d más)", texto, extra)
  texto
}
