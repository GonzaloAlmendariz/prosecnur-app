# Aulas › Paquetes (ADR 0170): qué fichas se imprimen y para quién.
#
# La lectura da una fila por unidad del plan con lo que hace falta para elegirla: su código, su facultad, su lugar en
# la muestra, la fecha, la hora y el aula de la agenda, el aplicador del reparto y si su ficha ya se generó.
#
# La agenda y el reparto son de Monitoreo (`monitoreo_aulas_plan`, `monitoreo_aulas_disponibilidad`). Aquí solo se
# leen: Material no guarda una copia ni los cambia.

.cmsel_txt <- function(x) {
  v <- if (is.null(x) || !length(x)) "" else trimws(as.character(x[[1]]))
  if (is.na(v)) "" else v
}

.cmsel_filas_de_monitoreo <- function(session) {
  plan <- session[["monitoreo_aulas_plan"]]
  if (is.data.frame(plan)) plan <- lapply(seq_len(nrow(plan)), function(i) as.list(plan[i, , drop = FALSE]))
  Filter(is.list, plan %||% list())
}

.cmsel_codigo <- function(unit) .cmsel_txt((unit$dimensions %||% list())$legacy_ref %||% unit$operational_code)

#' Agenda de cada unidad: fecha, hora, aula y aplicador, por `unit_id`.
#'
#' Se cruza por el id de la unidad de Material que Monitoreo guarda en la entrega (`collection_unit_id`) y, si el plan
#' vino de una versión que no lo guardaba, por el código operativo.
#' @keywords internal
.cmsel_agenda <- function(session, units, con_reparto = TRUE) {
  plan <- .cmsel_filas_de_monitoreo(session)
  if (!length(plan)) return(list())
  cfg <- (session[["monitoreo_config"]] %||% list())[["aulas_universitarias"]] %||% list()
  reparto <- if (con_reparto) tryCatch(
    aulas_libro_asignados_por_codigo(plan, session[["monitoreo_aulas_disponibilidad"]], cfg = cfg),
    error = function(e) list()
  )
  visitas <- if (con_reparto) .cmsel_visitas(session, plan, cfg) else character(length(plan))
  por_id <- new.env(parent = emptyenv()); por_codigo <- new.env(parent = emptyenv())
  for (i in seq_along(plan)) {
    fila <- plan[[i]]
    id <- .cmsel_txt(fila$collection_unit_id); codigo <- .cmsel_txt(fila$operational_code)
    dato <- list(
      fecha = .cmsel_fecha(fila$scheduled_date), hora = .cmsel_txt(fila$scheduled_time),
      aula = .cmsel_txt(fila$scheduled_venue), aplicador = .cmsel_txt(if (nzchar(codigo)) reparto[[codigo]]),
      visita = visitas[[i]]
    )
    if (nzchar(id)) assign(id, dato, envir = por_id)
    if (nzchar(codigo)) assign(codigo, dato, envir = por_codigo)
  }
  out <- list()
  for (unit in units) {
    id <- .cmsel_txt(unit$unit_id); codigo <- .cmsel_codigo(unit)
    dato <- if (nzchar(id)) get0(id, envir = por_id, inherits = FALSE)
    if (is.null(dato) && nzchar(codigo)) dato <- get0(codigo, envir = por_codigo, inherits = FALSE)
    if (!is.null(dato)) out[[id]] <- dato
  }
  out
}

# Las aulas que ya no se van a visitar: "aplicada", "reemplazada" o "rechazo"; vacío si la visita sigue pendiente. Que
# se aplicó lo decide `monitoreo_aulas_aula_aplicada()`, la misma respuesta que dan Monitoreo y el libro.
.cmsel_visitas <- function(session, plan, cfg) {
  partes <- session[["monitoreo_aulas_partes_campo"]] %||% cfg[["partes_campo"]] %||% list()
  efectivas <- tryCatch(
    monitoreo_aulas_efectivas_por_aula(plan, (session[["monitoreo_snapshot"]] %||% list())$data, cfg),
    error = function(e) NULL
  )
  aplicadas <- monitoreo_aulas_aula_aplicada(plan, partes = partes, efectivas = efectivas)
  vapply(seq_along(plan), function(i) {
    if (isTRUE(aplicadas[[i]])) return("aplicada")
    muestra <- monitoreo_aulas_estado_muestra(plan[[i]]$sample_status)
    if (muestra %in% c("reemplazada", "rechazo")) muestra else ""
  }, "")
}

