# =============================================================================
# Salidas del avance por segmento: las páginas del PDF de avance y el Excel.
#
# Las tablas llegan calculadas (`monitoreo_segmentos_para_informe()`): aquí
# sólo se decide cómo se leen. Ninguna lleva detalle por persona, y las
# categorías chicas ya vienen agrupadas.
# =============================================================================

# El nombre del corte: el que le dio el estudio o, sin él, el de la columna.
.mpseg_rotulo <- function(corte) {
  r <- .mcm_chr(corte$rotulo)
  if (nzchar(r)) r else .mcm_chr(corte$variable)
}

# "Administrativos por unidad": el rótulo va en minúscula tras "por", salvo una
# sigla ("DNI", "UGEL") o un nombre propio que el estudio escribió así.
.mpseg_titulo_corte <- function(corte) {
  r <- .mpseg_rotulo(corte)
  segunda <- substr(r, 2L, 2L)
  if (nzchar(segunda) && segunda == tolower(segunda)) r <- paste0(tolower(substr(r, 1L, 1L)), substr(r, 2L, nchar(r)))
  paste(corte$actor, "por", r)
}

# --- PDF ----------------------------------------------------------------------

# Hojas de cada corte: filas con su alto (una o dos líneas según el largo del
# nombre) repartidas hasta llenar la hoja. La última hoja de un corte cierra
# con el total.
.acav_segmentos_plan <- function(segmentos, alto_disponible, alto_fila, chars) {
  cortes <- segmentos$cortes %||% list()
  hojas <- list()
  for (corte in cortes) {
    filas <- corte$filas
    if (!is.data.frame(filas) || !nrow(filas)) next
    lineas <- vapply(filas$segmento, function(x) length(strwrap(x, width = chars)), integer(1), USE.NAMES = FALSE)
    lineas <- pmin(2L, pmax(1L, lineas))
    altos <- alto_fila * ifelse(lineas > 1L, 1.55, 1)
    # El total y su nota viajan con la última hoja: se reserva su alto. Si hay
    # que abrir más de una hoja, el reparto es parejo (como la tabla diaria):
    # llenar y dejar la última con una fila colgando se lee como un descuido.
    reserva <- alto_fila * 2.4
    n_hojas <- max(1L, ceiling((sum(altos) + reserva) / alto_disponible))
    tope <- min(alto_disponible, (sum(altos) + reserva) / n_hojas + max(altos))
    reparto <- list(); actual <- integer(0); usado <- 0
    for (i in seq_len(nrow(filas))) {
      extra <- if (i == nrow(filas)) reserva else 0
      if (length(actual) && (usado + altos[[i]] + extra > alto_disponible ||
                             (usado + altos[[i]] > tope && length(reparto) < n_hojas - 1L))) {
        reparto[[length(reparto) + 1L]] <- actual; actual <- integer(0); usado <- 0
      }
      actual <- c(actual, i); usado <- usado + altos[[i]]
    }
    if (length(actual)) reparto[[length(reparto) + 1L]] <- actual
    for (h in seq_along(reparto)) {
      hojas[[length(hojas) + 1L]] <- list(corte = corte, filas = reparto[[h]], altos = altos, lineas = lineas,
                                          parte = h, partes = length(reparto))
    }
  }
  hojas
}

