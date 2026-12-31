# Contrato autoritativo de Carga > Revisión.
#
# La revisión se recompone siempre desde el par instrumento-data persistido. Si
# el caller declara `base_nombre`, esa base gobierna lectura y escritura sin
# cambiar `active_base`; sin nombre se conserva el comportamiento legacy.

.carga_review_scope_state <- function(s, base_nombre = NULL) {
  if (is.null(base_nombre) || !nzchar(base_nombre)) {
    cfg <- .analitica_config_sin_scope(s) %||% list()
    return(list(
      incluidas = unique(.as_chr_vec(cfg$variables_extra_incluidas)),
      revisadas = unique(.as_chr_vec(cfg$variables_extra_revisadas))
    ))
  }

  base <- ((s$estudio %||% list())$bases %||% list())[[base_nombre]] %||% list()
  cfg <- (s$analitica_config_por_base %||% list())[[base_nombre]] %||% list()
  # La única base de un estudio que no guarda por base tiene su configuración en
  # la global (analitica_config_lectura.R).
  cfg_estudio <- if (identical(.analitica_base_unica(s), base_nombre)) .analitica_config_sin_scope(s) %||% list() else list()
  list(
    incluidas = unique(c(
      .as_chr_vec(base$variables_extra_incluidas),
      .as_chr_vec(cfg$variables_extra_incluidas),
      .as_chr_vec(cfg_estudio$variables_extra_incluidas)
    )),
    revisadas = unique(c(
      .as_chr_vec(base$variables_extra_revisadas),
      .as_chr_vec(cfg$variables_extra_revisadas),
      .as_chr_vec(cfg_estudio$variables_extra_revisadas)
    ))
  )
}

.carga_review_handoff_flag <- function(s, base_nombre = NULL) {
  if (is.null(base_nombre) || !nzchar(base_nombre)) return(FALSE)
  base <- ((s$estudio %||% list())$bases %||% list())[[base_nombre]] %||% list()
  source_kind <- as.character(base$source_kind %||% "")[1]
  !is.na(source_kind) && nzchar(source_kind) &&
    .base_hygiene_is_monitoreo_kind(source_kind)
}

.carga_review_primary_base_names <- function(s) {
  bases <- ((s %||% list())$estudio %||% list())$bases %||% list()
  names(bases)[vapply(bases, function(base) {
    parent_base <- as.character(base$parent_base %||% "")[1]
    source_kind <- tolower(as.character(base$source_kind %||% "")[1])
    (is.na(parent_base) || !nzchar(parent_base)) &&
      (is.na(source_kind) || !identical(source_kind, "kobo_repeat"))
  }, logical(1))]
}

.carga_review_compatibility <- function(data, instrumento) {
  raw <- .carga_compatibility_payload(data, instrumento)
  list(
    applied = isTRUE(raw$applied),
    ok = isTRUE(raw$ok),
    status = as.character(raw$status %||% "incompatible")[1],
    missing_columns = as.character(raw$missing_columns %||% character(0)),
    extra_columns = as.character(raw$extra_columns %||% character(0)),
    matched_columns = as.integer(raw$matched_columns %||% 0L),
    expected_columns = as.integer(raw$expected_columns %||% 0L),
    n_missing = as.integer(raw$n_missing %||% length(raw$missing_columns %||% character(0))),
    n_extra = as.integer(raw$n_extra %||% length(raw$extra_columns %||% character(0))),
    message = as.character(raw$message %||% "")[1]
  )
}

