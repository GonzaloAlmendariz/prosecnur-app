# collection_territorial_por_encuestador.R: el material impreso, por encuestador (ADR 0170).
#
# El paquete de campo sale ordenado por distrito y manzana, que es como lo pide la imprenta. Quien coordina reparte
# otra cosa: un juego por persona. Aquí cada encuestador recibe un PDF con lo que lleva, en el orden en que se usa:
#   - relación de entrega: sus UMP con el QR de su ubicación, casillas de entregado y devuelto, y las firmas;
#   - carta de presentación, si se elige;
#   - por cada UMP, su ficha (o su hoja de conteo por cuotas), su hoja de ruteo y su hoja de consolidados.
# Con doble cara, cada documento empieza en una hoja nueva. Las credenciales no van: se imprimen ocho por hoja en
# cartulina (collection_territorial_credenciales.R).
#
# Con el campo en marcha se puede imprimir solo lo que cambió: las hojas de las UMP que entraron o cuyos datos impresos
# son otros, y una relación que también lista las que la persona devuelve.
#
# Quién lleva qué sale de la asignación (collection_territorial_asignacion.R); un reemplazo va con su titular salvo
# que tenga a otra persona. Al generar se anota la fecha y una huella de lo impreso por persona, para saber después a
# quién hay que volver a imprimirle y qué UMP entraron o salieron.
#
# Clave de sesión `material_territorial_por_encuestador` (persistible):
#   list(schema, por_campana = list(<id> = list(opciones = list(piezas, con_reemplazos, doble_cara),
#                                               personas = list(<codigo> = list(en, huella, unidades, por_unidad)))))

MATERIAL_TERRITORIAL_POR_ENCUESTADOR_SCHEMA <- "material_territorial_por_encuestador/v1"
.MTPE_PIEZAS <- list(ump = c("relacion", "carta", "fichas", "ruteo", "consolidados"),
                     cuotas = c("relacion", "carta", "conteo", "ruteo", "consolidados"))
.MTPE_ROTULOS <- c(fichas = "ficha", conteo = "hoja de conteo", ruteo = "hoja de ruteo", consolidados = "hoja de consolidados")

.mtpe_kind <- function(envio) if (identical(envio$kind, "cuotas")) "cuotas" else "ump"

.mtpe_estado <- function(s, cid) {
  x <- s[["material_territorial_por_encuestador"]]
  if (!is.list(x) || !identical(as.character(x$schema %||% ""), MATERIAL_TERRITORIAL_POR_ENCUESTADOR_SCHEMA)) return(list())
  e <- x$por_campana[[cid]]
  if (is.list(e)) e else list()
}

.mtpe_estado_guardar <- function(sid, cid, estado) {
  x <- session_get(sid)[["material_territorial_por_encuestador"]]
  if (!is.list(x) || !identical(as.character(x$schema %||% ""), MATERIAL_TERRITORIAL_POR_ENCUESTADOR_SCHEMA)) {
    x <- list(schema = MATERIAL_TERRITORIAL_POR_ENCUESTADOR_SCHEMA, por_campana = list())
  }
  x$por_campana[[cid]] <- estado
  session_set(sid, "material_territorial_por_encuestador", x)
}

# Opciones con forma: sin `piezas`, todas las del envío menos la carta; siempre queda al menos una.
.mtpe_opciones <- function(x, kind) {
  bool <- function(v, si_falta) { v <- unlist(v); if (length(v) == 1L && !is.na(v)) isTRUE(as.logical(v)) else si_falta }
  posibles <- .MTPE_PIEZAS[[kind]]
  piezas <- if (is.null(x$piezas)) setdiff(posibles, "carta") else intersect(posibles, as.character(unlist(x$piezas)))
  list(piezas = as.list(piezas), con_reemplazos = bool(x$con_reemplazos, TRUE), doble_cara = bool(x$doble_cara, TRUE))
}

# Qué lleva cada persona: list(codigo, nombre, unidades). Con unidades en el orden de la muestra, cada reemplazo
# después de los titulares. `por_unidad`: varias personas en una zona por cuotas aparecen todas.
.mtpe_reparto <- function(asig, unidades) {
  nombre_de <- stats::setNames(vapply(asig$equipo, `[[`, "", "nombre"), vapply(asig$equipo, `[[`, "", "codigo"))
  codigos <- unique(vapply(asig$asignacion, function(a) .mtp_txt(a$codigo), ""))
  # Un código que ya no está en el equipo no se imprime: la hoja saldría sin nombre.
  codigos <- codigos[codigos %in% names(nombre_de)]
  personas <- lapply(codigos, function(cod) {
    ids <- vapply(Filter(function(a) identical(.mtp_txt(a$codigo), cod), asig$asignacion), function(a) .mtp_txt(a$id_manzana), "")
    suyas <- Filter(function(u) u$unit_id %in% ids, unidades)
    es_rem <- vapply(suyas, function(u) identical(u$role, "reemplazo"), TRUE)
    list(codigo = cod, nombre = trimws(unname(nombre_de[cod])), unidades = c(suyas[!es_rem], suyas[es_rem]))
  })
  personas[order(vapply(personas, `[[`, "", "codigo"))]
}

