# =============================================================================
# Resumen de un indicador: la función única de cifras (ADR 0153 §4), F1.3
# =============================================================================
#
# `indicadores_resumen()` recibe un indicador del documento `indicadores/v1`,
# la data de su base con el valor por caso ya materializado (F1.2) y, si los
# hay, el grupo de casos y la variable de cruce. Devuelve una celda para el
# total y una por grupo del cruce. Toda superficie que muestre la cifra de un
# indicador la pide aquí; ninguna promedia por su cuenta.
#
# Peso: la columna `peso` que deja la ponderación de Analítica
# (`.analitica_ponderacion_apply`), leída con `.peso_vec` como en Frecuencias.
# Si existe, se usa siempre. Un caso con peso 0 no tiene valor.
#
# Nivel: personas. Los indicadores de unidades se resumen distinto (ADR 0153
# §6) y van con su propio ADR: aquí se rechazan.
#
# Mínimos (sobre los casos con valor de la celda, sin ponderar):
#   - menos de 5: no se publica nada de la cifra (estado "sin");
#   - de 5 a 29: se publica el número de casos y, en un porcentaje, el
#     numerador; nunca la cifra (estado "insuf");
#   - 30 o más: se publica la cifra (estado "ok").
#
# Casos fuera, por causa: "sin_dato" (no respondió ninguna de sus preguntas o
# la celda está vacía), "cobertura" (respondió algo pero no alcanzó la
# cobertura mínima; exige la definición del valor por caso, `caso`),
# "denominador_cero" (razón por caso), "peso_cero" y "fuera_de_base" (no
# cumple la condición de base de un porcentaje, indicadores_base_condicion.R).

INDICADORES_MINIMO_PUBLICAR <- 5L
INDICADORES_MINIMO_CIFRA <- 30L

# Causas por las que un caso no entra a la cifra (`excluidos` de cada celda).
INDICADORES_CAUSAS_FUERA <- c("sin_dato", "cobertura", "denominador_cero", "peso_cero", "fuera_de_base")

INDICADORES_RESUMENES <- c("porcentaje", "neto", "promedio", "mediana", "total", "razon", "distribucion")

# Resúmenes que admite cada tipo; el primero es el de defecto.
.INDICADORES_RESUMEN_POR_TIPO <- list(
  porcentaje = "porcentaje", neto = "neto", clasificacion = "distribucion", razon = "razon",
  promedio = c("promedio", "mediana"), puntaje = c("promedio", "mediana"),
  compuesto = c("promedio", "mediana"), formula = c("promedio", "mediana"),
  suma = c("promedio", "mediana", "total"))

# Regla de valor por caso (F1.2) que corresponde a cada tipo con cobertura.
.INDICADORES_REGLA_COBERTURA <- c(puntaje = "puntaje", suma = "suma", compuesto = "indice")

INDICADORES_PIE_DESVIACION <- "Desviación estándar ponderada del valor por caso."
INDICADORES_PIE_DESVIACION_SIN_PESO <- "Desviación estándar del valor por caso."

.indicadores_resumen_falla <- function(mensaje, ...) {
  stop_api(422, "E_INDICADORES_RESUMEN", mensaje, details = list(...))
}

#' Estado de publicación según los casos con valor de la celda
#' @keywords internal
indicadores_resumen_estado <- function(n) {
  if (n < INDICADORES_MINIMO_PUBLICAR) "sin" else if (n < INDICADORES_MINIMO_CIFRA) "insuf" else "ok"
}

.indicadores_resumen_codigos <- function(x) .codif_agrupar_codigo_chr(unlist(x %||% list()))

# Casos (lógico) de un grupo: NULL es todos; índices o un lógico del largo de la data.
.indicadores_resumen_grupo <- function(grupo, n) {
  if (is.null(grupo)) return(rep(TRUE, n))
  if (is.logical(grupo) && length(grupo) == n && !anyNA(grupo)) return(grupo)
  if (is.numeric(grupo) && all(is.finite(grupo)) && all(grupo >= 1 & grupo <= n & grupo == round(grupo))) {
    out <- rep(FALSE, n); out[as.integer(grupo)] <- TRUE
    return(out)
  }
  .indicadores_resumen_falla("El grupo de casos debe ser un vector lógico del largo de la base o índices de fila.",
                             campo = "grupo")
}

