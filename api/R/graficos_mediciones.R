# =============================================================================
# graficos_mediciones.R: resultados de mediciones anteriores, por pregunta y público (ADR 0171)
# =============================================================================
#
# Un estudio que se repite compara su resultado con los de mediciones anteriores. De esas mediciones el proyecto guarda SOLO
# los resultados (porcentaje y casos de cada público), nunca las respuestas: así una medición de la que solo queda el
# informe publicado y otra de la que se tiene la base ocupan el mismo lugar y se dibujan igual.
#
# Forma guardada en `cfg$informe$mediciones` (con los demás datos del informe, graficos_informe_datos.R):
#
#   list(
#     rotulo_actual = "2026",
#     preguntas  = list(list(id, variable, corte = "3,4", indicador = "", rotulo = "")),
#     publicos   = list(`<clave>` = FALSE),            # públicos que no van en las láminas (el total, apagado de fábrica)
#     anteriores = list(list(
#       id, rotulo = "2024", origen = "escrita" | "pulso" | "sav" | "estudio", fuente = "estudio.pulso",
#       detalles = list(`<pregunta>` = list(texto, opciones = 5, sin_equivalente = c("..."), mostrar = TRUE | FALSE)),
#       cifras   = list(list(pregunta, publico, n, valor = 76) | list(pregunta, publico, n, opciones = list(`3` = 41.2)))
#     ))
#   )
#
# Un resultado escrito es una cifra (`valor`). Uno leído de una base guarda el porcentaje de cada respuesta de la escala
# ACTUAL (`opciones`): si cambian las respuestas que se suman, se vuelve a sumar sin leer otra vez la base.
#
# La clave de un público es la de su base, o `base|variable=código` cuando los públicos salen de una variable: se
# empareja por identificador, nunca por el rótulo. La cifra de cada público sale de `.radar_mb_pct()`, la misma de los
# demás gráficos entre públicos: denominador = respuestas válidas de la pregunta en ese público, con ponderación.

.MED_ORIGENES <- c("escrita", "pulso", "sav", "estudio")
.MED_MAX <- 12L

.med_abortar <- function(...) stop_api(400, "E_MEDICIONES_INVALIDAS", sprintf(...))

# --- Forma guardada -------------------------------------------------------------------------------------------------

#' Una cifra de 0 a 100, o `NULL` si viene vacía
#' @keywords internal
.med_porcentaje <- function(x, donde) {
  if (is.null(x) || !length(x) || is.na(x[[1]]) || identical(trimws(as.character(x[[1]])), "")) return(NULL)
  v <- suppressWarnings(as.numeric(x[[1]]))
  if (!is.finite(v) || v < 0 || v > 100) .med_abortar("%s: la cifra va de 0 a 100.", donde)
  v
}

#' Casos de un resultado: entero positivo, o `NULL` si no se conocen
#' @keywords internal
.med_casos <- function(x, donde) {
  if (is.null(x) || !length(x) || is.na(x[[1]]) || identical(trimws(as.character(x[[1]])), "")) return(NULL)
  v <- suppressWarnings(as.numeric(x[[1]]))
  if (!is.finite(v) || v < 0 || v != round(v)) .med_abortar("%s: los casos van en un número entero.", donde)
  as.integer(v)
}

#' Identificador válido y sin repetir
#' @keywords internal
.med_id <- function(x, vistos, que) {
  id <- .informe_chr1(x)
  if (!grepl("^[A-Za-z0-9_-]+$", id)) .med_abortar("%s: el identificador \"%s\" no es válido.", que, id)
  if (id %in% vistos) .med_abortar("%s: el identificador \"%s\" está dos veces.", que, id)
  id
}

#' Lo que se sabe de una pregunta en una medición: su texto, su escala y si se dibuja
#' @keywords internal
.med_detalle_normalizar <- function(d, donde) {
  if (!is.list(d)) return(NULL)
  out <- list()
  if (nzchar(.informe_chr1(d$texto))) out$texto <- .informe_chr1(d$texto)
  op <- .med_casos(d$opciones, donde)
  if (!is.null(op)) {
    if (op < 2L || op > 20L) .med_abortar("%s: las opciones de la escala van de 2 a 20.", donde)
    out$opciones <- op
  }
  se <- trimws(as.character(unlist(d$sin_equivalente %||% list()))); se <- se[!is.na(se) & nzchar(se)]
  if (length(se)) out$sin_equivalente <- as.list(se)
  ns <- suppressWarnings(as.numeric(d$no_sustantivas %||% NA)); if (length(ns) == 1L && is.finite(ns)) out$no_sustantivas <- ns
  if (is.logical(d$ponderada) && length(d$ponderada) == 1L && !is.na(d$ponderada)) out$ponderada <- d$ponderada
  resp <- Filter(nzchar, lapply(as.list(d$respuestas), .informe_chr1))   # cómo se llamaba entonces cada respuesta de la actual
  if (length(resp) && length(names(resp))) out$respuestas <- resp
  if (is.logical(d$mostrar) && length(d$mostrar) == 1L && !is.na(d$mostrar)) out$mostrar <- d$mostrar
  if (length(out)) out else NULL
}

