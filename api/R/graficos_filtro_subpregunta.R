# Pregunta filtro y subpregunta (recetario p192–p194; inventario de configuraciones, ítem 20).
#
# Una pregunta filtro, las respuestas que habilitan la subpregunta y la subpregunta con su propia base: sólo quienes
# dieron una de esas respuestas. La lámina nativa dibuja los dos gráficos y una llave que sale de lo que habilita y
# llega al título de la subpregunta (recetario_m4.R, «desglose conectado»):
#   - p192: filtro dicotómico arriba y la subpregunta abajo (`disposicion = "abajo"`);
#   - p193: filtro dicotómico en columna y la subpregunta al costado (`disposicion = "costado"`);
#   - p194: filtro de varias respuestas en barras, la llave abraza las que habilitan y la subpregunta va al costado.
# Los dos gráficos salen de los renders de siempre (barras agrupadas y apiladas), así que cifras, redondeo, casos y
# colores son los mismos que en cualquier lámina; aquí sólo se decide qué base lleva la subpregunta y cómo se unen.

#' Pregunta filtro y subpregunta
#'
#' @param var La pregunta filtro: la que habilita la subpregunta (respuesta única).
#' @param habilita Rótulos de las respuestas del filtro que habilitan la subpregunta.
#' @param subpregunta Pregunta que respondieron sólo quienes dieron una de esas respuestas.
#' @param grafico_sub `barras` (una barra por respuesta) o `escala` (barra al 100 % con su leyenda).
#' @param disposicion `costado` (p193–p194) o `abajo` (p192, sólo con un filtro dicotómico).
#' @param grafico_filtro `auto` (barra partida o barras, según el filtro), `torta` o `dona` (F1: con conector).
#' @param titulo,overrides,base,filtros Como en los demás gráficos.
#' @param frase Quiénes forman la base del dependiente, dicho por el analista («que trabajan»): la lámina escribe «Sólo los
#'   139 que trabajan». Sin ella, «que respondieron «Sí»».
#' @param rotulo Rótulo corto a la izquierda de la barra del dependiente cuando es una escala de una fila («Participaron», p192).
#' @param dependiente2,habilita2 Un segundo dependiente y las respuestas que lo habilitan (sólo con `dependiente`).
#' @return Objeto `"ppt_element"`.
#' @family reporte
#' @export
p_filtro_subpregunta <- function(var = NULL, habilita, subpregunta = NULL, grafico_sub = c("barras", "escala"),
                                 disposicion = c("costado", "abajo"), titulo = NULL, overrides = list(), base = list(),
                                 filtros = list(), grafico_filtro = c("auto", "torta", "dona"),
                                 independiente = NULL, dependiente = NULL, frase = NULL, rotulo = NULL,
                                 dependiente2 = NULL, habilita2 = NULL) {
  grafico_sub <- match.arg(grafico_sub)
  disposicion <- match.arg(disposicion)
  grafico_filtro <- match.arg(grafico_filtro)
  # Dependencia entre los dos gráficos de una lámina (graficos_dependencia.R): llegan los dos gráficos tal cual.
  if (!is.null(independiente) || !is.null(dependiente)) {
    independiente <- .dependencia_elemento(independiente); dependiente <- .dependencia_elemento(dependiente)
    if (!is.null(dependiente2)) dependiente2 <- .dependencia_elemento(dependiente2)
    var <- as.character(independiente$var %||% "")[1]
    if (is.na(var) || !nzchar(var)) .plan_spec_abort("El gráfico del que depende el otro necesita una sola pregunta.")
    subpregunta <- as.character(dependiente$var %||% unlist(dependiente$vars)[1] %||% "")[1]
    # La base de la lámina es la del filtro: sin sus filtros, el pie decía 172 estudiantes con barras de 118.
    if (!length(filtros)) filtros <- independiente$filtros %||% list()
  }
  for (nm in c("var", "subpregunta")) {
    v <- get(nm)
    if (!is.character(v) || length(v) != 1L || !nzchar(trimws(v))) .plan_spec_abort("`", nm, "` debe ser character(1) no vacío.")
  }
  habilita <- trimws(as.character(unlist(habilita %||% character(0))))
  habilita <- unique(habilita[!is.na(habilita) & nzchar(habilita)])
  if (!length(habilita)) .plan_spec_abort("`habilita` debe nombrar al menos una respuesta del filtro.")
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  el <- list(
    .element_type = "filtro_subpregunta",
    var = trimws(var), filtro = trimws(var), habilita = habilita, subpregunta = trimws(subpregunta),
    grafico_sub = grafico_sub, disposicion = disposicion, grafico_filtro = grafico_filtro,
    title_slide = .ppt_norm_text1(titulo, blank = NULL),
    overrides = overrides, base = base, filtros = .ppt_norm_filters(filtros),
    independiente = independiente, dependiente = dependiente, frase = .ppt_norm_text1(frase, blank = NULL),
    # Un segundo dependiente con sus propias respuestas que lo habilitan (filtro con dos mapas, lamina_filtro_mapa.R).
    dependiente2 = dependiente2,
    habilita2 = if (!is.null(dependiente2)) unique(trimws(as.character(unlist(habilita2 %||% character(0))))),
    rotulo = .ppt_norm_text1(rotulo, blank = NULL)
  )
  class(el) <- c("ppt_element", "list")
  el
}

