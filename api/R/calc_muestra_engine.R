# =============================================================================
# Motor de Cálculo de Muestra — multi-componente, multi-metodología
# =============================================================================
#
# Implementación de la visión canónica del compendio metodológico PULSO PUCP
# (outputs/fuentes_metodologicas/00_COMPENDIO_METODOLOGICO_PULSO.md).
#
# Alcance: módulo de CÁLCULO MUESTRAL PARA PROPUESTAS. El seguimiento
# durante el levantamiento y el cierre de campo viven en el módulo de
# Monitoreo (/monitoreo).
#
# Estructura central:
#
#   Estudio = {
#     id, titulo, fecha_creacion,
#     modo_trabajo (estimacion_preliminar | diseno_validado),
#     macro_familia (acreditacion, hsvg_universitario, linea_base_servicios, ...),
#     consideraciones_eticas (TRUE/FALSE — flag interno para protocolos
#       éticos en estudios con población especial),
#     contexto = { cliente, tipo_cliente, descripcion_libre },
#     componentes = [Componente, ...]
#   }
#
#   Componente = {
#     id, actor (string libre o template), tecnica (metodología),
#     origen_tamano (formula | meta_contractual | cobertura_esperada | matriz_perfiles_cualitativa),
#     marco = { universo_bruto, marco_validado, marco_contactable, estado,
#       notas, estratos, matriz_operativa },
#     parametros = {z, p, e, deff, ...},
#     meta = { tipo: 'objetivo'|'cuota'|'cobertura'|'contractual', valor, variable_control },
#     resultado = { ... salida del cálculo ... }
#   }
#
# Cobertura Fase 1:
#   1. prob_aleatorio_simple           → fórmula clásica y matriz tipo GIZ
#   2. prob_conglomerado_multietapico  → permite margen de error
#   3. intencion_censal                → cobertura esperada
#   4. barrido                         → cobertura operativa
#   5. no_prob_cuotas                  → matriz de cuotas
#   6. no_prob_conveniencia            → cuotas por estrato con clamp
#   7. listado_externo_meta_fija       → compatibilidad legacy; no se ofrece
#      como flujo nuevo del calculador.
#
# Medición recurrente queda fuera de la Fase 1 y aún levanta
# `E_METODOLOGIA_NO_IMPLEMENTADA` desde el endpoint /calcular.

# ---------------------------------------------------------------------------
# Constantes y defaults canónicos
# ---------------------------------------------------------------------------

.CM_VERSION <- 1L

# Dominio en el que un divisor por conglomerado sobrevive exactamente la
# normalización y entra a las fórmulas sin el piso `max(valor, 1)`.
# De dónde sale el número de titulares de un estrato. `aulas_base_fijas` es un
# entero pelado y el motor lo respeta venga de donde venga, así que sin esta
# etiqueta los tres orígenes producen números idénticos a la vista y el sustento
# no puede reconstruir el diseño.
#
# - "formula"       lo que calcula `cuota / (divisor × tau)`
# - "certificacion" lo que certificó la simulación de cobertura
# - "operativa"     lo que decidió el analista por juicio, sin criterio
#                   estadístico (Gonzalo, 2026-08-27: «si veo que derecho va muy
#                   justo le puedo agregar una más… esa agregación se puede
#                   llamar agregación operativa»). En HSVG26ULT es exactamente
#                   un aula: `max(fórmula, certeza)` da 173 y el final es 174.
# - ""              origen desconocido: proyectos anteriores a este campo.
#
# NO confundir con `aulas_extra_operativas`, que es el cupo de RESERVA y suma a
# `aulas_total`, no a los titulares.
.CM_AULAS_BASE_ORIGENES <- c("formula", "certificacion", "operativa")

# De dónde sale el `tau` de un estrato. "marco" lo escribe
# `calc_muestra_aulas_resolver_tau_estratos()` desde las tasas que publica el
# marco y se vuelve a derivar en cada cálculo; "manual" lo fijó el analista y
# manda. "" es un tau anterior a este campo (ver el resolver). Sin conservarlo
# aquí, el normalizador borraba la declaración y la puerta "manual" no podía
# sobrevivir a un guardado.
.CM_TAU_ORIGENES <- c("marco", "manual")

.CM_CONGLOMERADO_DIVISOR_MIN <- 1
.CM_CONGLOMERADO_DIVISOR_MAX <- 1000

.CM_TECNICAS_FASE_1 <- c(
  "prob_aleatorio_simple",
  "prob_estratificado",
  "prob_estratificado_independiente",
  "prob_conglomerado_multietapico",
  "sistematico",
  "intencion_censal",
  "barrido",
  "no_prob_cuotas",
  "no_prob_conveniencia",
  "listado_externo_meta_fija"
)

.CM_TECNICAS_TODAS <- c(
  "prob_aleatorio_simple",
  "prob_estratificado",
  "prob_estratificado_independiente",
  "prob_conglomerado_multietapico",
  "sistematico",
  "medicion_recurrente",
  "barrido",
  "intencion_censal",
  "listado_externo_meta_fija",
  "no_prob_conveniencia",
  "no_prob_cuotas"
)

.CM_ORIGENES_TAMANO <- c(
  "formula",
  "meta_contractual",
  "cobertura_esperada",
  "matriz_perfiles_cualitativa"
)

.CM_MODOS_TRABAJO <- c(
  "estimacion_preliminar",
  "diseno_validado"
)

.CM_MACRO_FAMILIAS <- c(
  "acreditacion",
  "encuesta_estudiantes",
  "hsvg_universitario",
  "territorial",
  "listado_telefonico",
  "linea_base_servicios",
  "estudio_propio"
)

.CM_NATURALEZAS_POR_TECNICA <- list(
  prob_aleatorio_simple            = "prob",
  prob_estratificado               = "prob",
  prob_estratificado_independiente = "prob",
  prob_conglomerado_multietapico   = "prob",
  sistematico                      = "prob",
  medicion_recurrente              = "prob",
  barrido                          = "operativo",
  intencion_censal                 = "operativo",
  listado_externo_meta_fija        = "operativo",
  no_prob_conveniencia             = "no_prob",
  no_prob_cuotas                   = "no_prob"
)

.CM_PERMITE_MARGEN_POR_TECNICA <- list(
  prob_aleatorio_simple            = TRUE,
  prob_estratificado               = TRUE,
  prob_estratificado_independiente = TRUE,
  prob_conglomerado_multietapico   = TRUE,
  sistematico                      = TRUE,
  medicion_recurrente              = TRUE,
  barrido                          = FALSE,
  intencion_censal                 = FALSE,
  listado_externo_meta_fija        = FALSE,
  no_prob_conveniencia             = FALSE,
  no_prob_cuotas                   = FALSE
)

.CM_ESTADOS_MARCO <- c(
  "no_definido",
  "bruto",
  "validado",
  "contactable",
  "listado_externo",
  "operativo"
)

.CM_NIVELES_RESPALDO <- c(
  "representatividad_estadistica",
  "representatividad_operacional",
  "representatividad_teorica_controlada",
  "cobertura_balanceada",
  "evidencia_descriptiva"
)

# Categorías canónicas de actores en acreditaciones PUCP (compendio §4.1).
# El sistema usa esto para inferir técnica y mínimo a cumplir según
# actor × canal × N, sin que el usuario tenga que elegir la técnica.
.CM_ACTOR_CATEGORIAS <- c(
  "estudiantes",
  "docentes",
  "administrativos",
  "egresados",
  "empleadores",      # cualitativo, no entra al cálculo cuantitativo
  "comite_consultivo", # cualitativo, no entra al cálculo cuantitativo
  "otros"
)

# Canales de recojo de información canónicos en acreditación.
# El canal determina la técnica operativa apropiada para cada actor.
.CM_CANAL_RECOJO <- c(
  "aula_qr",        # estudiantes: barrido en aulas con QR
  "telefonico",     # egresados típicamente, con conveniencia y regla canónica
  "online_email",   # docentes/administrativos: intención censal o cuotas
  "presencial",     # talleres, sesiones (cualitativos en su mayoría)
  "mixto",          # ej. egresados telefónico + correo
  "sin_definir"
)

.CM_DEFAULTS_PARAMS <- list(
  z = 1.96,
  p = 0.5,
  e = 0.05,
  deff = 1.5,
  tau = 0.7,
  oversample_pct = 0.10,
  tasa_contacto = 0.5,
  tasa_elegibilidad = 0.9,
  tasa_respuesta = 0.6,
  cobertura_objetivo = 0.50,
  # Defaults canónicos PULSO PUCP para conveniencia estratificada (documento
  # Marzo 2026; los egresados de acreditación ya no caen aquí desde el ADR
  # 0091, que los lleva a censo o MAS por precisión):
  #   - cobertura_objetivo = 0.50 (50% de cobertura por carrera)
  #   - n_minimo_estrato   = 30   (mínimo TCL para análisis válido)
  #   - tope_operativo     = 150  (cap por eficiencia/costos sobre N>300)
  # La regla aplicada por estrato es: cuota = clamp(ceil(N×0.50), 30, 150),
  # sin pedir más que el propio N del estrato. Aplica automáticamente cuando
  # la técnica del componente es no_prob_conveniencia y el marco tiene
  # estratos definidos.
  n_minimo_estrato = 30,
  tope_operativo = 150
)

# ---------------------------------------------------------------------------
# Normalización del Estudio
# ---------------------------------------------------------------------------

