# =============================================================================
# Endpoint HTTP de resumen de proyecto (mission control del Home)
# =============================================================================
#
# Expone GET /api/project/overview: un resumen read-only del estado del
# proyecto para el Home adaptativo. Reutiliza el agregador de estado por modulo
# (.diseno_protocol_summary / .diseno_module_statuses) que vive en
# router_diseno_estudio.R; como prosecnurapp carga todos los R/ en un mismo
# namespace, no se duplica logica. El payload es deliberadamente compacto: no
# serializa datos crudos, mapas pesados, secretos ni entregables.

# Slugs de los modulos primarios que un proyecto puede "agregar". Deben coincidir
# con lib/modules.ts (PROSECNUR_MODULES). "diseno-estudio" es el modulo Bitacora.
.PROJECT_PRIMARY_SLUGS <- c(
  "diseno-estudio", "procesamiento", "dashboard", "hojas-ruta",
  "calc-muestra", "material-campo", "monitoreo", "editor-xlsform"
)

.project_normalize_modules <- function(value) {
  if (is.null(value)) return(NULL)
  # El alias va ANTES del filtro: un .pulso con "recopiladores" conserva el
  # módulo como "material-campo" en vez de perderlo (ADR 0108 §1).
  slugs <- .modulos_alias_aplicar(value)
  slugs <- slugs[slugs %in% .PROJECT_PRIMARY_SLUGS]
  as.list(unique(slugs))
}

# Lista curada de modulos agregados al proyecto, o NULL si nunca se definio
# (el frontend deriva un default a partir del avance real).
.project_added_modules <- function(s) {
  raw <- s$project_modules %||% NULL
  if (is.null(raw)) return(NULL)
  .project_normalize_modules(raw)
}

.overview_maturity <- function(statuses, score) {
  worked <- Filter(function(item) !identical(item$id, "proyecto"), statuses)
  has_any_work <- any(vapply(worked, function(item) {
    item$state %in% c("ready", "active")
  }, logical(1)))
  ready_count <- sum(vapply(statuses, function(item) identical(item$state, "ready"), logical(1)))
  active_count <- sum(vapply(statuses, function(item) identical(item$state, "active"), logical(1)))
  warning_count <- sum(vapply(statuses, function(item) identical(item$state, "warning"), logical(1)))
  pending_count <- sum(vapply(statuses, function(item) identical(item$state, "pending"), logical(1)))
  list(
    level = if (isTRUE(has_any_work)) "in_progress" else "new",
    has_any_work = isTRUE(has_any_work),
    readiness_score = as.integer(score),
    ready_count = as.integer(ready_count),
    active_count = as.integer(active_count),
    warning_count = as.integer(warning_count),
    pending_count = as.integer(pending_count),
    total_count = length(statuses)
  )
}

.overview_metrics <- function(s, protocol) {
  snapshot <- s$monitoreo_snapshot %||% NULL
  last_cut <- .diseno_scalar(
    (snapshot %||% list())$synced_at %||% (snapshot %||% list())$generated_at, ""
  )
  list(
    bases_count = as.integer(protocol$bases_count),
    records_count = as.integer(protocol$records_count),
    variables_count = as.integer(protocol$variables_count),
    sample_target_n = as.integer(protocol$sample_target_n),
    classroom_units_count = as.integer(protocol$classroom_units_count),
    monitoring_sources_count = as.integer(protocol$monitoring_sources_count),
    monitoring_family = .diseno_scalar(protocol$monitoring_family, ""),
    monitoreo_last_cut = last_cut
  )
}

# -----------------------------------------------------------------------------
# Helpers de extraccion defensiva para los facts por modulo. Todos toleran la
# ambiguedad de forma que introduce el round-trip del .pulso: un data.frame en
# sesion puede volver como data.frame (RDS) o como lista fila-a-fila (JSON), y
# un escalar como length-1 o NULL. Nada aqui debe poder lanzar: si el dato no
# esta, el fact degrada a 0/"" y la tarjeta lo oculta.
# -----------------------------------------------------------------------------

# Porcentaje conocido o -1 cuando no hay meta/dato (el frontend pinta "—").
.overview_pct <- function(v) {
  if (is.null(v) || length(v) == 0L) return(-1)
  n <- suppressWarnings(as.numeric(v[[1L]]))
  if (!is.finite(n) || n < 0) -1 else round(n, 1)
}

# Lee un escalar de un "summary" metric/value que puede venir orientado por
# columna (data.frame: $metric/$value vectores) o por fila (lista de {metric,value}).
.overview_summary_metric <- function(summary, key, default = 0L) {
  if (is.null(summary)) return(as.integer(default))
  metrics <- summary$metric
  values <- summary$value
  if (!is.null(metrics) && !is.null(values)) {
    metrics <- as.character(unlist(metrics, use.names = FALSE))
    values <- as.character(unlist(values, use.names = FALSE))
    idx <- match(key, metrics)
    if (!is.na(idx) && idx <= length(values)) {
      out <- suppressWarnings(as.numeric(values[[idx]]))
      return(if (is.finite(out)) as.integer(out) else as.integer(default))
    }
    return(as.integer(default))
  }
  if (is.list(summary)) {
    for (row in summary) {
      if (identical(.diseno_scalar(row$metric, ""), key)) {
        out <- suppressWarnings(as.numeric(.diseno_scalar(row$value, "")))
        return(if (is.finite(out)) as.integer(out) else as.integer(default))
      }
    }
  }
  as.integer(default)
}

