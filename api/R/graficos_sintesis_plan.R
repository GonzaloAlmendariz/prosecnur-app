# =============================================================================
# graficos_sintesis_plan.R: constructores y render de las formas de "Síntesis"
# =============================================================================
#
# Decisión D3 del revamp de Gráficos (Gonzalo): gráficos de patrones y tendencias entre variables, opcionales y
# sobrios. Cuatro formas genéricas, nombradas por el dibujo y no por el propósito:
#
#   p_sintesis_premisas()   premisas ordenadas: una barra por pregunta con su indicador.
#   p_sintesis_calor()      mapa de calor: preguntas en filas, públicos en columnas.
#   p_sintesis_puntos()     puntos por grupo: un punto por público en el eje 0 a 100.
#   p_sintesis_pendiente()  pendiente entre mediciones: una línea por pregunta entre dos mediciones.
#
# Modelo de datos: el del panorama (graficos_panorama_plan.R). `vars` son referencias `base$variable` (o `base$*`),
# `corte` los códigos que suman el indicador y cada base es un público. La cifra de cada (público, pregunta) sale de
# `.panorama_datos()` y de ninguna otra función: denominador = respuestas válidas de la pregunta en esa base, con los
# filtros y la ponderación activos; nivel = público (base) completo.
#
# Emparejamiento entre públicos: por identificador de la pregunta (el nombre de la variable en el instrumento), nunca
# por el rótulo ni por la posición. Dos bases que nombran distinto la misma pregunta no se emparejan aquí.
#
# Render por convención de nombre (`.render_sintesis_<forma>`), como el panorama: reporte_plan_ppt.R no crece. Sale
# por la ruta de imagen ggplot (graficador_sintesis.R).

.SINTESIS_ORDENES <- c("mayor", "menor", "declarado")
.SINTESIS_ORDENES_CALOR <- c("mayor", "menor", "diferencia", "declarado")
.SINTESIS_ORDEN_POR <- c("primero", "promedio")

#' Valida lo común de los cuatro constructores y arma el elemento
#' @keywords internal
.sintesis_elemento <- function(forma, fn, vars, corte, corte_etiqueta, titulo, overrides, base, filtros, extra = list()) {
  refs <- trimws(as.character(unlist(vars)))
  refs <- refs[!is.na(refs) & nzchar(refs)]
  if (!length(refs)) .plan_spec_abort(fn, ": declara en `vars` al menos una pregunta (o `base$*`).")
  if (!length(.radar_mb_codigos(corte))) .plan_spec_abort(fn, ": `corte` debe traer al menos un código de la escala.")
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  el <- c(list(
    .element_type = paste0("sintesis_", forma),
    var = NULL,
    vars = refs,
    corte = paste(as.character(unlist(corte)), collapse = ","),
    corte_etiqueta = as.character(corte_etiqueta %||% "")[1],
    title_slide = titulo,
    overrides = overrides,
    base = base,
    filtros = .ppt_norm_filters(filtros)
  ), extra)
  class(el) <- c("ppt_element", "list")
  el
}

#' Valida un argumento de opción cerrada; un valor fuera de la lista falla con la lista válida
#' @keywords internal
.sintesis_opcion <- function(x, validas, arg, fn) {
  x <- as.character(x %||% validas[1])[1]
  if (is.na(x) || !x %in% validas) {
    .plan_spec_abort(fn, ": `", arg, "` acepta ", paste0("\"", validas, "\"", collapse = ", "), "; llegó \"", x, "\".")
  }
  x
}

#' Bases (públicos) que nombran las referencias, en su orden
#' @keywords internal
.sintesis_bases_de_refs <- function(refs) unique(vapply(refs, function(r) .graficos_ref_parts(r)$source, ""))

