# Pregunta de orden con tabla de lugares.
#
# El `rank` nativo filtrado a lo marcado no deja arrastrar en Kobo web (Enketo);
# marcar y luego ubicar cada opción marcada en una tabla de lugares sí funciona.
# El editor guarda la pregunta COMPACTA (una fila `select_multiple` con columnas
# `pulso_orden*`) y este motor la EXPANDE a las filas exactas del contrato
# (docs/qa/checklist-orden-tabla-lugares-2026-11-24.md, sección "Filas que
# genera"). También reconoce un bloque ya expandido, venga del editor o de un
# XLSForm hecho fuera, y lo contrae cuando regenerarlo da las mismas filas.
#
# Todo opera sobre data.frames con columnas character (NA pasa a ""). Las
# columnas `pulso_orden*` nunca salen en el survey expandido.

.OT_PUESTOS <- c("1ra", "2da", "3ra", "4ta", "5ta", "6ta", "7ma", "8va", "9na", "10ma")
.OT_MAXIMO <- 10L
# Textos que ve el encuestado (y la ayuda del papel), escritos por el analista (decisión de Gonzalo, 2026-12-03):
# el motor no redacta ninguno. Un formulario sin ninguna de estas columnas es anterior a esa decisión y sus
# rankings se leen con los textos de su trato (`.OT_TEXTOS`).
.OT_COLUMNAS_TEXTO <- c(
  "pulso_orden_msg_max", "pulso_orden_msg_sola", "pulso_orden_msg_repetido", "pulso_orden_pie",
  "pulso_orden_ayuda_papel"
)
.OT_COLUMNAS_ORDEN <- c(
  "pulso_orden", "pulso_orden_max", "pulso_orden_otro", "pulso_orden_otro_texto",
  "pulso_orden_sola", "pulso_orden_texto", "pulso_orden_trato", .OT_COLUMNAS_TEXTO
)
# Columnas que deciden si un bloque regenerado es el mismo que el leído.
.OT_COLUMNAS_LOGICAS <- c("type", "name", "relevant", "constraint", "choice_filter",
                          "calculation", "appearance", "required")
# Textos de los rankings anteriores al 2026-12-03, según `pulso_orden_trato`. Solo sirven para leer esos
# formularios (sin columnas de texto) y para reconocer y separar los mensajes de un bloque importado.
.OT_TEXTOS <- list(
  tu = list(
    otro_texto = "Escribe cuál:",
    instruccion = "Por favor, ordena las opciones que marcaste:",
    hasta = "Solo puedes marcar hasta %d %s.",
    sola = "Si marcas \"%s\", no marques ninguna otra.",
    repetido = "Ese lugar ya lo tiene otra opción. Elige uno distinto para cada una.",
    pie = "Usa cada lugar una sola vez.",
    ayuda_papel = "Solo si marcaste más de una opción."
  ),
  usted = list(
    otro_texto = "Escriba cuál:",
    instruccion = "Por favor, ordene las opciones que marcó:",
    hasta = "Solo puede marcar hasta %d %s.",
    sola = "Si marca \"%s\", no marque ninguna otra.",
    repetido = "Ese lugar ya lo tiene otra opción. Elija uno distinto para cada una.",
    pie = "Use cada lugar una sola vez.",
    ayuda_papel = "Solo si marcó más de una opción."
  )
)

# ---- Utilidades de data.frame ----------------------------------------------

.ot_df <- function(df) {
  if (is.null(df)) return(data.frame(stringsAsFactors = FALSE))
  out <- as.data.frame(df, stringsAsFactors = FALSE, check.names = FALSE)
  for (j in seq_len(ncol(out))) {
    x <- as.character(out[[j]])
    x[is.na(x)] <- ""
    out[[j]] <- x
  }
  out
}

.ot_columna <- function(df, col) {
  if (col %in% names(df)) as.character(df[[col]]) else rep("", nrow(df))
}

.ot_asegurar <- function(df, cols) {
  for (col in setdiff(cols, names(df))) df[[col]] <- rep("", nrow(df))
  df
}

# Columnas de un tipo de texto traducible: `label` y `label::<idioma>`.
.ot_cols_idioma <- function(nms, kind) {
  nms <- as.character(nms %||% character(0))
  nms[grepl(sprintf("^%s(::.*)?$", kind), nms, ignore.case = TRUE)]
}

.ot_sufijo <- function(col, kind) sub(sprintf("^%s", kind), "", col, ignore.case = TRUE)

# La columna de choices que corresponde a una columna de survey del mismo idioma.
.ot_col_par <- function(col, kind_origen, cols_destino, kind_destino = "label") {
  if (!length(cols_destino)) return(NA_character_)
  buscada <- paste0(kind_destino, .ot_sufijo(col, kind_origen))
  hit <- cols_destino[tolower(cols_destino) == tolower(buscada)]
  if (length(hit)) return(hit[[1]])
  plana <- cols_destino[tolower(cols_destino) == kind_destino]
  if (length(plana)) return(plana[[1]])
  cols_destino[[1]]
}

.ot_col_principal <- function(cols) {
  plana <- cols[tolower(cols) == "label"]
  if (length(plana)) plana[[1]] else if (length(cols)) cols[[1]] else NA_character_
}

.ot_tipo_partes <- function(type) {
  t <- trimws(as.character(type %||% ""))
  t <- sub("^(begin|end)\\s+(group|repeat)", "\\1_\\2", t, ignore.case = TRUE)
  partes <- strsplit(t, "\\s+")[[1]]
  list(base = tolower(partes[1] %||% ""), lista = partes[2] %||% "")
}

# Literal XPath: comillas simples salvo que el texto las lleve.
.ot_literal <- function(x) {
  if (!grepl("'", x, fixed = TRUE)) return(sprintf("'%s'", x))
  if (!grepl("\"", x, fixed = TRUE)) return(sprintf("\"%s\"", x))
  trozos <- strsplit(x, "'", fixed = TRUE)[[1]]
  sprintf("concat(%s)", paste(sprintf("'%s'", trozos), collapse = ", \"'\", "))
}