.carga_review_choice_mapping <- function(sid, data, base_nombre = NULL) {
  s <- session_get(sid)
  confirmed_state <- if (!is.null(base_nombre) && nzchar(base_nombre)) {
    (((s$estudio %||% list())$bases %||% list())[[base_nombre]] %||% list())$choice_code_mapping %||%
      list()
  } else {
    s$choice_code_maps_confirmed %||% list()
  }
  pending_state <- if (is.null(base_nombre) || !nzchar(base_nombre)) {
    s$choice_code_maps_pending %||% list()
  } else {
    list()
  }
  normalized <- .carga_choice_code_maps_payload(attr(data, "xlsform_normalized") %||% list())

  has_pending <- length(pending_state$maps %||% list()) > 0L &&
    !isTRUE(pending_state$confirmed)
  is_confirmed <- isTRUE(confirmed_state$confirmed) &&
    length(confirmed_state$maps %||% list()) > 0L
  requires_confirmation <- !is_confirmed &&
    (isTRUE(normalized$requires_confirmation) || has_pending)
  maps <- if (is_confirmed) {
    confirmed_state$maps
  } else if (isTRUE(normalized$applied)) {
    normalized$maps %||% list()
  } else if (has_pending) {
    pending_state$maps
  } else {
    list()
  }
  n_questions <- if (is_confirmed) {
    confirmed_state$n_questions %||% length(maps)
  } else if (has_pending) {
    pending_state$n_questions %||% length(pending_state$maps)
  } else if (isTRUE(normalized$applied)) {
    normalized$n_questions %||% length(normalized$maps %||% list())
  } else {
    0L
  }

  list(
    applied = is_confirmed || isTRUE(normalized$applied) || has_pending,
    status = if (requires_confirmation) "pending" else if (is_confirmed) "confirmed" else "not_required",
    pending = requires_confirmation,
    requires_confirmation = requires_confirmation,
    n_questions = as.integer(n_questions),
    maps = maps
  )
}

.carga_review_reconciliation <- function(extra_df, incluidas, revisadas) {
  validas <- as.character(extra_df$name %||% character(0))
  incluidas <- intersect(validas, incluidas)
  revisadas <- intersect(validas, unique(c(revisadas, incluidas)))

  extra <- lapply(seq_len(nrow(extra_df)), function(i) {
    nombre <- extra_df$name[[i]]
    decision <- if (nombre %in% incluidas) {
      "include"
    } else if (nombre %in% revisadas) {
      "exclude"
    } else {
      "pending"
    }
    list(
      name = nombre,
      fill_pct = as.numeric(extra_df$fill_pct[[i]]),
      n_fill = as.integer(extra_df$n_fill[[i]]),
      kind = as.character(extra_df$kind[[i]]),
      decision = decision,
      personal = .reconciliacion_personal_payload(extra_df, i)
    )
  })
  decisions <- if (length(extra)) {
    vapply(extra, `[[`, character(1), "decision")
  } else {
    character(0)
  }

  list(
    extra = extra,
    n_extra = as.integer(length(extra)),
    n_incluidas = as.integer(sum(decisions == "include")),
    n_excluidas = as.integer(sum(decisions == "exclude")),
    n_pendientes = as.integer(sum(decisions == "pending")),
    reviewed = !any(decisions == "pending")
  )
}

# Traduce el hecho crudo a lo que la vista necesita mostrar. Devuelve NULL
# cuando no hay nada que avisar, para que el front no tenga que decidirlo.
.carga_review_procedencia <- function(data) {
  det <- tryCatch(detectar_versiones_formulario(data), error = function(e) NULL)
  if (is.null(det)) return(NULL)
  list(
    columna = det$columna,
    n_versiones = as.integer(det$n_versiones),
    n_casos_afectados = as.integer(det$n_casos_afectados),
    n_casos = as.integer(det$n_casos),
    version_vigente = det$vigente,
    versiones = det$versiones,
    mensaje = sprintf(
      paste("%d de %d casos se recolectaron con una versión anterior del formulario.",
            "Sus saltos y catálogos eran otros, así que lo que Validación reporte",
            "sobre ellos puede ser un artefacto de versión. Si el campo sigue abierto,",
            "conviene confirmar que todos hayan actualizado el formulario."),
      det$n_casos_afectados, det$n_casos
    )
  )
}

