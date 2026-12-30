# =============================================================================
# lamina_lista_publicos.R: dos gráficos de barras con las mismas respuestas, en una sola lista
# =============================================================================
#
# Aprobado por Gonzalo el 2026-12-29: dos gráficos lado a lado repetían las respuestas, cada uno en su orden, y la barra
# quedaba en un cuarto de lámina. Con las mismas respuestas van en una lista: los rótulos una vez, y a la derecha una columna
# por público con su franja de color, su nombre y sus casos (`.lam_bs_paneles_dibujar`, lamina_barras_series_paneles.R).
#
# Procede en la lámina de dos gráficos cuando los dos son barras de una serie sobre la misma lista de respuestas del
# formulario (o la misma pregunta con listas casi iguales, `.lam_lista_misma_pregunta`) y sus encabezados son distintos. El analista la apaga en la lámina ("Una sola lista de respuestas"). El orden es
# el del gráfico de la izquierda; las respuestas que solo tiene el otro van después.
#
# En las barras agrupadas por una variable la misma disposición se pide en el gráfico (`series_en = "columnas"`).

#' Diferencia (en puntos) desde la que una respuesta se marca, si el analista lo pide: la de la regla del estudio
#' (`umbral_puntos`, graficos_significancia_regla.R). Una regla sin mínimo de puntos usa el de fábrica, 10.
#' @keywords internal
.lam_diferencia_umbral <- function() {
  u <- suppressWarnings(as.numeric((.sig_informe_vigente() %||% list())$regla$umbral_puntos)[1])
  if (length(u) && is.finite(u) && u > 0) u else .sig_regla_fabrica()$umbral_puntos
}

#' La pregunta de un gráfico en su formulario, o `NULL`
#' @keywords internal
.lam_lista_ctx <- function(var, env) {
  if (!is.character(var) || length(var) != 1L || is.na(var)) return(NULL)
  fuente <- function(...) { for (nm in c(...)) { v <- get0(nm, envir = env, inherits = TRUE); if (is.list(v) && length(v)) return(v) }; NULL }
  inst <- fuente("inst_sources", "instrument_sources"); datos <- fuente("data_sources")
  ref <- .graficos_ref_parts(var); if (!nzchar(ref$source) && length(inst) == 1L) var <- paste0(names(inst)[1], "$", ref$name)
  ctx <- tryCatch(.graficos_consolidado_ref_context(var, list(data_sources = datos, inst_sources = inst)), error = function(e) NULL)
  if (is.null(ctx) || is.na(ctx$row_idx)) NULL else ctx
}

#' La lista de respuestas de la pregunta de un gráfico, según el formulario
#' @return Clave de la lista o `NA`.
#' @keywords internal
.lam_lista_de_pregunta <- function(var, env) {
  ctx <- .lam_lista_ctx(var, env); if (is.null(ctx)) return(NA_character_)
  esc <- tryCatch(.graficos_consolidado_scale_spec(ctx), error = function(e) NULL)
  firma <- as.character(esc$signature %||% "")[1]   # códigos y rótulos: dos bases con la misma lista coinciden
  if (is.na(firma) || !nzchar(firma)) NA_character_ else firma
}

#' Las opciones que cada formulario ofrece en la pregunta de su gráfico (rótulos normalizados)
#' @keywords internal
.lam_lista_ofrecidas <- function(els, env) lapply(els, function(e) {
  ctx <- .lam_lista_ctx(e$var, env); inst <- ctx$inst %||% list()
  if (is.null(ctx)) character(0) else .reporte_plan_norm_option_alias(.reporte_plan_choice_levels_for_list(.graficos_list_name_for_row(ctx$survey, ctx$row_idx), inst$choices %||% inst$choices_raw)$label)
})

#' ¿Es la misma pregunta con listas casi iguales? El mismo nombre en dos bases y al menos tres cuartos de sus opciones en común
#'
#' Dos cuestionarios de un estudio suelen diferir en una o dos opciones propias de cada público (DCI, 2026-12-29: 11 de 13
#' iguales) y salían en dos gráficos, cada uno en su orden. La opción que un formulario no ofreció se dice en su celda.
#' @keywords internal
.lam_lista_misma_pregunta <- function(els, ofrecidas) {
  nombre <- vapply(els, function(e) .graficos_ref_parts(e$var)$name, "")
  comunes <- length(intersect(ofrecidas[[1]], ofrecidas[[2]]))
  identical(nombre[1], nombre[2]) && comunes >= 3L && comunes / max(lengths(ofrecidas)) >= 0.75
}