#' Normaliza las mediciones; `NULL` si no hay ninguna ni preguntas elegidas. Lo que no se entiende falla con su causa.
#' @keywords internal
.med_normalizar <- function(x) {
  if (!is.list(x) || !length(x)) return(NULL)
  ids <- character(0)
  preguntas <- lapply(x$preguntas %||% list(), function(p) {
    id <- .med_id(p$id, ids, "Pregunta comparada"); ids <<- c(ids, id)
    variable <- .informe_chr1(p$variable)
    if (!nzchar(variable)) .med_abortar("Una pregunta comparada no dice qué variable es.")
    list(id = id, variable = variable, corte = paste(.radar_mb_codigos(unlist(p$corte)), collapse = ","),
         indicador = .informe_chr1(p$indicador), rotulo = .informe_chr1(p$rotulo))
  })
  ant_ids <- character(0)
  anteriores <- lapply(x$anteriores %||% list(), function(m) {
    id <- .med_id(m$id, ant_ids, "Medición anterior"); ant_ids <<- c(ant_ids, id)
    rotulo <- .informe_chr1(m$rotulo)
    if (!nzchar(rotulo)) .med_abortar("Cada medición necesita un nombre, por ejemplo el año o el trimestre.")
    origen <- .informe_chr1(m$origen); if (!nzchar(origen)) origen <- "escrita"
    if (!origen %in% .MED_ORIGENES) .med_abortar("Medición \"%s\": el origen \"%s\" no se conoce.", rotulo, origen)
    detalles <- list()
    for (k in names(m$detalles %||% list())) {
      d <- .med_detalle_normalizar(m$detalles[[k]], sprintf("Medición \"%s\"", rotulo))
      if (!is.null(d) && k %in% ids) detalles[[k]] <- d
    }
    vistas <- character(0); cifras <- list()
    for (c_ in m$cifras %||% list()) {
      preg <- .informe_chr1(c_$pregunta); pub <- .informe_chr1(c_$publico); donde <- sprintf("Medición \"%s\"", rotulo)
      if (!preg %in% ids || !nzchar(pub)) next   # la pregunta se quitó de la comparación: sus cifras se van con ella
      llave <- paste(preg, pub, sep = "\r")
      if (llave %in% vistas) .med_abortar("%s: hay dos cifras del mismo público en una pregunta.", donde)
      vistas <- c(vistas, llave)
      n <- .med_casos(c_$n, donde); fila <- list(pregunta = preg, publico = pub)
      op <- c_$opciones
      if (is.list(op) && length(op)) {
        if (is.null(names(op)) || any(!nzchar(names(op)))) .med_abortar("%s: falta el código de una respuesta.", donde)
        fila$opciones <- lapply(op, function(v) .med_porcentaje(v, donde) %||% 0)
      } else {
        v <- .med_porcentaje(c_$valor, donde)
        if (is.null(v) && is.null(n)) next
        fila$valor <- v
      }
      if (!is.null(n)) fila$n <- n
      cifras[[length(cifras) + 1L]] <- fila
    }
    out <- list(id = id, rotulo = rotulo, origen = origen, fuente = .informe_chr1(m$fuente))
    if (length(detalles)) out$detalles <- detalles
    out$cifras <- cifras
    out
  })
  if (length(anteriores) > .MED_MAX) .med_abortar("Van hasta %d mediciones anteriores.", .MED_MAX)
  rot <- vapply(anteriores, `[[`, "", "rotulo"); actual <- .informe_chr1(x$rotulo_actual)
  rep_ <- c(rot, if (nzchar(actual)) actual); rep_ <- unique(rep_[duplicated(rep_)])
  if (length(rep_)) .med_abortar("Dos mediciones se llaman \"%s\".", rep_[1])
  # Los años van en su orden; con otros nombres ("Línea de base", "Abril 2025") rige el orden que pone el analista.
  if (length(rot) && all(grepl("^\\d{4}$", rot))) anteriores <- anteriores[order(rot, method = "radix")]
  pubs <- Filter(function(v) is.logical(v) && length(v) == 1L && !is.na(v), as.list(x$publicos %||% list()))
  if (!length(preguntas) && !length(anteriores) && !nzchar(actual)) return(NULL)
  out <- list(rotulo_actual = actual, preguntas = preguntas, anteriores = anteriores)
  if (length(pubs)) out$publicos <- pubs
  out
}

# --- Públicos y preguntas del estudio -------------------------------------------------------------------------------

