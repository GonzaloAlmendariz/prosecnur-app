# Promedio de una escala (plan del Dashboard, etapa E3, fila 16; ADR 0151 §7,
# enmienda del 2026-11-20).
#
# Medida `promedio`: el promedio de los códigos de una pregunta de una opción
# cuyas opciones son números (una escala de 1 a 5, de 0 a 10). No es la `media`
# de una pregunta numérica, que sigue en `.tablero_medida_media`.
#
# Dónde. Solo en una pregunta cuya lista de opciones Analítica tiene por ordinal
# (`fuente$ordinal_lists`; desde el 2026-12-10 la escala se declara solo allí).
# Si no, E_TABLERO_MEDIDA.
#
# Qué entra. Las opciones de la pregunta (instrumento y base) con código
# numérico que NO están entre los códigos especiales que Analítica tiene
# configurados (`codigos_solo_si_presentes` efectivos, los mismos de
# Frecuencias: `fuente$codigos_especiales`). No hay lista propia del tablero.
#   - Un código no numérico ("ns") no se puede promediar: no entra y se avisa
#     (`promedio_sin_no_numericos`).
#   - Una opción numérica que el detector único de no respuesta marca
#     (`.graficos_no_sustantivos_escala`, graficos_no_sustantivos.R: la marca
#     `especial` de `choices`, los códigos 90 a 99 y los rótulos de no respuesta
#     como "No sabe", "No recuerda" o "Prefiero no responder") y que Analítica
#     no tiene configurada como especial FALLA con E_TABLERO_MEDIDA:
#     promediarla cambiaría la cifra y dejarla fuera sería decidir por el
#     analista. Se configura en Analítica. Una opción que `choices` marca como
#     sustantiva (`especial = no`) no se marca.
#   - Una fila con casos sin código del instrumento (valor fuera de la lista)
#     FALLA: no se sabe si es parte de la escala.
#   - Hacen falta al menos dos códigos que entren.
#
# Cálculo, sobre la tabla de `freq_table_spss` de la misma pregunta y el mismo
# filtro (o la del cruce, columna por columna, con su segmento):
#   valor        suma de código por proporción entre suma de proporciones de los
#                códigos que entran: con peso, es el promedio ponderado de los
#                casos con respuesta sustantiva.
#   denominador  casos sin ponderar (peso > 0) con respuesta sustantiva: la base
#                del promedio.
#   estado       por esa base: menos de suprimir "suprimida"; de suprimir a
#                insuficiente-1 "base_insuficiente" (n sin valor); si no,
#                "publicable".
#   protección   si la tabla tiene dos o más opciones ocultas con casos y alguna
#                de ellas entra al promedio, el promedio tampoco se publica
#                ("suprimida", aviso `promedio_con_opcion_oculta`): con la base
#                del promedio y su valor se despejaría la opción oculta. Con
#                filtro (o en un cruce) es la regla del ADR; sin filtro, la
#                opción de 1 a 4 casos que queda sola ya se despeja restando del
#                total (P11) y el promedio se publica.
#
# Forma: una celda por tabla (una sin cruce; una por columna con cruce) con
# codigo "promedio", etiqueta "Promedio", segmento_* del cruce, valor, n y
# denominador (los dos, la base del promedio) y estado. Sin cruce, `base` del
# resultado es la base del promedio (casos con respuesta sustantiva, ADR 0151
# §7: "los casos válidos en una media"); con cruce, la suma de las bases de sus
# grupos, también casos con respuesta sustantiva. `base_tabla` es la de la tabla
# o del cruce de la pregunta (quienes la respondieron, contando los
# códigos especiales), la misma que publica su frecuencia. Si el promedio se
# oculta para no despejar una opción, `base` va null: daría la suma de las
# sustantivas. El resultado trae además `codigos`, los códigos que entraron.

.tablero_promedio_error <- function(mensaje, ...) {
  stop_api(400, "E_TABLERO_MEDIDA", mensaje, details = list(...))
}

# Opciones de la lista de la pregunta que el detector único marca como no
# sustantivas: la misma regla que la barra divergente de Gráficos.
.tablero_promedio_no_sustantivos <- function(fuente, var) {
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  if (is.null(entrada)) return(character(0))
  cods <- as.character(entrada$names)
  sv <- fuente$survey
  lista <- as.character(sv$list_name %||% character(0))[match(var, as.character(sv$name %||% character(0)))]
  ch <- (fuente$instrumento %||% list())$choices
  ns <- .graficos_no_sustantivos_escala(
    cods, as.character(entrada$labels),
    especiales = .graficos_no_sustantivos_especiales_meta(lista, ch),
    sustantivos = .graficos_no_sustantivos_especiales_meta(lista, ch, .NO_SUSTANTIVOS_META_NO))
  cods[as.logical(ns)]
}