#' El nombre de cada gráfico cuando los dos muestran la misma pregunta de una base y solo cambia la respuesta de un filtro
#' @return Los rótulos de esas dos respuestas, o `NULL`.
#' @keywords internal
.lam_lista_nombres_de_filtro <- function(els, env) {
  f <- lapply(els, function(e) lapply(e$filtros %||% list(), function(v) as.character(unlist(v))))
  if (!identical(els[[1]]$var, els[[2]]$var) || !length(f[[1]]) || !setequal(names(f[[1]]), names(f[[2]]))) return(NULL)
  cambia <- Filter(function(k) !setequal(f[[1]][[k]], f[[2]][[k]]), names(f[[1]]))
  if (length(cambia) != 1L || length(f[[1]][[cambia]]) != 1L || length(f[[2]][[cambia]]) != 1L) return(NULL)
  fuente <- .graficos_ref_parts(els[[1]]$var)$source
  ctx <- .lam_lista_ctx(if (nzchar(fuente) && !grepl("$", cambia, fixed = TRUE)) paste0(fuente, "$", cambia) else cambia, env); if (is.null(ctx)) return(NULL)
  op <- .reporte_plan_choice_levels_for_list(.graficos_list_name_for_row(ctx$survey, ctx$row_idx), (ctx$inst %||% list())$choices %||% (ctx$inst %||% list())$choices_raw)
  r <- as.character(op$label)[match(c(f[[1]][[cambia]], f[[2]][[cambia]]), as.character(op$code))]
  if (!anyNA(r) && all(nzchar(trimws(r)))) trimws(r)
}

#' Color de cada columna: el del público por su nombre o, si no lo tiene, los dos primeros de la paleta de públicos
#' @keywords internal
.lam_lista_colores <- function(nombres) {
  conocidos <- .contraste_clave(unlist(.std_valor("ppt", "paletas", "actores", "rotulos")))
  if (all(.contraste_clave(nombres) %in% conocidos)) .contraste_colores(nombres) else .std_paleta("actores")[1:2]
}

#' Las dos especificaciones de una serie, juntas en una lista
#' @param especs Dos categóricas. @param nombres Encabezado de cada columna. @param colores Uno por columna.
#' @param ocultas Por gráfico, las respuestas que el analista ocultó: su celda queda vacía. Cualquier otra que falte tuvo 0 casos y se dice.
#' @param sin_opcion Por gráfico, las respuestas que su formulario no ofrece: la celda lo dice y no lleva barra ni fondo.
#' @return Especificación `barras_series/1` con `casos` por serie.
#' @keywords internal
.espec_lista_publicos <- function(especs, nombres, casos = rep(NA_real_, 2L), colores = NULL, ocultas = list(NULL, NULL), sin_opcion = list(NULL, NULL)) {
  cats <- unique(unlist(lapply(especs, `[[`, "rotulos")))
  resid <- grepl(.CATEGORIAS_RESIDUALES, cats, ignore.case = TRUE); cats <- c(cats[!resid], cats[resid])
  V <- C <- NULL
  for (k in seq_along(especs)) {
    e <- especs[[k]]; i <- match(cats, e$rotulos); no <- is.na(i) & cats %in% sin_opcion[[k]]
    cero <- is.na(i) & !no & (cats %in% e$ceros | !cats %in% ocultas[[k]])
    V <- cbind(V, ifelse(cero, 0, e$largos[i])); C <- cbind(C, ifelse(no, "Opción no incluida", ifelse(cero, "0%", ifelse(is.na(i), "", e$cifras[i]))))
  }
  nombres <- as.character(nombres)
  s <- preparar_barras_series(cats, nombres, V, C, stats::setNames(colores %||% .lam_lista_colores(nombres), nombres))
  s$casos <- casos; s$rotulo_niveles <- especs[[1]]$rotulo_niveles; s$series_en <- "columnas"; s$pista <- especs[[1]]$pista; s$referencia <- especs[[1]]$referencia
  s$resaltar_diferencias <- isTRUE(especs[[1]]$resaltar_diferencias)
  s
}

