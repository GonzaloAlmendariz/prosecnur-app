# =============================================================================
# lamina_categorica.R — categóricas del recetario dibujadas desde la especificación (ADR 0093, N3)
# =============================================================================
#
# Columnas verticales de un color para la pregunta categórica (recetario_m3a.R:6-18, lámina 68) y barras
# horizontales para la de una serie (`barras_h()`, recetario.R:182-209, lámina 73). Las cifras salen de
# `preparar_categorica()`; aquí sólo se ubican.

#' Columnas verticales: eje tenue, columna navy, cifra de 16 pt encima, «N <público>» de 10 pt y rótulo debajo
#' @keywords internal
.lam_columnas <- function(lz, espec, x0, ybase, wv, hmax = 3.4, unidad_n = "respuestas", wrot = NULL, casos = TRUE) {
  n_ <- length(espec$largos); if (!n_) return(invisible(lz))
  paso <- wv / n_; wcol <- paso * 0.56; wrot <- wrot %||% (wcol + 0.8)   # `wrot`: el rótulo dentro de su paso (lamina_columnas_panel.R)
  esc <- max(espec$largos) * 1.1
  azul <- .std_color("azul"); tenue <- .std_color("texto_tenue")
  cols <- .espec_colores_de(espec)   # ADR 0097: la paleta del usuario, si la espec la trae; si no, navy
  .lam_caja(lz, x0 - 0.1, ybase, wv + 0.2, 0.012, tenue, nombre = "eje")
  for (k in seq_len(n_)) {
    hk <- if (esc > 0) hmax * espec$largos[k] / esc else 0
    xk <- x0 + (k - 1) * paso + (paso - wcol) / 2
    elegidas <- espec$resaltar %||% character(0)
    fill <- if (length(elegidas)) (if (espec$rotulos[k] %in% elegidas) azul else .std_color("tenue")) else if (is.null(cols)) azul else cols[k]
    if (hk > 0.004) .lam_caja(lz, xk, ybase - hk, wcol, hk, fill, nombre = "columna")
    .lam_txt(lz, espec$cifras[k], xk - 0.3, ybase - hk - 0.42, wcol + 0.6, 0.36, 16, azul, bold = TRUE, align = "center", nombre = "cifra")
    nk <- .espec_casos(espec)[k]   # casos sin ponderar (contrato base-sin-ponderar F6)
    if (isTRUE(casos) && is.finite(nk)) {
      .lam_txt(lz, .lam_n_con_unidad(nk, unidad_n), xk - 0.4, ybase - hk - 0.68,
               wcol + 0.8, 0.26, .std_pt("n"), tenue, align = "center", nombre = "n")
    }
    .lam_txt(lz, espec$rotulos[k], xk + (wcol - wrot) / 2, ybase + 0.1, wrot, max(0.3, .lam_alto_txt(espec$rotulos[k], wrot, .std_pt("rotulo_categoria"), TRUE)), .std_pt("rotulo_categoria"),
             azul, bold = TRUE, align = "center", nombre = "rotulo")
  }
  invisible(lz)
}

#' Márgenes internos (in) que la caja de una cifra suma a su columna para no partirla en dos líneas
#' @keywords internal
.LAM_CIFRA_MARGEN_CAJA <- 0.2

