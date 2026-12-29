# =============================================================================
# lamina_escala_lamina.R — una lámina de escala: medir sus bloques, partirla y dibujarla
# =============================================================================
#
# Una lámina de escala es una lista de bloques; cada bloque trae su especificación (`espec`), su título (o ninguno) y sus
# premisas (`.lam_escala_premisas`). La batería de afirmaciones y la comparación por públicos son un solo bloque sin título;
# la multilista, varios. Las tres se miden, se parten y se dibujan aquí. Cuánto mide la barra, cuánto aire queda y dónde
# cae cada pieza lo decide `.lam_reparto_decidir` (lamina_escala_reparto.R); este archivo no ajusta ninguna medida después.

#' Bloque de una escala simple, para tratarla como cualquier lámina de bloques
#' @keywords internal
.lam_escala_bloque <- function(espec, premisas) list(espec = espec, titulo = NULL, subtitulo = NULL, premisas = premisas)

#' ¿Una sola leyenda para estos bloques? Mismos niveles y colores en todos
#' @keywords internal
.lam_escala_leyenda_unica <- function(bloques) length(bloques) == 1L || .lam_multilista_leyenda_compartida(lapply(bloques, `[[`, "espec"))

#' Medidas horizontales de un bloque y el alto que piden sus textos: las mismas para decidir y para dibujar
#'
#' @param b Bloque. @param encabezar `TRUE`: la única afirmación de la lámina va encima de sus públicos y no en la columna
#'   de la izquierda. @param solo `TRUE` si es el único bloque de la lámina (la columna de rótulos se ajusta a su tinta).
#' @return Lista con las posiciones (`x_*`, `w_*`), las columnas de box, `un_tema` y `temas` (lo que lee el reparto).
#' @keywords internal
.lam_escala_medir <- function(b, encabezar = FALSE, solo = TRUE) {
  espec <- b$espec; premisas <- b$premisas; L <- .std_geom("likert")
  # N10: el enunciado gana `ex` in a costa de la barra: públicos y barra se corren a la derecha; la Top Two Box no se mueve.
  ex <- .std_enunciado_extra_in(); L$x_actor <- L$x_actor + ex; L$x_barra <- L$x_barra + ex; L$ancho_barra <- L$ancho_barra - ex
  cb <- .lam_escala_columnas_box(espec, ex); sin_actor <- .lam_escala_sin_actor(premisas)
  un_tema <- isTRUE(encabezar) && length(premisas) == 1L && !sin_actor
  wp <- .lam_escala_ancho_prem(premisas); x_bar <- L$x_barra; w_bar <- cb$ancho_barra
  a_barra <- FALSE
  if (sin_actor && !(isTRUE(encabezar) && length(premisas) == 1L)) {   # la columna del inicio común, salvo la declarada o con tarjetas al lado
    a_barra <- isTRUE(espec$premisas_son_grupos)   # en un cruce los rótulos son nombres cortos: van junto a su barra
    w2 <- .lam_escala_columna_premisa(premisas, wp, espec, auto = isTRUE(solo))
    x_bar <- x_bar - (wp - w2); w_bar <- w_bar + (wp - w2); wp <- w2
  }
  corto <- if (isTRUE(b$inicio_corto)) .lam_inicio_corto()   # rótulos cortos: la barra empieza más a la izquierda (lamina_inicio.R)
  if (!is.null(corto) && x_bar > corto) { w_bar <- w_bar + x_bar - corto; x_bar <- corto; wp <- corto - L$x_premisa - 0.25 }
  actores <- unlist(lapply(premisas, function(p) vapply(p$filas, function(fl) fl$actor, "")))
  w_act <- .lam_actor_ancho(actores, L$ancho_actor); x_act <- L$x_actor - (w_act - L$ancho_actor)   # crece hacia el enunciado, que ya le deja su tinta
  if (un_tema) { x_act <- L$x_premisa; w_act <- x_bar - 0.2 - x_act }   # el tema va arriba: los públicos usan todo el ancho hasta la barra, que no se mueve (lamina_inicio.R)
  # La afirmación que encabeza crece hacia arriba: con dos líneas, la segunda pisaba la cifra chica de la primera barra (2026-12-28).
  tema_w <- L$x_top_two_box - L$x_premisa - 0.2; tema_sobre <- if (un_tema) (max(1L, .lam_lineas_tinta(premisas[[1]]$texto %||% "", tema_w, .std_pt("enunciado"), !isFALSE(premisas[[1]]$negrita))) - 1L) * .std_pt("enunciado") * 1.2 / 72 else 0
  con_n <- isTRUE(espec$mostrar_respuestas); hay_chica <- con_n && .lam_base_chica(espec)
  lineas <- function(a) if (.lam_ancho_tinta(a, .std_pt("actor"), TRUE) <= w_act - 0.2) 1L else max(1L, .lam_lineas_tinta(a, w_act, .std_pt("actor"), TRUE))
  lado <- function(fl) {   # paso mínimo de una barra por lo que lleva al lado: público, sus respuestas y los casos bajo la cifra
    a <- if (nzchar(fl$actor)) (if (con_n) 0.55 else 0.34) + (lineas(fl$actor) - 1L) * .std_pt("actor") * 1.2 / 72 else 0
    max(a, if (hay_chica) 0.58 else 0)
  }
  temas <- lapply(premisas, function(p) list(
    hn = if (un_tema) 0 else .lam_premisa_alto(p, wp), nf = length(p$filas),
    chica = vapply(p$filas, function(fl) !is.null(fl$n) || .lam_tiene_peq(.lam_escala_seg(espec, fl$i), w_bar), TRUE),
    lab = max(vapply(p$filas, lado, 0))))
  list(a_barra = a_barra, x_premisa = L$x_premisa, wp = wp, x_act = x_act, w_act = w_act, x_bar = x_bar, w_bar = w_bar, x_box = L$x_top_two_box, cb = cb,
       un_tema = un_tema, tema_w = tema_w, tema_sobre = tema_sobre, con_n = con_n, hay_chica = hay_chica, lineas = lineas, temas = temas)
}

