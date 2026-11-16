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
#      Sin declaración y con casos en las dos, la titular sigue en uso (origen "sin_declaracion"): el ADR sólo
#      autoriza inferir la sustitución con la titular sin casos (decisión del lead tras la revisión metodológica,
#      que retiró el origen "provisional" por mayoría de casos). La consulta pide además declarar la manzana en uso.
#      Cada decisión guarda la manzana en uso y la fuera de uso con que se tomó; si al releerla ya no coinciden
#      (cambió la declaración), vuelve a "pendiente" con aviso (W_MONITOREO_DECISION_MANZANA_CAMBIO).
#      Descartar y reservar sólo cambian lo que cuenta la UMP: el estudio y el distrito siguen contando esos casos y
#      `resumen$descartados`, `resumen$reservados` y `resumen$no_elegidos` publican la diferencia.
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

#' La regla de una UMP sobre sus conteos (una sola para el avance, Faltante y subsanaciones). Pura.
#' @param ump_id id de la titular (o "sin_titular:<id>").
#' @param tit_id id de la titular ("" si no hay).
#' @param rem_ids ids de sus reemplazos, en orden de reemplazo.
#' @param n_t casos válidos de la titular.
#' @param casos_r casos válidos de cada reemplazo (alineado con `rem_ids`).
#' @param uso_ctx `context$manzana_uso`.
#' @return list(en_reemplazo, k, rem_id, en_uso_id, fuera_id, n_t, n_r, n_uso, n_fuera, origen, decl, inferido, ambas,
#'   discrepa, otros_rem, no_elegidos, decision, decision_val, decision_cambio, suma_fuera, cuentan).
#' @keywords internal
monitoreo_territorial_ump_regla <- function(ump_id, tit_id, rem_ids, n_t, casos_r, uso_ctx = list()) {
  uso_ctx <- if (is.list(uso_ctx)) uso_ctx else list()
  casos_r <- as.integer(casos_r)
  k <- if (any(casos_r > 0L)) which(casos_r > 0L)[[1]] else if (length(rem_ids)) 1L else 0L
  rem_id <- if (k) rem_ids[[k]] else ""
  n_t <- as.integer(n_t)
  n_r <- if (k) casos_r[[k]] else 0L
  otros_rem <- if (length(rem_ids) > 1L) setdiff(which(casos_r > 0L), k) else integer(0)
  decl <- .mtmu_declaracion(ump_id, uso_ctx)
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
    origen <- "sin_declaracion"
  }
  en_uso_id <- if (en_reemplazo) rem_id else tit_id
  fuera_id <- if (en_reemplazo) tit_id else rem_id
  n_uso <- if (en_reemplazo) n_r else n_t
  n_fuera <- if (en_reemplazo) n_t else n_r
  discrepa <- !is.na(decl$valor) && ((isTRUE(decl$valor) && n_r == 0L && n_t > 0L) || (identical(decl$valor, FALSE) && inferido))
  decision <- (uso_ctx$decisiones %||% list())[[ump_id]]
  decision_val <- if (is.list(decision)) .mtmu_chr(decision$decision) else ""
  # La decisión se tomó sobre un par de manzanas: si hoy el par es otro, no se aplica y la consulta vuelve a pendiente.
  decision_cambio <- FALSE
  if (nzchar(decision_val)) {
    en_uso_d <- .mtmu_chr(decision$manzana_en_uso); fuera_d <- .mtmu_chr(decision$manzana_fuera_de_uso)
    if ((nzchar(en_uso_d) && !identical(en_uso_d, en_uso_id)) || (nzchar(fuera_d) && !identical(fuera_d, fuera_id)) || !ambas) {
      decision_cambio <- ambas
      decision_val <- ""
    }
  }
  suma_fuera <- !nzchar(decision_val) || identical(decision_val, "complementar")
  list(en_reemplazo = en_reemplazo, k = k, rem_id = rem_id, en_uso_id = en_uso_id, fuera_id = fuera_id,
       n_t = n_t, n_r = n_r, n_uso = as.integer(n_uso), n_fuera = as.integer(n_fuera), origen = origen, decl = decl,
       inferido = inferido, ambas = ambas, discrepa = discrepa, otros_rem = otros_rem,
       no_elegidos = as.integer(sum(casos_r[otros_rem])), decision = decision, decision_val = decision_val,
       decision_cambio = decision_cambio, suma_fuera = suma_fuera,
       cuentan = as.integer(n_uso + if (suma_fuera) n_fuera else 0L))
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
    rg <- monitoreo_territorial_ump_regla(u, tit_id, rem$id_manzana, length(idx_t), casos_r, uso_ctx)
    k <- rg$k; rem_id <- rg$rem_id; n_t <- rg$n_t; n_r <- rg$n_r
    en_reemplazo <- rg$en_reemplazo; en_uso_id <- rg$en_uso_id; fuera_id <- rg$fuera_id
    decl <- rg$decl; origen <- rg$origen; inferido <- rg$inferido; ambas <- rg$ambas; discrepa <- rg$discrepa
    idx_uso <- if (en_reemplazo) (if (k) idx_r[[k]] else integer(0)) else idx_t
    idx_fuera <- if (en_reemplazo) idx_t else (if (k) idx_r[[k]] else integer(0))
    avisos_u <- list()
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
    if (length(rg$otros_rem)) {
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_VARIOS_REEMPLAZOS_CON_CASOS",
        sprintf("Más de un reemplazo de la UMP tiene casos (%s): sólo cuenta %s; %d %s de los otros no suman a la UMP.",
                paste(rem$id_manzana[c(k, rg$otros_rem)], collapse = ", "), rem_id, rg$no_elegidos,
                if (rg$no_elegidos == 1L) "caso" else "casos"),
        no_elegidos = rg$no_elegidos)
    }
    decision <- rg$decision
    decision_val <- rg$decision_val
    if (isTRUE(rg$decision_cambio)) {
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_DECISION_MANZANA_CAMBIO",
        sprintf("Coordinación decidió \"%s\" cuando la manzana en uso era %s; hoy es %s. La decisión no se aplica y la consulta vuelve a quedar pendiente.",
                tolower(.MTMU_ROTULOS_DECISION[[.mtmu_chr(decision$decision)]] %||% .mtmu_chr(decision$decision)),
                .mtmu_chr(decision$manzana_en_uso, "otra"), en_uso_id),
        decision_anterior = .mtmu_chr(decision$decision))
    }
    consulta <- NULL
    if (ambas) {
      consulta <- list(
        estado = if (nzchar(decision_val)) "decidida" else "pendiente",
        decision = decision_val,
        motivo = if (nzchar(decision_val)) .mtmu_chr(decision$motivo) else "",
        at = if (nzchar(decision_val)) .mtmu_chr(decision$at) else "",
        manzana_en_uso = en_uso_id,
        manzana_fuera_de_uso = fuera_id,
        casos_fuera_de_uso = length(idx_fuera),
        # Sin declaración la titular sigue en uso: la consulta pide además declarar cuál de las dos está en uso.
        declarar_manzana = identical(origen, "sin_declaracion"),
        decision_anterior = if (isTRUE(rg$decision_cambio)) .mtmu_chr(decision$decision) else "",
        opciones = lapply(.MTMU_DECISIONES, function(d) list(decision = d, rotulo = .MTMU_ROTULOS_DECISION[[d]]))
      )
      avisos_u[[length(avisos_u) + 1L]] <- .mtmu_aviso(
        "W_MONITOREO_CASOS_EN_AMBAS_MANZANAS",
        sprintf("La UMP tiene casos en la titular (%d) y en su reemplazo (%d). %s%s", n_t, n_r,
                if (identical(origen, "sin_declaracion")) "Nadie declaró la sustitución: sigue en uso la titular hasta que coordinación declare cuál está en uso. " else "",
                if (nzchar(decision_val)) sprintf("Coordinación decidió: %s.", tolower(.MTMU_ROTULOS_DECISION[[decision_val]]))
                else "Suman a la UMP mientras coordinación decide si se descartan, se reservan para subsanación o complementan la manzana en uso."),
        consulta = if (nzchar(decision_val)) "decidida" else "pendiente")
    }
    idx_cuentan <- c(idx_uso, if (rg$suma_fuera) idx_fuera else integer(0))
    reservados <- if (identical(decision_val, "reservar")) respuesta[idx_fuera] else character(0)
    descartados <- if (identical(decision_val, "descartar")) length(idx_fuera) else 0L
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
      # Sin asignación: una sola atribución por UMP, a quien más casos válidos llenó en la manzana en uso (sin código
      # no se atribuye a nadie).
      con_cod <- codigo[idx_uso][nzchar(codigo[idx_uso])]
      if (length(con_cod)) asignado <- names(sort(table(con_cod), decreasing = TRUE))[[1]] else origen_enc <- "sin_dato"
    }
    nombre_enc <- if (nzchar(asignado) && asignado %in% names(nombres_equipo)) unname(nombres_equipo[[asignado]]) else ""
    if (is.na(nombre_enc)) nombre_enc <- ""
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
      casos_descartados = as.integer(descartados),
      casos_reservados = as.integer(length(reservados)),
      casos_no_elegidos = as.integer(rg$no_elegidos),
      meta = if (length(meta) && !is.na(meta)) as.integer(meta) else NA_integer_,
      consulta = consulta,
      encuestador = list(codigo = asignado, nombre = nombre_enc, origen = origen_enc),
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
    sin_declaracion = cuenta(function(x) identical(x$sustitucion_origen, "sin_declaracion")),
    discrepancias = cuenta(function(x) isTRUE(x$discrepancia)),
    casos_en_ambas = cuenta(function(x) !is.null(x$consulta)),
    consultas_pendientes = cuenta(function(x) identical(x$consulta$estado, "pendiente")),
    casos_fuera_de_uso = as.integer(sum(vapply(salida, function(x) x$casos_fuera_de_uso, 0L))),
    # Lo que la UMP deja de contar y el estudio sí (la diferencia entre la suma de UMP y las válidas del estudio).
    descartados = as.integer(sum(vapply(salida, function(x) x$casos_descartados, 0L))),
    reservados = as.integer(sum(vapply(salida, function(x) x$casos_reservados, 0L))),
    no_elegidos = as.integer(sum(vapply(salida, function(x) x$casos_no_elegidos, 0L))),
    cuentan = as.integer(sum(vapply(salida, function(x) x$cuentan, 0L)))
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

