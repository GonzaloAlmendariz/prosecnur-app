# El nombre de una facultad en el ancho que hay.
#
# Las facultades llegan del marco en MAYÚSCULAS y algunas son largas:
# "PSICOLOGÍA, RELACIONES INDUSTRIALES Y CIENCIAS DE LA COMUNICACIÓN" mide 66
# caracteres y en el PDF de avance salía cortada con "..." en los paneles, en
# las tablas y bajo el gráfico de metas, donde además la segunda línea pisaba la
# etiqueta de la fila de abajo.
#
# Las abreviaturas no se inventan por estudio: son una tabla única, la misma
# idea que `nombreDeFacultad.ts` del frontend, y una regla general para lo que
# la tabla no conoce. El nombre completo no se pierde: esto se aplica sólo al
# DIBUJAR; el modelo del reporte y sus cruces por nombre siguen con el original.

# Nombre completo sin tildes y en mayúsculas -> forma corta.
.MONITOREO_AULAS_FACULTAD_CORTA <- c(
  "PSICOLOGIA, RELACIONES INDUSTRIALES Y CIENCIAS DE LA COMUNICACION" = "PSICOLOGÍA Y COMUNICACIÓN",
  "INGENIERIA DE PRODUCCION Y SERVICIOS" = "ING. PRODUCCIÓN Y SERVICIOS",
  "CIENCIAS CONTABLES Y FINANCIERAS" = "CC. CONTABLES Y FINANCIERAS",
  "ESTUDIOS GENERALES CIENCIAS" = "EE.GG. CIENCIAS",
  "ESTUDIOS GENERALES LETRAS" = "EE.GG. LETRAS",
  "ESCUELA DE ESTUDIOS ESPECIALES" = "ESTUDIOS ESPECIALES",
  "ESCUELA DE POSGRADO" = "POSGRADO",
  "GASTRONOMIA, HOTELERIA Y TURISMO" = "GASTRONOMÍA Y HOTELERÍA",
  "LETRAS Y CIENCIAS HUMANAS" = "LETRAS Y CC. HUMANAS",
  "GESTION Y ALTA DIRECCION" = "GESTIÓN Y ALTA DIRECCIÓN"
)

# Pasada a partir de la cual, sin entrada en la tabla, se abrevian las palabras
# más largas del nombre. Por debajo de este largo un nombre se deja como viene.
.MONITOREO_AULAS_FACULTAD_LARGO_MAX <- 28L

.maf_clave <- function(x) {
  x <- toupper(trimws(as.character(x)))
  chartr("ÁÉÍÓÚÜ", "AEIOUU", x)
}

#' Forma corta de uno o varios nombres de facultad.
#'
#' 1. Si el nombre está en la tabla, devuelve su forma corta.
#' 2. Si no está y pasa de 28 caracteres, abrevia "CIENCIAS" a "CC." e
#'    "INGENIERÍA" a "ING." al principio del nombre.
#' 3. Si nada de eso aplica, lo devuelve igual. Un nombre desconocido sale
#'    legible, no vacío: una lista cerrada que se traga lo que no conoce ya costó
#'    un defecto en este módulo.
#'
#' @param x vector de nombres.
#' @return vector de caracteres del mismo largo; `NA` se conserva.
#' @noRd
monitoreo_aulas_facultad_corta <- function(x) {
  x <- as.character(x)
  vapply(x, function(v) {
    if (is.na(v) || !nzchar(trimws(v))) return(v)
    clave <- .maf_clave(v)
    corto <- unname(.MONITOREO_AULAS_FACULTAD_CORTA[clave])
    if (!is.na(corto)) return(corto)
    if (nchar(v) <= .MONITOREO_AULAS_FACULTAD_LARGO_MAX) return(v)
    out <- sub("^CIENCIAS\\s+", "CC. ", v, ignore.case = TRUE)
    out <- sub("^INGENIER[ÍI]A\\s+", "ING. ", out, ignore.case = TRUE)
    out
  }, character(1), USE.NAMES = FALSE)
}