#' Ancho del rótulo del público (in): el del estándar o, si una palabra no cabe en él, lo que mida esa palabra
#'
#' PowerPoint parte por letras la palabra que no cabe en su cuadro: "Administrativos" salía "Administrativo / s" a 13 pt.
#' @keywords internal
.lam_actor_ancho <- function(actores, w) {
  palabras <- unlist(strsplit(actores[nzchar(actores)], "[[:space:]]+"))
  if (!length(palabras)) return(w)
  max(w, max(.lam_ancho_tinta(palabras, .std_pt("actor"), TRUE)) + 0.22)
}

#' Marca los bloques cuyos rótulos entran en el inicio corto (lamina_inicio.R): o todos los de la escala, o ninguno
#'
#' Rótulos son las afirmaciones, o los públicos si la única afirmación va encima. Con una columna de afirmaciones y otra de
#' públicos, o con un ancho declarado, la barra sigue en su lugar.
#' @keywords internal
.lam_escala_marcar_corto <- function(bloques, encabezar = FALSE) {
  if (!length(bloques) || !is.null(bloques[[1]]$inicio_corto)) return(bloques)
  de <- function(b) {
    if (!is.null((b$espec$tamanos %||% list())$w_etiquetas) || .std_enunciado_extra_in() > 0) return(FALSE)
    uno <- isTRUE(encabezar) && length(bloques) == 1L && length(b$premisas) == 1L
    actores <- unlist(lapply(b$premisas, function(p) vapply(p$filas, function(f) f$actor, "")))
    if (.lam_escala_sin_actor(b$premisas)) !uno && .lam_inicio_es_corto(vapply(b$premisas, function(p) as.character(p$texto %||% "")[1], ""), .std_pt("enunciado"), TRUE, aire = 0.45)
    else uno && .lam_inicio_es_corto(actores, .std_pt("actor"), TRUE, aire = 0.45)
  }
  corto <- all(vapply(bloques, de, NA))
  lapply(bloques, function(b) { b$inicio_corto <- corto; b })
}

