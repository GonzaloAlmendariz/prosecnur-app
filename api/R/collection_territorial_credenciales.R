# collection_territorial_credenciales.R — credenciales del equipo y carta de presentación de la
# campaña territorial (09-12, tanda 2 del rediseño de campañas).
#
# Dos piezas de papel que campo llevaba hechas a mano en Word:
#   - "credenciales": una hoja A4 con ocho credenciales de 85.6 x 54 mm (tamaño de tarjeta), con
#     marcas de corte. Cada una lleva el nombre y el código del encuestador de la lista de
#     Monitoreo, el estudio y el cliente que declara la Ficha del estudio, un recuadro para la foto
#     y la firma de la coordinación. Nunca un DNI (arquitectura de campo §11).
#   - "carta": la carta de presentación al hogar, una por encuestador, con su nombre y su código.
#     El lugar y la fecha quedan en blanco para llenar; el contacto de confirmación sale si alguien
#     lo escribió (collection_territorial_contacto.R), y su teléfono va también en la credencial.
#
# Sin equipo en Monitoreo salen en blanco: una hoja de credenciales y una carta con los campos por
# llenar. El texto no inventa datos del estudio: estudio, cliente y objetivo salen de la Ficha.

.MTC_PIEZAS <- c("credenciales", "carta")
.MTC_TARJETA_MM <- c(85.6, 54)
.MTC_POR_HOJA <- 8L

# Identidad y equipo de la campaña: lo que comparten las dos piezas.
.mtc_contexto <- function(sid, campaign_id) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  id <- tryCatch(.planner_identidad(s), error = function(e) list())
  asig <- collection_territorial_asignacion_get(sid, hit$entry$id)
  equipo <- Filter(function(p) nzchar(.mtp_txt(p$codigo)), asig$equipo %||% list())
  list(
    campana = hit$entry,
    estudio = trimws(.mtp_txt(id$nombre)),
    cliente = trimws(.mtp_txt(id$cliente)),
    objetivo = trimws(.mtp_txt(id$objetivo)),
    contacto = .mtct_de_sesion(s, hit$entry$id),
    equipo = lapply(equipo, function(p) list(codigo = .mtp_txt(p$codigo), nombre = trimws(.mtp_txt(p$nombre))))
  )
}

# Medidas en milímetros desde la esquina superior izquierda de la página, pasadas a npc.
.mtc_x <- function(mm, geo) mm / 25.4 / geo$page_w
.mtc_y <- function(mm, geo) 1 - mm / 25.4 / geo$page_h
.mtc_h <- function(mm, geo) mm / 25.4 / geo$page_h

.mtc_txt <- function(txt, x_mm, y_mm, pt, col, geo, face = "plain", just = c("left", "center")) {
  .hojas_ruta_hd_txt_at(txt, .mtc_x(x_mm, geo), .mtc_y(y_mm, geo), pt, col, face, just = just)
}

# Texto partido al ancho (mm), hasta `max_lineas`; la última se corta con puntos suspensivos si no cabe.
.mtc_lineas <- function(txt, ancho_mm, pt, geo, face = "plain", max_lineas = 2L) {
  if (!nzchar(txt)) return(character(0))
  l <- .mtp_partir(txt, .mtc_x(ancho_mm, geo), pt, face)
  if (length(l) <= max_lineas) return(l)
  l <- l[seq_len(max_lineas)]
  ultima <- l[[max_lineas]]
  while (nchar(ultima) > 1 && .mtp_ancho_txt(paste0(ultima, "..."), pt, face) > .mtc_x(ancho_mm, geo)) {
    ultima <- sub("\\s*\\S+$", "", ultima)
  }
  l[[max_lineas]] <- paste0(ultima, "...")
  l
}

# Marcas de corte en las cuatro esquinas de una tarjeta, fuera de ella.
.mtc_marcas <- function(x, y, w, h, geo, tk) {
  largo <- 3; sep <- 1.2
  gp <- grid::gpar(col = tk$soft, lwd = 0.35)
  for (cx in c(x, x + w)) for (cy in c(y, y + h)) {
    dx <- if (cx == x) -1 else 1
    dy <- if (cy == y) -1 else 1
    grid::grid.lines(x = .mtc_x(c(cx + dx * sep, cx + dx * (sep + largo)), geo), y = rep(.mtc_y(cy, geo), 2), gp = gp)
    grid::grid.lines(x = rep(.mtc_x(cx, geo), 2), y = .mtc_y(c(cy + dy * sep, cy + dy * (sep + largo)), geo), gp = gp)
  }
}

