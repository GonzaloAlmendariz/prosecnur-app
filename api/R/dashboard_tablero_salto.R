# Pregunta filtro y subpregunta en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha
# "Pregunta filtro y subpregunta"; decisión del dueño del 2026-11-25, Q5: la subpregunta se lee solo sobre quienes
# la habilitan, con esa base escrita).
#
# Consulta: `variables` es la pregunta filtro (respuesta única) y `salto` dice cuál la sigue:
#   salto: {subpregunta: "<variable>", habilita: ["<código>"]}
# Medida "frecuencia" (o "cruce", o frecuencia con `cruce`: las dos partes se parten por el mismo grupo). Sin
# ítems, sin bases comparadas, sin comparación con el total y sin filtro fijo de bloque.
#
# Las cifras salen del resolver, sin ninguna función nueva de porcentaje:
#   parte filtro       `.tablero_calcular_consulta` de la pregunta filtro con el corte del lector (si el lector
#                      filtra por la misma pregunta filtro, sin ese filtro y con `sin_su_propio_filtro`, como
#                      las partes de dashboard_tablero_resolver_partes.R).
#   parte subpregunta  la misma función con la respuesta que habilita como filtro fijo (el filtro fijo de
#                      bloque de siempre, `.tablero_corte_efectivo`): mínimo de casos, supresión
#                      complementaria y protección entre estados son las de cualquier cifra con filtro fijo.
#                      Base: quienes dieron la respuesta que habilita y respondieron la subpregunta, con la
#                      regla de Analítica. Nivel: el estudio o, con `cruce`, cada grupo.
#   habilitan          las celdas de la parte filtro con el código que habilita: el porcentaje de quienes
#                      habilitan entre quienes respondieron la pregunta filtro (del total o de cada grupo).
#   fuera_del_salto    `.fsub_fuera_del_salto` (graficos_filtro_subpregunta.R), la función de Gráficos: casos que
#                      respondieron la subpregunta sin dar una respuesta que la habilita; el 90 y los códigos
#                      especiales del estudio no cuentan como respuesta. Se cuenta en los casos con peso mayor
#                      que 0, sin ponderar, con el corte efectivo de la subpregunta sin el par del salto (los
#                      filtros fijos y del lector). Esos casos no entran en la subpregunta y el aviso
#                      `fuera_del_salto` lo dice. En modo estricto, de 1 a `suprimir` - 1 no se publica el número.
#
# Protección conjunta (revisión metodológica del 2026-11-25, hallazgo 1). La base de la subpregunta en un grupo
# es casi el n de la respuesta que habilita en la filtro (le faltan solo quienes no respondieron la
# subpregunta): las dos partes se protegen como una tabla. Si la celda que habilita no es publicable en la
# filtro (en un grupo, o sin grupos), la subpregunta de ese grupo no publica base, n ni cifras (sus celdas
# quedan "suprimida") y el aviso `salto_sin_publicar` lo dice; si alguno se oculta, tampoco se publica la base
# total de la subpregunta, que restada de los grupos visibles lo despejaría. Invariante: ningún denominador
# ni n de la subpregunta reconstruye una celda oculta de la filtro.
#
# Una sola respuesta que habilita: el filtro fijo de la subpregunta es un par variable y código. Con varias, la
# consulta falla con su causa (pendiente: el tablero no filtra todavía por un conjunto de respuestas).
# Subpregunta de otra base (un repeat): no admitido; falla con E_TABLERO_VARIABLE porque no está en la base de
# la pregunta filtro.
#
# Forma: un resultado con partes (filtro y subpregunta, en ese orden, `clave` = su variable) y además
#   salto: {variable, subpregunta, codigos, etiquetas, habilitan: [celda con `texto` y `texto_base`], fuera_del_salto}
# Dos cifras distintas, dos textos (hallazgo 3):
#   texto        quienes dieron la respuesta que habilita en la filtro: "Respondieron "Sí": 37 (2.9 % del total)".
#                El número es el n de la celda (solo si viaja: modo estricto o `mostrar_casos`); el porcentaje,
#                su valor. "del total" solo sin ningún corte; con grupos, "del grupo"; con un filtro, "con este
#                filtro" ("del grupo con este filtro"). Sin cifra publicada: "Respondieron "Sí": sin cifra".
#   texto_base   la base de la subpregunta en ese grupo: "Base de la subpregunta: 31 que la respondieron".
#                Sin base publicada: "Base de la subpregunta: no se publica".