#' Plan de una lámina de escala: sus medidas y su reparto
#' @param bloques Bloques de la lámina. @param encabezar Ver `.lam_escala_medir`.
#' @return `list(cabe, leyenda_unica, medidas, reparto)`.
#' @keywords internal
.lam_escala_plan <- function(bloques, encabezar = FALSE) {
  unica <- .lam_escala_leyenda_unica(bloques); m <- length(bloques); bloques <- .lam_escala_marcar_corto(bloques, encabezar)
  medidas <- lapply(bloques, .lam_escala_medir, encabezar = encabezar && m == 1L, solo = m == 1L)
  filas_ley <- vapply(bloques, function(b) .lam_escala_filas_leyenda(b$espec), 1L)
  hay_titulo <- function(b) nzchar(b$titulo %||% "") || nzchar(b$subtitulo %||% "")
  rb <- lapply(seq_len(m), function(k) list(titulo_alto = .lam_multilista_alto_titulo(bloques[[k]]), con_box = length(medidas[[k]]$cb$cols) > 0L,
                                            leyenda_filas = if (unica || k == m) 0L else filas_ley[k], temas = medidas[[k]]$temas))
  y0 <- .std_geom("zona_datos_y0") + (if (hay_titulo(bloques[[1]])) 0 else 0.1)
  y0 <- max(y0, .lam_escala_y_bajo_titulo(if (medidas[[1]]$un_tema) 0.08 + .std_comp("escala", "rotulo_box_sobre") else .std_rep("bajo_cabecera"))) + medidas[[1]]$tema_sobre
  rep <- .lam_reparto_decidir(rb, y0, .lam_piso_leyenda(filas_ley[m]), comprime = .std_evitar_cont())
  # Más de seis barras no se aprietan: la lámina se parte (la de una sola afirmación por públicos admite nueve).
  temas <- unlist(lapply(rb, `[[`, "temas"), recursive = FALSE); nb <- sum(vapply(temas, `[[`, 0, "nf"))
  tope <- .multiapiladas_tope_de(length(temas))
  list(cabe = rep$cabe && (nb <= tope || rep$s >= 1), leyenda_unica = unica, medidas = medidas, reparto = rep)
}

#' Láminas en que se reparten los bloques de una escala
#'
#' Un bloque no se corta si cabe en una lámina; si no cabe se cortan sus premisas (los trozos que siguen quedan marcados
#' con `continua`) y, sólo si una premisa sola con sus públicos no cabe, sus públicos.
#' @return Lista de láminas; cada una, lista de bloques.
#' @keywords internal
.lam_escala_planear_laminas <- function(bloques, encabezar = FALSE) {
  cabe <- function(bs) .lam_escala_plan(bs, encabezar)$cabe
  alto <- function(bs) .lam_escala_plan(bs, encabezar)$reparto$alto
  con <- function(b, ps) { b$premisas <- ps; b }
  bloques <- .lam_escala_marcar_corto(bloques, encabezar); trozos <- list()   # todas las partes empiezan igual
  for (b in bloques) {
    if (cabe(list(b))) { trozos[[length(trozos) + 1L]] <- b; next }
    ps <- unlist(lapply(b$premisas, function(p) if (cabe(list(con(b, list(p))))) list(p) else .lam_escala_partir_publicos(p, function(q) cabe(list(con(b, list(q)))))), recursive = FALSE)
    corte <- .lam_reparto_partir(ps, function(x) cabe(list(con(b, x))), function(x) alto(list(con(b, x))))
    for (k in seq_along(corte)) { t <- con(b, corte[[k]]); t$continua <- k > 1L; trozos[[length(trozos) + 1L]] <- t }
  }
  partes <- if (length(trozos) == 1L) list(trozos) else if (length(bloques) == 1L) lapply(trozos, list) else .lam_reparto_partir(trozos, cabe, alto)
  if (length(bloques) > 1L) partes <- .lam_multilista_sin_barra_sola(partes, cabe)   # lamina_multilista_sin_sola.R
  partes
}

#' Reparte los públicos de una premisa que sola no cabe en una lámina
#' @keywords internal
.lam_escala_partir_publicos <- function(p, cabe) {
  n <- length(p$filas)
  if (n < 2L) return(list(p))
  for (k in 2:n) {
    trozos <- lapply(.leyenda_reparto(n, k), function(ii) { q <- p; q$filas <- p$filas[ii]; q })
    if (all(vapply(trozos, cabe, TRUE))) return(trozos)
  }
  list(p)
}

