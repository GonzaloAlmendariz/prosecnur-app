# monitoreo_territorial_cuotas_declaradas.R — avance de un territorial por cuotas con dimensiones declaradas
# (ADR 0147 §6, §8-11; ADR 0126 generalizado; ADR 0079).
#
# `monitoreo_territorial_cuotas_tablero()` es lo que llama el motor (monitoreo_engine.R, una línea): recibe el
# contexto canónico que arma monitoreo_territorial_fuente_muestra.R (`envio`, `canonico`, `mapeo`, `fase`), el
# audit (ya sin anuladas), la base cruda (para las columnas de las dimensiones categóricas) y `tcfg`.
#   - Envío heredado (sexo × rango de edad): el avance de siempre (monitoreo_territorial_cuotas.R), sin cambiar
#     una cifra; los rangos se cruzan por su edad mínima y máxima.
#   - Envío declarado: este archivo.
#
# Base, grano y denominador de cada cifra:
#   - grano: la encuesta efectiva (las en observación incluidas, las anuladas nunca), por unidad de cuota (la
#     zona o la sede que lleva la cuota) y por celda (combinación de niveles de las dimensiones que la rigen);
#   - `meta` de una celda: su cuota del envío; `efectivas`: encuestas de la unidad cuya combinación de códigos es
#     la de la celda; `falta = max(0, meta - efectivas)`, sin compensar entre celdas (ADR 0079);
#   - el caso fuera del filtro de edad no cuenta en ninguna celda ni en las efectivas de la unidad (§10), y el caso sin
#     edad legible tampoco mientras no se corrija (precisión de Gonzalo); `sin_edad` lo cuenta por unidad;
#   - una dimensión sin columna da `efectivas = NA` y `estado_cuota = "sin_variable"` (§9), nunca 0.
# Cruce por código, nunca por rótulo (§9): la edad contra `min`/`max` del nivel; una categórica comparando el
# valor (sin espacios ni mayúsculas) con el `codigo`. Una base con etiquetas en lugar de códigos se avisa.

MONITOREO_TERRITORIAL_CUOTAS_DECLARADAS_SCHEMA <- "monitoreo_territorial_cuotas_v2"

#' Avance por cuotas para el tablero territorial (lo llama el motor).
#' @param context el contexto territorial del router (`context$cuotas_canonicas`, de
#'   `.monitoreo_territorial_contexto_canonico()`, y `context$asignacion_zonas`) o directamente el contexto
#'   canónico `{envio, canonico, mapeo}`. Un contexto que sólo trae `zonas` (sin la foto completa) se lee como
#'   envío heredado.
#' @param audit el audit territorial ya sin anuladas.
#' @param data la base cruda alineada con `audit$row_index`.
#' @param tcfg configuración territorial.
#' @param asignacion filas de la asignación de Material (`{id_zona, codigo, parte}`).
#' @return NULL fuera de cuotas; si no, el avance heredado o el declarado.
#' @keywords internal
monitoreo_territorial_cuotas_tablero <- function(context, audit, data = data.frame(), tcfg = list(),
                                                 asignacion = context$asignacion_zonas %||% list()) {
  ctx <- .mtcd_contexto(context)
  if (is.null(ctx)) return(NULL)
  canon <- ctx$canonico
  sin_nombres <- identical(.monitoreo_territorial_code_format(tcfg$enumerator_roster$code_format %||% "PXXX"), "DNI")
  if (!isTRUE(canon$declarado)) {
    return(monitoreo_territorial_avance_cuotas(ctx$envio, audit, asignacion, sin_nombres = sin_nombres))
  }
  monitoreo_territorial_avance_cuotas_declaradas(canon, audit, data, tcfg, ctx$mapeo %||% list(), asignacion, sin_nombres)
}

