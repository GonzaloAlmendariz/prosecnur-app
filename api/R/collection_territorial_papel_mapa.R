# collection_territorial_papel_mapa.R — cara 2 de la ficha urbana: el mapa del distrito asignado (checklist de
# zonas, Z22; ADR 0147 §6).
#
# En el estudio real la ficha urbana se imprimía a dos caras: la hoja de conteo y, al reverso, el mapa del
# distrito donde el encuestador marca su recorrido. La cara 2 se compone aquí con la geometría compacta que
# sirve `GET /api/hojas-ruta/geometria` v2 (`hojas_ruta_geometria_compacta()`: manzanas y vías en tres rangos con
# nombre, en metros) y el contorno del distrito (`hojas_ruta_contornos_contexto()`). Los rótulos de vías los
# coloca el mismo selector de los PDF de Hojas de ruta (`.hojas_ruta_pdf_street_label_candidates_map()`), y el
# texto lleva el halo de `.hojas_ruta_mapa_textos()`: no hay un segundo motor de mapas.
#
# Sin cartografía la cara 2 no se omite: dice por qué y deja el recuadro para el croquis. La ficha periurbana
# (con centros poblados asignados) no cambia: su cara 2 ya es la lista de centros con casillas.

# Nombre propio en castellano: "San Juan de Miraflores", "Av. Santa Rosa de Lima"; el artículo que abre el nombre
# de una vía se respeta ("Av. Los Próceres").
.mtpm_nombre <- function(x) {
  gsub("(?<=[^\\s.]) (De|Del|La|Las|Los|Y|E)(?= )", " \\L\\1", .hojas_ruta_title_case(x), perl = TRUE)
}

# Ubigeo del distrito de una ficha urbana, o NA si la unidad no lleva mapa: sólo una ficha cuyo ámbito es un
# distrito (zona_o_area de seis dígitos) y sin área de centros poblados.
.mtpm_ubigeo <- function(cab) {
  if (!identical(cab$role, "ficha") || length(cab$area_asignada %||% list())) return(NA_character_)
  z <- as.character(cab$zona_o_area %||% "")
  if (length(z) == 1L && grepl("^[0-9]{6}$", z)) z else NA_character_
}

# Geometría de un distrito, una sola vez por PDF (`cache` es un environment del render).
.mtpm_geometria <- function(ubigeo, cache) {
  if (!is.null(cache[[ubigeo]])) return(cache[[ubigeo]])
  g <- tryCatch(hojas_ruta_geometria_compacta(ubigeo), error = function(e) list(ok = FALSE))
  contorno <- tryCatch(hojas_ruta_contornos_contexto(ubigeo), error = function(e) list())
  propio <- Filter(function(f) identical(as.character(f$ubigeo %||% ""), ubigeo), contorno)
  a_metros <- function(f) lapply(f$rings %||% list(), function(r) .hojas_ruta_geometria_proyectar(as.matrix(r)[, 1:2, drop = FALSE]))
  out <- list(
    ok = isTRUE(g$ok) && length(g$manz %||% list()) > 0L,
    manzanas = g$manz %||% list(),
    vias = g$calles %||% list(),
    fuente_vias = as.character(g$fuente$calles %||% ""),
    fuente_manzanas = as.character(g$fuente$manzanas %||% ""),
    contorno = unlist(lapply(propio, a_metros), recursive = FALSE) %||% list(),
    vecinos = unlist(lapply(Filter(function(f) !identical(as.character(f$ubigeo %||% ""), ubigeo), contorno), a_metros), recursive = FALSE) %||% list()
  )
  assign(ubigeo, out, envir = cache)
  out
}

# Nombre de la fuente como lo ve el lector (M1: según la fuente que sirvió la capa, nunca supuesta).
.mtpm_fuente <- function(fuente) {
  f <- tolower(paste(fuente %||% "", collapse = " "))
  if (!nzchar(f)) return("")
  if (grepl("pcc 2019", f)) "PCC 2019" else if (grepl("inei", f)) "INEI 2017" else if (grepl("osm|openstreetmap", f)) "OpenStreetMap" else ""
}

