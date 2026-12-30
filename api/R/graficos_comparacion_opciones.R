# =============================================================================
# graficos_comparacion_opciones.R — opciones de los gráficos que comparan grupos
# =============================================================================
#
# Gonzalo, 2026-12-29: el mapa de calor, las diferencias y las barras de diferencia se ajustan "en función de los deseos
# del analista": paleta discreta o continua, eje, orden y textos. Los textos los escribe el analista; el motor no redacta
# conclusiones. Atenuar u ocultar grupos con pocos casos, resaltar un público y marcar diferencias van apagados de fábrica.
#
# Cada opción se declara una sola vez aquí: de esta tabla salen la validación del constructor (`.cgr_opciones`) y su ficha
# en el registro que lee la interfaz (`.args_comparacion`). Los constructores que las usan (`p_sintesis_calor`,
# `p_sintesis_premisas`, `p_dumbbell`, `p_sintesis_columnas`) las guardan en `el$opciones`, sin las que nadie declaró.

# La diferencia mínima y los casos mínimos sin escribir son los de la regla de diferencias del estudio (ADR 0128), no un número del
# gráfico: `.cgr_de_la_regla`.

.cgr_op <- function(label, tipo, default = NULL, choices = NULL, descripcion = NULL, min = NULL, max = NULL, step = NULL,
                    unidad = NULL, grupo = "estilo") {
  list(label = label, tipo = tipo, default = default, choices = choices, descripcion = descripcion, min = min, max = max,
       step = step, unidad = unidad, grupo = grupo)
}
.cgr_ch <- function(...) { v <- c(...); lapply(names(v), function(k) list(value = k, label = unname(v[[k]]))) }