# Una credencial con su esquina superior izquierda en (x, y) mm. `p` NULL: en blanco.
.mtc_tarjeta <- function(ctx, p, x, y, geo, tk) {
  w <- .MTC_TARJETA_MM[[1]]; h <- .MTC_TARJETA_MM[[2]]
  grid::grid.rect(x = .mtc_x(x, geo), y = .mtc_y(y, geo), width = .mtc_x(w, geo), height = .mtc_h(h, geo),
                  just = c("left", "top"), gp = grid::gpar(fill = "white", col = tk$tbl_frame, lwd = 0.5))
  # Franja superior con el logo y el rol.
  grid::grid.rect(x = .mtc_x(x, geo), y = .mtc_y(y, geo), width = .mtc_x(w, geo), height = .mtc_h(1.6, geo),
                  just = c("left", "top"), gp = grid::gpar(fill = tk$navy, col = NA))
  .pulso_pdf_draw_logo(.mtc_x(x + 4, geo), .mtc_y(y + 7.4, geo), width_npc = .mtc_x(17, geo), geo = geo, tokens = tk)
  .mtc_txt("CREDENCIAL DE ENCUESTADOR", x + w - 4, y + 7.4, 6.2, tk$navy, geo, "bold", just = c("right", "center"))
  grid::grid.lines(x = .mtc_x(c(x + 4, x + w - 4), geo), y = rep(.mtc_y(y + 12, geo), 2), gp = grid::gpar(col = tk$tbl_frame, lwd = 0.4))
  # Foto: 22 x 27 mm.
  fx <- x + 4; fy <- y + 15
  grid::grid.rect(x = .mtc_x(fx, geo), y = .mtc_y(fy, geo), width = .mtc_x(22, geo), height = .mtc_h(27, geo),
                  just = c("left", "top"), gp = grid::gpar(fill = tk$canvas, col = tk$tbl_frame, lwd = 0.5, lty = "22"))
  .mtc_txt("Foto", fx + 11, fy + 13.5, 6.5, tk$soft, geo, just = c("center", "center"))
  # Datos a la derecha de la foto.
  cx <- fx + 26; ancho <- x + w - 4 - cx
  cy <- y + 17
  nombre <- if (is.null(p) || !nzchar(p$nombre)) "" else p$nombre
  if (nzchar(nombre)) {
    for (l in .mtc_lineas(nombre, ancho, 10.5, geo, "bold")) { .mtc_txt(l, cx, cy, 10.5, tk$navy, geo, "bold"); cy <- cy + 4.4 }
  } else {
    .mtc_txt("Nombre", cx, cy - 1.6, 5.6, tk$soft, geo)
    grid::grid.lines(x = .mtc_x(c(cx, cx + ancho), geo), y = rep(.mtc_y(cy + 2.4, geo), 2), gp = grid::gpar(col = tk$soft, lwd = 0.4))
    cy <- cy + 4.4
  }
  codigo <- if (is.null(p)) "" else p$codigo
  .mtc_txt("Código", cx, cy, 6.4, tk$soft, geo)
  if (nzchar(codigo)) .mtc_txt(codigo, cx + 9.5, cy, 8.4, tk$navy, geo, "bold")
  else grid::grid.lines(x = .mtc_x(c(cx + 9.5, cx + 26), geo), y = rep(.mtc_y(cy + 1.4, geo), 2), gp = grid::gpar(col = tk$soft, lwd = 0.4))
  cy <- cy + 5.6
  for (par in list(list("Estudio", ctx$estudio), list("Cliente", ctx$cliente))) {
    if (!nzchar(par[[2]])) next
    .mtc_txt(par[[1]], cx, cy, 5.6, tk$soft, geo)
    cy <- cy + 2.9
    for (l in .mtc_lineas(par[[2]], ancho, 7, geo, max_lineas = 2L)) { .mtc_txt(l, cx, cy, 7, tk$navy, geo); cy <- cy + 3 }
    cy <- cy + 0.8
  }
  # Bajo la foto, el teléfono para confirmar la identidad.
  if (nzchar(.mtf_txt(ctx$contacto$telefono))) {
    .mtc_txt("Confirmar identidad", fx, fy + 29.2, 5.2, tk$soft, geo)
    .mtc_txt(ctx$contacto$telefono, fx, fy + 31.9, 6.8, tk$navy, geo, "bold")
  }
  # Pie: la vigencia a la izquierda y la firma de la coordinación a la derecha, cada una en su mitad.
  base <- y + h - 4.2
  grid::grid.lines(x = .mtc_x(c(x + w - 44, x + w - 4), geo), y = rep(.mtc_y(base - 2.8, geo), 2), gp = grid::gpar(col = tk$soft, lwd = 0.4))
  .mtc_txt("Firma y sello de la coordinación", x + w - 4, base, 5.4, tk$soft, geo, just = c("right", "center"))
  .mtc_txt("Válida solo durante el trabajo de campo", fx, base, 5.4, tk$soft, geo)
}