#' Normaliza un Estudio recibido del frontend a su forma canónica.
#'
#' @param estudio Lista (posiblemente parcial) con el estudio.
#' @return Lista normalizada con defaults aplicados y componentes validados.
calc_muestra_normalize_estudio <- function(estudio = list()) {
  if (is.null(estudio) || !is.list(estudio)) estudio <- list()

  list(
    version          = .CM_VERSION,
    id               = calc_str(estudio$id, ""),
    # Sin título por defecto: el nombre del estudio lo declara el Planner (ADR 0122).
    titulo           = calc_str(estudio$titulo, ""),
    fecha_creacion   = calc_str(estudio$fecha_creacion,
                                format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")),
    modo_trabajo     = calc_enum(estudio$modo_trabajo, .CM_MODOS_TRABAJO,
                                 "estimacion_preliminar"),
    macro_familia    = calc_enum(estudio$macro_familia, .CM_MACRO_FAMILIAS,
                                 "estudio_propio"),
    modo_sensible    = calc_bool(estudio$modo_sensible, default = FALSE),
    contexto         = .cm_normalize_contexto(estudio$contexto),
    componentes      = .cm_normalize_componentes(estudio$componentes),
    workspace        = .cm_normalize_workspace(estudio$workspace)
  )
}

.cm_normalize_contexto <- function(ctx) {
  if (is.null(ctx) || !is.list(ctx)) ctx <- list()
  list(
    cliente            = calc_str(ctx$cliente, ""),
    tipo_cliente       = calc_str(ctx$tipo_cliente, ""),
    descripcion_libre  = calc_str(ctx$descripcion_libre, "")
  )
}

# F5: ¿cambió contenido del estudio que ALIMENTA el reporte? El workspace es
# estado de UI que el autosave pega cada ~2 s (paneles, borradores, motor/
# recorrido) y NO participa del render del reporte, así que se excluye de la
# comparación. Ambos lados deben venir normalizados (todas las escrituras a
# sesión pasan por calc_muestra_normalize_estudio). prev NULL => TRUE
# (conservador: sin baseline, asumir cambio).
calc_muestra_estudio_cambio_relevante <- function(prev, nuevo) {
  strip <- function(e) {
    if (is.null(e) || !is.list(e)) return(NULL)
    e[setdiff(names(e), "workspace")]
  }
  !identical(strip(prev), strip(nuevo))
}

# F5: meta del reporte tras un PUT de estudio. Antes cada PUT hacía
# session_set(reporte, list(disponible = FALSE)): el autosave borraba
# job_id/path y la descarga devolvía 404 (E_NO_REPORTE) aunque el archivo
# existiera. Ahora la meta se PRESERVA y solo se marca `stale = TRUE` cuando
# cambió contenido relevante; la descarga sigue funcionando mientras el
# archivo exista y la UI puede avisar "desactualizado" con el flag.
calc_muestra_reporte_meta_tras_estudio <- function(meta, prev, nuevo) {
  meta <- if (is.list(meta)) meta else list(disponible = FALSE)
  if (calc_muestra_estudio_cambio_relevante(prev, nuevo)) meta$stale <- TRUE
  meta
}

# F5: marca el reporte como desactualizado preservando la meta (job_id/path/
# disponible). Para mutaciones que SIEMPRE cambian contenido del reporte
# (componentes, cálculo, iniciar estudio).
calc_muestra_reporte_meta_marcar_stale <- function(meta) {
  meta <- if (is.list(meta)) meta else list(disponible = FALSE)
  meta$stale <- TRUE
  meta
}

.cm_normalize_workspace <- function(ws) {
  if (is.null(ws) || !is.list(ws)) return(NULL)
  frame_modes <- c(
    "sin_definir",
    "acreditacion",
    "opinion_universitaria",
    "marco_disponible",
    "territorial_handoff",
    "legacy"
  )
  list(
    version = 2L,
    frame_mode = calc_enum(ws$frame_mode, frame_modes, "sin_definir"),
    marco_disponible = calc_str(ws$marco_disponible, ""),
    fuente_marco = calc_str(ws$fuente_marco, ""),
    unidad_observacion = calc_str(ws$unidad_observacion, ""),
    unidad_muestreo = calc_str(ws$unidad_muestreo, ""),
    variables_control = .cm_normalize_workspace_variables(ws$variables_control),
    escenarios = .cm_normalize_workspace_escenarios(ws$escenarios),
    source_mode = calc_enum(ws$source_mode, c("base_madre", "dos_bases", "seleccion_existente"), "base_madre"),
    source_bindings = .cm_normalize_workspace_source_bindings(ws$source_bindings),
    variable_mappings = .cm_normalize_workspace_variable_mappings(ws$variable_mappings),
    # W1: mapeos manuales de categorías (etiqueta/include por valor crudo).
    # Declarados por el cliente TS (CalcMuestraWorkspaceCategoryMapping); el
    # workspace es whitelist-only y sin esta entrada el round-trip PUT→GET
    # los BORRABA en silencio (gotcha conocido del repo).
    category_mappings = .cm_normalize_workspace_category_mappings(ws$category_mappings),
    publication_config = .cm_normalize_workspace_publication_config(ws$publication_config),
    aulas_config = .cm_normalize_workspace_aulas_config(ws$aulas_config),
    notas_diseno = calc_str(ws$notas_diseno, ""),
    run_history = .cm_normalize_workspace_run_history(ws$run_history),
    motor_recorrido = .cm_normalize_workspace_motor_recorrido(ws$motor_recorrido),
    # Etapa canónica del método HSyVBG: propuesta (data del semestre anterior)
    # vs campo (base de DTI del semestre de aplicación). Default propuesta.
    etapa = calc_enum(ws$etapa, c("propuesta", "campo"), "propuesta"),
    # Propuestas A, B, C del barrido (calc_muestra_propuesta_estudio.R).
    propuesta = .cm_normalize_workspace_propuesta(ws$propuesta)
  )
}

# Mini-historial de corridas (cálculo/selección) que el frontend registra en
# el workspace. Passthrough con dos garantías: solo entradas con id y cap de
# 12 (FIFO: se conservan las últimas). Proyectos viejos sin el campo -> list().
.cm_normalize_workspace_run_history <- function(items) {
  if (is.null(items) || !is.list(items) || length(items) == 0L) return(list())
  out <- Filter(function(item) {
    is.list(item) && nzchar(calc_str(item$id, ""))
  }, items)
  n <- length(out)
  if (n > 12L) out <- out[(n - 11L):n]
  out
}

# Estado persistido del Motor/Recorrido muestral que el frontend guarda en el
# workspace (perfil institucional editable + decisiones del usuario).
# Passthrough con garantías mínimas de tipo: `perfil` y `decisiones` son
# OPACOS para R — el normalizador defensivo real vive en el dominio TS del
# frontend. Proyectos viejos sin el campo -> NULL (retrocompat).
.cm_normalize_workspace_motor_recorrido <- function(mr) {
  if (is.null(mr) || !is.list(mr)) return(NULL)
  list(
    schema = calc_str(mr$schema, "calc_muestra_workspace_motor_v1"),
    fuente = calc_enum(mr$fuente, c("proyecto", "manual"), "proyecto"),
    perfil = if (is.list(mr$perfil)) mr$perfil else NULL,
    decisiones = if (is.list(mr$decisiones)) mr$decisiones else NULL,
    tocado = calc_bool(mr$tocado, default = FALSE),
    actualizado_at = calc_str(mr$actualizado_at, "")
  )
}

# W1: normalizador defensivo de los mapeos de categorías del workspace.
# Cada entrada exige `role` no vacío; sus `values` son pares {raw, label}
# con include (default TRUE: la categoría participa) y notas opcionales.
# El `raw` vacío se conserva: representa la categoría "sin dato" observada.
.cm_normalize_workspace_category_mappings <- function(items) {
  if (is.null(items) || !is.list(items) || length(items) == 0L) return(list())
  out <- lapply(items, function(item) {
    if (!is.list(item)) return(NULL)
    role <- calc_str(item$role, "")
    if (!nzchar(role)) return(NULL)
    values <- item$values %||% list()
    if (!is.list(values)) values <- list()
    values <- Filter(Negate(is.null), lapply(values, function(v) {
      if (!is.list(v)) return(NULL)
      list(
        raw = calc_str(v$raw, ""),
        label = calc_str(v$label, ""),
        include = calc_bool(v$include, TRUE),
        notes = calc_str(v$notes, "")
      )
    }))
    list(
      role = role,
      label = calc_str(item$label, ""),
      source_role = calc_str(item$source_role, ""),
      column = calc_str(item$column, ""),
      values = values
    )
  })
  Filter(Negate(is.null), out)
}

.cm_normalize_workspace_source_bindings <- function(items) {
  if (is.null(items) || !is.list(items) || length(items) == 0L) return(list())
  statuses <- c("pendiente", "declarada", "cargada", "validada", "revisar")
  out <- lapply(items, function(item) {
    if (!is.list(item)) return(NULL)
    role <- calc_str(item$role, "")
    label <- calc_str(item$label, "")
    if (!nzchar(role) && !nzchar(label)) return(NULL)
    binding <- list(
      id = calc_str(item$id, .cm_random_id()),
      role = role,
      label = label,
      status = calc_enum(item$status, statuses, "pendiente"),
      file_id = calc_str(item$file_id, ""),
      file_name = calc_str(item$file_name, ""),
      spreadsheet_id = calc_str(item$spreadsheet_id, ""),
      sheet_name = calc_str(item$sheet_name, ""),
      available_sheets = as.list(unique(stats::na.omit(as.character(unlist(item$available_sheets %||% list(), use.names = FALSE))))),
      suggested_sheet = calc_str(item$suggested_sheet, ""),
      detected_role = calc_str(item$detected_role, ""),
      compatibility_status = calc_str(item$compatibility_status, ""),
      sheet_diagnostics = item$sheet_diagnostics %||% list(),
      range = calc_str(item$range, ""),
      rows = calc_int(item$rows, 0L, min = 0L),
      columns = calc_int(item$columns, 0L, min = 0L),
      notes = calc_str(item$notes, "")
    )
    # ADR 0060/0146: el catálogo de filtros de corte describe a ESTA base y
    # viaja en su binding. Faltaba en esta lista blanca y se perdía cuando el
    # workspace llegaba normalizado (defecto 3 del ADR 0146). Solo se agrega
    # cuando viene, para no cambiar la forma de los demás bindings.
    if (is.list(item$filtros_corte) && length(item$filtros_corte)) {
      binding$filtros_corte <- item$filtros_corte
    }
    binding
  })
  Filter(Negate(is.null), out)
}

.cm_normalize_workspace_variable_mappings <- function(items) {
  if (is.null(items) || !is.list(items) || length(items) == 0L) return(list())
  out <- lapply(items, function(item) {
    if (!is.list(item)) return(NULL)
    role <- calc_str(item$role, "")
    label <- calc_str(item$label, "")
    if (!nzchar(role) && !nzchar(label)) return(NULL)
    list(
      role = role,
      label = label,
      required = calc_bool(item$required, FALSE),
      source_role = calc_str(item$source_role, ""),
      column = calc_str(item$column, ""),
      description = calc_str(item$description, "")
    )
  })
  Filter(Negate(is.null), out)
}

.cm_normalize_workspace_publication_config <- function(cfg) {
  if (is.null(cfg) || !is.list(cfg)) cfg <- list()
  list(
    google_sheets_enabled = calc_bool(cfg$google_sheets_enabled, FALSE),
    spreadsheet_id = calc_str(cfg$spreadsheet_id, ""),
    spreadsheet_url = calc_str(cfg$spreadsheet_url, ""),
    publication_mode = calc_str(cfg$publication_mode, "single_spreadsheet_multi_sheet"),
    internal_sheet_name = calc_str(cfg$internal_sheet_name, "CalcMuestra_Aulas_Interno"),
    client_sheet_name = calc_str(cfg$client_sheet_name, "CalcMuestra_Cliente"),
    frame_sheet_name = calc_str(cfg$frame_sheet_name, "Marco muestral"),
    sample_calculation_sheet_name = calc_str(cfg$sample_calculation_sheet_name, "Cálculo muestral"),
    classroom_selection_sheet_name = calc_str(cfg$classroom_selection_sheet_name, "Selección de cursos-horario"),
    replacement_sheet_name = calc_str(cfg$replacement_sheet_name, "Aulas de reemplazo"),
    agenda_sheet_name = calc_str(cfg$agenda_sheet_name, "Agenda de aulas"),
    methodology_sheet_name = calc_str(cfg$methodology_sheet_name, "Sustento metodológico"),
    include_workbook = calc_bool(cfg$include_workbook, TRUE),
    include_methodology = calc_bool(cfg$include_methodology, TRUE),
    include_frame_audit = calc_bool(cfg$include_frame_audit, TRUE),
    include_sample_calculation = calc_bool(cfg$include_sample_calculation, TRUE),
    include_classroom_selection = calc_bool(cfg$include_classroom_selection, TRUE),
    include_replacements = calc_bool(cfg$include_replacements, TRUE),
    pii_policy = calc_str(cfg$pii_policy, "sin_pii_cliente")
  )
}

.cm_normalize_chr_list <- function(x) {
  as.list(unique(stats::na.omit(as.character(unlist(x %||% list(), use.names = FALSE)))))
}

# W1: pesos del score de reemplazo. Lista nombrada numerica; los pesos
# conocidos del motor son la base y el input del usuario los sobreescribe
# clave a clave (valores no numericos/no finitos se descartan). Claves
# custom se conservan: el motor las lee por nombre con default propio.
.cm_normalize_workspace_score_weights <- function(w) {
  defaults <- calc_muestra_aulas_default_config()$selector$replacement_score_weights
  if (is.null(w) || !is.list(w) || is.null(names(w))) return(defaults)
  out <- defaults
  for (nm in names(w)) {
    if (!nzchar(nm)) next
    val <- suppressWarnings(as.numeric(unlist(w[[nm]], use.names = FALSE))[1])
    if (length(val) == 1L && is.finite(val)) out[[nm]] <- val
  }
  out
}

.cm_normalize_workspace_aulas_config <- function(cfg) {
  if (is.null(cfg) || !is.list(cfg)) return(list())
  selector_values <- c(
    "cube_balanceado",
    "local_pivotal_balanceado",
    "pool_controlado",
    "sistematico_pps",
    "estratificado_aleatorio",
    "manual_auditable",
    "pps_balanceado"
  )
  modalidad_values <- c("presencial_aula", "mixto_aula", "online_controlado")
  # Fuente única de los defaults de patrones de exclusión: el propio motor de
  # aulas (no se duplican literales aquí).
  filtros_default <- calc_muestra_aulas_default_config()$filters
  out <- list(
    schema = calc_str(cfg$schema, "calc_muestra_workspace_aulas_v1"),
    # Procedencia de la calibracion de efectividad. Séptima aparición de la
    # familia lista-cerrada (H8b documenta el patron): sin este passthrough,
    # cada round-trip del estudio BORRABA la declaracion sellada via
    # /marco/config y el build volvia a calibracion_embebida en silencio.
    efectividad = .cm_efectividad_normalize_config(cfg$efectividad),
    modalidad = calc_enum(cfg$modalidad, modalidad_values, "presencial_aula"),
    selector = calc_enum(cfg$selector, selector_values, "cube_balanceado"),
    selector_engine = calc_enum(cfg$selector_engine %||% cfg$selector, selector_values, "cube_balanceado"),
    method_family = calc_str(cfg$method_family, "balanced_probability"),
    min_elegibles_aula = calc_int(cfg$min_elegibles_aula, 15L, min = 1L, max = 10000L),
    accepted_conditions = .cm_normalize_chr_list(cfg$accepted_conditions %||% list("regular")),
    require_undergraduate = calc_bool(cfg$require_undergraduate, TRUE),
    require_adult = calc_bool(cfg$require_adult, TRUE),
    min_age = calc_int(cfg$min_age, 18L, min = 0L, max = 120L),
    require_in_person = calc_bool(cfg$require_in_person, TRUE),
    # Patrones de exclusión históricos (nivel/modalidad/sesión). H8b: al no
    # estar en esta whitelist, cada PUT/GET del estudio los BORRABA y el build
    # recibía los defaults del frontend (filtro de tipo de sesión apagado).
    # Mismo contrato que accepted_teacher_type_patterns: ausente -> default
    # del motor; una list() vacía explícita se respeta.
    # Facultades que el estudio decide NO incluir. Octava aparición de la
    # familia lista-cerrada: sin esta clave, la exclusión se aplicaba en el
    # build (viaja en `filters` del payload) pero NUNCA sobrevivía al guardado
    # —el `.pulso` volvía con la lista vacía y la decisión se perdía en
    # silencio—. Medido: de las 20 claves que el front envía en `aulas_config`,
    # esta era la única que se caía aquí.
    excluded_faculties = local({
      nombres <- .cm_normalize_chr_list(cfg$excluded_faculties %||% cfg$facultades_excluidas)
      limpios <- trimws(as.character(unlist(nombres, use.names = FALSE)))
      as.list(limpios[nzchar(limpios)])
    }),
    exclude_level_patterns = if (is.null(cfg$exclude_level_patterns)) {
      filtros_default$exclude_level_patterns
    } else {
      .cm_normalize_chr_list(cfg$exclude_level_patterns)
    },
    exclude_modality_patterns = if (is.null(cfg$exclude_modality_patterns)) {
      filtros_default$exclude_modality_patterns
    } else {
      .cm_normalize_chr_list(cfg$exclude_modality_patterns)
    },
    exclude_session_patterns = if (is.null(cfg$exclude_session_patterns)) {
      filtros_default$exclude_session_patterns
    } else {
      .cm_normalize_chr_list(cfg$exclude_session_patterns)
    },
    # Criterios adicionales del marco de aulas (docente/nivel/sede/c7/c8).
    # Sin estas entradas el round-trip de guardado del proyecto BORRA los
    # campos (el workspace es whitelist-only, gotcha conocido del repo).
    require_stable_teacher = calc_bool(cfg$require_stable_teacher, FALSE),
    # El default aplica SOLO cuando el campo viene ausente (NULL): una list()
    # vacía explícita se respeta (el usuario limpió los patrones a propósito).
    accepted_teacher_type_patterns = if (is.null(cfg$accepted_teacher_type_patterns)) {
      .cm_criterios_default_filters()$accepted_teacher_type_patterns
    } else {
      .cm_normalize_chr_list(cfg$accepted_teacher_type_patterns)
    },
    # ADR 0035: orden de jerarquía de tipos de docente. Cataloga cada CH con su
    # docente de mayor rango (aula_frame$teacher_type_top) SIN afectar la
    # inclusión. Whitelist-only: sin esta entrada el round-trip del proyecto
    # BORRA el orden y se pierde al reabrir. Ausente/vacío -> list() (el motor
    # aplica su orden académico por defecto).
    teacher_type_orden = .cm_normalize_chr_list(cfg$teacher_type_orden),
    # H7: patrones aceptados de formación (criterio de pregrado sobre la
    # columna real de la base); mismo contrato ausente->default / list()
    # explícita respetada.
    accepted_formation_patterns = if (is.null(cfg$accepted_formation_patterns)) {
      .cm_criterios_default_filters()$accepted_formation_patterns
    } else {
      .cm_normalize_chr_list(cfg$accepted_formation_patterns)
    },
    # H9: excepciones de tipo de sesión por unidad académica (passthrough con
    # el normalizador de calc_muestra_aulas_criterios.R).
    session_type_excepciones = .cm_criterios_normalize_session_excepciones(cfg$session_type_excepciones),
    # Passthrough defensivo: solo lista nombrada con rangos válidos; el
    # normalizador vive en calc_muestra_aulas_criterios.R.
    nivel_por_unidad = .cm_criterios_normalize_nivel_por_unidad(cfg$nivel_por_unidad),
    accepted_campuses = .cm_normalize_chr_list(cfg$accepted_campuses),
    require_min_prevalence = calc_bool(cfg$require_min_prevalence, FALSE),
    min_prevalence_pct = calc_num(cfg$min_prevalence_pct, 0.8, min = 0, max = 1),
    # Criterio 8, parte de FACULTAD del curso (acuerdo metodológico
    # 2026-07-15). Whitelist-only: sin estas entradas el round-trip del
    # proyecto BORRA el gate y no sobrevive reapertura.
    require_faculty_prevalence = calc_bool(cfg$require_faculty_prevalence, FALSE),
    min_faculty_prevalence_pct = calc_num(cfg$min_faculty_prevalence_pct, 0.8, min = 0, max = 1),
    require_cycle_homogeneity = calc_bool(cfg$require_cycle_homogeneity, FALSE),
    min_cycle_homogeneity_pct = calc_num(cfg$min_cycle_homogeneity_pct, 0.8, min = 0, max = 1),
    # Suite de criterios por categoría (scope alumno + aula). Whitelist-only:
    # sin esta entrada el round-trip del proyecto BORRA la selección y la suite
    # no sobrevive reapertura. Passthrough por el normalizador de criterios;
    # ausente/ inválido degrada a list() (sentinela de "sin selección" ->
    # marco por path legacy, retro-compat).
    criterios_seleccion = .cm_criterios_normalize_seleccion(cfg$criterios_seleccion),
    usar_grupos_tamano = calc_bool(cfg$usar_grupos_tamano, TRUE),
    grupos_tamano = cfg$grupos_tamano %||% list(),
    estratos_selector = .cm_normalize_chr_list(cfg$estratos_selector %||% c("faculty", "sex_top_1", "size_group")),
    balance_vars = .cm_normalize_chr_list(cfg$balance_vars %||% c("faculty", "sex_top_1", "size_group", "program", "level")),
    spread_vars = .cm_normalize_chr_list(cfg$spread_vars %||% c("program", "level", "schedule", "size_group")),
    candidate_pool_size = calc_int(cfg$candidate_pool_size, 500L, min = 1L, max = 100000L),
    simulation_runs = calc_int(cfg$simulation_runs, 500L, min = 0L, max = 100000L),
    # ADR 0082: el criterio de rerandomizacion se PERSISTE, y esta whitelist es
    # estricta —lo que no este aqui se pierde en el round-trip sin avisar—. El
    # ADR exige que el `.pulso` lo guarde para que el sustento pueda citarlo:
    # una muestra aceptada por un criterio que el proyecto no recuerda no se
    # puede reconstruir.
    rerandomizacion = .cm_rerandom_normalize_config(cfg$rerandomizacion),
    mos_strategy = calc_str(cfg$mos_strategy, "eligible_yield_winsorized"),
    coordination_mode = calc_str(cfg$coordination_mode, "permanent_random_number"),
    # W1: campos de reemplazos del DEFAULT_UNIVERSITY_AULAS_CONFIG (TS,
    # shared/constants.ts). Whitelist-only: sin estas entradas el round-trip
    # PUT→GET del estudio los BORRABA en silencio y la config de cadenas de
    # reemplazo no sobrevivia reapertura. Defaults desde el propio motor de
    # aulas (fuente unica, sin duplicar literales; TS y R coinciden).
    replacement_depth_strategy = calc_str(
      cfg$replacement_depth_strategy,
      calc_muestra_aulas_default_config()$selector$replacement_depth_strategy
    ),
    min_replacements_per_titular = calc_int(cfg$min_replacements_per_titular, 1L, min = 0L, max = 1000L),
    max_replacements_per_titular = calc_int(cfg$max_replacements_per_titular, 11L, min = 0L, max = 1000L),
    extra_pool_policy = calc_str(
      cfg$extra_pool_policy,
      calc_muestra_aulas_default_config()$selector$extra_pool_policy
    ),
    # Ausente -> default del motor; una list() vacia explicita se respeta
    # (mismo contrato que los patrones de exclusion).
    replacement_equivalence_vars = if (is.null(cfg$replacement_equivalence_vars)) {
      calc_muestra_aulas_default_config()$selector$replacement_equivalence_vars
    } else {
      .cm_normalize_chr_list(cfg$replacement_equivalence_vars)
    },
    replacement_score_weights = .cm_normalize_workspace_score_weights(cfg$replacement_score_weights),
    bolsas_reemplazo = calc_int(cfg$bolsas_reemplazo, 11L, min = 0L, max = 1000L),
    aulas_extra_operativas_default = calc_int(cfg$aulas_extra_operativas_default, 1L, min = 0L, max = 1000L),
    penalizacion_repetidos = calc_num(cfg$penalizacion_repetidos, 1.35, min = 0, max = 100),
    # Descuento secuencial de repetidos entre aulas del estrato (asesoría
    # muestral 2026-07-15 §10). Whitelist-only: sin esta entrada el
    # round-trip PUT→GET del estudio BORRA el flag. Ausente adopta el default
    # del engine; un FALSE explícito se conserva para históricos reproducibles.
    sequential_discount = calc_bool(
      cfg$sequential_discount,
      calc_muestra_aulas_default_config()$selector$sequential_discount
    ),
    # EF2/EF5/opcion B — whitelist-only: sin estas entradas el normalizador
    # del estudio DESPOJABA la decision en cada autosave (mordida 11, medida
    # con la base 2026 recien llegada: techo y faculty_targets a None).
    docente_unico = calc_bool(cfg$docente_unico, TRUE),
    techo_aulas_visitadas = calc_int(cfg$techo_aulas_visitadas, 0L, min = 0L, max = 100000L),
    faculty_targets = .cm_afijacion_normalize_targets(cfg$faculty_targets),
    pps_weight = calc_num(cfg$pps_weight, 0.25, min = 0, max = 100),
    coverage_weight = calc_num(cfg$coverage_weight, 1, min = 0, max = 100),
    monte_carlo_n = calc_int(cfg$monte_carlo_n, 500L, min = 0L, max = 100000L),
    semilla = calc_int(cfg$semilla, 20260619L, min = 0L, max = .Machine$integer.max),
    objective = cfg$objective %||% list(),
    # Particularidades del marco (asesoría muestral 2026-07-15 §12): mapa de
    # decisiones manuales por curso-horario (incluir/excluir/revisado + nota).
    # Whitelist-only: sin esta entrada el round-trip PUT→GET del estudio BORRA
    # las decisiones al guardar/reabrir el proyecto. Normalizador defensivo en
    # calc_muestra_aulas_particularidades.R.
    particularidades_decisiones = .cm_particularidades_normalize_decisiones(
      cfg$particularidades_decisiones
    ),
    alumnos_por_ch_decision = .cm_alumnos_por_ch_normalize_decision(
      cfg$alumnos_por_ch_decision
    ),
    notas_metodologicas = calc_str(cfg$notas_metodologicas, "")
  )
  n_aulas <- calc_int(
    cfg$n_aulas %||% cfg$aulas_titulares,
    NA_integer_,
    min = 1L,
    max = .Machine$integer.max
  )
  if (!is.na(n_aulas)) out$n_aulas <- n_aulas
  out
}

.cm_normalize_workspace_variables <- function(vars) {
  if (is.null(vars) || !is.list(vars) || length(vars) == 0L) return(list())
  tipos <- c("estrato", "cuota", "filtro", "segmento", "otro")
  out <- lapply(vars, function(v) {
    if (!is.list(v)) return(NULL)
    label <- calc_str(v$label, "")
    if (!nzchar(label)) return(NULL)
    list(
      id = calc_str(v$id, .cm_random_id()),
      label = label,
      tipo = calc_enum(v$tipo, tipos, "otro"),
      disponible = calc_bool(v$disponible, TRUE),
      notas = calc_str(v$notas, "")
    )
  })
  Filter(Negate(is.null), out)
}

.cm_normalize_workspace_escenarios <- function(escenarios) {
  if (is.null(escenarios) || !is.list(escenarios) || length(escenarios) == 0L) {
    return(list())
  }
  productos <- c(
    "muestra_probabilistica",
    "cobertura_marco",
    "matriz_cuotas",
    "componentes_mixtos"
  )
  out <- lapply(escenarios, function(e) {
    if (!is.list(e)) return(NULL)
    label <- calc_str(e$label, "")
    if (!nzchar(label)) return(NULL)
    list(
      id = calc_str(e$id, .cm_random_id()),
      label = label,
      descripcion = calc_str(e$descripcion, ""),
      activo = calc_bool(e$activo, FALSE),
      tecnica = calc_enum(e$tecnica, .CM_TECNICAS_TODAS, "prob_aleatorio_simple"),
      producto = calc_enum(e$producto, productos, "muestra_probabilistica"),
      component_id = calc_str(e$component_id, ""),
      incluir_reporte = calc_bool(e$incluir_reporte, FALSE),
      redondeo_multiplo = calc_int(e$redondeo_multiplo, 0L, min = 0L),
      parametros = if (is.list(e$parametros)) e$parametros else list()
    )
  })
  Filter(Negate(is.null), out)
}

.cm_normalize_componentes <- function(comps) {
  if (is.null(comps) || !is.list(comps) || length(comps) == 0L) {
    return(list())
  }
  lapply(comps, calc_muestra_normalize_componente)
}

#' Normaliza un Componente.
calc_muestra_normalize_componente <- function(comp = list()) {
  if (is.null(comp) || !is.list(comp)) comp <- list()
  tecnica <- calc_enum(comp$tecnica, .CM_TECNICAS_TODAS, "intencion_censal")

  # actor_categoria + canal_recojo permiten al motor inferir técnica y
  # mínimo a cumplir automáticamente para acreditaciones (cuadro maestro
  # PULSO PUCP Marzo 2026). Si están definidos, sobrescriben la técnica.
  actor_categoria <- calc_enum(comp$actor_categoria, .CM_ACTOR_CATEGORIAS, "otros")
  canal_recojo <- calc_enum(comp$canal_recojo, .CM_CANAL_RECOJO, "sin_definir")
  marco_normalizado <- .cm_normalize_marco(comp$marco)

  # Si el componente es de acreditación (tiene actor_categoria definido distinto
  # de "otros" y canal definido), inferimos técnica + parámetros canónicos
  # del cuadro maestro PULSO Marzo 2026.
  inferencia <- list(tecnica = NULL, regla = "manual",
                     justificacion = "Configuración manual sin inferencia.")
  parametros_in <- comp$parametros
  meta_in <- comp$meta
  N <- marco_normalizado$marco_validado
  if (actor_categoria != "otros" && canal_recojo != "sin_definir" && N > 0L) {
    inferencia <- .cm_inferir_acreditacion(actor_categoria, canal_recojo, N)
    if (!is.null(inferencia$tecnica)) {
      tecnica <- inferencia$tecnica
      # La inferencia provee DEFAULTS canónicos; el preset/usuario puede
      # divergir. Solo aplicar la inferencia cuando el preset no especificó
      # el campo. Usamos `fill_default` que agrega solo si está ausente.
      # fill_default: usa el valor del cuadro maestro cuando el preset/usuario
      # NO especificó el campo. Para campos numéricos, 0 cuenta como "no
      # especificado" (el usuario no llenó N ni meta).
      fill_default <- function(lst, key, value) {
        lst <- lst %||% list()
        cur <- lst[[key]]
        if (is.null(cur)) { lst[[key]] <- value; return(lst) }
        if (is.numeric(value) && is.numeric(cur) && cur == 0) {
          lst[[key]] <- value
        } else if (key %in% names(.CM_DEFAULTS_PARAMS) &&
                   is.numeric(value) && is.numeric(cur) &&
                   identical(as.numeric(cur), as.numeric(.CM_DEFAULTS_PARAMS[[key]]))) {
          lst[[key]] <- value
        }
        lst
      }
      if (!is.null(inferencia$minimo_cobertura)) {
        parametros_in <- fill_default(parametros_in, "cobertura_objetivo", inferencia$minimo_cobertura)
      }
      if (!is.null(inferencia$piso_n_minimo)) {
        parametros_in <- fill_default(parametros_in, "n_minimo_estrato", inferencia$piso_n_minimo)
      }
      if (!is.null(inferencia$tope_operativo)) {
        parametros_in <- fill_default(parametros_in, "tope_operativo", inferencia$tope_operativo)
      }
      meta_in <- .cm_cuadro_liberar_meta(meta_in, actor_categoria, canal_recojo, N)
      valor_meta_antes <- meta_in$valor
      if (!is.null(inferencia$minimo_cuota)) {
        meta_in <- fill_default(meta_in, "valor", inferencia$minimo_cuota)
      }
      if (!is.null(inferencia$variable_control)) {
        meta_in <- fill_default(meta_in, "variable_control", inferencia$variable_control)
      }
      if (!is.null(inferencia$minimo_n)) {
        meta_in <- fill_default(meta_in, "valor", inferencia$minimo_n)
      }
      meta_in <- .cm_cuadro_sellar_meta(meta_in, valor_meta_antes)
      # Parámetros canónicos para estudiantes ≥3001: aplicar como defaults
      if (!is.null(inferencia$params_canonicos)) {
        for (key in names(inferencia$params_canonicos)) {
          parametros_in <- fill_default(parametros_in, key, inferencia$params_canonicos[[key]])
        }
      }
    }
  }

  parametros_norm <- .cm_normalize_parametros(parametros_in, tecnica)
  tecnica_cambio <- !is.null(inferencia$tecnica) && nzchar(calc_str(comp$tecnica, "")) &&
    !identical(calc_str(comp$tecnica, ""), tecnica)

  list(
    id                = calc_str(comp$id, .cm_random_id()),
    actor             = calc_str(comp$actor, "Componente"),
    actor_id          = calc_str(comp$actor_id, ""),
    actor_categoria   = actor_categoria,
    canal_recojo      = canal_recojo,
    tecnica           = tecnica,
    naturaleza        = .CM_NATURALEZAS_POR_TECNICA[[tecnica]],
    # Si el cuadro de acreditación cambió la técnica guardada (ADR 0091:
    # docentes y egresados de cuotas/conveniencia a MAS), el origen y el
    # respaldo guardados describen la técnica vieja: se toman los de la nueva.
    origen_tamano     = if (tecnica_cambio) .cm_origen_default_para(tecnica)
                        else calc_enum(comp$origen_tamano, .CM_ORIGENES_TAMANO,
                                       .cm_origen_default_para(tecnica)),
    nivel_respaldo    = if (tecnica_cambio) .cm_respaldo_default_para(tecnica)
                        else calc_enum(comp$nivel_respaldo, .CM_NIVELES_RESPALDO,
                                       .cm_respaldo_default_para(tecnica)),
    marco             = marco_normalizado,
    parametros        = parametros_norm,
    # Correcciones declaradas: qué valor llegó fuera de rango y cuál se usó.
    # Contra `parametros_in`: lo que la inferencia de acreditación completó
    # no llegó fuera de rango, lo puso el cuadro maestro.
    avisos_parametros = .cm_general_avisos_parametros(parametros_in, parametros_norm,
                                                      comp$avisos_parametros),
    meta              = .cm_normalize_meta(meta_in),
    inferencia_acreditacion = inferencia,
    # Opaco, lo escribe calcular(). El único retoque es el repair del carrier
    # I20: el autosave reingresa el estudio por JSON y un `"global": null`
    # parseado a NULL nombrado se reemitiría como `{}` (contrato roto).
    resultado         = calc_muestra_comparacion_reparar_resultado(comp$resultado)
  )
}

# ---------------------------------------------------------------------------
# CRUD de la colección de componentes del estudio
# ---------------------------------------------------------------------------
#
# El router de calc-muestra delega aquí el add/update/delete de la lista de
# componentes: el matching por id, el orden de inserción y la generación de
# ids `cmp-` son comportamiento observable del contrato HTTP y viven en el
# engine para ser testeables sin plumber.

#' Inserta o actualiza un componente en la colección, preservando el orden.
#'
#' Con `op = "update"` y un id no vacío reemplaza in-place el componente con
#' ese id; si el id no existe en la colección, lo agrega al final (contrato
#' histórico del endpoint). Con cualquier otra `op` agrega al final,
#' generando un id `cmp-` cuando falta.
#'
#' @param componentes Lista actual de componentes normalizados.
#' @param componente Componente ya pasado por calc_muestra_normalize_componente.
#' @param op `"add"` (default) o `"update"`.
#' @return Lista de componentes actualizada.
calc_muestra_componentes_upsert <- function(componentes, componente, op = "add") {
  if (!is.list(componentes)) componentes <- list()
  if (identical(op, "update") && nzchar(componente$id %||% "")) {
    ids <- vapply(componentes, function(c) c$id, character(1))
    idx <- match(componente$id, ids)
    if (is.na(idx)) return(c(componentes, list(componente)))
    componentes[[idx]] <- componente
    return(componentes)
  }
  if (!nzchar(componente$id %||% "")) componente$id <- .cm_random_id()
  c(componentes, list(componente))
}

#' Devuelve la colección sin el componente del id dado (orden intacto).
#'
#' Un id inexistente deja la colección igual; no es error del engine — el
#' endpoint decide qué contrato exponer ante ids desconocidos.
calc_muestra_componentes_sin <- function(componentes, id) {
  if (!is.list(componentes) || !length(componentes)) return(list())
  ids <- vapply(componentes, function(c) c$id, character(1))
  componentes[ids != id]
}

# ---------------------------------------------------------------------------
# Cuadro maestro de inferencia para acreditaciones PUCP (compendio §4.1)
# ---------------------------------------------------------------------------

#' Infiere técnica y mínimo a cumplir según actor × canal × N.
#'
#' Aplica el cuadro maestro canónico de PULSO PUCP Marzo 2026. Devuelve
#' lista con técnica recomendada, mínimo, regla aplicada y justificación.
#' El usuario NO elige técnica directamente: la elige indirectamente al
#' declarar actor + canal + N.
.cm_inferir_acreditacion <- function(actor, canal, N) {
  # ADR 0143: por correo, teléfono o mixto se invita a toda la base.
  barrido <- .cm_cuadro_inferir_barrido(actor, canal)
  if (!is.null(barrido)) return(barrido)
  if (actor == "administrativos") {
    return(list(
      tecnica = "intencion_censal",
      minimo_cobertura = 0.80,
      regla = "intencion_censal_80",
      justificacion = "Administrativos: intención censal con cobertura mínima 80% (alta disponibilidad y respuesta)."
    ))
  }
  if (actor == "docentes") {
    # Corte por precisión, no por N fijo: calc_muestra_acreditacion_cuadro.R.
    if (.cm_cuadro_conviene_censo(N, .CM_CUADRO_DOCENTES)) {
      return(list(
        tecnica = "intencion_censal",
        minimo_cobertura = .CM_CUADRO_COBERTURA_CENSAL,
        variable_control = "dedicacion_docente",
        regla = "intencion_censal_60_mientras_mas_pida_60",
        justificacion = "Docentes: intención censal con cobertura mínima 60%, porque una muestra aleatoria a ±5% pediría al menos ese 60% de la nómina."
      ))
    }
    return(list(
      tecnica = "prob_aleatorio_simple",
      # La no respuesta ya se cubre con la tasa (60 %): sin sobremuestra
      # encima, que la inflaría dos veces.
      params_canonicos = c(.CM_CUADRO_DOCENTES, list(tasa_respuesta = .CM_CUADRO_COBERTURA_CENSAL,
                                                     oversample_pct = 0)),
      variable_control = "dedicacion_docente",
      regla = "mas_e5_si_censo_pide_mas_que_la_muestra",
      justificacion = "Docentes: muestra aleatoria de la nómina a ±5% (95% de confianza, p = 0.5), estratificada por dedicación si el marco la trae, con la respuesta inflada al 60% de cobertura observada. Da margen de error, cosa que 150 cuotas no daban."
    ))
  }
  if (actor == "estudiantes") {
    if (canal == "aula_qr" && !.cm_cuadro_conviene_censo(N, .CM_CUADRO_ESTUDIANTES_AULA)) {
      # Corte por precisión, no por N fijo: calc_muestra_acreditacion_cuadro.R.
      return(list(
        tecnica = "prob_conglomerado_multietapico",
        params_canonicos = c(.CM_CUADRO_ESTUDIANTES_AULA,
                             list(oversample_pct = 0.50, tasa_respuesta = 0.70,
                                  promedio_conglomerado = 25, tau = 0.50)),
        regla = "conglomerados_e25_deff2_si_censo_pide_mas_que_la_muestra",
        justificacion = "Estudiantes con marco de cursos-horario: conglomerados por aulas a ±2.5% (95% de confianza, p = 0.5, deff 2), sobremuestra 50%. Se selecciona al azar porque intentar el censo con cobertura mínima de 60% pediría más encuestas que la muestra."
      ))
    }
    return(list(
      tecnica = "intencion_censal",
      minimo_cobertura = 0.60,
      regla = "intencion_censal_60_mientras_mas_pida_60",
      justificacion = "Estudiantes: intención censal con cobertura mínima 60%, porque la muestra por aulas a ±2.5% pediría al menos ese 60% (o no hay marco de cursos-horario que seleccionar)."
    ))
  }
  # Corte por precisión, no por N fijo: calc_muestra_acreditacion_cuadro.R.
  if (actor == "egresados") return(.cm_cuadro_inferir_egresados(N))
  # Actores cualitativos o sin clasificación: no inferir.
  list(tecnica = NULL, regla = "sin_inferencia",
       justificacion = "Actor cualitativo o sin clasificación canónica.")
}

.cm_origen_default_para <- function(tecnica) {
  switch(tecnica,
    prob_conglomerado_multietapico = "formula",
    prob_aleatorio_simple          = "formula",
    prob_estratificado             = "formula",
    sistematico                    = "formula",
    medicion_recurrente            = "formula",
    intencion_censal               = "cobertura_esperada",
    barrido                        = "cobertura_esperada",
    listado_externo_meta_fija      = "meta_contractual",
    no_prob_cuotas                 = "matriz_perfiles_cualitativa",
    no_prob_conveniencia           = "matriz_perfiles_cualitativa",
    "cobertura_esperada"
  )
}

.cm_respaldo_default_para <- function(tecnica) {
  switch(tecnica,
    prob_conglomerado_multietapico = "representatividad_estadistica",
    prob_aleatorio_simple          = "representatividad_estadistica",
    prob_estratificado             = "representatividad_estadistica",
    sistematico                    = "representatividad_estadistica",
    medicion_recurrente            = "representatividad_estadistica",
    intencion_censal               = "representatividad_operacional",
    barrido                        = "representatividad_operacional",
    listado_externo_meta_fija      = "cobertura_balanceada",
    no_prob_cuotas                 = "representatividad_teorica_controlada",
    no_prob_conveniencia           = "evidencia_descriptiva",
    "evidencia_descriptiva"
  )
}

.cm_normalize_marco <- function(marco) {
  if (is.null(marco) || !is.list(marco)) marco <- list()
  universo_bruto    <- calc_int(marco$universo_bruto,    0L, min = 0L)
  marco_validado    <- calc_int(marco$marco_validado,    0L, min = 0L)
  marco_contactable <- calc_int(marco$marco_contactable, 0L, min = 0L)
  estratos          <- .cm_normalize_estratos(marco$estratos)
  matriz_operativa  <- .cm_normalize_matriz_operativa(marco$matriz_operativa)

  # Si hay estratos, derivar el marco_validado de la suma de estratos cuando
  # no se haya provisto explícitamente. Esto evita que el usuario tenga que
  # mantener dos números sincronizados a mano.
  if (length(estratos) > 0L && marco_validado == 0L) {
    marco_validado <- sum(vapply(estratos, function(e) e$N, integer(1)))
    if (universo_bruto == 0L) universo_bruto <- marco_validado
    if (marco_contactable == 0L) marco_contactable <- marco_validado
  }
  if (length(matriz_operativa) > 0L && marco_validado == 0L) {
    marco_validado <- sum(vapply(matriz_operativa, function(e) e$N, integer(1)))
    if (universo_bruto == 0L) universo_bruto <- marco_validado
    if (marco_contactable == 0L) marco_contactable <- marco_validado
  }

  list(
    universo_bruto    = universo_bruto,
    marco_validado    = marco_validado,
    marco_contactable = marco_contactable,
    estado            = calc_enum(marco$estado, .CM_ESTADOS_MARCO, "no_definido"),
    notas             = calc_str(marco$notas, ""),
    estratos          = estratos,
    # Nombre de la variable que forman los estratos ("Facultad") cuando se declaran a mano, sin archivo de marco
    # del que leer la columna; lo usa la propuesta para rotular los segmentos de cruce.
    variable_estrato  = calc_str(marco$variable_estrato, ""),
    matriz_operativa  = matriz_operativa
  )
}

#' Normaliza la lista de estratos del marco (opcional).
#'
#' Cada estrato representa un sub-grupo del universo (típicamente una
#' facultad para HSVG/acreditación, o un distrito para territorial).
#' Soporta sub-estratos por sexo (N_a/N_b con labels libres) y parámetros
#' estadísticos/operativos por estrato: e_facultad, p_facultad,
#' promedio_conglomerado y tau.
#'
#' @param estratos Lista (de listas) recibida del frontend o NULL.
#' @return Lista normalizada de estratos validados (puede ser vacía).
.cm_normalize_estratos <- function(estratos) {
  if (is.null(estratos) || !is.list(estratos) || length(estratos) == 0L) {
    return(list())
  }
  out <- lapply(estratos, function(e) {
    if (!is.list(e)) return(NULL)
    label <- calc_str(e$label, "")
    if (!nzchar(label)) return(NULL)
    N <- calc_int(e$N, 0L, min = 0L)
    if (N <= 0L) return(NULL)
    N_a <- calc_int(e$N_a, 0L, min = 0L)
    N_b <- calc_int(e$N_b, 0L, min = 0L)
    # Si los sub-estratos suman 0, asumir 50/50 sobre N.
    if (N_a + N_b == 0L) {
      N_a <- N %/% 2L
      N_b <- N - N_a
    }
    list(
      id                    = calc_str(e$id, .cm_random_id()),
      label                 = label,
      N                     = N,
      N_a                   = N_a,
      N_b                   = N_b,
      sub_a_label           = calc_str(e$sub_a_label, "Sub-estrato A"),
      sub_b_label           = calc_str(e$sub_b_label, "Sub-estrato B"),
      e_facultad            = calc_num(e$e_facultad, 0.05, min = 0.001, max = 0.99),
      p_facultad            = calc_num(e$p_facultad, NA_real_, min = 0, max = 1),
      confianza_facultad    = calc_num(e$confianza_facultad, NA_real_, min = 0.5, max = 0.999),
      z_facultad            = calc_num(e$z_facultad, NA_real_, min = 0.5, max = 5),
      cuota_fija            = calc_int(e$cuota_fija, 0L, min = 0L),
      sobremuestra_fija     = calc_int(e$sobremuestra_fija, 0L, min = 0L),
      aulas_base_fijas      = calc_int(e$aulas_base_fijas, 0L, min = 0L),
      aulas_base_certificada = calc_int(e$aulas_base_certificada, 0L, min = 0L),
      aulas_base_origen     = calc_enum(e$aulas_base_origen, .CM_AULAS_BASE_ORIGENES, ""),
      aulas_base_nota       = calc_str(e$aulas_base_nota, ""),
      aulas_extra_operativas = calc_int(e$aulas_extra_operativas, 0L, min = 0L),
      # Promedio del tamaño de conglomerado del estrato. GUARDA EL PROMEDIO Y
      # NADA MAS.
      #
      # Se deja dicho porque durante un tiempo no fue asi: al sellar la decision
      # de alumnos por CH se materializaba aqui el estadistico ELEGIDO —P25
      # incluido— y se ponia `mediana_conglomerado` en 0. El campo decia
      # «promedio» guardando otra cosa, y sellar borraba la mediana medida del
      # marco, con lo que un estudio que despues quisiera `min_media_mediana` se
      # quedaba sin con que. Desde 2026-08-27 («la separacion para el 5») el
      # divisor sellado tiene campo propio y este volvio a su significado.
      #
      # Si hay que materializar un divisor otra vez, va en
      # `divisor_conglomerado`, NO aqui.
      promedio_conglomerado = calc_num(e$promedio_conglomerado, 0, min = 0,
                                        max = .CM_CONGLOMERADO_DIVISOR_MAX),
      # El divisor sellado y su estadistico. 0 = no hay decision sellada, y
      # entonces manda el par promedio/mediana como siempre.
      divisor_conglomerado  = calc_num(e$divisor_conglomerado, 0, min = 0,
                                       max = .CM_CONGLOMERADO_DIVISOR_MAX),
      divisor_estadistico   = calc_str(e$divisor_estadistico, ""),
      # Mediana del tamaño de conglomerado del estrato (opcional, la aporta el
      # perfil del marco de aulas: est_aula_mediana por facultad). Solo se usa
      # cuando parametros$estadistico_conglomerado la pide; 0 = ausente.
      mediana_conglomerado  = calc_num(e$mediana_conglomerado, 0, min = 0,
                                       max = .CM_CONGLOMERADO_DIVISOR_MAX),
      tau                   = calc_num(e$tau, 0, min = 0, max = 1),
      tau_origen            = calc_enum(e$tau_origen, .CM_TAU_ORIGENES, ""),
      tau_frame_hash        = calc_str(e$tau_frame_hash, ""),
      tau_reseteado_desde   = calc_num(e$tau_reseteado_desde, 0, min = 0, max = 1)
    )
  })
  Filter(Negate(is.null), out)
}

#' Normaliza una matriz operativa territorio x servicio.
#'
#' Cada fila representa el volumen de marco usado para dimensionar una línea
#' de base ocasional, por ejemplo atenciones mensuales por municipalidad y
#' servicio. El cálculo de muestra puede estimar n por territorio y distribuir
#' cuotas por servicio con piso mínimo.
.cm_normalize_matriz_operativa <- function(matriz) {
  if (is.null(matriz) || !is.list(matriz) || length(matriz) == 0L) {
    return(list())
  }
  out <- lapply(matriz, function(e) {
    if (!is.list(e)) return(NULL)
    territorio <- calc_str(e$territorio, "")
    servicio <- calc_str(e$servicio, "")
    if (!nzchar(territorio) || !nzchar(servicio)) return(NULL)
    N <- calc_int(e$N %||% e$volumen, 0L, min = 0L)
    if (N <= 0L) return(NULL)
    list(
      id         = calc_str(e$id, .cm_random_id()),
      territorio = territorio,
      servicio   = servicio,
      N          = N,
      notas      = calc_str(e$notas, "")
    )
  })
  Filter(Negate(is.null), out)
}

.CM_TECNICAS_DE_ELEMENTOS <- c("prob_aleatorio_simple", "prob_estratificado", "sistematico")

.cm_normalize_parametros <- function(par, tecnica) {
  if (is.null(par) || !is.list(par)) par <- list()
  list(
    z                 = calc_num(par$z, .CM_DEFAULTS_PARAMS$z, min = 0.5, max = 5),
    # p en (0, 1) abierto: con 0 o 1 la varianza es cero y n sale 0 (H20).
    p                 = calc_num(par$p, .CM_DEFAULTS_PARAMS$p, min = 1e-6, max = 1 - 1e-6),
    e                 = calc_num(par$e, .CM_DEFAULTS_PARAMS$e, min = 0.001, max = 0.5),
    # En un diseño de elementos —MAS, estratificado, sistemático— el deff de
    # referencia es 1: heredar 1.5 inflaba 370 a 545 con N=10.000 sin que nadie
    # lo hubiera declarado (research H07). Las demás técnicas conservan 1.5:
    # las de aulas para que un .pulso viejo no cambie su n, y las censales y
    # de cuotas porque la inferencia de acreditación reconoce «no declarado»
    # comparando contra ese 1.5 (`fill_default`): con 1 el estudiante de
    # aulas perdía su deff canónico 2 y bajaba de 1904 a 1176 con N = 5000
    # (ADR 0091: el n sale de ±2,5 % con ese deff).
    deff              = calc_num(par$deff,
                                 if (tecnica %in% .CM_TECNICAS_DE_ELEMENTOS) 1 else .CM_DEFAULTS_PARAMS$deff,
                                 min = 1, max = 10),
    tau               = calc_num(par$tau, .CM_DEFAULTS_PARAMS$tau, min = 0, max = 1),
    oversample_pct    = calc_num(par$oversample_pct, .CM_DEFAULTS_PARAMS$oversample_pct,
                                 min = 0, max = 2),
    tasa_contacto     = calc_num(par$tasa_contacto, .CM_DEFAULTS_PARAMS$tasa_contacto,
                                 min = 0.01, max = 1),
    tasa_elegibilidad = calc_num(par$tasa_elegibilidad, .CM_DEFAULTS_PARAMS$tasa_elegibilidad,
                                 min = 0.01, max = 1),
    tasa_respuesta    = calc_num(par$tasa_respuesta, .CM_DEFAULTS_PARAMS$tasa_respuesta,
                                 min = 0.01, max = 1),
    cobertura_objetivo = calc_num(par$cobertura_objetivo, .CM_DEFAULTS_PARAMS$cobertura_objetivo,
                                  min = 0.01, max = 1),
    promedio_conglomerado = calc_num(par$promedio_conglomerado, 25,
                                     min = .CM_CONGLOMERADO_DIVISOR_MIN,
                                     max = .CM_CONGLOMERADO_DIVISOR_MAX),
    # Estadístico del tamaño de conglomerado para las cuotas por estrato.
    # Default "media" = comportamiento histórico bit a bit (back-compat);
    # "mediana"/"min_media_mediana" usan la mediana_conglomerado del estrato
    # cuando el marco/perfil la aportó (declarativo si no hay mediana).
    # Asignación entre estratos del estratificado del motor general (E3):
    # proporcional a N_h (histórica) o de Neyman, ∝ N_h·S_h.
    asignacion        = calc_enum(par$asignacion, .CM_ASIGNACIONES, "proporcional"),
    # Qué se estima (H21): una proporción (e absoluto) o una media (e
    # relativo, con el coeficiente de variación esperado).
    tipo_indicador    = calc_enum(par$tipo_indicador, .CM_TIPOS_INDICADOR, "proporcion"),
    cv                = calc_num(par$cv, 1, min = 0.01, max = 10),
    estadistico_conglomerado = calc_enum(par$estadistico_conglomerado,
                                         c("media", "mediana", "min_media_mediana"), "media"),
    n_minimo_estrato  = calc_int(par$n_minimo_estrato, .CM_DEFAULTS_PARAMS$n_minimo_estrato,
                                 min = 0L, max = 10000L),
    tope_operativo    = calc_int(par$tope_operativo, .CM_DEFAULTS_PARAMS$tope_operativo,
                                 min = 0L, max = 100000L)
  )
}

.cm_normalize_meta <- function(meta) {
  if (is.null(meta) || !is.list(meta)) meta <- list()
  tipo_opts <- c("objetivo", "cuota", "cobertura", "contractual")
  list(
    tipo              = calc_enum(meta$tipo, tipo_opts, "objetivo"),
    valor             = calc_int(meta$valor, 0L, min = 0L),
    variable_control  = calc_str(meta$variable_control, ""),
    sub_cuotas        = if (is.list(meta$sub_cuotas)) meta$sub_cuotas else list(),
    # «cuadro» si la puso la inferencia de acreditación (se recalcula);
    # «usuario» si la tecleó alguien (manda). Vacío: legado sin marca.
    origen            = calc_enum(meta$origen, c("", "usuario", "cuadro"), "")
  )
}

.cm_random_id <- function() {
  paste0("cmp-",
         paste(sample(c(0:9, letters), 8, replace = TRUE), collapse = ""))
}

# ---------------------------------------------------------------------------
# Validador de inferencia permitida (compendio §18.3)
# ---------------------------------------------------------------------------

#' Verifica si un componente puede reportar margen de error formalmente.
#'
#' Retorna lista con `permitido` (bool) y `motivos` (chr) si no permitido.
#' Bloquea cuando: no es técnica probabilística, falta marco completo,
#' falta probabilidad conocida documentada, conglomerados sin UPM/deff.
calc_muestra_validar_inferencia <- function(comp) {
  permite_por_tecnica <- isTRUE(.CM_PERMITE_MARGEN_POR_TECNICA[[comp$tecnica]])
  if (!permite_por_tecnica) {
    return(list(
      permitido = FALSE,
      motivos = sprintf(
        "La técnica '%s' no admite margen de error formal (naturaleza: %s).",
        comp$tecnica, comp$naturaleza
      )
    ))
  }
  # Cada motivo dice la regla Y EL VALOR que la incumple. Decian solo la regla
  # —«deff debe ser >= 1»— y con eso el analista sabe que hay algo mal pero no
  # que puso 0.8, ni si le falto un pelo o un mundo. Estos motivos son lo unico
  # que explica por que el resultado sale sin margen de error formal.
  motivos <- character()
  if (isTRUE(comp$marco$marco_validado <= 0L)) {
    motivos <- c(motivos, sprintf(
      "Falta marco validado: la cantidad de unidades elegibles es %s.",
      format(comp$marco$marco_validado)
    ))
  }
  if (identical(comp$marco$estado, "no_definido") ||
      identical(comp$marco$estado, "operativo")) {
    motivos <- c(motivos, sprintf(
      "El estado del marco es '%s' y debe ser 'validado' o superior.",
      comp$marco$estado
    ))
  }
  if (identical(comp$tecnica, "prob_conglomerado_multietapico")) {
    if (comp$parametros$deff < 1) {
      motivos <- c(motivos, sprintf(
        "deff es %s y debe ser >= 1 para conglomerados.",
        format(comp$parametros$deff)
      ))
    }
    if (comp$parametros$tau <= 0 || comp$parametros$tau > 1) {
      motivos <- c(motivos, sprintf(
        "La tasa de rendimiento τ es %s y debe estar en (0, 1].",
        format(comp$parametros$tau)
      ))
    }
  }
  list(
    permitido = length(motivos) == 0L,
    motivos = if (length(motivos) == 0L) NULL else paste(motivos, collapse = " ")
  )
}

# ---------------------------------------------------------------------------
# Cálculo por metodología (Fase 1: 4 técnicas)
# ---------------------------------------------------------------------------

#' Calcula el resultado de un componente según su técnica.
#'
#' Despacha a la función específica de la metodología. Retorna lista con
#' el bundle de resultados serializables.
calc_muestra_calcular_componente <- function(comp) {
  comp <- calc_muestra_normalize_componente(comp)

  if (!comp$tecnica %in% .CM_TECNICAS_FASE_1) {
    stop_api(501, "E_METODOLOGIA_NO_IMPLEMENTADA",
             sprintf("La técnica '%s' todavía no está implementada en el calculador.",
                     comp$tecnica))
  }

  inferencia <- calc_muestra_validar_inferencia(comp)

  resultado <- switch(comp$tecnica,
    prob_aleatorio_simple          = .cm_calc_mas(comp, inferencia),
    prob_estratificado             = .cm_calc_estratificado(comp, inferencia),
    prob_estratificado_independiente = .cm_calc_estratificado_independiente(comp, inferencia),
    prob_conglomerado_multietapico = .cm_calc_conglomerado(comp, inferencia),
    sistematico                    = .cm_calc_sistematico(comp, inferencia),
    intencion_censal               = .cm_calc_intencion_censal(comp),
    barrido                        = .cm_calc_barrido(comp),
    no_prob_cuotas                 = .cm_calc_cuotas(comp),
    no_prob_conveniencia           = .cm_calc_conveniencia(comp),
    listado_externo_meta_fija      = .cm_calc_listado_externo(comp)
  )

  resultado$inferencia <- inferencia
  # Tope en el marco también para cuotas y conveniencia (H05 cubría sólo las
  # técnicas probabilísticas): docentes de acreditación con N = 251 pasaban a
  # cuotas de 150 y mandaban 275 a campo, más que la población entera.
  if (comp$tecnica %in% c("no_prob_cuotas", "no_prob_conveniencia")) {
    N_marco <- as.integer(if ((comp$marco$marco_contactable %||% 0L) > 0L) comp$marco$marco_contactable
                          else comp$marco$marco_validado %||% 0L)
    if (N_marco > 0L) {
      avisos_tope <- NULL
      if (!is.na(resultado$n_objetivo %||% NA) && resultado$n_objetivo > N_marco) {
        avisos_tope <- sprintf("La meta (%d) supera el marco (%d): se piden todas las unidades.",
                               as.integer(resultado$n_objetivo), N_marco)
        resultado$n_objetivo <- N_marco
      }
      if (!is.na(resultado$n_operativo %||% NA) && resultado$n_operativo > N_marco) {
        avisos_tope <- c(avisos_tope, sprintf(
          "El n a campo (%d) alcanza el marco: se aborda el marco completo (%d).",
          as.integer(resultado$n_operativo), N_marco))
        resultado$sobremuestra <- as.integer(max(0L, N_marco - (resultado$n_operativo - (resultado$sobremuestra %||% 0L))))
        resultado$n_operativo <- N_marco
      }
      if (length(avisos_tope)) resultado$advertencia <- paste(c(avisos_tope, resultado$advertencia), collapse = " ")
    }
  }
  # Una meta menor que el n que exige el margen manda, pero se dice (H12): el
  # diseño no alcanza el error declarado y el resultado publica cuál alcanza.
  if (comp$tecnica %in% .CM_TECNICAS_DE_ELEMENTOS &&
      !is.na(resultado$n_teorico %||% NA) && !is.na(resultado$n_objetivo %||% NA) &&
      resultado$n_objetivo < resultado$n_teorico) {
    ea <- resultado$precision_alcanzada %||% NA
    alcance <- if (is.na(ea)) "el error total no se puede estimar (hay estratos sin casos)"
               else sprintf("el error alcanzado es ±%.1f %s, no ±%.1f", 100 * ea, if (.cm_general_es_media(comp$parametros)) "% de la media" else "puntos", 100 * comp$parametros$e)
    resultado$advertencia <- paste(c(sprintf(
      "La meta declarada (%d) es menor que el n que exige el margen (%d): %s.",
      as.integer(resultado$n_objetivo), as.integer(resultado$n_teorico), alcance), resultado$advertencia), collapse = " ")
  }
  if (length(comp$avisos_parametros)) {
    resultado$avisos_parametros <- comp$avisos_parametros
    resultado$advertencia <- paste(c(
      vapply(comp$avisos_parametros, `[[`, character(1), "texto"),
      resultado$advertencia
    ), collapse = " ")
  }
  # La memoria sustituida viaja con el resultado para que Método y Resultados
  # la muestren: el n se defiende en la pantalla, no sólo en el XLSX.
  if (comp$tecnica %in% .CM_TECNICAS_DE_ELEMENTOS && !is.na(resultado$n_teorico %||% NA)) {
    resultado$memoria_calculo <- tryCatch(calc_muestra_general_memoria(comp, resultado),
                                          error = function(e) NULL)
  }
  resultado$computado_at <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  resultado$tecnica <- comp$tecnica
  resultado
}

# Estadístico efectivo del tamaño de conglomerado de UN estrato, según
# parametros$estadistico_conglomerado. Decisión (mínimo cambio coherente):
# el campo es DECLARATIVO cuando el estrato solo trae el promedio manual —
# "mediana"/"min_media_mediana" operan únicamente si el estrato aporta
# mediana_conglomerado (> 0, típicamente copiada del perfil del marco:
# est_aula_mediana por facultad); sin mediana degradan DECLARADAMENTE a la
# media. `usado` audita esa degradación por estrato en la salida de cuotas.
.cm_estadistico_conglomerado_estrato <- function(e, par) {
  # El divisor SELLADO manda sobre todo lo demas: es la decision vigente de
  # alumnos por CH, ya resuelta por estrato, y su estadistico viaja al lado.
  # Vive en campo propio desde 2026-08-27 (decision de Gonzalo, «la separacion
  # para el 5»); antes se materializaba dentro de `promedio_conglomerado`, que
  # ademas obligaba a poner la mediana en 0 y con eso borraba la medida del
  # marco. Los proyectos anteriores no traen este campo y caen a la logica de
  # siempre, que sigue intacta debajo.
  sellado <- calc_num(e$divisor_conglomerado, 0, min = 0,
                      max = .CM_CONGLOMERADO_DIVISOR_MAX)
  if (sellado > 0) {
    return(list(valor = sellado, usado = calc_str(e$divisor_estadistico, "media")))
  }
  media <- if ((e$promedio_conglomerado %||% 0) > 0) e$promedio_conglomerado else par$promedio_conglomerado
  mediana <- calc_num(e$mediana_conglomerado, 0, min = 0,
                      max = .CM_CONGLOMERADO_DIVISOR_MAX)
  modo <- calc_enum(par$estadistico_conglomerado, c("media", "mediana", "min_media_mediana"), "media")
  if (identical(modo, "mediana") && mediana > 0) {
    return(list(valor = mediana, usado = "mediana"))
  }
  if (identical(modo, "min_media_mediana") && mediana > 0) {
    return(list(valor = min(media, mediana), usado = "min_media_mediana"))
  }
  list(valor = media, usado = "media")
}

.cm_z_estrato <- function(e, z_default) {
  if (!is.null(e$z_facultad) && !is.na(e$z_facultad) && e$z_facultad > 0) {
    return(e$z_facultad)
  }
  if (!is.null(e$confianza_facultad) && !is.na(e$confianza_facultad) &&
      e$confianza_facultad > 0 && e$confianza_facultad < 1) {
    return(stats::qnorm(1 - (1 - e$confianza_facultad) / 2))
  }
  z_default
}

#' Calcula resultado para conglomerados multietápico.
#'
#' Si el marco tiene `estratos` definidos, además del n total devuelve:
#'   - `distribucion_estratos`: cuota por estrato (proporcional al N)
#'   - `distribucion_sub`: cuota por sub-estrato (sexo) dentro de cada estrato
#'   - `aulas_por_estrato`: unidades operativas necesarias por estrato
.cm_calc_conglomerado <- function(comp, inferencia) {
  N <- comp$marco$marco_validado
  par <- comp$parametros
  estratos <- comp$marco$estratos %||% list()
  tiene_estratos <- length(estratos) > 0L

  if (!inferencia$permitido) {
    n_teorico <- if (N > 0L) {
      calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = par$deff)
    } else NA_integer_
    return(list(
      n_teorico              = n_teorico,
      n_objetivo             = n_teorico,
      n_operativo            = n_teorico,
      unidades_operativas    = NA_integer_,
      precision_alcanzada    = NA_real_,
      sobremuestra           = 0L,
      origen_tamano          = comp$origen_tamano,
      advertencia            = paste("Resultado calculado sin habilitar margen de error formal.",
                                     inferencia$motivos)
    ))
  }

  n_bruto    <- calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = 1)
  n_teorico  <- calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = par$deff)
  n_objetivo <- .cm_aplicar_ajuste_objetivo(n_teorico, comp)
  n_operativo <- as.integer(n_objetivo)
  sobremuestra <- as.integer(ceiling(n_operativo * par$oversample_pct))

  unidades_operativas_global <- as.integer(ceiling(
    n_objetivo / (max(par$promedio_conglomerado, .CM_CONGLOMERADO_DIVISOR_MIN) * max(par$tau, 0.01))
  ))

  precision_alcanzada <- calc_e_desde_n_muestra(
    n = n_objetivo, N = N, p = par$p, z = par$z, deff = par$deff
  )

  base_result <- list(
    n_bruto                = as.integer(n_bruto),
    n_teorico              = as.integer(n_teorico),
    n_objetivo             = as.integer(n_objetivo),
    n_operativo            = as.integer(n_operativo + sobremuestra),
    unidades_operativas    = unidades_operativas_global,
    precision_alcanzada    = precision_alcanzada,
    sobremuestra           = sobremuestra,
    origen_tamano          = comp$origen_tamano
  )

  if (!tiene_estratos) {
    return(base_result)
  }

  # --- Distribución estratificada ---------------------------------------
  # 1. Distribuir n_objetivo proporcional al N de cada estrato (con cuadratura).
  cuotas_fijas <- vapply(estratos, function(e) e$cuota_fija %||% 0L, integer(1))
  tiene_cuotas_fijas <- all(cuotas_fijas > 0L)
  pesos <- vapply(estratos, function(e) e$N, integer(1))
  labels <- vapply(estratos, function(e) e$label, character(1))
  cuotas_estrato <- if (tiene_cuotas_fijas) {
    cuotas_fijas
  } else {
    distribuir_proporcional_pesos(
      n_total = n_objetivo,
      pesos = pesos,
      redondeo = .cm_redondeo_distribucion_universitaria(comp)
    )
  }
  if (sum(cuotas_estrato) != n_objetivo) {
    idx_max <- which.max(pesos)
    cuotas_estrato[idx_max] <- as.integer(max(0L, cuotas_estrato[idx_max] + n_objetivo - sum(cuotas_estrato)))
  }
  sobremuestras_fijas <- vapply(estratos, function(e) e$sobremuestra_fija %||% 0L, integer(1))
  if (all(sobremuestras_fijas > 0L)) {
    base_result$sobremuestra <- as.integer(sum(sobremuestras_fijas) - n_objetivo)
    base_result$n_operativo <- as.integer(sum(sobremuestras_fijas))
  }

  # 2. Sub-distribuir cada cuota por sub-estrato (sexo), proporcional a N_a/N_b.
  distribucion_sub <- vector("list", 0L)
  for (i in seq_along(estratos)) {
    e <- estratos[[i]]
    cuota <- cuotas_estrato[i]
    pesos_sub <- c(e$N_a, e$N_b)
    asignacion <- distribuir_proporcional_pesos(
      n_total = cuota,
      pesos = pesos_sub,
      redondeo = .cm_redondeo_distribucion_universitaria(comp)
    )
    distribucion_sub[[length(distribucion_sub) + 1L]] <- list(
      estrato = e$label, sub = e$sub_a_label, N = e$N_a, n = as.integer(asignacion[1])
    )
    distribucion_sub[[length(distribucion_sub) + 1L]] <- list(
      estrato = e$label, sub = e$sub_b_label, N = e$N_b, n = as.integer(asignacion[2])
    )
  }

  # 3. Calcular aulas por estrato (avg_aula y tau locales si están, sino global).
  aulas_por_estrato <- vector("list", length(estratos))
  for (i in seq_along(estratos)) {
    e <- estratos[[i]]
    cuota <- cuotas_estrato[i]
    est_e <- .cm_estadistico_conglomerado_estrato(e, par)
    avg_e <- est_e$valor
    tau_e <- if (e$tau > 0) e$tau else par$tau
    aulas_formula <- as.integer(ceiling(
      cuota / (max(avg_e, .CM_CONGLOMERADO_DIVISOR_MIN) * max(tau_e, 0.01))
    ))
    fijado <- (e$aulas_base_fijas %||% 0L) > 0L
    aulas_base <- if (fijado) as.integer(e$aulas_base_fijas) else aulas_formula
    # El origen viaja al resultado o el dato muere acá: la pantalla y el
    # sustento leen `aulas_por_estrato`, no los estratos del componente. Un
    # número fijado que coincide con la fórmula NO es una fijación efectiva y
    # se declara como fórmula, para no atribuir una decisión donde no la hubo.
    origen_declarado <- calc_enum(e$aulas_base_origen, .CM_AULAS_BASE_ORIGENES, "")
    aulas_base_origen <- if (!fijado || aulas_base == aulas_formula) {
      "formula"
    } else if (nzchar(origen_declarado)) {
      origen_declarado
    } else {
      ""
    }
    # Hasta donde llego la CERTIFICACION, aparte de donde quedo la base.
    #
    # `aulas_base_origen` es un solo campo y solo puede nombrar UN dueño, asi
    # que un estrato con dos decisiones encima pierde la primera. Medido en
    # HSVG 2026 el 2026-08-27: Derecho tenia 18 por certificacion —la formula
    # pedia 16— y al subirlo a 19 con el stepper quedo entero como "operativa";
    # el total seguia siendo 174 pero la descomposicion decia 6 aulas de
    # certificacion y 3 operativas, en vez de 8 y 1.
    #
    # Con este campo la descomposicion se deriva sin ambiguedad:
    # formula -> `aulas_base_certificada` -> `aulas_base`. Vale 0 cuando la
    # certificacion no pidio nada por encima de la formula, y nunca pasa de la
    # base: una certificacion por encima de lo que se va a sortear no es lo
    # certificado, es una decision de quedarse por debajo.
    certificada_cruda <- calc_int(e$aulas_base_certificada, 0L, min = 0L)
    aulas_base_certificada <- if (certificada_cruda > aulas_formula) {
      min(certificada_cruda, aulas_base)
    } else if (identical(aulas_base_origen, "certificacion")) {
      # Proyectos anteriores al campo: si el origen dice certificacion, la base
      # ES lo que la certificacion pidio.
      aulas_base
    } else {
      0L
    }
    aulas_reemplazo <- if ((e$aulas_extra_operativas %||% 0L) > 0L) {
      as.integer(e$aulas_extra_operativas)
    } else {
      as.integer(ceiling(aulas_base * par$oversample_pct))
    }
    aulas_total <- aulas_base + aulas_reemplazo
    precision_e <- calc_e_desde_n_muestra(
      n = cuota, N = e$N, p = par$p, z = par$z, deff = par$deff
    )
    tipo_aula <- .cm_clasificar_tipo_aula(avg_e, e$label)
    aulas_por_estrato[[i]] <- list(
      estrato         = e$label,
      N               = e$N,
      cuota           = as.integer(cuota),
      avg_conglomerado = avg_e,
      estadistico_usado = est_e$usado,
      tau             = tau_e,
      aulas_base      = aulas_base,
      aulas_formula   = aulas_formula,
      aulas_base_certificada = aulas_base_certificada,
      aulas_base_origen = aulas_base_origen,
      aulas_base_nota = calc_str(e$aulas_base_nota, ""),
      aulas_reemplazo = aulas_reemplazo,
      aulas_extra_operativas = aulas_reemplazo,
      aulas_total     = aulas_total,
      tipo_aula       = tipo_aula,
      precision_e     = precision_e
    )
  }

  # 4. Distribución plana por estrato (sin desagregación de sub).
  distribucion_estratos <- lapply(seq_along(estratos), function(i) {
    e <- estratos[[i]]
    list(
      estrato     = e$label,
      N           = e$N,
      n           = as.integer(cuotas_estrato[i]),
      precision_e = calc_e_desde_n_muestra(
        n = cuotas_estrato[i], N = e$N, p = par$p, z = par$z, deff = par$deff
      )
    )
  })

  c(base_result, list(
    distribucion_estratos = distribucion_estratos,
    distribucion_sub      = distribucion_sub,
    aulas_por_estrato     = aulas_por_estrato,
    tau_reseteados        = .cm_aulas_tau_reseteados(
      estratos, lapply(aulas_por_estrato, function(a) a$tau)
    ),
    aulas_total           = as.integer(sum(vapply(aulas_por_estrato, function(a) a$aulas_total, integer(1)))),
    aulas_base_total      = as.integer(sum(vapply(aulas_por_estrato, function(a) a$aulas_base, integer(1)))),
    aulas_extra_total     = as.integer(sum(vapply(aulas_por_estrato, function(a) a$aulas_reemplazo, integer(1)))),
    # Metadato declarado de las cuotas: qué estadístico pidió el usuario (el
    # efectivo por estrato viaja en aulas_por_estrato$estadistico_usado).
    estadistico_conglomerado = par$estadistico_conglomerado
  ))
}

