# =============================================================================
# reporte_word_como_leer.R — «Cómo leer este informe» del Word del recetario (N8.13)
# =============================================================================
#
# Porta el capítulo 2 de la propuesta Word (recetario_word.R:183-228): Top Two Box y Bottom Two Box con su barra de
# ejemplo (`g_box_explica`, RG:410-424), las dos tablas del redondeo, la tabla de las redacciones de la escala, las cifras
# pequeñas, las bases chicas y el recuadro (`recuadro()`, RI:148-154). Lo que cambia entre informes viene por argumento:
# el método de redondeo que usa el informe y si muestra el Bottom Two Box. Gonzalo, 2026-10-08: «falta todo lo que tenga
# que ver con cómo leer el informe en la parte de adelante del Word».

#' Lista con viñeta en el estilo «Lista de la guía» (`lista()`)
#' @keywords internal
.word_lista <- function(doc, items) {
  for (r in items) doc <- officer::body_add_fpar(doc, officer::fpar(officer::ftext(paste0("•  ", r), officer::fp_text(
    font.family = .std_word("tipografia", "fuente"), font.size = 10.5, color = .std_word("colores", "texto")))), style = "Lista de la guía")
  doc
}

#' Recuadro (`recuadro()`): fondo gris muy claro, filete navy arriba, título en negrita y las líneas debajo
#' @keywords internal
.word_recuadro <- function(doc, titulo, lineas) {
  f <- .std_word("tipografia", "fuente"); navy <- .std_word("colores", "titulos"); txt <- .std_word("colores", "texto")
  partes <- c(list(flextable::as_chunk(titulo, props = officer::fp_text(font.family = f, font.size = 10, color = navy, bold = TRUE))),
              unlist(lapply(lineas, function(l) list("\n", flextable::as_chunk(l, props = officer::fp_text(font.family = f, font.size = 9.5, color = txt)))), recursive = FALSE))
  ft <- flextable::flextable(data.frame(x = "")) |> flextable::delete_part("header") |> flextable::border_remove() |>
    flextable::width(j = 1, width = .std_word("pagina", "ancho_util")) |> flextable::bg(bg = .std_word("colores", "recuadro")) |>
    flextable::compose(j = 1, value = do.call(flextable::as_paragraph, partes)) |>
    flextable::hline_top(border = officer::fp_border(color = navy, width = 1)) |> flextable::padding(padding = 10) |> flextable::line_spacing(space = 1.3)
  doc <- flextable::body_add_flextable(doc, ft, align = "left")
  officer::body_add_par(doc, "")
}

