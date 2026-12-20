# Unir opciones y "Otras respuestas" (Analítica › Categorías).
#
# Decisión de Gonzalo (2026-12-19, ítem I3 del revamp del Dashboard): unir
# opciones de una pregunta y juntar las de pocos casos en "Otras respuestas" se
# declaran en Analítica, no en el tablero. Analítica es la fuente: Frecuencias,
# Cruces, Gráficos y el Dashboard leen la misma declaración y muestran las mismas
# filas.
#
# Dónde se declara: `cfg$uniones_opciones`, por lista de opciones (`list_name`),
# como el orden de categorías y la escala. Vale para todas las preguntas que usan
# la lista.
#
#   uniones_opciones: {
#     "<list_name>": {
#       uniones: [{ etiqueta: "Transporte público", codigos: ["2", "3"] }],
#       otras:   { activo: true, umbral: 5, unidad: "porcentaje" | "casos" }
#     }
#   }
#
# Qué hace en cada pregunta de la lista:
#
# - Unir: las opciones de `codigos` pasan a ser una sola, con la etiqueta de la
#   unión y el código de la primera de ellas en el orden de la lista. Queda en el
#   lugar de esa primera opción.
# - "Otras respuestas": las opciones con menos casos que el umbral se juntan en
#   una, al final de las opciones (antes de los códigos especiales 90 a 99). El
#   umbral es por pregunta: en porcentaje, sobre los casos que respondieron la
#   pregunta; en casos, el conteo. Los casos son SIN ponderar y de la base
#   analítica entera (con el universo ya aplicado), así que el juego de opciones
#   no cambia con un filtro ni con el peso. Entran las opciones sin casos. No
#   entran los códigos especiales ni las opciones que ya están en una unión. Solo
#   se agrupa si caen dos opciones o más: una sola conserva su nombre. Si caerían
#   todas (y no hay uniones), no se aplica y se avisa (`otras_todas`).
# - En una pregunta de respuesta múltiple se une por persona: la opción unida
#   está marcada si la persona marcó cualquiera de las que la forman. Así nadie
#   cuenta dos veces.
#
# Dónde NO se aplica:
#
# - En una lista ordinal (escala, declarada o detectada en Analítica): unir puntos
#   de una escala cambia sus códigos y el promedio de escala saldría mal. Para
#   escalas están los extremos favorable y desfavorable del tablero. La vista de
#   Categorías lo dice (`aviso` "lista_ordinal").
# - En la base final, el SAV y el libro de códigos: ahí se entrega lo que
#   respondió cada persona. Solo lo leen las tablas (Frecuencias y Cruces), los
#   gráficos y el tablero.
#
# Orden de las etapas en quien lo consume: después de la revisión de datos
# (etiquetas y orden de categorías) y de la ponderación, que calibra con los
# códigos originales. En Cruces, el juego se resuelve con la base entera y se
# aplica después de excluir las categorías de cruce, que se nombran por su
# código original.
#
# Una unión que nombra un código que la lista no tiene no se aplica a ese código
# y se avisa (`codigo_desconocido`); una unión que se queda con menos de dos
# opciones conocidas no se aplica y se avisa (`union_incompleta`). Una opción en
# dos uniones la rechaza la configuración al guardarse (`.uniones_opciones_validar`).

ETIQUETA_OTRAS_RESPUESTAS <- "Otras respuestas"
.UNIONES_UNIDADES <- c("porcentaje", "casos")
.UNIONES_UMBRAL_DEFECTO <- 5

.uniones_chr <- function(x) {
  x <- as.character(unlist(x %||% character(0), use.names = FALSE))
  x <- trimws(x[!is.na(x)])
  x[nzchar(x)]
}