.mtpe_encuestas <- function(unidades) {
  n <- vapply(unidades, function(u) {
    if (identical(u$role, "reemplazo")) return(0L)
    if (!is.null(u$n) && !is.na(u$n)) return(as.integer(u$n))
    if (is.na(u$rango_inicio %||% NA) || is.na(u$rango_fin %||% NA)) 0L else as.integer(u$rango_fin - u$rango_inicio + 1L)
  }, 0L)
  as.integer(sum(n))
}

# Lo que cambia lo impreso de una persona: sus UMP con su rango y su supervisor, su nombre, los códigos de resultado
# y el contacto de la carta.
.mtpe_huella <- function(persona, asig, formatos, contacto, unidades = persona$unidades) {
  filas <- lapply(unidades, function(u) list(u$unit_id, u$label, u$rango_inicio, u$rango_fin, u$n, u$cuotas,
                                             .mts_de_unidad(asig$supervisores, u)$supervisor_campo))
  digest::digest(list(persona$codigo, persona$nombre, filas, asig$supervisores$mesa, formatos, contacto), algo = "xxhash64")
}

# Las unidades que cuentan para comparar con lo impreso: con sus reemplazos, salvo que se imprimiera sin ellos.
.mtpe_vigentes <- function(persona, impreso) {
  if (is.list(impreso) && isFALSE(unlist(impreso$con_reemplazos))) Filter(function(u) !identical(u$role, "reemplazo"), persona$unidades) else persona$unidades
}

# La huella de cada unidad, para reimprimir solo las que cambiaron. El contacto va en la carta, no en sus hojas.
.mtpe_huellas_unidad <- function(persona, asig, formatos, unidades = persona$unidades) {
  h <- lapply(unidades, function(u) .mtpe_huella(persona, asig, formatos, NULL, list(u)))
  stats::setNames(h, vapply(unidades, `[[`, "", "unit_id"))
}

# Lo que hay que imprimirle a quien ya tiene material: `unidades`, las que entran o cambiaron, y `retiradas`, las que
# devuelve. Quien no tiene material, o a quien le cambió algo común a todo (la carta), recibe el juego entero.
.mtpe_solo_cambios <- function(persona, impreso, por_unidad, todas) {
  if (!is.list(impreso)) return(persona)
  antes <- impreso$por_unidad %||% list()
  ids <- vapply(persona$unidades, `[[`, "", "unit_id")
  cambia <- vapply(ids, function(id) !identical(.mtp_txt(antes[[id]]), .mtp_txt(por_unidad[[id]])), TRUE)
  salen <- setdiff(as.character(unlist(impreso$unidades)), ids)
  if (!any(cambia) && !length(salen)) return(persona)
  persona$unidades <- persona$unidades[cambia]
  persona$retiradas <- Filter(function(u) u$unit_id %in% salen, todas)
  persona$parcial <- TRUE
  persona
}

# La campaña, su envío y el reparto; los mismos 409 que las hojas cuando la muestra no está o cambió.
.mtpe_contexto <- function(sid, campaign_id, exigir_vigente = TRUE) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  fase <- .mcamp_territorial_fase_of(hit$entry)
  envio <- .mcamp_territorial_envio(s, fase)
  if (is.null(envio)) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_SIN_FUENTE", "La muestra enviada desde Hojas de ruta ya no está: vuelve a enviarla.",
             details = list(id = hit$entry$id, fase = fase))
  }
  if (exigir_vigente && .mcamp_territorial_stale(s, fase, envio)) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_DESACTUALIZADA",
             "La muestra cambió en Hojas de ruta desde el envío: reenvíala antes de imprimir las hojas.",
             details = list(id = hit$entry$id, fase = fase))
  }
  unidades <- .mta_unidades(envio)
  asig <- collection_territorial_asignacion_get(sid, hit$entry$id)
  formatos <- collection_territorial_formatos_get(sid, hit$entry$id)
  list(s = s, cid = hit$entry$id, envio = envio, kind = .mtpe_kind(envio), unidades = unidades, asig = asig,
       formatos = formatos[setdiff(names(formatos), "revision")], contacto = .mtct_de_sesion(s, hit$entry$id),
       personas = .mtpe_reparto(asig, unidades), estado = .mtpe_estado(s, hit$entry$id))
}