# Orden de opciones del editor en un import SurveyMonkey por API
# (`carga_sm_orden_editor.R`). Las omitidas son el dato que importa: esas
# preguntas quedaron con los códigos de la plataforma, no con los del
# formulario del editor. `editor_distinto`: el editor pide HOY otro orden que el
# fijado al importar (ADR 0099, decisión 7); la base no se recodifica, se avisa.
# Advierte, no bloquea: código y etiqueta siguen coherentes. NULL cuando la
# base no adoptó, omitió ni difiere en nada.
.carga_review_orden_editor <- function(base) {
  orden <- (base %||% list())$choice_order_editor %||% list()
  adoptadas <- as.character(unlist(orden$adoptadas %||% list(), use.names = FALSE))
  omitidas <- lapply(orden$omitidas %||% list(), function(o) list(
    variable = as.character(o$variable %||% "")[1],
    motivo = as.character(o$motivo %||% "")[1]
  ))
  distinto <- if (isTRUE(orden$editor_distinto)) {
    as.character(unlist(orden$editor_distinto_variables %||% list(), use.names = FALSE))
  } else {
    character(0)
  }
  if (!length(adoptadas) && !length(omitidas) && !length(distinto)) return(NULL)
  list(
    adoptadas = as.list(adoptadas),
    omitidas = omitidas,
    n_adoptadas = length(adoptadas),
    n_omitidas = length(omitidas),
    editor_distinto = as.list(distinto)
  )
}

.carga_review_filas <- function(x) lapply(x %||% list(), function(f) list(
  variable = as.character(f$variable %||% "")[1],
  etiqueta = as.character(f$etiqueta %||% "")[1]
))

.carga_review_opciones <- function(x) lapply(x %||% list(), function(o) list(
  variable = as.character(o$variable %||% "")[1],
  n = as.integer(o$n %||% 0L)[1]
))

.carga_review_n_opciones <- function(x) {
  as.integer(sum(vapply(x %||% list(), function(o) as.integer(o$n %||% 0L)[1], integer(1))))
}

# Fuentes de una base SurveyMonkey que junta varias encuestas (ADR 0099).
# Cada fuente distinta de la principal se emparejó por pregunta con la base:
# lo que quedó sin par (preguntas de la fuente que no entraron, preguntas de la
# base vacías para esas filas, preguntas ambiguas, opciones que quedaron
# vacías, un consentimiento sin par) se declara aquí, y también la fuente
# entera que quedó fuera por ser otro instrumento. `principal` declara las
# opciones de la encuesta principal que no estaban en su lista (también en
# bases de una sola encuesta). Advierte, no bloquea. NULL cuando no hay nada.
.carga_review_fuentes <- function(base) {
  fuentes <- (base %||% list())$sm_alineacion_fuentes %||% list()
  principal <- (base %||% list())$sm_opciones_sin_par_principal %||% list()
  if (!length(fuentes) && !length(principal)) return(NULL)
  list(
    fuentes = unname(lapply(fuentes, function(f) list(
      survey_id = as.character(f$survey_id %||% "")[1],
      titulo = as.character(f$titulo %||% "")[1],
      n_emparejadas = as.integer(f$n_emparejadas %||% 0L)[1],
      n_preguntas_base = as.integer(f$n_preguntas_base %||% 0L)[1],
      reordenada = isTRUE(f$reordenada),
      instrumento_distinto = isTRUE(f$instrumento_distinto),
      excluida = isTRUE(f$excluida),
      n_filas_excluidas = as.integer(f$n_filas_excluidas %||% 0L)[1],
      n_filas_incorporadas = as.integer(f$n_filas_incorporadas %||% 0L)[1],
      consentimiento_sin_par = isTRUE(f$consentimiento_sin_par),
      n_excluidas_consentimiento = as.integer(f$n_excluidas_consentimiento %||% 0L)[1],
      sin_par_fuente = .carga_review_filas(f$sin_par_fuente),
      sin_par_base = .carga_review_filas(f$sin_par_base),
      ambiguas = .carga_review_filas(f$ambiguas),
      n_opciones_sin_par = .carga_review_n_opciones(f$opciones_sin_par)
    ))),
    principal = if (length(principal)) {
      list(opciones_sin_par = .carga_review_opciones(principal),
           n_opciones_sin_par = .carga_review_n_opciones(principal))
    } else NULL
  )
}

