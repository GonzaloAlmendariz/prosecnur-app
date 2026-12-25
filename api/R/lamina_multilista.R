# =============================================================================
# lamina_multilista.R — varios bloques de escala apilados en una lámina, con el
# motor nativo (ADR 0092/0093)
# =============================================================================
#
# La multi-apiladas en `modo = "multilista"` apila N bloques, cada uno con su
# título (`.multilista_block_title`) y subtítulo. Hasta aquí salía por
# ggplot + cowplot (`reporte_plan_ppt.R`, rama multilista de
# `.render_barras_multiapiladas`). Ahora cada bloque conserva SU especificación
# de escala —su base, su denominador, su orden— y la lámina se compone con las
# piezas del recetario: tipo 10 «Dos gráficos apilados»
# (`p_slide_2_graficos_vertical`, ficha p143 y ejemplo p144 de
# `docs/qa/motor-ppt-2026-10-06/4-recetario/recetario-moderna.pptx`),
# generalizado a N bloques.
#
# Aquí no se calcula ningún porcentaje: el sub-render de cada bloque ya trae su
# `pulso_espec` y este archivo sólo ubica lo que esa especificación afirma.

# ---- marca del render ---------------------------------------------------------

#' Marca el gráfico de un bloque con su título y subtítulo de bloque, y los públicos de sus variables
#'
#' `resolver` y `extraer` son `.resolve_ref` y `.extract_ref_values` del motor (closures de `reporte_ppt_plan`): el
#' público de cada variable sale como sale la base por público de la lámina (`bases_publico`), que se calcula con
#' ellas en la rama multilista.
#' @keywords internal
.lam_multilista_marcar <- function(p, block, resolver = NULL, extraer = NULL) {
  fuentes <- character(0)
  if (is.function(resolver) && is.function(extraer)) {
    refs <- tryCatch(extraer(block$vars %||% character(0)), error = function(e) character(0))
    fuentes <- vapply(refs, function(r) {
      s <- tryCatch(resolver(r, arg_name = "var")$source, error = function(e) NULL)
      if (is.null(s) || !length(s)) NA_character_ else as.character(s)[1]
    }, character(1), USE.NAMES = FALSE)
  }
  attr(p, "pulso_multilista_bloque") <- list(
    titulo = block$.multilista_block_title %||% NULL,
    subtitulo = block$.multilista_block_subtitle %||% NULL,
    modo = block$modo %||% "var",
    fuentes = fuentes
  )
  p
}

#' Filas de un bloque sin actores que llevan su N: las que quedan bajo la base de su público
#'
#' Salto de cuestionario. El criterio es `.n_barra_procede` (con su tolerancia) contra la base por público de toda la
#' lámina (`bases_publico`, la misma que recibía el graficador en la ruta anterior). Sólo cuando todas las variables
#' del bloque son de un mismo público: las filas de la espec no dicen de qué variable salen, así que con públicos
#' mezclados no se puede saber la base de cada una y no se anota (una anotación de menos, nunca una equivocada).
#' Con actores, igual (Gonzalo, 2026-10-29, opción A «como Conta»): un bloque de un solo público con menos casos que la
#' base de la lámina lleva su «N = …»; el pie dice la base mayor. Antes no se marcaba porque «cada barra nombra sus
#' respuestas», y eso sólo pasa con «Respuestas por público» encendido: al unir dos láminas, el N del bloque menor
#' desaparecía (la base de la lámina salía del primer bloque).
#' @keywords internal
.lam_multilista_nota_n <- function(espec, fuentes, bases_publico) {
  f <- espec$filas
  if (!NROW(f)) return(espec)
  fuente <- unique(fuentes[!is.na(fuentes)])
  if (length(fuente) != 1L || !length(bases_publico) || !fuente %in% names(bases_publico)) return(espec)
  espec$filas$n_nota <- .n_barra_procede(.espec_casos(f), bases_publico[[fuente]])   # casos contra casos (F6)
  espec
}

#' Cuelga del `plot_grid` de la multilista la especificación de cada bloque
#'
#' Va en su propio atributo (`pulso_multilista`) y no en `pulso_espec`: las
#' láminas de paneles y mixtas leen `pulso_espec` de cada ranura y no saben
#' dibujar una multilista, así que ahí sigue la ruta anterior.
#' @keywords internal
.lam_multilista_adjuntar <- function(grid, rendered, bases_publico = NULL) {
  if (.solo_espec()) grid <- ggplot2::ggplot()   # `grid` no se evalúa: componer los bloques es la mitad del tiempo
  bloques <- lapply(rendered, function(p) {
    m <- attr(p, "pulso_multilista_bloque") %||% list()
    # Las filas van en el orden que fija la espec (`espec$orden$aplicado`), el mismo de la ruta anterior y del Word.
    # La multi-apiladas simple nativa reordena por Top Two Box (`.lam_slide_1_nativa`); aquí no, a la espera de la
    # revisión metodológica: reordenar un bloque cambiaría lo que ya se publicó.
    espec <- if (inherits(p, "ggplot")) attr(p, "pulso_espec") else NULL
    if (!is.null(espec) && identical(espec$tipo, "escala")) espec <- .lam_multilista_nota_n(espec, m$fuentes, bases_publico)
    list(espec = espec, titulo = m$titulo, subtitulo = m$subtitulo)
  })
  attr(grid, "pulso_multilista") <- list(version = "multilista/1", bloques = bloques)
  grid
}

# ---- geometría ---------------------------------------------------------------
# El alto lo reparte `lamina_escala_reparto.R` con los valores de `ppt.composicion.reparto` (ADR 0164): el mismo grosor en
# todos los bloques, decidido una vez por lámina. El recetario p144 (dos bloques de dos barras) es la referencia: título en
# 1.60 in, rótulo Top Two Box en 1.95, primera barra en 2.53, 0.33 de la última barra al título siguiente y leyenda en 6.26.

