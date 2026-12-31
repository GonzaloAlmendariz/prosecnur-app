# collection_territorial_papel_conteo.R — la hoja de conteo por zona de un territorial por cuotas
# (ADR 0125 §2; contrato contratos-material-por-tipo-2026-11-02.md §1: "la ficha de seguimiento es una hoja
# de conteo por zona, celdas de cuota para marcar").
#
# Una hoja por unidad (zona, sede o ficha): columnas por los niveles de la primera dimensión declarada y filas
# por las combinaciones de las demás (en un estudio sexo × edad, filas por rango de edad y una columna por
# sexo), con la cuota impresa, un espacio para marcar una raya por entrevista y la casilla de logradas. Es papel en blanco: el avance real lo mide Monitoreo con lo
# validado de Kobo, y la app no guarda lo que se marca aquí.

# Las dimensiones de la hoja: la primera va en columnas y las demás en filas (ADR 0147). Sin catálogo (una
# unidad armada a mano), las claves de la primera celda. Etapa 10 (prototipo: "En columnas: Sexo / Edad"):
# `dim_columnas` pone esa dimensión primero; las demás conservan su orden. Sin ella, la primera declarada.
.mtp_conteo_dims <- function(cuotas, dimensiones = list(), dim_columnas = NULL) {
  dims <- Filter(is.list, dimensiones %||% list())
  if (!length(dims)) {
    claves <- names((cuotas[[1]] %||% list())$celda %||% list())
    dims <- lapply(claves, function(k) list(clave = k, etiqueta = k, niveles = list()))
  }
  .mtp_conteo_reordenar(dims, dim_columnas)
}

# La dimensión elegida para las columnas, primero. Una clave que la unidad no tiene la deja igual: la valida
# `collection_territorial_papel()` antes de dibujar (422 con las unidades que no la tienen).
.mtp_conteo_reordenar <- function(dims, dim_columnas = NULL) {
  dc <- .mtf_txt(dim_columnas)
  if (!nzchar(dc)) return(dims)
  claves <- vapply(dims, function(d) as.character(d$clave), "")
  i <- match(dc, claves)
  if (is.na(i)) dims else c(dims[i], dims[-i])
}

#' Claves de las dimensiones de cada unidad de la hoja de conteo (para validar `dim_columnas`).
#' @keywords internal
.mtp_conteo_claves <- function(cab) vapply(.mtp_conteo_dims(cab$cuotas, cab$dimensiones), function(d) as.character(d$clave), "")

# Rótulo de una combinación de niveles (las filas), con el mismo formato que la celda.
.mtp_conteo_rotulo <- function(celda, dims) collection_territorial_cuotas_rotulo(celda, dims)

#' Matriz de la hoja de conteo desde las celdas canónicas: columnas por los niveles de la primera dimensión y
#' filas por las combinaciones de las demás, en el orden en que llegan. Con una sola dimensión, sus niveles van
#' en filas y una sola columna "Total". Una celda que no está en el envío queda NA.
#' @keywords internal
.mtp_conteo_matriz <- function(cuotas, dimensiones = list(), dim_columnas = NULL) {
  dims <- .mtp_conteo_dims(cuotas, dimensiones, dim_columnas)
  claves <- vapply(dims, function(d) d$clave, "")
  # Con una sola dimensión, sus niveles van en filas salvo que se pida expresamente en columnas.
  una <- length(claves) == 0L || (length(claves) == 1L && !identical(.mtf_txt(dim_columnas), claves[[1]]))
  col_clave <- if (una) NULL else claves[[1]]
  fila_claves <- if (una) claves else claves[-1]
  col_de <- function(q) if (una) "Total" else .mtp_conteo_rotulo(q$celda[col_clave], dims)
  fila_de <- function(q) .mtp_conteo_rotulo(q$celda[intersect(fila_claves, names(q$celda))], dims)
  cols <- unique(vapply(cuotas, col_de, ""))
  if (!una) {
    # Las columnas en el orden de los niveles del catálogo, si lo hay.
    orden <- vapply(dims[[1]]$niveles %||% list(), function(n) .mtp_conteo_rotulo(stats::setNames(list(n$codigo), col_clave), dims), "")
    cols <- c(intersect(orden, cols), setdiff(cols, orden))
  }
  filas <- unique(vapply(cuotas, fila_de, ""))
  filas[!nzchar(filas)] <- "Total"
  m <- matrix(NA_integer_, nrow = length(filas), ncol = length(cols), dimnames = list(filas, cols))
  for (q in cuotas) {
    f <- fila_de(q); if (!nzchar(f)) f <- "Total"
    m[f, col_de(q)] <- as.integer(q$n)
  }
  attr(m, "columna") <- if (una) "" else dims[[1]]$etiqueta
  attr(m, "filas") <- vapply(dims[match(fila_claves, claves)], function(d) d$etiqueta, "")
  m
}

