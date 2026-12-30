# graficos_miniaturas.R — vista previa de lámina con caché por huella, miniaturas en lote y vista previa asíncrona
# (F6 §5.3 «Punto de estado y miniaturas de 60 láminas», riesgo 7 «render sólo de la lámina activa, cola cancelable,
# caché por hash»). Contrato congelado: docs/qa/contrato-miniaturas-preview-f6-2026-10-11.md.
#
# `/api/graficos/preview-slide` armaba el mini-PPTX dentro del proceso de plumber (hasta ~2 min con cargas grandes) y lo
# cacheaba en sesión con una llave que no miraba los datos: cambiar una etiqueta o una ponderación devolvía, durante cinco
# minutos, la lámina vieja. Aquí:
#   - el motor de la vista previa (mismo pipeline del export: `reporte_ppt_plan` con un mini-plan) se separa del router
#     para que lo llamen igual el endpoint síncrono y el worker `callr` de los jobs;
#   - la caché vive en disco, en `<sesión>/cache/miniaturas/<huella>/` (artefacto DERIVADO de sesión: nunca entra al .pulso
#     ni a state.rds, no se exporta al lado del proyecto), con la huella de graficos_miniaturas_hash.R;
#   - el PPTX es la entrada; el raster (por calidad, partes y renderer) y la miniatura PNG son productos derivados de esa
#     entrada, de modo que la miniatura del lote y la vista previa de la lámina activa comparten el render.
# Audiencia: interna del editor. Las guías de depuración heredadas (`debug_ph`) tampoco se hornean en la vista previa: el
# visor tiene su capa de guías (F6, «Guías de la lámina»), que se prende y apaga sin redibujar; horneadas, aparecían
# con todas las guías apagadas y no había cómo quitarlas. El entregable tampoco las lleva (D17, `/ppt`).

# ---- Contexto: todo lo que el render lee ------------------------------------------------------------------------------

#' Contexto de una lámina para la vista previa
#'
#' Función pura: recibe lo ya resuelto y devuelve el contexto con su huella (`hash`). Es lo que viaja al worker.
#' @keywords internal
.mini_contexto <- function(slide, folio = 1L, scope = "active_base", base = "", data_sources, inst_sources,
                           presets_json = list(), paletas = list(), icon_registry = list(), template_pptx = NA_character_,
                           template_id = "generic_16_9", profile_id = "", auto_otros_slides = FALSE,
                           opciones_motor = .mini_opciones_motor(), huella_fuentes = NULL, huella_estandar = NULL,
                           version_paquete = NULL) {
  ctx <- list(
    slide = slide,
    slide_id = as.character(slide$id %||% "")[1],
    tipo = as.character(slide$tipo %||% "")[1],
    folio = as.integer(folio %||% 1L),
    scope = scope,
    base = as.character(base %||% "")[1],
    bases = names(data_sources) %||% character(),
    data_sources = data_sources,
    inst_sources = inst_sources,
    presets_json = presets_json %||% list(),
    paletas = paletas %||% list(),
    icon_registry = icon_registry %||% list(),
    template_pptx = template_pptx,
    template_id = template_id,
    profile_id = profile_id,
    auto_otros_slides = isTRUE(auto_otros_slides),
    opciones_motor = opciones_motor,
    huella_fuentes = huella_fuentes %||% .mini_huella_fuentes(data_sources, inst_sources),
    huella_estandar = huella_estandar %||% .mini_huella_estandar(),
    version_paquete = version_paquete %||% .mini_version_paquete()
  )
  ctx$hash <- as.character(.mini_hash_lamina(ctx))
  ctx
}

#' Fuentes que lee la vista previa según el scope, o 409 si no sirven
#' @keywords internal
.graficos_preview_fuentes <- function(sid, parsed) {
  scope <- tolower(trimws(as.character(parsed$scope %||% "")[1]))
  consolidado <- identical(scope, "consolidated")
  # Paridad con el export consolidado (graficos_consolidado_preflight): mismo orden de releases y mismas reglas
  # metodológicas del catálogo (excluir_opciones, eligible_if). Sin catálogo, el orden de siempre.
  marco <- if (isTRUE(consolidado)) .graficos_consolidado_marco(sid) else NULL
  fuentes <- if (isTRUE(consolidado)) {
    .graficos_consolidado_sources(sid, if (length(marco$source_order)) marco$source_order else NULL)
  } else {
    .graficos_processing_sources(sid)
  }
  if (!.graficos_sources_usable(fuentes$data_sources, fuentes$inst_sources)) {
    stop_api(
      409,
      "E_NO_VALID_RP_DATA",
      if (isTRUE(consolidado)) {
        "Las fuentes procesadas del consolidado no están disponibles o quedaron incompletas."
      } else {
        .graficos_base_error(
          sid,
          paste(
            "La fuente procesada para Gráficos no está disponible o quedó incompleta.",
            "Vuelve a aplicar la codificación o recarga la base desde Fase 1."
          )
        )
      }
    )
  }
  fuentes$consolidado <- isTRUE(consolidado)
  fuentes$reglas_metodologia <- marco$rules %||% list()
  fuentes
}