# El contexto canónico desde lo que llegue (ver `monitoreo_territorial_cuotas_tablero`).
.mtcd_contexto <- function(context) {
  if (!is.list(context)) return(NULL)
  if (!is.null(context$canonico)) return(context)
  if (is.list(context$cuotas_canonicas)) return(context$cuotas_canonicas)
  if (!identical(context$envio_kind %||% "", "cuotas")) return(NULL)
  envio <- list(kind = "cuotas", zonas = context$zonas %||% list())
  canon <- hojas_ruta_cuotas_canonicas(envio)
  if (is.null(canon)) NULL else list(envio = envio, canonico = canon, mapeo = list())
}

.mtcd_norm <- function(x) {
  v <- as.character(x)
  v[is.na(v)] <- ""
  gsub("[[:space:]]+", "_", tolower(trimws(v)))
}

.mtcd_aviso <- function(code, message, ...) c(list(level = "warn", code = code, message = message), list(...))

# Columna de la base para un conjunto de candidatos (la misma resolución que el resto del motor).
.mtcd_resolver <- function(data, candidatos) {
  if (!is.data.frame(data) || !ncol(data)) return("")
  for (c in candidatos) {
    if (!nzchar(c %||% "")) next
    r <- .monitoreo_territorial_resolve_data_col(data, c)
    if (nzchar(r)) return(r)
  }
  ""
}

# Valores de la columna `col` alineados con las filas del audit.
.mtcd_columna <- function(data, col, audit) {
  n <- nrow(audit)
  idx <- if (!is.null(audit$row_index)) as.integer(audit$row_index) else seq_len(n)
  v <- as.character(data[[col]])[idx]
  v[is.na(v)] <- ""
  v
}

# Lectura de una dimensión sobre los casos: código por caso ("" = sin nivel), el valor crudo y el estado.
.mtcd_leer_dimension <- function(d, audit, data, tcfg, mapeo) {
  n <- nrow(audit)
  sin_base <- !is.data.frame(data) || !ncol(data)
  vacia <- function(motivo, columna) list(estado = "sin_variable", motivo = motivo, columna = columna,
                                          codigo = rep("", n), crudo = rep("", n), con_etiqueta = rep(FALSE, n))
  if (identical(d$tipo, "sexo")) {
    col <- .mtcd_resolver(data, .monitoreo_territorial_sex_candidates(tcfg))
    crudo <- as.character(audit$sex %||% rep("", n)); crudo[is.na(crudo)] <- ""
    if (!nzchar(col) && !(sin_base && any(nzchar(crudo)))) return(vacia("sin_mapear", .monitoreo_scalar(tcfg$sex_var, "")))
    return(list(estado = "mapeada", motivo = "", columna = col, codigo = if (n) .mtcu_sexo(crudo) else character(0),
                crudo = crudo, con_etiqueta = rep(FALSE, n)))
  }
  if (identical(d$tipo, "rango_edad")) {
    edad <- suppressWarnings(as.numeric(audit$age %||% rep(NA, n)))
    col <- .mtcd_resolver(data, .monitoreo_territorial_age_candidates(tcfg))
    if (!nzchar(col) && !(sin_base && any(is.finite(edad)))) return(vacia("sin_mapear", .monitoreo_scalar(tcfg$age_var, "")))
    codigo <- rep("", n)
    for (nv in d$niveles) {
      mn <- suppressWarnings(as.numeric(nv$min)); mx <- suppressWarnings(as.numeric(nv$max))
      if (!is.finite(mn)) next
      if (!is.finite(mx)) mx <- Inf
      codigo[!nzchar(codigo) & is.finite(edad) & edad >= mn & edad <= mx] <- nv$codigo
    }
    return(list(estado = "mapeada", motivo = "", columna = col, codigo = codigo,
                crudo = ifelse(is.finite(edad), format(edad, trim = TRUE), ""), con_etiqueta = rep(FALSE, n)))
  }
  asignada <- .monitoreo_scalar(mapeo[[d$clave]], "")
  if (!nzchar(asignada)) return(vacia("sin_mapear", ""))
  col <- .mtcd_resolver(data, asignada)
  if (!nzchar(col)) return(vacia("columna_ausente", asignada))
  crudo <- .mtcd_columna(data, col, audit)
  norm <- .mtcd_norm(crudo)
  codigos <- vapply(d$niveles, function(nv) as.character(nv$codigo), "")
  etiquetas <- .mtcd_norm(vapply(d$niveles, function(nv) as.character(nv$etiqueta %||% ""), ""))
  codigo <- ifelse(norm %in% codigos, norm, "")
  list(estado = "mapeada", motivo = "", columna = col, codigo = codigo, crudo = crudo,
       con_etiqueta = !nzchar(codigo) & nzchar(norm) & norm %in% setdiff(etiquetas, codigos))
}

