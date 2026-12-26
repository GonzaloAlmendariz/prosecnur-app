# =============================================================================
# Archivos de proyecto .pulso — serialización y carga
# =============================================================================
# Un `.pulso` es un archivo zip con:
#   manifest.json   # metadata (version, timestamps, app_version, project_name)
#   state.rds       # saveRDS del env de sesión filtrado (sin caches)
#   files/          # copias de los INPUTS del proyecto (xlsform, data,
#                   # familias.xlsx editable, plantilla de codificación
#                   # editada). Los OUTPUTS / entregables NO van acá —
#                   # esos se exportan como archivos independientes al
#                   # directorio del .pulso vía /api/fs/save-to-project
#                   # con el nombre que el analista decide.
#
# El formato es zip porque R tiene `zip::zip/unzip` nativo, el contenido es
# inspeccionable con `unzip -l`, y si el state.rds se corrompe los inputs
# siguen en files/ para re-derivar todo el pipeline. Los paths absolutos
# de `s$files[[*]]$path` se reescriben al tempdir de la sesión destino al
# cargar, así el .pulso viaja entre máquinas sin problema.
#
# Campos excluidos del state.rds (se excluyen del save, se regeneran al load):
#   - s$codif_por_base[[*]]$inst  — cache del XLSForm parseado
#   - s$codif_por_base[[*]]$data  — cache del dataframe crudo
#   - s$estudio$bases[[*]]$validacion$explorador_cache — hashes de views
#   - s$dashboard_rp_inst / s$dashboard_rp_data — caches del tablero anterior
#       (ADR 0159 retiró su motor); un .pulso viejo puede traerlos
# Excepción deliberada:
#   - s$monitoreo_territorial_map_cache — cache compacta de geometría de ruta
#     y GPS clasificado por fase. Viaja en el .pulso para evitar recomputar
#     cruces sf costosos al reabrir proyectos territoriales.
#   - s$monitoreo_snapshot$territorial_report_cache — reportes territoriales
#     derivados por fase/fuente/scope. Viajan en el .pulso para que Hojas,
#     Consultas y Validación reabran desde el estado local ya preparado.
#   - s$monitoreo_snapshot$acreditacion_report_cache — lo mismo para
#     acreditación y telefónico, por scope. Sin él, los cuatro scopes que pide
#     la interfaz al abrir se reconstruían enteros en cada apertura y en cada
#     guardado de configuración.
# Esto evita serializar objetos gordos (tibbles con 50k filas) que son
# derivables de los file_id que sí están en el zip.

# -----------------------------------------------------------------------------
# Helpers de filtrado
# -----------------------------------------------------------------------------

.pulso_safe_scalar <- function(value) {
  if (is.atomic(value) && length(value) <= 1L) value else NULL
}

.pulso_whitelist_scalar_fields <- function(value, fields) {
  if (!is.list(value)) value <- list()
  out <- stats::setNames(vector("list", length(fields)), fields)
  for (i in seq_along(fields)) {
    out[i] <- list(.pulso_safe_scalar(value[[fields[[i]]]]))
  }
  out
}

.pulso_record_list <- function(value) {
  if (is.data.frame(value)) {
    return(lapply(seq_len(nrow(value)), function(i) {
      as.list(value[i, , drop = FALSE])
    }))
  }
  if (is.list(value)) unname(value) else list()
}

.pulso_sanitize_calc_muestra_asistencia_cell <- function(value) {
  if (!is.list(value)) return(NULL)
  .pulso_whitelist_scalar_fields(value, c(
    "celda_key", "celda_label", "orden", "k", "matriculados", "asistentes",
    # G53 · Cuándo se aplicó la celda. Sin la ventana, la tasa de una facultad
    # se lee como una propiedad suya y no como lo que rindió en el tramo de
    # campo que le tocó.
    "semana_min", "semana_max", "semana_media", "k_con_semana",
    # B2/ADR 0060: la marca de desborde (tasa imposible -> NA) viaja con la
    # celda; sin ella el Histórico reabierto no puede explicar el NA.
    "tasa", "residual_negativo", "estimador", "media_ch", "sd_ch",
    "ic_low", "ic_high",
    "metodo_ic", "suficiencia", "tasa_publicada", "k_publicada",
    "fuente_publicada"
  ))
}

.pulso_sanitize_calc_muestra_asistencia_dimension <- function(value) {
  if (!is.list(value)) return(NULL)
  out <- .pulso_whitelist_scalar_fields(
    value,
    c("dimension_key", "dimension_label", "orden")
  )
  filas <- lapply(
    .pulso_record_list(value$filas),
    .pulso_sanitize_calc_muestra_asistencia_cell
  )
  out["filas"] <- list(Filter(Negate(is.null), filas))
  out
}

.pulso_sanitize_calc_muestra_asistencia_chain <- function(value) {
  if (!is.list(value)) return(list())
  fields <- c(
    # B2/ADR 0060: `residual_negativo` es la marca del contrato nuevo (tasa
    # desbordada -> NA + marca); si no viaja, el .pulso reabre con un NA mudo.
    "key", "label", "k", "numerador", "denominador", "tasa",
    "residual_negativo", "ic_low", "ic_high", "metodo_ic"
  )
  # `completitud`, `validez` y `producto` son los nombres v1; el ADR 0060 los
  # reemplazó por apertura/efectividad/rendimiento. Se aceptan los dos juegos
  # para que un `.pulso` guardado antes siga abriendo.
  allowed <- c(
    "asistencia", "completitud", "validez", "producto",
    "apertura", "efectividad", "rendimiento"
  )
  out <- list()
  for (key in intersect(allowed, names(value))) {
    segment <- value[[key]]
    if (is.list(segment)) {
      out[[key]] <- .pulso_whitelist_scalar_fields(segment, fields)
    }
  }
  out
}

# G53 · La lectura del histórico tiene que sobrevivir al guardado.
#
# La whitelist se quedó en la v1 y podaba, sin decirlo, todo lo que el ADR 0060
# añadió: diseño, encuentros, embudos, composición, cuotas, serie de campo y
# cadenas de reemplazo. El efecto era que al reabrir el proyecto la pestaña
# Histórico volvía a su estado vacío —«sube la base del estudio anterior en
# Fuentes»— y había que subirla otra vez.
#
# Lo que viaja son agregados del estudio anterior: conteos por celda, por
# criterio, por semana y por cadena. No hay filas por estudiante ni datos
# personales; el curso-horario histórico es una etiqueta de aula de un año que
# ya cerró.
#
# Desde 2026-08-21 viaja TAMBIÉN el archivo de la referencia (Gonzalo: «además
# el histórico debe viajar con el .pulso»). Antes se excluía por ser «la base
# de OTRO estudio», pero lo que el motor acepta como referencia es un agregado
# por AULA con la misma anonimidad que este bloque —1.012 filas y 29 columnas
# en el estudio real— así que el motivo no aplicaba y el costo sí: quien
# recibía el proyecto no podía re-derivar nada.
.pulso_sanitize_calc_muestra_asistencia_record <- function(value, fields) {
  if (!is.list(value) && !is.data.frame(value)) return(NULL)
  .pulso_whitelist_scalar_fields(value, fields)
}

.pulso_sanitize_calc_muestra_asistencia_records <- function(value, fields) {
  filas <- lapply(
    .pulso_record_list(value),
    function(fila) .pulso_sanitize_calc_muestra_asistencia_record(fila, fields)
  )
  unname(Filter(Negate(is.null), filas))
}

.pulso_sanitize_calc_muestra_asistencia_embudo <- function(value) {
  if (!is.list(value)) return(NULL)
  out <- .pulso_whitelist_scalar_fields(
    value,
    c("dimension_key", "dimension_label", "orden")
  )
  out["filas"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(value$filas, c(
    "celda_key", "celda_label", "k",
    "semana_min", "semana_max", "semana_media", "k_con_semana",
    # H1/H2 (ADR 0060): el denominador sancionado, el intervalo [min, max] de
    # la asistencia de elegibles y la marca de desborde de la celda.
    "elegibles", "asistentes", "asistentes_elegibles", "ya_medidas",
    "no_elegibles", "elegibles_presentes", "efectivas", "no_efectivas",
    "pct_ausencia", "pct_ya_medidas", "pct_rechazo", "efectividad", "rendimiento",
    "asistencia_elegibles_min", "asistencia_elegibles_max", "residual_negativo"
  )))
  out
}

.pulso_sanitize_calc_muestra_asistencia_composicion <- function(value) {
  if (!is.list(value)) return(NULL)
  out <- .pulso_whitelist_scalar_fields(
    value,
    c("criterio_key", "criterio_label", "orden")
  )
  out["categorias"] <- list(
    .pulso_sanitize_calc_muestra_asistencia_records(value$categorias, c("categoria", "n", "pct"))
  )
  # El reparto es una lista de registros —una categoría por tramo de la barra—,
  # no un vector de números: aplanarlo dejaba la barra apilada sin sus tramos y
  # el normalizador del cliente rechazaba el payload entero al reabrir.
  filas <- lapply(.pulso_record_list(value$filas), function(fila) {
    if (!is.list(fila) && !is.data.frame(fila)) return(NULL)
    out_fila <- .pulso_whitelist_scalar_fields(fila, c("facultad", "n"))
    out_fila["reparto"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(
      fila$reparto,
      c("categoria", "n", "pct", "elegibles")
    ))
    out_fila
  })
  out["filas"] <- list(unname(Filter(Negate(is.null), filas)))
  out
}

.pulso_sanitize_calc_muestra_asistencia_serie <- function(value) {
  if (!is.list(value)) return(NULL)
  out <- .pulso_whitelist_scalar_fields(value, "unidad")
  out["filas"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(value$filas, c(
    "semana", "etiqueta", "orden", "k", "elegibles", "ausentes", "asistentes",
    # H1/H2 (ADR 0060): asistentes_elegibles (numerador sancionado, capado por
    # identidad), el intervalo [min, max] de la asistencia de elegibles y la
    # marca de desborde. Sin ellos, el Histórico reabierto pierde justo la
    # divulgación que el saneo introdujo.
    "asistentes_elegibles",
    "ya_medidas", "no_elegibles", "a_encuestar", "registros", "efectivas",
    "no_efectivas", "efectivas_acumuladas", "asistencia",
    "asistencia_elegibles_min", "asistencia_elegibles_max",
    "residual_negativo", "pct_ya_medidas",
    "efectividad", "efectividad_denominador", "rendimiento", "efectivas_por_aula"
  )))
  deriva <- value$deriva
  if (is.list(deriva)) {
    out_deriva <- .pulso_whitelist_scalar_fields(deriva, c(
      "tramos", "tramos_medibles", "etiqueta_primera", "etiqueta_ultima",
      "efectividad_primera", "efectividad_ultima",
      "efectividad_min", "efectividad_min_etiqueta", "efectividad_min_k",
      "efectividad_max", "efectividad_max_etiqueta", "efectividad_max_k",
      "tramo_dominante", "peso_dominante", "ya_medidas_primera",
      "ya_medidas_ultima", "agotamiento_crece", "por_aula_primera",
      "por_aula_ultima"
    ))
    out_deriva["puntos"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(
      deriva$puntos,
      c("etiqueta", "k", "a_encuestar", "efectividad", "pct_ya_medidas")
    ))
    out["deriva"] <- list(out_deriva)
  } else {
    out["deriva"] <- list(NULL)
  }
  out
}

.pulso_sanitize_calc_muestra_asistencia_cuotas <- function(value) {
  if (!is.list(value)) return(NULL)
  out <- .pulso_whitelist_scalar_fields(value, c(
    "unidad", "cuota_mujeres", "cuota_hombres", "logradas_mujeres",
    "logradas_hombres", "cumplimiento_mujeres", "cumplimiento_hombres"
  ))
  out["filas"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(value$filas, c(
    "facultad", "aulas", "cuota_total", "cuota_mujeres", "cuota_hombres",
    "logradas", "logradas_mujeres", "logradas_hombres", "cumplimiento",
    "cumplimiento_mujeres", "cumplimiento_hombres"
  )))
  out
}

.pulso_sanitize_calc_muestra_asistencia_cadenas <- function(value) {
  if (!is.list(value)) return(NULL)
  out <- .pulso_whitelist_scalar_fields(value, c(
    "unidad", "cadenas_declaradas", "cadenas_resueltas", "resueltas_con_titular",
    "resueltas_con_reemplazo", "profundidad_maxima"
  ))
  for (grupo in c("titulares", "reemplazos")) {
    out[grupo] <- list(if (is.list(value[[grupo]])) {
      .pulso_whitelist_scalar_fields(
        value[[grupo]],
        c("aplicados", "semana_media", "efectivas", "rendimiento")
      )
    } else NULL)
  }
  out["motivos"] <- list(
    .pulso_sanitize_calc_muestra_asistencia_records(value$motivos, c("motivo", "codigo", "n", "orden"))
  )
  filas <- lapply(.pulso_record_list(value$filas), function(fila) {
    if (!is.list(fila) && !is.data.frame(fila)) return(NULL)
    out_fila <- .pulso_whitelist_scalar_fields(fila, c(
      "cadena", "facultad", "titular", "nombre_curso", "horario",
      "efectivas_mujeres", "efectivas_hombres", "escalones_trabajados",
      "aplicados", "resuelta_en", "semana_inicio", "semana_fin",
      "efectivas", "elegibles", "rendimiento"
    ))
    out_fila["escalones"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(
      fila$escalones,
      c(
        "posicion", "semana", "rol", "curso_horario", "estado", "efectivas",
        "efectivas_mujeres", "efectivas_hombres", "elegibles", "rendimiento",
        "motivo", "motivo_codigo"
      )
    ))
    out_fila
  })
  out["filas"] <- list(unname(Filter(Negate(is.null), filas)))
  out
}

# Aplica `fn` al agregado de cada estudio anterior (ADR 0146): el saneo al
# guardar y la migración de tasas imposibles al abrir son los mismos que los de
# la referencia, estudio por estudio.
.pulso_estudios_anteriores_por_agregado <- function(s, fn) {
  lista <- s$calc_muestra_estudios_anteriores
  if (!is.list(lista) || !is.list(lista$estudios) || !length(lista$estudios)) return(s)
  lista$estudios <- lapply(lista$estudios, function(e) {
    if (!is.list(e)) return(e)
    e["referencia_asistencia"] <- list(fn(e$referencia_asistencia))
    e
  })
  s$calc_muestra_estudios_anteriores <- lista
  s
}

.pulso_sanitize_calc_muestra_asistencia <- function(value) {
  if (!is.list(value)) return(NULL)
  root_fields <- c(
    "schema", "owner", "momento", "transferible", "modelo", "combinable",
    "unidad", "denominador", "estudio", "diseno", "filtros_corte", "cobertura",
    "encuentros", "embudos", "composicion", "cuotas", "serie_campo",
    "cadenas_reemplazo", "identidad", "umbrales", "cadena", "global",
    "dimensiones", "advertencias", "celdas_criterios"
  )
  out <- stats::setNames(vector("list", length(root_fields)), root_fields)
  for (field in root_fields[seq_len(8L)]) {
    out[field] <- list(.pulso_safe_scalar(value[[field]]))
  }
  out["estudio"] <- list(.pulso_whitelist_scalar_fields(
    value$estudio,
    c("id", "label", "periodo", "fuente")
  ))
  out["diseno"] <- list(.pulso_whitelist_scalar_fields(
    value$diseno,
    c(
      "poblacion_objetivo", "nivel_confianza", "proporcion_esperada",
      "margen_error", "deff", "muestra", "ratio_sobremuestra", "sobremuestra",
      "aulas_marco", "aulas_dimensionadas", "aulas_aplicadas",
      "tasa_respuesta_asumida", "efectivas_logradas", "base_analitica",
      "casos_recortados", "ponderacion_alcance", "afijacion",
      "metodo_seleccion", "metodo_ajuste", "ponderado", "declarado"
    )
  ))
  out["filtros_corte"] <- list(.pulso_sanitize_calc_muestra_asistencia_records(
    value$filtros_corte,
    c("id", "etiqueta", "columna", "condicion", "clase", "origen", "orden", "en_denominador")
  ))
  out["cobertura"] <- list(local({
    cobertura <- .pulso_whitelist_scalar_fields(
      value$cobertura,
      c("agendados", "aplicados", "observados", "glosario_completo")
    )
    # Las dos listas de columnas son vectores, no escalares: la whitelist de
    # escalares las dejaría en NULL y el aviso de glosario incompleto perdería
    # justo lo que tiene que nombrar.
    for (campo in c("columnas_glosario", "columnas_criterio")) {
      columnas <- value$cobertura[[campo]]
      if (is.list(columnas)) columnas <- unlist(columnas, use.names = FALSE)
      cobertura[campo] <- list(if (length(columnas)) as.list(as.character(columnas)) else list())
    }
    cobertura
  }))
  out["encuentros"] <- list(if (is.list(value$encuentros)) {
    .pulso_whitelist_scalar_fields(
      value$encuentros,
      c(
        "elegibles", "asistentes", "ya_medidas", "no_elegibles",
        "elegibles_presentes", "efectivas", "no_efectivas", "no_realizadas",
        "presentes_no_contados", "unidades_publicables",
        "unidades_con_residual_negativo"
      )
    )
  } else NULL)
  embudos <- lapply(
    .pulso_record_list(value$embudos),
    .pulso_sanitize_calc_muestra_asistencia_embudo
  )
  out["embudos"] <- list(unname(Filter(Negate(is.null), embudos)))
  composicion <- lapply(
    .pulso_record_list(value$composicion),
    .pulso_sanitize_calc_muestra_asistencia_composicion
  )
  out["composicion"] <- list(unname(Filter(Negate(is.null), composicion)))
  out["cuotas"] <- list(.pulso_sanitize_calc_muestra_asistencia_cuotas(value$cuotas))
  out["serie_campo"] <- list(.pulso_sanitize_calc_muestra_asistencia_serie(value$serie_campo))
  out["cadenas_reemplazo"] <- list(
    .pulso_sanitize_calc_muestra_asistencia_cadenas(value$cadenas_reemplazo)
  )
  out["identidad"] <- list(.pulso_whitelist_scalar_fields(
    value$identidad,
    c("regla", "verificada", "verificables", "inconsistentes", "residuales_negativos")
  ))
  out["umbrales"] <- list(.pulso_whitelist_scalar_fields(
    value$umbrales,
    c(
      "insuficiente_max", "delgada_min", "solida_min", "bootstrap_n",
      "nivel_ic", "quantile_type"
    )
  ))
  out["cadena"] <- list(.pulso_sanitize_calc_muestra_asistencia_chain(value$cadena))
  out["global"] <- list(.pulso_whitelist_scalar_fields(
    value$global,
    c(
      "k", "matriculados", "asistentes", "enviadas", "validas",
      # B2/ADR 0060: la marca de desborde del global viaja con su tasa.
      "no_respondieron", "tasa", "residual_negativo", "media_ch", "sd_ch",
      "ic_low", "ic_high", "metodo_ic"
    )
  ))
  dimensiones <- lapply(
    .pulso_record_list(value$dimensiones),
    .pulso_sanitize_calc_muestra_asistencia_dimension
  )
  out["dimensiones"] <- list(Filter(Negate(is.null), dimensiones))
  advertencias <- value$advertencias
  if (is.atomic(advertencias)) advertencias <- as.list(advertencias)
  if (!is.list(advertencias)) advertencias <- list()
  advertencias <- lapply(advertencias, .pulso_safe_scalar)
  out["advertencias"] <- list(unname(Filter(Negate(is.null), advertencias)))
  out["celdas_criterios"] <- list(
    .pulso_sanitize_calc_muestra_asistencia_criteria(value$celdas_criterios)
  )
  out
}