#' Lo común a todas las láminas de un pedido: fuentes, config efectiva, plantilla, presets, íconos y paletas
#'
#' Se calcula una sola vez por pedido (un lote de 60 láminas no resuelve 60 veces las fuentes ni su huella).
#' @keywords internal
.graficos_preview_comun <- function(sid, parsed, fuentes) {
  cfg <- if (isTRUE(fuentes$consolidado)) {
    .graficos_preview_config_consolidada(sid, parsed$config %||% parsed$graficos_config)
  } else {
    .graficos_effective_config(sid, parsed$config %||% parsed$graficos_config)
  }
  delivery <- .graficos_delivery_options(
    cfg,
    profile_id = parsed$profile_id %||% parsed$profileId,
    template_id = parsed$template_id %||% parsed$templateId
  )
  template_pptx <- .graficos_resolve_template_pptx(config = cfg, profile_id = delivery$profile_id,
                                                   template_id = delivery$template_id)
  # H1 (usabilidad del editor): la regla inclusiva y los rótulos cortos del estudio, como el job de PPT y Word de la base
  # activa (graficos_inclusivo.R). El export consolidado no la aplica, así que su vista previa tampoco.
  inc <- .inclusivo_preparar_preview(fuentes$data_sources, fuentes$inst_sources, cfg$paletas %||% list(),
                                     cfg$plan$rotulos_cortos, activo = !isTRUE(fuentes$consolidado))
  fuentes$data_sources <- inc$data_sources; fuentes$inst_sources <- inc$inst_sources
  formato_base <- .graficos_formato_base(cfg$presets %||% list(), delivery$profile_id,
                                         .lam_plantilla_de_cliente(template_pptx, delivery$template_id))
  list(
    sid = sid,
    acnur_cache = new.env(parent = emptyenv()),   # contexto de cada fuente para la base ACNUR, una vez por pedido
    plan_slides = cfg$plan$slides %||% list(),
    rotulos_cortos_mapa = inc$mapa,
    inclusivo = !isTRUE(fuentes$consolidado),
    antetitulo_seccion = isTRUE(unlist(.graficos_estilo_cliente_validos(cfg$estilo_cliente)$antetitulo_seccion)),
    scope = if (isTRUE(fuentes$consolidado)) "consolidated" else "active_base",
    base = if (isTRUE(fuentes$consolidado)) "" else .graficos_active_base_name(sid),
    data_sources = fuentes$data_sources,
    inst_sources = fuentes$inst_sources,
    huella_fuentes = .mini_huella_fuentes(fuentes$data_sources, fuentes$inst_sources),
    huella_estandar = .mini_huella_estandar(),
    version_paquete = .mini_version_paquete(),
    opciones_motor = .graficos_preview_opciones_motor(sid, cfg$plan$preguntas_clave, if (isTRUE(fuentes$consolidado)) "" else .graficos_active_base_name(sid),
                                                      plan = cfg$plan),
    # Presets con canvas y SIN las guías heredadas: las del visor son una capa aparte (ver cabecera).
    # El texto y el lugar de la base, del formato (graficos_formato_base.R): las dos claves no llegan al motor.
    formato_base = formato_base,
    presets_json = .enriquecer_presets(.graficos_formato_informe_presets(.graficos_formato_base_presets(cfg$presets %||% list(), formato_base), cfg$estilo_cliente), NULL),
    paletas = inc$paletas %||% list(),
    icon_registry = .graficos_icon_registry(sid, cfg),
    template_pptx = template_pptx,
    template_id = delivery$template_id,
    profile_id = delivery$profile_id,
    auto_otros_slides = delivery$auto_otros_slides,
    reglas_metodologia = fuentes$reglas_metodologia %||% list()
  )
}

#' Config de la vista previa consolidada: la misma que usa el export (`graficos_consolidado_start`)
#'
#' El export dibuja con la config que le llega o, si no, con el borrador consolidado, ambos en forma portable, y NUNCA con
#' la config de la base activa: `.graficos_effective_config` haría deep-merge sobre ella y filtraría a la vista previa
#' decisiones que el borrador no declara (p. ej. `presets.<familia>.excluir_opciones`).
#' @keywords internal
.graficos_preview_config_consolidada <- function(sid, override = NULL) {
  override <- .as_json_list(override)
  base <- if (is.list(override) && length(override)) {
    if (.graficos_is_obj(override$config)) override$config else override
  } else {
    graficos_consolidado_draft_get(sid)$config
  }
  cfg <- .graficos_consolidado_portable_config(base, session_get(sid)$files %||% list())
  cfg$multi_actor_comparisons <- TRUE
  cfg
}