# El caso cae en la celda: todas sus claves casan por código. NA si alguna dimensión no tiene variable.
.mtcd_casa <- function(celda, lect, base) {
  m <- base
  for (k in names(celda)) {
    l <- lect[[k]]
    if (is.null(l) || !identical(l$estado, "mapeada")) return(NULL)
    m <- m & l$codigo == as.character(celda[[k]])
  }
  m
}

.mtcd_rotulo <- function(celda, dims) collection_territorial_cuotas_rotulo(celda, dims)

# Una cifra contra su meta: efectivas, falta, excedente y estado (meta o sin variable).
.mtcd_cifra <- function(celda, meta, casa, observacion, dims, caracter = "meta") {
  meta <- as.integer(meta %||% 0L)
  ef <- if (is.null(casa)) NA_integer_ else as.integer(sum(casa))
  list(celda = celda, rotulo = .mtcd_rotulo(celda, dims), meta = meta, efectivas = ef,
       en_observacion = if (is.null(casa)) NA_integer_ else as.integer(sum(casa & observacion)),
       falta = if (is.na(ef)) NA_integer_ else as.integer(max(0L, meta - ef)),
       excedente = if (is.na(ef)) NA_integer_ else as.integer(max(0L, ef - meta)),
       caracter = caracter,
       estado_cuota = if (is.na(ef)) "sin_variable" else if (ef >= meta) "cumple" else "falta")
}

# Las celdas exigidas de la unidad: las celdas, o colapsadas sobre las dimensiones referenciales (ADR 0126
# generalizado); con todas referenciales, el total de la unidad.
.mtcd_exigidas <- function(cuotas, meta_dims, lect, en_u, obs, dims, n_unidad) {
  if (!length(meta_dims)) {
    return(list(.mtcd_cifra(stats::setNames(list(), character(0)), n_unidad, en_u, obs, dims)))
  }
  claves <- vapply(cuotas, function(q) paste(vapply(meta_dims, function(k) as.character(q$celda[[k]] %||% ""), ""), collapse = "|"), "")
  lapply(unique(claves), function(cl) {
    qs <- cuotas[claves == cl]
    celda <- qs[[1]]$celda[meta_dims]
    .mtcd_cifra(celda, sum(vapply(qs, function(q) as.integer(q$n), 0L)), .mtcd_casa(celda, lect, en_u), obs, dims)
  })
}

# Marginal de cada dimensión de la unidad: por nivel, la suma de cuotas y los casos con ese código.
.mtcd_marginales <- function(dims_u, cuotas, lect, en_u, ref_dims) {
  unlist(lapply(dims_u, function(d) {
    l <- lect[[d$clave]]
    sin_var <- is.null(l) || !identical(l$estado, "mapeada")
    lapply(d$niveles, function(nv) {
      cuota <- sum(vapply(Filter(function(q) identical(as.character(q$celda[[d$clave]] %||% ""), nv$codigo), cuotas),
                          function(q) as.integer(q$n), 0L))
      ef <- if (sin_var) NA_integer_ else as.integer(sum(en_u & l$codigo == nv$codigo))
      list(dimension = d$clave, codigo = nv$codigo, rotulo = nv$etiqueta, n = as.integer(cuota), efectivas = ef,
           caracter = if (d$clave %in% ref_dims) "referencial" else "meta",
           estado_cuota = if (sin_var) "sin_variable" else "informativa")
    })
  }), recursive = FALSE) %||% list()
}

