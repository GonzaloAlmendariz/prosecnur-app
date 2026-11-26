# Total y línea por nivel en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha "Total y
# línea por nivel"; decisiones del dueño del 2026-11-25: Q1 y Q2, opción A). Variante del bloque Líneas.
#
# Consulta: una pregunta de opción única (`variables`, una sola) partida por una pregunta de niveles ordenados (`cruce`),
# con medida "cruce", más
#   lineas_nivel: {series: ["<id de agrupación o código>", ...]}
# `series`, de 1 a 3 sin repetir: cada una es una agrupación por código del documento (con ese id) o, si no lo es, la
# opción con ese código, como el indicador del panorama (`.tablero_indicador_de_parte`). Sin `series`, la primera
# agrupación declarada de la pregunta que no es "Otros" o, sin agrupaciones, su primera opción. Filtro sí; comparar no
# (el eje ya es la pregunta de niveles): sin ítems, sin bases comparadas y sin los demás resúmenes.
#
# Las cifras no se calculan aquí. Son las celdas del cruce del resolver (`.tablero_medida_cruce` y, para una
# agrupación, `.tablero_grupos_cruce`): la definición única del tablero, la de Cruces (Q1, A), y no `.lineas_nivel_pct`
# de Gráficos. La diferencia es el denominador:
#   tablero   casos del nivel que respondieron la pregunta con una opción de su lista, sin las opciones que Cruces
#             excluye y sin códigos fuera de la lista del instrumento (un 98 sin rótulo no cuenta). Una opción listada
#             como "No sabe" cuenta, salvo que el estudio la excluya en Cruces. Es la base de la misma tabla que una
#             barra comparada y que la brecha.
#   Gráficos  casos del nivel sin 90 ni 94 a 99 ni rótulos de "No sabe" (`.lineas_nivel_especial`).
# Peso: el de la base, como toda celda del tablero. Base de cada nivel: el `denominador` de sus celdas.
#
#   niveles     las columnas del cruce, en el orden de Cruces (el del instrumento), sin los niveles no sustantivos de la
#               pregunta de niveles (`.tablero_opciones_no_sustantivas`: un "No responde" no es un punto de la línea).
#               Cada uno con su base.
#   puntos      por serie y nivel, el porcentaje de 0 a 100 redondeado a un decimal (`.pulso_round_half_up`).
#   estado      el de la celda y después, por la base del nivel, la regla de la brecha (`.tablero_brecha_estado_por_base`):
#               con menos de `suprimir` casos el punto va sin cifra ("base_pequena_grupo"); de `suprimir` a
#               `insuficiente` - 1, con cifra y trama ("grupo_chico"). Cada uno lleva su aviso arriba. En modo estricto
#               esas celdas ya no son publicables, así que solo cambia el modo aviso.
#   total       la barra del total de cada serie: la columna Total de la misma tabla de Cruces
#               (`.tablero_brecha_total_cruces`), con la protección de la brecha (`.tablero_brecha_total_publica` y
#               `.tablero_brecha_totales_todos`): en modo estricto no se publica ninguno si restar los niveles
#               despeja una celda chica en alguna serie o en la columna. Como en la brecha, se revisan TODOS los
#               códigos de la columna Total y no solo las series pedidas (revisión metodológica 3): con dos series a
#               la vista, el total de una tercera opción sale de 100 menos las otras. Si en algún código el total
#               tiene de 1 a `suprimir` - 1 casos, o sus casos fuera de los niveles (sin nivel o en un nivel no
#               sustantivo) quedan en ese rango, no se publica ningún total (`.tablero_lineas_nivel_fuera_seguro`,
#               con los casos sin ponderar de `.tablero_brecha_total_cruces`, contados como las celdas).
#   códigos fuera de la lista: las respuestas con un código que no está en la lista no entran en estas cifras y se
#               avisa cuántas son (`codigos_fuera_de_lista`, como en la brecha).
#   significancia y tendencia (`.sig_evaluar`, `.sig_tendencia` en Gráficos): no viajan en esta etapa.
#
# Forma: el resultado del cruce de siempre más
#   lineas_nivel: {niveles: [{codigo, etiqueta, base}],
#                  series: [{codigo, etiqueta, tipo: "opcion" | "agrupacion", total, estado,
#                            puntos: [{nivel, valor, estado}]}]}
# Una serie que la pregunta no tiene no va en `series` y se avisa (`sin_serie`).

TABLERO_LINEAS_NIVEL_CAMPOS <- c("series")
TABLERO_LINEAS_NIVEL_SERIES <- 3L
TABLERO_LINEAS_NIVEL_DECIMALES <- 1L