#' Declaración de uniones de la configuración de Analítica, normalizada
#'
#' @return Lista por `list_name` con `uniones` (lista de `etiqueta`, `codigos`) y
#'   `otras` (`activo`, `umbral`, `unidad`). Las listas sin nada que hacer no
#'   aparecen.
#' @keywords internal
.uniones_opciones_from_cfg <- function(cfg) {
  raw <- (cfg %||% list())[["uniones_opciones", exact = TRUE]]
  if (!is.list(raw) || !length(raw) || is.null(names(raw))) return(list())
  out <- list()
  for (ln in names(raw)) {
    if (!nzchar(trimws(ln %||% ""))) next
    e <- raw[[ln]]
    if (!is.list(e)) next
    uniones <- list()
    for (u in e$uniones %||% list()) {
      if (!is.list(u)) next
      cods <- unique(.uniones_chr(u$codigos))
      etiqueta <- trimws(as.character(u$etiqueta %||% "")[1])
      if (length(cods) < 2L || is.na(etiqueta) || !nzchar(etiqueta)) next
      uniones[[length(uniones) + 1L]] <- list(etiqueta = etiqueta, codigos = cods)
    }
    o <- e$otras %||% list()
    unidad <- as.character(o$unidad %||% "porcentaje")[1]
    if (!unidad %in% .UNIONES_UNIDADES) unidad <- "porcentaje"
    umbral <- suppressWarnings(as.numeric(o$umbral %||% .UNIONES_UMBRAL_DEFECTO)[1])
    if (!is.finite(umbral) || umbral <= 0) umbral <- .UNIONES_UMBRAL_DEFECTO
    otras <- list(activo = isTRUE(o$activo), umbral = umbral, unidad = unidad)
    if (!length(uniones) && !otras$activo) next
    out[[ln]] <- list(uniones = uniones, otras = otras)
  }
  out
}

#' Valida la forma de `uniones_opciones` antes de guardar la configuración
#'
#' Falla con E_ANALITICA_UNIONES y la causa: una unión sin nombre o con menos de
#' dos opciones, una opción en dos uniones de la misma lista, un umbral fuera de
#' rango o una unidad desconocida. No mira la base: los códigos se comprueban al
#' aplicar, porque una misma lista puede venir de varias bases.
#' @keywords internal
.uniones_opciones_validar <- function(raw) {
  if (is.null(raw)) return(invisible(TRUE))
  mal <- function(mensaje, ...) stop_api(400, "E_ANALITICA_UNIONES", mensaje, details = list(...))
  if (!is.list(raw) || (length(raw) && is.null(names(raw)))) {
    mal("'uniones_opciones' debe ser un objeto con una entrada por lista de opciones.")
  }
  for (ln in names(raw)) {
    e <- raw[[ln]]
    if (!is.list(e)) mal(sprintf("La entrada de la lista '%s' debe ser un objeto.", ln), lista = ln)
    vistos <- character(0)
    if (!is.null(e$uniones) && !is.list(e$uniones)) {
      mal(sprintf("Las uniones de la lista '%s' deben ser una lista de objetos.", ln), lista = ln)
    }
    for (u in e$uniones %||% list()) {
      if (!is.list(u)) mal(sprintf("Una unión de la lista '%s' debe ser un objeto con nombre y opciones.", ln), lista = ln)
      etiqueta <- trimws(as.character(u$etiqueta %||% "")[1])
      cods <- unique(.uniones_chr(u$codigos))
      if (is.na(etiqueta) || !nzchar(etiqueta)) {
        mal(sprintf("Una unión de la lista '%s' no tiene nombre.", ln), lista = ln)
      }
      if (length(cods) < 2L) {
        mal(sprintf("La unión \"%s\" de la lista '%s' necesita dos opciones o más.", etiqueta, ln),
            lista = ln, union = etiqueta)
      }
      repetidos <- intersect(cods, vistos)
      if (length(repetidos)) {
        mal(sprintf("La opción '%s' de la lista '%s' está en dos uniones: una opción va en una sola.",
                    repetidos[[1]], ln), lista = ln, codigo = repetidos[[1]])
      }
      vistos <- c(vistos, cods)
    }
    o <- e$otras %||% list()
    if (!is.list(o)) mal(sprintf("\"%s\" de la lista '%s' debe ser un objeto.", ETIQUETA_OTRAS_RESPUESTAS, ln), lista = ln)
    if (!is.null(o$unidad) && !as.character(o$unidad)[1] %in% .UNIONES_UNIDADES) {
      mal(sprintf("La unidad del umbral de la lista '%s' debe ser 'porcentaje' o 'casos'.", ln), lista = ln)
    }
    if (!is.null(o$umbral)) {
      u <- suppressWarnings(as.numeric(o$umbral)[1])
      tope <- if (identical(as.character(o$unidad %||% "porcentaje")[1], "casos")) Inf else 100
      if (!is.finite(u) || u <= 0 || u > tope) {
        mal(sprintf("El umbral de \"%s\" de la lista '%s' debe ser un número mayor que 0%s.",
                    ETIQUETA_OTRAS_RESPUESTAS, ln, if (is.finite(tope)) " y hasta 100" else ""),
            lista = ln)
      }
    }
  }
  invisible(TRUE)
}