#' Contexto de una lámina dentro de un pedido: antetítulo heredado, folio real y refs calificadas con la base activa
#' @keywords internal
.graficos_preview_lamina_ctx <- function(comun, slide, folio_pedido = NULL) {
  # El mini-plan no tiene el separador vigente: sin esto la lámina salía sin antetítulo (F6.0b.2, inventario parte C).
  slide <- .preview_con_antetitulo(slide, comun$plan_slides, isTRUE(comun$antetitulo_seccion))
  # G2: un índice sin capítulos escritos los toma de los separadores del plan; el mini-plan no los tiene y caía a la
  # lámina antigua de cinco focos, distinta de la que exporta.
  slide <- .preview_con_capitulos(slide, comun$plan_slides)
  slide <- .preview_con_numero_seccion(slide, comun$plan_slides)   # todo separador salía "CAPÍTULO 1"
  # K2: el folio real de la lámina en el plan (o el que mande el cliente); el mini-plan la numeraba «1».
  folio <- .preview_folio(comun$plan_slides, slide$id, folio_pedido)
  avisos_previos <- character(0)
  if (identical(comun$scope, "consolidated")) {
    # La lámina como la dibuja el export consolidado: metodología del catálogo + normalización del plan.
    entregable <- .graficos_consolidado_plan_entregable(list(slides = list(slide)), comun$reglas_metodologia)
    slide <- entregable$plan$slides[[1]]
    # Más el aviso de denominador cero que el preflight agrega, sólo de las reglas cuyas refs toca esta lámina.
    refs <- unlist(lapply(slide$payload %||% list(), function(g) {
      if (is.list(g) && !is.null(g$graficador)) .graficos_collect_refs_from_args(g$args %||% list()) else character(0)
    }), use.names = FALSE)
    reglas <- Filter(function(rule) rule$ref %in% refs, comun$reglas_metodologia %||% list())
    avisos_previos <- unique(c(
      as.character(unlist(entregable$warnings)),
      .graficos_consolidado_denominator_warnings(list(data_sources = comun$data_sources), reglas)
    ))
  }
  slide <- .graficos_calificar_refs_plan(list(slides = list(slide)), comun$base)$slides[[1]]
  # Con el perfil ACNUR, la base del informe de la plantilla, como en el export (graficos_acnur_lamina_a_mano.R).
  if (!is.null(comun$sid)) slide <- .graficos_acnur_base_lamina(comun$sid, slide, comun$profile_id, comun$base, comun$acnur_cache %||% new.env(), comun$plan_slides, comun$formato_base)
  if (isTRUE(comun$inclusivo)) slide <- .inclusivo_preparar_lamina(slide, comun$rotulos_cortos_mapa %||% character(0))   # H1
  ctx <- .mini_contexto(
    slide = slide, folio = folio, scope = comun$scope, base = comun$base,
    data_sources = comun$data_sources, inst_sources = comun$inst_sources,
    presets_json = comun$presets_json, paletas = comun$paletas, icon_registry = comun$icon_registry,
    template_pptx = comun$template_pptx, template_id = comun$template_id, profile_id = comun$profile_id,
    auto_otros_slides = comun$auto_otros_slides, opciones_motor = comun$opciones_motor,
    huella_fuentes = comun$huella_fuentes, huella_estandar = comun$huella_estandar,
    version_paquete = comun$version_paquete
  )
  ctx$avisos_previos <- avisos_previos
  capitulo <- .preview_capitulo(comun$plan_slides, slide$id, comun$presets_json)   # el capítulo del pie, si el informe lo pide (lamina_pie_capitulo.R)
  if (!is.null(capitulo)) { ctx$capitulo <- capitulo; ctx$hash <- .mini_digest(list(as.character(ctx$hash), capitulo)) }
  if (.preview_orden_publicos(comun$plan_slides, slide$id)) { ctx$orden_publicos <- TRUE; ctx$hash <- .mini_digest(list(as.character(ctx$hash), "orden_publicos")) }   # lamina_orden_publicos.R
  # Las láminas de origen del cierre con hallazgos, calificadas como la lámina (graficos_cierre_hallazgos.R). Entran en
  # la huella: si cambia una lámina de origen, la miniatura del cierre se rehace.
  if (identical(as.character(slide$tipo %||% "")[1], "p_slide_cierre_hallazgos")) {
    ctx$plan_slides <- .graficos_calificar_refs_plan(list(slides = comun$plan_slides), comun$base)$slides
    ctx$hash <- as.character(.mini_hash_lamina(ctx))
  }
  ctx
}

# ---- Motor: el mini-PPTX de una lámina --------------------------------------------------------------------------------

#' ¿Un argumento vacío (NULL, largo 0, lista de un NULL, NA escalar)?
#' @keywords internal
.mini_vacio <- function(v) {
  is.null(v) ||
    length(v) == 0L ||
    (length(v) == 1L && is.list(v) && is.null(v[[1]])) ||
    (length(v) == 1L && is.atomic(v) && is.na(v))
}

