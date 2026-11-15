# =============================================================================
# Anonimización: domicilio y roles de campo
# =============================================================================
#
# Dos cajones que el clasificador de `pulso_anonimizar.R` no tenía y que se
# midieron sobre un estudio territorial real (checklist de zonas, Z18): la base
# traía dirección, manzana y lote, urbanización y referencia de casi mil
# hogares intactas, y los nombres del entrevistador, el supervisor y el
# digitador sin tocar, porque el patrón `^entrevistado$` no casa
# "entrevistador".
#
# Domicilio
# ---------
# El domicilio NO se desplaza como el GPS: una dirección escrita no tiene
# geometría que conservar, y cualquier versión "cercana" seguiría apuntando a la
# cuadra. Se reemplaza por un valor neutro y estable, "Domicilio <6 hex>",
# derivado del mismo hash con sal que los demás seudónimos: dos filas con la
# misma dirección siguen compartiendo valor (los controles de duplicados se
# siguen ejercitando) y el valor ya no dice nada del hogar.
#
# Los falsos positivos se cuidan en dos pasos:
#   - Nombre fuerte (`.PULSO_PII_PATRONES$domicilio`): "domicilio",
#     "urbanizacion", "nro_mz_lote", "punto_referencia". Inequívocos.
#   - Nombre débil ("direccion", "referencia", "manzana", "lote", "calle"):
#     solo con contenido de domicilio. "direccion" también nombra una unidad de
#     una organización ("Dirección Académica") y "manzana" es la unidad de
#     muestreo de Hojas de ruta ("0012A"); ninguna de las dos es un hogar.
#   - Nunca, con prefijo o sufijo de identificador (`id_manzana`,
#     `cod_manzana`, `ubigeo_*`): son claves del marco, no personas.
# Un valor que es un código (numérico o de tres caracteres o menos) se
# conserva: es la opción de una lista cerrada del instrumento, no un domicilio
# escrito.
#
# Roles de campo
# --------------
# Entrevistador, encuestador, supervisor y digitador son personas del equipo.
# Su seudónimo sale de la MISMA derivación que la lista de encuestadores de
# Monitoreo (`.pulso_anon_roster_mapa`: sal, tres componentes, sin colisiones,
# mayúsculas conservadas), haya lista o no. Así una persona que figura en la
# lista y en una columna de la base queda con un solo seudónimo, y una que solo
# figura en la base recibe el que la lista le daría. Las observaciones del
# entrevistador (`obs_entrevistador`) son prosa: no entran al cajón y las barre
# el diccionario de abiertas, que incluye a estas personas.

# Nombre débil de domicilio: exige contenido.
.PULSO_PII_DOMICILIO_DEBIL <- paste0(
  "direcci[oó]n|domicil|referencia|manzana|(^|[_ .])(mz|mza|lote|lt|calle|avenida)([_ .]|$)"
)

# Identificadores del marco o de la base: nunca son domicilio ni persona.
.PULSO_PII_ID_PREFIJO <- paste0(
  "(^|[_ .])(id|cod|codigo|c[oó]digo|ubigeo|n|num|nro_orden|orden|sec|secuencia|",
  "total|cantidad|tipo)([_ .]|$)|^id|_id$"
)

# Palabras de una dirección peruana escrita. Sirven para decidir por contenido
# una columna de nombre débil.
.PULSO_PII_DOMICILIO_TOKENS <- paste0(
  "(*UCP)(?i)(?<![[:alpha:]])(av|avda|avenida|jr|jir[oó]n|calle|psje|pasaje|pje|",
  "mz|mza|manzana|lt|lote|urb|urbanizaci[oó]n|aa\\.?\\s?hh|asent|asoc|coop|",
  "sector|block|dpto|nro|n[°º]|km|prolongaci[oó]n|alameda|malec[oó]n|carretera|",
  "cdra|cuadra|frente|espalda|altura|cerca|costado|esquina|interior|int)(?![[:alpha:]])"
)

# Columnas de rol que no llevan el nombre de la persona: su observación, su
# fecha, su código.
.PULSO_PII_ROL_EXCLUSION <- paste0(
  "(^|[_ .])(obs|observaci[oó]n(es)?|coment|comentarios?|notas?|fecha|hora|",
  "id|cod|codigo|c[oó]digo|n|num|nro|cantidad|total|tipo|dni)([_ .]|$)"
)

# Valores de una columna de rol que no son el nombre de nadie.
.PULSO_PII_ROL_NO_NOMBRE <- c("si", "sí", "no", "true", "false", "na", "n/a", "ninguno",
                              "otro", "otros", "sin dato", "sin asignar", "pendiente")

# TRUE cuando el valor es un código y no un texto escrito: numérico, o de tres
# caracteres o menos, o letra(s) seguidas de número ("E07", "P003").
.pulso_pii_es_codigo <- function(x) {
  v <- trimws(as.character(x))
  is.na(v) | nchar(v) <= 3L | grepl("^[0-9.,-]+$", v) | grepl("^[A-Za-z]{1,3}[-_ ]?[0-9]+$", v)
}

