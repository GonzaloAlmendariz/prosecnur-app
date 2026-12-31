# =============================================================================
# monitoreo_supervision_dirigida.R — la ronda lleva siempre a los sospechosos
# =============================================================================
#
# Decisión de Gonzalo (2026-11-17): "Que el 30 % aleatorio tenga garantizado
# seleccionar siempre a los sospechosos, los demás completamente aleatorio".
#
#   - Tamaño de la ronda: ceiling(porcentaje × efectivas nuevas). El universo es
#     el de siempre (`.monitoreo_supervision_universo_nuevo`: las efectivas de la
#     plataforma que ninguna ronda tuvo). Porcentaje por defecto: 30 %.
#   - Sospechoso es un caso que nunca fue caso de una ronda guardada y que es:
#       corta               envío efectivo de menos de 5 min, con la regla de
#                           `esEnvioCorto` (respuestasModel.ts): estado de
#                           duración `muy_corto` o `corto`, o menos de 300 s. Un
#                           código con varios envíos es corto si uno lo es;
#       efectiva_sin_envio  la hoja dice Efectivo y la plataforma no tiene envío
#                           (`discrepancias_telefonicas`, sentido hoja_sin_kobo);
#       marcado             lo marcó el analista (monitoreo_supervision_marcados.R)
#                           o lo agregó a mano en el diálogo de la ronda.
#     El código cruzado y la alerta del operador no son sospecha.
#   - Entran todos los sospechosos. El resto del tamaño se sortea con la semilla
#     de la ronda entre las efectivas nuevas que no son sospechosas, por operador
#     y con mínimo uno por operador (P5, `.monitoreo_supervision_sorteo`). Si los
#     sospechosos ya llenan el tamaño, la ronda crece y el sorteo solo pone el
#     mínimo de uno por operador. Con 0 % no se sortea nada.
#   - Cada caso lleva `motivo_seleccion` (el primero en el orden corta,
#     efectiva_sin_envio, marcado; o `aleatorio`) y `motivos` (todos, unidos por
#     "|"). `Origen` sigue diciendo quién lo eligió: `sospecha`, `analista` o
#     `sorteo`.
#
# Una corta que estaba en el universo de una ronda anterior y no salió también
# entra: la ronda garantiza a los sospechosos que nunca se supervisaron.
# =============================================================================

# `sospecha`: sospechoso sin motivo registrado (un caso con Origen "sospecha"
# que perdió su `motivo_seleccion`). La selección nunca lo escribe; existe para
# no leer ese caso como aleatorio.
.MONITOREO_SUPERVISION_MOTIVOS <- c("corta", "efectiva_sin_envio", "marcado", "sospecha", "aleatorio")
.MONITOREO_SUPERVISION_PORCENTAJE_DEFECTO <- 30
.MONITOREO_SUPERVISION_CORTA_SEGUNDOS <- 300
.MONITOREO_SUPERVISION_CASO_BASE <- c("CodPulso", "proGres", "Enumerador", "Categoría", "Fecha Kobo", "Response ID")

# Rótulo de cada motivo, para la pestaña "Ronda N" y los textos del lote.
.MONITOREO_SUPERVISION_MOTIVO_ROTULO <- c(
  corta = "Corta", efectiva_sin_envio = "Efectiva sin envío", marcado = "Marcado por el analista",
  sospecha = "Sospecha sin motivo registrado", aleatorio = "Al azar"
)

#' Corta: la regla de `esEnvioCorto` (respuestasModel.ts), fila por fila.
#' @noRd
.monitoreo_supervision_es_corta <- function(estado, segundos) {
  estado <- tolower(.monitoreo_supervision_texto(estado))
  seg <- suppressWarnings(as.numeric(gsub(",", "", .monitoreo_supervision_texto(segundos), fixed = TRUE)))
  estado %in% c("muy_corto", "corto") | (!is.na(seg) & seg < .MONITOREO_SUPERVISION_CORTA_SEGUNDOS)
}

# TRUE, "TRUE", "Sí": la bandera leída de un bloque o de un data.frame.
.monitoreo_supervision_es_si <- function(x) {
  if (is.logical(x)) return(!is.na(x) & x)
  .monitoreo_text_key(.monitoreo_supervision_texto(x)) %in% c("true", "si", "1")
}