#' Reconstruye la lámina del editor como objeto del DSL (`p_slide_*`), contando los gráficos que quedaron vacíos
#'
#' Es el rebuild que vivía inline en `/preview-slide` (promueve el título del gráfico a `overrides$titulo`), movido aquí
#' sin cambios para que el worker lo use igual. `conteo` (environment) acumula `pedidos` y un `motivo` por gráfico
#' pedido (`NA` si se espera que dibuje; ver `.mini_motivo_grafico`): una lámina cuyos gráficos pedidos salieron todos
#' vacíos es `sin_datos`.
#' @param fuentes `list(data_sources, inst_sources)` que recibirá el motor; con `NULL` no se diagnostican refs ni n = 0.
#' @keywords internal
.mini_rebuild_slide <- function(s0, icon_registry = list(), conteo = NULL, fuentes = NULL) {
  # Como al exportar (`.graficos_rebuild_slide_json`): dos gráficos unidos por una dependencia salen con su llave.
  s0 <- .dependencia_como_lamina(s0)
  slide_registry <- stats::setNames(
    lapply(.slide_names(), function(nm) list(grafs = setdiff(.slide_slots(nm), "icono"))),
    .slide_names()
  )
  graficador_registry <- .graf_names()
  as_list_shallow <- function(x) {
    if (is.null(x)) return(NULL)
    if (is.list(x)) return(x)
    as.list(x)
  }
  contar <- function(campo) if (is.environment(conteo)) conteo[[campo]] <- (conteo[[campo]] %||% 0L) + 1L
  anotar <- function(motivo) if (is.environment(conteo)) conteo$motivos <- c(conteo$motivos, motivo)
  promote_graph_title <- function(args, fn) {
    args <- .graficos_normalize_rebuild_aliases(args, fn)
    if (!("titulo" %in% names(args)) || !("overrides" %in% names(formals(fn)))) return(args)
    title_value <- args$titulo
    has_title <- !(.mini_vacio(title_value) ||
                     (length(title_value) == 1L && is.character(title_value) && !nzchar(trimws(title_value))))
    if (!isTRUE(has_title)) return(args)
    overrides <- as_list_shallow(args$overrides) %||% list()
    override_title <- overrides$titulo %||% NULL
    has_override_title <- !(.mini_vacio(override_title) ||
                              (length(override_title) == 1L && is.character(override_title) &&
                                 !nzchar(trimws(override_title))))
    if (!isTRUE(has_override_title)) overrides$titulo <- as.character(title_value)[1]
    args$overrides <- overrides
    args$titulo <- NULL
    args
  }
  rebuild_graf <- function(g) {
    if (is.null(g)) return(NULL)
    # NA = lamina borrador rectangularizada (nzchar(NA) es TRUE): sin este
    # guard el export completo moria con "Graficador no registrado: NA".
    graf_ref <- as.character(g$graficador %||% NA_character_)[1]
    if (is.na(graf_ref) || !nzchar(trimws(graf_ref))) return(NULL)
    contar("pedidos")
    graficador_name <- .graficos_resolve_graficador_name(g$graficador, graficador_registry)
    retiro <- .graficos_retirado_resolver(graficador_name, .graficos_unwrap_scalar_refs(g$args %||% list()))   # ADR 0137
    if (identical(retiro$accion, "blanco")) {
      anotar("tipo_retirado")
      return(retiro$elemento)
    }
    if (identical(retiro$accion, "redirigir")) { graficador_name <- retiro$graficador; g$args <- retiro$args }
    if (!(graficador_name %in% graficador_registry)) stop(sprintf("Graficador no registrado: %s", g$graficador))
    fn <- getExportedValue("prosecnurapp", graficador_name)
    args <- .graficos_unwrap_scalar_refs(g$args %||% list())
    args <- .graficos_drop_blank_optional_refs(args)
    if (.graficos_args_missing_required_ref(args, graficador_name)) {
      anotar("borrador_incompleto")
      return(.graficos_blank_graph_element())
    }
    args <- promote_graph_title(args, fn)
    args <- args[names(args) %in% names(formals(fn))]
    args <- args[!vapply(args, .mini_vacio, logical(1))]
    if (.graficos_args_faltan_requeridos(fn, args)) {
      anotar("borrador_incompleto")
      return(.graficos_blank_graph_element())
    }
    el <- .graficos_retirado_marcar(.dumbbell_construir_desde_plan(fn, args, graficador_name), retiro)   # grupos que no sirven: sólo su lámina
    anotar(.mini_motivo_grafico(args, el, fuentes))
    el
  }
  s0 <- as.list(s0)
  tipo0 <- as.character(s0$tipo %||% "")
  if (!nzchar(tipo0) || !(tipo0 %in% names(slide_registry))) stop(sprintf("Tipo de slide inválido: %s", tipo0))
  payload <- as_list_shallow(s0$payload) %||% list()
  payload <- lapply(payload, function(v) if (is.list(v) && length(v) == 1 && is.null(names(v))) v[[1]] else v)
  for (slot_name in slide_registry[[tipo0]]$grafs) {
    if (!is.null(payload[[slot_name]])) payload[[slot_name]] <- rebuild_graf(as_list_shallow(payload[[slot_name]]))
  }
  fn <- getExportedValue("prosecnurapp", tipo0)
  payload <- .graficos_normalize_payload_icon(payload, fn, tipo0, icon_registry = icon_registry)
  payload <- .graficos_payload_con_meta(payload)
  payload <- payload[names(payload) %in% names(formals(fn))]
  payload <- payload[!vapply(payload, .mini_vacio, logical(1))]
  payload <- .graficos_fill_blank_graf_slots(payload, fn, slide_registry[[tipo0]]$grafs)
  .graficos_slide_con_id(do.call(fn, payload), s0$id)
}

#' Arma el mini-PPTX de una lámina con el motor del export
#'
#' @return `list(avisos, graficos_pedidos, graficos_vacios)`. Los `[PULSO-AVISO]` del motor vuelven con la vista previa en
#'   vez de perderse en stderr (F6.0b.1).
#' @keywords internal
.mini_render_pptx <- function(ctx, out_path) {
  presets <- if (length(ctx$presets_json)) .build_presets(ctx$presets_json) else NULL
  sig_previa <- .sig_informe_activar(ctx$opciones_motor[["prosecnur.sig_informe"]]); on.exit(options(sig_previa), add = TRUE)   # ADR 0128
  rot_previa <- options(prosecnur.rotulos_base = ctx$opciones_motor[["prosecnur.rotulos_base"]]); on.exit(options(rot_previa), add = TRUE)   # graficos_rotulo_publico.R
  inf_previa <- .informe_activar(ctx$opciones_motor[["prosecnur.informe"]]); on.exit(options(inf_previa), add = TRUE)   # G8 y G12
  ctx$slide <- .sig_slide_como_leer(ctx$slide)
  palette_env <- .graficos_palette_env(ctx$paletas %||% list(), parent = environment())
  conteo <- new.env(parent = emptyenv())
  slide_r <- .mini_rebuild_slide(ctx$slide, icon_registry = ctx$icon_registry, conteo = conteo,
                                 fuentes = list(data_sources = ctx$data_sources, inst_sources = ctx$inst_sources))
  # El cierre con hallazgos lee sus cifras de otras láminas: el mini-plan no las tiene (graficos_cierre_hallazgos.R).
  origen <- .cierre_plan_preview(ctx$slide, ctx$plan_slides, function(s) .mini_rebuild_slide(s, icon_registry = ctx$icon_registry))
  if (length(origen)) { op_cierre <- options(prosecnur.cierre_plan = origen); on.exit(options(op_cierre), add = TRUE) }
  op_cap <- options(prosecnur.lam_capitulo_previa = ctx$capitulo, prosecnur.lam_orden_publicos_previa = ctx$orden_publicos); on.exit(options(op_cap), add = TRUE)   # capítulo del pie (lamina_pie_capitulo.R)
  # Cada degradación al canvas «Sin datos» señala `pulso_lamina_degradada` (reporte_plan_condiciones.R): se cuentan por
  # la condición, no por el texto del aviso.
  degradados <- 0L
  sin_respuestas <- 0L
  r <- .preview_con_avisos(.preview_con_folio(withCallingHandlers(reporte_ppt_plan(
    data = ctx$data_sources,
    instrumento = ctx$inst_sources,
    path_ppt = out_path,
    presets = presets,
    plan = do.call(p_plan, list(slides = list(slide_r))),
    env_diapos = palette_env,
    template_pptx = ctx$template_pptx,
    template_id = ctx$template_id,
    auto_otros_slides = ctx$auto_otros_slides,
    mensajes_progreso = FALSE
  ), pulso_lamina_degradada = function(cnd) {
    # `pulso_grafico_sin_datos` (embudo `.blank_canvas`) hereda de esta clase con motivo «sin_respuestas_validas».
    if (identical(cnd$motivo, "sin_respuestas_validas")) sin_respuestas <<- sin_respuestas + 1L else degradados <<- degradados + 1L
  }), ctx$folio))
  c(list(avisos = r$avisos), .mini_resumen_graficos(conteo$pedidos %||% 0L, conteo$motivos, degradados, sin_respuestas))
}

