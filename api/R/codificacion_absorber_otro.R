# Los códigos de un "Otro" que se codificó suelto pasan a su pregunta al unirlos.
#
# Caso real (10-12): un analista codificó el texto de "Otro, especifique" como
# pregunta abierta, con sus propios códigos, y después lo emparejó con su
# pregunta cerrada en Preguntas. Los códigos quedaban guardados bajo el texto
# (`grupos_recod[[texto]]`) y la cerrada sin ninguno. Al aplicar salían las dos
# cosas: la cerrada recodificada sin sus textos y además `<texto>_recod` con
# los códigos, es decir, todo duplicado.
#
# Regla: una vez que el texto es el `text_col` de una cerrada, sus códigos son
# de la cerrada. Se trasladan (un código con el nombre de una opción de la
# pregunta se junta con esa opción; uno con un número ocupado recibe el
# siguiente libre) y el texto queda sin códigos propios ni marca de
# codificación. Es idempotente: corre al unir, al leer las preguntas y antes de
# aplicar, así también se arreglan los proyectos que ya quedaron así.

.codif_rotulo_norm <- function(x) {
  x <- .normalize_text(as.character(x %||% ""))
  x <- gsub("[^a-z0-9]+", " ", tolower(x))
  trimws(gsub("\\s+", " ", x))
}

.codif_codigo_siguiente <- function(usados) {
  n <- suppressWarnings(as.integer(usados))
  n <- n[!is.na(n)]
  if (!length(n)) return("1")
  propios <- n[n < 70L]
  cand <- max(if (length(propios)) propios else n) + 1L
  # Los especiales (70 en adelante) también cuentan como ocupados.
  while (as.character(cand) %in% as.character(usados)) cand <- cand + 1L
  as.character(cand)
}

#' Junta los códigos del texto de un "Otro" con los de su pregunta cerrada.
#'
#' @param madre Grupos guardados de la cerrada.
#' @param texto Grupos guardados del texto.
#' @param opciones Opciones de la cerrada: vector `codigo = rotulo`.
#' @param varios `TRUE` en una múltiple (una respuesta puede llevar varios
#'   códigos). En una única manda lo codificado en el texto.
#' @keywords internal
.codif_unir_grupos_del_texto <- function(madre, texto, opciones = character(0), varios = FALSE) {
  madre <- madre %||% list()
  propios <- Filter(function(g) !identical(as.character(g$origen %||% "nuevo"), "existente"), texto %||% list())
  if (!length(propios)) return(madre)
  claves <- function(g) as.character(unlist(g$respuestas %||% list(), use.names = FALSE))
  del_texto <- unique(unlist(lapply(propios, claves), use.names = FALSE))
  if (!isTRUE(varios)) {
    madre <- lapply(madre, function(g) {
      g$respuestas <- as.list(setdiff(claves(g), del_texto))
      g
    })
  }
  cod_opciones <- names(opciones) %||% character(0)
  rot_opciones <- .codif_rotulo_norm(unname(opciones))
  for (g in propios) {
    rot <- .codif_rotulo_norm(g$etiqueta)
    codigos <- vapply(madre, function(x) as.character(x$codigo %||% ""), character(1))
    rotulos <- vapply(madre, function(x) .codif_rotulo_norm(x$etiqueta), character(1))
    i <- if (nzchar(rot)) match(rot, rotulos) else NA_integer_
    if (is.na(i) && nzchar(rot) && rot %in% rot_opciones) {
      # Se llama como una opción que la cerrada aún no tiene guardada: es esa opción.
      cod <- cod_opciones[match(rot, rot_opciones)]
      i <- match(cod, codigos)
      if (is.na(i)) {
        madre[[length(madre) + 1L]] <- list(id = paste0("ex_", cod), codigo = cod,
                                             etiqueta = unname(opciones[[cod]]), respuestas = list(),
                                             origen = "existente")
        i <- length(madre)
      }
    }
    if (!is.na(i)) {
      madre[[i]]$respuestas <- as.list(unique(c(claves(madre[[i]]), claves(g))))
      next
    }
    cod <- as.character(g$codigo %||% "")
    usados <- c(codigos, cod_opciones)
    if (!nzchar(cod) || cod %in% usados) cod <- .codif_codigo_siguiente(usados)
    ids <- vapply(madre, function(x) as.character(x$id %||% ""), character(1))
    id <- as.character(g$id %||% paste0("g_", cod))
    if (id %in% ids) id <- paste0(id, "_t")
    nuevo <- g
    nuevo$id <- id
    nuevo$codigo <- cod
    nuevo$origen <- "nuevo"
    nuevo$respuestas <- as.list(claves(g))
    madre[[length(madre) + 1L]] <- nuevo
  }
  madre
}

#' Traslada a su cerrada los códigos guardados bajo un texto que ya está unido a ella.
#'
#' Devuelve los textos trasladados (vacío si no había nada que mover).
#' @keywords internal
codif_absorber_codigos_del_otro <- function(sid, source = NULL, draft = NULL) {
  draft <- draft %||% codif_get(sid, "familias_draft", source = source)
  rows <- (draft %||% list())$rows %||% list()
  if (!length(rows)) return(character(0))
  grupos_map <- codif_get(sid, "grupos_recod", source = source) %||% list()
  if (!length(grupos_map)) return(character(0))
  inst <- tryCatch(codif_inst_cached(sid, source), error = function(e) NULL)
  movidos <- character(0)
  for (r in rows) {
    parent <- as.character(r$parent %||% "")[1]
    tc <- as.character(r$text_col %||% "")[1]
    tipo <- as.character(r$tipo %||% "")[1]
    if (is.na(tc) || !nzchar(tc) || identical(tc, parent) || !tipo %in% c("select_one", "select_multiple")) next
    del_texto <- grupos_map[[tc]] %||% list()
    if (!length(del_texto)) next
    modo_so <- tolower(as.character(r$modo_so %||% "")[1])
    # En modo hijo el texto tiene su propio catálogo: no se funde con las opciones.
    hijo <- identical(tipo, "select_one") && identical(modo_so, "hijo")
    opciones <- if (!hijo && !is.null(inst)) {
      tryCatch(.choices_lookup(inst, as.character(r$list_norm %||% "")), error = function(e) character(0))
    } else character(0)
    grupos_map[[parent]] <- .codif_unir_grupos_del_texto(
      grupos_map[[parent]], del_texto, opciones, varios = identical(tipo, "select_multiple")
    )
    grupos_map[[tc]] <- NULL
    movidos <- c(movidos, tc)
  }
  if (!length(movidos)) return(character(0))
  codif_set(sid, "grupos_recod", grupos_map, source = source)
  recod <- codif_get(sid, "respuestas_recod", source = source) %||% list()
  for (p in names(grupos_map)) {
    recod[[p]] <- as.list(unique(unlist(lapply(grupos_map[[p]], function(g) {
      as.character(unlist(g$respuestas %||% list(), use.names = FALSE))
    }), use.names = FALSE)))
  }
  for (tc in movidos) recod[[tc]] <- NULL
  codif_set(sid, "respuestas_recod", recod, source = source)
  # El texto se codifica dentro de su pregunta: deja de estar marcado por su cuenta.
  marcadas <- codif_get(sid, "marcadas", source = source) %||% list()
  for (tc in movidos) marcadas[[tc]] <- NULL
  codif_set(sid, "marcadas", marcadas, source = source)
  movidos
}