# Valores de una columna de un tabular orientado por columna (df/lista de
# columnas) o por fila (lista de registros).
.overview_col_values <- function(tabular, colname) {
  if (is.null(tabular)) return(character(0))
  col <- tabular[[colname]]
  if (!is.null(col)) return(as.character(unlist(col, use.names = FALSE)))
  if (is.list(tabular)) {
    return(vapply(tabular, function(r) .diseno_scalar(r[[colname]], ""), character(1)))
  }
  character(0)
}

# Normaliza un plan/tabla a lista de registros (una entrada por fila).
.overview_rows <- function(tabular) {
  if (is.null(tabular)) return(list())
  if (is.data.frame(tabular)) {
    if (!nrow(tabular)) return(list())
    return(lapply(seq_len(nrow(tabular)), function(i) as.list(tabular[i, , drop = FALSE])))
  }
  if (is.list(tabular)) return(tabular)
  list()
}

# Monitoreo: KPIs conscientes de la familia (territorial/telefonico/aulas/
# acreditacion). Cada familia tiene su propio modelo de avance y su propia ruta
# en el snapshot, por eso el dispatch. En todas se prefiere el espejo que la
# vista viva dejo fresco (ver monitoreo_overview_facts.R) y solo se cae al
# tablero guardado como compatibilidad hacia atras.
#
# Las etiquetas viajan con los datos porque el numerador y el denominador NO
# significan lo mismo entre familias: en territorial es "validas sobre meta",
# en acreditacion/telefonico es "efectivas sobre universo". Una tarjeta que
# rotule ambas igual miente aunque las cifras sean correctas.
.overview_monitoreo_facts <- function(s, family) {
  # **El snapshot de aulas vive en su propia clave, y este lector miraba la
  # generica.**
  #
  # `monitoreo_aulas_snapshot` es donde el perfil de cursos-horario guarda su
  # corte y su tablero; `monitoreo_snapshot` es de las familias que sincronizan
  # con una plataforma. Medido el 2026-08-23 sobre el estudio de 193: el
  # generico estaba VACIO y el de aulas traia `synced_at` y un tablero con 700
  # unidades y 193 titulares, asi que la tarjeta del homepage salia con
  # `has_snapshot = FALSE` y todos sus KPIs en cero —«Sin corte», «Sin
  # sincronizar»— sobre un modulo con trabajo dentro.
  #
  # Se elige por CONTENIDO y no con `%||%`: la clave generica puede existir
  # vacia, y entonces el operador la conserva y no mira la otra. Mismo defecto
  # que el rescate del libro en `router_monitoreo.R`.
  snap <- s$monitoreo_snapshot %||% list()
  if (!length(snap) && identical(.diseno_scalar(family, ""), "aulas_universitarias")) {
    snap <- s$monitoreo_aulas_snapshot %||% list()
  }
  dash <- snap$dashboard %||% list()
  fam <- .diseno_scalar(family, "")
  collected <- 0L; valid <- 0L; target <- 0L; avance <- -1; alerts <- 0L
  # Las etiquetas describen los numeros que la tarjeta muestra: `valid_label` al
  # numerador y `collected_label` a `collected`, que NO es lo mismo entre
  # familias (respuestas recolectadas vs universo contactado).
  valid_label <- "válidos"; collected_label <- "recolectados"
  avance_label <- "avance de campo"
  actors_total <- 0L; actors_done <- 0L; lagging <- ""; lagging_pct <- -1
  if (identical(fam, "territorial")) {
    # Sin espejo ni tablero completo (proyecto recién abierto), los KPIs de
    # Avance del mismo corte que viajan en el `.pulso`; sin ellos, la lectura
    # queda pendiente (ver monitoreo_overview_respaldo.R).
    k <- snap$territorial_overview_facts %||% (dash$territorial_reports %||% list())$kpis %||%
      monitoreo_territorial_overview_facts_guardados(s) %||% list()
    collected <- as.integer(.diseno_num(k$total_respuestas, 0))
    # El numerador del avance son las EFECTIVAS de Kobo, las en observacion
    # incluidas (Gonzalo, 2026-11-02: «Ambos deben contar las efectivas de
    # Kobo, las observadas están en observación pero no quitan la cuenta»).
    # `k$validas` sale de `.monitoreo_territorial_efectivas`, la misma funcion
    # que `advance$validas` de Avance, asi que Home y Avance dicen la misma
    # cifra. Las en observacion siguen en la tarjeta como marca («N por revisar»).
    # Con envío por cuotas cuentan las que cierran una celda (`k$cuentan`), como en la barra de Monitoreo.
    valid <- if (is.null(k$cuentan)) monitoreo_territorial_efectivas_de_kpis(k) else as.integer(.diseno_num(k$cuentan, 0))
    target <- as.integer(.diseno_num(k$meta, 0))
    # El porcentaje se deriva del MISMO par que la tarjeta escribe (efectivas
    # sobre meta): `k$avance_pct` puede venir de otro numerador y la tarjeta
    # decía «1,283 de 1,200, meta cumplida» con «86 % avance de meta»
    # (auditoría visual 4 nov, hallazgo 9).
    # Se respeta el del módulo si cuadra con ese par (±1 punto, su redondeo).
    avance <- .overview_pct(k$avance_pct)
    if (target > 0L) {
      derivado <- round(100 * valid / target, 1)
      if (avance < 0 || abs(avance - derivado) > 1) avance <- derivado
    }
    # Solo `revision`: es el subconjunto de las efectivas en observacion
    # (efectivas + no_defendibles particionan el total),
    # mientras que los `geo_*` son un eje ortogonal de geolocalizacion. Sumarlos
    # daba mas "alertas" que casos no validos en el estudio.
    # Los casos en revision cuentan para el avance Y siguen pidiendo revision:
    # son dos lecturas distintas del mismo caso, no una contradiccion.
    alerts <- as.integer(.diseno_num(k$revision, 0))
    valid_label <- if (is.null(k$cuentan)) "efectivas" else "cuentan para la meta"
    # Territorial ya mide validas sobre meta; se nombra igual que las demas
    # familias para que "avance" signifique lo mismo en toda la app.
    if (target > 0L) avance_label <- "avance de meta"
  } else if (identical(fam, "aulas_universitarias")) {
    # `dash$kpis` al final: es donde estan de verdad cuando el snapshot viene
    # del propio perfil de aulas y no de un reporte publicado.
    k <- snap$aulas_overview_facts %||% (dash$aulas_universitarias_reports %||% list())$kpis %||%
      dash$kpis %||% list()
    collected <- as.integer(.diseno_num(k$respuestas_total, 0))
    valid <- as.integer(.diseno_num(k$respuestas_validas, 0))
    avance <- .overview_pct(k$avance_pct)
    # La meta del diseño (o del plan) que publica el espejo: con ella la
    # tarjeta dice "8 de 32", igual que la cabecera de Monitoreo.
    target <- as.integer(round(.diseno_num(k$meta, 0)))
    if (target > 0L) avance_label <- "avance de meta"
    # **Una brecha antes de salir a campo no es una alerta: es el trabajo.**
    #
    # `brechas` cuenta cursos-horario por debajo de su meta y
    # `quota_cells_pending` celdas de cuota sin cubrir. En un estudio que aun no
    # aplico nada, eso son TODAS: medido sobre el de 193 sin una sola
    # aplicacion, la suma daba **223** y la tarjeta habria dicho «223 por
    # revisar» sobre un modulo donde no hay nada que revisar todavia.
    #
    # Alertar de lo que falta hacer antes de empezar es la forma mas rapida de
    # que nadie mire las alertas cuando de verdad las haya.
    hay_campo <- .diseno_num(k$aulas_aplicadas, 0) > 0 || collected > 0
    alerts <- if (hay_campo) {
      as.integer(.diseno_num(k$quota_cells_pending, 0) + .diseno_num(k$brechas, 0))
    } else {
      0L
    }
    valid_label <- "válidas"
  } else if (fam %in% c("acreditacion", "telefonico")) {
    # Modelo de efectividad de la familia: efectivas sobre universo, el mismo
    # par que publica el "Reporte de avance para cliente". El bloque generico
    # `dash$kpis` NO sirve aqui (total = filas crudas de todas las fuentes,
    # valid == total, target = objetivo_total): daba 444.9% de avance.
    k <- snap$efectividad_overview_facts %||% NULL
    # Telefónico lee el reporte del corte, como su cabecera (ver
    # monitoreo_overview_facts.R, .monitoreo_overview_dashboard_telefonico).
    if (identical(fam, "telefonico")) dash <- .monitoreo_overview_dashboard_telefonico(dash, snap)
    # Fallback sin espejo: las cuotas por actor viven en la config del
    # monitoreo, no en el reporte, asi que hay que pasarlas.
    if (is.null(k)) {
      k <- monitoreo_efectividad_overview_facts(dash, (s$monitoreo_config %||% list())$goals)
    }
    if (!is.null(k)) {
      collected <- as.integer(.diseno_num(k$universo, 0))
      valid <- as.integer(.diseno_num(k$efectivas, 0))
      target <- as.integer(.diseno_num(k$meta, 0))
      alerts <- as.integer(.diseno_num(k$inconsistencias, 0))
      valid_label <- "efectivas"
      collected_label <- "universo"
      # El avance del operativo es contra la meta: cuanto falta por levantar.
      # El recorrido de la base es relevante, pero secundario; solo manda
      # cuando el estudio no declara meta que perseguir.
      if (target > 0L) {
        avance <- .overview_pct(k$avance_pct)
        avance_label <- "avance de meta"
      } else {
        avance <- .overview_pct(k$avance_universo_pct)
        avance_label <- "avance sobre universo"
      }
      # Cuotas por actor/segmento: el agregado orienta, pero quien decide donde
      # mirar es el que va ultimo. Sin el, un 36% global esconde un actor al 1%.
      actors_total <- as.integer(.diseno_num(k$actores, 0))
      actors_done <- as.integer(.diseno_num(k$actores_cumplidos, 0))
      lagging <- .diseno_scalar(k$rezagado, "")
      lagging_pct <- .overview_pct(k$rezagado_pct)
      # Lo que falta sin compensar entre públicos. Un espejo de un corte anterior
      # no lo trae: se calcula del tablero servido con las mismas metas.
      faltan <- k$faltan %||% tryCatch(
        monitoreo_efectividad_overview_facts(dash, (s$monitoreo_config %||% list())$goals)$faltan,
        error = function(e) NULL
      )
    } else {
      # Sin modelo de efectividad (aun no se sirvio el modulo) degradamos a un
      # conteo honesto: cuantas respuestas hay. NO se reporta avance ni
      # "validos" desde el bloque generico, que es de donde salia el 444.9%.
      gk <- dash$kpis %||% list()
      collected <- as.integer(.diseno_num(gk$total, 0))
      alerts <- as.integer(.diseno_num(gk$inconsistencies, 0))
    }
  } else {
    # Cualquier otra familia declarada por el engine (hoy `digital_general`) y
    # las que vengan: se reporta INVENTARIO, no avance. El bloque `kpis`
    # generico divide filas crudas entre `objetivo_total`, que es de donde
    # salia el 444.9% de acreditacion; publicar ese cociente para una familia
    # cuyo modelo no conocemos repetiria el mismo error con otro nombre.
    k <- dash$kpis %||% list()
    collected <- as.integer(.diseno_num(k$total, 0))
    alerts <- as.integer(.diseno_num(k$inconsistencies, 0))
  }
  # El espejo heredado de un corte anterior (lo deja el sync hasta que
  # Monitoreo re-espeja): la cifra no es del `monitoreo_last_cut` vigente.
  regenerando_desde <- monitoreo_overview_facts_heredado_de(snap, .monitoreo_overview_facts_field(fam))
  # Casos por revisar con la definición de la insignia de Control del modo; se
  # omite cuando su fuente no está (el frente no publica cifra).
  por_revisar <- tryCatch(monitoreo_overview_por_revisar(s, fam), error = function(e) NULL)
  out <- list(
    family = fam,
    has_snapshot = .diseno_has_content(snap),
    regenerando = nzchar(regenerando_desde),
    regenerando_desde = regenerando_desde,
    collected = collected,
    valid = valid,
    target = target,
    avance_pct = avance,
    alerts = alerts,
    valid_label = valid_label,
    collected_label = collected_label,
    avance_label = avance_label,
    actors_count = actors_total,
    actors_done = actors_done,
    lagging_actor = lagging,
    lagging_pct = lagging_pct
  )
  if (!is.null(por_revisar)) out$por_revisar <- por_revisar
  if (exists("faltan", inherits = FALSE) && length(faltan) == 1L && is.finite(faltan)) out$faltan <- as.integer(faltan)
  out
}

