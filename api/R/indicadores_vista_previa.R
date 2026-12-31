# =============================================================================
# Cifra de un indicador guardado o de un borrador (ADR 0153 §4), F2.2
# =============================================================================
#
# POST /api/indicadores/resumen recibe en `indicador` un id ("ind:<id>") o un
# borrador (el objeto del indicador, con su `caso` si lo tiene). Las dos formas
# terminan en la misma función de cifras (`indicadores_resumen`) sobre la misma
# data de Analítica, con el peso y la regla de significancia del estudio.
#
# Vista previa sin guardar (Gonzalo, 2026-12-01): un borrador se valida con la
# misma preparación que el PUT (`.indicadores_preparar_base`), así que responde
# los mismos 422 con su causa, y puede citar indicadores guardados (componentes
# de un índice, fuente de una clasificación, condición de base). No escribe:
# ni la clave `indicadores`, ni las calculadas de la base, ni `project_dirty`.
# Su valor por caso se calcula sobre una copia de la data de Analítica en
# memoria y se descarta con la respuesta.
#
# `dimension` del borrador no se valida en la vista previa: no cambia la cifra
# y el constructor puede tenerla en una dimensión que todavía no se guardó.

# Data de Analítica de una base, con el peso del estudio ya aplicado.
.indicadores_data_analitica <- function(sid, base) {
  fuentes <- .load_rp_sources(sid)
  cfg <- .analitica_get_config(sid)
  pond <- .analitica_ponderacion_apply_sources(sid, fuentes$data_sources, fuentes$inst_sources, cfg)
  data <- pond$data_sources[[base]]
  if (!is.data.frame(data)) {
    stop_api(409, "E_NO_RP_DATA", sprintf("La base \"%s\" no tiene base analítica preparada.", base))
  }
  list(data = data, inst = fuentes$inst_sources[[base]], cfg = cfg)
}

#' La cifra de un indicador ya resuelto, sobre la data de Analítica
#'
#' @param ind indicador normalizado del documento (con `columna`).
#' @param inds indicadores de la base, para resolver citas de la condición de base.
#' @param cv calculada que materializa su valor por caso, o NULL.
#' @param materializar TRUE en la vista previa: calcula la columna de `cv` sobre
#'   la copia en memoria de la data (las calculadas guardadas ya vienen
#'   materializadas en la lectura de Analítica).
#' @keywords internal
.indicadores_cifra_en_base <- function(sid, s, base, ind, inds, cv, grupo = NULL, cruce = NULL,
                                       distribucion = FALSE, materializar = FALSE) {
  fuente <- .indicadores_data_analitica(sid, base)
  data <- fuente$data
  if (isTRUE(materializar) && is.list(cv)) {
    data[[.origen_externo_chr(cv$nombre)]] <- base_variables_calcular(data, cv)
  }
  calcs <- s$estudio$bases[[base]]$variables_calculadas %||% list()
  listas <- .base_variables_con_lista(fuente$inst, s$estudio$bases[[base]]$variables_propias, calcs)
  ind <- .indicadores_base_condicion_resolver(ind, inds, listas$con_lista)
  significancia <- ((.analitica_cfg_para_base(sid, base, s) %||% fuente$cfg)$cruces %||% list())$significancia
  out <- indicadores_resumen(ind, data, grupo = .indicadores_grupo_de(data, grupo), cruce = cruce,
                             caso = cv, significancia = significancia, diseno = .sig_diseno_del_estudio(s)$clase)
  if (isTRUE(distribucion)) out$distribucion <- indicadores_distribucion(ind, data, caso = cv)
  out
}

#' Cifra de un borrador de indicador, sin escribir nada
#'
#' @param borrador el indicador como objeto: `id`, `tipo` y los campos de su
#'   tipo; `caso` si su valor por caso es una calculada. Un id que ya existe
#'   reemplaza al guardado solo en este cálculo.
#' @keywords internal
indicadores_resumen_borrador <- function(sid, base, borrador, grupo = NULL, cruce = NULL, distribucion = FALSE) {
  s <- session_get(sid)
  base <- .base_variables_base(s, base)
  if (!.indicadores_es_objeto(borrador) || !length(borrador)) {
    .indicadores_invalido("'indicador' debe ser el id de un indicador o el borrador del indicador como objeto.",
                          campo = "indicador")
  }
  id <- .indicadores_id(borrador$id, "indicador.id", list(base = base))
  borrador$dimension <- NULL
  contenido <- .indicadores_leer(s)$bases[[base]] %||% .indicadores_contenido_vacio()
  previos <- contenido$indicadores %||% list()
  k <- which(vapply(previos, function(i) identical(i$id, id), logical(1)))
  if (length(k)) previos[[k[[1]]]] <- borrador else previos[[length(previos) + 1L]] <- borrador
  contenido$indicadores <- previos
  prep <- .indicadores_preparar_base(s, base, contenido)
  inds <- prep$documento$bases[[base]]$indicadores
  ind <- Find(function(i) identical(i$id, id), inds)
  kc <- .indicadores_calculada_de(prep$calculadas, id)
  cv <- if (!is.na(kc)) prep$calculadas[[kc]] else NULL
  out <- .indicadores_cifra_en_base(sid, s, base, ind, inds, cv, grupo = grupo, cruce = cruce,
                                    distribucion = distribucion, materializar = TRUE)
  c(list(base = base, vista_previa = TRUE), out)
}