#' Responsable de una UMP: la atribución única del ADR 0149 §5 (asignado en Material o, sin asignación, quien más casos
#' válidos llenó en la manzana en uso), como "CODIGO Nombre". "" si la UMP no tiene a quién atribuirse. Pura.
#' Es la única regla de responsable por UMP: la usan la fila del avance, el Faltante por UMP y las hojas que agrupan
#' por responsable.
#' @param u una UMP de `monitoreo_territorial_manzana_en_uso()$ump`.
#' @keywords internal
monitoreo_territorial_ump_responsable <- function(u) {
  enc <- if (is.list(u)) u$encuestador else NULL
  cod <- .mtmu_chr(enc$codigo)
  if (!nzchar(cod) || !.mtmu_chr(enc$origen) %in% c("asignado", "observado")) return("")
  nombre <- .mtmu_chr(enc$nombre)
  # Sin nombre en el equipo de Material, el que trae el audit para ese mismo código (`llegaron`, por código).
  if (!nzchar(nombre)) for (x in u$llegaron %||% list()) if (identical(toupper(.mtmu_chr(x$codigo)), toupper(cod))) { nombre <- .mtmu_chr(x$nombre); break }
  trimws(paste(cod, nombre))
}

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
  anotar <- function(row, u) {
    base <- if (identical(u$en_uso_tipo, "reemplazo") && !is.null(filas_rem[[u$manzana_en_uso]])) filas_rem[[u$manzana_en_uso]] else row
    fuera <- if (identical(u$en_uso_tipo, "reemplazo")) (if (nzchar(u$titular_id_manzana)) row else NULL) else filas_rem[[u$reemplazo_id_manzana]]
    meta <- .monitoreo_int(row$meta %||% row$entrevistas, NA_integer_)
    suma_fuera <- u$cuentan > u$casos_en_uso
    validas <- as.integer(u$cuentan)
    out <- base
    out$ump <- row$ump %||% base$ump
    out$hoja_num <- row$hoja_num %||% base$hoja_num
    out$meta <- meta
    out$entrevistas <- meta
    out$validas <- validas
    # "Total" de la hoja del cliente: sin este campo la hoja buscaba "total" por subcadena y en la fila del reemplazo
    # leía `replacement_total` (1); en la titular caía a las válidas. Se publica igual que la titular: las que cuentan.
    out$total <- validas
    if (suma_fuera && is.list(fuera)) out$revision <- as.integer(.monitoreo_int(base$revision, 0L) + .monitoreo_int(fuera$revision, 0L))
    out$avance_pct <- if (is.finite(meta) && meta > 0) round(100 * validas / meta, 1) else NA_real_
    out$brecha <- if (is.finite(meta)) as.integer(max(0L, meta - validas)) else NA_integer_
    resp <- monitoreo_territorial_ump_responsable(u)
    if (nzchar(resp)) out$responsable <- resp
    out$ump_id <- u$ump_id
    out$manzana_en_uso <- u$manzana_en_uso
    out$en_uso_tipo <- u$en_uso_tipo
    out$en_uso_rotulo <- u$en_uso_rotulo
    out$sustitucion_origen <- u$sustitucion_origen
    out$titular_id_manzana <- u$titular_id_manzana
    out$reemplazo_id_manzana <- u$reemplazo_id_manzana
    out$validas_en_uso <- u$casos_en_uso
    out$validas_fuera_de_uso <- u$casos_fuera_de_uso
    out$validas_no_elegidas <- u$casos_no_elegidos
    out$consulta_manzanas <- u$consulta
    out$encuestador_asignado <- u$encuestador
    out$llegaron <- u$llegaron
    out$llegaron_texto <- u$llegaron_texto
    out$avisos_manzana <- u$avisos
    out
  }
  filas <- lapply(block_progress, function(row) {
    u <- de_ump[[.mtmu_chr(row$id_manzana)]]
    if (is.null(u)) row else anotar(row, u)
  })
  # Revisión de Z24 (M2): un reemplazo sin titular en la muestra es su propia UMP y también tiene fila; sin ella sus
  # casos desaparecían de la suma por UMP.
  vistos <- vapply(block_progress, function(r) .mtmu_chr(r$id_manzana), "")
  for (u in uso$ump) {
    if (u$ump_id %in% vistos || nzchar(u$titular_id_manzana)) next
    fila <- filas_rem[[u$manzana_en_uso]]
    if (is.list(fila)) filas[[length(filas) + 1L]] <- anotar(fila, u)
  }
  filas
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