# Dibuja las hojas del plan con el cromo del documento (`ctx` trae `nueva`,
# `pie`, `tx`, `caja`, `regla` y la geometría del PDF de avance).
.acav_segmentos_dibujar <- function(hojas, ctx) {
  tk <- ctx$tk; ty <- ctx$ty; m <- ctx$m; right <- ctx$right; ancho <- ctx$ancho; pesos <- ctx$pesos
  tx <- ctx$tx; caja <- ctx$caja; regla <- ctx$regla
  cols <- list(segmento = m + 0.008, marco = m + 0.560, completas = m + 0.630, parciales = m + 0.695,
               sin_respuesta = m + 0.775, barra0 = m + 0.795, barra1 = right - 0.070, pct = right - 0.008)
  for (hoja in hojas) {
    corte <- hoja$corte
    sub <- if (hoja$partes > 1L) sprintf("%s (%d de %d)", .mpseg_titulo_corte(corte), hoja$parte, hoja$partes) else .mpseg_titulo_corte(corte)
    ctx$nueva("Avance por segmento", sub)
    total <- corte$total
    hy <- ctx$hy; hh <- ctx$hh
    caja(m, hy - hh / 2, ancho, hh, tk$tbl_header)
    regla(m, right, hy + hh / 2, col = tk$tbl_frame, lwd = pesos$bloque)
    regla(m, right, hy - hh / 2, col = tk$tbl_frame, lwd = pesos$columna)
    enc <- function(label, x, just = "right") tx(toupper(label), x, hy, size = ty$eyebrow, col = tk$soft,
                                                 face = "bold", just = c(just, "center"))
    con_meta <- .mpsegm_con_meta(corte)
    enc(.mpseg_rotulo(corte), cols$segmento, "left")
    enc("Marco", cols$marco); enc("Completas", cols$completas)
    if (con_meta) {
      enc("Meta", cols$parciales); enc("Faltan", cols$sin_respuesta); enc("% de la meta", cols$barra0, "left")
    } else {
      enc("Parciales", cols$parciales); enc("Sin respuesta", cols$sin_respuesta); enc("% de completas", cols$barra0, "left")
    }
    fy <- hy - hh / 2
    filas <- corte$filas
    pinta <- function(seg, marco, completas, parciales, sin_resp, alto, lineas, cara = "plain", meta = NA_integer_, faltan = NULL, avance = NULL) {
      cy <- fy - alto / 2
      etiqueta <- if (lineas > 1L) paste(utils::head(strwrap(seg, width = ctx$chars), 2L), collapse = "\n") else seg
      # En la codificación del PDF el guion ASCII es el signo menos y se dibuja
      # largo ("DTI–DISPOSITIVOS", "2025–1"); el guion blando se dibuja como guion.
      etiqueta <- gsub("-", "\u00ad", etiqueta, fixed = TRUE)
      tx(etiqueta, cols$segmento, cy, size = ty$body - 0.6, face = cara, lineheight = 1.0)
      tx(.acav_n(marco), cols$marco, cy, face = cara, just = c("right", "center"))
      tx(.acav_n(completas), cols$completas, cy, col = tk$navy, face = "bold", just = c("right", "center"))
      if (con_meta) {
        # Sin meta (Sin dato) la fila no se mide contra nada: guion, sin barra.
        tiene <- !is.na(meta) && meta > 0L
        tx(if (tiene) .acav_n(meta) else "-", cols$parciales, cy, face = cara, just = c("right", "center"))
        faltan <- faltan %||% max(meta - completas, 0L)
        avance <- avance %||% (completas / meta)
        tx(if (tiene) .acav_n(faltan) else "-", cols$sin_respuesta, cy, face = cara, just = c("right", "center"))
        if (tiene) pulso_pdf_barra_progreso(cols$barra0, cy - 0.006, cols$barra1 - cols$barra0, 0.012,
                                            min(1, avance), tokens = tk)
        tx(if (tiene) .acav_pct(avance * meta, meta) else "-", cols$pct, cy, face = "bold", just = c("right", "center"))
        return(invisible(NULL))
      }
      tx(.acav_n(parciales), cols$parciales, cy, face = cara, just = c("right", "center"))
      tx(.acav_n(sin_resp), cols$sin_respuesta, cy, face = cara, just = c("right", "center"))
      pulso_pdf_barra_progreso(cols$barra0, cy - 0.006, cols$barra1 - cols$barra0, 0.012,
                               if (marco > 0) completas / marco else 0, tokens = tk)
      tx(.acav_pct(completas, marco), cols$pct, cy, face = "bold", just = c("right", "center"))
    }
    for (i in hoja$filas) {
      alto <- hoja$altos[[i]]
      if (i %% 2L == 0L) caja(m, fy - alto, ancho, alto, tk$tbl_zebra)
      pinta(filas$segmento[[i]], filas$marco[[i]], filas$completas[[i]], filas$parciales[[i]],
            filas$sin_respuesta[[i]], alto, hoja$lineas[[i]], meta = if (con_meta) filas$meta[[i]] else NA_integer_)
      fy <- fy - alto
      regla(m, right, fy, col = tk$rule, lwd = pesos$fila)
    }
    if (hoja$parte == hoja$partes) {
      alto <- ctx$alto_fila
      caja(m, fy - alto, ancho, alto, tk$tbl_zebra)
      regla(m, right, fy, col = tk$tbl_frame, lwd = pesos$columna)
      pinta("Total", total$marco, total$completas, total$parciales, total$sin_respuesta, alto, 1L, cara = "bold",
            meta = if (con_meta) total$meta else NA_integer_,
            faltan = if (con_meta) total$faltan else NULL, avance = if (con_meta) total$pct_meta else NULL)
      fy <- fy - alto
      regla(m, right, fy, col = tk$tbl_frame, lwd = pesos$bloque)
    }
    ctx$pie()
  }
  invisible(NULL)
}

# --- Excel ---------------------------------------------------------------------

