# ¿Una opción es el "Otro" de su pregunta? Regla única por el rótulo (A4 de la segunda pasada de Procesamiento).
#
# Antes la regla vivía repetida: el motor marcaba como sugeridos los rótulos con "otro" y los códigos 70, 95, 98 y 99
# (`es_otros_sugerido` de `.opciones_sm`), y el front volvía a leer el rótulo con su propia expresión (`rotuloEsOtro`,
# modeloUnidades.ts). Los códigos 98 y 99 suelen ser "No sabe" y "No responde", así que esa sugerencia sirve para
# preseleccionar la dummy en el selector, no para decir que la pregunta tiene un "Otro". Aquí va la lectura por el
# rótulo, la que usa el filtro "Cerradas con Otro", y el motor la publica en cada opción (`es_otros_por_rotulo`).
#
# Cuenta como "Otro" un rótulo que es solo "Otro" ("Otros", "Otra:", "Other", "Otro(a)", "Otros/as") o que nombra
# un otro y pide especificar ("Otro, especifique", "Otros (detallar)", "Otra: ¿cuál?", "Especifique otro",
# "Otro (indique)", "Other, please describe"). "Otro pariente" o "Encuestado u otro miembro del hogar" tienen
# contenido propio y no cuentan; "¿Cuál?" solo o "Sí, especificar" (piden detalle sin nombrar un otro), tampoco.

.CODIF_ROTULO_SOLO_OTRO <- "^(otro|otra|otros|otras|other|others)(\\s*[(/]\\s*(a|as|o|os)\\s*\\)?)?[[:space:],.:;()-]*$"
.CODIF_ROTULO_ESPECIFICAR <- "especifi|specify|detall|\\bcual\\b|\\bindi(que|quen|car|ca)\\b|\\bmencion(e|en|ar)\\b|\\bprecis(e|en|ar)\\b|describ"
.CODIF_ROTULO_NOMBRA_OTRO <- "\\b(other|others|otro|otra|otros|otras)\\b"

#' ¿El rótulo de una opción es el de un "Otro"?
#' @keywords internal
.codif_rotulo_es_otro <- function(label) {
  x <- as.character(label %||% "")
  x[is.na(x)] <- ""
  x <- gsub("<[^>]+>", "", x)                       # rótulos con marcado (negritas de Kobo)
  x <- tolower(trimws(iconv(x, from = "UTF-8", to = "ASCII//TRANSLIT", sub = "")))
  x <- gsub("[\"'`^~]", "", x)                      # restos de la transliteración de tildes
  grepl(.CODIF_ROTULO_SOLO_OTRO, x, perl = TRUE) |
    (grepl(.CODIF_ROTULO_ESPECIFICAR, x, perl = TRUE) & grepl(.CODIF_ROTULO_NOMBRA_OTRO, x, perl = TRUE))
}

#' Opciones de una pregunta de opción única, con la marca de "Otro" por su rótulo
#'
#' Una de opción única no tiene dummies: basta el código, el rótulo y la marca, para que "Cerradas con Otro" la cuente
#' aunque el motor no le proponga un texto por su nombre (DWE06_land en RMS).
#' @keywords internal
.codif_opciones_so <- function(list_name, inst) {
  list_name <- as.character(list_name %||% "")[1]
  if (is.na(list_name) || !nzchar(list_name)) return(list())
  ch <- .codif_choice_rows(inst, list_name)
  if (!nrow(ch)) return(list())
  lbls <- .codif_choice_labels(ch)
  marca <- .codif_rotulo_es_otro(lbls)
  lapply(seq_len(nrow(ch)), function(i) {
    list(codigo = as.character(ch$name[i]), label = lbls[i], es_otros_por_rotulo = isTRUE(marca[i]))
  })
}

# ---- Cuál de las opciones de una múltiple es su "Otro" ----------------------
#
# Emparejar una múltiple con su texto guarda también qué opción es el "Otro"
# (`other_dummy_col`): al aplicar, esa opción se desmarca de quien escribió un
# texto que recibió un código. La sugerencia tomaba la primera opción cuyo
# rótulo contuviera "otro", "otros" o "especific", o un código 70, 95, 98 o 99.
# "Verduras, frutas, entre otros" ganaba a "Otro, especifique" si iba antes, y
# "No sabe" si llevaba el 99: al aplicar se desmarcaba una respuesta válida.

#' Cuánto se parece cada opción a un "Otro" (0 = nada).
#'
#' 3: es solo "Otro" o empieza nombrándolo y pide especificar. 2: nombra un otro
#' y pide especificar, o su código es el de Kobo (`other`). 1: empieza por "Otro"
#' con contenido propio ("Otro motivo", "Otro familiar", "Otros Other").
#' @keywords internal
.codif_parecido_a_otro <- function(codes, labels) {
  codes <- tolower(trimws(as.character(codes)))
  labels <- as.character(labels %||% rep("", length(codes)))
  labels[is.na(labels)] <- ""
  x <- trimws(gsub("^[^a-z]+", "", .normalize_text(gsub("<[^>]+>", "", labels))))
  empieza <- grepl("^(otro|otra|otros|otras|other|others)\\b", x, perl = TRUE)
  rotulo <- .codif_rotulo_es_otro(labels)
  p <- integer(length(codes))
  p[empieza] <- 1L
  p[rotulo | codes %in% c("other", "others", "otro", "otra", "otros", "otras")] <- 2L
  p[rotulo & (empieza | grepl("^(especifi|specify|detall|indi|mencion|precis|describ)", x))] <- 3L
  p
}