#' El material por encuestador: qué lleva cada persona y si lo impreso sigue al día (lectura pura).
#' @keywords internal
collection_territorial_por_encuestador_get <- function(sid, campaign_id = NULL) {
  ctx <- .mtpe_contexto(sid, campaign_id, exigir_vigente = FALSE)
  label_de <- stats::setNames(vapply(ctx$unidades, `[[`, "", "label"), vapply(ctx$unidades, `[[`, "", "unit_id"))
  generadas <- ctx$estado$personas %||% list()
  opciones <- .mtpe_opciones(ctx$estado$opciones %||% list(), ctx$kind)
  # Quien recibió material y ya no lleva ninguna UMP sigue en la lista: hay que recuperar lo que tiene.
  sin_umps <- setdiff(names(generadas), vapply(ctx$personas, `[[`, "", "codigo"))
  nombre_de <- stats::setNames(vapply(ctx$asig$equipo, `[[`, "", "nombre"), vapply(ctx$asig$equipo, `[[`, "", "codigo"))
  personas <- c(ctx$personas, lapply(sin_umps, function(cod) list(codigo = cod, nombre = if (is.na(nombre_de[cod])) "" else unname(nombre_de[cod]), unidades = list())))
  filas <- lapply(personas, function(p) {
    tit <- Filter(function(u) !identical(u$role, "reemplazo"), p$unidades)
    rem <- Filter(function(u) identical(u$role, "reemplazo"), p$unidades)
    g <- generadas[[p$codigo]]
    impresas <- if (is.list(g)) as.character(unlist(g$unidades)) else character(0)
    ahora <- .mtpe_vigentes(p, g)
    ids <- vapply(ahora, `[[`, "", "unit_id")
    rotulo <- function(x) { l <- unname(label_de[x]); ifelse(is.na(l), x, l) }
    estado <- if (!is.list(g)) "sin_generar"
              else if (identical(.mtp_txt(g$huella), .mtpe_huella(p, ctx$asig, ctx$formatos, ctx$contacto, ahora))) "al_dia" else "cambio"
    distritos <- unique(Filter(nzchar, vapply(tit, function(u) .mtp_txt(u$distrito %||% u$zona_o_area_nombre), "")))
    list(codigo = p$codigo, nombre = p$nombre, titulares = length(tit), reemplazos = length(rem), encuestas = .mtpe_encuestas(tit),
         distritos = as.list(distritos), umps = as.list(vapply(tit, `[[`, "", "label")), estado = estado,
         generado_en = if (is.list(g)) .mtp_txt(g$en) else "",
         entran = as.list(if (is.list(g)) rotulo(setdiff(ids, impresas)) else character(0)),
         salen = as.list(if (is.list(g)) rotulo(setdiff(impresas, ids)) else character(0)))
  })
  titulares <- Filter(function(u) !identical(u$role, "reemplazo"), ctx$unidades)
  con <- unique(unlist(lapply(ctx$personas, function(p) vapply(p$unidades, `[[`, "", "unit_id"))))
  sin <- sum(!vapply(titulares, `[[`, "", "unit_id") %in% (con %||% character(0)))
  list(ok = TRUE, campaign_id = ctx$cid, kind = ctx$kind, stale = isTRUE(ctx$asig$stale), equipo = length(ctx$asig$equipo),
       titulares = length(titulares), sin_encuestador = as.integer(sin), opciones = opciones, personas = filas)
}

# --- Ubicación de cada UMP ---

#' Enlace de Google Maps a un punto (Maps URLs, sin clave). NA sin coordenadas.
#' @keywords internal
.mtpe_enlace_mapa <- function(lat, lon) {
  if (!length(lat) || !length(lon) || !is.finite(lat[1]) || !is.finite(lon[1])) return(NA_character_)
  sprintf("https://www.google.com/maps/search/?api=1&query=%.5f%%2C%.5f", lat[1], lon[1])
}

# Un punto dentro de cada manzana pedida, desde la cartografía empaquetada del distrito.
.mtpe_puntos <- function(ubigeo, ids) {
  m <- .monitoreo_territorial_read_block_sf(ubigeo)
  if (is.null(m) || !nrow(m)) return(NULL)
  fila <- match(ids, m$.__id_manzana)
  # Los identificadores de la cartografía pueden llevar un cero final que el marco no trae.
  falta <- is.na(fila)
  fila[falta] <- match(sub("0$", "", ids[falta]), m$.__id_norm)
  hay <- which(!is.na(fila))
  out <- data.frame(lat = rep(NA_real_, length(ids)), lon = rep(NA_real_, length(ids)))
  if (!length(hay)) return(out)
  xy <- sf::st_coordinates(suppressWarnings(sf::st_point_on_surface(sf::st_geometry(m)[fila[hay]])))
  out$lon[hay] <- xy[, 1]; out$lat[hay] <- xy[, 2]
  out
}

# El enlace de cada UMP a su manzana; NA si el distrito no tiene cartografía.
.mtpe_enlaces <- function(unidades, puntos = .mtpe_puntos) {
  ids <- vapply(unidades, `[[`, "", "unit_id")
  ubigeos <- vapply(unidades, function(u) .mtp_txt(u$ubigeo), "")
  out <- stats::setNames(rep(NA_character_, length(ids)), ids)
  for (ub in unique(ubigeos[nzchar(ubigeos)])) {
    aqui <- which(ubigeos == ub)
    p <- tryCatch(puntos(ub, ids[aqui]), error = function(e) NULL)
    if (!is.data.frame(p) || nrow(p) != length(aqui)) next
    out[aqui] <- vapply(seq_along(aqui), function(i) .mtpe_enlace_mapa(p$lat[i], p$lon[i]), "")
  }
  out
}

# --- Relación de entrega ---

.MTPE_QR_PT <- 47
.MTPE_FILA_PT <- 53