# -----------------------------------------------------------------------------
# Migración ADR 0060/D4 — tasas imposibles persistidas en la referencia
# -----------------------------------------------------------------------------
# Un .pulso guardado antes del saneo de tasas puede traer tasas > 1 en la
# cadena, el global, las celdas de dimensiones, la serie semanal y los embudos:
# el contrato viejo las conservaba como «tasa diagnóstica». El cliente nuevo es
# fail-closed —una sola tasa imposible invalida el payload entero— y la pestaña
# Histórico reabriría vacía. Al cargar se migran al contrato nuevo: tasa = NA +
# residual_negativo = TRUE, con las magnitudes (numerador/denominador,
# absolutos) intactas para el diagnóstico. Así «un .pulso v1 abre sin pérdida»
# (ADR 0060, punto 11) sigue siendo cierto.
#
# Pura e idempotente: sobre una referencia ya saneada no toca nada, así que
# abrir dos veces el mismo proyecto da exactamente lo mismo.
.pulso_migrate_asistencia_tasas_imposibles <- function(ref) {
  if (!is.list(ref)) return(ref)
  imposible <- function(v) {
    v <- suppressWarnings(as.numeric(v %||% NA_real_))
    length(v) == 1L && is.finite(v) && (v < 0 || v > 1 + sqrt(.Machine$double.eps))
  }
  # Tramo/celda/global con intervalo: al sanear la tasa, el IC calculado sobre
  # ella deja de tener sentido y el contrato del cliente exige "no_aplica".
  sanea_con_ic <- function(rec) {
    if (!is.list(rec) || !imposible(rec$tasa)) return(rec)
    rec$tasa <- NA_real_
    rec$residual_negativo <- TRUE
    rec["ic_low"] <- list(NA_real_)
    rec["ic_high"] <- list(NA_real_)
    rec$metodo_ic <- "no_aplica"
    rec
  }
  sanea_campos <- function(rec, campos) {
    if (!is.list(rec)) return(rec)
    for (campo in intersect(campos, names(rec))) {
      if (imposible(rec[[campo]])) {
        rec[campo] <- list(NA_real_)
        rec$residual_negativo <- TRUE
      }
    }
    rec
  }

  if (is.list(ref$cadena)) {
    for (key in names(ref$cadena)) {
      ref$cadena[[key]] <- sanea_con_ic(ref$cadena[[key]])
    }
  }
  if (is.list(ref$global)) ref$global <- sanea_con_ic(ref$global)
  # ¿El global (ya saneado) sigue siendo publicable? Decide a qué degradan las
  # celdas cuya publicación quedó inválida.
  tasa_global <- suppressWarnings(as.numeric((ref$global %||% list())$tasa %||% NA_real_))
  global_ok <- length(tasa_global) == 1L && is.finite(tasa_global) &&
    tasa_global >= 0 && tasa_global <= 1

  republica <- function(cel) {
    if (global_ok) {
      cel$fuente_publicada <- "global"
      cel$tasa_publicada <- tasa_global
      cel["k_publicada"] <- list(ref$global$k %||% NA_integer_)
    } else {
      cel$fuente_publicada <- "sin_publicacion"
      cel["tasa_publicada"] <- list(NA_real_)
      cel["k_publicada"] <- list(NA_integer_)
    }
    cel
  }
  if (is.list(ref$dimensiones)) {
    ref$dimensiones <- lapply(ref$dimensiones, function(dimension) {
      if (!is.list(dimension) || !is.list(dimension$filas)) return(dimension)
      dimension$filas <- lapply(dimension$filas, function(cel) {
        if (!is.list(cel)) return(cel)
        migrada <- imposible(cel$tasa)
        cel <- sanea_con_ic(cel)
        fuente <- as.character(cel$fuente_publicada %||% "")[1L]
        # Una celda que publicaba su propia tasa imposible degrada a global; y
        # una que publicaba un global hoy inválido degrada a sin_publicacion.
        if ((migrada && identical(fuente, "celda")) ||
            (identical(fuente, "global") && !global_ok)) {
          cel <- republica(cel)
        }
        cel
      })
      dimension
    })
  }
  if (is.list(ref$serie_campo) && is.list(ref$serie_campo$filas)) {
    ref$serie_campo$filas <- lapply(ref$serie_campo$filas, function(fila) {
      sanea_campos(fila, c(
        "asistencia", "asistencia_elegibles_min", "asistencia_elegibles_max",
        "pct_ya_medidas", "efectividad", "rendimiento"
      ))
    })
  }
  if (is.list(ref$embudos)) {
    ref$embudos <- lapply(ref$embudos, function(embudo) {
      if (!is.list(embudo) || !is.list(embudo$filas)) return(embudo)
      embudo$filas <- lapply(embudo$filas, function(fila) {
        sanea_campos(fila, c(
          "pct_ausencia", "pct_ya_medidas", "pct_rechazo", "efectividad",
          "rendimiento", "asistencia_elegibles_min", "asistencia_elegibles_max"
        ))
      })
      embudo
    })
  }
  ref
}

# ¿El proyecto es de una familia con corte de acreditación guardado?
.pulso_familia_con_corte_acr <- function(s) {
  familia <- tryCatch(
    monitoreo_normalize_profile((s$monitoreo_config %||% list())$monitoreo_profile %||% list())$family,
    error = function(e) ""
  )
  .monitoreo_scalar(familia, "") %in% .monitoreo_acr_cache_families
}

# Fuera de acreditación y telefónico el tablero liviano no se guarda (ver
# `.pulso_strip_caches`). El censo lo marca persistible con esa salvedad.
.pulso_liviano_solo_con_corte_acr <- function(s) {
  if (.pulso_familia_con_corte_acr(s)) return(s)
  .session_state_clear(s, c("monitoreo_dashboard_light_cache", "monitoreo_dashboard_light_cache_token"))
}

.pulso_strip_caches <- function(s) {
  if (!is.null(s$codif_por_base) && is.list(s$codif_por_base)) {
    for (src in names(s$codif_por_base)) {
      s$codif_por_base[[src]]$inst <- NULL
      s$codif_por_base[[src]]$data <- NULL
    }
  }
  if (!is.null(s$estudio) && is.list(s$estudio$bases)) {
    for (bname in names(s$estudio$bases)) {
      # La validación de base tiene un explorador_cache que se regenera.
      if (!is.null(s$estudio$bases[[bname]]$validacion)) {
        s$estudio$bases[[bname]]$validacion$explorador_cache <- NULL
      }
    }
  }
  # Caches del tablero anterior (ADR 0159 retiró su motor): un estado viejo puede traerlos y no se guardan.
  # `.session_state_clear` y no `s$x <- NULL`: borrar el nombre deja que un `$`
  # posterior caiga por partial matching en un hermano con el mismo prefijo.
  # Medido en acnur_pdm: sin el nombre, `s$monitoreo_dashboard_cache_token`
  # resolvía al token SCOPED `monitoreo_dashboard_cache_token_advance_summary`
  # —justo el que sí viaja en el .pulso por el warm start— así que la
  # invalidación del cache global terminaba leyendo el token de otro scope.
  s <- .session_state_clear(s, c(
    "dashboard_rp_inst",
    "dashboard_rp_data",
    "monitoreo_dashboard_cache",
    "monitoreo_dashboard_cache_token"
  ))
  # El tablero liviano (`monitoreo_dashboard_light_cache` y su token) viaja en
  # acreditación y telefónico: es el primer pedido de su warm start y, sin él,
  # cada apertura lo rearmaba desde el cruce por llave del universo. Medido con
  # DCI (2026-12-15, 58.120 filas): 18.5 s de los 168 s del warm start, con la
  # máquina libre. Su token cubre datos, corte, configuración y el esquema del
  # corte de acreditación (que se sube cuando cambia el cálculo); en las demás
  # familias el token no lleva versión del motor, así que no se guarda.
  s <- .pulso_liviano_solo_con_corte_acr(s)
  # Los tableros por scope que ya viajan en el corte guardado van como
  # referencia, y `case_rollup` como posiciones dentro de `cases`
  # (monitoreo_acreditacion_compacto.R; `load_pulso` los vuelve a enlazar).
  s <- .monitoreo_acr_compactar_sesion(s)
  # Las variantes SCOPED (monitoreo_dashboard_cache_<scope> y su token) SÍ
  # viajan en el .pulso (las de acreditación, como referencia a su corte) — DECISIÓN DEL DUEÑO (2026-07-23): el warm start es
  # intencional; se acepta que el archivo pese más a cambio de abrir el
  # proyecto con los dashboards calientes y actualizar en tiempo real. (Se
  # strippearon brevemente ese mismo día y la apertura de un proyecto real
  # pasó de segundos a ~2 minutos — revertido.)
  # Fugas hermanas que sí se strippean (no participan del warm start de
  # apertura): preview de graficos (cache runtime pese al nombre) y el
  # explorador_cache legacy de la RAIZ de la sesion (solo la variante por
  # base se strippeaba arriba).
  s$graficos_preview_cache <- NULL
  s$explorador_cache <- NULL
  # G49 · La hoja cacheada del explorador de bases es relectura pura del archivo
  # que ya viaja en `files/`: guardarla duplicaria la base dentro del `.pulso`.
  s$calc_muestra_explorador_cache <- NULL
  s$calc_muestra_aulas_criterios_contexto <- NULL
  # F114 · Los ids de alumno se SUBROGAN, no se borran.
  #
  # Borrarlos costaba una función del producto: sin ids no hay traslape que
  # descontar, así que al reabrir cualquier proyecto el descuento secuencial se
  # apagaba solo (`applied = FALSE`, `descuento_sin_ids`) y la siguiente
  # selección corría SIN descontar repetidos. La corrida "tenía éxito" igual —
  # es el modo silencioso de perder una garantía metodológica. Medido con el
  # estudio real de HSVG: el marco reconstruido desde el archivo fuente aplica
  # el descuento; el mismo proyecto reabierto desde su `.pulso`, no.
  #
  # Lo que el descuento necesita es la ESTRUCTURA de traslape —qué aulas
  # comparten alumnos y cuántos—, jamás la identidad. Así que cada id real se
  # reemplaza por un entero denso asignado por orden de aparición, y el mapa NO
  # se guarda. Del `.pulso` se puede leer "estas dos aulas comparten 7
  # alumnos"; no se puede nombrar a ninguno, ni recuperarlo por fuerza bruta,
  # porque el subrogado no deriva del id (a diferencia de un hash con sal, que
  # sobre un espacio de códigos de 8 dígitos se invierte en segundos).
  #
  # El mapa es ÚNICO para marco y selección: con dos mapas independientes los
  # subrogados no serían comparables entre tablas y el traslape se perdería
  # igual, con la agravante de parecer intacto.
  subrogados <- new.env(parent = emptyenv())
  contador <- 0L
  subrogar <- function(columna) {
    vapply(columna, function(celda) {
      ids <- .cm_aulas_student_ids(celda)
      if (!length(ids)) return("")
      nuevos <- vapply(ids, function(id) {
        if (!exists(id, envir = subrogados, inherits = FALSE)) {
          contador <<- contador + 1L
          assign(id, contador, envir = subrogados)
        }
        as.character(get(id, envir = subrogados))
      }, character(1), USE.NAMES = FALSE)
      paste(nuevos, collapse = "|")
    }, character(1), USE.NAMES = FALSE)
  }

  if (!is.null(s$calc_muestra_aulas_frame) && is.list(s$calc_muestra_aulas_frame)) {
    frame <- .pulso_sanitize_calc_muestra_criteria_frame(
      s$calc_muestra_aulas_frame
    )
    if (is.data.frame(frame$aula_frame) && nrow(frame$aula_frame) &&
        "unique_student_ids" %in% names(frame$aula_frame)) {
      frame$aula_frame$unique_student_ids <- subrogar(frame$aula_frame$unique_student_ids)
      frame$aula_frame$student_ids_policy <- "subrogados_sin_mapa"
    }
    frame$population <- NULL
    frame$population_pool <- NULL
    frame$exclusions <- NULL
    s$calc_muestra_aulas_frame <- frame
  }
  if (!is.null(s$calc_muestra_aulas_selection) && is.list(s$calc_muestra_aulas_selection)) {
    selection <- s$calc_muestra_aulas_selection
    if (is.data.frame(selection$selection) && nrow(selection$selection) &&
        "unique_student_ids" %in% names(selection$selection)) {
      selection$selection$unique_student_ids <-
        subrogar(selection$selection$unique_student_ids)
    }
    s$calc_muestra_aulas_selection <- selection
  }
  s$calc_muestra_referencia_asistencia <-
    .pulso_sanitize_calc_muestra_asistencia(s$calc_muestra_referencia_asistencia)
  # ADR 0146: cada estudio anterior lleva su agregado completo; se sanea con la
  # misma lista blanca que la copia de la referencia.
  s <- .pulso_estudios_anteriores_por_agregado(s, .pulso_sanitize_calc_muestra_asistencia)
  # El binding de `referencia_asistencia` ya NO se degrada a «pendiente»: su
  # archivo viaja en el .pulso (ver `.pulso_collect_calc_muestra_fids`), así
  # que borrar su file_id dejaría la referencia huérfana de su propio archivo.
  # No limpiar s$monitoreo_territorial_map_cache ni
  # s$monitoreo_snapshot$territorial_report_cache: son caches persistentes,
  # versionadas y acotadas para acelerar Monitoreo territorial al abrir un
  # .pulso.
  # Catálogos externos cacheados durante la sesión. Son metadata regenerable
  # desde la integración y no deben viajar como contrato persistente del .pulso.
  s$surveymonkey_survey_catalog <- NULL
  # Vistas previas recordadas de Frecuencias y Cruces (analitica_preview_memo.R): se recalculan al abrir.
  s$analitica_preview_memo <- NULL
  if (!is.null(s$estudio) && is.list(s$estudio$bases) && length(s$estudio$bases)) {
    # En proyectos multi/base integrada, estos objetos son caches runtime
    # derivados de los file_id canónicos de cada base. Persistirlos puede
    # congelar un XLSForm/data anterior al archivo real que viaja en el .pulso.
    # Los cuatro `rp_*` conservan su nombre: sin él, `s$rp_data` resolvería a
    # `rp_data_sources` (y `s$analitica_rp_data` a su `_sources`), que quedan
    # como `list()` justo debajo — `is.null()` sobre `list()` es FALSE.
    s <- .session_state_clear(s, c(
      "rp_inst", "rp_data", "data_xlsform_compatibility",
      "analitica_rp_inst", "analitica_rp_data", "analitica_panel_derivada_memo"
    ))
    s$rp_inst_sources <- list()
    s$rp_data_sources <- list()
    s$analitica_rp_inst_sources <- list()
    s$analitica_rp_data_sources <- list()
    s$analitica_prep_ok <- FALSE
    s$analitica_multibase_available <- FALSE
  }
  # Hojas de ruta: los PDFs/ZIP son entregables regenerables desde
  # hojas_ruta_config + marco INEI local; no forman parte del .pulso.
  s$hojas_ruta_ok <- NULL
  # Contexto del tablero anterior (ADR 0159 retiró su motor): traía closures que no
  # sobreviven en otro proceso. No se guarda.
  s$dashboard_dim_ctx <- NULL
  .pulso_sanitize_graficos_consolidado_state(s)
}

.pulso_sanitize_graficos_consolidado_state <- function(s) {
  files <- s$files %||% list()
  draft <- s$graficos_consolidado_draft
  if (is.list(draft)) {
    draft$config <- .graficos_consolidado_portable_config(draft$config, files)
    s$graficos_consolidado_draft <- draft
  }
  recipe <- s$graficos_consolidado
  if (is.list(recipe)) {
    s$graficos_consolidado <- .graficos_consolidado_portable_recipe(recipe, files)
  }
  s
}


.pulso_restore_active_stage_flags_after_load <- function(sid) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s) || is.null(s$estudio) || !length(s$estudio$bases %||% list())) {
    return(invisible(FALSE))
  }
  active <- .estudio_active_base_name(s, fallback_first = TRUE)
  if (is.null(active) || !nzchar(as.character(active))) return(invisible(FALSE))

  # `_pulso_strip_caches()` pone en FALSE algunos mirrors globales de Analítica
  # porque sus objetos runtime no viajan en el ZIP. En un estudio de bases
  # independientes, el estado autoritativo sí persiste por base; al abrir hay
  # que reproyectarlo sobre la base activa sin ensuciar el proyecto.
  #
  # `capture` ANTES de `apply` es el patrón canónico (ver `estudio_active_base_set`
  # y la promoción a independent_siblings): sin la captura previa, `apply`
  # trataría como FALSE cualquier flag que sólo vivía en el mirror global
  # persistido —p. ej. `analitica_dim_ok` de proyectos de base única o de la
  # referencia de auditoría— y lo borraría al reabrir. Con la captura, ese flag
  # se promueve al mapa por base y `apply` lo devuelve idéntico, mientras los
  # flags que sí viven por base se siguen reproyectando.
  # Con config global de Analítica el espejo manda sobre la foto por base:
  # estudio_stage_flags_global.R explica por qué.
  restored <- .estudio_stage_flags_espejo_global(sid, s, active)
  restored <- .estudio_capture_stage_flags(restored, active)
  restored <- .estudio_apply_stage_flags(restored, active)
  .session_env[[sid]] <- restored
  invisible(TRUE)
}

