# Consulta de diferencias del tablero: la tarjeta del menú de una opción (ADR 0151;
# diseño en docs/qa/diseno-menu-de-opcion-2026-11-23.md; contrato E3, sección 20).
#
# Una respuesta (pregunta y código de la opción) en cada grupo de un cruce, cada grupo
# frente al resto de los casos. Este archivo NO prueba nada por su cuenta:
#
#   prueba     `.tarjetas_evaluar_cruce` (graficos_tarjetas_diferencias.R), la misma de
#              las tarjetas de diferencias de las láminas (ADR 0129): `.sig_evaluar` y
#              `.sig_veredictos` con la regla del estudio (ADR 0128) forzada a "frente al
#              resto". La regla y la familia de Benjamini-Hochberg son las del inspector
#              de diferencias de Gráficos (`.sig_contexto_sesion`). Un corte en vivo no
#              entra a la familia: su p se ajusta contra ella por interpolación, como
#              las láminas filtradas.
#   cifras     el cruce del resolver (`.tablero_resolver_consulta`, medida "cruce") da el
#              valor y la base de cada grupo, con el modo de las cifras y la protección
#              del documento; la frecuencia (o múltiple) del resolver da el total. Son
#              las mismas cifras que publica un bloque con esa consulta.
#   datos      la base de Cruces (`.tablero_fuente_cruces`, decisión de las exclusiones
#              de Cruces), filtrada con el corte efectivo del cruce.
#
# Valor y base de un grupo se publican del cruce; la prueba corre sobre los mismos
# casos y, si su proporción o su base no cuadran con las del cruce, el grupo no se
# marca (motivo "no_cuadra"), como hace la lámina cuando la prueba no cuadra con el
# gráfico (`.sig_indicadores_cuadran`).
#
# Escalas: `valor`, `resto` y `diferencia` en proporción (0 a 1), como todo el
# resolver; `regla.umbral_puntos` en puntos. Base: casos sin ponderar con peso > 0 de
# la columna del cruce (la base de cada grupo de la sección 19). Con ponderación, el
# porcentaje es ponderado; la prueba z usa la proporción ponderada y, como base, la
# suma de pesos llevados a media 1 en la comparación (`.sig_contrastes`), igual que las
# láminas.
#
# Tres modos (`por`): una pregunta de respuesta única (sus categorías son los grupos);
# "total" (cada filtro declarado del tablero, frente al resto); y `otra` con `por`
# (dos respuestas de la misma pregunta lado a lado por grupo, sin prueba).
#
# `codigo` y `otra` aceptan también el id de una agrupación del documento: su cifra, su
# prueba, su ajuste y sus abstenciones están en dashboard_tablero_diferencias_grupos.R.
#
# Modo estricto: el grupo cuya celda del cruce no es publicable no lleva cifras; si
# alguna celda de la fila no es publicable, ningún grupo lleva `resto`, `diferencia`,
# `p` ni `p_ajustado`, porque el resto agrupa celdas protegidas de otra manera que el
# cruce y abriría un despeje nuevo.

TABLERO_DIFERENCIAS_CAMPOS <- c("variable", "codigo", "por", "otra", "corte", "lector", "bloque", "base_datos")
TABLERO_DIFERENCIAS_TOTAL <- "total"

.tablero_dif_error <- function(status, mensaje, ...) {
  stop_api(status, "E_TABLERO_DIFERENCIAS", mensaje, details = list(...))
}

# --- Entrada -----------------------------------------------------------------------

#' Valida el cuerpo de POST /api/dashboard/tablero/diferencias (forma, sin la base)
#' @keywords internal
.tablero_dif_entrada <- function(body) {
  .tablero_body_campos(body, TABLERO_DIFERENCIAS_CAMPOS)
  texto <- function(v, campo, requerido = TRUE) {
    if (is.null(v) && !requerido) return(NULL)
    ok <- length(v) == 1L && (is.character(v) || is.numeric(v)) && !is.na(v) && nzchar(trimws(as.character(v)))
    if (!ok) .tablero_dif_error(400, sprintf("'%s' debe ser un texto no vacío.", campo), campo = campo)
    trimws(as.character(v))
  }
  out <- list(variable = texto(body$variable, "variable"), codigo = texto(body$codigo, "codigo"),
              por = texto(body$por, "por"), otra = texto(body$otra, "otra", FALSE),
              corte = body$corte, lector = body$lector, bloque = texto(body$bloque, "bloque", FALSE),
              base_datos = .tablero_base_nombre(body$base_datos, "base_datos"))
  if (!is.null(out$otra) && identical(out$por, TABLERO_DIFERENCIAS_TOTAL)) {
    .tablero_dif_error(400, "'Con otra respuesta' se compara por un grupo: 'otra' no va con 'por' igual a 'total'.",
                       campo = "otra")
  }
  if (identical(out$otra, out$codigo)) {
    .tablero_dif_error(400, "'otra' tiene que ser otra respuesta de la pregunta, no la misma.", campo = "otra")
  }
  if (identical(out$por, out$variable)) {
    .tablero_dif_error(400, "La pregunta no se compara por sí misma: elige otro grupo en 'por'.", campo = "por")
  }
  out
}

# --- Servicio: documento, base, filtros fijos y regla ---------------------------------

#' Bloque del documento (o gráfico propio de un recorrido) y su página
#' @keywords internal
.tablero_dif_bloque <- function(documento, id) {
  for (p in .tablero_documento_con_graficos(documento)$paginas) {
    for (b in p$bloques) if (identical(b$id, id)) return(list(pagina = p, bloque = b))
  }
  stop_api(404, "E_TABLERO_BLOQUE", sprintf("El tablero no tiene el bloque '%s'.", id), details = list(bloque = id))
}

#' Variables que muestra un bloque: las de su consulta y las de sus ítems
#' @keywords internal
.tablero_dif_variables_de_bloque <- function(b) {
  q <- b$consulta
  unique(c(as.character(unlist(q$variables)), unlist(lapply(q$items %||% list(), function(i) as.character(unlist(i$variables))))))
}

