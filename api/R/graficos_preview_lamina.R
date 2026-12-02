# Vista previa de una lámina: sus partes y si salió nativa (F6.0b; inventario F6, parte C).
#
# El endpoint `/api/graficos/preview-slide` arma un mini-PPTX con el mismo motor del export y rasterizaba sólo la lámina 1:
# una escala que se parte traía su «(cont.)» dentro del archivo y nadie la veía, y la respuesta no decía si la lámina había
# salido con formas nativas o por la ruta anterior (imagen). Gonzalo, 2026-10-09: «comprueba que la app pueda realmente
# mostrar la lamina tal cual como lo publicitas». Aquí se lee el mini-PPTX ya armado —barato: sólo descomprimir el XML— y
# se rasterizan todas sus partes con una sola conversión a PDF.

#' Láminas de un PPTX, en el orden de la presentación
#'
#' @return Vector con las rutas internas (`ppt/slides/slideN.xml`) en el orden de `presentation.xml`; si ese orden no se
#'   puede leer, en orden numérico.
#' @keywords internal
.pptx_slide_paths <- function(pptx_path) {
  nombres <- tryCatch(utils::unzip(pptx_path, list = TRUE)$Name, error = function(e) character())
  slides <- grep("^ppt/slides/slide[0-9]+\\.xml$", nombres, value = TRUE)
  if (!length(slides)) return(character())
  numericas <- slides[order(as.integer(sub("^ppt/slides/slide([0-9]+)\\.xml$", "\\1", slides)))]
  orden <- tryCatch({
    pres <- .pptx_leer_parte(pptx_path, "ppt/presentation.xml")
    rels <- .pptx_leer_parte(pptx_path, "ppt/_rels/presentation.xml.rels")
    ids <- regmatches(pres, gregexpr('<p:sldId [^>]*r:id="[^"]+"', pres))[[1]]
    ids <- sub('.*r:id="([^"]+)".*', "\\1", ids)
    destino <- vapply(ids, function(id) {
      m <- regmatches(rels, regexpr(sprintf('<Relationship [^>]*Id="%s"[^>]*>', id), rels))
      if (!length(m)) return(NA_character_)
      paste0("ppt/", sub('.*Target="([^"]+)".*', "\\1", m))
    }, character(1))
    destino[!is.na(destino) & destino %in% slides]
  }, error = function(e) character())
  if (length(orden) == length(slides)) unname(orden) else numericas
}

#' Lee una parte del zip como texto UTF-8
#' @keywords internal
#'
#' Se lee en binario: con R 4.3.3, `readLines()` sobre `unz()` devuelve 0 líneas cuando la parte es una sola línea sin salto
#' final (lo normal en el XML que escribe officer por la ruta anterior), y la lámina salía «sin_grafico» sin serlo.
.pptx_leer_parte <- function(pptx_path, parte) {
  info <- utils::unzip(pptx_path, list = TRUE)
  n <- info$Length[match(parte, info$Name)]
  if (is.na(n)) stop(sprintf("La parte '%s' no está en %s.", parte, basename(pptx_path)), call. = FALSE)
  con <- unz(pptx_path, parte, open = "rb")
  on.exit(close(con), add = TRUE)
  texto <- rawToChar(readBin(con, "raw", n = max(1, n)))
  Encoding(texto) <- "UTF-8"
  sub("\n$", "", gsub("\r\n", "\n", texto, fixed = TRUE))
}

#' Grupos del motor nativo que no son gráficos: encabezado, pie y láminas de estructura
#' @keywords internal
.PREVIEW_GRUPOS_ESTRUCTURA <- c("titulo", "pie", "narrativa", "top_two_box", "seccion", "redondeo", "portada",
                                "objetivo", "indice", "ficha", "cierre")

