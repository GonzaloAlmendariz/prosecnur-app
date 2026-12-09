# Motor Word (.docx) del cuestionario en papel.
#
# SEGUNDO renderer del MISMO modelo que el PDF: reutiliza
# `formulario_pdf_build_model()` (agnostico del renderer) y lo pinta con
# officer + flextable, replicando las caracteristicas del motor PDF
# (`reporte_formulario_pdf.R`): portada con titulo grande, bandas de seccion
# monocroma, matrices Likert con cabecera extremos/categorias + columna especial +
# tenor con subnumeracion X.1/X.2, listas de opciones codificadas, y los dos
# lenguajes de logica (saltos / condiciones). Comparte helpers internos del PDF
# (`.form_pdf_matrix_partition_options`, `.form_pdf_matrix_header_mode`,
# `.form_pdf_matrix_label_frac`, `.form_pdf_clean_text`) para no duplicar dominio.

# PALETA DE IMPRESION MONOCROMA. El instrumento en papel es un insumo de campo:
# se imprime por cientos y se fotocopia, asi que no hay color que valga. Los
# valores salen de medir la referencia (Ser Adolescente): texto 000000 en sus 224
# ocurrencias de `w:color`, y rellenos F2F2F2 (656) / E8E8E8 (125) / D9D9D9 (19).
# Aqui habia navy #002457 para la banda de seccion con texto blanco encima: son
# 88% de tinta a todo el ancho por ejemplar, y el texto reversado es lo primero
# que se empasta al fotocopiar. Ver docs/qa/goal-formulario-replica-ser-adolescente-2026-09-24.md
#
# La jerarquia ya no la lleva el color (no hay), la llevan cuerpo, negrita y
# relleno. Por eso no quedan tokens de "acento" ni de "texto secundario": todo
# el texto es negro y lo que distingue una pista de un enunciado es el tamano y
# la cursiva, como en la referencia.
# Tipografia de la referencia: Arial Narrow en sus 4 138 usos. Estrecha a
# proposito — es lo que permite meter una matriz de 9 columnas en una pagina A4
# sin partir los rotulos de la escala. Va en UNA constante y no repetida por
# sitio: habia nueve definiciones de la fuente sueltas y una olvidada deja el documento con dos
# tipografias sin que falle ningun test.
# L36 · DOC.1: fuente, cuerpos y colores ya no son constantes de este archivo:
# viven en `inst/estandar/estandar_pulso.json` -> `cuestionario` y se leen con
# `.std_cuestionario()` (estandar_tokens.R). Los motivos de cada valor siguen
# escritos aqui abajo.
# Dos cuerpos, como la referencia: 10 pt el cuerpo (w:sz=20, 2 244 usos) y 8 pt
# lo accesorio (w:sz=16, 154). Aqui habia nueve tamanos distintos entre 7 y 11
# decididos sitio a sitio.
# SUBSECCION (L17): la referencia separa seccion y subseccion por TONO, no por
# forma — misma caja, misma negrita, mismo cuerpo, relleno mas claro (D9D9D9
# luma 217 contra DBE5F1 luma 227). E8E8E8 (232) es su equivalente monocromo y
# ya esta en el inventario de grises de la referencia: no se inventa uno nuevo.
# Rejilla: NEGRA. Decision de Gonzalo (2026-09-25): «que vaya en negro lo mas
# adecuado como bordes de tablas, pero cosas con fondo usar negro por completo
# gastaria mucha tinta». El criterio es exacto y vale la pena dejarlo escrito:
# una LINEA de 0,5 pt cubre una franja despreciable de la pagina, asi que
# oscurecerla no cuesta practicamente nada; un RELLENO cubre area, y ahi el
# gasto es real. Por eso los bordes van a negro puro y los fondos se quedan en
# F2F2F2 y D9D9D9.
#
# Lo que se gana, medido binarizando el render a 1 bit (que es lo que hace una
# fotocopiadora): con el gris A6A6A6 de la referencia (luma 166) la rejilla
# sobrevivia por encima de umbral 170 y DESAPARECIA por debajo de 166 — en una
# copia dura la tabla se quedaba en texto flotando. En negro sobrevive a
# cualquier umbral. Nos apartamos de la referencia a proposito: ella no tenia
# que sobrevivir a la fotocopiadora de nadie.
#
# El instrumento se IMPRIME Y SE FOTOCOPIA
# (insumo de campo), y la estructura de las filas cuelga de los bordes, no del
# relleno: el relleno de la referencia (F2F2F2, 5% de tinta) y nuestra zebra
# (F1F4F9, 4%) desaparecen igual en una fotocopia. Valor tomado de la referencia
# medida: A6A6A6 en 2 666 de sus bordes (~35% de tinta) frente al 19% del azul
# que habia aqui. Ver docs/qa/goal-formulario-replica-ser-adolescente-2026-09-24.md

# Ancho util: ya NO es una constante (§17). Sale de la geometria de la seccion
# (pagina - margenes, y por columna en las de dos), que es la misma que emite el
# `sectPr`: ver `reporte_formulario_geometria_word.R`.

# TRUE si el tramo ocupa el ancho completo de la caja de texto (una columna).
.form_word_tramo_is_full <- function(usable) {
  full <- .form_word_ancho_util_in(1L)
  isTRUE(all.equal(usable %||% full, full))
}

# Ancho util (pulg) de UN tramo segun su numero de columnas.
.form_word_tramo_usable_in <- function(columns) .form_word_ancho_util_in(columns)

# Parrafo con formato. Devuelve el doc (officer es inmutable: hay que reasignar).
# `keep_with_next` emite `w:keepNext` en el pPr: el parrafo no se separa de lo
# que le sigue (item 3 del checklist: el enunciado no se queda solo al pie).
.form_word_par <- function(doc, text, size = .std_cuestionario("tipografia", "cuerpo"), bold = FALSE, italic = FALSE,
                           color = .std_cuestionario("colores", "tinta"), align = "left", shade = NULL,
                           space_after = 4, space_before = 0,
                           keep_with_next = FALSE, borde = NULL, rt = NULL) {
  txt <- .form_pdf_clean_text(text %||% "")
  fp_t <- officer::fp_text(font.size = size, bold = bold, italic = italic,
                           color = color, font.family = .std_cuestionario("tipografia", "fuente"))
  args <- list(
    text.align = align,
    shading.color = if (!is.null(shade)) shade else "transparent",
    padding.top = (if (!is.null(shade)) 3 else 0) + space_before,
    padding.bottom = (if (!is.null(shade)) 3 else 0) + space_after,
    padding.left = if (!is.null(shade)) 6 else 0,
    keep_with_next = isTRUE(keep_with_next)
  )
  # Borde de la caja (banda de seccion). Solo se pasan los argumentos cuando hay
  # borde, para no declarar uno de ancho cero que no significa nada. (Ojo: officer
  # emite `w:pBdr` en casi todos los parrafos por su cuenta, tambien sin esto --
  # medido 102 antes y despues del cambio; no lo atribuyas a esta rama.)
  # `space = 0` SI es deliberado: el borde de un parrafo se dibuja `space` PUNTOS
  # por fuera del texto, asi que con un valor > 0 la banda sobresale de la tabla
  # que encabeza.
  if (!is.null(borde)) {
    args$border.top <- borde; args$border.bottom <- borde
    args$border.left <- borde; args$border.right <- borde
  }
  fp_p <- do.call(officer::fp_par, args)
  # Item 19: con formato visible en el sitio, runs por tramo (w:b/w:i/w:u, w:br).
  # `rt` tiene que decir lo mismo que `text` (el llamador lo prepara: prefijo,
  # mayusculas); si no casa, va el texto plano.
  if (!is.null(rt)) {
    runs <- .form_word_rt_alinea(rt, txt)
    if (.form_rt_tiene_formato(runs, base_b = bold, base_i = italic)) {
      # Justificado + salto manual: Word y LibreOffice ESTIRAN la linea que acaba
      # en `w:br` («Antes        de        empezar»). Con saltos, a la izquierda.
      if (identical(align, "justify") && any(vapply(runs, .form_rt_es_br, logical(1)))) {
        args$text.align <- "left"
        fp_p <- do.call(officer::fp_par, args)
      }
      vals <- .form_word_rt_ftext(runs, size = size, negrita_base = bold, italic = italic, color = color)
      return(officer::body_add_fpar(doc, do.call(officer::fpar, c(vals, list(fp_p = fp_p)))))
    }
  }
  officer::body_add_fpar(doc, officer::fpar(officer::ftext(txt, prop = fp_t), fp_p = fp_p))
}

.form_word_blank <- function(doc) officer::body_add_par(doc, "", style = "Normal")

# Estilo base compartido por las tablas (bordes finos, tipografia, layout fijo).
#
# ITEM 3 del checklist — una matriz no se parte entre paginas. El mecanismo
# elegido es `opts_word = list(split = FALSE)` de flextable 0.9.10, que es lo
# UNICO que esta version emite como `<w:cantSplit/>` en el `w:trPr` de CADA fila
# (medido: 4 filas -> 4 `cantSplit`). Se descartaron dos alternativas:
#   - `opts_word$keep_with_next`: en 0.9.10 NO produce `w:keepNext` (medido: 0).
#   - `flextable::paginate()`: emite `keepNext` en los parrafos de TODAS las
#     celdas, lo que pega la tabla ademas a lo que venga despues.
# La otra mitad del item (que la cabecera no se quede sola al pie de pagina) se
# resuelve en el parrafo del enunciado con `fp_par(keep_with_next = TRUE)`.
#
# LIMITE MEDIDO — `cantSplit` NO se emite dentro de un tramo de dos columnas.
# En una seccion con `w:cols num="2"`, una tabla con `cantSplit` cuyas filas no
# caben en lo que resta de columna hace que LibreOffice las DESCARTE en vez de
# pasarlas a la columna siguiente: la P3 "Nivel educativo" salio con "Primaria"
# y sin "Secundaria" ni "Superior" (las tres estaban en el document.xml; el PDF
# solo traia una). Aislado con el mismo modelo renderizado con y sin `split`:
# con cantSplit 0 apariciones, sin cantSplit 1. Perder contenido es peor que una
# tabla partida, y ademas el item 3 habla de MATRICES, que siempre caen en un
# tramo de una columna (el plan las manda ahi por `min_width_twips`; con
# `columns = 2`, por `full_width`, salvo `matrix_layout = "column"` angosta).
# Numero de filas por debajo del cual una tabla se considera "corta" y no debe
# repartirse entre dos columnas. Por encima, partirse es lo correcto: una bateria
# de 15 items TIENE que partirse, y para eso repite su cabecera (`tblHeader`).
.FORM_WORD_FILAS_CORTA <- 12L