#' Premisas ordenadas: una barra horizontal por pregunta con su indicador
#'
#' Un público: una barra por pregunta, ordenadas. Varios públicos: un panel por público con las preguntas en las mismas
#' filas.
#'
#' @param vars Referencias `base$variable`; `base$*` toma todas las preguntas de escala de esa base. Cada base es un
#'   público.
#' @param corte Códigos de la escala que suman el indicador ("4,5": Top Two Box).
#' @param corte_etiqueta Nombre del indicador para el pie ("Top Two Box").
#' @param orden "mayor" (mayor a menor, por defecto), "menor" o "declarado" (el orden de `vars`).
#' @param orden_por Con varios públicos, qué cifra ordena las filas: "primero" (el primer público) o "promedio".
#' @param publico_resaltado Base del público que conserva el color; los demás van en un tono claro. `NULL`: ninguno.
#' @param colores_publicos,nombres_publicos Color y nombre de cada público, con la clave de su base como nombre.
#' @param casos_publico,secciones,pocos_casos,casos_minimos,nota_grafico,texto_nota Los de `p_sintesis_calor()`.
#' @param cruce,grupos Para comparar grupos de una misma base: la pregunta que los divide (`base$sexo`) y los códigos que entran, en su
#'   orden. Sin `grupos`, todos los que tienen casos. Sin `cruce`, cada base es un público.
#' @export
p_sintesis_premisas <- function(vars,
                                corte,
                                corte_etiqueta = NULL,
                                orden = "mayor",
                                orden_por = "primero",
                                titulo = NULL,
                                overrides = list(),
                                base = list(),
                                filtros = list(),
                                publico_resaltado = NULL, colores_publicos = NULL, nombres_publicos = NULL, casos_publico = NULL,
                                secciones = NULL, pocos_casos = NULL, casos_minimos = NULL, nota_grafico = NULL, texto_nota = NULL,
                                cruce = NULL, grupos = NULL) {
  fn <- "p_sintesis_premisas()"
  .sintesis_elemento("premisas", fn, vars, corte, corte_etiqueta, titulo, overrides, base, filtros, c(list(
    orden = .sintesis_opcion(orden, .SINTESIS_ORDENES, "orden", fn),
    orden_por = .sintesis_opcion(orden_por, .SINTESIS_ORDEN_POR, "orden_por", fn),
    opciones = .cgr_opciones(.CGR_OPCIONES_PREMISAS, environment(), fn)
  ), .sintesis_cruce(cruce, grupos)))
}

#' Mapa de calor: preguntas y públicos en una tabla de color
#'
#' Cada celda lleva la cifra del indicador y su tono. Las opciones de color, eje, orden y textos, con su valor de fábrica, están en
#' graficos_comparacion_opciones.R; `NULL` es el valor de fábrica.
#'
#' @inheritParams p_sintesis_premisas
#' @param orden Orden de las filas: "mayor" o "menor" por el promedio de los públicos, "diferencia" (mayor menos menor, la más
#'   grande arriba) o "declarado".
#' @param paleta_calor,color_bajo,color_alto,color_calor,cortes_calor,medida_color,escala_calor,escala_min,escala_max Color de las celdas.
#' @param ejes_calor Qué va en las filas: "preguntas" o "publicos".
#' @param mostrar_cifras,casos_publico,columna_diferencia,leyenda_calor `TRUE` o `FALSE`.
#' @param familias,nombres_publicos Texto por público, con la clave de su base como nombre.
#' @param secciones Títulos entre las filas: `list(list(desde = 1, texto = "..."))`.
#' @param titulo_leyenda,titulo_diferencia,nota_grafico,texto_nota Textos del analista.
#' @param pocos_casos,casos_minimos Trato de los públicos con pocos casos: "igual", "gris" u "ocultar", y desde cuántos.
#' @export
p_sintesis_calor <- function(vars,
                             corte,
                             corte_etiqueta = NULL,
                             orden = "mayor",
                             titulo = NULL,
                             overrides = list(),
                             base = list(),
                             filtros = list(),
                             paleta_calor = NULL, color_bajo = NULL, color_alto = NULL, color_calor = NULL, cortes_calor = NULL,
                             medida_color = NULL, escala_calor = NULL, escala_min = NULL, escala_max = NULL, ejes_calor = NULL,
                             mostrar_cifras = NULL, familias = NULL, leyenda_calor = NULL, titulo_leyenda = NULL,
                             columna_diferencia = NULL, titulo_diferencia = NULL, casos_publico = NULL, nombres_publicos = NULL,
                             secciones = NULL, pocos_casos = NULL, casos_minimos = NULL, nota_grafico = NULL, texto_nota = NULL,
                                cruce = NULL, grupos = NULL) {
  fn <- "p_sintesis_calor()"
  .sintesis_elemento("calor", fn, vars, corte, corte_etiqueta, titulo, overrides, base, filtros, c(list(
    orden = .sintesis_opcion(orden, .SINTESIS_ORDENES_CALOR, "orden", fn),
    opciones = .cgr_opciones(.CGR_OPCIONES_CALOR, environment(), fn)
  ), .sintesis_cruce(cruce, grupos)))
}