#' ¿Qué le falta a un gráfico de barras? Un recorte ("las primeras 5", el máximo de categorías) o respuestas ocultas
#'
#' Se leen donde los lee cada graficador: el gráfico, sus `overrides` y los ajustes de su tipo en el informe.
#' @param n_visibles Cuántas respuestas dibuja: por debajo del límite no hubo recorte.
#' @return `list(recortada, excluidas)`: códigos o rótulos que se excluyen, con los del informe y los de fábrica.
#' @keywords internal
.lam_lista_faltantes <- function(el, n_visibles, presets = NULL) {
  de_fabrica <- as.list(((presets %||% list())[[el$.element_type]] %||% list())$args); ov <- as.list(el$overrides)
  limite <- suppressWarnings(as.numeric(unlist(lapply(c("top_n", "max_categorias"), function(k) (ov[[k]] %||% el[[k]] %||% de_fabrica[[k]])[1]))))
  if (identical(el$.element_type, "barras_categoricas")) limite <- c(limite, 10)   # su máximo, aunque no se escriba
  list(recortada = any(is.finite(limite) & limite > 0 & n_visibles >= limite), excluidas = .reporte_plan_excluir_cascada(de_fabrica, ov, el))
}

#' De unas respuestas, las que un gráfico oculta. Una exclusión que no es de su pregunta no oculta nada
#'
#' La exclusión puede venir como código o como rótulo. Si la pregunta sí tiene una respuesta excluida y un rótulo no está en
#' el formulario (el analista lo cambió), no se sabe cuál es: se cuenta como oculta para no anotar un 0 % falso.
#' @param cats Rótulos de la lista. @param excluidas Las de `.lam_lista_faltantes()`. @param ctx La pregunta (`.lam_lista_ctx()`).
#' @keywords internal
.lam_lista_ocultas <- function(cats, excluidas, ctx) {
  if (!length(excluidas)) return(character(0))
  norma <- .reporte_plan_norm_option_alias; inst <- ctx$inst %||% list()
  op <- .reporte_plan_choice_levels_for_list(.graficos_list_name_for_row(ctx$survey, ctx$row_idx), inst$choices %||% inst$choices_raw)
  fuera <- norma(excluidas); suya <- norma(op$label) %in% fuera | norma(op$code) %in% fuera
  cats[norma(cats) %in% c(fuera, norma(op$label[suya]), norma(op$code[suya])) | (any(suya) & !norma(cats) %in% norma(c(op$label, op$code)))]
}

#' Los dos gráficos vueltos a calcular con las respuestas que muestra cualquiera de los dos
#'
#' Un gráfico con límite muestra sus primeras respuestas y junta el resto en "Otros" (o lo recorta). En dos públicos la que
#' queda fuera no es la misma y la lista no tenía su valor (DCI, 2026-12-30: 12 de 13 en cada uno). Aquí los dos dejan a la vista
#' la unión; lo que ninguno mostraba sigue en "Otros" o recortado, como lo pidió el límite.
#' @param dibuja El que calcula un gráfico (`.render_element` del motor).
#' @return Las dos especificaciones, o `NULL` si a una le falta el valor de alguna respuesta.
#' @keywords internal
.lam_lista_completar <- function(especs, els, dibuja) {
  if (!is.function(dibuja)) return(NULL)
  norma <- .reporte_plan_norm_option_alias; es_resto <- function(x) norma(x) %in% norma(c("Otro", "Otros"))
  de_puntos <- vapply(els, function(e) identical(e$.element_type, "lollipop"), NA)
  vistas <- function(es) { x <- unique(unlist(lapply(es, `[[`, "rotulos"))); x[!es_resto(x)] }
  ver <- vistas(especs); aire <- 1L
  for (vuelta in 1:6) {
    limite <- length(ver) + aire
    nuevas <- lapply(1:2, function(k) {
      el <- els[[k]]; el$overrides <- as.list(el$overrides)
      if (de_puntos[k]) { el$top_n <- NULL; el$overrides$top_n <- 1000L }   # sin tope: se recorta abajo a la unión
      else {   # la categórica no pasa de 10 ni recibe cuáles dejar: la misma cuenta, en barras agrupadas
        el$.element_type <- "barras_agrupadas"; el$max_categorias <- NULL; el$overrides$max_categorias <- limite
        el$overrides$opciones_visibles <- unique(c(ver, unlist(el$overrides$opciones_visibles)))
      }
      e <- .lam_espec_de(tryCatch(dibuja(el), error = function(e) NULL))
      if (de_puntos[k] && is.list(e)) { va <- e$rotulos %in% unlist(lapply(especs, `[[`, "rotulos")); for (campo in c("rotulos", "largos", "cifras")) e[[campo]] <- e[[campo]][va] }
      e
    })
    if (!all(vapply(nuevas, function(e) is.list(e) && identical(e$tipo, "categorica"), NA))) return(NULL)
    restos <- lapply(nuevas, function(e) e$rotulos[es_resto(e$rotulos)])
    distintos <- all(lengths(restos) > 0L) && !setequal(restos[[1]], restos[[2]])   # uno juntó y el otro muestra su propio "Otro"
    if (all(vistas(nuevas) %in% ver) && !distintos) {
      # Con el límite lleno, una respuesta que falta puede estar dentro de "Otros": no es un 0 %.
      falta <- vapply(1:2, function(k) !de_puntos[k] && length(nuevas[[k]]$rotulos) >= limite && !all(ver %in% c(nuevas[[k]]$rotulos, nuevas[[k]]$ceros)), NA)
      return(if (!any(falta)) nuevas)
    }
    if (distintos) aire <- aire + 1L
    ver <- unique(c(ver, vistas(nuevas)))
  }
  NULL
}