.mtc_credenciales_pdf <- function(ctx, out_pdf) {
  tk <- pulso_pdf_tokens(); geo <- pulso_pdf_geo("portrait")
  personas <- if (length(ctx$equipo)) ctx$equipo else rep(list(NULL), .MTC_POR_HOJA)
  w <- .MTC_TARJETA_MM[[1]]; h <- .MTC_TARJETA_MM[[2]]
  gap_x <- 10; gap_y <- 8
  pagina_w <- geo$page_w * 25.4; pagina_h <- geo$page_h * 25.4
  x0 <- (pagina_w - (2 * w + gap_x)) / 2
  y0 <- (pagina_h - (4 * h + 3 * gap_y)) / 2 - 4
  pulso_pdf_abrir(out_pdf, geo)
  on.exit(grDevices::dev.off(), add = TRUE)
  hojas <- split(seq_along(personas), ceiling(seq_along(personas) / .MTC_POR_HOJA))
  for (k in seq_along(hojas)) {
    grid::grid.newpage()
    pie <- paste(Filter(nzchar, c(ctx$estudio, sprintf("Credenciales del equipo, hoja %d de %d", k, length(hojas)))), collapse = ": ")
    .mtc_txt(pie, pagina_w / 2, pagina_h - 8, 7, tk$soft, geo, just = c("center", "center"))
    .mtc_txt("Recortar por las marcas", pagina_w / 2, y0 - 9, 6.6, tk$soft, geo, just = c("center", "center"))
    for (j in seq_along(hojas[[k]])) {
      i <- hojas[[k]][[j]]
      col <- (j - 1L) %% 2L; fila <- (j - 1L) %/% 2L
      x <- x0 + col * (w + gap_x); y <- y0 + fila * (h + gap_y)
      .mtc_marcas(x, y, w, h, geo, tk)
      .mtc_tarjeta(ctx, personas[[i]], x, y, geo, tk)
    }
  }
  attr(out_pdf, "paginas") <- length(hojas)
  invisible(out_pdf)
}

# Párrafos de la carta para una persona (NULL: en blanco). Solo con lo que declara la Ficha del estudio.
.mtc_parrafos <- function(ctx, p) {
  estudio <- if (nzchar(ctx$estudio)) sprintf("del estudio \"%s\"", ctx$estudio) else "de este estudio"
  quien <- if (!is.null(p) && nzchar(p$nombre)) p$nombre else "________________________"
  codigo <- if (!is.null(p) && nzchar(p$codigo)) p$codigo else "__________"
  c(
    sprintf("Le saludamos cordialmente y le presentamos a %s, encuestador o encuestadora %s, que lleva la credencial con el código %s.",
            quien, estudio, codigo),
    if (nzchar(ctx$cliente)) sprintf("El estudio se realiza por encargo de %s.", ctx$cliente),
    if (nzchar(ctx$objetivo)) sprintf("Objetivo del estudio: %s", sub("([^.])$", "\\1.", ctx$objetivo)),
    paste("Le pedimos unos minutos para responder una entrevista en su hogar. La participación es voluntaria y la información",
          "que nos brinde es confidencial: se usa solo con fines estadísticos y ninguna respuesta se publica con su nombre."),
    "Si desea confirmar la identidad de la persona que le visita o tiene alguna consulta, puede comunicarse con:"
  )
}

