# collection_territorial_papel.R — la hoja de ruteo y la hoja de consolidados por UMP
# (checklist-formatos-campo D1, pasos B2/B3 del plan conjunto). Es el juego de papel que
# campo ya usa y hasta ahora se armaba a mano en Word: la app lo entrega con la cabecera
# llena (distrito, UMP, rango de encuestas y el encuestador de la asignación) y con los
# códigos de resultado del estudio (`collection_territorial_formatos.R`).
#
# Son formularios en blanco: nombres, edades o teléfonos los escribe campo a mano y la
# app no los guarda (arquitectura de campo §11). La hoja del encuestador sólo muestra su
# código y su nombre, nunca un DNI.

# conteo: sólo cuotas (collection_territorial_papel_conteo.R); leeme: el de toda la campaña (collection_territorial_leeme.R)
.MTP_PIEZAS <- c("ruteo", "consolidados", "conteo", "leeme")
.MTP_ALCANCES <- c("titulares", "todas", "pendientes")

.mtp_txt <- function(x) if (is.null(x) || !length(x) || is.na(x[[1]])) "" else as.character(x[[1]])

# Textos de cabecera y pie sin punto medio entre datos (Z17, CLAUDE.md "Redacción").
.mtp_encuestador_rotulo <- function(codigo, nombre) if (nzchar(nombre)) sprintf("%s (%s)", nombre, codigo) else codigo

# La banda de la hoja lleva zona, manzana, encuestas y a quién reemplaza; el distrito va en su campo.
.mtp_subtitulo_ump <- function(zona, manzana, rango, reemplaza_a) {
  lugar <- paste(c(if (nzchar(.mtp_txt(zona))) paste("Zona", .hojas_ruta_rotulo_zona(zona)),
                   if (nzchar(.mtp_txt(manzana))) paste("manzana", manzana)), collapse = ", ")
  partes <- Filter(nzchar, c(lugar,
                             if (length(rango)) sprintf("encuestas %d a %d", rango[1], rango[2]) else "",
                             if (!is.na(reemplaza_a %||% NA) && nzchar(reemplaza_a)) paste("reemplaza a", reemplaza_a) else ""))
  out <- paste(partes, collapse = "; ")
  if (nzchar(out)) paste0(toupper(substr(out, 1, 1)), substr(out, 2, nchar(out))) else out
}

# "Distrito / departamento" de la hoja: el distrito y el departamento de la unidad, si los trae.
.mtp_lugar <- function(distrito, departamento) {
  partes <- Filter(nzchar, c(.mtp_txt(distrito), .mtp_txt(departamento)))
  paste(vapply(partes, .hojas_ruta_ficha_nombre, ""), collapse = ", ")
}

.mtp_pie_rotulo <- function(estudio, pieza) paste(Filter(nzchar, c(estudio, pieza)), collapse = ": ")

# Lo que comparten las dos hojas: qué UMP salen y la cabecera de cada una.
.mtp_contexto <- function(sid, campaign_id, unidad, alcance) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  fase <- .mcamp_territorial_fase_of(hit$entry)
  envio <- .mcamp_territorial_envio(s, fase)
  if (is.null(envio)) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_SIN_FUENTE", "La muestra enviada desde Hojas de ruta ya no está: vuelve a enviarla.",
             details = list(id = hit$entry$id, fase = fase))
  }
  if (.mcamp_territorial_stale(s, fase, envio)) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_DESACTUALIZADA",
             "La muestra cambió en Hojas de ruta desde el envío: reenvíala antes de imprimir las hojas.",
             details = list(id = hit$entry$id, fase = fase))
  }
  unidades <- .mta_unidades(envio)
  id <- .mtp_txt(unidad)
  if (nzchar(id)) {
    todas_u <- unidades
    unidades <- Filter(function(u) identical(u$unit_id, id), todas_u)
    if (!length(unidades)) {
      # Con fichas en el envío, la hoja de una zona o sede ("Hoja de conteo" de Zonas y cuotas, el PDF de prueba
      # de Hoja de conteo por zona) llega con el id de la zona o de la sede: son las fichas de esa unidad.
      unidades <- Filter(function(u) identical(u$role, "ficha") &&
                           (identical(.mtp_txt(u$zona_o_area), id) || identical(.mtp_txt(u$sede), id)), todas_u)
    }
    if (!length(unidades)) {
      stop_api(404, "E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD", "Esa UMP no está en la muestra enviada.", details = list(unidad = id))
    }
  } else if (!identical(alcance, "todas")) {
    unidades <- Filter(function(u) u$role %in% c("titular", "zona", "ficha"), unidades)  # en cuotas, todas las zonas o fichas
  }
  asig <- collection_territorial_asignacion_get(sid, hit$entry$id)
  nombre_de <- stats::setNames(vapply(asig$equipo, `[[`, "", "nombre"), vapply(asig$equipo, `[[`, "", "codigo"))
  codigo_de <- stats::setNames(vapply(asig$asignacion, `[[`, "", "codigo"), vapply(asig$asignacion, `[[`, "", "id_manzana"))
  label_de <- stats::setNames(vapply(.mta_unidades(envio), `[[`, "", "label"), vapply(.mta_unidades(envio), `[[`, "", "unit_id"))
  # El departamento no viaja en la unidad: se lee del bloque del envío por su identificador.
  bloques <- c(.hojas_ruta_envio_rows(envio[["sample"]]$blocks), .hojas_ruta_envio_rows(envio[["sample"]]$replacement_blocks))
  depto_de <- stats::setNames(vapply(bloques, function(b) .hojas_ruta_envio_chr(b[["departamento"]]), ""),
                              vapply(bloques, function(b) .hojas_ruta_envio_chr(b[["id_manzana"]]), ""))
  cabeceras <- lapply(unidades, function(u) {
    cod <- unname(codigo_de[u$unit_id])
    # Sólo se imprime quien está en la lista de Monitoreo: un código huérfano queda en blanco.
    enc <- if (!is.na(cod) && !is.na(nombre_de[cod])) {
      .mtp_encuestador_rotulo(cod, unname(nombre_de[cod]))
    } else ""
    rango <- if (!is.na(u$rango_inicio) && !is.na(u$rango_fin)) c(u$rango_inicio, u$rango_fin) else integer(0)
    sup_campo <- .mts_de_unidad(asig$supervisores, u)$supervisor_campo  # etapa 9: firma del consolidado
    if (u$role %in% c("zona", "ficha")) {
      # ADR 0147: la hoja de conteo se dibuja desde el catálogo de la unidad (collection_territorial_papel_conteo.R).
      return(list(unit_id = u$unit_id, role = u$role, label = u$label, encuestador = enc, rango = rango, n = u$n, cuotas = u$cuotas,
                  lugar = .mtp_lugar(if (identical(u$role, "ficha")) u$zona_o_area_nombre else u$distrito, ""),
                  dimensiones = u$dimensiones, caracter = u$caracter %||% list(), estrato = u$estrato %||% list(),
                  area_asignada = u$area_asignada %||% list(), tope_por_punto = u$tope_por_punto %||% NA_integer_,
                  zona_o_area = u$zona_o_area %||% "", zona_o_area_nombre = u$zona_o_area_nombre %||% "",
                  subtitulo = .mtp_conteo_subtitulo(u$n, u$caracter %||% list(), u$dimensiones, u$estrato_rotulo %||% ""),
                  supervisor_campo = sup_campo))
    }
    reemplaza_a <- if (identical(u$role, "reemplazo") && !is.na(u$titular_id)) unname(label_de[u$titular_id]) else NA_character_
    list(unit_id = u$unit_id, role = u$role, label = u$label, encuestador = enc, rango = rango,
         lugar = .mtp_lugar(u$distrito, unname(depto_de[u$unit_id]) %||% ""),
         subtitulo = .mtp_subtitulo_ump(u$zona, u$manzana, rango, reemplaza_a), supervisor_campo = sup_campo)
  })
  # El nombre del estudio va en el título y el pie, como en las hojas reales: el que declara la Ficha del estudio
  # (ADR 0124). Sin declarar, nada.
  estudio <- tryCatch(trimws(.mtp_txt(.planner_identidad(s)$nombre)), error = function(e) "")
  # ADR 0147: con dimensiones declaradas, las columnas del encuestado y el ámbito salen del catálogo.
  canon <- if (identical(envio$kind, "cuotas")) collection_territorial_cuotas_lectura(envio)$canon else NULL
  list(campana = hit$entry, cabeceras = cabeceras, estudio = estudio,
       declarado = isTRUE(canon$declarado), dimensiones = canon$dimensiones %||% list(), filtro_edad = canon$filtro_edad,
       formatos = collection_territorial_formatos_get(sid, hit$entry$id))
}

