# El nombre de un público en Gráficos, el mismo que usa el Dashboard
# =====================================================================
#
# Prueba con Acreditación y DCI (2026-12-20): el panorama, el radar, la brecha, la cobertura y el pie escribían la
# clave interna de la base ("Docentes_adm_egresados") aunque la base tuviera nombre en Carga, porque el render no
# conoce la sesión. El Dashboard ya resolvía el rótulo con `.tablero_rotulo_base` (palabra de Gráficos, alias de
# Carga, nombre derivado). Ahora el router calcula ese rótulo para cada base y lo pasa al render en la opción
# `prosecnur.rotulos_base` (base -> rótulo), que fijan el worker del PPT y del Word (`.sig_informe_preparar`) y la vista
# previa (`.sig_opciones_preview`). Las formas multibase piden el nombre a `.radar_mb_capitalizar` y `.base_rotulo`,
# que leen esa opción antes de derivar el nombre de la clave. Así un practicante no tiene que escribir el nombre de
# cada público a mano en cada lámina.

#' Rótulos de las bases de la sesión, como los escribe el Dashboard (`.tablero_rotulo_base`)
#' @return Lista nombrada base -> rótulo; vacía si la sesión no tiene bases.
#' @keywords internal
.graficos_rotulos_bases_sesion <- function(sid) {
  s <- tryCatch(session_get(sid, required = FALSE), error = function(e) NULL)
  if (is.null(s)) return(list())
  bases <- unique(c(names((s$estudio %||% list())$bases %||% list()), names(s$graficos_config_por_base %||% list())))
  bases <- bases[!is.na(bases) & nzchar(bases)]
  out <- list()
  for (b in bases) {
    r <- tryCatch(.tablero_rotulo_base(s, list(), b), error = function(e) NULL)
    rot <- trimws(as.character((r %||% list())$rotulo %||% "")[1])
    # El nombre derivado de la clave ("Docentes Adm Egresados") no es un nombre puesto: el render deriva el suyo, que
    # respeta la minúscula de los informes. Sí pasa el de una hija de repeticiones, que sale del instrumento.
    derivado <- tools::toTitleCase(gsub("_+", " ", trimws(b)))
    if (identical((r %||% list())$origen, "nombre") && identical(rot, derivado)) next
    if (!is.na(rot) && nzchar(rot)) out[[b]] <- rot
  }
  out
}

#' El rótulo declarado de cada elemento de `x` que sea la clave de una base; el resto queda igual
#' @keywords internal
.graficos_rotulo_base_declarado <- function(x) {
  x <- as.character(x)
  rot <- getOption("prosecnur.rotulos_base", NULL)
  if (!length(rot) || !length(x)) return(x)
  hay <- !is.na(x) & x %in% names(rot)
  x[hay] <- vapply(x[hay], function(b) as.character(rot[[b]])[1], "", USE.NAMES = FALSE)
  x
}