# Clasifica el tipo de aula según el promedio histórico.
# Replica los cortes operativos del compendio PUCP 2025-2026.
.cm_clasificar_tipo_aula <- function(avg, label = NULL) {
  if (!is.null(label) && grepl("estudios.generales.letras", tolower(label))) {
    return("EEGGL (masiva)")
  }
  if (is.na(avg) || avg <= 0) return("Sin dato")
  if (avg >= 40) return("G4 (40+)")
  if (avg >= 30) return("G3 (30-39)")
  if (avg >= 20) return("G2 (20-29)")
  "G1 (<20)"
}

#' Calcula resultado para intención censal.
.cm_calc_intencion_censal <- function(comp) {
  N <- if (comp$marco$marco_contactable > 0L) comp$marco$marco_contactable
       else comp$marco$marco_validado
  par <- comp$parametros
  cobertura_obj <- par$cobertura_objetivo
  if (cobertura_obj <= 0) cobertura_obj <- 0.6

  n_objetivo <- as.integer(ceiling(N * cobertura_obj))
  # ADR 0143: una meta declarada fija las encuestas (nunca más que el marco).
  meta_valor <- as.integer(comp$meta$valor %||% 0L)
  if (!is.na(meta_valor) && meta_valor > 0L && N > 0L) {
    n_objetivo <- min(meta_valor, as.integer(N))
    cobertura_obj <- n_objetivo / N
  }
  n_operativo <- N  # se intenta contactar a todos
  sobremuestra <- 0L  # no aplica
  tasa_respuesta_esperada <- min(if (par$tasa_respuesta > 0) par$tasa_respuesta else cobertura_obj, 1)
  # Lo que vuelve abordando a todos es N · tasa (L18, 2026-09-27): con N = 2000,
  # cobertura .8 y respuesta .7 la meta pide 1600 y se esperan 1400. La tasa
  # no movía nada y el aviso llamaba «esperada» a la cobertura pedida.
  # ADR 0143: con segmentos, la meta se reparte en proporción y el mínimo se suma
  # encima; la meta del público pasa a ser la suma de sus segmentos.
  estratos <- comp$marco$estratos %||% list()
  piso <- as.integer(par$n_minimo_estrato %||% 0L)
  seg <- if (length(estratos)) .cm_barrido_por_segmento(n_objetivo, estratos, piso, tasa_respuesta_esperada)
  n_meta_base <- n_objetivo
  if (!is.null(seg)) {
    n_objetivo <- seg$n_total
    if (N > 0L) cobertura_obj <- n_objetivo / N
  }
  esperadas <- N * tasa_respuesta_esperada
  no_alcanza <- esperadas < n_objetivo - 1e-9

  out <- list(
    n_teorico                = NA_integer_,
    n_objetivo               = as.integer(n_objetivo),
    n_operativo              = as.integer(n_operativo),
    cobertura_objetivo       = cobertura_obj,
    tasa_respuesta_esperada  = tasa_respuesta_esperada,
    universo_a_contactar     = as.integer(N),
    sobremuestra             = sobremuestra,
    precision_alcanzada      = NA_real_,
    origen_tamano            = comp$origen_tamano,
    # Un censo no tiene error de muestreo, pero sí sesgo de no respuesta: con
    # cobertura parcial, quienes responden pueden no parecerse a quienes no
    # (research H19; AAPOR). «n ≥ 30 da estabilidad» no aplica a eso.
    advertencia              = paste(c(
      "Intención censal: se reporta cobertura, no margen de error.",
      if (no_alcanza) sprintf(
        "Abordando a todo el marco se esperan %s de las %d que pide la cobertura del %.0f %%: sube la respuesta esperada o baja la cobertura.",
        .cm_general_fmt_completas(esperadas), as.integer(n_objetivo), 100 * cobertura_obj),
      if (!is.null(seg)) .cm_barrido_aviso_segmentos(seg, piso, tasa_respuesta_esperada, cobertura_obj, no_alcanza),
      sprintf("Con una cobertura esperada del %.0f %%, el riesgo es el sesgo de no respuesta: conviene comparar quién respondió con el marco (sexo, programa, etc.).",
              100 * min(tasa_respuesta_esperada, cobertura_obj))), collapse = " ")
  )
  if (no_alcanza) out$n_completas_esperadas <- esperadas
  if (!is.null(seg)) {
    out$distribucion_estratos <- seg$distribucion
    out$n_meta_base <- as.integer(n_meta_base)
    out$n_agregado_minimo <- seg$agregado_minimo
  }
  out
}

