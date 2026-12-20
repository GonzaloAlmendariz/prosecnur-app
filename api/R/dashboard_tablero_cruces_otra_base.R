# Cruces en una base que no es la activa de Analítica (levanta el límite del ADR 0151, enmienda del 2026-12-19).
#
# Antes, con la configuración de Analítica por base (ADR 0061), un cruce, un promedio por segmento o un mapa de una
# base que no era la activa fallaba con `E_TABLERO_BASE` (`cruce_fuera_de_la_activa`): la preparación de Cruces
# (`.analitica_cruces_preparar`) lee la configuración de la activa, y una base ajena habría salido con sus etiquetas,
# exclusiones y códigos especiales. El efecto en un estudio multiactor era que una base con varios públicos (la de
# docentes, administrativos y egresados) solo se podía mostrar en una barra que los junta a todos.
#
# Aquí la base de Cruces de otra base se arma con la configuración de ESA base, sobre la misma base que ya publica
# sus frecuencias (`fuente$data`: revisada, ponderada y sin columnas excluidas con su configuración, ver
# `.tablero_fuente_preparar`). Se aplican sus variables de cruce configuradas y sus exclusiones de categorías como
# lo haría Cruces con esa base activa (las exclusiones quitan filas de toda la base); sin variables configuradas,
# el segmento pedido entra solo y sin exclusiones, igual que en la activa. Una hija de repeats de otra base sigue
# sin cruzarse: su grano necesita el diseño de repeats que solo prepara Cruces de la activa.

#' ¿El cruce de esta fuente se arma con la configuración de su propia base?
#'
#' Sí cuando la configuración de Analítica es por base y la base no es la activa.
#' @keywords internal
.tablero_cruce_en_otra_base <- function(fuente) {
  activa <- fuente$activa %||% NA_character_
  !is.na(activa) && !identical(fuente$base, activa) && .analitica_config_es_por_base(fuente$sid)
}

#' Bases del estudio donde se calcula un cruce: todas menos las hijas de repeats que no son la activa
#' @keywords internal
.tablero_bases_con_cruce <- function(sid, activa = NULL) {
  info <- .tablero_bases_info(sid)
  activa <- activa %||% info$activa
  if (!.analitica_config_es_por_base(sid)) return(info$nombres)
  hijas <- info$nombres[!is.na(info$madre)]
  unique(c(setdiff(info$nombres, hijas), activa[!is.na(activa)]))
}

#' Preparación de Cruces de una base que no es la activa, con su configuración
#'
#' Devuelve la misma forma que `.tablero_fuente_cruces_preparar`.
#' @keywords internal
.tablero_fuente_cruces_de_otra_base <- function(fuente, segmento) {
  sid <- fuente$sid
  base <- fuente$base
  if (!base %in% .tablero_bases_con_cruce(sid, fuente$activa)) {
    .tablero_exigir_cruce_en_la_activa(fuente, segmento)
  }
  cfg <- .tablero_cfg_de_base(sid, base, fuente$activa)$cfg
  cc <- cfg$cruces %||% list()
  data <- fuente$data
  inst <- fuente$instrumento
  if (!segmento %in% names(data)) {
    stop_api(400, "E_TABLERO_VARIABLE",
             sprintf("La variable de segmento '%s' no está en la base analítica.", segmento),
             details = list(variable = segmento, base = base))
  }
  categoricas <- .analitica_categoricas(inst)
  if (!segmento %in% categoricas) {
    .tablero_consulta_error(
      sprintf("'%s' no sirve como segmento: Cruces solo parte por variables de selección única o múltiple.", segmento),
      variable = segmento)
  }
  # Las variables de cruce de esta base, como las filtra `.analitica_cruces_preparar`: categóricas y no excluidas.
  mapa <- .cruces_vars_parse(cc$cruces_vars)
  excluidas_cols <- .as_chr_vec(cfg$variables_excluidas)
  mapa <- mapa[names(mapa) %in% setdiff(intersect(names(mapa), categoricas), excluidas_cols)]
  mapa <- mapa[names(mapa) %in% names(data)]
  sin_configuracion <- !length(mapa)
  if (sin_configuracion) mapa <- stats::setNames(list(character(0)), segmento)
  data <- .excluir_cruce_rows(data, mapa)
  opciones <- .analitica_cruces_opciones(cc, version = cfg$version)
  list(
    data = data,
    sin_configuracion = sin_configuracion,
    ctx = .cruces_contexto_instrumento(inst),
    repeat_design = NULL,
    cruzar_configurado = names(mapa),
    excluidas = as.character(mapa[[segmento]] %||% character(0)),
    orden = as.character(opciones$orden_cruces %||% "desc"),
    ordinal_lists = fuente$ordinal_lists %||% character(0),
    notas = .notas_pie_normalizar(cfg$notas)
  )
}