TABLERO_SALTO_CAMPOS <- c("subpregunta", "habilita")

#' Normaliza `salto` de una consulta
#'
#' @param x Valor de `consulta$salto`.
#' @param consulta La consulta ya normalizada, sin `salto`.
#' @return `list(subpregunta, habilita)` o `NULL` (y la clave no se escribe).
#' @keywords internal
.tablero_norm_salto <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_CONSULTA", "'salto' debe ser un objeto con la subpregunta y la respuesta que la habilita.",
                   ctx, campo = "salto")
  }
  .tablero_exigir_claves(x, TABLERO_SALTO_CAMPOS, "El salto de la consulta", ctx, code = "E_TABLERO_CONSULTA")
  sub <- if (.tablero_es_texto1(x$subpregunta)) trimws(x$subpregunta) else ""
  if (!nzchar(sub)) {
    .tablero_falla("E_TABLERO_CONSULTA", "El salto necesita la subpregunta.", ctx, campo = "salto.subpregunta")
  }
  habilita <- unique(trimws(as.character(unlist(.tablero_arreglo(x$habilita, "salto.habilita", ctx)))))
  habilita <- habilita[!is.na(habilita) & nzchar(habilita)]
  if (length(habilita) != 1L) {
    .tablero_falla("E_TABLERO_CONSULTA",
      sprintf("El salto necesita una respuesta de la pregunta filtro que habilite la subpregunta y trae %d. Con varias respuestas, el tablero todavía no la calcula.",
              length(habilita)),
      ctx, campo = "salto.habilita", recibidos = length(habilita))
  }
  vars <- unlist(consulta$variables)
  if (length(vars) != 1L) {
    .tablero_falla("E_TABLERO_CONSULTA", "Con salto, 'variables' es solo la pregunta filtro.", ctx,
                   campo = "variables", recibidos = length(vars))
  }
  if (identical(vars[[1]], sub)) {
    .tablero_falla("E_TABLERO_CONSULTA", "La subpregunta tiene que ser otra pregunta que la filtro.", ctx, campo = "salto.subpregunta")
  }
  if (!consulta$medida %in% c("frecuencia", "cruce")) {
    .tablero_falla("E_TABLERO_MEDIDA",
      sprintf("La pregunta filtro se calcula con frecuencia (o cruce con grupos); la medida '%s' no.", consulta$medida),
      ctx, medida = consulta$medida)
  }
  ajenos <- c(items = length(consulta$items %||% list()) > 0L, comparar_bases = length(consulta$comparar_bases %||% list()) > 0L,
              comparar_total = isTRUE(consulta$comparar_total), filtro = !is.null(consulta$filtro),
              brecha = isTRUE(consulta$brecha))
  if (any(ajenos)) {
    .tablero_falla("E_TABLERO_CONSULTA",
      sprintf("La pregunta filtro con su subpregunta no lleva '%s'.", names(ajenos)[ajenos][[1]]), ctx,
      campo = names(ajenos)[ajenos][[1]])
  }
  list(subpregunta = sub, habilita = list(habilita))
}

# Medida de una parte por el tipo de su pregunta: frecuencia o múltiple; con grupos, cruce.
.tablero_salto_medida <- function(fuente, var, segmento) {
  if (!is.null(segmento)) return("cruce")
  det <- .freq_deteccion_variable(fuente$data, var, fuente$survey, NULL, fuente$orders_list)
  if (identical(det$tipo, "sm")) "multiple" else "frecuencia"
}