# Columnas de opción múltiple que el normalizador no pudo leer (ítem 20 del
# checklist de Validación 2026-11-12): se conservan en la base, no entran a su
# pregunta y se avisan aquí con su causa. NULL cuando no hay ninguna. No entra en
# `ready`: avisa, no impide seguir.
.carga_review_opciones_sin_leer <- function(data) {
  info <- attr(data, "xlsform_normalized", exact = TRUE) %||% list()
  avisos <- info$opciones_sin_leer %||% list()
  if (!length(avisos)) return(NULL)
  columnas <- lapply(avisos, function(a) list(
    variable = as.character(a$variable %||% "")[1],
    columna = as.character(a$columna %||% "")[1],
    codigo = as.character(a$codigo %||% "")[1],
    motivo = as.character(a$motivo %||% "")[1],
    valores = as.list(as.character(a$valores %||% character(0))),
    n_con_dato = as.integer(a$n_con_dato %||% 0L)[1],
    causa = as.character(a$causa %||% "")[1]
  ))
  list(n = as.integer(length(columnas)), columnas = columnas)
}

# `con_propias = FALSE` lo usa el resumen de bases: las columnas propias no
# entran en `ready` y leerlas cuesta otra lectura de la base.
.carga_review_payload <- function(sid, base_nombre = NULL, con_propias = TRUE) {
  pair <- .carga_normalized_data_for_export(sid, base_nombre = base_nombre)
  s <- session_get(sid)
  scoped <- .carga_review_scope_state(s, pair$base_nombre)
  compatibility <- .carga_review_compatibility(pair$data, pair$instrumento)
  choice_mapping <- .carga_review_choice_mapping(sid, pair$data, pair$base_nombre)
  extra_df <- .reconciliacion_variables_extra(
    pair$data,
    pair$instrumento,
    monitoreo_handoff = .carga_review_handoff_flag(s, pair$base_nombre)
  )
  reconciliation <- .carga_review_reconciliation(
    extra_df,
    scoped$incluidas,
    scoped$revisadas
  )
  # Columnas fuera del formulario por su declaración, como Carga > Variables
  # (carga_review_propias.R). Es lo que pinta Revisión; `reconciliation` queda
  # para el diálogo de variables extra.
  propias <- if (isTRUE(con_propias)) {
    # Si Variables no puede leer la base, Revisión no afirma nada de sus
    # columnas (`propias` NULL) pero sigue publicando el resto.
    tryCatch(
      .carga_review_propias(sid, pair$base_nombre, extra_df, nrow(pair$data)),
      api_error = function(e) {
        message(sprintf("[carga_review] columnas propias sin leer: %s", conditionMessage(e)))
        NULL
      }
    )
  } else NULL

  # Procedencia: si la base se recolectó con más de una versión del formulario,
  # se avisa acá y no solo en Validación. En Validación la base ya está armada;
  # en Carga todavía se puede parar el campo y hacer que actualicen el
  # formulario antes de seguir encuestando. NO entra en `ready`: es una
  # advertencia sobre cómo se recolectó, no un impedimento para cargar.
  procedencia <- .carga_review_procedencia(pair$data)
  orden_editor <- if (nzchar(as.character(pair$base_nombre %||% "")[1])) {
    .carga_review_orden_editor(s$estudio$bases[[pair$base_nombre]])
  } else NULL
  # Fuentes emparejadas por pregunta (ADR 0099). Tampoco entra en `ready`.
  fuentes <- if (nzchar(as.character(pair$base_nombre %||% "")[1])) {
    .carga_review_fuentes(s$estudio$bases[[pair$base_nombre]])
  } else NULL

  list(
    base_nombre = pair$base_nombre,
    compatibility = compatibility,
    choice_mapping = choice_mapping,
    reconciliation = reconciliation,
    propias = propias,
    procedencia = procedencia,
    orden_editor = orden_editor,
    fuentes = fuentes,
    opciones_sin_leer = .carga_review_opciones_sin_leer(pair$data),
    # Códigos que la lista de su pregunta no tiene (carga_review_codigos_fuera.R). No entra en `ready`: Validación
    # decide qué hacer con ellos.
    codigos_fuera = tryCatch(
      .carga_review_codigos_resueltos(
        sid, pair$base_nombre, .carga_review_codigos_fuera(pair$data, pair$instrumento), pair$instrumento
      ),
      error = function(e) {
        message(sprintf("[carga_review] códigos fuera de lista sin leer: %s", conditionMessage(e)))
        NULL
      }
    ),
    # Las columnas fuera del formulario no impiden seguir: una sin declarar
    # queda fuera del análisis, que es lo que antes decidía "quedan fuera".
    ready = isTRUE(compatibility$ok) &&
      !isTRUE(choice_mapping$requires_confirmation) &&
      !isTRUE(choice_mapping$pending)
  )
}

