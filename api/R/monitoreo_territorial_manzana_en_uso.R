# monitoreo_territorial_manzana_en_uso.R — la manzana es la ficha de un encuestador y el reemplazo la sustituye
# (ADR 0149; checklist de zonas Z24).
#
# Una UMP es una titular y sus reemplazos. Esta pieza decide, por UMP, cuál de sus manzanas está en uso y publica lo
# que la pantalla necesita para mostrar una sola fila por UMP. Reglas (decisiones de Gonzalo, ADR 0149):
#   1. Pareja por identificador: un reemplazo va con su titular por `titular_id_manzana`, nunca por número de hoja ni
#      por posición. Un reemplazo sin `titular_id_manzana`, o con uno que no está entre las titulares, se avisa y
#      queda como UMP propia (no se agrupa en silencio).
#   2. Lo declarado manda: la sustitución la declara coordinación, en el registro de Material ("¿Se reemplaza?" de la
#      titular) o en Monitoreo (activación con motivo, ADR 0114 §5). Si las dos fuentes dicen cosas distintas, manda
#      Monitoreo, que es la acción más reciente de coordinación, y se avisa. Sin declaración se infiere con una regla
#      explícita: titular sin casos y reemplazo con casos. Si lo inferido y lo declarado no coinciden, se avisa.
#   3. Una fila por UMP con la manzana en uso; si es el reemplazo, sus cifras con el rótulo "Reemplazo".
#   4. Casos válidos en la titular y en su reemplazo: suman a la UMP con aviso y queda una consulta a coordinación
#      (descartar, reservar para subsanación o complementar). Mientras no se decide, suman.
#      Decisión conservadora de esta implementación (el ADR no la cubre): sin declaración y con casos en las dos, la
#      manzana en uso provisional es la que tiene más casos válidos (la titular si empatan), con origen "provisional".
#   5. Encuestador: el asignado en Material (el reemplazo hereda el de su titular); lo observado va aparte en
#      `llegaron`. Si el reemplazo tiene otro encuestador asignado, se avisa. Sin asignación en Material, la UMP se
#      atribuye a quien más casos válidos llenó en la manzana en uso (origen "observado"), una sola vez por UMP.
#   8. GPS de la jornada: cada punto se agrupa por la UMP reportada y se señala si no calza con su posición.
#
# Base y grano: el caso válido del avance (`advance_valid`, la máscara única de monitoreo_territorial_mascara_validas.R)
# atribuido a su manzana por `advance_block_id`; la meta es la de la titular (la UMP), que el reemplazo hereda.
#
# Persistencia (por fase, clave propia de la sesión, viaja en el .pulso):
#   monitoreo_territorial_manzana_uso = list(
#     schema = "monitoreo_territorial_manzana_uso_v1",
#     pilot = list(declaraciones = list(<ump_id> = list(sustituir, motivo, at)),
#                  decisiones    = list(<ump_id> = list(decision, motivo, at))),
#     field = list(...)
#   )

MONITOREO_TERRITORIAL_MANZANA_USO_SCHEMA <- "monitoreo_territorial_manzana_uso_v1"
.MTMU_CLAVE <- "monitoreo_territorial_manzana_uso"
.MTMU_DECISIONES <- c("descartar", "reservar", "complementar")
.MTMU_FASES <- c("pilot", "field")
.MTMU_ROTULOS_DECISION <- c(descartar = "Descartar los casos de la manzana fuera de uso",
                            reservar = "Reservarlos para subsanación (no suman a la UMP)",
                            complementar = "Complementar la manzana en uso")

.mtmu_chr <- function(x, default = "") {
  v <- if (is.null(x) || !length(x)) default else as.character(x[[1]])
  if (is.na(v)) default else trimws(v)
}

.mtmu_col <- function(df, col, default = "") {
  n <- if (is.data.frame(df)) nrow(df) else 0L
  if (!n || !col %in% names(df)) return(rep(default, n))
  v <- trimws(as.character(df[[col]]))
  v[is.na(v)] <- default
  v
}

.mtmu_aviso <- function(code, message, ...) c(list(level = "warn", code = code, message = message), list(...))

# -----------------------------------------------------------------------------
# 1. Pareja titular <-> reemplazo por identificador
# -----------------------------------------------------------------------------

#' La UMP de una manzana: su propio id si es titular; el de su titular si es reemplazo. Por identificador.
#' @param item fila de bloque (lista) con `tipo_manzana`, `id_manzana` y `titular_id_manzana`.
#' @return el id de la titular, o "sin_titular:<id>" para un reemplazo sin titular declarada.
#' @keywords internal
monitoreo_territorial_ump_clave <- function(item) {
  tipo <- .mtmu_chr(item$tipo_manzana, "titular")
  id <- .mtmu_chr(item$id_manzana)
  if (!identical(tipo, "reemplazo")) return(id)
  tit <- .mtmu_chr(item$titular_id_manzana)
  if (nzchar(tit)) tit else paste0("sin_titular:", id)
}