#' Regla y familia de diferencias para la base de la fuente (las del inspector de Gráficos)
#' @keywords internal
.tablero_dif_regla <- function(sid, fuente) {
  sc <- .sig_contexto_sesion(sid, base = fuente$base)
  if (!identical(sc$base, fuente$base) && length(sc$bases) > 1L) {
    .tablero_dif_error(409,
      sprintf("La regla de diferencias no tiene la base '%s' entre las de Gráficos: no se prueba con la familia de otra base.",
              fuente$base),
      base_datos = fuente$base, bases = as.list(sc$bases))
  }
  list(regla = sc$ctx$regla, familia = sc$ctx$familia, origen = sc$ctx$origen)
}

#' Consulta de diferencias de una sesión (POST /api/dashboard/tablero/diferencias)
#'
#' Envoltorio de `.tablero_diferencias_en` con el contexto de la sesión.
#' @param entrada Salida de `.tablero_dif_entrada()`.
#' @return La respuesta sin `ok` (forma en la cabecera del archivo y en el contrato E3 §20).
#' @keywords internal
.tablero_diferencias <- function(sid, entrada) {
  .tablero_diferencias_en(.tablero_ctx(sid), entrada)
}

#' Consulta de diferencias con un contexto ya armado (contrato E3, 21.4)
#'
#' La tarjeta en vivo (la ruta) y la guardada (el paquete, con el contexto del armado)
#' salen de aquí y de `.tablero_dif_calcular`: una cifra, una función.
#' @param ctx Contexto del pedido (`.tablero_ctx`).
#' @param entrada `list(variable, codigo, por, otra, corte, lector, bloque, base_datos)`. `corte` son los
#'   filtros que declara la escena (el guion); `lector`, los que pone quien presenta. Las cifras salen con
#'   los dos; las diferencias se marcan solo cuando no hay filtro del lector (decisión D8 de la revisión
#'   metodológica: la familia de Benjamini-Hochberg es la de los cortes declarados).
#' @param regla `list(regla, familia, origen)` ya leída para la base del bloque
#'   (`.tablero_dif_regla`), o NULL para leerla aquí. El armado la pasa para no preparar
#'   las fuentes de Gráficos una vez por escena.
#' @keywords internal
.tablero_diferencias_en <- function(ctx, entrada, regla = NULL) {
  documento <- ctx$documento
  activa <- .tablero_ctx_activa(ctx)
  fijos <- list(pagina = NULL, bloque = NULL)
  base <- entrada$base_datos
  if (!is.null(entrada$bloque)) {
    pb <- .tablero_dif_bloque(documento, entrada$bloque)
    if (!entrada$variable %in% .tablero_dif_variables_de_bloque(pb$bloque)) {
      .tablero_dif_error(400, sprintf("El bloque '%s' no muestra la pregunta '%s'.", entrada$bloque, entrada$variable),
                         bloque = entrada$bloque, variable = entrada$variable)
    }
    base_b <- .tablero_base_de_bloque(documento, pb$pagina, pb$bloque, activa)
    if (is.na(base_b)) {
      .tablero_dif_error(400, sprintf("El bloque '%s' compara bases: la tarjeta de diferencias es de una sola base.",
                                      entrada$bloque), bloque = entrada$bloque)
    }
    if (!is.null(base) && !identical(base, base_b)) {
      .tablero_dif_error(400, sprintf("El bloque '%s' es de la base '%s', no de '%s'.", entrada$bloque, base_b, base),
                         bloque = entrada$bloque, base_datos = base, base_bloque = base_b)
    }
    base <- base_b
    fijos$bloque <- pb$bloque$consulta$filtro
  }
  base <- base %||% .tablero_ctx_predeterminada(ctx)
  .tablero_exigir_base(ctx, base)
  fuente <- .tablero_ctx_fuente(ctx, base)
  proy <- .tablero_ctx_documento(ctx, base)
  if (!is.null(entrada$bloque)) {
    # El filtro de la página proyectada: el de una página de otra base que no aplica ya no está.
    pg <- Find(function(p) identical(p$id, pb$pagina$id), proy$paginas)
    fijos$pagina <- if (is.null(pg)) NULL else pg$filtro
  }
  juntos <- .tablero_dif_juntar_lector(entrada$corte, entrada$lector)
  reparto <- .tablero_corte_de_base(juntos$corte, documento, base, ctx$info, fuente, ctx$s, activa)
  sig <- regla %||% .tablero_dif_regla(ctx$sid, fuente)
  out <- .tablero_dif_calcular(fuente, entrada, reparto$aplica, fijos, documento$minimo_casos,
                               filtros = proy$cortes, agrupaciones = proy$agrupaciones, sig = sig,
                               rotulos = proy$rotulos, excluidas = .tablero_excluidas_de(proy),
                               en_vivo = juntos$en_vivo)
  out$avisos <- c(out$avisos, reparto$avisos)
  out$base_datos <- base
  out
}

#' Filtros de la escena con los del lector: uno del lector reemplaza al de la escena en la misma pregunta
#' (como `filtroEnVivo` del frontend). `en_vivo` nombra las preguntas cuyo filtro puso el lector y no
#' declara la escena (un filtro del lector igual al de la escena no cuenta como nuevo).
#' @keywords internal
.tablero_dif_juntar_lector <- function(corte, lector) {
  escena <- .tablero_corte_forma(corte)
  vivo <- .tablero_corte_forma(lector)
  if (!length(vivo)) return(list(corte = escena, en_vivo = character(0)))
  firma <- function(pares, v) paste(sort(vapply(Filter(function(p) identical(p$variable, v), pares), `[[`, "", "codigo")),
                                    collapse = "\r")
  vars_vivo <- unique(vapply(vivo, `[[`, "", "variable"))
  vars_escena <- unique(vapply(escena, `[[`, "", "variable"))
  nuevas <- Filter(function(v) !(v %in% vars_escena) || !identical(firma(escena, v), firma(vivo, v)), vars_vivo)
  quedan <- Filter(function(p) !p$variable %in% vars_vivo, escena)
  list(corte = .tablero_corte_forma(c(quedan, vivo)), en_vivo = as.character(nuevas))
}

# --- Lo que viaja al tablero publicado (contrato E3, 21.3) -------------------------------