.carga_review_set_reconciliation <- function(sid,
                                              base_nombre = NULL,
                                              incluidas = character()) {
  current <- .carga_review_payload(sid, base_nombre = base_nombre, con_propias = FALSE)
  validas <- vapply(
    current$reconciliation$extra,
    `[[`,
    character(1),
    "name"
  )
  pedidas <- unique(.as_chr_vec(incluidas))
  desconocidas <- setdiff(pedidas, validas)
  if (length(desconocidas)) {
    stop_api(
      400,
      "E_RECON_VAR_DESCONOCIDA",
      sprintf(
        "No se pueden incluir variables que no son extra reconciliables de la base: %s.",
        paste(desconocidas, collapse = ", ")
      ),
      details = list(
        desconocidas = as.list(desconocidas),
        validas = as.list(validas)
      )
    )
  }

  incluidas_scope <- intersect(validas, pedidas)
  revisadas_scope <- validas
  s <- session_get(sid)
  resolved_base <- current$base_nombre
  if (!is.null(resolved_base) && nzchar(resolved_base)) {
    base <- s$estudio$bases[[resolved_base]]
    base$variables_extra_incluidas <- as.list(incluidas_scope)
    base$variables_extra_revisadas <- as.list(revisadas_scope)
    s$estudio$bases[[resolved_base]] <- base
  }
  # La decisión llega a la configuración que Analítica lee para esa base: la
  # entrada por base, salvo en un estudio de una sola base que no guarda por
  # base, que lee la global. Escribir ahí la entrada por base dejaba dos lugares
  # vivos y, sin global, una sesión con solo el contenedor por base.
  en_su_base <- !is.null(resolved_base) && nzchar(resolved_base) &&
    (isTRUE(.analitica_config_es_por_base(sid)) || !identical(.analitica_base_unica(s), resolved_base))
  if (en_su_base) {
    configs <- s$analitica_config_por_base
    if (is.null(configs) || !is.list(configs)) configs <- list()
    cfg <- configs[[resolved_base]]
    if (is.null(cfg) || !is.list(cfg)) cfg <- .analitica_default_config()
    cfg$variables_extra_incluidas <- as.list(incluidas_scope)
    cfg$variables_extra_revisadas <- as.list(revisadas_scope)
    configs[[resolved_base]] <- cfg
    s$analitica_config_por_base <- configs
  } else {
    cfg <- .analitica_config_sin_scope(s)
    if (is.null(cfg) || !is.list(cfg)) cfg <- .analitica_default_config()
    cfg$variables_extra_incluidas <- as.list(incluidas_scope)
    cfg$variables_extra_revisadas <- as.list(revisadas_scope)
    s <- .analitica_config_sin_scope_escribir(s, cfg)
  }
  s <- .mark_project_dirty(s)
  .session_env[[sid]] <- s

  .carga_review_payload(sid, base_nombre = resolved_base)
}