#' Cómo salió una lámina
#'
#' El motor nativo agrupa lo que dibuja en formas nombradas `prosecnur:*`. Un gráfico es `prosecnur:grafico:<tipo>` o una
#' ranura de una lámina compuesta (`prosecnur:poblacion_4:up_left`, `prosecnur:slide_1:…`); el encabezado, el pie y las
#' láminas de estructura (`prosecnur:titulo`, `prosecnur:objetivo`, `prosecnur:seccion`…) no son gráficos. La ruta anterior
#' no deja esos nombres y pega imágenes (`<p:pic>`): así sale hoy el índice con argumentos de focos (inventario F6, A9).
#' Verificador de 55ff0d1bf: la regla anterior llamaba "nativa" a la lámina de objetivo, que no tiene gráfico.
#' "Marco" (verificador de contratos, P2): un dibujo que no es del motor, hecho de formas (DrawingML), se edita forma por
#' forma en PowerPoint: el ggplot de la nube o de la serie de tres o más mediciones dentro de la lámina del recetario
#' (`.lam_laminas_ggplot`) y el gráfico de la ruta anterior dibujado por rvg dentro de su ranura (`prosecnur:slide_1:plot`,
#' el caso de toda lámina con el perfil ACNUR). El rótulo nativo que la lámina del recetario pone sobre el dibujo
#' (`prosecnur:grafico:marco`) no la vuelve nativa.
#' Imagen es sólo una `<p:pic>` en una ranura del motor o una suelta que no es un logo: el logo del pie, de la portada, del
#' separador o del cliente (`.pptx_es_logo`) es decoración, no el gráfico (checklist graficos-acnur-lamina-a-lamina
#' 2026-12-02, ítem 1: la lámina ACNUR salía "Sale como imagen" por su logo de Pulso).
#' @return "nativa" (gráfico con formas nativas), "marco" (dibujo de formas que no es del motor: se edita en PowerPoint),
#'   "estructura" (la dibujó el motor y no lleva gráfico), "ruta_anterior" (el gráfico va como imagen) o "sin_grafico"
#'   (ni formas del motor ni imágenes que no sean logos: texto, tabla o plantilla).
#' @keywords internal
.pptx_lamina_estado <- function(xml) {
  grupos <- regmatches(xml, gregexpr('name="prosecnur:[^"]+"', xml))[[1]]
  # Una imagen pegada en una ranura (`ph_label = "prosecnur:slide_1:right"`, la ruta anterior) lleva el nombre de la
  # ranura en su propio `<p:nvPicPr>`: ese nombre no es una forma nativa (hallazgo del autor de 3409b0aa8).
  de_imagen <- regmatches(xml, gregexpr('<p:nvPicPr>\\s*<p:cNvPr[^>]*name="prosecnur:[^"]+"', xml, perl = TRUE))[[1]]
  de_imagen <- sub('^.*name="(prosecnur:[^"]+)"$', 'name="\\1"', de_imagen)
  for (d in de_imagen) grupos <- grupos[-match(d, grupos)]
  grupos <- sub('^name="prosecnur:([^"]+)"$', "\\1", grupos)
  if (length(grupos) || length(de_imagen)) {
    raiz <- sub(":.*$", "", grupos)
    # Sólo el motor nativo agrupa sus gráficos como `prosecnur:grafico:*`. Una ranura `prosecnur:<tipo>:<ranura>`
    # (`slide_1:plot`, `poblacion_4:up_left`) la nombra la ruta anterior al pegar su dibujo DML o su imagen: no es nativa
    # (verificador de 87d9fcbb0: con motor_nativo = FALSE la escala, la multilista y la población de 4 salían "nativa").
    ranura <- raiz != "grafico" & grepl(":", grupos, fixed = TRUE) & !raiz %in% .PREVIEW_GRUPOS_ESTRUCTURA
    if (any(raiz == "grafico" & grupos != "grafico:marco")) return("nativa")
    if (length(de_imagen)) return("ruta_anterior")
    if (any(ranura)) {
      # La ranura guarda el dibujo de formas: se edita en PowerPoint. Con sólo ranuras de texto (título, base), el gráfico
      # es la imagen suelta que no sea un logo, si la hay.
      if (.pptx_hay_dibujo(xml)) return("marco")
      if (.pptx_imagenes_sueltas(xml) > 0L) return("ruta_anterior")
    }
    return(if (.pptx_lamina_es_marco(xml, grupos)) "marco" else "estructura")
  }
  if (.pptx_imagenes_sueltas(xml) > 0L) return("ruta_anterior")
  "sin_grafico"
}

