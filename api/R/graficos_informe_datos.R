# =============================================================================
# graficos_informe_datos.R: datos del informe que no son de una lámina (G8, G12, G13)
# =============================================================================
#
# Decisiones del revamp de Gráficos (Gonzalo, 19-12):
#
# - G8: la medición anterior es un dato del informe. Puede venir de una base cargada (la pendiente con dos bases) o de
#   cifras escritas. Las cifras escritas viven aquí, una vez para todo el informe, y cada gráfico que las sabe usar las
#   ofrece (hoy, la pendiente de Síntesis cuando trae una sola base).
# - G12: un público es el grupo que el informe compara, de otra base o de una variable de la misma base. Por defecto
#   cada base es un público; con `publicos$origen = "variable"`, las categorías de esa variable son los públicos.
# - G13: ediciones por actor (o por carrera) generadas desde un solo informe. Cada edición es un rótulo y un filtro;
#   el export recibe `edicion` y renderiza el mismo plan sobre los datos filtrados.
#
# Forma guardada en la config de Gráficos (`cfg$informe`, solo si se declaró algo):
#
#   list(
#     publicos = list(origen = "bases" | "variable", variable = "carrera", base = "estudiantes"),
#     medicion_anterior = list(rotulo = "2024", cifras = list(p1 = 52, p2 = 61)),
#     ediciones = list(list(id = "ing-civil", rotulo = "Ingeniería civil", filtro = list(carrera = "3"))),
#     mediciones = ...   # resultados de otras mediciones por público (ADR 0171, graficos_mediciones.R)
#   )
#
# El render lo lee de la opción `prosecnur.informe` (`.informe_vigente`), que fijan el worker del export y la vista
# previa junto con la regla de diferencias (graficos_significancia_jobs.R): reporte_plan_ppt.R está congelado.

.INFORME_ORIGENES_PUBLICO <- c("bases", "variable")

#' Texto de un solo valor, o "" si no viene
#' @keywords internal
.informe_chr1 <- function(x) {
  x <- as.character(unlist(x %||% ""))[1]
  if (is.na(x)) "" else trimws(x)
}

#' Filtro `variable -> códigos`; una entrada sin códigos se descarta (no filtra nada)
#' @keywords internal
.informe_filtro_normalizar <- function(x, donde) {
  if (is.null(x) || !length(x)) return(list())
  if (!is.list(x) || is.null(names(x)) || any(!nzchar(names(x)))) {
    stop_api(400, "E_INFORME_INVALIDO", sprintf("%s: el filtro va como variable y sus códigos.", donde))
  }
  out <- lapply(x, function(v) {
    v <- trimws(as.character(unlist(v)))
    v[!is.na(v) & nzchar(v)]
  })
  out[lengths(out) > 0L]
}

