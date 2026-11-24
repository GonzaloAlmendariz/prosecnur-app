# Agrupaciones en la tarjeta de diferencias del tablero (ADR 0151; contrato E3, sección 20).
#
# Una agrupación es la que declara el documento (`agrupaciones`, dashboard_tablero_agrupaciones.R): un id, su nombre
# y los códigos que suma. `codigo` y `otra` de la consulta aceptan ese id además del código de una opción. Aquí no se
# calcula ninguna cifra nueva:
#
#   valor y base de cada grupo   las celdas `grupos` del cruce del resolver (`.tablero_grupos_cruce`): la suma de las
#                                proporciones de sus opciones en la columna, sobre la base de la columna (la misma de
#                                cada opción, con los códigos especiales que el estudio cuenta en ella).
#   total                        las celdas `grupos` de la frecuencia del resolver (`.tablero_grupos_resolver`).
#   prueba                       `.tarjetas_evaluar_cruce` con `top2box`, la de las tarjetas de las láminas: la fila es la
#                                unión de las opciones caso por caso (`.sig_indicadores_derivar`).
#
# Los códigos se llevan a las filas de los indicadores por código (`ind$codigos`); el rótulo solo nombra la columna.
#
# Ajuste del p. Con Bonferroni en la fila, la agrupación es su propia fila: se ajusta por sus comparaciones frente al
# resto (una por grupo) y no cambia el p de ninguna opción. Con Benjamini-Hochberg del estudio rige el ADR 0129 (Familia):
# la prueba de la tarjeta es cada grupo frente al resto y esa prueba no entra a la familia (que fijan el plan y Analítica,
# `.sig_combinaciones_estudio`, ADR 0128 §3); su p se ajusta contra ella por interpolación monótona (`.sig_bh_q`). Así,
# declarar una agrupación en el tablero no cambia ninguna letra ni marca ya generada. Si una lámina ya declara ese Top Two
# Box con dos grupos, su p está en la familia y el ajuste es el mismo.
#
# Qué agrupación se prueba (`.tablero_dif_agrupacion_prueba`). Lo deciden las respuestas que DECLARA, una por una con la
# regla del estudio (`.sig_filas_a_probar`, como una opción), no su nombre ni las que tienen casos con el filtro:
#   todas fuera de la prueba (no sabe, no responde, otra)   sin prueba, `fuera_de_prueba`, como una opción.
#   alguna fuera, no todas                                  abstención `agrupacion_fuera_de_prueba`: las cifras se ven.
#   el id reservado `_otros`                                sin prueba, `fuera_de_prueba`: es la respuesta "Otros" de la
#                                                           pregunta (ADR 0128 §4, punto 5), se llame como se llame.
# Con `incluir_ns` en la regla del estudio, todas se prueban.
#
# Abstenciones propias (`estado` "abstencion", nunca un error):
#   agrupacion                  no se calcula aquí (respuesta múltiple, extremo sin escala confirmada, códigos que la
#                               pregunta no tiene o que no se separan), la pregunta no la declara, nadie dio sus
#                               respuestas con el filtro, o la otra respuesta es parte de ella. Sin cifras.
#   agrupacion_ambigua          su id es también el código de una opción de la pregunta. Sin cifras. Se resuelve aquí y
#                               no al guardar: ver `.tablero_norm_agrupaciones` (dashboard_tablero_modelo_capas.R).
#   agrupacion_fuera_de_prueba  arriba.
#   no_cuadra                   la prueba no cuenta lo mismo que el cruce en algún grupo. Se comprueba siempre que hay
#                               evaluación, también sin prueba y con otra respuesta. Con una opción solo ese grupo queda
#                               sin marca; con una agrupación no se marca ninguno, porque el resto de los demás lo
#                               incluye, y el que no cuadra va sin cifra ni base. Esa tarjeta no se publica.
#
# Una agrupación no sirve como grupo de comparación (`por`) ni como filtro.