.pulso_valid_inst_cache <- function(x) {
  is.list(x) && !is.null(x$survey) && is.data.frame(x$survey)
}

.pulso_valid_data_cache <- function(x) {
  is.data.frame(x)
}

.pulso_read_data_file <- function(path, ext = NULL) {
  ext <- tolower(as.character(ext %||% tools::file_ext(path)))
  if (ext %in% c("xlsx", "xls")) {
    return(as.data.frame(.read_excel_data(path), stringsAsFactors = FALSE, check.names = FALSE))
  }
  if (identical(ext, "csv")) {
    return(utils::read.csv(path, stringsAsFactors = FALSE, fileEncoding = "UTF-8", check.names = FALSE))
  }
  if (identical(ext, "sav")) {
    if (!requireNamespace("haven", quietly = TRUE)) stop("haven no está disponible para leer .sav")
    return(as.data.frame(haven::read_sav(path), stringsAsFactors = FALSE, check.names = FALSE))
  }
  stop(sprintf("Extensión no soportada: %s", ext), call. = FALSE)
}

.pulso_source_cache_candidate <- function(source_map, mirror, base_name, predicate) {
  hit <- source_map[[base_name]] %||% NULL
  if (isTRUE(predicate(hit))) return(hit)
  if (isTRUE(predicate(mirror))) return(mirror)
  nested <- tryCatch(mirror[[base_name]], error = function(e) NULL)
  if (isTRUE(predicate(nested))) return(nested)
  NULL
}

.pulso_load_choice_maps <- function(sid, base_name = NULL) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s) || !exists(".carga_editor_choice_code_maps", mode = "function")) {
    return(list())
  }
  requested <- as.character(base_name %||% "")[1]
  if (is.na(requested)) requested <- ""
  bases <- ((s$estudio %||% list())$bases %||% list())
  if (!nzchar(requested)) {
    if (length(bases)) return(list())
    return(tryCatch(.carga_editor_choice_code_maps(sid), error = function(e) list()) %||% list())
  }

  base <- bases[[requested]] %||% list()
  # Archivo ya recodificado por un import de plataforma: reaplicar mapas al
  # reconstruir rp_data invertiría categorías (`.carga_codigos_ya_aplicados`).
  if (exists(".carga_codigos_ya_aplicados", mode = "function") && .carga_codigos_ya_aplicados(base)) return(list())
  nested <- base$choice_code_mapping %||% list()
  if (isTRUE(nested$confirmed) && length(nested$maps %||% list())) {
    return(nested$maps)
  }

  primarias <- if (exists(".carga_review_primary_base_names", mode = "function")) {
    .carga_review_primary_base_names(s)
  } else {
    character(0)
  }
  legacy <- s$choice_code_maps_confirmed %||% list()
  can_migrate <- length(primarias) == 1L && identical(primarias[[1]], requested) &&
    isTRUE(legacy$confirmed) && length(legacy$maps %||% list())
  if (!can_migrate) return(list())

  s$estudio$bases[[requested]]$choice_code_mapping <- list(
    version = 1L,
    confirmed = TRUE,
    confirmed_at = as.character(legacy$confirmed_at %||% ""),
    n_questions = as.integer(legacy$n_questions %||% length(legacy$maps)),
    maps = legacy$maps
  )
  # Abrir un .pulso antiguo no es una edición del usuario (Gonzalo, 2026-12-01): no se marca "sin guardar".
  # La migración es determinista y se repite en cada apertura hasta que el proyecto se guarde por otro
  # motivo, y ahí queda grabada en el formato nuevo (test-carga-review.R).
  .session_env[[sid]] <- s
  legacy$maps
}

# Los .pulso guardados por versiones intermedias podían conservar los archivos
# canónicos de una base integrada, pero perder o malformar los caches runtime
# `rp_data_sources` / `rp_inst_sources`. Validación consume esos maps por base,
# así que al abrir el proyecto los re-derivamos desde los file_id persistidos.
# `bases`: sólo esas (NULL = todas). La usa la declaración de variables propias
# (ADR 0106) para rehacer la base declarada sin releer sus hermanas.
.pulso_rebuild_estudio_runtime_sources <- function(sid, bases = NULL) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s) || is.null(s$estudio) || !length(s$estudio$bases)) return(invisible(FALSE))

  # Asegura el override de etiquetas activo para las construcciones de esta
  # reconstrucción (también se llama fuera de load_pulso, p. ej. desde
  # Validación/Gráficos). NO-OP sin override persistido.
  if (exists(".label_overrides_activate", mode = "function")) {
    tryCatch(.label_overrides_activate(s$label_overrides), error = function(e) NULL)
  }

  if (is.null(s$rp_data_sources) || !is.list(s$rp_data_sources)) s$rp_data_sources <- list()
  if (is.null(s$rp_inst_sources) || !is.list(s$rp_inst_sources)) s$rp_inst_sources <- list()

  changed <- FALSE
  for (base_name in names(s$estudio$bases)) {
    if (!is.null(bases) && !(base_name %in% bases)) next
    base <- s$estudio$bases[[base_name]]
    xls_fid <- as.character(base$xlsform_file_id %||% "")
    data_fid <- as.character(base$data_file_id %||% "")
    xls_meta <- if (nzchar(xls_fid)) s$files[[xls_fid]] else NULL
    data_meta <- if (nzchar(data_fid)) s$files[[data_fid]] else NULL

    inst <- NULL
    inst_from_file <- FALSE
    if (!is.null(xls_meta) && !is.null(xls_meta$path) && file.exists(xls_meta$path)) {
      inst <- tryCatch(base_variables_instrumento(xls_meta$path, base), error = function(e) NULL)
      inst_from_file <- .pulso_valid_inst_cache(inst)
    }
    if (!.pulso_valid_inst_cache(inst)) {
      inst <- .pulso_source_cache_candidate(
        s$rp_inst_sources, s$rp_inst, base_name, .pulso_valid_inst_cache
      )
    }
    if (.pulso_valid_inst_cache(inst) &&
        (isTRUE(inst_from_file) || !.pulso_valid_inst_cache(s$rp_inst_sources[[base_name]]))) {
      s$rp_inst_sources[[base_name]] <- inst
      changed <- TRUE
    }
    if (!.pulso_valid_inst_cache(inst)) next

    data_cache <- NULL
    data_from_file <- FALSE
    if (!is.null(data_meta) && !is.null(data_meta$path) && file.exists(data_meta$path)) {
      raw_df <- tryCatch(
        .pulso_read_data_file(data_meta$path, data_meta$ext %||% base$data_ext),
        error = function(e) NULL
      )
      if (!is.null(raw_df)) {
        choice_maps <- .pulso_load_choice_maps(sid, base_name)
        # El loader puede materializar el fallback legacy directamente en la
        # sesión. Esta reconstrucción trabaja con un snapshot local `s`; mezcla
        # aquí esa única mutación para no perderla cuando persista sus caches al
        # terminar el loop (sin reemplazar avances de bases anteriores).
        latest <- session_get(sid, required = FALSE)
        migrated_mapping <- (((latest$estudio %||% list())$bases %||% list())[[base_name]] %||%
          list())$choice_code_mapping %||% list()
        if (isTRUE(migrated_mapping$confirmed) && length(migrated_mapping$maps %||% list())) {
          base$choice_code_mapping <- migrated_mapping
          s$project_dirty <- isTRUE(s$project_dirty) || isTRUE(latest$project_dirty)
          s$project_dirty_reasons <- latest$project_dirty_reasons %||% s$project_dirty_reasons
        }
        norm_ok <- TRUE
        data_norm <- tryCatch(
          normalize_data_for_xlsform(raw_df, inst, choice_code_maps = choice_maps),
          error = function(e) { norm_ok <<- FALSE; raw_df }
        )
        data_norm <- base_variables_materializar(data_norm, base)
        data_cache <- tryCatch(
          reporte_data(data_norm, instrumento = inst),
          error = function(e) data_norm
        )
        # CURA (frente B): esta es la RECONSTRUCCIÓN canónica de `rp_data` desde
        # el archivo persistido; alimenta Validación, Analítica, Gráficos y
        # Dashboard. Sanear acá cura las bases del handoff ya guardadas (dups
        # group-prefixed, `.integration_mode`, universo vacío) de forma uniforme
        # en un solo punto, en paridad con "Ver base" (misma `sanitize_base_data`).
        if (exists("sanitize_base_data", mode = "function")) {
          data_cache <- tryCatch(
            sanitize_base_data(
              data_cache, inst,
              monitoreo_handoff = .base_hygiene_is_monitoreo_kind(base$source_kind %||% "")
            ),
            error = function(e) data_cache
          )
        }
        # Marcar `data_cache` como ya normalizado por el pipeline de ESTE load.
        # `normalize_data_for_xlsform` solo deja el atributo `xlsform_normalized`
        # cuando realmente colapsa dummies/aliases; si la data cruda ya venía en
        # forma "madre" (select_multiple con tokens separados por espacio, sin
        # columnas dummy) no hay trabajo de colapso y el atributo NO se setea,
        # aunque la data SÍ quedó canónicamente normalizada. Sin ese marcador,
        # `.pulso_renormalize_after_load` cree que la base está sin normalizar y
        # RE-EJECUTA `normalize_data_for_xlsform` sobre la salida de `reporte_data`
        # (que ya expandió los select_multiple a dummies `var.opcion`); esa segunda
        # pasada vuelve a colapsar los dummies a la madre y los dropea, destruyendo
        # la distribución (bug: `obstacle` mostraba solo `other`). Por eso, cuando
        # normalize corrió sin error, propagamos el atributo existente o dejamos un
        # marcador mínimo idempotente para que el paso post-load respete la base.
        if (isTRUE(norm_ok)) {
          normalized_attr <- attr(data_norm, "xlsform_normalized", exact = TRUE)
          if (is.null(normalized_attr)) {
            normalized_attr <- list(
              normalized_at          = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
              select_multiple        = list(),
              aliases                = list(),
              single_child_collapses = list(),
              select_one_other_recodes = list(),
              choice_code_maps       = list(),
              dropped_columns        = character(0)
            )
          }
          attr(data_cache, "xlsform_normalized") <- normalized_attr
        }
        compat <- tryCatch(
          validate_data_xlsform_compatibility(data_norm, inst),
          error = function(e) NULL
        )
        if (!is.null(compat)) {
          attr(data_cache, "xlsform_compatibility") <- compat
          base$compatibilidad <- compat
        }
        base$n_filas <- as.integer(nrow(data_norm))
        base$n_columnas <- as.integer(ncol(data_norm))
        data_from_file <- .pulso_valid_data_cache(data_cache)
      }
    }
    if (!.pulso_valid_data_cache(data_cache)) {
      data_cache <- .pulso_source_cache_candidate(
        s$rp_data_sources, s$rp_data, base_name, .pulso_valid_data_cache
      )
    }
    if (.pulso_valid_data_cache(data_cache) &&
        (isTRUE(data_from_file) || !.pulso_valid_data_cache(s$rp_data_sources[[base_name]]))) {
      s$rp_data_sources[[base_name]] <- data_cache
      changed <- TRUE
    }
    s$estudio$bases[[base_name]] <- base
  }

  first <- names(s$estudio$bases)[1] %||% NA_character_
  if (!is.na(first) && nzchar(first)) {
    first_data <- s$rp_data_sources[[first]]
    first_inst <- s$rp_inst_sources[[first]]
    if (.pulso_valid_data_cache(first_data)) {
      s$rp_data <- first_data
      s$data_xlsform_compatibility <- attr(first_data, "xlsform_compatibility", exact = TRUE)
      changed <- TRUE
    }
    if (.pulso_valid_inst_cache(first_inst)) {
      s$rp_inst <- first_inst
      changed <- TRUE
    }
  }

  if (isTRUE(changed)) .session_env[[sid]] <- s
  invisible(isTRUE(changed))
}

.pulso_xlsform_label_col <- function(df) {
  nms <- names(df)
  hits <- which(tolower(nms) %in% c("label", "label::spanish (es)", "label::es", "label_spanish_es"))
  # La columna del español se reconoce por el idioma, no por un nombre fijo: el
  # XLSForm de ACNUR RMS 2026 la llama `label::Español (es)` y deja `label`
  # vacía. Sin esto se elegía `label`, los rótulos de los grupos nuevos de
  # Codificación se escribían donde nadie los lee y la lámina mostraba "6", "7"
  # con 0.0 %. Mismo patrón que `detectar_label_col()` de reporte_instrumento.R.
  hits <- sort(unique(c(hits, grep(
    "^label(::|_).*(\\(es\\)|españ|espanol|spanish|castellano|::es\\b|_es\\b)",
    nms, ignore.case = TRUE
  ))))
  if (!length(hits)) return(NA_character_)

  # Se elige la candidata con MÁS texto, no la primera por nombre. Un XLSForm
  # puede declarar la columna del idioma y dejarla vacía, con las etiquetas en
  # `label`: elegir a ciegas devolvía la vacía y toda la comparación por
  # etiqueta de la reparación de recodificadas quedaba contra "". En ACNUR V3
  # eso hacía que "Entidad pública / trámite migratorio" no se reconociera a sí
  # misma al reabrir el proyecto, se leyera como colisión de código y saltara
  # del 6 al 97. Mismo criterio que `.guess_label_col()` del adaptador.
  llenas <- vapply(hits, function(i) {
    v <- as.character(df[[i]])
    sum(!is.na(v) & nzchar(trimws(v)))
  }, integer(1))
  if (max(llenas) == 0L) return(nms[hits[1]])
  nms[hits[order(-llenas, seq_along(hits))][1]]
}

.pulso_write_xlsform_frames <- function(path, survey, choices, settings = NULL) {
  if (!requireNamespace("openxlsx", quietly = TRUE)) return(FALSE)
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", survey)
  openxlsx::addWorksheet(wb, "choices")
  openxlsx::writeData(wb, "choices", choices)
  if (!is.null(settings) && is.data.frame(settings)) {
    openxlsx::addWorksheet(wb, "settings")
    openxlsx::writeData(wb, "settings", settings)
  }
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  TRUE
}

.pulso_blank_value <- function(x) {
  x_chr <- trimws(as.character(x))
  is.na(x) | is.na(x_chr) | !nzchar(x_chr)
}

.pulso_list_name_from_survey_row <- function(row) {
  if ("list_name" %in% names(row)) {
    ln <- as.character(row$list_name[[1]] %||% "")
    if (!is.na(ln) && nzchar(ln)) return(ln)
  }
  type <- as.character(row$type[[1]] %||% "")
  ln <- trimws(sub("^\\S+\\s*", "", type))
  if (!is.na(ln) && nzchar(ln) && !identical(ln, type)) ln else ""
}

.pulso_norm_label <- function(x) {
  x <- as.character(x %||% "")
  x[is.na(x)] <- ""
  x <- trimws(x)
  x <- if (requireNamespace("stringi", quietly = TRUE)) {
    stringi::stri_trans_general(x, "Latin-ASCII")
  } else {
    iconv(x, from = "", to = "ASCII//TRANSLIT", sub = "")
  }
  x[is.na(x)] <- ""
  x <- tolower(x)
  x <- gsub("['`^~\"]", "", x)
  trimws(gsub("\\s+", " ", x))
}

.pulso_next_free_code <- function(used) {
  used <- unique(as.character(used %||% character(0)))
  nums <- suppressWarnings(as.integer(used))
  candidate <- if (any(!is.na(nums))) max(nums[!is.na(nums)], na.rm = TRUE) + 1L else 1L
  while (as.character(candidate) %in% used) candidate <- candidate + 1L
  as.character(candidate)
}

.pulso_repair_parent_recod_df <- function(df, parent, text_col, code_map = NULL, groups = NULL) {
  parent <- as.character(parent %||% "")
  text_col <- as.character(text_col %||% "")
  if (!nzchar(parent) || !parent %in% names(df)) return(list(data = df, changed = FALSE))
  if (!nzchar(text_col)) text_col <- paste0(parent, "_other")
  other_recod <- paste0(text_col, "_recod")
  parent_recod <- paste0(parent, "_recod")

  parent_vals <- as.character(df[[parent]])
  has_other_recod_col <- other_recod %in% names(df)
  rec_vals <- if (has_other_recod_col) as.character(df[[other_recod]]) else rep(NA_character_, nrow(df))
  text_vals <- if (text_col %in% names(df)) as.character(df[[text_col]]) else rep("", nrow(df))
  has_text <- !.pulso_blank_value(text_vals)
  has_rec <- !.pulso_blank_value(rec_vals)

  if (!is.null(code_map) && length(code_map)) {
    map <- as.character(code_map)
    names(map) <- as.character(names(code_map))
    idx <- has_rec & rec_vals %in% names(map)
    rec_vals[idx] <- unname(map[rec_vals[idx]])
  }

  group_vals <- rep(NA_character_, nrow(df))
  has_group_vals <- rep(FALSE, nrow(df))
  if (!is.null(groups) && length(groups) && text_col %in% names(df)) {
    lookup <- new.env(parent = emptyenv())
    for (g in groups) {
      code <- as.character(g$codigo %||% "")
      if (!nzchar(code)) next
      if (!is.null(code_map) && length(code_map) && code %in% names(code_map)) {
        code <- as.character(code_map[[code]])
      }
      for (resp in (g$respuestas %||% list())) {
        key <- .pulso_norm_label(resp)
        if (nzchar(key)) assign(key, code, envir = lookup)
      }
    }
    for (i in seq_along(text_vals)) {
      if (!has_text[i]) next
      key <- .pulso_norm_label(text_vals[[i]])
      if (nzchar(key) && exists(key, envir = lookup, inherits = FALSE)) {
        group_vals[[i]] <- get(key, envir = lookup, inherits = FALSE)
        has_group_vals[[i]] <- !.pulso_blank_value(group_vals[[i]])
      }
    }
  }

  old_names <- names(df)
  old_vals <- if (parent_recod %in% names(df)) as.character(df[[parent_recod]]) else NULL
  out_vals <- if (!is.null(old_vals)) old_vals else parent_vals
  fill_parent <- .pulso_blank_value(out_vals) &
    (!has_text | !isTRUE(has_other_recod_col)) &
    !.pulso_blank_value(parent_vals)
  out_vals[fill_parent] <- parent_vals[fill_parent]
  if (isTRUE(has_other_recod_col)) out_vals[has_text & !has_rec] <- NA_character_
  if (any(has_group_vals)) {
    out_vals[has_text] <- NA_character_
    out_vals[has_group_vals] <- group_vals[has_group_vals]
  }
  out_vals[has_rec] <- rec_vals[has_rec]
  out_vals[.pulso_blank_value(out_vals)] <- NA_character_

  df[[parent_recod]] <- out_vals
  nms <- names(df)
  nms_no_recod <- nms[nms != parent_recod]
  parent_pos <- match(parent, nms_no_recod)
  if (!is.na(parent_pos)) {
    nms_new <- append(nms_no_recod, parent_recod, after = parent_pos)
    df <- df[, nms_new, drop = FALSE]
  }
  changed_values <- is.null(old_vals) || !identical(old_vals, out_vals)
  changed_order <- !identical(old_names, names(df))
  list(data = df, changed = isTRUE(changed_values || changed_order))
}