#' Normaliza los datos del informe; devuelve `NULL` si no se declaró nada
#'
#' Lo que no se entiende falla con 400 y su causa: no se descarta en silencio.
#' @keywords internal
.graficos_informe_normalizar <- function(x) {
  if (!is.list(x) || !length(x)) return(NULL)
  out <- list()

  pub <- x$publicos
  if (is.list(pub) && length(pub)) {
    origen <- .informe_chr1(pub$origen)
    if (!nzchar(origen)) origen <- "bases"
    if (!origen %in% .INFORME_ORIGENES_PUBLICO) {
      stop_api(400, "E_INFORME_INVALIDO", sprintf("Los públicos salen de \"bases\" o de una \"variable\"; llegó \"%s\".", origen))
    }
    if (identical(origen, "variable")) {
      variable <- .informe_chr1(pub$variable)
      if (!nzchar(variable)) {
        stop_api(400, "E_INFORME_INVALIDO", "Los públicos por variable necesitan la variable que los separa.")
      }
      out$publicos <- list(origen = "variable", variable = variable, base = .informe_chr1(pub$base))
    }
  }

  ant <- x$medicion_anterior
  if (is.list(ant) && length(ant)) {
    cifras <- ant$cifras %||% list()
    if (length(cifras)) {
      cifras <- tryCatch(.sintesis_anterior_normalizar(cifras, "Medición anterior del informe"),
                         pulso_plan_spec_error = function(e) stop_api(400, "E_INFORME_INVALIDO", conditionMessage(e)))
    }
    if (length(cifras)) {
      out$medicion_anterior <- list(rotulo = .informe_chr1(ant$rotulo), cifras = as.list(cifras))
    }
  }

  ed <- x$ediciones
  if (is.list(ed) && length(ed)) {
    vistos <- character(0)
    out$ediciones <- lapply(ed, function(e) {
      id <- .informe_chr1(e$id); rotulo <- .informe_chr1(e$rotulo)
      if (!nzchar(id) || !nzchar(rotulo)) {
        stop_api(400, "E_INFORME_INVALIDO", "Cada edición necesita un identificador y un rótulo.")
      }
      if (!grepl("^[A-Za-z0-9_-]+$", id)) {
        stop_api(400, "E_INFORME_INVALIDO", sprintf("El identificador de la edición \"%s\" usa solo letras, números, - y _.", id))
      }
      if (id %in% vistos) stop_api(400, "E_INFORME_INVALIDO", sprintf("La edición \"%s\" está dos veces.", id))
      vistos <<- c(vistos, id)
      filtro <- .informe_filtro_normalizar(e$filtro, sprintf("Edición \"%s\"", rotulo))
      if (!length(filtro)) {
        stop_api(400, "E_INFORME_INVALIDO", sprintf("La edición \"%s\" necesita un filtro: sin él sería el informe completo.", rotulo))
      }
      list(id = id, rotulo = rotulo, filtro = filtro)
    })
  }

  out$mediciones <- .med_normalizar(x$mediciones)   # ADR 0171 (graficos_mediciones.R)
  if (length(out)) out else NULL
}

# --- Contexto durante el render -------------------------------------------------------------------------------------

#' Fija los datos del informe para el render y devuelve las opciones previas
#' @keywords internal
.informe_activar <- function(informe) {
  options(prosecnur.informe = if (is.list(informe) && length(informe)) informe else NULL)
}

#' Datos del informe vigentes en este render, o `NULL`
#' @keywords internal
.informe_vigente <- function() {
  x <- getOption("prosecnur.informe", NULL)
  if (is.list(x) && length(x)) x else NULL
}

# --- G13: ediciones -------------------------------------------------------------------------------------------------

#' La edición pedida en el export, o `NULL` para el informe completo
#' @keywords internal
.informe_edicion <- function(informe, id) {
  id <- .informe_chr1(id)
  if (!nzchar(id)) return(NULL)
  ediciones <- (informe %||% list())$ediciones %||% list()
  for (e in ediciones) if (identical(e$id, id)) return(e)
  disponibles <- vapply(ediciones, `[[`, "", "id")
  stop_api(400, "E_INFORME_EDICION",
           if (length(disponibles)) {
             sprintf("La edición \"%s\" no está declarada en el informe; están: %s.", id, paste(disponibles, collapse = ", "))
           } else {
             sprintf("La edición \"%s\" no está declarada: el informe no tiene ediciones.", id)
           },
           details = list(edicion = id, disponibles = as.list(disponibles)))
}

