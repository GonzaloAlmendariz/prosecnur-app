# =============================================================================
# monitoreo_supervision_rondas.R — rondas de supervisión del telefónico
# =============================================================================
#
# Decisiones de Gonzalo en docs/qa/revamp-monitoreo/procedimientos-respondidos.md,
# «Telefónico: rondas de supervisión» (2026-10-24):
#   - Cada ronda sale SOLO de las efectivas nuevas: el universo de la ronda N
#     son las efectivas que ninguna ronda anterior tuvo en su universo (las
#     llegadas desde la ronda N−1). Nunca se repite un caso. Se cuenta por
#     llegada y no por la fecha de Kobo: una efectiva subida tarde con fecha
#     anterior al corte también entra, en vez de quedar sin supervisar nunca.
#   - Tamaño: un porcentaje del universo de la ronda (30 % por defecto). Desde
#     el 2026-11-17 la ronda lleva siempre a los sospechosos (cortas, efectivas
#     sin envío y marcados por el analista) y sortea el resto por enumerador con
#     mínimo 1: monitoreo_supervision_dirigida.R. Origen = "sospecha",
#     "analista" o "sorteo"; `motivo_seleccion` y `motivos` dicen por qué.
#   - La ronda queda guardada y numerada (Ronda 1, 2, 3…), con fecha, semilla,
#     universo, porcentaje y casos, en la clave de sesión
#     `monitoreo_supervision_rondas` (persistible: viaja en el .pulso). No se
#     recalcula: los casos quedan escritos.
#   - Se publica a la hoja de supervisión (fuente con rol `supervision`) en su
#     propia pestaña «Ronda N». Nunca toca otras pestañas ni reescribe una
#     ronda publicada.
#
# Migración: un proyecto sin rondas guardadas sigue mostrando la Ronda 1 sin
# guardar (`.monitoreo_supervision_ronda_virtual`: el sorteo de supervision_n
# sobre todas las efectivas, el mismo de antes). Generar la primera ronda sin
# porcentaje la guarda tal cual (misma semilla, mismos casos); con porcentaje,
# la Ronda 1 sale del porcentaje sobre todas las efectivas.
#
# Clave de sesión `monitoreo_supervision_rondas`:
#   list(schema = "monitoreo_supervision_rondas_v1", rondas = list(<ronda>…))
#   <ronda> = list(numero, generada_el, semilla, porcentaje, cantidad, universo,
#                  corte_anterior, corte, universo_claves, casos, reparto,
#                  seleccion, publicada)
#   `corte_id`, `corte_campana`, `corte_desde`, `corte_hasta`: el corte de
#   Material (ADR 0155 §2) cuyas encuestas se eligieron; vacíos sin corte.
#   `seleccion`: "dirigida" (sospechosos más sorteo) o "sorteo" (las rondas
#   guardadas antes; sus casos sin `motivo_seleccion` se leen como
#   "aleatorio", o "marcado" si el analista los agregó a mano).
# =============================================================================

.MONITOREO_SUPERVISION_RONDAS_SCHEMA <- "monitoreo_supervision_rondas_v1"
.MONITOREO_SUPERVISION_CASO_COLS <- c("N", "CodPulso", "proGres", "Enumerador", "Categoría", "Fecha Kobo", "Response ID", "Origen",
                                      "motivo_seleccion", "motivos")

.monitoreo_supervision_df <- function(x, cols) {
  if (is.data.frame(x)) df <- x
  else if (is.list(x) && length(x)) df <- do.call(rbind, lapply(x, function(r) as.data.frame(r, check.names = FALSE, stringsAsFactors = FALSE)))
  else df <- data.frame()
  out <- lapply(cols, function(c) if (c %in% names(df)) df[[c]] else rep(if (nrow(df)) "" else character(0), nrow(df)))
  as.data.frame(stats::setNames(out, cols), check.names = FALSE, stringsAsFactors = FALSE)
}

#' Rondas guardadas, normalizadas y en orden. Acepta la clave de sesión
#' entera o solo su lista de rondas. Descarta lo que no tiene número.
#' @noRd
.monitoreo_supervision_rondas_normalizar <- function(x) {
  rondas <- if (is.list(x) && !is.null(x$rondas)) x$rondas else x
  if (!is.list(rondas) || !length(rondas)) return(list())
  out <- lapply(rondas, function(r) {
    if (!is.list(r)) return(NULL)
    numero <- .monitoreo_int(r$numero, NA_integer_)
    if (is.na(numero) || numero < 1L) return(NULL)
    casos <- .monitoreo_supervision_df(r$casos, .MONITOREO_SUPERVISION_CASO_COLS)
    casos$N <- as.integer(casos$N)
    # Ronda anterior a la selección dirigida: sin motivo, se lee del Origen.
    casos$motivo_seleccion <- .monitoreo_supervision_motivo_de_caso(casos)
    sin_lista <- !nzchar(.monitoreo_supervision_texto(casos$motivos))
    casos$motivos[sin_lista] <- casos$motivo_seleccion[sin_lista]
    reparto <- .monitoreo_supervision_df(r$reparto, c("Enumerador", "Efectivas", "Casos", "Mínimo"))
    reparto$Efectivas <- as.integer(reparto$Efectivas)
    reparto$Casos <- as.integer(reparto$Casos)
    reparto$`Mínimo` <- as.logical(reparto$`Mínimo`)
    porcentaje <- suppressWarnings(as.numeric(.monitoreo_scalar(r$porcentaje, NA)))
    list(
      numero = numero, guardada = TRUE,
      generada_el = .monitoreo_scalar(r$generada_el, ""),
      semilla = .monitoreo_int(r$semilla, NA_integer_),
      porcentaje = porcentaje,
      cantidad = .monitoreo_int(r$cantidad, 0L),
      universo = .monitoreo_int(r$universo, 0L),
      corte_anterior = .monitoreo_scalar(r$corte_anterior, ""),
      corte = .monitoreo_scalar(r$corte, ""),
      universo_claves = unique(.monitoreo_chr_vec(r$universo_claves)),
      casos = casos, reparto = reparto,
      seleccion = if (identical(.monitoreo_scalar(r$seleccion, ""), "dirigida")) "dirigida" else "sorteo",
      # El corte de Material del que salió la ronda (etapa 6); vacío en las rondas sin corte.
      corte_id = .monitoreo_scalar(r$corte_id, ""), corte_campana = .monitoreo_scalar(r$corte_campana, ""),
      corte_desde = .monitoreo_scalar(r$corte_desde, ""), corte_hasta = .monitoreo_scalar(r$corte_hasta, ""),
      # Multiactor: el público de la ronda (su Actor); vacío en el telefónico.
      publico = .monitoreo_scalar(r$publico, ""),
      publicada = if (is.list(r$publicada) && length(r$publicada)) list(
        en = .monitoreo_scalar(r$publicada$en, ""),
        spreadsheet_id = .monitoreo_scalar(r$publicada$spreadsheet_id, ""),
        pestana = .monitoreo_scalar(r$publicada$pestana, ""),
        filas = .monitoreo_int(r$publicada$filas, 0L)
      ) else NULL,
      resultados = .monitoreo_supervision_resultados_normalizar(r$resultados)
    )
  })
  out <- Filter(Negate(is.null), out)
  out[order(vapply(out, function(r) r$numero, integer(1)))]
}

