# ==========================================================================
# Pulso PDF — capa estética compartida (tokens + primitivas)
# ==========================================================================
#
# Este módulo NO es una plantilla de layout: es el "kit" de familia que todos
# los motores de PDF de la app deberían adoptar para verse de la misma familia
# (paleta, cabecera, pie con logo·periodo·página, logo con corrección de
# aspecto, tablas estructuradas y calibración de ancho). El LAYOUT del
# contenido es particular de cada motor (dos columnas del libro de códigos,
# dashboard apaisado del avance territorial, etc.) y NO vive aquí.
#
# Destilado del motor de referencia `reporte_codebook_pdf.R` (gold standard).
# Reutiliza los helpers de medición/wrap de `reporte_formulario_pdf.R`
# (`.form_pdf_text`, `.form_pdf_wrap`, `.form_pdf_lines_height`).
#
# Vía "de casa": grDevices::pdf() + grid (+ png solo para el logo, opcional con
# fallback textual). CERO dependencias externas nuevas.
# --------------------------------------------------------------------------

# --- Tokens canónicos (fuente única de verdad de la marca en PDF) ----------
# navy/ink/soft/line coinciden con pulso_plotly_palette() en plotly_theme_shared.R.
pulso_pdf_tokens <- function() {
  list(
    navy   = "#002457",  # marca Pulso: títulos, reglas, nombres de variable
    ink    = "#1f2933",  # texto principal
    soft   = "#5f6b7a",  # secundario: subtítulos, códigos, periodo, nº pág
    # #8792a2 daba 3,15:1 sobre blanco: por debajo del 4,5:1 de WCAG AA para
    # texto normal, y es el color de CASI TODOS los rótulos pequeños del
    # documento —encabezados de columna, ejes, antetítulos, versalitas— a 5,8 y
    # 7,4 pt, que no son «texto grande» por ningún criterio. Oscurecido sobre su
    # propio matiz hasta cruzar el umbral: 4,53:1. Medido, no estimado.
    faint  = "#6e7784",  # terciario: notas tenues, ejes
    rule   = "#d0d5dd",  # regla hairline (divisores)
    line   = "#d8e0ef",  # regla de cabecera/pie
    # Tabla estructurada
    tbl_header = "#e9eef6",  # banda de encabezado
    tbl_zebra  = "#f6f8fb",  # fondo de filas pares
    tbl_frame  = "#c3ccdb",  # marco exterior + regla bajo encabezado
    tbl_div    = "#c9d1de",  # divisor de columnas
    canvas     = "#f6f8fb",  # lienzo de fondo (dashboards)
    surface    = "#ffffff",  # tarjetas/paneles
    # Sobre fondo navy (portadas, bandas): el blanco para la cifra y un azul
    # lavado para el rótulo. Un gris neutro sobre navy se ve sucio; el rótulo
    # tiene que ser el MISMO tono de la marca, sólo más claro.
    sobre_navy = "#ffffff",
    sobre_navy_tenue = "#8ea8cc",
    # Sexo: los MISMOS valores que la app en pantalla
    # (`--pulso-module-dashboard` y `--pulso-accent-rose` de `tokens.css`). Van
    # copiados y no derivados porque el PDF no puede leer el CSS, y van copiados
    # CON esta nota porque un lector del PDF y un lector de la pantalla comparan
    # los dos: si el azul de hombres no fuera el mismo azul, el documento
    # contradiría a la herramienta con la que se hizo.
    # **En gris son el mismo tono**: sus luminancias relativas son 0,160 y 0,163,
    # así que una impresión en blanco y negro los vuelve indistinguibles. No se
    # corrigen aquí —son la identidad de la app en pantalla y el documento se
    # compara con ella—, se compensa en el dibujo: ningún gráfico puede confiar
    # SÓLO en estos dos colores para decir cuál es cuál. En «Metas por facultad»
    # cada carril lleva su letra; en las tablas, su fila dice «Hombres» o
    # «Mujeres». Medido con la fórmula de luminancia de WCAG.
    sexo_h = "#4a6eb6",
    sexo_m = "#c2416b",
    # Acentos semánticos (opcionales, para dashboards; no decorativos)
    success = "#0f766e",  # verde territorial (zonas aplicadas, cumplimiento alto)
    warn    = "#b7791f",
    danger  = "#be123c"
  )
}

