# =============================================================================
# lamina_comparar_mazos.R — un informe completo contra su versión anterior, lámina por lámina
# =============================================================================
#
# Las pruebas del motor miran una lámina o una función a la vez. Un arreglo podía mejorar la lámina por la que se pidió
# y adelgazar la barra, achicar la letra o perder otra lámina del mismo informe sin que nada lo dijera. Aquí se leen dos
# .pptx del mismo informe (el de antes y el de después de un cambio del motor) y se dice qué cambió.
#
# Las láminas se emparejan por su título (sin el "(cont.)" de las partidas), nunca por posición: una lámina partida en
# dos corre a todas las que siguen. Lo usa `api/scripts/comparar_informes_ppt.R`.

#' Hallazgos que detienen un cambio del motor hasta que alguien los acepta
#' @keywords internal
.LAM_CMP_GRAVES <- c("lamina_perdida", "cifra_perdida", "texto_perdido", "barra_bajo_minimo", "letra_menor", "choque_nuevo")

.lam_cmp_clave <- function(titulo) {
  x <- gsub("\\(cont\\.?\\)", "", as.character(titulo), ignore.case = TRUE)
  trimws(gsub("\\s+", " ", tolower(x)))
}

#' El texto y el tamaño de cada celda de las tablas de una lámina: `.lam_geom_formas` ve la tabla como una sola forma
#' @keywords internal
.lam_cmp_celdas <- function(slide) {
  celdas <- xml2::xml_find_all(slide, "//a:tbl//a:tc")
  texto <- vapply(celdas, function(n) paste(xml2::xml_text(xml2::xml_find_all(n, ".//a:t")), collapse = ""), "")
  pt <- vapply(celdas, function(n) as.numeric(xml2::xml_attr(xml2::xml_find_first(n, ".//a:r/a:rPr"), "sz")) / 100, 0)
  data.frame(nombre = rep("tabla", length(texto)), texto = texto, pt = pt, stringsAsFactors = FALSE)[nzchar(trimws(texto)), , drop = FALSE]
}

#' Lo que se puede medir de cada lámina de un .pptx
#'
#' @param path Ruta del .pptx.
#' @return data.frame con una fila por lámina: `lamina`, `titulo`, `clave`, `grosor_min` y `grosor_max` (cm, solo barras
#'   de escala), `barras`, `cifras` y `textos` (listas con lo escrito, también en las tablas) y `letra` (lista: el cuerpo más chico, en
#'   puntos, de cada tipo de texto según el nombre de su forma).
#' @keywords internal
.lam_huella_mazo <- function(path) {
  dir <- tempfile("huella_"); on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  utils::unzip(path, exdir = dir)
  base <- file.path(dir, "ppt", "slides")
  archivos <- list.files(base, pattern = "^slide[0-9]+\\.xml$")
  archivos <- archivos[order(as.integer(gsub("\\D", "", archivos)))]
  filas <- lapply(seq_along(archivos), function(k) {
    x <- xml2::read_xml(file.path(base, archivos[k])); f <- .lam_geom_formas(x)
    tx <- f[f$tipo == "texto", , drop = FALSE]; seg <- f[f$nombre == "segmento", , drop = FALSE]
    titulo <- tx$texto[tx$nombre == "Titulo lamina"][1]
    if (is.na(titulo)) titulo <- if (nrow(tx)) tx$texto[which.max(tx$pt)] else ""
    # El folio cambia cuando una lámina se parte: no es una cifra del informe. Se busca por su nombre entero: con "slide" a
    # secas salía también el cuerpo de la lámina de texto ("prosecnur:text_slide:text") y no se comparaban sus viñetas.
    tx <- tx[!(grepl("folio|numero|slide ?num", tx$nombre, ignore.case = TRUE) | (tx$y >= 6.95 & grepl("^[0-9]+$", trimws(tx$texto)))), , drop = FALSE]
    todo <- rbind(tx[tx$nombre != "Titulo lamina", c("nombre", "texto", "pt")], .lam_cmp_celdas(x))
    todo$texto <- gsub("\u00a0", " ", todo$texto, fixed = TRUE)   # un espacio duro no es otro texto
    es_cifra <- grepl("^[0-9][0-9.,]*\\s*%?( de [0-9]+)?$", trimws(todo$texto))
    # Sin rol: las formas de rvg y las que la plantilla dejó sin nombre.
    con_rol <- todo[!is.na(todo$pt) & !is.na(todo$nombre) & nzchar(trimws(todo$nombre)) & !grepl("^(tx|pg|rc|pt|ln|pl)[0-9]+$", todo$nombre), , drop = FALSE]
    data.frame(lamina = k, titulo = gsub("\\s+", " ", titulo), clave = .lam_cmp_clave(titulo),
               barras = length(unique(round(seg$y, 2))),
               grosor_min = if (nrow(seg)) min(seg$h) * 2.54 else NA_real_, grosor_max = if (nrow(seg)) max(seg$h) * 2.54 else NA_real_,
               cifras = I(list(sort(trimws(todo$texto[es_cifra])))), textos = I(list(unique(gsub("\\s+", " ", trimws(todo$texto[!es_cifra]))))),
               letra = I(list(if (nrow(con_rol)) tapply(con_rol$pt, con_rol$nombre, min) else numeric(0))), stringsAsFactors = FALSE)
  })
  if (!length(filas)) return(data.frame(lamina = integer(0), titulo = character(0), clave = character(0), barras = integer(0), grosor_min = numeric(0),
                                        grosor_max = numeric(0), cifras = I(list()), textos = I(list()), letra = I(list())))
  do.call(rbind, filas)
}

