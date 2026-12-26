# session_schema.R — Censo del esquema de claves de sesión del .pulso.
#
# CONTRATO: clave de sesión nueva (top-level de `.session_env[[sid]]`) ⇒ fila
# nueva en `session_schema()`, en el MISMO commit. Si la clave es `persistible`
# implica además pensar migración/back-compat en `load_pulso` (los .pulso ya
# guardados no la traen; los nuevos la llevarán para siempre). El gate vive en
# tests/testthat/test-session-schema.R.
#
# ¿Por qué existe? `build_pulso` serializa a state.rds TODO lo que esté en la
# sesión salvo strips explícitos (`.pulso_strip_caches`). El esquema del .pulso
# era implícito: cualquier módulo podía agregar una clave y quedaba persistida
# sin que nadie lo decidiera. Este censo lo vuelve explícito, al estilo del
# registro hermano de errores (errors_registry.R): tabla LITERAL revisable en
# el diff + escáner AST + gate. NO cambia el comportamiento de persistencia.
#
# Alcance del censo (reglas explícitas):
# - El escáner AST (`.session_schema_escanear_claves`) cubre los setters de
#   claves top-level con clave literal: `session_set()`, `session_set_cache()`
#   (misma escritura sin marcar project_dirty), `.analitica_status_set()`
#   y `.graficos_status_set()` (los dos últimos delegan en session_set con la
#   clave que reciben, así que el literal vive en el call site del wrapper).
# - Claves con nombre construido (paste0/paste) se modelan por PATRÓN
#   (tipo = "patron", regex explícita). No se persiguen instancias.
# - Escrituras directas (`s$clave <- ...; .session_env[[sid]] <- s`) no son
#   censables por el escáner sin falsos positivos masivos; se registran con
#   origen = "directa" como documentación. El gate NO se pone rojo por una
#   escritura directa nueva, pero sí por lo que el save toca: toda clave que
#   `.pulso_strip_caches` asigna debe estar censada (segundo test del gate).
# - El scope de validación por base (`estudio$bases[[b]]$validacion$*`) y el
#   estado de codificación (`codif_por_base[[b]]$*`) son sub-esquemas anidados:
#   acá se censan sus claves top-level (`estudio`, `codif_por_base`) con nota.
#
# Categorías:
# - persistible    — viaja en state.rds y sobrevive el round-trip save/load.
# - cache_stripped — el save la resetea (NULL/list()/FALSE), total o
#                    condicionalmente (ver nota); se re-deriva al load.
# - interna        — infraestructura del ciclo de vida sesión/proyecto: exenta
#                    de project_dirty en session_set y/o reescrita por
#                    build_pulso/load_pulso (id, dir, project_path, ...).
#
# Columnas: clave (literal o regex) | tipo (literal|patron) | categoria |
# modulo (archivo dueño en api/R) | origen (session_set|directa|bootstrap) |
# nota (vacía si no hay nada que advertir).

# Setters censables de claves top-level de sesión.
.session_schema_setters <- c("session_set", "session_set_cache", ".analitica_status_set", ".graficos_status_set")

# Escáner AST: devuelve data.frame(clave, archivo) con una fila por llamada a
# un setter censable cuya clave es un string literal. Se camina el AST parseado
# (no regex sobre texto) para no confundir comentarios ni llamadas multilínea;
# mismo enfoque que .errores_escanear_codigos en errors_registry.R.
.session_schema_escanear_claves <- function(dir_r) {
  archivos <- .fuentes_r_con(dir_r, .session_schema_setters)
  # El propio censo y el registro de errores contienen literales que no son
  # escrituras reales: fuera del alcance.
  archivos <- archivos[!basename(archivos) %in% c("session_schema.R", "errors_registry.R")]
  acumulado <- list()
  caminar <- function(e, archivo) {
    if (is.call(e)) {
      fn <- e[[1]]
      if (is.name(fn) && as.character(fn) %in% .session_schema_setters && length(e) >= 3L) {
        lst_e <- as.list(e)
        nm <- names(lst_e)
        clave_arg <- if (!is.null(nm) && "key" %in% nm) lst_e[["key"]] else e[[3]]
        if (is.character(clave_arg) && length(clave_arg) == 1L) {
          acumulado[[length(acumulado) + 1L]] <<- data.frame(
            clave = clave_arg, archivo = archivo, stringsAsFactors = FALSE
          )
        }
        # Clave no literal: familia dinámica, cubierta por filas tipo "patron".
      }
    }
    if (is.call(e) || is.pairlist(e)) {
      lst <- as.list(e)
      for (i in seq_along(lst)) {
        # El símbolo vacío (argumento faltante, ej. x[, 1]) revienta al
        # evaluarse; single-bracket + unname lo detecta aun si viene nombrado.
        if (identical(unname(lst[i]), list(quote(expr = )))) next
        if (!is.null(lst[[i]])) caminar(lst[[i]], archivo)
      }
    }
    invisible()
  }
  for (path in archivos) {
    # Un archivo que no parsea rompe load_all() mucho antes que este censo.
    exprs <- tryCatch(parse(path, keep.source = FALSE), error = function(e) NULL)
    if (is.null(exprs)) next
    for (ex in exprs) caminar(ex, basename(path))
  }
  if (!length(acumulado)) {
    return(data.frame(clave = character(0), archivo = character(0), stringsAsFactors = FALSE))
  }
  do.call(rbind, acumulado)
}