#' Por qué un gráfico pedido no va a dibujar datos, diagnosticado sobre las fuentes que recibe el motor
#'
#' «variable_fuera_de_base»: alguna ref del gráfico no está en los datos de su base (el motor lo degradará al canvas
#' «Sin datos»). «n0»: los filtros del gráfico dejan 0 casos —se filtra con `.apply_named_filters_safe`, el mismo filtro
#' del motor—; el graficador dibuja «Sin datos para mostrar» sin avisar. Refs sin base en un estudio multibase no se
#' diagnostican (`NA`).
#' @return `NA` (se espera que dibuje) o el motivo.
#' @keywords internal
.mini_motivo_grafico <- function(args, el, fuentes) {
  ds <- (fuentes %||% list())$data_sources %||% list()
  if (is.data.frame(ds)) ds <- list(.base = ds)
  if (!length(ds)) return(NA_character_)
  refs <- .graficos_collect_refs_from_args(args)
  # `base$*` (láminas de resumen) no es una variable: está en la base si la base está (ADR 0135).
  comodin <- grepl("\\$\\*$", refs)
  if (any(comodin & !sub("\\$\\*$", "", refs) %in% names(ds))) return("variable_fuera_de_base")
  refs <- refs[!comodin]
  if (!length(refs)) return(NA_character_)
  calificar <- function(r) {
    if (grepl("$", r, fixed = TRUE)) return(r)
    if (length(ds) == 1L) paste0(names(ds)[[1]], "$", r) else NA_character_
  }
  q <- vapply(refs, calificar, character(1), USE.NAMES = FALSE)
  q <- q[!is.na(q)]
  if (!length(q)) return(NA_character_)
  src <- list(data_sources = ds, inst_sources = (fuentes %||% list())$inst_sources %||% list())
  if (is.list(src$inst_sources) && !is.null(src$inst_sources$survey)) src$inst_sources <- stats::setNames(list(src$inst_sources), names(ds)[[1]])
  ctxs <- lapply(q, function(r) tryCatch(.graficos_consolidado_ref_context(r, src), error = function(e) NULL))
  if (any(vapply(ctxs, function(x) is.list(x) && "data" %in% unlist(x$missing_in), logical(1)))) return("variable_fuera_de_base")
  df <- ds[[ctxs[[1]]$source %||% ""]]
  if (!is.data.frame(df)) return(NA_character_)
  filtros <- if (is.list(el) && length(el$filtros)) el$filtros else (args$filtros %||% list())
  # Mismo filtro que el motor, pero distinguiendo la columna ausente (que `.apply_named_filters_safe` vuelve 0 filas con
  # un warning): un filtro sobre una variable que no está en la base es «variable_fuera_de_base», no «n0».
  n <- tryCatch(nrow(.apply_named_filters(df, filters = filtros, arg_name = "filtros")),
                pulso_filter_missing_column = function(cnd) -1L,
                error = function(e) NA_integer_)
  if (identical(n, -1L)) return("variable_fuera_de_base")
  if (!is.na(n) && n == 0L) "n0" else NA_character_
}

#' Resumen de los gráficos de una lámina: pedidos, vacíos y motivos
#'
#' Vacíos = los diagnosticados en el rebuild (`borrador_incompleto`, `tipo_retirado`, `variable_fuera_de_base`, `n0`) más las
#' degradaciones que el motor señaló sin diagnóstico previo (`degradado`). Una ref fuera de la base ya se degrada por sí
#' misma: esas señales no se cuentan dos veces.
#' @keywords internal
.mini_resumen_graficos <- function(pedidos, motivos, degradados = 0L, sin_respuestas = 0L) {
  motivos <- as.character(motivos %||% character(0))
  diagnosticados <- motivos[!is.na(motivos)]
  # Las señales que ya explica un diagnóstico previo no se cuentan dos veces: una ref fuera de la base degrada
  # (`pulso_lamina_degradada`) o cae al canvas vacío; un n = 0 cae al canvas vacío (`pulso_grafico_sin_datos`).
  con_senal <- sum(diagnosticados %in% c("variable_fuera_de_base", "n0"))
  extra_degradado <- max(0L, as.integer(degradados) - sum(diagnosticados == "variable_fuera_de_base"))
  extra_total <- max(0L, as.integer(degradados) + as.integer(sin_respuestas) - con_senal)
  extra_sin_respuestas <- max(0L, extra_total - extra_degradado)
  vacios <- min(as.integer(pedidos), length(diagnosticados) + extra_total)
  lista <- unique(c(diagnosticados, if (extra_degradado > 0L) "degradado",
                    if (extra_sin_respuestas > 0L) "sin_respuestas_validas"))
  list(graficos_pedidos = as.integer(pedidos), graficos_vacios = as.integer(vacios), graficos_motivos = lista)
}