# --- Escala tipográfica (pt) -----------------------------------------------
#' @param escala `"tecnica"` (por defecto) para los documentos densos —libro de
#'   códigos, formulario—, donde el cuerpo pequeño es lo que permite que una
#'   variable entre por página. `"cliente"` para los entregables que alguien lee
#'   de un tirón: **un punto y medio más de cuerpo en todo**.
#'
#'   No es una preferencia: son dos problemas distintos. El libro de códigos se
#'   consulta, y su lector busca un nombre en una lista; el reporte de avance se
#'   lee, muchas veces proyectado o impreso, y con 8 pt de cuerpo y 6,4 de
#'   caption las cifras de sus gráficos se ven diminutas (Gonzalo, 2026-09-11:
#'   «los gráficos por alguna razón se sienten muy pequeños, las letras muy
#'   chicas; no importa usar más página con tal de que se vea bien»).
#' @export
pulso_pdf_type <- function(escala = c("tecnica", "cliente")) {
  escala <- match.arg(escala)
  if (identical(escala, "cliente")) {
    return(list(
      title = 17,
      subtitle = 10.5,
      section = 15,
      body = 9.6,
      code = 9.0,
      footer = 8.8,
      caption = 7.4,
      eyebrow = 6.6
    ))
  }
  list(
    title = 15,      # título de cabecera (bold, navy)
    subtitle = 9.5,  # subtítulo de cabecera (plain, soft)
    section = 13,    # título de sección/página en dashboards
    body = 8.0,      # cuerpo
    code = 7.8,      # código / celdas de tabla
    footer = 8.0,    # periodo / nº pág
    caption = 6.4,   # etiquetas de KPI / captions
    eyebrow = 5.8    # versalitas con aire: antetítulos, rótulos de sección
  )
}

# --- Pesos de regla ----------------------------------------------------------
#
# Tres funciones, tres grosores, y ninguno más. Sin este vocabulario un mismo
# documento acumuló OCHO pesos distintos —0,28 · 0,3 · 0,4 · 0,5 · 0,6 · 0,7 ·
# 0,8 · 0,9— para lo que son tres cosas: separar dos filas, cerrar un encabezado
# de columnas y abrir o cerrar un bloque. Cada uno se eligió razonablemente en su
# momento; juntos hacen que dos tablas de la misma hoja no se parezcan, y ésa es
# exactamente la clase de descuido que se nota sin poder nombrarse.

#' Grosores canónicos de regla del sistema Pulso PDF.
#' @export
pulso_pdf_pesos <- function() {
  list(
    fila = 0.3,      # divisoria entre dos filas de una tabla
    columna = 0.6,   # bajo el encabezado de columnas
    bloque = 0.9,    # apertura de tabla, cierre de bloque
    acento = 2.2     # el segmento navy que ancla un título
  )
}

# --- Geometría de página ----------------------------------------------------
# `orientation`: "portrait" (A4 vertical) | "landscape" (A4 apaisado).
pulso_pdf_geo <- function(orientation = c("portrait", "landscape")) {
  orientation <- match.arg(orientation)
  if (orientation == "portrait") {
    list(orientation = orientation, page_w = 8.27, page_h = 11.69,
         margin = 0.048, y_top = 0.900, y_bottom = 0.082)
  } else {
    list(orientation = orientation, page_w = 11.69, page_h = 8.27,
         margin = 0.048, y_top = 0.900, y_bottom = 0.082)
  }
}