# Códigos especiales de la casa (90 a 99): no entran a "Otras respuestas".
.uniones_es_especial <- function(codes) {
  n <- suppressWarnings(as.numeric(codes))
  !is.na(n) & n >= 90 & n <= 99 & n == round(n)
}

.uniones_tipo <- function(type) {
  t <- trimws(as.character(type %||% ""))
  if (grepl("^select_one\\b", t)) "one" else if (grepl("^select_multiple\\b", t)) "multiple" else ""
}

.uniones_lista_de <- function(survey, i) {
  ln <- if ("list_name" %in% names(survey)) as.character(survey$list_name[[i]] %||% "") else ""
  if (is.na(ln)) ln <- ""
  if (!nzchar(ln)) {
    m <- regmatches(as.character(survey$type[[i]]), regexec("^select_(?:one|multiple)\\s+(\\S+)",
                                                            as.character(survey$type[[i]]), perl = TRUE))[[1]]
    ln <- if (length(m) >= 2L) m[[2]] else ""
  }
  ln
}

# Columna de cada código de una múltiple (NA si la base no la trae).
.uniones_columnas_multiple <- function(data, var, codes) {
  vapply(codes, function(cd) .analitica_find_dummy_col(names(data), var, cd), character(1))
}

# Casos sin ponderar de cada código y casos que respondieron la pregunta.
.uniones_conteos <- function(data, var, tipo, codes) {
  if (identical(tipo, "one")) {
    x <- as.character(data[[var]])
    x[!is.na(x) & !nzchar(trimws(x))] <- NA_character_
    base <- sum(!is.na(x))
    n <- stats::setNames(vapply(codes, function(cd) sum(x == cd, na.rm = TRUE), numeric(1)), codes)
    return(list(n = n, base = base, n_grupo = function(miembros) sum(n[miembros])))
  }
  cols <- .uniones_columnas_multiple(data, var, codes)
  marcas <- lapply(cols, function(cl) {
    if (is.na(cl)) return(rep(FALSE, nrow(data)))
    v <- suppressWarnings(as.numeric(as.character(data[[cl]])))
    !is.na(v) & v == 1
  })
  n <- vapply(marcas, sum, numeric(1))
  alguna <- if (length(marcas)) Reduce(`|`, marcas) else rep(FALSE, nrow(data))
  names(marcas) <- codes
  # En una múltiple el grupo cuenta personas: quien marcó dos de sus opciones cuenta una vez.
  n_grupo <- function(miembros) sum(Reduce(`|`, marcas[miembros]))
  list(n = stats::setNames(n, codes), base = sum(alguna), n_grupo = n_grupo)
}