# ---- Caché en disco -------------------------------------------------------------------------------------------------

#' Raíz de la caché de miniaturas de una sesión (`<tempdir>/prosecnur/<sid>/cache/miniaturas`)
#' @keywords internal
.mini_cache_raiz <- function(sid) {
  s <- session_get(sid)
  raiz <- file.path(s$dir, "cache", "miniaturas")
  dir.create(raiz, recursive = TRUE, showWarnings = FALSE)
  raiz
}

#' Escribe `path` de forma atómica: `escribir(tmp)` y luego rename (un lector concurrente o un job cancelado nunca dejan
#' una entrada a medias)
#' @keywords internal
.mini_escribir_atomico <- function(path, escribir) {
  tmp <- paste0(path, ".tmp-", Sys.getpid(), "-", paste(sample(c(letters, 0:9), 8, TRUE), collapse = ""))
  on.exit(if (file.exists(tmp)) unlink(tmp, force = TRUE), add = TRUE)
  escribir(tmp)
  if (!file.exists(tmp)) return(invisible(FALSE))
  ok <- file.rename(tmp, path)
  if (!isTRUE(ok)) ok <- file.copy(tmp, path, overwrite = TRUE)
  invisible(isTRUE(ok))
}

#' Rutas de una entrada de caché
#' @keywords internal
.mini_entrada <- function(raiz, hash) {
  dir <- file.path(raiz, hash)
  list(dir = dir, pptx = file.path(dir, sprintf("preview_%s.pptx", hash)), meta = file.path(dir, "meta.rds"))
}

#' Metadatos de una entrada si su PPTX y su meta existen; `NULL` si no
#' @keywords internal
.mini_entrada_leer <- function(raiz, hash) {
  e <- .mini_entrada(raiz, hash)
  if (!file.exists(e$pptx) || !file.exists(e$meta)) return(NULL)
  meta <- tryCatch(readRDS(e$meta), error = function(err) NULL)
  if (!is.list(meta) || !identical(meta$hash, hash)) return(NULL)
  meta
}

#' Id del renderer con que se rasteriza (la llave del raster: otro renderer, otros píxeles)
#' @keywords internal
.mini_renderer_id <- function() {
  st <- tryCatch(.preview_renderer_status(), error = function(e) list(available = FALSE))
  if (!isTRUE(st$available)) return(NA_character_)
  gsub("[^A-Za-z0-9_-]", "-", paste(st$renderer %||% "x", st$rasterizer %||% "x", sep = "_"))
}

#' Asegura el mini-PPTX de la entrada (render si falta)
#' @return `list(meta, cache = "hit"|"miss")`.
#' @keywords internal
.mini_asegurar_pptx <- function(ctx, raiz) {
  meta <- .mini_entrada_leer(raiz, ctx$hash)
  if (!is.null(meta)) return(list(meta = meta, cache = "hit"))
  e <- .mini_entrada(raiz, ctx$hash)
  dir.create(e$dir, recursive = TRUE, showWarnings = FALSE)
  out <- NULL
  .mini_escribir_atomico(e$pptx, function(tmp) {
    tmp_pptx <- paste0(tmp, ".pptx")
    on.exit(unlink(tmp_pptx, force = TRUE), add = TRUE)
    out <<- .mini_render_pptx(ctx, tmp_pptx)
    file.rename(tmp_pptx, tmp)
  })
  if (!file.exists(e$pptx)) stop("El motor no escribió el mini-PPTX de la vista previa.", call. = FALSE)
  partes <- .preview_partes(e$pptx)
  meta <- list(
    hash = ctx$hash, slide_id = ctx$slide_id, tipo = ctx$tipo, folio = ctx$folio,
    avisos = unique(c(ctx$avisos_previos %||% character(0), out$avisos %||% character(0))), partes = partes,
    graficos_pedidos = out$graficos_pedidos, graficos_vacios = out$graficos_vacios,
    graficos_motivos = out$graficos_motivos %||% character(0),
    sha256_pptx = .mini_sha256_archivo(e$pptx),
    creado = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  )
  .mini_escribir_atomico(e$meta, function(tmp) saveRDS(meta, tmp, version = 3))
  list(meta = meta, cache = "miss")
}