# Calculo de muestra: modo (aulas/territorial/general) + cifras del modo.
.overview_calc_facts <- function(s) {
  calc <- s$calc_muestra_estudio %||% list()
  macro <- .diseno_scalar(calc$macro_familia, "")
  aulas_sel <- s$calc_muestra_aulas_selection %||% NULL
  summary <- if (is.list(aulas_sel)) aulas_sel$summary else NULL
  titulares <- .overview_summary_metric(summary, "n_aulas_m1", 0L)
  students <- .overview_summary_metric(summary, "unique_students_covered", 0L)
  fac_vals <- .overview_col_values(if (is.list(aulas_sel)) aulas_sel$selection else NULL, "faculty")
  faculties <- length(unique(fac_vals[nzchar(fac_vals)]))
  comps <- calc$componentes %||% list()
  tech_vals <- vapply(comps, function(c) .diseno_scalar(c$tecnica, ""), character(1))
  # Un público por componente: dos con la misma categoría (pregrado y posgrado son
  # "estudiantes") son dos públicos, como los cuenta Cálculo.
  actor_vals <- vapply(comps, function(c) {
    nombre <- .diseno_scalar(c$actor, "")
    if (nzchar(nombre)) nombre else .diseno_scalar(c$actor_categoria, "")
  }, character(1))
  territories <- 0L
  for (comp in comps) {
    r <- comp$resultado %||% list()
    dt <- r$distribucion_territorios %||% r$distribucion_estratos %||% NULL
    if (!is.null(dt) && length(dt) > territories) territories <- length(dt)
  }
  has_aulas <- titulares > 0L || (!is.null(aulas_sel) && .diseno_has_content(aulas_sel))
  mode <- if (has_aulas) "aulas" else if (identical(macro, "territorial") || territories > 0L) "territorial" else "general"
  list(
    macro_familia = macro,
    mode = mode,
    aulas_titulares = as.integer(titulares),
    students_covered = as.integer(students),
    faculties_count = as.integer(faculties),
    territories_count = as.integer(territories),
    techniques_count = length(unique(tech_vals[nzchar(tech_vals)])),
    actors_count = length(unique(actor_vals[nzchar(actor_vals)])),
    # Con intención censal el n operativo es toda la población a invitar, no una muestra.
    censal = length(tech_vals[nzchar(tech_vals)]) > 0L && all(tech_vals[nzchar(tech_vals)] %in% c("intencion_censal", "censo"))
  ) |> c(.overview_calc_seleccion(s))
}