#' Modelo puro de la cara 2 de una ficha urbana: qué se dibuja y, si falta algo, por qué.
#'
#' `estado`: "mapa" (manzanas y vías con nombre), "sin_vias" (manzanas sin vías) o "sin_cartografia" (recuadro
#' para croquis). `causa` es la línea que la hoja imprime cuando falta algo.
#' @keywords internal
collection_territorial_papel_mapa_modelo <- function(nombre, geometria) {
  nombre <- .mtpm_nombre(as.character(nombre %||% ""))
  vias <- Filter(function(v) as.integer(v[[1]]) >= 2L, geometria$vias %||% list())
  con_nombre <- sum(vapply(vias, function(v) length(v[[2]]) == 1L && nzchar(as.character(v[[2]] %||% "")), logical(1)))
  estado <- if (!isTRUE(geometria$ok)) "sin_cartografia" else if (!length(vias)) "sin_vias" else "mapa"
  causa <- switch(estado,
    sin_cartografia = sprintf("No hay cartografía de manzanas de %s: dibuje en el recuadro el croquis del recorrido, con el nombre de las calles.", nombre),
    sin_vias = sprintf("La cartografía de %s no trae vías: escriba sobre el mapa el nombre de las calles que recorra.", nombre),
    "")
  list(nombre = nombre, estado = estado, causa = causa, manzanas = length(geometria$manzanas %||% list()),
       vias = length(vias), vias_con_nombre = con_nombre, fuente_vias = .mtpm_fuente(geometria$fuente_vias),
       fuente_manzanas = .mtpm_fuente(geometria$fuente_manzanas))
}

# Proyección de metros (y hacia abajo, como el lienzo) a npc del recuadro, con la escala física igual en x e y.
.mtpm_proyeccion <- function(bbox, w_in, h_in, pad = 0.03) {
  sx <- bbox[[3]] - bbox[[1]]; sy <- bbox[[4]] - bbox[[2]]
  sx <- sx * (1 + 2 * pad); sy <- sy * (1 + 2 * pad)
  esc <- min(w_in / max(sx, 1), h_in / max(sy, 1))  # pulgadas por metro
  cx <- (bbox[[1]] + bbox[[3]]) / 2; cy <- (bbox[[2]] + bbox[[4]]) / 2
  base <- function(m) list(x = 0.5 + (m[, 1] - cx) * esc / w_in, y = 0.5 - (m[, 2] - cy) * esc / h_in)
  f <- function(m) { p <- base(as.matrix(m)); list2DF(list(x = p$x, y = p$y)) }
  attr(f, "base") <- base
  attr(f, "tol") <- 0.0006
  # Lo que entra en el recuadro, en metros: lo de afuera no se escribe en el PDF (recortar no lo quita del archivo).
  attr(f, "vista") <- c(cx - w_in / (2 * esc), cy - h_in / (2 * esc), cx + w_in / (2 * esc), cy + h_in / (2 * esc))
  f
}

# Caja del distrito en metros: el contorno propio o, si no lo hay, las manzanas.
.mtpm_bbox <- function(geometria) {
  anillos <- lapply(unlist(lapply(geometria$manzanas, `[[`, 5L), recursive = FALSE), .mtpm_matriz)
  pts <- do.call(rbind, c(geometria$contorno, if (!length(geometria$contorno)) anillos))
  c(min(pts[, 1]), min(pts[, 2]), max(pts[, 1]), max(pts[, 2]))
}

# Alto del recuadro (pulgadas) que pide la proporción del distrito con su margen, sin pasar del alto disponible:
# un distrito alargado (Cusco) no deja media hoja en blanco dentro del marco; uno casi cuadrado usa todo el alto.
.mtpm_alto_mapa <- function(bbox, w_in, h_max_in, pad = 0.03) {
  sx <- max(bbox[[3]] - bbox[[1]], 1); sy <- max(bbox[[4]] - bbox[[2]], 1)
  min(h_max_in, w_in * sy / sx)
}

# ¿Algún punto de la matriz cae en la vista (xmin, ymin, xmax, ymax)?
.mtpm_en_vista <- function(m, vista) any(m[, 1] >= vista[[1]] & m[, 1] <= vista[[3]] & m[, 2] >= vista[[2]] & m[, 2] <= vista[[4]])

# Un anillo o una línea de la geometría compacta (vector x, y alternado) como matriz n×2.
.mtpm_matriz <- function(v) matrix(as.numeric(unlist(v)), ncol = 2L, byrow = TRUE)