#' Qué es un código de la consulta: una opción o una agrupación de la pregunta
#'
#' @return `list(codigo, grupo, tipo, falla, motivo)`; `tipo` "opcion" o "agrupacion"; `grupo`, la declarada o NULL;
#'   `falla`, el texto por el que la agrupación no se calcula, o NULL; `motivo`, el de la abstención si hay `falla`.
#' @keywords internal
.tablero_dif_objetivo <- function(ctx, var, codigo) {
  out <- list(codigo = codigo, grupo = NULL, tipo = "opcion", falla = NULL, motivo = "agrupacion")
  grupo <- Find(function(g) identical(g$id, codigo), .tablero_grupos_de(ctx$agrupaciones, var))   # dashboard_tablero_agrupaciones.R
  if (codigo %in% .tablero_parte_codigos_conocidos(ctx$fuente, var)) {   # dashboard_tablero_resolver_partes.R
    if (is.null(grupo)) return(out)
    # El pedido no dice cuál de las dos: comparar la opción daría otra cifra que la que muestra el bloque agrupado.
    out$tipo <- "agrupacion"; out$grupo <- grupo; out$motivo <- "agrupacion_ambigua"
    out$falla <- sprintf("La agrupación \"%s\" y una respuesta de la pregunta usan el mismo código, y la tarjeta no puede saber cuál comparar. Vuelve a crear la agrupación en Datos.",
                         grupo$etiqueta)
    return(out)
  }
  if (is.null(grupo)) {
    conocidos <- c(TABLERO_AGRUPACION_EXTREMOS, TABLERO_AGRUPACION_OTROS,
                   unlist(lapply(ctx$agrupaciones, function(gs) vapply(gs, `[[`, "", "id")), use.names = FALSE))
    if (!codigo %in% conocidos) return(out)
    out$tipo <- "agrupacion"
    out$falla <- "No se marcan diferencias: la pregunta no declara esta agrupación."
    return(out)
  }
  out$tipo <- "agrupacion"; out$grupo <- grupo
  if (.tablero_dif_es_multiple(ctx, var)) {   # dashboard_tablero_diferencias.R
    out$falla <- sprintf("No se marcan diferencias: en una pregunta de respuesta múltiple una persona marca varias opciones y \"%s\" la contaría más de una vez.",
                         grupo$etiqueta)
    return(out)
  }
  e <- tryCatch({ .tablero_grupos_exigir_codigos(ctx$fuente, var, .tablero_grupos_de(ctx$agrupaciones, var)); NULL },
                api_error = function(e) e)
  if (!is.null(e)) out$falla <- .tablero_dif_agrupacion_falla(e, grupo)
  out
}

# ¿El error del resolver es de una agrupación? (`details$agrupacion`, dashboard_tablero_agrupaciones.R)
.tablero_dif_error_de_agrupacion <- function(e) {
  identical(e$code, "E_TABLERO_CONSULTA") && !is.null(e$details$agrupacion)
}

# Texto llano de un error de las agrupaciones del resolver, sin ids ni nombres de variables.
.tablero_dif_agrupacion_falla <- function(e, grupo) {
  causa <- if (!identical(e$details$agrupacion, grupo$id)) {
    "las agrupaciones de la pregunta no se pueden calcular y hay que revisarlas en Datos"
  } else if (!is.null(e$details$lista)) {
    sprintf("\"%s\" es un extremo de escala y las opciones de la pregunta no están confirmadas como escala", grupo$etiqueta)
  } else if (!is.null(e$details$codigos_inexistentes)) {
    sprintf("\"%s\" suma una respuesta que la pregunta no tiene", grupo$etiqueta)
  } else {
    sprintf("\"%s\" suma una respuesta que no se puede contar por separado", grupo$etiqueta)
  }
  sprintf("No se marcan diferencias: %s.", causa)
}

#' Cruce de la tarjeta, con las celdas de sus agrupaciones entre las de sus opciones
#'
#' Si una agrupación pedida no se calcula, el cruce sale sin agrupaciones (solo para validar el grupo y el corte) y
#' vuelve su causa en `falla`. Un error que no es de una agrupación pedida sigue su camino.
#' @return `list(cruce, falla)`.
#' @keywords internal
.tablero_dif_cruce <- function(ctx, var, por, lector, objetivos) {
  q <- list(medida = "cruce", variables = list(var), cruce = por, filtro = ctx$fijos$bloque)
  resolver <- function(agrupaciones) {
    r <- .tablero_resolver_consulta(ctx$fuente, q, lector, ctx$minimo, filtros = ctx$filtros, agrupaciones = agrupaciones,
                                    filtro_pagina = ctx$fijos$pagina)
    # La tarjeta dice las dos bases con su aviso `total_sobre_otra_base` (sección 20.3): no repite el del cruce
    # (dashboard_tablero_cruce_otra_base.R), que cuenta lo mismo.
    r$avisos <- Filter(function(a) !identical(a$codigo, TABLERO_AVISO_GRUPOS_OTRA_BASE), r$avisos)
    r
  }
  grupos <- Filter(function(o) identical(o$tipo, "agrupacion"), objetivos)
  if (!length(grupos)) return(list(cruce = resolver(ctx$agrupaciones), falla = NULL))
  falla <- Find(Negate(is.null), lapply(grupos, `[[`, "falla"))
  if (is.null(falla)) {
    cruce <- tryCatch(resolver(ctx$agrupaciones), api_error = function(e) e)
    if (!inherits(cruce, "api_error")) {
      ids <- vapply(grupos, `[[`, "", "codigo")
      cruce$celdas <- c(cruce$celdas, Filter(function(c) c$codigo %in% ids, cruce$grupos))
      return(list(cruce = cruce, falla = NULL))
    }
    if (!.tablero_dif_error_de_agrupacion(cruce)) stop(cruce)
    propio <- Find(function(o) identical(o$codigo, cruce$details$agrupacion), grupos) %||% grupos[[1]]
    falla <- .tablero_dif_agrupacion_falla(cruce, propio$grupo)
  }
  list(cruce = resolver(NULL), falla = falla)
}

