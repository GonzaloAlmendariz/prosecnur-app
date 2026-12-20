# =============================================================================
# territorio_estudio.R: las preguntas de lugar del estudio, con el ubigeo de cada opción
# =============================================================================
#
# Decisiones de Gonzalo (2026-12-19, "Mapas en Gráficos: diagnóstico y flujo propuesto"):
#   - La pregunta de lugar y su nivel se marcan en el editor de formularios, con ubigeo y para cualquier nivel.
#   - Si el formulario no la marcó, se marca en Procesamiento: se elige la pregunta y el nivel, y la app sugiere los
#     ubigeos por nombre para confirmarlos.
#   - Las zonas (grupos de áreas) van como una columna de la lista de lugares del formulario.
#   - Gráficos usa la misma cartografía y el mismo emparejamiento por ubigeo que el Dashboard.
#
# Dónde vive la declaración: en el formulario. Es la única fuente que leen Gráficos y el Dashboard.
#   survey   `pulso_lugar`  departamento | provincia | distrito   (columna propia; el export a Kobo la quita)
#   choices  `ubigeo`       el código del INEI de la opción: 2, 4 o 6 dígitos según el nivel. Vacío: si el código de la
#                           opción ya es un ubigeo de ese nivel (las listas del banco), vale ese.
#   choices  `zona`         el rótulo de la zona a la que pertenece el área (opcional)
# Lo que se marca en Procesamiento se guarda en la sesión (`s$territorio_estudio[[base]][[variable]]`, viaja en el
# .pulso) y se escribe sobre el instrumento cuando se lee (`estudio_inst_sources`, `territorio_estudio_superponer`):
# así ningún consumidor tiene que mirar dos lugares. Marcar en Procesamiento no cambia el archivo del formulario.
#
# Nunca se empareja por rótulo: el nombre solo PROPONE un ubigeo (`.tablero_geo_sugerir_codigos`), y la propuesta se
# confirma. Una opción sin ubigeo no se dibuja y se dice cuántos casos tiene.

TERRITORIO_COLUMNA_LUGAR <- "pulso_lugar"
TERRITORIO_COLUMNA_UBIGEO <- "ubigeo"
TERRITORIO_COLUMNA_ZONA <- "zona"
TERRITORIO_NIVELES <- c(departamento = 2L, provincia = 4L, distrito = 6L)
.TERRITORIO_ZONA_MAX <- 60L

.territorio_error <- function(status, mensaje, ...) {
  stop_api(status, "E_TERRITORIO_ESTUDIO", mensaje, details = list(...))
}

.territorio_chr <- function(x) {
  v <- as.character(unlist(x %||% character(0)))
  v[is.na(v)] <- ""
  trimws(v)
}

#' Nivel de lugar escrito en la columna: el nombre del nivel o vacío
#' @keywords internal
.territorio_nivel <- function(x) {
  v <- tolower(.territorio_chr(x))
  v[v %in% c("region", "región")] <- "departamento"
  ifelse(v %in% names(TERRITORIO_NIVELES), v, "")
}

#' Lista de opciones de una pregunta `select_one` (o NA si no es de una opción)
#' @keywords internal
.territorio_lista_de <- function(survey, var) {
  if (!is.data.frame(survey) || !"name" %in% names(survey)) return(NA_character_)
  i <- match(var, .territorio_chr(survey$name))
  if (is.na(i)) return(NA_character_)
  tipo <- .territorio_chr(survey$type[[i]])
  partes <- strsplit(tipo, "\\s+")[[1]]
  if (!length(partes) || !identical(partes[[1]], "select_one")) return(NA_character_)
  # El instrumento que arma reporte_instrumento separa el tipo ("select_one") de su lista (`list_name`).
  ln <- if ("list_name" %in% names(survey)) .territorio_chr(survey$list_name[[i]]) else ""
  if (nzchar(ln)) ln else if (length(partes) >= 2L) partes[[2]] else NA_character_
}