# Composición de las dimensiones referenciales: lo obtenido frente a su parte en el reparto del envío.
.mtcd_composicion <- function(marginales, ref_dims) {
  out <- list()
  for (k in ref_dims) {
    g <- Filter(function(m) identical(m$dimension, k), marginales)
    tot_n <- sum(vapply(g, function(m) m$n, 0L))
    efs <- vapply(g, function(m) as.numeric(m$efectivas), 0)
    tot_ef <- if (anyNA(efs)) NA_real_ else sum(efs)
    for (m in g) {
      obt <- if (is.finite(tot_ef) && tot_ef > 0) 100 * m$efectivas / tot_ef else NA_real_
      esp <- if (tot_n > 0) 100 * m$n / tot_n else NA_real_
      out[[length(out) + 1L]] <- list(dimension = k, codigo = m$codigo, rotulo = m$rotulo, efectivas = m$efectivas,
                                      referencia = m$n, obtenida_pct = obt, esperada_pct = esp,
                                      diferencia_pp = if (is.finite(obt) && is.finite(esp)) obt - esp else NA_real_,
                                      celda_vacia = m$n > 0 && isTRUE(m$efectivas <= 0), caracter = "referencial",
                                      estado_cuota = if (is.na(m$efectivas)) "sin_variable" else if (tot_n > 0) "referencial" else "sin_comparador")
    }
  }
  out
}

# "Faltan por perfil" y el perfil más atrasado, sobre las celdas exigidas con faltante conocido.
.mtcd_faltan <- function(exigidas) {
  con <- Filter(function(e) !is.na(e$falta) && e$falta > 0L, exigidas)
  if (!length(con)) return(list(faltan_por_perfil = list(), perfil_mas_atrasado = NULL))
  avance <- vapply(con, function(e) if (e$meta > 0) e$efectivas / e$meta else 1, 0)
  orden <- order(-vapply(con, function(e) e$falta, 0L), avance)
  con <- lapply(con[orden], function(e) list(celda = e$celda, rotulo = e$rotulo, meta = e$meta, efectivas = e$efectivas, falta = e$falta))
  list(faltan_por_perfil = con, perfil_mas_atrasado = con[[1]])
}

.mtcd_suma <- function(xs, campo) {
  v <- vapply(xs, function(x) as.numeric(x[[campo]] %||% NA_real_), 0)
  if (!length(v) || anyNA(v)) return(if (length(v)) NA_integer_ else 0L)
  as.integer(sum(v))
}

# Ámbitos de una sede: las celdas exigidas de su estrato (p. ej. el urbano lleva las de nacidos en zona urbana).
.mtcd_ambitos <- function(ambitos, exigidas) {
  lapply(ambitos %||% list(), function(a) {
    estrato <- a$estrato %||% list()
    suyas <- Filter(function(e) all(vapply(names(estrato), function(k) identical(as.character(e$celda[[k]] %||% ""), as.character(estrato[[k]])), TRUE)), exigidas)
    f <- .mtcd_faltan(suyas)
    list(id = a$id, nombre = if (nzchar(a$nombre %||% "")) a$nombre else a$id, tipo = a$tipo, estrato = estrato,
         meta = .mtcd_suma(suyas, "meta"), efectivas = .mtcd_suma(suyas, "efectivas"), falta = .mtcd_suma(suyas, "falta"),
         faltan_por_perfil = f$faltan_por_perfil, perfil_mas_atrasado = f$perfil_mas_atrasado)
  })
}

# Lo que no cae en una celda de la unidad, por dimensión y por valor (sólo dimensiones con variable).
.mtcd_sin_celda <- function(dims_u, lect, en_u) {
  fuera <- rep(FALSE, length(en_u))
  por_dim <- list()
  for (d in dims_u) {
    l <- lect[[d$clave]]
    if (is.null(l) || !identical(l$estado, "mapeada")) next
    sin <- en_u & !nzchar(l$codigo)
    fuera <- fuera | sin
    if (!any(sin)) next
    t <- sort(table(ifelse(nzchar(l$crudo[sin]), l$crudo[sin], "(vacío)")), decreasing = TRUE)
    por_dim[[d$clave]] <- list(n = as.integer(sum(sin)), con_etiqueta = as.integer(sum(sin & l$con_etiqueta)),
                               valores = lapply(names(t), function(v) list(valor = v, n = as.integer(t[[v]]))))
  }
  list(mascara = fuera, por_dimension = por_dim)
}