# Campos de la tarjeta publicada, por nivel. No viajan `ok`, `regla`, `base_datos`, `p` ni
# `p_ajustado`; `nota` viaja como `lineas` porque `nota` está fuera de la lista cerrada del
# paquete a propósito (la nota del expositor nunca viaja). Su espejo es `tarjetaDibujable`
# (frontend, modelo/tarjetaDeDiferencias.ts); la paridad la fija diferencias-publicada.json.
.TABLERO_DIF_PUBLICABLE_ARRIBA <- c("modo", "estado", "variable", "codigo", "etiqueta", "otra", "etiqueta_otra", "por",
                                    "etiqueta_por", "corte", "ponderado", "proteccion", "total", "grupos", "partes",
                                    "omitidos", "motivo", "avisos", "lineas")
.TABLERO_DIF_PUBLICABLE_GRUPO <- c("codigo", "etiqueta", "base", "valor", "estado_celda", "valor_otra", "resto",
                                   "diferencia", "veredicto", "direccion", "marca", "motivo", "motivo_texto")
.TABLERO_DIF_PUBLICABLE_TOTAL <- c("valor", "base", "estado", "valor_otra")
.TABLERO_DIF_PUBLICABLE_OMITIDO <- c("por", "motivo", "mensaje")

# Los campos de `claves` que la respuesta trae, en ese orden. Uno que no trae no se inventa
# (`valor_otra` solo existe con `otra`; una parte no tiene modo, ponderado ni protección).
.tablero_dif_elegir <- function(x, claves) x[intersect(claves, names(x))]

#' Proyección publicable de una respuesta de la consulta de diferencias
#'
#' Solo elige campos: no calcula ni redondea nada. Sirve para la respuesta de la ruta
#' (con `ok`) y para la de `.tablero_diferencias_en`. Rechaza (409) una tarjeta, o una parte,
#' cuya agrupación no cuadra con el cruce.
#' @keywords internal
.tablero_dif_publicable <- function(respuesta) {
  x <- respuesta
  .tablero_dif_exigir_publicable(x)   # dashboard_tablero_diferencias_grupos.R
  x$lineas <- x$nota %||% list()
  x <- .tablero_dif_elegir(x, .TABLERO_DIF_PUBLICABLE_ARRIBA)
  if (!is.null(x$corte)) x$corte <- lapply(x$corte, function(p) .tablero_corte_par(p$variable, .tablero_corte_codigos(p)))
  if (!is.null(x$total)) x$total <- .tablero_dif_elegir(x$total, .TABLERO_DIF_PUBLICABLE_TOTAL)
  if (!is.null(x$grupos)) x$grupos <- lapply(x$grupos, .tablero_dif_elegir, claves = .TABLERO_DIF_PUBLICABLE_GRUPO)
  if (!is.null(x$partes)) x$partes <- lapply(x$partes, .tablero_dif_publicable)
  if (!is.null(x$omitidos)) x$omitidos <- lapply(x$omitidos, .tablero_dif_elegir, claves = .TABLERO_DIF_PUBLICABLE_OMITIDO)
  # Los avisos, sin sus detalles (variables, códigos, bases): su mensaje nombra la base por su rótulo.
  if (!is.null(x$avisos)) x$avisos <- lapply(x$avisos, function(a) list(codigo = a$codigo, mensaje = a$mensaje))
  x
}

# --- Motor -------------------------------------------------------------------------

#' Calcula la tarjeta de diferencias sobre una fuente
#'
#' @param lector Filtros de la escena y en vivo (pares), ya repartidos a la base.
#' @param fijos `list(pagina, bloque)`: filtros fijos de la página y del bloque, o NULL.
#' @param sig `list(regla, familia, origen)`.
#' @param rotulos Rótulos del documento (variable -> texto); sin rótulo, el del instrumento.
#' @param excluidas Preguntas excluidas del documento en esta base.
#' @param en_vivo Preguntas con un filtro que puso el lector (`.tablero_dif_juntar_lector`): con alguno que
#'   aplique, la tarjeta da las cifras sin marcar diferencias (motivo "corte_en_vivo").
#' @keywords internal
.tablero_dif_calcular <- function(fuente, entrada, lector, fijos, minimo, filtros = NULL, agrupaciones = NULL, sig,
                                  rotulos = NULL, excluidas = character(0), en_vivo = character(0)) {
  regla <- sig$regla
  ctx <- list(fuente = fuente, fijos = fijos, minimo = minimo, filtros = filtros, agrupaciones = agrupaciones,
              regla = regla, familia = sig$familia, rotulos = rotulos, excluidas = as.character(excluidas),
              en_vivo = as.character(en_vivo),
              modo = .tablero_modo(fuente, .tablero_minimo_normalizar(minimo)))
  ctx$estricta <- ctx$modo$estricta
  if (entrada$variable %in% ctx$excluidas) {
    .tablero_dif_error(409, sprintf("'%s' está entre las preguntas excluidas del tablero.", entrada$variable),
                       variable = entrada$variable, motivo = "excluida")
  }
  lector <- .tablero_corte_forma(lector)
  if (identical(entrada$por, TABLERO_DIFERENCIAS_TOTAL)) {
    out <- .tablero_dif_con_total(ctx, entrada$variable, entrada$codigo, lector)
  } else {
    out <- .tablero_dif_por(ctx, entrada$variable, entrada$codigo, entrada$por, lector, otra = entrada$otra)
    out$modo <- if (is.null(entrada$otra)) "por" else "otra"
  }
  out$regla <- c(.sig_regla_json(regla), list(origen = sig$origen %||% NA_character_))
  out$proteccion <- if (ctx$estricta) "estricta" else "aviso"
  out$ponderado <- isTRUE(fuente$ponderado)
  out[c("modo", "estado", "variable", "codigo", "etiqueta", "otra", "etiqueta_otra", "por", "etiqueta_por", "corte",
        "ponderado", "proteccion", "total", "grupos", "partes", "omitidos", "regla", "nota", "motivo", "avisos",
        if (!is.null(out$agrupacion)) "agrupacion")]
}