.mtpe_qr <- function(enlace, x, y, lado_pt, geo) {
  m <- collection_qr_matrix(enlace, correction = "L")
  n <- nrow(m); mx <- .mtp_px(lado_pt, geo) / n; my <- .mtp_py(lado_pt, geo) / n
  x0 <- x - n * mx / 2; y0 <- y + n * my / 2
  grid::grid.rect(x = x, y = y, width = n * mx, height = n * my, gp = grid::gpar(fill = "white", col = NA))
  # Módulos en vector: como imagen, el visor los suaviza y el código impreso pierde borde. Los contiguos de una fila
  # van en un solo rectángulo.
  tramos <- do.call(rbind, lapply(seq_len(n), function(f) {
    r <- rle(m[f, ]); fin <- cumsum(r$lengths); ini <- fin - r$lengths
    if (any(r$values)) data.frame(f = f, ini = ini[r$values], largo = r$lengths[r$values])
  }))
  grid::grid.rect(x = x0 + tramos$ini * mx, y = y0 - (tramos$f - 1) * my, width = tramos$largo * mx, height = my * 1.02,
                  just = c("left", "top"), gp = grid::gpar(fill = "black", col = NA))
}

# Entrega y devolución, cada una con su fecha y las dos firmas.
# Puntos que ocupan las firmas al pie de la última página: aire sobre los títulos, paso entre renglones y alto total.
.MTPE_FIRMAS <- c(aire = 20, paso = 21, alto = 92)
.mtpe_firmas <- function(x0, y, w, tk, geo, quien = "quien encuesta") {
  sep <- .mtp_px(16, geo); mitad <- (w - sep) / 2
  for (k in 1:2) {
    x <- x0 + (k - 1) * (mitad + sep)
    .hojas_ruta_hd_txt_at(c("Entrega del material", "Devolución del material")[[k]], x, y, 9, tk$navy, "bold")
    yy <- y
    for (campo in c("Fecha", paste("Firma de", quien), "Firma de la supervisión")) {
      yy <- yy - .mtp_py(.MTPE_FIRMAS[["paso"]], geo)
      .hojas_ruta_hd_txt_at(campo, x, yy, 7.6, tk$soft)
      x1 <- x + .mtp_ancho_txt(campo, 7.6) + .mtp_px(6, geo)
      grid::grid.lines(x = c(x1, x + mitad), y = rep(yy - .mtp_py(3, geo), 2), gp = grid::gpar(col = tk$ink, lwd = 0.6))
    }
  }
}

# Columnas de la relación. Observaciones es lo único que se escribe en prosa: se lleva todo el ancho que dejan las demás.
.mtpe_columnas <- function(cuotas, con_mapa, ancho) {
  w <- c(UMP = 0.115, `Distrito y zona` = 0.175, Encuestas = 0.085, if (con_mapa) c(`Ubicación` = 0.09), Entregado = 0.08, Devuelto = 0.075)
  if (cuotas) names(w)[[1]] <- "Unidad"
  c(w, Observaciones = ancho - sum(w))
}