#' Parejas de la muestra por identificador. Pura.
#' @param blocks data.frame de bloques operativos (titulares y reemplazos).
#' @return list(manzanas = data.frame(id_manzana, tipo, ump_id, orden), avisos).
#' @keywords internal
monitoreo_territorial_parejas_ump <- function(blocks) {
  vacio <- list(manzanas = data.frame(id_manzana = character(0), tipo = character(0), ump_id = character(0),
                                      orden = integer(0), stringsAsFactors = FALSE), avisos = list())
  if (!is.data.frame(blocks) || !nrow(blocks)) return(vacio)
  id <- .mtmu_col(blocks, "id_manzana")
  tipo <- .mtmu_col(blocks, "tipo_manzana", "titular")
  tipo[!nzchar(tipo)] <- "titular"
  tit <- .mtmu_col(blocks, "titular_id_manzana")
  hoja <- .mtmu_col(blocks, "hoja_num")
  es_rem <- tipo == "reemplazo"
  titulares <- id[!es_rem]
  ump_id <- ifelse(es_rem, ifelse(nzchar(tit), tit, paste0("sin_titular:", id)), id)
  orden <- suppressWarnings(as.integer(.mtmu_col(blocks, "replacement_order", NA_character_)))
  avisos <- list()
  sin_tit <- id[es_rem & !nzchar(tit)]
  if (length(sin_tit)) {
    avisos[[length(avisos) + 1L]] <- .mtmu_aviso(
      "W_MONITOREO_REEMPLAZO_SIN_TITULAR",
      sprintf("%d %s no %s la titular a la que reemplaza (titular_id_manzana vacío): %s como UMP propia hasta corregir la muestra.",
              length(sin_tit), if (length(sin_tit) == 1L) "reemplazo" else "reemplazos", if (length(sin_tit) == 1L) "declara" else "declaran",
              if (length(sin_tit) == 1L) "queda" else "quedan"),
      n = length(sin_tit), manzanas = as.list(sin_tit))
  }
  desconocida <- id[es_rem & nzchar(tit) & !(tit %in% titulares)]
  if (length(desconocida)) {
    avisos[[length(avisos) + 1L]] <- .mtmu_aviso(
      "W_MONITOREO_REEMPLAZO_TITULAR_DESCONOCIDA",
      sprintf("%d %s apuntan a una titular que no está en la muestra: %s sin titular a la vista.",
              length(desconocida), if (length(desconocida) == 1L) "reemplazo" else "reemplazos",
              if (length(desconocida) == 1L) "queda" else "quedan"),
      n = length(desconocida), manzanas = as.list(desconocida))
  }
  hoja_tit <- stats::setNames(hoja[!es_rem], titulares)
  corrida <- es_rem & nzchar(tit) & tit %in% titulares & nzchar(hoja) & hoja != unname(hoja_tit[tit])
  if (any(corrida)) {
    avisos[[length(avisos) + 1L]] <- list(
      level = "info", code = "I_MONITOREO_REEMPLAZO_HOJA_DISTINTA",
      message = sprintf("%d %s otro número de hoja que su titular: se agrupan con su titular por identificador, no por hoja.",
                        sum(corrida), if (sum(corrida) == 1L) "reemplazo tiene" else "reemplazos tienen"),
      n = as.integer(sum(corrida)), manzanas = as.list(id[corrida]))
  }
  list(manzanas = data.frame(id_manzana = id, tipo = ifelse(es_rem, "reemplazo", "titular"), ump_id = ump_id,
                             orden = orden, stringsAsFactors = FALSE),
       avisos = avisos)
}

# -----------------------------------------------------------------------------
# Estado persistido y contexto
# -----------------------------------------------------------------------------

#' Normaliza lo guardado (tolera un .pulso sin la clave).
#' @keywords internal
monitoreo_territorial_manzana_uso_normalizar <- function(x) {
  x <- if (is.list(x)) x else list()
  out <- list(schema = MONITOREO_TERRITORIAL_MANZANA_USO_SCHEMA)
  for (f in .MTMU_FASES) {
    fx <- if (is.list(x[[f]])) x[[f]] else list()
    dec <- Filter(function(d) is.list(d) && .mtmu_chr(d$decision) %in% .MTMU_DECISIONES, fx$decisiones %||% list())
    decl <- Filter(function(d) is.list(d) && is.logical(d$sustituir) && length(d$sustituir) == 1L && !is.na(d$sustituir),
                   fx$declaraciones %||% list())
    out[[f]] <- list(declaraciones = decl[nzchar(names(decl))], decisiones = dec[nzchar(names(dec))])
  }
  out
}

#' Lo guardado de una fase.
#' @keywords internal
monitoreo_territorial_manzana_uso_fase <- function(s, fase) {
  todo <- monitoreo_territorial_manzana_uso_normalizar(if (is.list(s)) s[[.MTMU_CLAVE]] else NULL)
  todo[[.monitoreo_territorial_phase(fase, "pilot")]]
}

#' Lo que el motor necesita leer de coordinación y de Material, para el contexto territorial (una línea del router).
#' @param sid la sesión.
#' @param fase "pilot" o "field".
#' @return list(declaraciones, decisiones, registro, registro_estado, asignacion, asignacion_estado, nombres).
#' @keywords internal
monitoreo_territorial_manzana_uso_contexto <- function(sid, fase) {
  s <- tryCatch(session_get(sid), error = function(e) NULL)
  guardado <- monitoreo_territorial_manzana_uso_fase(s, fase)
  # Material es dueño del registro y de la asignación. Sin campaña territorial su lectura responde 404, que aquí es
  # un estado publicado ("sin_campana"), no un error: se dice, no se descarta en silencio.
  estados <- tryCatch(collection_territorial_estado_get(sid), error = function(e) NULL)
  asig <- tryCatch(collection_territorial_asignacion_get(sid), error = function(e) NULL)
  vigente <- function(x) is.list(x) && !isTRUE(x$stale) && !isTRUE(x$desactualizada)
  registro <- list()
  if (vigente(estados)) {
    for (u in estados$unidades %||% list()) {
      sr <- .mtmu_chr(u$se_reemplaza)
      if (nzchar(sr)) registro[[.mtmu_chr(u$id_manzana)]] <- sr
    }
  }
  asignacion <- list()
  nombres <- character(0)
  if (vigente(asig) && !isTRUE(asig$sin_fuente)) {
    for (a in asig$asignacion %||% list()) {
      id <- .mtmu_chr(a$id_manzana)
      if (nzchar(id)) asignacion[[id]] <- list(codigo = .mtmu_chr(a$codigo), origen = .mtmu_chr(a$origen, "explicita"),
                                              role = .mtmu_chr(a$role))
    }
    for (e in asig$equipo %||% list()) nombres[[toupper(.mtmu_chr(e$codigo))]] <- .mtmu_chr(e$nombre)
  }
  list(
    declaraciones = guardado$declaraciones %||% list(),
    decisiones = guardado$decisiones %||% list(),
    registro = registro,
    registro_estado = if (is.null(estados)) "sin_campana" else if (vigente(estados)) "vigente" else "otra_muestra",
    asignacion = asignacion,
    asignacion_estado = if (is.null(asig)) "sin_campana" else if (isTRUE(asig$sin_fuente)) "sin_envio" else if (vigente(asig)) "vigente" else "otra_muestra",
    nombres = nombres
  )
}