# Rótulo de una opción sin el paréntesis final: "Otro (especificar)" pasa a "Otro".
.ot_sin_parentesis <- function(x) trimws(sub("\\s*\\([^()]*\\)\\s*$", "", x))

.ot_fallar <- function(mensaje, nombre = "", fila = NA_integer_, motivo = "") {
  stop_api(400, "E_XLSFORM_SURVEY_INVALIDO", mensaje,
           details = list(pregunta = nombre, fila = if (is.na(fila)) NULL else as.integer(fila - 1L),
                          motivo = if (nzchar(motivo)) motivo else NULL))
}

.ot_quitar_columnas_orden <- function(df) {
  drop <- names(df) %in% .OT_COLUMNAS_ORDEN
  if (!any(drop)) return(df)
  df[, !drop, drop = FALSE]
}

# ---- Especificación de una fila compacta -----------------------------------

.ot_filas_compactas <- function(survey) {
  which(tolower(trimws(.ot_columna(survey, "pulso_orden"))) == "tabla")
}

.ot_trato <- function(valor, nombre, fila) {
  v <- tolower(trimws(valor))
  if (!nzchar(v) || v %in% c("tu", "tú")) return("tu")
  if (v == "usted") return("usted")
  .ot_fallar(sprintf("El trato de la pregunta \"%s\" debe ser \"tu\" o \"usted\"; dice \"%s\".", nombre, valor),
             nombre, fila)
}

.ot_spec <- function(survey, i, choices, ch_label_cols, legado = FALSE) {
  x <- survey$name[i]
  tipo <- .ot_tipo_partes(survey$type[i])
  if (!identical(tipo$base, "select_multiple") || !nzchar(tipo$lista)) {
    .ot_fallar(sprintf("La pregunta \"%s\" se ordena con tabla de lugares y debe ser de selección múltiple con su lista de opciones.", x),
               x, i)
  }
  lista <- tipo$lista
  opciones <- choices[choices$list_name == lista, , drop = FALSE]
  if (!nrow(opciones)) {
    .ot_fallar(sprintf("La lista \"%s\" de la pregunta \"%s\" no tiene opciones en la hoja choices.", lista, x), x, i,
               motivo = "sin_opciones")
  }
  codigos <- trimws(opciones$name)
  malos <- codigos[!grepl("^[A-Za-z0-9_.-]+$", codigos)]
  otro <- trimws(survey$pulso_orden_otro[i])
  sola <- trimws(survey$pulso_orden_sola[i])
  for (par in list(c("Otro", otro), c("la que se marca sola", sola))) {
    if (nzchar(par[2]) && !par[2] %in% codigos) {
      .ot_fallar(sprintf("La opción \"%s\" que la pregunta \"%s\" declara como %s no está en la lista \"%s\".",
                         par[2], x, par[1], lista), x, i)
    }
  }
  if (nzchar(otro) && identical(otro, sola)) {
    .ot_fallar(sprintf("En la pregunta \"%s\", la opción \"%s\" no puede ser a la vez la que pide texto y la que se marca sola.",
                       x, otro), x, i)
  }
  ordenables <- codigos[codigos != sola]
  malos <- intersect(malos, ordenables)
  if (length(malos)) {
    .ot_fallar(sprintf("Los códigos de la lista \"%s\" nombran variables de la pregunta \"%s\" y solo pueden llevar letras sin tilde, números, guion o guion bajo: revisa %s.",
                       lista, x, paste(sprintf("\"%s\"", malos), collapse = ", ")), x, i)
  }
  if (!length(ordenables)) {
    .ot_fallar(sprintf("La pregunta \"%s\" no tiene opciones que ordenar.", x), x, i)
  }
  max_txt <- trimws(survey$pulso_orden_max[i])
  if (nzchar(max_txt)) {
    if (!grepl("^[0-9]+$", max_txt) || as.integer(max_txt) < 1L || as.integer(max_txt) > .OT_MAXIMO) {
      .ot_fallar(sprintf("El máximo de la pregunta \"%s\" debe ser un número entero de 1 a %d; dice \"%s\".",
                         x, .OT_MAXIMO, max_txt), x, i)
    }
    n_max <- as.integer(max_txt)
    if (n_max > length(ordenables)) {
      .ot_fallar(sprintf("El máximo de la pregunta \"%s\" (%d) es mayor que el número de opciones que se ordenan (%d).",
                         x, n_max, length(ordenables)), x, i)
    }
  } else {
    n_max <- length(ordenables)
    if (n_max > .OT_MAXIMO) {
      .ot_fallar(sprintf("La pregunta \"%s\" tiene %d opciones que ordenar; la tabla de lugares llega a %d. Fija un máximo de %d o menos.",
                         x, n_max, .OT_MAXIMO, .OT_MAXIMO), x, i)
    }
  }
  trato <- .ot_trato(survey$pulso_orden_trato[i], x, i)
  rotulos <- lapply(stats::setNames(ch_label_cols, ch_label_cols), function(col) {
    stats::setNames(as.character(opciones[[col]]), codigos)
  })
  celda <- function(col) trimws(.ot_columna(survey, col)[i])
  textos <- list(
    instruccion = celda("pulso_orden_texto"), otro_texto = celda("pulso_orden_otro_texto"),
    msg_max = celda("pulso_orden_msg_max"), msg_sola = celda("pulso_orden_msg_sola"),
    repetido = celda("pulso_orden_msg_repetido"), pie = celda("pulso_orden_pie"),
    ayuda_papel = celda("pulso_orden_ayuda_papel")
  )
  if (legado) {
    # Formulario anterior a los textos del analista: los de su trato, como se exportaba antes.
    viejos <- .OT_TEXTOS[[trato]]
    for (k in c("instruccion", "otro_texto", "repetido", "pie", "ayuda_papel")) {
      if (!nzchar(textos[[k]])) textos[[k]] <- viejos[[k]]
    }
  }
  list(
    nombre = x, fila = i, lista = lista, codigos = codigos, ordenables = ordenables,
    otro = otro, sola = sola, n = n_max, trato = trato, legado = isTRUE(legado),
    instruccion = textos$instruccion, otro_texto = textos$otro_texto, textos = textos,
    rotulos = rotulos
  )
}