.mtpe_relacion_pdf <- function(ctx, persona, piezas, out_pdf) {
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type(); geo <- pulso_pdf_geo("portrait")
  m <- geo$margin; ancho <- 1 - 2 * m
  filas <- persona$filas
  con_mapa <- any(!is.na(vapply(filas, function(f) f$enlace %||% NA_character_, "")))
  anchos <- .mtpe_columnas(identical(persona$kind, "cuotas"), con_mapa, ancho); rot <- names(anchos)
  xs <- m + c(0, cumsum(anchos))
  fila_h <- .mtp_py(if (con_mapa) .MTPE_FILA_PT else 32, geo); cab_h <- .mtp_py(18, geo)
  firmas_h <- .mtp_py(.MTPE_FIRMAS[["alto"]], geo)
  pulso_pdf_abrir(out_pdf, geo, incrustar = TRUE)
  on.exit(grDevices::dev.off(), add = TRUE)
  cuenta <- function(n, uno, varios) sprintf("%d %s", n, if (n == 1L) uno else varios)
  parcial <- isTRUE(persona$parcial)
  titulo <- if (parcial) "Cambios en el material" else "Relación de entrega"
  salen <- length(Filter(function(f) isTRUE(f$retirada), filas))
  tit <- sum(!vapply(filas, function(f) f$reemplazo || isTRUE(f$retirada), TRUE)); rem <- length(filas) - tit - salen
  sub <- if (parcial) paste(c(if (tit + rem) paste(tit + rem, "por entregar"), if (salen) paste(salen, "por devolver")), collapse = ", ") else paste(c(if (identical(persona$kind, "cuotas")) cuenta(tit, "unidad", "unidades") else cuenta(tit, "titular", "titulares"),
                 if (rem) cuenta(rem, "reemplazo", "reemplazos"), cuenta(persona$encuestas, "encuesta", "encuestas")), collapse = ", ")
  if (tit + rem == 0L) piezas <- character(0)
  juego <- unname(.MTPE_ROTULOS[intersect(names(.MTPE_ROTULOS), piezas)])
  juego_txt <- if (length(juego) > 1L) paste(paste(utils::head(juego, -1L), collapse = ", "), "y", utils::tail(juego, 1L)) else juego
  i <- 1L; pagina <- 0L; firmado <- FALSE
  while (i <= length(filas) || !firmado) {
    grid::grid.newpage(); pagina <- pagina + 1L
    cab <- list(casilla = list(rotulo = "Código", valor = persona$codigo), hoja = as.character(pagina), subtitulo = sub)
    y <- .mtp_cabecera(ctx, cab, titulo, if (!parcial) "Material asignado" else if (identical(persona$kind, "cuotas")) "Unidades que cambian" else "UMP que cambian", geo, tk)
    y <- .mtp_fila_campos(list(list("Encuestador", persona$nombre, peso = 3), list("Supervisor de campo", persona$supervisor, peso = 2)),
                          m, y - .mtp_py(4, geo), ancho, tk, geo)
    if (length(juego_txt)) {
      .hojas_ruta_hd_txt_at(sprintf("Cada %s lleva %s.", if (identical(persona$kind, "cuotas")) "unidad" else "UMP", juego_txt), m, y - .mtp_py(12, geo), 8, tk$soft)
      y <- y - .mtp_py(20, geo)
    } else y <- y - .mtp_py(8, geo)
    if (i <= length(filas)) {
      .mtp_caja(m, y, ancho, cab_h, fill = tk$navy)
      for (c in seq_along(rot)) .hojas_ruta_hd_txt_at(rot[[c]], xs[[c]] + .mtp_px(5, geo), y - cab_h / 2, 7.4, "white", "bold")
      y <- y - cab_h
      cabe <- max(1L, floor((y - .MTP_PISO + 1e-9) / fila_h))
      for (f in filas[i:min(length(filas), i + cabe - 1L)]) {
        yc <- y - fila_h / 2
        if (isTRUE(f$reemplazo)) .mtp_caja(m, y, ancho, fila_h, fill = tk$canvas)
        grid::grid.lines(x = c(m, m + ancho), y = rep(y, 2), gp = grid::gpar(col = tk$rule, lwd = 0.5))
        for (c in seq_along(rot)) {
          x <- xs[[c]] + .mtp_px(5, geo)
          # Un valor que no cabe en su columna baja de cuerpo antes que montarse sobre la vecina.
          cabe_en <- function(v, pt, face) {
            while (pt > 5.6 && .mtp_ancho_txt(v, pt, face) > anchos[[c]] - .mtp_px(8, geo)) pt <- pt - 0.2
            pt
          }
          dos <- function(a, b, face = "plain") {
            a <- .mtp_txt(a); b <- .mtp_txt(b)
            .hojas_ruta_hd_txt_at(a, x, yc + if (nzchar(b)) .mtp_py(5, geo) else 0, cabe_en(a, 8.6, face), tk$ink, face)
            if (nzchar(b)) .hojas_ruta_hd_txt_at(b, x, yc - .mtp_py(6, geo), cabe_en(b, 6.8, "plain"), tk$soft)
          }
          switch(rot[[c]],
            UMP = , Unidad = dos(f$ump, f$reemplaza, "bold"),
            `Distrito y zona` = dos(f$distrito, paste(c(.mtp_txt(f$zona), if (nzchar(.mtp_txt(f$manzana))) paste("manzana", f$manzana)), collapse = ", ")),
            Encuestas = dos(f$encuestas, ""),
            `Ubicación` = if (isTRUE(f$retirada)) NULL else if (!is.na(f$enlace %||% NA)) .mtpe_qr(f$enlace, xs[[c]] + anchos[[c]] / 2, yc, .MTPE_QR_PT, geo)
                          else .hojas_ruta_hd_txt_at("Sin mapa", x, yc, 6.8, tk$soft),
            Entregado = , Devuelto = if (!(isTRUE(f$retirada) && rot[[c]] == "Entregado")) grid::grid.rect(x = xs[[c]] + anchos[[c]] / 2, y = yc, width = .mtp_px(11, geo), height = .mtp_py(11, geo),
                                                     gp = grid::gpar(fill = "white", col = tk$ink, lwd = 0.7)))
        }
        y <- y - fila_h
        grid::grid.lines(x = c(m, m + ancho), y = rep(y, 2), gp = grid::gpar(col = tk$rule, lwd = 0.5))
        i <- i + 1L
      }
    }
    if (i > length(filas) && y - firmas_h > .MTP_PISO) {
      .mtpe_firmas(m, y - .mtp_py(.MTPE_FIRMAS[["aire"]], geo), ancho, tk, geo)
      firmado <- TRUE
    }
    .mtp_pie(ctx, titulo, pagina, tk, ty, geo)
  }
  attr(out_pdf, "paginas") <- pagina
  invisible(out_pdf)
}

# --- El trabajo: un PDF por persona ---

.mtpe_archivo <- function(persona) {
  nombre <- hojas_ruta_sanitize_filename(trimws(paste(persona$codigo, persona$nombre)))
  paste0(nombre, ".pdf")
}

