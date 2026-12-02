# Experimento de tratamiento y control en el Impreso (editor de formularios, 2026-12-02; diseño aprobado por Gonzalo).
#
# El editor escribe el grupo sorteado como un `calculate` `<prefijo>_grupo` (etiqueta "Grupo asignado") y los
# nombres de los grupos como la lista `<prefijo>_grupos` en choices. En papel no hay sorteo: el grupo se anota a mano
# en una línea "Grupo asignado: ____" y cada pieza del experimento sale con su condición nombrando el grupo
# ("Solo si le tocó el grupo "Tratamiento A""), para que el encuestador lea la que corresponde.

.FORM_EXPERIMENTO_ROTULO_GRUPO <- "Grupo asignado"

#' Lista de grupos de una variable de tratamiento y control, o "" si la variable no es una.
#' @keywords internal
.form_experimento_grupo_lista <- function(nombre, tipo, choices_by_list) {
  nombre <- as.character(nombre %||% "")
  if (!identical(as.character(tipo), "calculate") || !grepl("_grupo$", nombre)) return("")
  lista <- paste0(nombre, "s")
  if (length(choices_by_list[[lista]] %||% list()) >= 2L) lista else ""
}

# MaxDiff en el Impreso (diseño aprobado por Gonzalo el 2026-12-02: una versión por cuestionario). En papel no hay
# sorteo ni filtro de opciones: cada pantalla se imprime con los ítems de la versión 1 como una tabla de dos columnas,
# "Más importante" y "Menos importante". Para eso, antes de armar el modelo, las dos preguntas de cada pantalla
# (`<p>_t<t>_mas` y `_menos`) se cambian por una fila `select_one` por ítem con la lista "Más / Menos", que el
# detector de matrices ya imprime como tabla.

#' Prefijos de los MaxDiff del formulario (los que tienen `<p>_t1_set`, `<p>_t1_mas` y `<p>_t1_menos`).
#' @keywords internal
.form_experimento_maxdiff_prefijos <- function(nombres) {
  sets <- grep("_t1_set$", nombres, value = TRUE)
  p <- sub("_t1_set$", "", sets)
  p[paste0(p, "_t1_mas") %in% nombres & paste0(p, "_t1_menos") %in% nombres]
}

#' El formulario con cada pantalla de MaxDiff lista para imprimirse como tabla (versión 1).
#' @keywords internal
.form_experimento_maxdiff_papel <- function(survey, choices) {
  if (!nrow(survey %||% data.frame())) return(list(survey = survey, choices = choices))
  nombres <- as.character(survey$name)
  prefijos <- .form_experimento_maxdiff_prefijos(nombres)
  if (!length(prefijos)) return(list(survey = survey, choices = choices))
  calc <- if ("calculation" %in% names(survey)) as.character(survey$calculation) else rep("", nrow(survey))
  calc[is.na(calc)] <- ""
  if (!"paper_sin_variable" %in% names(survey)) survey$paper_sin_variable <- ""
  etiqueta_de <- function(lista, codigo) {
    k <- which(as.character(choices$list_name) == lista & as.character(choices$name) == codigo)
    if (length(k)) as.character(choices$label[k[1]]) else codigo
  }
  nuevas_opciones <- list()
  for (p in prefijos) {
    lista_mm <- paste0(p, "_masmenos")
    nuevas_opciones[[length(nuevas_opciones) + 1L]] <- data.frame(
      list_name = lista_mm, name = c("1", "2"), label = c("Más importante", "Menos importante"), stringsAsFactors = FALSE)
    t <- 1L
    while (all(paste0(p, "_t", t, c("_set", "_mas", "_menos")) %in% nombres)) {
      i_set <- match(paste0(p, "_t", t, "_set"), nombres)
      literales <- regmatches(calc[i_set], gregexpr("'[^']*'", calc[i_set]))[[1]]
      literales <- gsub("'", "", literales)
      version1 <- literales[grepl(" ", literales)][1]
      i_mas <- match(paste0(p, "_t", t, "_mas"), nombres)
      i_menos <- match(paste0(p, "_t", t, "_menos"), nombres)
      if (is.na(version1)) { t <- t + 1L; next }
      lista_items <- strsplit(trimws(as.character(survey$type[i_mas])), "\\s+")[[1]][2]
      codigos <- strsplit(trimws(version1), "\\s+")[[1]]
      base <- survey[i_mas, , drop = FALSE]
      filas <- base[rep(1L, length(codigos)), , drop = FALSE]
      filas$type <- paste("select_one", lista_mm)
      filas$name <- paste0(p, "_t", t, "_", codigos)
      filas$label <- vapply(codigos, function(c) etiqueta_de(lista_items, c), character(1))
      for (col in intersect(c("choice_filter", "constraint", "constraint_message", "required", "hint"), names(filas))) filas[[col]] <- ""
      filas$paper_sin_variable <- "1"
      # La consigna de la pantalla, en una nota antes de la tabla.
      nota <- base
      nota$type <- "note"; nota$name <- paste0(p, "_t", t, "_consigna")
      nota$label <- paste(as.character(survey$label[i_mas]), as.character(survey$label[i_menos]))
      for (col in intersect(c("choice_filter", "constraint", "constraint_message", "required", "hint"), names(nota))) nota[[col]] <- ""
      nota$paper_sin_variable <- "1"
      antes <- if (i_mas > 1L) survey[seq_len(i_mas - 1L), , drop = FALSE] else survey[0, , drop = FALSE]
      despues <- if (i_menos < nrow(survey)) survey[seq.int(i_menos + 1L, nrow(survey)), , drop = FALSE] else survey[0, , drop = FALSE]
      survey <- rbind(antes, nota, filas, despues)
      nombres <- as.character(survey$name)
      calc <- if ("calculation" %in% names(survey)) as.character(survey$calculation) else rep("", nrow(survey))
      calc[is.na(calc)] <- ""
      t <- t + 1L
    }
  }
  if (length(nuevas_opciones)) {
    extra <- do.call(rbind, nuevas_opciones)
    for (col in setdiff(names(choices), names(extra))) extra[[col]] <- ""
    choices <- rbind(choices, extra[, names(choices), drop = FALSE])
  }
  rownames(survey) <- NULL
  list(survey = survey, choices = choices)
}