#' Origen de un caso desde su motivo: quién lo eligió.
#' @noRd
.monitoreo_supervision_origen_de_motivo <- function(motivo) {
  out <- rep("sospecha", length(motivo))
  out[motivo == "marcado"] <- "analista"
  out[motivo == "aleatorio"] <- "sorteo"
  out
}

#' Motivo de un caso sin `motivo_seleccion` (ronda guardada antes de la
#' selección dirigida): el agregado a mano es `marcado`, el sospechoso sin
#' detalle es `sospecha` y el resto, `aleatorio`.
#' @noRd
.monitoreo_supervision_motivo_de_origen <- function(origen) {
  origen <- .monitoreo_supervision_texto(origen)
  ifelse(origen == "analista", "marcado", ifelse(origen == "sospecha", "sospecha", "aleatorio"))
}

#' El motivo de cada caso de una ronda: el guardado si es uno conocido; si no
#' (ronda anterior a la selección dirigida), el que dice su Origen.
#' @noRd
.monitoreo_supervision_motivo_de_caso <- function(casos) {
  if (!is.data.frame(casos) || !nrow(casos)) return(character(0))
  guardado <- if ("motivo_seleccion" %in% names(casos)) .monitoreo_supervision_texto(casos$motivo_seleccion) else rep("", nrow(casos))
  origen <- if ("Origen" %in% names(casos)) casos$Origen else rep("", nrow(casos))
  ifelse(guardado %in% .MONITOREO_SUPERVISION_MOTIVOS, guardado, .monitoreo_supervision_motivo_de_origen(origen))
}

#' Casos de `discrepancias_telefonicas` que no son efectivas de la plataforma
#' (no están en `base`): la hoja dice Efectivo sin envío (`Sin envío`) o una
#' efectiva que el supervisor sacó ("No cuenta"). Se pueden marcar; las
#' primeras además son sospechosas.
#' @noRd
.monitoreo_supervision_externos <- function(discrepancias, base) {
  vacia <- data.frame(CodPulso = character(0), proGres = character(0), Enumerador = character(0),
                      `Categoría` = character(0), `Fecha Kobo` = character(0), `Response ID` = character(0),
                      Corta = logical(0), `Sin envío` = logical(0), check.names = FALSE, stringsAsFactors = FALSE)
  if (!is.data.frame(discrepancias) || !nrow(discrepancias)) return(vacia)
  txt <- function(col) if (col %in% names(discrepancias)) .monitoreo_supervision_texto(discrepancias[[col]]) else rep("", nrow(discrepancias))
  cod <- txt("CodPulso")
  sin_envio <- txt("Sentido") == "hoja_sin_kobo"
  # El operador: en la hoja sin envío, su responsable; en la efectiva sacada, quien la envió.
  enumerador <- txt("Enumerador Kobo")
  quien <- ifelse(sin_envio | !nzchar(enumerador), txt("Responsable"), enumerador)
  quien[tolower(quien) %in% .MONITOREO_SIN_RESPONSABLE] <- "Sin enumerador"
  out <- data.frame(
    CodPulso = cod, proGres = txt("proGres"), Enumerador = quien, `Categoría` = txt("Público"),
    `Fecha Kobo` = txt("Fecha Kobo"), `Response ID` = txt("Response ID"), Corta = rep(FALSE, length(cod)),
    `Sin envío` = sin_envio, check.names = FALSE, stringsAsFactors = FALSE
  )
  claves <- .monitoreo_nombre_clave(cod)
  claves_base <- .monitoreo_nombre_clave((base %||% data.frame(CodPulso = character(0)))$CodPulso)
  quedan <- nzchar(claves) & !claves %in% claves_base
  out <- out[quedan, , drop = FALSE]
  # Un caso con dos filas (sacado y sin envío a la vez) cuenta una vez; sin envío manda.
  out <- out[order(!out$`Sin envío`), , drop = FALSE]
  out <- out[!duplicated(.monitoreo_nombre_clave(out$CodPulso)), , drop = FALSE]
  rownames(out) <- NULL
  out
}

