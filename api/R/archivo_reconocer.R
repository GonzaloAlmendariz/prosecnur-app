# archivo_reconocer.R — Qué es un Excel que se eligió en el lugar equivocado.
#
# Quien importa una lista de docentes como cuestionario necesita saber que el archivo es una base, no que le falta la
# hoja "survey". El tipo viaja en `details$archivo` para que la pantalla ofrezca abrirlo donde corresponde.

.ARCHIVO_HOJAS_DE_PLAN <- c("plan", "diccionario", "resumen", "secciones", "leyenda")

#' Reconoce un Excel por sus hojas. `tipo`: "cuestionario", "plan", "base", "vacio" o "ilegible".
#' @keywords internal
archivo_excel_que_es <- function(path) {
  hojas <- tryCatch(readxl::excel_sheets(path), error = function(e) NULL)
  if (is.null(hojas)) return(list(tipo = "ilegible"))
  leer <- function(hoja, n_max = Inf) tryCatch(
    suppressMessages(readxl::read_excel(path, sheet = hoja, col_types = "text", .name_repair = "minimal", n_max = n_max)),
    error = function(e) NULL
  )
  en_minusculas <- tolower(hojas)
  if ("survey" %in% en_minusculas) {
    columnas <- tolower(names(leer(hojas[match("survey", en_minusculas)], 1L)) %||% character())
    if (all(c("type", "name") %in% columnas)) return(list(tipo = "cuestionario"))
  }
  if (any(.ARCHIVO_HOJAS_DE_PLAN %in% en_minusculas)) return(list(tipo = "plan"))
  for (hoja in hojas) {
    tabla <- leer(hoja)
    if (is.data.frame(tabla) && nrow(tabla) > 0L && ncol(tabla) > 0L) {
      return(list(tipo = "base", hoja = hoja, hojas = length(hojas), filas = nrow(tabla), columnas = ncol(tabla)))
    }
  }
  list(tipo = "vacio")
}

.archivo_conteo <- function(n, uno, varios) paste(n, if (identical(as.integer(n), 1L)) uno else varios)

#' Corta la importación de un cuestionario con lo que el archivo es en realidad.
#' @keywords internal
archivo_no_es_cuestionario <- function(path) {
  archivo <- archivo_excel_que_es(path)
  mensaje <- switch(
    archivo$tipo,
    ilegible = paste0("El archivo está dañado, protegido con contraseña o no es de Excel. ",
                      "Descárgalo otra vez o ábrelo en Excel y guárdalo como .xlsx."),
    plan = "El archivo es un plan de limpieza, no un cuestionario. Se usa en Validación.",
    base = sprintf("El archivo es una base de datos, no un cuestionario. La hoja \"%s\" tiene %s y %s.", archivo$hoja,
                   .archivo_conteo(archivo$filas, "fila", "filas"),
                   .archivo_conteo(archivo$columnas, "columna", "columnas")),
    vacio = "El archivo no tiene datos. Elige el Excel con las hojas \"survey\" y \"choices\".",
    "El archivo no es un cuestionario en formato XLSForm."
  )
  stop_api(400, "E_NOT_AN_XLSFORM", mensaje, details = list(archivo = archivo))
}

#' Corta la carga de respuestas si el Excel elegido es el cuestionario.
#' @keywords internal
archivo_respuestas_no_es_cuestionario <- function(path) {
  primera <- tryCatch(readxl::excel_sheets(path)[1], error = function(e) NA_character_)
  # Se lee la primera hoja: una base que además trae un cuestionario en otra hoja sigue valiendo.
  if (is.na(primera) || !identical(tolower(primera), "survey")) return(invisible(FALSE))
  archivo <- archivo_excel_que_es(path)
  if (!identical(archivo$tipo, "cuestionario")) return(invisible(FALSE))
  stop_api(400, "E_DATA_ES_CUESTIONARIO",
           "El archivo es un cuestionario, no una base de respuestas. Cárgalo como formulario y elige aquí las respuestas.",
           details = list(archivo = archivo))
}
