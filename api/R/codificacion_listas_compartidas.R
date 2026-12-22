# Lista de opciones de cada `<parent>_recod` cuando varias preguntas comparten
# el mismo catálogo original.
#
# Todas recibían la lista `<lista>_recod`, y como esa lista se reescribe entera
# al agregar cada pregunta, quedaba solo lo de la última: los códigos nuevos de
# las anteriores desaparecían del formulario adaptado o tomaban otra etiqueta.

# Códigos nuevos de un padre con su etiqueta, en una firma comparable.
.codif_firma_codigos_nuevos <- function(padre) {
  nuevos <- setdiff(unique(padre$tokens[nzchar(padre$tokens)]), padre$known)
  if (!length(nuevos)) return("")
  etiquetas <- as.character(unname(padre$labels[nuevos]))
  if (!length(etiquetas)) etiquetas <- rep(NA_character_, length(nuevos))
  sin <- is.na(etiquetas) | !nzchar(etiquetas)
  etiquetas[sin] <- nuevos[sin]
  .code_label_signature(stats::setNames(etiquetas, nuevos))
}

# Nombre de la lista de cada padre. Si los que comparten catálogo agregan los
# mismos códigos con las mismas etiquetas (o ninguno), siguen compartiendo
# `<lista>_recod`. Si difieren, cada uno recibe `lst_<parent>_recod`, el nombre
# que ya da la reparación del proyecto (`.pulso_recod_list_names()`).
# `ocupadas`: listas que usa cualquier otra pregunta del formulario; tomarlas
# le reescribiría sus opciones.
.codif_nombres_lista_recod <- function(parents, listas, firmas, ocupadas = character(0)) {
  sin_lista <- is.na(listas) | !nzchar(listas)
  comun <- ifelse(sin_lista, NA_character_, paste0(listas, "_recod"))
  difiere <- !sin_lista & vapply(listas, function(l) {
    length(unique(firmas[!is.na(listas) & listas == l])) > 1L
  }, logical(1))
  out <- comun
  for (i in which(difiere)) {
    propio <- base <- paste0("lst_", parents[i], "_recod")
    n <- 1L
    # Otra pregunta puede usar una lista que ya se llama `lst_<parent>`.
    while (propio %in% c(ocupadas, out[!difiere | seq_along(out) < i])) {
      n <- n + 1L
      propio <- paste0(base, "_", n)
    }
    out[i] <- propio
  }
  unname(out)
}

# Agrega las `<parent>_recod` de select_multiple y select_one con su lista.
# `padres`: lista de list(parent, kind, tokens, labels, known).
.codif_agregar_padres_recod <- function(survey, choices, padres, lab_col_s, lab_col_c, choices_order) {
  nombres <- listas_nuevas <- list(multiple = character(0), one = character(0))
  if (length(padres)) {
    parents <- vapply(padres, function(p) p$parent, character(1))
    listas <- vapply(parents, function(p) {
      .extract_listname(as.character(survey$type[match(p, survey$name)]))
    }, character(1), USE.NAMES = FALSE)
    # Las recodificadas de la ronda anterior no ocupan: se vuelven a escribir.
    ajenas <- !as.character(survey$name) %in% paste0(parents, "_recod")
    ocupadas <- vapply(as.character(survey$type[ajenas]), .extract_listname, character(1), USE.NAMES = FALSE)
    firmas <- vapply(padres, .codif_firma_codigos_nuevos, character(1))
    destino <- .codif_nombres_lista_recod(parents, listas, firmas, ocupadas)

    for (i in seq_along(padres)) {
      p <- padres[[i]]
      res <- .add_recoded_q(
        survey, choices,
        base_name = p$parent, kind = p$kind,
        list_name_hint = if (is.na(destino[i])) NULL else destino[i],
        tokens_from_data = p$tokens, labels_from_data = p$labels,
        lab_col_s = lab_col_s, lab_col_c = lab_col_c, choices_order = choices_order,
        insert_below_original = TRUE, copy_from_original = TRUE
      )
      survey  <- res$survey
      choices <- res$choices
      nombres[[p$kind]] <- c(nombres[[p$kind]], res$new_name)
      listas_nuevas[[p$kind]] <- c(listas_nuevas[[p$kind]], res$list_name)
    }

    # Al volver a aplicar sobre un formulario ya adaptado, la lista de la ronda
    # anterior puede quedar sin ninguna pregunta que la use.
    con_lista <- !is.na(listas)
    choices <- .pulso_recod_drop_orphan_lists(
      survey, choices,
      setdiff(c(paste0(listas[con_lista], "_recod"), paste0("lst_", parents[con_lista], "_recod")), destino)
    )$choices
  }
  list(survey = survey, choices = choices, new_names = nombres, new_lists = listas_nuevas)
}