#' Puntos por grupo: preguntas en filas y un punto por público en el eje de 0 a 100
#'
#' @inheritParams p_sintesis_premisas
#' @param orden Orden de las filas por el promedio de los públicos: "mayor", "menor" o "declarado".
#' @export
p_sintesis_puntos <- function(vars,
                              corte,
                              corte_etiqueta = NULL,
                              orden = "mayor",
                              titulo = NULL,
                              overrides = list(),
                              base = list(),
                              filtros = list()) {
  fn <- "p_sintesis_puntos()"
  .sintesis_elemento("puntos", fn, vars, corte, corte_etiqueta, titulo, overrides, base, filtros, list(
    orden = .sintesis_opcion(orden, .SINTESIS_ORDENES, "orden", fn)
  ))
}

#' Cifras escritas de la medición anterior (decisión G8): lista o vector con nombre, o texto "p1: 52; p2: 61.5"
#'
#' La clave es el identificador de la pregunta (`p1` o `base$p1`); el valor, un porcentaje de 0 a 100 con punto
#' decimal. Una parte que no se entiende o un valor fuera de rango falla con la parte que lo causa.
#' @return Vector numérico con nombre (clave tal como llegó) o `NULL`.
#' @keywords internal
.sintesis_anterior_normalizar <- function(anterior, fn = "p_sintesis_pendiente()") {
  if (is.null(anterior) || !length(anterior)) return(NULL)
  if (is.character(anterior) && length(anterior) == 1L && is.null(names(anterior))) {
    partes <- trimws(strsplit(anterior, "[;\n]")[[1]]); partes <- partes[nzchar(partes)]
    if (!length(partes)) return(NULL)
    kv <- regmatches(partes, regexec("^(.+?)\\s*[:=]\\s*(-?[0-9]+(\\.[0-9]+)?)\\s*%?$", partes))
    malas <- partes[lengths(kv) == 0L]
    if (length(malas)) {
      .plan_spec_abort(fn, ": en `anterior` cada línea va como \"pregunta: cifra\" (con punto decimal); no se entiende: ",
                       paste0("\"", malas, "\"", collapse = ", "), ".")
    }
    anterior <- stats::setNames(as.numeric(vapply(kv, `[[`, "", 3L)), trimws(vapply(kv, `[[`, "", 2L)))
  }
  nm <- trimws(names(anterior) %||% rep("", length(anterior)))
  if (any(is.na(nm) | !nzchar(nm))) .plan_spec_abort(fn, ": `anterior` lleva el identificador de cada pregunta como nombre.")
  if (anyDuplicated(nm)) .plan_spec_abort(fn, ": `anterior` repite ", paste(unique(nm[duplicated(nm)]), collapse = ", "), ".")
  v <- suppressWarnings(as.numeric(unlist(anterior, use.names = FALSE)))
  if (length(v) != length(nm)) .plan_spec_abort(fn, ": `anterior` lleva una sola cifra por pregunta.")
  fuera <- nm[!is.finite(v) | v < 0 | v > 100]
  if (length(fuera)) .plan_spec_abort(fn, ": en `anterior` la cifra va de 0 a 100; no lo cumple: ", paste(fuera, collapse = ", "), ".")
  stats::setNames(v, nm)
}