# Nombres de hoja de hasta 31 caracteres, sin los vetados por Excel y sin
# repetir. Se acorta por palabras enteras: "Docentes Campus por Departament"
# se lee como un error; "Docentes Campus, Departamento" no. El nombre completo
# va en el título de la hoja.
.mpseg_nombre_corto <- function(actor, variable) {
  limpio <- function(x) trimws(gsub("\\s+", " ", gsub("[]\\[:*?/\\\\]", " ", x, perl = TRUE)))
  sin_nexos <- function(x) paste(setdiff(strsplit(x, " ", fixed = TRUE)[[1]], c("de", "del", "la", "las", "los", "el", "y")), collapse = " ")
  actor <- limpio(actor); variable <- limpio(variable)
  for (nombre in c(paste(actor, "por", variable), paste0(actor, ", ", variable),
                   paste0(sin_nexos(actor), ", ", sin_nexos(variable)))) {
    if (nchar(nombre) <= 31L) return(nombre)
  }
  palabras <- strsplit(paste0(sin_nexos(actor), ", ", sin_nexos(variable)), " ", fixed = TRUE)[[1]]
  nombre <- ""
  for (p in palabras) {
    siguiente <- if (nzchar(nombre)) paste(nombre, p) else p
    if (nchar(siguiente) > 31L) break
    nombre <- siguiente
  }
  nombre <- sub(",$", "", nombre)
  if (!nzchar(nombre)) nombre <- substr(actor, 1L, 31L)
  nombre
}

.mpseg_nombres_hoja <- function(cortes, reservados = character(0)) {
  usados <- tolower(reservados)
  vapply(cortes, function(q) {
    titulo <- .mpseg_titulo_corte(q)
    base <- if (nchar(titulo) <= 31L && !grepl("[]\\[:*?/\\\\]", titulo, perl = TRUE)) titulo else .mpseg_nombre_corto(q$actor, .mpseg_rotulo(q))
    nombre <- base; k <- 2L
    while (tolower(nombre) %in% usados) {
      sufijo <- paste0(" ", k)
      nombre <- paste0(trimws(substr(base, 1L, 31L - nchar(sufijo))), sufijo); k <- k + 1L
    }
    usados <<- c(usados, tolower(nombre))
    nombre
  }, character(1), USE.NAMES = FALSE)
}

