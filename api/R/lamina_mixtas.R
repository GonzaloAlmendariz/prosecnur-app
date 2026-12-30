# =============================================================================
# lamina_mixtas.R — láminas de tres y cuatro gráficos del recetario (ADR 0093, N3)
# =============================================================================
#
# Las disposiciones de recetario_m2b.R: dos apilados y uno alto (2mas1), uno alto y
# dos apilados (1mas2), uno ancho arriba (1arriba) y la cuadrícula de 2 x 2. Cada
# ranura es un panel con su pregunta y su público encima; el panel dibuja lo que su
# especificación afirma: barras horizontales para una categórica (`barras_h`), la
# dicotomía partida si la categórica reparte el 100 % en dos, y el likert compacto
# con su leyenda para una escala. Los paneles se separan con filetes.
#
# El recetario afina a mano el alto de fila de cada panel; aquí la regla que lo
# reproduce: la fila llena el 90 % del alto disponible, con tope de 0.95 in en un
# panel alto, 0.5 in en uno mediano y 0.42 in en la cuadrícula, y la barra sigue la
# tabla de grosor.

#' Rectángulos de una disposición mixta (recetario_m2b.R)
#'
#' @return Lista con `paneles` (x, y, w, h por ranura, en el orden de `.SLIDES_COMPOSICION`) y `filetes`
#'   (cada uno con `tipo` "v" u "h" y sus coordenadas).
#' @keywords internal
.lam_mixta_geo <- function(tipo) {
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); ancho <- W - ml - g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1"); gap <- g_("separacion_paneles")
  col2 <- (ancho - gap) / 2; xr <- ml + col2 + gap; xm <- ml + col2 + gap / 2
  P <- function(x, y, w, h) list(x = x, y = y, w = w, h = h)
  switch(tipo,
    # Dos gráficos lado a lado (133 y, con narrativa, 136): media columna cada uno y el filete vertical al medio.
    # Con tarjetas por gráfico (ADR 0129 §6) los paneles se acortan lo que mide su franja (lamina_tarjetas_ranuras.R).
    graficos_2 = list(
      paneles = list(c(P(ml, yt, col2, yf - yt - .lam_reserva_inferior(1L)), list(receta = .lam_receta_ranura(1L))),
                     c(P(xr, yt, col2, yf - yt - .lam_reserva_inferior(2L)), list(receta = .lam_receta_ranura(2L)))),
      filetes = list(list(tipo = "v", x = xm, y0 = yt, y1 = yf))),
    graficos_3_2mas1 = list(
      paneles = list(P(ml, yt, col2, 2.15), P(ml, yt + 2.35, col2, yf - yt - 2.35), P(xr, yt, col2, yf - yt)),
      filetes = list(list(tipo = "h", x0 = ml, x1 = ml + col2, y = yt + 2.15), list(tipo = "v", x = xm, y0 = yt, y1 = yf))),
    graficos_3_1mas2 = list(
      paneles = list(P(ml, yt, col2, yf - yt), P(xr, yt, col2, 1.85), P(xr, yt + 2.05, col2, yf - yt - 2.05)),
      filetes = list(list(tipo = "v", x = xm, y0 = yt, y1 = yf), list(tipo = "h", x0 = xr, x1 = xr + col2, y = yt + 1.85))),
    graficos_3_1arriba = list(
      paneles = list(P(ml, yt - 0.05, ancho, 2.45), P(ml, yt + 2.55, col2, yf - yt - 2.55), P(xr, yt + 2.55, col2, yf - yt - 2.55)),
      filetes = list(list(tipo = "h", x0 = ml, x1 = W - g_("margen_der"), y = yt + 2.4))),
    resumen_publico = .lam_resumen_publico_geo(),   # uno ancho arriba y tres debajo (lamina_resumen_publico.R)
    # Tipo 22 (lámina 171): banda de tres cifras arriba, filete, y dos gráficos lado a lado. Las cifras se dibujan juntas
    # con `.lam_cifras_banda` (sus propios separadores); los paneles 1–3 sólo dan la franja que ocupan.
    # Las ranuras sin llenar no reservan lugar (lamina_cifras_graficos.R).
    cifras_y_graficos = .lam_cifras_graficos_geo(),
    # Tipo 21 (lámina 169): columna lateral con dos cifras apiladas, dos gráficos en la columna del medio y uno alto a la
    # derecha. Ranuras en el orden de `.SLIDES_COMPOSICION$poblacion_3_cifras`.
    poblacion_3_cifras = {
      # K15, lo dibujado en la p169: columna de cifras de 3.0 (cifras en 1.8 y 3.5, filete en 3.2), calles de 0.45 con su
      # filete al medio (3.715 y 8.487), columnas de 4.312 desde 3.945 y 8.707; arriba al medio la pregunta en 1.65 y el
      # filete en 3.6, y la de abajo en 3.75. El panel de arriba mide hasta la pregunta de abajo (2.1): la dicotomía pide
      # 2.05 con su pregunta y su público (`.lam_panel_geo`) y el filete de 3.6 queda bajo su barra (3.19 en la p169).
      wl <- 3.0; gap3 <- 0.45; xc <- ml + wl + gap3; wr <- (ancho - wl - 2 * gap3) / 2; xd <- xc + wr + gap3
      list(paneles = list(P(xc, yt, wr, 2.1), P(xd, yt, wr, yf - yt), P(ml, yt + 0.15, wl, 1.3),
                          P(xc, yt + 2.1, wr, yf - yt - 2.1), P(ml, yt + 1.85, wl, 1.3)),
           filetes = list(list(tipo = "h", x0 = ml, x1 = ml + wl, y = yt + 1.55), list(tipo = "v", x = ml + wl + gap3 / 2, y0 = yt, y1 = yf),
                          list(tipo = "h", x0 = xc, x1 = xc + wr, y = yt + 1.95), list(tipo = "v", x = xc + wr + gap3 / 2, y0 = yt, y1 = yf)),
           cifras = .std_tipo_lamina("p_slide_3_graficos_poblacion_cifras")$cifras)
    },
    # Tipo 17 (lámina 160): dos gráficos arriba lado a lado y uno ancho abajo. Las ranuras salen del estándar (fuente
    # única); el panel de abajo dibuja hasta el fin del contenido, como el de abajo de las demás mixtas, y los filetes
    # van al medio de cada calle.
    poblacion_3_corona = .lam_corona_geo(),
    # P4 (checklist-poblacion-y-filtro): tira, cinco y seis desde las ranuras del estándar (lamina_poblacion_geo.R).
    poblacion_3_tira = .lam_poblacion_geo("p_slide_3_graficos_poblacion_tira", lateral = TRUE),
    poblacion_5 = .lam_poblacion_5_geo(),   # «3+2» o «2+3» (reporte_slides_composicion_disposicion.R)
    poblacion_6 = .lam_poblacion_geo("p_slide_6_graficos_poblacion"),
    paneles_4 = {
      h2 <- (yf - yt - 0.35) / 2
      list(paneles = list(P(ml, yt, col2, h2), P(xr, yt, col2, h2), P(ml, yt + h2 + 0.35, col2, h2), P(xr, yt + h2 + 0.35, col2, h2)),
           filetes = list(list(tipo = "v", x = xm, y0 = yt, y1 = yf), list(tipo = "h", x0 = ml, x1 = W - g_("margen_der"), y = yt + h2 + 0.15)))
    },
    text_l2 = , text_r2 = .lam_texto2_geo(tipo),   # dos gráficos con texto (reporte_slides_texto_2graficos.R)
    .lam_mixta_geo_ranuras(tipo))   # fila de tres, asimétrico, uno sobre otro y gráfico con texto (lamina_mixtas_ranuras.R)
}