# --- Unidad con cuota declarada (ADR 0147; checklist de zonas Z20) ---

# Columnas que describen al encuestado en el ruteo y el consolidado. Las de siempre (edad y sexo) salvo con
# dimensiones declaradas: el centro poblado si la ficha tiene área asignada, la edad como dato de elegibilidad
# cuando el estudio la filtra sin que sea dimensión ("Edad (18 a 25)"), y una columna por dimensión de la unidad.
.mtp_columnas_persona <- function(ctx, cab) {
  if (!isTRUE(ctx$declarado) || !(cab$role %||% "") %in% c("zona", "ficha")) return(c("Edad", "Sexo"))
  dims <- cab$dimensiones %||% list()
  claves <- vapply(dims, function(d) as.character(d$clave), "")
  et <- vapply(dims, function(d) .mtp_mayuscula_inicial(as.character(d$etiqueta %||% d$clave)), "")
  fe <- ctx$filtro_edad
  edad <- if (!"edad" %in% claves && is.list(fe) && !is.na(fe$min %||% NA) && !is.na(fe$max %||% NA)) {
    sprintf("Edad (%d a %d)", as.integer(fe$min), as.integer(fe$max))
  }
  c(if (length(cab$area_asignada %||% list())) "Centro poblado", edad, et)
}

# Ancho de una columna del encuestado: las cortas de siempre y las declaradas con su rótulo en dos líneas
# como mucho (a 6.8 pt, unos 0.0068 npc por carácter en vertical; en horizontal sobra).
.mtp_ancho_persona <- function(rotulo, corto) {
  if (rotulo %in% c("Edad", "Sexo")) return(corto)
  if (identical(rotulo, "Centro poblado")) return(0.090)
  min(0.110, max(0.050, ceiling(nchar(rotulo) / 2 + 1) * 0.0068 + 0.012))
}

# El recuadro del ámbito. Heredado: Urbano / Periurbano, como siempre. Declarado: sólo si la unidad tiene
# estrato; rotula su dimensión, ofrece sus niveles y marca el de la unidad. Sin estrato (Rímac), no va.
.mtp_ambito <- function(ctx, cab) {
  if (!isTRUE(ctx$declarado)) return(list(etiqueta = "Ámbito", opciones = c("Urbano", "Periurbano"), marcada = NA_character_))
  est <- cab$estrato %||% list()
  if (!length(est)) return(NULL)
  k <- names(est)[[1]]
  d <- Find(function(x) identical(as.character(x$clave), k), ctx$dimensiones %||% list())
  if (is.null(d)) return(NULL)
  list(etiqueta = .mtp_mayuscula_inicial(as.character(d$etiqueta %||% k)),
       opciones = vapply(d$niveles %||% list(), function(n) as.character(n$etiqueta %||% n$codigo), ""),
       marcada = .mtcq_nivel_rotulo(d, as.character(est[[k]])))
}

# La línea con los centros poblados del área de la ficha y el tope por centro.
.mtp_centros_texto <- function(cab) {
  cps <- cab$area_asignada %||% list()
  if (!length(cps)) return("")
  nombres <- vapply(cps, function(c) as.character(c$nombre %||% c$codigo), "")
  tope <- suppressWarnings(as.integer(cab$tope_por_punto %||% NA)[1])
  paste0(if (!is.na(tope)) sprintf("Centros poblados asignados (hasta %d encuestas en cada uno): ", tope) else "Centros poblados asignados: ",
         paste(nombres, collapse = ", "), ".")
}

# Parte un texto en líneas que caben en `ancho` (npc) midiendo con la fuente del dispositivo abierto, no
# contando caracteres: "Fuera de cuota (sexo o condición de estudio)" cabía por cuenta y se montaba sobre la
# columna vecina (Z20). Una palabra más ancha que la caja queda sola en su línea.
.mtp_partir <- function(txt, ancho, fontsize, fontface = "plain") {
  palabras <- strsplit(trimws(txt), "\\s+")[[1]]
  if (!length(palabras)) return("")
  gp <- grid::gpar(fontsize = fontsize, fontface = fontface)
  mide <- function(x) grid::convertWidth(grid::grobWidth(grid::textGrob(x, gp = gp)), "npc", valueOnly = TRUE)
  lineas <- character(0); actual <- palabras[[1]]
  for (p in palabras[-1]) {
    prueba <- paste(actual, p)
    if (mide(prueba) <= ancho) actual <- prueba else { lineas <- c(lineas, actual); actual <- p }
  }
  c(lineas, actual)
}