# Censo de lo que el save toca: extrae del cuerpo de `.pulso_strip_caches` (y
# de `.pulso_sanitize_graficos_consolidado_state`, que aquella invoca) toda
# asignación cuyo objetivo cuelga de `s`. Devuelve data.frame(clave, reset):
# reset = TRUE cuando el objetivo es top-level (`s$clave <- ...`) y el RHS es
# un reset literal (NULL, list() vacío o FALSE) — esas claves NO sobreviven el
# round-trip y deben censarse como cache_stripped. Las asignaciones anidadas o
# con RHS calculado son saneos parciales (la clave persiste, sanitizada).
.session_schema_claves_strip <- function() {
  cuerpos <- list(
    body(.pulso_strip_caches),
    body(.pulso_sanitize_graficos_consolidado_state)
  )
  acumulado <- list()
  # Raíz de una cadena de accesos `$`/`[[`: el símbolo más a la izquierda.
  raiz <- function(e) {
    while (is.call(e) && length(e) >= 2L &&
           as.character(e[[1]])[1] %in% c("$", "[[", "[")) {
      e <- e[[2]]
    }
    e
  }
  es_reset <- function(rhs) {
    if (is.null(rhs)) return(TRUE)
    if (identical(rhs, FALSE)) return(TRUE)
    if (is.call(rhs) && identical(as.character(rhs[[1]])[1], "list") && length(rhs) == 1L) return(TRUE)
    FALSE
  }
  # `s <- .session_state_clear(s, c("a", "b"))` es un reset top-level de cada
  # clave literal del vector, igual que `s$a <- NULL`. Es la forma canónica del
  # reset: `s$a <- NULL` borraría el nombre y dejaría que un `$` posterior caiga
  # por partial matching en un hermano con el mismo prefijo (ver
  # .session_state_clear en session_store.R). El censo tiene que verla o las
  # filas cache_stripped quedarían huérfanas.
  claves_state_clear <- function(e) {
    if (!is.call(e) || length(e) < 3L) return(character(0))
    if (!identical(as.character(e[[1]])[1], ".session_state_clear")) return(character(0))
    if (!identical(e[[2]], quote(s))) return(character(0))
    keys <- e[[3]]
    lits <- if (is.character(keys)) {
      keys
    } else if (is.call(keys) && identical(as.character(keys[[1]])[1], "c")) {
      as.list(keys)[-1]
    } else {
      list()
    }
    lits <- unlist(lits, use.names = FALSE)
    lits <- lits[vapply(lits, is.character, logical(1))]
    as.character(lits)
  }
  caminar <- function(e) {
    if (is.call(e)) {
      op <- as.character(e[[1]])[1]
      for (clave_chr in claves_state_clear(e)) {
        acumulado[[length(acumulado) + 1L]] <<- data.frame(
          clave = clave_chr, reset = TRUE, stringsAsFactors = FALSE
        )
      }
      if (op %in% c("<-", "=", "<<-") && length(e) == 3L) {
        lhs <- e[[2]]
        if (is.call(lhs) && identical(raiz(lhs), quote(s))) {
          # Clave top-level: subir por la cadena hasta el acceso directo a `s`.
          nodo <- lhs
          while (is.call(nodo) && !identical(nodo[[2]], quote(s))) nodo <- nodo[[2]]
          clave <- nodo[[3]]
          # En `s$clave` el nombre ES la clave; en `s[[x]]` solo cuenta un
          # string literal — un símbolo (`s[[k]]` dentro de un for) es una
          # variable, no una clave censable.
          op_acceso <- as.character(nodo[[1]])[1]
          clave_chr <- if (is.character(clave)) {
            clave
          } else if (is.name(clave) && identical(op_acceso, "$")) {
            as.character(clave)
          } else {
            NA_character_
          }
          if (!is.na(clave_chr)) {
            top_level <- identical(lhs, nodo)
            acumulado[[length(acumulado) + 1L]] <<- data.frame(
              clave = clave_chr,
              reset = isTRUE(top_level) && es_reset(e[[3]]),
              stringsAsFactors = FALSE
            )
          }
        }
      }
    }
    if (is.call(e) || is.pairlist(e)) {
      lst <- as.list(e)
      for (i in seq_along(lst)) {
        if (identical(unname(lst[i]), list(quote(expr = )))) next
        if (!is.null(lst[[i]])) caminar(lst[[i]])
      }
    }
    invisible()
  }
  for (cuerpo in cuerpos) caminar(cuerpo)
  if (!length(acumulado)) {
    return(data.frame(clave = character(0), reset = logical(0), stringsAsFactors = FALSE))
  }
  out <- do.call(rbind, acumulado)
  # Una clave con al menos un reset top-level cuenta como reseteada.
  resumen <- stats::aggregate(reset ~ clave, out, any)
  resumen[order(resumen$clave), , drop = FALSE]
}

# Resuelve la(s) categoría(s) de una clave contra el esquema. Regla: una fila
# literal PRECEDE a los patrones (permite excepciones puntuales dentro de una
# familia, ej. `monitoreo_dashboard_cache_token` exacto es cache_stripped
# aunque la familia scoped `monitoreo_dashboard_cache(_token)__<scope>` persista).
.session_schema_categorias <- function(clave, schema = session_schema()) {
  lit <- schema[schema$tipo == "literal" & schema$clave == clave, , drop = FALSE]
  if (nrow(lit)) return(unique(lit$categoria))
  pat <- schema[schema$tipo == "patron", , drop = FALSE]
  hit <- vapply(pat$clave, function(rx) {
    isTRUE(tryCatch(grepl(rx, clave), error = function(e) FALSE))
  }, logical(1))
  unique(pat$categoria[hit])
}

# Claves que escribir NO vuelve el proyecto «sin guardar» (AD3, 2026-09-24).
#
# Una caché que el save descarta no cambia lo que se guardaría: marcarla dirty
# dejaba el proyecto «sin guardar» con sólo abrir el Explorador. La exención
# sale de dos fuentes que ya existen, sin lista paralela: la fila del censo
# (`cache_stripped`) y el propio `.pulso_strip_caches`, del que sólo cuentan
# los resets de NIVEL SUPERIOR del cuerpo. Un reset dentro de un `if` es
# condicional —`rp_data` y compañía se strippean en multibase pero VIAJAN en
# un proyecto legacy single-base— y ahí escribir sí es una edición. Si alguien
# mueve un reset a una rama, la clave vuelve a marcar dirty: el error cae del
# lado seguro. Se calcula una vez por proceso; session_set lo consulta siempre.
.session_schema_memo <- new.env(parent = emptyenv())

.session_schema_claves_sin_dirty <- function() {
  memo <- .session_schema_memo$claves_sin_dirty
  if (!is.null(memo)) return(memo)
  cuerpo <- body(.pulso_strip_caches)
  sentencias <- if (is.call(cuerpo) && identical(cuerpo[[1]], as.name("{"))) {
    as.list(cuerpo)[-1]
  } else {
    list(cuerpo)
  }
  es_reset <- function(rhs) {
    is.null(rhs) || identical(rhs, FALSE) ||
      (is.call(rhs) && identical(rhs[[1]], as.name("list")) && length(rhs) == 1L)
  }
  reseteadas <- character(0)
  for (e in sentencias) {
    if (!is.call(e) || length(e) != 3L ||
        !as.character(e[[1]])[1] %in% c("<-", "=")) next
    lhs <- e[[2]]
    rhs <- e[[3]]
    # `s <- .session_state_clear(s, c("a", "b"))`
    if (identical(lhs, quote(s)) && is.call(rhs) &&
        identical(rhs[[1]], as.name(".session_state_clear")) && length(rhs) >= 3L) {
      keys <- rhs[[3]]
      lits <- if (is.character(keys)) keys else if (is.call(keys)) as.list(keys)[-1] else list()
      lits <- unlist(lits[vapply(lits, is.character, logical(1))], use.names = FALSE)
      reseteadas <- c(reseteadas, as.character(lits))
      next
    }
    # `s$clave <- NULL | FALSE | list()` directo sobre `s`.
    if (is.call(lhs) && identical(lhs[[1]], as.name("$")) &&
        identical(lhs[[2]], quote(s)) && es_reset(rhs)) {
      reseteadas <- c(reseteadas, as.character(lhs[[3]]))
    }
  }
  schema <- session_schema()
  cache <- schema$clave[schema$tipo == "literal" & schema$categoria == "cache_stripped"]
  out <- sort(unique(intersect(cache, reseteadas)))
  .session_schema_memo$claves_sin_dirty <- out
  out
}