#' Barra de ejemplo del Top Two Box o del Bottom Two Box con su llave, el nombre, la suma y cómo se forma (`g_box_explica`)
#'
#' La columna del box va como la de cualquier gráfico de escala del Word (`.word_g_escala`): el rótulo y la cifra en los
#' cuerpos de `.WORD_ESCALA_PT`, con la suma debajo. La cifra iba a 24 pt, como una cifra de portada (coordinación de
#' CCSS, 2026-11-26).
#' @param rotulos Rótulos de la escala (3 a 5); por defecto, la de acuerdo de cuatro puntos numerada.
#' @keywords internal
.word_g_box_explica <- function(pct = c(5, 5, 35, 55), arriba = TRUE, rotulos = NULL) {
  navy <- .std_word("colores", "titulos"); k <- length(pct)
  rot <- as.character(rotulos %||% c("1  Totalmente en desacuerdo", "2  En desacuerdo", "3  De acuerdo", "4  Totalmente de acuerdo"))
  stopifnot(length(rot) == k, k >= 3L, k <= 5L)
  pal <- unname(if (k == 5L) .std_paleta("likert_neutro") else if (k == 3L) .std_paleta("likert")[c(1, 3, 4)] else .std_paleta("likert")[seq_len(k)])
  x1 <- cumsum(pct); x0 <- x1 - pct; d <- data.frame(x0 = x0, x1 = x1, k = factor(rot, levels = rot), p = pct)
  idx <- if (arriba) (k - 1L):k else 1:2; col <- if (arriba) getOption("prosecnur.color_top_two_box") %||% .WORD_TINTA$verde else .std_color("naranja_bottom_two_box"); nom <- if (arriba) "Top Two Box" else "Bottom Two Box"
  a <- x0[idx[1]]; b <- x1[idx[2]]; s <- sum(pct[idx])
  g <- ggplot2::ggplot(d) + ggplot2::geom_rect(ggplot2::aes(xmin = .data$x0, xmax = .data$x1 + 0.05, ymin = 0, ymax = 1, fill = .data$k)) +
    ggplot2::scale_fill_manual(values = stats::setNames(pal, rot)) +
    ggplot2::geom_text(ggplot2::aes(x = (.data$x0 + .data$x1) / 2, y = 0.5, label = paste0(.data$p, "%")), size = .word_pt(9.5), fontface = "bold",
                       colour = navy, family = "Arial") +
    ggplot2::annotate("segment", x = c(a, a, b, (a + b) / 2), xend = c(b, a, b, (a + b) / 2), y = rep(1.35, 4), yend = c(1.35, 1.2, 1.2, 1.5), colour = col, linewidth = 0.7) +
    ggplot2::annotate("text", x = if (arriba) (a + b) / 2 else a, y = 1.72, label = if (arriba) "Las dos respuestas de acuerdo" else "Las dos respuestas de desacuerdo",
                      hjust = if (arriba) 0.5 else 0, size = .word_pt(9), fontface = "bold", colour = col, family = "Arial") +
    ggplot2::annotate("text", x = 113, y = 1.3, label = .lam_rotulo_box(nom), size = .word_pt(.WORD_ESCALA_PT$box_rotulo), fontface = "bold", colour = col, family = "Arial") +
    ggplot2::annotate("text", x = 113, y = 0.66, label = paste0(s, "%"), size = .word_pt(.WORD_ESCALA_PT$box_cifra), fontface = "bold", colour = col, family = "Arial") +
    ggplot2::annotate("text", x = 113, y = 0.26, label = paste0(pct[idx[1]], "% + ", pct[idx[2]], "%"), size = .word_pt(.WORD_ESCALA_PT$cifra_chica), colour = col, family = "Arial") +
    ggplot2::scale_x_continuous(limits = c(-2, 126), expand = c(0, 0)) + ggplot2::scale_y_continuous(limits = c(-0.35, 2.0)) +
    .word_tema() + ggplot2::guides(fill = ggplot2::guide_legend(nrow = if (k > 4L) 2L else 1L, byrow = TRUE))
  attr(g, "alto") <- 1.9 - 0.22; g
}

# La frase de una corrida ponderada (contrato base-sin-ponderar F6, §3; supuesto S-b).
.WORD_COMO_LEER_PONDERADA <- paste(
  "Los porcentajes están ponderados. La base de cada gráfico es el número de personas que respondieron, sin ponderar;",
  "por eso, en grupos chicos, “12 de 15” puede no coincidir con el porcentaje.")

#' Secciones de «Cómo leer este informe» que `como_leer` puede condicionar (clave -> título del capítulo)
#' @keywords internal
.WORD_COMO_LEER_SECCIONES <- c(top_two_box = "Top Two Box", bottom_two_box = "Bottom Two Box", redondeo = "Redondeo de las cifras",
                               misma_escala = "Una misma escala, muchas redacciones", cifras_pequenas = "Cifras muy pequeñas",
                               bases_chicas = "Bases chicas e información faltante")

#' Frase de apertura cuando el capítulo lleva sólo algunas secciones (con todas, la de siempre)
#' @keywords internal
.word_como_leer_apertura <- function(secciones, con_bottom) {
  k <- function(x) x %in% secciones
  top <- k("top_two_box"); bot <- k("bottom_two_box") && isTRUE(con_bottom)
  fr <- c(if (top && bot) "el Top Two Box y el Bottom Two Box" else if (top) "el Top Two Box" else if (bot) "el Bottom Two Box",
          if (k("redondeo")) "el redondeo", if (k("misma_escala")) "las escalas", if (k("cifras_pequenas")) "las cifras pequeñas",
          if (k("bases_chicas")) "las bases chicas y la información faltante")
  if (!length(fr)) return("Las páginas que explican al lector cómo leer las cifras del informe.")
  fr <- if (length(fr) > 1L) paste(paste(fr[-length(fr)], collapse = ", "), "y", fr[length(fr)]) else fr
  paste0("Las páginas que explican al lector cómo leer las cifras del informe: ", fr, ".")
}