#' Calcula resultado para cuotas no probabilísticas.
.cm_calc_cuotas <- function(comp) {
  meta_valor <- comp$meta$valor
  if (meta_valor <= 0L) meta_valor <- 150L
  par <- comp$parametros

  n_objetivo <- as.integer(meta_valor)
  n_operativo <- as.integer(ceiling(n_objetivo / max(par$tasa_respuesta, 0.01)))
  sobremuestra <- as.integer(ceiling(n_operativo * par$oversample_pct))

  list(
    n_teorico              = NA_integer_,
    n_objetivo             = n_objetivo,
    n_operativo            = as.integer(n_operativo + sobremuestra),
    sobremuestra           = sobremuestra,
    variable_control       = comp$meta$variable_control,
    sub_cuotas             = comp$meta$sub_cuotas,
    precision_alcanzada    = NA_real_,
    origen_tamano          = comp$origen_tamano,
    advertencia            = paste("Diseño no probabilístico por cuotas: no admite margen de error formal.",
                                   "Reportar como representatividad teórica/controlada.")
  )
}

#' Calcula resultado para MAS — Muestreo Aleatorio Simple.
.cm_calc_mas <- function(comp, inferencia) {
  N <- comp$marco$marco_validado
  par <- comp$parametros
  matriz_operativa <- comp$marco$matriz_operativa %||% list()

  if (length(matriz_operativa) > 0L) {
    return(.cm_calc_mas_matriz_servicios(comp, inferencia))
  }

  if (!inferencia$permitido) {
    n_teorico <- if (N > 0L) {
      if (.cm_general_es_media(par)) .cm_general_n_media(N, par$cv, par$z, par$e, 1)
      else calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = 1)
    } else NA_integer_
    return(list(
      n_teorico              = n_teorico,
      n_objetivo             = n_teorico,
      n_operativo            = n_teorico,
      precision_alcanzada    = NA_real_,
      sobremuestra           = 0L,
      origen_tamano          = comp$origen_tamano,
      advertencia            = paste("Resultado calculado sin habilitar margen de error formal.",
                                     inferencia$motivos)
    ))
  }

  media <- .cm_general_es_media(par)
  n_teorico <- if (media) .cm_general_n_media(N, par$cv, par$z, par$e, 1) else
    calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = 1)
  n_objetivo <- .cm_aplicar_ajuste_objetivo(n_teorico, comp)
  campo <- .cm_general_inflar_operativo(n_objetivo, par, N)
  # Con tope, el margen se mide con las completas que el marco puede dar (L3).
  n_error <- .cm_general_completas_esperadas(n_objetivo, campo$n_operativo, par)
  precision_alcanzada <- if (media) .cm_general_error_media(n_error, N, par$cv, par$z, 1) else
    calc_e_desde_n_muestra(n = n_error, N = N, p = par$p, z = par$z, deff = 1)
  if (n_error < n_objetivo - 1e-9) {
    campo$advertencia <- paste(c(campo$advertencia, .cm_general_aviso_margen_topado(
      n_objetivo, n_error, precision_alcanzada, par$e, relativo = media)), collapse = " ")
  }

  out <- list(
    n_teorico            = as.integer(n_teorico),
    n_objetivo           = as.integer(n_objetivo),
    n_operativo          = campo$n_operativo,
    precision_alcanzada  = precision_alcanzada,
    sobremuestra         = campo$sobremuestra,
    origen_tamano        = comp$origen_tamano
  )
  if (n_error < n_objetivo - 1e-9) out$n_completas_esperadas <- n_error
  if (!is.null(campo$advertencia)) out$advertencia <- campo$advertencia
  out
}