# Esquema censado: clave | tipo | categoria | modulo | origen | nota.
session_schema <- function() {
  tabla <- c(
    # --- Infraestructura de sesión/proyecto (bootstrap de session_create) ---
    "id",                          "literal", "interna",        "session_store.R",   "bootstrap",   "viaja en state.rds pero load_pulso lo reescribe con el sid nuevo",
    "created_at",                  "literal", "interna",        "session_store.R",   "bootstrap",   "metadato de sesión; alimenta manifest.created_at",
    "dir",                         "literal", "interna",        "session_store.R",   "bootstrap",   "tempdir; build_pulso lo excluye y load_pulso lo reescribe",
    "project_path",                "literal", "interna",        "session_store.R",   "bootstrap",   "exenta de dirty; build la excluye, load la setea",
    "project_dirty",               "literal", "interna",        "session_store.R",   "session_set", "exenta de dirty; build la excluye",
    "project_dirty_reasons",       "literal", "interna",        "session_store.R",   "directa",      "motivos de project_dirty (L22); exenta de dirty; build la excluye",
    "project_last_saved_at",       "literal", "interna",        "session_store.R",   "bootstrap",   "exenta de dirty; build la excluye",
    "project_huella",              "literal", "interna",        "project_pulso_cambio_externo.R", "directa", "versión del .pulso con la que trabaja la sesión; build la excluye",
    "project_id",                  "literal", "interna",        "project_identidad.R", "directa", "identificador del estudio; viaja en state.rds, lo pone build_pulso y una copia con Guardar como recibe uno nuevo",
    "data_raw",                    "literal", "persistible",    "session_store.R",   "bootstrap",   "campo legacy pre-estudio; suele quedar NULL",
    "files",                       "literal", "persistible",    "io.R",              "session_set", "build recorta la copia persistida al subset de inputs referenciados",
    "instrumento",                 "literal", "persistible",    "router_carga.R",    "session_set", "campo legacy single-base",

    # --- Estudio y fuentes runtime (session_store.R) ---
    "estudio",                     "literal", "persistible",    "session_store.R",   "session_set", "sanitizada en save: bases[[b]]$validacion$explorador_cache se strippea",
    "codif_source_active",         "literal", "persistible",    "session_store.R",   "directa",     "",
    "codif_por_base",              "literal", "persistible",    "session_store.R",   "session_set", "sanitizada en save: $inst/$data (caches por base) se strippean",
    "rp_data",                     "literal", "cache_stripped", "session_store.R",   "session_set", "strip condicional: solo estudios con bases; en legacy single-base persiste",
    "rp_inst",                     "literal", "cache_stripped", "session_store.R",   "session_set", "strip condicional: solo estudios con bases; en legacy single-base persiste",
    "rp_data_sources",             "literal", "cache_stripped", "session_store.R",   "session_set", "strip condicional; load la re-deriva de los file_id de cada base",
    "rp_inst_sources",             "literal", "cache_stripped", "session_store.R",   "session_set", "strip condicional; load la re-deriva de los file_id de cada base",
    "data_xlsform_compatibility",  "literal", "cache_stripped", "router_carga.R",    "directa",     "strip condicional multibase",

    # --- Validación (scope legacy en raíz de la sesión, pre-v0.2) ---
    "plan_result",                 "literal", "persistible",    "session_store.R",   "session_set", "scope legacy single-base; en multibase vive en estudio$bases[[b]]$validacion",
    "evaluacion",                  "literal", "persistible",    "session_store.R",   "session_set", "scope legacy single-base",
    "reglas_custom",               "literal", "persistible",    "session_store.R",   "directa",     "scope legacy single-base (validacion_scope_set)",
    "validacion_operational_config", "literal", "persistible",  "session_store.R",   "directa",     "scope legacy single-base",
    "validacion_variables_excluidas", "literal", "persistible", "session_store.R",   "directa",     "scope legacy single-base",
    "explorador_cache",            "literal", "cache_stripped", "session_store.R",   "directa",     "cache legacy en raíz; strippeado en save desde 2026-07-23 (unidad 3.7)",
    "limpieza_draft",              "literal", "persistible",    "session_store.R",   "directa",     "scope legacy single-base",
    "limpieza_preview",            "literal", "persistible",    "session_store.R",   "directa",     "scope legacy single-base",
    "limpieza_artifacts",          "literal", "persistible",    "session_store.R",   "directa",     "scope legacy single-base",

    # --- Carga / estructura ---
    "data_raw_meta",               "literal", "persistible",    "router_carga.R",    "session_set", "load reapunta $path al files store reescrito",
    "carga_formulario_pendiente",  "literal", "persistible",    "carga_formulario_del_editor.R", "session_set", "formulario cargado que no calza con las respuestas de la base",
    "carga_corte_mantenido",       "literal", "persistible",    "carga_monitoreo_diferencias.R", "session_set", "por base, el corte de Monitoreo revisado con Mantener esta base: {base: synced_at}. Con otro corte la diferencia vuelve a mostrarse",
    "choice_code_maps_pending",    "literal", "persistible",    "router_carga.R",    "session_set", "",
    "choice_code_maps_confirmed",  "literal", "persistible",    "router_carga.R",    "session_set", "",
    "inst_estructura_por_base",    "literal", "persistible",    "carga_estructura_base.R", "session_set", "",
    "equivalencias_publicos",      "literal", "persistible",    "router_equivalencias.R", "session_set", "ADR 0062: equivalencia declarada entre publicos",
    "inst_limpieza",               "literal", "persistible",    "carga_estructura_base.R", "session_set", "",
    "multi_integrated_draft",      "literal", "persistible",    "multi_integrated.R", "session_set", "",
    "surveymonkey_survey_catalog", "literal", "cache_stripped", "surveymonkey_multibase.R", "directa", "catálogo externo regenerable desde la integración",

    # --- Codificación ---
    "codif_aplicado",              "literal", "persistible",    "router_codificacion.R", "session_set", "",
    "codif_data_adaptada_fid",     "literal", "persistible",    "router_codificacion.R", "session_set", "",
    "codif_inst_adaptado_fid",     "literal", "persistible",    "router_codificacion.R", "session_set", "",

    # --- Analítica ---
    "analitica_fuente",            "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_config",            "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_config_por_base",   "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_status_por_base",   "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_prep_ok",           "literal", "cache_stripped", "router_analitica.R", "session_set", "strip condicional multibase; el estado por base persiste en analitica_status_por_base",
    "analitica_multibase_available", "literal", "cache_stripped", "router_analitica.R", "session_set", "strip condicional multibase",
    "analitica_rp_data",           "literal", "cache_stripped", "router_analitica.R", "session_set", "strip condicional multibase",
    "analitica_rp_inst",           "literal", "cache_stripped", "router_analitica.R", "session_set", "strip condicional multibase",
    "analitica_rp_data_sources",   "literal", "cache_stripped", "router_analitica.R", "session_set", "strip condicional multibase",
    "analitica_rp_inst_sources",   "literal", "cache_stripped", "router_analitica.R", "session_set", "strip condicional multibase",
    "analitica_base_derivada",     "literal", "persistible",    "analitica_base_derivada.R", "session_set", "base derivada elegida en Analítica (D6, ADR 0142)",
    "analitica_panel_derivada_memo", "literal", "cache_stripped", "analitica_base_derivada.R", "session_set", "strip condicional multibase; memo de la base panel",
    "analitica_codebook_ok",       "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_frecuencias_ok",    "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_cruces_ok",         "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_spss_ok",           "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_dim_ok",            "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_multibase_ok",      "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_panel_ok",          "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_preview_memo",      "literal", "cache_stripped", "analitica_preview_memo.R", "session_set", "vistas previas de Frecuencias y Cruces",
    "analitica_panel_preview",     "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_ficha_tecnica_ok",  "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_bases_data_ok",     "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_bases_instrumento_ok", "literal", "persistible", "router_analitica.R", "session_set", "",
    "analitica_bases_sav_ok",      "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_bases_csv_ok",      "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_bases_xlsx_ok",     "literal", "persistible",    "router_analitica.R", "session_set", "",
    "analitica_bases_script_r_ok", "literal", "persistible",    "router_analitica.R", "session_set", "",
    "rp_dim",                      "literal", "persistible",    "router_analitica.R", "session_set", "",
    "rp_dim_config",               "literal", "persistible",    "router_analitica.R", "session_set", "",
    "rp_dim_base",                 "literal", "persistible",    "router_analitica.R", "session_set", "",

    "conglomerado_monitoreo",      "literal", "persistible",    "conglomerado_desde_monitoreo.R", "session_set", "columna y llave por base; los valores se leen del corte de Monitoreo",

    # --- Gráficos ---
    "graficos_config",             "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_config_por_base",    "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_status_por_base",    "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_ppt_ok",             "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_word_ok",            "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_presets_defaults",   "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_overrides_defaults", "literal", "persistible",    "router_graficos.R", "session_set", "",
    "graficos_preview_cache",      "literal", "cache_stripped", "router_graficos.R", "session_set", "cache runtime pese al nombre; strippeado en save desde 2026-07-23 (unidad 3.7)",
    "graficos_share_snapshot",     "literal", "persistible",    "graficos_share.R",  "session_set", "",
    "graficos_consolidado",        "literal", "persistible",    "graficos_consolidado.R", "directa", "sanitizada en save: file refs convertidas a forma portable",
    "graficos_consolidado_draft",  "literal", "persistible",    "graficos_consolidado.R", "directa", "sanitizada en save: file refs convertidas a forma portable",

    # --- Dashboard ---
    "territorio_estudio",          "literal", "persistible",    "territorio_estudio.R", "session_set", "preguntas de lugar marcadas o corregidas en Procesamiento, por base (mapas de Gráficos y Dashboard); sin ella vale lo del formulario",
    "dashboard_source",            "literal", "persistible",    "project_pulso.R", "directa", "tablero anterior (ADR 0159 retiró su motor): un .pulso viejo la trae y viaja sin leerse; sus dos archivos de files/ siguen referenciados",
    "dashboard_config",            "literal", "persistible",    "dashboard_tablero_heredar_anterior.R", "directa", "tablero anterior (ADR 0159 retiró su motor): un .pulso viejo la trae y viaja sin leerse salvo el título y el logo, que hereda el tablero",
    "dashboard_curacion",          "literal", "persistible",    "project_pulso.R", "directa", "tablero anterior (ADR 0159 retiró su motor): un .pulso viejo la trae y viaja sin leerse",
    "dashboard_tablero",           "literal", "persistible",    "dashboard_tablero_modelo.R", "session_set", "ADR 0151 §2: documento del tablero (schema tablero/v1, revision); lo escribe .tablero_guardar con expected_revision",
    "indicadores",                 "literal", "persistible",    "indicadores_modelo.R", "session_set", "ADR 0153 §1: documento de indicadores (schema indicadores/v1, revision, bases por nombre con dimensiones e indicadores); lo escribe solo .indicadores_guardar con expected_revision",
    "tablero_enlaces",             "literal", "persistible",    "dashboard_tablero_enlace.R", "session_set", "enlaces publicados en Cloudflare: nombre, url, subdominio, fecha, revisión publicada, archivos y peso; sin token ni cuenta (ADR 0005)",
    "dashboard_rp_inst",           "literal", "cache_stripped", "project_pulso.R", "directa", "caché del tablero anterior (ADR 0159); un estado viejo puede traerla y no se guarda",
    "dashboard_rp_data",           "literal", "cache_stripped", "project_pulso.R", "directa", "caché del tablero anterior (ADR 0159); un estado viejo puede traerla y no se guarda",
    "dashboard_dim_ctx",           "literal", "cache_stripped", "project_pulso.R", "directa", "contiene closures que no sobreviven deserialización en otro proceso",
    "public_artifact",             "literal", "persistible",    "publicacion_artefacto_publico.R", "directa",    "",
    "public_artifact_payload",     "literal", "persistible",    "publicacion_artefacto_publico.R", "directa",    "",

    # --- Monitoreo ---
    "monitoreo_config",            "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_sources",           "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_snapshot",          "literal", "persistible",    "router_monitoreo.R", "session_set", "incluye territorial_report_cache: cache que viaja deliberadamente",
    "monitoreo_kobo_schema",       "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_kobo_schemas",      "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_aulas_plan",        "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_aulas_fuera_muestra", "literal", "persistible", "monitoreo_aulas_entrega.R", "session_set", "aulas agregadas en Material fuera de la seleccion, aparte del plan",
    "monitoreo_aulas_snapshot",    "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_aulas_publication", "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_aulas_libro",        "literal", "persistible",    "carga_aulas_libro.R", "session_set", "libro operativo importado: hojas, sello y recibo de la carga",
    "monitoreo_aulas_partes_campo", "literal", "persistible",    "carga_aulas_libro.R", "session_set", "partes de campo leidos de la hoja «Aulas Aplicadas (Campo)»",
    "monitoreo_aulas_control",      "literal", "persistible",    "carga_aulas_libro.R", "session_set", "filas de la hoja «Base de control» que el equipo llena en campo",
    "monitoreo_aulas_disponibilidad", "literal", "persistible",  "monitoreo_aulas_cache.R", "directa", "B29/B74: la escribe POST /api/monitoreo/aulas/disponibilidad (router_monitoreo.R) desde el excel subido; el dashboard la lee con [[ y publica disponibilidad+reparto",
    "monitoreo_aulas_daa_traslape", "literal", "persistible",   "monitoreo_aulas_publicar_libro.R", "session_set", "veredicto del cruce con OTRO estudio por codigo operativo (aulas_traslape_estudio); el publicador la lee y la columna condicional del libro se titula con su atributo `rotulo`. Censada el 2026-09-17: el read existia desde B8h y la clave nunca entro aqui, asi que nadie sabia si sobrevivia al .pulso. Lleva SEIS atributos y los seis sobreviven el round-trip: `rotulo`, `etiqueta`, `leido_en` (ISO), `fuente`, y desde 2026-09-22 `fechas` (codigo -> dia en que el OTRO estudio aplico esa aula) y `fechas_fuente`. Las dos ultimas nacen de la columna TRASLAPE de la hoja de los aplicadores: el veredicto solo dice QUE hubo traslape, y el aplicador necesita saber CUANDO para medir si mandarlo hostiga al aula. La fecha se toma de las EFECTIVAS EN KOBO del otro estudio y no de sus hojas de «Aulas Aplicadas», que no son su fuente de verdad (HSVG2026 el 2026-09-22: 155 partes contra 151 aulas con efectivas, y no son el mismo conjunto). Los dos ultimos existen porque el veredicto es una FOTO de otro operativo que se mueve todos los dias y aqui se persiste: sin fecha se lee como si fuera de hoy, y una unidad que el otro estudio agendo ayer sigue apareciendo libre (aulas_traslape_vigencia)",
    # REVIERTE EL F114 EN SU ALCANCE, y es deliberado: esta es la unica clave
    # del proyecto que guarda codigos de alumno REALES, sin subrogar. El marco
    # sigue subrogado (project_pulso.R) y population/exclusions siguen en NULL;
    # lo que se revierte es una tabla, no la doctrina. Existe porque con el eje
    # de cuotas en «nivel» el nivel de una respuesta esta en la PERSONA, y el
    # codigo es lo unico que las une: no hay version anonima que sirva para
    # traducir. Se purga a mano (DELETE /api/monitoreo/aulas/padron) y
    # AUTOMATICAMENTE en toda copia que sale (pulso_anonimizar_proyecto.R).
    "monitoreo_aulas_padron", "literal", "persistible", "carga_aulas_padron.R", "session_set", "padron codigo->nivel/carrera/sexo de la poblacion del estudio; unica clave con codigo PUCP real; se purga a mano y al exportar",
    # Lo que queda cuando el padron se purga: los conteos por celda, SIN
    # codigos. El avance por eje sigue publicandose desde aqui, declarado como
    # congelado — no se puede continuar, y decirlo es lo unico honesto.
    "monitoreo_aulas_padron_corte", "literal", "persistible", "carga_aulas_padron.R", "session_set", "corte congelado del avance por eje al purgar el padron: conteos por celda, sin codigos",
    "monitoreo_client_report_pdf", "literal", "persistible",    "router_monitoreo.R", "session_set", "",
    "monitoreo_production_report_pdf", "literal", "persistible", "router_monitoreo.R", "session_set", "",
    "monitoreo_cuotas",            "literal", "persistible",    "router_monitoreo_cuotas.R", "session_set", "Avance › Cuotas de acreditación (T2): schema monitoreo_cuotas_v1 con nombres de columna, categorías y metas; sin datos de personas. Un .pulso anterior no la trae y .mcu_config cae al vacío",
    "monitoreo_segmentos",         "literal", "persistible",    "router_monitoreo_segmentos.R", "session_set", "Avance › Por segmento de acreditación: schema monitoreo_segmentos_v1 con los cortes elegidos (público y nombre de columna del marco); sin datos de personas. Un .pulso anterior no la trae y .mpseg_config cae al vacío",
    "mail_seguimiento",            "literal", "persistible",    "collection_mail_seguimiento.R", "session_set", "Material de campo › Correo › Seguimiento: schema mail_seguimiento_v1 con audiencia, archivar, antes de cada envío, encuesta por campaña y la configuración de la prueba de horarios y del correo personal; sin correos (los datos por persona van en files/contactos). Un .pulso anterior no la trae y .mseg_get cae a los valores por defecto",
    "monitoreo_mailchimp",         "literal", "persistible",    "router_monitoreo_mailchimp.R", "session_set", "Avance › Correo (T3): snapshot monitoreo_mailchimp_v1 de los envíos leídos de Mailchimp; la clave de la API vive fuera del .pulso. Un .pulso anterior no la trae y el lector cae al snapshot vacío",
    "monitoreo_supervision_rondas", "literal", "persistible", "monitoreo_supervision_rondas.R", "session_set", "rondas de supervisión del telefónico (schema monitoreo_supervision_rondas_v1): numero, fecha, semilla, porcentaje, universo y casos (CodPulso, proGres, enumerador, Response ID); inmutables una vez guardadas. Un .pulso anterior no la trae y el reporte muestra la Ronda 1 sin guardar (supervision_n)",
    "monitoreo_lecturas", "literal", "persistible", "monitoreo_lecturas.R", "session_set", "historial de lecturas del campo, común a los cuatro modos: lista de {id, leida_en, modo, corte, cuentan, meta, por_revisar}, la más reciente primero, tope 200; la cifra la manda la app tras Actualizar. Un .pulso anterior no la trae y se lee como vacía",
    "monitoreo_supervision_marcados", "literal", "persistible", "monitoreo_supervision_marcados.R", "session_set", "casos que el analista marcó para supervisar y que todavía no entraron a una ronda: lista de {codigo (CodPulso del corte), nota, marcado_en}; la ronda siguiente los incluye y al guardarse salen de la lista. Un .pulso anterior no la trae y se lee como vacía",
    "monitoreo_rellamadas", "literal", "persistible", "monitoreo_rellamadas.R", "session_set", "momento de rellamada que alguien corrigió en Control: lista de {codigo (CodPulso), fecha, hora, fila (fecha, intentos y status de la hoja al corregir)}; vale mientras la fila de la hoja no cambie. Sin nombres ni textos del operador. Un .pulso anterior no la trae y se lee como vacía",
    "monitoreo_temas_revisados",   "literal", "persistible",    "monitoreo_temas_revisados.R", "session_set", "temas del corte marcados como revisados en Entregas: {corte (synced_at), temas}; con otro corte se lee vacía. Un .pulso anterior no la trae",
    "monitoreo_telefonico_report_pdf", "literal", "persistible", "router_monitoreo_telefonico.R", "session_set", "meta del PDF de avance telefonico; analoga a client/production_report_pdf",
    "monitoreo_client_report_sheet_events", "literal", "persistible", "router_monitoreo.R", "directa",     "escrita via event_key dinamico (.monitoreo_sheets_publish_event_append, 3.8b); el literal vive en router_monitoreo.R:5944",
    "monitoreo_sheet_publish_events", "literal", "persistible", "router_monitoreo.R", "directa",     "escrita via event_key dinamico (.monitoreo_sheets_publish_event_append, 3.8b); el literal vive en router_monitoreo.R:5928",
    "monitoreo_territorial_map_cache", "literal", "persistible", "router_monitoreo.R", "session_set", "cache que viaja deliberadamente (geometría de ruta costosa de recomputar)",
    "monitoreo_territorial_update_history", "literal", "persistible", "router_monitoreo.R", "session_set", "",
    "monitoreo_territorial_occurrences_snapshot", "literal", "persistible", "router_monitoreo.R", "session_set", "",
    "monitoreo_territorial_occurrences_history", "literal", "persistible", "router_monitoreo.R", "session_set", "",
    "monitoreo_territorial_operational_package_review_events", "literal", "persistible", "router_monitoreo.R", "session_set", "",
    "monitoreo_territorial_rechazos", "literal", "persistible", "monitoreo_territorial_rechazos.R", "session_set", "rechazos auditados de paquetes de subsanación sugeridos (nota, autor, fecha) por fase; no vive en la config territorial porque su normalización descarta claves nuevas y la de operational_adjustments volvería «active» un rechazo. Un .pulso viejo no la trae y se lee como vacía",
    "monitoreo_territorial_manzana_uso", "literal", "persistible", "monitoreo_territorial_manzana_en_uso.R", "session_set", "ADR 0149 §2 y §4: por fase, la sustitución declarada por coordinación (sustituir, motivo, fecha) y la decisión sobre los casos en ambas manzanas (descartar, reservar o complementar) por UMP titular. Un .pulso viejo no la trae y se lee como vacía",
    "monitoreo_territorial_dimensiones", "literal", "persistible", "monitoreo_territorial_dimensiones.R", "session_set", "ADR 0147 §8: por fase, qué columna de la base trae cada dimensión de cuota del envío (schema monitoreo_territorial_dimensiones_v1) y las columnas de ficha y centro poblado. Un .pulso viejo no la trae y se lee como vacía",
    "monitoreo_dashboard_cache",   "literal", "cache_stripped", "router_monitoreo.R", "directa",     "clave sin scope (legacy)",
    "monitoreo_dashboard_cache_token", "literal", "cache_stripped", "router_monitoreo.R", "directa", "clave sin scope (legacy)",
    "monitoreo_dashboard_light_cache", "literal", "persistible", "router_monitoreo.R", "directa", "tablero liviano; viaja sólo en acreditación y telefónico, para no rearmar el cruce por llave al abrir (2026-12-15)",
    "monitoreo_dashboard_light_cache_token", "literal", "persistible", "router_monitoreo.R", "directa", "token del tablero liviano; viaja con él",

    # --- Recopiladores (ADR 0046: estado propio, aditivo al legado de aulas) ---
    "collection_state",           "literal", "persistible",    "collection_engine.R", "directa",     "schema collection_state/v1; load_pulso siembra aulas_v1 sin marcar dirty",
    "material_aulas_siembra", "literal", "persistible", "collection_aulas_siembra.R", "session_set", "X7 (ADR 0122 §11): de dónde siembra Material su plan de aulas, «calculo» (nuevo) o «monitoreo» (anterior). Sin clave: «monitoreo» si el plan ya sembró de Monitoreo o el estudio es HSVG 2026, «calculo» si es nuevo",
    "material_telefonica_config", "literal", "persistible", "collection_campaigns_telefonica.R", "session_set", "P10: configuración de la campaña telefónica (schema material_telefonica_config/v1: llave, estratos, teléfonos por caso, reemplazo, casos de muestra y backup, responsables, catálogo de Status; desde el libro de barrido del ADR 0155 §4, los textos de la hoja Información (fecha_campo, enlace_encuesta, mas_informacion, speech_whatsapp), telefono_encuesta, el orden de columnas guardado (columnas_orden, columnas_excluidas) y las opciones de la hoja; desde la etapa 5, asignacion = {variable_cuota, semilla, operadores_por_cuota, carga}, que se guarda; el reparto que sale de ella (casos por operador y cuota) se calcula al leer y no se guarda; desde el ADR 0156, rondas = [{numero, estado, creada, base}] con la metadata de la base del cliente de cada ronda: archivo, huella, fecha de lectura, conteos y nombres de columna). Sin datos personales: las filas de la base del cliente viajan solo en files/base_cliente/ del .pulso (collection_telefonica_base_cliente.R). Sin clave se lee con los valores por defecto",
    "material_telefonica_sheets", "literal", "persistible", "collection_barrido_sheets.R", "session_set", "Qué Sheets es el barrido (sólo `spreadsheet_id`, la pestaña de cada campaña, cuándo se construyó y, si se creó desde la app, la `carpeta` de Drive del estudio y lo que falta del alta: `traslado_pendiente`, `hoja_inicial`; `del_cliente` cuando es el Sheets que Monitoreo ya leía, tomado sin escribir en él por collection_barrido_adoptar.R; ningún dato del listado): la base de supervisión trae de ahí nombre y teléfono por fórmula y nunca se arma en él. Sin clave (.pulso viejo) no hay barrido construido",
    "material_formularios_control", "literal", "persistible", "collection_formularios_control.R", "session_set", "Material de campo › Formularios de control: por id de campaña, los ids de los formularios del editor con uso de control que lleva el equipo (schema material_formularios_control/v1). El formulario, su contrato y su vínculo con Kobo viven en xlsform_forms. Sin clave no hay ninguno asignado",
    "material_telefonica_guion", "literal", "persistible", "collection_telefonica_guion.R", "session_set", "Material de campo › Telefónica › Guion de llamada: por id de campaña, {pasos = [{id, titulo, texto}], objeciones = [{id, objecion, respuesta}], revision, actualizado_en}. Los campos {{Nombre}}, {{Operador}} y {{Estudio}} quedan como texto: sin datos personales. Sin clave (o sin la campaña) se lee el guion de partida",
    "material_supervision_config", "literal", "persistible", "collection_supervision_base.R", "session_set", "ADR 0125 A3: por campaña de supervisión, las columnas elegidas del barrido y de los resultados y el Sheets de supervisión (`spreadsheet_id`, `construida_en`; lo escribe también collection_supervision_sheets.R) o la fecha de su Excel (`excel_en`). Sin clave se proponen Responsable y Status y no hay documento",
    "material_correo_calendario", "literal", "persistible", "collection_mail_calendario.R", "session_set", "Material de campo › Correo › Cronograma: calendario académico que declara el analista (schema material_correo_calendario/v1: revision y eventos = [{id, nombre, desde, hasta}], fechas AAAA-MM-DD). Del estudio, sin datos personales. Sin clave (.pulso viejo) no hay eventos y la revisión es 0",
    "material_correo_aprobacion", "literal", "persistible", "collection_mail_aprobacion.R", "session_set", "Material de campo › Correo › Revisión: historial de la aprobación del cliente por campaña (schema material_correo_aprobacion/v1: campanas = {<campaign_id>: {eventos = [{id, tipo, fecha, detalle, version?}]}}). La versión aprobada guarda solo huellas; sin datos personales. Sin clave no hay hitos",
    "material_correo_prueba", "literal", "persistible", "collection_mail_prueba.R", "session_set", "Material de campo › Correo › Revisión › Lista de prueba: por campaña, ids de persona excluidos y la última prueba preparada (schema material_correo_prueba/v1: campanas = {<campaign_id>: {excluidos, ultima = {fecha, envio, personas, edit_url}}}). Sin correos: la lista del equipo vive como los contactos, en files/contactos/_prueba/",
    "material_secciones_cerradas", "literal", "persistible", "collection_campaigns_secciones.R", "session_set", "Material de campo: secciones que el analista marcó como cerradas por campaña (schema material_secciones_cerradas/v1: por_campana = {<id de campaña> = [clave de sección]}). Sin datos personales. Sin clave (.pulso viejo) ninguna sección está cerrada",
    "material_telefonica_reparto", "literal", "persistible", "collection_telefonica_reparto_vigente.R", "session_set", "reparto en uso de la campaña telefónica, por campaña: ronda, ids y responsable (alineados), desde, descargado_at y anterior (asignación, operadores y reparto de antes del último cambio). Lo escriben la descarga de la base de barrido y el guardado de la asignación. Un .pulso anterior no la trae y el reparto sale de la hoja leída por Monitoreo o de la semilla",
    "material_telefonica_entrega", "literal", "persistible", "collection_telefonica_entrega.R", "session_set", "lo último que se entregó al equipo telefónico, por campaña: ronda, ids, cod (el Cod pulso de cada caso) y responsable (alineados), columnas (huella de cada dato, nunca el dato), ultimo y entregado_at. Lo escriben la base de barrido, el Sheets creado con los casos y el Excel de cambios; el anonimizador la quita. Un .pulso anterior no la trae y la numeración sale de la hoja leída por Monitoreo o empieza en 1",
    "material_territorial_contacto", "literal", "persistible", "collection_territorial_contacto.R", "session_set", "contacto de confirmación de credenciales y cartas, por campaña territorial: {nombre, telefono, correo}, escrito por una persona y siempre impreso en esos documentos. Un .pulso anterior no la trae y salen en blanco",
    "material_territorial_reemplazos", "literal", "persistible", "collection_territorial_reemplazos.R", "session_set", "ADR 0170: reemplazos puntuales entregados (schema material_territorial_reemplazos/v1: items = {fase, id_manzana, titular_id_manzana, motivo, en, bloque, quitado}). En lectura se suman a los reemplazos del envío, cuya huella no cambia. Sin clave (.pulso viejo) no hay ninguno",
    "material_territorial_por_encuestador", "literal", "persistible", "collection_territorial_por_encuestador.R", "session_set", "ADR 0170: material impreso por encuestador (schema material_territorial_por_encuestador/v1: por_campana = {<id>: {opciones = {piezas, con_reemplazos, doble_cara}, personas = {<codigo>: {en, huella, unidades, con_reemplazos}}}}). Solo códigos del equipo, sin nombres ni DNI. Sin clave (.pulso viejo) nada figura como generado",
    "material_territorial_conservadas", "literal", "persistible", "collection_territorial_conservadas.R", "session_set", "manzanas observadas que se conservan con una nota: lista de {campaign_id, unit_id, motivo, viviendas, nota, en}; vale mientras la manzana tenga las mismas viviendas. Un .pulso anterior no la trae y se lee como vacía",
    "material_telefonica_supervision", "literal", "persistible", "collection_telefonica_supervision.R", "session_set", "ADR 0155 §2 (etapa 6): por campaña telefónica, los cortes de supervisión fechados (id corte-<desde>, desde, hasta, creado_en y la base generada: archivo o Sheets, pestaña y lote), dónde va la base (aparte o dentro) y los enlaces del formulario del supervisor y de la encuesta (schema material_telefonica_supervision/v1). Ningún dato personal. Sin clave (.pulso viejo) no hay cortes",
    "material_territorial_formatos", "literal", "persistible", "collection_territorial_formatos.R", "session_set", "D1: códigos de resultado editables (2, 3, 5, 99), uso del 99, columna del criterio y caras del ruteo (schema material_territorial_formatos/v1). Etapa 10 suma `en_uso` (Se usa de 2, 3, 5 y 99; `con_99` queda como alias) y `propios` (resultados del estudio desde el 10, nunca efectivos), aditivos. Sin clave (.pulso viejo) se lee con los valores por defecto y no marca dirty",
    "material_territorial_asignacion", "literal", "persistible", "collection_territorial_asignacion.R", "session_set", "Decisión I3: asignación UMP → código del equipo de Monitoreo (schema material_territorial_asignacion/v1, por id_manzana sobre la foto enviada; C7 suma `estados`/`estados_at`, el Estado y las fechas que declara campo en el Excel, aditivo; la etapa 9 suma `supervisores` = {mesa, campo por distrito o zona}, sólo nombres, aditivo). Sin clave (.pulso viejo) se lee vacía y no marca dirty",
    "material_campaigns",         "literal", "persistible",    "collection_campaigns.R", "session_set", "ADR 0111: registro material_campaigns/v1 de las campañas sin otro dueño (aulas); las de correo se proyectan de collection_state$mail_campaigns. Sin clave (.pulso viejo) la lista se proyecta al leer y no marca dirty",

    # --- Protección del diseño ---
    "proteccion_diseno",           "literal", "persistible",    "proteccion_diseno.R", "session_set", "ADR 0162: protección del diseño con clave (schema proteccion_diseno/v1: activa, sal, hash SHA-256 de sal:clave, desde). Nunca la clave. El desbloqueo de una sesión vive fuera de la sesión y no viaja. Un .pulso viejo no la trae y se lee sin protección",

    # --- Hojas de ruta ---
    "hojas_ruta_config",           "literal", "persistible",    "router_hojas_ruta.R", "session_set", "",
    "hojas_ruta_runs",             "literal", "persistible",    "router_hojas_ruta.R", "session_set", "",
    "hojas_ruta_muestra_rural",    "literal", "persistible",    "hojas_ruta_muestra_rural_servicio.R", "session_set", "ADR 0158 §8: muestra rural por centros poblados, por distrito (schema hojas_ruta_muestra_rural_v1): parámetros, centros elegidos y reemplazos, margen. Un .pulso viejo no la trae y se lee como vacía",
    "hojas_ruta_active_phase",     "literal", "persistible",    "router_hojas_ruta.R", "session_set", "",
    "hojas_ruta_ui_state",         "literal", "persistible",    "router_hojas_ruta.R", "session_set", "",
    "hojas_ruta_workspace_outputs", "literal", "persistible",   "router_hojas_ruta.R", "session_set", "",
    "hojas_ruta_reporte_decisional", "literal", "persistible",  "router_hojas_ruta.R", "session_set", "",
    "hojas_ruta_bitacora",         "literal", "persistible",    "hojas_ruta_bitacora.R", "directa",   "U17/ADR 0115 §4: entradas fechadas por fase, vocabulario cerrado, tope de 500 (las más recientes), sin versión; detalle sin polígonos",
    "hojas_ruta_ok",               "literal", "cache_stripped", "router_hojas_ruta.R", "session_set", "los PDFs/ZIP se regeneran desde hojas_ruta_config + marco INEI local",

    # --- Cálculo de muestra ---
    "calc_muestra_estudio",        "literal", "persistible",    "router_calc_muestra.R", "session_set", "",
    "calc_muestra_referencia_asistencia", "literal", "persistible", "calc_muestra_historico_estudios.R", "session_set", "ADR 0146 (D-4 a): COPIA del agregado del estudio de referencia de calc_muestra_estudios_anteriores (celda/k/tasa/IC, embudos, composicion, cuotas, serie semanal y cadenas de reemplazo, sin PII); solo la escribe el engine del historico. El libro fuente viaja en files/ por .pulso_collect_calc_muestra_fids",
    "calc_muestra_estudios_anteriores", "literal", "persistible", "calc_muestra_historico_estudios.R", "session_set", "ADR 0146: lista de estudios anteriores (schema calc_muestra_estudios_anteriores/v1) con su agregado, referencia_id, efectividad_modo, eleccion_por_facultad y equivalencias. Cada agregado se sanea al guardar y migra sus tasas imposibles al abrir; el libro de cada estudio entra a files/. Sin clave (.pulso viejo) se arma al abrir desde calc_muestra_referencia_asistencia y no marca dirty",
    "calc_muestra_reporte",        "literal", "persistible",    "router_calc_muestra.R", "session_set", "",
    "calc_muestra_representatividad", "literal", "persistible", "router_calc_muestra_representatividad.R", "session_set", "ADR 0123 Q1: universo y variables de cuota que declara Cálculo (representatividad_v1 sin celdas, con declarado_en). Monitoreo los lee de la foto design_targets al importar, no de aquí. Sin clave (.pulso viejo) no hay declaración y no marca dirty",
    "calc_muestra_aulas_config",   "literal", "persistible",    "router_calc_muestra.R", "session_set", "",
    "calc_muestra_general",        "literal", "persistible",    "router_calc_muestra_general.R", "session_set", "ADR 0090: marcos declarados de Muestra general y Acreditación y sus corridas de sorteo (con unidades, pi y pesos); el archivo del marco entra a files/ por .pulso_collect_calc_muestra_fids",
    "calc_muestra_aulas_criterios_contexto", "literal", "cache_stripped", "router_calc_muestra_criterios.R", "session_set", "contexto atomico estudiante x CH para preview; nunca viaja en .pulso",
    "calc_muestra_explorador_cache", "literal", "cache_stripped", "project_pulso.R", "directa", "distribuciones por columna del Explorador; el save las resetea y se recalculan del marco",
    "calc_muestra_aulas_frame",    "literal", "persistible",    "router_calc_muestra.R", "session_set", "sanitizada en save: unique_student_ids SUBROGADOS sin mapa (F114) y population/exclusions fuera",
    "calc_muestra_aulas_selection", "literal", "persistible",   "router_calc_muestra.R", "session_set", "sanitizada en save: unique_student_ids SUBROGADOS sin mapa (F114)",
    "calc_muestra_aulas_export",   "literal", "persistible",    "router_calc_muestra.R", "session_set", "",
    "calc_muestra_aulas_method_comparison", "literal", "persistible", "router_calc_muestra.R", "session_set", "",
    "calc_muestra_aulas_certeza",  "literal", "persistible",    "router_calc_muestra.R", "session_set", "resultado del job de certeza de cobertura; se guarda como sus hermanas de job porque recalcularla exige volver a correrlo. Al reabrir, .cm_aulas_run_vigente la valida contra el frame_hash y la config, y calc_muestra_alumnos_por_ch.R la anula cuando cambia el insumo",
    "calc_muestra_aulas_replacement_simulation", "literal", "persistible", "router_calc_muestra.R", "session_set", "",
    "calc_muestra_aulas_stale_job_result", "literal", "persistible", "router_calc_muestra.R", "session_set", "",
    "calc_muestra_referencia_criterios", "literal", "persistible", "calc_muestra_historico_estudios.R", "session_set", "ADR 0146 (D-4 a): COPIA de la referencia de criterios del estudio de referencia de calc_muestra_estudios_anteriores, leida del libro; solo la escribe el engine del historico",

    # --- Otros módulos ---
    "plan_trabajo",                "literal", "persistible",    "router_plan_trabajo.R", "session_set", "esquema propio plan_trabajo_v<N>; load_pulso migra por saltos en .bitacora_migrar_estado (ADR 0047)",
    "diseno_estudio_bitacora",     "literal", "persistible",    "router_diseno_estudio.R", "session_set", "lista pelada sin campo de version; load_pulso la re-normaliza incondicionalmente (idempotente) en .bitacora_migrar_estado",
    "bitacora_preferencias",       "literal", "persistible",    "bitacora_preferencias.R", "session_set", "filtros y vista de las cuatro secciones; viajan con el proyecto y no con la maquina (ADR 0047)",
    "bitacora_avisos",             "literal", "persistible",    "bitacora_avisos.R",       "session_set", "libro de disparos: garantiza que un recordatorio no suene dos veces entre sesiones; libro aparte de la tarea para que editar sus recordatorios no reviva avisos ya mostrados (ADR 0047)",
    "bitacora_canvas",             "literal", "persistible",    "bitacora_canvas.R",       "session_set", "lienzos del modulo: nodos, aristas y viewport. Los grupos son nodos con caja (pertenencia geometrica) y el color guarda el NOMBRE del token, nunca un hex (ADR 0047)",
    "publicacion_preparada",       "literal", "persistible",    "publicacion_artefacto_publico.R", "directa", "ADR 0122 §9: marca de un .pulso armado por la ruta de publicación (lista permitida y base podada). Sólo existe en el .pulso que se sube a un Space; el runtime público (launch_server.R) no arranca sin ella",
    "planner",                     "literal", "persistible",    "planner_modelo.R",  "session_set", "ADR 0122 y 0123: el estudio declarado una vez (schema planner/v1, revision entera). Guarda SOLO las secciones declaradas; lo no declarado viene vacio (el modo se deduce aparte, sin mostrarse, en planner_proyeccion.R) y no marca dirty. Un .pulso anterior no la trae y abre igual",
    "project_modules",             "literal", "persistible",    "project_overview.R", "session_set", "",
    "xlsform_state",               "literal", "persistible",    "router_xlsform_editor.R", "session_set", "legacy mono-formulario; load lo migra a xlsform_forms",
    "xlsform_forms",               "literal", "persistible",    "xlsform_forms.R",   "directa",     "colección multi-formulario del editor",
    "label_overrides",             "literal", "persistible",    "label_overrides.R", "session_set", "",
    "texto_abierto_diccionario",   "literal", "persistible",    "texto_abierto_diccionario.R", "session_set", "diccionario del proyecto por base y pregunta abierta: equivalencias, excluir y frases (TXT-6/7); lo decide el usuario y lo leen nube, sugerencia y citas",
    "audit_project",               "literal", "persistible",    "audit_projects.R",  "session_set", "",
    "audit_project_sheets",        "literal", "persistible",    "audit_projects.R",  "session_set", "",
    "audit_reference",             "literal", "persistible",    "audit_reference.R", "session_set", "",

    # --- Familias dinámicas (tipo = patron; regex explícita) ---
    "^monitoreo_publication_preflight_events_[a-z0-9_]+$",     "patron", "persistible", "router_monitoreo.R", "session_set", "clave por audiencia (client/internal)",
    "^monitoreo_publication_evidence_pack_events_[a-z0-9_]+$", "patron", "persistible", "router_monitoreo.R", "session_set", "clave por audiencia (client/internal)",
    "^monitoreo_publication_sheet_events_[a-z0-9_]+$",         "patron", "persistible", "router_monitoreo.R", "session_set", "clave por audiencia (client/internal)",
    "^monitoreo_dashboard_cache(_token)?_[a-z0-9_]+$",         "patron", "persistible", "router_monitoreo.R", "session_set", "cache scoped por report_scope; PERSISTE por decision del dueño (warm start intencional 2026-07-23: el .pulso puede pesar mas a cambio de abrir caliente). En acreditación el que ya está en el corte guardado viaja como referencia y se reenlaza al abrir (2026-12-15)"
  )
  stopifnot(length(tabla) %% 6L == 0L)
  m <- matrix(tabla, ncol = 6L, byrow = TRUE)
  data.frame(
    clave     = m[, 1],
    tipo      = m[, 2],
    categoria = m[, 3],
    modulo    = m[, 4],
    origen    = m[, 5],
    nota      = m[, 6],
    stringsAsFactors = FALSE
  )
}