.carga_review_confirm_choice_mapping <- function(sid, base_nombre = NULL) {
  s <- session_get(sid)
  bases <- ((s$estudio %||% list())$bases %||% list())
  requested <- as.character(base_nombre %||% "")[1]
  if (is.na(requested)) requested <- ""

  if (nzchar(requested) && is.null(bases[[requested]])) {
    stop_api(404, "E_BASE_NOT_FOUND", sprintf("Base '%s' no existe en el estudio.", requested))
  }
  if (!nzchar(requested) && length(bases)) {
    primarias <- .carga_review_primary_base_names(s)
    if (length(primarias) != 1L) {
      stop_api(
        400,
        "E_BASE_REQUIRED",
        "Indica base_nombre para confirmar el mapeo en un estudio con varias bases primarias."
      )
    }
    requested <- primarias[[1]]
  }

  scope <- if (nzchar(requested)) requested else NULL
  current <- .carga_review_payload(sid, base_nombre = scope, con_propias = FALSE)
  if (identical(current$choice_mapping$status, "confirmed")) {
    return(.carga_review_payload(sid, base_nombre = scope))
  }
  maps <- current$choice_mapping$maps %||% list()
  if (!length(maps)) return(.carga_review_payload(sid, base_nombre = scope))

  confirmed_at <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  mapping <- list(
    version = 1L,
    confirmed = TRUE,
    confirmed_at = confirmed_at,
    n_questions = as.integer(current$choice_mapping$n_questions %||% length(maps)),
    maps = maps
  )
  s <- session_get(sid)
  if (!is.null(scope)) {
    s$estudio$bases[[scope]]$choice_code_mapping <- mapping
    s <- .mark_project_dirty(s)
    .session_env[[sid]] <- s
  } else {
    .carga_store_choice_code_maps(
      sid,
      list(
        applied = TRUE,
        requires_confirmation = FALSE,
        n_questions = mapping$n_questions,
        maps = maps
      ),
      confirmed = TRUE
    )
  }

  .carga_review_payload(sid, base_nombre = scope)
}

.carga_review_blockers <- function(review) {
  blockers <- character(0)
  if (!isTRUE(review$compatibility$applied)) blockers <- c(blockers, "pair_unavailable")
  if (isTRUE(review$compatibility$applied) && !isTRUE(review$compatibility$ok)) {
    blockers <- c(blockers, "incompatible")
  }
  if (isTRUE(review$choice_mapping$requires_confirmation) ||
      isTRUE(review$choice_mapping$pending)) {
    blockers <- c(blockers, "choice_mapping_pending")
  }
  unique(blockers)
}

.carga_review_summary_payload <- function(sid) {
  s <- session_get(sid)
  primarias <- .carga_review_primary_base_names(s)
  items <- lapply(primarias, function(base_nombre) {
    review <- tryCatch(
      .carga_review_payload(sid, base_nombre = base_nombre, con_propias = FALSE),
      error = function(e) NULL
    )
    blockers <- if (is.null(review)) "pair_unavailable" else .carga_review_blockers(review)
    list(
      base_nombre = base_nombre,
      ready = !length(blockers),
      blockers = blockers
    )
  })
  n_ready <- as.integer(sum(vapply(items, function(item) isTRUE(item$ready), logical(1))))
  n_bases <- as.integer(length(items))
  list(
    bases = items,
    n_bases = n_bases,
    n_ready = n_ready,
    n_blocked = as.integer(n_bases - n_ready),
    all_ready = n_bases > 0L && identical(n_ready, n_bases)
  )
}