#' Barras horizontales de una serie: rótulo a la derecha, barra y cifra; la mayor en navy y negrita y el resto
#' tenue cuando la especificación pide realce
#' @keywords internal
.lam_barras_h <- function(lz, espec, x, y, w, wlab, g, fila, size = .std_pt("rotulo_categoria"), escala = NULL, niveles = NULL) {
  v <- espec$largos; et <- espec$rotulos; fila <- rep_len(fila, length(et))   # un alto para todas, o uno por fila
  # Las agrupadas van de 0 a 100 % por defecto (`escala_completa`); el resto, al máximo con aire, como el recetario.
  escala <- escala %||% (if (isTRUE(espec$escala_completa)) max(1, v) else max(v) * 1.12)
  pista <- .lam_barras_pista_activa(espec)   # v7.11, lámina 9: la barra sobre su pista hasta el 100% (lamina_barras_pista.R)
  con_eje <- identical(.lam_referencia_barra(espec), "eje")   # B8: eje sobrio abajo, sin pista (lamina_referencia_barra.R)
  if (pista || con_eje) escala <- max(1, v)
  # La cifra lleva su propia columna: 0.8 in, o lo que mida si trae «(n)» o letras (no se parte en dos líneas). Su cuerpo
  # es el de los rótulos salvo que el gráfico declare `size_texto_barras` (lamina_tamanos_declarados.R).
  size_cif <- (espec$tamanos %||% list())$cifra_pt %||% (if (.lam_cifra_va_dentro()) .lam_cifra_en_grosor(size, g) else size)   # dentro, no más alta que su barra
  wcif <- max(0.8, max(.lam_ancho_txt(espec$cifras, size_cif, TRUE)) + 0.12)
  # En media lámina o menos, las cifras van en su columna a la derecha de la pista, que gana el ancho que esa columna no usa.
  afuera <- .lam_barras_cifra_afuera(w, pista, espec$cifra_junto); tinta_cif <- max(.lam_ancho_tinta(espec$cifras, size_cif, TRUE))
  if (.lam_cifra_va_dentro()) wcif <- .LAM_BARRAS_ANCHO$sep_barra   # la cifra va dentro: la barra llega al borde del gráfico (lamina_inicio.R)
  if (afuera) wcif <- 0.12 + .std_comp("barra_pista", "aire_cifra") + tinta_cif + .LAM_CIFRA_MARGEN_CAJA / 2
  wbar <- w - wlab - wcif; yy <- y
  azul <- .std_color("azul"); tenue <- .std_color("tenue")
  cols <- .espec_colores_de(espec, et)   # ADR 0097: con paleta del usuario cada barra lleva su color (y no hay tenue)
  elegidas <- espec$resaltar %||% character(0)   # D1: las que el analista resalta mandan sobre «la mayor»
  casos <- if (length(espec$n_rotulo) == length(et)) .lam_n_texto(espec$n_rotulo)   # los casos de cada público (lamina_rotulo_casos.R)
  debajo <- !is.null(casos) && .lam_casos_debajo(espec$nombres, wlab, size, fila, .std_negrita_forzada("categorias"))
  for (k in seq_along(et)) {
    es_max <- if (length(elegidas)) et[k] %in% elegidas else isTRUE(espec$realce) && v[k] == max(v)
    st <- .lam_jer_estilo(espec, k, if (!is.null(cols) && !length(elegidas)) cols[k])   # TXT-26: temas y subtemas (lamina_barras_jerarquia.R)
    nb <- .std_negrita_forzada("categorias") || isTRUE(st$bold)
    h <- .lam_alto_tinta(et[k], wlab, size, nb)   # tinta medida: la estimación por carácter subía el rótulo de una línea
    wr <- .lam_barras_ancho_parejo(et[k], wlab, size, nb || isTRUE(es_max))   # las dos líneas, de largo parecido
    if (debajo) { h <- .lam_alto_casos(espec$nombres[k], wlab, size, nb); wr <- max(.lam_barras_ancho_parejo(espec$nombres[k], wlab, size, nb), .lam_ancho_tinta(casos[k], .std_pt("n")) + 0.3) }
    if (!is.null(niveles)) .lam_niveles_dibujar(lz, niveles, k, x, yy + fila[k] / 2, wlab, st$color_rotulo %||% azul) else   # el nombre y debajo su explicación (lamina_rotulo_niveles.R)
    .lam_txt_casos(lz, if (is.null(casos)) et[k] else espec$nombres[k], casos[k], x + wlab - wr, yy + (fila[k] - h) / 2, wr, h, size, st$color_rotulo %||% azul,
                   bold = st$bold %||% es_max, align = "right", nombre = "rotulo", debajo = debajo)
    yb <- yy + (fila[k] - g) / 2; bw <- if (escala > 0) wbar * v[k] / escala else 0
    fill <- st$fill %||% (if (isTRUE(espec[["residuales_gris"]]) && grepl(.CATEGORIAS_RESIDUALES, et[k], ignore.case = TRUE)) .graficos_no_sustantivo_color() else
      if (!is.null(cols) && !length(elegidas)) cols[k] else if ((isTRUE(espec$realce) || length(elegidas)) && !es_max) tenue else azul)
    if (pista) .lam_barras_pista(lz, x + wlab + 0.12, yb, wbar / escala, g)
    if (bw > 0.004) .lam_caja(lz, x + wlab + 0.12, yb, bw, g, fill, nombre = "barra")
    # Con letra chica la caja se ajusta a su línea y sus márgenes: en una de 0.3 in la cifra quedaba más arriba que su barra.
    h_cif <- if (size_cif < 10) size_cif * 1.2 / 72 + 0.1 else max(0.3, size_cif * 1.25 / 72)
    if (afuera) .lam_barras_cifra_columna(lz, espec$cifras[k], x + w, tinta_cif, yb + (g - h_cif) / 2, h_cif, size_cif, azul, bold = st$cifra_bold %||% TRUE)
    # La caja de la cifra suma sus márgenes internos (0.1 in por lado) a la columna: con 0.12 de holgura «60% (12)» se partía
    # en dos líneas (CCSS 2026, B3). La columna, que decide el largo de las barras, no cambia. B8: si no cabe a la derecha
    # dentro del área, entra a la barra con contraste (lamina_referencia_barra.R).
    # Con riel, el tope es el fin del riel: la cifra que no cabe dentro de él entra a la barra (CCSS v7.33, «Mi madre» 96%).
    x_tope <- if (pista && escala > 0) x + wlab + 0.12 + wbar / escala + (if (.lam_cifra_va_dentro()) 0 else .LAM_CIFRA_MARGEN_CAJA / 2) else x + w + .LAM_CIFRA_MARGEN_CAJA
    if (!afuera) .lam_cifra_barra(lz, espec$cifras[k], x + wlab + 0.12, bw + 0.02, yb + (g - h_cif) / 2, h_cif, size_cif, azul, fill,
                                  x_tope = x_tope, w_fuera = max(wcif, tinta_cif + 0.1) + .LAM_CIFRA_MARGEN_CAJA, g = g,
                                  bold = st$cifra_bold %||% TRUE, nombre = "cifra")
    yy <- yy + fila[k]
  }
  # Marcas 0-25-50-75-100 % bajo las barras, opcionales con la escala de 0 a 100 % (Gonzalo, 2026-10-09: «A,bas y en
  # ambos recetarios»): gris claro, centradas en su posición del eje, como la variante fiel del recetario.
  if (con_eje && escala > 0) {   # B8: eje sobrio: filete y marcas cada 25 %
    .lam_eje_barras(lz, x + wlab + 0.12, wbar / escala, yy + 0.02, tope = 100, marcas = seq(0, 100, 25))
    yy <- yy + 0.3
  } else if (isTRUE(espec$escala_completa) && isTRUE(espec$marcas_eje) && escala > 0) {
    for (t in seq(0, 100, 25)) .lam_txt(lz, paste0(t, "%"), x + wlab + 0.12 + wbar * (t / 100) / escala - 0.3, yy + 0.02, 0.6, 0.26, 9,
                                       .std_color("texto_tenue"), align = "center", nombre = "eje:marca")
    yy <- yy + 0.28
  }
  invisible(yy)
}