.mtpe_unir <- function(partes, out_pdf, doble_cara) {
  partes <- partes[file.exists(partes)]
  if (doble_cara) {
    geo <- pulso_pdf_geo("portrait")
    blanca <- tempfile(fileext = ".pdf"); on.exit(unlink(blanca), add = TRUE)
    grDevices::pdf(blanca, width = geo$page_w, height = geo$page_h); grid::grid.newpage(); grDevices::dev.off()
    impares <- vapply(partes, function(p) qpdf::pdf_length(p) %% 2L == 1L, TRUE)
    # La última no la necesita: detrás no sigue nada.
    partes <- unlist(lapply(seq_along(partes), function(i) c(partes[[i]], if (impares[[i]] && i < length(partes)) blanca)), use.names = FALSE)
  }
  .hojas_ruta_combinar_pdf(partes, out_pdf)
}

#' Dibuja el material de cada persona. Corre en un proceso aparte, sin sesión: todo llega en `trabajo`.
#' @keywords internal
collection_territorial_por_encuestador_dibujar <- function(trabajo, result_path, progress_path = NULL) {
  report <- if (exists("job_progress_writer", mode = "function")) job_progress_writer(progress_path) else function(...) invisible(NULL)
  report("preview", percent = 2, message = "Preparando el reparto")
  stage <- tempfile("por_encuestador_"); dir.create(stage)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  piezas <- trabajo$piezas
  personas <- trabajo$personas
  unidades <- unlist(lapply(personas, `[[`, "unidades"), recursive = FALSE)
  unidades <- unidades[!duplicated(vapply(unidades, `[[`, "", "unit_id"))]
  ids <- vapply(unidades, `[[`, "", "unit_id")
  ruta <- function(pieza, id) file.path(stage, sprintf("%s_%04d.pdf", pieza, match(id, ids)))

  if ("fichas" %in% piezas && length(ids)) {
    sample <- .hojas_ruta_prepare_delivery_sample(trabajo$config, trabajo$sample)
    qt <- .hojas_ruta_rows_df(sample$quota$table %||% list())
    render_ctx <- .hojas_ruta_render_context(sample)
    tareas <- Filter(Negate(is.null), lapply(ids, function(id) {
      b <- hojas_ruta_vp_buscar_bloque(sample, id)
      if (is.null(b)) return(NULL)
      qdom <- if (nrow(qt) && "territorio" %in% names(qt)) qt[qt$territorio %in% c(b$block$territorio_muestral, "TOTAL"), , drop = FALSE] else qt
      list(block = b$block, qdom = qdom, out_pdf = ruta("fichas", id))
    }))
    .hojas_ruta_entrega_fichas(tareas, sample, render_ctx, function(hechas, total) {
      report("pdf", current = hechas, total = total, percent = 5 + round(60 * hechas / total), message = sprintf("Fichas: %d de %d", hechas, total))
    }, personal = trabajo$personal)
  }
  hojas <- intersect(c("conteo", "ruteo", "consolidados"), piezas)
  papel <- trabajo$papel
  for (k in seq_along(ids)) {
    for (h in hojas) {
      # Una zona por cuotas con fichas trae una cabecera por ficha; una UMP, una sola.
      uno <- papel; uno$cabeceras <- Filter(function(c) identical(c$unit_id, ids[[k]]), papel$cabeceras)
      if (!length(uno$cabeceras)) next
      switch(h, conteo = .mtp_conteo_pdf(uno, ruta(h, ids[[k]])), ruteo = .mtp_ruteo_pdf(uno, ruta(h, ids[[k]])),
             consolidados = .mtp_consolidados_pdf(uno, ruta(h, ids[[k]])))
    }
    if (length(hojas)) report("pdf", current = k, total = length(ids), percent = 65 + round(20 * k / length(ids)), message = sprintf("Hojas de papel: %d de %d", k, length(ids)))
  }
  enlaces <- if ("relacion" %in% piezas && identical(trabajo$kind, "ump")) .mtpe_enlaces(unidades) else stats::setNames(rep(NA_character_, length(ids)), ids)
  label_de <- stats::setNames(trabajo$labels, names(trabajo$labels))
  salida <- character(0)
  for (k in seq_along(personas)) {
    p <- personas[[k]]
    partes <- character(0)
    if ("relacion" %in% piezas) {
      p$filas <- lapply(c(p$unidades, lapply(p$retiradas, function(u) c(u, list(retirada = TRUE)))), function(u) {
        es_rem <- identical(u$role, "reemplazo")
        list(ump = u$label, reemplazo = es_rem, retirada = isTRUE(u$retirada), reemplaza = if (isTRUE(u$retirada)) "Por devolver" else if (es_rem && !is.na(u$titular_id %||% NA)) paste("Reemplaza a", unname(label_de[u$titular_id])) else "",
             distrito = .hojas_ruta_ficha_nombre(.mtp_txt(u$distrito %||% u$zona_o_area_nombre)),
             zona = if (!identical(trabajo$kind, "cuotas") && nzchar(.mtp_txt(u$zona))) paste("Zona", .hojas_ruta_rotulo_zona(u$zona)) else .mtp_txt(u$estrato_rotulo), manzana = .mtp_txt(u$manzana),
             encuestas = if (!is.na(u$rango_inicio %||% NA) && !is.na(u$rango_fin %||% NA)) sprintf("%d a %d", u$rango_inicio, u$rango_fin) else .mtp_txt(u$n),
             enlace = unname(enlaces[u$unit_id]))
      })
      p$kind <- trabajo$kind
      rel <- file.path(stage, sprintf("relacion_%03d.pdf", k))
      .mtpe_relacion_pdf(papel, p, piezas, rel)
      partes <- c(partes, rel)
    }
    if ("carta" %in% piezas) {
      carta <- file.path(stage, sprintf("carta_%03d.pdf", k))
      uno <- trabajo$carta; uno$equipo <- list(list(codigo = p$codigo, nombre = p$nombre))
      .mtc_carta_pdf(uno, carta)
      partes <- c(partes, carta)
    }
    for (u in p$unidades) partes <- c(partes, vapply(intersect(c("fichas", hojas), piezas), ruta, "", id = u$unit_id))
    archivo <- file.path(stage, .mtpe_archivo(p))
    .mtpe_unir(partes, archivo, trabajo$doble_cara)
    salida <- c(salida, archivo)
    report("pdf-merge", current = k, total = length(personas), percent = 85 + round(12 * k / length(personas)),
           message = sprintf("Material por persona: %d de %d", k, length(personas)))
  }
  if (length(salida) == 1L) {
    file.copy(salida, result_path, overwrite = TRUE)
  } else {
    old <- setwd(stage); on.exit(setwd(old), add = TRUE, after = FALSE)
    zip::zip(result_path, files = basename(salida))
  }
  report("done", percent = 100, message = "Material listo")
  list(ok = TRUE, path = result_path, personas = length(personas), umps = length(ids),
       paginas = as.integer(sum(vapply(salida, qpdf::pdf_length, 1L))))
}