# ADR 0126 y 0147: qué dimensiones son referencia en la unidad.
.mtp_conteo_referenciales <- function(caracter, claves = c("sexo", "edad")) {
  ref <- names(Filter(function(v) identical(as.character(v)[1], "referencial"), caracter %||% list()))
  intersect(ref, claves)
}

# ¿La unidad es la de siempre (sexo × edad)? Entonces conserva sus textos.
.mtp_conteo_es_heredada <- function(dimensiones) {
  if (!length(dimensiones)) return(TRUE)
  identical(vapply(dimensiones, function(d) d$clave, ""), c("sexo", "edad"))
}

.mtp_conteo_nombres <- function(dims) {
  et <- tolower(vapply(dims, function(d) as.character(d$etiqueta %||% d$clave), ""))
  if (length(et) <= 1L) return(et)
  paste(paste(et[-length(et)], collapse = ", "), "y", et[[length(et)]])
}

# La población elegible que declara el filtro de edad del envío (ADR 0147 §2): " a personas de 18 a 25 años".
# Sin filtro, o con un filtro sin límites legibles, nada: el subtítulo no supone una edad que el estudio no fijó.
.mtp_conteo_poblacion <- function(filtro_edad = NULL) {
  if (!is.list(filtro_edad)) return("")
  num <- function(x) suppressWarnings(as.integer(unlist(x %||% NA)[1]))
  lo <- num(filtro_edad$min); hi <- num(filtro_edad$max)
  if (!is.na(lo) && !is.na(hi)) return(sprintf(" a personas de %d a %d años", lo, hi))
  if (!is.na(lo)) return(sprintf(" a personas de %d años o más", lo))
  if (!is.na(hi)) return(sprintf(" a personas de hasta %d años", hi))
  ""
}

#' El subtítulo de la hoja: qué se exige en la unidad y, si el estudio filtra por edad, a quién se entrevista.
#' @keywords internal
.mtp_conteo_subtitulo <- function(n, caracter = list(), dimensiones = list(), estrato = "", filtro_edad = NULL) {
  extra <- if (nzchar(estrato %||% "")) sprintf(" (%s)", estrato) else ""
  ent <- sprintf("%d entrevistas%s", as.integer(n), .mtp_conteo_poblacion(filtro_edad))
  if (!.mtp_conteo_es_heredada(dimensiones)) {
    claves <- vapply(dimensiones, function(d) d$clave, "")
    ref <- .mtp_conteo_referenciales(caracter, claves)
    meta <- Filter(function(d) !d$clave %in% ref, dimensiones)
    if (!length(ref)) return(sprintf("%s por cuota de %s%s", ent, .mtp_conteo_nombres(dimensiones), extra))
    if (!length(meta)) return(sprintf("%s en la unidad; %s son referencia%s", ent, .mtp_conteo_nombres(dimensiones), extra))
    return(sprintf("%s con meta por %s; %s es referencia%s", ent, .mtp_conteo_nombres(meta),
                   .mtp_conteo_nombres(Filter(function(d) d$clave %in% ref, dimensiones)), extra))
  }
  ref <- .mtp_conteo_referenciales(caracter)
  if (!length(ref)) return(sprintf("%s por cuota de sexo y edad%s", ent, extra))
  if (setequal(ref, c("sexo", "edad"))) return(sprintf("%s en la zona; sexo y edad son referencia%s", ent, extra))
  if (identical(ref, "sexo")) return(sprintf("%s con meta por edad; el sexo es referencia%s", ent, extra))
  sprintf("%s con meta por sexo; la edad es referencia%s", ent, extra)
}