# ---- Lista de lugares --------------------------------------------------------

.ot_rotulos_lugares <- function(n) sprintf("%d.º", seq_len(n))

.ot_lista_igual <- function(choices, lista, n, ch_label_cols) {
  filas <- choices[choices$list_name == lista, , drop = FALSE]
  if (!identical(trimws(filas$name), as.character(seq_len(n)))) return(FALSE)
  all(vapply(ch_label_cols, function(col) identical(trimws(filas[[col]]), .ot_rotulos_lugares(n)), logical(1)))
}

# Devuelve list(nombre, choices) con la lista de lugares lista para usar.
.ot_lista_lugares <- function(choices, n, ch_label_cols) {
  for (nombre in c(sprintf("lugares%d", n), sprintf("pulso_lugares%d", n))) {
    existe <- any(choices$list_name == nombre)
    if (existe && .ot_lista_igual(choices, nombre, n, ch_label_cols)) return(list(nombre = nombre, choices = choices))
    if (!existe) {
      nuevas <- as.data.frame(stats::setNames(lapply(names(choices), function(col) rep("", n)), names(choices)),
                              stringsAsFactors = FALSE, check.names = FALSE)
      nuevas$list_name <- nombre
      nuevas$name <- as.character(seq_len(n))
      for (col in ch_label_cols) nuevas[[col]] <- .ot_rotulos_lugares(n)
      return(list(nombre = nombre, choices = rbind(choices, nuevas)))
    }
  }
  .ot_fallar(sprintf("La hoja choices ya tiene las listas \"lugares%d\" y \"pulso_lugares%d\" con otro contenido; cambia el nombre de una de ellas.",
                     n, n))
}

# ---- Generación de filas -----------------------------------------------------

.ot_fila_vacia <- function(cols) {
  as.data.frame(stats::setNames(lapply(cols, function(col) ""), cols), stringsAsFactors = FALSE, check.names = FALSE)
}

# `textos` es un vector con nombre por columna de idioma o un texto único.
.ot_poner_textos <- function(fila, cols, textos) {
  for (col in cols) {
    fila[[col]] <- if (!is.null(names(textos)) && col %in% names(textos)) textos[[col]] else unname(textos[[1]])
  }
  fila
}

.ot_nueva <- function(cols, label_cols, msg_cols, type, name, label = NULL, mensaje = NULL, ...) {
  fila <- .ot_fila_vacia(cols)
  fila$type <- type
  fila$name <- name
  otros <- list(...)
  for (k in names(otros)) fila[[k]] <- otros[[k]]
  if (!is.null(label)) fila <- .ot_poner_textos(fila, label_cols, label)
  if (!is.null(mensaje)) fila <- .ot_poner_textos(fila, msg_cols, mensaje)
  fila
}

# Rótulo de una opción en el idioma de una columna de survey.
.ot_rotulo <- function(spec, codigo, col_survey, ch_label_cols) {
  col <- .ot_col_par(col_survey, "label", ch_label_cols)
  if (is.na(col)) return(codigo)
  unname(spec$rotulos[[col]][[codigo]] %||% codigo)
}

.ot_por_idioma <- function(cols, f) {
  stats::setNames(vapply(cols, function(col) f(col), character(1)), cols)
}