#' Qué opciones se unen en cada pregunta de la base
#'
#' @param data,inst Base e instrumento ya revisados (etiquetas y orden de Analítica).
#' @param cfg Configuración de Analítica.
#' @param ordinal_lists Listas ordinales efectivas de la base
#'   (`.orden_categorias_ordinal_set`); se calculan si no vienen.
#' @return `list(variables, avisos)`. `variables` va por nombre de variable con
#'   `variable`, `lista`, `tipo` (`one`/`multiple`) y `grupos`: cada grupo trae
#'   `clase` (`union` u `otras`), `etiqueta`, `codigo` (el que queda) y `codigos`
#'   (los que forman el grupo, en el orden de la lista), más `n` y `base` de la
#'   pregunta. `avisos`: `codigo`, `mensaje`, `lista` y, si aplica, `variable`.
#' @keywords internal
.uniones_opciones_plan <- function(data, inst, cfg, ordinal_lists = NULL) {
  decl <- .uniones_opciones_from_cfg(cfg)
  vacio <- list(variables = list(), avisos = list())
  sv <- inst$survey
  if (!length(decl) || !is.data.frame(data) || !is.data.frame(sv) || !all(c("name", "type") %in% names(sv))) {
    return(vacio)
  }
  ordinal_lists <- ordinal_lists %||% tryCatch(.orden_categorias_ordinal_set(inst, cfg), error = function(e) character(0))
  avisos <- list()
  avisar <- function(codigo, mensaje, lista, variable = NULL) {
    a <- list(codigo = codigo, mensaje = mensaje, lista = lista)
    if (!is.null(variable)) a$variable <- variable
    avisos[[length(avisos) + 1L]] <<- a
  }
  for (ln in intersect(names(decl), as.character(unlist(ordinal_lists)))) {
    avisar("lista_ordinal",
           sprintf("La lista '%s' es una escala: sus opciones no se unen ni se juntan en \"%s\", porque el promedio de escala saldría mal. Para escalas están los extremos favorable y desfavorable del tablero.",
                   ln, ETIQUETA_OTRAS_RESPUESTAS), ln)
  }
  variables <- list()
  for (i in seq_len(nrow(sv))) {
    var <- as.character(sv$name[[i]])
    tipo <- .uniones_tipo(sv$type[[i]])
    if (is.na(var) || !nzchar(var) || !nzchar(tipo)) next
    ln <- .uniones_lista_de(sv, i)
    if (!ln %in% names(decl) || ln %in% ordinal_lists) next
    entrada <- inst$orders_list[[var]]
    codes <- as.character(entrada$names %||% character(0))
    if (!length(codes)) next
    if (identical(tipo, "one") && !var %in% names(data)) next
    if (identical(tipo, "multiple") && all(is.na(.uniones_columnas_multiple(data, var, codes)))) next
    d <- decl[[ln]]
    conteo <- .uniones_conteos(data, var, tipo, codes)
    grupos <- list()
    usados <- character(0)
    for (u in d$uniones) {
      desconocidos <- setdiff(u$codigos, codes)
      if (length(desconocidos)) {
        avisar("codigo_desconocido",
               sprintf("La unión \"%s\" de la lista '%s' nombra %s, que la pregunta '%s' no tiene.",
                       u$etiqueta, ln, paste(sprintf("'%s'", desconocidos), collapse = ", "), var), ln, var)
      }
      miembros <- codes[codes %in% setdiff(u$codigos, usados)]
      if (length(miembros) < 2L) {
        avisar("union_incompleta",
               sprintf("La unión \"%s\" no se aplica en '%s': le quedan menos de dos opciones de la pregunta.",
                       u$etiqueta, var), ln, var)
        next
      }
      usados <- c(usados, miembros)
      grupos[[length(grupos) + 1L]] <- list(
        clase = "union", etiqueta = u$etiqueta, codigo = miembros[[1]], codigos = miembros,
        n = conteo$n_grupo(miembros))
    }
    if (isTRUE(d$otras$activo) && conteo$base > 0) {
      libres <- codes[!codes %in% usados & !.uniones_es_especial(codes)]
      n <- conteo$n[libres]
      pocos <- if (identical(d$otras$unidad, "casos")) n < d$otras$umbral else 100 * n / conteo$base < d$otras$umbral
      miembros <- libres[pocos]
      # "Otras respuestas" no se queda con todas las opciones: alguna conserva su nombre.
      if (length(miembros) >= 2L && length(miembros) == length(libres) && !length(usados)) {
        avisar("otras_todas",
               sprintf("En '%s' todas las opciones quedan bajo el umbral: \"%s\" no se aplica, porque no quedaría ninguna con su nombre. Baja el umbral.",
                       var, ETIQUETA_OTRAS_RESPUESTAS), ln, var)
        miembros <- character(0)
      }
      if (length(miembros) >= 2L) {
        grupos[[length(grupos) + 1L]] <- list(
          clase = "otras", etiqueta = ETIQUETA_OTRAS_RESPUESTAS, codigo = miembros[[1]], codigos = miembros,
          n = conteo$n_grupo(miembros))
      }
    }
    if (!length(grupos)) next
    variables[[var]] <- list(variable = var, lista = ln, tipo = tipo, base = conteo$base, grupos = grupos)
  }
  list(variables = variables, avisos = avisos)
}