#' Fila de la prueba de una agrupación: las filas de los indicadores que suma, por código
#' @return `list(fila, codigos, rotulos)`; `fila` NULL si ninguna de sus opciones tiene casos.
#' @keywords internal
.tablero_dif_fila_agrupacion <- function(ind, grupo) {
  cods <- as.character(unlist(grupo$codigos))
  hit <- vapply(ind$codigos, function(cs) any(as.character(cs) %in% cods), logical(1))
  rotulos <- names(ind$codigos)[hit]
  # El nombre con que `.tarjetas_evaluar_cruce` llama a la fila derivada.
  list(fila = if (length(rotulos)) paste(rotulos, collapse = " + ") else NULL,
       codigos = cods, rotulos = rotulos)
}

#' ¿La regla del estudio prueba la agrupación? Por las respuestas que declara (cabecera)
#'
#' @param data,orders_list Los de los indicadores: el rótulo de cada código sale de la misma función que nombra sus filas.
#' @return `list(se_prueba, fuera)`; `fuera`, los rótulos declarados que no entran en la prueba cuando otros sí entran.
#' @keywords internal
.tablero_dif_agrupacion_prueba <- function(grupo, var, data, orders_list, regla) {
  cods <- as.character(unlist(grupo$codigos))
  rotulos <- .sig_rotulos_de_codigos(cods, var, data, orders_list)   # graficos_significancia_indicadores.R
  entra <- vapply(seq_along(cods), function(i) {
    length(.sig_filas_a_probar(rotulos[[i]], stats::setNames(list(cods[[i]]), rotulos[[i]]), regla)) > 0L   # graficos_significancia_veredicto.R
  }, logical(1))
  otros <- identical(grupo$id, TABLERO_AGRUPACION_OTROS) && !isTRUE(regla$incluir_ns)
  list(se_prueba = any(entra) && !otros, fuera = if (any(entra)) unique(rotulos[!entra]) else character(0))
}

#' Abstención de una agrupación que declara respuestas fuera de la prueba, o NULL
#' @keywords internal
.tablero_dif_agrupacion_mezcla <- function(ap) {
  if (is.null(ap) || !length(ap$fuera)) return(NULL)
  list(motivo = "agrupacion_fuera_de_prueba",
       texto = sprintf("La agrupación incluye %s: %s.",
                       if (length(ap$fuera) == 1L) "una respuesta que no entra en la prueba" else "respuestas que no entran en la prueba",
                       .sig_lista_y(sprintf("\"%s\"", ap$fuera))))
}

#' Aviso de una agrupación que se llama como una opción: dos cifras distintas con el mismo nombre, se dice qué suma
#' @keywords internal
.tablero_dif_avisos_agrupacion <- function(objetivo, cruce) {
  g <- objetivo$grupo
  opciones <- Filter(function(c) !is.na(c$codigo) && c$codigo %in% unlist(g$codigos), cruce$celdas)
  nombres <- unique(vapply(cruce$celdas, function(c) if (identical(c$codigo, g$id)) NA_character_ else as.character(c$etiqueta), ""))
  if (!g$etiqueta %in% nombres) return(list())
  list(list(codigo = "agrupacion_homonima",
            mensaje = sprintf("\"%s\" es aquí una agrupación que suma: %s.", g$etiqueta,
                              paste(unique(vapply(opciones, `[[`, "", "etiqueta")), collapse = ", "))))
}