#' Pendiente entre mediciones: una línea por pregunta entre la medición anterior y la actual
#'
#' Exactamente dos mediciones. Con dos bases, la primera que nombra `vars` es la medición anterior y la segunda la
#' actual. Con `anterior`, una sola base (la actual) y las cifras escritas de la medición anterior.
#'
#' @inheritParams p_sintesis_premisas
#' @param orden Orden de las filas por la medición actual: "mayor", "menor" o "declarado".
#' @param anterior Cifras escritas de la medición anterior (decisión G8): lista nombrada pregunta -> cifra de 0 a 100,
#'   o texto "p1: 52; p2: 61". La clave es el identificador de la pregunta en el instrumento.
#' @param etiqueta_anterior,etiqueta_actual Rótulos de las dos mediciones. Sin declarar: el nombre de cada base; con
#'   `anterior`, "Medición anterior" y "Medición actual".
#' @export
p_sintesis_pendiente <- function(vars,
                                 corte,
                                 corte_etiqueta = NULL,
                                 orden = "mayor",
                                 anterior = NULL,
                                 etiqueta_anterior = NULL,
                                 etiqueta_actual = NULL,
                                 titulo = NULL,
                                 overrides = list(),
                                 base = list(),
                                 filtros = list()) {
  fn <- "p_sintesis_pendiente()"
  ant <- .sintesis_anterior_normalizar(anterior, fn)
  el <- .sintesis_elemento("pendiente", fn, vars, corte, corte_etiqueta, titulo, overrides, base, filtros, list(
    orden = .sintesis_opcion(orden, .SINTESIS_ORDENES, "orden", fn),
    anterior = if (is.null(ant)) NULL else as.list(ant),
    etiqueta_anterior = .sintesis_texto(etiqueta_anterior),
    etiqueta_actual = .sintesis_texto(etiqueta_actual)
  ))
  # Una sola base sin `anterior` se arma: la medición anterior puede venir de los datos del informe (G8,
  # graficos_informe_datos.R) y eso se resuelve al dibujar.
  bases <- .sintesis_bases_de_refs(el$vars)
  if (!(is.null(ant) && length(bases) == 1L)) .sintesis_validar_mediciones(bases, con_anterior = !is.null(ant))
  el
}

#' Texto opcional de un solo valor: `NULL` si viene vacío
#' @keywords internal
.sintesis_texto <- function(x) {
  x <- trimws(as.character(x %||% "")[1])
  if (is.na(x) || !nzchar(x)) NULL else x
}

#' La pendiente necesita exactamente dos mediciones: dos bases, o una base con las cifras de la anterior
#' @keywords internal
.sintesis_validar_mediciones <- function(bases, con_anterior) {
  esperadas <- if (con_anterior) 1L else 2L
  if (length(bases) == esperadas) return(invisible(TRUE))
  msg <- if (!con_anterior && length(bases) == 1L) {
    sprintf("La pendiente con una sola base (%s) necesita la medición anterior: escríbela en el gráfico o en los datos del informe.",
            bases[1])
  } else if (con_anterior) {
    sprintf("La pendiente con las cifras escritas de la medición anterior usa una sola base (la actual); llegaron %d: %s.",
            length(bases), paste(bases, collapse = ", "))
  } else {
    sprintf("La pendiente compara exactamente dos mediciones (la primera base es la anterior y la segunda la actual); llegaron %d: %s.",
            length(bases), paste(bases, collapse = ", "))
  }
  stop_api(400, "E_SINTESIS_MEDICIONES", msg, details = list(bases = as.list(bases), esperadas = esperadas))
}

# --- Datos ------------------------------------------------------------------

