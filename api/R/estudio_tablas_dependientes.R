# estudio_tablas_dependientes.R — ADR 0157
#
# Un `begin_repeat` es una tabla dependiente de su encuesta, no una base del
# estudio. Por compatibilidad del `.pulso` se sigue guardando como una entrada
# de `estudio$bases` (con `parent_base`, `repeat_group` y sus llaves, ADR 0030);
# este archivo es la única regla que decide qué entradas son bases principales
# y cuáles son tablas de una encuesta.
#
# Dos conteos distintos, a propósito:
# - `length(estudio$bases)` (`n_bases`) cuenta entradas guardadas y decide dónde
#   vive la configuración, los nombres de entregables y los límites de carga.
# - `estudio_bases_principales()` (`n_bases_principales`) cuenta encuestas y es
#   lo que muestran selectores, Home, ficha, modo de informe y comparaciones.

# ¿La entrada `meta` de `estudio$bases` es una tabla dependiente? La pertenencia
# es estructural: declara la encuesta a la que pertenece (`parent_base`) y el
# grupo que repite (`repeat_group`). Nunca se decide por `source_kind` ni por el
# nombre de la clave (puede ser `rep_<slug>`). Que sus llaves enlacen bien es
# otro contrato (`.analitica_repeat_child_meta`, Validación): una tabla con
# llaves rotas sigue sin ser una encuesta.
estudio_es_tabla_dependiente <- function(meta) {
  if (!is.list(meta)) return(FALSE)
  parent <- as.character(meta[["parent_base", exact = TRUE]] %||% "")[1]
  grupo <- as.character(meta[["repeat_group", exact = TRUE]] %||% "")[1]
  !is.na(parent) && nzchar(parent) && !is.na(grupo) && nzchar(grupo)
}

# Rol de una entrada de `estudio$bases`, tal como lo expone la API.
estudio_rol_de_base <- function(meta) {
  if (estudio_es_tabla_dependiente(meta)) "tabla_dependiente" else "principal"
}

# Acepta un sid o la lista `estudio$bases` y devuelve esa lista. No acepta una
# sesión entera: distinguirla de la lista de bases por un campo `estudio` falla
# cuando una base se llama así (`$` completa nombres parciales: `estudio_2026`).
.etd_bases <- function(x) {
  if (is.null(x)) return(list())
  if (is.character(x) && length(x) == 1L) {
    s <- session_get(x, required = FALSE)
    return(((s %||% list())[["estudio", exact = TRUE]] %||% list())[["bases", exact = TRUE]] %||% list())
  }
  if (is.list(x)) return(x)
  list()
}

# Entradas de `estudio$bases` que son encuestas (no tablas dependientes), en el
# mismo orden en que se guardaron.
estudio_bases_principales <- function(x) {
  bases <- .etd_bases(x)
  if (!length(bases)) return(list())
  bases[!vapply(bases, estudio_es_tabla_dependiente, logical(1))]
}

# Tablas dependientes del estudio; con `madre`, solo las de esa encuesta.
estudio_tablas_dependientes <- function(x, madre = NULL) {
  bases <- .etd_bases(x)
  if (!length(bases)) return(list())
  tablas <- bases[vapply(bases, estudio_es_tabla_dependiente, logical(1))]
  if (!is.null(madre) && length(tablas)) {
    madre <- as.character(madre)[1]
    tablas <- tablas[vapply(tablas, function(b) identical(as.character(b$parent_base)[1], madre), logical(1))]
  }
  tablas
}

# Encuesta a la que pertenece la entrada `clave`: su `parent_base` si es tabla
# dependiente, la misma clave si es base principal, NULL si no existe.
estudio_encuesta_de <- function(x, clave) {
  bases <- .etd_bases(x)
  clave <- as.character(clave %||% "")[1]
  if (is.na(clave) || !nzchar(clave) || is.null(bases[[clave]])) return(NULL)
  meta <- bases[[clave]]
  if (estudio_es_tabla_dependiente(meta)) as.character(meta$parent_base)[1] else clave
}

# Resumen de las tablas dependientes para el payload de `/api/estudio`: una
# entrada por tabla con su clave interna, su encuesta, el grupo y sus filas.
estudio_tablas_dependientes_payload <- function(x) {
  tablas <- estudio_tablas_dependientes(x)
  if (!length(tablas)) return(list())
  unname(lapply(names(tablas), function(clave) {
    b <- tablas[[clave]]
    list(
      clave        = clave,
      encuesta     = as.character(b$parent_base)[1],
      repeat_group = as.character(b$repeat_group)[1],
      n_filas      = if (is.null(b$n_filas)) NA_integer_ else as.integer(b$n_filas)[1]
    )
  }))
}

#' `nombres` sin las tablas dependientes: las comparaciones entre bases (serie
#' armonizada, panel, emparejado y tarjetas entre públicos, integración) solo
#' comparan encuestas (ADR 0157, punto 5). Un nombre que no es una base se
#' conserva: lo decide quien llama.
estudio_sin_tablas <- function(x, nombres) {
  nombres <- as.character(nombres %||% character(0))
  if (!length(nombres)) return(nombres)
  tablas <- names(estudio_tablas_dependientes(x))
  nombres[!nombres %in% tablas]
}