#' Códigos que entran al promedio de una variable
#' @return `list(entran, no_numericos, especiales)`.
#' @keywords internal
.tablero_promedio_codigos <- function(fuente, var) {
  conocidos <- .tablero_parte_codigos_conocidos(fuente, var)   # dashboard_tablero_resolver_partes.R
  especiales <- as.character(unlist(fuente$codigos_especiales %||% character(0)))
  candidatos <- setdiff(conocidos, especiales)
  num <- suppressWarnings(as.numeric(candidatos))
  no_numericos <- candidatos[is.na(num)]
  entran <- candidatos[!is.na(num)]
  valores <- num[!is.na(num)]
  sospechosos <- intersect(entran, .tablero_promedio_no_sustantivos(fuente, var))
  if (length(sospechosos)) {
    .tablero_promedio_error(
      sprintf("El promedio de %s incluiría el código %s, que parece una no respuesta y no está configurado como código especial en Analítica. Si es una respuesta como \"No sabe\", márcalo como código especial en Analítica.",
              .tablero_pregunta_en_aviso(fuente, var), sospechosos[[1]]),
      variable = var, medida = "promedio", codigos = as.list(sospechosos),
      especiales_configurados = as.list(especiales))
  }
  if (length(entran) < 2L) {
    .tablero_promedio_error(
      sprintf("%s no tiene al menos dos opciones con código numérico fuera de los códigos especiales: no hay escala que promediar.",
              sub("^e", "E", .tablero_pregunta_en_aviso(fuente, var))),
      variable = var, medida = "promedio", codigos = as.list(entran))
  }
  list(entran = entran[order(valores)], no_numericos = no_numericos, especiales = especiales)
}

# Una tabla (frecuencia o columna de un cruce) da una celda de promedio.
.tablero_promedio_celda <- function(cod, n, pct, estado, entran, minimo, var) {
  fuera <- is.na(cod) & !is.na(n) & n > 0
  if (any(fuera)) {
    .tablero_promedio_error(
      sprintf("'%s' tiene casos con un valor que no es ninguna opción del instrumento: no se sabe si entra al promedio.", var),
      variable = var, medida = "promedio")
  }
  sust <- !is.na(cod) & cod %in% entran
  n_s <- as.integer(sum(n[sust]))
  p_s <- sum(as.numeric(pct[sust]))
  # Una columna sin casos trae proporciones NaN: no hay promedio (y su n es 0).
  valor <- if (isTRUE(p_s > 0)) .promedio_escala_comun(cod[sust], pct[sust]) else NA_real_   # D7: la función de la lámina
  oculta <- estado == "suprimida" & !is.na(n) & n > 0
  est <- .tablero_estado_celdas(n_s, n_s, minimo)
  protege <- sum(oculta) >= 2L && any(oculta & sust) && !identical(est, "suprimida")
  if (protege) est <- "suprimida"
  list(n = n_s, valor = valor, estado = est, protege = protege)
}

#' ¿La lista de opciones es una escala?
#'
#' Se declara solo en Analítica (decisión de Gonzalo del 2026-12-10, que reemplaza
#' la confirmación en Datos del Dashboard): es escala la lista que está entre las
#' listas ordinales efectivas de Analítica, `fuente$ordinal_lists` (declaradas o
#' detectadas allí). `documento$escalas` ya no decide nada.
#' @keywords internal
.tablero_escala_confirmada <- function(fuente, lista) {
  !is.na(lista) && nzchar(lista) && lista %in% as.character(unlist(fuente$ordinal_lists %||% character(0)))
}

.tablero_admite_promedio <- function(fuente, lista) .tablero_escala_confirmada(fuente, lista)

# `list_name` de la lista de opciones de una variable, o NA.
.tablero_lista_de <- function(fuente, var) {
  sv <- fuente$survey
  l <- as.character(sv$list_name %||% character(0))[match(var, as.character(sv$name %||% character(0)))]
  if (length(l) != 1L || is.na(l) || !nzchar(l)) NA_character_ else l
}

.tablero_promedio_exigir_escala <- function(fuente, var) {
  sv <- fuente$survey
  tipo <- as.character(sv$type %||% character(0))[match(var, as.character(sv$name %||% character(0)))]
  if (is.na(tipo) || !grepl("^select_one", tipo)) {
    .tablero_promedio_error(
      sprintf("'%s' no es una pregunta de una opción: el promedio de escala se calcula sobre sus códigos (para una pregunta numérica usa la medida 'media').", var),
      variable = var, medida = "promedio", tipo = if (is.na(tipo)) NA_character_ else tipo)
  }
  # Solo en escalas: las listas que Analítica tiene por ordinales.
  lista <- .tablero_lista_de(fuente, var)
  if (!.tablero_escala_confirmada(fuente, lista)) {
    .tablero_promedio_error(
      sprintf("'%s' no es una escala: Analítica no tiene su lista de opciones ('%s') como escala. El promedio solo se calcula en escalas.",
              var, if (is.na(lista)) "" else lista),
      variable = var, medida = "promedio", lista = lista,
      escalas_confirmadas = as.list(as.character(unlist(fuente$escalas$confirmadas %||% list()))))
  }
  invisible(TRUE)
}