.cmsel_fecha <- function(x) {
  v <- .cmsel_txt(x)
  if (!grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}", v)) return("")
  substr(v, 1L, 10L)
}

#' El plan con el aula de la agenda vigente.
#'
#' El plan de Material toma el aula agendada al sembrarse y después no se entera: un aula cambiada en la agenda seguía
#' saliendo en la ficha con el lugar anterior. Solo se reemplaza cuando la agenda trae una.
#' @keywords internal
collection_plan_con_agenda <- function(session, plan, agenda = NULL) {
  units <- plan$units %||% list()
  agenda <- agenda %||% .cmsel_agenda(session, units, con_reparto = FALSE)
  if (!length(agenda)) return(plan)
  plan$units <- lapply(units, function(unit) {
    aula <- .cmsel_txt(agenda[[.cmsel_txt(unit$unit_id)]]$aula)
    if (nzchar(aula)) unit$dimensions$venue <- aula
    unit
  })
  plan
}

# --- Fichas ya generadas ---

# Última generación de cada unidad, desde los recibos: `page_map` dice qué unidades trae cada archivo. La imagen PNG es
# una vista previa y no cuenta.
.cmsel_generadas <- function(state) {
  out <- list()
  for (recibo in .cm_receipts(state)) {
    if (identical(recibo$media_type, "image/png")) next
    for (pagina in recibo$page_map %||% list()) {
      id <- .cmsel_txt(pagina$unit_id)
      if (!nzchar(id)) next
      previa <- out[[id]]
      if (!is.null(previa) && previa$en > .cmsel_txt(recibo$generated_at)) next
      out[[id]] <- list(
        en = .cmsel_txt(recibo$generated_at), aula = pagina$aula,
        plantilla = .cmsel_txt(recibo$template_ref$sha256), deployment = .cmsel_txt(recibo$deployment_fingerprint)
      )
    }
  }
  out
}

# Por qué una ficha generada ya no vale: lo que se imprimió no es lo que saldría hoy.
.cmsel_cambios <- function(generada, aula, plantilla, deployment) {
  c(
    # Un recibo anterior no guardaba el aula impresa: sin ese dato no se afirma que cambió.
    if (!is.null(generada$aula) && !identical(.cmsel_txt(generada$aula), aula)) "aula",
    if (nzchar(plantilla) && !identical(generada$plantilla, plantilla)) "plantilla",
    if (nzchar(deployment) && !identical(generada$deployment, deployment)) "enlace"
  )
}

#' Las fichas del plan con lo que permite elegir cuáles imprimir. Lectura pura.
#' @keywords internal
collection_material_fichas_get <- function(sid) {
  session <- session_get(sid)
  state <- .collection_current(session)
  units <- Filter(function(u) is.list(u) && nzchar(.cmsel_txt(u$unit_id)), state$plan$units %||% list())
  agenda <- .cmsel_agenda(session, units)
  generadas <- .cmsel_generadas(state)
  plantilla <- .cmsel_txt(tryCatch(.cm_material_template(state)$template_sha256, error = function(e) ""))
  deployment <- if (is.list(state$deployment)) .cmsel_txt(tryCatch(.collection_deployment_fingerprint(state$deployment), error = function(e) "")) else ""
  filas <- lapply(units, function(unit) {
    id <- .cmsel_txt(unit$unit_id); dims <- unit$dimensions %||% list(); cita <- agenda[[id]] %||% list()
    aula <- .cmsel_txt(cita$aula); if (!nzchar(aula)) aula <- .cmsel_txt(dims$venue)
    g <- generadas[[id]]
    cambios <- if (is.null(g)) character(0) else .cmsel_cambios(g, aula, plantilla, deployment)
    list(
      unit_id = id, fecha = .cmsel_txt(cita$fecha), hora = .cmsel_txt(cita$hora), aula = aula,
      aplicador = .cmsel_txt(cita$aplicador), visita = .cmsel_txt(cita$visita),
      estado = if (is.null(g)) "sin_generar" else if (length(cambios)) "cambio" else "al_dia",
      generada_en = if (is.null(g)) "" else g$en, cambios = as.list(cambios)
    )
  })
  list(
    ok = TRUE, schema = "collection_material_fichas/v1", fichas = filas,
    con_agenda = any(vapply(filas, function(f) nzchar(f$fecha), TRUE)),
    con_reparto = any(vapply(filas, function(f) nzchar(f$aplicador), TRUE))
  )
}