# -----------------------------------------------------------------------------
# 2-5. Manzana en uso por UMP
# -----------------------------------------------------------------------------

.mtmu_si_no <- function(x) {
  k <- tolower(gsub("[[:space:]]+", "", .mtmu_chr(x)))
  k <- chartr("í", "i", k)
  if (k %in% c("si", "s", "true", "1", "yes")) return(TRUE)
  if (k %in% c("no", "n", "false", "0")) return(FALSE)
  NA
}

# La declaración de sustitución de una UMP: Monitoreo manda sobre el registro; con su aviso si discrepan.
.mtmu_declaracion <- function(ump_id, uso_ctx) {
  mon <- uso_ctx$declaraciones[[ump_id]]
  reg <- .mtmu_si_no(uso_ctx$registro[[ump_id]])
  mon_val <- if (is.list(mon)) isTRUE(mon$sustituir) else NA
  if (!is.na(mon_val)) {
    return(list(valor = mon_val, fuente = "monitoreo", motivo = .mtmu_chr(mon$motivo), at = .mtmu_chr(mon$at),
                registro = reg, discrepa_registro = !is.na(reg) && !identical(reg, mon_val)))
  }
  if (!is.na(reg)) return(list(valor = reg, fuente = "registro", motivo = "", at = "", registro = reg, discrepa_registro = FALSE))
  list(valor = NA, fuente = "", motivo = "", at = "", registro = NA, discrepa_registro = FALSE)
}

.mtmu_codigo <- function(audit) {
  cod <- .mtmu_col(audit, "pulso_code_normalized")
  vacio <- !nzchar(cod)
  cod[vacio] <- .mtmu_col(audit, "pulso_code")[vacio]
  toupper(cod)
}

# Quién llegó a la UMP: código, nombre y casos válidos, de más a menos.
.mtmu_llegaron <- function(codigos, nombres_audit, nombres_equipo) {
  if (!length(codigos)) return(list())
  cod <- ifelse(nzchar(codigos), codigos, "SIN_CODIGO")
  t <- sort(table(cod), decreasing = TRUE)
  lapply(names(t), function(k) {
    nombre <- if (k %in% names(nombres_equipo) && nzchar(nombres_equipo[[k]])) nombres_equipo[[k]] else {
      cand <- nombres_audit[cod == k & nzchar(nombres_audit)]
      if (length(cand)) cand[[1]] else ""
    }
    list(codigo = if (identical(k, "SIN_CODIGO")) "" else k, nombre = nombre, casos = as.integer(t[[k]]))
  })
}

.mtmu_texto_llegaron <- function(llegaron) {
  if (!length(llegaron)) return("")
  partes <- vapply(llegaron, function(x) {
    quien <- if (nzchar(x$nombre)) paste(x$codigo, x$nombre) else if (nzchar(x$codigo)) x$codigo else "Sin código"
    sprintf("%s (%d)", trimws(quien), x$casos)
  }, "")
  paste0("Llegaron: ", paste(partes, collapse = ", "))
}