# Filtros del lector sin los que caen sobre la propia pregunta o el grupo: la pregunta no
# responde a su propio filtro ni al del grupo por el que se parte (diseño, "Qué compara").
.tablero_dif_lector_sin_propios <- function(lector, propias) {
  quita <- vapply(lector, function(p) p$variable %in% propias, logical(1))
  aviso <- if (any(quita)) list(list(
    codigo = "filtro_propio_no_aplica",
    mensaje = sprintf("La tarjeta no responde al filtro de %s: es la pregunta que compara o el grupo por el que la parte.",
                      paste(sprintf("'%s'", vapply(lector[quita], `[[`, "", "variable")), collapse = " ni ")),
    variables = lapply(lector[quita], `[[`, "variable"))) else list()
  list(lector = lector[!quita], avisos = aviso)
}

#' Cifra del total: la frecuencia (o múltiple) del resolver con el mismo corte
#' @param objetivos Salidas de `.tablero_dif_objetivo`: una opción se lee de las celdas; una agrupación, de los grupos.
#' @keywords internal
.tablero_dif_total <- function(ctx, var, objetivos, lector, multiple) {
  q <- list(medida = if (isTRUE(multiple)) "multiple" else "frecuencia", variables = list(var), filtro = ctx$fijos$bloque)
  resolver <- function(agrupaciones) {
    .tablero_resolver_consulta(ctx$fuente, q, lector, ctx$minimo, filtros = ctx$filtros, agrupaciones = agrupaciones,
                               filtro_pagina = ctx$fijos$pagina)
  }
  # Una agrupación que el cruce calcula y la frecuencia no (sus filas no son las mismas): el total va sin cifra y se dice.
  r <- tryCatch(resolver(ctx$agrupaciones), api_error = function(e) {
    con_grupo <- any(vapply(objetivos, function(o) identical(o$tipo, "agrupacion"), logical(1)))
    if (!con_grupo || !.tablero_dif_error_de_agrupacion(e)) stop(e)
    resolver(NULL)
  })
  valores <- lapply(objetivos, function(o) {
    es_grupo <- identical(o$tipo, "agrupacion")
    celda <- Find(function(c) identical(as.character(c$codigo %||% NA_character_), o$codigo), if (es_grupo) r$grupos else r$celdas)
    if (is.null(celda)) {
      # No está entre las filas de la frecuencia (opción sin código único): el total queda sin cifra y se dice.
      r$avisos[[length(r$avisos) + 1L]] <<- list(codigo = "total_sin_opcion", codigo_opcion = o$codigo,
        mensaje = sprintf("La frecuencia de la pregunta no tiene una fila para %s: el total va sin cifra.",
                          if (es_grupo) "la agrupación" else "la respuesta"))
      return(list(valor = NA_real_, estado = NA_character_, etiqueta = NA_character_))
    }
    list(valor = as.numeric(celda$valor), estado = celda$estado, etiqueta = celda$etiqueta)
  })
  list(base = r$base, valores = valores, avisos = r$avisos, corte = r$corte)
}

# Código de la opción -> rótulo de la fila de la prueba (los indicadores van por rótulo, como
# la tabla de frecuencias). Falla si el código no es una respuesta de la pregunta.
.tablero_dif_fila <- function(ind, var, codigo, rotulo) {
  hit <- names(ind$codigos)[vapply(ind$codigos, function(cs) codigo %in% as.character(cs), logical(1))]
  if (!length(hit)) {
    .tablero_dif_error(400,
      sprintf("La respuesta elegida no está entre las de %s con los filtros de esta tarjeta.",
              if (identical(rotulo, var)) "la pregunta" else sprintf("\"%s\"", rotulo)),
      variable = var, codigo = codigo)
  }
  list(fila = hit[[1]], codigos = as.character(ind$codigos[[hit[[1]]]]))
}