# Lectura de la pestaña «Ronda N»: estado (`leida` | `pestana_borrada` |
# `sin_pestana`), cuándo y sus filas (sin nombre ni teléfonos).
.MONITOREO_SUPERVISION_LECTURA_ESTADOS <- c("leida", "pestana_borrada", "sin_pestana")
.MONITOREO_SUPERVISION_NO_GUARDAR <- c("Nombre", "Telefono_final", "Teléfono final", "Tef1", "Tef2", "Tef3")

.monitoreo_supervision_resultados_normalizar <- function(x) {
  if (!is.list(x) || !length(x)) return(NULL)
  estado <- .monitoreo_scalar(x$estado, "")
  if (!estado %in% .MONITOREO_SUPERVISION_LECTURA_ESTADOS) return(NULL)
  filas <- if (is.data.frame(x$filas)) x$filas else .monitoreo_supervision_df(x$filas, unique(unlist(lapply(x$filas %||% list(), names))))
  filas <- filas[, !.monitoreo_text_key(names(filas)) %in% .monitoreo_text_key(.MONITOREO_SUPERVISION_NO_GUARDAR), drop = FALSE]
  list(estado = estado, leido_el = .monitoreo_scalar(x$leido_el, ""), pestana = .monitoreo_scalar(x$pestana, ""), filas = filas)
}

# Valores de una pestaña (lista de filas de la API) → data.frame de texto.
.monitoreo_supervision_tabla_pestana <- function(values) {
  values <- values %||% list()
  if (length(values) < 1L) return(data.frame())
  cabecera <- trimws(vapply(values[[1]], function(v) .monitoreo_scalar(v, ""), character(1)))
  if (!length(cabecera)) return(data.frame())
  cuerpo <- values[-1]
  cols <- lapply(seq_along(cabecera), function(j) vapply(cuerpo, function(fila) {
    if (length(fila) >= j) .monitoreo_scalar(fila[[j]], "") else ""
  }, character(1)))
  out <- as.data.frame(stats::setNames(cols, make.unique(ifelse(nzchar(cabecera), cabecera, "columna"))),
                       check.names = FALSE, stringsAsFactors = FALSE)
  out[apply(out, 1, function(f) any(nzchar(f))), , drop = FALSE]
}

#' Lee todas las pestañas «Ronda N» del libro de supervisión y deja en cada
#' ronda guardada sus resultados. Una ronda publicada cuya pestaña ya no
#' está queda `pestana_borrada` y genera un aviso. Devuelve list(rondas,
#' avisos, leidas).
#' @noRd
.monitoreo_supervision_leer_pestanas <- function(spreadsheet_id, rondas, ahora = .monitoreo_now_iso()) {
  google <- function(expr) tryCatch(expr, error = .monitoreo_sheets_stop)
  base_url <- .monitoreo_sheets_api_base(spreadsheet_id)
  tabs <- names(.monitoreo_sheets_tab_map(google(.monitoreo_sheets_metadata(spreadsheet_id))))
  de_ronda <- tabs[grepl("^Ronda [0-9]+$", tabs)]
  numeros <- vapply(rondas, function(r) r$numero, integer(1))
  avisos <- character(0)
  leidas <- 0L
  for (pestana in de_ronda) {
    n <- as.integer(sub("^Ronda ", "", pestana))
    i <- match(n, numeros)
    if (is.na(i)) {
      avisos <- c(avisos, sprintf("La pestaña «%s» no corresponde a ninguna ronda guardada; no se leyó.", pestana))
      next
    }
    rango <- utils::URLencode(paste0(.monitoreo_sheets_quote_sheet(pestana), "!A1:ZZ"), reserved = TRUE)
    valores <- google(.monitoreo_google_api(paste0(base_url, "/values/", rango)))$values
    rondas[[i]]$resultados <- .monitoreo_supervision_resultados_normalizar(list(
      estado = "leida", leido_el = ahora, pestana = pestana, filas = .monitoreo_supervision_tabla_pestana(valores)
    ))
    leidas <- leidas + 1L
  }
  for (i in seq_along(rondas)) {
    pestana <- sprintf("Ronda %d", rondas[[i]]$numero)
    if (pestana %in% de_ronda) next
    publicada <- is.list(rondas[[i]]$publicada)
    rondas[[i]]$resultados <- list(estado = if (publicada) "pestana_borrada" else "sin_pestana", leido_el = ahora,
                                   pestana = pestana, filas = data.frame())
    if (publicada) {
      avisos <- c(avisos, sprintf(
        "La Ronda %d se publicó en «%s» el %s, pero esa pestaña ya no está en la hoja de supervisión: sus resultados no se pueden leer.",
        rondas[[i]]$numero, rondas[[i]]$publicada$pestana, rondas[[i]]$publicada$en))
    }
  }
  list(rondas = rondas, avisos = avisos, leidas = leidas)
}