.CGR_OPCIONES <- list(
  # --- mapa de calor ---
  paleta_calor = .cgr_op("Paleta del mapa de calor", "choice", "azul",
    .cgr_ch(azul = "Azul", likert = "Likert, de naranja a verde", propia = "Dos colores propios"),
    "Azul ordena de menos a más sin calificar las cifras. Likert va de naranja (lo más bajo) a verde (lo más alto)."),
  color_bajo = .cgr_op("Color de la cifra más baja", "color"),
  color_alto = .cgr_op("Color de la cifra más alta", "color"),
  color_calor = .cgr_op("Color de las celdas", "choice", "continuo", .cgr_ch(continuo = "Continuo", tramos = "Por tramos"),
    "Continuo: cada celda con el tono exacto de su cifra. Por tramos: un tono por cada rango de cifras."),
  cortes_calor = .cgr_op("Límites de los tramos", "string", descripcion = "Cifras separadas por comas, por ejemplo 60, 75, 85. Vacío: cinco tramos iguales."),
  medida_color = .cgr_op("Medida del color", "choice", "porcentaje",
    .cgr_ch(porcentaje = "Porcentaje", promedio_fila = "Distancia al promedio de la fila"),
    "La cifra de la celda es siempre el porcentaje. Con la distancia, el color dice cuánto se aparta del promedio simple de los públicos de esa pregunta."),
  escala_calor = .cgr_op("Escala del color", "choice", "datos", .cgr_ch(datos = "Según los datos", cien = "De 0 a 100 %", propia = "Límites propios")),
  escala_min = .cgr_op("Color más bajo en", "number", min = -100, max = 100, step = 5),
  escala_max = .cgr_op("Color más alto en", "number", min = -100, max = 100, step = 5),
  ejes_calor = .cgr_op("Filas del mapa", "choice", "preguntas", .cgr_ch(preguntas = "Preguntas", publicos = "Públicos o grupos")),
  mostrar_cifras = .cgr_op("Cifras en las celdas", "bool", TRUE, grupo = "valores"),
  familias = .cgr_op("Encabezado sobre los públicos", "base_labels", grupo = "textos",
    descripcion = "Los públicos seguidos con el mismo texto comparten un encabezado."),
  leyenda_calor = .cgr_op("Leyenda del color", "bool", FALSE),
  titulo_leyenda = .cgr_op("Título de la leyenda", "string", grupo = "textos"),
  columna_diferencia = .cgr_op("Columna de diferencia", "bool", FALSE, grupo = "valores",
    descripcion = "La cifra mayor menos la menor de cada pregunta, en puntos."),
  # --- comunes ---
  titulo_diferencia = .cgr_op("Encabezado de la diferencia", "string", grupo = "textos", descripcion = "Un guion (-) la deja sin encabezado."),
  casos_publico = .cgr_op("Casos de cada público", "bool", TRUE, grupo = "valores"),
  nombres_publicos = .cgr_op("Nombre de cada público", "base_labels", grupo = "textos", descripcion = "Vacío conserva el nombre del estudio."),
  colores_publicos = .cgr_op("Color de cada público", "base_colors", descripcion = "Vacío conserva el color del informe."),
  secciones = .cgr_op("Títulos entre las filas", "secciones_filas", grupo = "textos", descripcion = "Un título antes de la fila que se indique, contada desde arriba."),
  pocos_casos = .cgr_op("Públicos con pocos casos", "choice", "igual",
    .cgr_ch(igual = "Como los demás", gris = "En gris", ocultar = "Sin cifra"), grupo = "valores",
    descripcion = "En gris o sin cifra, no entran en la diferencia."),
  casos_minimos = .cgr_op("Casos mínimos", "number", min = 2, max = 1000, step = 5, grupo = "valores", descripcion = "Vacío: los de la regla de diferencias del estudio."),
  nota_grafico = .cgr_op("Nota del pie", "choice", "auto", .cgr_ch(auto = "Definición", propia = "Texto propio", ninguna = "Sin nota"),
    "\"Definición\" dice qué respuestas suma la cifra. La base se conserva en los tres casos.", grupo = "textos"),
  texto_nota = .cgr_op("Texto de la nota", "string", grupo = "textos"),
  # --- diferencias ---
  forma_diferencia = .cgr_op("Dibujo", "choice", "auto",
    .cgr_ch(auto = "Puntos en una línea", extremos = "Más alto y más bajo", barras = "Barras de diferencia"),
    "Las barras comparan dos públicos. Con cinco o seis se marcan el más alto y el más bajo."),
  marcar_diferencias = .cgr_op("Marcar diferencias grandes", "bool", FALSE, grupo = "valores",
    descripcion = "Las que cumplen la regla van en un recuadro y las demás en gris."),
  umbral_diferencia = .cgr_op("Diferencia mínima", "number", min = 1, max = 50, step = 1, unidad = "pts", grupo = "valores",
    descripcion = "Vacío: la regla de diferencias del estudio, que puede ser una prueba estadística o una cantidad de puntos."),
  lados_diferencia = .cgr_op("Encabezados de los lados", "bool", TRUE, grupo = "textos"),
  texto_lado_izquierdo = .cgr_op("Texto del lado izquierdo", "string", grupo = "textos"),
  texto_lado_derecho = .cgr_op("Texto del lado derecho", "string", grupo = "textos"),
  cifras_publicos = .cgr_op("Cifras de los dos públicos", "bool", TRUE, grupo = "valores"),
  signo_diferencia = .cgr_op("Signo en la diferencia", "bool", FALSE, grupo = "valores", descripcion = "Positivo si el primero tiene la cifra mayor."),
  color_diferencia = .cgr_op("Color de las barras", "choice", "publico", .cgr_ch(publico = "El de la cifra mayor", unico = "Un solo color")),
  color_barra_diferencia = .cgr_op("Color único", "color"),
  banda_diferencia = .cgr_op("Franja de diferencias pequeñas", "bool", FALSE, descripcion = "Un fondo gris a ambos lados del cero, hasta la diferencia mínima."),
  filas_alternas = .cgr_op("Filas alternas", "bool", FALSE),
  grosor_diferencia = .cgr_op("Grosor de las barras", "choice", "media", .cgr_ch(fina = "Fino", media = "Medio", gruesa = "Grueso")),
  limite_diferencia = .cgr_op("Límite del eje", "number", min = 5, max = 100, step = 5, unidad = "pts", descripcion = "Vacío: según los datos."),
  # --- premisas y columnas por público ---
  publico_resaltado = .cgr_op("Público resaltado", "publico", descripcion = "Los demás van en un tono claro."),
  neutras_etiquetas = .cgr_op("Texto bajo las columnas", "choice", "codigo", .cgr_ch(codigo = "Número de la respuesta", texto = "Respuesta"), grupo = "textos"),
  mostrar_corte = .cgr_op("Indicador bajo cada panel", "bool", TRUE, grupo = "valores"),
  mostrar_extremos = .cgr_op("Significado de los extremos", "bool", TRUE, grupo = "textos")
)