# Adelgaza lo proyectado a la resolución del papel: cada punto se lleva a una grilla de `paso_mm` milímetros y se
# quitan los repetidos seguidos. Lo que cabe en menos de un paso no se distingue impreso y solo engordaba el PDF
# (un distrito de 5,000 manzanas pesaba ~300 KB por página y tardaba ~1.3 s en dibujarse). Un anillo que queda con
# menos de 3 puntos (o una línea con menos de 2) desaparece: medía menos de un paso.
.mtpm_adelgazar <- function(lst, w_in, h_in, paso_mm = 0.1, minimo = 3L) {
  sx <- w_in * 25.4 / paso_mm; sy <- h_in * 25.4 / paso_mm
  out <- lapply(lst, function(p) {
    qx <- round(p$x * sx); qy <- round(p$y * sy)
    n <- length(qx)
    if (n < 2L) return(NULL)
    keep <- c(TRUE, qx[-1L] != qx[-n] | qy[-1L] != qy[-n])
    if (sum(keep) < minimo) return(NULL)
    list(x = qx[keep] / sx, y = qy[keep] / sy)
  })
  Filter(Negate(is.null), out)
}

# Todas las manzanas en UN trazado: el PDF escribe un solo relleno y un solo borde en vez de miles de polígonos
# con su estado gráfico cada uno. Las manzanas no se pisan, así que la regla par-impar las rellena igual.
.mtpm_trama <- function(anillos, fill, col, lwd) {
  if (!length(anillos)) return(invisible(FALSE))
  largo <- vapply(anillos, function(p) length(p$x), integer(1))
  grid::grid.path(x = unlist(lapply(anillos, `[[`, "x"), use.names = FALSE), y = unlist(lapply(anillos, `[[`, "y"), use.names = FALSE),
                  id = rep.int(seq_along(anillos), largo), rule = "evenodd", default.units = "npc",
                  gp = grid::gpar(fill = fill, col = col, lwd = lwd))
  invisible(TRUE)
}

# Dibuja el mapa dentro del viewport ya abierto. Devuelve los rótulos de vías dibujados. Las capas (proyección,
# adelgazado y rótulos) son iguales en todas las fichas de un distrito: con `cache` se calculan una vez por PDF.
.mtpm_dibujar_mapa <- function(geometria, w_in, h_in, tk, cache = NULL, clave = NULL) {
  capas <- NULL
  if (!is.null(cache) && !is.null(clave)) {
    clave <- sprintf("capas|%s|%.4f|%.4f", clave, w_in, h_in)
    capas <- cache[[clave]]
    if (is.null(capas)) { capas <- .mtpm_capas_mapa(geometria, w_in, h_in); assign(clave, capas, envir = cache) }
  } else {
    capas <- .mtpm_capas_mapa(geometria, w_in, h_in)
  }
  .mtpm_pintar_mapa(capas, tk)
}

