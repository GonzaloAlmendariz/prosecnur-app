# =============================================================================
# Anonimización: celdas geográficas pequeñas e instituciones
# =============================================================================
#
# Dos riesgos de reidentificación que no son un dato personal directo y que el
# anonimizador no trataba (checklist de zonas, Z18). Medido sobre un estudio
# territorial real: el distrito venía en texto libre con 31 valores, 9 de ellos
# con cinco casos o menos; y varias columnas nombraban colegios y
# municipalidades.
#
# Celdas pequeñas
# ---------------
# Con `agrupar_menores_de = N` (opción `--agrupar-menores-de N` del script), los
# valores de una variable geográfica de texto libre con menos de N casos en su
# tabla pasan a "Otro". Está APAGADO por defecto. La razón: un proyecto de
# referencia existe para reproducir bugs sobre la forma real de un estudio, y
# agrupar cambia distribuciones, totales y lo que muestran Analítica y
# Gráficos; esa pérdida la decide quien anonimiza, caso por caso. Apagado no es
# callado: el reporte lista las columnas con valores de menos de
# `.PULSO_ANON_UMBRAL_AVISO` casos para que la decisión se tome viendo el
# riesgo.
#
# Lo que nunca se agrupa, porque rompería filtros del propio fixture:
#   - las tablas que viven en ramas de diseño (Cálculo de muestra, Hojas de
#     ruta, cuotas y configuración de Monitoreo, ponderación) y los archivos de
#     `files/` que esas ramas citan por `file_id`;
#   - en cualquier tabla, la columna cuyo nombre citan esas ramas (una cuota por
#     provincia, un criterio por facultad).
# Los valores agrupados NO entran a los pares de traducción: "Otro" no es un
# seudónimo, y traducir un distrito raro a "Otro" dentro de Cálculo de muestra
# fundiría categorías del diseño.
#
# Instituciones
# -------------
# Una columna cuyo contenido nombra instituciones (colegio, universidad,
# municipalidad, consorcio, I.E.) se AVISA para revisión manual y no se
# traduce: esos valores suelen ser categorías que filtran (una facultad que se
# llama "Consorcio de universidades" la usan los criterios), y traducirlas
# obligaría a traducir todas las suites que las nombran.

.PULSO_ANON_UMBRAL_AVISO <- 5L
.PULSO_ANON_VALOR_AGRUPADO <- "Otro"

# Ramas del estado cuyas tablas y nombres de variable son diseño del estudio.
.PULSO_ANON_RAMAS_DISENO <- "^(calc_muestra|hojas_ruta|monitoreo_cuotas|monitoreo_config)|cuota|ponderacion|pesos"

# Variables geográficas que suelen venir en texto libre.
.PULSO_ANON_GEO_TEXTO <- paste0(
  "distrito|provincia|departamento|regi[oó]n|ciudad|localidad|comunidad|caser[ií]o|",
  "centro_?poblado|lugar_?(de_)?(nacimiento|procedencia|origen|residencia)|lugar_?nac|",
  "procedencia|pa[ií]s_?(de_)?(nacimiento|origen)"
)

.PULSO_ANON_INSTITUCION <- paste0(
  "(*UCP)(?i)(?<![[:alpha:]])(colegio|universidad(es)?|municipalidad|consorcio|",
  "instituci[oó]n educativa|i\\.\\s?e\\.?(\\s?p\\.?)?|escuela|instituto|ministerio|",
  "hospital|parroquia|ugel|gobierno regional|fundaci[oó]n|cooperativa)(?![[:alpha:]])"
)