.cm_aplicar_ajuste_objetivo <- function(n_teorico, comp) {
  meta_valor <- comp$meta$valor %||% 0L
  if (is.na(n_teorico) || n_teorico <= 0L) return(as.integer(meta_valor))
  if (is.numeric(meta_valor) && meta_valor > 0L) {
    return(as.integer(ceiling(meta_valor)))
  }
  as.integer(n_teorico)
}

#' Calcula resultado para muestreo estratificado proporcional.
#'
#' La UI lo usa cuando el usuario cuenta con un marco por capas o variables de
#' control. Calcula un n clásico total y lo reparte proporcionalmente por
#' estrato, con piso opcional si el tamaño lo permite.
.cm_calc_estratificado <- function(comp, inferencia) {
  N <- comp$marco$marco_validado
  par <- comp$parametros
  estratos <- comp$marco$estratos %||% list()

  if (!inferencia$permitido) {
    n_teorico <- if (N > 0L) {
      if (.cm_general_es_media(par) && !identical(comp$tecnica, "prob_estratificado_independiente"))
        .cm_general_n_media(N, par$cv, par$z, par$e, par$deff)
      else calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = par$deff)
    } else NA_integer_
    return(list(
      n_teorico              = n_teorico,
      n_objetivo             = n_teorico,
      n_operativo            = n_teorico,
      precision_alcanzada    = NA_real_,
      sobremuestra           = 0L,
      origen_tamano          = comp$origen_tamano,
      advertencia            = paste("Resultado calculado sin habilitar margen de error formal.",
                                     inferencia$motivos)
    ))
  }

  media <- .cm_general_es_media(par) && !identical(comp$tecnica, "prob_estratificado_independiente")
  # La fórmula por estrato es de proporciones (p_h): con una media se usa la
  # global con su CV.
  por_estrato <- !media && .cm_general_estratificado_por_estrato(estratos, par)
  diseno <- if (por_estrato) .cm_general_n_estratificado(estratos, par) else NULL
  n_teorico <- if (por_estrato) diseno$n else if (media)
    .cm_general_n_media(N, par$cv, par$z, par$e, par$deff) else
    calc_n_muestra(N = N, p = par$p, z = par$z, e = par$e, deff = par$deff)
  n_objetivo <- .cm_aplicar_ajuste_objetivo(n_teorico, comp)
  # Los dominios independientes de aulas caen aquí cuando no traen estratos;
  # su n a campo lo gobierna el motor de aulas, no esta inflación.
  campo <- if (identical(comp$tecnica, "prob_estratificado_independiente")) {
    .cm_general_inflar_operativo(n_objetivo, list(tasa_respuesta = 1, oversample_pct = par$oversample_pct), NA)
  } else {
    .cm_general_inflar_operativo(n_objetivo, par, N)
  }
  precision_alcanzada <- if (media) .cm_general_error_media(n_objetivo, N, par$cv, par$z, par$deff) else
    calc_e_desde_n_muestra(n = n_objetivo, N = N, p = par$p, z = par$z, deff = par$deff)

  base_result <- list(
    n_teorico            = as.integer(n_teorico),
    n_objetivo           = as.integer(n_objetivo),
    n_operativo          = campo$n_operativo,
    precision_alcanzada  = precision_alcanzada,
    sobremuestra         = campo$sobremuestra,
    origen_tamano        = comp$origen_tamano
  )

  if (length(estratos) == 0L) {
    return(c(base_result, list(
      advertencia = paste(c(campo$advertencia,
                            "Muestreo estratificado sin tabla de estratos: se calculó n total, pero falta la distribución por capas."),
                          collapse = " ")
    )))
  }

  pesos <- vapply(estratos, function(e) e$N, integer(1))
  piso <- if (par$n_minimo_estrato > 0L) par$n_minimo_estrato else 0L
  pesos_reparto <- if (por_estrato) diseno$pesos else NULL
  # Con la fórmula por estrato cada estrato necesita al menos 2 casos: con
  # menos no se estima su varianza y el error total no existe. Neyman, con
  # estratos chicos de p chica, les asignaba 0 y el sorteo reventaba (lo vio
  # el verificador de E3/E7). Si el piso declarado no cabe, se prueba con 2.
  repartir <- function(n) {
    if (!por_estrato) return(.cm_general_reparto(n, pesos, piso, pesos = pesos_reparto))
    x <- .cm_general_reparto(n, pesos, max(piso, 2L), pesos = pesos_reparto)
    if (isTRUE(attr(x, "piso_incumplible")) && piso > 2L) {
      x <- .cm_general_reparto(n, pesos, 2L, pesos = pesos_reparto)
      if (!isTRUE(attr(x, "piso_incumplible"))) attr(x, "piso_reducido") <- TRUE
    }
    x
  }
  cuotas <- repartir(n_objetivo)
  # El n a campo por estrato infla las completas DE ESE estrato (L2,
  # 2026-09-27; ver `.cm_general_campo_por_estrato`) y el n a campo del
  # componente es su suma: es el mismo número que sortea el sorteo.
  par_campo <- if (identical(comp$tecnica, "prob_estratificado_independiente"))
    list(tasa_respuesta = 1, oversample_pct = par$oversample_pct) else par
  por_h <- .cm_general_campo_por_estrato(cuotas, pesos, par_campo)
  cuotas_campo <- por_h$n_campo
  # Estratos tecleados cuyos N_h suman más que el marco (redondeo de la tabla):
  # el n a campo nunca pasa de N; el exceso se descuenta de los estratos
  # mayores, uno por uno.
  exceso <- as.integer(sum(cuotas_campo) - N)
  while (is.finite(exceso) && exceso > 0L) {
    i <- which.max(cuotas_campo)
    cuotas_campo[[i]] <- cuotas_campo[[i]] - 1L
    exceso <- exceso - 1L
  }
  base_result$n_operativo <- sum(cuotas_campo)
  # Completas esperadas por estrato: un estrato censado entrega N_h · tasa, que
  # puede quedar bajo su n_h (L3). El error se mide con ellas.
  esperadas_h <- .cm_general_completas_esperadas(cuotas, cuotas_campo, par_campo)
  topado_error <- sum(esperadas_h) < sum(as.numeric(cuotas)) - 1e-9
  if (topado_error) {
    base_result$n_completas_esperadas <- sum(esperadas_h)
    if (!por_estrato) {
      base_result$precision_alcanzada <- if (media)
        .cm_general_error_media(sum(esperadas_h), N, par$cv, par$z, par$deff) else
        calc_e_desde_n_muestra(n = sum(esperadas_h), N = N, p = par$p, z = par$z, deff = par$deff)
    }
  }
  base_result$sobremuestra <- as.integer(sum(cuotas_campo) - sum(pmin(por_h$base, pesos)))
  if (sum(cuotas_campo) >= N) {
    campo$advertencia <- sprintf(
      "El n a campo (%d con respuesta %.0f%%) alcanza el marco: se aborda el marco completo (%d), es un censo del marco.",
      as.integer(sum(por_h$pedido)), 100 * min(par_campo$tasa_respuesta %||% 1, 1), as.integer(N))
  } else if (length(por_h$topados)) {
    etiquetas <- vapply(estratos[por_h$topados], function(e) as.character(e$label %||% ""), "")
    campo$advertencia <- sprintf(
      "%s: el n a campo alcanza el estrato completo y se censa%s.",
      paste(etiquetas, collapse = ", "), if (length(etiquetas) > 1L) "n" else "")
  } else campo$advertencia <- NULL
  aviso_error <- NULL
  aviso_media <- NULL
  if (media) {
    # Neyman y potencia necesitan la variabilidad de cada estrato, que con una
    # media no se declara: se reparte proporcional y se dice (el front
    # anunciaba Neyman mientras el motor repartía proporcional).
    base_result$asignacion <- "proporcional"
    base_result$formula_n <- "media_global"
    if (!identical(par$asignacion %||% "proporcional", "proporcional")) {
      aviso_media <- "Con una media se reparte proporcional al tamaño del estrato: Neyman y potencia necesitan la variabilidad de cada estrato."
    }
    # El error total es el de la fórmula; el de cada estrato supone que todos
    # tienen el CV del total, y un estrato mucho más disperso lo subestima
    # (verificador: ±6,5 % publicado donde el real era ±15 %). Se dice.
    if (length(estratos) > 1L) {
      aviso_media <- c(aviso_media, "La precisión de cada estrato supone el mismo coeficiente de variación en todos; si un estrato es más disperso, su error propio es mayor.")
    }
  }
  # Un piso que mueve el reparto lo aleja del proporcional también sin p por
  # estrato: el error de la fórmula global ya no es el del diseño (piso de 30
  # en un estrato de 200 junto a uno de 9800: ±5.0 publicado, ±5.1 real).
  piso_mueve <- !media && !por_estrato && .cm_general_piso_mueve_reparto(cuotas, n_objetivo, pesos, piso)
  if (por_estrato || piso_mueve) {
    # El error alcanzado sale de la asignación efectiva, no de la fórmula
    # global: es el que el diseño de verdad logra con esos n_h.
    base_result$precision_alcanzada <- .cm_general_error_estratificado(
      if (topado_error) esperadas_h else as.integer(cuotas), estratos, par)
  }
  if (por_estrato) {
    base_result$asignacion <- par$asignacion
    base_result$formula_n <- switch(par$asignacion, neyman = "neyman", potencia = "potencia", "proporcional_por_estrato")
  }
  if (por_estrato || piso_mueve) {
    # Un piso aleja el reparto del óptimo: el n de la fórmula ya no garantiza
    # el margen, y eso se dice con la cifra (Monte Carlo del verificador:
    # piso 40 con e = .035 dejaba ±.0364).
    ea <- base_result$precision_alcanzada
    if (!is.na(ea) && ea > as.numeric(par$e) + 1e-9 && !topado_error) {
      # Dos decimales cuando el exceso es chico: «±5.0 supera ±5.0» se
      # contradecía. La causa se nombra por lo que la produjo: el piso que
      # declaró el usuario o el mínimo de 2 que impone el motor.
      dec <- if (100 * (ea - as.numeric(par$e)) < 0.05) 2L else 1L
      causa <- if (piso > 2L) sprintf("el piso de %d por estrato", piso)
               else "el mínimo de 2 casos por estrato (para estimar su varianza)"
      aviso_error <- sprintf(
        "Con %s, el error alcanzado (±%.*f puntos) supera el declarado (±%.*f): sube n%s.",
        causa, dec, 100 * ea, dec, 100 * as.numeric(par$e),
        if (piso > 2L) " o baja el piso" else "")
    }
  }
  if (topado_error && !is.na(base_result$precision_alcanzada %||% NA)) {
    aviso_error <- .cm_general_aviso_margen_topado(n_objetivo, sum(esperadas_h),
                                                   base_result$precision_alcanzada, par$e, relativo = media)
  }
  aviso_marco <- .cm_general_aviso_estratos_vs_marco(pesos, N)
  distribucion_estratos <- lapply(seq_along(estratos), function(i) {
    e <- estratos[[i]]
    n_i <- as.integer(cuotas[[i]])
    list(
      estrato     = e$label,
      N           = e$N,
      n           = n_i,
      n_campo     = as.integer(cuotas_campo[[i]]),
      # Con la fórmula por estrato, la precisión del estrato usa SU p.
      precision_e = if (n_i <= 0L) NA_real_
        # Con una media, el error del estrato es RELATIVO y sale del CV (lo
        # publicaba con la fórmula de proporción: ±3,2 % donde era ±6,5 %).
        # Un estrato censado se mide con sus completas esperadas (L3).
        else if (media) .cm_general_error_media(esperadas_h[[i]], e$N, par$cv, par$z, par$deff)
        else calc_e_desde_n_muestra(
          n = esperadas_h[[i]], N = e$N, z = par$z, deff = par$deff,
          p = if (por_estrato && !is.null(e$p_facultad) && !is.na(e$p_facultad)) e$p_facultad else par$p
        ),
      regla       = if (n_i >= e$N) "censo_estrato"
                    else if (piso > 0L && n_i <= piso && !isTRUE(attr(cuotas, "piso_incumplible"))) sprintf("piso_%d", piso)
                    else "proporcional"
    )
  })
  aviso_piso <- if (isTRUE(attr(cuotas, "piso_incumplible"))) sprintf(
    "El piso de %d por estrato no cabe en n = %d: se repartió proporcional sin piso.",
    piso, as.integer(n_objetivo)
  ) else if (isTRUE(attr(cuotas, "piso_reducido"))) sprintf(
    "El piso de %d por estrato no cabe en n = %d: se aseguraron 2 casos por estrato, el mínimo para estimar su varianza.",
    piso, as.integer(n_objetivo)
  ) else NULL
  sin_casos <- sum(as.integer(cuotas) == 0L & pesos > 0L)
  aviso_vacios <- if (sin_casos > 0L) sprintf(
    "%d de %d estratos quedan sin casos: su población no entra a la selección aleatoria ni a la estimación. Sube n (o la meta) para cubrirlos.",
    sin_casos, length(pesos)) else NULL
  if (isTRUE(attr(cuotas, "piso_incumplible")) && !is.null(base_result$asignacion) &&
      !identical(base_result$asignacion, "proporcional")) {
    nombre <- if (identical(base_result$asignacion, "neyman")) "de Neyman" else "de potencia"
    aviso_piso <- sub("proporcional sin piso", sprintf("sin piso (asignación %s)", nombre), aviso_piso, fixed = TRUE)
  }
  cierre <- if (identical(base_result$asignacion, "neyman")) {
    "Muestreo estratificado con asignación de Neyman: el margen de error formal corresponde al diseño probabilístico documentado."
  } else if (identical(base_result$asignacion, "potencia")) {
    "Muestreo estratificado con asignación de potencia (Bankier): protege a los estratos chicos a costa de un poco de precisión global."
  } else {
    "Muestreo estratificado proporcional: el margen de error formal corresponde al diseño probabilístico documentado."
  }

  c(base_result, list(
    distribucion_estratos = distribucion_estratos,
    advertencia = paste(c(aviso_marco, campo$advertencia, aviso_media, aviso_piso, aviso_vacios, aviso_error, cierre), collapse = " ")
  ))
}