.ot_generar <- function(spec, compacta, cols, label_cols, msg_cols, ch_label_cols, lista_lugares) {
  x <- spec$nombre
  n <- sprintf("count-selected(${%s})", x)
  ref <- function(nm) sprintf("${%s}", nm)
  textos <- .OT_TEXTOS[[spec$trato]]
  tx <- spec$textos
  con_otro <- nzchar(spec$otro)
  con_sola <- nzchar(spec$sola)
  principal <- .ot_col_principal(label_cols)
  rotulo_otro <- function(col) .ot_sin_parentesis(.ot_rotulo(spec, spec$otro, col, ch_label_cols))
  filas <- list()

  # 1. La selección, con su restricción salvo que la fila compacta traiga una.
  sel <- compacta[, intersect(names(compacta), cols), drop = FALSE]
  sel <- .ot_asegurar(sel, cols)[, cols, drop = FALSE]
  if (!nzchar(trimws(sel$constraint))) {
    partes <- character(0)
    if (spec$n < length(spec$ordenables)) partes <- c(partes, sprintf("count-selected(.) <= %d", spec$n))
    if (con_sola) partes <- c(partes, sprintf("not(selected(., '%s') and count-selected(.) > 1)", spec$sola))
    if (length(partes) && !isTRUE(spec$legado)) {
      sel$constraint <- paste(partes, collapse = " and ")
      # Los mensajes del analista; vacíos, la restricción sale sin mensaje (la validación lo avisa).
      trozos <- c(if (spec$n < length(spec$ordenables)) tx$msg_max, if (con_sola) tx$msg_sola)
      trozos <- trozos[nzchar(trozos)]
      if (length(trozos)) sel <- .ot_poner_textos(sel, msg_cols, paste(trozos, collapse = " "))
    } else if (length(partes)) {
      sel$constraint <- paste(partes, collapse = " and ")
      sel <- .ot_poner_textos(sel, msg_cols, .ot_por_idioma(msg_cols, function(col) {
        trozos <- character(0)
        if (spec$n < length(spec$ordenables)) {
          trozos <- c(trozos, sprintf(textos$hasta, spec$n, if (spec$n == 1L) "opción" else "opciones"))
        }
        if (con_sola) {
          col_label <- paste0("label", .ot_sufijo(col, "constraint_message"))
          trozos <- c(trozos, sprintf(textos$sola, .ot_rotulo(spec, spec$sola, col_label, ch_label_cols)))
        }
        paste(trozos, collapse = " ")
      }))
    }
  }
  filas[[length(filas) + 1L]] <- sel

  # 2. El texto de "Otro".
  if (con_otro) {
    # Sin texto del analista, la pregunta del texto se rotula con la opción misma ("Otro"): no se inventa uno.
    rotulo_texto <- if (nzchar(spec$otro_texto)) spec$otro_texto else .ot_por_idioma(label_cols, rotulo_otro)
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "text", paste0(x, "_otro"),
      label = rotulo_texto, required = "yes", relevant = sprintf("selected(${%s}, '%s')", x, spec$otro))
  }

  # 3. Lo marcado, una viñeta por lugar.
  marcado <- function(j) {
    base <- sprintf("jr:choice-name(selected-at(${%s}, %d), '${%s}')", x, j, x)
    if (!con_otro) return(base)
    sprintf("if(selected-at(${%s}, %d) = '%s', concat(%s, ${%s_otro}), %s)",
            x, j, spec$otro, .ot_literal(paste0(rotulo_otro(principal), ": ")), x, base)
  }
  for (k in seq_len(spec$n)) {
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "calculate", sprintf("%s_m%d", x, k),
      calculation = sprintf("if(%s >= %d, concat('• ', %s), '')", n, k, marcado(k - 1L)))
  }

  # 4 y 5. La instrucción y lo marcado, solo si marcó más de una.
  # Una nota sin texto no se escribe: pyxform rechaza una nota sin rótulo.
  if (nzchar(spec$instruccion)) {
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "note", paste0(x, "_nota"),
      label = spec$instruccion, relevant = sprintf("%s > 1", n))
  }
  for (k in seq_len(spec$n)) {
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "note", sprintf("%s_v%d", x, k),
      label = sprintf("${%s_m%d}", x, k), relevant = sprintf("%s > 1 and %s >= %d", n, n, k))
  }

  # 6 a 9. La tabla: cabecera y una fila por opción ordenable.
  filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "begin_group", paste0(x, "_orden"),
    appearance = "field-list", relevant = sprintf("%s > 1", n))
  tipo_lugar <- paste("select_one", lista_lugares)
  filtro <- sprintf("name <= %s", n)
  filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, tipo_lugar, paste0(x, "_cab"),
    label = " ", appearance = "label", choice_filter = filtro)
  lugar <- function(i) sprintf("%s_l%s", x, i)
  for (i in spec$ordenables) {
    otras <- setdiff(spec$ordenables, i)
    restriccion <- paste(c(sprintf(". <= %s", n), sprintf(". != ${%s}", lugar(otras))), collapse = " and ")
    rotulo <- if (con_otro && identical(i, spec$otro)) {
      .ot_por_idioma(label_cols, function(col) sprintf("%s: ${%s_otro}", rotulo_otro(col), x))
    } else {
      .ot_por_idioma(label_cols, function(col) .ot_rotulo(spec, i, col, ch_label_cols))
    }
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, tipo_lugar, lugar(i),
      label = rotulo, mensaje = if (nzchar(tx$repetido)) tx$repetido else NULL, required = "yes",
      relevant = sprintf("selected(${%s}, '%s')", x, i), choice_filter = filtro,
      appearance = "list-nolabel", constraint = restriccion)
  }
  filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "end_group", paste0(x, "_orden"))

  # 10. El pie.
  if (nzchar(tx$pie)) {
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "note", paste0(x, "_pie"),
      label = tx$pie, relevant = sprintf("%s > 1", n))
  }

  # 11. Los puestos. El puesto de una opción es 1 más las opciones con un lugar
  # menor: no exige lugares consecutivos. Con una sola marcada, esa es la primera.
  puesto <- function(i) {
    otras <- setdiff(spec$ordenables, i)
    if (!length(otras)) return("(1)")
    sprintf("(1 + %s)", paste(sprintf("if(${%s} != '' and ${%s} < ${%s}, 1, 0)", lugar(otras), lugar(otras), lugar(i)),
                              collapse = " + "))
  }
  for (k in seq_len(spec$n)) {
    partes <- vapply(spec$ordenables, function(i) {
      sprintf("if(${%s} != '' and %s = %d, '%s', '')", lugar(i), puesto(i), k, i)
    }, character(1))
    cual <- if (length(partes) == 1L) partes[[1]] else sprintf("concat(%s)", paste(partes, collapse = ", "))
    calculo <- if (k == 1L) sprintf("if(%s = 1, selected-at(${%s}, 0), %s)", n, x, cual)
               else sprintf("if(%s >= %d, %s, '')", n, k, cual)
    filas[[length(filas) + 1L]] <- .ot_nueva(cols, label_cols, msg_cols, "calculate",
      sprintf("%s_%s", x, .OT_PUESTOS[[k]]), calculation = calculo)
  }
  do.call(rbind, filas)
}

# ---- API del motor -----------------------------------------------------------