#' Filtra las fuentes del export con el filtro de la edición
#'
#' Cada variable del filtro se aplica en las bases que la tienen. Una variable que no está en ninguna base falla: una
#' edición que no filtra nada se entregaría como si fuera la del actor. Una base sin la variable queda entera y lo dice
#' en `attr(, "avisos")`.
#' @keywords internal
.informe_filtrar_fuentes <- function(sources, edicion) {
  if (is.null(edicion)) return(sources)
  filtro <- edicion$filtro %||% list()
  ds <- sources$data_sources %||% list()
  con_variable <- function(v) names(Filter(function(d) is.data.frame(d) && v %in% names(d), ds))
  ausentes <- names(filtro)[vapply(names(filtro), function(v) !length(con_variable(v)), TRUE)]
  if (length(ausentes)) {
    stop_api(400, "E_INFORME_FILTRO",
             sprintf("La edición \"%s\" filtra por %s, que no está en ninguna base del informe.", edicion$rotulo,
                     paste(ausentes, collapse = ", ")),
             details = list(edicion = edicion$id, variables = as.list(ausentes)))
  }
  avisos <- character(0)
  for (nm in names(ds)) {
    dat <- ds[[nm]]
    if (!is.data.frame(dat)) next
    propio <- filtro[names(filtro) %in% names(dat)]
    if (!length(propio)) {
      avisos <- c(avisos, sprintf("Edición \"%s\": la base %s no tiene %s y va completa.", edicion$rotulo, nm,
                                  paste(names(filtro), collapse = ", ")))
      next
    }
    filtrada <- .apply_named_filters(dat, filters = propio, arg_name = "filtro de la edición", mode = "strict")
    for (a in setdiff(names(attributes(dat)), c("names", "row.names", "class"))) {
      if (is.null(attr(filtrada, a, exact = TRUE))) attr(filtrada, a) <- attr(dat, a, exact = TRUE)
    }
    if (!nrow(filtrada)) {
      avisos <- c(avisos, sprintf("Edición \"%s\": la base %s no tiene casos con ese filtro.", edicion$rotulo, nm))
    }
    ds[[nm]] <- filtrada
  }
  sources$data_sources <- ds
  attr(sources, "avisos") <- avisos
  sources
}

#' Sufijo del nombre del archivo de una edición
#' @keywords internal
.informe_sufijo_archivo <- function(edicion) {
  if (is.null(edicion)) "" else paste0("_", edicion$id)
}

# --- G12: públicos por variable -------------------------------------------------------------------------------------

#' Lista de opciones de cada fila del instrumento si es de una sola opción; `NA` en las demás
#'
#' El lector del cuestionario parte el tipo en dos columnas ("select_one" en `type` y la lista en `list_name`); las
#' variables construidas en la app lo traen junto ("select_one sino"). Valen las dos formas.
#' @keywords internal
.informe_lista_de_una_opcion <- function(survey) {
  tipo <- trimws(as.character(survey$type))
  junta <- ifelse(grepl("^select_one\\s+\\S", tipo), trimws(sub("^select_one\\s+", "", tipo)), NA_character_)
  aparte <- if ("list_name" %in% names(survey)) trimws(as.character(survey$list_name)) else rep(NA_character_, length(tipo))
  aparte[!tipo %in% "select_one" | !nzchar(aparte)] <- NA_character_
  ifelse(is.na(junta), aparte, junta)
}

#' Filas del instrumento de una sola opción que están en la base, sin las variables auxiliares de la app (`__...`)
#' @keywords internal
.informe_preguntas_de_una_opcion <- function(survey, columnas) {
  nombre <- as.character(survey$name)
  survey[!is.na(.informe_lista_de_una_opcion(survey)) & nombre %in% columnas & !startsWith(nombre, "__"), , drop = FALSE]
}