# Reescribe el mapa de etiquetas de una columna (`attr(, "labels")`) quitando los
# códigos que se van y poniendo la etiqueta del que queda. Conserva la
# orientación del atributo (códigos en los nombres o en los valores).
.uniones_relabel <- function(col, quedan, se_van, etiqueta) {
  labs <- attr(col, "labels", exact = TRUE)
  if (is.null(labs) || !length(labs)) return(col)
  nms <- as.character(names(labs) %||% rep("", length(labs)))
  vals <- as.character(unname(labs))
  codigos_en_nombres <- any(nms %in% c(quedan, se_van)) || !any(vals %in% c(quedan, se_van))
  if (codigos_en_nombres) {
    keep <- !nms %in% se_van
    out <- labs[keep]
    out[nms[keep] == quedan] <- etiqueta
  } else {
    keep <- !vals %in% se_van
    out <- labs[keep]
    names(out)[vals[keep] == quedan] <- etiqueta
  }
  attr(col, "labels") <- out
  col
}

# Nuevo orden de la pregunta: los que se van salen; el que queda conserva el
# lugar de su primera opción (unión) o va al final de las opciones, antes de los
# especiales ("Otras respuestas").
.uniones_reordenar <- function(entrada, g) {
  names_ <- as.character(entrada$names)
  labels_ <- as.character(entrada$labels %||% names_)
  se_van <- setdiff(g$codigos, g$codigo)
  keep <- !names_ %in% se_van
  names_ <- names_[keep]
  labels_ <- labels_[keep]
  labels_[names_ == g$codigo] <- g$etiqueta
  if (identical(g$clase, "otras")) {
    i <- which(names_ == g$codigo)
    resto_n <- names_[-i]
    resto_l <- labels_[-i]
    esp <- .uniones_es_especial(resto_n)
    pos <- if (any(esp)) min(which(esp)) - 1L else length(resto_n)
    names_ <- append(resto_n, g$codigo, after = pos)
    labels_ <- append(resto_l, g$etiqueta, after = pos)
  }
  entrada$names <- names_
  entrada$labels <- labels_
  entrada
}

.uniones_aplicar_variable <- function(data, info) {
  var <- info$variable
  for (g in info$grupos) {
    se_van <- setdiff(g$codigos, g$codigo)
    if (identical(info$tipo, "one")) {
      col <- data[[var]]
      x <- as.character(col)
      mover <- !is.na(x) & x %in% se_van
      if (any(mover)) {
        nuevo <- if (is.numeric(col)) suppressWarnings(as.numeric(g$codigo)) else g$codigo
        col[mover] <- nuevo
      }
      col <- .uniones_relabel(col, g$codigo, se_van, g$etiqueta)
      data[[var]] <- col
      next
    }
    cols <- .uniones_columnas_multiple(data, var, g$codigos)
    destino <- cols[[g$codigo]]
    presentes <- cols[!is.na(cols)]
    if (!length(presentes)) next
    vals <- lapply(presentes, function(cl) suppressWarnings(as.numeric(as.character(data[[cl]]))))
    marcada <- Reduce(`|`, lapply(vals, function(v) !is.na(v) & v == 1))
    respondida <- Reduce(`|`, lapply(vals, function(v) !is.na(v)))
    nuevo <- ifelse(marcada, 1, ifelse(respondida, 0, NA_real_))
    plantilla <- data[[presentes[[1]]]]
    if (is.na(destino)) {
      # La base solo trae dummies de los códigos observados: si falta la del código que se queda, se crea con
      # el nombre de la primera presente cambiando su código por el que se conserva (`medios.2` -> `medios.1`).
      cod_p <- names(presentes)[[1]]
      nombre_p <- unname(presentes[[1]])
      destino <- paste0(substr(nombre_p, 1L, nchar(nombre_p) - nchar(cod_p)), g$codigo)
    }
    attrs <- attributes(plantilla)
    col <- if (is.numeric(plantilla)) nuevo else as.character(nuevo)
    for (a in setdiff(names(attrs), c("names", "class", "levels"))) attr(col, a) <- attrs[[a]]
    attr(col, "label") <- g$etiqueta
    data[[destino]] <- col
    data[setdiff(unname(presentes), destino)] <- NULL
    # Una múltiple que además trae su columna de texto ("1 3") se reescribe igual.
    if (var %in% names(data) && is.character(data[[var]])) {
      data[[var]] <- vapply(strsplit(data[[var]], "\\s+"), function(tk) {
        if (length(tk) == 1L && is.na(tk)) return(NA_character_)
        tk[tk %in% se_van] <- g$codigo
        paste(unique(tk[nzchar(tk)]), collapse = " ")
      }, character(1))
    }
  }
  data
}

