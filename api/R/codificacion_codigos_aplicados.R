# Codificación › los códigos cambiaron después de aplicarlos.
#
# La base codificada, las tablas y los gráficos usan los códigos que había al aplicar. Si después se cambia un
# rango, una etiqueta o el código de una respuesta, esos resultados quedan atrás. Aquí se guarda la codificación con
# que se aplicó (`codigos_aplicados`, dentro del estado de la base) y se compara con la vigente, pregunta por pregunta.
# La app lo dice y no vuelve a aplicar sola, porque hacerlo cambia las cifras.

# Lo que decide el resultado de aplicar.
.CODIF_CLAVES_APLICADAS <- c("familias_draft", "marcadas", "grupos_recod", "respuestas_recod", "textos_en_otro",
                             "varios_codigos", "agrupaciones", "decisiones_no_categorizar")

.codif_codigos_de <- function(entry) {
  entry <- entry %||% list()
  entry[intersect(.CODIF_CLAVES_APLICADAS, names(entry))]
}

# Deja constancia de los códigos con que se generó la base codificada.
codificacion_fijar_codigos_aplicados <- function(sid, base, codigos = NULL, en = .limpieza_now_utc()) {
  if (is.null(codigos)) codigos <- .codif_codigos_de((session_get(sid)$codif_por_base %||% list())[[base]])
  codif_set(sid, "codigos_aplicados", list(en = en, codigos = codigos), source = base)
}

# Una base aplicada con una versión anterior no guardó sus códigos. Al primer cambio se guardan los que tenía.
.codif_conservar_aplicados <- function(entry, key, value) {
  if (key %in% .CODIF_CLAVES_APLICADAS && isTRUE(entry$aplicado) && is.null(entry$codigos_aplicados) &&
      !identical(entry[[key]], value)) {
    entry$codigos_aplicados <- list(en = NULL, codigos = .codif_codigos_de(entry))
  }
  entry
}

# Un rótulo nuevo se escribe en la base codificada sin volver a aplicar (codificacion_rotulos_adaptados.R): los
# códigos aplicados toman ese rótulo y el cambio no queda como pendiente.
.codif_aplicados_con_rotulos <- function(sid, base, parent, propagados) {
  aplicados <- codif_get(sid, "codigos_aplicados", source = base)
  grupos <- ((aplicados %||% list())$codigos$grupos_recod %||% list())[[parent]]
  if (!length(propagados) || !length(grupos)) return(invisible(FALSE))
  nuevos <- stats::setNames(vapply(propagados, function(p) p$despues, ""), vapply(propagados, function(p) p$codigo, ""))
  aplicados$codigos$grupos_recod[[parent]] <- lapply(grupos, function(g) {
    codigo <- trimws(as.character(g$codigo %||% "")[1])
    if (codigo %in% names(nuevos)) g$etiqueta <- nuevos[[codigo]]
    g
  })
  codif_set(sid, "codigos_aplicados", aplicados, source = base)
}

# Cuántas respuestas recibe cada grupo de una pregunta: por rango en una numérica, por texto en las demás.
# Sin una columna donde contar devuelve un vector vacío.
.codif_conteo_de_grupos <- function(fila, grupos, data_df) {
  tipo <- as.character(fila$tipo %||% "")
  parent <- as.character(fila$parent %||% "")
  if (identical(tipo, "integer")) {
    if (!parent %in% names(data_df)) return(integer(0))
    vals <- suppressWarnings(as.numeric(data_df[[parent]]))
    vals <- vals[is.finite(vals)]
    return(vapply(grupos, function(g) sum(.codif_en_regla(vals, g$regla)), integer(1)))
  }
  textos <- .codif_textos_de_fila(fila, data_df)
  if (is.null(textos)) return(integer(0))
  vapply(grupos, function(g) sum(textos %in% .codif_respuestas_de_grupo(g)), integer(1))
}

.codif_en_regla <- function(vals, regla) {
  tipo <- as.character((regla %||% list())$tipo %||% "")
  lo <- .as_num_scalar(if (identical(tipo, "between")) regla$min else regla$value %||% regla$min)
  hi <- .as_num_scalar(if (identical(tipo, "between")) regla$max else regla$value %||% regla$max)
  switch(tipo,
    between = if (is.finite(lo) && is.finite(hi)) vals >= lo & vals <= hi else rep(FALSE, length(vals)),
    gte = if (is.finite(lo)) vals >= lo else rep(FALSE, length(vals)),
    lte = if (is.finite(hi)) vals <= hi else rep(FALSE, length(vals)),
    rep(FALSE, length(vals))
  )
}

.codif_respuestas_de_grupo <- function(g) {
  if (!length(g$respuestas)) return(character(0))
  out <- vapply(g$respuestas, function(t) .normalize_text(as.character(t))[1], character(1), USE.NAMES = FALSE)
  out[!is.na(out) & nzchar(out)]
}