#' Los públicos que se comparan: cada base o, si el informe los separa por una variable, cada categoría y el total
#'
#' @param minimo Categorías desde las que una base se separa por la variable. En una edición basta una: su filtro puede dejar
#'   un solo público, que conserva su clave.
#' Una base que se usó como medición anterior (`origen = "estudio"`) no es un público de la actual.
#' @return Lista de `list(clave, base, rotulo, variable, codigo, total)`.
#' @keywords internal
.med_publicos <- function(sources, publicos_informe = NULL, sin_bases = character(0), minimo = 2L) {
  ds <- sources$data_sources %||% list(); bases <- setdiff(names(ds), sin_bases)
  rotulo_base <- stats::setNames(.panorama_rotulo_publico(bases, bases), bases)
  pub <- if (identical(publicos_informe$origen, "variable")) publicos_informe else NULL
  out <- list()
  for (b in bases) {
    dat <- ds[[b]]
    if (!is.data.frame(dat)) next
    v <- pub$variable %||% ""
    por_variable <- nzchar(v) && v %in% names(dat) && (!nzchar(pub$base %||% "") || identical(pub$base, b))
    cats <- if (por_variable) .informe_categorias(dat, sources$inst_sources[[b]], v) else NULL
    if (is.null(cats) || nrow(cats) < minimo) {
      out[[length(out) + 1L]] <- list(clave = b, base = b, rotulo = unname(rotulo_base[b]), variable = "", codigo = "", total = FALSE)
      next
    }
    for (i in seq_len(nrow(cats))) {
      out[[length(out) + 1L]] <- list(clave = sprintf("%s|%s=%s", b, v, cats$codigo[i]), base = b, rotulo = cats$rotulo[i],
                                      variable = v, codigo = cats$codigo[i], total = FALSE)
    }
    rot <- if (length(bases) > 1L) sprintf("Total de %s", .base_rotulo_minuscula(unname(rotulo_base[b]))) else "Total"
    out[[length(out) + 1L]] <- list(clave = b, base = b, rotulo = rot, variable = "", codigo = "", total = TRUE)
  }
  # Dos públicos con el mismo nombre serían un solo panel: cada uno dice su base.
  rot <- vapply(out, `[[`, "", "rotulo"); rep_ <- rot %in% rot[duplicated(rot)]
  for (i in which(rep_)) out[[i]]$rotulo <- sprintf("%s (%s)", rot[i], out[[i]]$base)
  out
}

#' Casos de un público
#' @keywords internal
.med_datos_de <- function(publico, sources) {
  dat <- sources$data_sources[[publico$base]]
  if (!nzchar(publico$variable)) return(dat)
  x <- as.character(dat[[publico$variable]]); sub <- dat[!is.na(x) & x == publico$codigo, , drop = FALSE]
  attr(sub, "var_peso") <- attr(dat, "var_peso", exact = TRUE)
  sub
}

#' Opciones de una pregunta: código, rótulo y si es un nivel de la escala ("No sabe" no lo es)
#' @keywords internal
.med_opciones <- function(inst, variable) {
  op <- .explorar_map_choices(variable, inst)
  if (!length(op)) return(data.frame(codigo = character(0), rotulo = character(0), sustantiva = logical(0)))
  data.frame(codigo = names(op), rotulo = unname(op), sustantiva = !.graficos_no_sustantivos(names(op), unname(op)),
             stringsAsFactors = FALSE)
}

#' Columnas de marca de una pregunta de opción múltiple
#' @keywords internal
.med_marcas <- function(dat, variable) {
  nm <- names(dat)
  nm <- nm[(startsWith(nm, paste0(variable, ".")) | startsWith(nm, paste0(variable, "/"))) & !grepl("[./]", substring(nm, nchar(variable) + 2L))]
  nm[vapply(dat[nm], function(z) all(as.character(z) %in% c("0", "1", "TRUE", "FALSE", "", NA)), TRUE)]
}

#' ¿Dos bases preguntan lo mismo con ese nombre? El código de cada opción en la segunda, o `NULL`
#'
#' "p1" puede ser otra pregunta en otra base, o la misma escala con los códigos al revés: decide el texto, no el nombre.
#' @keywords internal
.med_misma_pregunta <- function(a, b) {
  if (!identical(a$tipo, b$tipo) || sum(a$opciones$sustantiva) != sum(b$opciones$sustantiva)) return(NULL)
  if (!identical(.med_clave_texto(a$rotulo), .med_clave_texto(b$rotulo)) && .med_parecido(a$rotulo, b$rotulo) < .MED_PARECIDO_MIN) return(NULL)
  i <- match(.med_clave_texto(a$opciones$rotulo), .med_clave_texto(b$opciones$rotulo))
  if (anyNA(i[a$opciones$sustantiva]) || anyDuplicated(i[!is.na(i)])) return(NULL)
  stats::setNames(b$opciones$codigo[i], a$opciones$codigo)
}

#' Los códigos de unas opciones en una base
#' @keywords internal
.med_codigos_en <- function(pregunta, base, codigos) {
  m <- pregunta$codigos[[base]]
  if (is.null(m)) return(codigos)
  x <- unname(m[codigos]); x[!is.na(x)]
}

#' ¿Los casos de una base pesan distinto?
#' @keywords internal
.med_ponderada <- function(dat) length(unique(round(.radar_mb_pesos(dat), 8))) > 1L

#' Porcentaje de casos en opciones que no son un nivel de la escala ("No sabe"), sin ponderar
#' @keywords internal
.med_no_sustantivas <- function(dat, pregunta) {
  ns <- pregunta$opciones$codigo[!pregunta$opciones$sustantiva]
  if (!identical(pregunta$tipo, "una") || !length(ns)) return(0)
  x <- as.character(dat[[pregunta$variable]]); x <- x[!is.na(x) & nzchar(trimws(x))]
  if (length(x)) round(100 * mean(x %in% ns), 1) else 0
}