# Orden de cada pregunta unida en una lista de órdenes (`orders_list`).
.uniones_reordenar_lista <- function(ol, vars) {
  for (info in vars) {
    entrada <- ol[[info$variable]]
    if (is.null(entrada)) next
    for (g in info$grupos) entrada <- .uniones_reordenar(entrada, g)
    ol[[info$variable]] <- entrada
  }
  ol
}

#' Aplica al instrumento las uniones resueltas por `.uniones_opciones_plan`
#' @keywords internal
.uniones_opciones_aplicar_inst <- function(inst, plan) {
  vars <- (plan %||% list())$variables %||% list()
  if (!length(vars) || !is.list(inst) || is.null(inst$orders_list)) return(inst)
  inst$orders_list <- .uniones_reordenar_lista(inst$orders_list, vars)
  inst
}

#' Aplica a la base las uniones resueltas por `.uniones_opciones_plan`
#'
#' La base lleva `attr(, "uniones_opciones")` con el plan. `reporte_data()`
#' adjunta el instrumento en `attr(, "instrumento_reporte")` y varios lectores lo
#' prefieren: su orden de cada pregunta unida se reescribe igual (mismo patrón
#' que el orden de categorías, router_graficos.R).
#' @keywords internal
.uniones_opciones_aplicar_data <- function(data, plan) {
  vars <- (plan %||% list())$variables %||% list()
  if (!length(vars) || !is.data.frame(data)) return(data)
  for (info in vars) data <- .uniones_aplicar_variable(data, info)
  ir <- attr(data, "instrumento_reporte", exact = TRUE)
  if (is.list(ir) && !is.null(ir$orders_list)) {
    ir$orders_list <- .uniones_reordenar_lista(ir$orders_list, vars)
    attr(data, "instrumento_reporte") <- ir
  }
  attr(data, "uniones_opciones") <- plan
  data
}

#' Aplica a la base y al instrumento las uniones resueltas
#' @return `list(data, inst)`.
#' @keywords internal
.uniones_opciones_aplicar <- function(data, inst, plan) {
  list(data = .uniones_opciones_aplicar_data(data, plan), inst = .uniones_opciones_aplicar_inst(inst, plan))
}

#' Resuelve y aplica en un paso (base de un solo uso: Frecuencias, Gráficos)
#' @keywords internal
.uniones_opciones_en_base <- function(data, inst, cfg, ordinal_lists = NULL) {
  plan <- .uniones_opciones_plan(data, inst, cfg, ordinal_lists)
  .uniones_opciones_aplicar(data, inst, plan)
}

#' ¿Cambió la declaración de uniones entre dos configuraciones?
#' @keywords internal
.uniones_opciones_cambian <- function(prev, nueva) {
  a <- jsonlite::toJSON(.uniones_opciones_from_cfg(prev), auto_unbox = TRUE, null = "null")
  b <- jsonlite::toJSON(.uniones_opciones_from_cfg(nueva), auto_unbox = TRUE, null = "null")
  !identical(as.character(a), as.character(b))
}