.mtc_carta_pdf <- function(ctx, out_pdf) {
  tk <- pulso_pdf_tokens(); geo <- pulso_pdf_geo("portrait")
  personas <- if (length(ctx$equipo)) ctx$equipo else list(NULL)
  m <- 25; pagina_w <- geo$page_w * 25.4; ancho <- pagina_w - 2 * m
  pt <- 10.5; lh <- 5.6
  linea <- function(x1, x2, y) grid::grid.lines(x = .mtc_x(c(x1, x2), geo), y = rep(.mtc_y(y, geo), 2), gp = grid::gpar(col = tk$ink, lwd = 0.5))
  pulso_pdf_abrir(out_pdf, geo)
  on.exit(grDevices::dev.off(), add = TRUE)
  for (k in seq_along(personas)) {
    p <- personas[[k]]
    grid::grid.newpage()
    .pulso_pdf_draw_logo(.mtc_x(m, geo), .mtc_y(24, geo), width_npc = .mtc_x(34, geo), geo = geo, tokens = tk)
    if (nzchar(ctx$estudio)) .mtc_txt(ctx$estudio, pagina_w - m, 24, 8.5, tk$soft, geo, just = c("right", "center"))
    grid::grid.lines(x = .mtc_x(c(m, pagina_w - m), geo), y = rep(.mtc_y(32, geo), 2), gp = grid::gpar(col = tk$navy, lwd = 1.4))
    # Lugar y fecha, a la derecha y en blanco.
    .mtc_txt("_______________________, ____ de ____________________ de ________", pagina_w - m, 46, pt, tk$ink, geo,
             just = c("right", "center"))
    .mtc_txt("Carta de presentación", m, 62, 15, tk$navy, geo, "bold")
    .mtc_txt("Estimado vecino, estimada vecina:", m, 76, pt, tk$ink, geo)
    y <- 88
    for (par in .mtc_parrafos(ctx, p)) {
      for (l in .mtp_partir(par, .mtc_x(ancho, geo), pt)) { .mtc_txt(l, m, y, pt, tk$ink, geo); y <- y + lh }
      y <- y + 3.2
    }
    # Contacto de confirmación: lo escrito, y una línea para llenar a mano lo que falte.
    for (rot in c("Nombre", "Teléfono", "Correo")) {
      valor <- .mtf_txt(ctx$contacto[[c(Nombre = "nombre", `Teléfono` = "telefono", Correo = "correo")[[rot]]]])
      .mtc_txt(rot, m + 6, y, pt, tk$soft, geo)
      if (nzchar(valor)) .mtc_txt(valor, m + 28, y, pt, tk$ink, geo) else linea(m + 28, m + 120, y + 1.6)
      y <- y + 8
    }
    y <- y + 4
    .mtc_txt("Agradecemos de antemano su colaboración.", m, y, pt, tk$ink, geo)
    y <- y + 9
    .mtc_txt("Atentamente,", m, y, pt, tk$ink, geo)
    firma <- max(y + 34, 236)
    linea(m, m + 75, firma)
    .mtc_txt("Firma y sello", m, firma + 5, 9, tk$soft, geo)
    .mtc_txt("Coordinación de campo", m, firma + 10, pt, tk$navy, geo, "bold")
    pie <- paste(Filter(nzchar, c(ctx$estudio, sprintf("Carta de presentación, %d de %d", k, length(personas)))), collapse = ": ")
    # El logo ya va en el membrete: el pie solo lleva el estudio y la pieza.
    grid::grid.lines(x = .mtc_x(c(m, pagina_w - m), geo), y = rep(.mtc_y(278, geo), 2), gp = grid::gpar(col = tk$line, lwd = 0.6))
    .mtc_txt(pie, pagina_w / 2, 284, 7.5, tk$soft, geo, just = c("center", "center"))
  }
  attr(out_pdf, "paginas") <- length(personas)
  invisible(out_pdf)
}

# Escribe la pieza en `path`. `codigo`: solo esa persona del equipo (vista previa de una carta o credencial).
.mtc_escribir <- function(sid, campaign_id, pieza, path, codigo = NULL) {
  pieza <- .mtp_txt(pieza)
  if (!pieza %in% .MTC_PIEZAS) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA", "La pieza pedida no existe: es \"credenciales\" o \"carta\".",
             details = list(pieza = pieza))
  }
  ctx <- .mtc_contexto(sid, campaign_id)
  cod <- .mtp_txt(codigo)
  if (nzchar(cod)) {
    ctx$equipo <- Filter(function(p) identical(p$codigo, cod), ctx$equipo)
    if (!length(ctx$equipo)) {
      stop_api(404, "E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD", "Ese código no está en el equipo de Monitoreo.", details = list(codigo = cod))
    }
  }
  out <- if (identical(pieza, "credenciales")) .mtc_credenciales_pdf(ctx, path) else .mtc_carta_pdf(ctx, path)
  list(path = path, paginas = attr(out, "paginas") %||% NA_integer_, personas = length(ctx$equipo), pieza = pieza)
}

#' Credenciales del equipo (`pieza = "credenciales"`) o cartas de presentación (`"carta"`) de la
#' campaña territorial, en PDF. Sin equipo en Monitoreo salen en blanco.
#' @keywords internal
collection_territorial_credenciales <- function(sid, campaign_id = NULL, pieza = "credenciales") {
  r <- .mtc_escribir(sid, campaign_id, pieza, tempfile(fileext = ".pdf"))
  detalle <- if (r$personas) sprintf("%d %s", r$personas, if (r$personas == 1L) "persona" else "personas") else "en blanco"
  meta <- .register_output_file(sid, paste0("material_", r$pieza), r$path, detalle = detalle)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size, pieza = r$pieza,
                            personas = r$personas, paginas = r$paginas), meta)
}