#' Categorías de una variable en orden del instrumento: código y rótulo
#' @keywords internal
.informe_categorias <- function(dat, inst, variable) {
  valores <- as.character(dat[[variable]])
  presentes <- unique(valores[!is.na(valores) & nzchar(valores)])
  survey <- (inst %||% list())$survey
  choices <- (inst %||% list())$choices
  lista <- ""
  if (is.data.frame(survey) && all(c("name", "type") %in% names(survey))) {
    lista <- .informe_lista_de_una_opcion(survey)[match(variable, survey$name)]
    if (is.na(lista)) lista <- ""
  }
  if (nzchar(lista) && is.data.frame(choices) && all(c("list_name", "name") %in% names(choices))) {
    ch <- choices[as.character(choices$list_name) == lista, , drop = FALSE]
    codigos <- as.character(ch$name)
    rotulos <- if ("label" %in% names(ch)) as.character(ch$label) else codigos
    rotulos[is.na(rotulos) | !nzchar(rotulos)] <- codigos[is.na(rotulos) | !nzchar(rotulos)]
    keep <- codigos %in% presentes
    return(data.frame(codigo = codigos[keep], rotulo = rotulos[keep], stringsAsFactors = FALSE))
  }
  presentes <- sort(presentes, method = "radix")
  data.frame(codigo = presentes, rotulo = presentes, stringsAsFactors = FALSE)
}

#' Reparte una base en un público por categoría de la variable del informe (G12)
#'
#' Devuelve `list(refs, sources)`: una fuente por categoría (la misma base filtrada, con el mismo instrumento) y las
#' referencias repetidas en cada una. Si el informe no declara públicos por variable, o las referencias son de más de
#' una base, devuelve `NULL` y el gráfico sigue con una base por público.
#' @keywords internal
.informe_publicos_por_variable <- function(refs, sources, informe = .informe_vigente()) {
  pub <- (informe %||% list())$publicos
  if (!is.list(pub) || !identical(pub$origen, "variable")) return(NULL)
  bases <- unique(vapply(refs, function(r) .graficos_ref_parts(r)$source, ""))
  if (length(bases) != 1L) return(NULL)
  base <- bases[[1]]
  if (nzchar(pub$base %||% "") && !identical(pub$base, base)) return(NULL)
  .grupos_como_fuentes(refs, sources, pub$variable, base, de = "Los públicos del informe")
}

#' Reparte una base en una fuente por categoría de una variable: cada grupo se calcula como si fuera un público
#'
#' @param variable Pregunta que divide a los casos. @param grupos Códigos que entran, en su orden; vacío, todos los que tienen
#'   casos. @param de De qué son las categorías, para los mensajes ("Los públicos del informe").
#' @return `list(refs, rotulos, codigos, sources)`; `codigos` va en el mismo orden que `rotulos`.
#' @keywords internal
.grupos_como_fuentes <- function(refs, sources, variable, base, grupos = NULL, de = "Los grupos del gráfico") {
  dat <- sources$data_sources[[base]]
  if (!is.data.frame(dat) || !variable %in% names(dat)) {
    stop_api(400, "E_INFORME_PUBLICO",
             sprintf("%s salen de %s, que no está en la base %s.", de, variable, base),
             details = list(variable = variable, base = base))
  }
  inst <- sources$inst_sources[[base]]
  cats <- .informe_categorias(dat, inst, variable)
  grupos <- trimws(as.character(unlist(grupos))); grupos <- unique(grupos[!is.na(grupos) & nzchar(grupos)])
  if (length(grupos)) {
    sin <- setdiff(grupos, cats$codigo)
    if (length(sin)) {
      stop_api(400, "E_INFORME_PUBLICO", sprintf("%s salen de %s, y en la base %s no hay casos con %s.", de, variable, base, paste(sin, collapse = ", ")),
               details = list(variable = variable, base = base, grupos = as.list(sin)))
    }
    cats <- cats[match(grupos, cats$codigo), , drop = FALSE]
  }
  if (nrow(cats) < 2L) {
    stop_api(400, "E_INFORME_PUBLICO",
             sprintf("%s salen de %s, que en la base %s tiene %d con respuestas: no hay qué comparar.",
                     de, variable, base, nrow(cats)),
             details = list(variable = variable, base = base))
  }
  # Cada público es una fuente con un identificador propio (`publico_<i>`): el rótulo puede repetirse entre códigos o
  # traer "$", que parte las referencias. El rótulo se pone después, al nombrar los públicos (`rotulos`).
  ids <- paste0("publico_", seq_len(nrow(cats)))
  rot <- cats$rotulo
  repetidos <- rot %in% rot[duplicated(rot)]
  rot[repetidos] <- sprintf("%s (%s)", rot[repetidos], cats$codigo[repetidos])
  ds <- list(); is <- list()
  for (i in seq_len(nrow(cats))) {
    sub <- dat[!is.na(dat[[variable]]) & as.character(dat[[variable]]) == cats$codigo[i], , drop = FALSE]
    for (a in setdiff(names(attributes(dat)), c("names", "row.names", "class"))) {
      if (is.null(attr(sub, a, exact = TRUE))) attr(sub, a) <- attr(dat, a, exact = TRUE)
    }
    ds[[ids[i]]] <- sub
    is[[ids[i]]] <- inst
  }
  nombres <- vapply(refs, function(r) .graficos_ref_parts(r)$name, "")
  refs_nuevas <- unlist(lapply(ids, function(id) paste0(id, "$", nombres)), use.names = FALSE)
  list(refs = refs_nuevas, rotulos = stats::setNames(rot, ids), codigos = stats::setNames(cats$codigo, ids),
       sources = c(list(data_sources = ds, inst_sources = is), sources[setdiff(names(sources), c("data_sources", "inst_sources"))]))
}