# El subtítulo de la hoja de conteo: el de la unidad más la población elegible del filtro de edad del envío,
# leído de la foto (ctx$filtro_edad), nunca escrito a mano. El estrato se rotula con el catálogo del envío, la
# misma función que arma el de la unidad (collection_territorial_cuotas.R).
.mtp_conteo_subtitulo_de <- function(ctx, cab) {
  if (!(cab$role %||% "") %in% c("zona", "ficha") || is.null(cab$n)) return(cab$subtitulo)
  .mtp_conteo_subtitulo(cab$n, cab$caracter %||% list(), cab$dimensiones %||% list(),
                        collection_territorial_cuotas_rotulo(cab$estrato %||% list(), ctx$dimensiones %||% list()),
                        ctx$filtro_edad)
}

.mtp_mayuscula_inicial <- function(x) if (nzchar(x)) paste0(toupper(substr(x, 1L, 1L)), substr(x, 2L, nchar(x))) else x

# Textos de una unidad con dimensiones declaradas: la primera dimensión va en columnas y las demás en filas.
.mtp_conteo_textos_declarados <- function(caracter, dimensiones) {
  claves <- vapply(dimensiones, function(d) d$clave, "")
  ref <- .mtp_conteo_referenciales(caracter, claves)
  base <- list(celda = "cuota", ultima = "Cuota de la fila", total = "Total",
               corte = "Cuando una celda llega a su cuota, deje de entrevistar a personas de ese perfil.",
               fila_meta = FALSE, total_meta = FALSE)
  if (!length(ref)) return(base)
  base$celda <- "referencia"
  col <- dimensiones[[1]]
  filas <- dimensiones[-1]
  if (setequal(ref, claves)) {
    base$ultima <- "Referencia de la fila"; base$total <- "Total de la unidad (meta)"; base$total_meta <- TRUE
    base$corte <- sprintf("Sólo se exige el total de la unidad. %s son referencia: procure acercarse a lo impreso, sin dejar de entrevistar.",
                          .mtp_mayuscula_inicial(.mtp_conteo_nombres(dimensiones)))
  } else if (identical(ref, col$clave)) {
    base$ultima <- "Meta de la fila"; base$fila_meta <- TRUE
    base$corte <- sprintf("Cuando una fila llega a su meta, deje de entrevistar a ese perfil. %s es referencia: procure acercarse a lo impreso.",
                          .mtp_mayuscula_inicial(.mtp_conteo_nombres(list(col))))
  } else if (setequal(ref, vapply(filas, function(d) d$clave, ""))) {
    base$ultima <- "Referencia de la fila"; base$total <- sprintf("Meta por %s", tolower(col$etiqueta)); base$total_meta <- TRUE
    base$corte <- sprintf("Cuando una columna llega a su meta (última fila), deje de entrevistar a ese perfil. %s es referencia: procure acercarse a lo impreso.",
                          .mtp_mayuscula_inicial(.mtp_conteo_nombres(filas)))
  } else {
    base$corte <- sprintf("%s es referencia: lo impreso orienta y la meta la lleva Monitoreo.",
                          .mtp_mayuscula_inicial(.mtp_conteo_nombres(Filter(function(d) d$clave %in% ref, dimensiones))))
  }
  base
}

# Los textos de la hoja según lo que se exige. Sin referencia, los de siempre.
.mtp_conteo_textos <- function(caracter = list(), dimensiones = list()) {
  if (!.mtp_conteo_es_heredada(dimensiones)) return(.mtp_conteo_textos_declarados(caracter, dimensiones))
  ref <- .mtp_conteo_referenciales(caracter)
  base <- list(celda = "cuota", ultima = "Cuota de la fila", total = "Total",
               corte = "Cuando una celda llega a su cuota, deje de entrevistar a personas de ese sexo y edad en la zona.",
               fila_meta = FALSE, total_meta = FALSE)
  if (!length(ref)) return(base)
  base$celda <- "referencia"
  if (setequal(ref, c("sexo", "edad"))) {
    base$ultima <- "Referencia de la fila"; base$total <- "Total de la zona (meta)"; base$total_meta <- TRUE
    base$corte <- "Sólo se exige el total de la zona. Sexo y edad son referencia: procure acercarse a lo impreso, sin dejar de entrevistar."
  } else if (identical(ref, "sexo")) {
    base$ultima <- "Meta de la fila"; base$fila_meta <- TRUE
    base$corte <- "Cuando una edad llega a la meta de su fila, deje de entrevistar a esa edad. El sexo es referencia: procure acercarse a lo impreso."
  } else {
    base$ultima <- "Referencia de la fila"; base$total <- "Meta por sexo"; base$total_meta <- TRUE
    base$corte <- "Cuando un sexo llega a su meta (última fila), deje de entrevistar a ese sexo. La edad es referencia: procure acercarse a lo impreso."
  }
  base
}