# Dibuja la línea de centros partida al ancho; devuelve cuánto alto ocupó.
.mtp_centros_linea <- function(cab, x0, y, w, tk) {
  txt <- .mtp_centros_texto(cab)
  if (!nzchar(txt)) return(0)
  lineas <- .mtp_partir(txt, w, 8)
  for (j in seq_along(lineas)) .hojas_ruta_hd_txt_at(lineas[[j]], x0, y - (j - 1L) * 0.0125, 8, tk$ink)
  length(lineas) * 0.0125 + 0.006
}

# Rótulo de un campo de la hoja, en castellano normal (sin mayúsculas forzadas).
.MTP_ROTULO_CAMPO_PT <- 6.8

# Una fila de campos con línea para escribir; `valor` ya impreso cuando la app lo sabe.
# El campo con valor impreso (el encuestador) toma la mitad del ancho; un valor que aun así no cabe en su
# línea baja de cuerpo hasta 7 pt antes que montarse sobre el campo vecino (Z20).
.mtp_campos <- function(campos, x0, y, w, tk, ty) {
  pesos <- vapply(campos, function(cp) if (nzchar(cp[[2]])) 2 else 1, numeric(1))
  cws <- w * pesos / sum(pesos)
  xs <- x0 + c(0, cumsum(cws))
  for (i in seq_along(campos)) {
    xf <- xs[[i]]; cw <- cws[[i]]
    .hojas_ruta_hd_txt_at(campos[[i]][[1]], xf, y + 0.018, .MTP_ROTULO_CAMPO_PT, tk$soft, "bold")
    if (nzchar(campos[[i]][[2]])) {
      pt <- 9
      mide <- function(p) grid::convertWidth(grid::grobWidth(grid::textGrob(campos[[i]][[2]], gp = grid::gpar(fontsize = p, fontface = "bold"))), "npc", valueOnly = TRUE)
      while (pt > 7 && mide(pt) > cw - 0.016) pt <- pt - 0.5
      .hojas_ruta_hd_txt_at(campos[[i]][[2]], xf, y + 0.006, pt, tk$ink, "bold")
    }
    grid::grid.lines(x = c(xf, xf + cw - 0.014), y = rep(y, 2), gp = grid::gpar(col = tk$tbl_frame, lwd = 0.6))
  }
}

# Tabla vacía con banda de encabezado; devuelve la y inferior.
.mtp_tabla <- function(cols, anchos, x0, y, fila_h, n_filas, tk, primera = NULL, sombra = integer(0), cuerpo = 7.4, chars_npc = 160,
                       cab_h = fila_h) {
  w <- sum(anchos); xs <- x0 + c(0, cumsum(anchos))
  grid::grid.rect(x = x0, y = y, width = w, height = cab_h, just = c("left", "top"), gp = grid::gpar(col = NA, fill = tk$tbl_header))
  # El rótulo largo parte en dos líneas antes que montarse sobre la columna vecina.
  for (c in seq_along(cols)) {
    rot <- paste(.mtp_partir(cols[[c]], anchos[[c]] - 0.008, 6.8, "bold"), collapse = "\n")
    grid::grid.text(rot, x = grid::unit(xs[[c]] + 0.005, "npc"), y = grid::unit(y - cab_h / 2, "npc"), just = c("left", "center"),
                    gp = grid::gpar(fontsize = 6.8, fontface = "bold", col = tk$ink, lineheight = 0.95))
  }
  grid::grid.lines(x = c(x0, x0 + w), y = rep(y, 2), gp = grid::gpar(col = tk$navy, lwd = pulso_pdf_pesos()$bloque))
  grid::grid.lines(x = c(x0, x0 + w), y = rep(y - cab_h, 2), gp = grid::gpar(col = tk$tbl_frame, lwd = pulso_pdf_pesos()$columna))
  y1 <- y - cab_h
  for (c in sombra) {
    grid::grid.rect(x = xs[[c]], y = y1, width = anchos[[c]], height = n_filas * fila_h, just = c("left", "top"),
                    gp = grid::gpar(col = NA, fill = tk$canvas))
  }
  for (i in seq_len(n_filas)) {
    yi <- y1 - (i - 1) * fila_h
    if (!is.null(primera)) .hojas_ruta_hd_txt_at(as.character(primera[[i]]), xs[[1]] + 0.005, yi - fila_h / 2, cuerpo, tk$soft)
    grid::grid.lines(x = c(x0, x0 + w), y = rep(yi - fila_h, 2), gp = grid::gpar(col = tk$rule, lwd = pulso_pdf_pesos()$fila))
  }
  y2 <- y1 - n_filas * fila_h
  for (c in seq_along(xs)[-c(1L, length(xs))]) {
    grid::grid.lines(x = rep(xs[[c]], 2), y = c(y1, y2), gp = grid::gpar(col = tk$tbl_div, lwd = 0.25))
  }
  grid::grid.lines(x = c(x0, x0 + w), y = rep(y2, 2), gp = grid::gpar(col = tk$navy, lwd = pulso_pdf_pesos()$bloque))
  y2
}

# --- Hojas con la forma de las reales (ADR 0155 §6) ---
# La hoja de ruteo y la de consolidados reproducen las de Ser Adolescente (03_Hoja_de_ruteo y
# 04_Hoja_de_consolidados): logo, estudio y título con las casillas de la unidad y la hoja arriba a la
# derecha; banda con lo que registra la hoja; fila de campos en celdas; recuadro Resultado con los códigos
# del estudio, y tablas con encabezado navy. Las medidas van en puntos y se pasan a npc con la página.

.mtp_py <- function(pt, geo) pt / (geo$page_h * 72)
.mtp_px <- function(pt, geo) pt / (geo$page_w * 72)

# Ancho de un texto en npc con la fuente del dispositivo abierto.
.mtp_ancho_txt <- function(txt, pt, face = "plain") {
  grid::convertWidth(grid::grobWidth(grid::textGrob(txt, gp = grid::gpar(fontsize = pt, fontface = face))), "npc", valueOnly = TRUE)
}

.mtp_caja <- function(x, y, w, h, fill = NA, col = NA, lwd = 0.6) {
  grid::grid.rect(x = x, y = y, width = w, height = h, just = c("left", "top"), gp = grid::gpar(fill = fill, col = col, lwd = lwd))
}

# Rótulo y valor de la casilla de la unidad: "UMP" con el número, "Reemplazo", "Zona" o "Ficha".
.mtp_casilla_unidad <- function(cab) {
  if (is.list(cab$casilla)) return(cab$casilla)  # la relación de entrega lleva el código de la persona
  rol <- cab$role %||% "titular"
  rotulo <- switch(rol, reemplazo = "Reemplazo", zona = "Zona", ficha = "Ficha", "UMP")
  valor <- sub("^(UMP|Ficha)\\s+", "", .mtp_txt(cab$label))
  list(rotulo = rotulo, valor = if (identical(rol, "zona")) .hojas_ruta_title_case(valor) else valor)
}

