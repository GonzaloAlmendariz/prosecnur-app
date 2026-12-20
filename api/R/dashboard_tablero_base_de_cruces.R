# Aviso de una cifra con filtro cuya base no es la de Cruces (hallazgo M2 de la revisión metodológica del
# 2026-11-24; contrato E3, sección 22, pendiente 22.4).
#
# Al comparar, la app pide la cifra de cada grupo de dos maneras: el cruce (sus grupos salen de la tabla de
# Cruces) o, en una media, un promedio de escala, un conteo o una pregunta que el cruce no parte, la misma
# consulta con el filtro del grupo, que se resuelve sobre la base analítica (la de Frecuencias). Si Cruces quita
# casos (sus exclusiones de categorías, en cualquiera de sus variables de cruce, sacan esas filas de toda la base),
# el mismo grupo tiene dos bases: "Mujer, 640 casos" en la consulta por grupo y "Mujer, 538 casos" en las barras
# del cruce. El aviso de los grupos del cruce (`grupos_sobre_otra_base`, dashboard_tablero_cruce_otra_base.R) ya
# escribe las dos bases del Total; este escribe las dos bases de una cifra con filtro.
#
# Dónde va. En `avisos[]` de toda cifra con filtro (fijo de la página o del bloque, o del lector) de medida
# frecuencia, múltiple, media, conteo o promedio sin segmento: la consulta suelta, el bloque guardado, cada parte
# y los datos del paquete. Una cifra sin filtro no lo lleva: es el Total, y su comparación con los grupos ya la
# escribe el aviso del cruce. Un cruce y un promedio por segmento tampoco: se calculan sobre la base de Cruces.
#
# Forma: `{codigo: "base_de_cruces_distinta", mensaje, base_analitica, base_cruces}`.
#   base_analitica  la `base` que publica la cifra: casos sin ponderar con peso > 0 de la base analítica con el
#                   filtro; en una frecuencia, quienes respondieron (en una múltiple, quienes marcaron alguna
#                   opción); en una media, los casos válidos; en un conteo, los casos; en un promedio, quienes dieron
#                   una respuesta que entra al promedio. Nivel: el filtro entero.
#   base_cruces     la misma base, con la misma función y el mismo filtro, en la base que prepara Cruces.
#
# Cuándo va. Cuando Cruces tiene configurada alguna exclusión de categorías (sin ninguna, sus filas son las de la
# base analítica) y las dos bases, contadas, son distintas. En modo estricto no va si alguna de las dos es menor
# que `suprimir` o si su diferencia es menor que `suprimir`.
#
# Por qué aquí sí cuenta el tamaño de la diferencia (fila A2 del checklist del Dashboard; la regla, en
# `.tablero_casos_de_cruces_se_publican`, dashboard_tablero_casos_fuera.R). La decisión del dueño del producto del
# 2026-11-25 deja de proteger los conteos que salen restando bases publicadas y no dicen la respuesta de nadie. La
# diferencia de este aviso no es de esa clase: son los casos de las categorías excluidas dentro del filtro (con
# "Otro" excluido de sexo y el filtro de un nivel educativo, las personas de sexo "Otro" de ese nivel), una celda
# que la frecuencia con ese filtro suprime, y no sale de ninguna otra cifra: la base de Cruces con filtro solo la
# publica este aviso, porque un cruce con filtro no se publica cuando Cruces quita filas. El aviso hermano de un
# cruce sin filtro (`grupos_sobre_otra_base`) sí escribe los casos que Cruces quita, porque ahí salen restando la
# base del total y la del cruce, que se publican por diseño.

TABLERO_AVISO_BASE_DE_CRUCES <- "base_de_cruces_distinta"

#' Base que prepara Cruces para la base de la fuente, o NULL si sus filas son las de la base analítica
#'
#' Solo con alguna exclusión de categorías configurada en Cruces (`cruces_vars[].excluidas`). En otra base que la
#' activa, con la configuración por base, es su Cruces con su configuración (dashboard_tablero_cruces_otra_base.R);
#' una hija de repeats de otra base no se cruza. Se prepara una vez por fuente.
#' @keywords internal
.tablero_base_de_cruces_filas <- function(fuente) {
  clave <- "cruces::configurada"
  if (is.environment(fuente$cache) && !is.null(fuente$cache[[clave]])) return(fuente$cache[[clave]]$data)
  data <- NULL
  activa <- fuente$activa %||% NA_character_
  en_la_activa <- is.na(activa) || identical(fuente$base, activa) || !.analitica_config_es_por_base(fuente$sid)
  if (en_la_activa) {
    mapa <- .cruces_vars_parse(((.analitica_config_get(fuente$sid) %||% list())$cruces %||% list())$cruces_vars)
    if (any(lengths(mapa) > 0L)) {
      p <- .analitica_cruces_preparar(fuente$sid, modo = "estandar")
      if (is.null(p$vacio) && fuente$base %in% names(p$data_sources)) data <- p$data_sources[[fuente$base]]
    }
  } else if (fuente$base %in% .tablero_bases_con_cruce(fuente$sid, activa)) {
    # Otra base: su Cruces con su configuración (dashboard_tablero_cruces_otra_base.R).
    cfg <- .tablero_cfg_de_base(fuente$sid, fuente$base, activa)$cfg
    mapa <- .cruces_vars_parse(((cfg %||% list())$cruces %||% list())$cruces_vars)
    mapa <- mapa[names(mapa) %in% names(fuente$data)]
    if (any(lengths(mapa) > 0L)) {
      data <- tryCatch(.tablero_fuente_cruces_de_otra_base(fuente, names(mapa)[[1]])$data, api_error = function(e) NULL)
    }
  }
  if (is.environment(fuente$cache)) assign(clave, list(data = data), envir = fuente$cache)
  data
}