#' ¿Es un logo? El del pie, la portada y el separador (`PULSO PUCP footer logo`…) y los del cliente (`logo_cliente:*`)
#' @keywords internal
.pptx_es_logo <- function(nombres) grepl("logo", as.character(nombres), ignore.case = TRUE)

#' ¿Es el ícono de una lámina de estructura (`objetivo:icono`, `ficha:icono`, `cifra:icono`…)?
#' @keywords internal
.pptx_es_icono <- function(nombres) grepl(":icono$", as.character(nombres))

#' Imágenes de la lámina que no están en una ranura del motor ni son logos ni íconos
#'
#' Una imagen nombrada `prosecnur:*` la cuenta `.pptx_lamina_estado` aparte (imagen en una ranura). Las que quedan, salvo los
#' logos, son un gráfico o una ilustración pegados como imagen.
#' @keywords internal
.pptx_imagenes_sueltas <- function(xml) {
  pics <- regmatches(xml, gregexpr("<p:pic[ >].*?</p:pic>|<p:pic[ >][^<]*<p:nvPicPr>\\s*<p:cNvPr[^>]*>", xml, perl = TRUE))[[1]]
  if (!length(pics)) return(0L)
  nombres <- ifelse(grepl('<p:cNvPr[^>]*name="', pics, perl = TRUE), sub('^.*?<p:cNvPr[^>]*?name="([^"]*)".*$', "\\1", pics, perl = TRUE), "")
  sum(!startsWith(nombres, "prosecnur:") & !.pptx_es_logo(nombres) & !.pptx_es_icono(nombres))
}

#' ¿Lleva la lámina un dibujo de formas (un grupo o un marco gráfico) que no es una pieza nativa del motor?
#'
#' Con el perfil ACNUR el dibujo de rvg lleva el nombre de su ranura (`prosecnur:slide_1:plot`); con el motor nativo
#' apagado va sin nombre, junto a las ranuras de texto (`prosecnur:slide_1:base`).
#' @keywords internal
.pptx_hay_dibujo <- function(xml) {
  m <- regmatches(xml, gregexpr('<p:(grpSp|graphicFrame)(\\s[^>]*)?>\\s*<p:nv(GrpSp|GraphicFrame)Pr>\\s*<p:cNvPr[^>]*name="[^"]*"',
                                xml, perl = TRUE))[[1]]
  nombres <- sub('^.*name="([^"]*)"$', "\\1", m)
  ajeno <- !startsWith(nombres, "prosecnur:")
  propio <- sub("^prosecnur:", "", nombres[!ajeno])
  raiz <- sub(":.*$", "", propio)
  any(ajeno) || any(grepl(":", propio, fixed = TRUE) & raiz != "grafico" & !raiz %in% .PREVIEW_GRUPOS_ESTRUCTURA)
}

#' ¿Es la lámina del recetario con un dibujo ajeno al motor? Sólo título, pie (y el rótulo del marco) del motor, más un
#' grupo, marco gráfico o imagen sin nombre `prosecnur:*` (el grupo de rvg trae atributos `xmlns:` en su etiqueta)
#' @keywords internal
.pptx_lamina_es_marco <- function(xml, grupos) {
  if (!"titulo" %in% grupos || !all(grupos %in% c("titulo", "pie", "grafico:marco"))) return(FALSE)
  nombres <- regmatches(xml, gregexpr('<p:(grpSp|graphicFrame|pic)(\\s[^>]*)?>\\s*<p:nv(GrpSp|GraphicFrame|Pic)Pr>\\s*<p:cNvPr[^>]*name="[^"]*"', xml,
                                      perl = TRUE))[[1]]
  any(!grepl('name="prosecnur:', nombres, fixed = TRUE))
}