# En "Con el total" solo se leen los avisos de arriba: los de la agrupación suben una vez desde las partes.
.tablero_dif_avisos_de_partes <- function(partes) {
  todos <- unlist(lapply(partes, `[[`, "avisos"), recursive = FALSE)
  unique(Filter(function(a) identical(a$codigo, "agrupacion_homonima"), todos))
}

# Texto cuando una de las dos respuestas es parte de la otra (una opción y la agrupación que la suma), o NULL.
.tablero_dif_solape <- function(a, b) {
  if (is.null(b)) return(NULL)
  contiene <- function(g, x) identical(g$tipo, "agrupacion") && !is.null(g$grupo) && identical(x$tipo, "opcion") &&
    x$codigo %in% as.character(unlist(g$grupo$codigos))
  g <- if (contiene(a, b)) a else if (contiene(b, a)) b else return(NULL)
  sprintf("Las dos respuestas no se ponen lado a lado: \"%s\" suma la otra.", g$grupo$etiqueta)
}

# `agrupacion` de la respuesta (opcional): el nombre de la agrupación en `codigo` y en `otra`; NULL si ninguno lo es.
.tablero_dif_campo_agrupacion <- function(o1, o2 = NULL) {
  nombre <- function(o) {
    if (is.null(o) || !identical(o$tipo, "agrupacion")) return(NA_character_)
    o$grupo$etiqueta %||% "Agrupación"
  }
  n <- list(codigo = nombre(o1), otra = nombre(o2))
  if (is.na(n$codigo) && is.na(n$otra)) NULL else n
}

# Motivos de una tarjeta sin ninguna cifra (`.tablero_dif_abstencion_agrupacion`).
.TABLERO_DIF_SIN_CIFRAS <- c("agrupacion", "agrupacion_ambigua")

#' Tarjeta sin cifras de una agrupación que no se calcula
#' @keywords internal
.tablero_dif_abstencion_agrupacion <- function(ctx, var, o1, o2, por, cruce, texto, motivo, avisos, survey) {
  nombre <- function(o) {
    if (is.null(o)) return(NA_character_)
    if (identical(o$tipo, "agrupacion")) return(o$grupo$etiqueta %||% "Agrupación")
    hit <- Find(function(c) identical(c$codigo, o$codigo), cruce$celdas)
    as.character(hit$etiqueta %||% NA_character_)
  }
  tot <- list(valor = NA_real_, base = NA_integer_, estado = NA_character_)
  if (!is.null(o2)) tot$valor_otra <- NA_real_
  list(estado = "abstencion", variable = var, codigo = o1$codigo, etiqueta = nombre(o1),
       otra = o2$codigo %||% NA_character_, etiqueta_otra = nombre(o2), por = por,
       etiqueta_por = .tablero_dif_rotulo(ctx, por, survey), corte = cruce$corte, total = tot, grupos = list(),
       partes = list(), omitidos = list(), nota = list(texto), motivo = motivo,
       # Sin cifras, la advertencia sobre cómo suman las de una múltiple no dice nada.
       avisos = Filter(function(a) !identical(a$codigo, "multiple_no_suma_uno"), avisos),
       agrupacion = .tablero_dif_campo_agrupacion(o1, o2))
}

# --- La prueba cuenta lo mismo que el cruce ------------------------------------------------------------

.TABLERO_DIF_SIN_CIFRA_TEXTO <- "Sin cifra: la prueba y el cruce no cuentan los mismos casos en este grupo."

#' ¿La celda de la prueba cuenta lo mismo que la del cruce publicado? (`.sig_indicadores_cuadran`)
#' @param e Celda de `.sig_evaluar` (una fila con `p` y `n`).
#' @keywords internal
.tablero_dif_cuadra <- function(valor, base, e) {
  is.finite(e$p[1]) && abs(e$p[1] - valor) <= 1e-9 && (is.na(base) || e$n[1] == base)
}

#' Grupos del cruce publicado que la prueba de una agrupación no cuenta igual
#'
#' Un grupo con casos en el cruce que la prueba no tiene tampoco cuadra.
#' @param ce Celdas de la evaluación (`.sig_evaluar`). @param fila Fila de la agrupación en ellas.
#' @return Códigos de los grupos.
#' @keywords internal
.tablero_dif_descuadres <- function(cruce, codigo, ce, fila) {
  out <- character(0)
  for (c in cruce$celdas) {
    if (!identical(c$codigo, codigo) || isTRUE(c$sin_casos) || identical(as.integer(c$denominador), 0L)) next
    if (!identical(c$estado, "publicable")) next   # su cifra no se publica
    e <- ce[ce$fila == fila & ce$grupo == c$segmento_codigo, , drop = FALSE]
    if (!nrow(e) || !.tablero_dif_cuadra(as.numeric(c$valor), c$denominador, e)) out <- c(out, as.character(c$segmento_codigo))
  }
  out
}