# Textos cortos de una rama: valores sueltos, nombres de lista y celdas de
# tablas chicas (una cuota guardada como tabla variable-valor-meta).
.pulso_anon_textos_rama <- function(x, profundidad = 0L) {
  if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD) return(character())
  if (is.data.frame(x)) {
    if (nrow(x) > 1000L) return(character())
    cols <- Filter(function(c) is.character(c) || is.factor(c), x)
    return(unique(as.character(unlist(cols, use.names = FALSE))))
  }
  if (is.character(x) || is.factor(x)) return(unique(as.character(x)))
  if (!is.list(x) || !length(x)) return(character())
  out <- names(x) %||% character()
  for (i in seq_along(x)) {
    hijo <- tryCatch(x[[i]], error = function(e) NULL)
    if (is.null(hijo)) next
    out <- c(out, .pulso_anon_textos_rama(hijo, profundidad + 1L))
  }
  unique(out)
}

#' Variables y archivos que cita el diseño del estudio.
#'
#' @return lista con `variables` (nombres en minúsculas que citan las ramas de
#'   diseño) y `files` (los `file_id` que citan esas ramas).
#' @keywords internal
.pulso_anon_variables_diseno <- function(estado) {
  vacio <- list(variables = character(), files = character())
  if (!is.list(estado) || is.null(names(estado))) return(vacio)
  ramas <- names(estado)[grepl(.PULSO_ANON_RAMAS_DISENO, names(estado))]
  textos <- unique(unlist(lapply(ramas, function(r) .pulso_anon_textos_rama(estado[[r]])), use.names = FALSE))
  textos <- textos[!is.na(textos) & nzchar(textos) & nchar(textos) <= 80L]
  list(variables = unique(tolower(trimws(textos))), files = textos)
}

#' TRUE si la tabla está en una rama de diseño o en un archivo que el diseño cita.
#' @keywords internal
.pulso_anon_ruta_es_diseno <- function(ruta, protegidas) {
  if (startsWith(ruta, "state/")) {
    rama <- sub("^state/([^/]+).*$", "\\1", ruta)
    return(grepl(.PULSO_ANON_RAMAS_DISENO, rama))
  }
  archivo <- sub("!.*$", "", ruta)
  sub("__.*$", "", archivo) %in% (protegidas$files %||% character())
}

# Columnas geográficas de texto libre de una tabla, por posición.
.pulso_anon_columnas_geo <- function(df, protegidas) {
  nombres <- names(df)
  which(vapply(seq_along(df), function(i) {
    nm <- tolower(nombres[[i]] %||% "")
    if (!nzchar(nm) || !grepl(.PULSO_ANON_GEO_TEXTO, nm) || grepl(.PULSO_PII_ID_PREFIJO, nm)) return(FALSE)
    if (trimws(nm) %in% protegidas) return(FALSE)
    if (!is.na(.pulso_pii_clasificar_columna(nm, df[[i]]))) return(FALSE)
    col <- df[[i]]
    if (!is.character(col) && !is.factor(col)) return(FALSE)
    v <- trimws(as.character(col))
    v <- v[!is.na(v) & nzchar(v)]
    # Texto libre: hay valores escritos, no sólo códigos de una lista cerrada.
    length(unique(v)) >= 2L && any(!.pulso_pii_es_codigo(v))
  }, logical(1)))
}

.pulso_anon_conteo_pequenas <- function(col, umbral) {
  v <- trimws(as.character(col))
  ok <- !is.na(v) & nzchar(v) & v != .PULSO_ANON_VALOR_AGRUPADO
  conteo <- table(v[ok])
  pequenas <- names(conteo)[conteo < umbral]
  list(valores = pequenas, n_casos = as.integer(sum(conteo[pequenas])), limpio = v, ok = ok)
}

.pulso_anon_tabla_celdas <- function(columna = character(), n_valores = integer(), n_casos = integer()) {
  data.frame(columna = columna, n_valores = n_valores, n_casos = n_casos, stringsAsFactors = FALSE)
}