#' La manzana en uso de cada UMP. Pura.
#' @param operational_blocks data.frame de titulares y reemplazos.
#' @param audit el audit del avance (sin anuladas), con `advance_valid`, `advance_block_id` y códigos.
#' @param uso_ctx `monitoreo_territorial_manzana_uso_contexto()` (o `context$manzana_uso`); vacío si no hay.
#' @return list(schema, ump = [por UMP], por_manzana = {id_manzana: ump_id}, resumen, avisos).
#' @keywords internal
monitoreo_territorial_manzana_en_uso <- function(operational_blocks, audit, uso_ctx = list()) {
  uso_ctx <- if (is.list(uso_ctx)) uso_ctx else list()
  par <- monitoreo_territorial_parejas_ump(operational_blocks)
  mz <- par$manzanas
  if (!nrow(mz)) {
    return(list(schema = MONITOREO_TERRITORIAL_MANZANA_USO_SCHEMA, ump = list(), por_manzana = list(),
                resumen = .mtmu_resumen(list()), avisos = par$avisos))
  }
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  valida <- if (n && "advance_valid" %in% names(audit)) audit$advance_valid %in% TRUE else rep(FALSE, n)
  bloque <- .mtmu_col(audit, "advance_block_id")
  codigo <- .mtmu_codigo(audit)
  nombre_audit <- .mtmu_col(audit, "enumerator_assigned")
  respuesta <- .mtmu_col(audit, "response_id")
  nombres_equipo <- uso_ctx$nombres %||% character(0)
  asignacion <- uso_ctx$asignacion %||% list()
  meta_de <- stats::setNames(suppressWarnings(as.integer(.mtmu_col(operational_blocks, "entrevistas", NA_character_))), mz$id_manzana)
  casos_de <- function(id) which(valida & bloque %in% unique(c(id, .monitoreo_territorial_block_id_variants(id))))
  avisos <- par$avisos
  umps <- unique(mz$ump_id)
  salida <- lapply(umps, function(u) {
    filas <- mz[mz$ump_id == u, , drop = FALSE]
    tit_id <- filas$id_manzana[filas$tipo == "titular"]
    tit_id <- if (length(tit_id)) tit_id[[1]] else ""
    rem <- filas[filas$tipo == "reemplazo", , drop = FALSE]
    rem <- rem[order(is.na(rem$orden), rem$orden, rem$id_manzana), , drop = FALSE]
    idx_t <- if (nzchar(tit_id)) casos_de(tit_id) else integer(0)
    idx_r <- lapply(rem$id_manzana, casos_de)
    casos_r <- vapply(idx_r, length, 0L)
    # El reemplazo que cuenta: el primero con casos (por orden), o el primero de la lista.
    k <- if (any(casos_r > 0L)) which(casos_r > 0L)[[1]] else if (nrow(rem)) 1L else 0L
    rem_id <- if (k) rem$id_manzana[[k]] else ""
    n_t <- length(idx_t)
    n_r <- if (k) casos_r[[k]] else 0L
    otros_rem <- if (nrow(rem) > 1L) setdiff(which(casos_r > 0L), k) else integer(0)
    decl <- .mtmu_declaracion(u, uso_ctx)
    inferido <- n_t == 0L && n_r > 0L
    ambas <- n_t > 0L && n_r > 0L
    origen <- "sin_sustitucion"
    en_reemplazo <- FALSE
    if (!nzchar(tit_id)) {
      en_reemplazo <- TRUE; origen <- "sin_titular"
    } else if (!is.na(decl$valor)) {
      en_reemplazo <- isTRUE(decl$valor) && nzchar(rem_id); origen <- "declarado"
    } else if (inferido) {
      en_reemplazo <- TRUE; origen <- "inferido"
    } else if (ambas) {
      en_reemplazo <- n_r > n_t; origen <- "provisional"
    }
    en_uso_id <- if (en_reemplazo) rem_id else tit_id
    fuera_id <- if (en_reemplazo) tit_id else rem_id
    idx_uso <- if (en_reemplazo) (if (k) idx_r[[k]] else integer(0)) else idx_t
    idx_fuera <- if (en_reemplazo) idx_t else (if (k) idx_r[[k]] else integer(0))
    avisos_u <- list()
    discrepa <- !is.na(decl$valor) && ((isTRUE(decl$valor) && n_r == 0L && n_t > 0L) || (identical(decl$valor, FALSE) && inferido))
    if (discrepa) {
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_SUSTITUCION_DISCREPA",
        if (isTRUE(decl$valor)) sprintf("Coordinación declaró que la UMP se reemplaza, pero los %d casos están en la titular y el reemplazo no tiene casos.", n_t)
        else sprintf("Coordinación declaró que la UMP no se reemplaza, pero la titular no tiene casos y el reemplazo tiene %d.", n_r))
    }
    if (isTRUE(decl$discrepa_registro)) {
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_SUSTITUCION_REGISTRO_DISTINTO",
        sprintf("El registro de Material dice \"%s\" en \"¿Se reemplaza?\" y Monitoreo declaró lo contrario: manda lo declarado en Monitoreo.",
                if (isTRUE(decl$registro)) "Sí" else "No"))
    }
    if (length(otros_rem)) {
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_VARIOS_REEMPLAZOS_CON_CASOS",
        sprintf("Más de un reemplazo de la UMP tiene casos (%s): sólo cuenta %s.", paste(rem$id_manzana[c(k, otros_rem)], collapse = ", "), rem_id))
    }
    decision <- uso_ctx$decisiones[[u]]
    decision_val <- if (is.list(decision)) .mtmu_chr(decision$decision) else ""
    consulta <- NULL
    if (ambas) {
      consulta <- list(
        estado = if (nzchar(decision_val)) "decidida" else "pendiente",
        decision = decision_val,
        motivo = if (is.list(decision)) .mtmu_chr(decision$motivo) else "",
        at = if (is.list(decision)) .mtmu_chr(decision$at) else "",
        manzana_fuera_de_uso = fuera_id,
        casos_fuera_de_uso = length(idx_fuera),
        opciones = lapply(.MTMU_DECISIONES, function(d) list(decision = d, rotulo = .MTMU_ROTULOS_DECISION[[d]]))
      )
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_CASOS_EN_AMBAS_MANZANAS",
        sprintf("La UMP tiene casos en la titular (%d) y en su reemplazo (%d). %s", n_t, n_r,
                if (nzchar(decision_val)) sprintf("Coordinación decidió: %s.", tolower(.MTMU_ROTULOS_DECISION[[decision_val]]))
                else "Suman a la UMP mientras coordinación decide si se descartan, se reservan para subsanación o complementan la manzana en uso."),
        consulta = if (nzchar(decision_val)) "decidida" else "pendiente")
    }
    suman_fuera <- !nzchar(decision_val) || identical(decision_val, "complementar")
    idx_cuentan <- c(idx_uso, if (suman_fuera) idx_fuera else integer(0))
    reservados <- if (identical(decision_val, "reservar")) respuesta[idx_fuera] else character(0)
    # Encuestador: el asignado en Material; el reemplazo hereda el de su titular.
    asig_t <- if (nzchar(tit_id)) asignacion[[tit_id]] else NULL
    asig_r <- if (nzchar(rem_id)) asignacion[[rem_id]] else NULL
    cod_t <- toupper(.mtmu_chr(asig_t$codigo)); cod_r <- toupper(.mtmu_chr(asig_r$codigo))
    if (nzchar(cod_t) && nzchar(cod_r) && !identical(cod_t, cod_r) && identical(.mtmu_chr(asig_r$origen), "explicita")) {
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_REEMPLAZO_OTRO_ENCUESTADOR",
        sprintf("El reemplazo %s está asignado a %s y su titular a %s: la manzana es la ficha de un solo encuestador.", rem_id, cod_r, cod_t),
        titular = cod_t, reemplazo = cod_r)
    }
    llegaron <- .mtmu_llegaron(codigo[c(idx_t, unlist(idx_r))], nombre_audit[c(idx_t, unlist(idx_r))], nombres_equipo)
    asignado <- if (nzchar(cod_t)) cod_t else cod_r
    origen_enc <- if (nzchar(asignado)) "asignado" else if (length(idx_uso)) "observado" else "sin_dato"
    if (!nzchar(asignado) && length(idx_uso)) {
      t_uso <- sort(table(ifelse(nzchar(codigo[idx_uso]), codigo[idx_uso], "")), decreasing = TRUE)
      asignado <- names(t_uso)[[1]]
    }
    meta <- unname(meta_de[if (nzchar(tit_id)) tit_id else en_uso_id])
    list(
      ump_id = u,
      titular_id_manzana = tit_id,
      reemplazo_id_manzana = rem_id,
      reemplazos = as.list(rem$id_manzana),
      manzana_en_uso = en_uso_id,
      en_uso_tipo = if (en_reemplazo) "reemplazo" else "titular",
      en_uso_rotulo = if (en_reemplazo) "Reemplazo" else "Titular",
      sustitucion_origen = origen,
      declarado = if (is.na(decl$valor)) NA else decl$valor,
      declarado_fuente = decl$fuente,
      declarado_motivo = decl$motivo,
      inferido = inferido,
      discrepancia = discrepa,
      casos_titular = as.integer(n_t),
      casos_reemplazo = as.integer(n_r),
      casos_en_uso = as.integer(length(idx_uso)),
      casos_fuera_de_uso = as.integer(length(idx_fuera)),
      cuentan = as.integer(length(idx_cuentan)),
      reservados = as.list(reservados),
      meta = if (length(meta) && !is.na(meta)) as.integer(meta) else NA_integer_,
      consulta = consulta,
      encuestador = list(codigo = asignado, nombre = unname(nombres_equipo[asignado]) %||% "", origen = origen_enc),
      llegaron = llegaron,
      llegaron_texto = .mtmu_texto_llegaron(llegaron),
      avisos = avisos_u
    )
  })
  names(salida) <- umps
  por_manzana <- as.list(stats::setNames(mz$ump_id, mz$id_manzana))
  list(schema = MONITOREO_TERRITORIAL_MANZANA_USO_SCHEMA, ump = unname(salida), por_manzana = por_manzana,
       resumen = .mtmu_resumen(salida), avisos = c(avisos, .mtmu_avisos_globales(salida)))
}