#' ¿El dependiente es de otra base que el filtro? (`datos_crianza$A9_1` frente a `A9`): entonces no se le filtra por él
#' @keywords internal
.fsub_dependiente_de_otra_base <- function(var_dep, var_filtro) {
  src_d <- .graficos_ref_parts(var_dep)$source; src_f <- .graficos_ref_parts(var_filtro)$source
  nzchar(src_d) && !identical(src_d, src_f)
}

#' Los códigos de las respuestas del filtro que habilitan, desde sus rótulos (el filtro de datos compara códigos)
#' @keywords internal
.fsub_codigos <- function(niveles, habilita) {
  norm <- function(x) tolower(trimws(as.character(x)))
  cod <- niveles$code[norm(niveles$label) %in% norm(habilita) | norm(niveles$code) %in% norm(habilita)]
  unique(cod[!is.na(cod) & nzchar(cod)])
}

#' El elemento de barras de una escala de una sola barra, con la misma base: quedan fuera las respuestas que la escala no dibujó
#'
#' Una exclusión puede venir del gráfico, de sus ajustes o del estilo del informe; en vez de seguir las tres rutas se lee lo que
#' la escala ya resolvió. Los códigos que no están en la lista del formulario ("99") se toman de lo declarado en el gráfico.
#' @param el_f Elemento de la escala. @param espec Su especificación. @param niveles Respuestas de la pregunta (`code`, `label`).
#' @keywords internal
.fsub_escala_a_barras <- function(el_f, var, espec, niveles) {
  ov <- el_f$overrides %||% list()
  dibujadas <- .otros_squish(espec$categorias$rotulo); etiquetas <- .otros_squish(niveles$label)
  ausentes <- if (all(dibujadas %in% etiquetas)) niveles$code[!etiquetas %in% dibujadas]   # con rótulos cambiados no se puede saber
  fuera <- unique(c(as.character(ausentes), as.character(unlist(c(el_f$excluir_opciones, ov$excluir_opciones)))))
  p_barras_agrupadas(var = var, filtros = el_f$filtros %||% list(), base = el_f$base %||% list(), excluir_opciones = if (length(fuera)) fuera,
                     overrides = ov[intersect(names(ov), c("decimales", "excluir_codigos_especiales"))])
}

#' Las respuestas del filtro, con su código: las de su lista o, en la columna de una opción (`pA.3`), sus etiquetas No y Sí
#' @keywords internal
.fsub_niveles <- function(ctx, lista) {
  niveles <- .reporte_plan_choice_levels_for_list(lista, ctx$choices)
  if (NROW(niveles)) return(niveles)
  x <- ctx$data[[ctx$var]]; et <- attr(x, "labels", exact = TRUE)
  if (is.null(names(et))) return(niveles)
  # reporte_data.R guarda c(`0` = "No", `1` = "Sí"); haven, c(No = 0, Sí = 1).
  por_codigo <- all(unique(as.character(x[!is.na(x)])) %in% names(et))
  data.frame(code = as.character(if (por_codigo) names(et) else unname(et)),
             label = as.character(if (por_codigo) unname(et) else names(et)), stringsAsFactors = FALSE)
}

