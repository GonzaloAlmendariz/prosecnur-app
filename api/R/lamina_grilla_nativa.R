# Grillas de gráficos en nativo (frente C, CCSS Perfil 2026).
#
# Dos cosas que vivían en ramas congeladas de `reporte_plan_ppt.R` y aquí tienen su lugar:
#
# - La base de la lámina de cuatro y de dos gráficos. El pie reunía la nota de cada panel y salía «Base: 397 respuestas.
#   Base: 56 respuestas. Base: 396 respuestas…». Con la misma base en todos los paneles va una sola «Base:» (la regla G9
#   ya quita el «397 respuestas» de cada panel); si difieren, cada panel lleva la suya bajo su enunciado y el pie no las
#   junta. La base es la de respuestas válidas de cada pregunta, sin ponderar (`.espec_n_base`): no cambia ninguna cifra.
# - `p_slide_2_graficos` con gráficos que no son escalas (donas, columnas) iba entera a la plantilla anterior: título sin
#   barra ni antetítulo, donas y columnas como imagen ggplot. Ahora va por la disposición `graficos_2` de las mixtas, como
#   la de dos gráficos con narrativa; las escalas siguen por su lámina de paneles (`.lam_slide_paneles_nativa`).

#' ¿Los paneles de la lámina tienen bases distintas? (respuestas válidas de cada pregunta, sin contar cifras sueltas)
#' @keywords internal
.lam_grilla_bases_difieren <- function(especs) {
  ns <- vapply(especs, function(e) {
    if (is.null(e) || .lam_es_cifra(e)) return(NA_real_)
    suppressWarnings(as.numeric(.espec_n_base(e))[1])
  }, 0)
  ns <- ns[is.finite(ns) & ns > 0]
  length(unique(round(ns))) > 1L
}

#' Base de una grilla: la declarada manda; si no, una sola cuando los paneles comparten base, ninguna (cada panel la suya)
#' cuando difieren
#' @param base_auto Función de la lista de elementos que arma la base automática del motor.
#' @return `list(base, solo)`: `solo = TRUE` le dice a `.lam_composicion_mixta` que no junte las notas de los paneles.
#' @keywords internal
.lam_grilla_base <- function(declarada, els, rendered, migrada, base_auto) {
  if (!is.null(declarada)) return(list(base = declarada, solo = isTRUE(migrada), rendered = rendered))
  especs <- lapply(rendered, .lam_espec_de)
  if (isTRUE(migrada)) return(list(base = NULL, solo = TRUE, rendered = rendered))
  # G8 / Q2 (ola 2, lamina_grilla_bases_por_grafico.R): el n de cada gráfico es el de su «Base:»; con bases distintas del
  # mismo público, el pie lleva la principal y los paneles que difieren dicen la suya. Las exclusiones van al pie.
  pg <- .lam_grilla_bases_por_grafico(els, especs, base_auto)
  excl <- .lam_grilla_notas_exclusion(rendered)
  rendered <- .lam_grilla_con_n_panel(rendered, pg$n)
  # Una escala de varios públicos no cabe en un "N respuestas" bajo su pregunta: el pie los nombra a todos.
  if (any(vapply(pg$frase, .lam_base_varios, TRUE)))
    return(list(base = .lam_unir_base(.lam_bases_unir(.lam_bases_sin_repetir(pg$frase)), excl), solo = TRUE, rendered = rendered))
  ns <- round(pg$n[is.finite(pg$n) & pg$n > 0])
  if (length(unique(ns)) > 1L && .lam_mixta_misma_fuente(especs, els) && any(!is.na(pg$frase))) {
    k <- which.max(ifelse(is.finite(pg$n) & !is.na(pg$frase), pg$n, -Inf))
    return(list(base = .lam_unir_base(pg$frase[k], excl), solo = TRUE, rendered = rendered))
  }
  if (.lam_grilla_bases_difieren(especs) || length(unique(ns)) > 1L) {
    return(list(base = if (length(excl)) .lam_unir_base(excl) else NULL, solo = TRUE, rendered = rendered))
  }
  # L10-12 (lámina 48 de CCSS): cada cifra lleva su base debajo («10 de 20»); el pie dice sólo la base común de los
  # gráficos. Juntar las notas de todas las piezas daba «Base: 136. Base: 397 respuestas».
  cifras <- vapply(especs, function(e) !is.null(e) && .lam_es_cifra(e), TRUE)
  if (any(cifras)) return(list(base = .lam_grilla_base_graficos(els[!cifras], especs[!cifras]), solo = TRUE, rendered = rendered))
  b <- base_auto(els)
  if (any(grepl("(sin ", b, fixed = TRUE))) excl <- character(0)   # la exclusión ya va pegada a su lado (.base_rotulo_de_elemento)
  list(base = if (length(excl)) .lam_unir_base(b, excl) else b, solo = FALSE, rendered = rendered)
}