.pulso_write_xlsx_sheets <- function(path, sheets_data) {
  if (!requireNamespace("openxlsx", quietly = TRUE)) return(FALSE)
  wb <- openxlsx::createWorkbook()
  for (sheet in names(sheets_data)) {
    openxlsx::addWorksheet(wb, sheet)
    openxlsx::writeData(wb, sheet, sheets_data[[sheet]], withFilter = TRUE)
    openxlsx::freezePane(wb, sheet, firstRow = TRUE)
    if (ncol(sheets_data[[sheet]])) {
      openxlsx::setColWidths(wb, sheet, cols = seq_len(ncol(sheets_data[[sheet]])), widths = "auto")
    }
  }
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  TRUE
}

.pulso_repair_parent_recod_xlsform <- function(path, repairs) {
  if (!length(repairs) || is.null(path) || !file.exists(path)) {
    return(list(changed = FALSE, repairs = repairs))
  }
  sheets <- tryCatch(readxl::excel_sheets(path), error = function(e) character(0))
  if (!all(c("survey", "choices") %in% sheets)) return(list(changed = FALSE, repairs = repairs))
  survey <- tryCatch(readxl::read_excel(path, sheet = "survey"), error = function(e) NULL)
  choices <- tryCatch(readxl::read_excel(path, sheet = "choices"), error = function(e) NULL)
  settings <- if ("settings" %in% sheets) {
    tryCatch(readxl::read_excel(path, sheet = "settings"), error = function(e) NULL)
  } else NULL
  if (is.null(survey) || is.null(choices) || !"name" %in% names(survey) || !"type" %in% names(survey)) {
    return(list(changed = FALSE, repairs = repairs))
  }
  if (!all(c("list_name", "name") %in% names(choices))) {
    return(list(changed = FALSE, repairs = repairs))
  }

  lab_col_s <- .pulso_xlsform_label_col(survey)
  lab_col_c <- .pulso_xlsform_label_col(choices)
  if (is.na(lab_col_s)) {
    survey$label <- NA_character_
    lab_col_s <- "label"
  }
  if (is.na(lab_col_c)) {
    choices$label <- NA_character_
    lab_col_c <- "label"
  }

  changed <- FALSE
  out_repairs <- list()
  # Lista `_recod` por padre: si dos padres comparten lista, cada uno recibe la
  # suya (ver project_pulso_recod_reparacion.R; sin esto no converge).
  rep_parents <- vapply(repairs, function(r) as.character(r$parent %||% ""), character(1))
  rep_lists <- vapply(rep_parents, function(p) {
    idx <- which(as.character(survey$name) == p)[1]
    if (is.na(idx)) return("")
    .pulso_list_name_from_survey_row(survey[idx, , drop = FALSE])
  }, character(1))
  recod_list_names <- .pulso_recod_list_names(rep_parents, rep_lists)
  displaced_lists <- unique(paste0(rep_lists, "_recod")[
    nzchar(rep_lists) & paste0(rep_lists, "_recod") != recod_list_names[rep_parents]
  ])
  for (rep in repairs) {
    parent <- as.character(rep$parent %||% "")
    text_col <- as.character(rep$text_col %||% "")
    if (!nzchar(parent)) next
    parent_recod <- paste0(parent, "_recod")
    text_recod <- if (nzchar(text_col)) paste0(text_col, "_recod") else paste0(parent, "_other_recod")
    parent_idx <- which(as.character(survey$name) == parent)[1]
    if (is.na(parent_idx)) next
    parent_row <- survey[parent_idx, , drop = FALSE]
    type_base <- trimws(sub("\\s+.*$", "", as.character(parent_row$type[[1]] %||% "")))
    if (!type_base %in% c("select_one", "select_multiple")) next
    parent_list <- .pulso_list_name_from_survey_row(parent_row)
    if (!nzchar(parent_list)) next
    recod_list <- unname(recod_list_names[parent]) %||% paste0(parent_list, "_recod")
    if (is.na(recod_list) || !nzchar(recod_list)) recod_list <- paste0(parent_list, "_recod")

    parent_choices <- choices[as.character(choices$list_name) == parent_list, , drop = FALSE]
    existing_recod <- choices[as.character(choices$list_name) == recod_list, , drop = FALSE]
    child_idx <- which(as.character(survey$name) == text_recod)[1]
    child_choices <- choices[0, , drop = FALSE]
    if (!is.na(child_idx)) {
      child_list <- .pulso_list_name_from_survey_row(survey[child_idx, , drop = FALSE])
      if (nzchar(child_list)) {
        child_choices <- choices[as.character(choices$list_name) == child_list, , drop = FALSE]
      }
    }

    parent_codes <- as.character(parent_choices$name %||% character(0))
    parent_labels <- as.character(parent_choices[[lab_col_c]] %||% rep("", nrow(parent_choices)))
    names(parent_labels) <- parent_codes
    parent_label_keys <- .pulso_norm_label(parent_labels)
    names(parent_label_keys) <- parent_codes
    code_map <- character(0)
    used_codes <- unique(c(parent_codes, as.character(existing_recod$name %||% character(0))))

    # Etiquetas de la lista `_recod` que ya existe en el XLSForm, o sea lo que
    # dejó la ronda anterior de esta misma reparación. Sin este mapa, una
    # categoría nueva que ya fue escrita antes se lee como colisión contra su
    # PROPIO código y se renumera: en ACNUR V3, "Entidad pública / trámite
    # migratorio" tenía el 6, encontraba el 6 en `used_codes` (puesto por ella
    # misma) y saltaba al siguiente libre tras el 96, o sea el 97. Cada apertura
    # del proyecto la empujaba un código más lejos.
    existing_recod_codes <- as.character(existing_recod$name %||% character(0))
    existing_label_keys <- if (length(existing_recod_codes)) {
      stats::setNames(
        .pulso_norm_label(as.character(
          existing_recod[[lab_col_c]] %||% rep("", nrow(existing_recod))
        )),
        existing_recod_codes
      )
    } else {
      stats::setNames(character(0), character(0))
    }

    recod_rows <- parent_choices
    if (nrow(recod_rows)) recod_rows$list_name <- recod_list

    add_source_rows <- function(src) {
      if (is.null(src) || !nrow(src)) return()
      for (i in seq_len(nrow(src))) {
        raw_code <- as.character(src$name[[i]] %||% "")
        if (!nzchar(raw_code) || raw_code %in% names(code_map)) next
        # Una opción sin rótulo se queda sin rótulo. Antes tomaba su propio
        # código ("105"), que no coincidía con el rótulo vacío que ya tenía en
        # la lista `_recod`, chocaba contra sí misma y se renumeraba en cada
        # apertura (105, 113, 121...). Tampoco se empareja por rótulo: un vacío
        # no es la misma categoría que otro vacío.
        raw_label <- as.character(src[[lab_col_c]][[i]] %||% "")
        if (is.na(raw_label)) raw_label <- ""
        raw_key <- .pulso_norm_label(raw_label)

        same_label_code <- if (nzchar(raw_key)) {
          names(parent_label_keys)[parent_label_keys == raw_key][1]
        } else NA_character_
        if (!is.na(same_label_code) && nzchar(same_label_code)) {
          target_code <- same_label_code
          needs_row <- FALSE
        } else if (raw_code %in% parent_codes) {
          parent_label <- as.character(parent_labels[[raw_code]] %||% "")
          if (identical(.pulso_norm_label(parent_label), raw_key)) {
            target_code <- raw_code
            needs_row <- FALSE
          } else {
            target_code <- .pulso_next_free_code(used_codes)
            needs_row <- TRUE
          }
        } else if (identical(unname(existing_label_keys[raw_code] %||% NA_character_), raw_key)) {
          # El código ya está en la lista `_recod` CON ESTA MISMA etiqueta: es
          # esta categoría, escrita por una carga anterior. Conserva su código.
          target_code <- raw_code
          needs_row <- TRUE
        } else if (raw_code %in% used_codes) {
          target_code <- .pulso_next_free_code(used_codes)
          needs_row <- TRUE
        } else {
          target_code <- raw_code
          needs_row <- TRUE
        }

        code_map <<- c(code_map, stats::setNames(target_code, raw_code))
        used_codes <<- unique(c(used_codes, target_code))
        if (isTRUE(needs_row)) {
          new_choice <- src[i, names(choices), drop = FALSE]
          new_choice$list_name <- recod_list
          new_choice$name <- target_code
          new_choice[[lab_col_c]] <- if (nzchar(raw_label)) raw_label else NA_character_
          recod_rows <<- rbind(recod_rows, new_choice)
          parent_label_keys <<- c(parent_label_keys, stats::setNames(raw_key, target_code))
        }
      }
    }

    add_source_rows(child_choices)
    group_choices <- choices[0, , drop = FALSE]
    groups <- rep$groups %||% list()
    if (length(groups)) {
      for (g in groups) {
        code <- as.character(g$codigo %||% "")
        if (!nzchar(code)) next
        label <- as.character(g$etiqueta %||% "")
        if (is.na(label) || !nzchar(trimws(label))) label <- code
        if (identical(as.character(g$origen %||% ""), "existente")) {
          code_map <- c(code_map, stats::setNames(code, code))
          next
        }
        row <- choices[0, , drop = FALSE]
        if (!nrow(row)) {
          row <- as.data.frame(
            as.list(stats::setNames(rep(NA_character_, length(names(choices))), names(choices))),
            stringsAsFactors = FALSE,
            check.names = FALSE
          )
        } else {
          row <- row[1, , drop = FALSE]
        }
        row$list_name <- recod_list
        row$name <- code
        row[[lab_col_c]] <- label
        group_choices <- rbind(group_choices, row[, names(group_choices), drop = FALSE])
      }
      add_source_rows(group_choices)
    }
    if (nrow(existing_recod)) {
      extra_existing <- existing_recod[!as.character(existing_recod$name) %in% parent_codes, , drop = FALSE]
      add_source_rows(extra_existing)
    }

    recod_names <- as.character(recod_rows$name %||% character(0))
    if (length(recod_names)) recod_rows <- recod_rows[!duplicated(recod_names), , drop = FALSE]

    # El catálogo se arma copiando la lista padre y anexando las categorías
    # nuevas al final, o sea DESPUÉS del "Otros" y del "Ninguno". Se aplica la
    # regla de la casa —los códigos en [80,100) cierran la lista— igual que en
    # `.add_recoded_q()`: sin esto, `HowInfo_recod` quedaba 1,2,3,4,5,96,6 y el
    # libro de códigos mostraba "Entidad pública / trámite migratorio" detrás de
    # "Otro (especificar)".
    # Antes de eso, el mismo orden por código que `.codificacion_orden_catalogo()`: con
    # códigos numéricos, "Otro" (77) quedaba en medio (1, 2, 3, 77, 4, 5, 6 en Ser Adolescente).
    if (nrow(recod_rows) > 1L && exists(".orden_especiales_al_final", mode = "function")) {
      codigos_r <- as.character(recod_rows$name)
      orden <- .orden_especiales_al_final(codigos_r[.codificacion_orden_catalogo(codigos_r)])
      recod_rows <- recod_rows[match(orden, as.character(recod_rows$name)), , drop = FALSE]
    }

    recod_idx <- which(as.character(survey$name) == parent_recod)[1]
    if (is.na(recod_idx)) {
      new_row <- parent_row
      new_row$name <- parent_recod
      new_row$type <- paste(type_base, recod_list)
      if ("list_name" %in% names(new_row)) new_row$list_name <- recod_list
      # La etiqueta de una `_recod` es la MISMA de su pregunta madre: es la
      # misma pregunta, con las abiertas ya categorizadas. Este reparador le
      # anexaba " recodificada" y ese sufijo viajaba al titulo de la lamina del
      # PPT ("¿En que sector trabajaba antes del programa? recodificada"), que
      # es texto de entregable y va al cliente. Las 12 `_recod` que crea la
      # codificacion normal (`.add_recoded_q()`) copian la etiqueta tal cual;
      # solo las que reconstruia este reparador salian marcadas.
      new_row[[lab_col_s]] <- as.character(new_row[[lab_col_s]][[1]] %||% parent)
      before <- survey[seq_len(parent_idx), , drop = FALSE]
      after <- if (parent_idx < nrow(survey)) survey[(parent_idx + 1L):nrow(survey), , drop = FALSE] else survey[0, , drop = FALSE]
      survey <- rbind(before, new_row[, names(survey), drop = FALSE], after)
      changed <- TRUE
    } else {
      old_type <- as.character(survey$type[[recod_idx]] %||% "")
      new_type <- paste(type_base, recod_list)
      if (!identical(old_type, new_type)) {
        survey$type[[recod_idx]] <- new_type
        changed <- TRUE
      }
      if ("list_name" %in% names(survey) &&
          !identical(as.character(survey$list_name[[recod_idx]] %||% ""), recod_list)) {
        survey$list_name[[recod_idx]] <- recod_list
        changed <- TRUE
      }
      # Limpiar la huella que dejaban las versiones anteriores de este mismo
      # reparador. Solo se toca cuando la etiqueta es EXACTAMENTE la de la madre
      # mas " recodificada": esa forma no la escribe un analista, la escribia el
      # codigo. Sin esto, un `.pulso` guardado antes del arreglo sigue llevando
      # el sufijo al titulo de la lamina cada vez que se reabre.
      etiqueta_madre <- as.character(parent_row[[lab_col_s]][[1]] %||% parent)
      etiqueta_recod <- as.character(survey[[lab_col_s]][[recod_idx]] %||% "")
      if (nzchar(etiqueta_madre) &&
          identical(trimws(etiqueta_recod), trimws(paste(etiqueta_madre, "recodificada")))) {
        survey[[lab_col_s]][[recod_idx]] <- etiqueta_madre
        changed <- TRUE
      }
    }

    old_recod <- choices[as.character(choices$list_name) == recod_list, , drop = FALSE]
    comparable <- function(df) {
      if (is.null(df) || !nrow(df)) return(data.frame())
      as.data.frame(df[, intersect(c("list_name", "name", lab_col_c), names(df)), drop = FALSE],
                    stringsAsFactors = FALSE, check.names = FALSE)
    }
    if (!identical(comparable(old_recod), comparable(recod_rows))) {
      choices <- choices[as.character(choices$list_name) != recod_list, , drop = FALSE]
      choices <- rbind(choices, recod_rows[, names(choices), drop = FALSE])
      changed <- TRUE
    }

    rep$code_map <- code_map
    out_repairs[[length(out_repairs) + 1L]] <- rep
  }

  orphans <- .pulso_recod_drop_orphan_lists(survey, choices, displaced_lists)
  if (isTRUE(orphans$changed)) {
    choices <- orphans$choices
    changed <- TRUE
  }
  if (changed) .pulso_write_xlsform_frames(path, survey, choices, settings)
  list(changed = isTRUE(changed), repairs = out_repairs)
}

.pulso_parent_recod_repairs <- function(s, base_name) {
  codif_state <- s$codif_por_base[[base_name]] %||% list()
  draft <- (codif_state$familias_draft %||% list())$rows %||% list()
  groups_map <- codif_state$grupos_recod %||% list()
  if (!length(draft)) return(list())
  # `<parent>_recod` que produce una agrupación de categorías (ítem 1f) no es
  # del modo padre: repararla con el catálogo original la pisaría al abrir.
  agrupacion_targets <- .codif_agrupar_targets_base(codif_state)
  out <- list()
  for (row in draft) {
    tipo <- tolower(trimws(as.character(row$tipo %||% "")))
    modo_so <- tolower(trimws(as.character(row$modo_so %||% "")))
    if (!identical(tipo, "select_one") || !identical(modo_so, "padre")) next
    parent <- as.character(row$parent_col %||% "")
    if (!nzchar(parent)) parent <- as.character(row$parent %||% "")
    text_col <- as.character(row$text_col %||% "")
    if (!nzchar(parent)) next
    if (paste0(parent, "_recod") %in% agrupacion_targets) next
    groups <- groups_map[[parent]] %||%
      groups_map[[as.character(row$parent %||% "")]] %||%
      groups_map[[text_col]] %||%
      list()
    out[[length(out) + 1L]] <- list(parent = parent, text_col = text_col, groups = groups)
  }
  out
}