#' Uniones de Analítica en las fuentes de Gráficos, base por base
#'
#' Cada base con su configuración de Analítica (ADR 0061, el mismo criterio que
#' el orden de categorías). Va después del peso y del orden de categorías. Las
#' listas ordinales son las que el pase de orden ya dejó en
#' `inst$listas_ordinales`.
#' @keywords internal
.graficos_uniones_opciones_sources <- function(sid, src) {
  inst_sources <- src$inst_sources
  if (!is.list(inst_sources) || !length(inst_sources)) return(src)
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) return(src)
  for (nm in intersect(names(inst_sources), names(src$data_sources))) {
    cfg <- .analitica_cfg_para_base(sid, nm, s = s)
    if (!length(.uniones_opciones_from_cfg(cfg))) next
    unidas <- .uniones_opciones_en_base(src$data_sources[[nm]], inst_sources[[nm]], cfg,
                                        inst_sources[[nm]]$listas_ordinales)
    src$data_sources[[nm]] <- unidas$data
    inst_sources[[nm]] <- unidas$inst
  }
  src$inst_sources <- inst_sources
  src
}

#' Declaración de uniones con la que se arma una base de una corrida multibase
#'
#' La base activa usa la config de la corrida; una hermana usa la suya (como Gráficos), y en un estudio que no
#' guarda por base cae en la global (`.analitica_cfg_para_base`).
#' @keywords internal
.uniones_cfg_base <- function(sid, base, cfg) {
  if (is.null(base) || !nzchar(as.character(base))) return(cfg)
  activa <- as.character(tryCatch(.analitica_scoped_base(sid), error = function(e) NULL) %||% "")
  if (nzchar(activa) && identical(activa, as.character(base))) return(cfg)
  propia <- tryCatch(.analitica_cfg_para_base(sid, as.character(base)), error = function(e) NULL)
  list(uniones_opciones = (propia %||% list())[["uniones_opciones", exact = TRUE]])
}

#' Vista de una lista: qué queda en cada pregunta con una declaración dada
#'
#' La usa Analítica › Categorías para mostrar el resultado antes de guardar. Lee
#' la base activa como Frecuencias (universo y revisión de datos) y resuelve el
#' plan con `declaracion` en lugar de la guardada para esa lista.
#' @param lista `list_name`.
#' @param declaracion Entrada de `uniones_opciones` para la lista (`NULL` = la
#'   guardada).
#' @return `list(lista, ordinal, preguntas, avisos)`. Cada pregunta: `variable`,
#'   `etiqueta`, `tipo`, `base` (casos que respondieron, sin ponderar) y
#'   `grupos` (`clase`, `etiqueta`, `codigo`, `codigos`, `n`).
#' @keywords internal
.uniones_opciones_vista <- function(sid, lista, declaracion = NULL) {
  lista <- trimws(as.character(lista %||% "")[1])
  if (is.na(lista) || !nzchar(lista)) {
    stop_api(400, "E_ANALITICA_UNIONES", "Falta la lista de opciones ('lista').", details = list(campo = "lista"))
  }
  if (!is.null(declaracion)) .uniones_opciones_validar(stats::setNames(list(declaracion), lista))
  ctx <- .load_rp_data(sid)
  cfg <- .analitica_cfg_with_effective_source(sid, .analitica_get_config(sid))
  reviewed <- .analitica_apply_data_review(ctx$rp_data, ctx$rp_inst, cfg)
  ordinales <- .orden_categorias_ordinal_set(reviewed$inst, cfg)
  propia <- cfg
  decl <- .uniones_opciones_from_cfg(cfg)
  if (!is.null(declaracion)) decl[[lista]] <- declaracion else decl <- decl[intersect(lista, names(decl))]
  propia$uniones_opciones <- decl[intersect(lista, names(decl))]
  plan <- .uniones_opciones_plan(reviewed$data, reviewed$inst, propia, ordinales)
  preguntas <- unname(lapply(plan$variables, function(v) list(
    variable = v$variable,
    etiqueta = .analitica_var_label(reviewed$inst, v$variable),
    tipo = v$tipo,
    base = as.integer(v$base),
    grupos = lapply(v$grupos, function(g) list(
      clase = g$clase, etiqueta = g$etiqueta, codigo = g$codigo,
      codigos = as.list(g$codigos), n = as.integer(g$n)))
  )))
  list(
    lista = lista,
    ordinal = lista %in% as.character(unlist(ordinales)),
    preguntas = preguntas,
    avisos = Filter(function(a) identical(a$lista, lista), plan$avisos)
  )
}