# Cabecera de las dos hojas: logo a la izquierda; estudio y título a la derecha, antes de las casillas de la
# unidad (ya llena) y de la hoja (en blanco); regla navy y banda con lo que registra la hoja y los datos de la
# unidad. Devuelve la y bajo la banda.
.mtp_cabecera <- function(ctx, cab, titulo, bajada, geo, tk) {
  m <- geo$margin; R <- 1 - m
  top <- 1 - .mtp_py(24, geo)
  .pulso_pdf_draw_logo(m, top - .mtp_py(20, geo), width_npc = .mtp_px(64, geo), geo = geo, tokens = tk)
  unidad <- .mtp_casilla_unidad(cab)
  caja_h <- .mtp_py(22, geo)
  caja_y <- top - .mtp_py(16, geo)
  hoja_w <- .mtp_px(52, geo)
  uni_w <- max(.mtp_px(52, geo), .mtp_ancho_txt(unidad$valor, 10, "bold") + .mtp_px(14, geo))
  x_hoja <- R - hoja_w
  x_uni <- x_hoja - .mtp_px(8, geo) - uni_w
  for (cj in list(list(x_uni, uni_w, unidad$rotulo, unidad$valor), list(x_hoja, hoja_w, "Hoja n.º", .mtp_txt(cab$hoja)))) {
    .hojas_ruta_hd_txt_at(cj[[3]], cj[[1]] + cj[[2]] / 2, caja_y + .mtp_py(6, geo), 6.8, tk$soft, just = c("center", "center"))
    .mtp_caja(cj[[1]], caja_y, cj[[2]], caja_h, fill = "white", col = tk$navy, lwd = 0.8)
    if (nzchar(cj[[4]])) .hojas_ruta_hd_txt_at(cj[[4]], cj[[1]] + cj[[2]] / 2, caja_y - caja_h / 2, 10, tk$navy, "bold", just = c("center", "center"))
  }
  x_der <- x_uni - .mtp_px(12, geo)
  if (nzchar(ctx$estudio)) .hojas_ruta_hd_txt_at(ctx$estudio, x_der, top - .mtp_py(2, geo), 8, tk$soft, just = c("right", "center"))
  .hojas_ruta_hd_txt_at(titulo, x_der, top - .mtp_py(19, geo), 14, tk$navy, "bold", just = c("right", "center"))
  regla <- top - .mtp_py(44, geo)
  grid::grid.lines(x = c(m, R), y = rep(regla, 2), gp = grid::gpar(col = tk$navy, lwd = 1.8))
  # Banda: lo que registra la hoja a la izquierda; zona, manzana y encuestas de la unidad a la derecha.
  banda_y <- regla - .mtp_py(6, geo); banda_h <- .mtp_py(17, geo)
  .mtp_caja(m, banda_y, R - m, banda_h, fill = tk$tbl_header)
  grid::grid.rect(x = m, y = banda_y, width = .mtp_px(3, geo), height = banda_h, just = c("left", "top"), gp = grid::gpar(fill = tk$navy, col = NA))
  .hojas_ruta_hd_txt_at(bajada, m + .mtp_px(10, geo), banda_y - banda_h / 2, 8.6, tk$navy, "bold")
  sub <- .mtp_txt(cab$subtitulo)
  if (nzchar(sub)) {
    libre <- (R - m) - .mtp_ancho_txt(bajada, 8.6, "bold") - .mtp_px(36, geo)
    pt <- 7.6
    while (pt > 6.4 && .mtp_ancho_txt(sub, pt) > libre) pt <- pt - 0.2
    lineas <- .mtp_partir(sub, libre, pt)
    lh <- .mtp_py(pt * 1.05, geo)
    y0 <- banda_y - banda_h / 2 + (length(lineas) - 1) * lh / 2
    for (j in seq_along(lineas)) .hojas_ruta_hd_txt_at(lineas[[j]], R - .mtp_px(8, geo), y0 - (j - 1) * lh, pt, tk$soft, just = c("right", "center"))
  }
  banda_y - banda_h
}

