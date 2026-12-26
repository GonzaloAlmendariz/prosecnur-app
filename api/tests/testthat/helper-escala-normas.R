# Lámina de escala sintética y revisión de sus normas (ADR 0164): lo que se mide es la lámina escrita, no una función.

.nor_niv <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo", t5 = "SIN INF")
.nor_pub <- c("Docentes", "Estudiantes", "Egresados", "Administrativos", "Autoridades", "Empleadores", "Estudiantes 2021", "Estudiantes 2018", "Grupos de interés")
.nor_txt <- c("Las autoridades informan a tiempo las decisiones", "Los espacios de estudio son suficientes", "Los requisitos de los trámites son claros",
              "Los procesos administrativos son ágiles", "Se escuchan las sugerencias de la comunidad", "La biblioteca cuenta con el material necesario",
              "Los servicios de bienestar responden", "Los canales de comunicación son adecuados", "La infraestructura es accesible")
.nor_cola <- " y permiten desarrollar con regularidad las actividades de enseñanza e investigación de toda la comunidad"

#' Escala inventada: `n` afirmaciones, cada una con `publicos` barras (0: una barra sin público)
#' @param largo Textos largos: todos (`TRUE`), ninguno o, con un vector, solo los que diga. @param cola Lo que alarga el texto.
.nor_espec <- function(n, publicos = 0L, chica = TRUE, largo = FALSE, prefijo = "", cola = .nor_cola) {
  k <- n * max(1L, publicos); i <- seq_len(k) - 1L
  t1 <- if (chica) 2 + i %% 4 else 10 + i %% 3; t2 <- 9 + (i * 5) %% 13; t5 <- if (chica) 1 + (i * 3) %% 5 else rep(0, k); t4 <- 24 + (i * 7) %% 16
  frases <- paste0(prefijo, .nor_txt[(seq_len(n) - 1L) %% 9L + 1L], ifelse(rep_len(largo, n), cola, ""))
  d <- data.frame(item = sprintf("p%03d", seq_len(k)), N = 172, t1 = t1 / 100, t2 = t2 / 100, t3 = (100 - t1 - t2 - t4 - t5) / 100, t4 = t4 / 100, t5 = t5 / 100)
  d$rotulo <- if (publicos) rep(.nor_pub[seq_len(publicos)], n) else frases
  a <- list(d, "item", "N", paste0("t", 1:5), .nor_niv, var_etiqueta_categoria = "rotulo", colores_grupos = as.list(setNames(.std_paleta("likert"), .nor_niv)),
            barra_extra_preset = "top2box", top2box_labels = .nor_niv[3:4])
  if (publicos) { a[[1]]$g <- rep(frases, each = publicos); a$var_grupo_id <- "g" }
  do.call(preparar_escala, a)
}

.nor_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))

#' Formas de cada lámina que escribió el motor
.nor_laminas <- function(o) {
  n <- length(o$doc); lapply(seq_len(n), function(i) .lam_geom_formas(o$doc$slide$get_slide(i)$get()))
}