# Opciones de cada gráfico, en el orden en que las lista la interfaz. Van aquí porque el registro las lee al cargar el paquete.
.CGR_OPCIONES_DIFERENCIAS <- c("forma_diferencia", "titulo_diferencia", "secciones", "nombres_publicos", "colores_publicos", "pocos_casos", "casos_minimos",
                               "marcar_diferencias", "umbral_diferencia", "lados_diferencia", "texto_lado_izquierdo", "texto_lado_derecho",
                               "cifras_publicos", "casos_publico", "signo_diferencia", "color_diferencia", "color_barra_diferencia",
                               "banda_diferencia", "filas_alternas", "grosor_diferencia", "limite_diferencia", "nota_grafico", "texto_nota")
.CGR_OPCIONES_PREMISAS <- c("publico_resaltado", "colores_publicos", "nombres_publicos", "casos_publico", "secciones", "pocos_casos", "casos_minimos",
                            "nota_grafico", "texto_nota")
.CGR_OPCIONES_CALOR <- c("paleta_calor", "color_bajo", "color_alto", "color_calor", "cortes_calor", "medida_color", "escala_calor", "escala_min",
                         "escala_max", "ejes_calor", "mostrar_cifras", "familias", "leyenda_calor", "titulo_leyenda", "columna_diferencia",
                         "titulo_diferencia", "casos_publico", "nombres_publicos", "secciones", "pocos_casos", "casos_minimos", "nota_grafico", "texto_nota")
.CGR_OPCIONES_COLUMNAS <- c("neutras_etiquetas", "mostrar_corte", "mostrar_extremos", "casos_publico", "nombres_publicos", "nota_grafico", "texto_nota")
.CGR_OPCIONES_MEDICIONES <- c("pocos_casos", "casos_minimos")   # Resultado por medición (ADR 0171)

#' Fichas del registro de las opciones pedidas, con los cambios de `...` (por ejemplo, `titulo_diferencia = list(label = "x")`)
#' @keywords internal
.args_comparacion <- function(nombres, ...) {
  cambios <- list(...)
  lapply(nombres, function(nm) {
    o <- utils::modifyList(.CGR_OPCIONES[[nm]], if (is.null(cambios[[nm]])) list() else cambios[[nm]])   # sin `%||%`: corre al cargar el paquete
    f <- list(name = nm, label = o$label, tipo_input = o$tipo, grupo = o$grupo, default = o$default, choices = o$choices,
              min = o$min, max = o$max, step = o$step, unidad = o$unidad, descripcion = o$descripcion)
    f[!vapply(f, is.null, TRUE)]
  })
}

#' Lee del constructor las opciones declaradas (las que no son `NULL`) y las valida con la tabla
#'
#' @param nombres Los formales del constructor que son opciones de esta tabla.
#' @param env Entorno del constructor.
#' @return Lista nombrada; vacía si nadie declaró nada.
#' @keywords internal
.cgr_opciones <- function(nombres, env, fn) {
  out <- list()
  for (nm in nombres) {
    v <- .cgr_validar(nm, get(nm, envir = env, inherits = FALSE), fn)
    if (!is.null(v)) out[[nm]] <- v
  }
  out
}