# Cuántas preguntas o componentes respondió cada caso, con las mismas funciones
# del valor por caso (indicadores_caso.R). NULL si la regla no tiene cobertura.
.indicadores_resumen_respondidas <- function(data, cv) {
  esp <- unlist(cv$especiales_na) %||% character(0)
  regla <- .origen_externo_chr(cv$regla)
  m <- if (identical(regla, "puntaje")) {
    rango <- as.numeric(unlist(cv$rango %||% list(0, 100)))
    sapply(cv$preguntas, function(p) .indicadores_caso_puntaje_pregunta(data[[p$variable]], p, rango)$valor)
  } else if (identical(regla, "suma") && identical(cv$modo, "conteo")) {
    .indicadores_caso_matriz_condiciones(data, cv)
  } else if (identical(regla, "suma")) {
    sapply(cv$fuentes, function(f) .indicadores_caso_numero(data, f$variable, esp))
  } else if (identical(regla, "indice")) {
    sapply(cv$componentes, function(k) .indicadores_caso_numero(data, k$variable, esp))
  } else {
    return(NULL)
  }
  rowSums(!is.na(matrix(m, nrow = nrow(data))))
}

# Contexto del indicador sobre la base: valor por caso `y` (numérico; en
# porcentajes 1/0 y en el neto 1/0/-1), códigos de nivel, pesos y causa de los
# casos sin valor.
.indicadores_resumen_preparar <- function(indicador, data, caso) {
  if (!is.list(indicador) || !length(indicador)) .indicadores_resumen_falla("Falta el indicador.")
  id <- .origen_externo_chr(indicador$id)
  if (identical(.origen_externo_chr(indicador[["nivel"]]), "unidad")) {
    .indicadores_resumen_falla(sprintf(
      "\"%s\" es un indicador de unidades: su resumen llega con la base de unidades y todavía no se calcula.", id),
      indicador = id, nivel = "unidad")
  }
  if (identical(.origen_externo_chr(indicador$combinar), "componentes")) {
    .indicadores_resumen_falla(sprintf(
      "\"%s\" pide combinar las cifras de los componentes: solo se permite entre bases distintas y todavía no se calcula.", id),
      indicador = id, combinar = "componentes")
  }
  tipo <- .origen_externo_chr(indicador$tipo)
  if (!tipo %in% names(.INDICADORES_RESUMEN_POR_TIPO)) {
    .indicadores_resumen_falla(sprintf("\"%s\" tiene un tipo que no se resume: \"%s\".", id, tipo), indicador = id)
  }
  admitidos <- .INDICADORES_RESUMEN_POR_TIPO[[tipo]]
  resumen <- .origen_externo_chr(indicador$resumen %||% admitidos[[1]])
  if (!resumen %in% admitidos) {
    .indicadores_resumen_falla(sprintf("Un indicador de tipo %s no se resume como %s: usa %s.", tipo, resumen,
                                       paste(admitidos, collapse = ", ")), indicador = id, resumen = resumen)
  }
  razon_modo <- .origen_externo_chr(indicador$razon %||% "total")
  if (identical(tipo, "razon") && !razon_modo %in% c("total", "por_caso")) {
    .indicadores_resumen_falla("La razón se resume como total sobre total o como promedio de la razón por caso.",
                               indicador = id, razon = razon_modo)
  }
  col <- .origen_externo_chr(indicador$columna %||% id)
  necesita <- if (identical(tipo, "razon")) {
    c(if (identical(razon_modo, "por_caso")) col, .origen_externo_chr(indicador$numerador),
      .origen_externo_chr(indicador$denominador))
  } else col
  faltan <- setdiff(necesita, names(data))
  if (length(faltan) || any(!nzchar(necesita))) {
    .indicadores_resumen_falla(sprintf("La base no trae la columna de \"%s\": %s.", id,
                                       paste(faltan[nzchar(faltan)], collapse = ", ")), indicador = id)
  }
  n <- nrow(data)
  w <- .peso_vec(data)
  ponderado <- "peso" %in% names(data)
  en_base <- identical(.origen_externo_chr(indicador$especiales), "en_base")
  causa <- rep(NA_character_, n)
  cod <- NULL
  num <- den <- NULL
  if (tipo %in% c("porcentaje", "neto", "clasificacion")) {
    cod <- .codif_agrupar_codigo_chr(data[[col]])
    pos <- .indicadores_resumen_codigos(if (identical(tipo, "neto")) indicador$positivos else indicador$codigos %||% list("1"))
    neg <- .indicadores_resumen_codigos(indicador$negativos)
    especial <- !is.na(cod) & .equiv_bloques_es_especial(cod) & !(cod %in% c(pos, neg))
    if (!en_base) cod[especial] <- NA_character_
    y <- ifelse(is.na(cod), NA_real_, as.numeric(cod %in% pos) - as.numeric(cod %in% neg))
  } else if (identical(tipo, "razon")) {
    num <- .bv_formula_numero(data[[indicador$numerador]], FALSE)
    den <- .bv_formula_numero(data[[indicador$denominador]], FALSE)
    if (identical(razon_modo, "por_caso")) {
      y <- .bv_formula_numero(data[[col]], FALSE)
      causa[is.na(y) & !is.na(num) & !is.na(den) & den == 0] <- "denominador_cero"
    } else {
      y <- ifelse(is.na(num) | is.na(den), NA_real_, num / ifelse(den == 0, 1, den))
    }
  } else {
    y <- .bv_formula_numero(data[[col]], FALSE)
  }
  # Condición de base de un porcentaje (indicadores_base_condicion.R): quien no
  # la cumple sale del denominador antes de cualquier otra causa.
  fuera_base <- !.indicadores_base_condicion_casos(data, indicador$base_condicion, id)
  y[fuera_base] <- NA_real_
  causa[fuera_base] <- "fuera_de_base"
  regla_cob <- unname(.INDICADORES_REGLA_COBERTURA[tipo])
  if (!is.na(regla_cob) && is.list(caso) && identical(.origen_externo_chr(caso$regla), regla_cob)) {
    resp <- .indicadores_resumen_respondidas(data, caso)
    causa[is.na(y) & is.na(causa) & resp > 0] <- "cobertura"
  }
  causa[is.na(y) & is.na(causa)] <- "sin_dato"
  causa[!is.na(y) & w <= 0] <- "peso_cero"
  list(id = id, tipo = tipo, resumen = resumen, razon_modo = razon_modo, y = y, cod = cod, num = num, den = den,
       w = w, ponderado = ponderado, con_valor = !is.na(y) & w > 0, causa = causa,
       expansion = identical(.frecuencias_base_escala(attr(data, "ponderacion_estado", exact = TRUE), NULL), "expansion"),
       niveles = .indicadores_resumen_codigos(lapply(indicador$niveles %||% list(), function(l) l$codigo %||% l)),
       indicador = indicador)
}

