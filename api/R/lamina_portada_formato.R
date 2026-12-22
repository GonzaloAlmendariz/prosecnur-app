# =============================================================================
# lamina_portada_formato.R — la portada como propiedad del formato (fase 2d)
# =============================================================================
#
# Claves opcionales de `presets$base` (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 18):
#
#   portada_fondo         color del fondo de la portada (hex)
#   portada_titulo_color  color del título (hex)
#   portada_mayusculas    "si" o "no": título en mayúsculas
#   portada_acento        color del antetítulo (y del filete si no hay `portada_filete`); sin él, el coral del estándar
#   portada_filete        color del filete bajo el título (hex); sin él, el del acento (Gonzalo, 2026-12-21)
#   portada_logos         "arriba" (lo de hoy) o "pie"
#
# Sin clave la portada sale como hoy. Aplica a la portada nativa (plantilla Pulso, `.lam_laminas_portada`). En la
# plantilla de cliente (ACNUR) el título ya toma `color_titulo_portada` y `mayusculas_titulo_portada` del perfil
# (reporte_plan_ppt.R, estilo del título) y el fondo es del layout.
#
# Los logos y el filete de la portada Pulso son del layout "Title Slide". Con fondo, acento o logos declarados la
# portada lleva `showMasterSp="0"` y los redibuja: el filete en el color del acento y los logos arriba o al pie, con
# las mismas imágenes del layout. Un logo propio del cliente (lamina_logos_cliente.R) ocupa su lugar como hoy.

#' Formato de portada que piden los presets
#' @return Lista con `fondo`, `titulo`, `acento`, `filete` (hex con "#" o NULL), `mayus` (TRUE, FALSE o NA) y `logos`
#'   ("arriba", "pie" o NULL).
#' @keywords internal
.graficos_formato_portada <- function(presets = list()) {
  hex <- function(clave) {
    v <- toupper(sub("^#", "", .graficos_formato_base_clave(presets, clave)))
    if (grepl("^[0-9A-F]{6}$", v)) paste0("#", v) else NULL
  }
  m <- tolower(.graficos_formato_base_clave(presets, "portada_mayusculas"))
  l <- tolower(.graficos_formato_base_clave(presets, "portada_logos"))
  list(fondo = hex("portada_fondo"), titulo = hex("portada_titulo_color"), acento = hex("portada_acento"), filete = hex("portada_filete"),
       mayus = if (m %in% c("si", "sí", "true")) TRUE else if (m %in% c("no", "false")) FALSE else NA,
       logos = if (l %in% c("arriba", "pie")) l else NULL)
}

#' ¿La portada se redibuja sin las piezas del layout?
#' @keywords internal
.lam_portada_formato_redibuja <- function(fp) {
  is.list(fp) && (!is.null(fp$fondo) || !is.null(fp$acento) || !is.null(fp$filete) || !is.null(fp$logos))
}

#' Color de texto para un fondo de portada: blanco si el fondo es oscuro (umbral de graficador_contraste_texto.R), NULL
#' si el fondo es claro o no hay fondo declarado
#' @keywords internal
.lam_portada_tinta <- function(fondo) {
  if (is.null(fondo)) return(NULL)
  lum <- .contraste_luminancia(fondo)[1]
  if (is.na(lum) || lum >= .CONTRASTE_UMBRAL) NULL else .std_color("tarjeta_fondo")
}

#' Pinta el fondo de la lámina en curso (`p:bg`), sin tapar las formas
#' @keywords internal
.lam_portada_fondo <- function(doc, color) {
  x <- doc$slide$get_slide(doc$cursor)$get()
  ns <- xml2::xml_ns(x)
  csld <- xml2::xml_find_first(x, "//p:cSld", ns)
  viejo <- xml2::xml_find_first(csld, "p:bg", ns)
  if (!inherits(viejo, "xml_missing")) xml2::xml_remove(viejo)
  bg <- xml2::read_xml(sprintf(paste0('<p:bg xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ',
                                      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:bgPr>',
                                      '<a:solidFill><a:srgbClr val="%s"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'),
                               sub("^#", "", color)))
  xml2::xml_add_child(csld, bg, .where = 0L)
  doc
}