#' Título visible de una lámina
#'
#' El motor escribe el título en la forma «Titulo lamina» (y el antetítulo en «Antetitulo lamina»); las láminas de
#' estructura lo ponen en `<familia>:titulo` (`objetivo:titulo`). Si el título quedó vacío (la explicación del Top Two
#' Box) vale el antetítulo; sin ninguna de esas formas, el primer texto de la lámina. Verificador de 55ff0d1bf: tomar «el
#' texto más largo» devolvía el cuerpo del objetivo y el antetítulo de «Cómo leer».
#' @keywords internal
.pptx_lamina_titulo <- function(xml) {
  xml <- gsub("\n", " ", xml, fixed = TRUE)
  .textos <- function(x) {
    t <- regmatches(x, gregexpr("<a:t>([^<]*)</a:t>", x))[[1]]
    t <- trimws(sub("^<a:t>(.*)</a:t>$", "\\1", t))
    t[nzchar(t)]
  }
  .de_forma <- function(patron_nombre) {
    formas <- regmatches(xml, gregexpr("<p:sp>.*?</p:sp>", xml, perl = TRUE))[[1]]
    f <- formas[grepl(patron_nombre, formas, perl = TRUE)]
    if (!length(f)) return("")
    paste(.textos(f[[1]]), collapse = " ")
  }
  for (patron in c('name="Titulo lamina"', 'name="Antetitulo lamina"', 'name="[a-z_]+:titulo"')) {
    t <- .de_forma(patron)
    if (nzchar(t)) return(t)
  }
  t <- .textos(xml)
  if (length(t)) t[[1]] else ""
}

#' Partes de la lámina que salió en el mini-PPTX de la vista previa
#'
#' @return `list(n, partes)`, con una entrada por lámina: `indice`, `titulo`, `estado` (ver `.pptx_lamina_estado`) y
#'   `continuacion` (si su título lleva «(cont.)»). `n = 0` si el archivo no se puede leer.
#' @keywords internal
.preview_partes <- function(pptx_path) {
  slides <- .pptx_slide_paths(pptx_path)
  partes <- lapply(seq_along(slides), function(i) {
    xml <- tryCatch(.pptx_leer_parte(pptx_path, slides[[i]]), error = function(e) "")
    titulo <- .pptx_lamina_titulo(xml)
    list(indice = i, titulo = titulo, estado = .pptx_lamina_estado(xml),
         continuacion = grepl("(cont.)", titulo, fixed = TRUE))
  })
  list(n = length(partes), partes = partes)
}

#' Rasteriza las partes del mini-PPTX (hasta `max_partes`)
#'
#' Con LibreOffice convierte una sola vez a PDF y rasteriza cada página; con el renderer de artefactos, lámina por lámina
#' (un proceso por parte: ~10 s cada una, por eso el endpoint sólo pide todas cuando el cliente lo solicita). La parte 1 es
#' la misma que devolvía `.render_pptx_slide_preview`.
#' @return Lista alineada con las partes: el elemento k es el payload de la parte k (`png_base64`, `width`, `height`,
#'   `renderer`, `indice`) o `NULL` si esa parte no se pudo rasterizar (la API lo serializa como `{}`: un objeto sin
#'   `indice` es un hueco); vacía si no hay renderer. El atributo `truncado`
#'   vale `TRUE` cuando había más partes que `max_partes`; el atributo `motivo` (sólo si la parte 1 quedó sin imagen)
#'   es uno de `.PREVIEW_MOTIVOS_SIN_IMAGEN`.
#' @keywords internal
.render_pptx_preview_partes <- function(pptx_path, n_partes, preview_quality = "quick", max_partes = 6L) {
  preview_quality <- if (identical(tolower(as.character(preview_quality %||% "quick")), "normal")) "normal" else "quick"
  dpi <- if (preview_quality == "quick") 160L else 220L
  plazos <- .PREVIEW_PLAZOS[[preview_quality]]   # plazo y reintento: graficos_preview_reintento.R
  timeout <- plazos[[1]]
  total <- suppressWarnings(as.integer(n_partes %||% 1L))
  if (is.na(total) || total < 1L) total <- 1L
  n <- min(total, as.integer(max_partes))
  tmpdir <- tempfile("pptx_preview_partes_")
  dir.create(tmpdir, recursive = TRUE, showWarnings = FALSE)
  on.exit(unlink(tmpdir, recursive = TRUE, force = TRUE), add = TRUE)
  .con_indice <- function(out, motivo = NA_character_) {
    out <- lapply(seq_along(out), function(i) if (is.null(out[[i]])) NULL else c(out[[i]], list(indice = i)))
    if ((!length(out) || is.null(out[[1]])) && is.na(motivo)) motivo <- "raster_fallido"
    if (all(vapply(out, is.null, logical(1)))) out <- list()
    attr(out, "truncado") <- total > n
    if (!is.na(motivo)) attr(out, "motivo") <- motivo
    out
  }

  if (.preview_usar_artifact()) {
    out <- lapply(seq_len(n), function(i) .render_pptx_slide_png_artifact(pptx_path, tmpdir, slide_index = i, timeout = timeout, scale = max(1, dpi / 96)))
    if (!is.null(out[[1]])) return(.con_indice(out))
  }
  conv <- .preview_pdf_con_reintento(pptx_path, tmpdir, plazos, extra = 4L * (n - 1L))
  if (is.null(conv$pdf)) return(.con_indice(list(NULL), motivo = conv$motivo))
  .con_indice(lapply(seq_len(n), function(i) .pdf_page_to_png(conv$pdf, tmpdir, "soffice", page = i, dpi = dpi, timeout = timeout)))
}