#' Dibuja una lámina de escala
#'
#' @param bloques Bloques de la lámina. @param solo `TRUE` si el gráfico entero es esta lámina: con una sola afirmación y
#'   una sola barra, la afirmación encabeza y la barra ocupa el ancho (lámina 216 del recetario).
#' @param titulo_lamina Título y subtítulo de la lámina: el tema que los repite no se escribe.
#' @return El lienzo, con el plan en `lz$escala_plan`.
#' @keywords internal
.lam_escala_dibujar <- function(lz, bloques, encabezar = FALSE, solo = TRUE, titulo_lamina = NULL) {
  titulo_lamina <- c(titulo_lamina, getOption("prosecnur.lam_panel_titulo"))   # gráfico achicado en un panel (lamina_miniatura_nativa.R)
  b1 <- bloques[[1]]
  if (isTRUE(solo) && length(bloques) == 1L && length(b1$premisas) == 1L && length(b1$premisas[[1]]$filas) == 1L && is.null(b1$espec$box2$unidades) && !nzchar(b1$titulo %||% "")) {
    p1 <- b1$premisas[[1]]
    if (.lam_escala_categorias_aplica(b1$espec, p1$filas[[1]]$i)) return(.lam_escala_categorias_dibujar(lz, b1$espec, p1, titulo_lamina))   # lamina_escala_categorias.R
    return(.lam_escala_dibujar_sola(lz, b1$espec, p1, titulo_lamina))
  }
  plan <- .lam_escala_plan(bloques, encabezar); R <- plan$reparto; lz$escala_plan <- plan
  eje <- (.std_geom("ancho") - .std_reserva_derecha()) / 2   # la leyenda va centrada a la lámina, no a las barras
  leyenda <- function(espec, y) { l <- espec$leyenda; .lam_leyenda(lz, y, espec$categorias$rotulo[l], espec$categorias$color[l], centrar_en = eje, pt = .std_pt("leyenda_escala")) }
  box_puesto <- FALSE
  for (k in seq_along(bloques)) {
    b <- bloques[[k]]; r <- R$bloques[[k]]; med <- plan$medidas[[k]]; con_titulo <- .lam_multilista_alto_titulo(b) > 0
    if (con_titulo) .lam_escala_dibujar_titulo(lz, b, r$y_titulo)
    # Un bloque sin título sigue al de arriba y no repite el rótulo TOP TWO BOX; uno con título es un panel y lleva el suyo.
    .lam_escala_dibujar_bloque(lz, b, r, med, R$g, titulo_lamina, rotulo_box = con_titulo || !box_puesto,
                               sobre = .std_comp(if (con_titulo) "multilista" else "escala", "rotulo_box_sobre") - (if (con_titulo) (1 - R$s) * (.std_rep("bajo_titulo_con_box", "preferido") - .std_rep("bajo_titulo_con_box", "minimo")) else 0))
    box_puesto <- box_puesto || length(med$cb$cols) > 0L
    if (!is.null(r$y_leyenda)) leyenda(b$espec, r$y_leyenda)
  }
  leyenda(bloques[[length(bloques)]]$espec, .lam_leyenda_bajada(R$y_leyenda))
  lz
}

#' Título y subtítulo de un bloque
#' @keywords internal
.lam_escala_dibujar_titulo <- function(lz, b, y) {
  w <- .lam_multilista_ancho(); x <- .std_geom("margen_izq")
  if (nzchar(b$titulo %||% "")) {
    h <- .lam_alto_txt(b$titulo, w, .std_pt("enunciado"), TRUE)
    .lam_txt(lz, b$titulo, x, y, w, h, .std_pt("enunciado"), .std_color("azul"), bold = TRUE, nombre = "bloque:titulo"); y <- y + h
  }
  if (nzchar(b$subtitulo %||% "")) .lam_txt(lz, b$subtitulo, x, y, w, .lam_alto_txt(b$subtitulo, w, .std_pt("leyenda")), .std_pt("leyenda"),
                                            .std_color("texto_suave"), nombre = "bloque:subtitulo")
  invisible(lz)
}