#' El estado lee las rondas guardadas de la sesión para el reporte. La clave
#' de sesión es la fuente de verdad; se inyecta al derivar el estado en
#' `cfg$monitoreo_profile$supervision_rondas`, porque el dashboard vuelve a
#' normalizar el config y solo el perfil conserva la clave (ver
#' `.monitoreo_profile_supervision_rondas`). Siempre pisa: sin rondas en la
#' sesión, ninguna copia vieja del perfil sobrevive.
#' @noRd
.monitoreo_supervision_rondas_en_cfg <- function(cfg, s) {
  if (!is.list(cfg)) return(cfg)
  rondas <- .monitoreo_supervision_rondas_normalizar((s %||% list())[["monitoreo_supervision_rondas"]])
  perfil <- cfg$monitoreo_profile %||% list()
  perfil$supervision_rondas <- if (length(rondas)) rondas else NULL
  # Las rondas con base solo en Excel (monitoreo_supervision_base_excel.R): entran al token del reporte, así que
  # generar la base en Sheets o en Excel rehace el aviso.
  excel <- if (length(rondas)) .msbe_bases_excel(s) else list()
  perfil$supervision_bases_excel <- if (length(excel)) excel else NULL
  cfg$monitoreo_profile <- perfil
  cfg
}

#' Rondas que viajan en el perfil normalizado (solo de lectura, inyectadas
#' desde la sesión). Se llama desde `.monitoreo_profile_equivalencias`.
#' @noRd
.monitoreo_profile_supervision_rondas <- function(out, profile) {
  rondas <- .monitoreo_supervision_rondas_normalizar(profile[["supervision_rondas"]])
  if (length(rondas)) out[["supervision_rondas"]] <- rondas
  if (is.list(profile[["supervision_bases_excel"]]) && length(profile[["supervision_bases_excel"]])) {
    out[["supervision_bases_excel"]] <- profile[["supervision_bases_excel"]]
  }
  out
}

# Las rondas que lee el reporte, desde el config ya inyectado.
.monitoreo_supervision_rondas_de_cfg <- function(cfg) {
  .monitoreo_supervision_rondas_normalizar(((cfg %||% list())$monitoreo_profile %||% list())$supervision_rondas)
}

#' Bloque `supervision_rondas`, una fila por ronda. `Sorteados` y `Agregados`
#' cuentan por Origen ("sorteo" y "analista"): en una ronda dirigida los casos
#' con Origen "sospecha" no están en ninguna de las dos, así que
#' `Sorteados + Agregados` no suma `Casos`. El desglose completo está en
#' Cortas, Sin envío, Marcados, Sospecha sin motivo y Al azar.
#' @noRd
.monitoreo_supervision_rondas_df <- function(rondas) {
  if (!length(rondas)) {
    return(data.frame(Ronda = integer(0), Guardada = character(0), `Generada el` = character(0), Semilla = integer(0),
                      Porcentaje = numeric(0), Universo = integer(0), `Corte anterior` = character(0), Corte = character(0),
                      Sorteados = integer(0), Agregados = integer(0), Casos = integer(0), `Selección` = character(0),
                      Cortas = integer(0), `Sin envío` = integer(0), Marcados = integer(0), `Sospecha sin motivo` = integer(0),
                      `Al azar` = integer(0),
                      `Publicada en` = character(0),
                      `Publicada el` = character(0), Lectura = character(0), `Leída el` = character(0), `Campaña` = character(0), `Público` = character(0),
                      check.names = FALSE, stringsAsFactors = FALSE))
  }
  do.call(rbind, lapply(rondas, function(r) {
    origen <- .monitoreo_supervision_texto(r$casos$Origen)
    conteo <- .monitoreo_supervision_conteo_motivos(r$casos)
    data.frame(
      Ronda = as.integer(r$numero), Guardada = if (isTRUE(r$guardada)) "Sí" else "No",
      `Generada el` = r$generada_el %||% "", Semilla = as.integer(r$semilla %||% NA_integer_),
      Porcentaje = as.numeric(r$porcentaje %||% NA_real_), Universo = as.integer(r$universo %||% 0L),
      `Corte anterior` = r$corte_anterior %||% "", Corte = r$corte %||% "",
      Sorteados = sum(origen == "sorteo"), Agregados = sum(origen == "analista"), Casos = length(origen),
      `Selección` = if (identical(r$seleccion, "dirigida")) "dirigida" else "sorteo",
      Cortas = conteo[["corta"]], `Sin envío` = conteo[["efectiva_sin_envio"]], Marcados = conteo[["marcado"]],
      `Sospecha sin motivo` = conteo[["sospecha"]], `Al azar` = conteo[["aleatorio"]],
      `Publicada en` = if (is.list(r$publicada)) r$publicada$pestana else "",
      `Publicada el` = if (is.list(r$publicada)) r$publicada$en else "",
      Lectura = if (is.list(r$resultados)) r$resultados$estado else "",
      `Leída el` = if (is.list(r$resultados)) r$resultados$leido_el else "",
      # La campaña telefónica del corte, para que "Ir a Material" abra la suya cuando hay varias ("" si no la trae).
      `Campaña` = .monitoreo_scalar(r$corte_campana, ""),
      `Público` = .monitoreo_scalar(r$publico, ""),
      check.names = FALSE, stringsAsFactors = FALSE
    )
  }))
}

#' Bloque `supervision_avisos`: Ronda y Aviso. Rondas publicadas cuya pestaña
#' se borró de la hoja de supervisión, y rondas guardadas cuya base salió solo
#' en Excel (`bases_excel`, de .msbe_bases_excel()).
#' @noRd
.monitoreo_supervision_avisos_df <- function(rondas, bases_excel = list()) {
  filas <- Filter(Negate(is.null), lapply(rondas, function(r) {
    excel <- if (isTRUE(r$guardada)) .msbe_aviso(r$numero, bases_excel) else NULL
    if (!is.null(excel)) return(data.frame(Ronda = as.integer(r$numero), Aviso = excel, stringsAsFactors = FALSE))
    if (!is.list(r$resultados) || !identical(r$resultados$estado, "pestana_borrada")) return(NULL)
    data.frame(Ronda = as.integer(r$numero), Aviso = sprintf(
      "La Ronda %d se publicó en «%s», pero esa pestaña ya no está en la hoja de supervisión: sus resultados no se pueden leer.",
      r$numero, r$resultados$pestana), stringsAsFactors = FALSE)
  }))
  if (length(filas)) do.call(rbind, filas) else data.frame(Ronda = integer(0), Aviso = character(0), stringsAsFactors = FALSE)
}