# Lo que el proceso necesita, ya resuelto con la sesión. Devuelve también las huellas que se anotan al terminar.
.mtpe_trabajo <- function(sid, campaign_id, codigos, opciones, solo_cambios = FALSE) {
  ctx <- .mtpe_contexto(sid, campaign_id)
  op <- .mtpe_opciones(opciones, ctx$kind)
  piezas <- as.character(unlist(op$piezas))
  if (!length(piezas)) stop_api(422, "E_COLLECTION_TERRITORIAL_POR_ENCUESTADOR", "Elige al menos un documento para imprimir.")
  pedidos <- unique(Filter(nzchar, as.character(unlist(codigos))))
  personas <- if (length(pedidos)) Filter(function(p) p$codigo %in% pedidos, ctx$personas) else ctx$personas
  generadas <- ctx$estado$personas %||% list()
  if (solo_cambios) {
    # Quien se quedó sin UMP también entra: tiene material por devolver.
    nombre_de <- stats::setNames(vapply(ctx$asig$equipo, `[[`, "", "nombre"), vapply(ctx$asig$equipo, `[[`, "", "codigo"))
    vacias <- setdiff(names(generadas), vapply(ctx$personas, `[[`, "", "codigo"))
    if (length(pedidos)) vacias <- intersect(vacias, pedidos)
    personas <- c(personas, lapply(vacias, function(cod) list(codigo = cod, nombre = if (is.na(nombre_de[cod])) "" else trimws(unname(nombre_de[cod])), unidades = list())))
    # El material anterior manda sobre los reemplazos: sin él, los suyos saldrían como devueltos.
    personas <- Filter(function(p) {
      g <- generadas[[p$codigo]]
      is.list(g) && !identical(.mtp_txt(g$huella), .mtpe_huella(p, ctx$asig, ctx$formatos, ctx$contacto, .mtpe_vigentes(p, g)))
    }, personas)
    if (!length(personas)) stop_api(422, "E_COLLECTION_TERRITORIAL_POR_ENCUESTADOR", "Nadie tiene cambios desde el último PDF.", details = list(codigos = as.list(pedidos)))
    personas <- lapply(personas, function(p) { p$unidades <- .mtpe_vigentes(p, generadas[[p$codigo]]); p })
  } else if (!op$con_reemplazos) personas <- lapply(personas, function(p) { p$unidades <- Filter(function(u) !identical(u$role, "reemplazo"), p$unidades); p })
  if (!solo_cambios) personas <- Filter(function(p) length(p$unidades) > 0L, personas)
  if (!length(personas)) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_POR_ENCUESTADOR", sprintf("Ninguna de las personas elegidas tiene %s asignadas.", if (identical(ctx$kind, "cuotas")) "unidades" else "UMP"), details = list(codigos = as.list(pedidos)))
  }
  huellas <- lapply(personas, function(p) list(huella = .mtpe_huella(p, ctx$asig, ctx$formatos, ctx$contacto),
                                               unidades = as.list(vapply(p$unidades, `[[`, "", "unit_id")), con_reemplazos = if (solo_cambios) !isFALSE(unlist(generadas[[p$codigo]]$con_reemplazos)) else op$con_reemplazos,
                                               por_unidad = .mtpe_huellas_unidad(p, ctx$asig, ctx$formatos)))
  names(huellas) <- vapply(personas, `[[`, "", "codigo")
  if (solo_cambios) {
    # La relación va siempre: es la que dice qué se entrega y qué se devuelve. La carta ya la tienen.
    piezas <- union("relacion", setdiff(piezas, "carta"))
    personas <- lapply(personas, function(p) .mtpe_solo_cambios(p, generadas[[p$codigo]], huellas[[p$codigo]]$por_unidad, ctx$unidades))
  }
  personas <- lapply(personas, function(p) {
    sup <- unique(Filter(nzchar, vapply(c(p$unidades, p$retiradas), function(u) .mts_de_unidad(ctx$asig$supervisores, u)$supervisor_campo, "")))
    p$supervisor <- paste(sup, collapse = ", ")
    p$encuestas <- .mtpe_encuestas(p$unidades)
    p
  })
  personal <- list()
  if ("fichas" %in% piezas) personal <- collection_territorial_personal_de_fichas(sid)
  list(cid = ctx$cid, opciones = op, huellas = huellas, trabajo = list(
    kind = ctx$kind, piezas = piezas, doble_cara = op$doble_cara, personas = personas, personal = personal,
    labels = stats::setNames(vapply(ctx$unidades, `[[`, "", "label"), vapply(ctx$unidades, `[[`, "", "unit_id")),
    config = ctx$envio$config, sample = if ("fichas" %in% piezas) ctx$envio[["sample"]] else NULL,
    papel = .mtp_contexto(sid, ctx$cid, NULL, "todas"), carta = if ("carta" %in% piezas) .mtc_contexto(sid, ctx$cid) else NULL))
}