#' Rectángulos de la corona, leídos de `ppt.tipos_lamina` (p_slide_3_graficos_poblacion_corona)
#'
#' @return Como `.lam_mixta_geo()`: `paneles` (superior izquierda, superior derecha, inferior) y `filetes`.
#' @keywords internal
.lam_corona_geo <- function() {
  r <- Filter(function(x) identical(x$tipo, "grafico"), .std_tipo_lamina("p_slide_3_graficos_poblacion_corona")$ranuras)
  if (length(r) != 3L) return(NULL)
  # Cada panel lleva lo que la p160 dibuja dentro de él (lamina_corona.R).
  P <- function(q, k, h = q$h) list(x = q$x, y = q$y, w = q$w, h = h, receta = .lam_corona_receta(k))
  sup_i <- r[[1]]; sup_d <- r[[2]]; inf <- r[[3]]
  list(paneles = list(P(sup_i, 1L), P(sup_d, 2L), P(inf, 3L, .std_geom("contenido_y1") - inf$y)),
       filetes = list(list(tipo = "v", x = (sup_i$x + sup_i$w + sup_d$x) / 2, y0 = sup_i$y, y1 = sup_i$y + sup_i$h),
                      list(tipo = "h", x0 = inf$x, x1 = inf$x + inf$w, y = (sup_i$y + sup_i$h + inf$y) / 2)))
}

#' La especificación que trae un gráfico renderizado: la de un gráfico (`pulso_espec`) o la de una cifra destacada
#' (`pulso_cifra`, F6.0b.6), que el panel dibuja con la banda de cifras
#' @keywords internal
.lam_espec_de <- function(p) {
  if (!inherits(p, "ggplot")) return(NULL)
  e <- attr(p, "pulso_espec") %||% (if (!is.null(attr(p, "pulso_cifra"))) list(tipo = "cifra", item = attr(p, "pulso_cifra")))
  # U5 también en las láminas de dos o más gráficos (revisión v7.23, ítem 1: «Prefiero no responder» con 1 caso de 400 decía
  # «0%»): la regla sólo corría en la lámina de un gráfico (lamina_compositor.R). Idempotente: «<1%» ya no casa con «0%».
  .lam_numerico_como_cifra(e) %||% .lam_espec_menor_uno(e)
}

#' P2 (checklist-poblacion-y-filtro): un indicador numérico de un solo valor (la media de la edad, sin grupos) es una
#' cifra destacada: el valor, lo que mide y, debajo, la métrica con sus casos («Promedio de 172 respuestas»). Antes no
#' cabía en la ranura de cifra y la lámina entera caía a la plantilla anterior.
#' @keywords internal
.lam_numerico_como_cifra <- function(e) {
  if (!is.list(e) || !identical(e$tipo, "numerico") || length(e$cifras) != 1L || !nzchar(e$cifras[1] %||% "")) return(NULL)
  que <- c(mean = "Promedio", median = "Mediana", N = "Casos", pct = "Porcentaje")[[e$metrica %||% "mean"]] %||% "Promedio"
  n <- suppressWarnings(as.numeric(e$n)[1])
  detalle <- if (is.finite(n) && !identical(e$metrica, "N")) sprintf("%s de %s respuestas", que, format(round(n), big.mark = ",", trim = TRUE)) else que
  rotulo <- trimws(as.character(e$etiqueta %||% e$rotulos[1] %||% "")[1])
  if (!nzchar(rotulo) || identical(rotulo, "Total")) rotulo <- que
  list(tipo = "cifra", item = list(valor = e$cifras[1], rotulo = rotulo, detalle = detalle, icono = "", desde_numerico = TRUE))
}
.lam_es_cifra <- function(e) is.list(e) && identical(e$tipo, "cifra")

#' Filas de una leyenda acotada a un panel: una si cabe a lo ancho del panel; si no, filas equilibradas que sí caben
#'
#' El reparto es el de `.lam_leyenda_plan()` (leyenda_plan.R, O8b): antes, la segunda fila de cinco rótulos largos de escala
#' se salía ~0,5 in de un panel de media columna (6,01 in) y ninguna compuerta lo veía. `.lam_panel_geo()` reserva el alto
#' de estas filas y exige que quepan.
#' @return Lista de índices por fila; el plan entero en `attr(, "plan")`.
#' @keywords internal
.lam_leyenda_filas <- function(labels, w) {
  plan <- .lam_leyenda_plan(labels, w, panel = TRUE)
  structure(plan$filas, plan = plan)
}

#' Leyenda de un panel: centrada bajo sus barras y sin salir del panel (no cruza el filete vecino)
#' @keywords internal
.lam_leyenda_panel <- function(lz, y, labels, cols, centro, x0, x1) {
  plan <- .leyenda_avisar(attr(.lam_leyenda_filas(labels, x1 - x0), "plan"))
  invisible(.lam_leyenda_dibujar(lz, plan, y, labels, cols, centro, x0, x1))   # lamina_escala.R
}