# La base de la cifra en otra tabla: la misma función que publica `base` en cada medida (dashboard_tablero_resolver.R).
.tablero_base_de_cruces_contar <- function(fuente, data, consulta, var, codigos) {
  sin_minimo <- list(suprimir = 0L, insuficiente = 0L)
  switch(consulta$medida,
    frecuencia = , multiple = .frecuencias_base_categorica(data, var, survey = fuente$survey,
                                                           orders_list = fuente$orders_list,
                                                           mostrar_todo = fuente$mostrar_todo,
                                                           codigos_solo_si_presentes = fuente$codigos_especiales),
    # La mediana cuenta los mismos casos válidos que la media.
    media = , mediana = .tablero_medida_media(fuente, data, var, sin_minimo)$base,
    conteo = .tablero_medida_conteo(fuente, data, consulta, sin_minimo)$base,
    # Promedio: quienes dieron una respuesta que entra (`codigos`), sobre la tabla de su frecuencia.
    promedio = {
      cr <- .tablero_medida_frecuencia(fuente, data, var, FALSE, sin_minimo, complementaria = FALSE)$crudo
      sum(cr$n[!is.na(cr$codigos) & cr$codigos %in% codigos])
    })
}

#' Aviso `base_de_cruces_distinta` de una cifra con filtro, o ninguno
#'
#' @param fuente Fuente del resolver. @param consulta Consulta normalizada de una variable (o conteo).
#' @param corte Corte efectivo de la cifra. @param out Resultado ya armado (`base`, `codigos`).
#' @param modo `.tablero_modo` de la fuente, con los umbrales del documento en estricto.
#' @return Lista con cero o un aviso.
#' @keywords internal
.tablero_base_de_cruces_aviso <- function(fuente, consulta, corte, out, modo) {
  if (!length(corte) || !consulta$medida %in% c("frecuencia", "multiple", "media", "mediana", "conteo", "promedio")) return(list())
  if (identical(consulta$medida, "promedio") && !is.null(consulta$cruce)) return(list())
  base_a <- suppressWarnings(as.integer(out$base))
  if (length(base_a) != 1L || is.na(base_a)) return(list())
  dc <- .tablero_base_de_cruces_filas(fuente)
  if (is.null(dc)) return(list())
  var <- if (length(consulta$variables)) consulta$variables[[1]] else NULL
  vars_corte <- vapply(corte, `[[`, "", "variable")
  # Una variable del filtro o de la cifra que Cruces no trae: no hay base de Cruces con que comparar.
  if (!all(vars_corte %in% names(dc)) || (!is.null(var) && !.has_var_or_dummies(dc, var))) return(list())
  base_c <- as.integer(.tablero_base_de_cruces_contar(fuente, .tablero_filtrar(dc, corte), consulta, var,
                                                      as.character(unlist(out$codigos))))
  if (identical(base_a, base_c)) return(list())
  if (!.tablero_casos_de_cruces_se_publican(base_a, base_c, corte, modo)) return(list())
  list(list(codigo = TABLERO_AVISO_BASE_DE_CRUCES, mensaje = .tablero_base_de_cruces_mensaje(base_a, base_c),
            base_analitica = base_a, base_cruces = base_c))
}

# "Esta cifra se calcula sobre la base analítica: 640 casos con este filtro. En Cruces el mismo filtro tiene 538,
# porque sus exclusiones de categorías quitan casos de toda la base; los grupos de un cruce se cuentan sobre esa base."
.tablero_base_de_cruces_mensaje <- function(base_a, base_c) {
  cifra <- .tablero_aviso_cifra; casos <- .tablero_aviso_casos   # dashboard_tablero_avisos_texto.R
  causa <- if (base_c < base_a) {
    sprintf("En Cruces el mismo filtro tiene %s, porque sus exclusiones de categorías quitan casos de toda la base", cifra(base_c))
  } else {
    sprintf("En Cruces el mismo filtro tiene %s, %s más", cifra(base_c), casos(base_c - base_a))
  }
  sprintf("Esta cifra se calcula sobre la base analítica: %s con este filtro. %s; los grupos de un cruce se cuentan sobre la base de Cruces.",
          casos(base_a), causa)
}