# Fila de campos en celdas, como la de las hojas reales: rótulo en celda sombreada y valor en blanco.
# Cada campo es list(rotulo, valor, peso) o, para el ámbito, list(rotulo, opciones = , marcada = , peso).
# El valor que la app sabe sale impreso; el resto queda para llenar a mano. Devuelve la y inferior.
.mtp_fila_campos <- function(campos, x0, y, w, tk, geo, alto_pt = 17) {
  h <- .mtp_py(alto_pt, geo); pad <- .mtp_px(5, geo); pt_rot <- 7.2
  rot_w <- vapply(campos, function(cp) .mtp_ancho_txt(cp[[1]], pt_rot, "bold") + 2 * pad, numeric(1))
  casillas_w <- function(cp) sum(vapply(cp$opciones, function(o) .mtp_px(9, geo) + .mtp_ancho_txt(o, 7.6) + .mtp_px(8, geo), numeric(1))) + pad
  # Cada valor parte del ancho que necesita (el texto impreso o las casillas) y lo que sobra se reparte por peso
  # entre los campos de texto: el nombre del encuestador no se encoge porque el distrito es corto.
  es_casilla <- vapply(campos, function(cp) !is.null(cp$opciones), logical(1))
  necesita <- vapply(campos, function(cp) {
    if (!is.null(cp$opciones)) casillas_w(cp)
    else if (nzchar(.mtp_txt(cp[[2]]))) .mtp_ancho_txt(cp[[2]], 8.4, "bold") + 2 * pad
    else 0
  }, numeric(1))
  # Un campo para llenar a mano (la fecha) conserva sitio para escribir aunque el encuestador sea largo.
  necesita <- pmax(necesita, vapply(campos, function(cp) .mtp_px(as.numeric(cp$minimo_pt %||% 0), geo), numeric(1)))
  pesos <- vapply(campos, function(cp) as.numeric(cp$peso %||% 1), numeric(1)) * !es_casilla
  libre <- w - sum(rot_w) - sum(necesita)
  val_w <- if (libre >= 0) necesita + libre * pesos / max(sum(pesos), 1e-9) else {
    # No cabe todo: las casillas y los campos a mano conservan su ancho; los valores impresos se reparten el
    # resto por lo que necesitan y bajan de cuerpo al dibujarse.
    fijo <- es_casilla | !vapply(campos, function(cp) is.null(cp$opciones) && nzchar(.mtp_txt(cp[[2]])), logical(1))
    resto <- w - sum(rot_w) - sum(necesita[fijo])
    ifelse(fijo, necesita, resto * necesita / max(sum(necesita[!fijo]), 1e-9))
  }
  x <- x0
  for (i in seq_along(campos)) {
    cp <- campos[[i]]
    .mtp_caja(x, y, rot_w[[i]], h, fill = tk$tbl_header, col = tk$tbl_frame)
    .hojas_ruta_hd_txt_at(cp[[1]], x + pad, y - h / 2, pt_rot, tk$navy, "bold")
    x <- x + rot_w[[i]]
    .mtp_caja(x, y, val_w[[i]], h, fill = "white", col = tk$tbl_frame)
    if (!is.null(cp$opciones)) {
      xo <- x + pad; lado <- .mtp_px(6, geo)
      for (o in cp$opciones) {
        grid::grid.rect(x = xo, y = y - h / 2, width = lado, height = .mtp_py(6, geo), just = c("left", "center"),
                        gp = grid::gpar(col = tk$ink, fill = "white", lwd = 0.6))
        # El nivel que ya trae la unidad (su estrato) sale marcado.
        if (!is.na(cp$marcada %||% NA) && identical(o, cp$marcada)) {
          grid::grid.text("X", x = xo + lado / 2, y = y - h / 2, gp = grid::gpar(fontsize = 6.4, fontface = "bold", col = tk$navy))
        }
        .hojas_ruta_hd_txt_at(o, xo + lado + .mtp_px(3, geo), y - h / 2, 7.6, tk$ink)
        xo <- xo + .mtp_px(9, geo) + .mtp_ancho_txt(o, 7.6) + .mtp_px(8, geo)
      }
    } else if (nzchar(.mtp_txt(cp[[2]]))) {
      # Un valor que no cabe baja de cuerpo hasta 6.4 pt antes que salirse de su celda (Z20).
      pt <- 8.4
      while (pt > 6.4 && .mtp_ancho_txt(cp[[2]], pt, "bold") > val_w[[i]] - 2 * pad) pt <- pt - 0.2
      .hojas_ruta_hd_txt_at(cp[[2]], x + pad, y - h / 2, pt, tk$ink, "bold")
    }
    x <- x + val_w[[i]]
  }
  y - h
}

# Recuadro "Resultado" de la hoja de ruteo: el rótulo a la izquierda y los códigos del estudio en `n_col`
# columnas de código y rótulo, en el orden del catálogo y por filas (1 2 3 4 / 5 6 7 8), como en la hoja real.
# Un rótulo largo se parte en su celda y la fila crece. Devuelve la y inferior.
.mtp_resultado <- function(codigos, x0, y, w, tk, geo, n_col = 4L) {
  pad <- .mtp_px(5, geo); pt <- 7.4; lh <- .mtp_py(9, geo)
  rot_w <- .mtp_ancho_txt("Resultado", 7.6, "bold") + 2 * pad + .mtp_px(6, geo)
  cod_w <- .mtp_px(18, geo)
  celda_w <- (w - rot_w) / n_col
  filas <- ceiling(length(codigos) / n_col)
  lineas <- lapply(codigos, function(k) .mtp_partir(k$rotulo, celda_w - cod_w - 2 * pad, pt))
  alto <- vapply(seq_len(filas), function(f) {
    en <- ((f - 1L) * n_col + 1L):min(length(codigos), f * n_col)
    max(vapply(lineas[en], length, 1L)) * lh + .mtp_py(5, geo)
  }, numeric(1))
  h <- sum(alto)
  .mtp_caja(x0, y, rot_w, h, fill = tk$tbl_header, col = tk$tbl_frame)
  .hojas_ruta_hd_txt_at("Resultado", x0 + rot_w / 2, y - h / 2, 7.6, tk$navy, "bold", just = c("center", "center"))
  yf <- y
  for (f in seq_len(filas)) {
    for (c in seq_len(n_col)) {
      i <- (f - 1L) * n_col + c
      xc <- x0 + rot_w + (c - 1L) * celda_w
      .mtp_caja(xc, yf, cod_w, alto[[f]], fill = "white", col = tk$tbl_frame)
      .mtp_caja(xc + cod_w, yf, celda_w - cod_w, alto[[f]], fill = "white", col = tk$tbl_frame)
      if (i > length(codigos)) next
      .hojas_ruta_hd_txt_at(codigos[[i]]$codigo, xc + cod_w / 2, yf - alto[[f]] / 2, 7.6, tk$navy, "bold", just = c("center", "center"))
      y0 <- yf - alto[[f]] / 2 + (length(lineas[[i]]) - 1) * lh / 2
      for (j in seq_along(lineas[[i]])) .hojas_ruta_hd_txt_at(lineas[[i]][[j]], xc + cod_w + pad, y0 - (j - 1) * lh, pt, tk$ink)
    }
    yf <- yf - alto[[f]]
  }
  y - h
}

# Tabla con la forma de las hojas reales: encabezado navy con el rótulo en blanco (o en la banda clara para
# las columnas que no son totales), columna del número sombreada y numerada, y reglas finas. `notas` agrega
# una segunda línea bajo el rótulo, como el "(1)" de cada código del consolidado. Devuelve la y inferior.
# ¿La fila `i` cierra un grupo de `guia`? Se cuenta por el número impreso de la fila (la cara 2 sigue la cuenta).
.mtp_primera_es_guia <- function(primera, i, guia) {
  n <- suppressWarnings(as.integer(if (!is.null(primera) && i <= length(primera)) primera[[i]] else i))
  !is.na(n) && n %% guia == 0L
}