# Fecha más reciente de un vector (ISO o dd/mm/aaaa), en ISO; "" si ninguna.
.monitoreo_supervision_fecha_max <- function(x) {
  fechas <- .monitoreo_supervision_fechas(x)
  if (all(is.na(fechas))) return("")
  format(max(fechas, na.rm = TRUE), "%Y-%m-%d")
}

# La fecha de cada valor (ISO o dd/mm/aaaa, con hora o sin ella); NA si no se lee.
.monitoreo_supervision_fechas <- function(x) {
  x <- substr(.monitoreo_supervision_texto(x), 1L, 10L)
  iso <- suppressWarnings(as.Date(x, format = "%Y-%m-%d"))
  dmy <- suppressWarnings(as.Date(x, format = "%d/%m/%Y"))
  iso[is.na(iso)] <- dmy[is.na(iso)]
  iso
}

#' Deja la base, los externos y los marcados en las encuestas de un corte
#' (`corte`: list(id, campana, desde, hasta), fechas ISO inclusivas). Nada se
#' descarta sin decirlo: una efectiva sin fecha legible queda fuera con aviso;
#' una efectiva sin envío (la hoja no trae fecha de encuesta) entra en el corte
#' que se elige, con aviso; un marcado de otras fechas sigue marcado para su
#' corte, con aviso.
#' @noRd
.monitoreo_supervision_filtrar_corte <- function(base, externos, marcados, corte, guardadas = list()) {
  desde <- as.Date(corte$desde)
  hasta <- as.Date(corte$hasta)
  dentro <- function(f) !is.na(f) & f >= desde & f <= hasta
  avisos <- character(0)
  conocidos <- .monitoreo_supervision_conocidos(base, externos)
  pos_mc <- .monitoreo_supervision_ubicar(marcados, conocidos)
  f_base <- .monitoreo_supervision_fechas(base[["Fecha Kobo"]])
  sin_fecha <- sum(is.na(f_base))
  if (sin_fecha) {
    avisos <- c(avisos, sprintf("%d %s sin fecha legible no %s entrar en un corte.", sin_fecha,
                                if (sin_fecha == 1L) "efectiva" else "efectivas", if (sin_fecha == 1L) "puede" else "pueden"))
  }
  base_c <- base[dentro(f_base), , drop = FALSE]
  ext_c <- externos
  if (is.data.frame(externos) && nrow(externos)) {
    f_ext <- .monitoreo_supervision_fechas(externos[["Fecha Kobo"]])
    sin <- is.na(f_ext)
    # Los que ya salieron en una ronda no vuelven a entrar: no se cuentan en el aviso.
    nuevos_sin <- sin & !.monitoreo_nombre_clave(externos$CodPulso) %in% .monitoreo_supervision_ya_supervisados(guardadas)
    if (any(nuevos_sin)) {
      k <- sum(nuevos_sin)
      avisos <- c(avisos, sprintf("%d %s de la hoja sin fecha de encuesta %s en este corte.", k,
                                  if (k == 1L) "caso" else "casos", if (k == 1L) "entra" else "entran"))
    }
    ext_c <- externos[sin | dentro(f_ext), , drop = FALSE]
  }
  claves_c <- .monitoreo_nombre_clave(.monitoreo_supervision_conocidos(base_c, ext_c)$CodPulso)
  fuera <- !is.na(pos_mc) & !.monitoreo_nombre_clave(conocidos$CodPulso)[ifelse(is.na(pos_mc), 1L, pos_mc)] %in% claves_c
  if (any(fuera)) {
    avisos <- c(avisos, sprintf("El caso %s está marcado, pero su encuesta no es de este corte: sigue marcado para el suyo.",
                                marcados[fuera]))
  }
  list(base = base_c, externos = ext_c, marcados = marcados[!fuera], avisos = avisos)
}