#' Abre el device PDF con la geometría del kit.
#'
#' Existe porque el nombre de los campos se puede escribir mal y nadie se entera:
#' el reporte de avance de aulas pedía `geo$w_in`/`geo$h_in` —que no existen— y
#' `grDevices::pdf()` caía en silencio a su defecto de 7×7 pulgadas. El documento
#' se generaba, se abría y se veía razonable; simplemente no era apaisado, y la
#' tabla ancha para la que se eligió el apaisado venía apretándose desde el día
#' uno. Un `$` sobre una lista devuelve `NULL` por un nombre inexistente, así que
#' no hay error que ver. Con esta función el nombre se escribe UNA vez.
#'
#' Con `incrustar = TRUE` el PDF lleva las fuentes incrustadas (device cairo,
#' familia "Helvetica": en macOS es Helvetica y en Linux Liberation Sans, de
#' métricas iguales, así que la maqueta no se mueve). Es lo que pide una imprenta
#' y lo que hace que la hoja se vea igual en cualquier visor; el device `pdf()`
#' solo nombra Helvetica y deja que cada visor ponga la suya. Si R no tiene
#' cairo, cae a `pdf()`.
#'
#' @param path ruta del PDF.
#' @param geo salida de `pulso_pdf_geo()`.
#' @param incrustar incrustar las fuentes (device cairo).
#' @export
pulso_pdf_abrir <- function(path, geo = pulso_pdf_geo(), onefile = TRUE,
                            incrustar = FALSE) {
  w <- geo$page_w; h <- geo$page_h
  if (!is.numeric(w) || !is.numeric(h) || !length(w) || !length(h) ||
      !is.finite(w[[1L]]) || !is.finite(h[[1L]])) {
    stop("pulso_pdf_abrir(): la geometria no trae page_w/page_h numericos.")
  }
  if (isTRUE(incrustar) && isTRUE(capabilities("cairo"))) {
    grDevices::cairo_pdf(path, width = w[[1L]], height = h[[1L]],
                         onefile = onefile, family = "Helvetica")
    return(invisible(path))
  }
  grDevices::pdf(path, width = w[[1L]], height = h[[1L]],
                 paper = "special", onefile = onefile)
  invisible(path)
}

# --- Logo con corrección de aspecto -----------------------------------------
# Rutas candidatas (system.file en el paquete instalado + fallback getwd() en dev).
# El primero es el logo ESTÁNDAR (emblema de contorno, ADR 0093): la DAA de la
# PUCP observó el 2026-10-30 que el emblema de círculo relleno no es el
# oficial. `hojas_ruta/assets/logo_pulso.png` sigue siendo el de círculo relleno
# y queda sólo como respaldo, para los motores que todavía lo leen directo.
# El camino del logo se busca una vez por proceso: `system.file()` bajo pkgload costaba
# 1.3 s por hoja dibujada (perfil de la vista impresa territorial, 09-12).
.pulso_pdf_logo_memo <- new.env(parent = emptyenv())
.pulso_pdf_logo_path <- function() {
  hit <- .pulso_pdf_logo_memo$path
  if (!is.null(hit) && (is.na(hit) || file.exists(hit))) return(hit)
  .pulso_pdf_logo_memo$path <- .pulso_pdf_logo_buscar()
  .pulso_pdf_logo_memo$path
}

.pulso_pdf_logo_buscar <- function() {
  cands <- c(
    system.file("estandar/logos/logo_pulso.png", package = "prosecnurapp"),
    file.path(getwd(), "api", "inst", "estandar", "logos", "logo_pulso.png"),
    system.file("hojas_ruta/assets/logo_pulso.png", package = "prosecnurapp"),
    system.file("www/pulso-pucp-logo.png", package = "prosecnurapp"),
    file.path(getwd(), "api", "inst", "hojas_ruta", "assets", "logo_pulso.png"),
    file.path(getwd(), "api", "inst", "www", "pulso-pucp-logo.png"),
    file.path(getwd(), "inst", "hojas_ruta", "assets", "logo_pulso.png")
  )
  cands <- cands[nzchar(cands) & file.exists(cands)]
  if (length(cands)) cands[[1]] else NA_character_
}

# Dibuja el logo respetando el aspecto real de la imagen y el aspecto
# de la página (npc no es isométrico en una hoja no cuadrada). `just` = c(h, v).
# Si `png` no está o el archivo falla, degrada al texto "PULSO PUCP".
# Cuánto se escala el ancho pedido para que el TEXTO «PULSO PUCP» salga del
# mismo tamaño con cualquiera de los dos archivos: sólo cambia la insignia
# (Gonzalo, 2026-10-30). Medido sobre el canal alfa: el bloque de texto ocupa
# 0.565 del alto en el de círculo relleno (1078×423) y 0.504 en el de contorno
# (1255×577), así que a igual texto el de contorno va al 95.7 % del ancho. Los
# anchos de los llamadores se calibraron con el de círculo relleno.
.pulso_pdf_logo_escala <- function(path) {
  if (is.na(path)) return(1)
  if (grepl("estandar[/\\]logos[/\\]logo_pulso\\.png$", path)) (0.3924 * 0.565) / (0.4598 * 0.504) else 1
}