# Una unidad de cuota (zona o sede) con su avance.
.mtcd_unidad <- function(u, i, canon, lect, cs, caracter, asignacion, sin_nombres) {
  dim_de <- stats::setNames(canon$dimensiones, vapply(canon$dimensiones, function(d) d$clave, ""))
  claves <- as.character(unlist(u$dimensiones))
  dims_u <- Filter(Negate(is.null), lapply(claves, function(k) dim_de[[k]]))
  en_u <- cs$en_filtro & cs$unidad %in% i
  ref <- intersect(names(Filter(function(v) identical(as.character(v)[1], "referencial"), caracter %||% list())), claves)
  meta_dims <- setdiff(claves, ref)
  celdas <- lapply(u$cuotas, function(q) {
    c <- .mtcd_cifra(q$celda, q$n, .mtcd_casa(q$celda, lect, en_u), cs$obs, canon$dimensiones)
    if (length(ref)) {
      c$caracter <- "referencial"; c$referencia <- c$meta; c$meta <- 0L; c$falta <- 0L; c$excedente <- 0L
      if (!identical(c$estado_cuota, "sin_variable")) c$estado_cuota <- "referencial"
    }
    c
  })
  exigidas <- if (length(ref)) .mtcd_exigidas(u$cuotas, meta_dims, lect, en_u, cs$obs, canon$dimensiones, u$n) else celdas
  marginales <- .mtcd_marginales(dims_u, u$cuotas, lect, en_u, ref)
  sc <- .mtcd_sin_celda(dims_u, lect, en_u)
  f <- .mtcd_faltan(exigidas)
  sede <- Filter(function(s) identical(s$id, u$id), canon$sedes)
  suyas <- Filter(function(a) identical(.monitoreo_scalar(a$id_zona %||% a$id_manzana, ""), u$id), asignacion)
  out <- list(
    tipo = u$tipo, id = u$id, id_zona = u$id, nombre = u$nombre, sede = u$sede %||% NA_character_, zonas = u$zonas,
    dimensiones = as.list(claves), caracter = caracter %||% list(),
    meta = as.integer(u$n %||% 0L),
    efectivas = as.integer(sum(en_u)),
    en_observacion = as.integer(sum(en_u & cs$obs)),
    celdas = celdas,
    celdas_completas = as.integer(sum(vapply(celdas, function(c) identical(c$caracter, "meta") && identical(c$estado_cuota, "cumple"), TRUE))),
    exigidas = exigidas,
    unidades = length(exigidas),
    unidades_completas = as.integer(sum(vapply(exigidas, function(e) identical(e$estado_cuota, "cumple"), TRUE))),
    falta = .mtcd_suma(exigidas, "falta"),
    excedente = .mtcd_suma(exigidas, "excedente"),
    marginales = marginales,
    composicion = .mtcd_composicion(marginales, ref),
    faltan_por_perfil = f$faltan_por_perfil,
    perfil_mas_atrasado = f$perfil_mas_atrasado,
    ambitos = if (length(sede)) .mtcd_ambitos(sede[[1]]$ambitos, exigidas) else list(),
    sin_celda = as.integer(sum(sc$mascara)),
    sin_celda_por_dimension = sc$por_dimension,
    sin_edad = as.integer(sum(cs$sin_edad & cs$unidad %in% i)),
    fuera_del_filtro = as.integer(sum(cs$fuera & cs$unidad %in% i)),
    personas = lapply(suyas, function(a) {
      cod <- toupper(trimws(.monitoreo_scalar(a$codigo, "")))
      parte <- suppressWarnings(as.integer(.monitoreo_scalar(a$parte, NA)))
      ef <- as.integer(sum(en_u & nzchar(cod) & cs$codigo == cod))
      list(codigo = .monitoreo_scalar(a$codigo, ""), parte = if (is.na(parte)) NA_integer_ else parte,
           efectivas = ef, falta = if (is.na(parte)) NA_integer_ else as.integer(max(0L, parte - ef)))
    }),
    equipo = .mtcu_equipo(cs$codigo[en_u], cs$reconocido[en_u], cs$fecha[en_u], cs$obs[en_u], cs$nombre[en_u], sin_nombres),
    diario = .mtcu_diario(cs$fecha[en_u]),
    duracion_mediana_min = .mtcu_mediana_min(cs$duracion[en_u])
  )
  out
}