#' El corte que pide el POST de la ronda: `corte_id` (y `campana` si hay dos
#' telefónicas con el mismo corte) se resuelve en Material; `desde`/`hasta`
#' sueltos valen sin corte de Material. NULL si no se pidió ninguno.
#' @noRd
.monitoreo_supervision_corte_pedido <- function(s, corte_id = NULL, campana = NULL, desde = NULL, hasta = NULL) {
  id <- .monitoreo_scalar(corte_id, "")
  camp <- .monitoreo_scalar(campana, "")
  fecha <- function(x) {
    t <- .monitoreo_scalar(x, "")
    d <- if (grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", t)) suppressWarnings(as.Date(t, format = "%Y-%m-%d")) else as.Date(NA)
    if (!nzchar(t)) NULL else if (is.na(d)) NA else format(d)
  }
  d <- fecha(desde)
  h <- fecha(hasta)
  if (!nzchar(id) && is.null(d) && is.null(h)) return(NULL)
  invalido <- function(msg, ...) stop_api(422, "E_MONITOREO_SUPERVISION_CORTE_INVALIDO", msg, list(...))
  if (identical(d, NA) || identical(h, NA)) invalido("Las fechas del corte van en AAAA-MM-DD.", desde = desde, hasta = hasta)
  if (!nzchar(id)) {
    if (is.null(d) || is.null(h)) invalido("Un corte lleva sus dos fechas, desde y hasta.")
    if (h < d) invalido("La fecha final del corte va después de la inicial.", desde = d, hasta = h)
    return(list(id = "", campana = "", desde = d, hasta = h))
  }
  cortes <- Filter(function(k) identical(k$id, id) && (!nzchar(camp) || identical(k$campana, camp)),
                   collection_telefonica_supervision_cortes(s))
  if (!length(cortes)) {
    stop_api(404, "E_MONITOREO_SUPERVISION_CORTE_NO_EXISTE", "Ese corte no está entre los que definió Material.",
             list(corte_id = id, campana = camp))
  }
  if (length(cortes) > 1L) {
    invalido("Ese corte existe en más de una campaña telefónica: falta decir de cuál.",
             campanas = lapply(cortes, `[[`, "campana"))
  }
  k <- cortes[[1]]
  if ((!is.null(d) && !identical(d, k$desde)) || (!is.null(h) && !identical(h, k$hasta))) {
    invalido(sprintf("Las fechas pedidas no son las del corte en Material (del %s al %s).", k$desde, k$hasta),
             corte_id = id, desde = k$desde, hasta = k$hasta)
  }
  k
}

#' Efectivas que ninguna ronda guardada tuvo en su universo ni como caso.
#' @noRd
.monitoreo_supervision_universo_nuevo <- function(base, guardadas) {
  vistos <- unique(unlist(lapply(guardadas, function(r) c(r$universo_claves, .monitoreo_nombre_clave(r$casos$CodPulso)))))
  base[!.monitoreo_nombre_clave(base$CodPulso) %in% vistos, , drop = FALSE]
}

#' Arma la ronda siguiente (no la guarda).
#'
#' `base`: `.monitoreo_supervision_base` (con su bandera `Corta`). `porcentaje`:
#' 0–100; NULL vale 30. `tal_cual`: sin rondas guardadas ni agregados, guarda
#' la Ronda 1 sin guardar (el sorteo de supervision_n) idéntica; es el botón
#' "Guardar la Ronda 1 tal cual" de los proyectos anteriores a las rondas. `agregados`: CodPulso
#' o Response ID que el analista agrega en el diálogo. `externos`: los casos de
#' la hoja que no son efectivas (`.monitoreo_supervision_externos`).
#' `marcados`: los códigos de la lista de marcados. La selección es la de
#' `.monitoreo_supervision_seleccion_dirigida`.
#' @noRd
.monitoreo_supervision_ronda_nueva <- function(base, guardadas, cfg = list(), porcentaje = NULL, agregados = character(0),
                                               semilla = NULL, ahora = .monitoreo_now_iso(), externos = NULL,
                                               marcados = character(0), tal_cual = FALSE, externos_truncados = FALSE,
                                               corte = NULL, numero = NULL) {
  # `numero`: el que sigue entre TODAS las rondas; en el multiactor `guardadas` son solo las del público.
  numero <- .monitoreo_int(numero, length(guardadas) + 1L)
  limpiar <- function(x) {
    x <- unique(trimws(.monitoreo_chr_vec(x)))
    x[nzchar(x)]
  }
  agregados <- limpiar(agregados)
  marcados <- limpiar(marcados)
  avisos_corte <- character(0)
  if (!is.null(corte)) {
    # Un corte de Material se elige una sola vez: sus casos ya quedaron escritos.
    previa <- Find(function(r) nzchar(.monitoreo_scalar(corte$id, "")) && identical(r$corte_id, corte$id) &&
                     identical(r$corte_campana, .monitoreo_scalar(corte$campana, "")), guardadas)
    if (!is.null(previa)) {
      stop_api(409, "E_MONITOREO_SUPERVISION_CORTE_ELEGIDO",
               sprintf("Los casos de ese corte ya se eligieron en la ronda %d.", previa$numero),
               list(corte_id = corte$id, ronda = previa$numero))
    }
    f <- .monitoreo_supervision_filtrar_corte(base, externos, marcados, corte, guardadas)
    base <- f$base
    externos <- f$externos
    marcados <- f$marcados
    avisos_corte <- f$avisos
    tal_cual <- FALSE
  }
  if (isTRUE(tal_cual) && !length(guardadas) && !length(agregados)) {
    # Migración: la Ronda 1 sin guardar pasa a guardada, idéntica.
    virtual <- .monitoreo_supervision_ronda_virtual(base, cfg)
    if (!nrow(virtual$casos)) {
      stop_api(409, "E_MONITOREO_SUPERVISION_SIN_NUEVAS", "No hay efectivas de Kobo para seleccionar la Ronda 1.")
    }
    virtual$guardada <- TRUE
    virtual$generada_el <- ahora
    virtual$corte <- .monitoreo_supervision_fecha_max(base[["Fecha Kobo"]])
    virtual$casos <- virtual$casos[, .MONITOREO_SUPERVISION_CASO_COLS[-1], drop = FALSE]
    virtual$casos <- cbind(N = seq_len(nrow(virtual$casos)), virtual$casos)
    return(virtual)
  }
  if (is.null(porcentaje)) porcentaje <- .MONITOREO_SUPERVISION_PORCENTAJE_DEFECTO
  pct <- suppressWarnings(as.numeric(.monitoreo_scalar(porcentaje, NA)))
  if (is.na(pct) || pct < 0 || pct > 100) {
    stop_api(400, "E_MONITOREO_SUPERVISION_PORCENTAJE",
             "Declara el porcentaje de la ronda: un número entre 0 y 100 de las efectivas nuevas.",
             list(porcentaje = .monitoreo_scalar(porcentaje, "")))
  }
  universo <- .monitoreo_supervision_universo_nuevo(base, guardadas)
  n <- if (pct > 0 && nrow(universo)) as.integer(ceiling(nrow(universo) * pct / 100)) else 0L
  semilla <- .monitoreo_int(semilla, .monitoreo_int(cfg$supervision_seed, 20260514L) + numero - 1L)
  seleccion <- .monitoreo_supervision_seleccion_dirigida(base, universo, guardadas, externos, agregados, marcados,
                                                          n = n, semilla = semilla, sortear = pct > 0,
                                                          externos_truncados = externos_truncados)
  casos <- seleccion$casos
  if (!nrow(casos)) {
    stop_api(409, "E_MONITOREO_SUPERVISION_SIN_NUEVAS",
             if (length(guardadas)) {
               sprintf("No hay efectivas nuevas desde la Ronda %d ni casos sospechosos o marcados: la Ronda %d quedaría vacía.",
                       guardadas[[length(guardadas)]]$numero, numero)
             } else sprintf("No hay efectivas ni casos sospechosos o marcados: la Ronda %d quedaría vacía.", numero),
             list(universo = nrow(universo)))
  }
  casos <- cbind(N = seq_len(nrow(casos)), casos[, .MONITOREO_SUPERVISION_CASO_COLS[-1], drop = FALSE])
  rownames(casos) <- NULL
  anterior <- if (length(guardadas)) guardadas[[length(guardadas)]] else NULL
  list(
    numero = numero, guardada = TRUE, generada_el = ahora, semilla = semilla, porcentaje = pct, cantidad = n,
    universo = nrow(universo), corte_anterior = if (is.null(anterior)) "" else anterior$corte,
    corte = .monitoreo_supervision_fecha_max(universo[["Fecha Kobo"]]) %||% "",
    universo_claves = .monitoreo_nombre_clave(universo$CodPulso), casos = casos, reparto = seleccion$reparto,
    seleccion = "dirigida", publicada = NULL,
    corte_id = .monitoreo_scalar(corte$id, ""), corte_campana = .monitoreo_scalar(corte$campana, ""),
    corte_desde = .monitoreo_scalar(corte$desde, ""), corte_hasta = .monitoreo_scalar(corte$hasta, ""),
    # Solo de ida: el endpoint los devuelve y los quita antes de guardar la ronda.
    avisos = c(avisos_corte, seleccion$avisos)
  )
}

# --- Pestaña de la hoja de supervisión -----------------------------------------

#' Filas de la pestaña «Ronda N», con las columnas de «Supervisión_Ronda3».
#' Lo que llena el supervisor va vacío; Status es el del barrido.
#'
#' `phone`: filas del barrido. `respuestas`: filas de Kobo. `preguntas`:
#' columnas de Kobo (nombre o etiqueta) cuya respuesta se lleva a la hoja.
#' `contactos`: columnas de teléfono del barrido.
#' @noRd
.monitoreo_supervision_ronda_filas <- function(ronda, phone = NULL, respuestas = NULL, preguntas = character(0), contactos = character(0)) {
  casos <- ronda$casos
  n <- nrow(casos)
  vacio <- rep("", n)
  # Caso → fila del barrido: por la columna de código o por proGres.
  fila_bar <- rep(NA_integer_, n)
  if (is.data.frame(phone) && nrow(phone) && n) {
    col_cod <- .monitoreo_telefonico_columna_codigo(phone)
    k_cod <- if (nzchar(col_cod)) .monitoreo_nombre_clave(phone[[col_cod]]) else rep("", nrow(phone))
    k_pg <- .monitoreo_nombre_clave(.monitoreo_discrepancias_progres(phone))
    for (i in seq_len(n)) {
      kc <- .monitoreo_nombre_clave(casos$CodPulso[[i]])
      kp <- .monitoreo_nombre_clave(casos$proGres[[i]])
      j <- which(nzchar(k_cod) & k_cod == kc)
      if (!length(j)) j <- which(nzchar(k_pg) & (k_pg == kc | (nzchar(kp) & k_pg == kp)))
      if (length(j)) fila_bar[[i]] <- j[[1]]
    }
  }
  de_bar <- function(valores) {
    out <- vacio
    ok <- !is.na(fila_bar)
    if (any(ok) && length(valores)) out[ok] <- .monitoreo_supervision_texto(valores[fila_bar[ok]])
    out
  }
  nombre <- if (is.data.frame(phone) && nrow(phone)) de_bar(.monitoreo_report_person_values(phone)) else vacio
  status <- if (is.data.frame(phone) && nrow(phone)) de_bar(.monitoreo_report_status_values(phone)) else vacio
  contactos <- contactos[contactos %in% names(phone %||% data.frame())]
  tel <- lapply(contactos, function(c) de_bar(phone[[c]]))
  tel_n <- function(i) if (length(tel) >= i) tel[[i]] else vacio
  final <- tel_n(1L)
  for (i in seq_along(tel)[-1]) final[!nzchar(final)] <- tel[[i]][!nzchar(final)]

  out <- data.frame(
    N = as.integer(casos$N), Fecha = .monitoreo_supervision_texto(casos[["Fecha Kobo"]]),
    `COD.proGres` = .monitoreo_supervision_texto(casos$proGres), `Código PULSO` = .monitoreo_supervision_texto(casos$CodPulso),
    `Nombre del encuestador/a` = .monitoreo_supervision_texto(casos$Enumerador),
    Origen = unname(.MONITOREO_SUPERVISION_MOTIVO_ROTULO[.monitoreo_supervision_motivo_de_caso(casos)]),
    Nombre = nombre, Telefono_final = final, Tef1 = tel_n(1L), Tef2 = tel_n(2L), Tef3 = tel_n(3L),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  if (length(preguntas)) {
    ids <- if (is.data.frame(respuestas) && nrow(respuestas)) .monitoreo_report_first_values(respuestas, .MONITOREO_KOBO_ID_ALIAS) else character(0)
    fila_kobo <- match(.monitoreo_supervision_texto(casos[["Response ID"]]), ids)
    etiquetas <- c(.monitoreo_variable_label_map(respuestas), .monitoreo_source_variable_label_map(respuestas))
    for (p in preguntas) {
      col <- .monitoreo_supervision_col_exacta(respuestas, p)
      if (!nzchar(col)) {
        hit <- names(etiquetas)[.monitoreo_text_key(etiquetas) == .monitoreo_text_key(p)]
        col <- if (length(hit)) hit[[1]] else ""
      }
      if (!nzchar(col)) {
        stop_api(400, "E_MONITOREO_SUPERVISION_PREGUNTA",
                 sprintf("La pregunta de control «%s» no está en las respuestas de Kobo.", p), list(pregunta = p))
      }
      titulo <- if (col %in% names(etiquetas)) unname(etiquetas[[col]]) else col
      v <- vacio
      ok <- !is.na(fila_kobo)
      v[ok] <- .monitoreo_supervision_texto(respuestas[[col]][fila_kobo[ok]])
      out[[titulo]] <- v
    }
  }
  for (c in c("Observaciones", "Responsable de la supervisión")) out[[c]] <- vacio
  out$Status <- status
  for (c in c("Status supervisión", "Intentos supervisión", "Observaciones re barrido", "Status final")) out[[c]] <- vacio
  out
}

#' Fuente de la hoja de supervisión (rol `supervision`) con su documento.
#' @noRd
.monitoreo_supervision_fuente_hoja <- function(sources) {
  fuentes <- Filter(function(f) {
    is.list(f) && !isFALSE(f$enabled) && identical(.monitoreo_scalar(f$role, ""), .MONITOREO_SUPERVISION_ROL) &&
      nzchar(.monitoreo_scalar((f$sheet_binding %||% list())$spreadsheet_id, ""))
  }, sources %||% list())
  if (!length(fuentes)) {
    stop_api(409, "E_MONITOREO_SUPERVISION_HOJA",
             "Conecta la hoja de supervisión como fuente con rol «supervisión» antes de publicar la ronda.")
  }
  fuentes[[1]]
}

#' Publica la ronda en su pestaña «Ronda N». Solo crea esa pestaña (si no
#' existe) y escribe sus valores; nunca toca otra ni sobrescribe datos.
#' Devuelve la marca `publicada`.
#' @noRd
.monitoreo_supervision_publicar_ronda <- function(ronda, filas, spreadsheet_id, ahora = .monitoreo_now_iso()) {
  if (is.list(ronda$publicada)) {
    stop_api(409, "E_MONITOREO_SUPERVISION_PUBLICADA",
             sprintf("La Ronda %d ya se publicó en «%s» el %s; una ronda publicada no se reescribe.",
                     ronda$numero, ronda$publicada$pestana, ronda$publicada$en))
  }
  pestana <- sprintf("Ronda %d", ronda$numero)
  rango_tab <- .monitoreo_sheets_quote_sheet(pestana)
  base_url <- .monitoreo_sheets_api_base(spreadsheet_id)
  google <- function(expr) tryCatch(expr, error = .monitoreo_sheets_stop)
  meta <- google(.monitoreo_sheets_metadata(spreadsheet_id))
  tabs <- .monitoreo_sheets_tab_map(meta)
  if (pestana %in% names(tabs)) {
    actual <- google(.monitoreo_google_api(paste0(base_url, "/values/", utils::URLencode(paste0(rango_tab, "!A1:Z5"), reserved = TRUE))))
    if (length(unlist(actual$values %||% list()))) {
      stop_api(409, "E_MONITOREO_SUPERVISION_PESTANA_OCUPADA",
               sprintf("La pestaña «%s» ya tiene datos en la hoja de supervisión; no se sobrescribe.", pestana))
    }
  } else {
    google(.monitoreo_sheets_batch_update(spreadsheet_id, list(list(addSheet = list(properties = list(
      title = pestana,
      gridProperties = list(rowCount = max(1000L, nrow(filas) + 10L), columnCount = max(26L, ncol(filas)), frozenRowCount = 1L)
    ))))))
  }
  valores <- c(
    list(as.list(names(filas))),
    lapply(seq_len(nrow(filas)), function(i) lapply(filas[i, , drop = TRUE], function(v) .monitoreo_sheets_sanitize_cell(v)))
  )
  google(.monitoreo_google_api(
    paste0(base_url, "/values:batchUpdate"), method = "POST",
    # RAW: las fechas y códigos quedan como el texto que se lee.
    body = list(valueInputOption = "RAW", data = list(list(range = paste0(rango_tab, "!A1"), values = valores)))
  ))
  list(en = ahora, spreadsheet_id = .monitoreo_extract_spreadsheet_id(spreadsheet_id), pestana = pestana, filas = nrow(filas))
}

# --- Endpoints --------------------------------------------------------------------

# Data, config, fuentes y la base de la supervisión del corte actual. La base
# y los casos de la hoja salen de los bloques del reporte (`supervision_base`,
# `discrepancias_telefonicas`) sin rondas en el cfg, y se guardan por corte
# (`.monitoreo_supervision_corte`): marcar un caso o pedir la vista previa no
# rehace el reporte telefónico.
.monitoreo_supervision_contexto <- function(sid) {
  s <- session_get(sid)
  sources <- monitoreo_normalize_sources(s$monitoreo_sources %||% list())
  derived <- monitoreo_state_derived(sid, s, sources)
  data <- derived$data
  if (!is.data.frame(data) || !nrow(data)) {
    stop_api(409, "E_MONITOREO_NO_SNAPSHOT", "Sincroniza Kobo y la hoja de barrido antes de seleccionar una ronda.")
  }
  cfg <- derived$cfg
  cfg$monitoreo_profile$supervision_rondas <- NULL
  corte <- .monitoreo_supervision_corte(sid, monitoreo_state_derived_key(s, sources), data, cfg, s = s, derived = derived)
  list(s = s, sources = sources, data = data, cfg = cfg, base = corte$base, externos = corte$externos,
       avisos = corte$avisos, truncado = isTRUE(corte$truncado), rondas = .monitoreo_supervision_rondas_normalizar(s[["monitoreo_supervision_rondas"]]))
}

.monitoreo_supervision_guardar_rondas <- function(sid, rondas) {
  session_set(sid, "monitoreo_supervision_rondas", list(schema = .MONITOREO_SUPERVISION_RONDAS_SCHEMA, rondas = rondas))
  .monitoreo_mark_project_dirty_if_open(sid)
  invisible(rondas)
}

# Ronda para el cliente: casos y reparto como filas.
.monitoreo_supervision_ronda_payload <- function(r) {
  r$universo_claves <- NULL
  r$por_motivo <- as.list(.monitoreo_supervision_conteo_motivos(r$casos))
  r$reparto <- .monitoreo_supervision_reparto_de_ronda(r)
  r$casos <- lapply(.monitoreo_report_records(r$casos), function(caso) {
    # `motivos` viaja como lista: "corta|marcado" → ["corta", "marcado"].
    caso$motivos <- as.list(strsplit(.monitoreo_scalar(caso$motivos, ""), "|", fixed = TRUE)[[1]])
    caso
  })
  r$reparto <- .monitoreo_report_records(r$reparto)
  if (is.list(r$resultados)) r$resultados$filas <- .monitoreo_report_records(r$resultados$filas)
  r
}

mount_monitoreo_supervision_rondas <- function(pr) {
  pr |>
    plumber::pr_get("/api/monitoreo/telefonico/supervision/rondas", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      rondas <- .monitoreo_supervision_rondas_normalizar(session_get(sid)[["monitoreo_supervision_rondas"]])
      list(ok = TRUE, schema = .MONITOREO_SUPERVISION_RONDAS_SCHEMA, rondas = lapply(rondas, .monitoreo_supervision_ronda_payload))
    })) |>
    plumber::pr_post("/api/monitoreo/telefonico/supervision/ronda", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      # Etapa 6 (ADR 0155 §2): la selección de un corte de Material, solo sobre sus encuestas.
      corte <- .monitoreo_supervision_corte_pedido(session_get(sid), parsed$corte_id, parsed$campana, parsed$desde, parsed$hasta)
      ctx <- .monitoreo_supervision_contexto(sid)
      # Multiactor: la ronda sale de un público telefónico (monitoreo_supervision_publico.R).
      ctx <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(ctx$cfg, parsed$publico))
      marcados <- .monitoreo_supervision_marcados_de_sesion(ctx$s)
      tal_cual <- .monitoreo_bool(parsed$tal_cual, FALSE) && is.null(corte) && !length(parsed$agregados)
      # La Ronda 1 sin guardar del multiactor se sorteó sobre todas las efectivas: se rehace igual y se filtra.
      virtual_del_publico <- tal_cual && !is.null(ctx$publico) && !length(ctx$rondas_todas)
      ronda <- .monitoreo_supervision_ronda_nueva(
        if (virtual_del_publico) ctx$base_todas else ctx$base, ctx$rondas, ctx$cfg,
        porcentaje = parsed$porcentaje, agregados = parsed$agregados %||% list(), semilla = parsed$semilla,
        externos = ctx$externos, marcados = .monitoreo_supervision_marcados_del_publico(ctx, .monitoreo_supervision_marcados_codigos(marcados)),
        tal_cual = tal_cual, externos_truncados = ctx$truncado, corte = corte,
        numero = length(ctx$rondas_todas %||% ctx$rondas) + 1L
      )
      if (virtual_del_publico) ronda <- .monitoreo_supervision_virtual_del_publico(ronda, ctx$publico, ctx$base)
      if (!is.null(ctx$publico)) {
        ronda$publico <- ctx$publico$actor
        if (!nzchar(.monitoreo_scalar(ronda$corte_campana, ""))) {
          ronda$corte_campana <- .monitoreo_supervision_campana_del_publico(ctx$s, ctx$publico)
        }
      }
      avisos <- c(ctx$avisos, ronda$avisos %||% character(0))
      ronda$avisos <- NULL
      rondas <- .monitoreo_supervision_guardar_rondas(sid, c(ctx$rondas_todas %||% ctx$rondas, list(ronda)))
      # Los marcados que entraron (o que ya salieron en otra ronda) dejan la lista.
      consumo <- .monitoreo_supervision_marcados_consumir(marcados, rondas)
      if (length(consumo$consumidos)) .monitoreo_supervision_marcados_guardar(sid, consumo$quedan)
      # Sin `state`: rearmar el reporte completo tardaba ~30 s con el diálogo en
      # "Generando". El frente pide el estado detrás, con el scope que muestra.
      list(ok = TRUE, ronda = .monitoreo_supervision_ronda_payload(ronda),
           rondas = lapply(rondas, .monitoreo_supervision_ronda_payload), marcados = consumo$quedan,
           supervisados = .monitoreo_supervision_supervisados(rondas), avisos = as.list(avisos))
    })) |>
    # Vista previa del diálogo "Nueva ronda": la misma selección, sin guardar.
    plumber::pr_post("/api/monitoreo/telefonico/supervision/ronda/previa", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      corte <- .monitoreo_supervision_corte_pedido(session_get(sid), parsed$corte_id, parsed$campana, parsed$desde, parsed$hasta)
      ctx <- .monitoreo_supervision_contexto(sid)
      ctx <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(ctx$cfg, parsed$publico))
      marcados <- .monitoreo_supervision_marcados_de_sesion(ctx$s)
      list(ok = TRUE, previa = .monitoreo_supervision_previa(
        ctx, porcentaje = parsed$porcentaje, agregados = parsed$agregados %||% list(),
        marcados = .monitoreo_supervision_marcados_del_publico(ctx, .monitoreo_supervision_marcados_codigos(marcados)), semilla = parsed$semilla,
        corte = corte
      ))
    })) |>
    # Los cortes de Material para elegir en "Nueva ronda" (monitoreo_supervision_cortes_material.R).
    plumber::pr_get("/api/monitoreo/telefonico/supervision/cortes", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      list(ok = TRUE, cortes = .monitoreo_supervision_cortes_de_material(session_get(sid)))
    })) |>
    # ADR 0125 A3 (coordinación, 2 nov 2026): la base de supervisión la arma
    # Material, en el corte de la campaña telefónica; Monitoreo ya no escribe "Ronda N".
    # Sin Material, la pestaña "Ronda N" se arma a mano en la hoja de supervisión conectada.
    plumber::pr_post("/api/monitoreo/telefonico/supervision/ronda/publicar", wrap_endpoint(function(req, res, ...) {
      stop_api(409, "E_MONITOREO_SUPERVISION_EN_MATERIAL",
               paste("La base de supervisión se arma en Material, en los cortes de supervisión de la campaña telefónica.",
                     "Sin Material, arma la pestaña \"Ronda N\" en la hoja de supervisión conectada: Monitoreo lee los resultados de ahí."))
    })) |>
    plumber::pr_post("/api/monitoreo/telefonico/supervision/resultados/leer", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      s <- session_get(sid)
      rondas <- .monitoreo_supervision_rondas_normalizar(s[["monitoreo_supervision_rondas"]])
      # Primero la base de Material; las rondas sin documento allí, de su «Ronda N» vieja.
      lectura <- monitoreo_supervision_leer_resultados(s, rondas)
      if (length(rondas)) .monitoreo_supervision_guardar_rondas(sid, lectura$rondas)
      list(ok = TRUE, leidas = lectura$leidas, avisos = as.list(lectura$avisos),
           rondas = lapply(lectura$rondas, .monitoreo_supervision_ronda_payload), state = .monitoreo_state_payload(sid))
    }))
}
