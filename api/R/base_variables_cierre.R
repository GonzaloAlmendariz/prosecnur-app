# =============================================================================
# Carga ya no crea ni edita variables calculadas (ADR 0153 §3, enmienda al 0106)
# =============================================================================
#
# Las variables calculadas se crean y se editan como indicadores, en Analítica,
# Indicadores (PUT /api/indicadores, router_indicadores.R). Carga las sigue
# leyendo (GET /api/carga/base-variables), declara las columnas propias y
# quita una calculada; POST /api/carga/base-variables/calculada responde 410
# con la causa y el destino. Los segmentos de cruce (ADR 0107) crean su
# calculada por su propio camino (`base_variables_guardar_calculada`, desde
# segmentos_cruce.R), que no pasa por esta ruta.

BASE_VARIABLES_DESTINO_INDICADORES <- "/analitica?pestana=indicadores&panel=nuevo-indicador"

#' Rechaza crear o editar una calculada desde Carga, con su causa
#' @keywords internal
base_variables_calculada_cerrada <- function(sid, base, cuerpo) {
  s <- session_get(sid)
  nombre_base <- .base_variables_base(s, base)
  nombre <- .origen_externo_chr((cuerpo %||% list())[["nombre"]])
  previas <- vapply(s$estudio$bases[[nombre_base]]$variables_calculadas %||% list(),
                    function(cv) .origen_externo_chr(cv[["nombre"]]), character(1))
  existe <- nzchar(nombre) && nombre %in% previas
  stop_api(410, "E_BASE_VARIABLE_CALCULADA_EN_INDICADORES",
           if (existe) "Las variables calculadas se editan en Analítica, Indicadores."
           else "Los indicadores se crean en Analítica, Indicadores.",
           details = list(base = nombre_base, nombre = nombre, existe = existe,
                          destino = BASE_VARIABLES_DESTINO_INDICADORES))
}

#' Una calculada que es el valor por caso de un indicador solo se quita en Indicadores
#'
#' Quitarla desde Carga dejaría al indicador sin su columna. 409 con la causa.
#' @keywords internal
.base_variables_no_es_de_indicador <- function(calcs, nombre) {
  hit <- Filter(function(cv) identical(.origen_externo_chr(cv[["nombre"]]), nombre) &&
                  nzchar(.origen_externo_chr(cv[["indicador"]])), calcs %||% list())
  if (length(hit)) {
    stop_api(409, "E_BASE_VARIABLE_CALCULADA_EN_INDICADORES", sprintf(
      "\"%s\" es el valor por caso del indicador \"%s\": se quita en Analítica, Indicadores.",
      nombre, .origen_externo_chr(hit[[1]][["indicador"]])),
      details = list(nombre = nombre, indicador = .origen_externo_chr(hit[[1]][["indicador"]]),
                     destino = BASE_VARIABLES_DESTINO_INDICADORES))
  }
  invisible(TRUE)
}