# Selección sobre un marco declarado (ADR 0090): N del marco, titulares,
# reservas y estratos de las corridas de sorteo, sumadas por componente. Sin
# corrida no se publica nada: la tarjeta cae a n operativo.
.overview_calc_seleccion <- function(s) {
  corridas <- Filter(function(x) is.list(x) && is.list(x$corrida),
                     (s$calc_muestra_general %||% list())$corridas %||% list())
  if (!length(corridas)) return(list())
  suma <- function(campo) {
    as.integer(sum(vapply(corridas, function(x) .diseno_num(x$corrida[[campo]], 0), numeric(1))))
  }
  estratos <- sum(vapply(corridas, function(x) {
    e <- x$estratos
    if (is.data.frame(e)) nrow(e) else length(e %||% list())
  }, numeric(1)))
  list(
    frame_n = suma("N"),
    titulares_count = suma("n_titulares"),
    reserves_count = suma("n_reservas"),
    strata_count = as.integer(estratos)
  )
}

# ¿Aplica Hojas de ruta en este estudio? Lo dice el Planner (ADR 0122 P2,
# `modos$hojas_ruta$aplica`): todo territorial, por UMP o por cuotas (ADR 0125 §2);
# un estudio sin territorial, no. Sin perfiles en el Planner
# no se sabe, y se asume que aplica, como antes.
.overview_hojas_aplica <- function(s) {
  modos <- tryCatch(.planner_modos(s), error = function(e) NULL)
  if (!is.list(modos) || !length(modos$perfiles)) return(TRUE)
  isTRUE(modos$hojas_ruta$aplica)
}