#' Normas incumplidas por las láminas de una escala; vacío si todas se cumplen
#' @param laminas Salida de `.nor_laminas`. @param barras,textos,cifras Lo que no puede faltar en el conjunto.
#' @param una_afirmacion `TRUE` si toda la escala es una sola afirmación comparada por públicos.
.nor_revisar <- function(laminas, barras, textos, cifras, una_afirmacion = FALSE) {
  mal <- character(0); plano <- function(x) gsub("\\s+", " ", trimws(x)); total <- 0L
  for (k in seq_along(laminas)) {
    f <- laminas[[k]]; seg <- f[f$nombre == "segmento", ]; g <- unique(round(seg$h * 2.54, 2)); ys <- sort(unique(round(seg$y, 3))); nb <- length(ys); total <- total + nb
    nueve <- una_afirmacion && nb == 9L; toca <- if (una_afirmacion && nb >= 8L) 0.95 else if (nb <= 4L) 1.30 else 1.12
    if (length(g) != 1L) mal <- c(mal, sprintf("lámina %d: barras de distinto grosor (%s cm)", k, paste(g, collapse = ", ")))
    if (any(abs(g - toca) > 0.01)) mal <- c(mal, sprintf("lámina %d: barra de %.2f cm, con %d barras le toca %.2f", k, g[which.max(abs(g - toca))], nb, toca))
    if (nb > 6L && !una_afirmacion) mal <- c(mal, sprintf("lámina %d: %d barras, máximo 6", k, nb))
    esperado <- c(cifra = "cifra", cifra_fuera = "cifra_fuera", actor = "actor", premisa = "enunciado", `leyenda:texto` = "leyenda_escala", `box:rotulo` = "rotulo_top_two_box")
    for (nm in if (nueve) setdiff(names(esperado), "cifra_fuera") else names(esperado)) {   # con nueve públicos la cifra chica va más pequeña
      pt <- f$pt[f$nombre == nm & f$tipo == "texto"]
      if (length(pt) && min(pt) < .std_pt(esperado[[nm]]) - 0.05) mal <- c(mal, sprintf("lámina %d: letra de %s a %.1f pt, estándar %.1f", k, nm, min(pt), .std_pt(esperado[[nm]])))
    }
    # Ninguna palabra más ancha que su cuadro (PowerPoint la parte por letras) y el rótulo de la columna, en una línea.
    tx <- f[f$tipo == "texto" & f$ajuste != "none" & f$nombre %in% c("premisa", "actor", "box:rotulo", "box2:rotulo"), ]
    for (i in seq_len(nrow(tx))) {
      piezas <- if (grepl("rotulo", tx$nombre[i])) tx$texto[i] else strsplit(tx$texto[i], "[[:space:]]+")[[1]]
      if (max(.lam_ancho_tinta(piezas, tx$pt[i], isTRUE(tx$bold[i]))) > tx$w[i] - 0.19) mal <- c(mal, sprintf("lámina %d: \"%s\" se parte en su cuadro", k, tx$texto[i]))
    }
    # La cifra chica se lee con su barra: su tinta queda más cerca de ella que de la barra de arriba (base de la letra a
    # 0.905 de su cuerpo bajo el margen del cuadro, y número de 0.716 de alto).
    for (i in which(f$nombre == "cifra_fuera" & f$tipo == "texto")) {
      base <- f$y[i] + 0.05 + 0.905 * f$pt[i] / 72; propia <- min(ys[ys > base - 0.01]); arriba <- ys[ys < propia - 0.01]
      if (length(arriba) && base - 0.716 * f$pt[i] / 72 - max(arriba) - max(seg$h) < propia - base)
        mal <- c(mal, sprintf("lámina %d: la cifra chica \"%s\" queda más cerca de la barra de arriba que de la suya", k, f$texto[i]))
    }
    choques <- .lam_geom_choques(f, 13.333, 7.5)
    if (nrow(choques)) mal <- c(mal, sprintf("lámina %d: %s, %s y %s", k, choques$regla, choques$a, choques$b))
    ley <- f$y[f$nombre == "leyenda:cuadro"]
    if (!length(ley)) mal <- c(mal, sprintf("lámina %d: sin leyenda", k)) else if (min(ley) < max(seg$y + seg$h) + 0.08) mal <- c(mal, sprintf("lámina %d: la leyenda toca la última barra", k))
    if (nb > 1L && min(diff(ys)) - min(seg$h) < 0.09) mal <- c(mal, sprintf("lámina %d: barras pegadas, %.2f in de aire", k, min(diff(ys)) - min(seg$h)))
  }
  if (total != barras) mal <- c(mal, sprintf("%d barras escritas de %d", total, barras))
  escrito <- plano(unlist(lapply(laminas, function(f) f$texto[f$tipo == "texto"])))
  falta <- setdiff(plano(textos), escrito)
  if (length(falta)) mal <- c(mal, sprintf("falta el texto \"%s\"", substr(falta, 1, 50)))
  tiene <- table(escrito); pide <- table(cifras)
  corto <- names(pide)[as.integer(pide) > ifelse(is.na(tiene[names(pide)]), 0L, as.integer(tiene[names(pide)]))]
  if (length(corto)) mal <- c(mal, paste("faltan cifras:", paste(corto, collapse = ", ")))
  mal
}

#' Cifras que la lámina debe escribir: las de los tramos y las del Top Two Box
.nor_cifras <- function(espec) {
  filas <- seq_len(nrow(espec$filas))
  c(unlist(lapply(filas, function(i) { s <- .lam_escala_seg(espec, i); s$cifra[s$dibujar] })), espec$box$cifras[filas])
}

#' La afirmación sola con su barra apilada (`escala_unica.forma = "apilada"`), en vez de una barra por categoría
.escala_sola_apilada <- function(env = parent.frame()) {
  testthat::local_mocked_bindings(.lam_escala_categorias_aplica = function(...) FALSE, .package = "prosecnurapp", .env = env)
}