#' ¿Una lámina de dos gráficos va en una sola lista? Devuelve su especificación o `NULL`
#' @keywords internal
.lam_lista_publicos_de <- function(ps, els, slide, titulo_de_var, env, n = NULL, presets = NULL) {
  if (identical((slide$meta %||% list())$lista_unica, FALSE)) return(NULL)
  especs <- lapply(ps, .lam_espec_de)
  if (length(especs) != 2L || !all(vapply(especs, function(e) is.list(e) && identical(e$tipo, "categorica") && !identical(e$forma, "lollipop") &&
                                           is.null(e$n_rotulo) && length(e$rotulos) >= 2L && !.lam_es_dicotomia(e) && !.lam_jer_activa(e), TRUE))) return(NULL)
  if (!all(vapply(els, function(e) e$.element_type %in% c("barras_agrupadas", "barras_categoricas", "lollipop"), TRUE))) return(NULL)
  listas <- vapply(els, function(e) .lam_lista_de_pregunta(e$var, env), "")
  if (anyNA(listas)) return(NULL)
  ofrecidas <- if (listas[1] != listas[2]) .lam_lista_ofrecidas(els, env)
  norma <- .reporte_plan_norm_option_alias
  # Con listas distintas, un código escrito como rótulo puede ser otra respuesta en la otra base: se cruzan solo los rótulos.
  if (!is.null(ofrecidas) && !(.lam_lista_misma_pregunta(els, ofrecidas) && all(vapply(1:2, function(k) sum(norma(especs[[k]]$rotulos) %in% ofrecidas[[k]]) >= 2L, TRUE)))) return(NULL)
  falta <- Map(function(e, x) .lam_lista_faltantes(e, length(x$rotulos), presets), els, especs); recorte <- any(vapply(falta, `[[`, NA, "recortada"))
  if (!recorte && length(intersect(especs[[1]]$rotulos, especs[[2]]$rotulos)) < 2L) return(NULL)
  nombres <- trimws(vapply(.lam_mixta_encabezados(especs, els, titulo_de_var)$preguntas, function(x) as.character(x %||% "")[1], ""))
  repetidos <- any(!nzchar(nombres)) || identical(tolower(nombres[1]), tolower(nombres[2]))
  grupos <- if (repetidos) .lam_lista_nombres_de_filtro(els, env)   # la misma pregunta en dos grupos: los distingue su filtro
  if (!is.null(grupos)) nombres <- grupos
  else if (repetidos) {   # la misma pregunta en dos bases: las distingue su público
    fuentes <- vapply(els, function(e) .graficos_ref_parts(e$var)$source, "")
    nombres <- vapply(fuentes, function(f) if (nzchar(.base_nombre_visible(f))) .crc_mayuscula_inicial(.base_sufijo_de_fuente(f)) else "", "", USE.NAMES = FALSE)
    if (any(!nzchar(nombres)) || nombres[1] == nombres[2]) return(NULL)
  }
  casos <- if (length(n) == 2L) n else vapply(especs, .espec_n_base, 0)
  # Con "las primeras 3" en cada gráfico, la respuesta que solo está en uno tuvo casos en el otro: se calcula su valor.
  if (recorte && !setequal(especs[[1]]$rotulos, especs[[2]]$rotulos)) {
    guia <- especs[[1]]; especs <- .lam_lista_completar(especs, els, get0(".render_element", envir = env, mode = "function")); if (is.null(especs)) return(NULL)
    for (campo in c("rotulo_niveles", "pista", "referencia", "resaltar_diferencias")) especs[[1]][[campo]] <- guia[[campo]]
  }
  cats <- unique(unlist(lapply(especs, `[[`, "rotulos")))
  ocultas <- Map(function(e, f) .lam_lista_ocultas(cats, f$excluidas, .lam_lista_ctx(e$var, env)), els, falta)
  # Sin opción: la ofrece el otro formulario y no el suyo.
  sin_opcion <- if (!is.null(ofrecidas)) lapply(1:2, function(k) cats[norma(cats) %in% setdiff(ofrecidas[[3 - k]], ofrecidas[[k]])]) else list(NULL, NULL)
  s <- .espec_lista_publicos(especs, nombres, casos, ocultas = unname(ocultas), sin_opcion = sin_opcion)
  if (isTRUE(.lam_bs_paneles_geom(s, .lam_barras_series_caja(FALSE))$cabe)) s
}