# Ancho y alto con que un motor que dibuja el logo por su cuenta debe pintarlo:
# la escala que conserva el texto y, si se pide, un alto máximo para no tocar
# la regla de su pie (el logo de contorno no trae margen transparente y es más
# alto que el de círculo relleno a igual ancho).
.pulso_pdf_logo_medidas <- function(img, ancho, aspecto_pagina, path = .pulso_pdf_logo_path(),
                                    alto_max = Inf) {
  ancho <- ancho * .pulso_pdf_logo_escala(path)
  alto <- ancho * (dim(img)[1] / dim(img)[2]) * aspecto_pagina
  if (is.finite(alto_max) && alto > alto_max) {
    ancho <- ancho * alto_max / alto
    alto <- alto_max
  }
  list(ancho = ancho, alto = alto)
}

# El logo a su tamaño impreso (300 ppp), leído una vez por sesión de R. El PDF de R incrusta el raster en cada
# página donde se dibuja: a 1255 px de ancho eran ~24 KB por página (4.7 MB en las 200 páginas de 100 fichas) para
# un logo que se imprime de 3 cm. Se reduce promediando bloques enteros de píxeles, sin dependencias nuevas.
.pulso_pdf_logo_cache <- new.env(parent = emptyenv())

.pulso_pdf_reducir_raster <- function(img, ancho_px) {
  f <- floor(dim(img)[2] / ancho_px)
  if (!is.finite(f) || f < 2L) return(img)
  h <- floor(dim(img)[1] / f); w <- floor(dim(img)[2] / f)
  capas <- if (length(dim(img)) == 3L) dim(img)[3] else 1L
  out <- array(0, dim = c(h, w, capas))
  for (k in seq_len(capas)) {
    m <- if (capas == 1L) img[seq_len(h * f), seq_len(w * f)] else img[seq_len(h * f), seq_len(w * f), k]
    # Promedio por bloques f x f: primero filas, después columnas.
    filas <- rowsum(m, rep(seq_len(h), each = f), reorder = FALSE) / f
    out[, , k] <- t(rowsum(t(filas), rep(seq_len(w), each = f), reorder = FALSE)) / f
  }
  if (capas == 1L) out[, , 1L] else out
}

.pulso_pdf_logo_leido <- function(path, ancho_in) {
  clave <- paste(path, round(ancho_in, 2))
  if (!is.null(.pulso_pdf_logo_cache[[clave]])) return(.pulso_pdf_logo_cache[[clave]])
  img <- tryCatch(png::readPNG(path), error = function(e) NULL)
  if (!is.null(img)) img <- .pulso_pdf_reducir_raster(img, ceiling(ancho_in * 300))
  .pulso_pdf_logo_cache[[clave]] <- img
  img
}

.pulso_pdf_draw_logo <- function(x, y, width_npc = 0.135, geo = pulso_pdf_geo(),
                                 just = c("left", "center"), tokens = pulso_pdf_tokens()) {
  path <- .pulso_pdf_logo_path()
  if (!is.na(path) && requireNamespace("png", quietly = TRUE)) {
    img <- .pulso_pdf_logo_leido(path, width_npc * .pulso_pdf_logo_escala(path) * geo$page_w)
    if (!is.null(img)) {
      img_h <- dim(img)[1]; img_w <- dim(img)[2]
      width_npc <- width_npc * .pulso_pdf_logo_escala(path)
      h_npc <- width_npc * (img_h / img_w) * (geo$page_w / geo$page_h)
      grid::grid.raster(img, x = grid::unit(x, "npc"), y = grid::unit(y, "npc"),
                        just = just, interpolate = TRUE,
                        width = grid::unit(width_npc, "npc"),
                        height = grid::unit(h_npc, "npc"))
      return(invisible(TRUE))
    }
  }
  grid::grid.text("PULSO PUCP", x = grid::unit(x, "npc"), y = grid::unit(y, "npc"),
                  just = just, gp = grid::gpar(fontsize = 8.5, fontface = "bold", col = tokens$navy))
  invisible(FALSE)
}