#' La regla de la UMP sobre los bloques del avance de cuota (Faltante): la misma `monitoreo_territorial_ump_regla()`
#' que el avance, sobre las válidas de cada bloque. Pura.
#' @param items bloques de la UMP (listas con `id_manzana`, `tipo_manzana`, `validas`, `replacement_order`).
#' @param ump_id el id de la titular.
#' @param context el contexto territorial (`context$manzana_uso`).
#' @return list(indice, en_uso_id, fuera_id, cuentan, suma_fuera, decision, origen, no_elegidos).
#' @keywords internal
monitoreo_territorial_ump_regla_items <- function(items, ump_id, context = list()) {
  if (!length(items)) return(list(indice = 1L, en_uso_id = "", fuera_id = "", cuentan = 0L, suma_fuera = FALSE,
                                  decision = "", origen = "sin_sustitucion", no_elegidos = 0L))
  tipo <- vapply(items, function(x) .mtmu_chr(x$tipo_manzana, "titular"), "")
  ids <- vapply(items, function(x) .mtmu_chr(x$id_manzana), "")
  validas <- vapply(items, function(x) .monitoreo_int(x$validas, 0L), 0L)
  orden <- vapply(items, function(x) .monitoreo_int(x$replacement_order, NA_integer_), 0L)
  i_t <- which(tipo != "reemplazo")
  i_r <- which(tipo == "reemplazo")
  i_r <- i_r[order(is.na(orden[i_r]), orden[i_r], ids[i_r])]
  tit <- if (length(i_t)) i_t[[1]] else 0L
  rg <- monitoreo_territorial_ump_regla(ump_id, if (tit) ids[[tit]] else "", ids[i_r], if (tit) validas[[tit]] else 0L,
                                        validas[i_r], (context %||% list())$manzana_uso %||% list())
  indice <- match(rg$en_uso_id, ids)
  if (is.na(indice)) indice <- if (tit) tit else 1L
  list(indice = as.integer(indice), en_uso_id = rg$en_uso_id, fuera_id = rg$fuera_id, cuentan = rg$cuentan,
       suma_fuera = rg$suma_fuera && rg$n_fuera > 0L, decision = rg$decision_val, origen = rg$origen,
       no_elegidos = rg$no_elegidos)
}