#' Geometría de las barras de la lámina 73 para una especificación
#' @keywords internal
.lam_barras_geo <- function(espec) {
  g_ <- .std_geom; yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  n <- max(1L, length(espec$largos))
  # El cuerpo que declare el gráfico (`size_ejes`, lamina_tamanos_declarados.R) manda sobre el del recetario.
  # Sin declaración, 14 pt (`rotulo_barra`; ronda 2 de CCSS 2026, donde el mazo los subió a mano): si no caben en su
  # columna, `.lam_barras_ancho_rotulos` los baja hasta que quepan. Antes eran 12, y 11 con algún rótulo de más de 45 letras.
  size <- (espec$tamanos %||% list())$rotulo_pt %||% .std_pt("rotulo_barra")
  uf <- .lam_uso_area_fila(n, yf - yt - .LAM_USO_AREA$reserva); fila <- uf$fila; g <- uf$g   # lamina_uso_area.R: crece hasta el tope
  nb <- .std_negrita_forzada("categorias") || .lam_jer_activa(espec)   # TXT-26: con jerarquía, la columna se mide en negrita
  ancho <- g_("ancho") - g_("margen_izq") - g_("margen_der")   # CCSS-8 (lamina_barras_ancho.R): columna acotada y bloque a lo ancho
  w_decl <- (espec$tamanos %||% list())$w_etiquetas   # `canvas_w_etiquetas`, fracción del ancho útil (v7.25, ítem 8)
  fila_max <- max(fila, .lam_uso_area_fila(n, yf - yt - .LAM_USO_AREA$reserva_min)$fila)
  niv <- .lam_niveles_barras(espec, ancho, size, fila, fila_max, if (!is.null(w_decl)) w_decl * ancho)   # lamina_rotulo_niveles.R
  r <- if (!is.null(niv)) list(wlab = niv$wlab, size = size, acotada = TRUE, fila = niv$fila) else .lam_barras_ancho_rotulos(espec$rotulos, ancho, size, fila, nb, declarada = if (is.null(w_decl)) NULL else w_decl * ancho,
                                 fila_max = fila_max)
  wlab <- r$wlab; size <- r$size
  if (r$fila > fila) { fila <- r$fila; g <- min(.LAM_USO_AREA$barra_max, fila * 0.62) }   # las filas toman el aire del bloque para partir los rótulos
  list(size = size, fila = fila, g = g, wlab = wlab, acotada = r$acotada, niveles = niv$niveles, ancho_geo = .lam_barras_ancho_geo(espec, ancho, wlab, (espec$tamanos %||% list())$cifra_pt %||% size))
}

#' ¿En qué forma cabe la categórica? Columnas (lámina 68), barras (lámina 73) o ninguna (`NA`)
#'
#' Las columnas exigen que cada rótulo quepa en dos líneas bajo su columna; si no, la pregunta va en barras,
#' como hace el recetario con los rótulos largos. Las barras exigen que cada rótulo quepa en su fila. Si
#' tampoco, la lámina sigue por la ruta anterior.
#' @keywords internal
.lam_categorica_forma <- function(espec, preferida = c("columnas", "barras")) {
  preferida <- match.arg(preferida)
  if (!is.na(d <- .lam_direccion_pedida(espec))) preferida <- d   # la que elige el analista (lamina_columnas_panel.R)
  k <- length(espec$largos); if (!k) return(NA_character_)
  g_ <- .std_geom; ancho <- g_("ancho") - g_("margen_izq") - g_("margen_der")
  wbox <- (ancho - 1.2) / k * 0.56 + 0.8
  cols_ok <- k <= 10L && all(vapply(espec$rotulos, function(r) .lam_alto_txt(r, wbox, .std_pt("rotulo_categoria"), TRUE) <= 0.62, TRUE))
  # Con el panel de tarjetas al lado el paso de cada columna se achica: se mide con tinta en el paso real (v7.13,
  # lámina 25: «Voluntariado» invadía a «Académica», «Entretenimiento» se partía y los «N respuestas» se montaban).
  if (cols_ok && .std_reserva_derecha() > 0) cols_ok <- .lam_columnas_caben(espec, ancho - 1.2)
  geo <- .lam_barras_geo(espec)
  # La misma cuenta que eligió la columna (lamina_barras_ancho.R): contando letras, un rótulo de una línea salía en dos y la
  # lámina caía al respaldo.
  altos <- if (!is.null(geo$niveles)) geo$niveles$alto else if (.lam_jer_activa(espec)) .lam_jer_altos(espec, geo$wlab, geo$size) else .lam_barras_fila_rotulo(espec$rotulos, geo$wlab, geo$size, .std_negrita_forzada("categorias"))
  barras_ok <- geo$fila >= 0.23 &&   # 0.23 in: 20 opciones, las que muestra `max_categorias` de fábrica
    all(altos <= geo$fila + 0.02)   # TXT-26: con jerarquía, por tinta
  if (identical(preferida, "columnas") && cols_ok) return("columnas")
  if (barras_ok) return("barras")
  if (cols_ok) return("columnas")
  NA_character_
}