#' @keywords internal
.cgr_validar <- function(nm, v, fn) {
  o <- .CGR_OPCIONES[[nm]]
  if (is.null(v) || !length(v)) return(NULL)
  mal <- function(esperado) .plan_spec_abort(fn, ": `", nm, "` acepta ", esperado, ".")
  switch(o$tipo,
    choice = {
      val <- vapply(o$choices, `[[`, "", "value"); v <- as.character(unlist(v))[1]
      if (is.na(v) || !nzchar(v)) return(NULL)
      if (!v %in% val) mal(paste0("\"", val, "\"", collapse = ", "))
      v
    },
    bool = { if (!is.logical(v) || is.na(v[1])) mal("TRUE o FALSE"); v[1] },
    number = {
      n <- suppressWarnings(as.numeric(unlist(v))[1])
      if (!is.finite(n) || n < (o$min %||% -Inf) || n > (o$max %||% Inf)) mal(sprintf("un número de %s a %s", o$min %||% -Inf, o$max %||% Inf))
      n
    },
    color = {
      v <- trimws(as.character(unlist(v))[1]); if (is.na(v) || !nzchar(v)) return(NULL)
      if (!grepl("^#[0-9A-Fa-f]{6}$", v)) mal("un color como \"#2F4B7C\"")
      toupper(v)
    },
    string = , publico = { v <- trimws(as.character(unlist(v))[1]); if (is.na(v) || !nzchar(v)) return(NULL); if (identical(nm, "cortes_calor")) .cgr_cortes(v, fn); v },
    base_labels = , base_colors = {
      v <- unlist(v); if (is.null(names(v))) mal("un valor por público, con el nombre de su base")
      v <- stats::setNames(trimws(as.character(v)), names(v)); v <- v[!is.na(v) & nzchar(v) & nzchar(names(v))]
      if (identical(o$tipo, "base_colors") && !all(grepl("^#[0-9A-Fa-f]{6}$", v))) mal("colores como \"#2F4B7C\"")
      if (length(v)) as.list(v) else NULL
    },
    secciones_filas = .cgr_secciones(v, fn),
    v)
}

#' Límites de los tramos escritos por el analista: números crecientes separados por comas
#' @keywords internal
.cgr_cortes <- function(x, fn = "mapa de calor") {
  if (is.null(x)) return(NULL)
  x <- trimws(as.character(unlist(x))); x <- x[!is.na(x) & nzchar(x)]
  if (!length(x)) return(NULL)
  partes <- trimws(gsub("%", "", unlist(strsplit(x, "[,;]")), fixed = TRUE)); partes <- partes[nzchar(partes)]
  n <- suppressWarnings(as.numeric(partes))
  if (!length(n) || anyNA(n) || is.unsorted(n, strictly = TRUE) || length(n) > 8L) {
    .plan_spec_abort(fn, ": los límites de los tramos van de menor a mayor y separados por comas, hasta ocho, por ejemplo \"60, 75, 85\".")
  }
  n
}

#' Títulos entre filas: lista de `list(desde = 1, texto = "...")`, en orden de fila y sin repetir la fila
#' @keywords internal
.cgr_secciones <- function(x, fn = "comparación") {
  if (is.null(x) || !length(x)) return(NULL)
  if (is.data.frame(x)) x <- lapply(seq_len(nrow(x)), function(i) as.list(x[i, , drop = FALSE]))
  if (!is.null(names(x)) && "texto" %in% names(x)) x <- list(x)
  s <- lapply(x, function(e) list(desde = suppressWarnings(as.integer(unlist(e$desde))[1]), texto = trimws(as.character(unlist(e$texto) %||% "")[1])))
  s <- Filter(function(e) !is.na(e$texto) && nzchar(e$texto), s)
  if (!length(s)) return(NULL)
  d <- vapply(s, function(e) if (length(e$desde)) e$desde else NA_integer_, 1L)
  if (anyNA(d) || any(d < 1L)) .plan_spec_abort(fn, ": cada título entre filas lleva la fila desde la que rige, contada desde 1.")
  if (anyDuplicated(d)) .plan_spec_abort(fn, ": dos títulos entre filas empiezan en la fila ", d[duplicated(d)][1], ".")
  s[order(d)]
}