#' Expandir las preguntas de orden con tabla de lugares
#'
#' Reemplaza cada fila compacta (`pulso_orden = "tabla"`) por las filas del
#' contrato y agrega a choices la lista de lugares. Quita las columnas
#' `pulso_orden*`. Sin filas compactas devuelve el survey igual (sin esas
#' columnas).
#'
#' @param survey,choices data.frames de las hojas del XLSForm.
#' @return list(survey, choices, origen, bloques). `origen[k]` es la fila del
#'   survey de entrada que produjo la fila `k` de la salida.
#' @keywords internal
xlsform_orden_tabla_expandir <- function(survey, choices) {
  survey <- .ot_df(survey)
  choices <- .ot_df(choices)
  compactas <- .ot_filas_compactas(survey)
  if (!length(compactas)) {
    return(list(survey = .ot_quitar_columnas_orden(survey), choices = choices,
                origen = seq_len(nrow(survey)), bloques = list()))
  }
  legado <- !any(.OT_COLUMNAS_TEXTO %in% names(survey))
  survey <- .ot_asegurar(survey, c(.OT_COLUMNAS_LOGICAS, .OT_COLUMNAS_ORDEN))
  label_cols <- .ot_cols_idioma(names(survey), "label")
  if (!length(label_cols)) {
    survey$label <- ""
    label_cols <- "label"
  }
  msg_cols <- .ot_cols_idioma(names(survey), "constraint_message")
  if (!length(msg_cols)) {
    msg_cols <- paste0("constraint_message", .ot_sufijo(label_cols, "label"))
    survey <- .ot_asegurar(survey, msg_cols)
  }
  choices <- .ot_asegurar(choices, c("list_name", "name"))
  ch_label_cols <- .ot_cols_idioma(names(choices), "label")
  if (!length(ch_label_cols)) {
    choices$label <- rep("", nrow(choices))
    ch_label_cols <- "label"
  }
  cols_salida <- setdiff(names(survey), .OT_COLUMNAS_ORDEN)

  # Nombres que no pueden repetirse: los del resto del formulario.
  ocupados <- survey$name[-compactas]
  ocupados <- ocupados[nzchar(ocupados)]
  partes <- list()
  origen <- integer(0)
  bloques <- list()
  for (i in seq_len(nrow(survey))) {
    if (!i %in% compactas) {
      partes[[length(partes) + 1L]] <- survey[i, cols_salida, drop = FALSE]
      origen <- c(origen, i)
      next
    }
    spec <- .ot_spec(survey, i, choices, ch_label_cols, legado = legado)
    lugares <- .ot_lista_lugares(choices, spec$n, ch_label_cols)
    choices <- lugares$choices
    filas <- .ot_generar(spec, survey[i, , drop = FALSE], cols_salida, label_cols, msg_cols,
                         ch_label_cols, lugares$nombre)
    nuevos <- setdiff(unique(filas$name), spec$nombre)
    choque <- intersect(nuevos, ocupados)
    if (length(choque)) {
      .ot_fallar(sprintf("La pregunta \"%s\" genera la variable \"%s\", que ya existe en el formulario. Cambia uno de los dos nombres.",
                         spec$nombre, choque[[1]]), spec$nombre, i)
    }
    ocupados <- c(ocupados, nuevos)
    spec$lista_lugares <- lugares$nombre
    bloques[[spec$nombre]] <- spec
    partes[[length(partes) + 1L]] <- filas
    origen <- c(origen, rep(i, nrow(filas)))
  }
  out <- do.call(rbind, partes)
  rownames(out) <- NULL
  rownames(choices) <- NULL
  list(survey = out, choices = choices, origen = origen, bloques = bloques)
}

.ot_hoja_df <- function(hoja) {
  hoja <- hoja %||% list()
  cols <- as.character(unlist(hoja$columns %||% list(), use.names = FALSE))
  filas <- hoja$rows %||% list()
  if (!length(cols)) return(data.frame(stringsAsFactors = FALSE))
  m <- vapply(filas, function(fila) {
    v <- as.character(unlist(lapply(fila, function(x) if (is.null(x) || !length(x)) "" else as.character(x)[1]),
                             use.names = FALSE))
    v[is.na(v)] <- ""
    length(v) <- length(cols)
    v[is.na(v)] <- ""
    v
  }, character(length(cols)))
  if (!length(filas)) m <- matrix(character(0), nrow = length(cols))
  m <- matrix(m, nrow = length(cols))
  out <- as.data.frame(t(m), stringsAsFactors = FALSE)
  names(out) <- cols
  out
}

.ot_df_hoja <- function(df) {
  list(
    columns = unname(as.list(names(df))),
    rows = unname(lapply(seq_len(nrow(df)), function(i) unname(as.list(as.character(unlist(df[i, , drop = TRUE]))))))
  )
}

#' Expandir sobre un workbook en formato de hojas (`list(columns, rows)`)
#'
#' Adaptador para el payload del editor y el canónico de revisiones. Si no hay
#' filas compactas devuelve el workbook tal cual.
#' @keywords internal
xlsform_orden_tabla_expandir_hojas <- function(workbook) {
  survey <- .ot_hoja_df(workbook$survey)
  if (!length(.ot_filas_compactas(survey))) return(workbook)
  exp <- xlsform_orden_tabla_expandir(survey, .ot_hoja_df(workbook$choices))
  workbook$survey <- .ot_df_hoja(exp$survey)
  workbook$choices <- .ot_df_hoja(exp$choices)
  workbook
}

# ---- Reconocer un bloque expandido ------------------------------------------

.ot_detectar_trato <- function(survey, filas, label_col, msg_cols) {
  vistos <- c(survey[[label_col]][filas], unlist(lapply(msg_cols, function(col) survey[[col]][filas])))
  vistos <- trimws(vistos[nzchar(vistos)])
  puntaje <- vapply(names(.OT_TEXTOS), function(t) sum(vistos %in% unlist(.OT_TEXTOS[[t]])), numeric(1))
  if (puntaje[["usted"]] > puntaje[["tu"]]) "usted" else "tu"
}