.mtp_grilla <- function(cols, anchos, x0, y, cab_h, fila_h, n_filas, tk, geo, primera = NULL,
                        oscuras = rep(TRUE, length(cols)), notas = NULL, pt = 6.8, guia = 0L) {
  w <- sum(anchos); xs <- x0 + c(0, cumsum(anchos)); pesos <- pulso_pdf_pesos()
  lh <- .mtp_py(pt * 1.12, geo)
  for (c in seq_along(cols)) {
    oscura <- isTRUE(oscuras[[c]])
    .mtp_caja(xs[[c]], y, anchos[[c]], cab_h, fill = if (oscura) tk$navy else tk$tbl_header, col = NA)
    lineas <- .mtp_partir(cols[[c]], anchos[[c]] - .mtp_px(6, geo), pt, "bold")
    nota <- if (is.null(notas)) "" else .mtp_txt(notas[[c]])
    n_l <- length(lineas) + nzchar(nota)
    y0 <- y - cab_h / 2 + (n_l - 1) * lh / 2
    col_txt <- if (oscura) tk$sobre_navy else tk$navy
    for (j in seq_along(lineas)) {
      .hojas_ruta_hd_txt_at(lineas[[j]], xs[[c]] + anchos[[c]] / 2, y0 - (j - 1) * lh, pt, col_txt, "bold", just = c("center", "center"))
    }
    if (nzchar(nota)) {
      .hojas_ruta_hd_txt_at(nota, xs[[c]] + anchos[[c]] / 2, y0 - length(lineas) * lh, pt - 0.4,
                            if (oscura) tk$sobre_navy else tk$soft, just = c("center", "center"))
    }
  }
  y1 <- y - cab_h
  if (!is.null(primera)) .mtp_caja(x0, y1, anchos[[1]], n_filas * fila_h, fill = tk$tbl_header)
  for (i in seq_len(n_filas)) {
    yi <- y1 - (i - 1) * fila_h
    if (!is.null(primera) && i <= length(primera)) {
      .hojas_ruta_hd_txt_at(as.character(primera[[i]]), x0 + anchos[[1]] / 2, yi - fila_h / 2, pt, tk$navy, "bold", just = c("center", "center"))
    }
    # `guia`: cada tantas filas la línea va más marcada, para no saltarse un renglón al escribir a mano (09-12, I2).
    if (i < n_filas) {
      marcada <- guia > 0L && .mtp_primera_es_guia(primera, i, guia)
      grid::grid.lines(x = c(x0, x0 + w), y = rep(yi - fila_h, 2),
                       gp = grid::gpar(col = if (marcada) tk$tbl_frame else tk$tbl_div, lwd = if (marcada) pesos$columna else pesos$fila))
    }
  }
  y2 <- y1 - n_filas * fila_h
  for (c in seq_along(xs)[-c(1L, length(xs))]) {
    grid::grid.lines(x = rep(xs[[c]], 2), y = c(y, y1), gp = grid::gpar(col = "white", lwd = pesos$columna))
    grid::grid.lines(x = rep(xs[[c]], 2), y = c(y1, y2), gp = grid::gpar(col = tk$tbl_div, lwd = pesos$fila))
  }
  .mtp_caja(x0, y1, w, n_filas * fila_h, col = tk$tbl_frame, lwd = pesos$columna)
  y2
}

# Título de un bloque de la hoja ("Ocurrencias del recorrido", "Registro de encuestados").
.mtp_titulo_bloque <- function(txt, x, y, tk) .hojas_ruta_hd_txt_at(txt, x, y, 8.6, tk$navy, "bold")

# La columna del criterio del estudio se marca Sí o No, como "Cursa estudios sup. (Sí / No)" en la hoja real.
.mtp_columna_criterio <- function(crit) {
  crit <- .mtp_txt(crit)
  if (!nzchar(crit) || grepl("s[ií]\\s*/\\s*no", crit, ignore.case = TRUE)) crit else paste(crit, "(Sí / No)")
}

# Campos de la cabecera de las dos hojas: distrito y departamento de la unidad, el ámbito (si la unidad lo
# tiene), el encuestador asignado y la fecha.
.mtp_campos_cabecera <- function(ctx, cab) {
  ambito <- .mtp_ambito(ctx, cab)
  Filter(Negate(is.null), list(
    list("Distrito / departamento", .mtp_txt(cab$lugar), peso = 1.1, minimo_pt = 60),
    if (!is.null(ambito)) list(ambito$etiqueta, opciones = ambito$opciones, marcada = ambito$marcada),
    list("Encuestador", cab$encuestador, peso = 1.5),
    list("Fecha", "", peso = 0.55, minimo_pt = 62)
  ))
}

# Pie de las hojas impresas: el estudio y la pieza, como en las reales ("Hoja de ruteo, cara 1 de 2").
# El logo mide 22 mm de ancho en vertical y en apaisada (09-12, I1): con el ancho relativo a la página salía de
# 40 mm en la hoja de consolidados y pisaba la regla del pie.
.MTP_LOGO_MM <- 22
.mtp_pie <- function(ctx, pieza, paginas, tk, ty, geo) {
  rot <- .mtp_pie_rotulo(ctx$estudio, pieza)
  pulso_pdf_footer(paginas, rot, tokens = tk, ty = ty, geo = geo, pagina = FALSE,
                   logo_npc = (.MTP_LOGO_MM / 25.4) / geo$page_w)
}

# Bajo la tabla hasta aquí: la regla del pie va en 0.066.
.MTP_PISO <- 0.078

.mtp_ruteo_pdf <- function(ctx, out_pdf) {
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type(); geo <- pulso_pdf_geo("portrait")
  margen <- geo$margin; ancho <- 1 - 2 * margen
  f <- ctx$formatos
  crit <- .mtp_columna_criterio(f$columna_criterio)
  # Columnas de la hoja real de Ser Adolescente (03_Hoja_de_ruteo): N°, dirección, N.º de la vivienda,
  # resultado, participante, edad, sexo y el criterio del estudio. Opcionales (formatos, extras_ruteo):
  # "Mz." y el número de encuesta de la hoja de seguimiento de ACNUR, y SUP. (Sí / No) sólo si el estudio la elige.
  ex <- unlist(f$extras_ruteo %||% list())
  # El 99 se anota por manzana en la hoja de consolidados, no por visita: el recuadro no lo lleva.
  codigos <- Filter(function(k) !identical(k$grupo, "manzana"), f$codigos)
  fila_h <- .mtp_py(12.4, geo)  # unas 47 a 49 filas en la cara 1 y 57 a 58 en la 2, según la cabecera; la hoja real llega a 105
  pulso_pdf_abrir(out_pdf, geo, incrustar = TRUE)
  on.exit(grDevices::dev.off(), add = TRUE)
  paginas <- 0L
  for (cab in ctx$cabeceras) {
    # Con dimensiones declaradas, las columnas del encuestado salen de la unidad (ADR 0147).
    persona <- lapply(.mtp_columnas_persona(ctx, cab), function(r) list(r, .mtp_ancho_persona(r, 0.050)))
    fijas <- c(list(list("N°", 0.050), if ("manzana" %in% ex) list("Mz.", 0.050), list("Dirección: calle, avenida o pasaje", NA),
                    list("N.º", 0.060), list("Resultado", 0.080), list("Nombre del participante", NA)),
               persona,
               list(if (nzchar(crit)) list(crit, 0.110),
                    if ("cuestionario" %in% ex) list("N.º de encuesta", 0.095), if ("supervision" %in% ex) list("SUP. (Sí / No)", 0.090)))
    fijas <- Filter(Negate(is.null), fijas)
    cols <- vapply(fijas, `[[`, "", 1L)
    anchos <- vapply(fijas, function(x) x[[2]], numeric(1))
    libre <- ancho - sum(anchos, na.rm = TRUE)
    anchos[is.na(anchos)] <- libre * c(0.55, 0.45)  # la dirección es más larga que el nombre
    n0 <- 0L
    for (cara in seq_len(f$caras_ruteo)) {
      grid::grid.newpage(); paginas <- paginas + 1L
      if (cara == 1L) {
        y <- .mtp_cabecera(ctx, cab, "Hoja de ruteo", "Seguimiento de los domicilios visitados", geo, tk)
        y <- .mtp_fila_campos(.mtp_campos_cabecera(ctx, cab), margen, y - .mtp_py(4, geo), ancho, tk, geo)
        y <- y - .mtp_py(4, geo)
        alto_cp <- .mtp_centros_linea(cab, margen, y - .mtp_py(6, geo), ancho, tk)
        if (alto_cp > 0) y <- y - alto_cp - .mtp_py(2, geo)
        y <- .mtp_resultado(codigos, margen, y, ancho, tk, geo) - .mtp_py(10, geo)
      } else {
        # La cara 2 sigue la tabla, como la hoja real.
        y <- 1 - .mtp_py(28, geo)
      }
      cab_h <- .mtp_py(26, geo)
      n <- max(1L, floor((y - cab_h - .MTP_PISO) / fila_h))
      .mtp_grilla(cols, anchos, margen, y, cab_h, fila_h, n, tk, geo, primera = n0 + seq_len(n), guia = 5L)
      n0 <- n0 + n
      .mtp_pie(ctx, sprintf("Hoja de ruteo, cara %d de %d, %s", cara, f$caras_ruteo, cab$label), paginas, tk, ty, geo)
    }
  }
  attr(out_pdf, "paginas") <- paginas
  invisible(out_pdf)
}