#' F4: cuántos respondieron la subpregunta sin haber dado una respuesta que la habilita (el salto del formulario no cuadra)
#' @param data La base donde viven el filtro y la subpregunta.
#' @param var_filtro La columna del filtro. @param codigos Los códigos que habilitan. @param vars_sub Las columnas del dependiente.
#' @param especiales Códigos especiales del estudio (los de Analítica): como el 90 ("No aplica"), no son una
#'   respuesta a la subpregunta y no cuentan.
#' @return El número de personas (0 si alguna columna no está en la base).
#' @keywords internal
.fsub_fuera_del_salto <- function(data, var_filtro, codigos, vars_sub, especiales = character(0)) {
  if (!is.data.frame(data) || !length(vars_sub) || !all(vars_sub %in% names(data))) return(0L)
  multiple <- .filter_marcas_multiple(data, var_filtro, codigos)
  if (is.null(multiple) && !(var_filtro %in% names(data))) return(0L)
  no_cuenta <- unique(c("90", trimws(as.character(unlist(especiales)))))
  lleno <- function(x) {
    x <- trimws(as.character(x))
    !is.na(x) & nzchar(x) & !(x %in% no_cuenta)
  }
  respondio <- Reduce(`|`, lapply(vars_sub, function(v) lleno(data[[v]])))
  if (!is.null(multiple)) return(sum(respondio & !multiple$marco))
  f <- trimws(as.character(data[[var_filtro]]))
  habilita <- vapply(strsplit(ifelse(is.na(f), "", f), "\\s+"), function(t) any(t %in% codigos), TRUE)
  sum(respondio & !habilita)
}

#' Las columnas de las preguntas de un gráfico del plan (su `var` o su batería `vars`)
#' @keywords internal
.fsub_columnas <- function(g, resolver) {
  refs <- as.character(unlist(c(g$var, g$vars)))
  refs <- refs[!is.na(refs) & nzchar(refs)]
  unique(unlist(lapply(refs, function(r) tryCatch(resolver(r, arg_name = "var")$var, error = function(e) NULL))))
}

#' El enunciado de una pregunta en su instrumento (columna en español si la hay)
#'
#' La columna de una opción (`pA.3`) no está en el instrumento: lleva el enunciado de su pregunta y el texto de la opción.
#' @keywords internal
.fsub_enunciado <- function(ctx) {
  opcion <- attr(ctx$data[[ctx$var]], "label", exact = TRUE); madre <- sub("[./][^./]+$", "", ctx$var)
  if (!(ctx$var %in% ctx$survey$name) && madre %in% ctx$survey$name && length(opcion) == 1L && nzchar(trimws(opcion))) {
    ctx$var <- madre
    return(paste(.fsub_enunciado(ctx), trimws(opcion)))
  }
  surv <- ctx$survey
  col <- .detect_label_es_col(surv)
  if (is.na(col)) col <- grep("^label", names(surv), value = TRUE)[1]
  i <- which(!is.na(surv$name) & surv$name == ctx$var)[1]
  out <- if (!is.na(col) && !is.na(i)) as.character(surv[[col]][i]) else NA_character_
  if (is.na(out) || !nzchar(trimws(out))) ctx$var else trimws(out)
}