#' Normaliza `lineas_nivel` de una consulta
#'
#' @param consulta La consulta ya normalizada, sin `lineas_nivel`.
#' @return `list(series)` o `NULL` (y la clave no se escribe).
#' @keywords internal
.tablero_norm_lineas_nivel <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_CONSULTA", "'lineas_nivel' debe ser un objeto con sus series.", ctx, campo = "lineas_nivel")
  }
  .tablero_exigir_claves(x, TABLERO_LINEAS_NIVEL_CAMPOS, "La línea por nivel de la consulta", ctx, code = "E_TABLERO_CONSULTA")
  if (!identical(consulta$medida, "cruce") || is.null(consulta$cruce)) {
    .tablero_falla("E_TABLERO_CONSULTA",
      "La línea por nivel necesita la pregunta de niveles ('cruce') y la medida cruce.", ctx, campo = "lineas_nivel",
      medida = consulta$medida)
  }
  vars <- unlist(consulta$variables)
  if (length(vars) != 1L) {
    .tablero_falla("E_TABLERO_CONSULTA", sprintf("La línea por nivel lleva una pregunta y trae %d.", length(vars)), ctx,
                   campo = "variables", recibidos = length(vars))
  }
  ajenos <- c(items = length(consulta$items %||% list()) > 0L,
              comparar_bases = length(consulta$comparar_bases %||% list()) > 0L,
              comparar_total = isTRUE(consulta$comparar_total), brecha = isTRUE(consulta$brecha),
              salto = !is.null(consulta$salto), panorama = !is.null(consulta$panorama),
              extremos = !is.null(consulta$extremos))
  if (any(ajenos)) {
    .tablero_falla("E_TABLERO_CONSULTA", sprintf("La línea por nivel no lleva '%s'.", names(ajenos)[ajenos][[1]]), ctx,
                   campo = names(ajenos)[ajenos][[1]])
  }
  crudas <- .tablero_arreglo(.tablero_nulo(x$series), "lineas_nivel.series", ctx)
  series <- vapply(crudas, function(s) {
    s <- .tablero_nulo(s)
    if (!.tablero_es_texto1(s) || !nzchar(trimws(s))) {
      .tablero_falla("E_TABLERO_CONSULTA", "Cada serie de la línea por nivel es el id de una agrupación o el código de una opción.",
                     ctx, campo = "lineas_nivel.series")
    }
    trimws(s)
  }, character(1))
  if (length(series) > TABLERO_LINEAS_NIVEL_SERIES) {
    .tablero_falla("E_TABLERO_CONSULTA",
      sprintf("La línea por nivel lleva hasta %d series y trae %d.", TABLERO_LINEAS_NIVEL_SERIES, length(series)), ctx,
      campo = "lineas_nivel.series", recibidos = length(series))
  }
  if (anyDuplicated(series)) {
    .tablero_falla("E_TABLERO_CONSULTA", "Una serie aparece dos veces en la línea por nivel.", ctx, campo = "lineas_nivel.series")
  }
  list(series = as.list(series))
}

# Las celdas de una serie: las de su agrupación o, si no hay agrupación con ese id, las de su opción.
.tablero_lineas_nivel_celdas_de <- function(r, serie) {
  cod <- function(c) as.character(c$codigo %||% NA_character_)
  g <- Filter(function(c) identical(cod(c), serie), r$grupos %||% list())
  if (length(g)) return(list(tipo = "agrupacion", celdas = g))
  list(tipo = "opcion", celdas = Filter(function(c) identical(cod(c), serie), r$celdas %||% list()))
}

# Serie por defecto: la primera agrupación declarada que no es "Otros" o, sin agrupaciones, la primera opción.
.tablero_lineas_nivel_defecto <- function(r) {
  cod <- function(c) as.character(c$codigo %||% NA_character_)
  g <- Find(function(c) !identical(cod(c), TABLERO_AGRUPACION_OTROS), r$grupos %||% list())
  if (!is.null(g)) return(cod(g))
  c <- (r$celdas %||% list())
  if (length(c)) cod(c[[1]]) else character(0)
}