#' Geometría de un panel mixto: lo que dibuja y con qué medidas, y si cabe
#'
#' El renderer y la compuerta leen la misma geometría: una pregunta que se parte en varias líneas baja el
#' gráfico, los rótulos que se parten deben caber en su fila y la leyenda de la escala, en el panel.
#' @param receta Lo que una lámina del recetario fija a mano para este panel (hoy la corona, `.lam_corona_receta()`);
#'   `NULL` para la regla compartida.
#' @param estilo El de la lámina (`.lam_perfil_plan`, lamina_perfil_panel.R): pregunta a 16 pt y barras con un tamaño de
#'   rótulo común y el piso de panel. `NULL`, la regla anterior.
#' @keywords internal
.lam_panel_geo_regla <- function(espec, x, y, w, h, pregunta = NULL, publico = NULL, leyenda = TRUE, receta = NULL, estilo = NULL) {   # `.lam_panel_geo`: lamina_panel_ajustado.R
  if (!is.null(receta) && !isTRUE(receta$conserva_estilo)) estilo <- NULL   # la corona y la tira dibujan su receta del recetario (p160, m2c), no el estilo
  alto <- h >= 3.5; fin <- y + h
  # Las mismas líneas que dibuja `.lam_panel_titulo` (lamina_paneles.R): corte por palabras sobre la tinta.
  dy <- if (!is.null(pregunta) && nzchar(pregunta)) {
    if (!is.null(estilo)) .lam_perfil_dy(pregunta, w, estilo) else 0.22 * (.lam_panel_lineas(pregunta, w) - 1)
  } else 0
  con_pub <- !is.null(publico) && nzchar(publico)
  # ADR 0139: el panorama, las fortalezas, la cobertura, el contraste y la escala del resumen en una ranura (lamina_resumen_ranura.R).
  if (!is.na(.lam_rr_tipo(espec))) {
    y_rr <- if (!is.null(pregunta) && nzchar(pregunta)) y + 0.3 + dy + (if (con_pub) 0.26 else 0) + 0.08 else y
    return(.lam_rr_geo(espec, x, y_rr, w, fin - y_rr))
  }
  gn <- if (.gn_es(espec)) espec else .gn_de_premisas(espec)   # lamina_nuevos_piezas.R
  if (!is.null(gn)) return(.gn_panel_geo(gn, x, y, w, fin, pregunta, dy, con_pub))
  if (identical(espec$tipo, "ranking")) return(.lam_panel_ranking_geo(espec, x, y, w, h, dy))   # lamina_ranking_panel.R
  # Junto a una cifra, la escala de una sola fila va con una barra por respuesta (lamina_escala_categorias.R).
  por_categoria <- if (isTRUE(receta$escala_categorias)) .lam_panel_escala_categorias(espec, x, y, w, h, pregunta, publico, dy)
  if (!is.null(por_categoria)) return(por_categoria)
  rd <- receta$dicotomia
  wd <- if (isTRUE(rd$ancho_pleno)) w else w - 0.8
  if (identical(espec$tipo, "categorica") && .lam_dicotomia_cabe(espec, wd, con_n = FALSE)) {
    # barras_h del recetario: dos categorías se leen como dicotomía, al ancho de las barras del panel vecino (C23),
    # con los rótulos sin su frecuencia (recetario_m2b.R, cuarta celda de la cuadrícula). La receta de una lámina
    # (la corona, p160) puede pedirla a todo el panel y con la frecuencia, si cabe con ella.
    # Si los rótulos llevan «(n)» lo decide «Casos junto al porcentaje» (`.lam_dicotomia_datos`); aquí sólo si cabe.
    con_n <- .lam_dicotomia_cabe(espec, wd, con_n = TRUE)
    d0 <- rd$dy %||% 0.65
    return(list(tipo = "dicotomia", y0 = y + d0 + dy, cabe = h - d0 - dy >= (rd$alto_min %||% 1.4), w = wd, con_n = con_n,
                size = rd$size %||% 22, g = rd$g %||% estilo$escala[["g"]] %||% 0.34, receta = receta))   # junto a una escala, la barra de la lámina
  }
  # P1 (checklist-poblacion-y-filtro): la torta y la dona que eligió el analista, en pequeño (lamina_panel_circular.R).
  if (identical(espec$tipo, "pie")) return(.lam_panel_circular_geo(espec, x, y, w, h, dy))
  if (identical(espec$tipo, "categorica")) {
    rb <- receta$barras
    # La receta puede correr el bloque hacia adentro (la corona centra las barras de abajo, p160).
    sang <- rb$sangria %||% 0; x <- x + sang; w <- w - 2 * sang
    n <- max(1L, length(espec$largos))
    if (identical(.lam_direccion_pedida(espec), "columnas")) {   # las pide el analista; si no caben, barras (lamina_columnas_panel.R)
      y_c <- y + (if (!is.null(pregunta) && nzchar(pregunta)) 0.3 else 0) + (if (con_pub) 0.26 else 0) + 0.05 + dy
      col <- .lam_columnas_panel_geo(espec, x - sang, w + 2 * sang, y_c, fin)
      if (!is.null(col)) return(col)
    }
    # Ítems 18–19 (checklist-arte-vs-conta): con el estilo de la lámina, barras sobre el piso de panel y rótulo común.
    barras_p <- if (!is.null(estilo)) .lam_perfil_barras_geo(espec, x, y, w, h, dy, alto, receta, estilo, con_pub)
    if (isTRUE(barras_p$cabe)) return(barras_p)
    y0 <- y + (rb$dy %||% (if (alto) 0.75 else 0.58)) + dy
    tope_fila <- rb$fila %||% (if (alto) 0.95 else if (h < 2.5) 0.42 else 0.5)   # 0.42: la cuadrícula de 2 x 2
    fila <- min(tope_fila, (fin - y0) * (if (alto) 0.95 else 0.9) / n)
    g <- min(.std_grosor(n, "categorias"), fila * 0.7)
    tope <- min(2.6, w * 0.45)
    nb <- .std_negrita_forzada("categorias")   # O8a: con «todas en negrita» el rótulo se mide con su negrita
    size <- if (max(.lam_ancho_tinta(espec$rotulos, .std_pt("rotulo_categoria"), nb)) + 0.3 > tope) 11 else .std_pt("rotulo_categoria")
    wlab <- min(tope, max(rb$wlab %||% 1.2, max(.lam_ancho_tinta(espec$rotulos, size, nb)) + 0.3))
    if (.lam_inicio_rige(x, w)) wlab <- .lam_inicio_columna(wlab, x, 0.12, rotulos = espec$rotulos, pt = size, bold = nb)$w   # a todo el ancho, uno sobre otro: el inicio común
    # Alto con la tinta medida: la estimación por carácter partía en dos «Secretario(a) académico(a)», que en la
    # lámina 193 del recetario cabe en una línea, y mandaba la cuadrícula entera a la ruta anterior.
    # Lo que debe caber en la fila es la tinta del rótulo (el cuadro menos sus 0.1 in de márgenes internos, que
    # `.lam_barras_h` centra en la fila): la lámina 162 deja «Departamento de Ciencias Contables» en dos líneas de
    # 11 pt dentro de una fila de 0.42 in. Medir el cuadro entero mandaba esa cuadrícula a la ruta anterior.
    altos <- vapply(espec$rotulos, function(r) .lam_alto_tinta(r, wlab, size, nb), 0)
    barras <- list(tipo = "barras", x = x, w = w, y0 = y0, fila = fila, g = g, wlab = wlab, size = size, receta = receta,
                   cabe = length(espec$largos) >= 1L && fila >= 0.3 && all(altos - 0.1 <= fila - 0.02))
    if (!is.null(barras_p)) barras <- barras_p   # con estilo, la regla anterior no vale: bajaría del piso y del tamaño común
    if (isTRUE(barras$cabe)) return(barras)
    # P3 (checklist-poblacion-y-filtro): en un panel ancho y bajo (el de abajo de la corona) las categorías que no caben
    # como filas van en columnas, como la lámina 68 del recetario: cifra encima, rótulo debajo.
    x_c <- x - sang; w_c <- w + 2 * sang
    if (w_c >= 6 && n <= 8L) {
      ybase <- y + h - 0.42; techo <- y + 0.55 + dy + 0.72
      paso <- (w_c - 1.2) / n
      rot_ok <- all(vapply(espec$rotulos, function(r) .lam_alto_tinta(r, paso * 0.56 + 0.8, .std_pt("rotulo_categoria"), TRUE) <= 0.42, TRUE))
      col <- list(tipo = "columnas", x0 = x_c + 0.6, ybase = ybase, wv = w_c - 1.2, hmax = ybase - techo,
                  cabe = ybase - techo >= 0.6 && rot_ok)
      # Las columnas que no caben no mandan el panel a su gráfico de respaldo si las barras compactas sí caben: el
      # respaldo dibujaba sin barra de fondo y con una columna de rótulos de ancho fijo (Gonzalo, 2026-12-20).
      if (!isTRUE(col$cabe) && is.null(barras_p)) {
        comp <- .lam_panel_barras_compactas(espec, barras, fin, w, h)
        if (!is.null(comp)) return(comp)
      }
      return(col)
    }
    if (!is.null(barras_p)) return(barras_p)   # ni ruta compacta
    return(.lam_panel_barras_compactas(espec, barras, fin, w, h) %||% barras)   # CCSS-24: grilla de seis (lamina_categorica.R)
  }
  if (!identical(espec$tipo, "escala") || NROW(espec$filas) < 1L || .lam_escala_en_filas(espec)) return(list(tipo = "escala", cabe = FALSE))
  # Escala: el likert compacto (likert_panel). El recetario lo pone 0.45 in bajo la pregunta con público y, sin
  # él, 0.35 en el panel ancho y 0.2 en los de media columna; la fila mide 0.85, 0.66 o 0.5 in según haya una,
  # dos o tres o más filas, y la barra el 58 % de la fila (0.5, 0.38 y 0.3 in en recetario_m2b.R).
  bloques <- .lam_panel_con_bloques(espec)
  libre <- is.null(receta) || isTRUE(receta$conserva_estilo)
  propia <- if (.lam_panel_escala_propia(espec, w, h, receta, estilo)) .lam_panel_escala_geo(espec, x, y, w, h, pregunta, publico, leyenda, estilo, dy)   # lamina_panel_escala.R
  if (isTRUE(propia$cabe)) return(propia)
  # La regla del recetario no escribe la afirmación de cada bloque de públicos: sin la geometría propia, no cabe.
  if (bloques) return(list(tipo = "escala", cabe = FALSE))
  filas <- espec$orden$aplicado %||% seq_len(NROW(espec$filas))
  n <- length(filas); y0 <- y + (if (con_pub) 0.45 else if (w > 7) 0.35 else 0.2) + dy
  rot <- espec$filas$rotulo[filas]
  wlab <- min(1.6, max(1.2, max(.lam_ancho_tinta(rot, 11, TRUE)) + 0.25))
  size_lab <- if (n >= 3L) 10.5 else 11
  ttb <- if (!is.null(espec$box$unidades)) .std_geom("columna_top_two_box") + 0.1 else 0
  # G5 (ola 2): la cabecera de la columna va bajo la pregunta, no encima (lamina_panel_cabecera_box.R).
  if (ttb > 0) y0 <- .lam_panel_y0_bajo_pregunta(y0, y, w, pregunta, con_pub, estilo$titulo_pt %||% .std_pt("pregunta"))
  ley <- espec$leyenda; filas_ley <- if (isTRUE(leyenda)) .lam_leyenda_filas(espec$categorias$rotulo[ley], w) else list()
  n_ley <- length(filas_ley); ley_cabe <- !isTRUE(leyenda) || isTRUE(attr(filas_ley, "plan")$cabe)
  disp <- fin - (y0 + 0.3) - (if (isTRUE(leyenda)) 0.15 + 0.3 * n_ley else 0.35)
  fila <- min(c(0.85, 0.66, 0.5)[min(n, 3L)], disp / n); g <- max(.std_piso_panel_in(), round(fila * 0.58, 2))   # piso de panel: 0,66 cm, como Contabilidad
  altos <- vapply(rot, function(r) .lam_alto_txt(r, wlab, size_lab, TRUE), 0)
  # Ola 3: `.lam_likert_panel` agranda la fila a `g + aire_cifra_chica` si alguna cifra chica sale encima de su barra; la
  # compuerta lo cuenta, o el panel «cabía» y se dibujaba más alto que su caja (la última fila bajo la leyenda compartida).
  wb <- w - wlab - 0.12 - ttb
  chica <- fila - g < .std_geom("aire_cifra_chica") &&
    any(vapply(filas, function(i) isTRUE(.lam_tiene_peq(.lam_escala_seg(espec, i), wb)), TRUE))
  fila_dib <- if (chica) g + .std_geom("aire_cifra_chica") else fila
  if (!is.null(estilo$escala)) { g <- min(g, estilo$escala$g); size_lab <- min(size_lab, estilo$escala[["pt"]]) }   # una letra y una barra por lámina
  cabe <- fila >= 0.4 && all(altos <= fila + 0.05) && ley_cabe && n * fila_dib <= disp + 1e-6   # la leyenda no sale del panel (O8b)
  # Sin lugar, o con enunciados que dejan una barra tan corta que sus cifras quedan fuera, la geometría de `.lam_panel_escala_geo`.
  if (libre && is.null(propia) && (!cabe || wb < .std_comp("panel_escala", "barra_min"))) {
    propia <- .lam_panel_escala_geo(espec, x, y, w, h, pregunta, publico, leyenda, estilo, dy)
    if (!cabe || isTRUE(propia$cabe)) return(propia)
  }
  list(tipo = "escala", filas = filas, y0 = y0, fila = fila, g = g, wlab = wlab, size_lab = size_lab, ttb = ttb, cabe = cabe)
}