# Las respuestas de texto que se codifican en la pregunta, ya normalizadas. NULL si no hay columna.
.codif_textos_de_fila <- function(fila, data_df) {
  tipo <- as.character(fila$tipo %||% "")
  modo <- as.character(fila$modo_so %||% "")
  texto <- as.character(fila$text_col %||% "")
  col <- if (identical(tipo, "text") && !nzchar(texto)) as.character(fila$parent %||% "")
         else if (tipo %in% c("text", "select_multiple") || (identical(tipo, "select_one") && modo %in% c("padre", "hijo"))) texto
         else ""
  if (!nzchar(col) || !col %in% names(data_df)) return(NULL)
  .normalize_text(as.character(data_df[[col]]))
}

# Respuestas que ningún grupo recoge.
.codif_sin_grupo <- function(fila, grupos, data_df) {
  if (identical(as.character(fila$tipo %||% ""), "integer")) {
    if (!fila$parent %in% names(data_df)) return(0L)
    vals <- suppressWarnings(as.numeric(data_df[[fila$parent]]))
    vals <- vals[is.finite(vals)]
    dentro <- Reduce(`|`, lapply(grupos, function(g) .codif_en_regla(vals, g$regla)), rep(FALSE, length(vals)))
    return(as.integer(sum(!dentro)))
  }
  textos <- .codif_textos_de_fila(fila, data_df)
  if (is.null(textos)) return(0L)
  textos <- textos[!is.na(textos) & nzchar(textos)]
  as.integer(sum(!textos %in% unlist(lapply(grupos, .codif_respuestas_de_grupo))))
}

# Fila del cuestionario a la que pertenecen los grupos guardados bajo `clave`.
.codif_fila_de_clave <- function(codigos, clave) {
  filas <- (codigos$familias_draft %||% list())$rows %||% list()
  for (campo in c("parent", "parent_col", "text_col")) {
    for (f in filas) if (identical(as.character(f[[campo]] %||% ""), clave)) return(f)
  }
  list(parent = clave)
}

# Lo que define el resultado de una pregunta, sin identificadores ni opciones de origen que nadie usa.
.codif_firma_de_pregunta <- function(codigos, clave) {
  grupos <- (codigos$grupos_recod %||% list())[[clave]] %||% list()
  usados <- Filter(function(g) !identical(as.character(g$origen %||% ""), "existente") || length(g$respuestas), grupos)
  if (!length(usados)) return(NULL)
  fila <- .codif_fila_de_clave(codigos, clave)
  txt <- function(x) trimws(as.character(unlist(x %||% "")))
  list(
    grupos = lapply(usados, function(g) list(
      codigo = txt(g$codigo), etiqueta = txt(g$etiqueta),
      respuestas = if (length(g$regla)) character(0) else sort(unique(.codif_respuestas_de_grupo(g))),
      regla = if (length(g$regla)) vapply(c("tipo", "min", "max", "value"), function(k) paste(txt(g$regla[[k]]), collapse = ""), "") else NULL
    )),
    modo = paste(txt(fila$modo_so), collapse = ""), texto = paste(txt(fila$text_col), collapse = ""),
    marcada = isTRUE(fila$use) || nzchar(paste(txt(fila$text_col), collapse = "")) || isTRUE(codigos$marcadas[[clave]]),
    en_otro = sort(txt((codigos$textos_en_otro %||% list())[[clave]])),
    varios = isTRUE((codigos$varios_codigos %||% list())[[clave]])
  )
}

# Claves de las preguntas y de las agrupaciones que ya no son las de la base codificada.
.codif_claves_cambiadas <- function(entry) {
  aplicados <- (entry$codigos_aplicados %||% list())$codigos
  if (!isTRUE(entry$aplicado) || is.null(aplicados)) return(list(preguntas = character(0), agrupaciones = character(0)))
  vigentes <- .codif_codigos_de(entry)
  claves <- union(names(aplicados$grupos_recod), names(vigentes$grupos_recod))
  distinta <- vapply(claves, function(k) {
    !identical(.codif_firma_de_pregunta(aplicados, k), .codif_firma_de_pregunta(vigentes, k))
  }, logical(1))
  grupos <- union(names(aplicados$agrupaciones), names(vigentes$agrupaciones))
  otra <- vapply(grupos, function(k) !identical(aplicados$agrupaciones[[k]], vigentes$agrupaciones[[k]]), logical(1))
  list(preguntas = as.character(claves[distinta]), agrupaciones = as.character(grupos[otra]))
}

# Cuántas preguntas cambiaron después de aplicar. No lee la base: lo usa el estado por fase.
.codif_n_cambiadas <- function(entry) {
  claves <- .codif_claves_cambiadas(entry)
  length(unique(unlist(claves)))
}