.form_word_table_base <- function(ft, col_ids, no_split = TRUE) {
  bd <- officer::fp_border(color = .std_cuestionario("colores", "rejilla"), width = 0.5)
  ft <- flextable::border_remove(ft)
  ft <- flextable::border_outer(ft, border = bd, part = "all")
  # REJILLA COMPLETA (L3 del GOAL). Antes solo habia borde exterior y cada tabla
  # anadia por su cuenta el interior que le parecia; las filas se separaban por
  # el relleno de zebra, que en papel fotocopiado NO EXISTE. La referencia lleva
  # insideH/insideV en 46 de sus 50 tablas.
  ft <- flextable::border_inner(ft, border = bd, part = "all")
  ft <- flextable::padding(ft, padding = 3, part = "all")
  ft <- flextable::font(ft, fontname = .std_cuestionario("tipografia", "fuente"), part = "all")
  ft <- flextable::valign(ft, valign = "center", part = "all")
  ft <- flextable::set_table_properties(
    ft, layout = "fixed",
    opts_word = list(split = !isTRUE(no_split))
  )
  # UNA TABLA CORTA NO SE PARTE ENTRE COLUMNAS (L14 / item 22 del checklist).
  # En un tramo de dos columnas `no_split` va en FALSE a proposito: `cantSplit`
  # ahi hace que LibreOffice DESCARTE las filas en vez de pasarlas a la columna
  # siguiente (medido; las filas estan en document.xml y no llegan al PDF). La
  # via que si funciona es `keepNext` por fila, que es lo que pone `paginate()`.
  # Solo en tablas cortas: una matriz larga debe partirse.
  n_filas <- tryCatch(nrow(ft$body$dataset), error = function(e) NA_integer_)
  if (!isTRUE(no_split) && is.finite(n_filas) && n_filas <= .FORM_WORD_FILAS_CORTA) {
    ft <- flextable::paginate(ft, init = TRUE, hdr_ftr = TRUE)
  }
  ft
}

# Matriz -> flextable: 1a columna ancha (etiqueta del item) + N columnas de
# escala con el codigo impreso por celda + columna especial opcional. Cabecera
# replica el modo del PDF: "categorias" (cada opcion rotulada) o "extremos"
# (solo primer/ultimo ancla + especial). Devuelve NULL si no hay filas.
.form_word_matrix_flextable <- function(block, usable = .form_word_ancho_util_in(1L)) {
  part <- .form_pdf_matrix_partition_options(block$options, block$special_override %||% "auto")
  scale <- part$scale
  special <- part$special
  has_special <- !is.null(special)
  n_scale <- length(scale)
  items <- block$items %||% list()
  if (!n_scale || !length(items)) return(NULL)

  # Categorias de respuesta: limpieza INOCUA. La completa borra `*` y backticks
  # y aqui eso seria cambiar el texto de una categoria en el papel (regla que no
  # se negocia del checklist del motor de formulario).
  scale_codes  <- vapply(scale, function(o) .form_pdf_clean_text_safe(o$code), character(1))
  scale_labels <- vapply(scale, function(o) .form_pdf_clean_text_safe(o$label %||% o$code), character(1))
  sp_code  <- if (has_special) .form_pdf_clean_text_safe(special$code) else ""
  sp_label <- if (has_special) .form_pdf_clean_text_safe(special$label %||% special$code) else ""
  header_mode <- .form_pdf_matrix_header_mode(scale, block$header_mode %||% "auto")

  # Rol por fila: enunciado madre ("parent", sin codigos, fila fusionada),
  # sub-pregunta ("child", letra a/b/c + sangria) o fila normal (numero).
  roles <- vapply(items, function(it) {
    if (isTRUE(it$is_parent)) "parent"
    else if (nzchar(.form_pdf_clean_text(it$subletter %||% ""))) "child"
    else "normal"
  }, character(1))
  # COLUMNA PROPIA PARA EL NUMERO (L5 del GOAL). Antes iba pegado a la etiqueta
  # dentro de la misma celda (`paste0(num, ".  ", base)`), asi que las etiquetas
  # arrancaban a alturas distintas segun tuviera el numero una o dos cifras. La
  # referencia le da una columna angosta propia: su P7 mide `[276, 4814, 826...]`,
  # ~276 twips para el numero. El enunciado madre no lleva numero aqui porque su
  # fila se fusiona entera mas abajo.
  df <- data.frame(
    num = vapply(items, function(it) {
      if (isTRUE(it$is_parent)) return("")
      subl <- .form_pdf_clean_text(it$subletter %||% "")
      if (nzchar(subl)) return(subl)
      .form_pdf_clean_text(it$number %||% "")
    }, character(1)),
    lbl = vapply(items, function(it) {
      num <- .form_pdf_clean_text(it$number %||% "")
      # Limpieza que CONSERVA el enfasis: la completa borra `**` y dejaria la
      # etiqueta plana, deshaciendo aqui lo que el modelo decidio. Es el mismo
      # patron que ya mordio con las categorias — el renderer re-limpiaba.
      base <- .form_pdf_clean_text_enfasis(it$label %||% "")
      # La madre conserva su numero EN LA ETIQUETA: su fila va fusionada, no
      # tiene celda de numero donde ponerlo.
      if (isTRUE(it$is_parent) && nzchar(num)) paste0(num, ".  ", base) else base
    }, character(1)),
    stringsAsFactors = FALSE
  )
  # La madre no lleva codigos (celdas de escala vacias -> fila fusionada abajo).
  # Con `vacias` (tabla de lugares) ninguna celda lleva codigo: se escribe a mano.
  sin_codigo <- roles == "parent" | isTRUE(block$vacias)
  for (k in seq_len(n_scale)) df[[paste0("s", k)]] <- ifelse(sin_codigo, "", scale_codes[k])
  if (has_special) df[["sp"]] <- ifelse(sin_codigo, "", sp_code)
  col_ids <- names(df)
  scale_ids <- setdiff(col_ids, c("num", "lbl"))

  ft <- flextable::flextable(df)
  # Cuerpo base para TODA la tabla, ANTES de los tamanos por columna (que lo
  # pisan donde toca). Sin esto, la columna que nadie dimensiona se queda con
  # el default de flextable, 11 pt: el codigo de las opciones salia mas grande
  # que su propia etiqueta. No puede ir en .form_word_table_base(), que corre
  # al final y se llevaria por delante el 8 pt de la cabecera de la matriz.
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")

  # --- Anchos. Se calculan ANTES de componer la cabecera porque el envoltorio
  # de las etiquetas de escala depende del ancho REAL de su columna. ---
  total_cols <- n_scale + (if (has_special) 1L else 0L)
  frac <- .form_pdf_matrix_label_frac(total_cols)
  # La columna del numero sale del ancho total ANTES de repartir: si se le restara
  # solo a la etiqueta, la escala se ensancharia sola al anadirla.
  # 0.26 in y no 0.2: con el padding de 3 pt por lado, 0.2 deja 8.4 pt utiles y
  # "11" en Arial Narrow 10 pt necesita ~9 -- los items de dos cifras envolvian a
  # dos lineas y su fila salia mas alta que las demas.
  num_w <- 0.26
  # L36 · D-L36-3: «10.1» no cabe en 0.26 in y salía partido en dos líneas
  # («10.» / «1»). La columna se mide con el número más largo, con el mismo
  # padding de 3 pt por lado y la misma holgura que la cota de la escala.
  num_max_pt <- max(c(0, vapply(df$num, .form_word_ancho_pt, numeric(1), size = .std_cuestionario("tipografia", "cuerpo"))))
  num_w <- max(num_w, (num_max_pt + 9) / 72)
  resto <- usable - num_w
  lbl_w <- resto * frac
  col_w <- (resto - lbl_w) / max(1L, total_cols)

  # COTA INFERIOR POR LA PALABRA MAS LARGA (L11). El reparto por fraccion no sabe
  # que hay dentro: con 6 columnas dejaba 0.41 in por columna y "desacuerdo" ocupa
  # 35 pt (0.49 in), asi que Word partia la palabra. Aqui la columna se ensancha
  # hasta que la palabra mas larga quepa, y lo que crece la escala se lo cede la
  # etiqueta -- que es lo que hace la referencia: su frac es ~0.45, no 0.60.
  # 4 pt de padding (2 por lado, ver mas abajo) + 3 de holgura: el ancho se
  # estima escalando la sans por 0.84 y no es exacto; ajustar al pixel con una
  # medida aproximada es como no ajustar.
  pad_pt <- 7
  min_col <- (.form_word_palabra_mas_ancha_pt(
    c(scale_labels, if (has_special) sp_label else character(0)),
    .std_cuestionario("tipografia", "minimo")) + pad_pt) / 72
  if (identical(header_mode, "categorias") && min_col > col_w) {
    # La etiqueta no baja de este minimo: una matriz con la escala comoda y el
    # enunciado ilegible no es mejor que al reves.
    lbl_min <- 1.2
    col_w <- min(min_col, (resto - lbl_min) / max(1L, total_cols))
    lbl_w <- resto - col_w * total_cols
  }
  ft <- flextable::width(ft, j = "num", width = num_w)
  ft <- flextable::width(ft, j = "lbl", width = lbl_w)
  for (cid in scale_ids) ft <- flextable::width(ft, j = cid, width = col_w)

  # --- Etiquetas de cabecera ---
  # "categorias": cada opcion rotulada en su columna (Sí/No, escalas cortas).
  # "extremos": el ancla IZQUIERDA abarca la primera mitad de columnas (alineada
  # a la izquierda) y la DERECHA la segunda mitad (alineada a la derecha), como
  # el PDF — cada polo sobre su lado, no una sola celda que abarca todo.
  merge_extremos <- !identical(header_mode, "categorias") && n_scale >= 2L
  left_n <- ceiling(n_scale / 2)
  left_ids <- paste0("s", seq_len(left_n))
  right_ids <- if (n_scale > left_n) paste0("s", seq(left_n + 1L, n_scale)) else character(0)
  hdr <- stats::setNames(rep("", length(col_ids)), col_ids)
  if (identical(header_mode, "categorias")) {
    # Pre-envuelve por ANCHO REAL de la columna, no por numero de caracteres.
    # Antes eran 11 caracteres fijos mientras la celda se mide en pulgadas: nada
    # comprobaba que la palabra mas larga cupiera, y no cabia.
    ancho_pt <- col_w * 72 - pad_pt
    for (k in seq_len(n_scale)) {
      hdr[[paste0("s", k)]] <- .form_word_wrap_pt(scale_labels[k], ancho_pt, .std_cuestionario("tipografia", "minimo"))
    }
    if (has_special) hdr[["sp"]] <- .form_word_wrap_pt(sp_label, ancho_pt, .std_cuestionario("tipografia", "minimo"))
  } else if (merge_extremos) {
    hdr[["s1"]] <- scale_labels[1]                                       # ancla izquierda
    if (length(right_ids)) hdr[[right_ids[1]]] <- scale_labels[n_scale]  # ancla derecha
    if (has_special) hdr[["sp"]] <- sp_label
  } else {
    hdr[["s1"]] <- scale_labels[1]
    if (has_special) hdr[["sp"]] <- sp_label
  }
  # La celda superior izquierda arranca VACIA: desde L17 el sub-grupo tiene banda
  # propia encima de la matriz, y desde L16 esta celda es del enunciado, que la
  # compone `.form_word_esquina_matriz()` al final.
  hdr[["lbl"]] <- ""
  ft <- do.call(flextable::set_header_labels, c(list(ft), as.list(hdr)))
  if (merge_extremos) {
    if (length(left_ids) >= 2L) ft <- flextable::merge_at(ft, i = 1, j = left_ids, part = "header")
    if (length(right_ids) >= 2L) ft <- flextable::merge_at(ft, i = 1, j = right_ids, part = "header")
  }

  # --- Estilo: cabecera con relleno gris, todo el texto negro; la jerarquia la
  # llevan negrita y cuerpo, no el color. Escala centrada, zebra por fila. ---
  ft <- flextable::bg(ft, bg = .std_cuestionario("colores", "banda"), part = "header")
  ft <- flextable::color(ft, color = .std_cuestionario("colores", "tinta"), part = "header")
  ft <- flextable::color(ft, j = "lbl", color = .std_cuestionario("colores", "tinta"), part = "header")
  ft <- flextable::bold(ft, part = "header")
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "minimo"), part = "header")
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "body")
  ft <- flextable::color(ft, j = "lbl", color = .std_cuestionario("colores", "tinta"), part = "body")
  ft <- flextable::align(ft, j = scale_ids, align = "center", part = "all")
  ft <- flextable::align(ft, j = "lbl", align = "left", part = "all")
  ft <- flextable::align(ft, j = "num", align = "center", part = "all")
  # En extremos, las anclas van pegadas a su extremo (izq/der), no centradas.
  if (merge_extremos) {
    ft <- flextable::align(ft, i = 1, j = left_ids, align = "center", part = "header")
    if (length(right_ids)) ft <- flextable::align(ft, i = 1, j = right_ids, align = "center", part = "header")
  }
  even <- which(seq_len(nrow(df)) %% 2L == 0L)
  if (length(even)) ft <- flextable::bg(ft, i = even, bg = .std_cuestionario("colores", "cebra"), part = "body")
  # Sub-preguntas (competencias): el enunciado madre ocupa toda la fila (merge)
  # y los hijos van sangrados con su letra a/b/c.
  parent_rows <- which(roles == "parent")
  child_rows <- which(roles == "child")
  for (pr in parent_rows) ft <- flextable::merge_at(ft, i = pr, j = col_ids, part = "body")
  if (length(child_rows)) ft <- flextable::padding(ft, i = child_rows, j = "lbl", padding.left = 16, part = "body")
  # Salto por-FILA (filtro): "Si responde «No», salto a la N" bajo la etiqueta,
  # en cursiva, como la referencia. Se compone la celda (etiqueta + salto).
  # Etiqueta de cada item: se compone SIEMPRE por tramos para pintar el enfasis
  # del autor (`**sujeto**`), que antes se borraba. El salto por-fila, si lo hay,
  # se anade como un chunk mas en cursiva.
  item_skips <- vapply(items, function(it) .form_pdf_clean_text(it$skip %||% ""), character(1))
  for (ri in seq_len(nrow(df))) {
    # Item 19 / L15: los tramos del modelo (enfasis del autor y HTML), con el
    # numero de la madre delante como tramo plano.
    it <- items[[ri]]
    num_m <- .form_pdf_clean_text(it$number %||% "")
    rt <- .form_word_rt_prefijo(if (isTRUE(it$is_parent) && nzchar(num_m)) paste0(num_m, ".  ") else "",
                                .form_rt_campo(it, "label"))
    trozos <- .form_word_rt_chunks(rt)
    if (!length(trozos)) next
    if (nzchar(item_skips[ri])) {
      trozos <- c(trozos, list(flextable::as_chunk(
        paste0("\n", item_skips[ri]),
        props = officer::fp_text(italic = TRUE, color = .std_cuestionario("colores", "tinta"),
                                 font.size = .std_cuestionario("tipografia", "minimo"), font.family = .std_cuestionario("tipografia", "fuente")))))
    } else if (!.form_rt_tiene_formato(rt)) {
      next   # sin formato ni salto no hay nada que componer
    }
    ft <- flextable::compose(ft, i = ri, j = "lbl", part = "body",
                             value = do.call(flextable::as_paragraph, trozos))
  }
  # La rejilla completa la pone .form_word_table_base; no hace falta el interior
  # vertical suelto que habia aqui.
  ft <- .form_word_table_base(ft, col_ids, no_split = .form_word_tramo_is_full(usable))
  # DESPUES de table_base a proposito: ese helper hace `padding(part = "all")` y
  # se lleva por delante cualquier padding por columna puesto antes. El ancho
  # util de la columna de escala es el que entra en el calculo del envoltorio,
  # asi que si aqui quedaran los 3 pt por lado del helper, la palabra mas larga
  # volveria a no caber -- que es exactamente lo que pasaba.
  ft <- flextable::padding(ft, j = "num", padding.left = 2, padding.right = 2, part = "all")
  ft <- flextable::padding(ft, j = scale_ids, padding.left = 2, padding.right = 2, part = "all")
  # LO ULTIMO, y a proposito (L16): la esquina fusiona y re-estila `num`+`lbl`, y
  # todo lo de arriba —`align(j="num", "center")`, el 8 pt de la cabecera,
  # `table_base`— la pisaria si fuera antes.
  ft <- .form_word_esquina_matriz(ft, block$tenor %||% "", numero = block$number %||% "",
                                  hint = block$hint %||% "",
                                  enunciado_rt = block$tenor_rt, hint_rt = block$hint_rt)
  ft
}