#' Render: el filtro con sus datos, la subpregunta con los que habilitan, y la espec que une las dos
#' @keywords internal
#' Las dos piezas del filtro y su subpregunta: el gráfico del filtro y el dependiente con la base de quienes lo habilitan
#'
#' La comparten la lámina (que las une en una figura) y el Word (que las pone como dos figuras, reporte_word_filtro_sub.R).
#' @return `list(el_f, el_s, ctx_f, ctx_s, niveles, codigos, gf, ov, resolver)`
#' @keywords internal
.fsub_elementos <- function(el) {
  resolver <- dynGet(".resolve_ref", ifnotfound = NULL)
  lista_de <- dynGet(".list_name_from_ctx", ifnotfound = NULL)
  if (!is.function(resolver) || !is.function(lista_de)) {
    stop("El render no expone el motor de láminas.", call. = FALSE)
  }
  ctx_f <- resolver(el$filtro, arg_name = "filtro")
  ctx_s <- resolver(el$subpregunta, arg_name = "subpregunta")
  niveles <- .fsub_niveles(ctx_f, lista_de(ctx_f))
  codigos <- .fsub_codigos(niveles, el$habilita)
  if (!length(codigos)) {
    stop(sprintf("Filtro y subpregunta: «%s» no tiene las respuestas %s.", el$filtro,
                 paste0("«", el$habilita, "»", collapse = ", ")), call. = FALSE)
  }
  ov <- el$overrides %||% list()
  # F1 (checklist-poblacion-y-filtro): el filtro también como torta o dona; la lámina lo une a la subpregunta con un conector.
  gf <- el$grafico_filtro %||% "auto"
  el_f <- if (!is.null(el$independiente)) el$independiente
          else if (identical(gf, "torta")) p_pie(var = el$filtro, filtros = el$filtros, overrides = ov)
          else if (identical(gf, "dona")) p_donut(var = el$filtro, filtros = el$filtros, overrides = ov)
          else p_barras_agrupadas(var = el$filtro, filtros = el$filtros, overrides = ov)
  presets <- dynGet("presets", ifnotfound = NULL)
  el_f <- .fsub_tope(.fsub_orden(el_f, ctx_f, presets), presets, niveles$label, .fsub_enunciado(ctx_f))
  # La respuesta que habilita conserva su barra aunque el gráfico agrupe las menos frecuentes en "Otros": de ella sale la llave.
  if (identical(el_f$.element_type, "barras_agrupadas")) {
    el_f$overrides <- utils::modifyList(el_f$overrides %||% list(), list(opciones_visibles = unique(c(el$habilita, el$habilita2, niveles$label[niveles$code %in% codigos]))))
  }
  # Un filtro propio del dependiente manda sobre el de la lámina.
  filtros_sub <- el$filtros[setdiff(names(el$filtros), names(el$dependiente$filtros))] %||% list()
  filtros_sub[[ctx_f$var]] <- codigos
  # La escala hereda del preset la columna Top Two Box; esta lámina no tiene dónde declarar sus respuestas, así que sin
  # ellas va apagada (si no, el motor la omite y avisa «elígelas en la pestaña Gráfico», un aviso sin salida).
  ov_s <- ov
  if (identical(el$grafico_sub, "escala") && !length(ov$top2box_labels)) ov_s$barra_extra <- FALSE
  # Un dependiente de OTRA base (lugar de nacimiento de madres y padres: la repetición `datos_crianza`) no se filtra por la
  # pregunta del filtro, que no está en sus filas: su base es la de sus propias filas (y sus `filtros`).
  otra_base <- function(d) .fsub_dependiente_de_otra_base(as.character(unlist(d$var %||% d$vars))[1] %||% "", el$filtro)
  el_s <- if (!is.null(el$dependiente)) {
    # La dependencia entre dos gráficos: el dependiente es el gráfico que puso el analista, con la base de quienes lo habilitan.
    d <- el$dependiente; if (!otra_base(d)) d$filtros <- utils::modifyList(d$filtros %||% list(), filtros_sub); d
  } else if (identical(el$grafico_sub, "escala")) p_barras_apiladas(var = el$subpregunta, filtros = filtros_sub, overrides = ov_s)
  else p_barras_agrupadas(var = el$subpregunta, filtros = filtros_sub, overrides = ov)
  el_s2 <- NULL; codigos2 <- NULL
  if (!is.null(el$dependiente2)) {
    codigos2 <- .fsub_codigos(niveles, el$habilita2)
    if (!length(codigos2)) stop(sprintf("Filtro y subpregunta: «%s» no tiene las respuestas %s.", el$filtro,
                                        paste0("«", el$habilita2, "»", collapse = ", ")), call. = FALSE)
    f2 <- el$filtros[setdiff(names(el$filtros), names(el$dependiente2$filtros))] %||% list(); f2[[ctx_f$var]] <- codigos2
    el_s2 <- el$dependiente2; if (!otra_base(el_s2)) el_s2$filtros <- utils::modifyList(el_s2$filtros %||% list(), f2)
  }
  el_s <- .fsub_orden(el_s, ctx_s, presets)
  list(el_f = el_f, el_s = el_s, el_s2 = el_s2, ctx_f = ctx_f, ctx_s = ctx_s, niveles = niveles, codigos = codigos, codigos2 = codigos2,
       gf = gf, ov = ov, resolver = resolver)
}