.pulso_repair_parent_recod_columns <- function(sid) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s) || is.null(s$estudio) || !length(s$estudio$bases)) return(invisible(FALSE))
  changed <- FALSE

  for (base_name in names(s$estudio$bases)) {
    repairs <- .pulso_parent_recod_repairs(s, base_name)
    if (!length(repairs)) next
    base <- s$estudio$bases[[base_name]]
    data_meta <- s$files[[as.character(base$data_file_id %||% "")]]
    xls_meta <- s$files[[as.character(base$xlsform_file_id %||% "")]]
    if (is.null(data_meta) || is.null(data_meta$path) || !file.exists(data_meta$path)) next
    if (!tolower(tools::file_ext(data_meta$path)) %in% c("xlsx", "xls")) next
    # Memo de firma (project_pulso_recod_reparacion.R): si XLSForm, data y pedido
    # no cambiaron desde la última pasada que no tuvo nada que reparar, no se
    # vuelve a leer ningún archivo.
    xls_path <- if (!is.null(xls_meta)) as.character(xls_meta$path %||% "") else ""
    firma <- .pulso_recod_repair_signature(data_meta$path, xls_path, repairs)
    if (.pulso_recod_memo_hit(sid, base_name, firma)) next
    base_changed <- FALSE

    if (!is.null(xls_meta) && !is.null(xls_meta$path) && file.exists(xls_meta$path)) {
      xls_fixed <- .pulso_repair_parent_recod_xlsform(xls_meta$path, repairs)
      repairs <- xls_fixed$repairs %||% repairs
      if (isTRUE(xls_fixed$changed)) {
        changed <- TRUE
        base_changed <- TRUE
      }
    }

    sheets <- tryCatch(readxl::excel_sheets(data_meta$path), error = function(e) character(0))
    if (!length(sheets)) next
    sheets_data <- stats::setNames(lapply(sheets, function(sheet) {
      as.data.frame(.read_excel_data(data_meta$path, sheet = sheet), stringsAsFactors = FALSE, check.names = FALSE)
    }), sheets)

    data_changed <- FALSE
    for (sheet in names(sheets_data)) {
      df <- sheets_data[[sheet]]
      for (rep in repairs) {
        fixed <- .pulso_repair_parent_recod_df(df, rep$parent, rep$text_col, rep$code_map, rep$groups)
        df <- fixed$data
        data_changed <- isTRUE(data_changed || fixed$changed)
      }
      sheets_data[[sheet]] <- df
    }
    # Salvaguarda (project_pulso_recod_salvaguarda.R): si escribir perderia valores fuera de las
    # `<parent>_recod` que el reparador reconstruye, no se toca la data ni se memoiza (se reintenta y avisa).
    bloqueada <- isTRUE(data_changed) && !.pulso_recod_escritura_segura(
      data_meta$path, sheets_data, excluir = .pulso_recod_columnas_destino(repairs))
    if (bloqueada) data_changed <- FALSE
    if (isTRUE(data_changed) && .pulso_write_xlsx_sheets(data_meta$path, sheets_data)) {
      changed <- TRUE
    }

    if (!isTRUE(base_changed) && !isTRUE(data_changed) && !bloqueada) {
      .pulso_recod_memo_set(sid, base_name, firma)
    }
    if (isTRUE(data_changed)) {
      if (!is.null(s$rp_data_sources[[base_name]])) s$rp_data_sources[[base_name]] <- NULL
      if (!is.null(s$analitica_rp_data_sources[[base_name]])) s$analitica_rp_data_sources[[base_name]] <- NULL
    }
  }

  if (changed) {
    # Acá el borrado de nombres era el más caro de los dos: la sesión se
    # reescribe al store (`.session_env[[sid]] <- s`), así que TODA lectura
    # posterior de `s$rp_data` en la app —no solo la de esta función— caía por
    # partial matching en `rp_data_sources`, que arriba se vació por base pero
    # conserva el nombre. `.session_state_clear` mantiene los nombres en NULL.
    s <- .session_state_clear(s, c(
      "rp_data", "rp_inst", "analitica_rp_data", "analitica_rp_inst",
      "data_xlsform_compatibility"
    ))
    s$analitica_rp_data_sources <- list()
    s$analitica_rp_inst_sources <- list()
    s$analitica_prep_ok <- FALSE
    s$analitica_multibase_available <- FALSE
    .session_env[[sid]] <- s
  }
  invisible(isTRUE(changed))
}

.pulso_data_columns <- function(meta) {
  if (is.null(meta) || is.null(meta$path) || !file.exists(meta$path)) return(character(0))
  ext <- tolower(as.character(meta$ext %||% tools::file_ext(meta$path)))
  out <- tryCatch({
    if (ext %in% c("xlsx", "xls")) {
      names(readxl::read_excel(meta$path, n_max = 0))
    } else if (identical(ext, "csv")) {
      names(utils::read.csv(meta$path, nrows = 0, check.names = FALSE))
    } else if (identical(ext, "sav")) {
      names(haven::read_sav(meta$path))
    } else {
      character(0)
    }
  }, error = function(e) character(0))
  as.character(out)
}

.pulso_template_choices <- function(s, base_name) {
  fid <- as.character(
    (s$codif_por_base[[base_name]] %||% list())$plantilla_codigos_file_id %||% ""
  )
  meta <- if (nzchar(fid)) s$files[[fid]] else NULL
  if (is.null(meta) || is.null(meta$path) || !file.exists(meta$path)) return(NULL)
  sheets <- tryCatch(readxl::excel_sheets(meta$path), error = function(e) character(0))
  if (!"CHOICES" %in% sheets) return(NULL)
  tryCatch(readxl::read_excel(meta$path, sheet = "CHOICES"), error = function(e) NULL)
}

.pulso_safe_list_name <- function(x) {
  out <- tolower(gsub("[^A-Za-z0-9]+", "_", as.character(x)))
  out <- gsub("^_+|_+$", "", out)
  if (!nzchar(out)) out <- "lista"
  paste0(out, "_list")
}

.pulso_origin_relevant <- function(key_name, key_value) {
  sprintf("${%s} = '%s'", key_name, gsub("'", "\\\\'", as.character(key_value)))
}

.pulso_and_relevant <- function(existing, condition) {
  existing <- trimws(as.character(existing %||% ""))
  existing[is.na(existing)] <- ""
  if (!nzchar(condition)) return(existing)
  if (!nzchar(existing)) return(condition)
  paste0("(", existing, ") and (", condition, ")")
}

.pulso_repair_multibase_variant_xlsforms <- function(sid) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s) || is.null(s$estudio) || !length(s$estudio$bases)) return(invisible(FALSE))
  changed <- FALSE

  for (base_name in names(s$estudio$bases)) {
    base <- s$estudio$bases[[base_name]]
    multi <- base$multi_integrated %||% list()
    variant_map <- multi$variant_map %||% list()
    if (!length(variant_map)) next

    xls_meta <- s$files[[as.character(base$xlsform_file_id %||% "")]]
    data_meta <- s$files[[as.character(base$data_file_id %||% "")]]
    if (is.null(xls_meta) || is.null(data_meta) ||
        is.null(xls_meta$path) || !file.exists(xls_meta$path)) next

    data_cols <- .pulso_data_columns(data_meta)
    if (!length(data_cols)) next

    sheets <- tryCatch(readxl::excel_sheets(xls_meta$path), error = function(e) character(0))
    if (!all(c("survey", "choices") %in% sheets)) next
    survey <- tryCatch(readxl::read_excel(xls_meta$path, sheet = "survey"), error = function(e) NULL)
    choices <- tryCatch(readxl::read_excel(xls_meta$path, sheet = "choices"), error = function(e) NULL)
    settings <- if ("settings" %in% sheets) {
      tryCatch(readxl::read_excel(xls_meta$path, sheet = "settings"), error = function(e) NULL)
    } else NULL
    if (is.null(survey) || is.null(choices) || !"name" %in% names(survey)) next

    template_choices <- .pulso_template_choices(s, base_name)
    lab_col_s <- .pulso_xlsform_label_col(survey)
    lab_col_c <- .pulso_xlsform_label_col(choices)
    if (is.na(lab_col_s)) {
      survey$label <- NA_character_
      lab_col_s <- "label"
    }
    if (is.na(lab_col_c)) {
      choices$label <- NA_character_
      lab_col_c <- "label"
    }

    key_name <- as.character(multi$origin_key_name %||% "origen")
    origins <- unique(vapply(variant_map, function(v) as.character(v$origin_key %||% ""), character(1)))
    origins <- origins[nzchar(origins)]
    if (nzchar(key_name) && key_name %in% as.character(survey$name)) {
      key_list <- .pulso_safe_list_name(key_name)
      key_idx <- which(as.character(survey$name) == key_name)[1]
      survey$type[key_idx] <- paste("select_one", key_list)
      if (length(origins)) {
        old_key_rows <- if ("list_name" %in% names(choices)) as.character(choices$list_name) == key_list else rep(FALSE, nrow(choices))
        choices <- choices[!old_key_rows, , drop = FALSE]
        add_key <- choices[0, , drop = FALSE]
        for (key in origins) {
          row <- add_key[1, , drop = FALSE]
          if (!nrow(row)) row <- as.data.frame(as.list(stats::setNames(rep(NA_character_, length(names(choices))), names(choices))), stringsAsFactors = FALSE)
          row$list_name <- key_list
          row$name <- key
          row[[lab_col_c]] <- key
          add_key <- rbind(add_key, row)
        }
        choices <- rbind(choices, add_key)
      }
    }

    source_vars <- unique(vapply(variant_map, function(v) as.character(v$from %||% ""), character(1)))
    source_vars <- source_vars[nzchar(source_vars)]
    source_to_variants <- lapply(source_vars, function(src) {
      Filter(function(v) identical(as.character(v$from %||% ""), src), variant_map)
    })
    names(source_to_variants) <- source_vars

    survey_names <- as.character(survey$name)
    repaired_sources <- character(0)
    added_rows <- survey[0, , drop = FALSE]
    added_choices <- choices[0, , drop = FALSE]

    for (src in source_vars) {
      vars <- source_to_variants[[src]]
      variant_names <- unique(vapply(vars, function(v) as.character(v$to %||% ""), character(1)))
      variant_names <- variant_names[nzchar(variant_names)]
      if (!length(variant_names) || !any(variant_names %in% data_cols)) next
      if (!src %in% survey_names) next

      source_missing <- !src %in% data_cols
      source_other <- paste0(src, "_other")
      variant_other_names <- paste0(variant_names, "_other")
      if (!source_missing && !any(variant_other_names %in% data_cols)) next

      src_idx <- which(survey_names == src)[1]
      src_row <- survey[src_idx, , drop = FALSE]
      other_idx <- which(survey_names == source_other)[1]
      other_row <- if (!is.na(other_idx)) survey[other_idx, , drop = FALSE] else NULL

      for (v in vars) {
        to <- as.character(v$to %||% "")
        if (!nzchar(to) || !to %in% data_cols || to %in% survey_names) next
        origin_key <- as.character(v$origin_key %||% "")
        condition <- if (nzchar(key_name) && nzchar(origin_key)) .pulso_origin_relevant(key_name, origin_key) else ""

        tpl_rows <- if (!is.null(template_choices) && "parent_col" %in% names(template_choices)) {
          template_choices[as.character(template_choices$parent_col) == to, , drop = FALSE]
        } else NULL
        list_name <- if (!is.null(tpl_rows) && nrow(tpl_rows) && "list_name" %in% names(tpl_rows)) {
          as.character(tpl_rows$list_name[1])
        } else {
          .pulso_safe_list_name(to)
        }

        row <- src_row
        row$name <- to
        row$type <- if (grepl("^select_multiple\\b", as.character(row$type))) {
          paste("select_multiple", list_name)
        } else if (grepl("^select_one\\b", as.character(row$type))) {
          paste("select_one", list_name)
        } else {
          as.character(row$type)
        }
        row$relevant <- .pulso_and_relevant(row$relevant, condition)
        label_val <- if (!is.null(tpl_rows) && nrow(tpl_rows) && "variable_label" %in% names(tpl_rows)) {
          as.character(tpl_rows$variable_label[1])
        } else {
          paste(as.character(src_row[[lab_col_s]][1] %||% src), origin_key, sep = " - ")
        }
        row[[lab_col_s]] <- label_val
        added_rows <- rbind(added_rows, row)

        if (!is.null(tpl_rows) && nrow(tpl_rows) && all(c("code", "label") %in% names(tpl_rows))) {
          old_rows <- if ("list_name" %in% names(choices)) as.character(choices$list_name) == list_name else rep(FALSE, nrow(choices))
          choices <- choices[!old_rows, , drop = FALSE]
          for (i in seq_len(nrow(tpl_rows))) {
            crow <- choices[0, , drop = FALSE]
            if (!nrow(crow)) {
              crow <- as.data.frame(as.list(stats::setNames(rep(NA_character_, length(names(choices))), names(choices))), stringsAsFactors = FALSE)
            } else {
              crow <- crow[1, , drop = FALSE]
            }
            crow$list_name <- list_name
            crow$name <- as.character(tpl_rows$code[i])
            crow[[lab_col_c]] <- as.character(tpl_rows$label[i])
            added_choices <- rbind(added_choices, crow)
          }
        }

        to_other <- paste0(to, "_other")
        if (!is.null(other_row) && to_other %in% data_cols && !to_other %in% survey_names) {
          orow <- other_row
          orow$name <- to_other
          orow$relevant <- gsub(sprintf("\\$\\{%s\\}", src), sprintf("${%s}", to), as.character(orow$relevant %||% ""))
          orow$relevant <- .pulso_and_relevant(orow$relevant, condition)
          added_rows <- rbind(added_rows, orow)
        }
      }
      repaired_sources <- c(repaired_sources, src, source_other)
    }

    if (!nrow(added_rows)) next
    drop_names <- unique(repaired_sources[nzchar(repaired_sources)])
    survey <- survey[!as.character(survey$name) %in% drop_names, , drop = FALSE]
    insert_at <- min(match(source_vars[source_vars %in% survey_names], survey_names), na.rm = TRUE)
    if (!is.finite(insert_at)) insert_at <- nrow(survey) + 1L
    before <- survey[seq_len(max(0, min(insert_at - 1L, nrow(survey)))), , drop = FALSE]
    after <- if (insert_at <= nrow(survey)) survey[insert_at:nrow(survey), , drop = FALSE] else survey[0, , drop = FALSE]
    survey <- rbind(before, added_rows[, names(survey), drop = FALSE], after)
    if (nrow(added_choices)) choices <- rbind(choices, added_choices[, names(choices), drop = FALSE])

    if (.pulso_write_xlsform_frames(xls_meta$path, survey, choices, settings)) {
      inst_new <- tryCatch(reporte_instrumento(path = xls_meta$path), error = function(e) NULL)
      if (!is.null(inst_new)) {
        s$rp_inst <- inst_new
        if (is.null(s$rp_inst_sources)) s$rp_inst_sources <- list()
        s$rp_inst_sources[[base_name]] <- inst_new
        if (!is.null(s$analitica_rp_inst)) {
          s$analitica_rp_inst <- inst_new
        }
        if (!is.null(s$analitica_rp_inst_sources[[base_name]])) {
          s$analitica_rp_inst_sources[[base_name]] <- inst_new
        }
      }
      # El instrumento reparado cambia el contrato data/XLSForm; cualquier
      # compatibilidad cacheada contra el XLSForm viejo queda inválida.
      if (!is.null(s$rp_data)) {
        attr(s$rp_data, "xlsform_compatibility") <- NULL
      }
      if (!is.null(s$rp_data_sources[[base_name]])) {
        attr(s$rp_data_sources[[base_name]], "xlsform_compatibility") <- NULL
      }
      if (!is.null(s$analitica_rp_data)) {
        attr(s$analitica_rp_data, "xlsform_compatibility") <- NULL
      }
      if (!is.null(s$analitica_rp_data_sources[[base_name]])) {
        attr(s$analitica_rp_data_sources[[base_name]], "xlsform_compatibility") <- NULL
      }
      s$data_xlsform_compatibility <- NULL
      if (!is.null(s$estudio$bases[[base_name]])) {
        s$estudio$bases[[base_name]]$compatibilidad <- NULL
      }
      s$analitica_prep_ok <- FALSE
      changed <- TRUE
    }
  }

  if (changed) {
    .session_env[[sid]] <- s
  }
  invisible(changed)
}

# Re-normaliza la data restaurada de un .pulso viejo. Los .pulso guardados
# antes de v0.14 cachean `rp_data` (single-base) y `rp_data_sources[[base]]`
# (multi-base) sin pasar por `normalize_data_for_xlsform` — entonces sus
# select_multiple siguen como dummies sueltas (`q0007_0001..0007`), las
# preguntas SM aparecen como `q0001` en vez de `p1`, y el evaluador reporta
# decenas de "no aplicable" + falsos positivos.
#
.pulso_reponer_marco_aulas <- function(sid, s) {
  cfg <- s$monitoreo_config
  au <- if (is.list(cfg)) cfg[["aulas_universitarias"]] else NULL
  if (!is.list(au)) return(invisible(FALSE))
  au2 <- .monitoreo_aulas_reponer_marco_de_calc(au, s[["calc_muestra_aulas_frame"]],
                                                s[["calc_muestra_aulas_selection"]])
  if (!length(attr(au2, "repuesto"))) return(invisible(FALSE))
  message("[pulso] marco de aulas repuesto al abrir: ", paste(attr(au2, "repuesto"), collapse = ", "))
  attr(au2, "repuesto") <- NULL
  cfg[["aulas_universitarias"]] <- au2
  session_set(sid, "monitoreo_config", cfg)
  invisible(TRUE)
}