#' Raster de las partes de una entrada, compartido entre la vista previa y la miniatura
#'
#' Llave: calidad, número máximo de partes y renderer. Una miniatura (1 parte) reutiliza el raster de 6 partes que ya armó
#' la vista previa de la lámina activa. Un raster incompleto (renderer caído, timeout) no se guarda: se reintenta.
#' @return `list(slide_previews, cache = "hit"|"miss"|"sin_renderer", motivo)`; `slide_previews` lleva el atributo
#'   `truncado`; `motivo` dice por qué no hay imagen de la parte 1 (`.PREVIEW_MOTIVOS_SIN_IMAGEN`) o es `NA`.
#' @keywords internal
.mini_asegurar_raster <- function(raiz, hash, meta, quality = "quick", max_partes = 1L, renderer_id = .mini_renderer_id()) {
  vacio <- structure(list(), truncado = FALSE)
  if (is.na(renderer_id)) return(list(slide_previews = vacio, cache = "sin_renderer", motivo = "renderer_ausente"))
  e <- .mini_entrada(raiz, hash)
  ruta <- function(m) file.path(e$dir, sprintf("raster_%s_%d_%s.rds", quality, as.integer(m), renderer_id))
  n_partes <- as.integer(meta$partes$n %||% 1L)
  candidatos <- if (as.integer(max_partes) == 1L) c(1L, 6L) else as.integer(max_partes)
  for (m in candidatos) {
    p <- ruta(m)
    if (!file.exists(p)) next
    sp <- tryCatch(readRDS(p), error = function(err) NULL)
    if (!is.list(sp) || !length(sp)) next
    if (m != as.integer(max_partes)) {
      truncado <- n_partes > as.integer(max_partes)
      sp <- sp[seq_len(min(length(sp), as.integer(max_partes)))]
      attr(sp, "truncado") <- truncado
    }
    return(list(slide_previews = sp, cache = "hit", motivo = NA_character_))
  }
  sp <- .render_pptx_preview_partes(e$pptx, n_partes, preview_quality = quality, max_partes = as.integer(max_partes))
  completo <- length(sp) > 0L && !any(vapply(sp, is.null, logical(1)))
  if (isTRUE(completo)) .mini_escribir_atomico(ruta(max_partes), function(tmp) saveRDS(sp, tmp, version = 3))
  list(slide_previews = sp, cache = "miss", motivo = .preview_motivo_publico(attr(sp, "motivo")))
}

#' Ancho de la miniatura del lote, en px. El raster de la vista previa (2133×1200, ~263 KB) en una caja de 96×54 px eran
#' ~17 MB por sesión con 67 láminas (medido por el frontend, ec3434a); la vista previa de la lámina activa no cambia.
#' @keywords internal
.MINIATURA_ANCHO <- 480L

#' Reduce un PNG a `ancho` px (alto proporcional) promediando bloques de píxeles: determinista, sin dependencias nuevas
#' @param bytes PNG en crudo.
#' @return PNG reducido en crudo (o el original si ya es más angosto o no se puede leer).
#' @keywords internal
.mini_reducir_png <- function(bytes, ancho = .MINIATURA_ANCHO) {
  img <- tryCatch(png::readPNG(bytes), error = function(e) NULL)
  if (is.null(img)) return(bytes)
  if (length(dim(img)) == 2L) img <- array(img, c(dim(img), 1L))
  h0 <- dim(img)[[1]]; w0 <- dim(img)[[2]]
  if (w0 <= ancho) return(bytes)
  w <- as.integer(ancho)
  h <- max(1L, as.integer(round(h0 * w / w0)))
  gr <- pmin(h, floor((seq_len(h0) - 1) * h / h0) + 1)
  gc <- pmin(w, floor((seq_len(w0) - 1) * w / w0) + 1)
  nr <- tabulate(gr, h); nc <- tabulate(gc, w)
  out <- array(0, c(h, w, dim(img)[[3]]))
  for (k in seq_len(dim(img)[[3]])) {
    m <- rowsum(img[, , k], gr, reorder = TRUE)
    m <- t(rowsum(t(m), gc, reorder = TRUE))
    out[, , k] <- m / outer(nr, nc)
  }
  png::writePNG(out)
}

#' PNG de la miniatura (parte 1) escrito junto a la entrada: el raster de la vista previa reducido a `.MINIATURA_ANCHO`
#'
#' Se deriva de forma determinista del raster cacheado y se escribe una vez por huella: lo servido después desde caché es
#' byte a byte ese archivo.
#' @return Ruta del PNG o `NA` si no hay raster.
#' @keywords internal
.mini_miniatura_png <- function(raiz, hash, slide_previews, quality = "quick", renderer_id = .mini_renderer_id()) {
  if (is.na(renderer_id) || !length(slide_previews) || is.null(slide_previews[[1]])) return(NA_character_)
  e <- .mini_entrada(raiz, hash)
  png <- file.path(e$dir, sprintf("miniatura_%s_%s_w%d.png", quality, renderer_id, .MINIATURA_ANCHO))
  if (file.exists(png)) return(png)
  b64 <- sub("^data:image/png;base64,", "", slide_previews[[1]]$png_base64 %||% "")
  if (!nzchar(b64)) return(NA_character_)
  .mini_escribir_atomico(png, function(tmp) writeBin(.mini_reducir_png(jsonlite::base64_dec(b64)), tmp))
  if (file.exists(png)) png else NA_character_
}

#' Resuelve una lámina contra la caché: PPTX y, si se pidió, raster
#'
#' Es lo que llaman el endpoint síncrono y el worker. Con la entrada ya en caché no toca el motor.
#' @param opts `list(preview_quality, render_slide_preview, preview_partes)`.
#' @keywords internal
.mini_resolver <- function(ctx, raiz, opts) {
  pptx <- .mini_asegurar_pptx(ctx, raiz)
  # La poda va por mtime del directorio: tocarlo en cada uso la vuelve LRU.
  try(Sys.setFileTime(.mini_entrada(raiz, ctx$hash)$dir, Sys.time()), silent = TRUE)  # best effort: sin mtime sólo poda antes
  raster <- if (isTRUE(opts$render_slide_preview)) {
    .mini_asegurar_raster(raiz, ctx$hash, pptx$meta, quality = opts$preview_quality %||% "quick",
                          max_partes = if (isTRUE(opts$preview_partes)) 6L else 1L)
  } else {
    list(slide_previews = structure(list(), truncado = FALSE), cache = "no_pedido")
  }
  list(hash = ctx$hash, pptx = .mini_entrada(raiz, ctx$hash)$pptx, meta = pptx$meta,
       slide_previews = raster$slide_previews, motivo_sin_imagen = .preview_motivo_publico(raster$motivo),
       cache = list(pptx = pptx$cache, raster = raster$cache))
}