#' Índice de la manzana en uso dentro de los bloques de una UMP del avance de cuota (la regla única). Pura.
#' @keywords internal
monitoreo_territorial_ump_en_uso_indice <- function(items, ump_id, context = list()) {
  monitoreo_territorial_ump_regla_items(items, ump_id, context)$indice
}

#' Válidas de la UMP en el avance de cuota: las que cuentan según la regla única (sin los reemplazos no elegidos). Pura.
#' @keywords internal
monitoreo_territorial_ump_en_uso_validas <- function(items, selected_idx, ump_id, context = list()) {
  monitoreo_territorial_ump_regla_items(items, ump_id, context)$cuentan
}

#' Marca un bloque del avance de cuota con su UMP, si es la manzana en uso, si sus casos están reservados para
#' subsanación y si aún suman a la manzana en uso (lo llama el avance de cuota en una línea).
#' @param item bloque del avance de cuota.
#' @param selected_id id de la manzana en uso de su UMP.
#' @param context el contexto territorial (`context$manzana_uso`).
#' @param grupos los `ump_groups` del avance de cuota (con `manzana_fuera_de_uso`, `cuenta_fuera`, `decision_manzanas`).
#' @keywords internal
monitoreo_territorial_ump_marcar_bloque <- function(item, selected_id, context = list(), grupos = NULL) {
  item$operational_group_selected <- identical(.mtmu_chr(item$id_manzana), .mtmu_chr(selected_id))
  item$ump_id <- monitoreo_territorial_ump_clave(item)
  g <- NULL
  for (x in grupos %||% list()) if (identical(.mtmu_chr(x$ump_id), item$ump_id)) { g <- x; break }
  if (is.null(g)) {
    dec <- ((context %||% list())$manzana_uso %||% list())$decisiones[[item$ump_id]]
    item$manzana_reservada <- !item$operational_group_selected && is.list(dec) && identical(.mtmu_chr(dec$decision), "reservar")
    item$manzana_suma_a_uso <- FALSE
    return(item)
  }
  es_fuera <- !item$operational_group_selected && identical(.mtmu_chr(item$id_manzana), .mtmu_chr(g$manzana_fuera_de_uso))
  item$manzana_reservada <- es_fuera && identical(.mtmu_chr(g$decision_manzanas), "reservar")
  item$manzana_suma_a_uso <- es_fuera && isTRUE(g$cuenta_fuera)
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

.mtmu_unir_filas <- function(a, b) {
  a <- if (is.data.frame(a)) lapply(seq_len(nrow(a)), function(i) as.list(a[i, , drop = FALSE])) else a %||% list()
  b <- if (is.data.frame(b)) lapply(seq_len(nrow(b)), function(i) as.list(b[i, , drop = FALSE])) else b %||% list()
  lab <- function(x) .mtmu_chr(x$label %||% x$name)
  logrado <- function(x) .monitoreo_int(x$achieved %||% x$observed %||% x$validas, 0L)
  extra <- stats::setNames(vapply(b, logrado, 0L), vapply(b, lab, ""))
  lapply(a, function(x) {
    if (!is.list(x)) return(x)
    k <- lab(x)
    sumar <- if (k %in% names(extra)) extra[[k]] else 0L
    meta <- .monitoreo_int(x$target %||% x$meta, NA_integer_)
    x$achieved <- as.integer(logrado(x) + sumar)
    if (is.finite(meta)) x$missing <- as.integer(max(0L, meta - x$achieved))
    x
  })
}

#' El bloque sobre el que se mide el déficit de subsanación (revisión de Z24, M4). Pura.
#'
#' NULL si el bloque no mide déficit (no es la manzana en uso). Si los casos de la manzana fuera de uso aún suman a la
#' UMP (consulta pendiente o "complementar"), el déficit se mide sobre la unión: las filas de sexo, edad y cruce suman
#' lo logrado en las dos manzanas y lo que falta se recalcula contra la meta de la manzana en uso.
#' @param block el bloque del avance de cuota.
#' @param blocks todos los bloques (marcados por `monitoreo_territorial_ump_marcar_bloque()`).
#' @return el bloque (unido si corresponde) o NULL.
#' @keywords internal
monitoreo_territorial_bloque_deficit <- function(block, blocks) {
  if (!monitoreo_territorial_manzana_mide_deficit(block)) return(NULL)
  uid <- .mtmu_chr(block$ump_id)
  if (!nzchar(uid)) return(block)
  otros <- Filter(function(b) is.list(b) && identical(.mtmu_chr(b$ump_id), uid) && isTRUE(b$manzana_suma_a_uso), blocks)
  if (!length(otros)) return(block)
  for (o in otros) {
    for (campo in c("sex", "age", "cross")) if (length(block[[campo]])) block[[campo]] <- .mtmu_unir_filas(block[[campo]], o[[campo]])
    block$validas <- as.integer(.monitoreo_int(block$validas, 0L) + .monitoreo_int(o$validas, 0L))
  }
  meta <- .monitoreo_int(block$target, NA_integer_)
  if (is.finite(meta)) block$missing_total <- as.integer(max(0L, meta - block$validas))
  faltan <- function(rows) sum(vapply(rows %||% list(), function(x) if (is.list(x)) .monitoreo_int(x$missing, 0L) else 0L, 0L))
  if (.monitoreo_int(block$missing_total, 0L) <= 0L && faltan(block$sex) <= 0L && faltan(block$age) <= 0L && faltan(block$cross) <= 0L) {
    block$status <- "complete"
  }
  block$deficit_sobre_union <- TRUE
  block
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

# Las consultas abiertas hoy (casos en la titular y en su reemplazo), de la misma lectura que publica el avance.
.mtmu_consultas_de_la_fase <- function(sid, fase) {
  s <- session_get(sid)
  data <- if (is.list(s$monitoreo_snapshot) && is.data.frame(s$monitoreo_snapshot$data)) s$monitoreo_snapshot$data else data.frame()
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  cfg$territorial$active_route_phase <- fase
  context <- .monitoreo_territorial_context(sid, cfg, phase = fase)
  datos <- .monitoreo_territorial_filter_data_for_phase(data, cfg, phase = fase)
  r <- monitoreo_territorial_reportes(datos, cfg, context, report_scope = "advance_summary")
  out <- list()
  for (u in (r$advance$manzana_en_uso %||% list())$ump %||% list()) {
    if (is.list(u$consulta)) out[[u$ump_id]] <- list(manzana_en_uso = u$consulta$manzana_en_uso, manzana_fuera_de_uso = u$consulta$manzana_fuera_de_uso)
  }
  out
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
#' @param consultas consultas abiertas de la fase por `ump_id` (`{manzana_en_uso, manzana_fuera_de_uso}`), de la lectura
#'   vigente de la manzana en uso; NULL si quien llama no la tiene (entonces valen las manzanas del cuerpo).
#' @return lo guardado actualizado.
#' @keywords internal
monitoreo_territorial_manzana_uso_aplicar <- function(fase_guardada, body, umps, consultas = NULL) {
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
    # La decisión se toma sobre un par de manzanas concreto y se guarda con él: si después cambia la manzana en uso,
    # la decisión deja de aplicarse y la consulta vuelve a pendiente (monitoreo_territorial_ump_regla).
    par <- if (is.null(consultas)) list(manzana_en_uso = .mtmu_chr(body$manzana_en_uso), manzana_fuera_de_uso = .mtmu_chr(body$manzana_fuera_de_uso)) else consultas[[ump_id]]
    if (!is.list(par)) {
      stop_api(400, "E_MONITOREO_TERRITORIAL_MANZANA_ACCION_INVALIDA",
               "La UMP no tiene casos en la titular y en su reemplazo: no hay consulta abierta que decidir.",
               details = list(ump_id = ump_id, motivo = "sin_consulta"))
    }
    g$decisiones[[ump_id]] <- list(decision = decision, motivo = motivo, at = ahora,
                                   manzana_en_uso = .mtmu_chr(par$manzana_en_uso), manzana_fuera_de_uso = .mtmu_chr(par$manzana_fuera_de_uso))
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
  consultas <- if (identical(.mtmu_chr(body$accion), "decidir")) .mtmu_consultas_de_la_fase(sid, fase) else NULL
  todo[[fase]] <- monitoreo_territorial_manzana_uso_aplicar(todo[[fase]], body, .mtmu_umps_de_la_fase(sid, fase), consultas)
  session_set(sid, "monitoreo_territorial_manzana_uso", todo)  # literal para el censo de session_schema; marca el proyecto modificado
  .monitoreo_invalidate_dashboard_caches(sid)
  monitoreo_territorial_manzana_uso_get(sid, fase)
}