.mtmu_resumen <- function(salida) {
  cuenta <- function(f) as.integer(sum(vapply(salida, f, logical(1))))
  list(
    ump = length(salida),
    sustituidas = cuenta(function(x) identical(x$en_uso_tipo, "reemplazo")),
    declaradas = cuenta(function(x) identical(x$sustitucion_origen, "declarado")),
    inferidas = cuenta(function(x) identical(x$sustitucion_origen, "inferido")),
    provisionales = cuenta(function(x) identical(x$sustitucion_origen, "provisional")),
    discrepancias = cuenta(function(x) isTRUE(x$discrepancia)),
    casos_en_ambas = cuenta(function(x) !is.null(x$consulta)),
    consultas_pendientes = cuenta(function(x) identical(x$consulta$estado, "pendiente")),
    casos_fuera_de_uso = as.integer(sum(vapply(salida, function(x) x$casos_fuera_de_uso, 0L)))
  )
}

.mtmu_avisos_globales <- function(salida) {
  pend <- Filter(function(x) identical(x$consulta$estado, "pendiente"), salida)
  if (!length(pend)) return(list())
  casos <- sum(vapply(pend, function(x) x$casos_fuera_de_uso, 0L))
  list(.mtmu_aviso(
    "W_MONITOREO_CONSULTAS_MANZANA_PENDIENTES",
    sprintf("%d %s casos en la titular y en su reemplazo (%d %s en la manzana fuera de uso): suman mientras coordinación decide.",
            length(pend), if (length(pend) == 1L) "UMP tiene" else "UMP tienen", casos, if (casos == 1L) "caso" else "casos"),
    n = length(pend), umps = lapply(pend, function(x) x$ump_id)))
}

# -----------------------------------------------------------------------------
# 3. Una fila por UMP con la manzana en uso (Avance › UMPs, hoja del cliente, bandeja, PDF, resumen de ruta)
# -----------------------------------------------------------------------------

.mtmu_fila_por_id <- function(rows) {
  if (!length(rows)) return(list())
  stats::setNames(rows, vapply(rows, function(r) .mtmu_chr(r$id_manzana), ""))
}

