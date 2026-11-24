# session_claves_prefijo.R: una clave de sesión que es prefijo de otra no se
# puede leer con `$` si su nombre falta en la lista.
#
# `s$rp_data` sobre una sesión sin el nombre `rp_data` resuelve por coincidencia
# parcial al único nombre que empiece igual (`rp_data_sources`) y devuelve otro
# objeto, sin error ni aviso. Ya se midió cuatro veces: `rp_data`/`rp_inst`
# (session_store.R), `monitoreo_dashboard_cache_token` (project_pulso.R),
# `analitica_rp_*` y `analitica_config` (analitica_config_lectura.R). Cada vez
# se corrigió el sitio que borraba el nombre; el paquete tiene unas 370 lecturas
# con `$` de estas claves sobre el objeto de sesión, así que la garantía va en
# la puerta: `session_get()` devuelve siempre la sesión con esos nombres
# presentes (valor NULL si no hay dato), y con el nombre presente `$` resuelve
# exacto.
#
# La lista no se escribe a mano: sale del censo (`session_schema()`), así que
# una clave nueva que quede como prefijo de otra entra sola. El contrato vive en
# tests/testthat/test-session-claves-prefijo.R.
#
# Lo que NO cubre: una lista de sesión que no pasó por `session_get()` (el
# `state.rds` recién leído en `load_pulso`) ni un `s$x <- NULL` seguido de una
# lectura dentro de la misma función. Ahí siguen valiendo `.session_state_clear()`
# y `[[..., exact = TRUE]]`.

# Claves literales del censo que son prefijo estricto de otra clave literal o
# de alguna clave de una familia por patrón.
.session_schema_claves_prefijo <- function(schema = session_schema()) {
  literales <- unique(schema$clave[schema$tipo == "literal"])
  patrones <- schema$clave[schema$tipo == "patron"]
  es_prefijo <- vapply(literales, function(clave) {
    if (any(literales != clave & startsWith(literales, clave))) return(TRUE)
    sondas <- paste0(clave, c("_x", "x", "_x_x"))
    any(vapply(patrones, function(rx) {
      isTRUE(tryCatch(any(grepl(rx, sondas)), error = function(e) FALSE))
    }, logical(1)))
  }, logical(1))
  sort(literales[es_prefijo])
}

# Se calcula una vez por proceso: `session_get()` lo consulta en cada llamada.
.session_claves_prefijo <- function() {
  memo <- .session_schema_memo$claves_prefijo
  if (is.null(memo)) {
    memo <- .session_schema_claves_prefijo()
    .session_schema_memo$claves_prefijo <- memo
  }
  memo
}

# Devuelve la sesión con todas las claves prefijo presentes como nombre. No
# escribe en el store ni marca el proyecto como modificado.
.session_retener_claves_prefijo <- function(s) {
  if (!is.list(s)) return(s)
  claves <- .session_claves_prefijo()
  faltan <- claves[!(claves %in% names(s))]
  if (length(faltan)) s[faltan] <- list(NULL)
  s
}