#' Las preguntas de opción única y múltiple del estudio, una por identificador
#' @return Lista nombrada de `list(variable, rotulo, tipo = "una" | "varias", opciones, bases, codigos, no_sustantivas)`: una base cuya pregunta es otra no entra en
#'   `bases`, y `codigos` traduce los de una base que usa otros.
#' @keywords internal
.med_preguntas <- function(sources, sin_bases = character(0)) {
  out <- list()
  for (b in setdiff(names(sources$data_sources %||% list()), sin_bases)) {
    dat <- sources$data_sources[[b]]; inst <- sources$inst_sources[[b]]; sv <- (inst %||% list())$survey
    if (!is.data.frame(dat) || !is.data.frame(sv) || !all(c("name", "type") %in% names(sv))) next
    una <- as.character(.informe_preguntas_de_una_opcion(sv, names(dat))$name)
    varias <- as.character(sv$name)[grepl("^select_multiple\\b", trimws(as.character(sv$type)))]
    varias <- varias[!is.na(varias) & !startsWith(varias, "__")]
    varias <- varias[vapply(varias, function(v) length(.med_marcas(dat, v)) > 0L, TRUE)]
    orden <- as.character(sv$name); orden <- orden[orden %in% c(una, varias)]
    for (v in unique(orden)) {
      op <- .med_opciones(inst, v)
      if (nrow(op) < 2L) next
      nueva <- list(variable = v, rotulo = .graficos_clean_dynamic_label(.regla_preguntas_rotulo(inst, v)),
                    tipo = if (v %in% una) "una" else "varias", opciones = op, bases = b, codigos = list())
      nueva$no_sustantivas <- .med_no_sustantivas(dat, nueva); nueva$ponderada <- .med_ponderada(dat)
      if (is.null(out[[v]])) { out[[v]] <- nueva; next }
      mapa <- .med_misma_pregunta(out[[v]], nueva)
      if (is.null(mapa)) next
      out[[v]]$bases <- c(out[[v]]$bases, b); out[[v]]$codigos[[b]] <- mapa
      out[[v]]$ponderada <- out[[v]]$ponderada || nueva$ponderada
      out[[v]]$no_sustantivas <- max(out[[v]]$no_sustantivas, nueva$no_sustantivas)
    }
  }
  out
}

#' Respuestas que se suman, propuestas para una pregunta: las dos favorables de una escala o el "Sí"; si no se sabe, ninguna
#' @keywords internal
.med_corte_sugerido <- function(p) {
  op <- p$opciones[p$opciones$sustantiva, , drop = FALSE]
  if (!identical(p$tipo, "una") || nrow(op) < 2L) return("")
  if (nrow(op) == 2L) {
    si <- op$codigo[.med_clave_texto(op$rotulo) == "si"]
    return(if (length(si) == 1L) si else "")
  }
  sentido <- .escala_arm_sentido(op$rotulo)
  if (nrow(op) < 4L || length(sentido) != 1L || is.na(sentido)) return("")
  paste(if (identical(sentido, "positivo_negativo")) utils::head(op$codigo, 2L) else utils::tail(op$codigo, 2L), collapse = ",")
}

# --- Cálculo ----------------------------------------------------------------------------------------------------------

#' El resultado de una pregunta en unos casos: porcentaje de las respuestas `codigos` y casos con respuesta
#'
#' En una pregunta de opción múltiple cuenta a quien marcó alguna de esas opciones, entre quienes marcaron al menos una:
#' es la base del gráfico de barras de la misma pregunta. Las columnas por opción valen más que la columna propia, que
#' junta las marcas en un solo texto ("1 3").
#' @return `list(valor, n)`; `valor` es `NA` sin respuestas.
#' @keywords internal
.med_resultado <- function(dat, variable, codigos, decimales = NULL) {
  nada <- list(valor = NA_real_, n = 0L); codigos <- as.character(codigos)
  if (!is.data.frame(dat)) return(nada)
  marcas <- .med_marcas(dat, variable)
  if (length(marcas) < 2L) {
    if (!variable %in% names(dat)) return(nada)
    x <- as.character(dat[[variable]])
  } else {
    m <- vapply(dat[marcas], function(z) as.numeric(as.character(z) %in% c("1", "TRUE")), numeric(nrow(dat)))
    m <- matrix(m, nrow = nrow(dat)); respondio <- rowSums(m) > 0
    elegidas <- substring(marcas, nchar(variable) + 2L) %in% codigos
    x <- ifelse(respondio, ifelse(rowSums(m[, elegidas, drop = FALSE] == 1, na.rm = TRUE) > 0, "1", "0"), NA_character_)
    codigos <- "1"
  }
  r <- .radar_mb_pct(x, codigos, .radar_mb_pesos(dat), decimales)
  list(valor = r$valor, n = sum(!is.na(x) & nzchar(trimws(x))))
}

#' El resultado actual de un público; sin casos si en su base la pregunta es otra
#' @keywords internal
.med_actual <- function(pregunta, publico, dat, codigos, decimales = NULL) {
  if (is.null(pregunta) || !publico$base %in% pregunta$bases) return(list(valor = NA_real_, n = 0L))
  .med_resultado(dat, pregunta$variable, .med_codigos_en(pregunta, publico$base, codigos), decimales)
}