#' Todos los casos que una ronda puede llevar: las efectivas de la plataforma
#' (`base`, con su bandera `Corta`) y los externos de la hoja.
#' @noRd
.monitoreo_supervision_conocidos <- function(base, externos = NULL) {
  b <- .monitoreo_supervision_df(base, c(.MONITOREO_SUPERVISION_CASO_BASE, "Corta"))
  b$Corta <- .monitoreo_supervision_es_si(if ("Corta" %in% names(base %||% list())) base$Corta else rep(FALSE, nrow(b)))
  b$`Sin envío` <- rep(FALSE, nrow(b))
  if (!is.data.frame(externos) || !nrow(externos)) return(b)
  e <- .monitoreo_supervision_df(externos, c(.MONITOREO_SUPERVISION_CASO_BASE, "Corta", "Sin envío"))
  e$Corta <- rep(FALSE, nrow(e))
  e$`Sin envío` <- .monitoreo_supervision_es_si(externos$`Sin envío`)
  out <- rbind(b, e)
  rownames(out) <- NULL
  out
}

#' Posición en `conocidos` de cada código pedido: por CodPulso (en clave) o, si
#' no, por Response ID. NA si no está.
#' @noRd
.monitoreo_supervision_ubicar <- function(codigos, conocidos) {
  if (!length(codigos)) return(integer(0))
  claves <- .monitoreo_nombre_clave(conocidos$CodPulso)
  ids <- .monitoreo_supervision_texto(conocidos[["Response ID"]])
  vapply(codigos, function(a) {
    k <- .monitoreo_nombre_clave(a)
    i <- if (nzchar(k)) match(k, claves) else NA_integer_
    if (is.na(i)) {
      j <- which(nzchar(ids) & ids == a)
      i <- if (length(j)) j[[1]] else NA_integer_
    }
    as.integer(i)
  }, integer(1), USE.NAMES = FALSE)
}

#' Claves de los casos que ya salieron en una ronda guardada.
#' @noRd
.monitoreo_supervision_ya_supervisados <- function(guardadas) {
  unique(unlist(lapply(guardadas %||% list(), function(r) .monitoreo_nombre_clave((r$casos %||% data.frame(CodPulso = character(0)))$CodPulso))))
}