.mpseg_tabla_excel <- function(filas, rotulo_segmento) {
  out <- data.frame(
    Segmento = as.character(filas$segmento),
    Marco = as.integer(filas$marco),
    Completas = as.integer(filas$completas),
    Parciales = as.integer(filas$parciales),
    `Sin respuesta` = as.integer(filas$sin_respuesta),
    `% de completas` = as.numeric(filas$pct_completas),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  # Un corte con cuota se lee contra la meta (monitoreo_acreditacion_segmentos_metas.R).
  if ("meta" %in% names(filas)) {
    out <- data.frame(
      Segmento = out$Segmento, Marco = out$Marco, Completas = out$Completas,
      Meta = ifelse(filas$meta > 0L, as.integer(filas$meta), NA_integer_),
      Faltan = as.integer(filas$faltan),
      `% de la meta` = as.numeric(filas$pct_meta),
      check.names = FALSE, stringsAsFactors = FALSE
    )
  }
  names(out)[[1]] <- rotulo_segmento
  out
}

.mpseg_corte_texto <- function(corte) {
  parsed <- .monitoreo_parse_time_vec(.mcm_chr(corte))
  if (!length(parsed) || is.na(parsed[[1]])) return("")
  fecha <- as.Date(format(parsed[[1]], "%Y-%m-%d", tz = "America/Lima"))
  paste0("Corte al ", .acav_fecha_larga(fecha), ", ", format(parsed[[1]], "%H:%M", tz = "America/Lima"), " (hora de Lima)")
}

#' Excel del avance por segmento: avance por público, una hoja por corte y una
#' hoja larga con todos los cortes. Cada tabla es una tabla de Excel con filtro.
#' @keywords internal
monitoreo_segmentos_xlsx <- function(informe, path, corte = "", hoja_larga = FALSE, metas = list()) {
  wb <- openxlsx::createWorkbook()
  titulo <- openxlsx::createStyle(fontSize = 13, textDecoration = "bold")
  pct <- openxlsx::createStyle(numFmt = "0.0%")
  entero <- openxlsx::createStyle(numFmt = "0")
  total_st <- openxlsx::createStyle(textDecoration = "bold", border = "top")
  corte_txt <- .mpseg_corte_texto(corte)
  hoja_tabla <- function(nombre, encabezado, df, total = NULL, ancho_primera = 34) {
    openxlsx::addWorksheet(wb, nombre)
    openxlsx::writeData(wb, nombre, encabezado, startRow = 1, startCol = 1)
    openxlsx::addStyle(wb, nombre, titulo, rows = 1, cols = 1)
    if (nzchar(corte_txt)) {
      openxlsx::writeData(wb, nombre, corte_txt, startRow = 2, startCol = 1)
    }
    openxlsx::writeDataTable(wb, nombre, df, startRow = 4, startCol = 1, tableStyle = "TableStyleLight1",
                             withFilter = TRUE, tableName = paste0("t_", gsub("[^A-Za-z0-9]", "_", nombre)))
    filas <- seq_len(nrow(df)) + 4L
    num_cols <- which(vapply(df, is.numeric, logical(1)))
    pct_col <- which(names(df) %in% c("% de completas", "% de la meta"))
    if (length(filas)) {
      openxlsx::addStyle(wb, nombre, entero, rows = filas, cols = setdiff(num_cols, pct_col), gridExpand = TRUE)
      openxlsx::addStyle(wb, nombre, pct, rows = filas, cols = pct_col, gridExpand = TRUE)
    }
    ultima <- 4L + nrow(df)
    if (!is.null(total)) {
      openxlsx::writeData(wb, nombre, total, startRow = ultima + 1L, startCol = 1, colNames = FALSE)
      openxlsx::addStyle(wb, nombre, total_st, rows = ultima + 1L, cols = seq_len(ncol(df)), gridExpand = TRUE)
      openxlsx::addStyle(wb, nombre, openxlsx::createStyle(numFmt = "0.0%", textDecoration = "bold", border = "top"),
                         rows = ultima + 1L, cols = pct_col)
      ultima <- ultima + 1L
    }
    openxlsx::setColWidths(wb, nombre, cols = 1, widths = ancho_primera)
    openxlsx::setColWidths(wb, nombre, cols = seq_len(ncol(df))[-1], widths = 14)
    openxlsx::freezePane(wb, nombre, firstActiveRow = 5)
  }

  # El resumen lleva sólo los públicos que tienen corte en el informe: un
  # público sin hoja propia no se pidió y no se reporta.
  actores_con_corte <- unique(vapply(informe$cortes %||% list(), function(q) .mcm_chr(q$actor), character(1)))
  publicos <- Filter(function(p) p$actor %in% actores_con_corte, informe$publicos %||% list())
  pub_df <- data.frame(
    Público = vapply(publicos, function(p) p$actor, character(1)),
    Marco = vapply(publicos, function(p) as.integer(p$marco), integer(1)),
    Completas = vapply(publicos, function(p) as.integer(p$completas), integer(1)),
    Parciales = vapply(publicos, function(p) as.integer(p$parciales), integer(1)),
    `Sin respuesta` = vapply(publicos, function(p) as.integer(p$sin_respuesta), integer(1)),
    `% de completas` = vapply(publicos, function(p) as.numeric(p$pct_completas %||% NA_real_), numeric(1)),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  tot_pub <- data.frame(a = "Total", b = sum(pub_df$Marco), c = sum(pub_df$Completas), d = sum(pub_df$Parciales),
                        e = sum(pub_df$`Sin respuesta`), f = if (sum(pub_df$Marco)) sum(pub_df$Completas) / sum(pub_df$Marco) else NA_real_)
  hoja_tabla("Avance por público", "Avance por público", pub_df, total = tot_pub)

  cortes <- informe$cortes %||% list()
  nombres <- .mpseg_nombres_hoja(cortes, reservados = c("Avance por público", "Todos los cortes", "Metas por cuota"))
  largas <- list()
  for (k in seq_along(cortes)) {
    q <- cortes[[k]]
    df <- .mpseg_tabla_excel(q$filas, .mpseg_rotulo(q))
    t <- q$total
    tot <- if (.mpsegm_con_meta(q)) {
      data.frame(a = "Total", b = t$marco, c = t$completas, d = t$meta, e = t$faltan, f = t$pct_meta)
    } else {
      data.frame(a = "Total", b = t$marco, c = t$completas, d = t$parciales, e = t$sin_respuesta, f = t$pct_completas)
    }
    hoja_tabla(nombres[[k]], .mpseg_titulo_corte(q), df, total = tot, ancho_primera = 48)
    larga <- .mpseg_tabla_excel(q$filas[, setdiff(names(q$filas), c("meta", "faltan", "pct_meta")), drop = FALSE], "Segmento")
    largas[[k]] <- cbind(data.frame(Público = q$actor, Corte = .mpseg_rotulo(q), check.names = FALSE, stringsAsFactors = FALSE), larga)
  }
  # La hoja larga con todos los cortes es opcional: el Excel del estudio lleva
  # el resumen y una hoja por corte.
  if (isTRUE(hoja_larga)) {
    todos <- if (length(largas)) do.call(rbind, largas) else data.frame()
    hoja_tabla("Todos los cortes", "Todos los cortes", todos, ancho_primera = 30)
    openxlsx::setColWidths(wb, "Todos los cortes", cols = 2:3, widths = c(26, 48))
  }
  .mpsegm_hoja_metas(wb, metas, corte_txt)
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  invisible(path)
}