#' Una tarjeta: una opción (y, con `otra`, una segunda) partida por un grupo
#' @keywords internal
.tablero_dif_por <- function(ctx, var, codigo, por, lector, otra = NULL) {
  regla <- ctx$regla
  if (por %in% ctx$excluidas) {
    .tablero_dif_error(409, sprintf("'%s' está entre las preguntas excluidas del tablero: no sirve como grupo.", por),
                       variable = por, motivo = "excluida")
  }
  propios <- .tablero_dif_lector_sin_propios(lector, c(var, por))
  o1 <- .tablero_dif_objetivo(ctx, var, codigo)   # dashboard_tablero_diferencias_grupos.R
  o2 <- if (is.null(otra)) NULL else .tablero_dif_objetivo(ctx, var, otra)
  objetivos <- Filter(Negate(is.null), list(o1, o2))
  es_grupo <- identical(o1$tipo, "agrupacion")
  cr <- .tablero_dif_cruce(ctx, var, por, propios$lector, objetivos)
  cruce <- cr$cruce
  multiple <- .tablero_dif_es_multiple(ctx, var)
  fc <- .tablero_fuente_cruces(ctx$fuente, por)   # ya preparada por el cruce: viene de la caché de la fuente
  data <- .tablero_filtrar(fc$data, cruce$corte)
  fs <- list(data = data, survey = fc$ctx$survey, choices = ctx$fuente$instrumento$choices,
             orders_list = fc$ctx$orders_list)
  ind <- .sig_indicadores(data, var, survey = fs$survey, orders_list = fs$orders_list)
  if (is.null(ind)) {
    .tablero_dif_error(409, sprintf("La pregunta '%s' no tiene respuestas con este filtro.", var), variable = var)
  }
  rotulo <- .tablero_dif_rotulo(ctx, var, fs$survey)
  fila_de <- function(o) if (!is.null(o) && identical(o$tipo, "opcion")) .tablero_dif_fila(ind, var, o$codigo, rotulo)
  f1 <- fila_de(o1)
  f2 <- fila_de(o2)
  texto_falla <- cr$falla %||% .tablero_dif_solape(o1, o2)
  motivo_falla <- Find(function(o) !is.null(o$falla), objetivos)$motivo %||% "agrupacion"
  for (o in if (is.null(texto_falla)) objetivos else list()) {
    if (!identical(o$tipo, "agrupacion")) next
    f <- .tablero_dif_fila_agrupacion(ind, o$grupo)
    if (is.null(f$fila)) texto_falla <- sprintf("No se marcan diferencias: con este filtro nadie dio las respuestas que suma \"%s\".", o$grupo$etiqueta)
    if (identical(o$codigo, codigo)) f1 <- f else f2 <- f
  }
  if (!is.null(texto_falla)) {
    return(.tablero_dif_abstencion_agrupacion(ctx, var, o1, o2, por, cruce, texto_falla, motivo_falla,
      c(propios$avisos, cruce$avisos), fs$survey))
  }
  if (!is.null(f2) && identical(f2$fila, f1$fila)) {
    .tablero_dif_error(400, "Las dos respuestas comparten rótulo y se cuentan en una sola fila: no se comparan entre sí.",
                       variable = var, codigo = codigo, otra = otra)
  }
  total <- .tablero_dif_total(ctx, var, objetivos, propios$lector, multiple)
  avisos <- c(propios$avisos, cruce$avisos,
              Filter(function(a) identical(a$codigo, "total_sin_opcion"), total$avisos))   # los demás los trae el cruce
  if (!es_grupo && length(f1$codigos) > 1L) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "opcion_fusionada",
      mensaje = sprintf("La respuesta '%s' comparte rótulo con %s: la prueba la cuenta junto con ellas, como la tabla de frecuencias.",
                        codigo, paste(sprintf("'%s'", setdiff(f1$codigos, codigo)), collapse = ", ")),
      codigos = as.list(f1$codigos))
  }
  # Las dos bases de la tarjeta, en casos y con su corte (dashboard_tablero_diferencias_otra_base.R).
  avisos <- c(avisos, .tablero_dif_aviso_total_otra_base(ctx$fuente, fc, cruce$corte, ctx$modo))
  # La prueba, salvo lo que no se prueba por diseño.
  ap <- if (es_grupo) .tablero_dif_agrupacion_prueba(o1$grupo, var, data, fs$orders_list, regla) else NULL
  se_prueba <- if (es_grupo) ap$se_prueba else length(.sig_filas_a_probar(f1$fila, ind$codigos, regla)) > 0L
  for (o in objetivos) if (!is.null(o$grupo)) avisos <- c(avisos, .tablero_dif_avisos_agrupacion(o, cruce))
  # D8: las diferencias se marcan solo en los cortes que declara el tablero; un filtro del lector que aplica
  # (no el de la propia pregunta ni el del grupo) deja la tarjeta con sus cifras y sin prueba.
  vivo_aplica <- intersect(ctx$en_vivo %||% character(0), vapply(propios$lector, `[[`, "", "variable"))
  sin_prueba <- if (!is.null(otra)) "misma_pregunta" else if (!se_prueba) "fuera_de_prueba" else
    if (length(vivo_aplica)) "corte_en_vivo" else NULL
  abstencion <- NULL
  if (is.list(fc$repeat_design)) abstencion <- list(motivo = "repeat", texto = .sig_texto_abstencion("repeat"))
  invalido <- .sig_diseno_invalido(data, regla)
  if (is.null(abstencion) && !is.null(invalido)) {
    abstencion <- list(motivo = "diseno", texto = paste("No se marcan diferencias:", invalido))
  }
  ev <- NULL
  if (is.null(abstencion)) {
    t <- if (es_grupo) .tarjetas_evaluar_cruce(fs, var, por, regla, ctx$familia, top2box = f1$rotulos) else
      .tarjetas_evaluar_cruce(fs, var, por, regla, ctx$familia, filas = c(f1$fila, if (identical(o2$tipo, "opcion")) f2$fila))
    ev <- t$evaluacion
    if (is.null(ev)) {
      abstencion <- list(motivo = "menos_de_dos_grupos", texto = .sig_texto_abstencion("menos_de_dos_grupos"))
    }
  }
  # Una agrupación que declara respuestas fuera de la prueba no se prueba; con otra respuesta no hay prueba que negar.
  if (is.null(abstencion) && is.null(otra)) abstencion <- .tablero_dif_agrupacion_mezcla(ap)
  # Que la prueba cuente lo mismo que el cruce se mira aunque no se pruebe: si no, la cifra de ese grupo no se muestra.
  descuadre <- .tablero_dif_no_cuadra(cruce, o1, o2, f1, f2, ev$celdas, function(rotulos) {
    .tarjetas_evaluar_cruce(fs, var, por, regla, ctx$familia, top2box = rotulos)
  })
  if (!is.null(descuadre)) abstencion <- descuadre
  probar <- is.null(sin_prueba) && is.null(abstencion)
  armado <- .tablero_dif_grupos(cruce, ev, codigo, f1$fila, otra, f2$fila, probar, ctx$estricta)
  if (!is.null(descuadre)) armado <- .tablero_dif_grupos_descuadrados(armado, descuadre$grupos)
  avisos <- c(avisos, armado$avisos)
  grupos <- armado$grupos
  probados <- vapply(grupos, function(g) !is.na(g$veredicto) && !g$veredicto %in% c("no_comparable", "fuera_de_familia"),
                     logical(1))
  if (probar && !any(probados)) {
    # Ningún grupo llegó a la prueba: la tarjeta lo dice como abstención, nunca como "ninguna diferencia".
    chicos <- vapply(Filter(function(g) g$motivo %in% c("base", "conglomerados"), grupos), `[[`, "", "etiqueta")
    abstencion <- list(motivo = "sin_grupos_comparables",
                       texto = c(.sig_texto_bases_chicas(regla, chicos), .sig_texto_abstencion("sin_grupos_comparables")))
  }
  estado <- if (!is.null(abstencion)) "abstencion" else if (!is.null(sin_prueba)) "sin_prueba" else
    if (any(vapply(grupos, function(g) !is.na(g$marca), logical(1)))) "con_marcas" else "ninguna"
  nota <- .tablero_dif_nota(estado, grupos, regla, ev, abstencion, sin_prueba)
  t1 <- total$valores[[1]]
  tot <- list(valor = t1$valor, base = total$base, estado = t1$estado)
  if (!is.null(otra)) tot$valor_otra <- total$valores[[2]]$valor
  etiqueta_de <- function(cod, fila) {
    for (c in cruce$celdas) if (identical(c$codigo, cod)) return(c$etiqueta)
    fila
  }
  out <- list(estado = estado, variable = var, codigo = codigo, etiqueta = etiqueta_de(codigo, f1$fila),
       otra = otra %||% NA_character_, etiqueta_otra = if (is.null(otra)) NA_character_ else etiqueta_de(otra, f2$fila),
       por = por, etiqueta_por = .tablero_dif_rotulo(ctx, por, fs$survey), corte = cruce$corte,
       total = tot, grupos = grupos, partes = list(), omitidos = list(), nota = as.list(nota),
       motivo = abstencion$motivo %||% sin_prueba %||% NA_character_, avisos = avisos)
  out$agrupacion <- .tablero_dif_campo_agrupacion(o1, o2)   # opcional: NULL no agrega la clave
  out
}