# Hojas de ruta: fase + salidas territoriales reales (distritos, manzanas,
# entrevistas, cuotas). Sustituye al enganoso "bloques de salida".
.overview_hojas_facts <- function(s) {
  cfg <- s$hojas_ruta_config %||% list()
  outputs <- s$hojas_ruta_workspace_outputs %||% list()
  sample <- outputs$sample %||% list()
  quota <- outputs$quota %||% list()
  runs <- s$hojas_ruta_runs %||% list()
  # Con la muestra sorteada, los distritos son los que tienen ruta: en un estudio por provincia los territorios
  # confirmados (164 en el demo nacional) no son los visitados (53).
  ubigeos_con_ruta <- unique(unlist(lapply(sample$blocks %||% list(), function(b) {
    if (is.list(b)) .diseno_scalar(b$ubigeo, "") else ""
  }), use.names = FALSE))
  ubigeos_con_ruta <- ubigeos_con_ruta[nzchar(ubigeos_con_ruta)]
  list(
    phase = .diseno_scalar(s$hojas_ruta_active_phase, ""),
    districts_count = if (length(ubigeos_con_ruta)) length(ubigeos_con_ruta) else length(cfg$territorios %||% list()),
    n_objetivo = as.integer(.diseno_num(cfg$n_objetivo, 0)),
    blocks_count = as.integer(.diseno_num(sample$n_blocks, 0)),
    replacement_blocks_count = as.integer(.diseno_num(sample$n_replacement_blocks, 0)),
    interviews_count = as.integer(.diseno_num(sample$total_entrevistas, 0)),
    quota_assigned = as.integer(.diseno_num(quota$total_asignado, 0)),
    from_pilot = .diseno_has_content(runs$pilot) && .diseno_has_content(runs$field),
    aplica = .overview_hojas_aplica(s)
  )
}

# Fichas QR (material-campo): del plan de aulas real, no de la seleccion de
# calculo de muestra. Titulares, fichas con enlace, facultades, elegibles.
.overview_fichas_facts <- function(s) {
  rows <- .overview_rows(s$monitoreo_aulas_plan %||% list())
  titulares <- 0L; titulares_with_link <- 0L; eligible <- 0
  facs <- character(0)
  for (r in rows) {
    wave <- .diseno_scalar(r$wave, "")
    role <- .diseno_scalar(r$sample_role, "")
    is_titular <- identical(wave, "M1") || identical(role, "titular")
    has_link <- nzchar(.diseno_scalar(r$link, ""))
    if (is_titular) {
      titulares <- titulares + 1L
      if (has_link) titulares_with_link <- titulares_with_link + 1L
    }
    fac <- .diseno_scalar(r$faculty, "")
    if (nzchar(fac)) facs <- c(facs, fac)
    eligible <- eligible + .diseno_num(r$eligible_n, 0)
  }
  list(
    total = length(rows),
    titulares = as.integer(titulares),
    # Fichas de titulares con enlace vs las que faltan por generar (las
    # reservas son respaldo; el operativo real se mide sobre titulares).
    with_link = as.integer(titulares_with_link),
    without_link = as.integer(max(0L, titulares - titulares_with_link)),
    faculties_count = length(unique(facs)),
    eligible_total = as.integer(eligible)
  )
}

# Instrumento VINCULADO al estudio (el que se uso para cargar la data), que no
# es lo mismo que el borrador del editor XLSForm. Un estudio puede tener un
# instrumento de 80 preguntas y un borrador vacio: leer solo el borrador hacia
# que la tarjeta dijera "1 pregunta" para un cuestionario de 100 variables.
# Ojo: nada de `%||%` sobre data.frames o listas largas. El operador de la casa
# es `if (is.null(a) || (length(a) == 1 && is.na(a))) b else a`, y con una
# estructura de mas de un elemento el `is.na` truena en coercion a logical(1).
.overview_instrumento_vinculado <- function(s) {
  # Después de codificar, el Home cuenta el formulario recibido, no el codificado (D1, 2026-12-10).
  primera <- names((s$estudio %||% list())$bases %||% list())[1]
  if (!is.null(primera) && !is.na(primera)) {
    recibido <- .estudio_instrumento_recibido(s, primera)
    if (is.list(recibido)) return(recibido)
  }
  fuentes <- s$rp_inst_sources
  if (is.list(fuentes) && length(fuentes) > 0L && is.list(fuentes[[1L]])) return(fuentes[[1L]])
  if (is.list(s$rp_inst)) return(s$rp_inst)
  if (is.list(s$instrumento)) return(s$instrumento)
  NULL
}

# Filas del survey que no se le preguntan a nadie: notas, cálculos, ocultos y
# datos automáticos. El editor no las cuenta como preguntas
# (`esPreguntaDelFormulario`), y la tarjeta del Home tampoco.
.OVERVIEW_TIPOS_NO_PREGUNTA <- c(
  "note", "calculate", "hidden", "start", "end", "today", "deviceid", "username",
  "start-geopoint", "audit", "phonenumber", "simserial", "subscriberid"
)