#' El valor de una celda guardada, con las respuestas que suma hoy la pregunta; `NA` si falta alguna
#' @keywords internal
.med_valor_guardado <- function(celda, corte, decimales = NULL) {
  op <- celda$opciones
  if (!length(op)) return(as.numeric(celda$valor %||% NA_real_))
  partes <- unlist(op)[.radar_mb_codigos(corte)]
  if (!length(partes) || anyNA(partes)) return(NA_real_)
  .pct_del_corte(unname(partes), 100, decimales)
}

# --- Comparabilidad ---------------------------------------------------------------------------------------------------

#' Texto para comparar enunciados y opciones: sin tildes, mayúsculas, signos ni espacios de más
#' @keywords internal
.med_clave_texto <- function(x) {
  x <- tolower(iconv(as.character(x), from = "UTF-8", to = "ASCII//TRANSLIT", sub = " "))
  trimws(gsub("[^a-z0-9]+", " ", gsub("[~'`^\"]", "", x)))
}

#' ¿Se puede comparar una pregunta con la de una medición anterior?
#'
#' No se compara si cambió el número de opciones de la escala o si una respuesta que se suma no tiene equivalente. Un
#' texto distinto u opciones que ya no están se avisan y se dejan a criterio del analista.
#' @param detalle Lo guardado de esa pregunta en la medición. @param celdas Sus resultados.
#' @return `list(estado = "comparable" | "sin_verificar" | "revisar" | "no_comparable", avisos, se_dibuja)`.
#' @keywords internal
.med_comparabilidad <- function(pregunta, actual, detalle = NULL, celdas = list()) {
  avisos <- character(0); corta <- FALSE
  if (is.null(actual)) return(list(estado = "no_comparable", avisos = "La pregunta no está en la base actual.", se_dibuja = FALSE))
  n_act <- sum(actual$opciones$sustantiva); n_ant <- detalle$opciones
  if (!is.null(n_ant) && n_ant != n_act) {
    if (identical(actual$tipo, "una")) {
      corta <- TRUE; avisos <- c(avisos, sprintf("Escala de %d opciones en esa medición y de %d en la actual.", n_ant, n_act))
    } else avisos <- c(avisos, sprintf("Lista de %d opciones en esa medición y de %d en la actual.", n_ant, n_act))
  }
  codigos <- .radar_mb_codigos(pregunta$corte)
  leidas <- Filter(function(c_) length(c_$opciones), celdas)
  if (length(leidas) && length(codigos)) {
    falta <- setdiff(codigos, unlist(lapply(leidas, function(c_) names(c_$opciones))))
    if (length(falta)) {
      rot <- actual$opciones$rotulo[match(falta, actual$opciones$codigo)]; rot[is.na(rot)] <- falta[is.na(rot)]
      corta <- TRUE; avisos <- c(avisos, sprintf("Sin equivalente en esa medición: %s.", paste0("\"", rot, "\"", collapse = ", ")))
    }
  }
  if (!is.null(detalle$texto) && !identical(.med_clave_texto(detalle$texto), .med_clave_texto(actual$rotulo))) {
    avisos <- c(avisos, "El texto de la pregunta cambió.")
  }
  se <- as.character(unlist(detalle$sin_equivalente %||% list()))
  if (length(se)) avisos <- c(avisos, sprintf("Opciones de esa medición sin equivalente: %s.", paste0("\"", se, "\"", collapse = ", ")))
  # "No sabe" cuenta en la base del porcentaje: si solo una medición lo tiene, las dos cifras no se calculan igual.
  ns <- c(detalle$no_sustantivas, actual$no_sustantivas)
  if (length(ns) == 2L && min(ns) == 0 && max(ns) >= 1) {
    avisos <- c(avisos, sprintf("Solo %s tiene casos en respuestas como \"No sabe\" (%s %%), que cuentan en la base del porcentaje.",
                                if (ns[1] > 0) "esa medición" else "la medición actual", format(max(ns), nsmall = 1)))
  }
  if (!is.null(detalle$ponderada) && !is.null(actual$ponderada) && detalle$ponderada != actual$ponderada) {
    avisos <- c(avisos, if (detalle$ponderada) "Esa medición está ponderada y la actual no." else "La medición actual está ponderada y esa no.")
  }
  estado <- if (corta) "no_comparable" else if (length(avisos)) "revisar" else if (is.null(detalle$texto) && is.null(n_ant)) "sin_verificar" else "comparable"
  list(estado = estado, avisos = avisos, se_dibuja = detalle$mostrar %||% !corta)
}

# --- Vista para la pantalla -------------------------------------------------------------------------------------------

#' Bases del estudio que se usaron como medición anterior
#' @keywords internal
.med_bases_anteriores <- function(mediciones) {
  m <- Filter(function(a) identical(a$origen, "estudio"), mediciones$anteriores %||% list())
  vapply(m, `[[`, "", "fuente")
}

#' ¿Un público va en las láminas? El total queda fuera mientras no se encienda
#' @keywords internal
.med_publico_visible <- function(p, mediciones) (mediciones$publicos %||% list())[[p$clave]] %||% !isTRUE(p$total)