# Comprueba la pregunta filtro (respuesta única, con el código) y la subpregunta (de opciones, en la base).
.tablero_salto_exigir <- function(fuente, filtro, sub, codigo, bloque) {
  .tablero_exigir_variable(fuente, filtro)
  .tablero_exigir_variable(fuente, sub)
  det <- .freq_deteccion_variable(fuente$data, filtro, fuente$survey, NULL, fuente$orders_list)
  if (identical(det$tipo, "sm") || !filtro %in% names(fuente$data)) {
    .tablero_consulta_error(sprintf("La pregunta filtro %s tiene que ser de respuesta única.", .tablero_pregunta_en_aviso(fuente, filtro)),
                            bloque = bloque, variable = filtro)
  }
  if (!codigo %in% .tablero_parte_codigos_conocidos(fuente, filtro)) {   # dashboard_tablero_resolver_partes.R
    .tablero_consulta_error(
      sprintf("La respuesta '%s' que habilita la subpregunta no está entre las de %s en el instrumento ni en la base.",
              codigo, .tablero_pregunta_en_aviso(fuente, filtro)),
      bloque = bloque, variable = filtro, codigo = codigo)
  }
  i <- match(sub, as.character(fuente$survey$name %||% character(0)))
  tipo <- if (is.na(i)) "" else as.character(fuente$survey$type[[i]])
  if (!grepl("^select_(one|multiple)", tipo)) {
    .tablero_consulta_error(sprintf("La subpregunta %s tiene que ser de opciones (respuesta única o múltiple).",
                                    .tablero_pregunta_en_aviso(fuente, sub)),
                            bloque = bloque, variable = sub)
  }
  invisible(TRUE)
}

#' Casos que respondieron la subpregunta sin haberla habilitado, en el corte dado
#' @keywords internal
.tablero_salto_fuera <- function(fuente, filtro, codigo, sub, corte = list()) {
  data <- .tablero_filtrar(fuente$data, corte)
  data <- data[.peso_vec(data) > 0, , drop = FALSE]
  columnas <- if (sub %in% names(data)) sub else
    .freq_deteccion_variable(data, sub, fuente$survey, NULL, fuente$orders_list)$subvars_all
  as.integer(.fsub_fuera_del_salto(data, filtro, codigo, columnas, especiales = fuente$codigos_especiales))   # graficos_filtro_subpregunta.R
}

# Texto de quienes dieron la respuesta que habilita (cabecera, "texto").
.tablero_salto_texto <- function(etiqueta, n, valor, de) {
  t <- sprintf("Respondieron \"%s\"", etiqueta)
  if (is.na(valor)) return(sprintf("%s: sin cifra", t))
  pct <- sprintf("%s %% %s", .pulso_fmt_half_up(100 * valor, 1L), de)
  if (is.na(n)) return(sprintf("%s: %s", t, pct))
  sprintf("%s: %s (%s)", t, .tablero_aviso_cifra(n), pct)   # dashboard_tablero_avisos_texto.R
}

# Texto de la base de la subpregunta (cabecera, "texto_base").
.tablero_salto_texto_base <- function(casos) {
  if (is.na(casos)) return("Base de la subpregunta: no se publica")
  sprintf("Base de la subpregunta: %s que la %s", .tablero_aviso_cifra(casos), if (casos == 1L) "respondió" else "respondieron")
}

# Celdas de `habilitan`: las de la parte filtro con el código, con la base de la subpregunta en su grupo.
.tablero_salto_habilitan <- function(res_f, res_s, codigo, con_corte) {
  celdas <- Filter(function(c) identical(as.character(c$codigo), codigo), res_f$celdas %||% list())
  base_de <- function(seg) {
    if (is.na(seg)) return(as.integer(res_s$base %||% NA_integer_))
    # La base del segmento: la de cualquier celda del grupo que la tenga (una suprimida no la lleva).
    b <- .tablero_brecha_bases_grupos(res_s$celdas %||% list(), seg)   # dashboard_tablero_brecha.R
    if (is.na(b)) NA_integer_ else as.integer(b)
  }
  lapply(celdas, function(c) {
    seg <- as.character(c$segmento_codigo %||% NA_character_)
    de <- if (is.na(seg)) (if (con_corte) "con este filtro" else "del total") else
      (if (con_corte) "del grupo con este filtro" else "del grupo")
    valor <- if (identical(c$estado, "publicable")) as.numeric(c$valor %||% NA_real_) else NA_real_
    c$texto <- .tablero_salto_texto(c$etiqueta, as.integer(c$n %||% NA_integer_), valor, de)
    c$texto_base <- .tablero_salto_texto_base(base_de(seg))
    c
  })
}

# Oculta lo de una celda de la subpregunta: valor, n y base.
.tablero_salto_ocultar_celda <- function(c) {
  c$valor <- NA_real_; c$n <- NA_integer_; c$denominador <- NA_integer_; c$estado <- "suprimida"
  c
}