# Ficha con área asignada (ADR 0147 §6): los centros poblados del área, cada uno con una casilla por encuesta
# hasta el tope, como la cara 2 de la ficha periurbana en papel (una X por encuesta hecha en ese centro).
# Sin tope, una línea para anotar. Devuelve la y inferior; lo que no cabe se dice, no se calla.
.mtp_conteo_centros <- function(cab, x0, y, w, tk, geo, piso = 0.27) {
  cps <- cab$area_asignada %||% list()
  if (!length(cps)) return(y)
  tope <- suppressWarnings(as.integer(cab$tope_por_punto %||% NA)[1])
  .hojas_ruta_hd_txt_at(if (!is.na(tope)) sprintf("Centros poblados asignados: hasta %d encuestas en cada uno", tope) else "Centros poblados asignados",
                        x0, y, 10.5, tk$navy, "bold")
  .hojas_ruta_hd_txt_at(if (!is.na(tope)) "Marque una X por encuesta efectiva en el centro poblado donde se hizo." else "Anote cuántas encuestas efectivas hizo en cada centro poblado.",
                        x0, y - 0.016, 7, tk$soft)
  y <- y - 0.028
  fila_h <- 0.026
  n_cabe <- max(1L, floor((y - piso) / fila_h))
  muestra <- utils::head(cps, n_cabe)
  nombre_w <- 0.32
  lado <- 0.020
  alto <- min(fila_h * 0.7, lado * geo$page_w / geo$page_h)
  cajas <- if (!is.na(tope) && tope > 0L) min(tope, floor((w - nombre_w) / (lado + 0.008))) else 0L
  grid::grid.lines(x = c(x0, x0 + w), y = rep(y, 2), gp = grid::gpar(col = tk$navy, lwd = pulso_pdf_pesos()$bloque))
  for (i in seq_along(muestra)) {
    yi <- y - (i - 1) * fila_h - fila_h / 2
    .hojas_ruta_hd_txt_at(as.character(muestra[[i]]$nombre %||% muestra[[i]]$codigo), x0 + 0.005, yi, 9, tk$ink)
    if (cajas > 0L) {
      for (b in seq_len(cajas)) {
        grid::grid.rect(x = grid::unit(x0 + nombre_w + (b - 1) * (lado + 0.008), "npc"), y = grid::unit(yi, "npc"),
                        width = grid::unit(lado, "npc"), height = grid::unit(alto, "npc"), just = c("left", "center"),
                        gp = grid::gpar(col = tk$ink, fill = "white", lwd = 0.6))
      }
    } else {
      grid::grid.lines(x = c(x0 + nombre_w, x0 + nombre_w + 0.20), y = rep(yi - fila_h * 0.3, 2), gp = grid::gpar(col = tk$tbl_frame, lwd = 0.6))
    }
    grid::grid.lines(x = c(x0, x0 + w), y = rep(y - i * fila_h, 2), gp = grid::gpar(col = tk$rule, lwd = pulso_pdf_pesos()$fila))
  }
  yb <- y - length(muestra) * fila_h
  if (length(cps) > n_cabe) {
    .hojas_ruta_hd_txt_at(sprintf("Faltan %d centros poblados en esta hoja: están en el Excel de asignación.", length(cps) - n_cabe),
                          x0, yb - 0.012, 7, tk$danger)
    yb <- yb - 0.012
  }
  yb
}