# --- Cabecera: título (navy bold) + subtítulo (soft) + regla navy -----------
# `y_titulo`/`y_subtitulo`/`y_regla` existen para las paginas que llevan algo
# por encima de la cabecera (p. ej. una careta de logos de co-marca). Los
# valores por defecto son los historicos: omitirlos deja la cabecera intacta.
pulso_pdf_header <- function(titulo, subtitulo = "", tokens = pulso_pdf_tokens(),
                             ty = pulso_pdf_type(), geo = pulso_pdf_geo(),
                             y_titulo = 0.968, y_subtitulo = 0.952, y_regla = 0.918) {
  m <- geo$margin; right <- 1 - m
  .form_pdf_text(titulo, x = m, y = y_titulo, w = right - m, chars = 84,
                 fontsize = ty$title, fontface = "bold", col = tokens$navy, line_h = 0.020)
  if (nzchar(subtitulo)) {
    .form_pdf_text(subtitulo, x = m, y = y_subtitulo, w = right - m, chars = 130,
                   fontsize = ty$subtitle, col = tokens$soft, line_h = 0.014)
  }
  grid::grid.lines(x = grid::unit(c(m, right), "npc"), y = grid::unit(y_regla, "npc"),
                   gp = grid::gpar(col = tokens$navy, lwd = 1.1))
  invisible(NULL)
}

# --- Pie: logo (izq) · periodo (centro) · "Pág. N" (der) · hairline ---------
# El logo YA identifica a Pulso; el centro NO repite "Fuente: Pulso".
pulso_pdf_footer <- function(page_no, periodo = "", tokens = pulso_pdf_tokens(),
                             ty = pulso_pdf_type(), geo = pulso_pdf_geo(),
                             pagina = TRUE, logo_npc = 0.135) {
  m <- geo$margin; right <- 1 - m
  # 0,066 y no 0,062: la insignia de contorno es más alta que la de círculo
  # relleno a igual texto y tocaba la regla.
  grid::grid.lines(x = grid::unit(c(m, right), "npc"), y = grid::unit(0.066, "npc"),
                   gp = grid::gpar(col = tokens$line, lwd = 0.7))
  # 0,040 y no 0,036: con la insignia de contorno el logo quedaba a 4,4 mm del borde
  # inferior en vertical, donde muchas impresoras ya no imprimen (test-collection-ficha-campo).
  .pulso_pdf_draw_logo(m, 0.040, width_npc = logo_npc, geo = geo, tokens = tokens)
  if (nzchar(periodo)) {
    grid::grid.text(periodo, x = grid::unit(0.5, "npc"), y = grid::unit(0.038, "npc"),
                    gp = grid::gpar(fontsize = ty$footer, col = tokens$soft))
  }
  # `pagina = FALSE` deja el pie en solo el logo: en una hoja de UNA pagina que
  # se reparte suelta por aula, «Pag. 1» no informa nada (dictado de Gonzalo,
  # 2026-09-01). Los reportes multipagina conservan su numeracion.
  if (isTRUE(pagina)) {
    grid::grid.text(paste0("Pag. ", page_no), x = grid::unit(right, "npc"),
                    y = grid::unit(0.038, "npc"), just = c("right", "center"),
                    gp = grid::gpar(fontsize = ty$footer, col = tokens$soft))
  }
  invisible(NULL)
}

# --- Regla hairline horizontal ---------------------------------------------
pulso_pdf_hairline <- function(x0, x1, y, tokens = pulso_pdf_tokens(), lwd = 0.7) {
  grid::grid.lines(x = grid::unit(c(x0, x1), "npc"), y = grid::unit(y, "npc"),
                   gp = grid::gpar(col = tokens$rule, lwd = lwd))
  invisible(NULL)
}

# --- Calibración de ancho: caracteres por línea para LLENAR el ancho --------
# ~150 char/npc a ~7.9pt (calibrado en el gold standard para no cortar temprano).
pulso_pdf_chars <- function(w_npc, min_chars = 14L, factor = 150) {
  max(min_chars, floor(w_npc * factor))
}

# Nota: para tablas estructuradas (Código|Etiqueta) con banda de encabezado,
# zebra, marco y divisor, ver `.codebook_pdf_draw_block` en reporte_codebook_pdf.R
# — es el patrón de referencia; extráelo aquí solo si un segundo motor lo necesita
# (regla "hardcodear menos": lo específico vive en el motor).