# Vectores por caso que comparten todas las piezas.
.mtcd_casos <- function(audit, canon) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  # La máscara del filtro de edad es la del avance general (monitoreo_territorial_filtro_edad.R): mismo número.
  m <- monitoreo_territorial_filtro_edad_casos(audit, canon$filtro_edad)
  col <- function(x, def = "") { v <- if (n) as.character(x %||% rep(def, n)) else character(0); v[is.na(v)] <- def; v }
  ubigeo <- trimws(col(audit$ubigeo))
  # Zona -> índice de la unidad que lleva su cuota (la zona o su sede).
  unidad_de <- integer(0)
  for (i in seq_along(canon$unidades)) for (z in unlist(canon$unidades[[i]]$zonas)) unidad_de[[as.character(z)]] <- i
  list(
    n = n, efectiva = m$efectiva, obs = m$observacion, fuera = m$fuera, sin_edad = m$sin_edad,
    en_filtro = m$cuenta,
    unidad = if (n) unname(unidad_de[ubigeo]) else integer(0),
    ubigeo = ubigeo,
    codigo = toupper(trimws(col(audit$pulso_code_normalized %||% audit$pulso_code))),
    reconocido = if (n && !is.null(audit$pulso_code_recognized)) audit$pulso_code_recognized %in% TRUE else rep(FALSE, n),
    fecha = trimws(col(audit$submission_date_iso)),
    duracion = if (n) suppressWarnings(as.numeric(audit$duration_seconds %||% rep(NA, n))) else numeric(0),
    nombre = col(audit$enumerator_assigned)
  )
}

# ¿La base trae la edad? (para el filtro de edad, que no es una dimensión).
.mtcd_edad_disponible <- function(audit, data, tcfg) {
  if (is.data.frame(data) && ncol(data)) return(nzchar(.mtcd_resolver(data, .monitoreo_territorial_age_candidates(tcfg))))
  any(is.finite(suppressWarnings(as.numeric(audit$age %||% numeric(0)))))
}

# Avisos de lectura de las dimensiones: sin variable, columna ausente y base con etiquetas.
.mtcd_avisos_dimensiones <- function(canon, lect, cs) {
  avisos <- list()
  for (d in canon$dimensiones) {
    l <- lect[[d$clave]]
    if (identical(l$estado, "sin_variable")) {
      avisos[[length(avisos) + 1L]] <- .mtcd_aviso(
        "W_MONITOREO_CUOTA_DIMENSION_SIN_VARIABLE",
        if (identical(l$motivo, "columna_ausente"))
          sprintf("\"%s\" apunta a la columna %s, que la base no trae: sus celdas quedan sin avance hasta corregir el mapeo.", d$etiqueta, l$columna)
        else sprintf("\"%s\" no tiene columna en la base: sus celdas quedan sin avance hasta atarla en el mapeo de dimensiones.", d$etiqueta),
        dimension = d$clave, motivo = l$motivo, columna = l$columna)
      next
    }
    n_et <- as.integer(sum(cs$en_filtro & !is.na(cs$unidad) & l$con_etiqueta))
    if (n_et > 0L) {
      avisos[[length(avisos) + 1L]] <- .mtcd_aviso(
        "W_MONITOREO_CUOTA_BASE_CON_ETIQUETAS",
        sprintf("La columna %s de \"%s\" trae etiquetas en lugar de códigos (%d %s): exporta la base con los valores, no con las etiquetas. Mientras tanto quedan sin celda.",
                l$columna, d$etiqueta, n_et, if (n_et == 1L) "encuesta" else "encuestas"),
        dimension = d$clave, columna = l$columna, n = n_et)
    }
  }
  avisos
}