#' Las barras de la lámina, en el orden de las demás del informe (`.goc_traducir`)
#'
#' El plan ordena los gráficos que van solos en su lugar; los dos de esta lámina se arman aquí y salían en el orden del
#' formulario (DCI, lámina 18, 2026-12-30: antes los ordenaba, de paso, la agrupación en "Otros").
#' @param ctx La pregunta resuelta. @param presets Los ajustes del informe.
#' @keywords internal
.fsub_orden <- function(el, ctx, presets = NULL) {
  if (!(el$.element_type %||% "") %in% c("barras_agrupadas", "barras_categoricas")) return(el)
  tryCatch(.goc_traducir(el, list(inst = ctx$instrumento, var = ctx$var), presets), error = function(e) el)
}

#' El filtro va en media lámina: sin un máximo escrito en el gráfico, muestra las respuestas que caben ahí
#'
#' Son 16, o menos (hasta 12) si los rótulos largos no entran en sus filas.
#' @param rotulos Las respuestas de la pregunta. @param enunciado El que va encima: sus líneas le quitan alto a las filas.
#' @keywords internal
.fsub_tope <- function(el, presets = NULL, rotulos = character(0), enunciado = "") {
  if (!identical(el$.element_type, "barras_agrupadas") || !is.null((el$overrides %||% list())$max_categorias)) return(el)
  informe <- suppressWarnings(as.numeric(((presets %||% list())$barras_agrupadas %||% list())$args$max_categorias)[1])
  largos <- rotulos[order(-nchar(rotulos))]; alto <- .lam_filtro_sub_alto(list(pregunta_filtro = enunciado))
  caben <- .LAM_FILTRO_SUB_TOPE
  while (caben > 12L && is.null(.lam_filtro_sub_filas(list(rotulos = utils::head(largos, caben)), .lam_filtro_sub_col(), alto))) caben <- caben - 1L
  el$overrides <- utils::modifyList(el$overrides %||% list(), list(max_categorias = min(informe, caben, na.rm = TRUE)))
  el
}