.mtpe_registrar <- function(sid, cid, opciones, huellas) {
  estado <- .mtpe_estado(session_get(sid), cid)
  ahora <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  estado$opciones <- opciones
  estado$personas <- estado$personas %||% list()
  # Quien ya no lleva nada sale del registro: su devolución quedó impresa.
  for (cod in names(huellas)) estado$personas[[cod]] <- if (length(huellas[[cod]]$unidades)) c(list(en = ahora), huellas[[cod]])
  .mtpe_estado_guardar(sid, cid, estado)
}

#' Genera el material de una o varias personas: un PDF, o un ZIP con uno por persona. Devuelve el trabajo.
#' @param codigos códigos del equipo; vacío, todas las personas con UMP.
#' @param opciones `list(piezas, con_reemplazos, doble_cara)`.
#' @param solo_cambios Solo lo que cambió desde el último PDF de cada persona.
#' @keywords internal
collection_territorial_por_encuestador_generar <- function(sid, campaign_id = NULL, codigos = NULL, opciones = list(), solo_cambios = FALSE) {
  t <- .mtpe_trabajo(sid, campaign_id, codigos, opciones, solo_cambios = solo_cambios)
  uno <- length(t$trabajo$personas) == 1L
  kind <- if (uno) "material_encuestador" else "material_encuestadores"
  detalle <- if (uno) trimws(paste(t$trabajo$personas[[1]]$codigo, t$trabajo$personas[[1]]$nombre)) else sprintf("%d personas", length(t$trabajo$personas))
  trabajo_path <- job_save_rds(sid, "por_encuestador", t$trabajo)
  api_path <- .app_api_dir()
  job_id <- job_submit(
    sid = sid, kind = "recopiladores.territorial.por_encuestador",
    func = function(trabajo_path, api_path, result_path, progress_path = NULL) {
      if (requireNamespace("pkgload", quietly = TRUE)) pkgload::load_all(api_path, quiet = TRUE)
      collection_territorial_por_encuestador_dibujar(readRDS(trabajo_path), result_path, progress_path)
    },
    args = list(trabajo_path = trabajo_path, api_path = api_path),
    result_filename = .export_filename(sid, kind, if (uno) "pdf" else "zip", detalle = if (uno) detalle),
    on_complete = function(j) {
      meta <- .register_output_file(j$sid, kind, j$result_path, detalle = detalle)
      .mtpe_registrar(j$sid, t$cid, t$opciones, t$huellas)
      entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                                personas = as.integer(j$result_data$personas %||% 0L), umps = as.integer(j$result_data$umps %||% 0L),
                                paginas = as.integer(j$result_data$paginas %||% 0L)), meta)
    }
  )
  list(ok = TRUE, job_id = job_id, kind = "recopiladores.territorial.por_encuestador", personas = length(t$trabajo$personas))
}

mount_territorial_por_encuestador <- function(pr) {
  B <- "/api/recopiladores/campaigns/territorial/por-encuestador"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_por_encuestador_get(session_header(req), id)
    })) |>
    plumber::pr_post(B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_territorial_por_encuestador_generar(session_header(req), b[["id"]], b[["codigos"]],
                                                      list(piezas = b[["piezas"]], con_reemplazos = b[["con_reemplazos"]], doble_cara = b[["doble_cara"]]),
                                                      solo_cambios = isTRUE(as.logical(unlist(b[["solo_cambios"]]))))
    }))
}