# Celda del cruce de una opción en un grupo, o NULL.
.tablero_dif_celda <- function(cruce, codigo, grupo) {
  for (c in cruce$celdas) if (identical(c$codigo, codigo) && identical(c$segmento_codigo, grupo)) return(c)
  NULL
}

#' Grupos de la tarjeta, en el orden de las columnas del cruce
#' @keywords internal
.tablero_dif_grupos <- function(cruce, ev, codigo, fila, otra, fila_otra, probar, estricta) {
  segs <- unique(vapply(cruce$celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1)))
  segs <- segs[!is.na(segs)]
  avisos <- list()
  ce <- ev$celdas; pr <- ev$pares; mk <- ev$marcas
  fuera <- if (is.null(ce)) character(0) else setdiff(unique(ce$grupo), segs)
  if (length(fuera)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "grupo_sin_columna",
      mensaje = sprintf("%d categoría(s) del grupo tienen casos y no son columna del cruce: cuentan en el resto, pero no se muestran.",
                        length(fuera)), grupos = as.list(fuera))
  }
  no_cuadra <- character(0)
  grupos <- lapply(segs, function(s) {
    c1 <- .tablero_dif_celda(cruce, codigo, s)
    e1 <- if (is.null(ce)) NULL else ce[ce$fila == fila & ce$grupo == s, , drop = FALSE]
    par <- if (is.null(pr) || !nrow(pr)) NULL else pr[pr$fila == fila & (pr$a == s | pr$b == s), , drop = FALSE]
    g <- list(codigo = s, etiqueta = c1$segmento_etiqueta %||% NA_character_,
              base = as.integer(c1$denominador %||% NA_integer_), valor = as.numeric(c1$valor %||% NA_real_),
              estado_celda = c1$estado %||% NA_character_, resto = NA_real_, diferencia = NA_real_, p = NA_real_,
              p_ajustado = NA_real_, veredicto = NA_character_, direccion = NA_character_, marca = NA_character_,
              motivo = NA_character_, motivo_texto = NA_character_)
    if (!is.null(otra)) g$valor_otra <- as.numeric(.tablero_dif_celda(cruce, otra, s)$valor %||% NA_real_)
    if (isTRUE(c1$sin_casos) || identical(g$base, 0L)) { g$motivo <- "sin_casos"; return(g) }
    if (!identical(g$estado_celda, "publicable")) { g$motivo <- g$estado_celda; g$valor <- NA_real_; return(g) }
    if (!probar) return(g)
    g$veredicto <- "no_comparable"
    if (is.null(e1) || !nrow(e1)) { g$motivo <- "sin_casos"; return(g) }
    # La prueba tiene que contar lo mismo que el cruce publicado (dashboard_tablero_diferencias_grupos.R).
    if (!.tablero_dif_cuadra(g$valor, g$base, e1)) {
      no_cuadra <<- c(no_cuadra, s); g$motivo <- "no_cuadra"; return(g)
    }
    if (!isTRUE(e1$comparable[1])) {
      g$motivo <- if (e1$n[1] < 1) "sin_casos" else if (grepl("^n = ", e1$motivo[1])) "base" else "conglomerados"
      g$motivo_texto <- e1$motivo[1]
      return(g)
    }
    if (is.null(par) || !nrow(par)) { g$motivo <- "extremo"; return(g) }
    par <- par[1, , drop = FALSE]
    sube <- par$a == s
    g$resto <- if (sube) par$p_b else par$p_a
    g$diferencia <- g$valor - g$resto
    g$p <- par$p; g$p_ajustado <- par$p_ajustado
    g$veredicto <- par$veredicto
    if (identical(par$veredicto, "no_comparable")) g$motivo <- "extremo"
    if (identical(par$veredicto, "fuera_de_familia")) g$motivo <- "fuera_de_familia"
    if (par$veredicto %in% c("marcada", "fragil", "bajo_umbral", "no_significativa")) {
      g$direccion <- if (g$diferencia > 0) "mayor" else if (g$diferencia < 0) "menor" else NA_character_
    }
    m <- if (is.null(mk)) NULL else mk[mk$fila == fila & mk$grupo == s, , drop = FALSE]
    if (!is.null(m) && nrow(m)) g$marca <- m$flecha[1]
    g
  })
  if (length(no_cuadra)) {
    avisos[[length(avisos) + 1L]] <- .tablero_dif_aviso_no_cuadra(no_cuadra)
  }
  # Modo estricto: con una celda de la fila protegida, el resto la agruparía con otras de otra manera que el cruce.
  protegida <- any(vapply(grupos, function(g) !identical(g$estado_celda, "publicable") && !identical(g$motivo, "sin_casos"),
                          logical(1)))
  if (estricta && protegida) {
    grupos <- lapply(grupos, function(g) { g[c("resto", "diferencia", "p", "p_ajustado")] <- list(NA_real_); g })
    avisos[[length(avisos) + 1L]] <- list(codigo = "resto_protegido",
      mensaje = "Hay grupos con cifras protegidas: la tarjeta no publica el resto ni la diferencia con él.")
  }
  list(grupos = grupos, avisos = avisos)
}