#' Perfil de LibreOffice para una conversión: el de la sesión R si está libre, uno nuevo si no
#'
#' Crear el perfil desde cero cuesta ~1 s de cada conversión (medido 2026-10-10: 3.0 s con perfil nuevo, 1.95 s
#' reutilizado, en una lámina). Dos soffice no pueden compartir perfil a la vez, así que el reutilizado se toma con un
#' candado (`dir.create` es atómico) y, si otra conversión lo tiene, ésta usa uno propio dentro de `out_dir`.
#' @keywords internal
.preview_perfil_tomar <- function(out_dir, raiz = tempdir()) {
  compartido <- file.path(raiz, "prosecnur-lo-perfil")
  candado <- paste0(compartido, ".candado")
  if (isTRUE(dir.create(candado, showWarnings = FALSE))) {
    dir.create(compartido, recursive = TRUE, showWarnings = FALSE)
    return(list(dir = compartido, compartido = TRUE, liberar = function() unlink(candado, recursive = TRUE)))
  }
  propio <- file.path(out_dir, "lo-profile")
  dir.create(propio, recursive = TRUE, showWarnings = FALSE)
  list(dir = propio, compartido = FALSE, liberar = function() invisible(NULL))
}

#' ¿La vista previa usa el renderer de desarrollo (artifact-tool)?
#'
#' Sólo si no hay LibreOffice utilizable o si se pide con `PROSECNUR_PREFER_ARTIFACT_RENDERER`. Antes tenía prioridad
#' siempre que estuviera instalado: en una máquina de desarrollo la vista previa iba por él (17,4 s medidos por la
#' auditoría del editor, contra 1,9 s de LibreOffice en caliente) y no por el renderer que lleva el instalador.
#' @keywords internal
.preview_usar_artifact <- function() {
  if (!.artifact_renderer_configured()) return(FALSE)
  if (tolower(Sys.getenv("PROSECNUR_PREFER_ARTIFACT_RENDERER", unset = "")) %in% c("1", "true", "yes")) return(TRUE)
  !(nzchar(.soffice_cmd()) && isTRUE(.preview_rasterizer_status()$available))
}

#' Un argumento de `system2` con comillas para el shell de la plataforma
#'
#' `system2` pone comillas al comando pero no a los argumentos: una ruta con espacios («C:/Users/Juan Pérez/…», lo normal
#' en Windows) partía la llamada a soffice o a pdftoppm y la vista previa salía vacía sin aviso (plan de empaquetado, P1).
#' @keywords internal
.preview_arg <- function(x) shQuote(x, type = if (identical(.Platform$OS.type, "windows")) "cmd" else "sh")