#' Rótulo de cada pregunta: el del instrumento (o su nombre corto del plan), por identificador
#'
#' El rótulo sale de la primera base que tiene la pregunta. Si otra base la rotula distinto, se devuelve en
#' `attr(, "rotulos_distintos")` para que el espec lo diga.
#' @keywords internal
.sintesis_rotulos <- function(refs, corte, sources) {
  refs <- .panorama_expandir(refs, .radar_mb_codigos(corte), sources)
  rot <- list(); distintos <- character(0)
  for (r in refs) {
    ctx <- .graficos_consolidado_ref_context(r, sources)
    if (!isTRUE(ctx$exists)) next   # `.panorama_datos` ya falla con su causa si la pregunta no existe
    v <- ctx$resolved_variable
    lab <- .resumen_rotulo_corto(r, .regla_preguntas_rotulo(ctx$inst, v))
    if (is.null(rot[[v]])) rot[[v]] <- lab else if (!identical(rot[[v]], lab)) distintos <- c(distintos, v)
  }
  out <- unlist(rot)
  if (length(out)) {
    distinguidos <- stats::setNames(.rotulos_distinguir(unname(out), names(out)), names(out)); cambian <- unique(trimws(out[distinguidos != out]))
    if (length(cambian)) .pulso_aviso(.aviso_en_lamina(paste0("Más de una pregunta se llama ", paste0("\"", cambian, "\"", collapse = ", "),
                                                              ": cada una lleva su código. Un nombre corto distinto para cada una lo reemplaza.")))
    out <- distinguidos
  }
  attr(out, "rotulos_distintos") <- unique(distintos)
  out
}

#' Datos de una síntesis: una fila por (público, pregunta) con su indicador 0 a 100, sus casos y el rótulo
#'
#' @param decimales Los que escribe el gráfico (`.sintesis_decimales`).
#' @keywords internal
.sintesis_datos <- function(el, sources, por_variable = TRUE, decimales = 0L) {
  el$vars <- .refs_con_su_base(el$vars, sources)
  # G12: si el informe declara los públicos por una variable y el gráfico usa una sola base, cada categoría es un público.
  # Con `cruce`, los que se comparan son los grupos de esa pregunta; lo elegido en el gráfico manda sobre lo del informe.
  pv <- if (!isTRUE(por_variable)) NULL else if (!is.null(el$cruce)) .sintesis_grupos(el, sources) else .informe_publicos_por_variable(el$vars, sources)
  datos <- if (is.null(pv)) {
    .panorama_datos(el$vars, el$corte, sources, filtros = el$filtros %||% list(), decimales = decimales, solo_escala = FALSE)
  } else {
    .informe_rotular_publicos(.panorama_datos(pv$refs, el$corte, pv$sources, filtros = el$filtros %||% list(), decimales = decimales, solo_escala = FALSE), pv$rotulos, pv$codigos)
  }
  rot <- .sintesis_rotulos(el$vars, el$corte, sources)
  datos$rotulo <- unname(rot[as.character(datos$item)])
  sin <- is.na(datos$rotulo)
  datos$rotulo[sin] <- as.character(datos$item[sin])
  attr(datos, "rotulos_distintos") <- attr(rot, "rotulos_distintos")
  datos
}

#' Los grupos de la pregunta `cruce` como públicos: todas las preguntas del gráfico tienen que ser de su base
#' @keywords internal
.sintesis_grupos <- function(el, sources) {
  cx <- .graficos_consolidado_ref_context(el$cruce, sources)
  if (!isTRUE(cx$exists)) stop_api(400, "E_INFORME_PUBLICO", sprintf("La pregunta que divide los grupos (%s) no está en las bases del estudio.", .graficos_ref_parts(el$cruce)$name), details = list(variable = el$cruce))
  otras <- setdiff(.sintesis_bases_de_refs(el$vars), cx$source)
  if (length(otras)) {
    stop_api(400, "E_INFORME_PUBLICO", sprintf("Los grupos de %s se comparan dentro de su base. El gráfico trae además preguntas de: %s.", cx$resolved_variable, paste(otras, collapse = ", ")),
             details = list(variable = el$cruce, bases = as.list(otras)))
  }
  .grupos_como_fuentes(el$vars, sources, cx$resolved_variable, cx$source, el$grupos)
}