# Detección barata: `attr(rp_data, "xlsform_normalized")` es NULL. Si es así,
# corremos el normalizador y reescribimos el cache en sesión. También
# invalidamos `evaluacion` para forzar re-auditoría (los flags están escritos
# contra los nombres viejos).
.pulso_renormalize_after_load <- function(sid) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) return(invisible(NULL))
  # Un proyecto guardado con el marco de aulas recortado lo recupera al abrir
  # desde el marco y la selección que viajan en él
  # (monitoreo_aulas_restaurar_marco.R).
  .pulso_reponer_marco_aulas(sid, s)
  s <- session_get(sid, required = FALSE)
  inst <- s$rp_inst %||% s$instrumento
  changed <- FALSE
  validation_inputs_changed <- FALSE

  renorm_one <- function(data, instrumento) {
    if (is.null(data) || is.null(instrumento)) return(NULL)
    compat_prev <- attr(data, "xlsform_compatibility", exact = TRUE)
    already_normalized <- !is.null(attr(data, "xlsform_normalized"))
    # El rebuild de este mismo load coloca el sello después de normalizar el
    # archivo canónico y antes de expandirlo para reportes. Validar otra vez la
    # forma expandida contra el XLSForm produce falsos `missing_columns` (la
    # madre de un select_multiple ya fue sustituida por dummies) y no mide un
    # cambio real del input. El sello es, por tanto, el guard idempotente.
    if (already_normalized) return(NULL)
    out <- tryCatch(
      normalize_data_for_xlsform(data, instrumento),
      error = function(e) NULL
    )
    if (is.null(out)) return(NULL)
    compat <- tryCatch(
      validate_data_xlsform_compatibility(out, instrumento),
      error = function(e) NULL
    )
    if (!is.null(compat)) {
      attr(out, "xlsform_compatibility") <- compat
      if (!isTRUE(compat$ok)) {
        message("[pulso] data/XLSForm incompatibles tras normalizar .pulso: ", compat$message)
      }
    }
    if (already_normalized && !is.null(compat_prev) && !is.null(compat)) {
      same_ok <- identical(isTRUE(compat_prev$ok), isTRUE(compat$ok))
      same_missing <- setequal(
        as.character(compat_prev$missing_columns %||% compat_prev$missing_variables %||% character(0)),
        as.character(compat$missing_columns %||% compat$missing_variables %||% character(0))
      )
      if (isTRUE(same_ok) && isTRUE(same_missing)) return(NULL)
    }
    if (!already_normalized && is.null(attr(out, "xlsform_normalized")) && is.null(compat)) {
      return(NULL)
    }
    out
  }

  normalize_pair <- function(data, instrumento) {
    if (is.null(data) || is.null(instrumento)) return(NULL)
    out_data <- renorm_one(data, instrumento)
    # `NULL` significa que el cache ya es canónico y su compatibilidad no
    # cambió. No vuelvas a aplicar el contexto de reporte: además de ser
    # redundante, algunos instrumentos producen diferencias de atributos que
    # marcaban `changed = TRUE` y borraban auditorías/releases válidas al
    # reabrir el mismo `.pulso`.
    if (is.null(out_data)) return(NULL)
    out_inst <- instrumento
    if (exists(".bases_normalize_report_context", mode = "function")) {
      ctx <- tryCatch(
        .bases_normalize_report_context(out_data, out_inst),
        error = function(e) NULL
      )
      if (!is.null(ctx)) {
        out_data <- ctx$data
        out_inst <- ctx$inst
      }
    }
    if (identical(out_data, data) && identical(out_inst, instrumento)) return(NULL)
    list(data = out_data, inst = out_inst)
  }

  if (!is.null(s$rp_data) && !is.null(inst)) {
    new_rp <- normalize_pair(s$rp_data, inst)
    if (!is.null(new_rp)) {
      s$rp_data <- new_rp$data
      s$rp_inst <- new_rp$inst
      inst <- new_rp$inst
      s$data_xlsform_compatibility <- attr(new_rp$data, "xlsform_compatibility", exact = TRUE)
      changed <- TRUE
      validation_inputs_changed <- TRUE
    }
  }

  # Multi-base: cada base del estudio tiene su propio rp_data + rp_inst.
  if (length(s$rp_data_sources) && length(s$estudio$bases)) {
    for (b in names(s$rp_data_sources)) {
      base_inst <- s$rp_inst_sources[[b]] %||% inst
      if (is.null(base_inst)) next
      old_b <- s$rp_data_sources[[b]]
      new_b <- normalize_pair(old_b, base_inst)
      if (!is.null(new_b)) {
        was_primary <- identical(s$rp_data, old_b) || identical(s$rp_inst, base_inst)
        s$rp_data_sources[[b]] <- new_b$data
        s$rp_inst_sources[[b]] <- new_b$inst
        if (isTRUE(was_primary)) {
          s$rp_data <- new_b$data
          s$rp_inst <- new_b$inst
        }
        if (!is.null(s$estudio$bases[[b]])) {
          s$estudio$bases[[b]]$compatibilidad <- attr(new_b$data, "xlsform_compatibility", exact = TRUE)
        }
        changed <- TRUE
        validation_inputs_changed <- TRUE
      }
    }
  }

  if (!is.null(s$analitica_rp_data) && !is.null(s$analitica_rp_inst)) {
    new_an <- normalize_pair(s$analitica_rp_data, s$analitica_rp_inst)
    if (!is.null(new_an)) {
      s$analitica_rp_data <- new_an$data
      s$analitica_rp_inst <- new_an$inst
      changed <- TRUE
    }
  }

  if (length(s$analitica_rp_data_sources) && length(s$analitica_rp_inst_sources)) {
    for (b in intersect(names(s$analitica_rp_data_sources), names(s$analitica_rp_inst_sources))) {
      new_b <- normalize_pair(s$analitica_rp_data_sources[[b]], s$analitica_rp_inst_sources[[b]])
      if (!is.null(new_b)) {
        s$analitica_rp_data_sources[[b]] <- new_b$data
        s$analitica_rp_inst_sources[[b]] <- new_b$inst
        changed <- TRUE
      }
    }
  }

  if (!changed) return(invisible(NULL))

  # Solo un cambio en las fuentes que consume Validación invalida su
  # auditoría. Renormalizar caches de Analítica o Dashboard no cambia aquello
  # que Validación revisó y no debe volver stale releases independientes.
  if (isTRUE(validation_inputs_changed)) {
    s$evaluacion <- NULL
    if (length(s$estudio$bases)) {
      for (b in names(s$estudio$bases)) {
        if (!is.null(s$estudio$bases[[b]]$validacion)) {
          s$estudio$bases[[b]]$validacion$evaluacion <- NULL
        }
      }
    }
  }

  .session_env[[sid]] <- s
  invisible(NULL)
}

# Cálculo de muestra puede declarar bases institucionales antes de construir
# el marco. Esas bases son inputs canónicos aunque no pertenezcan a
# s$estudio$bases, así que deben viajar dentro del .pulso.
.pulso_collect_calc_muestra_fids <- function(s) {
  out <- character(0)
  add_fid <- function(value) {
    value <- as.character(value %||% "")
    value <- value[!is.na(value) & nzchar(value)]
    if (length(value)) out <<- c(out, value)
  }
  # El histórico VIAJA con el proyecto (Gonzalo, 2026-08-21: «además el
  # histórico debe viajar con el .pulso»). Antes su file_id se saltaba acá a
  # propósito y por eso el archivo nunca entraba al zip: quien recibía el
  # proyecto tenía los agregados pero no podía re-derivar nada, y para empezar
  # uno nuevo debía conseguir el archivo por su cuenta — de los ocho candidatos
  # del estudio real sólo uno pasa el validador.
  # Se revisó el motivo por el que se excluía («es la base de OTRO estudio») y
  # no aplica a lo que el motor acepta: la referencia válida es un agregado por
  # AULA —1.012 filas, 29 columnas, 130 KB en el estudio real—, sin una sola
  # fila por estudiante. Es la misma clase de dato que los agregados que ya
  # viajaban en el estado.
  collect_binding <- function(binding) {
    if (is.null(binding)) return(invisible(NULL))
    if (is.data.frame(binding)) {
      if ("file_id" %in% names(binding)) {
        for (value in binding$file_id) add_fid(value)
      }
      if ("fileId" %in% names(binding)) {
        for (value in binding$fileId) add_fid(value)
      }
      return(invisible(NULL))
    }
    if (!is.list(binding)) return(invisible(NULL))
    add_fid(binding$file_id %||% binding$fileId)
    invisible(NULL)
  }

  # ADR 0146: el libro de cada estudio anterior viaja con el proyecto, igual
  # que el de la referencia.
  for (estudio in (s$calc_muestra_estudios_anteriores %||% list())$estudios %||% list()) {
    if (is.list(estudio)) add_fid((estudio$archivo %||% list())$file_id)
  }

  # El archivo de marco que Muestra general declara por componente (ADR 0090)
  # es input: sin él no se puede repetir el sorteo.
  for (marco in (s$calc_muestra_general %||% list())$marcos %||% list()) {
    if (is.list(marco)) add_fid(marco$file_id)
  }

  estudio <- s$calc_muestra_estudio %||% NULL
  workspace <- if (is.list(estudio)) estudio$workspace %||% NULL else NULL
  bindings <- if (is.list(workspace)) workspace$source_bindings %||% list() else list()
  if (is.data.frame(bindings)) {
    collect_binding(bindings)
  } else if (length(bindings)) {
    for (binding in bindings) collect_binding(binding)
  }

  unique(out)
}

# Recolecta los file_ids que son INPUTS del proyecto — los que el state
# referencia explícitamente desde sus campos canónicos. Excluye outputs
# generados por el pipeline (codebooks, reportes, planes exportados,
# data_adaptada, etc.) que vivirán como archivos independientes al lado
# del .pulso. Devuelve un vector de file_ids únicos.
.pulso_collect_input_fids <- function(s) {
  out <- character(0)

  # Multi-base: cada base referencia su xlsform y su data.
  if (!is.null(s$estudio) && length(s$estudio$bases) > 0L) {
    for (b in s$estudio$bases) {
      if (!is.null(b$xlsform_file_id) && nzchar(b$xlsform_file_id)) {
        out <- c(out, b$xlsform_file_id)
      }
      if (!is.null(b$data_file_id) && nzchar(b$data_file_id)) {
        out <- c(out, b$data_file_id)
      }
      if (!is.null(b$original_xlsform_file_id) && nzchar(b$original_xlsform_file_id)) {
        out <- c(out, b$original_xlsform_file_id)
      }
      if (!is.null(b$original_data_file_id) && nzchar(b$original_data_file_id)) {
        out <- c(out, b$original_data_file_id)
      }
      universe_filter <- b$universe_filter %||% list()
      for (fid in c(universe_filter$source_data_file_id,
                    universe_filter$effective_data_file_id)) {
        fid <- as.character(fid %||% "")
        if (length(fid) && nzchar(fid[1])) out <- c(out, fid[1])
      }
      # ADR 0145: la base recibida y la base limpia de la limpieza. Sin ellas,
      # al reabrir no se puede revertir la promoción ni rehacer el script de
      # limpieza, y tras codificar ninguna de las dos es la data vigente.
      limpieza <- b$limpieza %||% list()
      for (fid in c(limpieza$source_data_file_id,
                    limpieza$effective_data_file_id)) {
        fid <- as.character(fid %||% "")
        if (length(fid) && nzchar(fid[1])) out <- c(out, fid[1])
      }
      if (!is.null(b$surveymonkey_raw_snapshot_file_id) && nzchar(b$surveymonkey_raw_snapshot_file_id)) {
        out <- c(out, b$surveymonkey_raw_snapshot_file_id)
      }
      if (!is.null(b$surveymonkey_effective_data_file_id) && nzchar(b$surveymonkey_effective_data_file_id)) {
        out <- c(out, b$surveymonkey_effective_data_file_id)
      }
      if (!is.null(b$surveymonkey_workbook_file_id) && nzchar(b$surveymonkey_workbook_file_id)) {
        out <- c(out, b$surveymonkey_workbook_file_id)
      }
      if (!is.null(b$surveymonkey_workbook_snapshot_file_id) && nzchar(b$surveymonkey_workbook_snapshot_file_id)) {
        out <- c(out, b$surveymonkey_workbook_snapshot_file_id)
      }
      if (!is.null(b$surveymonkey_sav_bundle_file_id) && nzchar(b$surveymonkey_sav_bundle_file_id)) {
        out <- c(out, b$surveymonkey_sav_bundle_file_id)
      }
      if (!is.null(b$surveymonkey_sav_bundle_snapshot_file_id) && nzchar(b$surveymonkey_sav_bundle_snapshot_file_id)) {
        out <- c(out, b$surveymonkey_sav_bundle_snapshot_file_id)
      }
      multi <- b$multi_integrated %||% list()
      if (!is.null(multi$guide_xlsform_file_id) && nzchar(multi$guide_xlsform_file_id)) {
        out <- c(out, multi$guide_xlsform_file_id)
      }
      for (origin in (multi$origins %||% list())) {
        fid_x <- as.character(origin$xlsform_file_id %||% "")
        fid_d <- as.character(origin$data_file_id %||% "")
        if (nzchar(fid_x)) out <- c(out, fid_x)
        if (nzchar(fid_d)) out <- c(out, fid_d)
      }
    }
  }
  # Editor XLSForm: cada revisión publicada es un input inmutable y su archivo
  # debe sobrevivir aunque todavía no esté enlazado a una base de Procesamiento.
  # El registro viaja en state.rds; aquí preservamos todos los XLSX que refiere.
  if (!is.null(s$instrument_revisions) && length(s$instrument_revisions)) {
    for (revision in unname(s$instrument_revisions)) {
      fid <- as.character(revision$xlsform_file_id %||% "")[1]
      if (nzchar(fid)) out <- c(out, fid)
    }
  }
  # Codificación: el xlsx de familias y la plantilla de códigos editada
  # por el analista son inputs (los outputs como data_adaptada NO).
  if (!is.null(s$codif_por_base) && length(s$codif_por_base) > 0L) {
    for (sub in s$codif_por_base) {
      if (!is.null(sub$familias_file_id) && nzchar(sub$familias_file_id)) {
        out <- c(out, sub$familias_file_id)
      }
      if (!is.null(sub$plantilla_codigos_file_id) &&
          nzchar(sub$plantilla_codigos_file_id)) {
        out <- c(out, sub$plantilla_codigos_file_id)
      }
    }
  }
  # Legacy single-base: data_raw_meta apunta al file_id de data.
  if (!is.null(s$data_raw_meta) && !is.null(s$data_raw_meta$file_id) &&
      nzchar(s$data_raw_meta$file_id)) {
    out <- c(out, s$data_raw_meta$file_id)
  }
  # Dashboard autónomo: su importador guarda su propio par XLSForm+data.
  # Si el proyecto se guarda, estos inputs deben viajar en el .pulso.
  if (!is.null(s$dashboard_source)) {
    if (!is.null(s$dashboard_source$xlsform_file_id) &&
        nzchar(s$dashboard_source$xlsform_file_id)) {
      out <- c(out, s$dashboard_source$xlsform_file_id)
    }
    if (!is.null(s$dashboard_source$data_file_id) &&
        nzchar(s$dashboard_source$data_file_id)) {
      out <- c(out, s$dashboard_source$data_file_id)
    }
  }
  # El editor de Graficos, su draft y la receta consolidada guardan identidades
  # de iconos por file_id. Esos PNG son inputs editables del plan y deben viajar
  # en el ZIP: una lamina `p_slide_objetivo_icono` que referencia un icono
  # ausente NO degrada, mata el export entero ("Icono no encontrado"), y una
  # sola lamina de 67 deja al usuario sin mazo al reabrir el proyecto.
  add_icon_fids <- function(config) {
    iconos <- (config %||% list())$iconos %||% list()
    if (!is.list(iconos)) return()
    for (icono in iconos) {
      if (!is.list(icono)) next
      fid <- as.character((icono %||% list())$file_id %||% "")
      fid <- fid[!is.na(fid) & nzchar(fid)]
      if (length(fid)) out <<- c(out, fid[[1]])
    }
  }
  add_icon_fids(s$graficos_config)
  for (cfg_base in (s$graficos_config_por_base %||% list())) add_icon_fids(cfg_base)
  add_icon_fids((s$graficos_consolidado_draft %||% list())$config)
  add_icon_fids((s$graficos_consolidado %||% list())$config)
  # Logos propios del cliente (A6 R3): inputs del estilo, en los mismos cuatro portadores.
  out <- c(out, .graficos_estilo_cliente_fids(s))
  # Logos del proyecto (careta del afiche, cabecera del correo): el vigente de cada nombre.
  out <- c(out, .cm_brand_logo_fids(s), .cmail_image_fids(s))
  # Imágenes que cita el documento del tablero (logos y pasos), dashboard_tablero_imagenes.R.
  out <- c(out, .tablero_imagen_fids(s))
  out <- c(out, .pulso_collect_calc_muestra_fids(s))
  # Monitoreo territorial: algunos insumos nacen dentro de Monitoreo, pero
  # luego son referencia canónica del proyecto. Si no viajan en el .pulso,
  # al reabrir quedan referencias colgantes aunque la configuración exista.
  if (!is.null(s$monitoreo_config) && is.list(s$monitoreo_config)) {
    add_mon_fid <- function(value) {
      value <- as.character(value %||% "")
      value <- value[nzchar(value)]
      if (length(value)) out <<- c(out, value)
    }
    territorial <- s$monitoreo_config$territorial %||% list()
    roster <- territorial$enumerator_roster %||%
      territorial$encuestadores_pulso %||%
      territorial$encuestadores %||%
      list()
    if (is.list(roster)) {
      add_mon_fid(roster$source_file_id %||% roster$sourceFileId)
    }
    occurrences <- territorial$field_occurrences %||%
      territorial$ocurrencias_campo %||%
      list()
    if (is.list(occurrences)) {
      add_mon_fid(occurrences$xlsform_file_id %||% occurrences$xlsformFileId)
    }
  }
  # Borrador del flujo "integrar instrumentos hermanos". Antes de importar,
  # estos file_id todavía no pertenecen a una base del estudio, pero sí son
  # insumos reales del proyecto y deben viajar con el .pulso.
  if (!is.null(s$multi_integrated_draft) && is.list(s$multi_integrated_draft)) {
    draft <- s$multi_integrated_draft
    add_fid <- function(x) {
      x <- as.character(x %||% "")
      x <- x[nzchar(x)]
      if (length(x)) out <<- c(out, x)
    }
    add_fid(draft$guide_xlsform_file_id)
    guide_options <- draft$guide_options %||% list()
    if (is.data.frame(guide_options)) {
      for (i in seq_len(nrow(guide_options))) {
        add_fid(guide_options$file_id[i] %||% guide_options$fileId[i])
      }
    } else if (length(guide_options)) {
      for (opt in guide_options) {
        add_fid(opt$file_id %||% opt$fileId)
      }
    }
    draft_rows <- draft$rows %||% list()
    if (is.data.frame(draft_rows)) {
      for (i in seq_len(nrow(draft_rows))) {
        add_fid(draft_rows$xlsform_file_id[i] %||% draft_rows$xlsformFileId[i])
        add_fid(draft_rows$data_file_id[i] %||% draft_rows$dataFileId[i])
      }
    } else if (length(draft_rows)) {
      for (row in draft_rows) {
        add_fid(row$xlsform_file_id %||% row$xlsformFileId)
        add_fid(row$data_file_id %||% row$dataFileId)
      }
    }
  }
  # Defensivo: si la sesión tiene un xlsform en s$files pero no está
  # referenciado por ninguna base (ej. el user lo cargó pero no llamó a
  # estudio_init_default_base por algún edge case), igual lo incluimos
  # para que el .pulso sea reabrible. Solo el último xlsform — los
  # anteriores son obsoletos.
  if (!is.null(s$files) && length(s$files) > 0L) {
    xls_fids <- character(0)
    for (fid in names(s$files)) {
      f <- s$files[[fid]]
      if (identical(f$kind, "xlsform")) xls_fids <- c(xls_fids, fid)
    }
    if (length(xls_fids) > 0L) {
      out <- c(out, xls_fids[length(xls_fids)])
    }
  }

  unique(out)
}

.pulso_snapshot_has_content <- function(snapshot) {
  if (is.null(snapshot) || !is.list(snapshot)) return(FALSE)
  data <- snapshot$data %||% NULL
  if (is.data.frame(data) && nrow(data) > 0L) return(TRUE)
  if (length(snapshot$territorial_report_cache %||% list()) > 0L) return(TRUE)
  if (length(snapshot$dashboard %||% list()) > 0L) return(TRUE)
  if (length(snapshot$variables %||% list()) > 0L) return(TRUE)
  FALSE
}