#' Opciones de una lista: código, rótulo, ubigeo escrito y zona
#' @keywords internal
.territorio_opciones_lista <- function(choices, lista) {
  vacio <- data.frame(codigo = character(0), etiqueta = character(0), ubigeo = character(0), zona = character(0),
                      stringsAsFactors = FALSE)
  if (!is.data.frame(choices) || !all(c("list_name", "name") %in% names(choices)) || is.na(lista)) return(vacio)
  ch <- choices[.territorio_chr(choices$list_name) == lista, , drop = FALSE]
  if (!nrow(ch)) return(vacio)
  col <- function(n) if (n %in% names(ch)) .territorio_chr(ch[[n]]) else rep("", nrow(ch))
  etq <- col("label")
  data.frame(codigo = .territorio_chr(ch$name), etiqueta = ifelse(nzchar(etq), etq, .territorio_chr(ch$name)),
             ubigeo = col(TERRITORIO_COLUMNA_UBIGEO), zona = col(TERRITORIO_COLUMNA_ZONA), stringsAsFactors = FALSE)
}

#' Ubigeo de cada opción en un nivel: el escrito en `ubigeo` o, vacío, el código si ya es un ubigeo de ese nivel
#'
#' Un ubigeo escrito con un dígito menos (Excel quita el cero inicial: "40101") se completa.
#' @keywords internal
.territorio_ubigeo_efectivo <- function(codigo, ubigeo, nivel) {
  dig <- TERRITORIO_NIVELES[[nivel]]
  completar <- function(x) ifelse(grepl("^[0-9]+$", x) & nchar(x) == dig - 1L, paste0("0", x), x)
  u <- completar(.territorio_chr(ubigeo))
  # El código de la opción cuenta como ubigeo solo con sus dígitos completos: "1", "2" y "3" son códigos de opción,
  # no los departamentos 01, 02 y 03.
  c0 <- .territorio_chr(codigo)
  admitidos <- .tablero_geo_ubigeos_admitidos(nivel)
  ifelse(nzchar(u), u, ifelse(c0 %in% admitidos, c0, ""))
}

#' Las preguntas de lugar que declara el instrumento (columna `pulso_lugar`)
#'
#' @param inst Instrumento con `$survey` y `$choices` (reporte_instrumento: conserva las columnas propias).
#' @return Lista con nombres (la variable) de `list(variable, etiqueta, nivel, lista, opciones)`; `opciones` es un
#'   data.frame `codigo`, `etiqueta`, `ubigeo` (efectivo, "" si falta), `ubigeo_escrito`, `zona`.
#' @keywords internal
territorio_estudio_lugares <- function(inst) {
  survey <- (inst %||% list())$survey
  if (!is.data.frame(survey) || !TERRITORIO_COLUMNA_LUGAR %in% names(survey)) return(list())
  niveles <- .territorio_nivel(survey[[TERRITORIO_COLUMNA_LUGAR]])
  out <- list()
  for (i in which(nzchar(niveles))) {
    var <- .territorio_chr(survey$name[[i]])
    lista <- .territorio_lista_de(survey, var)
    if (!nzchar(var) || is.na(lista)) next
    op <- .territorio_opciones_lista(inst$choices, lista)
    op$ubigeo_escrito <- op$ubigeo
    op$ubigeo <- .territorio_ubigeo_efectivo(op$codigo, op$ubigeo, niveles[[i]])
    etq <- if ("label" %in% names(survey)) .territorio_chr(survey$label[[i]]) else ""
    out[[var]] <- list(variable = var, etiqueta = if (nzchar(etq)) etq else var, nivel = niveles[[i]], lista = lista, opciones = op)
  }
  out
}

#' Una pregunta de lugar del instrumento, o NULL
#' @keywords internal
territorio_estudio_lugar <- function(inst, var) {
  if (!length(var) || is.na(var[1]) || !nzchar(var[1])) return(NULL)
  territorio_estudio_lugares(inst)[[var[1]]]
}