# --- Selección y entrega por aplicador ---

#' La instancia recortada a las unidades pedidas, en el orden pedido.
#' @keywords internal
.cmsel_recortar <- function(instance, unit_refs) {
  if (is.null(unit_refs)) return(instance)
  pedidas <- as.character(unlist(unit_refs, use.names = FALSE))
  propias <- as.character(unlist(instance$unit_refs, use.names = FALSE))
  if (!length(pedidas) || anyNA(pedidas) || any(!nzchar(pedidas)) || anyDuplicated(pedidas)) {
    stop_api(422, "E_COLLECTION_MATERIAL_RENDER_INVALID", "Elige al menos una ficha y no repitas ninguna.")
  }
  ajenas <- setdiff(pedidas, propias)
  if (length(ajenas)) {
    stop_api(422, "E_COLLECTION_MATERIAL_RENDER_INVALID", "Hay fichas elegidas que ya no están en el plan: vuelve a elegirlas.",
             details = list(unit_refs = as.list(utils::head(ajenas, 20L))))
  }
  instance$unit_refs <- as.list(pedidas)
  instance
}

.CMSEL_SIN_APLICADOR <- "Sin aplicador"

#' Las unidades pedidas, repartidas por aplicador y cada quien en el orden de su agenda.
#' @keywords internal
.cmsel_entregas <- function(plan, instance, agenda) {
  units <- plan$units %||% list()
  por_id <- stats::setNames(units, vapply(units, function(u) .cmsel_txt(u$unit_id), ""))
  filas <- lapply(as.character(unlist(instance$unit_refs, use.names = FALSE)), function(id) {
    unit <- por_id[[id]]; dims <- unit$dimensions %||% list(); cita <- agenda[[id]] %||% list()
    list(
      unit_id = id, aplicador = .cmsel_txt(cita$aplicador), fecha = .cmsel_txt(cita$fecha), hora = .cmsel_txt(cita$hora),
      codigo = .cmsel_codigo(unit), curso = .cmsel_txt(dims$course_name), facultad = .cmsel_txt(dims$faculty),
      aula = .cmsel_txt(dims$venue), elegibles = .cmsel_txt(dims$eligible_n)
    )
  })
  quien <- vapply(filas, `[[`, "", "aplicador")
  if (!any(nzchar(quien))) {
    stop_api(409, "E_COLLECTION_MATERIAL_SIN_REPARTO",
             "Ninguna de las fichas elegidas tiene aplicador: el reparto se hace en Monitoreo con la disponibilidad del equipo.")
  }
  nombres <- sort(unique(quien[nzchar(quien)]))
  entrega <- function(nombre, propias) {
    # Una cita sin fecha u hora va al final de lo suyo, no al principio.
    clave <- vapply(propias, function(f) paste(if (nzchar(f$fecha)) f$fecha else "9999", if (nzchar(f$hora)) f$hora else "99"), "")
    list(nombre = nombre, filas = propias[order(clave)])
  }
  out <- lapply(nombres, function(n) entrega(n, filas[quien == n]))
  if (any(!nzchar(quien))) out <- c(out, list(entrega(.CMSEL_SIN_APLICADOR, filas[!nzchar(quien)])))
  out
}

.cmsel_dia <- function(fecha) {
  if (!nzchar(fecha)) return("Sin fecha")
  d <- as.Date(fecha)
  dias <- c("dom", "lun", "mar", "mié", "jue", "vie", "sáb")
  meses <- c("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic")
  p <- as.POSIXlt(d)
  sprintf("%s %d %s", dias[[p$wday + 1L]], p$mday, meses[[p$mon + 1L]])
}

# Columnas de la relación. Observaciones se escribe a mano: se lleva el ancho que dejan las demás.
.cmsel_columnas <- function(ancho) {
  w <- c(Fecha = 0.09, Hora = 0.055, `Código` = 0.075, `Curso y facultad` = 0.185, Aula = 0.115, Elegibles = 0.075, Entregada = 0.085)
  c(w, Observaciones = ancho - sum(w))
}