# Cuenta preguntas/secciones/catalogos de un instrumento ya normalizado
# (survey + choices). Mismo criterio que el conteo del borrador del editor,
# para que las dos lecturas sean comparables.
.overview_instrumento_conteos <- function(inst) {
  if (!is.list(inst)) return(NULL)
  survey <- inst$survey
  tipos <- .overview_col_values(survey, "type")
  nombres <- .overview_col_values(survey, "name")
  if (!length(tipos) || !length(nombres)) return(NULL)
  n <- min(length(tipos), length(nombres))
  grupos <- c("begin_group", "begin group", "begin_repeat", "begin repeat")
  cierres <- c("end_group", "end group", "end_repeat", "end repeat", "")
  preguntas <- 0L; secciones <- 0L
  for (i in seq_len(n)) {
    base <- tolower(trimws(sub("\\s.*$", "", tipos[[i]])))
    if (base %in% grupos) { secciones <- secciones + 1L; next }
    if (base %in% cierres || base %in% .OVERVIEW_TIPOS_NO_PREGUNTA) next
    if (nzchar(trimws(nombres[[i]]))) preguntas <- preguntas + 1L
  }
  listas <- .overview_col_values(inst$choices, "list_name")
  listas <- unique(listas[nzchar(listas)])
  list(
    questions_count = as.integer(preguntas),
    sections_count = as.integer(secciones),
    catalogs_count = as.integer(length(listas))
  )
}

# Editor XLSForm: cuestionario propio (preguntas/secciones/catalogos/origen),
# no la data del estudio.
.overview_form_facts <- function(s) {
  st <- s$xlsform_state %||% list()
  wb <- st$workbook %||% list()
  source_kind <- .diseno_scalar((st$source %||% list())$kind, "")
  survey <- wb$survey %||% list()
  cols <- as.character(unlist(survey$columns %||% list(), use.names = FALSE))
  rows <- survey$rows %||% list()
  questions <- 0L; sections <- 0L
  if (length(cols) && length(rows)) {
    ti <- match("type", cols)
    ni <- match("name", cols)
    group_markers <- c("begin_group", "begin group", "begin_repeat", "begin repeat")
    skip_markers <- c("end_group", "end group", "end_repeat", "end repeat", "")
    for (row in rows) {
      cells <- as.character(unlist(row, use.names = FALSE))
      t <- if (!is.na(ti) && ti <= length(cells)) cells[[ti]] else ""
      nm <- if (!is.na(ni) && ni <= length(cells)) cells[[ni]] else ""
      base <- tolower(trimws(sub("\\s.*$", "", t)))
      if (base %in% group_markers) { sections <- sections + 1L; next }
      if (base %in% skip_markers || base %in% .OVERVIEW_TIPOS_NO_PREGUNTA) next
      if (nzchar(nm)) questions <- questions + 1L
    }
  }
  choices <- wb$choices %||% list()
  ccols <- as.character(unlist(choices$columns %||% list(), use.names = FALSE))
  crows <- choices$rows %||% list()
  catalogs <- 0L
  li <- match("list_name", ccols)
  if (!is.na(li) && length(crows)) {
    lists <- vapply(crows, function(row) {
      cells <- as.character(unlist(row, use.names = FALSE))
      if (li <= length(cells)) cells[[li]] else ""
    }, character(1))
    catalogs <- length(unique(lists[nzchar(lists)]))
  }
  # El instrumento vinculado describe el estudio; el borrador del editor solo
  # describe lo que se esta editando. Cuando hay vinculado, manda ese.
  vinculado <- .overview_instrumento_conteos(.overview_instrumento_vinculado(s))
  # Lo que tiene abierto el editor, aparte: si la cifra sale del instrumento
  # vinculado, la tarjeta no puede decir «en edición» de un borrador distinto.
  draft_questions <- questions
  from_instrument <- FALSE
  if (!is.null(vinculado) && vinculado$questions_count > questions) {
    from_instrument <- TRUE
    questions <- vinculado$questions_count
    sections <- vinculado$sections_count
    catalogs <- vinculado$catalogs_count
    if (!nzchar(source_kind)) source_kind <- "xlsform"
  }
  list(
    source_kind = source_kind,
    questions_count = as.integer(questions),
    sections_count = as.integer(sections),
    catalogs_count = as.integer(catalogs),
    # Cuantos instrumentos hay vinculados al estudio: el borrador del editor es
    # UNO de ellos, asi que con varios la cuenta de preguntas de arriba no
    # describe el estudio y la tarjeta debe decir cuantos hay.
    instruments_count = as.integer(.diseno_instruments_count(s)),
    draft_questions_count = as.integer(draft_questions),
    from_instrument = isTRUE(from_instrument)
  )
}

# Procesamiento: forma del proyecto (unibase vs multibase) y cuantas bases
# llegaron a tener analitica lista. El avance de las cinco fases es GLOBAL en
# sesion (auditoria_run, codif_aplicado...), no por base; lo unico que si esta
# por base es `analitica_status_por_base`. Se publica lo que existe y no se
# inventa un avance por base que el backend no sabe.
.overview_procesamiento_facts <- function(s, protocol) {
  por_base <- s$analitica_status_por_base %||% list()
  # ADR 0157: el avance se cuenta por encuesta, como `bases_count`.
  tablas <- names(estudio_tablas_dependientes((s$estudio %||% list())$bases %||% list()))
  if (length(tablas) && is.list(por_base)) por_base <- por_base[setdiff(names(por_base), tablas)]
  listas <- 0L
  if (is.list(por_base)) {
    listas <- sum(vapply(por_base, function(estado) {
      is.list(estado) && length(estado) > 0L
    }, logical(1)))
  }
  list(
    processing_mode = .diseno_scalar(protocol$processing_mode, "multibase"),
    bases_count = as.integer(.diseno_num(protocol$bases_count, 0)),
    bases_con_analitica = as.integer(listas)
  )
}

# Dashboard: lo que la tarjeta del Home cuenta es el tablero (ADR 0151). Las cifras del tablero anterior
# (secciones, curación, último deploy) se fueron con su motor (ADR 0159).
.overview_dashboard_facts <- function(s) {
  list(tablero = tryCatch(.overview_tablero_facts(s), error = function(e) .overview_tablero_vacio()))
}