#' Abstención de una tarjeta con agrupaciones que no cuadran, o NULL
#'
#' @param ce Celdas de la evaluación de la primera respuesta, o NULL si no la hubo.
#' @param evaluar `function(rotulos)` que evalúa la agrupación de la otra respuesta con la misma prueba.
#' @return `list(motivo, texto, grupos)`.
#' @keywords internal
.tablero_dif_no_cuadra <- function(cruce, o1, o2, f1, f2, ce, evaluar) {
  if (is.null(ce)) return(NULL)
  malos <- list()
  if (identical(o1$tipo, "agrupacion")) malos[[o1$grupo$etiqueta]] <- .tablero_dif_descuadres(cruce, o1$codigo, ce, f1$fila)
  if (!is.null(o2) && identical(o2$tipo, "agrupacion")) {
    ce2 <- evaluar(f2$rotulos)$evaluacion$celdas
    if (!is.null(ce2)) malos[[o2$grupo$etiqueta]] <- union(malos[[o2$grupo$etiqueta]], .tablero_dif_descuadres(cruce, o2$codigo, ce2, f2$fila))
  }
  malos <- Filter(length, malos)
  if (!length(malos)) return(NULL)
  list(motivo = "no_cuadra", grupos = unique(unlist(malos, use.names = FALSE)),
       texto = sprintf("No se marcan diferencias: la base o la proporción de %s en la prueba no son las de sus opciones en el cruce.",
                       .sig_lista_y(sprintf("\"%s\"", names(malos)))))
}

# Aviso de los grupos que no cuadran. `sin` es lo que les falta: la marca (una opción) o la cifra (una agrupación).
.tablero_dif_aviso_no_cuadra <- function(grupos, sin = "marca") {
  n <- length(grupos)
  list(codigo = "no_cuadra",
       mensaje = sprintf("En %d %s la prueba no cuenta lo mismo que el cruce publicado: %s sin %s.", n,
                         if (n == 1L) "grupo" else "grupos", if (n == 1L) "va" else "van", sin),
       grupos = as.list(grupos))
}

#' Los grupos de una tarjeta que no cuadra: nada de la prueba en ninguno, y los que no cuadran sin cifra ni base
#' @keywords internal
.tablero_dif_grupos_descuadrados <- function(armado, malos) {
  armado$grupos <- lapply(armado$grupos, function(g) {
    g[c("resto", "diferencia", "p", "p_ajustado")] <- list(NA_real_)
    g[c("veredicto", "direccion", "marca")] <- list(NA_character_)
    if (g$motivo %in% c("base", "conglomerados", "extremo", "fuera_de_familia")) g[c("motivo", "motivo_texto")] <- list(NA_character_)
    if (g$codigo %in% malos) {
      g$valor <- NA_real_; g$base <- NA_integer_
      if ("valor_otra" %in% names(g)) g$valor_otra <- NA_real_
      g$motivo <- "no_cuadra"; g$motivo_texto <- .TABLERO_DIF_SIN_CIFRA_TEXTO
    }
    g
  })
  armado$avisos <- c(Filter(function(a) !identical(a$codigo, "no_cuadra"), armado$avisos),
                     list(.tablero_dif_aviso_no_cuadra(malos, "cifra")))
  armado
}

#' Una tarjeta que no cuadra no se publica: el paquete la da como recorrido roto
#'
#' En "Con el total" la rechaza su parte (`.tablero_dif_publicable` las recorre), que es la que sabe por qué grupo.
#' @keywords internal
.tablero_dif_exigir_publicable <- function(x) {
  if (length(x$partes) || !identical(x$motivo, "no_cuadra") || !identical(x$estado, "abstencion")) return(invisible(TRUE))
  causa <- sub("\\.$", "", sub("^No se marcan diferencias: ", "", as.character(unlist(x$nota))[1]))
  .tablero_dif_error(409, sprintf("La tarjeta no se publica: %s por %s.", causa, .tablero_dif_minuscula(x$etiqueta_por)),
                     motivo = "no_cuadra")
}