# Relación de entrega de un aplicador: qué fichas lleva, en qué día, hora y aula, y las firmas.
.cmsel_relacion_pdf <- function(proyecto, entrega, out_pdf) {
  ctx <- list(estudio = .cmsel_txt(proyecto$name))
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type(); geo <- pulso_pdf_geo("portrait")
  m <- geo$margin; ancho <- 1 - 2 * m
  filas <- entrega$filas
  anchos <- .cmsel_columnas(ancho); rot <- names(anchos)
  xs <- m + c(0, cumsum(anchos))
  fila_h <- .mtp_py(32, geo); cab_h <- .mtp_py(18, geo); firmas_h <- .mtp_py(.MTPE_FIRMAS[["alto"]], geo)
  pulso_pdf_abrir(out_pdf, geo, incrustar = TRUE)
  on.exit(grDevices::dev.off(), add = TRUE)
  dias <- length(unique(Filter(nzchar, vapply(filas, `[[`, "", "fecha"))))
  sub <- paste(c(sprintf("%d %s", length(filas), if (length(filas) == 1L) "ficha" else "fichas"),
                 if (dias) sprintf("%d %s", dias, if (dias == 1L) "día" else "días")), collapse = ", ")
  i <- 1L; pagina <- 0L; firmado <- FALSE; dia_previo <- ""
  while (i <= length(filas) || !firmado) {
    grid::grid.newpage(); pagina <- pagina + 1L
    cab <- list(casilla = list(rotulo = "Fichas", valor = as.character(length(filas))), hoja = as.character(pagina), subtitulo = sub)
    y <- .mtp_cabecera(ctx, cab, "Relación de entrega", "Fichas asignadas", geo, tk)
    y <- .mtp_fila_campos(list(list("Aplicador", entrega$nombre, peso = 3)), m, y - .mtp_py(4, geo), ancho, tk, geo)
    y <- y - .mtp_py(8, geo)
    if (i <= length(filas)) {
      .mtp_caja(m, y, ancho, cab_h, fill = tk$navy)
      for (k in seq_along(rot)) .hojas_ruta_hd_txt_at(rot[[k]], xs[[k]] + .mtp_px(5, geo), y - cab_h / 2, 7.4, "white", "bold")
      y <- y - cab_h
      cabe <- max(1L, floor((y - .MTP_PISO + 1e-9) / fila_h))
      for (f in filas[i:min(length(filas), i + cabe - 1L)]) {
        yc <- y - fila_h / 2
        # Una regla más marcada separa los días.
        grid::grid.lines(x = c(m, m + ancho), y = rep(y, 2),
                         gp = grid::gpar(col = if (identical(f$fecha, dia_previo)) tk$rule else tk$soft, lwd = if (identical(f$fecha, dia_previo)) 0.5 else 0.9))
        dia_previo <- f$fecha
        for (k in seq_along(rot)) {
          x <- xs[[k]] + .mtp_px(5, geo)
          # Lo que no cabe baja de cuerpo y, en el mínimo legible, se corta antes de montarse sobre la columna vecina.
          escribir <- function(v, dy, pt, col, face = "plain") {
            libre <- anchos[[k]] - .mtp_px(8, geo)
            while (pt > 6.2 && .mtp_ancho_txt(v, pt, face) > libre) pt <- pt - 0.2
            while (nchar(v) > 4L && .mtp_ancho_txt(v, pt, face) > libre) v <- paste0(trimws(substr(v, 1L, nchar(v) - 4L)), "...")
            .hojas_ruta_hd_txt_at(v, x, yc + dy, pt, col, face)
          }
          switch(rot[[k]],
            Fecha = escribir(.cmsel_dia(f$fecha), 0, 8.4, if (nzchar(f$fecha)) tk$ink else tk$soft),
            Hora = if (nzchar(f$hora)) escribir(f$hora, 0, 8.4, tk$ink),
            `Código` = escribir(f$codigo, 0, 8.6, tk$ink, "bold"),
            `Curso y facultad` = {
              escribir(if (nzchar(f$curso)) f$curso else f$facultad, if (nzchar(f$curso) && nzchar(f$facultad)) .mtp_py(5, geo) else 0, 8.4, tk$ink)
              if (nzchar(f$curso) && nzchar(f$facultad)) escribir(f$facultad, -.mtp_py(6, geo), 6.8, tk$soft)
            },
            # El aula es a donde hay que llegar: si no cabe en una línea va en dos, no cortada.
            Aula = {
              aula <- if (nzchar(f$aula)) f$aula else "Por confirmar"
              lineas <- if (.mtp_ancho_txt(aula, 8.4) <= anchos[[k]] - .mtp_px(8, geo)) aula else utils::head(strwrap(aula, ceiling(nchar(aula) / 2) + 3L), 2L)
              if (length(lineas) == 2L) { escribir(lineas[[1]], .mtp_py(5, geo), 7.6, tk$ink); escribir(lineas[[2]], -.mtp_py(5, geo), 7.6, tk$ink) }
              else escribir(lineas, 0, 8.4, if (nzchar(f$aula)) tk$ink else tk$soft)
            },
            Elegibles = if (nzchar(f$elegibles)) escribir(f$elegibles, 0, 8.4, tk$ink),
            Entregada = grid::grid.rect(x = xs[[k]] + anchos[[k]] / 2, y = yc, width = .mtp_px(11, geo), height = .mtp_py(11, geo),
                                        gp = grid::gpar(fill = "white", col = tk$ink, lwd = 0.7))
          )
        }
        y <- y - fila_h
        i <- i + 1L
      }
      grid::grid.lines(x = c(m, m + ancho), y = rep(y, 2), gp = grid::gpar(col = tk$rule, lwd = 0.5))
    }
    if (i > length(filas) && y - firmas_h > .MTP_PISO) {
      .mtpe_firmas(m, y - .mtp_py(.MTPE_FIRMAS[["aire"]], geo), ancho, tk, geo, quien = "quien aplica")
      firmado <- TRUE
    }
    .mtp_pie(ctx, "Relación de entrega", pagina, tk, ty, geo)
  }
  invisible(pagina)
}

