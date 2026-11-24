# analitica_config_lectura.R: dónde vive la configuración de Analítica cuando el
# estudio NO la guarda por base (ADR 0061), y cómo se lee sin coincidencia
# parcial.
#
# Dos defectos medidos el 2026-11-23 sobre un estudio de una sola base:
#
# 1. `s$analitica_config` con `$`. Si la sesión no tiene el nombre
#    `analitica_config` y sí `analitica_config_por_base`, R resuelve el `$` por
#    coincidencia parcial y devuelve el contenedor por base entero. `GET
#    /api/analitica/config` lo entregaba como si fuera la configuración
#    (`{default: {...}}`) y el autosave lo guardaba de vuelta anidado. Toda
#    lectura de la clave global pasa por `.analitica_config_global()`, que usa
#    `[[..., exact = TRUE]]`.
#
# 2. Dos lugares vivos. Carga, Revisión guardaba las variables extra en
#    `analitica_config_por_base[[base]]` siempre que el cliente nombrara la
#    base, también en un estudio de una sola base, que lee y escribe la global.
#    Quedaba una entrada por base que Analítica no leía y que
#    `.analitica_cfg_para_base()` prefería sobre la global.
#
# Regla (complementa el ADR 0061, no lo cambia):
#
# - Estudio que guarda por base (`.analitica_config_es_por_base()`): sin cambios.
#   Cada base lee y escribe la suya y no hereda la global.
# - Estudio de UNA sola base que no guarda por base: la configuración es la
#   global. Si no hay global y su única base tiene entrada propia, esa entrada
#   es la configuración del estudio: tiene un solo dueño posible, así que no hay
#   atribución que adivinar (que es lo que el ADR 0061 prohíbe en el sentido
#   contrario, de la global hacia una base). La primera escritura la sube a la
#   global y retira la entrada por base: queda un solo lugar vivo.
# - Estudio de varias bases que no guarda por base (integradas, o sin topología
#   declarada): sin cambios. La entrada propia de una base sigue mandando para
#   esa base en `.analitica_cfg_para_base()`.

# Configuración global, leída por nombre exacto. NULL si la sesión no la tiene.
.analitica_config_global <- function(s) {
  if (!is.list(s)) return(NULL)
  s[["analitica_config", exact = TRUE]]
}

# Nombre de la única base del estudio, o "" si el estudio no tiene exactamente una.
.analitica_base_unica <- function(s) {
  bases <- names(((s %||% list())[["estudio", exact = TRUE]] %||% list())$bases %||% list())
  if (length(bases) == 1L && !is.na(bases) && nzchar(bases)) bases else ""
}

# Entrada por base de la única base del estudio, o NULL.
.analitica_config_de_base_unica <- function(s) {
  unica <- .analitica_base_unica(s)
  if (!nzchar(unica)) return(NULL)
  configs <- s[["analitica_config_por_base", exact = TRUE]]
  if (!is.list(configs)) return(NULL)
  cfg <- configs[[unica, exact = TRUE]]
  if (is.list(cfg)) cfg else NULL
}

# Configuración de un estudio que no guarda por base: la global y, a falta de
# ella, la entrada de su única base. NULL si no hay ninguna (el llamador decide
# el valor por defecto).
.analitica_config_sin_scope <- function(s) {
  .analitica_config_global(s) %||% .analitica_config_de_base_unica(s)
}

# Escribe `cfg` como configuración de un estudio que no guarda por base y
# devuelve la sesión mutada. En un estudio de una sola base retira la entrada
# por base de esa base, que deja de tener lector.
.analitica_config_sin_scope_escribir <- function(s, cfg) {
  s["analitica_config"] <- list(cfg)
  unica <- .analitica_base_unica(s)
  configs <- s[["analitica_config_por_base", exact = TRUE]]
  if (nzchar(unica) && is.list(configs) && !is.null(configs[[unica, exact = TRUE]])) {
    configs[[unica]] <- NULL
    s["analitica_config_por_base"] <- list(configs)
  }
  s
}