.overview_tablero_vacio <- function() {
  list(revision = 0L, paginas = 0L, bloques = 0L, recorridos = 0L, filtros = 0L,
       enlaces = 0L, publicado_en = "", revision_publicada = 0L)
}

# Resumen del tablero para el Home: páginas, bloques, recorridos, filtros del lector y
# enlaces publicados. Lectura sin validar (como `.tablero_exige_capacidad`): un
# documento de otra forma no debe tumbar el Home.
.overview_tablero_facts <- function(s) {
  t <- s[["dashboard_tablero"]]
  if (!is.list(t)) t <- list()
  paginas <- t$paginas %||% list()
  if (!is.list(paginas)) paginas <- list()
  bloques <- sum(vapply(paginas, function(p) {
    b <- if (is.list(p)) p$bloques else NULL
    if (is.list(b)) length(b) else 0L
  }, integer(1)))
  recorridos <- t$recorridos %||% list()
  filtros <- (t$cortes %||% list())$variables %||% list()
  enlaces <- .tablero_enlaces_leer(s)
  fechas <- unlist(lapply(enlaces, function(e) .diseno_scalar(e$publicado_en, "")), use.names = FALSE)
  fechas <- sort(fechas[nzchar(fechas)], decreasing = TRUE)
  revs <- vapply(enlaces, function(e) as.integer(.diseno_num(e$revision_publicada, 0)), integer(1))
  list(
    revision = as.integer(.diseno_num(t$revision, 0)),
    paginas = length(paginas),
    bloques = as.integer(bloques),
    recorridos = if (is.list(recorridos)) length(recorridos) else 0L,
    filtros = if (is.list(filtros) || is.character(filtros)) length(filtros) else 0L,
    enlaces = length(enlaces),
    publicado_en = if (length(fechas)) fechas[[1]] else "",
    # La revisión más nueva que salió en un enlace: si el tablero va por otra, hay cambios sin publicar.
    revision_publicada = if (length(revs)) max(revs) else 0L
  )
}

# Datos de dominio por módulo que las tarjetas del Home resaltan. La bitácora
# separa lo que el usuario REGISTRA (log de entradas) de lo PLANIFICADO
# (cronograma). El resto de módulos exponen sus cifras características, cada uno
# consciente del modo/ruta que el proyecto está usando. Cada extracción degrada
# a valores neutros ante datos ausentes; el envoltorio tryCatch evita que un
# proyecto atípico tumbe todo el overview.
.overview_facts <- function(s, protocol = list()) {
  plan <- s$plan_trabajo %||% list()
  tasks <- plan$tasks %||% list()
  today <- format(Sys.Date(), "%Y-%m-%d")

  dated <- Filter(function(t) {
    kind <- .diseno_scalar(t$kind, "")
    (kind %in% c("milestone", "deliverable")) && nzchar(.diseno_scalar(t$start_date, ""))
  }, tasks)
  next_title <- ""
  next_date <- ""
  if (length(dated) > 0L) {
    dates <- vapply(dated, function(t) .diseno_scalar(t$start_date, ""), character(1))
    ord <- order(dates)
    dated <- dated[ord]
    dates <- dates[ord]
    upcoming <- which(dates >= today)
    pick <- if (length(upcoming) > 0L) upcoming[[1L]] else length(dated)
    next_title <- .diseno_scalar(dated[[pick]]$activity, "")
    next_date <- dates[[pick]]
  }
  pending <- length(Filter(function(t) {
    !(.diseno_scalar(t$status, "planned") %in% c("done"))
  }, tasks))

  # Log de bitácora (lo que el usuario escribe), distinto del cronograma.
  entries <- tryCatch(.diseno_bitacora_entries(s), error = function(e) list())
  entries_count <- length(entries)
  last_entry_at <- if (entries_count > 0L) .diseno_scalar(entries[[1L]]$occurred_at, "") else ""
  last_entry_title <- if (entries_count > 0L) .diseno_scalar(entries[[1L]]$title, "") else ""
  tone_count <- function(tone) {
    if (entries_count == 0L) return(0L)
    sum(vapply(entries, function(e) identical(.diseno_scalar(e$tone, ""), tone), logical(1)))
  }

  safe <- function(expr, default) tryCatch(expr, error = function(e) default)

  list(
    bitacora = list(
      next_title = next_title,
      next_date = next_date,
      pending = as.integer(pending),
      total_tasks = length(tasks),
      entries_count = as.integer(entries_count),
      last_entry_at = last_entry_at,
      last_entry_title = last_entry_title,
      decisions_count = as.integer(tone_count("decision")),
      risks_count = as.integer(tone_count("riesgo")),
      blocks_count = as.integer(tone_count("bloqueo"))
    ),
    monitoreo = safe(.overview_monitoreo_facts(s, protocol$monitoring_family),
                     list(family = "", has_snapshot = FALSE, collected = 0L, valid = 0L,
                          regenerando = FALSE, regenerando_desde = "",
                          target = 0L, avance_pct = -1, alerts = 0L,
                          valid_label = "válidos", collected_label = "recolectados",
                          avance_label = "avance de campo", actors_count = 0L,
                          actors_done = 0L, lagging_actor = "", lagging_pct = -1)),
    calc = safe(.overview_calc_facts(s),
                list(macro_familia = "", mode = "general", aulas_titulares = 0L,
                     students_covered = 0L, faculties_count = 0L, territories_count = 0L,
                     techniques_count = 0L, actors_count = 0L, censal = FALSE)),
    hojas = safe(.overview_hojas_facts(s),
                 list(phase = "", districts_count = 0L, n_objetivo = 0L, blocks_count = 0L,
                      replacement_blocks_count = 0L, interviews_count = 0L,
                      quota_assigned = 0L, from_pilot = FALSE, aplica = TRUE)),
    "material-campo" = c(
      safe(.overview_fichas_facts(s),
           list(total = 0L, titulares = 0L, with_link = 0L, without_link = 0L,
                faculties_count = 0L, eligible_total = 0L)),
      # ADR 0111 §9: las campañas del módulo con su avance (aditivo).
      list(campaigns = safe(.collection_campaigns_overview(s), list()))
    ),
    editor = safe(.overview_form_facts(s),
                  list(source_kind = "", questions_count = 0L, sections_count = 0L,
                       catalogs_count = 0L, instruments_count = 0L,
                       draft_questions_count = 0L, from_instrument = FALSE)),
    procesamiento = safe(.overview_procesamiento_facts(s, protocol),
                         list(processing_mode = "multibase", bases_count = 0L,
                              bases_con_analitica = 0L)),
    dashboard = safe(.overview_dashboard_facts(s),
                     list(sections_count = 0L, excluded_vars_count = 0L, confirmed = FALSE,
                          published = FALSE, published_at = "", rows_count = 0L,
                          tablero = .overview_tablero_vacio()))
  )
}