#' Diferencias entre un informe y su versión anterior
#'
#' @param antes,despues Rutas de los dos .pptx. @param minimo_cm Grosor mínimo de la barra de escala.
#' @param choques `TRUE` compara también los choques de geometría (`.lam_verificar_geometria`), que tarda más.
#' @return data.frame `hallazgo`, `titulo`, `antes`, `despues`, `grave`; vacío si nada cambió.
#' @keywords internal
.lam_comparar_mazos <- function(antes, despues, minimo_cm = .std_valor("ppt", "grosor", "piso_escala_cm"), choques = TRUE) {
  A <- .lam_huella_mazo(antes); D <- .lam_huella_mazo(despues); out <- list()
  anotar <- function(h, titulo, a, d) out[[length(out) + 1L]] <<- data.frame(hallazgo = h, titulo = titulo, antes = as.character(a), despues = as.character(d),
                                                                            grave = h %in% .LAM_CMP_GRAVES, stringsAsFactors = FALSE)
  cm <- function(x) sprintf("%.2f cm", x)
  menor <- function(x) if (all(is.na(x))) NA_real_ else min(x, na.rm = TRUE)
  for (k in unique(A$clave)) {
    a <- A[A$clave == k, , drop = FALSE]; d <- D[D$clave == k, , drop = FALSE]; tit <- a$titulo[1]
    if (!nrow(d)) { anotar("lamina_perdida", tit, sprintf("lámina %d", a$lamina[1]), "no está"); next }
    if (nrow(a) != nrow(d)) anotar("numero_de_laminas", tit, nrow(a), nrow(d))
    ca <- table(unlist(a$cifras)); cd <- table(unlist(d$cifras))
    falta <- names(ca)[as.integer(ca) > ifelse(is.na(cd[names(ca)]), 0L, as.integer(cd[names(ca)]))]
    if (length(falta)) anotar("cifra_perdida", tit, paste(falta, collapse = ", "), "")
    # Un texto se busca sin espacios ni saltos: partirlo en otra línea no es perderlo.
    junto <- function(x) gsub("\\s+", "", x); ta <- unique(unlist(a$textos)); falta <- ta[!junto(ta) %in% junto(c(unlist(d$textos), d$titulo))]
    if (length(falta)) anotar("texto_perdido", tit, paste(falta, collapse = " | "), "")
    ga <- menor(a$grosor_min); gd <- menor(d$grosor_min)
    if (!is.na(gd) && gd < minimo_cm - 0.01 && (is.na(ga) || gd < ga - 0.01)) anotar("barra_bajo_minimo", tit, cm(ga), cm(gd)) else
      if (!is.na(ga) && !is.na(gd) && abs(ga - gd) > 0.02) anotar("grosor", tit, cm(ga), cm(gd))
    # Cada tipo de texto con el suyo: la base a 10 pt no puede tapar un enunciado que baja de 14 a 11.
    por_rol <- function(l) { v <- unlist(lapply(l, function(z) stats::setNames(as.numeric(z), names(z)))); tapply(v, names(v), min) }
    la <- por_rol(a$letra); ld <- por_rol(d$letra)
    for (n in intersect(names(la), names(ld))) if (ld[[n]] < la[[n]] - 0.05) anotar("letra_menor", tit, sprintf("%s a %.1f pt", n, la[[n]]), sprintf("%.1f pt", ld[[n]]))
  }
  for (k in setdiff(unique(D$clave), A$clave)) anotar("lamina_nueva", D$titulo[D$clave == k][1], "", sprintf("lámina %d", D$lamina[D$clave == k][1]))
  if (isTRUE(choques)) {
    ga <- .lam_verificar_geometria(antes); gd <- .lam_verificar_geometria(despues)
    firma <- function(g) paste(.lam_cmp_clave(g$titulo), g$regla, g$a, g$b, sep = "|")
    for (i in which(!firma(gd) %in% firma(ga))) anotar("choque_nuevo", gd$titulo[i], "", paste(gd$regla[i], gd$a[i], gd$b[i], gd$detalle[i], sep = ", "))
  }
  if (!length(out)) return(data.frame(hallazgo = character(0), titulo = character(0), antes = character(0), despues = character(0), grave = logical(0)))
  do.call(rbind, out)
}