#' Reemplaza cada fila titular de `block_progress` por la de su manzana en uso. Pura.
#' @param block_progress filas por titular (`.monitoreo_territorial_block_progress()` sobre las titulares).
#' @param operational_blocks titulares y reemplazos.
#' @param audit el audit (sin anuladas).
#' @param context el contexto territorial (`context$manzana_uso`).
#' @param status_col la columna de estado con que se armaron las filas.
#' @param uso el resultado de `monitoreo_territorial_manzana_en_uso()` si ya se calculó.
#' @return las filas, una por UMP.
#' @keywords internal
monitoreo_territorial_ump_en_uso_filas <- function(block_progress, operational_blocks, audit, context = list(),
                                                   status_col = "validation_status", uso = NULL) {
  if (!length(block_progress) || !is.data.frame(operational_blocks) || !nrow(operational_blocks)) return(block_progress)
  uso <- uso %||% monitoreo_territorial_manzana_en_uso(operational_blocks, audit, (context %||% list())$manzana_uso)
  if (!length(uso$ump)) return(block_progress)
  tipo <- .mtmu_col(operational_blocks, "tipo_manzana", "titular")
  rem_blocks <- operational_blocks[tipo == "reemplazo", , drop = FALSE]
  filas_rem <- .mtmu_fila_por_id(if (nrow(rem_blocks)) .monitoreo_territorial_block_progress(rem_blocks, audit, status_col = status_col, block_key_col = "advance_block_id") else list())
  de_ump <- stats::setNames(uso$ump, vapply(uso$ump, function(x) x$ump_id, ""))
  lapply(block_progress, function(row) {
    id <- .mtmu_chr(row$id_manzana)
    u <- de_ump[[id]]
    if (is.null(u)) return(row)
    base <- if (identical(u$en_uso_tipo, "reemplazo") && !is.null(filas_rem[[u$manzana_en_uso]])) filas_rem[[u$manzana_en_uso]] else row
    fuera <- if (identical(u$en_uso_tipo, "reemplazo")) row else filas_rem[[u$reemplazo_id_manzana]]
    meta <- .monitoreo_int(row$meta %||% row$entrevistas, NA_integer_)
    suma_fuera <- u$cuentan > u$casos_en_uso
    validas <- as.integer(u$cuentan)
    out <- base
    out$ump <- row$ump %||% base$ump
    out$hoja_num <- row$hoja_num %||% base$hoja_num
    out$meta <- meta
    out$entrevistas <- meta
    out$validas <- validas
    if (suma_fuera && is.list(fuera)) out$revision <- as.integer(.monitoreo_int(base$revision, 0L) + .monitoreo_int(fuera$revision, 0L))
    out$avance_pct <- if (is.finite(meta) && meta > 0) round(100 * validas / meta, 1) else NA_real_
    out$brecha <- if (is.finite(meta)) as.integer(max(0L, meta - validas)) else NA_integer_
    if (nzchar(u$encuestador$codigo) && identical(u$encuestador$origen, "asignado")) {
      out$responsable <- trimws(paste(u$encuestador$codigo, u$encuestador$nombre))
    }
    out$ump_id <- u$ump_id
    out$manzana_en_uso <- u$manzana_en_uso
    out$en_uso_tipo <- u$en_uso_tipo
    out$en_uso_rotulo <- u$en_uso_rotulo
    out$sustitucion_origen <- u$sustitucion_origen
    out$titular_id_manzana <- u$titular_id_manzana
    out$reemplazo_id_manzana <- u$reemplazo_id_manzana
    out$validas_en_uso <- u$casos_en_uso
    out$validas_fuera_de_uso <- u$casos_fuera_de_uso
    out$consulta_manzanas <- u$consulta
    out$encuestador_asignado <- u$encuestador
    out$llegaron <- u$llegaron
    out$llegaron_texto <- u$llegaron_texto
    out$avisos_manzana <- u$avisos
    out
  })
}

#' El avance con su fila por UMP y la lectura de manzana en uso (lo llama el motor en una línea).
#' @param advance el avance (`.monitoreo_territorial_advance_progress()`).
#' @param blocks titulares.
#' @param operational_blocks titulares y reemplazos.
#' @param audit el audit sin anuladas.
#' @param context el contexto territorial.
#' @return `advance` con `block_progress` por UMP en uso y `manzana_en_uso`.
#' @keywords internal
monitoreo_territorial_ump_en_uso_avance <- function(advance, blocks, operational_blocks, audit, context = list()) {
  advance <- if (is.list(advance)) advance else list()
  filas <- advance$block_progress %||% .monitoreo_territorial_block_progress(blocks, audit, status_col = "advance_status", block_key_col = "advance_block_id")
  if (!is.data.frame(operational_blocks) || !nrow(operational_blocks)) {
    advance$block_progress <- filas
    return(advance)
  }
  uso <- monitoreo_territorial_manzana_en_uso(operational_blocks, audit, (context %||% list())$manzana_uso)
  advance$block_progress <- monitoreo_territorial_ump_en_uso_filas(filas, operational_blocks, audit, context, status_col = "advance_status", uso = uso)
  advance$manzana_en_uso <- uso
  advance
}

# -----------------------------------------------------------------------------
# 1 y 4 en el avance de cuota por UMP (Faltante) y 6 en subsanaciones
# -----------------------------------------------------------------------------

#' El rótulo de la UMP (su número de hoja) desde su titular; el id si no hay titular a la vista. Pura.
#' @keywords internal
monitoreo_territorial_ump_rotulo <- function(items, ump_id) {
  for (x in items) {
    if (!identical(.mtmu_chr(x$tipo_manzana, "titular"), "reemplazo")) {
      r <- .mtmu_chr(x$ump %||% x$hoja_num)
      if (nzchar(r)) return(r)
    }
  }
  .mtmu_chr(ump_id)
}

#' Índice de la manzana en uso dentro de los bloques de una UMP del avance de cuota. Pura.
#' @param items bloques de la UMP (listas con `id_manzana`, `tipo_manzana`, `validas`).
#' @param ump_id el id de la titular.
#' @param context el contexto territorial (`context$manzana_uso` con declaraciones).
#' @return el índice en `items`.
#' @keywords internal
monitoreo_territorial_ump_en_uso_indice <- function(items, ump_id, context = list()) {
  if (!length(items)) return(1L)
  tipo <- vapply(items, function(x) .mtmu_chr(x$tipo_manzana, "titular"), "")
  validas <- vapply(items, function(x) .monitoreo_int(x$validas, 0L), 0L)
  orden <- vapply(items, function(x) .monitoreo_int(x$replacement_order, 999L), 0L)
  i_t <- which(tipo != "reemplazo")
  i_r <- which(tipo == "reemplazo")
  i_r <- i_r[order(validas[i_r] <= 0L, orden[i_r])]
  if (!length(i_t)) return(if (length(i_r)) i_r[[1]] else 1L)
  t <- i_t[[1]]
  if (!length(i_r)) return(t)
  r <- i_r[[1]]
  decl <- .mtmu_declaracion(ump_id, (context %||% list())$manzana_uso %||% list())
  if (!is.na(decl$valor)) return(if (isTRUE(decl$valor)) r else t)
  if (validas[[t]] == 0L && validas[[r]] > 0L) return(r)
  if (validas[[t]] > 0L && validas[[r]] > validas[[t]]) return(r)
  t
}