#' La base de un gráfico de la lista: su público y los casos sobre los que se calcularon sus porcentajes
#'
#' La base automática no se calcula para la categórica (la lleva en su nota) y no descuenta las respuestas ocultas: sin esto
#' la lista salía sin base, o con una distinta de la "N" de su columna.
#' @param nombre El de su columna, si la base no tiene nombre: "43 y 42" no decía de quiénes. @param frase La automática, o `NA`. @param auto Función que la arma para una lista de gráficos.
#' @keywords internal
.lam_lista_base <- function(el, n, frase, auto, nombre = "") {
  if (is.na(frase)) { el$.element_type <- "barras_agrupadas"; frase <- as.character(tryCatch(auto(list(el)), error = function(e) NULL) %||% NA)[1] }
  if (is.na(frase) || !is.finite(n)) return(frase)
  if (!grepl("^[[:upper:]]{2}", nombre)) nombre <- paste0(tolower(substr(nombre, 1, 1)), substring(nombre, 2))
  .lam_base_con_publico(sub("[0-9][0-9.,]*", format(n, big.mark = ",", trim = TRUE), frase), nombre)
}

#' Dibuja la lámina de dos gráficos en una sola lista; `NULL` si no procede y sigue la lámina de siempre
#' @keywords internal
.lam_slide_2_lista <- function(doc, ps, els, slide, titulo, presets, layout, master, antetitulo, base_auto, por_lamina, titulo_de_var, env) {
  slots <- slide$slots %||% list()
  texto <- function(x) { x <- if (inherits(x, "ppt_element_text")) x$text else x; if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1]) }
  auto <- function(e) base_auto(els = e, sufijo_auto = presets$base$args$sufijo_auto %||% NULL, formato = presets$base$args$formato %||% "Base: %s")
  pg <- .lam_grilla_bases_por_grafico(els, lapply(ps, .lam_espec_de), auto)
  n <- vapply(ps, function(p) suppressWarnings(as.numeric(.espec_n_base(.lam_espec_de(p)))[1]), 0)   # sobre cuántos casos se calculó cada columna
  s <- .lam_lista_publicos_de(ps, els, slide, titulo_de_var, env, ifelse(is.finite(n), n, pg$n), presets); if (is.null(s)) return(NULL)
  oye <- getOption("prosecnur.maqueta_lista"); if (is.environment(oye)) oye$espec <- s   # la maqueta de Láminas dibuja la misma lista
  # Una nota que el analista escribió en un gráfico va tras la base.
  notas <- unique(unlist(lapply(els, function(e) texto((e$overrides %||% list())$nota_pie))))
  frases <- unique(vapply(seq_along(els), function(k) .lam_lista_base(els[[k]], s$casos[k], pg$frase[k], auto, s$series[k]), "")); frases <- frases[!is.na(frases)]
  base <- texto(slots$base) %||% (if (length(frases)) .lam_unir_base(.lam_bases_unir(.lam_bases_sin_repetir(frases)), .lam_grilla_notas_exclusion(ps)))
  base <- paste(c(base, notas, .lam_diferencia_nota(s), texto(slots$right_text)), collapse = ". ")
  titulo <- texto(titulo) %||% texto(slots$title) %||% ""; sub <- texto(slots$subtitle)
  doc <- officer::add_slide(doc, layout = layout, master = master); folio <- length(doc)
  doc <- .lam_titulo(doc, titulo, ante = texto(antetitulo), sub = sub)
  lz <- .lam_lienzo(); .lam_bs_paneles_dibujar(lz, s, .lam_barras_series_caja(FALSE))
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:lista_publicos")
  por_lamina(.lam_pie(doc, base, folio))
}