# Lista de opciones (pregunta suelta) -> flextable de 2 columnas: codigo | etiqueta.
# Ancho de un texto en PUNTOS para la tipografia del formulario. R no trae la
# metrica de Arial Narrow de forma fiable, asi que se mide en la sans del
# dispositivo y se escala: Arial Narrow es ~84% del ancho de Arial. Medido en
# sans a 8 pt, "desacuerdo" da 42.0 pt; a 0.84 quedan 35.3, que es lo que ocupa
# de verdad. Es una aproximacion declarada, no una metrica exacta: por eso los
# consumidores dejan holgura en vez de ajustar al pixel.
.FORM_WORD_NARROW_RATIO <- 0.84
.form_word_ancho_pt <- function(txt, size) {
  txt <- .form_pdf_clean_text_safe(txt %||% "")
  if (!nzchar(txt)) return(0)
  w <- tryCatch(
    grid::convertWidth(
      grid::grobWidth(grid::textGrob(txt, gp = grid::gpar(fontsize = size))),
      "points", valueOnly = TRUE),
    error = function(e) NA_real_)
  # Sin dispositivo grafico abierto la medicion falla; se cae a una estimacion
  # por caracter (0.5 em) para no romper el render.
  if (!is.finite(w)) w <- nchar(txt) * size * 0.5
  w * .FORM_WORD_NARROW_RATIO
}

# Envuelve por ANCHO REAL, no por numero de caracteres. El motor envolvia a 11
# caracteres fijos mientras la celda se mide en pulgadas, asi que nada comprobaba
# que la palabra mas larga cupiera: "Totalmente en desacuerdo" salia como
# "Totalm/ente ... desacu/erdo". Nunca parte una palabra: si una no cabe, la
# devuelve entera y que el llamador decida (ensanchar la columna es su trabajo).
.form_word_wrap_pt <- function(txt, ancho_pt, size) {
  txt <- .form_pdf_clean_text_safe(txt %||% "")
  if (!nzchar(txt)) return("")
  palabras <- strsplit(txt, "\\s+")[[1]]
  palabras <- palabras[nzchar(palabras)]
  if (!length(palabras)) return("")
  lineas <- character(0); cur <- ""
  for (w in palabras) {
    cand <- if (nzchar(cur)) paste(cur, w) else w
    if (!nzchar(cur) || .form_word_ancho_pt(cand, size) <= ancho_pt) {
      cur <- cand
    } else {
      lineas <- c(lineas, cur); cur <- w
    }
  }
  paste(c(lineas, cur), collapse = "\n")
}

# Palabra mas larga de un juego de etiquetas, en puntos. Es la cota inferior del
# ancho de columna: por debajo de eso Word parte la palabra, haga lo que haga el
# envoltorio.
.form_word_palabra_mas_ancha_pt <- function(labels, size) {
  ws <- unlist(strsplit(paste(labels, collapse = " "), "\\s+"), use.names = FALSE)
  ws <- ws[nzchar(ws)]
  if (!length(ws)) return(0)
  max(vapply(ws, .form_word_ancho_pt, numeric(1), size = size))
}

# Enunciado como PRIMERA FILA de la tabla de la pregunta (L4 del GOAL). En la
# referencia cada pregunta es UNA tabla y su primera fila es el enunciado
# sombreado; aqui el enunciado era un parrafo suelto encima de la tabla, sin
# relacion estructural con ella: si la pagina cortaba justo ahi el enunciado se
# quedaba arriba y sus opciones abajo, y en papel eso es una pregunta sin texto.
# `hint` va en la MISMA celda, como segundo chunk en cursiva y cuerpo menor.
.form_word_cabecera_enunciado <- function(ft, col_ids, enunciado, hint = "",
                                          enunciado_rt = NULL, hint_rt = NULL) {
  enunciado <- .form_pdf_clean_text(enunciado %||% "")
  hint <- .form_pdf_clean_text(hint %||% "")
  if (!nzchar(enunciado)) return(ft)
  vals <- stats::setNames(as.list(rep("", length(col_ids))), col_ids)
  vals[[col_ids[1]]] <- enunciado
  ft <- do.call(flextable::set_header_labels, c(list(ft), vals))
  ft <- flextable::merge_at(ft, i = 1, j = col_ids, part = "header")
  # El enunciado va entero en negrita; sus tramos (item 19) aportan cursiva,
  # subrayado y saltos.
  chunks <- .form_word_rt_chunks(.form_word_rt_alinea(enunciado_rt, enunciado), negrita_base = TRUE)
  chunks <- c(chunks, .form_word_hint_chunks(hint, hint_rt))
  ft <- flextable::compose(ft, i = 1, j = col_ids[1], part = "header",
                           value = do.call(flextable::as_paragraph, chunks))
  ft <- flextable::bg(ft, bg = .std_cuestionario("colores", "cebra"), part = "header")
  ft <- flextable::align(ft, align = "left", part = "header")
  ft <- flextable::valign(ft, valign = "top", part = "header")
  ft
}