#' Base común de los gráficos de una lámina con cifras: sus notas, sin repetir la misma (`.lam_bases_sin_repetir`)
#' @keywords internal
.lam_grilla_base_graficos <- function(els, especs) {
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  notas <- unique(unlist(c(lapply(els, function(el) texto((el$overrides %||% list())$nota_pie)), lapply(especs, function(e) texto(e$nota)))))
  notas <- .lam_bases_sin_repetir(notas)
  # Mismo público con bases distintas: al pie la principal; el panel que difiere ya dice "120 respuestas"
  # (lamina_mixtas_base_principal.R). Juntarlas daba "Base: 171. Base: 120".
  notas <- .lam_mixta_solo_base_principal(notas, especs, els)
  if (length(notas)) .lam_bases_unir(notas) else NULL
}

#' La lámina mixta de una grilla con su base resuelta (enganche de la rama `paneles_4`)
#' @keywords internal
.lam_grilla_mixta <- function(doc, tipo, rendered, els, slide, titulo_de_var, declarada, migrada, base_auto) {
  b <- .lam_grilla_base(declarada, els, rendered, migrada, base_auto)
  # O1 (ola 3): el respaldo se vuelve a dibujar con su cajón real, con el render del motor que llama (reporte_ppt_plan).
  motor <- parent.frame()
  render <- tryCatch(get(".render_element", envir = motor, inherits = TRUE), error = function(e) NULL)
  inyectar <- tryCatch(get(".inject_title_override", envir = motor, inherits = TRUE), error = function(e) identity)
  # Si la lámina se parte (lamina_partir_composicion.R), cada parte arma su base con la misma regla.
  op <- options(prosecnur.lam_partir_base = if (is.null(declarada) && !isTRUE(migrada)) base_auto); on.exit(options(op), add = TRUE)
  .lam_composicion_mixta(doc, tipo, b$rendered %||% rendered, els, slide, titulo_de_var, base = b$base, solo_base_declarada = b$solo,
                         redibujar = .lam_mixta_redibujador(els, if (is.function(render)) render, inyectar))
}

#' ¿`p_slide_2_graficos` va en nativo? Por la lámina de paneles si son escalas; si no, por la mixta de dos gráficos
#' @keywords internal
.lam_slide_2_aplica <- function(ps, els, slide, titulo_de_var = NULL) {
  baja <- options(prosecnur.lam_desplazo_titulo = .lam_slide_2_baja(slide)); on.exit(options(baja), add = TRUE)
  isTRUE(.lam_compositor_aplica_paneles(ps, slide)) ||
    isTRUE(.lam_compositor_aplica_mixta(ps, slide, "graficos_2", els, titulo_de_var))
}