# Nombre del proyecto para el Home. Usa el título del estudio, pero si está
# vacío o es el sentinel por defecto ("Estudio sin título") deriva del nombre
# del archivo .pulso (HSVG2026.pulso -> "HSVG2026") en vez de mostrar un
# placeholder genérico. Solo si tampoco hay archivo cae al sentinel.
.overview_project_name <- function(protocol, project_path) {
  title <- trimws(.diseno_scalar(protocol$title, ""))
  if (nzchar(title) && !title %in% c("Estudio sin título", "Proyecto sin título", "Proyecto sin titulo")) return(title)
  path <- .diseno_scalar(project_path, "")
  if (!nzchar(path)) path <- .diseno_scalar(protocol$project_file, "")
  path <- gsub("\\\\", "/", path)
  base <- trimws(sub("\\.pulso$", "", basename(path), ignore.case = TRUE))
  if (nzchar(base)) return(base)
  "Estudio sin título"
}

.project_overview_payload <- function(sid) {
  s <- session_get(sid)
  protocol <- .diseno_protocol_summary(s)
  statuses <- .diseno_module_statuses(s, protocol)
  # Un módulo que no aplica en el estudio (Hojas de ruta en conveniencia) no es un
  # pendiente: no entra al puntaje, a la madurez, a las siguientes acciones ni a los riesgos.
  if (!isTRUE(tryCatch(.overview_hojas_aplica(s), error = function(e) TRUE))) {
    statuses <- lapply(statuses, function(item) {
      if (identical(item$id, "hojas-ruta")) { item$aplica <- FALSE; item$summary <- "No aplica en este estudio" }
      item
    })
  }
  cuentan <- Filter(function(item) !identical(item$aplica, FALSE), statuses)
  weights <- vapply(cuentan, function(item) .diseno_state_weight(item$state), numeric(1))
  score <- as.integer(round(100 * sum(weights) / max(length(cuentan), 1L)))
  risks <- .diseno_risks(cuentan, protocol)
  maturity <- .overview_maturity(cuentan, score)
  has_project <- nzchar(.diseno_scalar(s$project_path, ""))

  payload <- list(
    ok = TRUE,
    schema = "project_overview_v1",
    generated_at = .diseno_now_iso(),
    project = list(
      name = .overview_project_name(protocol, s$project_path),
      client = .diseno_scalar(protocol$client, ""),
      code = .diseno_scalar(protocol$code, ""),   # ADR 0122: código del estudio, del Planner
      project_file = .diseno_scalar(protocol$project_file, ""),
      # El Inicio recuerda sus cifras por estudio, no por nombre de archivo.
      study_id = .proyecto_id_de_sesion(s),
      has_project = isTRUE(has_project),
      processing_mode = .diseno_scalar(protocol$processing_mode, "multibase"),
      saved_at = .diseno_scalar(s$project_last_saved_at, "")
    ),
    maturity = maturity,
    metrics = .overview_metrics(s, protocol),
    protocol = protocol,
    facts = .overview_facts(s, protocol),
    modules = statuses,
    next_actions = .diseno_next_actions(cuentan),
    risks = risks
  )
  # added_modules solo se incluye cuando el proyecto YA curó su lista (lista,
  # incluida la vacía []). Si nunca se curó (NULL), se OMITE la clave para que
  # el frontend derive el default — jsonlite serializaría NULL como {} y
  # rompería al frontend, por eso no lo mandamos como null.
  added <- .project_added_modules(s)
  if (!is.null(added)) payload$added_modules <- added
  payload
}

mount_project_overview <- function(pr) {
  pr |>
    plumber::pr_get("/api/project/overview",
                    wrap_endpoint(function(req, res) {
      .project_overview_payload(session_header(req))
    })) |>
    plumber::pr_post("/api/project/modules",
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body_raw <- if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else (req$postBody %||% "")
      body <- if (nzchar(trimws(body_raw))) {
        tryCatch(jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
                 error = function(e) list())
      } else {
        list()
      }
      modules <- .project_normalize_modules(body$modules %||% list())
      session_set(sid, "project_modules", modules %||% list())
      list(ok = TRUE, modules = modules %||% list())
    }))
}