#' Pregunta que divide los grupos y los grupos elegidos, para el elemento; vacíos si el gráfico compara bases
#' @keywords internal
.sintesis_cruce <- function(cruce, grupos) {
  cruce <- .sintesis_texto(cruce); if (is.null(cruce)) return(list())
  g <- trimws(as.character(unlist(grupos))); g <- unique(g[!is.na(g) & nzchar(g)])
  c(list(cruce = cruce), if (length(g)) list(grupos = g))
}

#' Agrega las filas de la medición anterior escrita (G8) delante de las de la base actual
#'
#' Una clave de `anterior` que no es una pregunta de la base actual falla con la lista: no se descarta en silencio.
#' @keywords internal
.sintesis_con_anterior <- function(datos, anterior, base_actual, etiqueta_anterior, etiqueta_actual) {
  ant <- unlist(anterior)
  claves <- names(ant)
  partes <- lapply(claves, .graficos_ref_parts)
  otra_base <- claves[vapply(partes, function(p) nzchar(p$source) && !identical(p$source, base_actual), TRUE)]
  ids <- vapply(partes, `[[`, "", "name")
  ajenas <- claves[!ids %in% as.character(datos$item)]
  malas <- unique(c(otra_base, ajenas))
  if (length(malas)) {
    stop_api(400, "E_SINTESIS_MEDICIONES",
             sprintf("La medición anterior trae cifras de preguntas que no están en la base actual (%s): %s.", base_actual,
                     paste(malas, collapse = ", ")),
             details = list(claves = as.list(malas), base = base_actual))
  }
  previo <- data.frame(publico = etiqueta_anterior, item = ids, valor = unname(ant), n = NA_real_,
                       rotulo = datos$rotulo[match(ids, as.character(datos$item))], stringsAsFactors = FALSE)
  actual <- datos; actual$publico <- etiqueta_actual
  out <- rbind(previo, as.data.frame(actual, stringsAsFactors = FALSE)[, names(previo)])
  out$publico <- factor(out$publico, levels = c(etiqueta_anterior, etiqueta_actual))
  attr(out, "rotulos_distintos") <- attr(datos, "rotulos_distintos")
  out
}

# --- Render -----------------------------------------------------------------

#' Fuentes del estudio expuestas por el motor del plan
#' @keywords internal
.sintesis_fuentes <- function(forma) {
  data_sources <- dynGet("data_sources", ifnotfound = NULL)
  inst_sources <- dynGet("instrument_sources", ifnotfound = NULL)
  if (!length(data_sources) || !length(inst_sources)) {
    stop("Síntesis (", forma, "): el render no expone las fuentes del estudio.", call. = FALSE)
  }
  list(data_sources = data_sources, inst_sources = inst_sources)
}

#' Decimales que escribe la síntesis: los del gráfico o los de su preset
#' @keywords internal
.sintesis_decimales <- function(el, preset_args, forma) {
  preset <- if (length(preset_args)) preset_args else .ola4_preset(paste0("sintesis_", forma))
  (el$overrides %||% list())$valores_decimales %||% (preset %||% list())$valores_decimales %||% 0L
}

#' Llama al graficador de la forma con los datos, el preset y los overrides del elemento
#' @keywords internal
.sintesis_dibujar <- function(fun, nombre, el, datos, preset_args, extra = list()) {
  base_preset <- if (length(preset_args)) preset_args else .ola4_preset(paste0("sintesis_", sub("^graficar_sintesis_", "", nombre)))
  if (isTRUE(attr(datos, "de_grupos")) && "opciones" %in% names(extra)) extra$opciones$.grupos <- TRUE   # "grupo" y no "público" en los textos
  args <- utils::modifyList(
    c(list(data = datos, indicador = .corte_indicador(el, dynGet("instrument_sources", ifnotfound = list())),
           orden = el$orden %||% "mayor", titulo = el$title_slide %||% NULL), extra),
    utils::modifyList(as.list(base_preset %||% list()), as.list(el$overrides %||% list()))
  )
  args <- .keep_formals(fun, args, contexto = nombre)
  p <- do.call(fun, args)
  espec <- attr(p, "pulso_espec")
  espec$rotulos_distintos <- attr(datos, "rotulos_distintos") %||% character(0)
  attr(p, "pulso_espec") <- espec
  p
}