#' Un panel de lámina mixta: pregunta, público y el gráfico que afirma su especificación
#'
#' @param leyenda Si `FALSE`, la escala no dibuja su leyenda (la pone la lámina, compartida).
#' @return El `y` donde terminó lo dibujado (para colocar una leyenda compartida debajo).
#' @keywords internal
.lam_panel_mixto <- function(lz, espec, x, y, w, h, pregunta = NULL, publico = NULL, leyenda = TRUE, receta = NULL, estilo = NULL) {
  if (!is.null(receta) && !isTRUE(receta$conserva_estilo)) estilo <- NULL
  if (!is.null(receta$lateral)) {
    # La tira (P4): el enunciado y su público en la columna izquierda; el gráfico a su derecha, sin encabezado.
    if (!is.null(pregunta) && nzchar(pregunta)) .lam_panel_titulo(lz, x, y, receta$lateral$w_titulo, pregunta, publico)
    q <- .lam_panel_lateral_rect(list(x = x, y = y, w = w, h = h, receta = receta))
    return(.lam_panel_mixto(lz, espec, q$x, q$y, q$w, q$h, NULL, NULL, leyenda, receta = utils::modifyList(receta, list(lateral = NULL)),
                            estilo = estilo))
  }
  .lam_panel_titulo(lz, x, y, w, pregunta, publico, size = estilo$titulo_pt %||% .std_pt("pregunta"), align = estilo$titulo_align %||% "left")
  geo <- .lam_panel_geo_dibujo(espec, x, y, w, h, pregunta, publico, leyenda, receta = receta, estilo = estilo)   # lamina_panel_ajustado.R
  if (identical(geo$tipo, "resumen")) return(.lam_rr_dibujar(lz, espec, geo))
  if (identical(geo$tipo, "gn")) return(.gn_dibujar(.gn_lienzo_nativo(lz), geo$espec, geo$caja))
  if (identical(geo$tipo, "ranking")) return(.lam_panel_ranking(lz, espec, geo))
  if (identical(geo$tipo, "escala_categorias")) return(.lam_escala_categorias_barras(lz, espec, 1L, geo$G))
  if (identical(geo$tipo, "dicotomia")) {
    d <- .lam_dicotomia_datos(espec)
    if (identical(.lam_estilo_dicotomia(espec), "barra_estandar")) {
      # La barra mide `geo$w` (el panel menos 0,8 in) y va centrada en el panel; su leyenda, en el mismo eje.
      return(.lam_dicotomia_estandar(lz, x + (w - geo$w) / 2, geo$y0, geo$w, d$rotulos, d$cifras, d$largos, if (isTRUE(geo$con_n)) d$n, g = geo$g,
                                     size = .std_pt("cifra"), cols = d$colores, x_ley = x, w_ley = w))   # G8: la cifra de la Sí/No a 14 pt, también en el panel
    }
    return(.lam_dicotomia(lz, x, geo$y0, geo$w, d$rotulos, d$cifras, d$largos, if (isTRUE(geo$con_n)) d$n, size = geo$size, g = geo$g,
                          cols = d$colores))   # ADR 0097: la paleta del usuario de la escala o la categórica
  }
  if (identical(geo$tipo, "barras")) {
    return(.lam_barras_h(lz, espec, geo$x, geo$y0, geo$w, wlab = geo$wlab, g = geo$g, fila = geo$fila, size = geo$size,
                         niveles = if (!is.null(p <- .lam_niveles_de(espec))) .lam_niveles_en(p, geo$wlab, geo$fila, geo$size)))
  }
  if (identical(geo$tipo, "circular")) return(.lam_panel_circular(lz, espec, geo))
  if (identical(geo$tipo, "columnas")) {
    .lam_columnas(lz, espec, x0 = geo$x0, ybase = geo$ybase, wv = geo$wv, hmax = geo$hmax, wrot = geo$wrot, casos = geo$casos %||% TRUE)
    return(invisible(geo$ybase + (geo$pie %||% 0.42)))
  }
  # `[["w"]]`: `$` completaría "w" con "wlab" en la geometría que no lo trae.
  yy <- .lam_likert_panel(lz, espec, x, geo$y0, geo[["w"]] %||% w, geo$filas, g = geo$g, fila = geo$fila, wlab = geo$wlab, size_lab = geo$size_lab,
                          aire = geo$aire, alinear = geo$alinear %||% "right", hueco = geo$hueco %||% 0.1, cab = geo[["cab"]] %||% 0.3,
                          bloques = geo$bloques)
  if (isTRUE(leyenda)) {
    xb <- x + geo$wlab + 0.12; wb <- w - geo$wlab - 0.12 - geo$ttb
    ley <- espec$leyenda
    yy <- .lam_leyenda_panel(lz, yy + 0.03, espec$categorias$rotulo[ley], espec$categorias$color[ley],
                             centro = if (isTRUE(geo$ancha)) .std_geom("ancho") / 2 else xb + wb / 2, x0 = x, x1 = x + w)
  }
  invisible(yy)
}