#' URI `file://` del perfil propio de LibreOffice, con la ruta codificada
#'
#' Espacios y tildes van como `%XX` (UTF-8); `/` y `:` se conservan. Una ruta de Windows («C:/…») lleva la barra inicial.
#' @keywords internal
.preview_profile_uri <- function(dir) {
  ruta <- normalizePath(dir, winslash = "/", mustWork = FALSE)
  if (!startsWith(ruta, "/")) ruta <- paste0("/", ruta)
  paste0("file://", utils::URLencode(enc2utf8(ruta), reserved = FALSE))
}

#' Rasteriza una página de un PDF con pdftools
#' @return Ruta del PNG escrito, o `NULL` si pdftools no está o falla.
#' @keywords internal
.pdf_page_to_png_pdftools <- function(pdf_path, out_dir, page = 1L, dpi = 220) {
  if (!requireNamespace("pdftools", quietly = TRUE)) return(NULL)
  png_path <- file.path(out_dir, sprintf("slide_preview_%03d.png", as.integer(page)))
  ok <- tryCatch({
    bitmap <- pdftools::pdf_render_page(pdf_path, page = as.integer(page), dpi = dpi, numeric = TRUE)
    png::writePNG(bitmap, png_path)
    file.exists(png_path)
  }, error = function(e) FALSE)
  if (isTRUE(ok)) png_path else NULL
}

#' Quién pasa el PDF de LibreOffice a PNG
#' @return `list(available, id)`: «pdftools», «pdftoppm» o `NA`.
#' @keywords internal
.preview_rasterizer_status <- function() {
  if (requireNamespace("pdftools", quietly = TRUE)) return(list(available = TRUE, id = "pdftools"))
  if (nzchar(.first_available_cmd(c("pdftoppm")))) return(list(available = TRUE, id = "pdftoppm"))
  list(available = FALSE, id = NA_character_)
}

#' Antetítulo que la lámina hereda en el informe
#'
#' En el export el antetítulo es el título del último separador (`p_slide_seccion`) antes de la lámina
#' (`.lam_antetitulos`). La vista previa arma un mini-plan de una sola lámina y lo perdía: la escala 13 de acrconta
#' difería del export en 3.707 px por eso (inventario F6, parte C).
#' @param plan_slides Láminas del plan guardado (`cfg$plan$slides`), en el formato del editor (`id`, `tipo`, `payload`).
#' @return El título del separador vigente para la lámina `slide_id`, o `NULL` si no la encuentra o no hay separador.
#' @keywords internal
.preview_antetitulo_vigente <- function(plan_slides, slide_id) {
  if (is.null(slide_id) || !nzchar(as.character(slide_id)[1])) return(NULL)
  vigente <- NULL
  for (x in plan_slides) {
    if (identical(as.character(x$tipo %||% "")[1], "p_slide_seccion")) {
      t <- as.character((x$payload %||% list())$titulo %||% "")[1]
      vigente <- if (!is.na(t) && nzchar(trimws(t))) t else vigente
    }
    if (identical(as.character(x$id %||% "")[1], as.character(slide_id)[1])) return(vigente)
  }
  NULL
}

#' La lámina de la vista previa con el antetítulo que hereda, salvo que ya fije uno o sea un separador
#' @keywords internal
.preview_con_antetitulo <- function(slide, plan_slides, seccion = .lam_antetitulo_seccion_activo()) {
  if (identical(as.character(slide$tipo %||% "")[1], "p_slide_seccion") || !isTRUE(seccion)) return(slide)   # apagada por defecto: lamina_antetitulo_seccion.R
  meta <- (slide$payload %||% list())$meta %||% list()
  if (!is.null(meta$antetitulo)) return(slide)
  ante <- .preview_antetitulo_vigente(plan_slides, slide$id)
  if (is.null(ante)) return(slide)
  meta$antetitulo <- ante
  slide$payload$meta <- meta
  slide
}