#' Pone el rótulo de cada categoría a los públicos que `.panorama_datos` nombró por su identificador
#' @keywords internal
.informe_rotular_publicos <- function(datos, rotulos, codigos = NULL) {
  ids <- names(rotulos)
  actual <- as.character(datos$publico)
  # `.panorama_datos` pasa el identificador por `.panorama_rotulo_publico` (primera letra en mayúscula y los guiones
  # bajos como espacios, graficos_rotulo_publico.R): se compara con la misma forma.
  forma <- function(x) tolower(trimws(gsub("_+", " ", x)))
  pos <- match(forma(actual), forma(ids))
  datos$publico <- factor(unname(rotulos[pos]), levels = unname(rotulos[ids[ids %in% ids[pos]]]))
  # La clave de cada grupo es su código: con ella se guardan su nombre, su color y su encabezado.
  quedan <- ids[ids %in% ids[pos]]; attr(datos, "claves_publico") <- if (is.null(codigos)) quedan else unname(codigos[quedan])
  attr(datos, "de_grupos") <- TRUE
  datos
}

# --- G8: medición anterior escrita ----------------------------------------------------------------------------------

#' Cifras de la medición anterior del informe para las preguntas de un gráfico, o `NULL`
#' @keywords internal
.informe_anterior_para <- function(items, informe = .informe_vigente()) {
  ant <- (informe %||% list())$medicion_anterior
  cifras <- unlist(ant$cifras %||% list())
  if (!length(cifras)) return(NULL)
  ids <- vapply(names(cifras), function(k) .graficos_ref_parts(k)$name, "")
  keep <- ids %in% as.character(items)
  if (!any(keep)) {
    stop_api(400, "E_SINTESIS_MEDICIONES",
             sprintf("La medición anterior del informe no tiene cifras de estas preguntas: %s.",
                     paste(unique(items), collapse = ", ")),
             details = list(preguntas = as.list(unique(as.character(items)))))
  }
  out <- as.list(unname(cifras[keep])); names(out) <- ids[keep]
  list(cifras = out, rotulo = if (nzchar(ant$rotulo %||% "")) ant$rotulo else "Medición anterior")
}

# --- Validación contra las bases del estudio ------------------------------------------------------------------------