# Todo lo que el mapa necesita para pintarse, ya proyectado a npc del recuadro.
.mtpm_capas_mapa <- function(geometria, w_in, h_in) {
  anillos <- lapply(unlist(lapply(geometria$manzanas, `[[`, 5L), recursive = FALSE), .mtpm_matriz)
  bbox <- .mtpm_bbox(geometria)
  project <- .mtpm_proyeccion(bbox, w_in, h_in)
  vista <- attr(project, "vista")
  # Distritos vecinos en gris, para ubicar el borde; sólo los que asoman en el recuadro (los de toda la región
  # pesaban la mitad del PDF) y adelgazados como las manzanas.
  vecinos <- Filter(function(r) .mtpm_en_vista(r, vista), geometria$vecinos %||% list())
  capas <- list(vecinos = if (length(vecinos)) .mtpm_adelgazar(.hojas_ruta_mapa_anillos(list(list(rings = vecinos)), project)$p,
                                                                  w_in, h_in, paso_mm = 0.2),
                fondo = lapply(geometria$contorno %||% list(), project))
  # Manzanas tenues: dan la trama sin competir con lo que marca el encuestador.
  capas$manzanas <- .mtpm_adelgazar(.hojas_ruta_mapa_anillos(list(list(rings = anillos)), project)$p, w_in, h_in)
  # Vías: jirones finos, avenidas y troncales más gruesas; los nombres sólo de las dos últimas.
  vias <- lapply(geometria$vias %||% list(), function(v) { v[[3]] <- Filter(function(l) .mtpm_en_vista(.mtpm_matriz(l), vista), v[[3]]); v })
  vias <- Filter(function(v) length(v[[3]]) > 0L, vias)
  capas$vias <- lapply(1:3, function(rango) {
    capa <- Filter(function(v) as.integer(v[[1]]) == rango, vias)
    lineas <- lapply(unlist(lapply(capa, `[[`, 3L), recursive = FALSE), function(l) project(.mtpm_matriz(l)))
    .mtpm_adelgazar(lineas, w_in, h_in, minimo = 2L)
  })
  contorno <- lapply(geometria$contorno, function(r) project(.hojas_ruta_chaikin_smooth(r, iters = 1L, closed = TRUE)))
  capas$contorno <- contorno
  # Rótulos con el selector de los PDF de Hojas de ruta: rango 3 como troncal y 2 como avenida, y sólo el tramo
  # que cae dentro del distrito (las vías vecinas se dibujan, no se nombran).
  nombradas <- Filter(function(v) as.integer(v[[1]]) >= 2L && length(v[[2]]) == 1L && nzchar(as.character(v[[2]])), vias)
  mats <- lapply(nombradas, function(v) lapply(v[[3]], .mtpm_matriz))
  todas <- do.call(rbind, c(list(matrix(numeric(0), ncol = 2L)), unlist(mats, recursive = FALSE)))
  # Una sola pasada de punto en polígono para todos los vértices: por línea eran miles de recorridos del contorno.
  ok <- if (!length(contorno) || !nrow(todas)) rep(TRUE, nrow(todas)) else {
    pt <- attr(project, "base")(todas)
    Reduce(`|`, lapply(contorno, function(cn) .hojas_ruta_points_in_polygon(pt$x, pt$y, cn$x, cn$y)))
  }
  pos <- 0L
  tramos_dentro <- function(lineas) {
    unlist(lapply(lineas, function(m) {
      dentro <- ok[pos + seq_len(nrow(m))]; pos <<- pos + nrow(m)
      r <- rle(dentro); fin <- cumsum(r$lengths); ini <- fin - r$lengths + 1L
      lapply(which(r$values & r$lengths >= 2L), function(k) m[ini[[k]]:fin[[k]], , drop = FALSE])
    }), recursive = FALSE)
  }
  candidatas <- Map(function(v, lineas) {
    list(name = .mtpm_nombre(as.character(v[[2]])), rank = if (as.integer(v[[1]]) == 3L) 2L else 4L, avenue_like = TRUE,
         class_group = "major", lines = tramos_dentro(lineas))
  }, nombradas, mats)
  candidatas <- Filter(function(cn) length(cn$lines) > 0L, candidatas)
  rotulos <- .hojas_ruta_pdf_street_label_candidates_map(candidatas, project, max_labels = 90L, viewport_aspect = w_in / h_in)
  capas$rotulos <- .mtpm_sin_choques(rotulos, w_in, h_in)
  capas
}

.mtpm_pintar_mapa <- function(capas, tk) {
  if (length(capas$vecinos)) .mtpm_trama(capas$vecinos, fill = "#fafafa", col = "#b9b9b9", lwd = 0.5)
  if (length(capas$fondo)) .hojas_ruta_mapa_poligonos(capas$fondo, fill = "#ffffff", col = NA, lwd = 0)
  .mtpm_trama(capas$manzanas, fill = "#efefef", col = "#cdcdcd", lwd = 0.15)
  # Vías: jirones finos, avenidas y troncales más gruesas.
  for (rango in 1:3) {
    lineas <- capas$vias[[rango]]
    if (!length(lineas)) next
    largo <- vapply(lineas, function(p) length(p$x), integer(1))
    grid::grid.polyline(x = unlist(lapply(lineas, `[[`, "x")), y = unlist(lapply(lineas, `[[`, "y")), id = rep.int(seq_along(lineas), largo),
                        default.units = "npc",
                        gp = grid::gpar(col = c("#b3b3b3", "#8c8c8c", "#6f6f6f")[rango], lwd = c(0.45, 1.0, 1.6)[rango], lineend = "round"))
  }
  contorno <- capas$contorno
  if (length(contorno)) {
    # Fuera del distrito todo queda velado: se ve dónde termina, pero no compite con lo que se recorre.
    grid::grid.path(x = c(0, 1, 1, 0, unlist(lapply(contorno, `[[`, "x"))), y = c(0, 0, 1, 1, unlist(lapply(contorno, `[[`, "y"))),
                    id = rep.int(seq_len(length(contorno) + 1L), c(4L, vapply(contorno, function(p) length(p$x), integer(1)))),
                    rule = "evenodd", default.units = "npc", gp = grid::gpar(fill = grDevices::rgb(1, 1, 1, 0.62), col = NA))
    .hojas_ruta_mapa_poligonos(contorno, fill = NA, col = tk$navy, lwd = 1.6)
  }
  rotulos <- capas$rotulos
  if (length(rotulos)) {
    .hojas_ruta_mapa_textos(vapply(rotulos, function(l) as.character(l$name), ""), vapply(rotulos, `[[`, 0, "x"), vapply(rotulos, `[[`, 0, "y"),
                            rot = vapply(rotulos, function(l) as.numeric(l$angle), 0),
                            size = vapply(rotulos, function(l) if (l$rank <= 3L) 6.6 else 6.0, 0),
                            face = "bold", col = "#262626", halo_pt = 0.9)
  }
  invisible(rotulos)
}