#' Un PDF por aplicador (relación y fichas en el orden de su agenda) o, en `format = "pdf"`, todos seguidos.
#'
#' Corre dentro del trabajo de materiales, sin sesión.
#' @return `page_map` del archivo: las páginas de la relación van sin unidad.
#' @keywords internal
.cmsel_render_por_aplicador <- function(compiled, snapshot, format, result_path, report) {
  stage <- tempfile("fichas-por-aplicador-", tmpdir = dirname(result_path)); dir.create(stage)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  indices <- .cmj_paginas_por_unidad(compiled)
  geo <- pulso_pdf_geo("portrait")
  mapa <- list(); partes <- character(0); usados <- character(0)
  n <- length(snapshot$entregas)
  for (k in seq_len(n)) {
    entrega <- snapshot$entregas[[k]]
    relacion <- file.path(stage, sprintf("relacion_%03d.pdf", k))
    paginas_rel <- .cmsel_relacion_pdf(snapshot$project, entrega, relacion)
    propias <- unlist(lapply(entrega$filas, function(f) indices[[f$unit_id]]), use.names = FALSE)
    fichas <- file.path(stage, sprintf("fichas_%03d.pdf", k))
    collection_material_render_compiled(.cmj_page_subset(compiled, propias), fichas, device = "pdf",
                                        brand_assets = snapshot$brand_assets %||% list())
    # Una ficha con verso se imprime a doble cara: la relación termina en página par para que la ficha empiece hoja.
    blanca <- NULL
    if (length(snapshot$template$pages) %% 2L == 0L && paginas_rel %% 2L == 1L) {
      blanca <- file.path(stage, "blanca.pdf")
      if (!file.exists(blanca)) { grDevices::pdf(blanca, width = geo$page_w, height = geo$page_h); grid::grid.newpage(); grDevices::dev.off() }
      paginas_rel <- paginas_rel + 1L
    }
    nombre <- .cmj_path_segment(entrega$nombre, "Sin aplicador")
    usados <- c(usados, nombre)
    if (sum(usados == nombre) > 1L) nombre <- sprintf("%s (%d)", nombre, sum(usados == nombre))
    archivo <- file.path(stage, paste0(nombre, ".pdf"))
    .hojas_ruta_combinar_pdf(c(relacion, blanca, fichas), archivo)
    partes <- c(partes, archivo)
    mapa <- c(mapa, rep(list(list(unit_id = NULL, access_id = NULL)), paginas_rel), compiled$page_map[propias])
    report("render", current = k, total = n, percent = 40L + as.integer(45 * k / n), message = sprintf("Fichas por aplicador: %d de %d", k, n))
  }
  if (identical(format, "pdf")) {
    .hojas_ruta_combinar_pdf(partes, result_path)
  } else {
    zip::zipr(result_path, files = basename(partes), root = stage, mode = "mirror")
  }
  lapply(seq_along(mapa), function(p) c(list(page = as.integer(p)), mapa[[p]][setdiff(names(mapa[[p]]), "page")]))
}