# L16 — EL ENUNCIADO DE LA BATERIA VIVE EN LA ESQUINA DE SU MATRIZ.
#
# Hasta aqui el tenor se pintaba como parrafo suelto ENCIMA de la tabla. La
# referencia tiene DOS patrones y hay que distinguirlos, porque parecen el mismo:
#   - P10..P18: parrafo de leyenda a todo el ancho ("...considerando que 1 es
#     fuertemente en desacuerdo, 2 en desacuerdo...") y en la esquina un MUNON
#     corto con puntos suspensivos ("P10. Cuan de acuerdo estas con...").
#   - P20..P22: sin leyenda, y el enunciado ENTERO en la esquina, envuelto a dos
#     lineas junto a la cabecera de escala ("P20. Por favor senala que tan de
#     acuerdo estas con las siguientes afirmaciones:").
# El motor no inventa munones —eso seria reescribir al autor—, asi que implementa
# el patron P20: el enunciado completo, numerado, en la esquina. El munon y la
# leyenda son L18 y necesitan un campo que hoy no existe.
#
# Es la misma razon de L4: separado de su tabla, el enunciado se corta de ella.
# La esquina fusiona `num` + `lbl` porque en la referencia el "P20." arranca en
# la columna del numero de item, no en la de la etiqueta.
.form_word_esquina_matriz <- function(ft, enunciado, numero = "", hint = "",
                                      enunciado_rt = NULL, hint_rt = NULL) {
  enunciado <- .form_pdf_clean_text_enfasis(enunciado %||% "")
  if (!nzchar(enunciado)) return(ft)
  numero <- .form_pdf_clean_text(numero %||% "")
  hint <- .form_pdf_clean_text(hint %||% "")
  texto <- if (nzchar(numero)) paste0(numero, ".  ", enunciado) else enunciado

  ft <- flextable::merge_at(ft, i = 1, j = c("num", "lbl"), part = "header")
  rt <- .form_word_rt_prefijo(if (nzchar(numero)) paste0(numero, ".  ") else "",
                              .form_word_rt_alinea(enunciado_rt, enunciado))
  chunks <- .form_word_rt_chunks(rt, negrita_base = TRUE)
  chunks <- c(chunks, .form_word_hint_chunks(hint, hint_rt))
  ft <- flextable::compose(ft, i = 1, j = "num", part = "header",
                           value = do.call(flextable::as_paragraph, chunks))
  # La esquina va al cuerpo (10 pt) y alineada a la izquierda: el resto de la
  # cabecera es escala a 8 pt centrada, y heredarlo dejaba el enunciado diminuto.
  ft <- flextable::fontsize(ft, j = "num", size = .std_cuestionario("tipografia", "cuerpo"), part = "header")
  ft <- flextable::align(ft, j = "num", align = "left", part = "header")
  ft <- flextable::valign(ft, j = "num", valign = "top", part = "header")
  ft
}

.form_word_options_flextable <- function(opts, usable = .form_word_ancho_util_in(1L),
                                        enunciado = "", hint = "",
                                        enunciado_rt = NULL, hint_rt = NULL) {
  if (!length(opts)) return(NULL)
  # Categorias de respuesta: limpieza INOCUA (ver .form_word_matrix_flextable).
  codes  <- vapply(opts, function(o) .form_pdf_clean_text_safe(o$code %||% ""), character(1))
  labels <- vapply(opts, function(o) .form_pdf_clean_text_safe(o$label %||% o$code %||% ""), character(1))
  # Salto por-opcion (lenguaje "saltos"): "Salto a la 5" / "Termina la encuesta"
  # sobre la opcion que lo dispara. Si ninguna lo trae, tabla de 2 columnas.
  skips  <- vapply(opts, function(o) .form_pdf_clean_text(o$paper_skip %||% ""), character(1))
  has_skip <- any(nzchar(skips))
  # FILA HORIZONTAL (L8 del GOAL). En la referencia una pregunta de pocas opciones
  # con etiquetas breves no gasta una fila por opcion: van todas en UNA, alternando
  # etiqueta y codigo (`Femenino | 1 | Masculino | 2 | Otro | 3`). Es la mitad de
  # la densidad que le faltaba al motor.
  #
  # El corte es por ANCHO MEDIDO, no por numero de opciones: un umbral tipo
  # `length(opts) <= 3` es la clase de criterio a ojo que el §2 del checklist ya
  # se comio una vez. Consecuencia buscada: el mismo juego de opciones puede ir
  # horizontal en un tramo de una columna y vertical en uno de dos, porque el
  # ancho util es la mitad.
  #
  # Con saltos por opcion se queda vertical: cada salto necesita su propia celda.
  # Item 18: la columna del codigo arranca en 0.28 in y crece hasta el codigo
  # mas ancho medido (tope 0.56), luego baja su cuerpo hasta 7 pt
  # (reporte_formulario_codigos.R). Un codigo que ya cabia no cambia nada.
  cg_h <- .form_word_codigo_geom(codes, 0.28)
  cod_w <- cg_h$width
  pad_pt <- 6
  anchos <- vapply(seq_along(labels), function(i) {
    .form_word_ancho_pt(labels[i], .std_cuestionario("tipografia", "cuerpo")) + cod_w * 72 + pad_pt * 2
  }, numeric(1))
  horizontal <- !has_skip && length(opts) >= 2L && sum(anchos) <= usable * 72

  # Sin etiquetas (la escala de un `range`, 0 a 10): una celda por codigo, todas
  # del mismo ancho y llenando la columna. Antes alternaba celdas de etiqueta
  # vacias con las del codigo, de anchos dispares, y la tabla se salia de su
  # columna.
  # Como en el PDF (.form_pdf_options_horizontal), basta con que quepa cada
  # codigo en su celda: medida con la columna del codigo, 0 a 10 caia en lista.
  solo_codigos <- !has_skip && length(opts) >= 2L && !any(nzchar(trimws(labels)))
  if (solo_codigos) {
    horizontal <- sum(vapply(codes, .form_word_ancho_pt, numeric(1), size = cg_h$size) + 10) <= usable * 72
  }
  if (horizontal && solo_codigos) {
    ids <- paste0("c", seq_along(codes))
    df <- as.data.frame(as.list(stats::setNames(codes, ids)), stringsAsFactors = FALSE)
    ft <- flextable::flextable(df)
    if (!nzchar(.form_pdf_clean_text(enunciado %||% ""))) {
      ft <- flextable::delete_part(ft, part = "header")
    }
    ft <- flextable::fontsize(ft, size = cg_h$size, part = "all")
    for (j in ids) ft <- flextable::width(ft, j = j, width = usable / length(ids))
    ft <- flextable::align(ft, align = "center", part = "body")
    ft <- flextable::bold(ft, part = "body")
    ft <- .form_word_cabecera_enunciado(ft, names(df), enunciado, hint, enunciado_rt, hint_rt)
    ft <- .form_word_table_base(ft, names(df), no_split = .form_word_tramo_is_full(usable))
    return(ft)
  }

  if (horizontal) {
    vals <- character(0); ids <- character(0)
    for (i in seq_along(labels)) {
      vals <- c(vals, labels[i], codes[i])
      ids <- c(ids, paste0("l", i), paste0("c", i))
    }
    df <- as.data.frame(as.list(stats::setNames(vals, ids)), stringsAsFactors = FALSE)
    ft <- flextable::flextable(df)
    # Solo se borra la cabecera si no hay enunciado que poner en ella (L4).
    if (!nzchar(.form_pdf_clean_text(enunciado %||% ""))) {
      ft <- flextable::delete_part(ft, part = "header")
    }
    ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")
    # Las etiquetas se reparten TODO el ancho sobrante en proporcion a lo que
    # miden, para que la tabla llene su columna: si no, queda mas corta que sus
    # vecinas y en la pagina se nota el desnivel. El denominador es la suma de
    # los anchos de ETIQUETA, no la de `anchos` (que ya incluye codigo y padding);
    # con esa de mas, la tabla se quedaba corta.
    sobra <- usable - cod_w * length(labels)
    w_lbl <- vapply(labels, .form_word_ancho_pt, numeric(1), size = .std_cuestionario("tipografia", "cuerpo")) / 72
    suma_lbl <- max(sum(w_lbl), 1e-6)
    for (i in seq_along(labels)) {
      ft <- flextable::width(ft, j = paste0("l", i),
                             width = max(0.25, sobra * w_lbl[i] / suma_lbl))
      ft <- flextable::width(ft, j = paste0("c", i), width = cod_w)
      ft <- flextable::align(ft, j = paste0("c", i), align = "center", part = "body")
      ft <- flextable::bold(ft, j = paste0("c", i), part = "body")
      ft <- flextable::align(ft, j = paste0("l", i), align = "left", part = "body")
      if (cg_h$size < .std_cuestionario("tipografia", "cuerpo")) {
        ft <- flextable::fontsize(ft, j = paste0("c", i), size = cg_h$size, part = "body")
      }
    }
    ft <- .form_word_opciones_rt(ft, opts, labels, paste0("l", seq_along(labels)))
    ft <- .form_word_cabecera_enunciado(ft, names(df), enunciado, hint, enunciado_rt, hint_rt)
    ft <- .form_word_table_base(ft, names(df), no_split = .form_word_tramo_is_full(usable))
    return(ft)
  }

  df <- if (has_skip) {
    data.frame(code = codes, label = labels,
               skip = skips,
               stringsAsFactors = FALSE)
  } else {
    data.frame(code = codes, label = labels, stringsAsFactors = FALSE)
  }
  ft <- flextable::flextable(df)
  # Sin enunciado no hay cabecera que pintar y la tabla arranca en las opciones.
  if (!nzchar(.form_pdf_clean_text(enunciado %||% ""))) {
    ft <- flextable::delete_part(ft, part = "header")
  }
  # Cuerpo base para TODA la tabla, ANTES de los tamanos por columna (que lo
  # pisan donde toca). Sin esto, la columna que nadie dimensiona se queda con
  # el default de flextable, 11 pt: el codigo de las opciones salia mas grande
  # que su propia etiqueta. No puede ir en .form_word_table_base(), que corre
  # al final y se llevaria por delante el 8 pt de la cabecera de la matriz.
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")

  # En un tramo angosto (dos columnas) la columna de saltos se encoge con el
  # resto; nunca puede llevarse mas de un tercio del ancho disponible.
  # Item 18: 0.4 in es el piso de la columna del codigo; crece hasta el codigo
  # mas ancho medido (tope 0.8) y luego baja su cuerpo hasta 7 pt.
  cg_v <- .form_word_codigo_geom(codes, 0.4)
  code_w <- cg_v$width
  skip_w <- min(1.7, max(0.8, (usable - code_w) / 3))
  ft <- flextable::width(ft, j = "code", width = code_w)
  if (has_skip) {
    ft <- flextable::width(ft, j = "label", width = usable - code_w - skip_w)
    ft <- flextable::width(ft, j = "skip", width = skip_w)
    ft <- flextable::align(ft, j = "skip", align = "right", part = "body")
    ft <- flextable::italic(ft, j = "skip", part = "body")
    ft <- flextable::color(ft, j = "skip", color = .std_cuestionario("colores", "tinta"), part = "body")
    ft <- flextable::fontsize(ft, j = "skip", size = .std_cuestionario("tipografia", "minimo"), part = "body")
  } else {
    ft <- flextable::width(ft, j = "label", width = usable - code_w)
  }
  ft <- flextable::align(ft, j = "code", align = "center", part = "body")
  ft <- flextable::color(ft, j = "code", color = .std_cuestionario("colores", "tinta"), part = "body")
  ft <- flextable::bold(ft, j = "code", part = "body")
  if (cg_v$size < .std_cuestionario("tipografia", "cuerpo")) {
    ft <- flextable::fontsize(ft, j = "code", size = cg_v$size, part = "body")
  }
  ft <- flextable::fontsize(ft, j = "label", size = .std_cuestionario("tipografia", "cuerpo"), part = "body")
  even <- which(seq_len(nrow(df)) %% 2L == 0L)
  if (length(even)) ft <- flextable::bg(ft, i = even, bg = .std_cuestionario("colores", "cebra"), part = "body")
  ft <- .form_word_opciones_rt(ft, opts, labels, "label")
  ft <- .form_word_cabecera_enunciado(ft, names(df), enunciado, hint, enunciado_rt, hint_rt)
  ft <- .form_word_table_base(ft, names(df), no_split = .form_word_tramo_is_full(usable))
  ft
}