.render_filtro_subpregunta <- function(el, preset_args = list()) {
  rend <- dynGet(".render_element", ifnotfound = NULL)
  if (!is.function(rend)) stop("El render no expone el motor de láminas.", call. = FALSE)
  pz <- .fsub_elementos(el)
  ctx_f <- pz$ctx_f; ctx_s <- pz$ctx_s; niveles <- pz$niveles; codigos <- pz$codigos; gf <- pz$gf; ov <- pz$ov
  resolver <- pz$resolver; el_s <- pz$el_s
  p_f <- rend(pz$el_f)
  p_s <- rend(el_s)
  # F4: si hay quien respondió el dependiente sin haberlo habilitado, el salto del formulario no cuadra con los datos; esas
  # respuestas quedan fuera de la lámina y se dice cuántas.
  vars_s <- if (!is.null(el$dependiente)) .fsub_columnas(el$dependiente, resolver) else ctx_s$var
  fuera <- .fsub_fuera_del_salto(ctx_f$data, ctx_f$var, codigos, vars_s)
  if (fuera > 0L) {
    .pulso_aviso(.aviso_en_lamina(sprintf(
      "%d %s el gráfico dependiente sin haber elegido %s en «%s»: el salto del formulario no cuadra con los datos y %s fuera de la lámina.",
      fuera, if (fuera == 1L) "persona respondió" else "personas respondieron",
      paste0("«", niveles$label[niveles$code %in% codigos], "»", collapse = ", "), .fsub_enunciado(ctx_f),
      if (fuera == 1L) "esa respuesta queda" else "esas respuestas quedan")))
  }
  espec_f <- attr(p_f, "pulso_espec"); espec_s <- attr(p_s, "pulso_espec")
  # F1: la torta o dona del filtro va sólo con dos respuestas (Gonzalo, 2026-10-14); con más, barras con su llave y se avisa.
  if (is.null(el$independiente) && gf %in% c("torta", "dona") && !is.null(espec_f) && length(espec_f$rotulos) != 2L) {
    .pulso_aviso(.aviso_en_lamina(sprintf("«%s» tiene %d respuestas: la torta o dona del filtro va sólo con dos; se dibuja en barras con su llave.",
                                          .fsub_enunciado(ctx_f), length(espec_f$rotulos))))
    p_f <- rend(p_barras_agrupadas(var = el$filtro, filtros = el$filtros, overrides = ov)); espec_f <- attr(p_f, "pulso_espec")
  }
  # Una escala de una sola barra como filtro: sus respuestas van en barras, una por respuesta, para que la llave salga de las
  # que habilitan. En la barra apilada no hay de dónde sacarla y salía de media altura del gráfico (2026-12-29).
  if (identical(espec_f$tipo, "escala") && NROW(espec_f$filas) == 1L) {
    .pulso_aviso(.aviso_en_lamina(sprintf("\"%s\" se dibuja con una barra por respuesta: así la llave sale de las que habilitan la subpregunta.", .fsub_enunciado(ctx_f))))
    p_f <- rend(.fsub_escala_a_barras(pz$el_f, el$filtro, espec_f, niveles)); espec_f <- attr(p_f, "pulso_espec")
  }
  # Ruta anterior (si la lámina nativa no cabe o falta una espec): los dos gráficos lado a lado o uno sobre otro.
  p <- cowplot::plot_grid(p_f, p_s, nrow = if (identical(el$disposicion, "abajo")) 2L else 1L)
  # Los títulos de cada lado: el del gráfico si el analista lo escribió; si no, el enunciado de su pregunta.
  titulo_de <- function(e, ctx) {
    t <- as.character((e$overrides %||% list())$titulo %||% e$title_slide %||% "")[1]
    if (!is.na(t) && nzchar(trimws(t))) return(trimws(t))
    # F2: una batería de varias preguntas no se titula con la primera; sin título propio va sólo su base.
    if (length(unlist(e$vars %||% list())) > 1L) return("")
    .fsub_enunciado(ctx)
  }
  # Con un lado sin pieza nativa (una nube, un radar…), la lámina igual se compone: ese lado lleva su gráfico (respaldo).
  if (is.null(espec_f) || is.null(espec_s)) {
    habilitadas <- niveles$label[niveles$code %in% codigos]
    attr(p, "pulso_espec") <- list(version = "filtro_sub/1", tipo = "filtro_sub", filtro = espec_f, sub = espec_s,
                                   habilita = habilitadas, disposicion = el$disposicion, frase = el$frase, rotulo = el$rotulo, mostrar_respuestas = isTRUE(ov$mostrar_respuestas),
                                   pregunta_filtro = titulo_de(el$independiente %||% list(), ctx_f), pregunta_sub = titulo_de(el$dependiente %||% list(), ctx_s),
                                   n_filtro = NA_real_, n_sub = NA_real_, plot_filtro = p_f, plot_sub = p_s)
    return(p)
  }
  if (!is.null(espec_f) && !is.null(espec_s)) {
    habilitadas <- niveles$label[niveles$code %in% codigos]
    attr(p, "pulso_espec") <- list(
      version = "filtro_sub/1", tipo = "filtro_sub", filtro = espec_f, sub = espec_s,
      habilita = if (any(espec_f$rotulos %in% habilitadas)) intersect(espec_f$rotulos, habilitadas) else habilitadas,
      disposicion = el$disposicion, frase = el$frase, rotulo = el$rotulo, mostrar_respuestas = isTRUE(ov$mostrar_respuestas),
      pregunta_filtro = titulo_de(el$independiente %||% list(), ctx_f), pregunta_sub = titulo_de(el$dependiente %||% list(), ctx_s),
      plot_filtro = p_f, plot_sub = p_s,
      n_filtro = if (identical(espec_f$tipo, "pie")) espec_f$total_n_casos %||% espec_f$total_n else .espec_n_base(espec_f),
      # F2: en una batería la base es la de quienes la respondieron (la fila con más casos; cada pregunta trae los suyos).
      n_sub = if (identical(espec_s$tipo, "escala") && NROW(espec_s$filas) > 1L) suppressWarnings(max(.espec_casos(espec_s$filas), na.rm = TRUE))
              else if (.lam_filtro_sub_es_mapa(espec_s)) as.numeric(espec_s$base)   # el mapa dependiente: todos sus encuestados
              else .espec_n_base(espec_s)
    )
    # El segundo dependiente (filtro con dos mapas): su espec y su pregunta.
    if (!is.null(pz$el_s2)) {
      p_s2 <- rend(pz$el_s2); espec_s2 <- attr(p_s2, "pulso_espec")
      e <- attr(p, "pulso_espec"); e$sub2 <- espec_s2; e$plot_sub2 <- p_s2
      ctx2 <- tryCatch(pz$resolver(as.character(unlist(el$dependiente2$var))[1], arg_name = "subpregunta"), error = function(e) ctx_s)
      e$pregunta_sub2 <- titulo_de(el$dependiente2, ctx2)
      attr(p, "pulso_espec") <- e
    }
  }
  p
}
