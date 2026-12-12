# =============================================================================
# Supervisión del multiactor por público (decisión de Gonzalo, 2026-12-11)
#
# En un estudio multiactor la supervisión telefónica usa el mismo flujo de
# rondas que el telefónico, con una regla más: cada ronda sale de las efectivas
# de UN público con canal telefónico y queda atada a la campaña telefónica de
# ese público en Material, si la hay. Sin Material (bases armadas a mano, como
# en los estudios anteriores), la ronda se lee de la hoja de supervisión
# conectada, igual que en el telefónico.
#
# La base (`supervision_base`) ya trae el público en "Categoría" (el Actor de
# control_tiempo_kobo). Los casos de la hoja que no son efectivas
# (`discrepancias_telefonicas`) lo traen en la columna "Público", que se agrega
# aquí solo en el multiactor.
# =============================================================================

#' Agrega "Público" a las filas del bloque `discrepancias_telefonicas`, con el
#' público de la fila del barrido de la misma llave. `claves` y `actores` van
#' fila a fila del barrido. Una llave con públicos distintos queda vacía.
#' @noRd
.monitoreo_supervision_publico_en_discrepancias <- function(bloques, claves, actores, efectivas_tel = NULL) {
  claves <- as.character(claves %||% character(0))
  actores <- as.character(actores %||% character(0))
  if (length(claves) != length(actores)) return(bloques)
  k <- .monitoreo_nombre_clave(claves)
  ok <- nzchar(k) & nzchar(actores) & actores != "Sin actor"
  k <- k[ok]
  actores <- actores[ok]
  ambiguas <- unique(k[duplicated(k) & !duplicated(paste(k, actores))])
  keep <- !k %in% ambiguas & !duplicated(k)
  mapa <- stats::setNames(actores[keep], k[keep])
  lapply(bloques, function(b) {
    if (!is.list(b) || !identical(b$id, "discrepancias_telefonicas")) return(b)
    if (is.data.frame(efectivas_tel)) {
      # Una efectiva de la plataforma que no es del canal telefónico (respondió por correo) no es discrepancia del barrido.
      tel <- .monitoreo_nombre_clave(efectivas_tel$CodPulso)
      b$rows <- Filter(function(fila) {
        !identical(.monitoreo_scalar(fila$Sentido, ""), "kobo_sin_hoja") ||
          .monitoreo_nombre_clave(.monitoreo_scalar(fila$CodPulso, "")) %in% tel
      }, b$rows)
    }
    b$rows <- lapply(b$rows, function(fila) {
      v <- unname(mapa[.monitoreo_nombre_clave(.monitoreo_scalar(fila$CodPulso, ""))])
      fila[["Público"]] <- if (length(v) && !is.na(v)) v else ""
      fila
    })
    if (!"Público" %in% unlist(b$columns)) b$columns <- c(b$columns, list("Público"))
    b
  })
}

#' Las efectivas de `control_tiempo_kobo` que salieron de una fuente de
#' respuestas del canal telefónico ("Encuesta" es el rótulo de la fuente). En
#' el multiactor las del correo también están en el alcance telefónico, pero no
#' se vuelven a llamar. Sin fuentes de respuestas telefónicas, ninguna.
#' @noRd
.monitoreo_supervision_efectivas_telefonicas <- function(efectivas, data) {
  if (!is.data.frame(efectivas) || !nrow(efectivas)) return(efectivas)
  resp <- data[.monitoreo_report_role_mask(data, "respuestas"), , drop = FALSE]
  canal <- as.character(.monitoreo_report_channel_values(resp))
  if (length(canal) != nrow(resp)) canal <- rep("", nrow(resp))
  canal[is.na(canal)] <- ""
  etiquetas <- if (".source_label" %in% names(resp)) as.character(resp$.source_label) else rep("", nrow(resp))
  tel <- unique(etiquetas[vapply(canal, .monitoreo_source_channel_is_phone, logical(1))])
  encuesta <- if ("Encuesta" %in% names(efectivas)) as.character(efectivas$Encuesta) else rep("", nrow(efectivas))
  efectivas[encuesta %in% tel[nzchar(tel)], , drop = FALSE]
}