#' Selección de la ronda: todos los sospechosos más el sorteo del resto.
#'
#' `universo`: efectivas nuevas (filas de `base`). `n`: tamaño de la ronda.
#' `agregados`: los que el analista agregó en el diálogo; `marcados`: los de la
#' lista de marcados. Devuelve list(casos, reparto) con `casos` en el orden
#' corta, efectiva_sin_envio, marcado, aleatorio; dentro, por operador y código.
#' @noRd
.monitoreo_supervision_seleccion_dirigida <- function(base, universo, guardadas, externos = NULL, agregados = character(0),
                                                       marcados = character(0), n = 0L, semilla = 1L, sortear = TRUE,
                                                       externos_truncados = FALSE) {
  conocidos <- .monitoreo_supervision_conocidos(base, externos)
  claves <- .monitoreo_nombre_clave(conocidos$CodPulso)
  ya <- .monitoreo_supervision_ya_supervisados(guardadas)

  pos_ag <- .monitoreo_supervision_ubicar(agregados, conocidos)
  if (anyNA(pos_ag)) {
    stop_api(400, "E_MONITOREO_SUPERVISION_AGREGADO",
             "Hay casos agregados que no están en el corte: revisa el código o el Response ID.",
             list(no_encontrados = as.list(agregados[is.na(pos_ag)])))
  }
  repetidos <- agregados[claves[pos_ag] %in% ya]
  if (length(repetidos)) {
    stop_api(409, "E_MONITOREO_SUPERVISION_REPETIDO",
             "Hay casos agregados que ya se supervisaron en una ronda anterior: nunca se repite un caso.",
             list(repetidos = as.list(repetidos)))
  }
  # Un marcado que ya salió en una ronda se consume al guardar (no es error).
  marcados <- marcados[!.monitoreo_nombre_clave(marcados) %in% ya]
  pos_mc <- .monitoreo_supervision_ubicar(marcados, conocidos)
  avisos <- character(0)
  # Con la lista de discrepancias en su tope, un marcado que no aparece puede
  # haber quedado fuera del corte de filas: no bloquea la ronda, se avisa y
  # sigue marcado para la siguiente.
  if (anyNA(pos_mc) && isTRUE(externos_truncados)) {
    fuera <- marcados[is.na(pos_mc)]
    avisos <- sprintf(
      "El caso %s está marcado, pero no aparece en el corte y la lista de discrepancias llegó a su tope de %d filas: no entra a esta ronda y sigue marcado.",
      fuera, .MONITOREO_DISCREPANCIAS_MAX_FILAS)
    marcados <- marcados[!is.na(pos_mc)]
    pos_mc <- pos_mc[!is.na(pos_mc)]
  }
  if (anyNA(pos_mc)) {
    stop_api(409, "E_MONITOREO_SUPERVISION_MARCADO_AUSENTE",
             paste("Hay casos marcados para supervisar que ya no están en el corte (ni entre las efectivas ni en la hoja):",
                   "quítalos de la lista de marcados o revisa la sincronización."),
             list(ausentes = as.list(marcados[is.na(pos_mc)])))
  }

  nuevo <- nzchar(claves) & !claves %in% ya
  marca <- seq_len(nrow(conocidos)) %in% c(pos_ag, pos_mc)
  corta <- conocidos$Corta & nuevo
  sin_envio <- conocidos$`Sin envío` & nuevo
  marca <- marca & nuevo
  sospecha <- corta | sin_envio | marca
  motivos <- vapply(which(sospecha), function(i) {
    paste(.MONITOREO_SUPERVISION_MOTIVOS[1:3][c(corta[[i]], sin_envio[[i]], marca[[i]])], collapse = "|")
  }, character(1))
  sos <- conocidos[sospecha, .MONITOREO_SUPERVISION_CASO_BASE, drop = FALSE]
  sos$motivos <- motivos
  sos$motivo_seleccion <- sub("\\|.*$", "", motivos)
  sos <- sos[!duplicated(claves[sospecha]), , drop = FALSE]

  # Relleno al azar: las efectivas nuevas que no son sospechosas.
  claves_universo <- .monitoreo_nombre_clave(universo$CodPulso)
  resto <- universo[!claves_universo %in% claves[sospecha], , drop = FALSE]
  faltan <- max(0L, as.integer(n) - nrow(sos))
  reparto <- data.frame(Enumerador = character(0), Efectivas = integer(0), Casos = integer(0), `Mínimo` = logical(0),
                        check.names = FALSE, stringsAsFactors = FALSE)
  azar <- resto[0, .MONITOREO_SUPERVISION_CASO_BASE, drop = FALSE]
  if (isTRUE(sortear) && nrow(resto)) {
    # Con el tamaño lleno, `max(faltan, 1)` deja un caso por operador: el reparto
    # proporcional de 1 más el mínimo de P5. Todos esos casos son por el mínimo.
    sorteo <- .monitoreo_supervision_sorteo(resto, max(faltan, 1L), semilla)
    if (faltan == 0L) sorteo$reparto$`Mínimo` <- rep(TRUE, nrow(sorteo$reparto))
    reparto <- sorteo$reparto
    azar <- resto[sorteo$elegidas, .MONITOREO_SUPERVISION_CASO_BASE, drop = FALSE]
  }
  azar$motivos <- rep("aleatorio", nrow(azar))
  azar$motivo_seleccion <- rep("aleatorio", nrow(azar))

  casos <- rbind(sos, azar)
  casos$Origen <- .monitoreo_supervision_origen_de_motivo(casos$motivo_seleccion)
  rango <- match(casos$motivo_seleccion, .MONITOREO_SUPERVISION_MOTIVOS)
  casos <- casos[order(rango, casos$Enumerador, casos$CodPulso), , drop = FALSE]
  rownames(casos) <- NULL
  list(casos = casos, reparto = reparto, avisos = avisos)
}