#' Reconocer bloques de orden con tabla de lugares en un survey expandido
#'
#' Reconoce por estructura: un `begin_group pX_orden` con `field-list` cuya
#' primera fila es `pX_cab` (`appearance = label`) y las demás `pX_l<código>`,
#' todas `select_one` de la misma lista, con una `select_multiple pX` antes.
#'
#' @param survey survey expandido.
#' @param choices opcional; con él se leen N y la opción que se marca sola.
#' @return lista con un elemento por bloque, con nombre `pX`.
#' @keywords internal
xlsform_orden_tabla_reconocer <- function(survey, choices = NULL) {
  survey <- .ot_df(survey)
  if (!nrow(survey) || !all(c("type", "name") %in% names(survey))) return(list())
  choices <- if (is.null(choices)) NULL else .ot_df(choices)
  survey <- .ot_asegurar(survey, c(.OT_COLUMNAS_LOGICAS))
  nombres <- trimws(survey$name)
  tipos <- lapply(survey$type, .ot_tipo_partes)
  base <- vapply(tipos, `[[`, character(1), "base")
  lista_de <- vapply(tipos, `[[`, character(1), "lista")
  label_cols <- .ot_cols_idioma(names(survey), "label")
  principal <- .ot_col_principal(label_cols)
  texto <- function(r) if (is.na(principal)) "" else survey[[principal]][r]
  msg_cols <- .ot_cols_idioma(names(survey), "constraint_message")
  msg_principal <- if (length(msg_cols)) {
    plana <- msg_cols[tolower(msg_cols) == "constraint_message"]
    if (length(plana)) plana[[1]] else msg_cols[[1]]
  } else NA_character_
  bloques <- list()
  grupos <- which(base == "begin_group" & grepl("_orden$", nombres) &
                    grepl("field-list", tolower(survey$appearance), fixed = TRUE))
  for (g in grupos) {
    x <- sub("_orden$", "", nombres[g])
    r0 <- which(nombres == x & base == "select_multiple")
    r0 <- r0[r0 < g]
    if (!length(r0)) next
    r0 <- r0[length(r0)]
    fin <- which(base == "end_group")
    fin <- fin[fin > g]
    if (!length(fin)) next
    fin <- fin[[1]]
    dentro <- seq.int(g + 1L, length.out = max(0L, fin - g - 1L))
    if (length(dentro) < 2L) next
    cab <- dentro[[1]]
    lugar_rx <- sprintf("^%s_l(.+)$", regex_escape(x))
    lugares <- dentro[-1]
    lista_lugares <- lista_de[cab]
    ok <- nombres[cab] == paste0(x, "_cab") && base[cab] == "select_one" &&
      grepl("\\blabel\\b", tolower(survey$appearance[cab])) &&
      all(base[lugares] == "select_one") && all(lista_de[lugares] == lista_lugares) &&
      all(grepl(lugar_rx, nombres[lugares]))
    if (!isTRUE(ok)) next
    ordenables <- sub(lugar_rx, "\\1", nombres[lugares])

    # El bloque: filas contiguas desde pX cuyo nombre es del bloque.
    puestos_rx <- sprintf("^%s_(%s)$", regex_escape(x), paste(.OT_PUESTOS, collapse = "|"))
    del_bloque <- function(r) {
      nm <- nombres[r]
      if (!nzchar(nm)) return(base[r] == "end_group" && r == fin)
      nm %in% c(paste0(x, c("_otro", "_nota", "_orden", "_cab", "_pie")), paste0(x, "_l", ordenables)) ||
        grepl(sprintf("^%s_[mv][0-9]+$", regex_escape(x)), nm) || grepl(puestos_rx, nm)
    }
    r_fin <- r0
    while (r_fin < nrow(survey) && del_bloque(r_fin + 1L)) r_fin <- r_fin + 1L
    if (r_fin < fin) next
    filas <- seq.int(r0, r_fin)
    nm_bloque <- nombres[filas]

    lista <- lista_de[r0]
    fila_otro <- filas[nm_bloque == paste0(x, "_otro")]
    otro <- ""
    if (length(fila_otro)) {
      m <- regmatches(survey$relevant[fila_otro[1]],
                      regexec(sprintf("selected\\(\\$\\{%s\\},\\s*'([^']+)'\\)", regex_escape(x)), survey$relevant[fila_otro[1]]))[[1]]
      if (length(m) >= 2L) otro <- m[2]
    }
    fuera <- character(0)
    n <- sum(grepl(puestos_rx, nm_bloque))
    if (!is.null(choices) && all(c("list_name", "name") %in% names(choices))) {
      codigos <- trimws(choices$name[choices$list_name == lista])
      fuera <- setdiff(codigos, ordenables)
      cod_lugares <- trimws(choices$name[choices$list_name == lista_lugares])
      if (length(cod_lugares)) n <- length(cod_lugares)
    } else {
      m <- regmatches(survey$constraint[r0], regexec("not\\(selected\\(\\., '([^']+)'\\)", survey$constraint[r0]))[[1]]
      if (length(m) >= 2L) fuera <- m[2]
    }
    fila_nota <- filas[nm_bloque == paste0(x, "_nota")]
    fila_pie <- filas[nm_bloque == paste0(x, "_pie")]
    analizables <- nm_bloque[nm_bloque == x | nm_bloque == paste0(x, "_otro") | grepl(puestos_rx, nm_bloque)]
    auxiliares <- setdiff(unique(nm_bloque[nzchar(nm_bloque)]), analizables)
    bloques[[x]] <- list(
      nombre = x, lista = lista, n = as.integer(n), ordenables = ordenables,
      otro = otro, sola = if (length(fuera) == 1L) fuera else "",
      # Opciones de la lista que no están en la tabla; más de una no se puede contraer.
      fuera_de_tabla = fuera, lista_lugares = lista_lugares,
      trato = .ot_detectar_trato(survey, filas, principal, msg_cols),
      textos = list(
        instruccion = if (length(fila_nota)) texto(fila_nota[1]) else "",
        otro_texto = if (length(fila_otro)) texto(fila_otro[1]) else "",
        pie = if (length(fila_pie)) texto(fila_pie[1]) else "",
        msg_sel = if (is.na(msg_principal)) "" else trimws(survey[[msg_principal]][r0]),
        repetido = if (is.na(msg_principal) || !length(lugares)) "" else trimws(survey[[msg_principal]][lugares[[1]]])
      ),
      analizables = analizables, auxiliares = auxiliares,
      puestos = nm_bloque[grepl(puestos_rx, nm_bloque)],
      lugares = nombres[lugares],
      filas = filas
    )
  }
  bloques
}

# ---- Contraer ----------------------------------------------------------------