# Cifras de una celda, sin decidir todavía qué se publica.
.indicadores_resumen_calcular <- function(ctx, idx) {
  sel <- idx & ctx$con_valor
  ys <- ctx$y[sel]; ws <- ctx$w[sel]; W <- sum(ws)
  n <- sum(sel)
  media <- if (n) sum(ws * ys) / W else NA_real_
  varianza <- if (n) sum(ws * (ys - media)^2) / W else NA_real_
  causas <- ctx$causa[idx & !ctx$con_valor]
  out <- list(n = n, denominador = W, media = media, varianza = varianza,
              excluidos = lapply(stats::setNames(nm = INDICADORES_CAUSAS_FUERA),
                                 function(k) sum(causas == k)))
  r <- ctx$resumen
  out$valor <- if (!n) NA_real_ else switch(r,
    porcentaje = 100 * media,
    neto = 100 * media,
    promedio = media,
    mediana = .cifra_mediana_ponderada(ys, ws),
    total = if (ctx$expansion) sum(ws * ys) else sum(ys),
    razon = if (identical(ctx$razon_modo, "total")) {
      d <- sum(ws * ctx$den[sel]); if (d == 0) NA_real_ else sum(ws * ctx$num[sel]) / d
    } else media,
    distribucion = NA_real_)
  if (identical(r, "distribucion")) {
    cods <- ctx$cod[sel]
    niveles <- if (length(ctx$niveles)) ctx$niveles else sort(unique(cods))
    out$valor <- lapply(niveles, function(c) list(codigo = c, valor = if (n) 100 * sum(ws[cods == c]) / W else NA_real_))
    out$numerador <- lapply(niveles, function(c) list(codigo = c, n = sum(cods == c)))
  } else if (identical(r, "porcentaje")) {
    out$numerador <- sum(ys == 1)
  } else if (identical(r, "neto")) {
    out$numerador <- list(positivo = sum(ys == 1), negativo = sum(ys == -1))
  }
  escala_sd <- if (r %in% c("porcentaje", "neto")) 100 else 1
  out$desviacion <- if (r %in% c("porcentaje", "neto", "promedio", "mediana") ||
                        (identical(r, "razon") && identical(ctx$razon_modo, "por_caso"))) escala_sd * sqrt(varianza) else NULL
  out <- c(out, .indicadores_resumen_cuartiles(ctx, ys, ws))
  out <- c(out, .indicadores_resumen_margen(ctx, ws, varianza))   # F5.2 (indicadores_resumen_margen.R)
  out
}