#' Lo guardado, con el resultado actual de cada público, la comparabilidad y las preguntas que se pueden agregar
#' @keywords internal
.med_vista <- function(informe, sources) {
  med <- informe$mediciones
  fuera <- .med_bases_anteriores(med)
  pubs <- .med_publicos(sources, informe$publicos, fuera); preg <- .med_preguntas(sources, fuera)
  claves <- vapply(pubs, `[[`, "", "clave")
  datos <- stats::setNames(lapply(pubs, .med_datos_de, sources = sources), claves)
  comparadas <- lapply(med$preguntas %||% list(), function(q) {
    codigos <- .radar_mb_codigos(q$corte)
    c(q, list(existe = !is.null(preg[[q$variable]]), actuales = I(lapply(claves, function(k) {
      r <- if (length(codigos)) .med_actual(preg[[q$variable]], pubs[[match(k, claves)]], datos[[k]], codigos, 0L) else list(valor = NA_real_, n = 0L)
      list(publico = k, valor = if (is.finite(r$valor)) .pulso_round_half_up(r$valor, 0) else NULL, n = r$n)
    }))))
  })
  anteriores <- lapply(med$anteriores %||% list(), function(a) {
    de <- function(id) Filter(function(c_) identical(c_$pregunta, id), a$cifras)
    a$estados <- I(lapply(med$preguntas %||% list(), function(q) {
      r <- .med_comparabilidad(q, preg[[q$variable]], (a$detalles %||% list())[[q$id]], de(q$id))
      list(pregunta = q$id, estado = r$estado, avisos = I(r$avisos), se_dibuja = r$se_dibuja)
    }))
    a$leidas <- I(lapply(Filter(function(c_) length(c_$opciones), a$cifras), function(c_) {
      q <- Filter(function(q) identical(q$id, c_$pregunta), med$preguntas)[[1]]
      v <- .med_valor_guardado(c_, q$corte, 0L)
      list(pregunta = c_$pregunta, publico = c_$publico, valor = if (is.finite(v)) .pulso_round_half_up(v, 0) else NULL)
    }))
    # Cifras de un público que el informe ya no compara (cambió la variable o la base): se conservan y se dice.
    a$sin_publico <- sum(!vapply(a$cifras, `[[`, "", "publico") %in% claves)
    a$cifras <- I(a$cifras)
    a
  })
  list(
    rotulo_actual = med$rotulo_actual %||% "",
    publicos = I(lapply(pubs, function(p) list(clave = p$clave, rotulo = p$rotulo, total = p$total, casos = nrow(datos[[p$clave]]),
                                               visible = .med_publico_visible(p, med)))),
    preguntas = I(comparadas), anteriores = I(anteriores),
    candidatas = I(unname(lapply(preg, function(p) list(
      variable = p$variable, rotulo = p$rotulo, tipo = p$tipo, bases = I(p$bases), ponderada = isTRUE(p$ponderada), corte_sugerido = .med_corte_sugerido(p),
      opciones = I(lapply(seq_len(nrow(p$opciones)), function(i) as.list(p$opciones[i, ]))))))),
    bases_del_estudio = I(setdiff(names(sources$data_sources %||% list()), fuera))
  )
}

# --- Datos del gráfico ------------------------------------------------------------------------------------------------

#' ¿Las cifras anteriores valen para este público en la edición que se exporta?
#'
#' Una edición filtra los casos actuales; las mediciones anteriores son del público entero. Solo se comparan si el filtro
#' es el del propio público, o si no toca su base.
#' @keywords internal
.med_vale_en_edicion <- function(publico, edicion, sources) {
  f <- names(edicion$filtro %||% list())
  !length(f) || !length(setdiff(intersect(f, names(sources$data_sources[[publico$base]])), publico$variable))
}

#' Lo que compara un gráfico: cada pregunta con las respuestas que suma o, si admite varias respuestas, cada respuesta aparte
#'
#' Sumar dos respuestas de una pregunta múltiple contaría dos veces a quien marcó ambas, y de un año anterior solo se tiene
#' cada porcentaje: por eso no se suman y cada una se compara por su lado.
#' @param preg Salida de `.med_preguntas()`. @param med Mediciones del informe.
#' @return Lista de `list(item, variable, codigos, rotulo, pregunta, comparadas)`; `comparadas`, las entradas de esa pregunta en
#'   Mediciones anteriores, primero la que guarda esas mismas respuestas (`exacta`).
#' @keywords internal
.med_unidades <- function(variables, corte, preg, med) {
  codigos <- .radar_mb_codigos(corte); out <- list()
  for (v in variables) {
    p <- preg[[v]]
    if (is.null(p)) stop_api(400, "E_MEDICIONES_PREGUNTA", sprintf("La pregunta %s no está en la base actual o no es de opciones.", v), details = list(variable = v))
    suyas <- Filter(function(q) identical(q$variable, v), med$preguntas)
    if (!length(suyas)) {
      stop_api(400, "E_MEDICIONES_PREGUNTA", sprintf("\"%s\" no tiene resultados anteriores: se agrega en Informe, Mediciones anteriores.", p$rotulo),
               details = list(variable = v))
    }
    aparte <- identical(p$tipo, "varias") && length(codigos) > 1L
    for (k in if (aparte) as.list(codigos) else list(codigos)) {
      qs <- lapply(suyas, function(q) { q$exacta <- setequal(.radar_mb_codigos(q$corte), k); q$corte <- paste(k, collapse = ","); q })
      qs <- qs[order(!vapply(qs, `[[`, TRUE, "exacta"))]; q <- qs[[1]]
      rotulo <- if (nzchar(q$rotulo)) q$rotulo else .resumen_rotulo_corto(paste0(p$bases[1], "$", v), p$rotulo)
      if (aparte) {
        op <- p$opciones$rotulo[match(k, p$opciones$codigo)]; if (is.na(op)) op <- k
        rotulo <- if (length(variables) > 1L) sprintf("%s: %s", rotulo, op) else op
      }
      out[[length(out) + 1L]] <- list(item = if (aparte) paste(v, k, sep = "=") else v, variable = v, codigos = k, rotulo = rotulo, pregunta = p, comparadas = qs)
    }
  }
  out
}