#' La opción que se sugiere como "Otro", o "" si ninguna lo es con claridad.
#'
#' Dos opciones que solo empiezan por "Otro" ("Otro familiar", "Otro vecino") no
#' permiten decidir: la elige el analista.
#' @keywords internal
.codif_codigo_otro_sugerido <- function(codes, labels) {
  codes <- as.character(codes)
  p <- .codif_parecido_a_otro(codes, labels)
  if (!length(p) || max(p) == 0L) return("")
  mejores <- codes[p == max(p)]
  if (max(p) == 1L && length(mejores) > 1L) return("")
  mejores[1]
}

#' Códigos que se desmarcan al aplicar cuando el texto recibió un código.
#'
#' La opción enlazada manda. Sin enlace (plantillas hechas a mano), la que se
#' sugeriría.
#' @keywords internal
.codif_codigos_otro_al_aplicar <- function(codes, labels, enlazado = "") {
  codes <- as.character(codes)
  enlazado <- as.character(enlazado %||% "")[1]
  if (!is.na(enlazado) && enlazado %in% codes) return(enlazado)
  sug <- .codif_codigo_otro_sugerido(codes, labels)
  if (nzchar(sug)) sug else character(0)
}

#' Código de "Otro" enlazado a una múltiple en el xlsx de familias, o "".
#' @keywords internal
.codif_otro_enlazado_en_familias <- function(parent, path_familias) {
  if (is.null(path_familias) || !file.exists(path_familias)) return("")
  fam <- tryCatch(suppressMessages(readxl::read_excel(path_familias, col_types = "text")), error = function(e) NULL)
  if (is.null(fam) || !all(c("parent", "other_dummy_col") %in% names(fam))) return("")
  i <- which(fam$parent == parent)[1]
  if (is.na(i)) return("")
  .codif_sm_codigo_de_dummy(fam$other_dummy_col[i], parent)
}

#' Código con que el formulario abre el texto (`selected(${p}, '96')`), o "".
#' @keywords internal
.codif_codigo_que_abre_texto <- function(inst, parent, text_col) {
  survey <- (inst %||% list())$survey %||% (inst %||% list())$survey_raw
  if (!is.data.frame(survey) || !"name" %in% names(survey)) return("")
  col <- names(survey)[match(TRUE, tolower(names(survey)) %in% c("relevant", "relevance"))]
  i <- match(text_col, as.character(survey$name))
  if (is.na(col) || is.na(i)) return("")
  cod <- .codif_extract_trigger_code(survey[[col]][i], parent)
  if (is.na(cod)) "" else cod
}

#' Revisa los enlaces de "Otro" que guardó la regla anterior.
#'
#' Solo toca filas sin una elección registrada (`other_dummy_explicit`). Si el
#' formulario abre el texto con la opción enlazada, el enlace es bueno. Si no, y
#' otra opción es más claramente el "Otro", pasa a esa. Si ninguna lo es, el
#' enlace no cambia y queda el aviso para que el analista lo confirme.
#' `other_dummy_aviso` guarda qué pasó hasta que se elija una opción.
#' @keywords internal
.codif_corregir_enlaces_otro <- function(sid, draft, data_df = NULL, source = NULL) {
  txt <- function(x) { x <- as.character(x %||% "")[1]; if (is.na(x)) "" else x }
  rows <- draft$rows %||% list()
  dudosas <- which(vapply(rows, function(r) {
    identical(txt(r$tipo), "select_multiple") && nzchar(txt(r$text_col)) && nzchar(txt(r$other_dummy_col)) &&
      !isTRUE(r$other_dummy_explicit) && is.null(r$other_dummy_aviso)
  }, logical(1)))
  if (!length(dudosas)) return(draft)
  inst <- tryCatch(codif_inst_cached(sid, source), error = function(e) NULL)
  if (is.null(inst)) return(draft)
  cambio <- FALSE
  for (i in dudosas) {
    r <- rows[[i]]
    parent <- txt(r$parent)
    ch <- .codif_choice_rows(inst, txt(r$list_norm))
    if (!nrow(ch)) next
    codes <- as.character(ch$name)
    labels <- .codif_choice_labels(ch)
    actual <- .codif_sm_codigo_de_dummy(r$other_dummy_col, parent)
    j <- match(actual, codes)
    p <- .codif_parecido_a_otro(codes, labels)
    if (is.na(j) || p[j] >= 2L) next
    abre <- .codif_codigo_que_abre_texto(inst, parent, txt(r$text_col))
    if (identical(abre, actual)) next
    sug <- .codif_codigo_otro_sugerido(codes, labels)
    destino <- if (abre %in% codes) abre else if (nzchar(sug) && p[match(sug, codes)] > p[j]) sug else ""
    if (nzchar(destino)) {
      rows[[i]]$other_dummy_col <- .codif_sm_dummy_efectiva(paste0(parent, "/", destino), parent, data_df)
      rows[[i]]$other_dummy_aviso <- list(tipo = "corregido", antes = labels[j], ahora = labels[match(destino, codes)])
    } else if (p[j] == 0L) {
      rows[[i]]$other_dummy_aviso <- list(tipo = "por_revisar", antes = labels[j], ahora = labels[j])
    } else next
    cambio <- TRUE
  }
  if (cambio) {
    draft$rows <- rows
    draft$updated_at <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
    codif_set(sid, "familias_draft", draft, source = source)
  }
  draft
}