#' Páginas de cada hoja de conteo en el PDF. La ficha urbana lleva el mapa del distrito en la cara 2 (Z22) y el
#' juego se imprime a doble cara: si una hoja del PDF lleva mapa, las que no lo llevan salen con el reverso en
#' blanco, para que la cara 1 de la siguiente no caiga al dorso de la anterior. Sin ningún mapa, una cara cada
#' una. La usan el PDF y el LEEME, así que el LEEME cuenta lo mismo que sale.
#' @return lista con `mapa` (lógico, por hoja) y `paginas` (entero, por hoja).
#' @keywords internal
.mtp_conteo_caras <- function(cabeceras) {
  mapa <- vapply(cabeceras, function(c) !is.na(tryCatch(.mtpm_ubigeo(c), error = function(e) NA_character_)), logical(1))
  list(mapa = mapa, paginas = rep(if (any(mapa)) 2L else 1L, length(cabeceras)))
}

# La banda de arriba de la cabecera: el nombre de cada sexo sobre sus columnas (`por`: cuota, conteo y logradas), en
# navy; sobre la primera y la última columna, la banda sigue en el gris de la cabecera para que se lean de dos pisos.
.mtp_conteo_banda <- function(sexos, xs, y, banda_h, tk, por = 3L) {
  .mtp_caja(xs[[1]], y + banda_h, xs[[2]] - xs[[1]], banda_h, fill = tk$tbl_header, col = NA)
  n <- length(xs)
  .mtp_caja(xs[[n - 1L]], y + banda_h, xs[[n]] - xs[[n - 1L]], banda_h, fill = tk$tbl_header, col = NA)
  for (j in seq_along(sexos)) {
    x0 <- xs[[por * (j - 1L) + 2L]]; x1 <- xs[[por * j + 2L]]
    .mtp_caja(x0, y + banda_h, x1 - x0, banda_h, fill = tk$navy, col = NA)
    .hojas_ruta_hd_txt_at(sexos[[j]], (x0 + x1) / 2, y + banda_h / 2, 8, tk$sobre_navy, "bold", just = c("center", "center"))
    if (j > 1L) grid::grid.lines(x = rep(x0, 2), y = c(y, y + banda_h), gp = grid::gpar(col = "white", lwd = 1.2))
  }
  invisible(NULL)
}

# Lo logrado por celda hasta el corte (collection_territorial_papel_pendientes.R), con la forma de la matriz de la
# cuota; NULL en la hoja sin avance.
.mtp_conteo_avance <- function(cab, dim_columnas = NULL) {
  if (is.null(cab$logradas)) return(NULL)
  .mtp_conteo_matriz(Map(function(q, n) list(celda = q$celda, n = n), cab$cuotas, cab$logradas), cab$dimensiones, dim_columnas)
}

# Lo logrado y lo que falta de una celda; la que ya llegó a su cuota se marca en el espacio del conteo.
.mtp_conteo_celda_avance <- function(hechas, falta, xs, yi, fila_h, es_total, tk) {
  .hojas_ruta_hd_txt_at(if (is.na(hechas)) "-" else format(hechas), xs[[2]] + 0.010, yi, 10, tk$ink)
  if (is.null(falta) || is.na(falta)) return(invisible(NULL))
  .hojas_ruta_hd_txt_at(format(falta), xs[[3]] + 0.010, yi, 10, tk$navy, "bold")
  if (falta == 0L && !es_total) {
    .mtp_caja(xs[[4]], yi + fila_h / 2, xs[[5]] - xs[[4]], fila_h, fill = tk$canvas, col = NA)
    .hojas_ruta_hd_txt_at("Completa", (xs[[4]] + xs[[5]]) / 2, yi, 7.4, tk$soft, just = c("center", "center"))
  }
  invisible(NULL)
}