# --- ITEM 5 del checklist: ninguna caja dibujada, todo lo que enmarque va en tabla ---
#
# El consentimiento del instrumento artesanal DESAPARECIO en Word porque era una
# caja de texto (`w:drawing`) sin rama `mc:Fallback`; LibreOffice si la pintaba,
# asi que todos los chequeos por PDF lo daban por bueno. La forma robusta —y la
# unica que este motor admite para enmarcar— es una tabla de una fila y una
# celda con bordes.
# Que se enmarca: el consentimiento SIEMPRE (es el bloque que desaparecio), y
# cualquier bloque que el autor marque explicitamente como caja.
#
# `intro` queda DELIBERADAMENTE fuera: el bloque "INSTRUCCIONES" que este motor
# inyecta por defecto cuando el instrumento no trae hoja `paper` no es una caja
# que nadie pidiera, y enmarcarlo cambiaria la salida de todos los formularios
# existentes. Quien quiera enmarcar su introduccion lo declara con
# `kind`/`layout` = caja/recuadro/box.
.FORM_WORD_PAPER_FRAMED <- "consent|consentimiento|asentimiento|box|caja|marco|frame|recuadro"

# Normaliza acentos para que "introducción" case con "intro" y
# "consentimiento informado" con "consent".
# Consentimiento en sentido estricto: el marco lo comparten mas bloques (caja,
# recuadro, intro declarada), pero la casilla de acuerdo solo tiene sentido aqui.
.FORM_WORD_PAPER_CONSENT <- "consent|consentimiento|asentimiento"
.form_word_paper_is_consent <- function(block) {
  raw <- paste(c(block$paper_kind %||% "", block$layout %||% ""), collapse = " ")
  norm <- iconv(raw, to = "ASCII//TRANSLIT")
  if (is.na(norm)) norm <- raw
  grepl(.FORM_WORD_PAPER_CONSENT, tolower(norm))
}

.form_word_paper_is_framed <- function(block) {
  raw <- paste(c(block$paper_kind %||% "", block$layout %||% ""), collapse = " ")
  norm <- iconv(raw, to = "ASCII//TRANSLIT")
  if (is.na(norm)) norm <- raw
  grepl(.FORM_WORD_PAPER_FRAMED, tolower(norm))
}

# Casilla de acuerdo bajo el texto del consentimiento: una celda marcable por
# categoria, rotulada con SU PROPIA etiqueta. Las etiquetas salen del instrumento
# (`model$consent_options`, que el modelo arma desde la pregunta declarada en
# `consent_var`), NUNCA de aqui: escribir "Si"/"No" a mano seria inventar las
# categorias de respuesta de un instrumento acordado con el cliente, que es
# justo lo que prohibe la regla que no se negocia del checklist. Sin
# `consent_var` declarado no se pinta la casilla y se dice por que.
.form_word_acuerdo_flextable <- function(opts, usable = .form_word_ancho_util_in(1L)) {
  if (!length(opts)) return(NULL)
  labels <- vapply(opts, function(o) .form_pdf_clean_text_safe(o$label %||% o$code %||% ""), character(1))
  # Columna de relleno al principio. Sin `tblW` el .docx no dice cuanto mide la
  # tabla y LibreOffice la estira al contenedor: las casillas salian del ancho de
  # media pagina aunque el `tblGrid` dijera 374 twips. En vez de pelear con
  # `tblW` (con `layout = "autofit"` + `width` se encogian OTRAS tablas), la
  # tabla ocupa el ancho util entero y el sobrante se va a una celda muda sin
  # borde, a la izquierda. Determinista y sin efectos a distancia.
  ids <- c("pad", as.vector(rbind(paste0("l", seq_along(labels)), paste0("m", seq_along(labels)))))
  vals <- c("", as.vector(rbind(labels, rep("", length(labels)))))
  df <- as.data.frame(as.list(stats::setNames(vals, ids)), stringsAsFactors = FALSE)
  ft <- flextable::flextable(df)
  ft <- flextable::delete_part(ft, part = "header")
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")
  ft <- flextable::font(ft, fontname = .std_cuestionario("tipografia", "fuente"), part = "all")
  # El rotulo mide lo que mide su texto, no media pagina: repartir el ancho a
  # partes iguales dejaba dos bloques enormes con una rendija entre medias, que
  # no se parece a una casilla marcable.
  marca_w <- 0.26
  # +0.30 in de holgura, no +0.14: el ancho se ESTIMA (sans x 0,84) y si el
  # rotulo no cabe se parte en dos lineas y el alto exacto de la fila lo recorta.
  # Es el mismo error del numero de item: ajustar al pixel con una medida
  # aproximada es como no ajustar.
  w_lbl <- vapply(labels, .form_word_ancho_pt, numeric(1), size = .std_cuestionario("tipografia", "cuerpo")) / 72 + 0.30
  ft <- flextable::width(ft, j = "pad",
                         width = max(0.1, usable - sum(w_lbl) - marca_w * length(labels)))
  for (i in seq_along(labels)) {
    ft <- flextable::width(ft, j = paste0("l", i), width = w_lbl[i])
    ft <- flextable::width(ft, j = paste0("m", i), width = marca_w)
    ft <- flextable::align(ft, j = paste0("l", i), align = "right", part = "body")
    ft <- flextable::bold(ft, j = paste0("l", i), part = "body")
  }
  ft <- flextable::height(ft, height = 0.26, part = "body")
  # "atleast" y no "exact": con alto exacto, un rotulo que se parta queda
  # CORTADO a media letra en vez de empujar la fila.
  ft <- flextable::hrule(ft, rule = "atleast", part = "body")
  ft <- flextable::border_remove(ft)
  bd <- officer::fp_border(color = .std_cuestionario("colores", "tinta"), width = 0.5)
  # Se enmarcan SOLO las celdas de marca: el rotulo va suelto a su izquierda, como
  # en la referencia («☐ Si  ☐ No»), no dentro de una caja.
  # `vline_left`/`hline_top` no aceptan `j`: se dibuja celda a celda con
  # `flextable::border()`, que sí toma i/j y pone las cuatro caras.
  for (i in seq_along(labels)) {
    ft <- flextable::border(ft, i = 1, j = paste0("m", i), part = "body",
                            border.top = bd, border.bottom = bd,
                            border.left = bd, border.right = bd)
  }
  flextable::set_table_properties(ft, layout = "fixed", opts_word = list(split = FALSE))
}

# Bloque `paper` enmarcado -> flextable 1x1 con borde negro. El titulo va como
# primer chunk (bold, mayusculas) y el cuerpo debajo, en la MISMA celda,
# para que el marco abarque a los dos.
# Casillas del folio de la portada: rotulo + N celdas vacias para escribir el
# numero de encuesta a mano. En la referencia esto vive en la PAGINA 1, no en la
# cabecera corrida -- su pagina 3 no lo lleva. Por eso va en el cuerpo: ahi se
# puede usar una flextable de verdad, con sus bordes. La cabecera de officer solo
# admite `block_table`, que sale sin rejilla (el XML trae las celdas y en el papel
# no se ve nada) y no respeta el ancho pedido.
.form_word_casillas_folio <- function(n = 4L, ancho_celda = 0.22) {
  df <- as.data.frame(matrix("", nrow = 1, ncol = n), stringsAsFactors = FALSE)
  names(df) <- paste0("c", seq_len(n))
  ft <- flextable::flextable(df)
  ft <- flextable::delete_part(ft, part = "header")
  # Tipografia y cuerpo TAMBIEN aqui. Esta tabla se escribio despues que el resto
  # y se quedo con los de flextable (Helvetica 11 pt): 14 runs con otra fuente y
  # 8 cuerpos a 11 pt en un documento que se declara todo Arial Narrow a 10/8.
  # Ningun test lo vio; lo destapo medir la vara del GOAL.
  ft <- flextable::font(ft, fontname = .std_cuestionario("tipografia", "fuente"), part = "all")
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")
  for (cid in names(df)) ft <- flextable::width(ft, j = cid, width = ancho_celda)
  ft <- flextable::height(ft, height = 0.24, part = "body")
  ft <- flextable::hrule(ft, rule = "exact", part = "body")
  ft <- flextable::border_remove(ft)
  bd <- officer::fp_border(color = .std_cuestionario("colores", "tinta"), width = 0.5)
  ft <- flextable::border_outer(ft, border = bd, part = "body")
  ft <- flextable::border_inner_v(ft, border = bd, part = "body")
  flextable::set_table_properties(ft, layout = "fixed", opts_word = list(split = FALSE))
}