#' La entrada que da las cifras de una respuesta en una medición, con sus cifras
#'
#' Un porcentaje escrito vale solo para las respuestas con que se escribió; lo leído de una base vale para cualquiera.
#' Se busca por público: uno puede tener su cifra escrita en una entrada y otro, la suya leída de una base en otra.
#' @return `list(q, cifras)`. @keywords internal
.med_fuente <- function(u, a, publico) {
  for (q in u$comparadas) {
    cel <- Filter(function(c_) identical(c_$pregunta, q$id) && (q$exacta || length(c_$opciones)), a$cifras)
    if (any(vapply(cel, function(c_) identical(c_$publico, publico) && (length(c_$opciones) > 0L || !is.null(c_$valor)), TRUE))) return(list(q = q, cifras = cel))
  }
  list(q = u$comparadas[[1]], cifras = list())
}

#' Los públicos con panel: los del informe que se muestran o, si el gráfico los elige, solo esos
#'
#' @param bases Bases que nombra la lámina; vacío, todas. @param elegidos Clave o nombre de cada público elegido.
#' @keywords internal
.med_publicos_del_grafico <- function(sources, informe, bases = NULL, elegidos = NULL) {
  med <- informe$mediciones
  pubs <- .med_publicos(sources, informe$publicos, .med_bases_anteriores(med), if (length(informe$edicion)) 1L else 2L)
  if (length(bases)) pubs <- Filter(function(p) p$base %in% bases, pubs)
  if (!length(elegidos)) return(Filter(function(p) .med_publico_visible(p, med), pubs))
  suyos <- Filter(function(p) any(c(p$clave, p$rotulo) %in% elegidos), pubs)
  if (!length(suyos)) stop_api(400, "E_MEDICIONES_SIN_DATOS", "Los públicos elegidos no están en las bases de este gráfico.")
  suyos
}

#' La base del pie cuando el gráfico elige sus públicos: los casos de esos, y su nombre si es uno solo
#'
#' La base de los demás gráficos cuenta a todos los que respondieron la pregunta. Con varias preguntas va la mayor, como en ellos.
#' @return Texto, o `NULL` si el gráfico no elige públicos.
#' @keywords internal
.med_base_pie <- function(el, data_sources, inst_sources, formato = "Base: %s") {
  if (!identical(el$.element_type, "sintesis_anios") || !length(el$publicos)) return(NULL)
  sources <- list(data_sources = data_sources, inst_sources = inst_sources); informe <- .informe_vigente() %||% list()
  tryCatch({
    pubs <- .med_publicos_del_grafico(sources, informe, .refs_bases_nombradas(el$vars), el$publicos)
    # Con el total de una base, sus demás públicos ya están contados.
    con_total <- vapply(Filter(function(p) isTRUE(p$total), pubs), `[[`, "", "base")
    cuentan <- Filter(function(p) isTRUE(p$total) || !p$base %in% con_total, pubs)
    preg <- .med_preguntas(sources, .med_bases_anteriores(informe$mediciones))
    vars <- unique(vapply(el$vars, function(r) .graficos_ref_parts(r)$name, ""))
    n <- max(vapply(vars, function(v) sum(vapply(cuentan, function(pu) .med_actual(preg[[v]], pu, .med_datos_de(pu, sources), preg[[v]]$opciones$codigo)$n, 0)), 0))
    if (n < 1) return(NULL)
    texto <- sprintf(formato, format(n, big.mark = ",", scientific = FALSE, trim = TRUE))
    if (length(pubs) > 1L || isTRUE(pubs[[1]]$total)) return(texto)
    # "263 estudiantes" se lee seguido; una categoría en singular ("Mujer") va entre paréntesis.
    r <- pubs[[1]]$rotulo
    if (grepl("^\\S+s\\b", r)) .lam_base_con_publico(texto, .base_rotulo_minuscula(r)) else sprintf("%s (%s)", texto, r)
  }, error = function(e) NULL)   # el render dice la causa
}