#' Calcula resultado para dominios independientes.
#'
#' Cada estrato/facultad se dimensiona con fórmula propia, margen de error
#' propio (`e_facultad`) y proporción de éxito propia (`p_facultad`). El
#' ajuste operativo extra se absorbe en el dominio de mayor marco para cerrar
#' exactamente el n final.
.cm_calc_estratificado_independiente <- function(comp, inferencia) {
  N <- comp$marco$marco_validado
  par <- comp$parametros
  estratos <- comp$marco$estratos %||% list()

  if (length(estratos) == 0L) {
    return(.cm_calc_estratificado(comp, inferencia))
  }

  if (!inferencia$permitido) {
    return(list(
      n_teorico              = NA_integer_,
      n_objetivo             = NA_integer_,
      n_operativo            = NA_integer_,
      precision_alcanzada    = NA_real_,
      sobremuestra           = 0L,
      origen_tamano          = comp$origen_tamano,
      advertencia            = paste("Resultado calculado sin habilitar margen de error formal.",
                                     inferencia$motivos)
    ))
  }

  cuotas_base <- vapply(estratos, function(e) {
    if ((e$cuota_fija %||% 0L) > 0L) return(as.integer(e$cuota_fija))
    p_e <- if (!is.null(e$p_facultad) && !is.na(e$p_facultad)) e$p_facultad else par$p
    z_e <- .cm_z_estrato(e, par$z)
    calc_n_muestra(N = e$N, p = p_e, z = z_e,
                   e = e$e_facultad %||% par$e, deff = par$deff)
  }, integer(1))
  n_teorico <- as.integer(sum(cuotas_base))
  meta_valor <- comp$meta$valor %||% 0L
  n_objetivo <- if (is.numeric(meta_valor) && meta_valor > n_teorico) {
    as.integer(ceiling(meta_valor))
  } else {
    n_teorico
  }
  cuotas <- as.integer(cuotas_base)
  diff <- as.integer(n_objetivo - sum(cuotas))
  if (diff != 0L) {
    pesos <- vapply(estratos, function(e) e$N, integer(1))
    # Decisión de Gonzalo (09-12-2026): la meta sobre el n teórico se reparte por N_h (mayor resto).
    cuotas <- as.integer(pmax(0L, cuotas + if (diff > 0L) distribuir_proporcional_pesos(diff, pesos) else replace(integer(length(cuotas)), which.max(pesos), diff)))
  }

  distribucion_sub <- vector("list", 0L)
  for (i in seq_along(estratos)) {
    e <- estratos[[i]]
    asignacion <- distribuir_proporcional_pesos(
      n_total = cuotas[i],
      pesos = c(e$N_a, e$N_b),
      redondeo = .cm_redondeo_distribucion_universitaria(comp)
    )
    distribucion_sub[[length(distribucion_sub) + 1L]] <- list(
      estrato = e$label, sub = e$sub_a_label, N = e$N_a, n = as.integer(asignacion[1])
    )
    distribucion_sub[[length(distribucion_sub) + 1L]] <- list(
      estrato = e$label, sub = e$sub_b_label, N = e$N_b, n = as.integer(asignacion[2])
    )
  }

  distribucion_estratos <- lapply(seq_along(estratos), function(i) {
    e <- estratos[[i]]
    n_i <- as.integer(cuotas[i])
    p_e <- if (!is.null(e$p_facultad) && !is.na(e$p_facultad)) e$p_facultad else par$p
    z_e <- .cm_z_estrato(e, par$z)
    list(
      estrato     = e$label,
      N           = e$N,
      n           = n_i,
      p_e         = p_e,
      z_e         = z_e,
      confianza_e = e$confianza_facultad %||% NA_real_,
      precision_e = calc_e_desde_n_muestra(
        n = n_i, N = e$N, p = p_e, z = z_e, deff = par$deff
      ),
      regla       = sprintf(
        "e_facultad_%s_p_%s_z_%s",
        format(e$e_facultad %||% par$e, scientific = FALSE),
        format(p_e, scientific = FALSE),
        format(round(z_e, 3), scientific = FALSE)
      )
    )
  })

  sobremuestras_fijas <- vapply(estratos, function(e) e$sobremuestra_fija %||% 0L, integer(1))
  if (all(sobremuestras_fijas > 0L)) {
    n_operativo <- as.integer(sum(sobremuestras_fijas))
    sobremuestra <- as.integer(n_operativo - n_objetivo)
  } else {
    sobremuestra <- as.integer(ceiling(n_objetivo * par$oversample_pct))
    n_operativo <- as.integer(n_objetivo + sobremuestra)
  }

  aulas_por_estrato <- lapply(seq_along(estratos), function(i) {
    e <- estratos[[i]]
    cuota <- as.integer(cuotas[i])
    est_e <- .cm_estadistico_conglomerado_estrato(e, par)
    avg_e <- est_e$valor
    tau_e <- if (e$tau > 0) e$tau else par$tau
    # SEGUNDO constructor de `aulas_por_estrato`. Existe otro casi idéntico más
    # arriba y es el que primero ganó los campos de origen; éste se quedó atrás
    # y por eso la ruta de cálculo publicaba filas sin `aulas_formula`. Los dos
    # tienen que declarar lo mismo o el dato muere según por dónde entre.
    aulas_formula <- as.integer(ceiling(
      cuota / (max(avg_e, .CM_CONGLOMERADO_DIVISOR_MIN) * max(tau_e, 0.01))
    ))
    fijado <- (e$aulas_base_fijas %||% 0L) > 0L
    aulas_base <- if (fijado) as.integer(e$aulas_base_fijas) else aulas_formula
    origen_declarado <- calc_enum(e$aulas_base_origen, .CM_AULAS_BASE_ORIGENES, "")
    aulas_base_origen <- if (!fijado || aulas_base == aulas_formula) {
      "formula"
    } else if (nzchar(origen_declarado)) {
      origen_declarado
    } else {
      ""
    }
    # Hasta donde llego la CERTIFICACION, aparte de donde quedo la base.
    #
    # `aulas_base_origen` es un solo campo y solo puede nombrar UN dueño, asi
    # que un estrato con dos decisiones encima pierde la primera. Medido en
    # HSVG 2026 el 2026-08-27: Derecho tenia 18 por certificacion —la formula
    # pedia 16— y al subirlo a 19 con el stepper quedo entero como "operativa";
    # el total seguia siendo 174 pero la descomposicion decia 6 aulas de
    # certificacion y 3 operativas, en vez de 8 y 1.
    #
    # Con este campo la descomposicion se deriva sin ambiguedad:
    # formula -> `aulas_base_certificada` -> `aulas_base`. Vale 0 cuando la
    # certificacion no pidio nada por encima de la formula, y nunca pasa de la
    # base: una certificacion por encima de lo que se va a sortear no es lo
    # certificado, es una decision de quedarse por debajo.
    certificada_cruda <- calc_int(e$aulas_base_certificada, 0L, min = 0L)
    aulas_base_certificada <- if (certificada_cruda > aulas_formula) {
      min(certificada_cruda, aulas_base)
    } else if (identical(aulas_base_origen, "certificacion")) {
      # Proyectos anteriores al campo: si el origen dice certificacion, la base
      # ES lo que la certificacion pidio.
      aulas_base
    } else {
      0L
    }
    aulas_extra <- if ((e$aulas_extra_operativas %||% 0L) > 0L) {
      as.integer(e$aulas_extra_operativas)
    } else {
      0L
    }
    list(
      estrato = e$label,
      N = e$N,
      cuota = cuota,
      avg_conglomerado = avg_e,
      estadistico_usado = est_e$usado,
      tau = tau_e,
      aulas_base = aulas_base,
      aulas_formula = aulas_formula,
      aulas_base_certificada = aulas_base_certificada,
      aulas_base_origen = aulas_base_origen,
      aulas_base_nota = calc_str(e$aulas_base_nota, ""),
      aulas_reemplazo = aulas_extra,
      aulas_extra_operativas = aulas_extra,
      aulas_total = aulas_base + aulas_extra,
      tipo_aula = .cm_clasificar_tipo_aula(avg_e, e$label),
      precision_e = distribucion_estratos[[i]]$precision_e
    )
  })

  c(list(
    n_teorico            = as.integer(n_teorico),
    n_objetivo           = as.integer(n_objetivo),
    n_operativo          = as.integer(n_operativo),
    precision_alcanzada  = NA_real_,
    sobremuestra         = sobremuestra,
    origen_tamano        = comp$origen_tamano,
    distribucion_estratos = distribucion_estratos,
    distribucion_sub      = distribucion_sub,
    aulas_por_estrato     = aulas_por_estrato,
    tau_reseteados        = .cm_aulas_tau_reseteados(
      estratos, lapply(aulas_por_estrato, function(a) a$tau)
    ),
    aulas_total           = as.integer(sum(vapply(aulas_por_estrato, function(a) a$aulas_total, integer(1)))),
    aulas_base_total      = as.integer(sum(vapply(aulas_por_estrato, function(a) a$aulas_base, integer(1)))),
    aulas_extra_total     = as.integer(sum(vapply(aulas_por_estrato, function(a) a$aulas_reemplazo, integer(1)))),
    estadistico_conglomerado = par$estadistico_conglomerado,
    advertencia = "Dominios independientes: cada facultad se dimensiona con su propio margen de error y proporción de éxito."
  ))
}

#' Calcula resultado para muestreo sistemático.
.cm_calc_sistematico <- function(comp, inferencia) {
  res <- .cm_calc_mas(comp, inferencia)
  N <- comp$marco$marco_validado
  n <- res$n_objetivo %||% 0L
  # Intervalo fraccional k = N/n (research H11): con floor(N/n) un N=1000 y
  # n=300 daba k=3 y la vuelta al marco sacaba 333 o 334 unidades. El sorteo
  # (calc_muestra_general_sortear) usa este k con arranque U(0, k].
  intervalo <- if (!is.na(n) && n > 0L && N > 0L) N / n else NA_real_
  res$intervalo_sistematico <- as.numeric(intervalo)
  res$advertencia <- paste(
    res$advertencia %||% "",
    "Muestreo sistemático: requiere marco ordenado y arranque aleatorio documentado."
  )
  res
}

#' Calcula muestra por territorio y cuotas por servicio.
#'
#' Este es el patrón de estudios ocasionales tipo GIZ: el marco no es un
#' listado nominal cerrado sino un volumen operativo por territorio y servicio
#' (p. ej. atenciones mensuales). Se calcula un n clásico por territorio y
#' luego se distribuye por servicio proporcionalmente, con piso analítico.
.cm_calc_mas_matriz_servicios <- function(comp, inferencia) {
  par <- comp$parametros
  matriz <- comp$marco$matriz_operativa %||% list()
  territorios <- unique(vapply(matriz, function(e) e$territorio, character(1)))
  piso <- max(par$n_minimo_estrato, 0L)

  distribucion_territorios <- vector("list", length(territorios))
  cuotas_matriz <- vector("list", 0L)
  n_total <- 0L
  N_total <- 0L

  for (i in seq_along(territorios)) {
    terr <- territorios[[i]]
    filas <- matriz[vapply(matriz, function(e) identical(e$territorio, terr), logical(1))]
    pesos <- vapply(filas, function(e) e$N, integer(1))
    servicios <- vapply(filas, function(e) e$servicio, character(1))
    N_terr <- as.integer(sum(pesos))
    n_terr <- .cm_calc_n_muestra_redondeado(
      N = N_terr, p = par$p, z = par$z, e = par$e, deff = par$deff
    )
    cuotas <- .cm_distribuir_con_piso(n_total = n_terr, pesos = pesos, piso = piso)
    precision_terr <- calc_e_desde_n_muestra(
      n = n_terr, N = N_terr, p = par$p, z = par$z, deff = par$deff
    )

    distribucion_territorios[[i]] <- list(
      estrato     = terr,
      N           = N_terr,
      n           = as.integer(n_terr),
      precision_e = precision_terr,
      regla       = sprintf("formula_clasica_y_cuotas_piso_%d", piso)
    )

    for (j in seq_along(filas)) {
      cuotas_matriz[[length(cuotas_matriz) + 1L]] <- list(
        territorio = terr,
        servicio   = servicios[[j]],
        N          = as.integer(pesos[[j]]),
        n          = as.integer(cuotas[[j]]),
        regla      = if (piso > 0L && cuotas[[j]] <= piso) sprintf("piso_%d", piso) else "proporcional"
      )
    }

    n_total <- as.integer(n_total + n_terr)
    N_total <- as.integer(N_total + N_terr)
  }

  # Cada territorio se dimensiona con su propio margen: la muestra no es autoponderada y el
  # margen del total es el estratificado (Cochran 5.6), no el de un MAS sobre ΣN.
  precision_total <- .cm_margen_total_estratificado(distribucion_territorios)

  list(
    n_teorico                = as.integer(n_total),
    n_objetivo               = as.integer(n_total),
    n_operativo              = as.integer(n_total),
    precision_alcanzada      = precision_total,
    sobremuestra             = 0L,
    origen_tamano            = comp$origen_tamano,
    distribucion_estratos    = distribucion_territorios,
    cuotas_matriz            = cuotas_matriz,
    advertencia              = paste(
      "Matriz operativa territorio x servicio: se calcula n clásico por territorio",
      "y se distribuyen cuotas por servicio según volumen del marco.",
      "Si la selección final no es probabilística, no reportar margen de error para esa selección."
    )
  )
}

# D6: una sola fuente de la fórmula de tamaño muestral. calc_n_muestra
# (helpers_calc_comunes.R) valida los parámetros (NA, rango de e/p/deff) y
# redondea hacia ARRIBA (ceiling): round() podía publicar un n por debajo del
# que garantiza el margen de error pedido.
.cm_calc_n_muestra_redondeado <- function(N, p = 0.5, z = 1.96, e, deff = 1) {
  max(calc_n_muestra(N = N, p = p, z = z, e = e, deff = deff), 1L)
}

# Estratificado y matriz de servicios del motor general. El reparto vive en
# calc_muestra_general_reparto.R (mayor resto, piso = max(piso, cuota), tope
# N_h); `pesos` son los N_h de cada estrato.
.cm_distribuir_con_piso <- function(n_total, pesos, piso = 0L) {
  .cm_general_reparto(n_total, pesos, piso)
}