#' La rama `slide_2` del motor, en nativo (enganche de `reporte_ppt_plan`; mismos argumentos que
#' `.lam_slide_paneles_nativa`)
#' @keywords internal
.lam_slide_2_despacho <- function(doc, ps, els, slide, titulo, presets, layout, master, antetitulo, base_auto, nota_de,
                                  por_lamina = function(doc) doc, titulo_de_var = NULL) {
  motor <- parent.frame()
  baja <- options(prosecnur.lam_desplazo_titulo = .lam_slide_2_baja(slide, titulo)); on.exit(options(baja), add = TRUE)
  # ADR 0129 §9: la cifra al lado y el gráfico con su desglose en línea (lamina_cifra_y_grafico.R).
  if (.lam_cifra_lateral_aplica(slide)) {
    r <- tryCatch(.lam_slide_cifra_y_grafico(doc, ps, els, slide, titulo, presets, antetitulo, base_auto, por_lamina, env = motor,
                                             layout = layout, master = master),
                  error = function(e) { if (exists(".pulso_aviso", mode = "function")) .pulso_aviso(paste0("Cifra y gráfico: ", conditionMessage(e))); NULL })
    if (!is.null(r)) return(r)
  }
  # ADR 0129 §6: con tarjetas por ranura la lámina va por la composición mixta, con los paneles acortados.
  ts <- .tarjetas_de_ranuras(ps, els, slide, motor)
  if (!is.null(ts)) {
    return(.lam_slide_2_con_tarjetas(doc, ts, function(d) .lam_slide_2_mixta(d, ps, els, slide, titulo, presets, antetitulo, base_auto,
                                                                             por_lamina, titulo_de_var),
                                     ps = ps, els = els, titulo = titulo %||% "", titulo_de_var = titulo_de_var))
  }
  lista <- .lam_slide_2_lista(doc, ps, els, slide, titulo, presets, layout, master, antetitulo, base_auto, por_lamina, titulo_de_var, motor)
  if (!is.null(lista)) return(lista)   # las mismas respuestas, una sola lista (lamina_lista_publicos.R)
  if (isTRUE(.lam_compositor_aplica_paneles(ps, slide))) {
    return(.lam_slide_paneles_nativa(doc, ps, els, slide, titulo, presets, layout, master, antetitulo, base_auto, nota_de,
                                     por_lamina, titulo_de_var))
  }
  .lam_slide_2_mixta(doc, ps, els, slide, titulo, presets, antetitulo, base_auto, por_lamina, titulo_de_var)
}

#' La lámina de dos gráficos por la composición mixta (la ruta de `.lam_slide_2_despacho` cuando no son paneles de escala)
#' @keywords internal
.lam_slide_2_mixta <- function(doc, ps, els, slide, titulo, presets, antetitulo, base_auto, por_lamina = function(doc) doc,
                               titulo_de_var = NULL) {
  slots <- slide$slots %||% list()
  texto <- function(x) {
    x <- if (inherits(x, "ppt_element_text")) x$text else x
    if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  }
  s2 <- .lam_con_antetitulo(slide, antetitulo)
  s2$slots$title <- titulo %||% s2$slots$title
  auto <- function(e) base_auto(els = e, sufijo_auto = presets$base$args$sufijo_auto %||% NULL,
                                formato = presets$base$args$formato %||% "Base: %s")
  b <- .lam_grilla_base(texto(slots$base), els, ps, .base_por_grafico_migrada(slide), auto)
  # La nota que declaró el analista (`right_text` de la plantilla) va tras la base, como en la lámina de paneles.
  nota <- texto(slots$right_text)
  base <- if (is.null(nota)) b$base else paste(c(texto(b$base), nota), collapse = ". ")
  # O1 (ola 3), también aquí: el respaldo que recibe su alto se vuelve a dibujar con su cajón real (la cobertura por
  # categorías elige con él cuántas bases enteras caben y el grosor de su barra; 2026-11-09).
  redib <- .lam_mixta_redibujador(els, dynGet(".render_element", ifnotfound = NULL), dynGet(".inject_title_override", ifnotfound = identity))
  doc <- .lam_composicion_mixta(doc, "graficos_2", b$rendered %||% ps, els, s2, titulo_de_var, base = base, solo_base_declarada = b$solo || !is.null(nota),
                                redibujar = redib)
  por_lamina(doc)
}