#' Imágenes de los logos del layout de la portada: izquierda y derecha, con su caja original (pulgadas)
#' @keywords internal
.lam_portada_logos_layout <- function(doc, layout = "Title Slide") {
  meta <- doc$slideLayouts$get_metadata()
  f <- as.character(meta$filename[meta$name == layout])[1]
  if (is.na(f)) return(list())
  ruta <- file.path(doc$package_dir, "ppt", "slideLayouts", basename(f))
  rels <- file.path(dirname(ruta), "_rels", paste0(basename(ruta), ".rels"))
  if (!file.exists(ruta) || !file.exists(rels)) return(list())
  x <- xml2::read_xml(ruta); r <- xml2::read_xml(rels)
  objetivos <- stats::setNames(xml2::xml_attr(xml2::xml_children(r), "Target"), xml2::xml_attr(xml2::xml_children(r), "Id"))
  pics <- xml2::xml_find_all(x, "//p:pic", xml2::xml_ns(x))
  out <- lapply(pics, function(p) {
    id <- xml2::xml_attr(xml2::xml_find_first(p, ".//a:blip"), "embed")
    if (is.na(id) || !id %in% names(objetivos)) return(NULL)
    off <- xml2::xml_find_first(p, ".//a:xfrm/a:off"); ext <- xml2::xml_find_first(p, ".//a:xfrm/a:ext")
    img <- .lam_portada_logo_recorte(normalizePath(file.path(dirname(ruta), objetivos[[id]]), mustWork = FALSE),
                                     xml2::xml_find_first(p, ".//a:srcRect"))
    caja <- as.numeric(c(xml2::xml_attr(off, "x"), xml2::xml_attr(off, "y"), xml2::xml_attr(ext, "cx"), xml2::xml_attr(ext, "cy"))) / 914400
    list(img = img, caja = caja)
  })
  out <- Filter(function(o) !is.null(o) && file.exists(o$img) && all(is.finite(o$caja)), out)
  out <- utils::head(out, 2L)   # izquierda y derecha; el layout de la portada trae dos
  if (!length(out)) return(list())
  orden <- order(vapply(out, function(o) o$caja[1], numeric(1)))
  stats::setNames(out[orden], c("portada_izquierda", "portada_derecha")[seq_along(orden)])
}

#' Aplica el recorte del layout (`a:srcRect`, en milésimas de porcentaje) a la imagen; sin recorte la devuelve igual
#' @keywords internal
.lam_portada_logo_recorte <- function(img, src) {
  if (inherits(src, "xml_missing") || !file.exists(img) || !grepl("\\.png$", img, ignore.case = TRUE)) return(img)
  lado <- function(k) { v <- suppressWarnings(as.numeric(xml2::xml_attr(src, k))); if (is.na(v)) 0 else v / 100000 }
  r <- c(l = lado("l"), t = lado("t"), r = lado("r"), b = lado("b")); r[r < 0] <- 0   # un recorte negativo no se aplica
  if (all(r == 0)) return(img)
  m <- png::readPNG(img)
  if (length(dim(m)) == 2L) dim(m) <- c(dim(m), 1L)   # PNG en gris: una capa
  h <- dim(m)[1]; w <- dim(m)[2]
  filas <- seq.int(floor(h * r[["t"]]) + 1L, h - floor(h * r[["b"]]))
  cols <- seq.int(floor(w * r[["l"]]) + 1L, w - floor(w * r[["r"]]))
  if (!length(filas) || !length(cols) || min(filas) > max(filas) || min(cols) > max(cols)) return(img)
  out <- tempfile(fileext = ".png")
  png::writePNG(m[filas, cols, , drop = FALSE], out)
  out
}

#' Caja de un logo de la portada en el lugar pedido: la del layout arriba o, al pie, a 0.7 in de alto en su esquina
#' @param sobre_banda En la variante "banda" el pie lo ocupa la banda azul: los logos van justo encima.
#' @keywords internal
.lam_portada_logo_caja <- function(caja, lugar, logos, sobre_banda = FALSE) {
  if (!identical(logos, "pie")) return(caja)
  h <- 0.7; w <- caja[3] * h / caja[4]
  W <- .std_geom("ancho"); H <- .std_valor("ppt", "geometria", "alto")
  y <- if (sobre_banda) H - 1.25 - h - 0.15 else H - h - 0.3
  x <- if (identical(lugar, "portada_izquierda")) .std_geom("margen_izq") else W - .std_valor("ppt", "geometria", "margen_der") - w
  c(x, y, w, h)
}

#' Redibuja filete y logos de la portada sin el layout
#'
#' @param lz Lienzo de la portada (el filete va dentro del grupo).
#' @param fp Resultado de `.graficos_formato_portada()`.
#' @param coral Color del acento ya resuelto.
#' @keywords internal
.lam_portada_formato_filete <- function(lz, coral) {
  .lam_caja(lz, 1.18, 4.2, 10.97, 0.02, coral, nombre = "portada:filete")
}

#' Pone los logos del layout (los que no reemplaza un logo del cliente) y oculta las piezas del layout
#' @keywords internal
.lam_portada_formato_logos <- function(doc, fp, propios = character(), variante = "centrada", layout = "Title Slide") {
  xml2::xml_set_attr(doc$slide$get_slide(doc$cursor)$get(), "showMasterSp", "0")
  for (lugar in names(logos <- .lam_portada_logos_layout(doc, layout))) {
    if (lugar %in% propios) next
    k <- .lam_portada_logo_caja(logos[[lugar]]$caja, lugar, fp$logos, identical(variante, "banda"))
    doc <- officer::ph_with(doc, officer::external_img(logos[[lugar]]$img, width = k[3], height = k[4]),
                            location = officer::ph_location(left = k[1], top = k[2], width = k[3], height = k[4],
                                                            newlabel = paste0("portada:logo:", lugar)))
  }
  doc
}