.mtp_conteo_pdf <- function(ctx, out_pdf) {
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type(); geo <- pulso_pdf_geo("portrait")
  margen <- geo$margin; ancho <- 1 - 2 * margen
  pulso_pdf_abrir(out_pdf, geo, incrustar = TRUE)
  on.exit(grDevices::dev.off(), add = TRUE)
  paginas <- 0L
  mapas <- new.env(parent = emptyenv())  # geometría de cada distrito, una vez por PDF
  caras <- .mtp_conteo_caras(ctx$cabeceras)
  for (k in seq_along(ctx$cabeceras)) {
    cab <- ctx$cabeceras[[k]]
    ubigeo_mapa <- .mtpm_ubigeo(cab)  # ficha urbana: la cara 2 es el mapa del distrito (Z22)
    grid::grid.newpage(); paginas <- paginas + 1L
    pulso_pdf_header(.mtpp_titulo(ctx, cab), .mtpp_subtitulo(ctx, cab),
                     tokens = tk, ty = ty, geo = geo, y_subtitulo = 0.944, y_regla = 0.922)
    .mtp_campos(list(list("Encuestador", cab$encuestador), list("Fecha", ""), list("Hoja n.º", "")), margen, 0.876, ancho, tk, ty)

    m <- .mtp_conteo_matriz(cab$cuotas, cab$dimensiones, ctx$dim_columnas)
    sexos <- colnames(m)
    # Con otra dimensión en columnas, los textos se arman con ese orden (la primera es la de columnas).
    tx <- .mtp_conteo_textos(cab$caracter, if (length(cab$dimensiones)) .mtp_conteo_reordenar(cab$dimensiones, ctx$dim_columnas) else cab$dimensiones)
    cabeza_filas <- paste(attr(m, "filas"), collapse = " y ")
    if (!nzchar(cabeza_filas)) cabeza_filas <- "Perfil"
    # Cabecera de dos niveles (09-12, I3): cada sexo arriba, en una banda que abarca sus tres columnas, y debajo
    # sólo lo que cambia. Antes cada columna repetía el sexo ("Hombre: conteo (una raya por entrevista)").
    # Una hoja de pendientes trae lo logrado hasta el corte y, si la celda se exige, lo que falta.
    ma <- .mtp_conteo_avance(cab, ctx$dim_columnas)
    exigidas <- identical(tx$celda, "cuota")
    conteo <- "Conteo: una raya por entrevista"
    grupo <- if (is.null(ma)) c(0.065, NA, 0.070) else if (exigidas) c(0.050, 0.064, 0.054, NA) else c(0.074, 0.064, NA)
    names(grupo) <- if (is.null(ma)) c(.mtp_mayuscula_inicial(tx$celda), conteo, "Logradas")
                    else c(.mtp_mayuscula_inicial(tx$celda), "Logradas", if (exigidas) "Faltan", conteo)
    por <- length(grupo)
    cols <- c(cabeza_filas, rep(names(grupo), length(sexos)), if (is.null(ma) || !exigidas) tx$ultima else "Faltan en la fila")
    filas <- c(rownames(m), tx$total)
    # La primera columna crece con el rótulo más largo (hasta 0.20) y lo que aún no cabe parte en líneas: "No cursa
    # estudios superiores" se montaba sobre la cuota de la columna vecina (Z22).
    mide <- function(x) grid::convertWidth(grid::grobWidth(grid::textGrob(x, gp = grid::gpar(fontsize = 9))), "npc", valueOnly = TRUE)
    primera_w <- max(0.110, min(0.200, max(vapply(filas, mide, 0)) + 0.014))
    filas_rot <- vapply(filas, function(f) paste(.mtp_partir(f, primera_w - 0.012, 9), collapse = "\n"), "")
    fijo <- c(primera_w, rep(unname(grupo), length(sexos)), 0.080)
    fijo[is.na(fijo)] <- (ancho - sum(fijo, na.rm = TRUE)) / length(sexos)
    banda_h <- 0.024
    y <- 0.830 - banda_h
    fila_h <- max(0.040, min(0.060, (y - 0.300) / (length(filas) + 1L)))
    cab_h <- 0.030
    # La casilla sombreada: la que se llena al cerrar la jornada o, con avance, lo ya logrado.
    logradas <- 1L + por * (seq_along(sexos) - 1L) + match("Logradas", names(grupo))
    yb <- .mtp_tabla(cols, fijo, margen, y, fila_h, length(filas), tk, primera = filas_rot, sombra = logradas,
                     cuerpo = 9, chars_npc = 150, cab_h = cab_h)
    # La cuota impresa en su celda; la fila Total suma por sexo y la última columna, por rango.
    # ADR 0126: lo que se exige va en negrita azul; lo que es referencia, en gris y sin negrita.
    xs <- margen + c(0, cumsum(fijo))
    .mtp_conteo_banda(sexos, xs, y, banda_h, tk, por)
    totales <- rbind(m, Total = colSums(m, na.rm = TRUE))
    hechas <- if (!is.null(ma)) rbind(ma, Total = colSums(ma, na.rm = TRUE))
    falta <- if (!is.null(ma)) { d <- pmax(m - ma, 0L); rbind(d, Total = colSums(d, na.rm = TRUE)) }
    for (i in seq_along(filas)) {
      yi <- y - cab_h - (i - 1) * fila_h - fila_h / 2
      peso <- if (i == length(filas)) "bold" else "plain"
      es_total <- i == length(filas)
      celda_exigida <- identical(tx$celda, "cuota") || (es_total && tx$total_meta)
      for (j in seq_along(sexos)) {
        v <- totales[i, j]
        .hojas_ruta_hd_txt_at(if (is.na(v)) "-" else format(v), xs[[por * (j - 1L) + 2L]] + 0.010, yi, 10,
                              if (celda_exigida && is.null(ma)) tk$navy else tk$soft, if (celda_exigida && is.null(ma)) "bold" else "plain")
        if (!is.null(ma) && !is.na(v)) .mtp_conteo_celda_avance(hechas[i, j], if (exigidas) falta[i, j], xs[por * (j - 1L) + 2:(por + 2L)], yi, fila_h, es_total, tk)
      }
      fila_exigida <- tx$fila_meta && !es_total
      .hojas_ruta_hd_txt_at(format(sum((if (is.null(ma) || !exigidas) totales else falta)[i, ], na.rm = TRUE)), xs[[length(cols)]] + 0.010, yi, 10,
                            if (fila_exigida) tk$navy else tk$ink, if (fila_exigida) "bold" else peso)
    }
    grid::grid.lines(x = c(margen, margen + ancho), y = rep(y - cab_h - (length(filas) - 1) * fila_h, 2),
                     gp = grid::gpar(col = tk$navy, lwd = pulso_pdf_pesos()$columna))
    .hojas_ruta_hd_txt_at(if (!is.null(ma)) sprintf("Las logradas son las entrevistas válidas hasta el corte del %s. Marque una raya por cada entrevista efectiva nueva en la celda de su perfil.", ctx$corte)
                          else if (.mtp_conteo_es_heredada(cab$dimensiones)) "Marque una raya por entrevista efectiva en la celda de su sexo y edad. Al cerrar la jornada, anote las logradas en la casilla sombreada."
                          else "Marque una raya por entrevista efectiva en la celda de su perfil. Al cerrar la jornada, anote las logradas en la casilla sombreada.",
                          margen, yb - 0.014, 7, tk$soft)
    .hojas_ruta_hd_txt_at(if (!is.null(ma) && exigidas) "Cuando una celda llega a su número de faltantes, deje de entrevistar a personas de ese perfil. En las celdas completas no se hacen más entrevistas."
                          else tx$corte, margen, yb - 0.028, 7, tk$soft)

    yo <- yb - 0.070
    if (length(cab$area_asignada %||% list())) yo <- .mtp_conteo_centros(cab, margen, yo, ancho, tk, geo) - 0.050
    .hojas_ruta_hd_txt_at("Observaciones", margen, yo, 10.5, tk$navy, "bold")
    for (yl in utils::head(seq(yo - 0.030, 0.100, by = -0.030), 5L)) {
      grid::grid.lines(x = c(margen, margen + ancho), y = rep(yl, 2), gp = grid::gpar(col = tk$tbl_frame, lwd = 0.6))
    }
    .mtp_pie(ctx, if (is.na(ubigeo_mapa)) "Hoja de conteo por cuotas" else "Hoja de conteo por cuotas, cara 1 de 2", paginas, tk, ty, geo)
    if (!is.na(ubigeo_mapa)) {
      paginas <- paginas + 1L
      .mtpm_cara2(ctx, cab, ubigeo_mapa, mapas, paginas, tk, ty, geo)
    } else if (caras$paginas[[k]] == 2L) {
      grid::grid.newpage(); paginas <- paginas + 1L  # reverso en blanco: la hoja siguiente empieza en página impar
    }
  }
  attr(out_pdf, "paginas") <- paginas
  invisible(out_pdf)
}