#' Títulos que caen dentro de las `n` filas dibujadas; los demás se avisan
#' @keywords internal
.cgr_secciones_de <- function(op, n) {
  s <- op$secciones %||% list()
  fuera <- vapply(s, function(e) e$desde > n, TRUE)
  if (any(fuera)) .pulso_aviso(.aviso_en_lamina(sprintf("El gráfico tiene %d filas: no se muestra %s.", n,
    paste0("\"", vapply(s[fuera], `[[`, "", "texto"), "\"", collapse = ", "))))
  s[!fuera]
}

#' Títulos entre filas de una lámina de la serie: los suyos y, si empieza a mitad de un grupo, el del grupo que continúa
#' @param filas Filas seguidas que lleva la lámina.
#' @keywords internal
.cgr_secciones_tramo <- function(secciones, filas) {
  d <- vapply(secciones, `[[`, 1L, "desde"); antes <- which(d <= filas[1])
  usar <- c(if (length(antes)) antes[length(antes)], which(d > filas[1] & d <= filas[length(filas)]))
  lapply(secciones[usar], function(e) list(desde = max(1L, e$desde - filas[1] + 1L), texto = e$texto))
}

#' Valor de una opción: el declarado o el de fábrica
#' @keywords internal
.cgr_valor <- function(op, nm) {
  v <- op[[nm]]
  if (is.null(v)) v <- .CGR_OPCIONES[[nm]]$default
  if (is.null(v) && nm %in% c("casos_minimos", "umbral_diferencia")) .cgr_de_la_regla(nm) else v
}

#' Diferencia mínima o casos mínimos de la regla de diferencias del estudio (ADR 0128), o de la que se propone sin declararla
#' @keywords internal
.cgr_de_la_regla <- function(nm) {
  r <- (.sig_informe_vigente() %||% list())$regla %||% .sig_regla_propuesta(NULL)
  if (identical(nm, "casos_minimos")) r$base_minima else max(1, r$umbral_puntos)
}

#' Cómo se llama a los que compara el gráfico: "público" si cada uno es una base, "grupo" si salen de una pregunta
#' @keywords internal
.cgr_quien <- function(op, plural = FALSE) paste0(if (isTRUE(op$.grupos)) "grupo" else "público", if (plural) "s" else "")

#' Valor por público de una opción declarada por base (o por el nombre visible), en el orden de `publicos`
#' @param claves Clave de la base o código del grupo de cada público, en el mismo orden.
#' @keywords internal
.cgr_por_publico <- function(mapa, publicos, claves = NULL) {
  m <- unlist(mapa); out <- rep(NA_character_, length(publicos))
  if (!length(m)) return(out)
  k <- .contraste_clave(names(m))
  i <- if (length(claves) == length(publicos)) match(.contraste_clave(claves), k) else rep(NA_integer_, length(publicos))
  j <- match(.contraste_clave(publicos), k)
  i[is.na(i)] <- j[is.na(i)]
  out[!is.na(i)] <- unname(m)[i[!is.na(i)]]
  out
}

#' Nombres visibles de los públicos: el escrito por el analista o el del estudio
#' @keywords internal
.cgr_nombres <- function(op, publicos, claves = NULL) {
  n <- .cgr_por_publico(op$nombres_publicos, publicos, claves)
  ifelse(is.na(n), publicos, n)
}

#' Colores de los públicos con los elegidos por el analista encima
#' @keywords internal
.cgr_colores <- function(op, colores, publicos, claves = NULL) {
  m <- .cgr_por_publico(op$colores_publicos, publicos, claves)
  ifelse(is.na(m), unname(colores), m)
}

#' Encabezado de la diferencia: el escrito, "Diferencia" o ninguno con un guion
#' @keywords internal
.cgr_encabezado_diferencia <- function(op, defecto = "Diferencia") {
  t <- op$titulo_diferencia %||% defecto
  if (identical(t, "-")) "" else t
}