# Esquinas (pulgadas) del rectángulo girado que ocupa un rótulo, con su halo y un respiro.
.mtpm_caja_rotulo <- function(l, w_in, h_in, pad_in = 0.025) {
  size <- if (l$rank <= 3L) 6.6 else 6.0
  ancho <- nchar(as.character(l$name), type = "width") * size * 0.55 / 72 + 2 * pad_in
  alto <- size * 1.15 / 72 + 2 * pad_in
  a <- as.numeric(l$angle) * pi / 180
  u <- c(cos(a), sin(a)); v <- c(-sin(a), cos(a))
  cx <- l$x * w_in; cy <- l$y * h_in
  rbind(c(cx, cy) + (-u * ancho - v * alto) / 2, c(cx, cy) + (u * ancho - v * alto) / 2,
        c(cx, cy) + (u * ancho + v * alto) / 2, c(cx, cy) + (-u * ancho + v * alto) / 2)
}

# ¿Se tocan dos rectángulos girados? Ejes separadores: basta un eje donde las proyecciones no se cruzan.
.mtpm_cajas_chocan <- function(a, b) {
  for (m in list(a, b)) for (k in 1:2) {
    e <- m[k + 1L, ] - m[k, ]; n <- c(-e[2], e[1])
    pa <- a %*% n; pb <- b %*% n
    if (max(pa) < min(pb) || max(pb) < min(pa)) return(FALSE)
  }
  TRUE
}

# El selector de Hojas mide las cajas en npc, y en un recuadro apaisado un rótulo girado ocupa en y más de lo
# que calcula: con el marco ajustado al distrito se montaban nombres. Se revisa en pulgadas, en el orden de
# prioridad del selector, y se descarta el que choca con uno ya aceptado.
.mtpm_sin_choques <- function(rotulos, w_in, h_in) {
  cajas <- list(); out <- list()
  for (l in rotulos) {
    caja <- .mtpm_caja_rotulo(l, w_in, h_in)
    if (any(vapply(cajas, function(o) .mtpm_cajas_chocan(caja, o), logical(1)))) next
    cajas[[length(cajas) + 1L]] <- caja; out[[length(out) + 1L]] <- l
  }
  out
}

# Leyenda de una línea bajo el mapa.
.mtpm_leyenda <- function(modelo, x0, y, tk) {
  x <- x0
  item <- function(rotulo, dibujo, ancho) {
    dibujo(x)
    .hojas_ruta_hd_txt_at(rotulo, x + 0.030, y, 7, tk$soft)
    x <<- x + 0.030 + ancho
  }
  item("Límite del distrito", function(xx) grid::grid.lines(x = c(xx, xx + 0.022), y = c(y, y), gp = grid::gpar(col = tk$navy, lwd = 1.6)), 0.13)
  item("Manzana", function(xx) grid::grid.rect(x = xx, y = y, width = 0.022, height = 0.009, just = c("left", "center"),
                                               gp = grid::gpar(fill = "#efefef", col = "#cdcdcd", lwd = 0.4)), 0.07)
  if (modelo$vias > 0L) {
    item("Avenida o vía principal", function(xx) grid::grid.lines(x = c(xx, xx + 0.022), y = c(y, y), gp = grid::gpar(col = "#8c8c8c", lwd = 1.2)), 0.16)
  }
  partes <- c(if (nzchar(modelo$fuente_manzanas)) sprintf("manzanas %s", modelo$fuente_manzanas),
              if (nzchar(modelo$fuente_vias) && modelo$vias > 0L) sprintf("vías %s", modelo$fuente_vias))
  if (length(partes)) .hojas_ruta_hd_txt_at(sprintf("Fuente: %s.", paste(partes, collapse = " y ")), x, y, 7, tk$soft)
}