#' Protección conjunta de la filtro y la subpregunta (cabecera, "Protección conjunta")
#' @return `res_s` con los grupos ocultos y su aviso.
#' @keywords internal
.tablero_salto_proteger <- function(fuente, res_f, res_s, filtro, codigo, segmento) {
  habilita <- Filter(function(c) identical(as.character(c$codigo), codigo), res_f$celdas %||% list())
  publicables <- vapply(Filter(function(c) identical(c$estado, "publicable"), habilita),
                        function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  seg_de <- function(c) as.character(c$segmento_codigo %||% NA_character_)
  if (is.null(segmento)) {
    ocultos <- if (length(publicables)) character(0) else NA_character_
  } else {
    en_sub <- unique(vapply(c(res_s$celdas %||% list(), res_s$grupos %||% list()), seg_de, character(1)))
    ocultos <- setdiff(en_sub[!is.na(en_sub)], publicables)
  }
  if (!length(ocultos)) return(res_s)
  oculta <- function(c) if (seg_de(c) %in% ocultos || (is.na(seg_de(c)) && anyNA(ocultos))) .tablero_salto_ocultar_celda(c) else c
  res_s$celdas <- lapply(res_s$celdas %||% list(), oculta)
  if (!is.null(res_s$grupos)) res_s$grupos <- lapply(res_s$grupos, oculta)
  res_s$base <- NA_integer_
  res_s[[TABLERO_SIN_RESPUESTA_CAMPO]] <- NULL
  # Ningún aviso de la subpregunta lleva la base que se acaba de ocultar.
  res_s$avisos <- lapply(res_s$avisos %||% list(), function(a) { if (!is.null(a$base)) a$base <- NA_integer_; a })
  entrada <- .freq_orders_entry(fuente$orders_list, filtro)
  etiqueta <- if (is.null(entrada)) codigo else as.character(entrada$labels)[match(codigo, as.character(entrada$names))]
  if (is.na(etiqueta)) etiqueta <- codigo
  nombres <- vapply(Filter(function(c) seg_de(c) %in% ocultos, habilita),
                    function(c) as.character(c$segmento_etiqueta %||% c$segmento_codigo), character(1))
  mensaje <- if (is.null(segmento)) {
    sprintf("La subpregunta no se publica: la respuesta \"%s\" de la pregunta filtro no se publica.", etiqueta)
  } else if (length(nombres) == 1L) {
    sprintf("La subpregunta no se publica en %s: la respuesta \"%s\" de la pregunta filtro no se publica en ese grupo.",
            nombres, etiqueta)
  } else {
    sprintf("La subpregunta no se publica en %s: la respuesta \"%s\" de la pregunta filtro no se publica en esos grupos.",
            if (length(nombres)) paste(unique(nombres), collapse = ", ") else "algunos grupos", etiqueta)
  }
  res_s$avisos[[length(res_s$avisos) + 1L]] <- list(
    codigo = "salto_sin_publicar",
    mensaje = mensaje,
    grupos = as.list(ocultos[!is.na(ocultos)]))
  res_s
}

# Una parte, sin el filtro de su propia pregunta (como las partes de dashboard_tablero_resolver_partes.R).
.tablero_salto_parte <- function(fuente, q, corte, var, minimo, filtros, agrupaciones) {
  pc <- .tablero_parte_corte(corte, list(var))   # dashboard_tablero_resolver_partes.R
  res <- .tablero_calcular_consulta(fuente, q, pc$corte, minimo, filtros, agrupaciones)
  for (p in pc$pares_quitados) {
    res$avisos[[length(res$avisos) + 1L]] <- list(
      codigo = "sin_su_propio_filtro",
      mensaje = sprintf("La cifra de %s se calcula sin el filtro de esa misma pregunta.", .tablero_pregunta_en_aviso(fuente, p$variable)),
      variables = list(p$variable), filtro = p, corte = pc$corte, base = res$base)
  }
  res
}

#' Resuelve una pregunta filtro con su subpregunta
#'
#' @param fijos Filtros fijos de la página, ya normalizados (la consulta no lleva filtro de bloque).
#' @param lector Corte del lector, ya normalizado.
#' @return Resultado con partes y `salto` (forma en la cabecera del archivo).
#' @keywords internal
.tablero_salto_resolver <- function(fuente, consulta, fijos, lector, minimo, filtros, agrupaciones, bloque = NA_character_) {
  filtro <- consulta$variables[[1]]
  sub <- consulta$salto$subpregunta
  codigo <- as.character(unlist(consulta$salto$habilita))[[1]]
  segmento <- consulta$cruce
  .tablero_salto_exigir(fuente, filtro, sub, codigo, bloque)
  # Parte filtro: sin el filtro del lector sobre ella misma.
  ef_f <- .tablero_corte_efectivo(fijos, lector, segmento, bloque)
  q_f <- .tablero_parte_consulta(.tablero_salto_medida(fuente, filtro, segmento), list(filtro), segmento)
  res_f <- .tablero_salto_parte(fuente, q_f, ef_f$corte, filtro, minimo, filtros, agrupaciones)
  # Parte subpregunta: la respuesta que habilita como filtro fijo; un filtro del lector sobre la pregunta
  # filtro no se aplica y lo avisa `filtro_fijo_prevalece`.
  salto <- .tablero_corte_normalizar(fuente, list(list(variable = filtro, codigo = codigo)))
  ef_s <- .tablero_corte_efectivo(c(fijos, salto), lector, segmento, bloque)
  q_s <- .tablero_parte_consulta(.tablero_salto_medida(fuente, sub, segmento), list(sub), segmento)
  res_s <- .tablero_salto_parte(fuente, q_s, ef_s$corte, sub, minimo, filtros, agrupaciones)
  res_s$avisos <- c(res_s$avisos, ef_s$avisos)
  # Las dos partes se protegen como una tabla (cabecera, "Protección conjunta").
  res_s <- .tablero_salto_proteger(fuente, res_f, res_s, filtro, codigo, segmento)
  # Fuera del salto: con el corte de la subpregunta sin el par del salto.
  corte_fuera <- Filter(function(p) !(identical(p$variable, filtro) && identical(as.character(p$codigo), codigo)), ef_s$corte)
  fuera <- .tablero_salto_fuera(fuente, filtro, codigo, sub, corte_fuera)
  m <- .tablero_minimo_normalizar(minimo)
  chico <- .tablero_modo(fuente, m)$estricta && fuera > 0L && fuera < m$suprimir   # dashboard_tablero_modo.R
  avisos <- ef_f$avisos
  if (fuera > 0L) {
    quien <- if (chico) sprintf("Menos de %d casos respondieron", m$suprimir) else
      if (fuera == 1L) "1 caso respondió" else sprintf("%s casos respondieron", .tablero_aviso_cifra(fuera))
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "fuera_del_salto",
      mensaje = sprintf("%s la subpregunta sin haberla habilitado: no se %s.", quien,
                        if (fuera == 1L && !chico) "cuenta" else "cuentan"),
      variable = filtro, subpregunta = sub, casos = if (chico) NA_integer_ else fuera)
  }
  if (chico) fuera <- NA_integer_
  entrada <- .freq_orders_entry(fuente$orders_list, filtro)
  etiqueta <- if (is.null(entrada)) NA_character_ else as.character(entrada$labels)[match(codigo, as.character(entrada$names))]
  piezas <- list(list(clave = filtro, consulta = q_f), list(clave = sub, consulta = q_s))
  partes <- Map(function(pz, r) .tablero_parte_con_rotulos(fuente, pz, r, agrupaciones), piezas, list(res_f, res_s))
  list(
    medida = consulta$medida,
    variables = list(filtro, sub),
    cruce = segmento %||% NA_character_,
    corte = ef_f$corte,
    ponderado = isTRUE(fuente$ponderado),
    escala = "proporcion",
    orden_filas = "consulta",
    proporciones_suman_uno = NA,
    base = NA_integer_,
    avisos = avisos,
    celdas = list(),
    partes = unname(partes),
    salto = list(variable = filtro, subpregunta = sub, codigos = list(codigo),
                 etiquetas = list(if (is.na(etiqueta)) codigo else etiqueta),
                 habilitan = .tablero_salto_habilitan(res_f, res_s, codigo, length(res_f$corte %||% list()) > 0L),
                 fuera_del_salto = fuera)
  )
}