#' Resultado por medición, público y pregunta de un gráfico
#'
#' @param variables Preguntas del gráfico. @param corte Respuestas que se suman. @param bases Bases cuyos públicos llevan panel; vacío, todas.
#' @param publicos Públicos elegidos en el gráfico; vacío, los que muestra el informe.
#' @return data.frame con `item`, `rotulo`, `clave`, `publico`, `medicion`, `actual`, `valor` (0 a 100), `n` y `estado`
#'   ("cifra", "sin_dato" o "no_se_compara").
#' @keywords internal
.med_tabla <- function(variables, corte, sources, informe, decimales = 0L, bases = NULL, publicos = NULL) {
  med <- informe$mediciones
  fuera <- .med_bases_anteriores(med)
  pubs <- .med_publicos_del_grafico(sources, informe, bases, publicos)
  if (!length(med$anteriores)) {
    stop_api(400, "E_MEDICIONES_SIN_DATOS", "El informe no tiene mediciones anteriores: se agregan en Informe, Mediciones anteriores.")
  }
  actual <- if (nzchar(med$rotulo_actual %||% "")) med$rotulo_actual else "Actual"
  filas <- list()
  for (u in .med_unidades(variables, corte, .med_preguntas(sources, fuera), med)) {
    p <- u$pregunta
    for (pu in pubs) {
      dat <- .med_datos_de(pu, sources); r <- .med_actual(p, pu, dat, u$codigos, decimales)
      vale <- .med_vale_en_edicion(pu, informe$edicion, sources)
      if (r$n == 0L && length(informe$edicion)) next   # la edición no trae a este público
      suyas <- list()
      for (a in med$anteriores) {
        f <- .med_fuente(u, a, pu$clave); q <- f$q; cel <- f$cifras
        comp <- .med_comparabilidad(q, p, (a$detalles %||% list())[[q$id]], cel)
        c_ <- Filter(function(c_) identical(c_$publico, pu$clave), cel)
        x <- if (length(c_)) .med_valor_guardado(c_[[1]], q$corte, decimales) else NA_real_
        hay <- length(c_) > 0L && (length(c_[[1]]$opciones) || !is.null(c_[[1]]$valor))
        estado <- if (!hay) "sin_dato" else if (!comp$se_dibuja || !vale || !is.finite(x)) "no_se_compara" else "cifra"
        suyas[[length(suyas) + 1L]] <- data.frame(medicion = a$rotulo, actual = FALSE, valor = if (estado == "cifra") x else NA_real_,
          n = if (estado == "cifra") as.numeric(c_[[1]]$n %||% NA_real_) else NA_real_, estado = estado, stringsAsFactors = FALSE)
      }
      suyas[[length(suyas) + 1L]] <- data.frame(medicion = actual, actual = TRUE, valor = r$valor, n = as.numeric(r$n),
                                                estado = if (is.finite(r$valor)) "cifra" else "sin_dato", stringsAsFactors = FALSE)
      s <- do.call(rbind, suyas)
      if (!any(s$estado == "cifra")) next   # una pregunta que ese público no responde no ocupa un panel vacío
      filas[[length(filas) + 1L]] <- cbind(data.frame(item = u$item, rotulo = u$rotulo, clave = pu$clave, publico = pu$rotulo, total = isTRUE(pu$total) || (!nzchar(pu$variable) && length(setdiff(names(sources$data_sources), fuera)) == 1L), stringsAsFactors = FALSE), s)
    }
  }
  if (!length(filas)) stop_api(400, "E_MEDICIONES_SIN_DATOS", "Ningún público tiene respuestas en estas preguntas.")
  out <- do.call(rbind, filas)
  if (!any(out$estado == "cifra" & !out$actual)) {
    stop_api(400, "E_MEDICIONES_SIN_DATOS", "Las mediciones anteriores no tienen cifras que se puedan comparar en este gráfico.")
  }
  out$medicion <- factor(out$medicion, levels = c(vapply(med$anteriores, `[[`, "", "rotulo"), actual))
  out
}

#' Resultado de la última medición anterior de cada pregunta en un público, para la pendiente de Síntesis
#' @keywords internal
.med_ultima_de <- function(items, base, corte, sources, informe, decimales = 0L) {
  med <- informe$mediciones
  if (!length(med$anteriores) || length(informe$edicion)) return(NULL)
  preg <- .med_preguntas(sources, .med_bases_anteriores(med))
  for (a in rev(med$anteriores)) {
    out <- list()
    for (q in med$preguntas) {
      if (!q$variable %in% items || !setequal(.radar_mb_codigos(q$corte), .radar_mb_codigos(corte))) next
      cel <- Filter(function(c_) identical(c_$pregunta, q$id), a$cifras)
      if (!.med_comparabilidad(q, preg[[q$variable]], (a$detalles %||% list())[[q$id]], cel)$se_dibuja) next
      c_ <- Filter(function(c_) identical(c_$publico, base), cel)
      v <- if (length(c_)) .med_valor_guardado(c_[[1]], q$corte, decimales) else NA_real_
      if (is.finite(v)) out[[q$variable]] <- v
    }
    if (length(out)) return(list(cifras = out, rotulo = a$rotulo))
  }
  NULL
}