#' Dibuja los temas de un bloque donde los puso el reparto
#' @param r Posiciones del bloque (`.lam_reparto_componer`). @param med Medidas (`.lam_escala_medir`). @param g Grosor.
#' @param sobre Cuánto sube el rótulo de la columna de box sobre el inicio de los temas.
#' @keywords internal
.lam_escala_dibujar_bloque <- function(lz, b, r, med, g, titulo_lamina, rotulo_box, sobre) {
  espec <- b$espec; azul <- .std_color("azul"); wcol <- med$cb$ancho_col; x_txt <- med$x_premisa
  if (isTRUE(rotulo_box)) for (cc in med$cb$cols) {
    tinta <- .lam_ancho_tinta(cc$rotulo, .std_pt("rotulo_top_two_box"), TRUE)
    w <- if (tinta <= wcol + 0.02) max(wcol, tinta + 0.22) else wcol   # el cuadro toma lo que mide el rótulo: "BOTTOM TWO BOX" va en una línea
    .lam_txt(lz, cc$rotulo, cc$x - (w - wcol) / 2, r$y_base - sobre, w, 0.26, .std_pt("rotulo_top_two_box"), cc$color, bold = TRUE, align = "center",
             nombre = paste0(cc$prefijo, ":rotulo"))
  }
  for (i in seq_along(b$premisas)) {
    p <- b$premisas[[i]]; t <- r$temas[[i]]
    if (i > 1L && isTRUE(espec$filete_temas) && !.lam_escala_sin_actor(b$premisas)) {   # la línea entre temas, apagada salvo que el gráfico la pida (N2b)
      previo <- r$temas[[i - 1L]]
      .lam_caja(lz, .std_geom("margen_izq"), (previo$y + previo$alto + t$y) / 2, .lam_multilista_ancho(), 0.008, .std_color("filete"), nombre = "filete")
    }
    if (med$un_tema) {
      if (nzchar(p$texto %||% "") && !.lam_mismo_texto_alguno(p$texto, titulo_lamina))
        .lam_txt(lz, p$texto, x_txt, r$y_base - sobre - med$tema_sobre, med$tema_w, 0.3 + med$tema_sobre, .std_pt("enunciado"), azul, bold = !isFALSE(p$negrita), nombre = "premisa")
    } else {
      w <- .lam_premisa_ancho_de(p, med$wp); hp <- .lam_alto_premisa_txt(p$texto, w, p$negrita); hn <- .lam_premisa_alto(p, med$wp)
      lado <- if (isTRUE(med$a_barra)) "right" else "left"; x_p <- if (isTRUE(med$a_barra)) med$x_bar - 0.12 - w else x_txt
      .lam_txt(lz, p$texto, x_p, t$y + (t$alto - hn) / 2, w, hp, .std_pt("enunciado"), azul, bold = !isFALSE(p$negrita), nombre = "premisa", align = lado,
               anclaje = if (is.null(p$nota)) "ctr" else "t")   # si PowerPoint la escribe en menos líneas, sigue centrada en su barra
      if (!is.null(p$nota)) .lam_txt(lz, p$nota, if (isTRUE(med$a_barra)) med$x_bar - 0.12 - med$wp else x_txt, t$y + (t$alto - hn) / 2 + hp - 0.04, med$wp, 0.26, .std_pt("n"), .std_color("texto_tenue"), align = lado, nombre = "premisa:n")
    }
    for (j in seq_along(p$filas)) {
      fl <- p$filas[[j]]; yb <- t$barras[j]
      if (length(p$filas) == 1L && .lam_mismo_texto(fl$actor, p$texto)) fl$actor <- ""   # la fila que repite su premisa no la escribe dos veces
      if (nzchar(fl$actor)) {
        dy <- (med$lineas(fl$actor) - 1L) * .std_pt("actor") * 1.2 / 72
        y_act <- if (med$con_n) yb + g / 2 - 0.25 - dy else yb + g / 2 - 0.15 - dy / 2
        .lam_txt(lz, fl$actor, med$x_act, y_act, med$w_act, 0.3 + dy, .std_pt("actor"), azul, bold = TRUE, align = "right", nombre = "actor")
        if (med$con_n) .lam_txt(lz, .lam_n_respuestas(fl$valid), med$x_act - 0.4, yb + g / 2, med$w_act + 0.4, 0.26, .std_pt("n"), .std_color("texto_tenue"),
                                align = "right", nombre = "respuestas")
      }
      .lam_barra_apilada(lz, med$x_bar, yb, med$w_bar, .lam_escala_seg(espec, fl$i), g, aire = t$aire[j], n = fl$n)
      for (cc in med$cb$cols) .lam_etiqueta_box(lz, espec, cc$x, yb, g, fl$i, con_n = med$hay_chica, caja = cc$caja, color = cc$color, w = wcol, prefijo = cc$prefijo)
    }
  }
  invisible(lz)
}