#' Comprueba que lo declarado existe en las bases: la variable de los públicos y las de cada edición
#' @keywords internal
.informe_validar_contra_fuentes <- function(informe, sources) {
  if (is.null(informe)) return(invisible(TRUE))
  ds <- sources$data_sources %||% list()
  tiene <- function(v, base = "") {
    if (nzchar(base)) return(is.data.frame(ds[[base]]) && v %in% names(ds[[base]]))
    any(vapply(ds, function(d) is.data.frame(d) && v %in% names(d), TRUE))
  }
  pub <- informe$publicos
  if (is.list(pub) && identical(pub$origen, "variable")) {
    if (nzchar(pub$base %||% "") && !pub$base %in% names(ds)) {
      stop_api(400, "E_INFORME_PUBLICO", sprintf("La base %s no está en el estudio.", pub$base), details = list(base = pub$base))
    }
    if (!tiene(pub$variable, pub$base %||% "")) {
      stop_api(400, "E_INFORME_PUBLICO",
               sprintf("La variable %s no está en %s.", pub$variable,
                       if (nzchar(pub$base %||% "")) paste("la base", pub$base) else "ninguna base del estudio"),
               details = list(variable = pub$variable, base = pub$base %||% ""))
    }
  }
  for (e in informe$ediciones %||% list()) {
    ausentes <- names(e$filtro)[!vapply(names(e$filtro), tiene, TRUE)]
    if (length(ausentes)) {
      stop_api(400, "E_INFORME_FILTRO",
               sprintf("La edición \"%s\" filtra por %s, que no está en ninguna base del informe.", e$rotulo,
                       paste(ausentes, collapse = ", ")),
               details = list(edicion = e$id, variables = as.list(ausentes)))
    }
  }
  invisible(TRUE)
}

#' Variables de una sola opción de cada base, candidatas a separar públicos o a filtrar ediciones
#' @keywords internal
.informe_variables_candidatas <- function(sources) {
  out <- list()
  for (b in names(sources$data_sources %||% list())) {
    dat <- sources$data_sources[[b]]; inst <- sources$inst_sources[[b]]
    survey <- (inst %||% list())$survey
    if (!is.data.frame(dat) || !is.data.frame(survey) || !all(c("name", "type") %in% names(survey))) next
    so <- .informe_preguntas_de_una_opcion(survey, names(dat))
    for (i in seq_len(nrow(so))) {
      v <- as.character(so$name[i])
      cats <- .informe_categorias(dat, inst, v)
      if (nrow(cats) < 2L) next
      col <- .guess_label_col(so)
      rot <- if (col %in% names(so)) .graficos_clean_dynamic_label(as.character(so[[col]][i])) else v
      out[[length(out) + 1L]] <- list(base = b, variable = v, rotulo = if (is.na(rot) || !nzchar(rot)) v else rot,
                                      categorias = lapply(seq_len(nrow(cats)), function(k) list(codigo = cats$codigo[k], rotulo = cats$rotulo[k])))
    }
  }
  out
}

#' Preguntas a las que se les puede escribir la cifra de la medición anterior (G8)
#'
#' Las de una sola opción que están en alguna base, una por nombre (la cifra se escribe por pregunta, no por base), con
#' su rótulo del instrumento y las bases que la tienen. El diálogo las ofrece en una lista: nadie escribe nombres.
#' @keywords internal
.informe_preguntas_candidatas <- function(sources) {
  out <- list()
  for (b in names(sources$data_sources %||% list())) {
    dat <- sources$data_sources[[b]]; survey <- (sources$inst_sources[[b]] %||% list())$survey
    if (!is.data.frame(dat) || !is.data.frame(survey) || !all(c("name", "type") %in% names(survey))) next
    so <- .informe_preguntas_de_una_opcion(survey, names(dat))
    col <- .guess_label_col(so)
    for (i in seq_len(nrow(so))) {
      v <- as.character(so$name[i])
      if (!is.null(out[[v]])) { out[[v]]$bases <- unique(c(out[[v]]$bases, b)); next }
      rot <- if (col %in% names(so)) .graficos_clean_dynamic_label(as.character(so[[col]][i])) else v
      out[[v]] <- list(variable = v, rotulo = if (is.na(rot) || !nzchar(rot)) v else rot, bases = b)
    }
  }
  unname(lapply(out, function(x) { x$bases <- I(x$bases); x }))
}