#' Nota del pie según la elección del analista: la del motor, la propia o ninguna
#' @keywords internal
.cgr_nota <- function(op, automatica) {
  switch(.cgr_valor(op, "nota_grafico"), propia = op$texto_nota %||% "", ninguna = "", automatica)
}

#' Aviso neutro de los públicos con pocos casos, para el pie; vacío si no se pidió tratarlos aparte
#' @keywords internal
.cgr_nota_pocos <- function(op, hay, con_diferencia = FALSE) {
  if (!hay) return(NULL)
  como <- switch(.cgr_valor(op, "pocos_casos"), gris = "En gris", ocultar = "Sin cifra", NULL)
  if (is.null(como)) NULL else sprintf("%s: menos de %s casos%s.", como, format(.cgr_valor(op, "casos_minimos"), trim = TRUE),
                                      if (isTRUE(con_diferencia)) ", que no entran en la diferencia" else "")
}

# --- Geometría común de estas láminas --------------------------------------------------------------------------------

#' Dónde empieza el gráfico en las láminas de comparación, con la letra de sus rótulos
#'
#' El inicio es el de todos los gráficos (`.lam_inicio_pasos`, lamina_inicio.R): el corto si todos los rótulos entran en una línea, el común y, si un rótulo no entra ni a 10 pt,
#' el escalón siguiente.
#' @param altos Alto disponible de cada fila (in). @param w_grafico Ancho mínimo (in) que necesita el gráfico.
#' @param angosta Ancho máximo de la columna cuando las columnas del gráfico no admiten sus nombres con el inicio común.
#' @return `list(w, size, lineas, x)` con el inicio del gráfico en `x`, o `NULL` si no entra.
#' @keywords internal
.cgr_inicio <- function(rotulos, altos, w_grafico, cuerpos = c(13, 12, 11, 10, 9), angosta = Inf) {
  ml <- .std_geom("margen_izq"); aire <- .std_comp("inicio", "aire")
  x_max <- min(.std_geom("ancho") - .std_geom("margen_der") - w_grafico, ml + aire + angosta)
  if (x_max - ml - aire < 1.4) return(NULL)
  pasos <- .lam_inicio_pasos(rotulos, max(cuerpos)); pasos <- if (any(pasos <= x_max + 1e-6)) pasos[pasos <= x_max + 1e-6] else x_max
  for (minimo in c(10, 0)) for (x in pasos) for (s in cuerpos[cuerpos >= minimo]) {   # antes de achicar más la letra, se corre el gráfico
    w <- x - aire - ml
    nl <- .lam_lineas_tinta(rotulos, w + 0.1, s, FALSE)
    if (all(nl * s * 1.2 / 72 + 0.04 <= altos)) return(list(w = w, size = s, lineas = nl, x = x))
  }
  NULL
}

#' Título escrito por el analista entre dos filas, con su filete
#' @keywords internal
.cgr_titulo_seccion <- function(lz, texto, y, h, x0, x1) {
  .lam_txt(lz, texto, x0 - 0.1, y, x1 - x0 + 0.1, h - 0.05, 12, .std_color("coral"), bold = TRUE, nombre = "comparacion:seccion")
  .lam_linea(lz, x0, y + h - 0.06, x1, y + h - 0.06, .std_color("filete"), pt = 0.75, nombre = "comparacion:filete")
}

#' Bordes superiores de cada fila y de cada título, desde `y0`
#' @return `list(filas, titulos, fin)`.
#' @keywords internal
.cgr_repartir_filas <- function(alturas, secciones, y0, h_titulo = 0.36) {
  y <- y0; filas <- numeric(length(alturas)); tit <- numeric(length(secciones))
  desde <- vapply(secciones, `[[`, 1L, "desde")
  for (i in seq_along(alturas)) {
    s <- which(desde == i); if (length(s)) { tit[s] <- y; y <- y + h_titulo }
    filas[i] <- y; y <- y + alturas[i]
  }
  list(filas = filas, titulos = tit, fin = y)
}