#' El ubigeo de cada código de un lugar (solo los que tienen), como vector con nombres
#' @keywords internal
territorio_estudio_ubigeos <- function(lugar) {
  op <- lugar$opciones
  if (is.null(op) || !nrow(op)) return(stats::setNames(character(0), character(0)))
  con <- nzchar(op$ubigeo)
  stats::setNames(op$ubigeo[con], op$codigo[con])
}

# --- Declaraciones de Procesamiento ----------------------------------------------------------------

#' Normaliza lo que Procesamiento guarda para una pregunta
#'
#' `nivel` "ninguno" desmarca una pregunta que el formulario marcó. `ambitos` es la lista de `{codigo, ubigeo, zona}`.
#' @keywords internal
.territorio_norm_declaracion <- function(d) {
  if (!is.list(d)) return(NULL)
  nivel <- tolower(.territorio_chr(d$nivel)[1] %||% "")
  if (is.na(nivel) || !nivel %in% c(names(TERRITORIO_NIVELES), "ninguno")) return(NULL)
  amb <- d$ambitos %||% list()
  if (is.data.frame(amb)) amb <- lapply(seq_len(nrow(amb)), function(k) as.list(amb[k, , drop = FALSE]))
  amb <- lapply(amb, function(a) {
    if (!is.list(a)) return(NULL)
    cod <- .territorio_chr(a$codigo)[1]
    if (is.na(cod) || !nzchar(cod)) return(NULL)
    list(codigo = cod, ubigeo = .territorio_chr(a$ubigeo)[1] %||% "", zona = .territorio_chr(a$zona)[1] %||% "")
  })
  list(nivel = nivel, ambitos = Filter(Negate(is.null), amb))
}

#' Lo que Procesamiento marcó para una base: lista con nombres (variable) de declaraciones normalizadas
#' @keywords internal
territorio_estudio_declaraciones <- function(s, base) {
  todas <- (s %||% list())$territorio_estudio
  if (!is.list(todas) || is.null(base) || is.na(base) || !nzchar(base)) return(list())
  propias <- todas[[base]]
  if (!is.list(propias) || !length(propias)) return(list())
  out <- lapply(propias, .territorio_norm_declaracion)
  out[!vapply(out, is.null, logical(1))]
}

#' Escribe sobre el instrumento lo que Procesamiento marcó: `pulso_lugar` en la pregunta, `ubigeo` y `zona` en su lista
#'
#' Una declaración con nivel "ninguno" borra la marca del formulario. La zona y el ubigeo declarados ganan a los de la
#' lista; un código que no está en la lista se ignora (se validó al guardar).
#' @keywords internal
territorio_estudio_superponer <- function(inst, declaraciones) {
  if (!length(declaraciones) || !is.list(inst) || !is.data.frame(inst$survey)) return(inst)
  survey <- inst$survey; choices <- inst$choices
  if (!TERRITORIO_COLUMNA_LUGAR %in% names(survey)) survey[[TERRITORIO_COLUMNA_LUGAR]] <- rep(NA_character_, nrow(survey))
  survey[[TERRITORIO_COLUMNA_LUGAR]] <- as.character(survey[[TERRITORIO_COLUMNA_LUGAR]])
  if (is.data.frame(choices)) for (k in c(TERRITORIO_COLUMNA_UBIGEO, TERRITORIO_COLUMNA_ZONA)) {
    if (!k %in% names(choices)) choices[[k]] <- rep(NA_character_, nrow(choices))
    choices[[k]] <- as.character(choices[[k]])
  }
  for (var in names(declaraciones)) {
    d <- declaraciones[[var]]
    i <- match(var, .territorio_chr(survey$name))
    if (is.na(i)) next
    survey[[TERRITORIO_COLUMNA_LUGAR]][[i]] <- if (identical(d$nivel, "ninguno")) "" else d$nivel
    lista <- .territorio_lista_de(survey, var)
    if (identical(d$nivel, "ninguno") || is.na(lista) || !is.data.frame(choices) || !length(d$ambitos)) next
    filas <- which(.territorio_chr(choices$list_name) == lista)
    cods <- .territorio_chr(choices$name[filas])
    for (a in d$ambitos) {
      j <- filas[match(a$codigo, cods)]
      if (is.na(j)) next
      choices[[TERRITORIO_COLUMNA_UBIGEO]][[j]] <- a$ubigeo
      choices[[TERRITORIO_COLUMNA_ZONA]][[j]] <- a$zona
    }
  }
  inst$survey <- survey
  if (is.data.frame(choices)) inst$choices <- choices
  inst
}