#' Válidas de la UMP en el avance de cuota: las de la manzana en uso más las de la otra si aún suman. Pura.
#' @keywords internal
monitoreo_territorial_ump_en_uso_validas <- function(items, selected_idx, ump_id, context = list()) {
  if (!length(items)) return(0L)
  validas <- vapply(items, function(x) .monitoreo_int(x$validas, 0L), 0L)
  dec <- ((context %||% list())$manzana_uso %||% list())$decisiones[[ump_id]]
  dec_val <- if (is.list(dec)) .mtmu_chr(dec$decision) else ""
  if (dec_val %in% c("descartar", "reservar")) return(as.integer(validas[[selected_idx]]))
  as.integer(sum(validas))
}

#' Marca un bloque del avance de cuota con su UMP, si es la manzana en uso y si sus casos están reservados para
#' subsanación (lo llama el avance de cuota en una línea).
#' @param item bloque del avance de cuota.
#' @param selected_id id de la manzana en uso de su UMP.
#' @param context el contexto territorial (`context$manzana_uso`).
#' @keywords internal
monitoreo_territorial_ump_marcar_bloque <- function(item, selected_id, context = list()) {
  item$operational_group_selected <- identical(.mtmu_chr(item$id_manzana), .mtmu_chr(selected_id))
  item$ump_id <- monitoreo_territorial_ump_clave(item)
  dec <- ((context %||% list())$manzana_uso %||% list())$decisiones[[item$ump_id]]
  item$manzana_reservada <- !item$operational_group_selected && is.list(dec) && identical(.mtmu_chr(dec$decision), "reservar")
  item
}

#' ¿Un bloque del avance de cuota puede ser origen de una subsanación? Sólo la manzana en uso, o la fuera de uso cuyos
#' casos coordinación reservó para subsanación (ADR 0149 §7). Un bloque sin la marca (corte anterior) sí puede.
#' @keywords internal
monitoreo_territorial_manzana_origen_subsanacion <- function(block) {
  is.null(block$operational_group_selected) || isTRUE(block$operational_group_selected) || isTRUE(block$manzana_reservada)
}

#' ¿Un bloque del avance de cuota mide déficit? Sólo la manzana en uso de su UMP (ADR 0149 §7).
#' @keywords internal
monitoreo_territorial_manzana_mide_deficit <- function(block) {
  is.null(block$operational_group_selected) || isTRUE(block$operational_group_selected)
}

# -----------------------------------------------------------------------------
# 8. GPS de la jornada: agrupado por la UMP reportada
# -----------------------------------------------------------------------------

#' Marca cada punto con la UMP que reportó y si no calza con su posición. Pura.
#'
#' `recorrido_grupo` es la UMP (id de la titular) de la manzana reportada: el recorrido se dibuja dentro de cada
#' grupo y nunca une puntos de grupos distintos. `ump_no_calza` señala el punto cuya manzana reportada no es la más
#' cercana a su GPS (y la más cercana es de otra UMP), o que reportó una UMP que no está en la muestra.
#' @param geo data.frame de puntos (`advance_block_id`, `declared_ump_raw`, `nearest_block_id`, `geo_estado`).
#' @param operational_blocks titulares y reemplazos.
#' @return `geo` con `ump_reportada`, `ump_reportada_titular`, `recorrido_grupo`, `ump_no_calza`, `ump_no_calza_motivo`.
#' @keywords internal
monitoreo_territorial_gps_jornada_marcar <- function(geo, operational_blocks) {
  n <- if (is.data.frame(geo)) nrow(geo) else 0L
  if (!n) return(geo)
  par <- monitoreo_territorial_parejas_ump(operational_blocks)$manzanas
  ump_de <- stats::setNames(par$ump_id, par$id_manzana)
  reportada <- .mtmu_col(geo, "advance_block_id")
  declarada <- .mtmu_col(geo, "declared_ump_raw")
  cercana <- .mtmu_col(geo, "gps_effective_nearest_block_id")
  sin_cercana <- !nzchar(cercana)
  cercana[sin_cercana] <- .mtmu_col(geo, "nearest_block_id")[sin_cercana]
  ump_rep <- unname(ump_de[reportada]); ump_rep[is.na(ump_rep)] <- ""
  ump_cer <- unname(ump_de[cercana]); ump_cer[is.na(ump_cer)] <- ""
  estado <- .mtmu_col(geo, "geo_estado")
  con_gps <- !(estado %in% c("geo_sin_gps", ""))
  no_calza <- rep(FALSE, n); motivo <- rep("", n)
  fuera_muestra <- nzchar(declarada) & !nzchar(reportada)
  no_calza[fuera_muestra] <- TRUE; motivo[fuera_muestra] <- "ump_reportada_fuera_de_muestra"
  otra <- !fuera_muestra & nzchar(ump_rep) & nzchar(ump_cer) & con_gps & ump_rep != ump_cer
  no_calza[otra] <- TRUE; motivo[otra] <- "gps_en_otra_ump"
  geo$ump_reportada <- reportada
  geo$ump_reportada_titular <- ump_rep
  geo$recorrido_grupo <- ifelse(nzchar(ump_rep), ump_rep, "sin_ump")
  geo$ump_no_calza <- no_calza
  geo$ump_no_calza_motivo <- motivo
  geo
}