.pulso_calc_muestra_has_content <- function(s) {
  if (is.null(s) || !is.list(s)) return(FALSE)
  estudio <- s$calc_muestra_estudio %||% NULL
  if (is.list(estudio)) {
    macro <- as.character(estudio$macro_familia %||% "")[1]
    if (isTRUE(nzchar(macro)) && !identical(macro, "estudio_propio")) return(TRUE)
    if (length(estudio$componentes %||% list()) > 0L) return(TRUE)
    titulo <- trimws(as.character(estudio$titulo %||% "")[1])
    if (isTRUE(nzchar(titulo)) && !identical(titulo, "Estudio sin título")) return(TRUE)
    workspace <- estudio$workspace %||% NULL
    if (is.list(workspace)) {
      frame_mode <- as.character(workspace$frame_mode %||% "")[1]
      if (isTRUE(nzchar(frame_mode)) && !identical(frame_mode, "sin_definir")) return(TRUE)
      if (length(workspace$source_bindings %||% list()) > 0L) return(TRUE)
      if (length(workspace$variable_mappings %||% list()) > 0L) return(TRUE)
      if (length(workspace$publication_config %||% list()) > 0L) return(TRUE)
    }
  }
  !is.null(s$calc_muestra_aulas_frame) ||
    !is.null(s$calc_muestra_aulas_selection) ||
    !is.null(s$calc_muestra_aulas_method_comparison) ||
    !is.null(s$calc_muestra_aulas_replacement_simulation)
}

.pulso_state_has_project_content <- function(s) {
  if (is.null(s) || !is.list(s)) return(FALSE)
  files <- s$files %||% list()
  bases <- (s$estudio %||% list())$bases %||% list()
  length(files) > 0L ||
    length(bases) > 0L ||
    .pulso_calc_muestra_has_content(s) ||
    length(s$monitoreo_sources %||% list()) > 0L ||
    .pulso_snapshot_has_content(s$monitoreo_snapshot %||% NULL) ||
    .pulso_snapshot_has_content(s$monitoreo_aulas_snapshot %||% NULL) ||
    length(s$monitoreo_aulas_plan %||% list()) > 0L ||
    length(s$monitoreo_territorial_map_cache %||% list()) > 0L
}

.pulso_existing_project_summary <- function(path) {
  info <- file.info(path)
  out <- list(
    exists = isTRUE(file.exists(path)),
    readable = FALSE,
    size = if (!is.na(info$size %||% NA_real_)) as.numeric(info$size) else NA_real_,
    manifest_n_files = NA_integer_,
    manifest_n_bases = NA_integer_,
    manifest_significant = FALSE,
    state_significant = FALSE,
    significant = FALSE
  )
  if (!isTRUE(out$exists)) return(out)

  stage_dir <- tempfile("pulso_guard_")
  dir.create(stage_dir, recursive = TRUE, showWarnings = FALSE)
  on.exit(unlink(stage_dir, recursive = TRUE, force = TRUE), add = TRUE)

  ok <- tryCatch({
    utils::unzip(path, exdir = stage_dir)
    TRUE
  }, error = function(e) FALSE)
  if (!isTRUE(ok)) {
    out$significant <- is.finite(out$size) && out$size > 4096
    return(out)
  }
  out$readable <- TRUE

  manifest_path <- file.path(stage_dir, "manifest.json")
  if (file.exists(manifest_path)) {
    manifest <- tryCatch(jsonlite::fromJSON(manifest_path, simplifyVector = TRUE), error = function(e) list())
    out$manifest_n_files <- suppressWarnings(as.integer(manifest$n_files %||% NA_integer_))
    out$manifest_n_bases <- suppressWarnings(as.integer(manifest$n_bases %||% NA_integer_))
    out$manifest_significant <- isTRUE(out$manifest_n_files > 0L) || isTRUE(out$manifest_n_bases > 0L)
  }

  state_path <- file.path(stage_dir, "state.rds")
  if (file.exists(state_path)) {
    state <- tryCatch(readRDS(state_path), error = function(e) NULL)
    out$state_significant <- .pulso_state_has_project_content(state)
  }

  out$significant <- isTRUE(out$manifest_significant) || isTRUE(out$state_significant)
  out
}

# Lectura barata para las tarjetas de "proyectos recientes" del selector:
# descomprime SOLO manifest.json (nunca state.rds) y devuelve metadata liviana.
# Tolerante a rutas inexistentes o .pulso corruptos: siempre retorna una lista.
.pulso_manifest_peek <- function(path) {
  path <- as.character(path %||% "")[1]
  info <- if (nzchar(path)) file.info(path) else list(size = NA_real_)
  out <- list(
    path = path,
    exists = nzchar(path) && isTRUE(file.exists(path)),
    readable = FALSE,
    project_name = NA_character_,
    project_color = PROYECTO_COLOR_POR_DEFECTO,
    processing_mode = NA_character_,
    n_bases = NA_integer_,
    n_files = NA_integer_,
    saved_at = NA_character_,
    size = if (!is.na(info$size %||% NA_real_)) as.numeric(info$size) else NA_real_
  )
  if (!isTRUE(out$exists)) return(out)

  stage_dir <- tempfile("pulso_peek_")
  dir.create(stage_dir, recursive = TRUE, showWarnings = FALSE)
  on.exit(unlink(stage_dir, recursive = TRUE, force = TRUE), add = TRUE)

  ok <- tryCatch({
    utils::unzip(path, files = "manifest.json", exdir = stage_dir)
    TRUE
  }, error = function(e) FALSE)
  manifest_path <- file.path(stage_dir, "manifest.json")
  if (!isTRUE(ok) || !file.exists(manifest_path)) return(out)
  out$readable <- TRUE

  manifest <- tryCatch(jsonlite::fromJSON(manifest_path, simplifyVector = TRUE),
                       error = function(e) list())
  out$project_name <- .peek_chr(manifest$project_name)
  out$project_color <- .proyecto_color_norm(manifest$project_color)
  out$processing_mode <- .peek_chr(manifest$processing_mode)
  out$saved_at <- .peek_chr(manifest$saved_at)
  out$n_bases <- suppressWarnings(as.integer(manifest$n_bases %||% NA_integer_))
  out$n_files <- suppressWarnings(as.integer(manifest$n_files %||% NA_integer_))
  ms <- manifest$modules_summary
  if (!is.null(ms) && length(ms)) {
    summary <- list(version = suppressWarnings(as.integer(ms$version %||% 1L)))
    states <- ms$states
    if (length(states)) {
      # as.list: fromJSON simplifica states a vector nombrado y jsonlite
      # serializa vectores nombrados como array (pierde las claves).
      summary$states <- as.list(setNames(as.character(unlist(states)), names(states)))
    }
    added <- ms$added
    if (!is.null(added) && length(added)) summary$added <- I(as.character(unlist(added)))
    out$modules_summary <- summary
  }
  out
}

.peek_chr <- function(value) {
  if (is.null(value) || length(value) == 0L) return(NA_character_)
  out <- suppressWarnings(as.character(value[[1]]))
  if (is.na(out) || !nzchar(trimws(out))) NA_character_ else out
}

.pulso_refuse_empty_project_overwrite <- function(s, dest_path, allow_empty_overwrite = FALSE) {
  if (isTRUE(allow_empty_overwrite)) return(invisible(FALSE))
  existing <- .pulso_existing_project_summary(dest_path)
  if (!isTRUE(existing$exists) || !isTRUE(existing$significant)) return(invisible(FALSE))
  if (.pulso_state_has_project_content(s)) return(invisible(FALSE))
  stop_api(
    409,
    "E_REFUSE_EMPTY_PROJECT_OVERWRITE",
    sprintf(
      "Prosecnur no sobrescribió '%s' porque el archivo existente contiene estado de proyecto y la sesión actual está vacía.",
      basename(dest_path)
    ),
    details = existing
  )
}

# Reescribe s$files[[*]]$path para que apunten al nuevo tempdir de sesión
# tras un load_pulso. Los files físicos ya fueron copiados por el caller a
# `uploads_dir`.
# Un ícono cuyo PNG no viajó deja de ofrecerse como si estuviera.
#
# El catálogo de iconos vive en `config$iconos` y el binario en el file store.
# Cuando el PNG se pierde —basta con cerrar la app entre la subida y el
# guardado, porque vive en el tempdir de la sesión— la entrada del catálogo
# sobrevive en el `.pulso` y la UI sigue mostrando «Perfil · 1 recurso
# disponible». Volver a elegirlo no arregla nada: reasigna exactamente el mismo
# id roto, así que el analista da vueltas sin entender por qué el export sigue
# quejándose del mismo ícono. Le pasó al proyecto de ACRD CONTA el 2026-08-14.
#
# Al abrir, las entradas sin archivo se retiran del catálogo. Las láminas que
# las referencian no se rompen: `.graficos_rebuild_icon()` degrada con aviso.
# Lo que se gana es que la UI deje de prometer un recurso que no existe.
#
# @param s Estado de la sesión ya con los paths reescritos al tempdir nuevo.
# @return El estado, con los catálogos de iconos podados.
# @keywords internal
.pulso_podar_iconos_huerfanos <- function(s) {
  vivo <- function(icono) {
    if (!is.list(icono)) return(FALSE)
    fid <- as.character(icono$file_id %||% "")[1]
    if (is.na(fid) || !nzchar(fid)) return(FALSE)
    meta <- s$files[[fid]]
    path <- as.character(meta$path %||% "")[1]
    !is.na(path) && nzchar(path) && file.exists(path)
  }
  podados <- 0L
  podar <- function(config) {
    if (!is.list(config)) return(config)
    iconos <- config$iconos
    if (!is.list(iconos) || !length(iconos)) return(config)
    keep <- vapply(iconos, vivo, logical(1))
    podados <<- podados + sum(!keep)
    config$iconos <- unname(iconos[keep])
    config
  }

  s$graficos_config <- podar(s$graficos_config)
  if (is.list(s$graficos_config_por_base) && length(s$graficos_config_por_base)) {
    s$graficos_config_por_base <- lapply(s$graficos_config_por_base, podar)
  }
  if (is.list(s$graficos_consolidado_draft)) {
    s$graficos_consolidado_draft$config <- podar(s$graficos_consolidado_draft$config)
  }
  if (is.list(s$graficos_consolidado)) {
    s$graficos_consolidado$config <- podar(s$graficos_consolidado$config)
  }

  if (podados > 0L) {
    .pulso_aviso(sprintf(
      paste0("%d ícono(s) del proyecto no traían su PNG y se retiraron del catálogo. ",
             "Las láminas que los usaban se generan sin ícono; vuelve a subirlos ",
             "en Gráficos, Formato, Íconos propios."),
      podados
    ))
  }
  s
}

.pulso_rewrite_paths <- function(s, uploads_dir) {
  if (is.null(s$files) || !length(s$files)) return(s)
  for (fid in names(s$files)) {
    meta <- s$files[[fid]]
    if (is.null(meta) || is.null(meta$ext)) next
    new_path <- file.path(uploads_dir, sprintf("%s.%s", fid, meta$ext))
    if (file.exists(new_path)) {
      s$files[[fid]]$path <- new_path
    }
    # Si no existe el archivo físico en el nuevo dir, dejamos el path NULL
    # para que los routers detecten el missing y muestren error claro.
  }
  # Algunos campos de sesión también guardan paths cacheados. Los dejamos
  # consistentes con el files store.
  if (!is.null(s$data_raw_meta) && !is.null(s$data_raw_meta$file_id)) {
    fid <- s$data_raw_meta$file_id
    if (!is.null(s$files[[fid]])) {
      s$data_raw_meta$path <- s$files[[fid]]$path
    }
  }
  s
}

# Resumen compacto por módulo primario que viaja en manifest.json para que la
# torre de control (chooser de BootGate) pinte los módulos vivos de cada
# proyecto SIN abrirlo. Slugs sincronizados con lib/modules.ts; estados con la
# taxonomía ready/active/warning/pending de .diseno_module_statuses. Los
# sub-estados de procesamiento (carga..graficos) se agregan a un solo slug.
.pulso_manifest_modules_summary <- function(s) {
  protocol <- tryCatch(.diseno_protocol_summary(s), error = function(e) NULL)
  if (is.null(protocol)) return(NULL)
  statuses <- tryCatch(.diseno_module_statuses(s, protocol), error = function(e) NULL)
  if (is.null(statuses)) return(NULL)
  by_id <- list()
  for (item in statuses) by_id[[item$id]] <- item$state

  state_of <- function(ids) {
    states <- unlist(by_id[ids], use.names = FALSE)
    if (is.null(states) || !length(states)) return("pending")
    if (any(states == "warning")) return("warning")
    if (all(states == "ready")) return("ready")
    if (any(states %in% c("ready", "active"))) return("active")
    "pending"
  }

  bitacora_state <- state_of("plan-trabajo")
  if (bitacora_state == "pending" && length(.diseno_bitacora_entries(s)) > 0L) {
    bitacora_state <- "ready"
  }

  states <- list(
    "diseno-estudio" = bitacora_state,
    "calc-muestra"   = state_of("calc-muestra"),
    "editor-xlsform" = state_of("editor-xlsform"),
    "hojas-ruta"     = state_of("hojas-ruta"),
    "material-campo" = state_of("material-campo"),
    "monitoreo"      = state_of("monitoreo"),
    "procesamiento"  = state_of(c("carga", "validacion", "codificacion", "analitica", "graficos")),
    "dashboard"      = state_of("dashboard")
  )

  out <- list(version = 1L, states = states)
  # added solo si el proyecto curó su lista; I() fuerza array JSON aunque
  # haya un solo slug (auto_unbox lo colapsaría a string).
  added <- tryCatch(.project_added_modules(s), error = function(e) NULL)
  if (!is.null(added)) out$added <- I(as.character(unlist(added)))
  out
}

# -----------------------------------------------------------------------------
# build_pulso — guarda la sesión actual a un .pulso
# -----------------------------------------------------------------------------
# Args:
#   sid         — session id activa
#   dest_path   — path absoluto del .pulso (se crea o reemplaza)
#   project_name — nombre humano para el manifest (opcional)
# Retorna list(ok=TRUE, size, saved_at).
# Nombre humano de una referencia que no se pudo empaquetar.
#
# Un aviso con un UUID no es accionable: el analista no sabe qué es
# `9e293d53-…` ni dónde lo eligió. Cuando el archivo ya no está en `s$files`
# tampoco hay `original_name`, así que se busca el fid donde el proyecto lo
# declara —hoy, los iconos de Graficos— para poder decir «el ícono "Perfil"».
.pulso_nombre_de_ref <- function(s, fid, meta = NULL) {
  # El recurso manda sobre el archivo: «el ícono "Perfil"» le dice al analista
  # DÓNDE volver a ponerlo; «file93102b62.png» no le dice nada, y es lo que
  # sale cuando el archivo se subió con nombre temporal.
  configs <- c(
    list(s$graficos_config),
    unname(s$graficos_config_por_base %||% list()),
    list((s$graficos_consolidado_draft %||% list())$config),
    list((s$graficos_consolidado %||% list())$config)
  )
  for (cfg in configs) {
    for (icono in ((cfg %||% list())$iconos %||% list())) {
      if (!is.list(icono)) next
      if (identical(as.character(icono$file_id %||% "")[1], fid)) {
        etq <- as.character(icono$nombre %||% "")[1]
        return(if (nzchar(etq)) sprintf("el ícono «%s»", etq) else "un ícono")
      }
    }
  }

  logo <- .graficos_estilo_cliente_nombre_de_ref(s, fid)
  if (!is.null(logo)) return(logo)

  nombre <- as.character((meta %||% list())$original_name %||% "")[1]
  if (!is.na(nombre) && nzchar(nombre)) return(nombre)
  fid
}