#' Sin marcas y sin ninguna diferencia significativa: lo que la prueba dice, cada grupo frente al resto
#'
#' Texto propio del tablero. `.sig_texto_ninguna`, el de las láminas y el Word, dice que el grupo mayor y el menor "no se
#' distinguen": eso es la prueba de ese par, y aquí se prueba cada grupo frente al resto. El rango se nombra sin comparar
#' sus extremos entre sí (en la base real hay pares extremos que sí difieren).
#' @param grupos Grupos de la tarjeta (`.tablero_dif_grupos`).
#' @param con_casos Grupos con casos en la prueba: con más que los de la tarjeta (una categoría sin columna en el cruce), el
#'   resto de cada uno de dos grupos no es solo el otro.
#' @keywords internal
.tablero_dif_texto_ninguna <- function(grupos, con_casos = NA_integer_) {
  visibles <- Filter(function(g) !identical(g$motivo, "sin_casos"), grupos)
  probados <- Filter(function(g) !is.na(g$veredicto) && !g$veredicto %in% c("no_comparable", "fuera_de_familia") &&
                       is.finite(g$valor), visibles)
  if (!length(probados)) return(.sig_texto_abstencion("sin_grupos_comparables"))
  todos <- length(probados) == length(visibles) && (is.na(con_casos) || con_casos <= length(visibles))
  vals <- vapply(probados, `[[`, 0, "valor")
  pct <- sub("%$", " %", .sig_pct(vals))   # graficos_significancia_textos.R
  cifra <- sprintf("%s (%s)", pct, vapply(probados, `[[`, "", "etiqueta"))
  quien <- if (length(probados) == 1L) {
    "El único grupo comparado no se distingue del resto"
  } else if (length(probados) == 2L) {
    if (todos) "Ninguno de los dos grupos se distingue del otro" else "Ninguno de los dos grupos comparados se distingue del resto"
  } else if (todos) "Ningún grupo se distingue del resto" else "Ninguno de los grupos comparados se distingue del resto"
  rango <- if (length(probados) <= 2L) {
    .sig_lista_y(cifra)
  } else if (length(unique(pct)) == 1L) {
    paste("todos con cerca del", pct[[1]])
  } else {
    sprintf("van del %s al %s", cifra[[which.min(vals)]], cifra[[which.max(vals)]])
  }
  sprintf("%s con esta muestra: %s.", quien, rango)
}

#' Líneas de la nota: la fuente única de textos (graficos_significancia_textos.R) y el texto propio sin marcas
#' @keywords internal
.tablero_dif_nota <- function(estado, grupos, regla, ev, abstencion = NULL, sin_prueba = NULL) {
  if (!is.null(abstencion)) return(abstencion$texto)
  if (!is.null(sin_prueba)) return(.sig_texto_abstencion(sin_prueba))
  chicos <- vapply(Filter(function(g) g$motivo %in% c("base", "conglomerados"), grupos), `[[`, "", "etiqueta")
  lineas <- c(.sig_texto_sin_conglomerado(regla), .sig_texto_bases_chicas(regla, chicos))
  veredictos <- vapply(grupos, function(g) g$veredicto %||% NA_character_, character(1))
  if (identical(estado, "con_marcas")) {
    fragil <- any(vapply(grupos, function(g) identical(g$veredicto, "fragil") && !is.na(g$marca), logical(1)))
    lineas <- c(lineas, .sig_texto_linea_marcas(regla, hay_fragiles = fragil, frente_al_resto = TRUE))
  } else {
    # Con alguna diferencia significativa sin marca (bajo el umbral, o frágil y la regla la oculta) no se dice que ningún
    # grupo se distingue: se dice esa.
    sin_marca <- c(if (any(veredictos %in% "bajo_umbral")) .sig_texto_bajo_umbral(regla),
                   if (any(veredictos %in% "fragil")) "Hay diferencias frágiles: la regla del estudio no las marca.")
    lineas <- c(lineas, sin_marca %||% .tablero_dif_texto_ninguna(grupos, if (is.null(ev)) NA_integer_ else sum(ev$grupos$n > 0)),
                .sig_texto_metodo(regla))
  }
  c(lineas, if (!is.null(ev)) .sig_texto_tendencia(ev, regla))
}