.codif_texto_cambiadas <- function(n) {
  if (n == 1L) "1 pregunta cambió después de aplicar." else sprintf("%d preguntas cambiaron después de aplicar.", n)
}

#' Preguntas cuyos códigos cambiaron, con lo que tiene la base y lo que hay en Codificar
#' @keywords internal
codificacion_cambios_de_codigos <- function(sid, base = NULL) {
  base <- base %||% codif_source_active(sid)
  entry <- (session_get(sid)$codif_por_base %||% list())[[base]] %||% list()
  claves <- .codif_claves_cambiadas(entry)
  aplicados <- (entry$codigos_aplicados %||% list())$codigos
  vigentes <- .codif_codigos_de(entry)
  data_df <- if (length(claves$preguntas)) codif_data_cached(sid, base) else data.frame()
  preguntas <- lapply(claves$preguntas, function(k) {
    fila <- .codif_fila_de_clave(vigentes, k)
    lado <- function(codigos) {
      grupos <- (codigos$grupos_recod %||% list())[[k]] %||% list()
      n <- .codif_conteo_de_grupos(.codif_fila_de_clave(codigos, k), grupos, data_df)
      codigo <- vapply(grupos, function(g) as.character(g$codigo %||% "")[1], character(1))
      list(codigo = codigo, etiqueta = vapply(grupos, function(g) as.character(g$etiqueta %||% "")[1], character(1)),
           n = if (length(n)) n else rep(NA_integer_, length(grupos)),
           sin = .codif_sin_grupo(.codif_fila_de_clave(codigos, k), grupos, data_df))
    }
    antes <- lado(aplicados)
    ahora <- lado(vigentes)
    codigos <- unique(c(ahora$codigo, antes$codigo))
    codigos <- codigos[nzchar(codigos)]
    de <- function(l, campo, cod, vacio) {
      i <- match(cod, l$codigo)
      if (is.na(i)) vacio else l[[campo]][[i]]
    }
    list(
      parent = as.character(fila$parent %||% k),
      parent_label = as.character(fila$parent_label %||% k),
      numerica = identical(as.character(fila$tipo %||% ""), "integer"),
      codigos = lapply(codigos, function(cod) list(
        codigo = cod,
        etiqueta = de(ahora, "etiqueta", cod, de(antes, "etiqueta", cod, "")),
        etiqueta_en_la_base = de(antes, "etiqueta", cod, ""),
        en_la_base = as.integer(de(antes, "n", cod, 0L)),
        en_codificar = as.integer(de(ahora, "n", cod, 0L))
      )),
      # Una pregunta que no se había codificado no tiene respuestas "sin código" en la base: no existía su columna.
      sin_codigo_en_la_base = if (length(antes$codigo)) antes$sin else NA_integer_,
      sin_codigo_en_codificar = if (length(ahora$codigo)) ahora$sin else NA_integer_
    )
  })
  agrupaciones <- lapply(setdiff(claves$agrupaciones, claves$preguntas), function(k) list(
    parent = k, parent_label = as.character(.codif_fila_de_clave(vigentes, k)$parent_label %||% k), numerica = FALSE,
    codigos = list(), sin_codigo_en_la_base = NA_integer_, sin_codigo_en_codificar = NA_integer_
  ))
  s <- session_get(sid)
  archivo <- .proc_archivo(s, (((s$estudio %||% list())$bases %||% list())[[base]] %||% list())$data_file_id) %||% list()
  # Aplicada con una versión anterior no guardó la hora: vale la del archivo de la base codificada.
  en <- (entry$codigos_aplicados %||% list())$en %||% if (identical(archivo$kind, "data_adaptada")) archivo$uploaded_at
  list(aplicados_en = en, preguntas = c(preguntas, agrupaciones))
}

#' Devuelve a Codificar los códigos con que se generó la base codificada
#' @keywords internal
codificacion_restaurar_aplicados <- function(sid, base = NULL) {
  base <- base %||% codif_source_active(sid)
  s <- session_get(sid)
  entry <- (s$codif_por_base %||% list())[[base]] %||% list()
  aplicados <- (entry$codigos_aplicados %||% list())$codigos
  if (!isTRUE(entry$aplicado) || is.null(aplicados)) {
    stop_api(409, "E_CODIF_SIN_APLICADOS", "Esta base no tiene una codificación aplicada que restaurar.")
  }
  n <- .codif_n_cambiadas(entry)
  entry[.CODIF_CLAVES_APLICADAS] <- NULL
  s$codif_por_base[[base]] <- c(entry, aplicados)
  .session_env[[sid]] <- .mark_project_dirty(s)
  list(ok = TRUE, base = base, preguntas = n)
}