.ot_normalizar_logica <- function(df) {
  df <- .ot_asegurar(df, .OT_COLUMNAS_LOGICAS)[, .OT_COLUMNAS_LOGICAS, drop = FALSE]
  for (col in names(df)) df[[col]] <- gsub("\\s+", " ", trimws(df[[col]]))
  req <- tolower(df$required)
  req[req %in% c("true", "true()", "yes")] <- "yes"
  req[req %in% c("false", "false()", "no")] <- ""
  df$required <- req
  tipo <- df$type
  tipo <- sub("^(begin|end) (group|repeat)", "\\1_\\2", tipo, ignore.case = TRUE)
  # La lista de lugares puede llamarse distinto: se compara la forma, no el nombre.
  es_lugar <- grepl("_(cab|l.+)$", df$name) & grepl("^select_one ", tipo)
  tipo[es_lugar] <- "select_one <lugares>"
  df$type <- tipo
  # Muchos XLSForm cierran el grupo sin nombre: el cierre no se compara por nombre.
  df$name[grepl("^end_group", tipo)] <- ""
  rownames(df) <- NULL
  df
}

.ot_compacta_desde <- function(survey, choices, b) {
  r0 <- b$filas[[1]]
  fila <- .ot_asegurar(survey[r0, , drop = FALSE], .OT_COLUMNAS_ORDEN)
  textos <- .OT_TEXTOS[[b$trato]]
  fila$pulso_orden <- "tabla"
  fila$pulso_orden_max <- if (b$n < length(b$ordenables)) as.character(b$n) else ""
  fila$pulso_orden_otro <- b$otro
  fila$pulso_orden_sola <- b$sola
  # Los textos leídos quedan tal cual en sus columnas: reexportar da las mismas filas (2026-12-03).
  fila$pulso_orden_otro_texto <- b$textos$otro_texto
  fila$pulso_orden_texto <- b$textos$instruccion
  fila$pulso_orden_msg_repetido <- b$textos$repetido %||% ""
  fila$pulso_orden_pie <- b$textos$pie
  fila$pulso_orden_ayuda_papel <- ""
  fila$pulso_orden_trato <- ""
  # El mensaje de la selección junta el del máximo y el de la opción que se marca sola. Si es el de siempre se
  # separa; si no, va entero al del máximo (o al de la sola, si solo hay esa) y se regenera igual.
  msg <- b$textos$msg_sel %||% ""
  con_max <- b$n < length(b$ordenables)
  con_sola <- nzchar(b$sola)
  fila$pulso_orden_msg_max <- ""
  fila$pulso_orden_msg_sola <- ""
  if (con_max && con_sola) {
    rot_sola <- {
      ops <- choices[trimws(choices$list_name) == b$lista & trimws(choices$name) == b$sola, , drop = FALSE]
      lc <- .ot_col_principal(.ot_cols_idioma(names(choices), "label"))
      if (nrow(ops) && !is.na(lc)) ops[[lc]][1] else b$sola
    }
    hasta <- sprintf(textos$hasta, b$n, if (b$n == 1L) "opción" else "opciones")
    sola_txt <- sprintf(textos$sola, rot_sola)
    if (identical(msg, paste(hasta, sola_txt))) {
      fila$pulso_orden_msg_max <- hasta
      fila$pulso_orden_msg_sola <- sola_txt
    } else {
      fila$pulso_orden_msg_max <- msg
    }
  } else if (con_max) {
    fila$pulso_orden_msg_max <- msg
  } else if (con_sola) {
    fila$pulso_orden_msg_sola <- msg
  }
  # La restricción de la selección queda en la fila compacta solo si no es la
  # que el motor generaría con los mismos datos (con su mismo mensaje).
  sin <- fila
  sin$constraint <- ""
  for (col in .ot_cols_idioma(names(sin), "constraint_message")) sin[[col]] <- ""
  regenerada <- tryCatch(xlsform_orden_tabla_expandir(sin, choices)$survey[1, , drop = FALSE],
                         api_error = function(e) NULL)
  if (!is.null(regenerada)) {
    msg_cols <- intersect(.ot_cols_idioma(names(fila), "constraint_message"), names(regenerada))
    igual <- identical(trimws(regenerada$constraint), trimws(fila$constraint)) &&
      all(vapply(msg_cols, function(col) identical(trimws(regenerada[[col]]), trimws(fila[[col]])), logical(1)))
    if (igual) fila <- sin
  }
  fila
}