# Caja de escritura: tabla 1x1 vacia con borde y alto fijo. La referencia NO usa
# guiones bajos para que el encuestador escriba, usa una celda: los guiones se
# corren al escribir encima y, con una tipografia estrecha, una tira fija de 60
# ya no cabe en una columna -- envuelve y deja un guion suelto en la linea de
# abajo. Una celda no depende del ancho de la fuente ni de la columna.
.form_word_caja_vacia <- function(usable = .form_word_ancho_util_in(1L), alto = 0.3,
                                  enunciado = "", hint = "", enunciado_rt = NULL, hint_rt = NULL) {
  ft <- flextable::flextable(data.frame(cell = "", stringsAsFactors = FALSE))
  if (!nzchar(.form_pdf_clean_text(enunciado %||% ""))) {
    ft <- flextable::delete_part(ft, part = "header")
  }
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")
  ft <- flextable::font(ft, fontname = .std_cuestionario("tipografia", "fuente"), part = "all")
  ft <- flextable::width(ft, j = "cell", width = usable)
  ft <- flextable::height(ft, height = alto, part = "body")
  ft <- flextable::hrule(ft, rule = "exact", part = "body")
  ft <- .form_word_cabecera_enunciado(ft, "cell", enunciado, hint, enunciado_rt, hint_rt)
  ft <- flextable::border_remove(ft)
  ft <- flextable::border_outer(ft, border = officer::fp_border(color = .std_cuestionario("colores", "rejilla"), width = 0.5), part = "all")
  ft <- flextable::border_inner_h(ft, border = officer::fp_border(color = .std_cuestionario("colores", "rejilla"), width = 0.5), part = "all")
  flextable::set_table_properties(ft, layout = "fixed",
                                  opts_word = list(split = FALSE))
}

.form_word_paper_flextable <- function(block, usable = .form_word_ancho_util_in(1L)) {
  title <- .form_pdf_clean_text(block$title %||% "")
  body  <- .form_pdf_clean_text(block$body %||% "")
  if (!nzchar(title) && !nzchar(body)) return(NULL)
  # Titulo y cuerpo en FILAS distintas. Compartiendo parrafo heredaban la misma
  # alineacion, y el cuerpo va justificado: el titulo salia con sus palabras
  # empujadas a los dos extremos ("CONSENTIMIENTO      INFORMADO").
  ft <- flextable::flextable(data.frame(
    cell = c(if (nzchar(title)) toupper(title), if (nzchar(body)) body),
    stringsAsFactors = FALSE))
  ft <- flextable::delete_part(ft, part = "header")
  ft <- flextable::fontsize(ft, size = .std_cuestionario("tipografia", "cuerpo"), part = "all")
  if (nzchar(title)) {
    ft <- flextable::bold(ft, i = 1, j = "cell", part = "body")
    ft <- flextable::align(ft, i = 1, j = "cell", align = "left", part = "body")
  }
  chunks <- list()
  ft <- flextable::width(ft, j = "cell", width = usable)
  if (nzchar(body)) {
    fila_cuerpo <- if (nzchar(title)) 2L else 1L
    ft <- flextable::align(ft, i = fila_cuerpo, j = "cell", align = "justify", part = "body")
  }
  # Item 19: titulo y cuerpo con formato, por tramos en su fila.
  rt_t <- .form_word_rt_alinea(.form_rt_mayusculas(.form_rt_campo(block, "title")), toupper(title))
  if (nzchar(title) && .form_rt_tiene_formato(rt_t, base_b = TRUE)) {
    ft <- flextable::compose(ft, i = 1, j = "cell", part = "body",
                             value = do.call(flextable::as_paragraph,
                                             .form_word_rt_chunks(rt_t, negrita_base = TRUE)))
  }
  rt_b <- .form_word_rt_alinea(.form_rt_campo(block, "body"), body)
  if (nzchar(body) && .form_rt_tiene_formato(rt_b)) {
    fila_b <- if (nzchar(title)) 2L else 1L
    ft <- flextable::compose(ft, i = fila_b, j = "cell", part = "body",
                             value = do.call(flextable::as_paragraph, .form_word_rt_chunks(rt_b)))
    # Con saltos manuales, sin justificar (ver .form_word_par).
    if (any(vapply(rt_b, .form_rt_es_br, logical(1)))) {
      ft <- flextable::align(ft, i = fila_b, j = "cell", align = "left", part = "body")
    }
  }
  ft <- flextable::padding(ft, padding = 7, part = "body")
  ft <- flextable::valign(ft, valign = "top", part = "body")
  ft <- flextable::font(ft, fontname = .std_cuestionario("tipografia", "fuente"), part = "all")
  ft <- flextable::border_remove(ft)
  ft <- flextable::border_outer(
    ft, border = officer::fp_border(color = .std_cuestionario("colores", "tinta"), width = 1), part = "body")
  flextable::set_table_properties(
    ft, layout = "fixed",
    opts_word = list(split = !.form_word_tramo_is_full(usable))
  )
}

# Resuelve la ruta del logo Pulso (instalado o en dev via load_all). "" si falta.
.form_word_logo_path <- function() {
  p <- system.file("www", "pulso-pucp-logo.png", package = "prosecnurapp")
  if (nzchar(p) && file.exists(p)) return(p)
  for (cand in c("api/inst/www/pulso-pucp-logo.png", "inst/www/pulso-pucp-logo.png")) {
    if (file.exists(cand)) return(cand)
  }
  ""
}

# Encabezado (logo + regla) y pie (PULSO PUCP + n.º de pagina) del
# formulario. Se devuelven como piezas para poder RE-ADJUNTARLAS a cada seccion:
# en OOXML el mobiliario es propiedad del `sectPr`, asi que una seccion nueva sin
# `headerReference`/`footerReference` se queda sin pie (item 9 del checklist).
# Si el logo no existe, cae a texto "PULSO PUCP" en el encabezado.
.form_word_furniture_parts <- function(model = NULL) {
  tinta <- .std_cuestionario("colores", "tinta")
  logo <- .form_word_logo_path()
  hdr_runs <- if (nzchar(logo)) {
    list(officer::external_img(src = logo, width = 1.15, height = 0.45))
  } else {
    list(officer::ftext("PULSO PUCP",
      prop = officer::fp_text(font.size = .std_cuestionario("tipografia", "minimo"), bold = TRUE, color = tinta, font.family = .std_cuestionario("tipografia", "fuente"))))
  }
  header_par <- officer::fpar(
    values = hdr_runs,
    fp_p = officer::fp_par(text.align = "left", padding.bottom = 4,
      border.bottom = officer::fp_border(color = tinta, width = 1))
  )
  header_items <- list(header_par)
  soft_fp <- officer::fp_text(font.size = .std_cuestionario("tipografia", "minimo"), color = .std_cuestionario("colores", "tinta"), font.family = .std_cuestionario("tipografia", "fuente"))
  footer_par <- officer::fpar(
    officer::ftext("PULSO PUCP",
      prop = officer::fp_text(font.size = .std_cuestionario("tipografia", "minimo"), bold = TRUE, color = tinta, font.family = .std_cuestionario("tipografia", "fuente"))),
    # Sin punto medio entre la marca y el folio: los separa el espacio.
    officer::ftext("\u2003\u2003Página ", prop = soft_fp),
    officer::run_word_field("PAGE", prop = soft_fp),
    # «Página N de M»: el total es otro campo de Word. Ojo al verificarlo — un
    # campo no se calcula hasta que el documento se abre o se convierte, asi que
    # en `document.xml` puede salir vacio o como 1; se comprueba en el PDF.
    officer::ftext(" de ", prop = soft_fp),
    officer::run_word_field("NUMPAGES", prop = soft_fp),
    fp_p = officer::fp_par(text.align = "center", padding.top = 4,
      border.top = officer::fp_border(color = .std_cuestionario("colores", "rejilla"), width = 0.5))
  )
  list(header = header_items, footer = footer_par)
}

# `prop_section` de UN tramo: columnas + mobiliario heredado.
#
# ITEM 9 — el pie sobrevive en la ultima pagina. Dos decisiones deliberadas:
#   1. `header_default` / `footer_default` se pasan SIEMPRE, tambien en las
#      secciones intermedias. Sin eso Word hereda de la seccion anterior solo
#      mientras officer no escriba un `sectPr` propio; en cuanto lo escribe, el
#      pie desaparece del tramo.
#   2. NO se pasa `header_first` / `footer_first`: eso es lo que hace que officer
#      emita `<w:titlePg/>`, y con `titlePg` la primera pagina de CADA seccion
#      queda sin pie. El instrumento de referencia lleva `titlePg` en seis de sus
#      siete secciones y por eso pierde el pie donde no debe.
.form_word_section_prop <- function(columns, furniture, type = "continuous",
                                    geom = .form_word_geometria()) {
  ncol <- if (identical(as.integer(columns %||% 1L), 2L)) 2L else 1L
  cols <- if (ncol == 2L) {
    w <- .form_word_ancho_util_in(2L, geom)
    officer::section_columns(widths = c(w, w), space = geom$col_space_tw / 1440, sep = TRUE)
  } else {
    NULL   # section_columns() exige >= 2 anchos; una columna va con <w:cols/>.
  }
  officer::prop_section(
    type = type,
    page_size = geom$page_size,
    section_columns = cols,
    # Margenes de la referencia (twips -> pulgadas): left/right 680, top 420,
    # bottom 700, header 397, footer 250. La plantilla de officer traia 1417
    # (2,5 cm) por lado y dejaba 9 072 twips utiles frente a los 10 549 del
    # instrumento: un 15 % menos de caja. Un formulario en papel no es un
    # documento de oficina — la densidad ES la funcion, y ese 15 % es lo que
    # separaba nuestras tablas de las suyas.
    # Los valores viven en `.form_word_geometria()`, de la que tambien sale el
    # ancho util de las tablas (§17): una sola fuente para la caja y su relleno.
    page_margins = .form_word_geom_page_mar(geom),
    # `furniture$header` es una LISTA de bloques (rotulo, casillas, logo), asi
    # que se despliega con do.call: `block_list(lista)` la anidaria como un
    # solo bloque.
    header_default = do.call(officer::block_list, furniture$header),
    footer_default = officer::block_list(furniture$footer)
  )
}

# Seccion por defecto del docx (la que cierra el ULTIMO tramo).
.form_word_apply_furniture <- function(doc, columns = 1L, furniture = NULL) {
  furn <- furniture %||% .form_word_furniture_parts()
  officer::body_set_default_section(doc, .form_word_section_prop(columns, furn))
}