# Área de observaciones con renglones en el alto que deja libre un distrito alargado. Si el espacio no alcanza
# para tres renglones no se dibuja (el mapa ocupa casi toda la hoja).
.mtpm_observaciones <- function(y_top, y_min, margen, ancho, tk, paso = 0.030) {
  n <- floor((y_top - 0.020 - y_min) / paso)
  if (n < 3L) return(invisible(0L))
  .hojas_ruta_hd_txt_at("Observaciones", margen, y_top, 8, tk$ink)
  ys <- y_top - 0.012 - seq_len(n) * paso
  grid::grid.segments(x0 = margen, x1 = margen + ancho, y0 = ys, y1 = ys,
                      gp = grid::gpar(col = tk$tbl_frame, lwd = 0.5))
  invisible(n)
}

#' Dibuja la cara 2 de una ficha urbana en una página nueva del device abierto.
#' @keywords internal
.mtpm_cara2 <- function(ctx, cab, ubigeo, cache, paginas, tk, ty, geo) {
  geometria <- .mtpm_geometria(ubigeo, cache)
  nombre <- if (nzchar(cab$zona_o_area_nombre %||% "")) cab$zona_o_area_nombre else ubigeo
  modelo <- collection_territorial_papel_mapa_modelo(nombre, geometria)
  margen <- geo$margin; ancho <- 1 - 2 * margen
  grid::grid.newpage()
  rango <- if (length(cab$rango)) sprintf("encuestas %d a %d", cab$rango[1], cab$rango[2]) else ""
  pulso_pdf_header(sprintf("Mapa de %s", modelo$nombre), paste(Filter(nzchar, c(cab$label, rango)), collapse = ", "),
                   tokens = tk, ty = ty, geo = geo, y_subtitulo = 0.944, y_regla = 0.922)
  .mtp_campos(list(list("Encuestador", cab$encuestador), list("Fecha", ""), list("Hoja n.º", "")), margen, 0.876, ancho, tk, ty)
  .hojas_ruta_hd_txt_at("Marque sobre el mapa el recorrido del día y el lugar de cada encuesta efectiva.", margen, 0.848, 8, tk$ink)
  y_top <- 0.832; y_bot <- if (identical(modelo$estado, "sin_cartografia")) 0.100 else 0.112
  h <- y_top - y_bot
  w_in <- ancho * geo$page_w; h_in <- h * geo$page_h
  if (identical(modelo$estado, "sin_cartografia")) {
    grid::grid.rect(x = margen, y = y_top, width = ancho, height = h, just = c("left", "top"),
                    gp = grid::gpar(fill = NA, col = tk$tbl_frame, lwd = 0.8))
    lineas <- .mtp_partir(modelo$causa, ancho - 0.040, 8.4)
    for (j in seq_along(lineas)) .hojas_ruta_hd_txt_at(lineas[[j]], margen + 0.020, y_top - 0.020 - (j - 1L) * 0.013, 8.4, tk$soft)
  } else {
    # El recuadro toma la proporción del distrito; el alto que sobra pasa al área de observaciones, bajo la leyenda.
    h_in <- .mtpm_alto_mapa(.mtpm_bbox(geometria), w_in, h_in)
    h <- h_in / geo$page_h; y_bot <- y_top - h
    grid::pushViewport(grid::viewport(x = margen, y = y_bot, width = ancho, height = h, just = c("left", "bottom"), clip = "on"))
    grid::grid.rect(gp = grid::gpar(fill = "#fbfbfb", col = NA))
    .mtpm_dibujar_mapa(geometria, w_in, h_in, tk, cache = cache, clave = ubigeo)
    grid::popViewport()
    grid::grid.rect(x = margen, y = y_bot, width = ancho, height = h, just = c("left", "bottom"),
                    gp = grid::gpar(fill = NA, col = tk$tbl_frame, lwd = 0.8))
    .mtpm_leyenda(modelo, margen, y_bot - 0.016, tk)
    if (nzchar(modelo$causa)) .hojas_ruta_hd_txt_at(modelo$causa, margen, y_bot - 0.032, 7, tk$soft)
    .mtpm_observaciones(y_bot - if (nzchar(modelo$causa)) 0.056 else 0.044, 0.112, margen, ancho, tk)
  }
  .mtp_pie(ctx, "Hoja de conteo por cuotas, cara 2 de 2", paginas, tk, ty, geo)
  invisible(modelo)
}