# Niveles del eje: las columnas del cruce en su orden, sin los no sustantivos, con su base.
.tablero_lineas_nivel_niveles <- function(fuente, r, segmento) {
  celdas <- r$celdas %||% list()
  seg <- vapply(celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  eti <- vapply(celdas, function(c) as.character(c$segmento_etiqueta %||% NA_character_), character(1))
  den <- vapply(celdas, function(c) as.numeric(c$denominador %||% NA_real_), numeric(1))
  i <- which(!duplicated(seg) & !is.na(seg))
  cods <- seg[i]
  fuera <- .tablero_opciones_no_sustantivas(fuente, segmento, cods, .tablero_lista_de(fuente, segmento))   # resolver
  i <- i[!fuera]
  lapply(i, function(j) {
    b <- den[seg == seg[[j]]]
    b <- b[!is.na(b)]
    list(codigo = seg[[j]], etiqueta = eti[[j]], base = if (length(b)) as.integer(b[[1]]) else NA_integer_)
  })
}

# Una serie por nivel: su cifra, su estado y la n de su celda (para la protección del total).
.tablero_lineas_nivel_serie <- function(x, niveles, minimo) {
  seg <- vapply(x$celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  n <- numeric(0)
  puntos <- lapply(niveles, function(nv) {
    c <- x$celdas[match(nv$codigo, seg)]
    c <- if (length(c) && !is.null(c[[1]])) c[[1]] else NULL
    estado <- .tablero_brecha_estado_celda(c)   # dashboard_tablero_brecha.R
    estado <- .tablero_brecha_estado_por_base(estado, as.numeric(nv$base), minimo)
    valor <- if (!is.null(c) && estado %in% c("publicable", "grupo_chico") && !is.null(c$valor) && !is.na(c$valor)) {
      .pulso_round_half_up(100 * as.numeric(c$valor), TABLERO_LINEAS_NIVEL_DECIMALES)
    } else NA_real_
    if (is.na(valor) && estado %in% c("publicable", "grupo_chico")) estado <- "sin_casos"
    n <<- c(n, if (is.null(c)) NA_real_ else as.numeric(c$n %||% NA_real_))
    list(nivel = nv$codigo, valor = valor, estado = estado)
  })
  estados <- vapply(puntos, `[[`, "", "estado")
  primera <- x$celdas[[1]]
  list(codigo = as.character(primera$codigo), etiqueta = as.character(primera$etiqueta %||% primera$codigo),
       tipo = x$tipo, estado = if (length(estados)) .tablero_brecha_estado(estados) else "publicable",
       puntos = puntos, n = n)
}

# Total de una serie: la columna Total de Cruces, sumada en una agrupación (`.tablero_brecha_totales`).
.tablero_lineas_nivel_total <- function(tot, s, r, estricta, minimo) {
  if (is.null(tot)) return(NA_real_)
  if (identical(s$tipo, "agrupacion")) {
    g <- Find(function(c) identical(as.character(c$codigo), s$codigo), r$grupos %||% list())
    codigos <- as.character(unlist(g$codigos))
    if (tot$multiple || !length(codigos)) return(NA_real_)
    i <- which(tot$codigos %in% codigos)
  } else {
    i <- match(s$codigo, tot$codigos)
    i <- i[!is.na(i)]
  }
  if (!length(i)) return(NA_real_)
  publica <- .tablero_brecha_total_publica(s, sum(tot$n[i]), tot$base, s$n, estricta, minimo)
  structure(if (publica) .pulso_round_half_up(100 * sum(tot$pct[i]), TABLERO_LINEAS_NIVEL_DECIMALES) else NA_real_,
            publica = publica)
}

# ¿Ningún código de la columna Total despeja una celda chica al restar los niveles? (cabecera, "total")
# Casos sin ponderar con peso > 0: los del total (`tot$n`) y los de fuera de los niveles (`tot$n_fuera`).
.tablero_lineas_nivel_fuera_seguro <- function(tot, minimo) {
  if (is.null(tot) || is.null(tot$n_fuera) || length(tot$n_fuera) != length(tot$n)) return(FALSE)
  n <- as.numeric(tot$n); fuera <- as.numeric(tot$n_fuera)
  if (anyNA(n) || anyNA(fuera)) return(FALSE)
  chico <- function(x) x > 0 & x < minimo$suprimir
  !any(chico(n)) && !any(chico(fuera))
}

# Avisos de los niveles chicos, una vez por resultado.
.tablero_lineas_nivel_avisos <- function(niveles, minimo, estricta) {
  if (estricta) return(list())
  bases <- vapply(niveles, function(nv) as.numeric(nv$base), numeric(1))
  avisos <- list()
  k <- sum(!is.na(bases) & bases < minimo$suprimir)
  if (k) avisos[[length(avisos) + 1L]] <- list(codigo = "nivel_base_pequena", niveles = k,
    mensaje = sprintf("%d %s menos de %d casos: %s sin cifra.", k, if (k == 1L) "nivel tiene" else "niveles tienen",
                      minimo$suprimir, if (k == 1L) "va" else "van"))
  k <- sum(!is.na(bases) & bases >= minimo$suprimir & bases < minimo$insuficiente)
  if (k) avisos[[length(avisos) + 1L]] <- list(codigo = "nivel_grupo_chico", niveles = k,
    mensaje = sprintf("%d %s menos de %d casos: %s con trama.", k, if (k == 1L) "nivel tiene" else "niveles tienen",
                      minimo$insuficiente, if (k == 1L) "va" else "van"))
  avisos
}

#' Agrega la línea por nivel a un resultado resuelto, si la consulta la pide
#'
#' @param res Resultado de un cruce de una pregunta (`.tablero_calcular_comparando`).
#' @param minimo Umbrales del documento (los del resolver).
#' @keywords internal
.tablero_lineas_nivel_agregar <- function(fuente, consulta, res, minimo = TABLERO_MINIMO_DEFECTO) {
  if (is.null(consulta$lineas_nivel) || !identical(res$medida, "cruce")) return(res)
  minimo <- .tablero_minimo_normalizar(minimo)
  estricta <- .tablero_modo(fuente, minimo)$estricta   # dashboard_tablero_modo.R
  segmento <- consulta$cruce
  niveles <- .tablero_lineas_nivel_niveles(fuente, res, segmento)
  pedidas <- as.character(unlist(consulta$lineas_nivel$series))
  if (!length(pedidas)) pedidas <- .tablero_lineas_nivel_defecto(res)
  var <- as.character(unlist(res$variables))[[1]]
  tot <- if (length(niveles)) {
    .tablero_brecha_total_cruces(fuente, var, segmento, res$corte %||% list(), niveles = vapply(niveles, `[[`, "", "codigo"))
  } else NULL
  sin <- character(0)
  series <- list()
  publica <- logical(0)
  for (k in pedidas) {
    x <- .tablero_lineas_nivel_celdas_de(res, k)
    if (!length(x$celdas)) { sin <- c(sin, k); next }
    s <- .tablero_lineas_nivel_serie(x, niveles, minimo)
    total <- .tablero_lineas_nivel_total(tot, s, res, estricta, minimo)
    publica <- c(publica, isTRUE(attr(total, "publica")))
    s$total <- as.numeric(total)
    s$n <- NULL
    series[[length(series) + 1L]] <- s
  }
  # Todos o ninguno: con un total oculto o pocos casos fuera de los niveles, en la columna o en cualquier código de
  # ella, ninguno (dashboard_tablero_brecha.R). Un nivel no sustantivo cuenta como fuera.
  bases <- vapply(niveles, function(nv) as.numeric(nv$base %||% NA_real_), numeric(1))
  seguro <- !estricta || .tablero_lineas_nivel_fuera_seguro(tot, minimo)
  if (length(series) && (!seguro || !.tablero_brecha_totales_todos(publica, tot$base %||% NA_integer_, bases, estricta, minimo))) {
    series <- lapply(series, function(s) { s$total <- NA_real_; s })
  }
  res$lineas_nivel <- list(niveles = niveles, series = series)
  if (length(sin)) {
    res$avisos[[length(res$avisos) + 1L]] <- list(
      codigo = "sin_serie", series = as.list(sin),
      mensaje = sprintf("%s no tiene %s: no %s.", .tablero_pregunta_en_aviso(fuente, var),
                        if (length(sin) == 1L) sprintf("la agrupación o la opción \"%s\"", sin) else
                          sprintf("las agrupaciones u opciones %s", paste0("\"", sin, "\"", collapse = ", ")),
                        if (length(sin) == 1L) "se dibuja" else "se dibujan"))
  }
  # En modo estricto `res$celdas` ya llega sin cifras chicas; en modo aviso, los niveles chicos se avisan aquí.
  # El cruce ya trae su aviso de códigos fuera de la lista: se deja uno solo, el de esta función.
  res$avisos <- c(Filter(function(a) !identical(a$codigo, "codigos_fuera_de_lista"), res$avisos),
                  .tablero_lineas_nivel_avisos(niveles, minimo, estricta))
  fuera <- tot$fuera_de_lista %||% 0L
  if (fuera > 0L) res$avisos[[length(res$avisos) + 1L]] <- .tablero_aviso_codigos_fuera(fuera)   # dashboard_tablero_brecha.R
  res
}