# --- ITEM 1, trampa documentada: el orden de hijos del `sectPr` es ESTRICTO ---
#
# CT_SectPr exige (ECMA-376): headerReference*, footerReference*, footnotePr,
# endnotePr, type, pgSz, pgMar, paperSrc, pgBorders, lnNumType, pgNumType, cols,
# formProt, vAlign, noEndnote, titlePg, ... Word escribe en ese orden (medido
# sobre el instrumento de referencia: type, pgSz, pgMar, pgNumType, cols,
# titlePg). officer 0.7.1 escribe headerReference, footerReference, pgMar, pgSz,
# type, cols: tres elementos fuera de sitio, en TODO sectPr que genera.
#
# NO se post-procesa, y la razon esta medida, no razonada. Reordenar el XML en
# memoria (`doc$doc_obj$get()` + xml2) ROMPE el render: `xml_add_child()` copia
# el nodo añadiendole su propia declaracion `xmlns:w`, y el post-proceso de
# officer (`print.rdocx` -> `process_sections_content` -> `extract_hof`) busca
# `<w:headerReference w:officer="true"` por cadena, deja de encontrarlo y
# aborta con "arguments imply differing number of rows: 1, 0". Quitar la
# declaracion con `xml_set_attr(k, "xmlns:w", NULL)` tampoco vale: xml2 pierde
# los prefijos y el nodo sale como `<type val="continuous"/>`.
# Queda como revision pendiente aguas arriba (officer), no como parche aqui.

# Render puro del modelo a .docx (paralelo a formulario_pdf_render).
formulario_word_render <- function(model, output_file) {
  if (!requireNamespace("officer", quietly = TRUE) ||
        !requireNamespace("flextable", quietly = TRUE)) {
    stop_api(500, "E_WORD_DEPS",
             "Faltan los paquetes officer/flextable para exportar el cuestionario en Word.")
  }
  dir.create(dirname(output_file), recursive = TRUE, showWarnings = FALSE)
  doc <- officer::read_docx()

  furniture <- .form_word_furniture_parts(model)
  plan <- .form_word_plan_efectivo(model)
  emit_sections <- .form_word_sections_enabled(model, plan)

  for (ti in seq_along(plan)) {
    tramo <- plan[[ti]]
    usable <- if (emit_sections) .form_word_tramo_usable_in(tramo$columns) else .form_word_ancho_util_in(1L)
    for (bi in seq.int(tramo$from, tramo$to)) {
      doc <- .form_word_add_block(doc, model$blocks[[bi]], usable = usable,
                                  folio = !identical(model$show_questionnaire_number, FALSE),
                                  consent_options = model$consent_options %||% list())
    }
    # Un `block_section` CIERRA el tramo que termina ahi: se emite DESPUES de
    # pintar sus bloques. El ultimo lo cierra la seccion por defecto (abajo).
    if (emit_sections && ti < length(plan)) {
      doc <- officer::body_end_block_section(
        doc, officer::block_section(.form_word_section_prop(tramo$columns, furniture)))
    }
  }

  # Encabezado (logo + regla) y pie (PULSO PUCP + n.º de página) CORRIDOS por
  # pagina, para paridad con el PDF. La seccion por defecto cierra el ultimo
  # tramo, asi que hereda SU numero de columnas.
  last_cols <- if (emit_sections) plan[[length(plan)]]$columns else 1L
  # Un tramo de dos columnas al final del documento no se reparte: Word solo
  # equilibra las columnas de una seccion que cierra un salto continuo, y la
  # ultima llenaba la columna izquierda y dejaba la derecha vacia (CCSS 2026,
  # Modulo E). Se cierra con su propio salto y el documento termina en una.
  if (emit_sections && identical(as.integer(last_cols), 2L)) {
    doc <- officer::body_end_block_section(
      doc, officer::block_section(.form_word_section_prop(2L, furniture)))
    last_cols <- 1L
  }
  doc <- .form_word_apply_furniture(doc, columns = last_cols, furniture = furniture)
  print(doc, target = output_file)
  .docx_conformar(output_file)   # XML conforme al esquema de Word (docx_conformar.R)
  invisible(output_file)
}

# --- ITEM 1: plan de columnas ---
#
# Contrato de entrada (lo publica `formulario_pdf_build_model()`):
#   model$column_plan: lista de tramos contiguos, 1-based sobre `model$blocks`,
#     cada uno list(columns = 1L|2L, from, to, reason); cubren todos los bloques
#     exactamente una vez.
# Defensa: si el plan falta, esta vacio o no cubre los bloques, se degrada a UN
# tramo de una columna (el comportamiento de hoy), nunca a un render parcial.
#
# El degradado AVISA su causa, y el motivo es concreto: un plan que no llega
# produce un .docx a una columna que es indistinguible, a ojo, de un plan que
# decidio una columna. Sin el aviso hay que abrir el XML para saber cual de las
# dos cosas paso, y esa ambiguedad ya costo un diagnostico cruzado (se atribuyo
# al renderer un plan que el planificador nunca emitio).
.form_word_column_plan <- function(model) {
  n <- length(model$blocks %||% list())
  fallback <- function(motivo) {
    # Con `columns` 1 o 2 este plan no se usa (ver .form_word_plan_efectivo):
    # no se avisa.
    if (identical(tolower(as.character(model$columns %||% "1")[1]), "auto")) {
      message("[formulario_word] plan de columnas ignorado (", motivo,
              "); el documento sale a UNA columna.")
    }
    if (n) list(list(columns = 1L, from = 1L, to = n, reason = "fallback")) else list()
  }
  plan <- model$column_plan
  if (!n) return(list())
  if (!is.list(plan) || !length(plan)) return(fallback("model$column_plan ausente o vacio"))
  cursor <- 1L
  out <- vector("list", length(plan))
  for (i in seq_along(plan)) {
    tr <- plan[[i]]
    from <- suppressWarnings(as.integer(tr$from %||% NA_integer_))
    to   <- suppressWarnings(as.integer(tr$to %||% NA_integer_))
    cols <- suppressWarnings(as.integer(tr$columns %||% 1L))
    if (is.na(from) || is.na(to) || from != cursor || to < from || to > n) {
      return(fallback(sprintf(
        "tramo %d = [%s..%s] rompe la contiguidad; se esperaba empezar en %d y no pasar de %d",
        i, format(from), format(to), cursor, n)))
    }
    if (is.na(cols) || !cols %in% c(1L, 2L)) cols <- 1L
    out[[i]] <- list(columns = cols, from = from, to = to,
                     reason = .form_pdf_clean_text(tr$reason %||% ""))
    cursor <- to + 1L
  }
  if (cursor != n + 1L) {
    return(fallback(sprintf("el plan cubre hasta el bloque %d de %d", cursor - 1L, n)))
  }
  out
}

# Regla de compatibilidad (B1, decidida por Gonzalo el 2026-10-15: Word
# RESPETA `columns`). Antes el .docx salia a una columna con 1 y con 2, y el
# dialogo trae «Dos columnas» por defecto: se elegia una cosa y se recibia otra.
#   - `columns = 1`: una columna, SIN `sectPr` intermedios (como siempre).
#   - `columns = 2`: tramos por ancho, derivados de `full_width` de cada bloque
#     (ver .form_word_plan_por_ancho): lo mismo que hace el PDF, que pinta a
#     todo el ancho los bloques `full_width` y reparte el resto en dos columnas.
#   - `"auto"`: el plan del planificador (`model$column_plan`), sin cambio.
# Se emiten secciones solo si el plan tiene mas de un tramo o un tramo de dos
# columnas: un plan de un unico tramo a una columna es la salida de siempre.
# Los .docx ya exportados no cambian: son archivos.
.form_word_columns_mode <- function(model) {
  raw <- tolower(trimws(as.character(model$columns %||% "1")[1]))
  if (identical(raw, "auto")) return("auto")
  if (identical(suppressWarnings(as.integer(raw)), 2L)) return("2")
  "1"
}

# Plan de tramos con el que se pinta el .docx, segun el modo de columnas.
.form_word_plan_efectivo <- function(model) {
  switch(.form_word_columns_mode(model),
    auto = .form_word_column_plan(model),
    "2"  = .form_word_plan_por_ancho(model),
    {
      n <- length(model$blocks %||% list())
      if (n) list(list(columns = 1L, from = 1L, to = n, reason = "opcion-explicita")) else list()
    }
  )
}

# `columns = 2` (B1): corridas contiguas de bloques `full_width` -> tramo de una
# columna; corridas contiguas del resto -> tramo de dos columnas. Es la misma
# semantica del renderer PDF (`full_width` se pinta a lo ancho y corta el flujo
# de columnas; lo demas fluye en dos). No re-mide anchos: `full_width` ya lo
# decidio el modelo (matrices anchas, enunciados largos, listas largas).
.form_word_plan_por_ancho <- function(model) {
  blocks <- model$blocks %||% list()
  n <- length(blocks)
  if (!n) return(list())
  full <- vapply(blocks, function(b) isTRUE(b$full_width), logical(1))
  corridas <- rle(full)
  hasta <- cumsum(corridas$lengths)
  desde <- hasta - corridas$lengths + 1L
  lapply(seq_along(hasta), function(k) {
    list(columns = if (corridas$values[k]) 1L else 2L,
         from = as.integer(desde[k]), to = as.integer(hasta[k]),
         reason = if (corridas$values[k]) "ancho-completo" else "dos-columnas")
  })
}

.form_word_sections_enabled <- function(model, plan) {
  if (identical(.form_word_columns_mode(model), "1")) return(FALSE)
  if (!length(plan)) return(FALSE)
  length(plan) > 1L ||
    any(vapply(plan, function(tr) identical(as.integer(tr$columns), 2L), logical(1)))
}