#' Reparto por operador que se muestra de una ronda. En una ronda dirigida,
#' todos sus casos por operador (`Casos`), partidos en `Por sospecha` y
#' `Al azar`; `Efectivas` y `Mínimo` son los del sorteo (efectivas nuevas no
#' sospechosas del operador, 0 si el operador solo tiene sospechosos). Una
#' ronda al azar devuelve su reparto del sorteo tal cual, con los casos al azar.
#' @noRd
.monitoreo_supervision_reparto_de_ronda <- function(r) {
  cols <- c("Enumerador", "Efectivas", "Casos", "Mínimo")
  sorteo <- .monitoreo_supervision_df(r$reparto, cols)
  sorteo$Efectivas <- as.integer(sorteo$Efectivas)
  sorteo$Casos <- as.integer(sorteo$Casos)
  sorteo$`Mínimo` <- as.logical(sorteo$`Mínimo`)
  if (!identical(r$seleccion, "dirigida")) {
    sorteo$`Por sospecha` <- rep(0L, nrow(sorteo))
    sorteo$`Al azar` <- sorteo$Casos
    return(sorteo)
  }
  casos <- r$casos
  enumerador <- .monitoreo_supervision_texto(if (is.data.frame(casos)) casos$Enumerador else character(0))
  enumerador[!nzchar(enumerador)] <- "Sin enumerador"
  azar <- .monitoreo_supervision_motivo_de_caso(casos) == "aleatorio"
  nombres <- unique(c(enumerador, sorteo$Enumerador))
  if (!length(nombres)) {
    return(data.frame(Enumerador = character(0), Efectivas = integer(0), Casos = integer(0), `Mínimo` = logical(0),
                      `Por sospecha` = integer(0), `Al azar` = integer(0), check.names = FALSE, stringsAsFactors = FALSE))
  }
  i <- match(nombres, sorteo$Enumerador)
  out <- data.frame(
    Enumerador = nombres,
    Efectivas = ifelse(is.na(i), 0L, sorteo$Efectivas[i]),
    Casos = vapply(nombres, function(e) sum(enumerador == e), integer(1), USE.NAMES = FALSE),
    `Mínimo` = ifelse(is.na(i), FALSE, sorteo$`Mínimo`[i]),
    `Por sospecha` = vapply(nombres, function(e) sum(enumerador == e & !azar), integer(1), USE.NAMES = FALSE),
    `Al azar` = vapply(nombres, function(e) sum(enumerador == e & azar), integer(1), USE.NAMES = FALSE),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  out <- out[order(-out$Casos, out$Enumerador), , drop = FALSE]
  rownames(out) <- NULL
  out
}

#' Los casos que ya salieron en una ronda guardada, con su número: el frente
#' los muestra como "Ronda N" en vez de ofrecer marcarlos.
#' @noRd
.monitoreo_supervision_supervisados <- function(rondas) {
  out <- list()
  for (r in rondas %||% list()) {
    cod <- .monitoreo_supervision_texto((r$casos %||% data.frame(CodPulso = character(0)))$CodPulso)
    for (c in cod[nzchar(cod)]) out[[length(out) + 1L]] <- list(codigo = c, ronda = as.integer(r$numero))
  }
  out
}

#' Casos por motivo de selección (el primero de cada caso). Una sola cuenta
#' para el bloque de rondas, la vista previa y el criterio del lote.
#' @noRd
.monitoreo_supervision_conteo_motivos <- function(casos) {
  motivo <- .monitoreo_supervision_motivo_de_caso(casos)
  stats::setNames(vapply(.MONITOREO_SUPERVISION_MOTIVOS, function(m) as.integer(sum(motivo == m)), integer(1)),
                  .MONITOREO_SUPERVISION_MOTIVOS)
}

#' Marcados que además son cortos o sin envío. El conteo por motivo los cuenta
#' como sospechosos (una vez por caso), así que sin esta cifra la vista previa
#' decía "0 marcados" con casos marcados dentro de la ronda.
#' @noRd
.monitoreo_supervision_marcados_con_sospecha <- function(casos) {
  motivos <- .monitoreo_supervision_texto(casos$motivos)
  as.integer(sum(grepl("|marcado", motivos, fixed = TRUE)))
}

#' "12 por sospecha (5 cortas, 4 sin envío, 3 marcados) y 30 al azar". Un
#' sospechoso sin motivo registrado se suma a los de sospecha y se nombra aparte.
#' @noRd
.monitoreo_supervision_linea_motivos <- function(conteo) {
  plural <- function(k, uno, varios) sprintf("%d %s", as.integer(k), if (k == 1L) uno else varios)
  sin_detalle <- as.integer(conteo[["sospecha"]] %||% 0L)
  sospecha <- sum(conteo[c("corta", "efectiva_sin_envio", "marcado")]) + sin_detalle
  sprintf("%s por sospecha (%s, %d sin envío, %s%s) y %d al azar",
          if (sospecha) as.character(sospecha) else "Ninguno",
          plural(conteo[["corta"]], "corta", "cortas"), as.integer(conteo[["efectiva_sin_envio"]]),
          plural(conteo[["marcado"]], "marcado", "marcados"),
          if (sin_detalle) sprintf(", %d sin motivo registrado", sin_detalle) else "",
          as.integer(conteo[["aleatorio"]]))
}

# Base y casos de la hoja por corte. La clave es la del estado derivado
# (`monitoreo_state_derived_key`: datos, configuración y fuentes); las rondas no
# entran porque el contexto las quita del cfg antes de armar los bloques.
.monitoreo_supervision_corte_cache <- new.env(parent = emptyenv())

#' Suelta la caché por corte de una sesión (o de todas). La llaman la
#' invalidación general del dashboard (monitoreo_perf.R) y `session_delete`.
#' @noRd
monitoreo_supervision_corte_invalidate <- function(sid = NULL) {
  if (is.null(sid)) {
    rm(list = ls(envir = .monitoreo_supervision_corte_cache), envir = .monitoreo_supervision_corte_cache)
  } else {
    clave <- .monitoreo_scalar(sid, "")
    if (nzchar(clave) && exists(clave, envir = .monitoreo_supervision_corte_cache, inherits = FALSE)) {
      rm(list = clave, envir = .monitoreo_supervision_corte_cache)
    }
  }
  invisible(NULL)
}

#' Los bloques `supervision_base` y `discrepancias_telefonicas` del reporte
#' que el estado ya armó para este corte (`monitoreo_dashboard_cache_<scope>`
#' de la sesión, o el del snapshot), si su token es el que el estado calcularía
#' hoy. NULL si ninguno sirve, o si el reporte es anterior a la bandera `Corta`.
#' @noRd
.monitoreo_supervision_bloques_del_dashboard <- function(sid, s, derived) {
  if (!is.list(s) || !is.list(derived)) return(NULL)
  snapshot <- s$monitoreo_snapshot %||% list()
  # El token se calcula como en `.monitoreo_state_payload`: con las rondas en el cfg.
  cfg <- .monitoreo_supervision_rondas_en_cfg(derived$cfg, s)
  route_sig <- tryCatch(.monitoreo_territorial_route_sig(sid, cfg), error = function(e) "")
  campos <- grep("^monitoreo_dashboard_cache_[a-z_]+$", names(s), value = TRUE)
  campos <- campos[!startsWith(campos, "monitoreo_dashboard_cache_token")]
  candidatos <- lapply(campos, function(campo) {
    scope <- sub("^monitoreo_dashboard_cache_", "", campo)
    list(dashboard = s[[campo]], token = s[[paste0("monitoreo_dashboard_cache_token_", scope)]], scope = scope)
  })
  if (is.list(snapshot$dashboard)) {
    candidatos <- c(candidatos, list(list(dashboard = snapshot$dashboard, token = snapshot$dashboard_cache_token,
                                          scope = .monitoreo_scalar(snapshot$dashboard_report_scope, "full"))))
  }
  for (candidato in candidatos) {
    token <- .monitoreo_scalar(candidato$token, "")
    if (!nzchar(token) || !is.list(candidato$dashboard)) next
    esperado <- tryCatch(.monitoreo_dashboard_cache_token(snapshot, derived$display_data, cfg, report_scope = candidato$scope,
                                                          route_sig = route_sig), error = function(e) "")
    if (!identical(token, esperado)) next
    bloques <- unlist(lapply((candidato$dashboard$acreditacion_reports %||% list())$sheets %||% list(),
                             function(hoja) hoja$blocks), recursive = FALSE)
    de <- function(id) Filter(function(b) is.list(b) && identical(b$id, id), bloques)
    base <- de("supervision_base")
    disc <- de("discrepancias_telefonicas")
    if (!length(base) || !length(disc) || !"Corta" %in% unlist(base[[1]]$columns)) next
    return(list(base = base[[1]]$rows, disc = disc[[1]]$rows, scope = candidato$scope))
  }
  NULL
}

#' Base de la supervisión, casos de la hoja y avisos del corte. Primero la
#' caché en memoria; luego el reporte ya armado del corte; solo si ninguno
#' sirve, rehace el reporte telefónico.
#' @noRd
.monitoreo_supervision_corte <- function(sid, clave, data, cfg, s = NULL, derived = NULL) {
  sid <- .monitoreo_scalar(sid, "")
  guardado <- if (nzchar(sid)) get0(sid, envir = .monitoreo_supervision_corte_cache, inherits = FALSE) else NULL
  if (nzchar(clave) && is.list(guardado) && identical(guardado$clave, clave)) return(guardado$corte)
  filas <- .monitoreo_supervision_bloques_del_dashboard(sid, s, derived)
  origen <- if (is.null(filas)) "rehecho" else paste0("dashboard:", filas$scope)
  if (is.null(filas)) {
    # En el multiactor, los bloques telefónicos salen solo de los públicos con canal telefónico (como en su reporte).
    perfil <- cfg$monitoreo_profile %||% list()
    bloques <- .monitoreo_report_phone_blocks(.monitoreo_report_phone_scope_data(data, perfil, cfg), perfil, cfg)
    de <- function(id) {
      b <- Filter(function(x) identical(x$id, id), bloques)
      if (length(b)) b[[1]]$rows else list()
    }
    filas <- list(base = de("supervision_base"), disc = de("discrepancias_telefonicas"))
  }
  base <- .monitoreo_supervision_df(filas$base, c(.MONITOREO_SUPERVISION_CASO_BASE, "Corta"))
  base$Corta <- .monitoreo_supervision_es_si(base$Corta)
  disc <- .monitoreo_supervision_df(filas$disc, c("Sentido", "CodPulso", "proGres", "Responsable", "Fecha Kobo", "Enumerador Kobo", "Response ID", "Público"))
  truncado <- nrow(disc) >= .MONITOREO_DISCREPANCIAS_MAX_FILAS
  avisos <- if (truncado) {
    sprintf("La lista de discrepancias llegó a su tope de %d filas: puede haber efectivas sin envío que no entren como sospechosas.",
            .MONITOREO_DISCREPANCIAS_MAX_FILAS)
  } else character(0)
  corte <- list(base = base, externos = .monitoreo_supervision_externos(disc, base), avisos = avisos,
                truncado = truncado, origen = origen)
  if (nzchar(sid) && nzchar(clave)) assign(sid, list(clave = clave, corte = corte), envir = .monitoreo_supervision_corte_cache)
  corte
}

#' Vista previa de la ronda siguiente: la misma selección que guardaría
#' `.monitoreo_supervision_ronda_nueva`, sin guardarla.
#' @noRd
.monitoreo_supervision_previa <- function(ctx, porcentaje = NULL, agregados = character(0), marcados = character(0), semilla = NULL,
                                          corte = NULL) {
  pct <- if (is.null(porcentaje)) .MONITOREO_SUPERVISION_PORCENTAJE_DEFECTO else porcentaje
  ronda <- .monitoreo_supervision_ronda_nueva(ctx$base, ctx$rondas, ctx$cfg, porcentaje = pct, agregados = agregados,
                                              semilla = semilla, externos = ctx$externos, marcados = marcados,
                                              externos_truncados = isTRUE(ctx$truncado), corte = corte,
                                              numero = length(ctx$rondas_todas %||% ctx$rondas) + 1L)
  conteo <- .monitoreo_supervision_conteo_motivos(ronda$casos)
  list(
    numero = ronda$numero, porcentaje = ronda$porcentaje, universo = ronda$universo, tamano = ronda$cantidad,
    casos = nrow(ronda$casos), por_motivo = as.list(conteo),
    marcados_con_sospecha = .monitoreo_supervision_marcados_con_sospecha(ronda$casos), reparto = .monitoreo_report_records(ronda$reparto),
    avisos = as.list(c(ctx$avisos %||% character(0), ronda$avisos %||% character(0)))
  )
}