#' Calcula resultado para barrido operativo de cobertura.
#'
#' El barrido busca cubrir un % objetivo del universo de unidades operativas
#' (típicamente cursos-horario para acreditaciones). Salida: número de
#' unidades a barrer + cobertura esperada en personas. NO produce margen de
#' error formal.
.cm_calc_barrido <- function(comp) {
  N <- if (comp$marco$marco_contactable > 0L) comp$marco$marco_contactable
       else comp$marco$marco_validado
  par <- comp$parametros
  cobertura <- par$cobertura_objetivo
  if (cobertura <= 0) cobertura <- 0.85

  # Personas objetivo = % del universo
  personas_objetivo <- as.integer(ceiling(N * cobertura))
  # Se barren TODAS las unidades del marco: ⌈N / tamaño medio⌉ (L30,
  # 2026-09-27, decisión de Gonzalo: el barrido aborda el marco entero). Antes
  # salían de N·cobertura / (promedio·tau), en otra base que el n a campo (N).
  # La asistencia no cambia cuántas se visitan, sólo cuántas completas vuelven;
  # y no hay unidades de reserva fuera del marco, así que no hay refuerzo.
  promedio_aula <- max(par$promedio_conglomerado, .CM_CONGLOMERADO_DIVISOR_MIN)
  tau_efec <- max(par$tau, 0.01)
  unidades_operativas <- as.integer(ceiling(N / promedio_aula - 1e-9))
  unidades_refuerzo <- 0L

  # Se aborda todo el marco, que es lo que sortea Selección (el marco entero,
  # π = 1); la cobertura es la meta y la asistencia dice cuántas vuelven (L19,
  # 2026-09-27; confirmado por Gonzalo, opción a). Publicaba n a campo
  # = N·cobertura mientras el sorteo listaba N.
  esperadas <- N * min(tau_efec, 1)
  no_alcanza <- esperadas < personas_objetivo - 1e-9
  out <- list(
    n_teorico               = NA_integer_,
    n_objetivo              = personas_objetivo,
    n_operativo             = as.integer(N),
    unidades_operativas     = as.integer(unidades_operativas + unidades_refuerzo),
    unidades_base           = unidades_operativas,
    unidades_refuerzo       = unidades_refuerzo,
    cobertura_objetivo      = cobertura,
    universo_a_contactar    = as.integer(N),
    sobremuestra            = 0L,
    precision_alcanzada     = NA_real_,
    origen_tamano           = comp$origen_tamano,
    advertencia             = paste(c(
      "Barrido operativo: la meta se reporta como cobertura del universo,",
      "no como muestra inferencial. No produce margen de error formal.",
      if (no_alcanza) sprintf(
        "Con una asistencia del %.0f %% se esperan %s de las %d que pide la cobertura del %.0f %%.",
        100 * min(tau_efec, 1), .cm_general_fmt_completas(esperadas), as.integer(personas_objetivo),
        100 * cobertura)), collapse = " ")
  )
  if (no_alcanza) out$n_completas_esperadas <- esperadas
  out
}

#' Calcula resultado para conveniencia no probabilística.
#'
#' Sin marco probabilístico: la meta es fijada operativamente (presupuesto,
#' acuerdo con cliente). Se reporta como evidencia descriptiva del grupo
#' respondiente, no como inferencia poblacional.
#'
#' Si el marco tiene `estratos`, calcula además la regla operativa por
#' estrato según los parámetros del componente:
#'   - cobertura_objetivo · % a alcanzar en estratos medianos
#'   - n_minimo_estrato   · cota inferior (estratos pequeños van a censal)
#'   - tope_operativo     · cap para estratos grandes
#'
#' Patrón canónico Acreditación Ingeniería 2026:
#'   - N_estrato ≤ n_minimo_estrato → cuota = N (censal)
#'   - n_minimo_estrato < N ≤ tope_operativo / cobertura → cuota = ceil(N × cobertura)
#'   - N > umbral → cuota = tope_operativo (cap)
.cm_calc_conveniencia <- function(comp) {
  meta_valor <- comp$meta$valor
  par <- comp$parametros
  estratos <- comp$marco$estratos %||% list()
  tiene_estratos <- length(estratos) > 0L

  if (tiene_estratos) {
    n_min <- max(par$n_minimo_estrato, 1L)
    tope  <- max(par$tope_operativo, 1L)
    cobertura <- max(par$cobertura_objetivo, 0.01)
    # Umbrales operativos para clasificar la regla aplicada en cada estrato.
    umbral_inferior <- as.integer(ceiling(n_min / cobertura))  # debajo el min domina
    umbral_superior <- as.integer(ceiling(tope / cobertura))   # arriba el tope domina

    distribucion_estratos <- vector("list", length(estratos))
    cuotas <- integer(length(estratos))
    for (i in seq_along(estratos)) {
      e <- estratos[[i]]
      N_e <- e$N
      # Regla canónica: cuota = clamp(ceil(N × cobertura), n_min, tope),
      # nunca mayor a N (el universo es el límite duro).
      crudo <- as.integer(ceiling(N_e * cobertura))
      cuota_e <- max(min(crudo, tope), n_min)
      if (cuota_e > N_e) cuota_e <- N_e  # no pedir más que el universo
      regla <- if (N_e <= n_min) "censal"
               else if (N_e <= umbral_inferior) sprintf("piso_n_min_%d", n_min)
               else if (N_e <= umbral_superior) sprintf("cobertura_%.0f%%", cobertura * 100)
               else sprintf("tope_%d", tope)
      cuotas[i] <- as.integer(cuota_e)
      distribucion_estratos[[i]] <- list(
        estrato     = e$label,
        N           = N_e,
        n           = as.integer(cuota_e),
        regla       = regla,
        precision_e = NA_real_
      )
    }
    n_objetivo <- as.integer(sum(cuotas))
    n_operativo_base <- as.integer(ceiling(n_objetivo / max(par$tasa_respuesta, 0.01)))
    sobremuestra <- as.integer(ceiling(n_operativo_base * par$oversample_pct))

    return(list(
      n_teorico            = NA_integer_,
      n_objetivo           = n_objetivo,
      n_operativo          = as.integer(n_operativo_base + sobremuestra),
      sobremuestra         = sobremuestra,
      precision_alcanzada  = NA_real_,
      origen_tamano        = comp$origen_tamano,
      distribucion_estratos = distribucion_estratos,
      advertencia          = paste(
        sprintf("Conveniencia estratificada: %d estratos · cuota = clamp(N×%.0f%%, %d, %d).",
                length(estratos), cobertura * 100, n_min, tope),
        "Resultados son evidencia descriptiva del grupo respondiente,",
        "no inferencia poblacional."
      )
    ))
  }

  if (meta_valor <= 0L) meta_valor <- 400L
  n_objetivo <- as.integer(meta_valor)
  n_operativo_base <- as.integer(ceiling(n_objetivo / max(par$tasa_respuesta, 0.01)))
  sobremuestra <- as.integer(ceiling(n_operativo_base * par$oversample_pct))

  list(
    n_teorico            = NA_integer_,
    n_objetivo           = n_objetivo,
    n_operativo          = as.integer(n_operativo_base + sobremuestra),
    sobremuestra         = sobremuestra,
    precision_alcanzada  = NA_real_,
    origen_tamano        = comp$origen_tamano,
    advertencia          = paste(
      "Diseño no probabilístico por conveniencia: los resultados son evidencia",
      "del grupo respondiente, no inferencia poblacional."
    )
  )
}

#' Calcula resultado para listado externo con meta fija.
.cm_calc_listado_externo <- function(comp) {
  meta_efectiva <- comp$meta$valor
  if (meta_efectiva <= 0L) meta_efectiva <- 400L
  par <- comp$parametros

  tau_cont <- max(par$tasa_contacto, 0.01)
  tau_eleg <- max(par$tasa_elegibilidad, 0.01)
  tau_resp <- max(par$tasa_respuesta, 0.01)

  registros_a_contactar <- as.integer(ceiling(meta_efectiva / (tau_cont * tau_eleg * tau_resp)))
  n_objetivo <- as.integer(meta_efectiva)
  # Un listado tiene los registros que tiene: si con estas tasas la meta pide
  # más, se contacta el listado entero y se dice cuántas completas cabe
  # esperar (el barrido de propiedad encontró 6.523 registros pedidos a un
  # listado de 1.509).
  N_listado <- as.integer(if ((comp$marco$marco_contactable %||% 0L) > 0L) comp$marco$marco_contactable
                          else comp$marco$marco_validado %||% 0L)
  aviso_listado <- NULL
  meta_alcanzable <- NA_integer_
  if (N_listado > 0L && registros_a_contactar > N_listado) {
    meta_alcanzable <- as.integer(floor(N_listado * tau_cont * tau_eleg * tau_resp))
    aviso_listado <- sprintf(
      "La meta (%d) no se alcanza con este listado: con estas tasas harían falta %d registros y hay %d; contactándolo entero se esperan unas %d completas.",
      n_objetivo, registros_a_contactar, N_listado, meta_alcanzable)
    registros_a_contactar <- N_listado
  }

  list(
    n_teorico              = NA_integer_,
    n_objetivo             = n_objetivo,
    n_operativo            = registros_a_contactar,
    sobremuestra           = as.integer(max(0L, registros_a_contactar - n_objetivo)),
    tasa_contacto          = tau_cont,
    tasa_elegibilidad      = tau_eleg,
    tasa_respuesta         = tau_resp,
    registros_a_contactar  = registros_a_contactar,
    meta_alcanzable        = meta_alcanzable,
    precision_alcanzada    = NA_real_,
    origen_tamano          = comp$origen_tamano,
    advertencia            = paste(c(aviso_listado, "Listado externo: meta contractual."),
                                   collapse = " ") |> paste(
                                   "El diseño original del listado puede ser desconocido;",
                                   "no se reporta margen de error.")
  )
}

# ---------------------------------------------------------------------------
# Calcular todos los componentes del estudio
# ---------------------------------------------------------------------------

#' Calcula resultados para todos los componentes y devuelve el estudio actualizado.
calc_muestra_calcular_estudio <- function(estudio) {
  estudio <- calc_muestra_normalize_estudio(estudio)
  if (length(estudio$componentes) == 0L) {
    stop_api(409, "E_SIN_COMPONENTES",
             "El estudio no tiene componentes para calcular.")
  }
  estudio$componentes <- lapply(estudio$componentes, function(comp) {
    comp$resultado <- calc_muestra_calcular_componente(comp)
    comp
  })
  estudio$decision_log <- calc_muestra_build_decision_log(estudio)
  estudio$computado_at <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  estudio
}

# ---------------------------------------------------------------------------
# Recomendador automático (port simplificado de samplingCore.ts)
# ---------------------------------------------------------------------------

#' Recomienda una técnica para un componente dado su diagnóstico.
#'
#' Cascada de 9 condiciones según compendio §1. Devuelve lista con
#' `tecnica`, `naturaleza`, `nivel_respaldo`, `origen_tamano`, `razon`.
calc_muestra_recomendar <- function(diagnostico) {
  d <- diagnostico
  if (!is.list(d)) d <- list()

  busca_censo            <- calc_bool(d$buscaCenso, FALSE)
  universo_pequeno       <- calc_bool(d$universoPequeno, FALSE)
  poblacion_oculta       <- calc_bool(d$poblacionOculta, FALSE)
  marco_estado           <- calc_str(d$marcoEstado, "no_definido")
  probabilidad_conocida  <- calc_bool(d$probabilidadConocida, FALSE)
  busca_representativid  <- calc_bool(d$buscaRepresentatividad, FALSE)
  controla_cuotas        <- calc_bool(d$controlaCuotas, FALSE)
  necesita_margen        <- calc_bool(d$necesitaMargenError, FALSE)
  modo_campo             <- calc_str(d$modoCampo, "individual")
  tiene_conglomerados    <- calc_bool(d$tieneConglomerados, FALSE)
  marco_ordenado         <- calc_bool(d$marcoOrdenado, FALSE)
  tiene_estratos         <- calc_bool(d$tieneEstratos, FALSE)
  medicion_recurrente    <- calc_bool(d$medicionRecurrente, FALSE)
  N_marco                <- calc_int(d$N_marco, 0L, min = 0L)

  rec <- function(tec, razon) {
    list(
      tecnica = tec,
      naturaleza = .CM_NATURALEZAS_POR_TECNICA[[tec]],
      nivel_respaldo = .cm_respaldo_default_para(tec),
      origen_tamano = .cm_origen_default_para(tec),
      razon = razon
    )
  }

  if (universo_pequeno || busca_censo) {
    return(rec("intencion_censal",
               "Universo pequeño o búsqueda de cobertura censal."))
  }
  if (identical(marco_estado, "listado_externo") && !probabilidad_conocida) {
    return(rec("listado_externo_meta_fija",
               "Listado externo entregado por contraparte con meta contractual."))
  }
  if (busca_representativid && controla_cuotas && !probabilidad_conocida) {
    return(rec("no_prob_cuotas",
               "Control de composición por cuotas sin probabilidad conocida."))
  }
  if (identical(marco_estado, "no_definido") && !probabilidad_conocida) {
    return(rec("no_prob_conveniencia",
               "Sin marco probabilístico operativamente viable."))
  }
  if (!necesita_margen && identical(marco_estado, "operativo")) {
    return(rec("barrido",
               "Marco operativo sin necesidad de inferencia formal."))
  }
  if (medicion_recurrente && probabilidad_conocida) {
    return(rec("medicion_recurrente",
               "Aplicación periódica del mismo diseño en olas."))
  }
  if (tiene_conglomerados || identical(modo_campo, "por_grupos")) {
    return(rec("prob_conglomerado_multietapico",
               "Unidad operativa natural es el conglomerado (aulas, manzanas, EESS)."))
  }
  if (marco_ordenado && probabilidad_conocida) {
    return(rec("sistematico",
               "Marco ordenado con probabilidad conocida — selección sistemática."))
  }
  if (tiene_estratos && probabilidad_conocida) {
    return(rec("prob_estratificado",
               "Estratos bien definidos con marco completo por estrato."))
  }
  if (probabilidad_conocida && N_marco > 0L) {
    return(rec("prob_aleatorio_simple",
               "Marco completo enumerable, selección aleatoria simple."))
  }
  rec("intencion_censal",
      "Default conservador: intentar cobertura censal del universo elegible.")
}

# ---------------------------------------------------------------------------
# Locator de catálogos JSON (preset, etc.)
# ---------------------------------------------------------------------------

.cm_locate_catalog <- function(filename) {
  candidates <- c(
    system.file("catalogos", filename, package = "prosecnurapp"),
    system.file("catalogos", filename, package = "prosecnur"),
    file.path(getwd(), "api", "inst", "catalogos", filename),
    file.path(getwd(), "inst", "catalogos", filename),
    file.path(getwd(), "..", "inst", "catalogos", filename),
    file.path(getwd(), "..", "..", "inst", "catalogos", filename),
    file.path(getwd(), "..", "..", "api", "inst", "catalogos", filename)
  )
  hit <- candidates[nzchar(candidates) & file.exists(candidates)][1]
  if (is.na(hit)) {
    stop_api(500, "E_CATALOG_NOT_FOUND",
             sprintf("No se encontró el catálogo '%s'.", filename))
  }
  hit
}

# ---------------------------------------------------------------------------
# Iniciar estudio según tipo (macro_familia)
# ---------------------------------------------------------------------------

# Workspace con el que arranca un estudio recién iniciado: el modo de marco de su
# familia y nada heredado del modo anterior (ni bindings ni criterios de aulas).
# El frontend lo completa con los textos por defecto de la mesa al aterrizar.
.cm_workspace_para_familia <- function(macro_familia) {
  modo <- switch(.cm_aulas_scalar(macro_familia, ""),
    acreditacion = "acreditacion",
    encuesta_estudiantes = ,
    hsvg_universitario = "opinion_universitaria",
    territorial = "territorial_handoff",
    "marco_disponible"
  )
  .cm_normalize_workspace(list(frame_mode = modo))
}

#' Inicia un estudio nuevo generando la estructura inicial según el tipo.
#'
#' Cada tipo de estudio tiene un patrón canónico de componentes. La estructura
#' es vacía (sin datos pre-cargados); el usuario completa N, parámetros y
#' estratos en la UI. El motor aplica el cuadro maestro automáticamente.
#'
#' @param tipo macro_familia: acreditacion, encuesta_estudiantes,
#'   hsvg_universitario, territorial,
#'   linea_base_servicios, listado_telefonico, estudio_propio.
#' @param variante Opcional: "vacio" (default), "plantilla_pucp" (alias legacy
#'   para estudios antiguos con estratos pre-poblados).
#' @return Lista con macro_familia y componentes iniciales.
calc_muestra_iniciar_estudio <- function(tipo, variante = "vacio") {
  tipo <- calc_enum(tipo, .CM_MACRO_FAMILIAS, "estudio_propio")
  variante <- calc_str(variante, "vacio")

  if (tipo == "acreditacion") {
    return(.cm_iniciar_acreditacion())
  }
  if (tipo %in% c("encuesta_estudiantes", "hsvg_universitario")) {
    return(.cm_iniciar_hsvg(variante, macro_familia = if (tipo == "hsvg_universitario") "hsvg_universitario" else "encuesta_estudiantes"))
  }
  if (tipo == "territorial") {
    return(.cm_iniciar_territorial())
  }
  if (tipo == "linea_base_servicios") {
    return(.cm_iniciar_linea_base())
  }
  if (tipo == "listado_telefonico") {
    return(.cm_iniciar_listado())
  }
  # estudio_propio: sin componentes pre-armados
  list(macro_familia = "estudio_propio", componentes = list())
}

# Acreditación universitaria: 4 actores canónicos vacíos.
.cm_iniciar_acreditacion <- function() {
  actores <- list(
    list(actor = "Personal administrativo", actor_id = "administrativos",
         actor_categoria = "administrativos", canal_recojo = "online_email"),
    list(actor = "Docentes", actor_id = "docentes",
         actor_categoria = "docentes", canal_recojo = "online_email"),
    list(actor = "Estudiantes pregrado", actor_id = "estudiantes",
         actor_categoria = "estudiantes", canal_recojo = "aula_qr"),
    list(actor = "Egresados", actor_id = "egresados",
         actor_categoria = "egresados", canal_recojo = "telefonico")
  )
  componentes <- lapply(actores, function(a) {
    calc_muestra_normalize_componente(c(a, list(
      tecnica = "intencion_censal",
      marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L,
                   estado = "no_definido")
    )))
  })
  list(macro_familia = "acreditacion", componentes = componentes)
}

# Encuesta a estudiantes: 1 componente estudiantes en aulas. `hsvg_universitario`
# se mantiene solo como alias legacy para proyectos ya creados.
.cm_iniciar_hsvg <- function(variante, macro_familia = "encuesta_estudiantes") {
  if (identical(variante, "plantilla_pucp")) {
    res <- calc_muestra_aplicar_preset_hsvg()
    aulas_demo <- NULL
    if (exists("calc_muestra_aulas_demo_hsvg_2025", mode = "function")) {
      aulas_demo <- tryCatch(
        calc_muestra_aulas_demo_hsvg_2025(),
        error = function(e) list(error = conditionMessage(e))
      )
    }
    if (is.list(aulas_demo) && is.null(aulas_demo$error) && !is.null(aulas_demo$frame$population_n)) {
      demo_n <- calc_int(aulas_demo$frame$population_n, 0L, min = 0L)
      if (demo_n > 0L) {
        res$componente$marco$universo_bruto <- demo_n
        res$componente$marco$marco_validado <- demo_n
        res$componente$marco$marco_contactable <- demo_n
        res$componente$marco$notas <- "Marco institucional de referencia 2025-II, sincronizado con la demo de aulas."
      }
    }
    return(list(
      macro_familia = macro_familia,
      componentes = list(res$componente),
      aulas_demo = aulas_demo
    ))
  }
  comp <- calc_muestra_normalize_componente(list(
    actor = "Estudiantes pregrado",
    actor_id = "estudiantes",
    actor_categoria = "estudiantes",
    canal_recojo = "aula_qr",
    tecnica = "prob_conglomerado_multietapico",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L,
                 estado = "no_definido", estratos = list())
  ))
  list(macro_familia = macro_familia, componentes = list(comp))
}