.mtp_consolidados_pdf <- function(ctx, out_pdf) {
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type(); geo <- pulso_pdf_geo("landscape")
  margen <- geo$margin; derecha <- 1 - margen; ancho <- derecha - margen
  f <- ctx$formatos
  crit <- .mtp_columna_criterio(f$columna_criterio)
  extras <- unlist(f$extras_consolidado %||% list())
  grupo <- vapply(f$codigos, `[[`, "", "grupo")
  no_apl <- f$codigos[grupo == "no_aplicada"]
  efectiva <- f$codigos[grupo == "efectiva"]
  manzana <- f$codigos[grupo == "manzana"]
  pulso_pdf_abrir(out_pdf, geo, incrustar = TRUE)
  on.exit(grDevices::dev.off(), add = TRUE)
  paginas <- 0L
  for (cab in ctx$cabeceras) {
    grid::grid.newpage(); paginas <- paginas + 1L
    y <- .mtp_cabecera(ctx, cab, "Hoja de consolidados", "Resumen y registro de ocurrencias del trabajo de campo", geo, tk)
    y <- .mtp_fila_campos(.mtp_campos_cabecera(ctx, cab), margen, y - .mtp_py(4, geo), ancho, tk, geo)
    alto_cp <- .mtp_centros_linea(cab, margen, y - .mtp_py(10, geo), ancho, tk)
    if (alto_cp > 0) y <- y - alto_cp

    # --- Ocurrencias del recorrido: una casilla por código, los totales en navy (como la hoja real) ---
    y <- y - .mtp_py(16, geo)
    .mtp_titulo_bloque("Ocurrencias del recorrido", margen, y, tk)
    y <- y - .mtp_py(7, geo)
    cols_oc <- c(vapply(no_apl, `[[`, "", "rotulo"), "Total no aplicadas",
                 if (length(efectiva)) "Efectivas", "Total", vapply(manzana, `[[`, "", "rotulo"))
    notas_oc <- c(sprintf("(%s)", vapply(no_apl, `[[`, "", "codigo")), "",
                  if (length(efectiva)) sprintf("(%s)", efectiva[[1]]$codigo), "", sprintf("(%s)", vapply(manzana, `[[`, "", "codigo")))
    oscuras_oc <- c(rep(FALSE, length(no_apl)), TRUE, if (length(efectiva)) TRUE, TRUE, rep(FALSE, length(manzana)))
    # La cabecera crece con el rótulo más largo de la lista de códigos: con cuatro líneas y su código, 32 pt no alcanzan.
    w_oc <- ancho / length(cols_oc)
    renglones <- max(lengths(lapply(cols_oc, .mtp_partir, w_oc - .mtp_px(6, geo), 6.8, "bold")) + nzchar(notas_oc))
    yb <- .mtp_grilla(cols_oc, rep(w_oc, length(cols_oc)), margen, y, .mtp_py(max(32, 6.8 * 1.12 * renglones + 6), geo), .mtp_py(28, geo), 1L, tk, geo,
                      oscuras = oscuras_oc, notas = notas_oc)

    # --- Registro de encuestados: una fila por cuestionario del rango de la unidad (prenumerado, decisión d) ---
    y <- yb - .mtp_py(16, geo)
    .mtp_titulo_bloque("Registro de encuestados", margen, y, tk)
    if ("manzana" %in% extras) {
      .mtp_fila_campos(list(list("Total de manzanas recorridas", "", peso = 1)), margen + ancho * 0.70, y + .mtp_py(7, geo), ancho * 0.30, tk, geo,
                       alto_pt = 14)
    }
    y <- y - .mtp_py(7, geo)
    persona <- .mtp_columnas_persona(ctx, cab)
    cols <- c("N.º de cuestionario", if ("manzana" %in% extras) "Mz.", "Nombre del participante", persona,
              if (nzchar(crit)) crit, if ("nse" %in% extras) "NSE",
              "Dirección completa: avenida, calle, jirón, n.º, lote, interior, piso, urbanización o asentamiento humano",
              "Teléfono", "Hora de inicio", if ("hora_final" %in% extras) "Hora final")
    base <- c(0.078, if ("manzana" %in% extras) 0.040, 0.200, vapply(persona, .mtp_ancho_persona, 0, corto = 0.052),
              if (nzchar(crit)) 0.090, if ("nse" %in% extras) 0.045,
              0, 0.095, 0.095, if ("hora_final" %in% extras) 0.075)
    base[base == 0] <- ancho - sum(base)
    numeros <- if (length(cab$rango)) seq.int(cab$rango[1], cab$rango[2]) else rep("", 10L)
    # La firma del supervisor cierra la hoja sobre el pie.
    piso <- .MTP_PISO + .mtp_py(40, geo)
    cab_h <- .mtp_py(26, geo)
    fila_h <- max(.mtp_py(17, geo), min(.mtp_py(34, geo), (y - cab_h - piso) / length(numeros)))
    n_cabe <- max(1L, floor((y - cab_h - piso) / fila_h + 1e-9))
    mostrados <- utils::head(numeros, n_cabe)
    yb <- .mtp_grilla(cols, base, margen, y, cab_h, fila_h, length(mostrados), tk, geo, primera = mostrados)
    if (length(numeros) > n_cabe) {
      .hojas_ruta_hd_txt_at(sprintf("Faltan %d cuestionarios en esta hoja: anótelos al reverso.", length(numeros) - n_cabe),
                            margen, yb - .mtp_py(9, geo), 6.6, tk$danger)
    }
    # --- Revisión y firma del supervisor ---
    yf <- .MTP_PISO + .mtp_py(12, geo)
    mitad <- ancho / 2
    for (fm in list(list("Revisó", margen), list("Firma del supervisor", margen + mitad + .mtp_px(18, geo)))) {
      .hojas_ruta_hd_txt_at(fm[[1]], fm[[2]], yf, 7.6, tk$soft, "bold")
      x1 <- fm[[2]] + .mtp_ancho_txt(fm[[1]], 7.6, "bold") + .mtp_px(8, geo)
      grid::grid.lines(x = c(x1, fm[[2]] + mitad - .mtp_px(18, geo)), y = rep(yf - .mtp_py(4, geo), 2),
                       gp = grid::gpar(col = tk$ink, lwd = 0.6))
    }
    # Etapa 9: el supervisor de campo del distrito o la zona, bajo la línea de su firma.
    if (nzchar(.mtp_txt(cab$supervisor_campo))) {
      .hojas_ruta_hd_txt_at(.mtp_txt(cab$supervisor_campo), margen + mitad + .mtp_px(18, geo) + .mtp_ancho_txt("Firma del supervisor", 7.6, "bold") + .mtp_px(8, geo),
                            yf - .mtp_py(10, geo), 6.6, tk$soft)
    }
    .mtp_pie(ctx, "Hoja de consolidados", paginas, tk, ty, geo)
  }
  attr(out_pdf, "paginas") <- paginas
  invisible(out_pdf)
}