#' Los públicos con canal telefónico del perfil, con su clave de comparación.
#' @noRd
.monitoreo_supervision_publicos <- function(cfg) {
  perfil <- cfg$monitoreo_profile %||% list()
  unidades <- Filter(function(u) is.list(u) && isTRUE((u$phone %||% list())$enabled), perfil$units %||% list())
  lapply(unidades, function(u) {
    actor <- .monitoreo_scalar(u$actor %||% u$label, "")
    list(id = .monitoreo_scalar(u$id, ""), actor = actor, label = .monitoreo_scalar(u$label %||% actor, actor),
         clave = .monitoreo_nombre_clave(actor))
  })
}

#' El público pedido (id de la unidad, actor o rótulo). NULL si no se pidió.
#' En el multiactor con más de un público telefónico es obligatorio: una ronda
#' no mezcla públicos.
#' @noRd
.monitoreo_supervision_publico_pedido <- function(cfg, publico = NULL) {
  pedido <- trimws(.monitoreo_scalar(publico, ""))
  familia <- .monitoreo_scalar((cfg$monitoreo_profile %||% list())$family, "")
  if (!identical(familia, "acreditacion")) return(NULL)
  publicos <- .monitoreo_supervision_publicos(cfg)
  if (!nzchar(pedido)) {
    if (length(publicos) == 1L) return(publicos[[1]])
    stop_api(422, "E_MONITOREO_SUPERVISION_PUBLICO",
             "Elige el público de la ronda: cada ronda sale de las efectivas de un solo público telefónico.",
             list(publicos = lapply(publicos, `[[`, "actor")))
  }
  k <- .monitoreo_nombre_clave(pedido)
  hit <- Find(function(p) k %in% c(.monitoreo_nombre_clave(p$id), p$clave, .monitoreo_nombre_clave(p$label)), publicos)
  if (is.null(hit)) {
    stop_api(404, "E_MONITOREO_SUPERVISION_PUBLICO_NO_EXISTE",
             sprintf("\"%s\" no es un público con canal telefónico en este estudio.", pedido),
             list(publico = pedido, publicos = lapply(publicos, `[[`, "actor")))
  }
  hit
}

#' Deja el contexto de la ronda en un público: la base por "Categoría", los
#' casos de la hoja por "Público" y las rondas guardadas de ese público (para
#' el universo nuevo y el corte anterior). Los casos de la hoja sin público
#' reconocible quedan fuera con aviso.
#' @noRd
.monitoreo_supervision_ctx_publico <- function(ctx, publico) {
  if (is.null(publico)) return(ctx)
  clave <- publico$clave
  base <- ctx$base
  ctx$base_todas <- base
  ctx$base <- base[.monitoreo_nombre_clave(.monitoreo_supervision_texto(base[["Categoría"]])) == clave, , drop = FALSE]
  ext <- ctx$externos
  ctx$externos_todos <- ext
  if (is.data.frame(ext) && nrow(ext)) {
    pub <- .monitoreo_nombre_clave(.monitoreo_supervision_texto(ext[["Categoría"]]))
    sin <- !nzchar(pub)
    if (any(sin)) {
      ctx$avisos <- c(ctx$avisos, sprintf(
        "%d %s de la hoja sin público reconocible no %s entrar en la ronda de %s.", sum(sin),
        if (sum(sin) == 1L) "caso" else "casos", if (sum(sin) == 1L) "puede" else "pueden", publico$actor))
    }
    ctx$externos <- ext[pub == clave, , drop = FALSE]
  }
  ctx$rondas_todas <- ctx$rondas
  ctx$rondas <- Filter(function(r) identical(.monitoreo_nombre_clave(.monitoreo_scalar(r$publico, "")), clave), ctx$rondas)
  ctx$publico <- publico
  ctx
}