# Aviso por dimensión con valores no declarados (cuenta y valores más frecuentes).
.mtcd_avisos_sin_celda <- function(unidades, canon) {
  total <- list()
  for (u in unidades) for (k in names(u$sin_celda_por_dimension)) {
    x <- u$sin_celda_por_dimension[[k]]
    prev <- total[[k]] %||% list(n = 0L, con_etiqueta = 0L, valores = list())
    for (v in x$valores) prev$valores[[v$valor]] <- (prev$valores[[v$valor]] %||% 0L) + v$n
    prev$n <- prev$n + x$n
    prev$con_etiqueta <- prev$con_etiqueta + x$con_etiqueta
    total[[k]] <- prev
  }
  dim_de <- stats::setNames(canon$dimensiones, vapply(canon$dimensiones, function(d) d$clave, ""))
  avisos <- list()
  for (k in names(total)) {
    x <- total[[k]]
    sin_etiqueta <- x$n - x$con_etiqueta
    if (sin_etiqueta <= 0L) next
    vals <- unlist(x$valores)
    vals <- utils::head(vals[order(-vals)], 5L)
    avisos[[length(avisos) + 1L]] <- .mtcd_aviso(
      "W_MONITOREO_CUOTA_VALOR_NO_DECLARADO",
      sprintf("%d %s sin celda por \"%s\": el valor no es un nivel declarado (%s).", sin_etiqueta,
              if (sin_etiqueta == 1L) "encuesta queda" else "encuestas quedan", dim_de[[k]]$etiqueta %||% k,
              paste(sprintf("\"%s\": %d", names(vals), vals), collapse = ", ")),
      dimension = k, n = as.integer(sin_etiqueta), valores = lapply(names(vals), function(v) list(valor = v, n = as.integer(vals[[v]]))))
  }
  avisos
}