#' Una forma ya decidida al dibujar: si al llegar aquí ninguna cabe (el contexto de la lámina cambió desde que se decidió
#' que iba nativa), va en barras con aviso en vez de perder la lámina del mazo (medición v7, 22-12: 5 láminas de DCI).
#' @keywords internal
.lam_categorica_forma_o_barras <- function(forma) {
  if (length(forma) == 1L && !is.na(forma)) return(forma)
  if (exists(".pulso_aviso", mode = "function")) .pulso_aviso("Barras: los rótulos no caben en su fila; la lámina va en barras con la columna de rótulos natural.")
  "barras"
}

#' ¿Caben las columnas en su paso, medidas con tinta? Cada palabra del rótulo en el paso (no se parte a media palabra),
#' el rótulo en dos líneas y el «N respuestas» de encima sin tocar al vecino
#' @param wv Ancho de las columnas (in), el mismo que recibe `.lam_columnas`.
#' @keywords internal
.lam_columnas_caben <- function(espec, wv, unidad_n = "respuestas") {
  k <- length(espec$largos); if (!k) return(FALSE)
  util <- wv / k - 0.08
  pt <- .std_pt("rotulo_categoria")
  palabras <- unlist(strsplit(as.character(espec$rotulos), "\\s+"))
  if (any(.lam_ancho_tinta(palabras[nzchar(palabras)], pt, TRUE) > util)) return(FALSE)
  if (any(vapply(as.character(espec$rotulos), function(r) .lam_lineas_tinta(r, util + 0.2, pt, TRUE), 0) > 2)) return(FALSE)
  nk <- .espec_casos(espec)
  if (any(is.finite(nk))) {
    txt <- .lam_n_con_unidad(nk[is.finite(nk)], unidad_n)
    if (any(.lam_ancho_tinta(txt, .std_pt("n"), FALSE) > util + 0.04)) return(FALSE)
  }
  TRUE
}