#' Promedio de una escala, sin cruce o por columna de un cruce
#'
#' @param corte Corte efectivo ya normalizado (filtros fijos y del lector).
#' @return Lo mismo que las otras medidas (`base`, `avisos`, `celdas`) más
#'   `codigos` y, con cruce, `orden`.
#' @keywords internal
.tablero_medida_promedio <- function(fuente, consulta, corte, minimo, filtros) {
  var <- .tablero_una_variable(consulta)
  segmento <- consulta$cruce
  if (is.null(segmento)) .tablero_exigir_variable(fuente, var)
  .tablero_promedio_exigir_escala(fuente, var)
  cods <- .tablero_promedio_codigos(fuente, var)
  base_q <- .tablero_norm_consulta(list(medida = if (is.null(segmento)) "frecuencia" else "cruce",
                                        variables = list(var), cruce = segmento))
  universo <- if (length(corte)) .tablero_universo(fuente, base_q, minimo, filtros) else NULL
  # El estado de cada opción y de cada promedio sale de su familia de estados: con
  # un filtro declarado, el promedio oculto de una categoría tampoco se despeja del
  # total del estudio menos las demás (dashboard_tablero_entre_estados.R).
  fin <- .tablero_estado_final(fuente, base_q, var, corte, minimo, filtros, universo, entran = cods$entran)
  t <- list(base = fin$base, avisos = fin$avisos,
            orden = if (is.null(segmento)) NULL else .tablero_fuente_cruces(fuente, segmento)$orden)
  pr <- fin$promedios
  cr <- fin$crudo
  etiqueta_seg <- function(cc) if (is.na(cc)) NA_character_ else cr$columnas$etiqueta[[match(cc, cr$columnas$codigo)]]
  celdas <- if (is.null(pr)) list() else lapply(seq_along(pr$n), function(k) {
    list(n = pr$n[[k]], valor = pr$valor[[k]], estado = pr$estado[[k]], protege = pr$protege[[k]],
         seg = pr$claves[[k]], seg_eti = etiqueta_seg(pr$claves[[k]]))
  })
  avisos <- Filter(function(a) !identical(a$codigo, "filas_fusionadas") && !identical(a$codigo, "fila_sin_codigo"),
                   t$avisos %||% list())
  if (length(cods$no_numericos)) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "promedio_sin_no_numericos",
      mensaje = sprintf("En '%s' %s sin código numérico y no entra%s al promedio.", var,
                        if (length(cods$no_numericos) == 1L) "1 opción queda" else sprintf("%d opciones quedan", length(cods$no_numericos)),
                        if (length(cods$no_numericos) == 1L) "" else "n"),
      codigos = as.list(cods$no_numericos))
  }
  if (any(vapply(celdas, `[[`, logical(1), "protege"))) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "promedio_con_opcion_oculta",
      mensaje = sprintf("El promedio de '%s' no se publica en este estado: con su base y las cifras publicadas se podría calcular una opción o un promedio que no se publica.", var))
  }
  if (isTRUE(fin$cerrado)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "dos_variables_no_se_publica",
      mensaje = sprintf("El promedio de '%s' no se publica con esta combinación de filtros y segmento: la comprobación de despeje no pudo dejarlo sin cifras que se calculen restando.", var))
    return(list(base = NA_integer_, base_tabla = t$base, avisos = avisos, orden = t$orden, codigos = as.list(cods$entran),
                celdas = list()))
  }
  protegido <- any(vapply(celdas, `[[`, logical(1), "protege"))
  # Una sola definición de `base`, con y sin grupos: casos con respuesta sustantiva.
  # Con grupos es la suma de las bases de sus grupos (lo que publica cada celda); la
  # base del cruce (que cuenta también los códigos especiales) queda en `base_tabla`.
  base <- if (is.null(segmento)) {
    if (length(celdas)) celdas[[1]]$n else 0L
  } else as.integer(sum(vapply(celdas, `[[`, integer(1), "n")))
  list(
    base = base, base_tabla = t$base, base_oculta = protegido && is.null(segmento),
    # Estados que no se publican (dashboard_tablero_grupo_vecino.R): el del promedio, si la red lo oculta entero, y
    # fuera de la red la base de cada grupo, que no se publica.
    estado_oculto = isTRUE(fin$oculto), red = isTRUE(fin$red),
    bases_columna = if (is.null(segmento)) NULL else
      stats::setNames(vapply(celdas, `[[`, integer(1), "n"), vapply(celdas, function(x) as.character(x$seg), "")),
    avisos = avisos, orden = t$orden, codigos = as.list(cods$entran),
    celdas = .tablero_celdas(rep("promedio", length(celdas)), rep("Promedio", length(celdas)),
                             vapply(celdas, `[[`, numeric(1), "valor"),
                             vapply(celdas, `[[`, integer(1), "n"),
                             vapply(celdas, `[[`, integer(1), "n"),
                             vapply(celdas, `[[`, "", "estado"),
                             segmento_codigo = vapply(celdas, function(x) as.character(x$seg), ""),
                             segmento_etiqueta = vapply(celdas, function(x) as.character(x$seg_eti), "")))
}