# Lo que se publica de una celda según su estado.
.indicadores_resumen_publicar <- function(cal, ctx, columna, etiqueta) {
  estado <- indicadores_resumen_estado(cal$n)
  ok <- identical(estado, "ok")
  list(columna = columna, etiqueta = etiqueta, estado = estado,
       n = if (!identical(estado, "sin")) cal$n else NULL,
       numerador = if (!identical(estado, "sin")) cal$numerador else NULL,
       denominador = if (ok) cal$denominador else NULL,
       valor = if (ok) cal$valor else NULL,
       desviacion = if (ok) cal$desviacion else NULL,
       margen = if (ok) cal$margen else NULL, n_efectivo = if (ok) cal$n_efectivo else NULL,
       p25 = if (ok) cal$p25 else NULL, p50 = if (ok) cal$p50 else NULL, p75 = if (ok) cal$p75 else NULL,
       minimo = if (ok) cal$minimo else NULL, maximo = if (ok) cal$maximo else NULL,
       lectura = if (ok && is.numeric(cal$valor)) indicadores_lectura(cal$valor, ctx$indicador$lectura) else NULL,
       excluidos = cal$excluidos)
}

.indicadores_resumen_orden <- function(x) {
  v <- suppressWarnings(as.numeric(x))
  if (!anyNA(v)) x[order(v)] else sort(x)
}

.indicadores_resumen_rotulo <- function(ctx) {
  switch(ctx$resumen,
    porcentaje = "Porcentaje", neto = "Neto", promedio = "Promedio", mediana = "Mediana",
    total = if (ctx$expansion) "Total" else "Suma sin ponderar",
    razon = if (identical(ctx$razon_modo, "total")) "Razón (total sobre total)" else "Promedio de la razón por caso",
    distribucion = "Distribución por nivel")
}