#' La lámina de una sola afirmación con una sola barra: la afirmación encabeza y la barra ocupa el ancho
#'
#' La afirmación va justo encima del rótulo del box y, sin público al lado, la barra arranca en el margen (evaluación v6 de
#' los informes, 2026-12-22). Con Bottom Two Box no se usa: va como las demás.
#' @keywords internal
.lam_escala_dibujar_sola <- function(lz, espec, p, titulo_lamina = NULL) {
  g_ <- .std_geom; L <- g_("likert"); azul <- .std_color("azul"); x <- L$x_premisa; fl <- p$filas[[1]]
  cb <- .lam_escala_columnas_box(espec); wcol <- cb$ancho_col; con_n <- isTRUE(espec$mostrar_respuestas)
  g <- .lam_reparto_grosor(1L); sep <- if (length(cb$cols)) 0.62 else 0.25
  repite <- .lam_mismo_texto_alguno(p$texto, titulo_lamina)   # la pregunta que ya es el título no se repite
  wt <- g_("ancho") - g_("margen_izq") - g_("margen_der") - 0.4; ht <- if (repite) 0 else .lam_alto_txt(p$texto, wt, 20, TRUE)
  y_datos <- g_("zona_datos_y0"); yt <- y_datos + max(0.3, (g_("base_y") - 0.2 - y_datos - (ht + sep + g + 1.0)) / 2)
  if (!repite) .lam_txt(lz, p$texto, x, yt, wt, ht, 20, azul, bold = TRUE, nombre = "pregunta")
  yb <- yt + ht + sep; xb <- x + (if (nzchar(fl$actor)) 1.75 else 0); wb <- L$x_top_two_box - xb - 0.1
  if (nzchar(fl$actor)) .lam_txt(lz, fl$actor, x, yb + g / 2 - (if (con_n) 0.18 else 0.15), 1.6, 0.3, .std_pt("actor"), azul, bold = TRUE, nombre = "actor")
  if (con_n) .lam_txt(lz, .lam_n_respuestas(fl$valid), x, yb + g / 2 + 0.08, 1.7, 0.26, .std_pt("n"), .std_color("texto_tenue"), nombre = "respuestas")
  .lam_barra_apilada(lz, xb, yb, wb, .lam_escala_seg(espec, fl$i), g)
  for (cc in cb$cols) {
    .lam_txt(lz, cc$rotulo, cc$x - 0.1, yb - 0.45, wcol + 0.1, 0.26, .std_pt("rotulo_top_two_box"), cc$color, bold = TRUE, align = "center", nombre = paste0(cc$prefijo, ":rotulo"))
    # La cifra mide lo mismo que en las demás láminas de escala (Gonzalo, 2026-12-23), con "x de y" debajo si la base es chica.
    .lam_etiqueta_box(lz, espec, cc$x - 0.1, yb, g, fl$i, con_n = con_n && .lam_base_chica(espec), caja = cc$caja, color = cc$color, w = wcol + 0.1, prefijo = cc$prefijo)
  }
  l <- espec$leyenda
  .lam_leyenda(lz, yb + g + .std_comp("escala", "aire_leyenda_solo"), espec$categorias$rotulo[l], espec$categorias$color[l], centrar_en = xb + wb / 2, pt = .std_pt("leyenda_escala"))
  invisible(lz)
}

#' Partes de una escala simple: sus premisas repartidas en láminas
#'
#' Si las tarjetas de diferencias piden más láminas para caber junto a sus premisas, también las da
#' (lamina_escala_partir_por_tarjetas.R).
#' @keywords internal
.lam_escala_partes <- function(espec, premisas) {
  partes <- .lam_escala_planear_laminas(list(.lam_escala_bloque(espec, premisas)), encabezar = length(premisas) == 1L)
  .lam_escala_partir_por_tarjetas(lapply(partes, function(p) p[[1]]$premisas))
}

#' La `y` más alta a la que puede arrancar un bloque que debe quedar `sobre` pulgadas bajo el título y el subtítulo
#'
#' `.lam_con_titulo` deja dicho dónde termina el bloque del título (`prosecnur.lam_titulo_fondo`): ni el tema escrito sobre
#' la primera barra ni la cifra chica de esa barra lo tocan.
#' @keywords internal
.lam_escala_y_bajo_titulo <- function(sobre) {
  fondo <- suppressWarnings(as.numeric(getOption("prosecnur.lam_titulo_fondo", NA))[1])
  if (length(fondo) != 1L || is.na(fondo)) return(-Inf)
  fondo + sobre
}

#' Rótulo de la columna de un box en la lámina nativa, en mayúsculas (G20: "como siempre lo hemos colocado")
#'
#' Solo el texto que se dibuja en la lámina: la especificación, el Word y la UI conservan "Top Two Box".
#' @keywords internal
.lam_rotulo_box <- function(x) toupper(as.character(x))