# Pinta UN bloque del modelo. `usable` es el ancho (pulg) del tramo en curso:
# en un tramo de dos columnas las tablas se encogen a la mitad.
.form_word_add_block <- function(doc, block, usable = .form_word_ancho_util_in(1L),
                                 folio = TRUE, consent_options = list()) {
  {
    kind <- block$kind %||% ""

    # Condicion de apertura (lenguaje "condiciones") antes del bloque.
    if (nzchar(block$opening_condition %||% "")) {
      doc <- .form_word_par(doc, block$opening_condition, size = .std_cuestionario("tipografia", "minimo"), italic = TRUE,
                            color = .std_cuestionario("colores", "tinta"), space_after = 2, space_before = 2,
                            keep_with_next = TRUE)
    }

    if (identical(kind, "cover")) {
      if (isTRUE(folio)) {
        doc <- .form_word_par(doc, "N.º de cuestionario", size = .std_cuestionario("tipografia", "minimo"),
                              color = .std_cuestionario("colores", "tinta"), align = "right", space_after = 1)
        doc <- flextable::body_add_flextable(doc, .form_word_casillas_folio(), align = "right")
      }
      doc <- .form_word_par(doc, block$title, size = .std_cuestionario("tipografia", "titulo"), bold = TRUE, color = .std_cuestionario("colores", "tinta"),
                            rt = .form_rt_campo(block, "title"),
                            align = "center", space_before = 6, space_after = 2)
      # Regla corta centrada bajo el titulo (paridad con la portada del PDF).
      doc <- .form_word_par(doc, strrep("─", 10), size = .std_cuestionario("tipografia", "cuerpo"), color = .std_cuestionario("colores", "tinta"),
                            align = "center", space_after = 10)
      doc <- .form_word_portada_extra(doc, block, usable)

    } else if (identical(kind, "paper")) {
      # ITEM 5: consentimiento / introducción van ENMARCADOS, y el marco es una
      # tabla 1x1 (nunca una caja dibujada, que Word puede no renderizar).
      ft <- if (.form_word_paper_is_framed(block)) {
        .form_word_paper_flextable(block, usable = usable)
      } else NULL
      if (!is.null(ft)) {
        doc <- flextable::body_add_flextable(doc, ft, align = "left")
        # Casilla de acuerdo: solo bajo el consentimiento, y solo si el
        # instrumento declaro su pregunta (`consent_var`). Ver
        # .form_word_acuerdo_flextable: las etiquetas no se inventan aqui.
        if (.form_word_paper_is_consent(block) && length(consent_options)) {
          fa <- .form_word_acuerdo_flextable(consent_options, usable = usable)
          if (!is.null(fa)) doc <- flextable::body_add_flextable(doc, fa, align = "left")
        }
        doc <- .form_word_blank(doc)
      } else {
        if (nzchar(block$title %||% "")) {
          doc <- .form_word_par(doc, toupper(block$title), size = .std_cuestionario("tipografia", "cuerpo"), bold = TRUE, color = .std_cuestionario("colores", "tinta"),
                                rt = .form_rt_mayusculas(.form_rt_campo(block, "title")),
                                shade = .std_cuestionario("colores", "banda"), space_before = 4, space_after = 2,
                                borde = officer::fp_border(color = .std_cuestionario("colores", "tinta"), width = 0.5, style = "solid"),
                                keep_with_next = nzchar(block$body %||% ""))
        }
        if (nzchar(block$body %||% "")) {
          doc <- .form_word_par(doc, block$body, size = .std_cuestionario("tipografia", "cuerpo"), space_after = 6,
                                rt = .form_rt_campo(block, "body"))
        }
      }

    } else if (identical(kind, "subsection")) {
      # Misma caja que la banda de seccion: sombreada, con sus cuatro bordes y
      # arrastrando lo que sigue. Cambian el tono y la alineacion (la seccion va
      # centrada, la subseccion pegada al margen, como en la referencia).
      doc <- .form_word_par(doc, toupper(block$title %||% ""), size = .std_cuestionario("tipografia", "cuerpo"), bold = TRUE,
                            rt = .form_rt_mayusculas(.form_rt_campo(block, "title")),
                            color = .std_cuestionario("colores", "tinta"), shade = .std_cuestionario("colores", "banda_sub"),
                            align = "left", space_before = 4, space_after = 3,
                            borde = officer::fp_border(color = .std_cuestionario("colores", "tinta"), width = 0.5, style = "solid"),
                            keep_with_next = TRUE)

    } else if (identical(kind, "section")) {
      # Banda de seccion CENTRADA, sin kicker "SECCIÓN N" (la banda se basta sola).
      num <- .form_pdf_clean_text(block$number %||% "")
      ttl <- if (nzchar(num)) paste0(num, "  ", block$title) else (block$title %||% "")
      # La banda de sección no se queda sola al pie: arrastra lo que sigue.
      doc <- .form_word_par(doc, toupper(ttl), size = .std_cuestionario("tipografia", "cuerpo"), bold = TRUE, color = .std_cuestionario("colores", "tinta"),
                            rt = .form_rt_mayusculas(.form_word_rt_prefijo(
                              if (nzchar(num)) paste0(num, "  ") else "", .form_rt_campo(block, "title"))),
                            shade = .std_cuestionario("colores", "banda"), align = "center", space_after = 4,
                            borde = officer::fp_border(color = .std_cuestionario("colores", "tinta"), width = 0.5, style = "solid"),
                            keep_with_next = TRUE)
      # Una repeticion dice que se repite y de que depende, como en el PDF (2026-12-06).
      if (isTRUE(block$repeatable)) {
        rep_txt <- sub("^ \\((.*)\\)$", "\\1", .repeat_pdf_section_suffix(TRUE, block$repeat_count))
        doc <- .form_word_par(doc, paste0(toupper(substr(rep_txt, 1, 1)), substring(rep_txt, 2)),
                              size = .std_cuestionario("tipografia", "minimo"), italic = TRUE, align = "center",
                              color = .std_cuestionario("colores", "tinta"), keep_with_next = TRUE)
      }
      if (nzchar(block$hint %||% "")) {
        doc <- .form_word_par(doc, block$hint, size = .std_cuestionario("tipografia", "minimo"), italic = TRUE, color = .std_cuestionario("colores", "tinta"),
                              keep_with_next = TRUE, rt = .form_rt_campo(block, "hint"))
      }

    } else if (identical(kind, "matrix")) {
      # ITEM 3 / L16: el enunciado y la pista NUNCA se separan de su matriz, y
      # la forma mas fuerte de no separarlos es que vivan DENTRO. Con tenor, el
      # enunciado y la pista los pinta `.form_word_esquina_matriz()` en la celda
      # superior izquierda; no se emite parrafo alguno encima de la tabla. Sin
      # tenor no hay enunciado que mover y la pista sigue como parrafo pegado.
      if (!nzchar(block$tenor %||% "") && nzchar(block$hint %||% "")) {
        doc <- .form_word_par(doc, block$hint, size = .std_cuestionario("tipografia", "minimo"), italic = TRUE, color = .std_cuestionario("colores", "tinta"),
                              keep_with_next = TRUE, rt = .form_rt_campo(block, "hint"))
      }
      ft <- .form_word_matrix_flextable(block, usable = usable)
      if (!is.null(ft)) {
        doc <- flextable::body_add_flextable(doc, ft, align = "left")
        doc <- .form_word_blank(doc)
      }

    } else if (identical(kind, "question")) {
      if (identical(block$type %||% "", "note")) {
        # Nota informativa (tipo `note` del XLSForm): texto de sección/escala como
        # en la referencia — párrafo justificado semibold, NO una pregunta numerada.
        # Item 17: si la nota introduce el bloque que sigue, va pegada a el.
        doc <- .form_word_par(doc, block$label %||% "", size = .std_cuestionario("tipografia", "cuerpo"), bold = TRUE,
                              color = .std_cuestionario("colores", "tinta"), align = "justify",
                              space_before = 4, space_after = 6,
                              keep_with_next = isTRUE(block$keep_with_next) || !is.null(block$tabla_md),
                              rt = .form_rt_campo(block, "label"))
        # Tabla markdown de la nota (los perfiles de un conjoint), como tabla (E8c editor-conjoint).
        if (!is.null(block$tabla_md)) {
          ft_md <- .form_md_tabla_word(block$tabla_md, usable = usable)
          if (!is.null(ft_md)) {
            doc <- flextable::body_add_flextable(doc, ft_md, align = "left")
            if (nzchar(block$tabla_md$despues %||% "")) {
              doc <- .form_word_par(doc, block$tabla_md$despues, size = .std_cuestionario("tipografia", "minimo"),
                                    italic = TRUE, color = .std_cuestionario("colores", "tinta"),
                                    space_before = 3, space_after = 4)
            }
            doc <- .form_word_blank(doc)
          }
        }
      } else {
        num <- .form_pdf_clean_text(block$number %||% "")
        lbl <- if (nzchar(num)) paste0(num, ".  ", block$label) else (block$label %||% "")
        # El enunciado ya NO va como parrafo suelto: entra como primera fila de la
        # tabla de la pregunta (L4). Solo cae al parrafo cuando la pregunta no
        # tiene cuerpo tabular donde alojarlo.
        opts <- block$options %||% list()
        hint <- block$hint %||% ""
        # Item 19: el enunciado con su numero delante y la pista, como tramos.
        lbl_rt <- .form_word_rt_prefijo(if (nzchar(num)) paste0(num, ".  ") else "",
                                        .form_rt_campo(block, "label"))
        hint_rt <- .form_rt_campo(block, "hint")
        es_campo <- (block$type %||% "") %in%
          c("text", "integer", "decimal", "date", "time", "datetime")
        # Escala Likert en fila, como en el PDF (reporte_formulario_escala_word.R).
        ft_escala <- if (isTRUE(block$escala) && length(opts)) {
          .form_word_escala_flextable(opts, usable = usable, enunciado = lbl, hint = hint,
                                      enunciado_rt = lbl_rt, hint_rt = hint_rt)
        }
        ft <- if (!is.null(ft_escala)) {
          ft_escala
        } else if (length(opts)) {
          .form_word_options_flextable(opts, usable = usable, enunciado = lbl, hint = hint,
                                       enunciado_rt = lbl_rt, hint_rt = hint_rt)
        } else if (isTRUE(block$coded_list) || es_campo) {
          ancho <- if (isTRUE(block$coded_list)) min(2.2, usable) else usable
          .form_word_caja_vacia(usable = ancho, alto = 0.3, enunciado = lbl, hint = hint,
                                enunciado_rt = lbl_rt, hint_rt = hint_rt)
        } else NULL
        if (!is.null(ft)) {
          doc <- flextable::body_add_flextable(doc, ft, align = "left")
          doc <- .form_word_blank(doc)
        } else {
          doc <- .form_word_par(doc, lbl, size = .std_cuestionario("tipografia", "cuerpo"), bold = TRUE,
                                space_before = 4, space_after = 3, rt = lbl_rt)
          if (nzchar(hint)) {
            doc <- .form_word_par(doc, hint, size = .std_cuestionario("tipografia", "minimo"), italic = TRUE, rt = hint_rt,
                                  color = .std_cuestionario("colores", "tinta"))
          }
        }
      }
    }

    # Salto (lenguaje "saltos") despues del bloque.
    if (nzchar(block$skip %||% "")) {
      doc <- .form_word_par(doc, block$skip, size = .std_cuestionario("tipografia", "minimo"), italic = TRUE,
                            color = .std_cuestionario("colores", "tinta"), space_before = 2, space_after = 4)
    }
  }
  doc
}

# Entrada publica: construye el modelo (compartido con el PDF) y lo renderiza a Word.
reporte_formulario_word <- function(survey, choices, settings = NULL, paper = NULL,
                                    output_file, options = list()) {
  model <- formulario_pdf_build_model(
    survey = survey, choices = choices, settings = settings, paper = paper, options = options
  )
  formulario_word_render(model, output_file)
  list(path = output_file, summary = model$summary, warnings = model$warnings)
}