#' Resumen de un indicador: total y grupos del cruce
#'
#' @param indicador indicador del documento `indicadores/v1` (F1.1) con, además
#'   de su tipo: `columna` (valor por caso materializado; por defecto su id),
#'   `resumen`, `codigos` (porcentaje), `positivos`/`negativos` (neto),
#'   `niveles` (clasificación), `razon` ("total" o "por_caso"),
#'   `numerador`/`denominador` (razón), `especiales` ("fuera" o "en_base"),
#'   `unidad`, `decimales` y `lectura`.
#' @param data data de la base con el valor por caso y, si hay ponderación,
#'   la columna `peso`.
#' @param grupo NULL, lógico del largo de la data o índices de fila.
#' @param cruce NULL o el nombre de la variable de corte.
#' @param caso calculada que materializa el valor por caso (F1.2); permite
#'   separar los casos fuera por cobertura de los sin dato.
#' @param significancia configuración de significancia de Cruces del estudio
#'   (`analitica_config$cruces$significancia`): las letras salen de la misma
#'   regla que la tabla de Cruces (indicadores_resumen_letras.R).
#' @keywords internal
indicadores_resumen <- function(indicador, data, grupo = NULL, cruce = NULL, caso = NULL, significancia = NULL,
                                diseno = NULL) {
  if (!is.data.frame(data)) .indicadores_resumen_falla("La base debe ser una tabla de datos.")
  ctx <- .indicadores_resumen_preparar(indicador, data, caso)
  ctx$margen_motivo <- .indicadores_margen_motivo(significancia, data, diseno)   # F5.2: sin margen bajo diseño
  en_grupo <- .indicadores_resumen_grupo(grupo, nrow(data))
  cal_total <- .indicadores_resumen_calcular(ctx, en_grupo)
  out <- list(indicador = ctx$id, tipo = ctx$tipo, nivel = "personas",
              resumen = ctx$resumen, resumen_rotulo = .indicadores_resumen_rotulo(ctx),
              unidad = .origen_externo_chr(indicador$unidad %||%
                         switch(ctx$resumen, porcentaje = "%", distribucion = "%", neto = "puntos", "")),
              decimales = indicador$decimales %||% NULL,
              ponderado = ctx$ponderado && !(identical(ctx$resumen, "total") && !ctx$expansion),
              total = .indicadores_resumen_publicar(cal_total, ctx, "total", "Total"),
              grupos = list(), letras = FALSE, pie = character(0))
  # Consistencia interna de un puntaje de escala (indicadores_resumen_consistencia.R); NULL si no aplica.
  out["consistencia"] <- list(.indicadores_consistencia(caso, data, en_grupo))
  if (!is.null(cal_total$desviacion)) {
    out$pie <- c(out$pie, if (ctx$ponderado) INDICADORES_PIE_DESVIACION else INDICADORES_PIE_DESVIACION_SIN_PESO)
  }
  if (!is.null(cal_total$margen)) {
    out$pie <- c(out$pie, if (ctx$ponderado) INDICADORES_PIE_MARGEN else INDICADORES_PIE_MARGEN_SIN_PESO)
  } else if (!is.null(ctx$margen_motivo) && ctx$resumen %in% c("porcentaje", "neto", "promedio", "razon")) {
    out$pie <- c(out$pie, ctx$margen_motivo)
  }
  if (is.null(cruce)) return(out)
  cruce <- .origen_externo_chr(cruce)
  if (!cruce %in% names(data)) {
    .indicadores_resumen_falla(sprintf("La base no trae la variable de cruce \"%s\".", cruce), cruce = cruce)
  }
  cr <- .codif_agrupar_codigo_chr(data[[cruce]])
  tokens <- strsplit(ifelse(is.na(cr), "", cr), "\\s+")
  multiple <- any(lengths(lapply(tokens, function(t) t[nzchar(t)])) > 1L)
  grupos <- .indicadores_resumen_orden(unique(unlist(lapply(tokens, function(t) t[nzchar(t)]))))
  cals <- lapply(grupos, function(g) .indicadores_resumen_calcular(ctx, en_grupo & vapply(tokens, function(t) g %in% t, logical(1))))
  out$cruce <- list(variable = cruce, multiple = multiple)
  out$grupos <- lapply(seq_along(grupos), function(i) {
    c(.indicadores_resumen_publicar(cals[[i]], ctx, grupos[[i]], grupos[[i]]),
      list(letra = openxlsx::int2col(i), letras = ""))
  })
  if (!multiple && ctx$resumen %in% c("porcentaje", "neto", "promedio")) {
    # Solo entran a la prueba los casos con valor de las columnas que publican su cifra.
    ok <- grupos[vapply(out$grupos, function(g) identical(g$estado, "ok"), logical(1))]
    y <- ifelse(ctx$con_valor & en_grupo & !is.na(cr) & cr %in% ok, ctx$y, NA_real_)
    sig <- indicadores_letras(data, y, cr, grupos, proporcion = identical(ctx$resumen, "porcentaje"),
                              significancia = significancia)
    for (i in seq_along(grupos)) out$grupos[[i]]$letras <- sig$letras[[i]]
    out$letras <- TRUE
    out$pie <- c(out$pie, sig$nota)
  }
  out
}