#' Lámina de tres o cuatro gráficos con las disposiciones del recetario
#'
#' Dos paneles de escala en la misma fila y con la misma escala comparten una sola leyenda, centrada en la
#' lámina al pie de los paneles (lámina «Tutoría y misión institucional»).
#' @param especs Especificaciones por ranura, en el orden de `.lam_mixta_geo(tipo)$paneles`.
#' @param preguntas,publicos Encabezado de cada panel (o `NULL`).
#' @return Lista con `doc` y `partes`, o `NULL` si `tipo` no es una disposición mixta del recetario.
#' @keywords internal
.lam_laminas_mixta <- function(doc, especs, tipo, preguntas, publicos = NULL, titulo, ante = NULL, base = NULL, folio = NULL,
                               sub = NULL, layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc,
                               respaldo = NULL) {
  corto <- .lam_inicio_corto_comun(especs); on.exit(options(corto), add = TRUE)   # uno sobre otro, los dos empiezan igual (lamina_inicio.R)
  force(folio)
  geo <- .lam_mixta_geo(tipo)
  if (is.null(geo)) return(NULL)   # disposición sin geometría del recetario: quien llama sigue con la ruta anterior
  especs <- .lam_mixta_sin_titulo_repetido(especs, c(titulo, sub), preguntas)
  geo <- .lam_mixta_geo_bajo_titulo(geo, titulo, sub)   # CCSS-25: un título de tres líneas no pisa los paneles (lamina_mixtas_titulo.R)
  .LAM_RR_PIE$notas <- NULL
  doc <- officer::add_slide(doc, layout = layout, master = master)
  # Gonzalo, 2026-10-14: las láminas de población ya no llevan el ícono del público en la cabecera; la cabecera es la
  # de cualquier lámina de varios gráficos (antetítulo y título desde el margen).
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  # v7.11, lámina 9: en las láminas de población las barras de una serie van sobre su pista hasta el 100% (lamina_barras_pista.R).
  if (grepl("^poblacion", tipo)) especs <- lapply(especs, function(e) { if (is.list(e) && identical(e$tipo, "categorica")) e$en_poblacion <- TRUE; e })
  compartida <- .lam_mixta_compartida(especs, geo$paneles)
  # Ítems 18–20: un estilo para toda la lámina y, si hace falta, el alto repartido entre sus dos filas (lamina_perfil_panel.R).
  plan <- .lam_perfil_plan(especs, geo, preguntas, publicos %||% vector("list", length(especs)), compartida, titulo = titulo, sub = sub)
  geo$paneles <- plan$geo$paneles; geo$filetes <- plan$geo$filetes; estilo <- plan$estilo
  P <- geo$paneles
  fines <- numeric(length(P))
  cifras <- which(vapply(especs, .lam_es_cifra, TRUE))
  iconos <- list()
  # Las cifras de una misma fila van juntas en una banda (detalles a la misma altura y sus separadores); una cifra sola en
  # su fila (la columna lateral del tipo 21) se dibuja a 34 pt, como `cifra()` del recetario.
  for (y in unique(vapply(P[cifras], `[[`, 0, "y"))) {
    fila <- cifras[vapply(P[cifras], `[[`, 0, "y") == y]
    p1 <- P[[fila[1]]]; pn <- P[[fila[length(fila)]]]
    # Las láminas de composición del recetario (21 y 22) dibujan la pieza `cifra()` con su tamaño y su calle (K15).
    b <- .lam_cifras_banda(lz, pulso_cifras(lapply(especs[fila], `[[`, "item")), p1$x, p1$y, pn$x + pn$w - p1$x,
                           size = geo$cifras$valor_pt %||% (if (length(fila) == 1L) .std_pt("cifra_destacada") else NULL),
                           pieza = if (!is.null(geo$cifras)) .std_valor("ppt", "geometria", "cifra_pieza"), calle = geo$cifras$calle)
    iconos <- c(iconos, b$iconos); fines[fila] <- p1$y + b$alto
  }
  n_cifras <- length(lz$formas)
  graficos <- list(); rangos <- vector("list", length(P))
  nativos <- setdiff(seq_along(P), c(cifras, which(lengths((respaldo %||% list())[seq_along(P)]) > 0L)))
  geo_de <- function(k) {
    p <- P[[k]]
    if (!is.null(p$receta$lateral)) return(NULL)
    .lam_panel_geo(especs[[k]], p$x, p$y, p$w, p$h, preguntas[[k]] %||% NULL, (publicos %||% list())[k][[1]] %||% NULL, !compartida[k],
                   receta = p$receta, estilo = if (is.null(p$receta) || isTRUE(p$receta$conserva_estilo)) estilo)
  }
  especs <- .lam_ranking_parejas(especs, P, nativos, geo_de)
  especs <- .lam_barras_cifra_juntas(especs, nativos, geo_de)   # la cifra, en el mismo lugar en las barras de la lámina (lamina_barras_pista.R)
  for (k in setdiff(seq_along(P), cifras)) {
    p <- P[[k]]
    if (!is.null((respaldo %||% list())[k][[1]])) {
      # P4: el panel que no cabe en piezas nativas lleva su enunciado y, debajo, su gráfico (editable, como en el marco).
      graficos[[length(graficos) + 1L]] <- c(.lam_mixta_respaldo_caja(lz, p, preguntas[[k]] %||% NULL, (publicos %||% list())[k][[1]] %||% NULL, respaldo[[k]],
                                                                      estilo = estilo), k = k, pregunta = preguntas[[k]])
      next
    }
    n0 <- length(lz$formas)
    fines[k] <- .lam_panel_mixto(lz, especs[[k]], p$x, p$y, p$w, p$h, preguntas[[k]] %||% NULL,
                                 (publicos %||% list())[k][[1]] %||% NULL, leyenda = !compartida[k], receta = p$receta, estilo = estilo)
    rangos[[k]] <- .lam_piezas_desde(lz, n0)
  }
  fines <- .lam_mixta_centrar(lz, P, rangos, fines, fijos = vapply(seq_along(P), function(k) !is.null(especs[[k]]$pareja), TRUE))   # lamina_mixtas_centrado.R
  if (isTRUE(geo$cifra_centrada) && !length(iconos)) .lam_cifra_centrar(lz, seq_len(n_cifras), unlist(rangos))   # lamina_cifras_graficos.R
  n0 <- length(lz$formas)
  if (any(compartida)) .lam_mixta_leyenda_compartida(lz, especs, P, compartida, respaldo, fines)   # G7 (ola 2)
  ley <- .lam_piezas_desde(lz, n0)
  ley <- c(ley, unlist(lapply(rangos, function(r) r[vapply(r, function(i) grepl('name="leyenda', lz$formas[[i]]), TRUE)])))
  geo$filetes <- .lam_filetes_sin_leyenda(geo$filetes, lz, ley, fin_contenido = max(fines))
  for (f in geo$filetes) {
    if (identical(f$tipo, "v")) .lam_separador_v(lz, f$x, f$y0, f$y1) else .lam_separador_h(lz, f$x0, f$x1, f$y)
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:mixta")
  mini <- .lam_miniaturas_de_paneles(doc, graficos)   # achicados en piezas nativas, con una escala (lamina_miniatura_nativa.R)
  doc <- mini$doc
  for (g in graficos[!mini$hechos]) doc <- officer::ph_with(doc, rvg::dml(ggobj = g$p, bg = "transparent", fonts = list(sans = .std_pt("fuente"))),
                                                           location = officer::ph_location(left = g$x, top = g$y, width = g$w, height = g$h, newlabel = "mixta:respaldo"))
  doc <- .lam_cifras_iconos(doc, iconos)
  doc <- .lam_pie(doc, .lam_rr_pie_menos_filas(base), folio)   # una ranura de resumen con filas de menos lo dice (lamina_resumen_ranura.R)
  list(doc = por_lamina(doc), partes = 1L)
}

#' ¿Qué paneles comparten leyenda? Paneles de escala con la misma escala en la misma fila (mismo y)
#' @keywords internal
.lam_mixta_compartida <- function(especs, P) {
  es_escala <- vapply(especs, function(e) identical(e$tipo, "escala"), TRUE)
  compartida <- rep(FALSE, length(P))
  for (y in unique(vapply(P, `[[`, 0, "y"))) {
    k <- which(vapply(P, `[[`, 0, "y") == y & es_escala)
    if (length(k) >= 2L && .lam_paneles_misma_escala(especs[k])) compartida[k] <- TRUE
  }
  compartida
}

#' Pregunta y público de cada panel
#'
#' La pregunta sale del título del gráfico o de la etiqueta de su variable; el público («178 respuestas») son
#' los que respondieron (no las marcas de una selección múltiple) y se nombra sólo en un panel de un público.
#' @param titulo Título de la lámina, y su subtítulo si lleva: con un solo gráfico (el que va con su texto o con una cifra al
#'   lado), la pregunta que ya es uno de los dos no se escribe otra vez sobre él. Con varios, cada panel conserva la suya: es lo que los distingue.
#' @keywords internal
.lam_mixta_encabezados <- function(especs, els = NULL, titulo_de_var = NULL, titulo = NULL) {
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  preguntas <- lapply(seq_along(especs), function(k) {
    el <- if (length(els) >= k) els[[k]] else NULL
    if (is.null(el) || .lam_es_cifra(especs[[k]])) return(NULL)
    .lam_panel_pregunta(especs[[k]], texto(el$overrides$titulo) %||% texto(el$title_slide) %||%   # sin título, su única afirmación (lamina_panel_grupos.R)
      (if (is.function(titulo_de_var) && !is.null((el <- .gn_con_pregunta(el))$var)) texto(tryCatch(.plan_titulo_corto(titulo_de_var, el), error = function(e) NULL))) %||% "")
  })
  solo <- which(!vapply(especs, .lam_es_cifra, TRUE))
  if (length(solo) == 1L && .lam_mismo_texto_alguno(preguntas[[solo]], titulo)) preguntas[[solo]] <- ""
  publicos <- lapply(especs, function(e) {
    if (is.null(e) || .lam_es_cifra(e) || identical(e$tipo, "respaldo")) return(NULL)
    n <- .espec_n_base(e)
    if (is.finite(n) && n > 0) paste(format(round(n), big.mark = ",", trim = TRUE), "respuestas") else NULL
  })
  list(preguntas = preguntas, publicos = publicos)
}

#' Una barra apilada de una sola pregunta sin enunciado no lleva a su lado el nombre interno de la variable
#' @keywords internal
.lam_escala_sin_codigo <- function(espec, el) {
  if (is.list(espec) && identical(espec$tipo, "escala") && NROW(espec$filas) == 1L && length(unlist(el$var %||% el$vars)) == 1L)
    espec$filas$rotulo <- .rotulo_sin_codigo(espec$filas$rotulo, el$var %||% el$vars, donde = NULL)
  espec
}

#' La única afirmación de una escala no se escribe junto a su barra si ya se lee encima
#'
#' Encima está la pregunta de su panel o, con un solo gráfico, el título o el subtítulo de la lámina. La barra toma el ancho de esa columna (`.lam_panel_escala_geo`), como en la lámina de la escala sola.
#' @keywords internal
.lam_mixta_sin_titulo_repetido <- function(especs, titulos, preguntas = NULL) {
  solo <- sum(!vapply(especs, .lam_es_cifra, TRUE)) == 1L
  for (k in seq_along(especs)) {
    e <- especs[[k]]
    if (!is.list(e) || !identical(e$tipo, "escala") || NROW(e$filas) != 1L) next
    encima <- c(if (length(preguntas) >= k) preguntas[[k]], if (solo) titulos)
    if (.lam_mismo_texto_alguno(e$filas$rotulo[1], encima)) especs[[k]]$filas$rotulo <- ""
  }
  especs
}

#' ¿El gráfico cabe en su panel con la geometría del recetario? (la misma que dibuja `.lam_panel_mixto`)
#' @keywords internal
.lam_mixta_cabe <- function(espec, p, pregunta = NULL, publico = NULL, leyenda = TRUE, estilo = NULL) {
  if (.lam_es_cifra(espec)) return(TRUE)
  if (is.null(espec)) return(FALSE)
  if (!is.null(p$receta$lateral)) {
    q <- .lam_panel_lateral_rect(p)
    return(isTRUE(.lam_panel_geo(espec, q$x, q$y, q$w, q$h, NULL, NULL, leyenda, receta = p$receta, estilo = estilo)$cabe))
  }
  isTRUE(.lam_panel_geo(espec, p$x, p$y, p$w, p$h, pregunta, publico, leyenda, receta = p$receta, estilo = estilo)$cabe)
}

#' ¿La lámina mixta se compone con piezas nativas? Cada ranura trae su especificación y cabe en su panel
#' @keywords internal
.lam_compositor_aplica_mixta <- function(ps, slide = NULL, tipo, els = NULL, titulo_de_var = NULL) {
  if (identical((slide$meta %||% list())$motor_nativo, FALSE)) return(FALSE)
  op <- .lam_partir_opcion(slide); on.exit(options(op), add = TRUE)   # "Una sola lámina" (lamina_partir_composicion.R)
  geo <- .lam_mixta_geo(tipo)
  if (is.null(geo) || length(ps) != length(geo$paneles)) return(FALSE)
  especs <- lapply(ps, .lam_espec_de)
  if (sum(vapply(especs, .lam_es_cifra, TRUE)) > 5L) return(FALSE)
  # P4 (checklist-poblacion-y-filtro): un panel que no cabe en piezas nativas va con su gráfico dentro del panel
  # (`.lam_mixta_respaldo`), así que la lámina se compone igual. Sólo si NINGÚN panel cabe se queda en la ruta anterior.
  # Aunque ninguno quepa, si todos tienen su lámina nativa la composición sale partida o con los paneles achicados en
  # piezas nativas (lamina_partir_composicion.R, lamina_miniatura_nativa.R), nunca por la ruta anterior.
  any(.lam_mixta_caben(especs, geo, els, titulo_de_var)) ||
    all(vapply(ps, function(p) isTRUE(tryCatch(.lam_compositor_aplica(p, slide), error = function(e) FALSE)), TRUE))
}

#' Qué paneles caben en piezas nativas (el resto va con su gráfico de respaldo)
#' @keywords internal
.lam_mixta_caben <- function(especs, geo, els = NULL, titulo_de_var = NULL, enc = NULL, titulo = NULL, sub = NULL) {
  corto <- .lam_inicio_corto_comun(especs); on.exit(options(corto), add = TRUE)   # uno sobre otro, los dos empiezan igual (lamina_inicio.R)
  # `enc`: los encabezados que la lámina dibujará (sin el público que G9/D3 quitan); sin ellos, los de cada gráfico.
  enc <- enc %||% .lam_mixta_encabezados(lapply(especs, function(e) e %||% list(tipo = "respaldo")), els, titulo_de_var, c(titulo, sub))
  compartida <- .lam_mixta_compartida(lapply(especs, function(e) e %||% list(tipo = "respaldo")), geo$paneles)
  # Con el estilo y la geometría que dibujará la lámina (ítems 18–20, lamina_perfil_panel.R).
  especs <- .lam_mixta_sin_titulo_repetido(especs, c(titulo, sub), enc$preguntas)
  # Con el título, la geometría que dibujará la lámina (bajo su título y, si hace falta, estirada: lamina_perfil_alto.R).
  if (!is.null(titulo)) geo <- .lam_mixta_geo_bajo_titulo(geo, titulo, sub)
  .lam_perfil_plan(especs, geo, enc$preguntas, enc$publicos, compartida, titulo = titulo, sub = sub)$caben
}

#' Una lámina mixta del plan, en nativo (enganche de la composición y de `paneles_4`)
#'
#' La pregunta de cada panel sale del título del gráfico o de la etiqueta de su variable; el público
#' («178 respuestas») se nombra cuando el panel es de un solo público. La base de la lámina reúne las notas
#' al pie de los gráficos si la lámina no trae la suya.
#' @keywords internal
.lam_composicion_mixta <- function(doc, tipo, rendered, els, slide, titulo_de_var = NULL, base = NULL, solo_base_declarada = FALSE,
                                   redibujar = NULL) {
  op_una <- .lam_partir_opcion(slide); on.exit(options(op_una), add = TRUE)   # "Una sola lámina" (lamina_partir_composicion.R)
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  slots <- slide$slots %||% list()
  base <- if (isTRUE(solo_base_declarada)) texto(base) else
    texto(base) %||% (if (is.character(slots$base)) texto(slots$base) else if (inherits(slots$base, "ppt_element_text")) texto(slots$base$text)) %||%
      (if (is.character(slots$footer)) texto(slots$footer))   # población de cinco y seis: su base se llama `footer`
  # La base que escribió el analista en la lámina manda si la lámina se parte (lamina_partir_composicion.R); la que llega
  # calculada por quien llama (exclusiones, bases por gráfico) se rehace para cada parte.
  base_declarada <- if (!isTRUE((slide$meta %||% list())$suppress_base_placeholder))
    (if (is.character(slots$base)) texto(slots$base) else if (inherits(slots$base, "ppt_element_text")) texto(slots$base$text)) %||%
      (if (is.character(slots$footer)) texto(slots$footer))
  especs <- lapply(seq_along(rendered), function(k) {
    e <- .lam_escala_sin_codigo(.lam_espec_de(rendered[[k]]), els[[k]])
    if (identical(slide$.slide_type, "resumen_publico")) e <- .lam_resumen_publico_un_tono(e)
    if (identical(els[[k]]$.element_type, "barras_multiapiladas") && identical(els[[k]]$modo %||% "var", "var")) e <- .espec_ordenar_filas(e, els[[k]])
    # P2: la cifra que sale de un indicador numérico dice qué mide (el título del gráfico o su pregunta), no «Media».
    if (.lam_es_cifra(e) && isTRUE(e$item$desde_numerico)) {
      q <- .lam_mixta_encabezados(list(list(tipo = "numerico")), list(els[[k]]), titulo_de_var)$preguntas[[1]]
      if (!is.null(q) && nzchar(q)) e$item$rotulo <- q
      # D6: la cifra lleva su unidad, como el recetario («22 años»): si el valor es sólo número y la pregunta la dice entre
      # paréntesis al final («Edad (años)»), la unidad pasa al valor y sale del rótulo.
      u <- regmatches(e$item$rotulo, regexec("^(.*?)\\s*\\(([^()]{1,20})\\)\\s*$", e$item$rotulo))[[1]]
      if (length(u) == 3L && grepl("^[0-9.,]+$", e$item$valor)) {
        e$item$valor <- paste(e$item$valor, u[3]); e$item$rotulo <- u[2]
      }
    }
    e
  })
  # Población (base por gráfico, reporte_plan_base_por_grafico.R): cada panel ya nombra su público y la lámina sólo
  # lleva la base que el analista declaró; juntar las notas de los cuatro paneles volvía a darles un denominador común.
  if (is.null(base) && !isTRUE(solo_base_declarada)) {
    # Las notas de los gráficos: la de la ruta de composición (nota_pie) o la que trae la espec (caption del ggplot).
    bases <- .lam_mixta_notas(especs, els)
    bases <- .lam_bases_sin_repetir(bases)
    bases <- .lam_mixta_solo_base_principal(bases, especs, els)   # v7.23, ítem 5 (lamina_mixtas_base_principal.R)
    base <- if (length(bases)) .lam_bases_unir(bases) else NULL   # Q5: «Base: 115 docentes y 279 estudiantes»
  }
  titulo <- texto(slots$title %||% slide$title) %||% ""; sub <- texto(slots$subtitle)
  enc <- .lam_mixta_encabezados(especs, els, titulo_de_var, c(titulo, sub))
  # G9 (Gonzalo, 2026-10-13): si todos los gráficos son del mismo público con el mismo n, el n de cada panel repite lo
  # que ya dice la base de la lámina; basta con la de la esquina del documento.
  # Si el analista ocultó la base de la lámina, cada panel conserva la suya: sin ella no quedaría ninguna.
  publicos_todos <- enc$publicos
  if (!isTRUE((slide$meta %||% list())$suppress_base_placeholder) && .lam_mixta_publico_comun(especs, els)) {
    enc$publicos <- lapply(enc$publicos, function(x) NULL)
    if (is.null(base)) {
      notas <- .lam_mixta_notas(especs, els)
      if (length(notas) == 1L) base <- notas
    }
  }
  # v7.23, ítem 5: el panel cuyo n es el de la base de la lámina no lo repite; el que difiere conserva su «55 respuestas».
  if (!isTRUE((slide$meta %||% list())$suppress_base_placeholder)) enc$publicos <- .lam_mixta_publicos_sin_base(enc$publicos, especs, base)
  # D3 (checklist-poblacion-y-filtro, Gonzalo 2026-10-14: «que cada gráfico pueda permitir si incluye o no su base»): el
  # gráfico decide si su panel dice «172 respuestas» bajo el enunciado; sin decidir, la regla G9 de arriba.
  for (k in seq_along(els)) {
    mp <- (els[[k]]$overrides %||% list())$mostrar_publico
    if (isTRUE(mp)) enc$publicos[[k]] <- publicos_todos[[k]] else if (identical(mp, FALSE)) enc$publicos[k] <- list(NULL)
  }
  ajuste <- .lam_resumen_publico_ajuste(especs, slide, els, titulo_de_var, enc, titulo, sub)   # lamina_resumen_publico.R
  if (ajuste$dividir) { slide$meta$una_lamina <- FALSE; options(prosecnur.lam_una_lamina = FALSE) }
  op_anchos <- options(prosecnur.lam_resumen_anchos = ajuste$anchos); on.exit(options(op_anchos), add = TRUE)
  base0 <- base
  base <- .lam_rr_pie(base, especs)   # ADR 0139: base por grupo, sentido y regla de los gráficos de resumen (lamina_resumen_ranura.R)
  # O1 (ola 3): el respaldo se dibuja con su cajón real y su nota de diferencias va al pie (lamina_mixtas_respaldo_alto.R).
  r <- .lam_mixta_respaldos(especs, tipo, rendered, els, titulo_de_var, enc, titulo, redibujar, base_lamina = base, sub = sub)
  if (.lam_partir_hay_respaldo(r$respaldo)) {   # el panel que no cabe no va achicado: la lámina se parte (lamina_partir_composicion.R)
    partida <- .lam_partir_composicion(doc, tipo, rendered, els, slide, titulo_de_var, base = base0, declarada = base_declarada)
    if (!is.null(partida)) return(partida)
  }
  # La cobertura por categorías redibujada con su cajón elige con él cuántas bases enteras caben: el pie dice las suyas.
  base <- .lam_cobcat_pie_respaldos(base0, base, especs, r$respaldo)
  viejo <- options(prosecnur.lam_reserva_pie = r$reserva,
                   prosecnur.lam_miniatura_ctx = list(rendered = rendered, els = els, slide = slide, titulo_de_var = titulo_de_var, titulo = titulo))
  on.exit(options(viejo), add = TRUE)
  .lam_laminas_mixta(doc, especs, tipo, enc$preguntas, enc$publicos, respaldo = r$respaldo, titulo = titulo, sub = sub,
                     ante = texto((slide$meta %||% list())$antetitulo), base = base, folio = length(doc) + 1L,
                     por_lamina = if (is.null(r$nota)) function(d) d else function(d) .lam_nota_sig_dibujar(d, r$nota))$doc
}

#' ¿Todos los gráficos de la lámina son del mismo público con el mismo n? (dos o más, sin contar las cifras sueltas)
#'
#' El público sale de la base de la referencia (`docentes$p3`); en un estudio de una base no hay prefijo y todos
#' comparten la misma.
#' @keywords internal
.lam_mixta_publico_comun <- function(especs, els = NULL) {
  graficos <- which(!vapply(especs, .lam_es_cifra, TRUE))
  if (length(graficos) < 2L) return(FALSE)
  ns <- vapply(especs[graficos], function(e) suppressWarnings(as.numeric(.espec_n_base(e))), 0)
  if (any(!is.finite(ns)) || length(unique(round(ns))) != 1L) return(FALSE)
  fuente <- function(el) {
    ref <- as.character(unlist(el$var %||% el$vars %||% ""))[1]
    if (is.na(ref) || !grepl("$", ref, fixed = TRUE)) "" else .base_nombre_visible(sub("\\$.*$", "", ref))
  }
  fuentes <- vapply(els[graficos[graficos <= length(els)]], fuente, "")
  length(unique(fuentes)) <= 1L
}

#' Bases de los gráficos de una lámina, sin repetir la misma
#'
#' «Base: 200» se descarta si otra dice «Base: 200 respuestas» (la contiene como prefijo de palabras enteras);
#' bases de públicos distintos con el mismo n («Base: 200 docentes», «Base: 200 estudiantes») y notas sin cifras
#' se conservan todas. Antes se comparaban sólo los dígitos y se perdían en silencio (verificador de N3).
#' @keywords internal
.lam_bases_sin_repetir <- function(bases) {
  bases <- unique(bases[!is.na(bases) & nzchar(bases)])
  if (length(bases) < 2L) return(bases)
  contenida <- vapply(seq_along(bases), function(i) {
    any(vapply(seq_along(bases)[-i], function(j) {
      b <- bases[i]; c <- bases[j]
      nchar(c) > nchar(b) && startsWith(c, b) && grepl("^[[:space:][:punct:]]", substr(c, nchar(b) + 1L, nchar(c)))
    }, TRUE))
  }, TRUE)
  bases <- bases[!contenida]
  # «Base: 172 estudiantes» y «Base: 172 respuestas» dicen lo mismo con dos unidades (la torta no sabe del público):
  # se queda la que nombra al público (checklist-poblacion-y-filtro, P1).
  generica <- grepl("^Base:\\s*[0-9.,]+\\s+respuestas\\.?$", bases)
  num <- function(b) sub("^Base:\\s*([0-9.,]+).*$", "\\1", b)
  repetida <- generica & vapply(seq_along(bases), function(i) any(!generica[-i] & num(bases[-i]) == num(bases[i])), TRUE)
  bases[!repetida]
}


#' P4: el panel de respaldo —enunciado arriba (o a la izquierda en la tira) y el rectángulo donde va su gráfico—
#' @return Lista con el gráfico sin título ni pie (la lámina los escribe) y su rectángulo.
#' @keywords internal
.lam_mixta_respaldo_caja <- function(lz, p, pregunta, publico, grafico, estilo = NULL) {
  if (!is.null(p$receta)) estilo <- NULL
  lateral <- p$receta$lateral
  if (!is.null(lateral)) {
    if (!is.null(pregunta) && nzchar(pregunta)) .lam_panel_titulo(lz, p$x, p$y, lateral$w_titulo, pregunta, publico)
    q <- .lam_panel_lateral_rect(p); y0 <- q$y; x0 <- q$x; w0 <- q$w; h0 <- q$h
  } else {
    y_fin <- .lam_panel_titulo(lz, p$x, p$y, p$w, pregunta, publico, size = estilo$titulo_pt %||% .std_pt("pregunta"),
                               align = estilo$titulo_align %||% "left")
    x0 <- p$x; w0 <- p$w; y0 <- y_fin + 0.1; h0 <- p$y + p$h - y0
  }
  # Sin título, subtítulo ni pie: el panel tiene su enunciado y la lámina su base (antes se repetía «Base: …» dentro).
  # G6: el lienzo dibuja su título y su subtítulo como capas de texto, que `labs()` no alcanza (lamina_titulo_lienzo.R).
  grafico <- .lienzo_sin_encabezado(grafico, textos = pregunta)
  g <- tryCatch(grafico + ggplot2::labs(title = NULL, subtitle = NULL, caption = NULL) +
                  ggplot2::theme(plot.caption = ggplot2::element_blank(), plot.title = ggplot2::element_blank(),
                                 plot.subtitle = ggplot2::element_blank()), error = function(e) grafico)
  w1 <- max(0.5, w0); h1 <- max(0.5, h0)
  list(p = .lam_mixta_respaldo_cifras(g, w1, h1, estilo), x = x0, y = y0, w = w1, h = h1)
}

#' Las cifras y el grosor del gráfico de respaldo, al estándar de los paneles nativos de su lámina
#'
#' El gráfico de respaldo nace con el tamaño de cifra del preset (14 pt) y reparte sus barras en el alto de la caja, así que
#' junto a los paneles nativos (cifra de 12 pt, barra de `.std_grosor()` acotada a 0,7 de la fila) se ve con cifras más grandes,
#' montadas sobre barras más delgadas. Aquí sólo se cambia el tamaño y la posición de las cifras (12 pt, negrita, azul, a la
#' derecha del extremo de su barra; dentro del extremo, en blanco, si afuera no caben) y el grosor de las barras (el de la
#' receta nativa, sin pasar de 0,7 de la fila). No toca valores, orden ni denominadores.
#' @param g Gráfico de la caja (`ggplot` de lienzo con panel de barras `geom_rect` y sus cifras).
#' @param w,h Medidas de la caja en pulgadas (las del `ph_location`).
#' @return El mismo gráfico con las cifras y las barras ajustadas, o el original si no tiene esa estructura.
#' @keywords internal
.lam_mixta_respaldo_cifras <- function(g, w, h, estilo = NULL) {
  # tryCatch: la estructura del lienzo (gtable, panel, rect y texto de grid) depende de ggplot2; si cambia o el gráfico no es
  # de barras, el respaldo sale como llegó (legible) en vez de tumbar la lámina.
  tryCatch({
    ly <- g$layers[[1]]
    gt <- ly$geom_params$grob
    if (!inherits(ly$geom, "GeomDrawGrob") || !inherits(gt, "gtable")) return(g)
    ip <- which(gt$layout$name == "panel")
    if (length(ip) != 1L) return(g)
    pn <- gt$grobs[[ip]]
    nm <- grid::childNames(pn)
    nr <- nm[grepl("^geom_rect", nm)]; nt <- nm[grepl("^GRID\\.text", nm)]
    if (length(nr) != 1L || length(nt) != 1L) return(g)
    r <- grid::getGrob(pn, nr); tx <- grid::getGrob(pn, nt)
    nb <- length(r$height)
    nl <- length(tx$label)
    if (nb < 1L || nl < 1L || nl > nb) return(g)
    # Medidas reales del panel en pulgadas: se miden dibujando el lienzo en un dispositivo nulo del tamaño de la caja (sólo se leen longitudes; la falta de Arial en `pdf()` avisa y no cambia la medida).
    grDevices::pdf(NULL, width = w, height = h); on.exit(grDevices::dev.off(), add = TRUE)
    suppressWarnings({ grid::grid.newpage(); grid::grid.draw(ggplot2::ggplotGrob(g)); grid::grid.force() })
    ls <- grid::grid.ls(viewports = TRUE, print = FALSE)
    i <- which(grepl("^geom_rect\\.rect", ls$name))
    if (!length(i)) return(g)
    grid::downViewport(sub("^ROOT::", "", ls$vpPath[i[1]]), strict = FALSE)
    pw <- grid::convertWidth(grid::unit(1, "npc"), "in", valueOnly = TRUE)
    ph <- grid::convertHeight(grid::unit(1, "npc"), "in", valueOnly = TRUE)
    nat <- function(u) as.numeric(u)
    h0 <- nat(r$height); y_top <- nat(r$y); x0 <- nat(r$x); w0 <- nat(r$width)
    centro <- y_top - h0 / 2
    # Una apilada pone sus segmentos en la misma fila: el paso entre filas sería 0 y las barras quedarían sin grosor.
    if (anyDuplicated(round(centro, 6))) return(g)
    paso <- if (nb > 1L) min(abs(diff(sort(centro)))) * ph else Inf
    # Con el estilo de la lámina (lamina_perfil_panel.R), el grosor de sus barras nativas mientras deje aire entre barras.
    grosor <- if (!is.null(estilo$grosor_in)) min(estilo$grosor_in, if (is.finite(paso)) max(0.7 * paso, paso - .std_comp("perfil", "aire_fila")) else Inf) else
      min(.std_grosor(nb, "categorias"), if (is.finite(paso)) 0.7 * paso else Inf)
    nh <- grosor / ph
    r$height <- grid::unit(rep(nh, nb), "native"); r$y <- grid::unit(centro + nh / 2, "native")
    size <- estilo$rotulo_pt %||% min(12, .std_pt("cifra"))   # la cifra de los paneles nativos de la lámina
    ancho_txt <- vapply(as.character(tx$label), function(l) .lam_ancho_tinta(l, size, TRUE), 0)
    # Cada cifra va con su barra por la fila (una barra en cero o sin etiqueta no tiene cifra).
    ib <- vapply(nat(tx$y), function(yy) which.min(abs(centro - yy)), 1L)
    fin <- (x0[ib] + w0[ib]) * pw
    fuera <- fin + 0.06 + ancho_txt + 0.02 <= pw
    tx$x <- grid::unit(ifelse(fuera, (fin + 0.06) / pw, (fin - 0.06) / pw), "native")
    tx$hjust <- ifelse(fuera, 0, 1)
    tx$gp$fontsize <- rep(size, nl)
    tx$gp$col <- ifelse(fuera, .std_color("azul"), "#FFFFFF")
    tx$gp$font <- stats::setNames(rep(2L, nl), rep("bold", nl))
    pn <- grid::setGrob(grid::setGrob(pn, nr, r), nt, tx)
    gt$grobs[[ip]] <- pn
    g$layers[[1]]$geom_params$grob <- gt
    g
  }, error = function(e) g)
}