#' El índice de la vista previa con los capítulos del plan, si no declara los suyos (G2, Gonzalo 2026-10-13)
#'
#' En el export, un índice sin `secciones` ni `subindices` lista los capítulos del informe
#' (`.lam_indice_capitulos_del_plan`). La vista previa arma un mini-plan de una sola lámina, sin separadores: el índice
#' quedaba sin capítulos, no cabía en el nativo y salía la lámina antigua de cinco focos, aunque se hubiera elegido una
#' ilustración del recetario. Aquí se le escriben los capítulos que el export encontraría.
#' @param plan_slides Láminas del plan guardado, en el formato del editor.
#' @keywords internal
.preview_con_capitulos <- function(slide, plan_slides) {
  if (!identical(as.character(slide$tipo %||% "")[1], "p_slide_indice")) return(slide)
  p <- slide$payload %||% list()
  lleno <- function(x) any(nzchar(trimws(as.character(unlist(x %||% character(0))))))
  if (lleno(p$secciones) || lleno(p$subindices)) return(slide)
  caps <- vapply(plan_slides %||% list(), function(x) {
    if (!identical(as.character(x$tipo %||% "")[1], "p_slide_seccion")) return(NA_character_)
    if (identical(((x$payload %||% list())$meta %||% list())$nivel, "subcapitulo")) return(NA_character_)
    trimws(as.character((x$payload %||% list())$titulo %||% "")[1])
  }, character(1))
  caps <- caps[!is.na(caps) & nzchar(caps)]
  if (!length(caps)) return(slide)
  slide$payload$secciones <- paste(caps, collapse = "\n")
  slide
}

#' Folio que la lámina lleva en el informe (K2, plan F6 §5.8)
#'
#' El mini-plan de la vista previa tiene una sola lámina y el motor la numeraba «1». El folio es su lugar en el plan
#' guardado; si el cliente manda uno (lo sabe por un export que ya contó las «(cont.)» anteriores), manda ése.
#' @param plan_slides Láminas del plan guardado (`cfg$plan$slides`).
#' @param slide_id Id de la lámina en el plan.
#' @param pedido Folio pedido por el cliente (entero positivo); si no es válido, no cuenta.
#' @return Entero positivo; `1L` si la lámina aún no está en el plan.
#' @keywords internal
.preview_folio <- function(plan_slides, slide_id, pedido = NULL) {
  p <- suppressWarnings(as.integer(as.character(unlist(pedido))[1]))
  if (length(p) && !is.na(p) && p >= 1L) return(p)
  if (is.null(slide_id) || !length(plan_slides)) return(1L)
  ids <- vapply(plan_slides, function(x) as.character(x$id %||% "")[1], character(1))
  k <- match(as.character(slide_id)[1], ids)
  if (is.na(k)) 1L else as.integer(k)
}

#' Evalúa `expr` (que arma el mini-PPTX) con la lámina corrida a su folio real
#'
#' El motor numera desde 1 dentro del mini-plan; `.lam_pie` suma el desplazamiento, así que las «(cont.)» siguen al
#' folio real. La opción vuelve a su valor al salir: el export nunca la ve.
#' @keywords internal
.preview_con_folio <- function(expr, folio) {
  viejo <- options(prosecnur.lam_folio_desplazo = as.integer(folio) - 1L)
  on.exit(options(viejo), add = TRUE)
  expr
}

#' Evalúa `expr` y recoge los avisos sellados del motor (`[PULSO-AVISO]`) que emite como mensajes
#'
#' Los demás mensajes siguen su curso; los sellados no se imprimen y vuelven, sin repetir, para que la vista previa diga
#' por qué una lámina salió distinta (una columna omitida, la ruta anterior).
#' @return `list(valor, avisos)`.
#' @keywords internal
.preview_con_avisos <- function(expr) {
  avisos <- character(0)
  valor <- withCallingHandlers(expr, message = function(m) {
    texto <- conditionMessage(m)
    if (grepl(.PULSO_AVISO_SELLO, texto, fixed = TRUE)) {
      avisos <<- c(avisos, trimws(sub(paste0(".*", gsub("([][])", "\\\\\\1", .PULSO_AVISO_SELLO)), "", texto)))
      invokeRestart("muffleMessage")
    }
  })
  list(valor = valor, avisos = unique(avisos[nzchar(avisos)]))
}