#' @keywords internal
.render_sintesis_premisas <- function(el, preset_args = list()) {
  datos <- .sintesis_datos(el, .sintesis_fuentes("premisas"), decimales = .sintesis_decimales(el, preset_args, "premisas"))
  .sintesis_dibujar(graficar_sintesis_premisas, "graficar_sintesis_premisas", el, datos, preset_args,
                    list(orden_por = el$orden_por %||% "primero", opciones = el$opciones %||% list(), claves = attr(datos, "claves_publico")))
}

#' @keywords internal
.render_sintesis_calor <- function(el, preset_args = list()) {
  datos <- .sintesis_datos(el, .sintesis_fuentes("calor"), decimales = .sintesis_decimales(el, preset_args, "calor"))
  .sintesis_dibujar(graficar_sintesis_calor, "graficar_sintesis_calor", el, datos, preset_args,
                    list(opciones = el$opciones %||% list(), claves = attr(datos, "claves_publico")))
}

#' @keywords internal
.render_sintesis_puntos <- function(el, preset_args = list()) {
  datos <- .sintesis_datos(el, .sintesis_fuentes("puntos"), decimales = .sintesis_decimales(el, preset_args, "puntos"))
  .sintesis_dibujar(graficar_sintesis_puntos, "graficar_sintesis_puntos", el, datos, preset_args)
}

#' @keywords internal
.render_sintesis_pendiente <- function(el, preset_args = list()) {
  sources <- .sintesis_fuentes("pendiente")
  con_anterior <- length(el$anterior %||% list()) > 0L
  el$vars <- .refs_con_su_base(el$vars, sources)
  bases <- .sintesis_bases_de_refs(el$vars)
  datos <- NULL
  informe <- .informe_vigente()
  if (!con_anterior && length(bases) == 1L && (!is.null(informe$medicion_anterior) || length(informe$mediciones$anteriores))) {
    # G8: las cifras de la medición anterior del informe, para las preguntas de este gráfico. Las escritas antes del ADR 0171
    # siguen valiendo; si no hay, van las de la última medición anterior de esa base (graficos_mediciones.R).
    dec <- .sintesis_decimales(el, preset_args, "pendiente")
    datos <- .sintesis_datos(el, sources, por_variable = FALSE, decimales = dec)
    ant <- if (!is.null(informe$medicion_anterior)) .informe_anterior_para(datos$item) else
      .med_ultima_de(as.character(datos$item), bases[1], el$corte, sources, informe, dec)
    if (is.null(ant)) .sintesis_validar_mediciones(bases, FALSE)
    el$anterior <- ant$cifras
    el$etiqueta_anterior <- el$etiqueta_anterior %||% ant$rotulo
    con_anterior <- TRUE
  }
  .sintesis_validar_mediciones(bases, con_anterior)
  datos <- datos %||% .sintesis_datos(el, sources, por_variable = FALSE, decimales = .sintesis_decimales(el, preset_args, "pendiente"))
  if (con_anterior) {
    datos <- .sintesis_con_anterior(datos, el$anterior, bases[1],
                                    el$etiqueta_anterior %||% "Medición anterior", el$etiqueta_actual %||% "Medición actual")
  } else {
    niveles <- levels(datos$publico)
    if (length(niveles) != 2L) {
      stop_api(400, "E_SINTESIS_MEDICIONES",
               sprintf("La pendiente necesita cifras en las dos mediciones; tienen respuestas %d: %s.", length(niveles),
                       paste(niveles, collapse = ", ")))
    }
    nuevos <- c(el$etiqueta_anterior %||% niveles[1], el$etiqueta_actual %||% niveles[2])
    rd <- attr(datos, "rotulos_distintos")
    datos$publico <- factor(nuevos[match(as.character(datos$publico), niveles)], levels = nuevos)
    attr(datos, "rotulos_distintos") <- rd
  }
  .sintesis_dibujar(graficar_sintesis_pendiente, "graficar_sintesis_pendiente", el, datos, preset_args)
}