# Territorial: 1 componente vacío con conglomerados.
.cm_iniciar_territorial <- function() {
  comp <- calc_muestra_normalize_componente(list(
    actor = "Hogares / personas",
    actor_id = "hogares",
    actor_categoria = "otros",
    canal_recojo = "presencial",
    tecnica = "prob_conglomerado_multietapico",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L,
                 estado = "no_definido", estratos = list())
  ))
  list(macro_familia = "territorial", componentes = list(comp))
}

# Línea de base: 1 componente para diseñar desde marco disponible. Soporta
# MAS simple si hay marco total, o matriz territorio x servicio si el estudio
# se dimensiona desde volúmenes operativos (patrón GIZ).
.cm_iniciar_linea_base <- function() {
  comp <- calc_muestra_normalize_componente(list(
    actor = "Usuarios / atenciones de servicios",
    actor_id = "usuarios",
    actor_categoria = "otros",
    canal_recojo = "presencial",
    tecnica = "prob_aleatorio_simple",
    origen_tamano = "formula",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L,
                 estado = "no_definido", matriz_operativa = list()),
    parametros = list(deff = 1, oversample_pct = 0, tasa_respuesta = 1,
                      n_minimo_estrato = 30)
  ))
  list(macro_familia = "linea_base_servicios", componentes = list(comp))
}

# Listado entregado: 1 componente listado externo meta fija.
.cm_iniciar_listado <- function() {
  comp <- calc_muestra_normalize_componente(list(
    actor = "Beneficiarios del listado",
    actor_id = "beneficiarios",
    actor_categoria = "otros",
    canal_recojo = "telefonico",
    tecnica = "listado_externo_meta_fija",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L,
                 estado = "listado_externo")
  ))
  list(macro_familia = "listado_telefonico", componentes = list(comp))
}

# ---------------------------------------------------------------------------
# Plantilla canónica universitaria — único caso donde tiene sentido pre-cargar
# datos estructurales de referencia (15 estratos de facultades 2025-II).
# Se usa solo como punto de partida editable cuando el usuario inicia el
# estudio de estudiantes con variante legacy "plantilla_pucp".
# ---------------------------------------------------------------------------

#' Aplica el preset HSVG PUCP: 1 componente "estudiantes" con técnica
#' conglomerados multietápico y 15 estratos por facultad pre-poblados.
#'
#' @return Lista con `componente` y `macro_familia`.
calc_muestra_aplicar_preset_hsvg <- function() {
  preset_path <- .cm_locate_catalog("preset_hsvg_pucp.json")
  if (!nzchar(preset_path) || !file.exists(preset_path)) {
    stop_api(500, "E_PRESET_NOT_FOUND",
             "No se encontró el preset preset_hsvg_pucp.json.")
  }
  preset <- jsonlite::fromJSON(preset_path, simplifyVector = FALSE)
  tpl <- preset$componente_template
  estratos_tpl <- preset$estratos_template
  sub_a_label <- calc_str(preset$sub_a_label, "Sub-estrato A")
  sub_b_label <- calc_str(preset$sub_b_label, "Sub-estrato B")

  estratos <- lapply(estratos_tpl, function(e) {
    list(
      id                    = .cm_random_id(),
      label                 = calc_str(e$label, ""),
      N                     = calc_int(e$N, 0L, min = 0L),
      N_a                   = calc_int(e$N_a, 0L, min = 0L),
      N_b                   = calc_int(e$N_b, 0L, min = 0L),
      sub_a_label           = sub_a_label,
      sub_b_label           = sub_b_label,
      e_facultad            = calc_num(e$e_facultad, 0.05, min = 0.001, max = 0.99),
      p_facultad            = calc_num(e$p_facultad, NA_real_, min = 0, max = 1),
      confianza_facultad    = calc_num(e$confianza_facultad, NA_real_, min = 0.5, max = 0.999),
      z_facultad            = calc_num(e$z_facultad, NA_real_, min = 0.5, max = 5),
      cuota_fija            = calc_int(e$cuota_fija, 0L, min = 0L),
      sobremuestra_fija     = calc_int(e$sobremuestra_fija, 0L, min = 0L),
      aulas_base_fijas      = calc_int(e$aulas_base_fijas, 0L, min = 0L),
      aulas_base_certificada = calc_int(e$aulas_base_certificada, 0L, min = 0L),
      aulas_base_origen     = calc_enum(e$aulas_base_origen, .CM_AULAS_BASE_ORIGENES, ""),
      aulas_base_nota       = calc_str(e$aulas_base_nota, ""),
      aulas_extra_operativas = calc_int(e$aulas_extra_operativas, 0L, min = 0L),
      # Promedio del tamaño de conglomerado del estrato. GUARDA EL PROMEDIO Y
      # NADA MAS.
      #
      # Se deja dicho porque durante un tiempo no fue asi: al sellar la decision
      # de alumnos por CH se materializaba aqui el estadistico ELEGIDO —P25
      # incluido— y se ponia `mediana_conglomerado` en 0. El campo decia
      # «promedio» guardando otra cosa, y sellar borraba la mediana medida del
      # marco, con lo que un estudio que despues quisiera `min_media_mediana` se
      # quedaba sin con que. Desde 2026-08-27 («la separacion para el 5») el
      # divisor sellado tiene campo propio y este volvio a su significado.
      #
      # Si hay que materializar un divisor otra vez, va en
      # `divisor_conglomerado`, NO aqui.
      promedio_conglomerado = calc_num(e$promedio_conglomerado, 0, min = 0,
                                        max = .CM_CONGLOMERADO_DIVISOR_MAX),
      # El divisor sellado y su estadistico. 0 = no hay decision sellada, y
      # entonces manda el par promedio/mediana como siempre.
      divisor_conglomerado  = calc_num(e$divisor_conglomerado, 0, min = 0,
                                       max = .CM_CONGLOMERADO_DIVISOR_MAX),
      divisor_estadistico   = calc_str(e$divisor_estadistico, ""),
      tau                   = calc_num(e$tau, 0, min = 0, max = 1),
      tau_origen            = calc_enum(e$tau_origen, .CM_TAU_ORIGENES, ""),
      tau_frame_hash        = calc_str(e$tau_frame_hash, ""),
      tau_reseteado_desde   = calc_num(e$tau_reseteado_desde, 0, min = 0, max = 1)
    )
  })

  N_total <- sum(vapply(estratos, function(e) e$N, integer(1)))
  parametros <- .cm_normalize_parametros(tpl$parametros, "prob_conglomerado_multietapico")

  # Pasar por normalize para que aplique la inferencia del cuadro maestro
  # (estudiantes + aula_qr, del lado probabilístico del corte por precisión del
  # ADR 0091 → conglomerados con parámetros canónicos).
  raw <- list(
    actor           = calc_str(tpl$actor, "Estudiantes pregrado"),
    actor_id        = calc_str(tpl$actor_id, "estudiantes"),
    actor_categoria = calc_str(tpl$actor_categoria, "estudiantes"),
    canal_recojo    = calc_str(tpl$canal_recojo, "aula_qr"),
    tecnica         = "prob_conglomerado_multietapico",
    origen_tamano   = calc_enum(tpl$origen_tamano, .CM_ORIGENES_TAMANO, "formula"),
    nivel_respaldo  = calc_enum(tpl$nivel_respaldo, .CM_NIVELES_RESPALDO, "representatividad_estadistica"),
    marco           = list(
      universo_bruto    = as.integer(N_total),
      marco_validado    = as.integer(N_total),
      marco_contactable = as.integer(N_total),
      estado            = "validado",
      notas             = "Marco institucional de referencia 2025-II, 15 facultades.",
      estratos          = estratos
    ),
    parametros      = tpl$parametros,
    meta            = tpl$meta
  )
  componente <- calc_muestra_normalize_componente(raw)

  list(
    preset_id     = preset$id_preset,
    macro_familia = preset$macro_familia,
    componente    = componente
  )
}

# ---------------------------------------------------------------------------
# Decision log — documentado para reporte
# ---------------------------------------------------------------------------

#' Construye el log de decisiones del estudio.
calc_muestra_build_decision_log <- function(estudio) {
  list(
    estudio = list(
      titulo        = estudio$titulo,
      macro_familia = estudio$macro_familia,
      modo_trabajo  = estudio$modo_trabajo,
      modo_sensible = estudio$modo_sensible
    ),
    componentes = lapply(estudio$componentes, function(comp) {
      list(
        actor           = comp$actor,
        tecnica         = comp$tecnica,
        naturaleza      = comp$naturaleza,
        origen_tamano   = comp$origen_tamano,
        nivel_respaldo  = comp$nivel_respaldo,
        marco           = comp$marco,
        decisiones      = .cm_decisiones_componente(comp)
      )
    })
  )
}

.cm_decisiones_componente <- function(comp) {
  d <- list()
  d[[length(d) + 1L]] <- list(
    decision = "Técnica seleccionada",
    valor = comp$tecnica,
    justificacion = .cm_justificacion_tecnica(comp$tecnica)
  )
  d[[length(d) + 1L]] <- list(
    decision = "Origen del tamaño",
    valor = comp$origen_tamano,
    justificacion = .cm_justificacion_origen(comp$origen_tamano)
  )
  d[[length(d) + 1L]] <- list(
    decision = "Nivel de respaldo declarado",
    valor = comp$nivel_respaldo,
    justificacion = .cm_justificacion_respaldo(comp$nivel_respaldo)
  )
  if (identical(comp$tecnica, "prob_conglomerado_multietapico")) {
    d[[length(d) + 1L]] <- list(
      decision = "Efecto de diseño (deff)",
      valor = sprintf("%.2f", comp$parametros$deff),
      justificacion = "Refleja la pérdida de eficiencia esperada por correlación intra-conglomerado."
    )
    d[[length(d) + 1L]] <- list(
      decision = "Tasa de rendimiento (τ)",
      valor = sprintf("%.2f", comp$parametros$tau),
      justificacion = "Producto de asistencia × aceptación × validez histórica."
    )
  }
  d
}

.cm_justificacion_tecnica <- function(t) switch(t,
  prob_conglomerado_multietapico = paste("Diseño probabilístico por conglomerados; permite",
                                          "inferencia bajo supuestos declarados."),
  intencion_censal               = paste("Cobertura del universo elegible vía contacto multi-canal;",
                                          "reporta tasa de respuesta, no margen de error."),
  no_prob_cuotas                 = paste("Control de composición por cuotas; sostiene representatividad",
                                          "teórica/controlada sin probabilidad conocida."),
  listado_externo_meta_fija      = paste("Operación sobre listado entregado por contraparte;",
                                          "meta contractual sin diseño probabilístico propio."),
  paste("Técnica documentada en catálogo:", t)
)

.cm_justificacion_origen <- function(o) switch(o,
  formula                      = "Tamaño derivado de fórmula estadística con marco completo.",
  meta_contractual             = "Tamaño definido por acuerdo con la contraparte.",
  cobertura_esperada           = "Tamaño definido como % del universo a cubrir operativamente.",
  matriz_perfiles_cualitativa  = "Tamaño definido por matriz de perfiles/cuotas criteriales.",
  "Origen no clasificado."
)

.cm_justificacion_respaldo <- function(r) switch(r,
  representatividad_estadistica         = "Selección probabilística con marco completo y probabilidad conocida.",
  representatividad_operacional         = "Cobertura alta del universo contactable o intención censal.",
  representatividad_teorica_controlada  = "Cuotas por variables críticas sin selección aleatoria.",
  cobertura_balanceada                  = "Operación sobre listado o marco con seguimiento de cuotas.",
  evidencia_descriptiva                 = "Resultados describen al grupo respondiente, sin inferencia poblacional.",
  "Sin clasificación de respaldo."
)

# Nota: el cumplimiento de cuotas, las brechas y el cierre de campo son
# parte del módulo de Monitoreo (/monitoreo). Este motor termina su
# alcance en la generación del diseño validado para la propuesta.

# ---------------------------------------------------------------------------
# Memoria de cálculo explicada (/api/calc-muestra/explicar)
# ---------------------------------------------------------------------------

#' Construye la memoria de cálculo de un tamaño muestral con FPC y deff.
#'
#' Envoltorio delgado y sin estado sobre `calc_n_muestra` +
#' `calc_e_desde_n_muestra`: expone cada término intermedio de la fórmula y
#' un decision log en lenguaje llano para la capa didáctica del frontend.
#' No altera ningún cálculo existente; la cifra definitiva que muestra la UI
#' sale de aquí (misma aritmética que `.cm_calc_conglomerado`).
calc_muestra_explicar <- function(input) {
  if (is.null(input) || !is.list(input)) input <- list()

  N <- calc_num(input$N, NA_real_, min = 1)
  if (is.na(N)) {
    stop_api(400, "E_CALC_PARAMS", "Falta N (tamaño del universo, >= 1).")
  }
  p    <- calc_num(input$p, .CM_DEFAULTS_PARAMS$p, min = 0, max = 1)
  e    <- calc_num(input$e, .CM_DEFAULTS_PARAMS$e, min = 0.001, max = 0.5)
  deff <- calc_num(input$deff, .CM_DEFAULTS_PARAMS$deff, min = 1, max = 10)
  oversample_pct <- calc_num(input$oversample_pct, 0, min = 0, max = 2)
  meta_valor <- calc_int(input$meta_valor, 0L, min = 0L)
  promedio_conglomerado <- calc_num(input$promedio_conglomerado, 0, min = 0,
                                    max = .CM_CONGLOMERADO_DIVISOR_MAX)
  tau <- calc_num(input$tau, .CM_DEFAULTS_PARAMS$tau, min = 0.01, max = 1)

  # z explícito manda; si no viene, se deriva de la confianza (two-sided).
  z_in <- calc_num(input$z, NA_real_, min = 0.5, max = 5)
  confianza_in <- calc_num(input$confianza, NA_real_, min = 0.5, max = 0.999)
  if (!is.na(z_in)) {
    z_usado <- z_in
    confianza <- 2 * stats::pnorm(z_in) - 1
    fuente_z <- "z provisto directamente"
  } else {
    confianza <- if (is.na(confianza_in)) 0.95 else confianza_in
    z_usado <- stats::qnorm(1 - (1 - confianza) / 2)
    fuente_z <- sprintf("qnorm(1 - (1 - %s) / 2)", format(confianza))
  }

  q <- 1 - p
  numerador <- z_usado^2 * p * q * deff
  n0_sin_fpc <- numerador / e^2
  fpc_denominador <- (N - 1) * e^2 + numerador

  n_bruto   <- calc_n_muestra(N = N, p = p, z = z_usado, e = e, deff = 1)
  n_teorico <- calc_n_muestra(N = N, p = p, z = z_usado, e = e, deff = deff)
  n_objetivo <- if (meta_valor > 0L) as.integer(ceiling(meta_valor)) else as.integer(n_teorico)
  sobremuestra <- as.integer(ceiling(n_objetivo * oversample_pct))
  n_operativo <- as.integer(n_objetivo + sobremuestra)

  precision_alcanzada <- calc_e_desde_n_muestra(
    n = n_objetivo, N = N, p = p, z = z_usado, deff = deff
  )

  # Solo se calcula si hay promedio por conglomerado; la clave se agrega al
  # final únicamente cuando existe (NULL serializa como {} y NA como "NA" con
  # el serializer unboxed de plumber — ninguno es un number|null válido).
  unidades_operativas <- if (promedio_conglomerado > 0) {
    as.integer(ceiling(n_objetivo / (max(promedio_conglomerado, .CM_CONGLOMERADO_DIVISOR_MIN) * max(tau, 0.01))))
  } else {
    NULL
  }

  decision_log <- list(
    list(
      paso = "modelo",
      decision = "Fórmula clásica de proporción con corrección por población finita (FPC) y efecto de diseño (deff).",
      motivo = "Es el estándar para encuestas por conglomerados (aquí, cursos-horario) sobre un marco conocido de N unidades.",
      fuente = "Compendio metodológico PULSO §2"
    ),
    list(
      paso = "confianza",
      decision = sprintf("Nivel de confianza %.1f%% → z = %.4f.", confianza * 100, z_usado),
      motivo = paste("El z es el número de desviaciones estándar que cubre ese nivel de",
                     "confianza en la curva normal.", fuente_z),
      fuente = "Compendio metodológico PULSO §2"
    ),
    list(
      paso = "p",
      decision = sprintf("Proporción esperada p = %s (q = %s).", format(p), format(q)),
      motivo = if (p == 0.5) {
        "p = 0.5 es el escenario más exigente: maximiza la varianza p·q y por lo tanto el tamaño requerido."
      } else {
        "p calibrado con evidencia previa; reduce el n frente al escenario conservador p = 0.5."
      },
      fuente = "Estudios de referencia en universidades peruanas (2024-2026)"
    ),
    list(
      paso = "deff",
      decision = sprintf("Efecto de diseño deff = %s (n pasa de %d a %d).", format(deff), n_bruto, n_teorico),
      motivo = paste("Encuestar por cursos-horario agrupa a estudiantes que se parecen entre sí;",
                     "el deff compensa esa pérdida de información aumentando el n."),
      fuente = "Estudios de referencia en universidades peruanas (2024-2026)"
    ),
    list(
      paso = "fpc",
      decision = sprintf("Corrección por población finita con N = %s.", format(N, big.mark = ",")),
      motivo = "Cuando la muestra es una fracción apreciable del universo, el n necesario baja.",
      fuente = "Compendio metodológico PULSO §2"
    )
  )
  if (meta_valor > 0L) {
    decision_log[[length(decision_log) + 1L]] <- list(
      paso = "objetivo",
      decision = sprintf("n objetivo fijado en %d por meta declarada (teórico: %d).", n_objetivo, n_teorico),
      motivo = "Existe una meta contractual u operativa que manda sobre el tamaño teórico.",
      fuente = "Configuración del estudio"
    )
  }
  if (sobremuestra > 0L) {
    decision_log[[length(decision_log) + 1L]] <- list(
      paso = "sobremuestra",
      decision = sprintf("Sobremuestra de %.0f%% → +%d casos (operativo: %d).",
                         oversample_pct * 100, sobremuestra, n_operativo),
      motivo = paste("Cubre ausencias, cuestionarios incompletos y cursos-horario que rinden menos de lo",
                     "previsto sin sacrificar la precisión objetivo."),
      fuente = "Estudios de referencia en universidades peruanas (2024-2026)"
    )
  }
  decision_log[[length(decision_log) + 1L]] <- list(
    paso = "retrocalculo",
    decision = sprintf("Con n = %d el margen de error real es ±%.2f%% (objetivo: ±%.2f%%).",
                       n_objetivo, precision_alcanzada * 100, e * 100),
    motivo = "Verificación inversa: se despeja e de la misma fórmula para confirmar que el n elegido cumple.",
    fuente = "Compendio metodológico PULSO §2"
  )

  memoria <- list(
    modelo = "cochran_fpc_deff",
    parametros = list(
      confianza = confianza,
      z_usado   = z_usado,
      p         = p,
      q         = q,
      e         = e,
      deff      = deff,
      N         = N,
      oversample_pct = oversample_pct
    ),
    terminos = list(
      numerador       = numerador,
      n0_sin_fpc      = n0_sin_fpc,
      fpc_denominador = fpc_denominador,
      n_sin_deff      = as.integer(n_bruto)
    ),
    n_teorico    = as.integer(n_teorico),
    n_objetivo   = n_objetivo,
    n_operativo  = n_operativo,
    sobremuestra = sobremuestra,
    retrocalculo = list(
      precision_alcanzada = precision_alcanzada,
      e_objetivo          = e,
      cumple              = isTRUE(precision_alcanzada <= e + 1e-9)
    ),
    decision_log = decision_log,
    fuentes = list(
      "Compendio metodológico PULSO §2 (fórmula clásica con FPC y deff)",
      "Metodología de estudios HST en universidades peruanas (2024-2026)"
    )
  )
  if (!is.null(unidades_operativas)) {
    memoria$unidades_operativas <- unidades_operativas
  }
  memoria
}