#' Los marcados que entran a la selección del público: salen los que son casos
#' de otro público (siguen marcados en la sesión para el suyo). Un código que no
#' es caso de ningún público se queda, para que la selección avise que falta.
#' @noRd
.monitoreo_supervision_marcados_del_publico <- function(ctx, codigos) {
  if (is.null(ctx$publico) || !length(codigos)) return(codigos)
  todos <- .monitoreo_supervision_conocidos(ctx$base_todas, ctx$externos_todos)
  propios <- .monitoreo_supervision_conocidos(ctx$base, ctx$externos)
  en_todos <- !is.na(.monitoreo_supervision_ubicar(codigos, todos))
  en_propios <- !is.na(.monitoreo_supervision_ubicar(codigos, propios))
  codigos[en_propios | !en_todos]
}

#' La campaña telefónica de Material del público (relacion$publico), si es
#' una sola. "" si no hay o si hay varias.
#' @noRd
.monitoreo_supervision_campana_del_publico <- function(s, publico) {
  if (is.null(publico)) return("")
  campanas <- tryCatch(.mcamp_list(s)$campaigns, error = function(e) list())
  ids <- c(.monitoreo_nombre_clave(publico$id), publico$clave)
  hits <- Filter(function(c) {
    is.list(c) && !isTRUE(c$archived) && identical(.monitoreo_scalar(c$tipo, ""), "telefonica") &&
      .monitoreo_nombre_clave(.monitoreo_scalar((c$relacion %||% list())$publico, "")) %in% ids[nzchar(ids)]
  }, campanas)
  if (length(hits) == 1L) .monitoreo_scalar(hits[[1]]$id, "") else ""
}

#' La Ronda 1 sin guardar de antes ("tal cual") en el multiactor: la selección
#' aleatoria se hizo sobre todas las efectivas, así que se guardan solo los
#' casos del público, con su reparto recontado sobre la base del público.
#' @noRd
.monitoreo_supervision_virtual_del_publico <- function(ronda, publico, base_publico) {
  clave <- publico$clave
  casos <- ronda$casos
  casos <- casos[.monitoreo_nombre_clave(.monitoreo_supervision_texto(casos[["Categoría"]])) == clave, , drop = FALSE]
  if (!nrow(casos)) {
    stop_api(409, "E_MONITOREO_SUPERVISION_SIN_NUEVAS",
             sprintf("La Ronda 1 sin guardar no trae casos de %s: arma una ronda nueva para ese público.", publico$actor))
  }
  casos$N <- seq_len(nrow(casos))
  rownames(casos) <- NULL
  enum <- .monitoreo_supervision_texto(base_publico$Enumerador)
  quienes <- unique(enum)
  minimo <- stats::setNames(as.logical(ronda$reparto[["Mínimo"]]), .monitoreo_supervision_texto(ronda$reparto$Enumerador))
  ronda$reparto <- data.frame(
    Enumerador = quienes,
    Efectivas = vapply(quienes, function(q) sum(enum == q), integer(1), USE.NAMES = FALSE),
    Casos = vapply(quienes, function(q) sum(.monitoreo_supervision_texto(casos$Enumerador) == q), integer(1), USE.NAMES = FALSE),
    `Mínimo` = vapply(quienes, function(q) isTRUE(unname(minimo[q])), logical(1), USE.NAMES = FALSE),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  ronda$reparto$`Mínimo` <- ronda$reparto$`Mínimo` & ronda$reparto$Casos > 0L
  ronda$casos <- casos
  ronda$universo <- nrow(base_publico)
  ronda$cantidad <- nrow(casos)
  ronda$universo_claves <- .monitoreo_nombre_clave(base_publico$CodPulso)
  ronda$corte <- .monitoreo_supervision_fecha_max(base_publico[["Fecha Kobo"]])
  ronda
}