#' Avance de un envío por cuotas con dimensiones declaradas (ADR 0147). Puro.
#' @param canon `hojas_ruta_cuotas_canonicas(envio)` con `declarado = TRUE`.
#' @param mapeo el mapeo de la fase (`monitoreo_territorial_dimensiones`): `{<clave>: <columna>, _ficha, _centro_poblado}`.
#' @return list(kind, schema, declarado, dimensiones, mapeo, filtro_edad, unidades, zonas, fichas, topes, total,
#'   sin_zona, sin_celda, sin_celda_por_dimension, fuera_del_filtro, sin_edad, avisos).
#' @keywords internal
monitoreo_territorial_avance_cuotas_declaradas <- function(canon, audit, data = data.frame(), tcfg = list(), mapeo = list(),
                                                          asignacion = list(), sin_nombres = FALSE) {
  if (!is.data.frame(audit)) audit <- data.frame()
  if (!is.data.frame(data)) data <- data.frame()
  asignacion <- Filter(function(a) is.list(a) && nzchar(.monitoreo_scalar(a$id_zona %||% a$id_manzana, "")), asignacion %||% list())
  cs <- .mtcd_casos(audit, canon)
  lect <- stats::setNames(lapply(canon$dimensiones, .mtcd_leer_dimension, audit = audit, data = data, tcfg = tcfg, mapeo = mapeo),
                          vapply(canon$dimensiones, function(d) d$clave, ""))
  caracter_de <- list()
  for (z in canon$zonas) if (length(z$caracter)) caracter_de[[z$id_zona]] <- z$caracter
  for (s in canon$sedes) if (length(s$caracter)) caracter_de[[s$id]] <- s$caracter
  unidades <- lapply(seq_along(canon$unidades), function(i) {
    u <- canon$unidades[[i]]
    .mtcd_unidad(u, i, canon, lect, cs, caracter_de[[u$id]], asignacion, sin_nombres)
  })
  fichas <- monitoreo_territorial_cuotas_fichas(canon, lect, cs, audit, data, mapeo, asignacion)
  topes <- monitoreo_territorial_cuotas_topes(canon, cs, audit, data, mapeo, fichas)
  avisos <- c(canon$avisos %||% list(), .mtcd_avisos_dimensiones(canon, lect, cs), .mtcd_avisos_sin_celda(unidades, canon),
              fichas$avisos %||% list(), topes$avisos %||% list())
  fe <- canon$filtro_edad
  if (!is.null(fe) && !.mtcd_edad_disponible(audit, data, tcfg)) {
    avisos[[length(avisos) + 1L]] <- .mtcd_aviso("W_MONITOREO_CUOTA_FILTRO_SIN_EDAD",
      "El estudio filtra por edad y la base no trae la edad: ninguna encuesta se puede descartar por estar fuera del filtro.")
  }
  fuera_del_filtro <- monitoreo_territorial_filtro_edad_resumen(cs, fe)
  ids_u <- vapply(canon$unidades, function(u) as.character(u$id), "")
  sin_edad <- monitoreo_territorial_sin_edad_resumen(
    cs, fe, if (cs$n) ids_u[cs$unidad] else character(0),
    nombres = stats::setNames(vapply(canon$unidades, function(u) as.character(u$nombre %||% u$id), ""), ids_u),
    tipo = stats::setNames(vapply(canon$unidades, function(u) as.character(u$tipo %||% "zona"), ""), ids_u))
  if (!is.null(fe) && fuera_del_filtro$sin_edad > 0L && .mtcd_edad_disponible(audit, data, tcfg)) {
    avisos[[length(avisos) + 1L]] <- .mtcd_aviso("W_MONITOREO_CUOTA_FILTRO_EDAD_SIN_DATO", fuera_del_filtro$aviso_sin_edad,
                                                 n = fuera_del_filtro$sin_edad, por_unidad = sin_edad$por_unidad)
  }
  sin_celda_dim <- list()
  for (u in unidades) for (k in names(u$sin_celda_por_dimension)) {
    sin_celda_dim[[k]] <- (sin_celda_dim[[k]] %||% 0L) + u$sin_celda_por_dimension[[k]]$n
  }
  list(
    kind = "cuotas",
    schema = MONITOREO_TERRITORIAL_CUOTAS_DECLARADAS_SCHEMA,
    declarado = TRUE,
    dimensiones = lapply(canon$dimensiones, function(d) {
      l <- lect[[d$clave]]
      list(clave = d$clave, etiqueta = d$etiqueta, tipo = d$tipo, niveles = d$niveles,
           columna = l$columna, estado = l$estado, motivo = l$motivo)
    }),
    filtro_edad = fe,
    unidades = unidades,
    zonas = unidades,  # el tablero de hoy lee `zonas`; con sedes, una sede es una unidad
    fichas = fichas$resumen,
    topes = topes$areas,
    total = list(
      meta = .mtcd_suma(unidades, "meta"),
      efectivas = .mtcd_suma(unidades, "efectivas"),
      celdas = as.integer(sum(vapply(unidades, function(u) length(u$celdas), 0L))),
      celdas_completas = as.integer(sum(vapply(unidades, function(u) u$celdas_completas, 0L))),
      unidades = as.integer(sum(vapply(unidades, function(u) u$unidades, 0L))),
      unidades_completas = as.integer(sum(vapply(unidades, function(u) u$unidades_completas, 0L))),
      falta = .mtcd_suma(unidades, "falta"),
      excedente = .mtcd_suma(unidades, "excedente")
    ),
    sin_zona = as.integer(sum(cs$en_filtro & is.na(cs$unidad))),
    sin_celda = as.integer(sum(vapply(unidades, function(u) u$sin_celda, 0L))),
    sin_celda_por_dimension = sin_celda_dim,
    fuera_del_filtro = fuera_del_filtro,
    sin_edad = sin_edad,
    avisos = avisos
  )
}