#' Contraer bloques de orden con tabla de lugares
#'
#' Junta en la fila compacta cada bloque reconocido cuya regeneración da las
#' mismas filas en las columnas lógicas; los demás quedan tal cual. Quita las
#' listas de lugares que quedan sin uso.
#'
#' @return list(survey, choices, contraidos, no_contraidos) donde
#'   `no_contraidos` es una lista nombrada con la causa por bloque.
#' @keywords internal
xlsform_orden_tabla_contraer <- function(survey, choices) {
  survey <- .ot_df(survey)
  choices <- .ot_df(choices)
  bloques <- xlsform_orden_tabla_reconocer(survey, choices)
  vacio <- list(survey = survey, choices = choices, contraidos = character(0), no_contraidos = list())
  if (!length(bloques)) return(vacio)
  base <- .ot_asegurar(survey, .OT_COLUMNAS_ORDEN)
  contraidos <- character(0)
  no_contraidos <- list()
  quitar <- integer(0)
  listas_liberadas <- character(0)
  for (b in bloques) {
    if (length(b$fuera_de_tabla) > 1L) {
      no_contraidos[[b$nombre]] <- sprintf("hay %d opciones fuera de la tabla y solo puede haber una que se marca sola", length(b$fuera_de_tabla))
      next
    }
    compacta <- .ot_compacta_desde(base, choices, b)
    regenerado <- tryCatch(xlsform_orden_tabla_expandir(compacta, choices)$survey,
                           api_error = function(e) e)
    if (inherits(regenerado, "api_error")) {
      no_contraidos[[b$nombre]] <- conditionMessage(regenerado)
      next
    }
    leido <- .ot_normalizar_logica(survey[b$filas, , drop = FALSE])
    nuevo <- .ot_normalizar_logica(regenerado)
    if (!identical(leido, nuevo)) {
      distinta <- if (nrow(leido) != nrow(nuevo)) {
        sprintf("el bloque tiene %d filas y el motor genera %d", nrow(leido), nrow(nuevo))
      } else {
        k <- which(!vapply(seq_len(nrow(leido)), function(r) identical(leido[r, ], nuevo[r, ]), logical(1)))[1]
        col <- names(leido)[which(unlist(leido[k, ]) != unlist(nuevo[k, ]))[1]]
        sprintf("la fila \"%s\" difiere en la columna \"%s\"", leido$name[k], col)
      }
      no_contraidos[[b$nombre]] <- distinta
      next
    }
    base[b$filas[[1]], ] <- compacta[1, names(base), drop = FALSE]
    quitar <- c(quitar, b$filas[-1])
    contraidos <- c(contraidos, b$nombre)
    listas_liberadas <- c(listas_liberadas, b$lista_lugares)
  }
  if (!length(contraidos)) {
    vacio$no_contraidos <- no_contraidos
    return(vacio)
  }
  out <- base[setdiff(seq_len(nrow(base)), quitar), , drop = FALSE]
  rownames(out) <- NULL
  usadas <- vapply(out$type, function(t) .ot_tipo_partes(t)$lista, character(1))
  sin_uso <- setdiff(unique(listas_liberadas), usadas)
  choices <- choices[!choices$list_name %in% sin_uso, , drop = FALSE]
  rownames(choices) <- NULL
  list(survey = out, choices = choices, contraidos = contraidos, no_contraidos = no_contraidos)
}

# ---- Validación del editor ---------------------------------------------------

# Textos que el encuestado vería y el analista dejó vacíos: el motor no los inventa, así que se avisa con la causa
# (decisión de Gonzalo, 2026-12-03). Es un aviso, no un error: el formulario sigue siendo válido.
.ot_avisos_textos <- function(bloques) {
  out <- list()
  for (b in bloques) {
    if (isTRUE(b$legado)) next
    tx <- b$textos
    faltan <- c(
      instruccion = "la instrucción para ordenar",
      repetido = "el mensaje que ve el encuestado si repite un lugar",
      pie = "la nota al pie de la tabla",
      msg_max = if (b$n < length(b$ordenables)) "el mensaje que ve el encuestado si marca más de la cuenta",
      msg_sola = if (nzchar(b$sola)) "el mensaje que ve el encuestado si marca otra junto a la que va sola",
      otro_texto = if (nzchar(b$otro)) "la pregunta del texto de la opción con texto"
    )
    for (k in names(faltan)) {
      if (nzchar(tx[[k]] %||% "")) next
      out[[length(out) + 1L]] <- .xlsform_editor_diag(
        id = sprintf("orden-tabla-texto-%d-%s", b$fila - 1L, k), level = "warn",
        title = sprintf("El ranking %s no tiene %s", b$nombre, faltan[[k]]),
        detail = "La app no redacta ese texto: se escribe en la ficha del ranking. Sin él, la fila sale sin ese texto.",
        row_index = b$fila - 1L)
    }
  }
  out
}

#' Diagnósticos del editor sobre el survey expandido
#'
#' Valida el survey ya expandido, para que `${pX_otro}` y `${pX_1ra}` existan,
#' y devuelve los diagnósticos con `rowIndex` de la fila del editor que los
#' produjo. Si la expansión falla, el fallo es un diagnóstico de error de la
#' fila compacta y se valida el resto sin expandir.
#' @keywords internal
xlsform_orden_tabla_validar <- function(survey, choices, settings, validar = xlsform_editor_validate) {
  exp <- tryCatch(xlsform_orden_tabla_expandir(survey, choices), api_error = function(e) e)
  if (inherits(exp, "api_error")) {
    fila <- exp$details$fila %||% NULL
    resto <- validar(.ot_quitar_columnas_orden(.ot_df(survey)), choices, settings)
    if (identical(exp$details$motivo, "sin_opciones")) {
      # Un ranking recién agregado aún no tiene opciones: su ficha ya lo dice. Un solo aviso, no dos errores (el del
      # ranking y el de "catálogo que no existe"), y sin jerga del motor (capacitación, 2026-12-03).
      resto <- Filter(function(d) !(identical(d$rowIndex, fila) && startsWith(d$id %||% "", "select-missing-list-")), resto)
      diag <- .xlsform_editor_diag(
        id = paste0("orden-tabla-", fila %||% "x"), level = "warn", title = "Ranking sin opciones",
        detail = "Todavía no tiene opciones para ordenar; se agregan en su ficha.", row_index = fila)
      return(c(list(diag), resto))
    }
    diag <- .xlsform_editor_diag(
      id = paste0("orden-tabla-", fila %||% "x"), level = "error",
      title = "Ranking", detail = conditionMessage(exp), row_index = fila)
    return(c(list(diag), resto))
  }
  diagnosticos <- c(.ot_avisos_textos(exp$bloques), validar(exp$survey, exp$choices, settings))
  if (!length(exp$bloques)) return(diagnosticos)
  # Las filas que genera el motor no son del usuario: sus avisos (el validador
  # no interpreta `.` ni `name` de un filtro de lista) no se muestran. La fila
  # de la selección sí es suya y conserva los suyos.
  generada <- duplicated(exp$origen) & exp$origen %in% .ot_filas_compactas(.ot_df(survey))
  out <- lapply(diagnosticos, function(d) {
    k <- d$rowIndex
    if (is.null(k) || is.na(k) || k + 1L > length(exp$origen)) return(d)
    if (generada[[k + 1L]]) return(NULL)
    d$rowIndex <- as.integer(exp$origen[[k + 1L]] - 1L)
    d
  })
  Filter(Negate(is.null), out)
}