# -----------------------------------------------------------------------------
# Endpoint: declaración de sustitución y decisión de la consulta
# -----------------------------------------------------------------------------

.mtmu_umps_de_la_fase <- function(sid, fase) {
  s <- session_get(sid)
  data <- if (is.list(s$monitoreo_snapshot) && is.data.frame(s$monitoreo_snapshot$data)) s$monitoreo_snapshot$data else data.frame()
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  context <- .monitoreo_territorial_context(sid, cfg, phase = fase)
  ob <- .monitoreo_territorial_block_goal_df(context, include_replacements = TRUE)
  par <- monitoreo_territorial_parejas_ump(ob)$manzanas
  unique(par$ump_id[par$tipo == "titular"])
}

#' GET: lo declarado y decidido de la fase.
#' @keywords internal
monitoreo_territorial_manzana_uso_get <- function(sid, fase = NULL) {
  s <- session_get(sid)
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), NULL)
  fase <- .monitoreo_territorial_phase(if (nzchar(.mtmu_chr(fase))) fase else cfg$territorial$active_route_phase, "pilot")
  g <- monitoreo_territorial_manzana_uso_fase(s, fase)
  list(ok = TRUE, schema = MONITOREO_TERRITORIAL_MANZANA_USO_SCHEMA, fase = fase,
       declaraciones = g$declaraciones, decisiones = g$decisiones,
       opciones = lapply(.MTMU_DECISIONES, function(d) list(decision = d, rotulo = .MTMU_ROTULOS_DECISION[[d]])))
}

#' Valida y aplica una acción sobre lo guardado de la fase. Pura (salvo la hora).
#' @param fase_guardada lo guardado de la fase.
#' @param body list(accion = "declarar" | "decidir" | "deshacer", ump_id, sustituir, decision, motivo).
#' @param umps los ids de titular de la fase.
#' @return lo guardado actualizado.
#' @keywords internal
monitoreo_territorial_manzana_uso_aplicar <- function(fase_guardada, body, umps) {
  accion <- .mtmu_chr(body$accion)
  ump_id <- .mtmu_chr(body$ump_id)
  motivo <- .mtmu_chr(body$motivo)
  if (!accion %in% c("declarar", "decidir", "deshacer")) {
    stop_api(400, "E_MONITOREO_TERRITORIAL_MANZANA_ACCION_INVALIDA",
             "La acción sobre la manzana en uso debe ser declarar, decidir o deshacer.", details = list(accion = accion))
  }
  if (!nzchar(ump_id) || !ump_id %in% umps) {
    stop_api(404, "E_MONITOREO_TERRITORIAL_MANZANA_UMP_DESCONOCIDA",
             "La UMP no es una titular de la muestra de esta fase.", details = list(ump_id = ump_id))
  }
  g <- fase_guardada %||% list(declaraciones = list(), decisiones = list())
  ahora <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  if (identical(accion, "declarar")) {
    sustituir <- body$sustituir
    if (!is.logical(sustituir) || length(sustituir) != 1L || is.na(sustituir)) {
      stop_api(400, "E_MONITOREO_TERRITORIAL_MANZANA_ACCION_INVALIDA",
               "Declarar la sustitución pide sustituir = true o false.", details = list(ump_id = ump_id))
    }
    if (isTRUE(sustituir) && !nzchar(motivo)) {
      stop_api(400, "E_MONITOREO_TERRITORIAL_MANZANA_MOTIVO_REQUERIDO",
               "Activar el reemplazo de una UMP pide el motivo.", details = list(ump_id = ump_id))
    }
    g$declaraciones[[ump_id]] <- list(sustituir = isTRUE(sustituir), motivo = motivo, at = ahora)
  } else if (identical(accion, "decidir")) {
    decision <- .mtmu_chr(body$decision)
    if (!decision %in% .MTMU_DECISIONES) {
      stop_api(400, "E_MONITOREO_TERRITORIAL_MANZANA_ACCION_INVALIDA",
               "La decisión debe ser descartar, reservar o complementar.", details = list(decision = decision))
    }
    g$decisiones[[ump_id]] <- list(decision = decision, motivo = motivo, at = ahora)
  } else {
    que <- .mtmu_chr(body$que, "todo")
    if (que %in% c("todo", "declaracion")) g$declaraciones[[ump_id]] <- NULL
    if (que %in% c("todo", "decision")) g$decisiones[[ump_id]] <- NULL
  }
  g
}

#' POST: declara la sustitución, decide la consulta o la deshace. Marca el proyecto modificado e invalida el tablero.
#' @keywords internal
monitoreo_territorial_manzana_uso_guardar <- function(sid, body = list()) {
  body <- if (is.list(body)) body else list()
  s <- session_get(sid)
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), NULL)
  if (!identical(cfg$monitoreo_profile$family %||% "", "territorial")) {
    stop_api(409, "E_MONITOREO_TERRITORIAL_REQUIRED", "La manzana en uso requiere un monitoreo territorial activo.")
  }
  fase <- .monitoreo_territorial_phase(if (nzchar(.mtmu_chr(body$fase))) body$fase else cfg$territorial$active_route_phase, "pilot")
  todo <- monitoreo_territorial_manzana_uso_normalizar(s[[.MTMU_CLAVE]])
  todo[[fase]] <- monitoreo_territorial_manzana_uso_aplicar(todo[[fase]], body, .mtmu_umps_de_la_fase(sid, fase))
  session_set(sid, "monitoreo_territorial_manzana_uso", todo)  # literal para el censo de session_schema; marca el proyecto modificado
  .monitoreo_invalidate_dashboard_caches(sid)
  monitoreo_territorial_manzana_uso_get(sid, fase)
}