#' Lámina de una categórica, en columnas (pregunta categórica) o en barras (una serie)
#'
#' Barras: la geometría de la lámina 73 del recetario (recetario_m3a.R:98-101): fila = (6.72 − 1.65 − 0.45) / n
#' con un tope de 0.62 in, barra = mín(0.42, fila × 0.62), rótulo de hasta 6.3 in (11 pt si los rótulos son largos)
#' y el encabezado que escriba el analista (el motor no pone uno de fábrica).
#' @keywords internal
.lam_laminas_categorica <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                    forma = c("columnas", "barras"), unidad_n = "respuestas", encabezado = NULL,
                                    layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio); forma <- match.arg(forma)
  g_ <- .std_geom; ml <- g_("margen_izq"); ancho <- g_("ancho") - ml - g_("margen_der")
  yt <- g_("zona_datos_y0")
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  if (identical(forma, "columnas")) {
    # La columna más alta, con su cifra y su n encima, no sube de la zona de datos: en la lámina de siempre manda el
    # alto del recetario (3.4); con una narrativa arriba (N7), la zona baja y las columnas se acortan.
    .lam_columnas(lz, espec, x0 = ml + 0.6, ybase = 6.05, wv = ancho - 1.2, hmax = min(3.4, (6.05 - 0.68 - yt) * 1.1), unidad_n = unidad_n)
  } else {
    # Un solo grosor de barra en todo el informe (Gonzalo, 2026-12-22): la lámina se compone como función para
    # recomponerla al cierre del mazo con el grosor de la más apretada (lamina_grosor_familias.R, familia "categorias").
    dibujar <- function() {
      lz <- .lam_lienzo()
      geo <- .lam_barras_geo(espec); size <- geo$size; fila <- geo$fila; g <- geo$g; wlab <- geo$wlab
      tope <- .lam_gf_tope()
      if (is.numeric(tope) && length(tope) == 1L && is.finite(tope) && tope < g) {
        # Misma proporción barra/fila, pero la fila no baja del alto de su rótulo más largo: los rótulos se midieron
        # contra la fila original y uno de tres líneas se montaría sobre el de abajo.
        nb <- .std_negrita_forzada("categorias") || .lam_jer_activa(espec)
        alto_rot <- if (!is.null(geo$niveles)) max(geo$niveles$alto) + .std_comp("rotulo_niveles", "aire") else max(.lam_barras_fila_rotulo(espec$rotulos, wlab, size, nb, "preferido")) + .std_comp("barras_rotulos", "aire_lineas", "preferido")
        g <- tope; fila <- min(fila, max(g / 0.62, alto_rot))
      } else if (is.numeric(tope) && length(tope) == 1L && is.finite(tope) && tope > g) {
        # La lámina más apretada que su familia (más opciones) recorta el aire entre barras para acercarse al grosor
        # común, sin cambiar el paso de fila (Gonzalo, 2026-12-22: "que recorte el aire, no que se adelgace").
        g <- min(tope, max(g, fila - .LAM_GF_CATEGORIAS_AIRE_MIN))
      }
      ag <- geo$ancho_geo; xb <- ml + (ag$dx %||% 0)
      y0 <- yt + .lam_uso_area_arranque(length(espec$largos), fila, extra = if ((isTRUE(espec$escala_completa) && isTRUE(espec$marcas_eje)) || identical(.lam_referencia_barra(espec), "eje")) 0.3 else 0)
      if (!is.null(encabezado) && nzchar(encabezado)) {
        y_enc <- max(yt - 0.25, y0 - 0.36)   # junto a sus barras, no arriba de la lámina
        .lam_txt(lz, encabezado, .lam_barras_ancho_x_encabezado(xb + wlab + 0.02, sub, titulo, y_enc), y_enc, 4, 0.26, .std_pt("antetitulo"), .std_color("texto_suave"), bold = TRUE, nombre = "encabezado")
      }
      .lam_barras_h(lz, espec, xb, y0, ag$w %||% ancho, wlab = wlab, g = g, fila = fila, size = size, escala = ag$escala, niveles = geo$niveles)
      .lam_gf_anotar_categorias(lz, g, length(espec$largos))
      lz
    }
    lz <- dibujar()
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:categorica")
    .lam_gf_registrar(doc, lz, "prosecnur:grafico:categorica", dibujar)
    doc <- .lam_pie(doc, base, folio)
    return(list(doc = por_lamina(doc), partes = 1L))
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:categorica")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Dicotomía en columna: la misma barra partida, de pie, con cada cifra grande junto a su polo
#'
#' Variante vertical de `.lam_dicotomia` (Gonzalo, 2026-10-14: «en el caso dicotómico el estilo del gráfico puede ser
#' vertical u horizontal»). La primera categoría arriba y la segunda abajo; la cifra y su rótulo a la derecha de la
#' columna, la de arriba alineada con el borde superior y la de abajo con el inferior, como los polos de la horizontal.
#' @keywords internal
.lam_dicotomia_vertical <- function(lz, x, y, h, rotulos, cifras, largos, n = NULL, size = 40, w_col = 1.5,
                                    cols = .std_paleta("dicotomica")) {
  size <- round(size * 0.85)
  azul <- .std_color("azul"); medio <- .std_color("azul_medio")
  dico <- identical(toupper(cols), toupper(.std_paleta("dicotomica")))
  col_cifra <- if (dico) c(azul, medio) else vapply(cols[1:2], .lam_color_legible, "")
  et <- function(k) if (is.null(n) || !is.finite(n[k])) rotulos[k] else sprintf("%s (%d)", rotulos[k], as.integer(n[k]))
  h1 <- h * largos[1] / sum(largos[1:2])
  .lam_caja(lz, x, y, w_col, h1 + 0.004, cols[1], nombre = "dicotomia:segmento")
  .lam_caja(lz, x, y + h1, w_col, h - h1, cols[2], nombre = "dicotomia:segmento")
  xt <- x + w_col + 0.3; alto_cifra <- size * 1.3 / 72
  .lam_txt(lz, cifras[1], xt, y - 0.08, 2.4, alto_cifra, size, col_cifra[1], bold = TRUE, nombre = "dicotomia:cifra")
  .lam_txt(lz, et(1), xt, y - 0.08 + size * 1.25 / 72, 4, 0.32, 14, azul, bold = TRUE, nombre = "dicotomia:rotulo")
  y2 <- y + h - size * 1.25 / 72 - 0.36
  .lam_txt(lz, cifras[2], xt, y2, 2.4, alto_cifra, size, col_cifra[2], bold = TRUE, nombre = "dicotomia:cifra")
  .lam_txt(lz, et(2), xt, y2 + size * 1.25 / 72, 4, 0.32, 14, azul, bold = TRUE, nombre = "dicotomia:rotulo")
  invisible(y + h)
}

#' Un color de tramo que se lea como texto sobre el fondo claro de la lámina
#'
#' Si el color es claro (luminancia relativa sobre 0.4: el celeste del recetario, un amarillo), se oscurece mezclándolo con el azul de la casa; si no,
#' se usa tal cual.
#' @keywords internal
.lam_color_legible <- function(col) {
  rgb <- tryCatch(grDevices::col2rgb(col)[, 1] / 255, error = function(e) NULL)
  if (is.null(rgb)) return(.std_color("azul"))
  lum <- sum(c(0.2126, 0.7152, 0.0722) * ifelse(rgb <= 0.03928, rgb / 12.92, ((rgb + 0.055) / 1.055)^2.4))
  if (lum <= 0.4) return(col)
  az <- grDevices::col2rgb(.std_color("azul"))[, 1] / 255
  m <- 0.45 * az + 0.55 * rgb
  grDevices::rgb(m[1], m[2], m[3])
}

#' Dicotomía partida (recetario_piezas.R:38-49): cifra grande en cada extremo, rótulos debajo y la barra
#'
#' La primera categoría va en azul y la segunda en celeste; la barra mide las cifras rotuladas.
#' @keywords internal
.lam_dicotomia <- function(lz, x, y, w, rotulos, cifras, largos, n = NULL, size = 22, g = 0.34,
                           cols = .std_paleta("dicotomica"), size_rot = 10.5, alinear_texto = FALSE) {
  size <- round(size * 0.85)   # C14 y C19 del recetario: las cifras de la dicotomía, un poco más chicas
  azul <- .std_color("azul"); medio <- .std_color("azul_medio")
  dico <- identical(toupper(cols), toupper(.std_paleta("dicotomica")))
  # Cada cifra va en el color de su tramo, como el recetario (98 % azul sobre el azul, 2 % celeste sobre el celeste);
  # con la paleta del usuario la cifra seguía en azul fijo y no casaba con su barra (Gonzalo, 2026-10-14). Un tramo
  # muy claro escribe su cifra en un tono más hondo del mismo color para que se lea sobre el fondo.
  col_cifra <- if (dico) c(azul, medio) else vapply(cols[1:2], .lam_color_legible, "")
  et <- function(k) if (is.null(n) || !is.finite(n[k])) rotulos[k] else sprintf("%s (%d)", rotulos[k], as.integer(n[k]))
  xt <- if (isTRUE(alinear_texto)) x - .LAM_SANGRIA_TXT else x; wt <- if (isTRUE(alinear_texto)) w + 2 * .LAM_SANGRIA_TXT else w   # el texto cae sobre el borde de la barra (lamina_dicotomia_margenes.R)
  .lam_txt(lz, cifras[1], xt, y, 1.6, size * 1.3 / 72, size, col_cifra[1], bold = TRUE, nombre = "dicotomia:cifra")
  .lam_txt(lz, cifras[2], xt + wt - 1.6, y, 1.6, size * 1.3 / 72, size, col_cifra[2], bold = TRUE, align = "right",
           nombre = "dicotomia:cifra")
  # En la lámina completa el rótulo («Sí», «No») va a 14 pt en negrita: a 10.5 pt se perdía bajo una cifra de 34 pt
  # (Gonzalo, 2026-10-14). Los paneles (corona, mixtas) conservan los 10.5 pt medidos sobre el recetario.
  grande <- size_rot > 10.5
  yl <- y + size * 1.25 / 72; yb <- yl + if (grande) 0.38 else 0.32
  .lam_txt(lz, et(1), xt, yl, wt / 2, if (grande) 0.32 else 0.26, size_rot, azul, bold = grande, nombre = "dicotomia:rotulo")
  .lam_txt(lz, et(2), xt + wt / 2, yl, wt / 2, if (grande) 0.32 else 0.26, size_rot, azul, bold = grande, align = "right", nombre = "dicotomia:rotulo")
  w1 <- w * largos[1] / sum(largos[1:2])
  .lam_caja(lz, x + w1, yb, w - w1, g, cols[2], nombre = "dicotomia:segmento")
  .lam_caja(lz, x, yb, w1 + 0.004, g, cols[1], nombre = "dicotomia:segmento")
  invisible(yb + g)
}

#' ¿La especificación es una dicotomía? Dos categorías dibujadas que reparten el 100 % de una sola fila
#'
#' Categórica: exactamente dos categorías cuyos porcentajes suman 100 (con selección múltiple la barra
#' partida contradiría a sus cifras). Escala: una sola fila y exactamente dos categorías dibujadas.
#' @keywords internal
.lam_es_dicotomia <- function(espec) {
  if (is.null(espec) || !isTRUE(.lam_dicotomia_es_sino(espec))) return(FALSE)   # N20: solo Sí/No o declarada
  if (identical(espec$tipo, "categorica")) {
    return(length(espec$largos) == 2L && abs(sum(espec$valores) - 1) < 0.02)
  }
  # Escala: la escala misma tiene dos categorías (Sí/No), no una de cuatro con dos en cero; y sin Top Two Box,
  # que es pieza de la escala (verificador de N3).
  if (identical(espec$tipo, "escala") && NROW(espec$filas) == 1L && is.null(espec$box2$cifras) && is.null(espec$box$unidades) &&
      isFALSE(any(espec$filas$es_total))) {
    propias <- which(!(espec$categorias$especial %in% TRUE)); k <- which(espec$dibujar[1, ])
    return(length(propias) == 2L && identical(sort(unname(k)), sort(propias)))
  }
  FALSE
}

#' Las piezas de una dicotomía (rótulos, cifras, largos, n, colores) desde cualquiera de las dos especificaciones
#'
#' `colores` es la paleta del usuario por rótulo (ADR 0097) o la dicotómica del recetario si la espec no la trae.
#' @keywords internal
.lam_dicotomia_datos <- function(espec) {
  if (identical(espec$tipo, "categorica")) {
    # La frecuencia va en el rótulo («Sí (172)»): si la cifra la trae («62% (124)», mostrar_n_en_etiquetas), se quita.
    return(list(rotulos = espec$rotulos, cifras = sub("\\s*\\([^)]*\\)\\s*$", "", espec$cifras), largos = espec$largos,
                n = if (any(grepl("\\(", espec$cifras)) || .casos_junto_decidir(espec$casos_mostrar, .espec_n_base(espec))) .espec_casos(espec) else NULL,   # «(n)» pedido en el gráfico o por el ajuste
                colores = .espec_colores_de(espec) %||% .std_paleta("dicotomica")))
  }
  k <- which(espec$dibujar[1, ])
  # La especificación de escala no guarda la frecuencia de cada categoría: los rótulos van sin «(n)».
  list(rotulos = espec$categorias$rotulo[k], cifras = unname(espec$cifras[1, k]), largos = unname(espec$anchos[1, k]), n = NULL,
       colores = .espec_colores_de(espec, espec$categorias$rotulo[k]) %||% .std_paleta("dicotomica"))
}

#' Subtítulo «N público» de la dicotomía: sólo con «Respuestas por público» (`mostrar_respuestas`) encendido (N3b), como la escala
#' @keywords internal
.lam_dicotomia_publico <- function(n_pub, base_var, var, overrides = NULL, espec = NULL) {
  enc <- isTRUE((overrides %||% list())$mostrar_respuestas) || isTRUE(espec[["mostrar_respuestas"]])
  if (enc && is.finite(n_pub) && nzchar(base_var %||% "") && any(grepl("$", var %||% "", fixed = TRUE)))
    paste(format(round(n_pub), big.mark = ",", trim = TRUE), base_var)
}


#' Lámina de una dicotomía a todo el ancho (lámina 74 del recetario, recetario_graficos2.R:20-25)
#'
#' La pregunta encabeza el panel con su público («176 egresados») y la barra partida va debajo, con cifras
#' de 40 pt y 0.7 in de grosor. Con el estilo `barra_estandar` la Sí/No sale como una fila de escala
#' (lamina_dicotomia_como_escala.R); `actor` es su rótulo de fila.
#' @keywords internal
.lam_laminas_dicotomia <- function(doc, espec, titulo, ante = NULL, pregunta = NULL, publico = NULL, base = NULL,
                                   folio = NULL, sub = NULL, layout = "Graficos2", master = "Office Theme",
                                   por_lamina = function(doc) doc, vertical = FALSE, actor = NULL) {
  force(folio)
  if (identical(.lam_estilo_dicotomia(espec), "barra_estandar")) {
    # Una sola pregunta Sí/No se dibuja como una fila de escala, como Contabilidad y Arte (lamina_dicotomia_como_escala.R).
    # «Respuestas por público» encendido (el compositor sólo arma `publico` entonces): la escala dice el N de su barra.
    e <- .lam_dicotomia_como_escala(espec, pregunta, actor); e$mostrar_respuestas <- !is.null(publico) && nzchar(publico)
    return(.lam_laminas_multilista(doc, list(bloques = list(list(espec = e))), titulo, ante = ante, base = base,
                               folio = folio, sub = sub, layout = layout, master = master, por_lamina = por_lamina))
  }
  g_ <- .std_geom; ml <- g_("margen_izq"); ancho <- g_("ancho") - ml - g_("margen_der"); yt <- g_("zona_datos_y0")
  d <- .lam_dicotomia_datos(espec)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  y <- yt + 1.1
  if (isTRUE(vertical)) {
    if (!is.null(pregunta) && nzchar(pregunta)) .lam_panel_titulo(lz, ml, yt + 0.3, ancho, pregunta, publico)
    .lam_dicotomia_vertical(lz, ml + 0.4, y, g_("contenido_y1") - y - 0.15, d$rotulos, d$cifras, d$largos, d$n,
                            size = 40, cols = d$colores)
  } else {
    mg <- .lam_dicotomia_partida_geo(!is.null(pregunta) && nzchar(pregunta))   # lamina_dicotomia_margenes.R: mismo margen a ambos lados, centrada
    if (!is.null(pregunta) && nzchar(pregunta)) .lam_panel_titulo(lz, ml, yt + 0.3 + mg$dy, ancho, pregunta, publico)
    .lam_dicotomia(lz, mg$x, y + mg$dy, mg$w, d$rotulos, d$cifras, d$largos, d$n, size = 40, g = 0.7, cols = d$colores, size_rot = 14,
                   alinear_texto = TRUE)
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:dicotomia")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Casos de la base de una categórica: los que respondieron, no la suma de marcas
#'
#' Casos sin ponderar (contrato base-sin-ponderar F6): manda `n_base_casos` cuando la especificación la trae. Sin ella
#' se reconstruye desde los casos de cada categoría: en respuesta única es su suma; en selección múltiple las
#' frecuencias suman marcas y la base se recupera de cualquier categoría con frecuencia y porcentaje (n / proporción),
#' exacta sólo sin peso (con peso la proporción es ponderada y los casos no).
#' @keywords internal
.espec_n_base <- function(espec) {
  # ADR 0139: un gráfico de resumen (panorama, contraste, cobertura…) trae varios públicos, cada uno con su base; no hay un n.
  if (!is.na(.lam_rr_tipo(espec))) return(NA_real_)
  if (identical(espec$tipo, "escala")) {
    # G8 (ola 2): la escala con cruce no trae un n por gráfico; la lámina de varios gráficos se lo pone desde su «Base:».
    nb <- suppressWarnings(as.numeric(espec[["n_base_casos"]] %||% NA_real_)[1])
    if (is.finite(nb) && nb > 0) return(nb)
    return(if (NROW(espec$filas) == 1L) .espec_casos(espec$filas)[1] else NA_real_)
  }
  # CCSS-2: el histograma cuenta sus casos válidos sin ponderar por valor (`conteos`); su suma es el público del panel.
  if (identical(espec$tipo, "histograma")) { cn <- suppressWarnings(as.numeric(espec$conteos)); return(if (any(is.finite(cn))) sum(cn, na.rm = TRUE) else NA_real_) }
  nb <- suppressWarnings(as.numeric(espec[["n_base_casos"]] %||% NA_real_)[1])
  if (is.finite(nb) && nb > 0) return(nb)
  n <- suppressWarnings(as.numeric(.espec_casos(espec))); v <- suppressWarnings(as.numeric(espec$valores))
  ok <- is.finite(n) & is.finite(v) & v > 0
  if (!any(ok)) return(NA_real_)
  if (sum(v) <= 1.02) return(sum(n[ok]))
  round(stats::median(n[ok] / v[ok]))
}

#' ¿La dicotomía cabe en un ancho? Es dicotomía y cada rótulo (con su «(n)») entra en una línea en su mitad
#' @keywords internal
.lam_dicotomia_cabe <- function(espec, w, con_n = TRUE) {
  if (!.lam_es_dicotomia(espec)) return(FALSE)
  d <- .lam_dicotomia_datos(espec)
  et <- if (isTRUE(con_n) && !is.null(d$n) && all(is.finite(d$n))) sprintf("%s (%d)", d$rotulos, as.integer(d$n)) else d$rotulos
  all(.lam_ancho_txt(et, 10.5) <= w / 2 - 0.1)
}


#' CCSS-24: barras horizontales compactas para una categórica en una celda chica (grilla de seis, 3.91 x 1.75 in)
#'
#' Cuando las barras del recetario no caben (fila bajo 0.30 in o rótulo en dos líneas) y el panel no es lo bastante ancho
#' para columnas, el panel caía a su ggplot de columnas, que en 1.17 in de alto útil las aplastaba hasta rayas de 3 px.
#' Aquí se prueban, antes de caer, filas que usan todo el alto del panel (piso 0.20 in), barras del 70 % de la fila y
#' rótulos a 11, 10.5 o 10 pt con su columna hasta el 55 % del panel. Sólo para celdas chicas sin receta propia.
#' @param barras La geometría que no cupo (`.lam_panel_geo`).
#' @param fin Borde inferior del panel. @param w,h Ancho y alto del panel.
#' @return La geometría compacta si cabe; si no, `NULL` (y el panel sigue a su ruta anterior).
#' @keywords internal
.lam_panel_barras_compactas <- function(espec, barras, fin, w, h) {
  if (!is.list(barras) || isTRUE(barras$cabe) || !is.null(barras$receta) || !is.finite(h) || h >= 2.5) return(NULL)
  # Acotado a las celdas ANGOSTAS (hasta 4.5 in, un tercio de lámina), donde el respaldo de columnas se aplasta. No a una
  # geometría fija: con un título de tres líneas (CCSS-25) la grilla de seis baja sus paneles y la celda deja de coincidir
  # con `poblacion_6` (CCSS-24 reabierto). La celda ancha de la grilla de cinco del informe Arte (lámina 2, «¿Cuál es su
  # categoría académica?», ~6 in) sale por su respaldo de barras horizontales y no cambia.
  # 2026-12-20 (Gonzalo): la celda de media lámina de la cuadrícula de 2 x 2 (6 in) también; su respaldo dibujaba sin barra
  # de fondo y con una columna de rótulos de ancho fijo, junto a un panel vecino nativo que sí la llevaba.
  if (w > 6.5) return(NULL)
  n <- length(espec$largos); if (n < 1L || n > 6L) return(NULL)
  nb <- .std_negrita_forzada("categorias")
  fila <- min(0.5, (fin - barras$y0) * 0.95 / n)
  if (fila < 0.2) return(NULL)   # 10 pt en una línea caben en 0.2 in; bajo eso, el respaldo
  g <- min(.std_grosor(n, "categorias"), fila * 0.7)
  for (size in c(11, 10.5, 10)) {
    wlab <- min(w * 0.55, max(0.6, max(.lam_ancho_tinta(espec$rotulos, size, nb)) + 0.3))
    altos <- vapply(espec$rotulos, function(r) .lam_alto_tinta(r, wlab, size, nb), 0)
    if (all(altos - 0.1 <= fila - 0.02)) {
      return(utils::modifyList(barras, list(fila = fila, g = g, wlab = wlab, size = size, cabe = TRUE, compacta = TRUE)))
    }
  }
  NULL
}

#' "N <unidad>" con la concordancia del número: con 1, la unidad en singular ("1 respuesta", "1 persona")
#'
#' La lámina de un servicio con 1 registro (CEM en ACNUR PDM, 2026-12-03) escribía el plural con 1. Sólo se singularizan las
#' unidades conocidas; otra unidad queda como viene.
#' @keywords internal
.lam_n_con_unidad <- function(n, unidad) {
  singular <- c(respuestas = "respuesta", personas = "persona", casos = "caso", registros = "registro",
                encuestas = "encuesta", estudiantes = "estudiante", docentes = "docente", menciones = "mención")
  n <- as.integer(n)
  u <- rep(as.character(unidad %||% "")[1], length(n))
  uno <- !is.na(n) & n == 1L & u %in% names(singular)
  u[uno] <- singular[u[uno]]
  sprintf("%s %s", format(n, big.mark = ",", trim = TRUE), u)
}