#' Poda la caché a las `max` entradas usadas más recientemente (opción `pulso.miniaturas_cache_max`, 400 por defecto; fuera
#' del prefijo `prosecnur.*` para no entrar en la huella)
#' @keywords internal
.mini_cache_podar <- function(raiz, max = getOption("pulso.miniaturas_cache_max", 400L)) {
  max <- as.integer(max)
  dirs <- list.dirs(raiz, full.names = TRUE, recursive = FALSE)
  if (length(dirs) <= max) return(invisible(0L))
  mt <- file.info(dirs)$mtime
  viejas <- dirs[order(mt, decreasing = TRUE)][-seq_len(max)]
  unlink(viejas, recursive = TRUE, force = TRUE)
  invisible(length(viejas))
}

# ---- Artefactos registrados (file store de la sesión) ------------------------------------------------------------------

#' Registra un archivo de la caché en el file store, reutilizando el `file_id` si la misma llave ya se registró
#'
#' El índice llave → file_id vive en `graficos_preview_cache` (caché runtime, strippeada al guardar el .pulso): pedir dos
#' veces la misma lámina devuelve el mismo `file_id`, como hasta hoy.
#' @keywords internal
.mini_registrar <- function(sid, clave, path, kind, original_name = NULL) {
  indice <- session_get(sid)$graficos_preview_cache %||% list()
  if (!is.list(indice)) indice <- list()
  previo <- indice[[clave]]
  if (is.list(previo) && is.character(previo$file_id)) {
    meta <- tryCatch(get_file(sid, previo$file_id), error = function(e) NULL)
    if (!is.null(meta) && identical(meta$path, path) && file.exists(path)) {
      indice[[clave]]$cached_at <- as.numeric(Sys.time())
      session_set(sid, "graficos_preview_cache", indice)
      return(meta)
    }
  }
  meta <- .register_output_file(sid, kind, path, original_name = original_name, marca_dirty = FALSE)   # derivado (R12-3)
  indice[[clave]] <- list(file_id = meta$file_id, size = meta$size, cached_at = as.numeric(Sys.time()))
  if (length(indice) > 512L) {
    t <- vapply(indice, function(v) if (is.list(v) && is.numeric(v$cached_at)) v$cached_at else 0, numeric(1))
    indice <- indice[order(t, decreasing = TRUE)][seq_len(512L)]
  }
  session_set(sid, "graficos_preview_cache", indice)
  meta
}

#' Respuesta de `/preview-slide` (misma forma de siempre, más `hash` y `cache`)
#' @param r Resultado de `.mini_resolver()`.
#' @param opts Opciones del pedido (`include_images`, `render_slide_preview`, `preview_formas`…).
#' @keywords internal
.graficos_preview_respuesta <- function(sid, r, opts, tipo, folio) {
  meta_file <- .mini_registrar(sid, r$hash, r$pptx, "graficos_preview",
                               original_name = .export_filename(sid, "graficos_preview", "pptx"))
  slide_previews <- r$slide_previews
  partes <- r$meta$partes
  partes$truncado <- isTRUE(attr(slide_previews, "truncado"))
  slide_preview <- if (length(slide_previews) && !is.null(slide_previews[[1]])) {
    slide_previews[[1]][setdiff(names(slide_previews[[1]]), "indice")]
  } else {
    NULL
  }
  attr(slide_previews, "truncado") <- NULL
  .preview_con_formas(list(
    ok = TRUE,
    file_id = meta_file$file_id,
    filename = meta_file$original_name,  # ADR 0133 (fase 5)
    size = meta_file$size,
    type = "pptx",
    images = if (isTRUE(opts$include_images)) .extract_pptx_images(r$pptx) else list(),
    slide_preview = slide_preview %||% NA,
    # Por qué no hay imagen (graficos_preview_reintento.R); NA si la hay. La UI no confunde un timeout con «sin LibreOffice».
    motivo_sin_imagen = if (is.null(slide_preview)) .preview_motivo_publico(r$motivo_sin_imagen) else NA_character_,
    partes = partes,
    slide_previews = slide_previews,
    avisos = r$meta$avisos %||% character(0),
    folio = folio,
    hash = r$hash,
    graficos = .mini_graficos_publico(r$meta),
    cache = r$cache
  ), r$pptx, tipo, isTRUE(opts$preview_formas))
}

#' Vista previa síncrona de una lámina (lo que corre `/preview-slide`)
#' @keywords internal
.graficos_preview_sincrona <- function(sid, parsed, fuentes, opts) {
  force(opts)  # validado ANTES del render: un E_BAD_* no puede volverse E_PREVIEW_FAILED dentro del tryCatch
  comun <- .graficos_preview_comun(sid, parsed, fuentes)
  ctx <- .graficos_preview_lamina_ctx(comun, parsed$slide, parsed$folio)
  raiz <- .mini_cache_raiz(sid)
  r <- tryCatch(.mini_resolver(ctx, raiz, opts), error = function(e) {
    stop_api(400, "E_PREVIEW_FAILED",
             sprintf("No se pudo generar el preview: %s", .graficos_base_error(sid, conditionMessage(e))))
  })
  .mini_cache_podar(raiz)
  .graficos_preview_respuesta(sid, r, opts, ctx$tipo, ctx$folio)
}