# Una columna de nombre débil es domicilio si al menos la mitad de sus valores
# distintos no vacíos y no código traen palabras de dirección.
.pulso_pii_domicilio_por_contenido <- function(nm, valores) {
  if (is.null(valores)) return(FALSE)
  if (!grepl(.PULSO_PII_DOMICILIO_DEBIL, nm) || grepl(.PULSO_PII_ID_PREFIJO, nm)) return(FALSE)
  if (!(is.character(valores) || is.factor(valores))) return(FALSE)
  v <- unique(trimws(as.character(valores)))
  v <- v[!is.na(v) & nzchar(v)]
  v <- v[!.pulso_pii_es_codigo(v)]
  if (!length(v)) return(FALSE)
  mean(grepl(.PULSO_PII_DOMICILIO_TOKENS, v, perl = TRUE)) >= 0.5
}

# Ajuste del clasificador por nombre: el rol con prefijo de identificador u
# observación no es una persona, y el domicilio con prefijo de identificador no
# es un hogar. Devuelve FALSE cuando el tipo hallado por el patrón no aplica.
.pulso_pii_tipo_aplica <- function(tipo, nm) {
  if (identical(tipo, "rol_campo")) return(!grepl(.PULSO_PII_ROL_EXCLUSION, nm))
  if (identical(tipo, "domicilio")) return(!grepl(.PULSO_PII_ID_PREFIJO, nm))
  TRUE
}

.pulso_pii_fake_domicilio <- function(hash) {
  paste0("Domicilio ", toupper(substr(hash, 1, 6)))
}

# Celdas de una columna de domicilio que se reemplazan: no vacías y no código.
.pulso_pii_domicilio_reemplazable <- function(original) {
  v <- as.character(original)
  !(is.na(v) | !nzchar(trimws(v)) | .pulso_pii_es_codigo(v))
}

# Celdas de una columna de rol que llevan el nombre de una persona.
.pulso_pii_rol_reemplazable <- function(original) {
  v <- trimws(as.character(original))
  !(is.na(v) | !nzchar(v) | .pulso_pii_es_codigo(v) | tolower(v) %in% .PULSO_PII_ROL_NO_NOMBRE)
}

#' Nombres de las columnas de rol de campo de una tabla.
#'
#' Los recoge la primera pasada del anonimizador para que la lista de
#' encuestadores les asigne seudónimo junto con los suyos.
#' @keywords internal
.pulso_pii_roles_nombres <- function(df) {
  if (!is.data.frame(df) || !ncol(df) || !nrow(df)) return(character())
  out <- character()
  nombres <- names(df)
  for (i in seq_along(df)) {
    tipo <- .pulso_pii_clasificar_columna(nombres[[i]] %||% "", df[[i]])
    if (!identical(tipo, "rol_campo")) next
    v <- trimws(as.character(df[[i]]))
    out <- c(out, v[.pulso_pii_rol_reemplazable(v)])
  }
  unique(out)
}

#' Seudónimos de una columna de rol de campo.
#'
#' @param original valores de la columna.
#' @param sal sal del proyecto.
#' @param roster mapa de `.pulso_anon_roster_mapa()`. Sin él se construye uno
#'   solo con estos nombres, con la misma derivación.
#' @return lista con `valores` (columna nueva) y `diccionario` (real ->
#'   seudónimo de las celdas reemplazadas).
#' @keywords internal
.pulso_pii_fake_roles <- function(original, sal, roster = NULL) {
  v <- as.character(original)
  limpio <- trimws(v)
  reemplazar <- .pulso_pii_rol_reemplazable(v)
  if (!any(reemplazar)) return(list(valores = v, diccionario = character()))
  reales <- unique(limpio[reemplazar])
  mapa <- roster$nombres %||% character()
  faltan <- reales[!(reales %in% names(mapa))]
  # Por clave normalizada: "TEODORO VILLANUEVA" en la base y "Teodoro
  # Villanueva" en la lista son la misma persona para Monitoreo.
  if (length(faltan) && length(mapa)) {
    claves_mapa <- vapply(names(mapa), .monitoreo_territorial_enumerator_key, character(1), USE.NAMES = FALSE)
    for (r in faltan) {
      k <- match(.monitoreo_territorial_enumerator_key(r), claves_mapa)
      if (!is.na(k)) mapa[[r]] <- unname(mapa[[k]])
    }
    faltan <- reales[!(reales %in% names(mapa))]
  }
  if (length(faltan)) {
    propio <- .pulso_anon_roster_mapa(list(), sal, nombres_extra = faltan)$nombres
    mapa <- c(mapa, propio[!(names(propio) %in% names(mapa))])
  }
  v[reemplazar] <- unname(mapa[limpio[reemplazar]])
  list(valores = v, diccionario = mapa[reales])
}