build_pulso <- function(sid, dest_path, project_name = NULL, allow_empty_overwrite = FALSE, forzar = FALSE) {
  if (!requireNamespace("zip", quietly = TRUE)) {
    stop_api(500, "E_NO_ZIP", "El paquete R 'zip' no está instalado.")
  }
  if (!requireNamespace("jsonlite", quietly = TRUE)) {
    stop_api(500, "E_NO_JSONLITE", "El paquete R 'jsonlite' no está instalado.")
  }

  s <- session_get(sid)
  .pulso_version_exigir_guardado(sid)   # ADR 0122 §7: no pisar un .pulso que exige algo que esta app no conoce
  .pulso_exigir_sin_cambio_externo(s, dest_path, forzar = forzar)   # project_pulso_cambio_externo.R
  .pulso_refuse_empty_project_overwrite(s, dest_path, allow_empty_overwrite = allow_empty_overwrite)
  # Convierte referencias legacy path-only a file_id antes de decidir qué
  # inputs viajan. Opera sobre una copia y no altera la sesión abierta.
  s <- .pulso_sanitize_graficos_consolidado_state(s)

  # Staging temp para armar el zip.
  stage_dir <- tempfile("pulso_stage_")
  dir.create(stage_dir, recursive = TRUE, showWarnings = FALSE)
  on.exit(unlink(stage_dir, recursive = TRUE, force = TRUE), add = TRUE)

  # 1) Recolectar los file_ids que son INPUTS del proyecto (referenciados
  #    desde el state). Excluye los outputs/entregables generados por el
  #    pipeline — esos son archivos independientes que el analista guarda
  #    al lado del .pulso vía /api/fs/save-to-project.
  needed_fids <- .pulso_collect_input_fids(s)

  # 2) Copiar solo los files referenciados (nombre estable <fid>__<orig>)
  files_dir <- file.path(stage_dir, "files")
  dir.create(files_dir, recursive = TRUE, showWarnings = FALSE)
  persisted_files <- list()
  # Referencias que el estado declara y cuyo archivo ya no está. Se saltaban en
  # silencio, así que el `.pulso` salía completo a la vista y roto al reabrirlo
  # en otra máquina: el proyecto de acreditación del 10-08 viajó con un ícono
  # cuyo PNG no estaba, y el export moría entero con «Icono no encontrado».
  # Guardar sigue siendo posible —bloquearlo sería peor— pero deja de ser mudo.
  refs_perdidas <- character(0)
  if (!is.null(s$files) && length(s$files) > 0L && length(needed_fids) > 0L) {
    for (fid in needed_fids) {
      meta <- s$files[[fid]]
      if (is.null(meta) || is.null(meta$path) || !file.exists(meta$path)) {
        refs_perdidas <- c(refs_perdidas, .pulso_nombre_de_ref(s, fid, meta))
        next
      }
      # Doble underscore como separador — improbable en nombres reales,
      # se splittea sin ambigüedad en load.
      # Nombre acortado (project_pulso_guardado_seguro.R): uno muy largo hacía fallar la copia.
      dst <- file.path(files_dir, .pulso_nombre_en_paquete(fid, meta$original_name))
      # Una copia que falla no se calla: el archivo saldría del .pulso sin aviso.
      if (!isTRUE(suppressWarnings(file.copy(meta$path, dst, overwrite = TRUE)))) {
        refs_perdidas <- c(refs_perdidas, .pulso_nombre_de_ref(s, fid, meta))
      }
    }
    # El state.rds persistido recorta files al subset que efectivamente
    # viaja, para que al reabrir no queden referencias colgantes a archivos
    # que ya no existen. IMPORTANTE: solo se recorta la COPIA persistida
    # (s_clean), nunca el registro en vivo de la sesión — recortar s$files
    # en memoria hacía desaparecer los outputs recién exportados (xlsx de
    # anexos, etc.) cuando un autosave corría entre el POST del export y el
    # GET de descarga, produciendo 404 E_NO_FILE intermitentes.
    persisted_files <- s$files[intersect(needed_fids, names(s$files))]
  }

  # 2) Serializar estado (sin caches) a state.rds
  s_clean <- .pulso_strip_caches(s)
  s_clean$files <- persisted_files
  # No persistimos estos campos transient:
  s_clean$dir <- NULL                # tempdir cambia entre sesiones
  s_clean$project_path <- NULL        # lo setea el load
  s_clean$project_dirty <- NULL
  s_clean$project_dirty_reasons <- NULL
  s_clean$project_last_saved_at <- NULL
  s_clean$project_huella <- NULL
  s_clean$project_id <- .proyecto_id_para_guardar(s, dest_path)   # project_identidad.R
  # gzip y no xz: el motor no atiende nada más mientras guarda, y xz tardaba seis veces más por 1 o 2 MB menos.
  # `readRDS` reconoce los dos, así que lo guardado antes se abre igual.
  saveRDS(s_clean, file = file.path(stage_dir, "state.rds"), version = 3, compress = getOption("prosecnurapp.pulso_compresion", "gzip"))

  # 3) Manifest JSON
  app_version <- tryCatch(
    as.character(utils::packageVersion("prosecnurapp")),
    error = function(e) "dev"
  )
  n_bases <- length(s$estudio$bases %||% list())
  manifest <- list(
    format_version    = 1L,
    app_version       = app_version,
    project_name      = .pulso_nombre_para_manifest(s, project_name),
    project_color     = .proyecto_color(s),
    processing_mode   = (s$estudio %||% list())$processing_mode %||% "multibase",
    active_base       = (s$estudio %||% list())$active_base %||% NA_character_,
    n_bases           = n_bases,
    # ADR 0157: lo que el lobby muestra como "bases" son encuestas.
    n_bases_principales = length(estudio_bases_principales(s$estudio$bases %||% list())),
    n_files           = length(persisted_files),
    created_at        = format(s$created_at %||% Sys.time(),
                                "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    saved_at          = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  )
  modules_summary <- .pulso_manifest_modules_summary(s)
  if (!is.null(modules_summary)) manifest$modules_summary <- modules_summary
  manifest <- .pulso_version_al_guardar(manifest, s)   # ADR 0122 §7: requiere + min_app_version
  # Contactos de las campañas de correo (ADR 0112): files/contactos/, fuera de state.rds.
  contactos <- .cmail_contactos_pack(s, stage_dir)
  if (length(contactos)) manifest$contactos <- contactos
  # Base del cliente de las campañas telefónicas (ADR 0156): files/base_cliente/, fuera de state.rds.
  base_cliente <- .mtbc_pack(s, stage_dir)
  if (length(base_cliente)) manifest$base_cliente <- base_cliente
  writeLines(
    jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE),
    con = file.path(stage_dir, "manifest.json"), useBytes = TRUE
  )

  # 4) Zip staging → dest_path (atomic: primero a .tmp, luego rename)
  dest_dir <- dirname(dest_path)
  if (!dir.exists(dest_dir)) dir.create(dest_dir, recursive = TRUE, showWarnings = FALSE)
  tmp_out <- paste0(dest_path, ".tmp")
  old_wd <- getwd()
  setwd(stage_dir)
  on.exit(setwd(old_wd), add = TRUE)
  tryCatch({
    entries <- list.files(".", recursive = TRUE, all.files = FALSE)
    zip::zip(tmp_out, files = entries)
  }, error = function(e) .pulso_error_al_escribir(e, tmp_out))   # project_pulso_guardado_seguro.R
  setwd(old_wd)
  # Rename atómico; si falla (archivo bloqueado), 409 y la sesión sigue sin guardar.
  .pulso_reemplazar_destino(tmp_out, dest_path)

  # Actualizar estado en la sesión
  now_iso <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  s$project_path <- dest_path
  s$project_dirty <- FALSE
  s$project_dirty_reasons <- NULL
  s$project_last_saved_at <- now_iso
  s$project_id <- s_clean$project_id
  s <- .pulso_anotar_archivo(s, dest_path, s_clean)
  .session_env[[sid]] <- s

  list(
    ok        = TRUE,
    path      = dest_path,
    size      = as.integer(file.info(dest_path)$size),
    saved_at  = now_iso,
    contactos_campanas = sum(vapply(contactos, function(x) nzchar(as.character(x$campaign_id %||% "")), NA)),
    base_cliente_rondas = length(base_cliente),
    # `I()` para que jsonlite no des-encaje una sola referencia a escalar: el
    # contrato con la UI es «array siempre».
    refs_perdidas = I(unique(refs_perdidas))
  )
}

# -----------------------------------------------------------------------------
# load_pulso — abre un .pulso y restaura la sesión
# -----------------------------------------------------------------------------
# Crea una sesión NUEVA (sid fresco + tempdir fresco), copia los files/ del
# zip al uploads/ de esa sesión, carga el state.rds con reescritura de paths,
# y setea project_path. Devuelve list(sid, project_path, manifest).
load_pulso <- function(src_path) {
  if (!file.exists(src_path)) {
    stop_api(404, "E_PULSO_NOT_FOUND",
             sprintf("No existe el archivo: %s", src_path))
  }
  if (!requireNamespace("zip", quietly = TRUE)) {
    stop_api(500, "E_NO_ZIP", "El paquete R 'zip' no está instalado.")
  }
  if (!requireNamespace("jsonlite", quietly = TRUE)) {
    stop_api(500, "E_NO_JSONLITE", "El paquete R 'jsonlite' no está instalado.")
  }

  # 1) Descomprimir a staging
  stage_dir <- tempfile("pulso_load_")
  dir.create(stage_dir, recursive = TRUE, showWarnings = FALSE)
  on.exit(unlink(stage_dir, recursive = TRUE, force = TRUE), add = TRUE)

  .pulso_descomprimir(src_path, stage_dir)   # dañado o vacío: 400 con la causa (project_pulso_apertura_segura.R)

  # 2) Leer manifest (tolerante — si no hay, asumimos format 1)
  manifest_path <- file.path(stage_dir, "manifest.json")
  manifest <- if (file.exists(manifest_path)) {
    tryCatch(jsonlite::fromJSON(manifest_path, simplifyVector = TRUE),
             error = function(e) list(format_version = 1L))
  } else list(format_version = 1L)

  # 3) Validar state.rds presente
  state_path <- file.path(stage_dir, "state.rds")
  if (!file.exists(state_path)) {
    stop_api(400, "E_PULSO_CORRUPT", paste0(
      "El proyecto está incompleto: no trae su estado guardado. ",
      "Si tienes una copia anterior del .pulso, ábrela."
    ))
  }
  s_saved <- .pulso_leer_estado(state_path)
  archivo_abierto <- .pulso_anotar_archivo(list(), src_path, s_saved)$project_huella
  # `case_rollup` vuelve a registros y, si el .pulso es de antes, se quitan los
  # tableros guardados dos veces (monitoreo_acreditacion_compacto.R).
  s_saved <- .monitoreo_acr_expandir_sesion_segura(s_saved)

  # 4) Crear sesión fresca (sid nuevo, tempdir propio)
  new_sid <- session_create()
  new_sess <- session_get(new_sid)
  uploads_dir <- file.path(new_sess$dir, "uploads")
  dir.create(uploads_dir, recursive = TRUE, showWarnings = FALSE)

  # 5) Copiar files/ del zip a uploads/ del nuevo sess, con path canónico
  #    <file_id>.<ext>  (para que la reescritura de paths matchee).
  zip_files_dir <- file.path(stage_dir, "files")
  if (dir.exists(zip_files_dir) && !is.null(s_saved$files)) {
    zip_entries <- list.files(zip_files_dir, full.names = TRUE)
    for (fid in names(s_saved$files)) {
      meta <- s_saved$files[[fid]]
      if (is.null(meta$ext)) next
      # Match por prefijo "<fid>__"
      matching <- zip_entries[startsWith(basename(zip_entries),
                                           paste0(fid, "__"))]
      if (length(matching) > 0L) {
        src <- matching[1]
        dst <- file.path(uploads_dir, sprintf("%s.%s", fid, meta$ext))
        file.copy(src, dst, overwrite = TRUE)
      }
    }
  }

  # 5b) Contactos de las campañas de correo (ADR 0112) al tempdir de la sesión.
  .cmail_contactos_unpack(stage_dir, new_sess)
  # 5c) Base del cliente de las campañas telefónicas (ADR 0156).
  .mtbc_unpack(stage_dir, new_sess)

  # 6) Convertir referencias legacy mientras todavía coinciden con los paths
  # guardados, reescribir el file store y fusionar con la sesión fresca.
  s_saved <- .pulso_sanitize_graficos_consolidado_state(s_saved)
  s_saved <- .pulso_rewrite_paths(s_saved, uploads_dir)
  s_saved <- .pulso_sanitize_graficos_consolidado_state(s_saved)
  # Va DESPUÉS de reescribir paths: antes, ningún archivo existiría todavía en
  # el tempdir nuevo y la poda se llevaría por delante el catálogo entero.
  s_saved <- .pulso_podar_iconos_huerfanos(s_saved)
  s_saved <- .graficos_estilo_cliente_podar_huerfanos(s_saved)   # y los logos del cliente sin su PNG, igual
  # Migración ADR 0060/D4: un state.rds con referencia de asistencia vieja
  # puede traer tasas > 1 persistidas; se sanean al contrato nuevo (NA + marca
  # residual) para que el cliente fail-closed no vacíe el Histórico.
  s_saved$calc_muestra_referencia_asistencia <-
    .pulso_migrate_asistencia_tasas_imposibles(s_saved$calc_muestra_referencia_asistencia)
  # ADR 0146 punto 8: lo mismo con el agregado de cada estudio anterior, y la
  # lista de estudios se arma desde la referencia vieja si el .pulso no la trae.
  # Escribe directo en el estado cargado: no marca project_dirty.
  s_saved <- .pulso_estudios_anteriores_por_agregado(s_saved, .pulso_migrate_asistencia_tasas_imposibles)
  s_saved <- calc_muestra_historico_migrar(s_saved)
  s_saved$id  <- new_sid           # preservar sid nuevo
  s_saved$dir <- new_sess$dir      # preservar tempdir nuevo
  s_saved$project_path <- normalizePath(src_path, mustWork = FALSE)
  s_saved$project_dirty <- FALSE
  s_saved$project_dirty_reasons <- NULL
  s_saved$project_last_saved_at <- as.character(
    manifest$saved_at %||% format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  )
  s_saved$project_huella <- archivo_abierto
  # Un .pulso viejo pudo guardar el contexto del tablero anterior (closures de otro proceso): se descarta.
  s_saved$dashboard_dim_ctx <- NULL
  .session_env[[new_sid]] <- s_saved
  .pulso_version_al_abrir(new_sid, manifest, s_saved)   # ADR 0122 §7: candado y aviso, en memoria

  # Publica el override de etiquetas del proyecto en el env ambiente ANTES de
  # reconstruir las fuentes runtime (rebuild llama reporte_data/instrumento, que
  # aplican el override en la capa de instrumento). Sin override persistido es
  # NO-OP y limpia cualquier override de un proyecto abierto previamente.
  if (exists(".label_overrides_activate", mode = "function")) {
    tryCatch(.label_overrides_activate(s_saved$label_overrides), error = function(e) NULL)
  }

  public_kind <- as.character(s_saved$public_artifact$kind %||% "")[1]
  if (
    isTRUE(is_public_mode()) &&
    identical(public_kind, "monitoreo") &&
    is.list(s_saved$public_artifact_payload$monitoreo_report %||% NULL)
  ) {
    return(list(
      ok            = TRUE,
      session_id    = new_sid,
      project_path  = s_saved$project_path,
      manifest      = manifest
    ))
  }

  # 7) La fuente del tablero anterior (`dashboard_source`, `dashboard_config`, `dashboard_curacion`) viaja
  #    tal cual y no se lee: su motor se retiró (ADR 0159). El tablero de hoy hereda de ella el título y el
  #    logo (dashboard_tablero_heredar_anterior.R).
  # Migración multi-formulario del editor XLSForm: proyectos viejos traen solo
  # `xlsform_state` (mono-formulario). Sembramos la colección `xlsform_forms`
  # con esa única entrada como activa, en runtime, sin pérdida de datos. Es
  # idempotente: si el .pulso ya trae la colección, no toca nada.
  local({
    s_seed <- .xlsform_forms_seed_from_legacy(session_get(new_sid))
    .session_env[[new_sid]] <- s_seed
  })
  # Migración del subsistema Bitácora (ADR 0047): un .pulso guardado antes de
  # este cambio trae tareas sin prioridad, recordatorios ni vínculos, y entradas
  # sin historial de revisiones. El salto es aditivo e idempotente, así que
  # abrir dos veces el mismo proyecto da exactamente lo mismo.
  local({
    s_bit <- .bitacora_migrar_estado(session_get(new_sid))
    .session_env[[new_sid]] <- s_bit
  })
  # Migración aditiva de Recopiladores: un proyecto legacy con agenda de aulas
  # recibe collection_state/v1 una sola vez. Es migración de lectura, por eso
  # conserva project_dirty=FALSE y nunca reescribe monitoreo_aulas_plan.
  local({
    s_collection <- collection_state_migrate_legacy(session_get(new_sid))
    s_collection$project_dirty <- FALSE
    s_collection$project_dirty_reasons <- NULL
    .session_env[[new_sid]] <- s_collection
  })
  .pulso_repair_multibase_variant_xlsforms(new_sid)
  .pulso_repair_parent_recod_columns(new_sid)
  .pulso_rebuild_estudio_runtime_sources(new_sid)
  .pulso_repair_xlsx_repeat_bases(new_sid)
  if (exists("estudio_sync_shared_xlsform_logic_if_needed", mode = "function")) {
    tryCatch(
      estudio_sync_shared_xlsform_logic_if_needed(new_sid),
      error = function(e) NULL
    )
  }
  .pulso_renormalize_after_load(new_sid)
  .pulso_restore_active_stage_flags_after_load(new_sid)
  instrument_revision_revisar_ilegibles(new_sid)

  list(
    ok            = TRUE,
    session_id    = new_sid,
    project_path  = s_saved$project_path,
    manifest      = manifest
  )
}

# -----------------------------------------------------------------------------
# project_status — lectura ligera del estado del proyecto activo
# -----------------------------------------------------------------------------
.project_status_nombre_estudio <- function(s) {
  declarado <- tryCatch(trimws(.planner_identidad(s)$nombre %||% ""), error = function(e) "")
  if (length(declarado) == 1L && nzchar(declarado)) return(declarado)
  tools::file_path_sans_ext(basename(s$project_path))
}

# El nombre que el selector de proyectos lee sin abrir el .pulso (manifest.json). Es el mismo que muestran el chip y
# la tarjeta del proyecto abierto: el declarado en la Ficha del estudio. Sin declarar, el que pide quien guarda y, si
# tampoco, el del estudio en sesión (2026-12-01: "DCI 2026" en recientes y "Encuesta de medios ..." en abiertos
# eran el mismo proyecto).
.pulso_nombre_para_manifest <- function(s, project_name = NULL) {
  declarado <- tryCatch(trimws(.planner_identidad(s)$nombre %||% ""), error = function(e) "")
  if (length(declarado) == 1L && !is.na(declarado) && nzchar(declarado)) return(declarado)
  pedido <- as.character(project_name %||% NA_character_)[1]
  if (!is.na(pedido) && nzchar(trimws(pedido))) return(pedido)
  s$estudio$nombre %||% NA_character_
}

project_status <- function(sid) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) {
    return(list(
      has_project = FALSE,
      path = NA_character_,
      dirty = FALSE,
      last_saved_at = NA_character_
    ))
  }
  has <- !is.null(s$project_path) && nzchar(s$project_path)
  list(
    has_project   = has,
    path          = if (has) as.character(s$project_path) else NA_character_,
    name          = if (has) tools::file_path_sans_ext(basename(s$project_path))
                     else NA_character_,
    # ADR 0124: lo que el chip enseña. El nombre declarado en la Ficha del
    # estudio; sin declarar, el del archivo. `name` sigue siendo el del archivo:
    # es el nombre por defecto al guardar como y en los recientes.
    nombre_estudio = if (has) .project_status_nombre_estudio(s) else NA_character_,
    color_proyecto = .proyecto_color(s),
    study_id      = .proyecto_id_de_sesion(s),
    dirty         = isTRUE(s$project_dirty),
    dirty_reasons = if (isTRUE(s$project_dirty)) .project_dirty_reasons_payload(s) else list(),
    last_saved_at = s$project_last_saved_at %||% NA_character_,
    contactos_campanas = .cmail_contactos_count(s),
    base_cliente_rondas = .mtbc_count(s),
    guardado = .pulso_version_para_status(sid),   # ADR 0122 §7: el candado, antes del 409
    # Archivos que el proyecto declara y no están (un .pulso incompleto).
    archivos_faltantes = if (has) as.list(.pulso_archivos_faltantes(s)) else list()
  )
}

# -----------------------------------------------------------------------------
# project_close — limpia project_path sin cerrar la sesión
# -----------------------------------------------------------------------------
project_close <- function(sid) {
  .project_warmup_cancelar(sid)
  s <- session_get(sid)
  s$project_path <- NULL
  s$project_dirty <- FALSE
  s$project_dirty_reasons <- NULL
  s$project_last_saved_at <- NULL
  s$project_huella <- NULL
  .session_env[[sid]] <- s
  invisible(TRUE)
}