#' "Con el total": la opción por cada filtro declarado del tablero, frente al resto
#' @keywords internal
.tablero_dif_con_total <- function(ctx, var, codigo, lector) {
  declarados <- as.character(unlist(ctx$filtros$variables %||% list()))
  if (!length(declarados)) {
    .tablero_dif_error(409, "'Con el total' compara por los filtros que declara el tablero y este no declara ninguno.",
                       variable = var)
  }
  omitidos <- list()
  if (var %in% declarados) {
    omitidos[[1]] <- list(por = var, motivo = "propia_pregunta",
                          mensaje = "Es la pregunta de la respuesta: no se compara por sí misma.")
  }
  partes <- list()
  for (por in setdiff(declarados, var)) {
    r <- tryCatch(.tablero_dif_por(ctx, var, codigo, por, lector), api_error = function(e) e)
    if (inherits(r, "api_error")) {
      # El tope de preguntas, un grupo que Cruces no parte o uno excluido se dicen por grupo; lo demás es del pedido.
      motivo <- if (identical(r$code, "E_TABLERO_CORTE")) "tope" else if (identical(r$code, "E_TABLERO_CONSULTA")) "no_sirve" else
        if (identical(r$code, "E_TABLERO_DIFERENCIAS") && identical(r$details$motivo, "excluida")) "excluida" else NA_character_
      if (is.na(motivo)) stop(r)
      omitidos[[length(omitidos) + 1L]] <- list(por = por, motivo = motivo, mensaje = r$message)
      next
    }
    partes[[length(partes) + 1L]] <- r
  }
  propios <- .tablero_dif_lector_sin_propios(lector, var)
  base <- if (length(partes)) partes[[1]] else NULL
  if (is.null(base)) {
    .tablero_dif_error(409, "Ningún filtro del tablero se puede cruzar con esta respuesta y estos filtros.",
                       variable = var, omitidos = omitidos)
  }
  # Una agrupación que no se calcula se abstiene en todas las partes por la misma causa: el total tampoco lleva cifra.
  o1 <- .tablero_dif_objetivo(ctx, var, codigo)
  sin_cifras <- all(vapply(partes, function(p) p$motivo %in% .TABLERO_DIF_SIN_CIFRAS, logical(1)))
  total <- if (sin_cifras) {
    list(base = NA_integer_, valores = list(base$total), avisos = list(), corte = base$corte)
  } else .tablero_dif_total(ctx, var, list(o1), propios$lector, .tablero_dif_es_multiple(ctx, var))
  estados <- vapply(partes, `[[`, "", "estado")
  # Con una parte sin probar, la cabecera no dice "ninguna" ni "Sin diferencias": dice qué parte se abstuvo y por qué.
  abst <- .tablero_dif_partes_abstenidas(partes)
  estado <- if (any(estados == "con_marcas")) "con_marcas" else if (length(abst$avisos)) "abstencion" else
    if (any(estados == "ninguna")) "ninguna" else estados[[1]]
  probadas <- partes[estados == "ninguna"]
  nota <- if (identical(estado, "con_marcas")) {
    fragil <- any(unlist(lapply(partes, function(p) vapply(p$grupos, function(g) identical(g$veredicto, "fragil") && !is.na(g$marca), logical(1)))))
    c(.sig_texto_linea_marcas(ctx$regla, hay_fragiles = fragil, frente_al_resto = TRUE), abst$lineas)
  } else if (identical(estado, "abstencion")) {
    c(abst$lineas, if (length(probadas)) c(
      sprintf("Por %s, la prueba no marca ningún grupo.", .sig_lista_y(.tablero_dif_minuscula(vapply(probadas, `[[`, "", "etiqueta_por")))),
      .sig_texto_metodo(ctx$regla)), unique(unlist(lapply(partes[estados == "sin_prueba"], `[[`, "nota"))))
  } else if (identical(estado, "ninguna")) {
    rot <- vapply(probadas, `[[`, "", "etiqueta_por")
    c(.tarjetas_sin_diferencias_texto(list(tarjetas = list(), grupos = data.frame(cruce = vapply(probadas, `[[`, "", "por")),
                                           cruces = vapply(probadas, `[[`, "", "por"),
                                           rotulos_cruce = stats::setNames(rot, vapply(probadas, `[[`, "", "por")))),
      .sig_texto_metodo(ctx$regla))
  } else base$nota
  # D8: las partes que no se prueban por un filtro del lector se nombran cuando otras sí se probaron.
  vivas <- partes[vapply(partes, function(p) identical(p$motivo, "corte_en_vivo"), logical(1))]
  if (length(vivas) && !identical(estado, "sin_prueba")) {
    nota <- c(nota, sprintf("Por %s no se marcan diferencias: el filtro que se puso al presentar no es uno de los cortes que declara el tablero.",
                            .sig_lista_y(.tablero_dif_minuscula(vapply(vivas, `[[`, "", "etiqueta_por")))))
  }
  out <- list(modo = "total", estado = estado, variable = var, codigo = codigo, etiqueta = base$etiqueta,
       otra = NA_character_, etiqueta_otra = NA_character_, por = TABLERO_DIFERENCIAS_TOTAL, etiqueta_por = NA_character_,
       corte = total$corte, total = list(valor = total$valores[[1]]$valor, base = total$base, estado = total$valores[[1]]$estado),
       grupos = list(), partes = partes, omitidos = omitidos, nota = as.list(nota),
       motivo = if (identical(estado, "abstencion")) partes[estados == "abstencion"][[1]]$motivo else
         if (identical(estado, "sin_prueba")) partes[[1]]$motivo else NA_character_,
       avisos = c(propios$avisos, total$avisos, if (!sin_cifras) .tablero_dif_avisos_de_partes(partes), abst$avisos))
  out$agrupacion <- .tablero_dif_campo_agrupacion(o1)
  out
}

# Un rótulo dentro de una frase: en minúscula su primera letra, salvo en una sigla ("NSE").
.tablero_dif_minuscula <- function(x) {
  sigla <- grepl("^[[:upper:]]{2}", x)
  ifelse(sigla, x, paste0(tolower(substr(x, 1, 1)), substring(x, 2)))
}

#' Partes de "Con el total" que se abstienen: una línea y un aviso por causa, con los filtros que la comparten
#'
#' Si todas las partes se abstienen por la misma causa, la línea es la causa, sin nombrar los filtros.
#' @return `list(lineas, avisos)`.
#' @keywords internal
.tablero_dif_partes_abstenidas <- function(partes) {
  abst <- Filter(function(p) identical(p$estado, "abstencion"), partes)
  if (!length(abst)) return(list(lineas = character(0), avisos = list()))
  # La causa es la última línea de la nota de la parte; delante puede ir su contexto (los grupos con pocos casos).
  notas <- lapply(abst, function(p) as.character(unlist(p$nota)))
  causas <- vapply(notas, function(n) paste(rev(n), collapse = " "), "")
  grupos <- split(seq_along(abst), factor(causas, levels = unique(causas)))
  if (length(grupos) == 1L && length(abst) == length(partes)) {
    return(list(lineas = notas[[1]], avisos = list(.tablero_dif_aviso_parte(notas[[1]][length(notas[[1]])], abst))))
  }
  lineas <- vapply(grupos, function(i) {
    causa <- sub("^No se marcan diferencias: ", "", causas[[i[1]]])
    sprintf("Por %s no se marcan diferencias: %s", .sig_lista_y(.tablero_dif_minuscula(vapply(abst[i], `[[`, "", "etiqueta_por"))),
            .tablero_dif_minuscula(causa))
  }, "", USE.NAMES = FALSE)
  list(lineas = lineas, avisos = lapply(seq_along(grupos), function(k) .tablero_dif_aviso_parte(lineas[[k]], abst[grupos[[k]]])))
}

.tablero_dif_aviso_parte <- function(mensaje, partes) {
  list(codigo = "parte_abstenida", mensaje = mensaje, por = lapply(partes, `[[`, "por"), motivo = partes[[1]]$motivo)
}

# Rótulo de una pregunta: el del documento o, sin él, el del instrumento.
.tablero_dif_rotulo <- function(ctx, var, survey) {
  r <- (ctx$rotulos %||% list())[[var]]
  if (.tablero_es_texto1(r) && nzchar(trimws(r))) trimws(r) else .tarjetas_rotulo_var(var, survey)
}

# ¿La pregunta es de respuesta múltiple? Como la decide la frecuencia del resolver.
.tablero_dif_es_multiple <- function(ctx, var) {
  det <- .freq_deteccion_variable(ctx$fuente$data, var, ctx$fuente$survey, NULL, ctx$fuente$orders_list)
  identical(det$tipo, "sm")
}