#' Agrupa en "Otro" los valores geográficos de texto libre con pocos casos.
#'
#' @param umbral los valores con menos de `umbral` casos se agrupan; 0 apaga.
#' @param protegidas nombres de variable (minúsculas) que el diseño cita.
#' @return lista con `data`, `agrupadas` (columna, valores y casos agrupados) y
#'   `candidatas` (con el umbral apagado, columnas con valores de menos de
#'   `.PULSO_ANON_UMBRAL_AVISO` casos). Nunca lleva los valores.
#' @keywords internal
.pulso_anon_agrupar_celdas <- function(df, umbral = 0L, protegidas = character()) {
  vacio <- list(data = df, agrupadas = .pulso_anon_tabla_celdas(), candidatas = .pulso_anon_tabla_celdas())
  if (!is.data.frame(df) || !ncol(df) || !nrow(df)) return(vacio)
  umbral <- as.integer(umbral %||% 0L)
  agrupadas <- list()
  candidatas <- list()
  nombres <- names(df)
  for (i in .pulso_anon_columnas_geo(df, tolower(trimws(protegidas)))) {
    nm <- nombres[[i]]
    if (umbral > 0L) {
      r <- .pulso_anon_conteo_pequenas(df[[i]], umbral)
      if (!length(r$valores)) next
      col <- as.character(df[[i]])
      col[r$ok & r$limpio %in% r$valores] <- .PULSO_ANON_VALOR_AGRUPADO
      df[[i]] <- col
      agrupadas[[length(agrupadas) + 1L]] <- .pulso_anon_tabla_celdas(nm, length(r$valores), r$n_casos)
    } else {
      r <- .pulso_anon_conteo_pequenas(df[[i]], .PULSO_ANON_UMBRAL_AVISO)
      if (!length(r$valores)) next
      candidatas[[length(candidatas) + 1L]] <- .pulso_anon_tabla_celdas(nm, length(r$valores), r$n_casos)
    }
  }
  list(
    data = df,
    agrupadas = if (length(agrupadas)) do.call(rbind, agrupadas) else .pulso_anon_tabla_celdas(),
    candidatas = if (length(candidatas)) do.call(rbind, candidatas) else .pulso_anon_tabla_celdas()
  )
}

#' Columnas cuyo contenido nombra instituciones, para revisión manual.
#'
#' No traduce nada. Salta las columnas que el anonimizador ya trata como dato
#' personal y las tablas con forma de instrumento (survey, choices).
#' @return data.frame con `columna` y `n_valores` (valores distintos que
#'   nombran una institución). Nunca lleva los valores.
#' @keywords internal
.pulso_anon_columnas_institucion <- function(df) {
  vacio <- data.frame(columna = character(), n_valores = integer(), stringsAsFactors = FALSE)
  if (!is.data.frame(df) || !ncol(df) || !nrow(df)) return(vacio)
  nombres <- tolower(names(df))
  if (all(c("type", "name") %in% nombres) || all(c("list_name", "name") %in% nombres)) return(vacio)
  filas <- list()
  for (i in seq_along(df)) {
    col <- df[[i]]
    if (!is.character(col) && !is.factor(col)) next
    nm <- names(df)[[i]] %||% ""
    if (!is.na(.pulso_pii_clasificar_columna(nm, col))) next
    v <- unique(trimws(as.character(col)))
    v <- v[!is.na(v) & nzchar(v)]
    if (!length(v)) next
    n <- sum(grepl(.PULSO_ANON_INSTITUCION, v, perl = TRUE))
    if (n > 0L) {
      filas[[length(filas) + 1L]] <- data.frame(columna = nm, n_valores = as.integer(n),
                                                stringsAsFactors = FALSE)
    }
  }
  if (!length(filas)) return(vacio)
  do.call(rbind, filas)
}

# Filas de una tabla de reporte como lista de registros con su ruta.
.pulso_anon_filas_reporte <- function(tabla, ruta) {
  if (!is.data.frame(tabla) || !nrow(tabla)) return(list())
  lapply(seq_len(nrow(tabla)), function(i) c(list(ruta = ruta), as.list(tabla[i, , drop = FALSE])))
}