#' Los instrumentos de las bases con lo que Procesamiento marcó (lo llama `estudio_inst_sources`)
#' @keywords internal
territorio_estudio_superponer_fuentes <- function(inst_sources, s) {
  if (!length(inst_sources) || !is.list((s %||% list())$territorio_estudio)) return(inst_sources)
  for (b in names(inst_sources)) {
    decl <- territorio_estudio_declaraciones(s, b)
    if (length(decl)) inst_sources[[b]] <- territorio_estudio_superponer(inst_sources[[b]], decl)
  }
  inst_sources
}

# --- Lo que ve Procesamiento ---------------------------------------------------------------------

#' Nombre del INEI de cada ubigeo de un nivel ("" si no está)
#' @keywords internal
.territorio_nombre_area <- function(ubigeos, nivel) {
  if (!length(ubigeos)) return(character(0))
  dig <- TERRITORIO_NIVELES[[nivel]]
  cat <- .tablero_geo_nombres(nivel)
  out <- cat$nombre[match(ubigeos, cat$ubigeo)]
  # En departamento, una provincia (Lima Metropolitana, 1501) es un área propia del mapa.
  if (identical(nivel, "departamento")) {
    prov <- .tablero_geo_nombres("provincia")
    es_prov <- is.na(out) & nchar(ubigeos) == 4L
    out[es_prov] <- ifelse(ubigeos[es_prov] == "1501", "Lima Metropolitana", prov$nombre[match(ubigeos[es_prov], prov$ubigeo)])
  }
  out[is.na(out) | nchar(ubigeos) > dig + 2L] <- ""
  out
}

#' Una pregunta de lugar como la ve Procesamiento: sus opciones con el ubigeo, el área y la propuesta por nombre
#' @keywords internal
.territorio_vista_lugar <- function(lugar, origen) {
  op <- lugar$opciones
  nivel <- lugar$nivel
  admitidos <- .tablero_geo_ubigeos_admitidos(nivel)
  sug <- .tablero_geo_sugerir_codigos(lapply(seq_len(nrow(op)), function(k) list(codigo = op$codigo[[k]], etiqueta = op$etiqueta[[k]])), nivel)
  sug_de <- stats::setNames(lapply(sug, function(x) list(ubigeo = x$ubigeo, nombre = x$nombre)), vapply(sug, `[[`, "", "codigo"))
  area <- .territorio_nombre_area(op$ubigeo, nivel)
  opciones <- lapply(seq_len(nrow(op)), function(k) {
    u <- op$ubigeo[[k]]
    estado <- if (!nzchar(u)) "sin_ubigeo" else if (!u %in% admitidos) "ubigeo_fuera" else "con_area"
    list(codigo = op$codigo[[k]], etiqueta = op$etiqueta[[k]], ubigeo = if (nzchar(u)) u else NULL,
         area = if (nzchar(area[[k]])) area[[k]] else NULL, zona = if (nzchar(op$zona[[k]])) op$zona[[k]] else NULL,
         estado = estado, sugerido = sug_de[[op$codigo[[k]]]])
  })
  con <- sum(vapply(opciones, function(o) identical(o$estado, "con_area"), logical(1)))
  list(variable = lugar$variable, etiqueta = lugar$etiqueta, nivel = nivel, lista = lugar$lista, origen = origen,
       opciones = opciones, con_area = con, total = length(opciones),
       zonas = as.list(unique(op$zona[nzchar(op$zona)])))
}