#' PDF de la hoja de ruteo o de consolidados de la campaña territorial (D1).
#' Sin `unidad`, una por UMP titular (`alcance = "todas"` suma los reemplazos).
#' `pieza = "leeme"` entrega el LEEME de impresión de toda la campaña (Markdown, sin `unidad`).
#' `alcance = "pendientes"` (sólo `pieza = "conteo"`): las unidades sin completar en el corte de Monitoreo, con lo
#' logrado y lo que falta por celda (collection_territorial_papel_pendientes.R).
#' `dim_columnas` (sólo `pieza = "conteo"`): la clave de la dimensión de la cuota que va en columnas; sin ella,
#' la primera declarada. Una clave que alguna unidad no tiene es 422, con esas unidades y las claves posibles.
#' @keywords internal
collection_territorial_papel <- function(sid, campaign_id = NULL, pieza = "ruteo", unidad = NULL, alcance = "titulares",
                                         dim_columnas = NULL) {
  pieza <- .mtp_txt(pieza); alcance <- .mtp_txt(alcance)
  if (!nzchar(alcance)) alcance <- "titulares"
  if (!pieza %in% .MTP_PIEZAS || !alcance %in% .MTP_ALCANCES) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA",
             "La hoja pedida no existe: es \"ruteo\", \"consolidados\", \"conteo\" o \"leeme\".",
             details = list(pieza = pieza, alcance = alcance))
  }
  dc <- .mtp_txt(dim_columnas)
  if (nzchar(dc) && !identical(pieza, "conteo")) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_DIM_COLUMNAS", "Elegir la dimensión de las columnas es sólo para la hoja de conteo.",
             details = list(pieza = pieza, dim_columnas = dc))
  }
  if (identical(alcance, "pendientes") && !identical(pieza, "conteo")) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA", "Las hojas pendientes son solo las de conteo.", details = list(pieza = pieza, alcance = alcance))
  }
  # El LEEME describe el paquete entero y lee sus propias cabeceras: no pasa por el contexto de una UMP.
  if (identical(pieza, "leeme")) return(collection_territorial_leeme_archivo(sid, campaign_id, unidad))
  ctx <- .mtp_contexto(sid, campaign_id, unidad, alcance)
  if (identical(pieza, "conteo") && !all(vapply(ctx$cabeceras, function(c) is.list(c$cuotas), TRUE))) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA", "La hoja de conteo es de un territorial por cuotas: esta muestra se envió por UMP.",
             details = list(pieza = pieza))
  }
  if (identical(alcance, "pendientes")) ctx <- .mtpp_contexto(ctx, sid, campaign_id)
  if (nzchar(dc)) {
    claves <- lapply(ctx$cabeceras, .mtp_conteo_claves)
    sin <- vapply(claves, function(k) !dc %in% k, logical(1))
    if (any(sin)) {
      stop_api(422, "E_COLLECTION_TERRITORIAL_PAPEL_DIM_COLUMNAS",
               sprintf("La dimensión \"%s\" no está en la cuota de %s.", dc, if (sum(sin) == 1L) "1 unidad" else sprintf("%d unidades", sum(sin))),
               details = list(dim_columnas = dc, unidades = as.list(vapply(ctx$cabeceras[sin], `[[`, "", "unit_id")),
                              disponibles = as.list(unique(unlist(claves)))))
    }
    ctx$dim_columnas <- dc
  }
  path <- tempfile(fileext = ".pdf")
  out <- switch(pieza, ruteo = .mtp_ruteo_pdf(ctx, path), consolidados = .mtp_consolidados_pdf(ctx, path),
                conteo = .mtp_conteo_pdf(ctx, path))
  # ADR 0133 §3: el rótulo sale del catálogo y el detalle dice qué unidad o cuántas trae.
  detalle <- if (length(ctx$cabeceras) == 1L) {
    ctx$cabeceras[[1]]$label
  } else sprintf("%d %s", length(ctx$cabeceras), if (!identical(pieza, "conteo")) "UMP"
                 else if (all(vapply(ctx$cabeceras, function(c) identical(c$role, "ficha"), TRUE))) "fichas" else "zonas")
  meta <- .register_output_file(sid, paste0("material_", pieza), path, detalle = detalle)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size, pieza = pieza,
                            umps = length(ctx$cabeceras), paginas = attr(out, "paginas") %||% NA_integer_), meta)
}