.lam_multilista_ancho <- function() .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der")

#' ¿Todos los bloques usan la misma escala (mismos niveles y colores)? Entonces la leyenda es una sola
#' @keywords internal
.lam_multilista_leyenda_compartida <- function(especs) {
  firma <- function(e) paste(e$categorias$rotulo[e$leyenda], e$categorias$color[e$leyenda], sep = "=", collapse = "|")
  length(unique(vapply(especs, firma, ""))) == 1L
}

#' Título y subtítulo del bloque: alto que ocupan
#' @keywords internal
.lam_multilista_alto_titulo <- function(it) {
  w <- .lam_multilista_ancho(); h <- 0
  if (!is.null(it$titulo) && nzchar(it$titulo)) h <- h + .lam_alto_txt(it$titulo, w, .std_pt("enunciado"), TRUE)
  if (!is.null(it$subtitulo) && nzchar(it$subtitulo)) h <- h + .lam_alto_txt(it$subtitulo, w, .std_pt("leyenda"))
  h
}

#' Bloques de la multilista listos para componer (cada uno con sus premisas), o `NULL` si alguno no es nativo
#' @keywords internal
.lam_multilista_items <- function(ml, negrita = TRUE) {
  bloques <- ml$bloques %||% list()
  if (!length(bloques)) return(NULL)
  ok <- vapply(bloques, function(b) {
    e <- b$espec
    !is.null(e) && identical(e$tipo, "escala") && NROW(e$filas) >= 1L && !isTRUE(.lam_escala_en_filas(e))
  }, TRUE)
  if (!all(ok)) return(NULL)
  lapply(bloques, function(b) {
    texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
    pr <- .lam_escala_premisas(b$espec, negrita = negrita); tit <- texto(b$titulo)
    # Un título de bloque que repite su única premisa no se escribe dos veces (Arte lám. 14): la premisa ya lo dice.
    norm <- function(x) tolower(gsub("[[:space:][:punct:]]+", "", x %||% ""))
    if (!is.null(tit) && length(pr) == 1L && identical(norm(tit), norm(pr[[1]]$texto))) tit <- NULL
    list(espec = b$espec, titulo = tit, subtitulo = texto(b$subtitulo), premisas = pr)
  })
}

#' ¿La multilista se compone en nativo? Cada bloque trae una escala sin fila Total ni Bottom Two Box, y cada trozo cabe en
#' una lámina
#' @keywords internal
.lam_multilista_cabe <- function(ml) {
  items <- .lam_multilista_items(ml)
  if (is.null(items)) return(FALSE)
  .op_piso <- c(.grosor_piso_slot(items[[1]]$espec$grosor_piso_cm), .lam_escala_ensanche_previa()); on.exit(options(.op_piso), add = TRUE)   # N1
  .lam_escala_ensanche_fijar(items)
  all(vapply(.lam_escala_planear_laminas(items), function(parte) .lam_escala_plan(parte)$cabe, TRUE))
}

# ---- la lámina ----------------------------------------------------------------

#' Láminas de una multilista: título, bloques, base y folio; «(cont.)» en las que siguen
#' @return Lista con `doc` y `partes`.
#' @keywords internal
.lam_laminas_multilista <- function(doc, ml, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                    layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  items <- .lam_multilista_items(ml, negrita = !nzchar(sub %||% ""))
  .op_piso <- c(.grosor_piso_slot(items[[1]]$espec$grosor_piso_cm), .lam_escala_ensanche_previa()); on.exit(options(.op_piso), add = TRUE)   # N1: piso del slot (los bloques lo heredan); ensanche justo
  # Un título de más de tres líneas baja la zona de datos antes de planear las partes (lamina_titulo_alto.R).
  .lam_con_titulo(c(titulo, .particion_titulo_cont(titulo)), sub = sub, {
  .lam_escala_ensanche_fijar(items); partes <- .lam_escala_planear_laminas(items)
  .lam_aviso_partes(titulo, lapply(items, `[[`, "premisas"), length(partes))  # K12b
  for (k in seq_along(partes)) {
    doc <- officer::add_slide(doc, layout = layout, master = master)
    # "(cont.)" solo si el corte cayó DENTRO de un bloque; si cayó entre bloques, la lámina que sigue empieza otro.
    cont_ <- k > 1 && isTRUE(partes[[k]][[1]]$continua)
    doc <- .lam_titulo(doc, if (cont_) .particion_titulo_cont(titulo) else titulo, ante = ante, sub = if (k == 1L) sub else NULL, avisar = k == 1L)   # «(cont.)» una sola vez
    lz <- .lam_lienzo()
    .lam_escala_dibujar(lz, partes[[k]], solo = FALSE)
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:multilista")
    doc <- .lam_pie(doc, .lam_base_de_parte_multilista(base, partes, k), if (is.null(folio)) NULL else folio + k - 1L)   # N15: el pie de la parte, solo sus públicos
    doc <- por_lamina(doc)
  }
  list(doc = doc, partes = length(partes))
  })
}

#' La rama `slide_1` de una multilista, en nativo: la base y la nota como la escala simple
#' (`.lam_compositor_slide_1`)
#' @keywords internal
.lam_multilista_slide_1 <- function(doc, p, titulo, subtitulo = NULL, base = NULL, pie = NULL, antetitulo = NULL,
                                    layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  folio <- length(doc) + 1L
  .lam_laminas_multilista(doc, attr(p, "pulso_multilista"), titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                          base = paste(c(texto(base), texto(pie)), collapse = ". "), folio = folio, sub = texto(subtitulo),
                          layout = layout, master = master, por_lamina = por_lamina)
}