#' Capítulo «Cómo leer este informe»
#'
#' @param redondeo `"estandar"`, `"resto_mayor"` o `"ambos"`: el método que usa el informe (el recuadro final lo dice).
#' @param con_bottom Si el informe muestra el Bottom Two Box.
#' @param figura,tabla Contadores de numeración: el capítulo devuelve los siguientes en `attr(doc, "siguientes")`.
#' @param secciones `NULL` (todas, como siempre) o un subconjunto de `names(.WORD_COMO_LEER_SECCIONES)`: sólo esas secciones
#'   se escriben y la numeración 2.1, 2.2... se recorre. El recuadro final no cambia.
#' @param ponderada Si la corrida está ponderada: el recuadro lo dice (contrato base-sin-ponderar F6, §3; D-b: el
#'   capítulo no se enciende solo por estar ponderada, pero si está, lo declara).
#' @param apartado `NULL` (capítulo propio, formato moderno) o el número del apartado del formato original ("2.8"): el
#'   contenido va como "2.8. Pautas para la lectura del informe" dentro del capítulo en curso, con sus partes en el
#'   tercer nivel ("2.8.1.") y sin apertura de capítulo (reporte_word_formato.R).
#' @keywords internal
.word_como_leer <- function(doc, numero = 2, redondeo = c("estandar", "resto_mayor", "ambos"), con_bottom = TRUE, figura = 1L, tabla = 1L, variante_apertura = "B",
                            ponderada = FALSE, secciones = NULL, apartado = NULL) {
  redondeo <- match.arg(redondeo); coral <- .std_word("colores", "acento")
  if (!is.null(secciones)) secciones <- intersect(names(.WORD_COMO_LEER_SECCIONES), as.character(secciones))
  lleva <- function(k) is.null(secciones) || k %in% secciones
  entrada <- if (is.null(secciones)) paste(
      "Las páginas que explican al lector cómo leer las cifras del informe: el Top Two Box", if (con_bottom) "y el Bottom Two Box," else ",",
      "el redondeo, las escalas, las cifras pequeñas, las bases chicas y la información faltante.")
    else .word_como_leer_apertura(secciones, con_bottom)
  en_apartado <- !is.null(apartado) && nzchar(apartado)
  if (en_apartado) {
    doc <- .word_cuerpo(.word_seccion(doc, .WORD_PAUTAS_TITULO, apartado), .word_pautas_entrada(entrada), mantener = TRUE)
  } else doc <- .word_apertura(doc, numero, "Cómo leer este informe", entrada, variante = variante_apertura)
  fig <- function(doc, titulo, g, base = "Ejemplo ilustrativo. Fuente: PULSO PUCP 2026.") {
    # Los ejemplos del capítulo no se numeran (`NA`, .word_rotulo): el primer gráfico y la primera tabla del estudio son los 1.
    png <- .word_png(g, attr(g, "alto")); .word_figura(doc, NA_integer_, titulo, png, alto = attr(g, "alto"), base = base) }
  tab <- function(doc, titulo, ft, base) .word_tabla(doc, NA_integer_, titulo, ft, base = base)
  s <- 0L; sec <- function(doc, t) { s <<- s + 1L; if (en_apartado) .word_subseccion(doc, t, paste0(apartado, ".", s)) else .word_seccion(doc, t, paste0(numero, ".", s)) }

  if (lleva("top_two_box")) {
  doc <- sec(doc, "Top Two Box")
  doc <- .word_cuerpo(doc, paste("El Top Two Box es la suma de los dos valores superiores de la escala. Permite comparar el acuerdo entre públicos y con mediciones de otros años.",
                                  .TTB_TEXTO_BASE), mantener = TRUE)
  doc <- fig(doc, "Cómo se calcula el Top Two Box", .word_g_box_explica(c(5, 5, 35, 55), TRUE))
  }
  if (isTRUE(con_bottom) && lleva("bottom_two_box")) {
    doc <- sec(doc, "Bottom Two Box")
    doc <- .word_cuerpo(doc, "Es la suma de los dos valores inferiores de la escala. Se usa cuando interesa el desacuerdo, por ejemplo para ubicar los aspectos que más críticas reciben. Va en naranja oscuro, al lado del Top Two Box.", mantener = TRUE)
    doc <- fig(doc, "Cómo se calcula el Bottom Two Box", .word_g_box_explica(c(12, 20, 41, 27), FALSE))
  }

  cab <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "Sin información")
  if (lleva("redondeo")) {
  doc <- sec(doc, "Redondeo de las cifras")
  doc <- .word_cuerpo(doc, "Las cifras se muestran en enteros. Hay dos maneras de redondear y el informe dice cuál usa. Las dos tablas usan el mismo ejemplo: 1, 7, 60, 110 y 0 casos de 178.", mantener = TRUE)
  n_r <- c(1, 7, 60, 110, 0); ex <- 100 * n_r / sum(n_r); std <- floor(ex + 0.5); ent <- floor(ex); rest <- ex - ent
  faltan <- 100 - sum(ent); suben <- order(-rest)[seq_len(faltan)]; res <- ent; res[suben] <- res[suben] + 1
  t_std <- as.data.frame(rbind(c("Porcentaje exacto", sprintf("%.2f%%", ex), "100%"), c("Gráfico del informe", paste0(std, "%"), paste0(sum(std), "%"))))
  names(t_std) <- c(" ", cab, "Suma")
  doc <- .word_cuerpo(doc, "Redondeo estándar. Cada porcentaje se redondea por separado al entero más cercano: desde 0.5 sube y por debajo baja. Por eso la suma de las cifras de un gráfico puede dar 99% o 101%.", mantener = TRUE)
  ft <- .word_ft_base(t_std, c(1.5, rep(0.85, 5), 0.6), size = 9) |> flextable::align(j = 2:7, align = "center", part = "all") |> flextable::bold(i = 2) |>
    flextable::color(i = 2, j = 7, color = coral) |> flextable::fontsize(size = 8.5, part = "header")
  doc <- tab(doc, "Redondeo estándar", ft, "Base: ejemplo de 178 casos.")
  t_rm <- as.data.frame(rbind(c("Porcentaje exacto", sprintf("%.2f%%", ex), "100%"), c("Parte entera", paste0(ent, "%"), paste0(sum(ent), "%")),
                              c("Resto decimal", sprintf("%.2f", rest), ""), c("Gráfico del informe", paste0(res, "%"), paste0(sum(res), "%"))))
  names(t_rm) <- c(" ", cab, "Suma")
  ft <- .word_ft_base(t_rm, c(1.5, rep(0.85, 5), 0.6), size = 9) |> flextable::align(j = 2:7, align = "center", part = "all") |> flextable::bold(i = 4) |>
    flextable::fontsize(size = 8.5, part = "header") |> flextable::color(i = 2, j = 7, color = coral)
  for (j in suben) ft <- ft |> flextable::bg(i = 3:4, j = j + 1, bg = "#FBE3E2") |> flextable::color(i = 3:4, j = j + 1, color = coral)
  doc <- .word_cuerpo(doc, "Redondeo del resto mayor. Primero se toma la parte entera de cada porcentaje. Los puntos que faltan para llegar a 100 se dan, uno por uno, a las categorías con el resto decimal más grande. La suma siempre da 100%.", mantener = TRUE)
  doc <- tab(doc, "Redondeo del resto mayor", ft, sprintf("Base: ejemplo de 178 casos. Faltan %d puntos y van a los %d restos más grandes, marcados. El %.2f%% queda en %d%%.", faltan, faltan, ex[1], res[1]))
  }

  if (lleva("misma_escala")) {
  doc <- sec(doc, "Una misma escala, muchas redacciones")
  doc <- .word_cuerpo(doc, "La redacción de la escala cambia según el estudio y el público, pero el color y el orden se mantienen: de lo negativo a lo positivo y, al final, en gris, la falta de información. El Top Two Box es siempre la suma de las dos respuestas más altas.", mantener = TRUE)
  esc <- data.frame(Escala = c("Acuerdo", "Satisfacción", "Importancia", "Utilidad", "Competencia"),
                    `1` = c("Totalmente en desacuerdo", "Muy insatisfecho", "Nada importante", "Nada útil", "Nada competente"),
                    `2` = c("En desacuerdo", "Insatisfecho", "Poco importante", "Poco útil", "Poco competente"),
                    `3` = c("De acuerdo", "Satisfecho", "Importante", "Útil", "Competente"),
                    `4` = c("Totalmente de acuerdo", "Muy satisfecho", "Muy importante", "Totalmente útil", "Totalmente competente"),
                    `Al final, en gris` = c("Sin información", "No he usado el servicio", "Sin información", "Sin información", "Sin información"), check.names = FALSE)
  ft <- .word_ft_base(esc, c(1.1, 1.15, 1.0, 0.95, 1.15, 1.0), size = 8.5) |> flextable::align(j = 2:6, align = "center", part = "all")
  for (j in 1:5) ft <- flextable::bg(ft, j = j + 1, bg = c("#FBE3D3", "#FFF4CC", "#E6F1D8", "#D5E8C7", "#ECECEC")[j], part = "header")
  doc <- tab(doc, "Redacciones de la escala y su color", ft, "Base: escalas usadas en los estudios de PULSO PUCP. El color de cada columna es el de su respuesta en los gráficos.")
  }

  if (lleva("cifras_pequenas")) {
  doc <- sec(doc, "Cifras muy pequeñas")
  doc <- .word_cuerpo(doc, "Si una cifra no cabe dentro de su color, sube sobre la barra con una línea guía. Si hay varias seguidas, se separan para no taparse, y la fila gana el aire que necesitan. Ninguna cifra se omite.", mantener = TRUE)
  ej <- data.frame(actor = c("Todas chicas salvo una", "Chicas en los dos extremos", "Tres chicas al inicio", "Tres chicas al final"), N = 120,
                   p1 = c(2, 1, 1, 30), p2 = c(1, 3, 2, 62), p3 = c(93, 47, 3, 2), p4 = c(3, 47, 40, 1), p5 = c(1, 2, 54, 5)) |>
    transform(p1 = p1 / 100, p2 = p2 / 100, p3 = p3 / 100, p4 = p4 / 100, p5 = p5 / 100)
  esp <- preparar_escala(ej, "actor", "N", paste0("p", 1:5), stats::setNames(cab, paste0("p", 1:5)),
                         colores_grupos = stats::setNames(unname(.std_paleta("likert")), cab), orden = "declarado",
                         barra_extra_preset = "top2box", top2box_labels = cab[3:4])
  doc <- fig(doc, "Cifras pequeñas en distintas posiciones de la barra", .word_g_escala(esp, envolver = 16), base = "Base: 120 casos de ejemplo. Cifras ficticias. Fuente: PULSO PUCP 2026.")
  }

  if (lleva("bases_chicas")) {
  doc <- sec(doc, "Bases chicas e información faltante")
  doc <- .word_lista(doc, c(.casos_junto_frase_larga(),   # sigue «Casos junto al porcentaje» (graficos_casos_junto.R)
                            "«Sin información» reúne a quienes no respondieron o respondieron «No sabe». Va al final de la barra, en gris, y cuenta en la base: así se ve cuántos no pudieron opinar.",
                            "Cada gráfico dice su base debajo. Si una pregunta sólo se hizo a una parte, la base lo indica, por ejemplo «Base: 20 estudiantes que respondieron Sí en la pregunta anterior»."))
  }
  # ADR 0129: con tarjetas de diferencias en el informe, sus pautas de lectura van aquí, una sola vez (reporte_word_tarjetas.R).
  if (!is.null(.tarjetas_lectura_vigente())) {
    s <- s + 1L
    doc <- if (en_apartado) .word_tarjetas_pautas(doc, .tarjetas_lectura_vigente(), paste0(apartado, ".", s), titulo = "Diferencias entre grupos", nivel = 3L)
           else .word_tarjetas_pautas(doc, .tarjetas_lectura_vigente(), paste0(numero, ".", s))
  }
  doc <- .word_recuadro(doc, if (en_apartado) "Resumen de las pautas" else "Cómo leer este informe", c(
    "Los porcentajes se calculan sobre quienes respondieron cada pregunta. La base va debajo de cada gráfico.",
    if (isTRUE(ponderada)) .WORD_COMO_LEER_PONDERADA,
    if (lleva("top_two_box")) "Top Two Box es la suma de las dos respuestas de acuerdo de la escala, sobre todas las respuestas (incluye \"No sabe\").",
    .casos_junto_frase_corta(),
    if (identical(redondeo, "resto_mayor")) "Las cifras se redondean al entero con el método del resto mayor, de modo que cada barra suma 100%."
    else if (identical(redondeo, "ambos")) "Unos gráficos redondean cada cifra por separado (una barra puede sumar 99% o 101%) y otros con el método del resto mayor (cada barra suma 100%)."
    else "Las cifras se redondean al entero por separado (desde 0.5 sube), así que una barra puede sumar 99% o 101%."))
  attr(doc, "siguientes") <- c(figura = figura, tabla = tabla)
  doc
}