#' Preguntas de una opción que parecen un lugar: la mayoría de sus rótulos son nombres del INEI de un nivel
#' @return Lista de `{variable, etiqueta, opciones, nivel_sugerido, coinciden}`, de la más clara a la menos.
#' @keywords internal
.territorio_candidatas <- function(inst, excluir = character(0)) {
  survey <- (inst %||% list())$survey
  if (!is.data.frame(survey) || !"type" %in% names(survey)) return(list())
  tipos <- .territorio_chr(survey$type)
  vars <- .territorio_chr(survey$name)[grepl("^select_one(\\s|$)", tipos)]
  vars <- setdiff(vars[nzchar(vars)], excluir)
  out <- list()
  for (v in vars) {
    op <- .territorio_opciones_lista(inst$choices, .territorio_lista_de(survey, v))
    if (nrow(op) < 2L) next
    claves <- .tablero_geo_nombre_comparable(op$etiqueta)
    mejor <- NULL
    for (nivel in rev(names(TERRITORIO_NIVELES))) {
      cat <- .tablero_geo_nombres(nivel)
      n <- sum(claves %in% cat$clave | .territorio_ubigeo_efectivo(op$codigo, op$ubigeo, nivel) != "")
      if (identical(nivel, "departamento")) n <- max(n, sum(claves %in% c(cat$clave, names(.TABLERO_GEO_SINONIMOS_DEPARTAMENTO))))
      if (is.null(mejor) || n > mejor$n) mejor <- list(nivel = nivel, n = n)
    }
    if (mejor$n >= 2L && mejor$n / nrow(op) >= 0.5) {
      i <- match(v, .territorio_chr(survey$name))
      etq <- if ("label" %in% names(survey)) .territorio_chr(survey$label[[i]]) else ""
      out[[length(out) + 1L]] <- list(variable = v, etiqueta = if (nzchar(etq)) etq else v, opciones = nrow(op),
                                      nivel_sugerido = mejor$nivel, coinciden = as.integer(mejor$n))
    }
  }
  out[order(-vapply(out, function(x) x$coinciden / x$opciones, numeric(1)))]
}

#' Base del pedido: la nombrada, o la activa, o la única
#' @keywords internal
.territorio_base <- function(sid, base = NULL) {
  fuentes <- estudio_inst_sources(sid)
  if (!length(fuentes)) .territorio_error(409, "El estudio todavía no tiene un formulario cargado: las preguntas de lugar salen de él.",
                                          motivo = "sin_formulario")
  base <- .territorio_chr(base)[1]
  if (is.na(base) || !nzchar(base)) base <- estudio_active_base(sid) %||% ""
  if (!nzchar(base) || !base %in% names(fuentes)) base <- names(fuentes)[[1]]
  base
}

#' GET /api/territorio/estudio: las preguntas de lugar de una base y las que parecen serlo
#' @keywords internal
territorio_estudio_resumen <- function(sid, base = NULL) {
  base <- .territorio_base(sid, base)
  s <- session_get(sid)
  crudo <- estudio_inst_sources_crudas(sid, s)[[base]]
  del_formulario <- names(territorio_estudio_lugares(crudo))
  inst <- estudio_inst_sources(sid)[[base]]
  decl <- territorio_estudio_declaraciones(s, base)
  lugares <- territorio_estudio_lugares(inst)
  vistas <- lapply(lugares, function(l) .territorio_vista_lugar(l, if (l$variable %in% names(decl)) "procesamiento" else "formulario"))
  desmarcadas <- names(decl)[vapply(decl, function(d) identical(d$nivel, "ninguno"), logical(1))]
  list(base_datos = base, lugares = unname(vistas),
       desmarcadas = as.list(intersect(desmarcadas, del_formulario)),
       candidatas = .territorio_candidatas(inst, excluir = names(lugares)))
}