#' Los casos que pide un grupo para que su diferencia cuente: los de la regla del estudio o, sin ella, los de fábrica
#' @keywords internal
.lam_diferencia_casos_min <- function() {
  n <- suppressWarnings(as.numeric((.sig_informe_vigente() %||% list())$regla$base_minima)[1])
  if (length(n) && is.finite(n) && n > 0) n else .sig_regla_fabrica()$base_minima
}

#' Los grupos que entran a la comparación: los que llegan al mínimo de casos, o todos si no se conocen sus casos
#' @keywords internal
.lam_diferencia_grupos <- function(espec) {
  n <- suppressWarnings(as.numeric(espec$casos)); if (length(n) != length(espec$series)) return(rep(TRUE, length(espec$series)))
  !is.finite(n) | n >= .lam_diferencia_casos_min()
}

#' Las respuestas con diferencia marcada entre los grupos, sobre las cifras rotuladas
#'
#' Con tres grupos o más cuenta la distancia entre el más alto y el más bajo, sin los grupos de pocos casos.
#' @return Lógico por categoría, o `NULL` si el analista no lo pidió o ninguna llega.
#' @keywords internal
.lam_diferencia_filas <- function(espec) {
  if (!isTRUE(espec[["resaltar_diferencias"]]) || length(espec$series) < 2L) return(NULL)
  con <- .lam_diferencia_grupos(espec); if (sum(con) < 2L) return(NULL)
  leer <- function(j) { r <- suppressWarnings(as.numeric(sub("\\s*%.*$", "", trimws(espec$cifras[, j])))); ifelse(is.finite(r), r, 100 * espec$valores[, j]) }
  V <- vapply(seq_along(espec$series), leer, numeric(length(espec$categorias))); dim(V) <- c(length(espec$categorias), length(espec$series))
  d <- apply(V[, con, drop = FALSE], 1L, function(v) { v <- v[is.finite(v)]; if (length(v) > 1L) max(v) - min(v) else NA_real_ }); m <- is.finite(d) & d >= .lam_diferencia_umbral() - 1e-9
  if (any(m)) m   # sin ninguna que llegue, cada barra conserva su color
}

#' La nota que dice qué significa el color intenso; `NULL` si ninguna respuesta lo lleva
#' @keywords internal
.lam_diferencia_nota <- function(espec) {
  if (!isTRUE(any(.lam_diferencia_filas(espec)))) return(NULL)
  con <- .lam_diferencia_grupos(espec)
  paste0(sprintf("En color intenso, diferencia de %s puntos o más", .sig_num(.lam_diferencia_umbral())),
         if (sum(con) > 2L) " entre el grupo más alto y el más bajo", if (!all(con)) sprintf(", sin los grupos de menos de %s casos", .sig_num(.lam_diferencia_casos_min())))
}

#' La causa, para el lienzo, cuando el analista pidió el color y ninguna respuesta lo lleva
#' @keywords internal
.lam_diferencia_aviso <- function(espec) {
  if (!isTRUE(espec[["resaltar_diferencias"]]) || length(espec$series) < 2L || !is.null(.lam_diferencia_filas(espec))) return(NULL)
  if (sum(.lam_diferencia_grupos(espec)) < 2L) return(sprintf("Color según la diferencia: menos de dos grupos llegan a %s casos", .sig_num(.lam_diferencia_casos_min())))
  sprintf("Color según la diferencia: ninguna respuesta llega a %s puntos", .sig_num(.lam_diferencia_umbral()))
}

#' Color de la barra de una fila: el de su serie, o uno más claro donde la diferencia no llega a la marca
#' @keywords internal
.lam_diferencia_color <- function(espec, j, i, marcadas) {
  col <- espec$colores[[j]]; if (is.null(marcadas) || marcadas[i]) return(col)
  grDevices::rgb(t(0.5 * grDevices::col2rgb(col)[, 1] + 0.5 * grDevices::col2rgb(.lam_barras_pista_color())[, 1]), maxColorValue = 255)
}