#' PUT /api/territorio/estudio: marca (o desmarca) una pregunta de lugar en Procesamiento
#'
#' Valida contra el formulario: la pregunta es de una opción, cada código es de su lista, cada ubigeo está en el
#' catálogo del INEI para el nivel y la zona es un rótulo corto. `nivel = "ninguno"` desmarca; `restablecer = TRUE`
#' borra lo marcado aquí y vuelve a lo que dice el formulario.
#' @keywords internal
territorio_estudio_declarar <- function(sid, body) {
  base <- .territorio_base(sid, body$base_datos)
  var <- .territorio_chr(body$variable)[1]
  if (is.na(var) || !nzchar(var)) .territorio_error(400, "Falta la pregunta de lugar ('variable').", motivo = "variable")
  s <- session_get(sid)
  todas <- if (is.list(s$territorio_estudio)) s$territorio_estudio else list()
  propias <- if (is.list(todas[[base]])) todas[[base]] else list()
  if (isTRUE(body$restablecer)) {
    propias[[var]] <- NULL
  } else {
    crudo <- estudio_inst_sources_crudas(sid, s)[[base]]
    lista <- .territorio_lista_de(crudo$survey, var)
    if (is.na(lista)) .territorio_error(400, sprintf("'%s' no es una pregunta de una opción del formulario: un lugar se elige de una lista.", var),
                                        motivo = "variable", variable = var)
    d <- .territorio_norm_declaracion(list(nivel = body$nivel, ambitos = body$ambitos))
    if (is.null(d)) .territorio_error(400, "El nivel del lugar debe ser departamento, provincia, distrito o ninguno.", motivo = "nivel",
                                      admitidos = as.list(c(names(TERRITORIO_NIVELES), "ninguno")))
    op <- .territorio_opciones_lista(crudo$choices, lista)
    cods <- vapply(d$ambitos, `[[`, "", "codigo")
    ajenos <- setdiff(cods, op$codigo)
    if (length(ajenos)) .territorio_error(400, sprintf("La lista de '%s' no tiene %s: %s.", var,
                                                      if (length(ajenos) == 1L) "el código" else "los códigos", paste(ajenos, collapse = ", ")),
                                          motivo = "codigo", codigos = as.list(ajenos))
    if (anyDuplicated(cods)) .territorio_error(400, "Un código de opción va una sola vez.", motivo = "codigo",
                                               codigos = as.list(unique(cods[duplicated(cods)])))
    if (!identical(d$nivel, "ninguno")) {
      ubis <- vapply(d$ambitos, `[[`, "", "ubigeo")
      fuera <- setdiff(ubis[nzchar(ubis)], .tablero_geo_ubigeos_admitidos(d$nivel))
      if (length(fuera)) .territorio_error(400, sprintf("Estos códigos no están en el catálogo del INEI para el nivel %s: %s.", d$nivel,
                                                       paste(fuera, collapse = ", ")), motivo = "ubigeo", ubigeos = as.list(fuera))
      zonas <- vapply(d$ambitos, `[[`, "", "zona")
      if (any(nchar(zonas) > .TERRITORIO_ZONA_MAX)) .territorio_error(400, sprintf("El nombre de una zona tiene hasta %d caracteres.", .TERRITORIO_ZONA_MAX),
                                                                    motivo = "zona")
    }
    propias[[var]] <- d
  }
  todas[[base]] <- if (length(propias)) propias else NULL
  # session_set marca el proyecto con cambios sin guardar.
  session_set(sid, "territorio_estudio", if (length(todas)) todas else NULL)
  territorio_estudio_resumen(sid, base)
}
