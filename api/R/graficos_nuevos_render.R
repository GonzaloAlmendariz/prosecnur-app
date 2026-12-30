# =============================================================================
# graficos_nuevos_render.R — de las cifras a la especificación de cada gráfico
# =============================================================================
#
# Dos dibujos cubren los ocho gráficos:
#   gn_tabla    filas y columnas con una cifra por celda: puestos, opciones que se eligen juntas y diferencias.
#   gn_barras   filas con barras de uno o varios tramos, en uno o varios paneles: el resto.
# La especificación lleva los textos y colores ya resueltos; lamina_nuevos_piezas.R solo ubica y dibuja.

#' Las fuentes del render (las closures de `reporte_ppt_plan()` o las del Word)
#' @keywords internal
.gn_fuentes <- function(resolver, filtrar, paleta = NULL) {
  if (!is.function(resolver) || !is.function(filtrar)) stop("El render no expone las bases del estudio.", call. = FALSE)
  list(resolver = resolver, filtrar = filtrar, paleta = paleta)
}

#' Gráfico terminado: el dibujo de respaldo con su especificación y su nota de base
#' @keywords internal
.gn_grafico <- function(espec) {
  espec$version <- 1L
  p <- .gn_ggplot(espec)
  attr(p, "pulso_espec") <- espec
  if (nzchar(espec$nota_base %||% "")) attr(p, "note_outside") <- espec$nota_base
  p
}

#' @keywords internal
.gn_leer_publicos <- function(el, f) {
  pub <- .gn_publicos(el$preguntas %||% el$pregunta, el$cruce, el$filtros %||% list(), el$excluir_opciones, f$resolver, f$filtrar)
  if (!length(pub)) stop("Ningún público tiene respuestas en la pregunta con los filtros de la lámina.", call. = FALSE)
  .gn_omitir_chicos(pub)
}

.gn_nota <- function(...) .lam_unir_base(...)

#' Cuántas opciones se muestran, al pie; con `nota_opciones = FALSE`, como aviso para el analista
#' @keywords internal
.gn_nota_opciones <- function(o, el) {
  if (!length(o$nota) || !nzchar(o$nota) || !identical(el$nota_opciones, FALSE)) return(o$nota)
  .pulso_aviso(o$nota); NULL
}
.gn_mayuscula <- function(x) if (nzchar(x)) paste0(toupper(substr(x, 1, 1)), substring(x, 2)) else x

# --- Puestos por público ---------------------------------------------------------------------------------------------

#' "1.er", "2.º", "3.er", "4.º"
#' @keywords internal
.gn_ordinal <- function(k) ifelse(is.na(k), "", paste0(k, ifelse(k %in% c(1L, 3L), ".er", ".º")))

#' @keywords internal
.gn_espec_puestos <- function(el, f) {
  r <- .gn_leer_publicos(el, f); pub <- r$publicos
  op <- .gn_opciones(pub); V <- .gn_porcentajes(pub, op$codigo)
  # El puesto se calcula entre todas las opciones y sobre el porcentaje que se lee: dos cifras iguales comparten puesto.
  P <- apply(V, 2, function(v) rank(-ifelse(is.finite(v), .gn_ent(v), -1), ties.method = "min"))
  P <- matrix(as.integer(P), nrow = nrow(V), dimnames = dimnames(V))
  P[!is.finite(V) | V <= 0] <- NA_integer_
  o <- .gn_orden(V, el$orden, el$maximo)
  V <- V[o$codigos, , drop = FALSE]; P <- P[o$codigos, , drop = FALSE]
  tonos <- c(.std_color("azul"), .std_color("azul_medio"), .std_color("azul_rango")); base <- .gn_color_celda()
  fondo <- matrix(base, nrow(V), ncol(V))
  if (el$color_puestos) for (k in 1:3) fondo[!is.na(P) & P == k] <- tonos[k]
  pct <- matrix(ifelse(is.finite(V), .gn_pct(V), ""), nrow(V))
  puesto <- matrix(.gn_ordinal(P), nrow(V))
  list(tipo = "gn_tabla", variante = "puestos",
       filas = data.frame(rotulo = op$etiqueta[match(o$codigos, op$codigo)], n = NA_real_, total = FALSE, stringsAsFactors = FALSE),
       columnas = .gn_columnas_publico(pub), texto = ifelse(puesto != "", puesto, pct),
       cola = if (el$porcentaje) ifelse(puesto != "", pct, "") else NULL,
       fondo = fondo, negrita = matrix(!is.na(P) & P <= 3L, nrow(V)), con_n = FALSE,
       leyenda = if (el$color_puestos && el$leyenda) list(tipo = "claves", rotulos = c("1.er puesto", "2.º puesto", "3.er puesto", "4.º puesto o posterior"),
                                             colores = c(tonos, base)),
       nota_base = .gn_nota(.gn_nota_base(pub), r$nota, .gn_nota_opciones(o, el)))
}

#' @keywords internal
.gn_columnas_publico <- function(pub) {
  nom <- vapply(pub, `[[`, "", "nombre")
  list(rotulo = nom, n = vapply(pub, function(p) as.numeric(p$n), 0), color = .sintesis_colores(nom))
}

# --- Opciones por público ----------------------------------------------------------------------------------------------

#' @keywords internal
.gn_espec_opciones_publico <- function(el, f) {
  r <- .gn_leer_publicos(el, f)
  .gn_barras_por_publico(r, el, .gn_grupos(el$grupos))
}

#' @keywords internal
.gn_barras_por_publico <- function(r, el, grupos, orden = el$orden, maximo = el$maximo, aparte = el$opcion_aparte) {
  pub <- .gn_agrupar(r$publicos, grupos)
  op <- .gn_opciones(pub); V <- .gn_porcentajes(pub, op$codigo)
  aparte <- intersect(aparte, op$codigo)
  if (identical(orden, "automatico")) orden <- if (is.na(.gn_sentido(op$etiqueta[!op$codigo %in% aparte]))) "promedio" else "declarado"
  o <- .gn_orden(V, orden, maximo, aparte)
  V <- V[o$codigos, , drop = FALSE]; nf <- nrow(V)
  col <- .gn_columnas_publico(pub)
  if (length(pub) == 1L) col$color <- .std_color("azul")
  gris <- .std_color("tenue")
  colores <- lapply(seq_along(pub), function(j) {
    x <- rep(col$color[j], nf)
    if (isTRUE(el$resaltar_mayor)) {
      v <- .gn_ent(V[, j]); v[rownames(V) %in% aparte] <- -1
      x <- ifelse(is.finite(v) & v == max(v, na.rm = TRUE), .std_color("azul"), gris)
    }
    x[rownames(V) %in% aparte] <- "#B7BECC"
    matrix(x, ncol = 1L)
  })
  list(tipo = "gn_barras", variante = "opciones_publico",
       filas = data.frame(rotulo = op$etiqueta[match(o$codigos, op$codigo)], n = NA_real_, seccion = 1L,
                          separada = seq_len(nf) == match(TRUE, rownames(V) %in% aparte, nomatch = 0L) & length(aparte) < nf,
                          stringsAsFactors = FALSE),
       secciones = NULL, paneles = col, tramos = lapply(seq_along(pub), function(j) V[, j, drop = FALSE]), colores = colores,
       cifra = "dentro", derecha = NULL, leyenda = NULL,
       nota_base = .gn_nota(.gn_nota_base(pub), r$nota, .gn_nota_opciones(o, el)))
}

# --- Opciones por tipo -----------------------------------------------------------------------------------------------

#' @keywords internal
.gn_espec_opciones_tipo <- function(el, f) {
  r <- .gn_leer_publicos(el, f); p <- r$publicos[[1]]
  grupos <- .gn_grupos(el$grupos)
  v <- .gn_prop(p$mat, p$valido, p$peso); niv <- p$niveles
  libres <- setdiff(niv$codigo, unlist(lapply(grupos, `[[`, "codigos")))
  todos <- c(grupos, if (length(libres)) list(list(rotulo = "", codigos = libres)))
  filas <- do.call(rbind, lapply(seq_along(todos), function(i) {
    cd <- niv$codigo[niv$codigo %in% todos[[i]]$codigos]
    if (!length(cd)) return(NULL)
    if (!identical(el$orden, "declarado")) cd <- cd[order(-v[cd], seq_along(cd))]
    data.frame(codigo = cd, seccion = i, stringsAsFactors = FALSE)
  }))
  usa <- unique(filas$seccion); filas$seccion <- match(filas$seccion, usa); todos <- todos[usa]
  detalle <- if (el$total_grupo) vapply(todos, function(g) if (!nzchar(g$rotulo)) "" else {
    m <- matrix(rowSums(p$mat[, intersect(g$codigos, colnames(p$mat)), drop = FALSE]) > 0, ncol = 1L)
    .gn_pct(unname(.gn_prop(m, p$valido, p$peso)))
  }, "") else rep("", length(todos))
  sin_grupos <- !length(grupos)
  list(tipo = "gn_barras", variante = "opciones_tipo",
       filas = data.frame(rotulo = niv$etiqueta[match(filas$codigo, niv$codigo)], n = NA_real_, seccion = filas$seccion, separada = FALSE,
                          stringsAsFactors = FALSE),
       secciones = if (!sin_grupos) data.frame(titulo = vapply(todos, `[[`, "", "rotulo"), detalle = detalle, stringsAsFactors = FALSE),
       paneles = NULL, tramos = list(matrix(v[filas$codigo], ncol = 1L)),
       colores = list(matrix(.std_color("azul"), nrow(filas), 1L)), cifra = "dentro", derecha = NULL, leyenda = NULL,
       nota_base = .gn_nota(.gn_nota_base(list(p)), r$nota, if (any(nzchar(detalle)) && !sin_grupos) "Bajo cada tipo, al menos una de sus opciones"))
}

# --- Combinación de respuestas ---------------------------------------------------------------------------------------

#' @keywords internal
.gn_espec_tipos_respuesta <- function(el, f) {
  r <- .gn_leer_publicos(el, f); grupos <- .gn_grupos(el$grupos)
  if (!length(grupos)) stop("Combinación de respuestas: falta reunir las opciones en tipos.", call. = FALSE)
  if (identical(el$lectura, "alguna")) {
    # Las opciones sin tipo no entran como filas: la lámina compara tipos.
    r$publicos <- lapply(r$publicos, function(p) {
      ok <- p$niveles$codigo %in% unlist(lapply(grupos, `[[`, "codigos"))
      p$niveles <- p$niveles[ok, , drop = FALSE]; p$mat <- p$mat[, ok, drop = FALSE]; p
    })
    e <- .gn_barras_por_publico(r, el, grupos, orden = "declarado", maximo = NULL, aparte = character(0))
    e$variante <- "tipos_respuesta"
    return(e)
  }
  pub <- r$publicos; G <- length(grupos); nombres <- vapply(grupos, `[[`, "", "rotulo")
  # La combinación de tipos de cada persona, como texto de unos y ceros: "10" solo el primero, "11" los dos.
  comb <- lapply(pub, function(p) {
    M <- vapply(grupos, function(g) rowSums(p$mat[, intersect(g$codigos, colnames(p$mat)), drop = FALSE]) > 0, logical(nrow(p$mat)))
    apply(matrix(M, nrow = nrow(p$mat)) + 0L, 1, paste, collapse = "")
  })
  cuantos <- function(k) lengths(regmatches(k, gregexpr("1", k)))
  solos <- vapply(seq_len(G), function(i) paste(as.integer(seq_len(G) == i), collapse = ""), "")
  hay <- unique(unlist(Map(function(k, p) k[p$valido], comb, pub)))
  dobles <- hay[cuantos(hay) > 1L]; dobles <- dobles[order(cuantos(dobles), -xtfrm(dobles))]
  abre <- el$combinaciones && length(dobles) <= 4L
  if (el$combinaciones && !abre) .pulso_aviso(.aviso_en_lamina(sprintf(
    "hay %d combinaciones de tipos y caben 4; van juntas en un tramo.", length(dobles))))
  clase <- function(k) ifelse(cuantos(k) == 0L, "resto", ifelse(cuantos(k) == 1L | abre, k, "varios"))
  niveles <- c(solos, if (abre) dobles else if (length(dobles)) "varios", if (any(cuantos(hay) == 0L)) "resto")
  V <- do.call(rbind, Map(function(k, p) {
    M <- vapply(niveles, function(n) clase(k) == n, logical(length(k)))
    unname(.gn_prop(matrix(M, nrow = length(k), dimnames = list(NULL, niveles)), p$valido, p$peso))
  }, comb, pub))
  minus <- function(x) .base_rotulo(x)
  rotulo <- vapply(niveles, function(n) {
    if (identical(n, "resto")) return(el$rotulo_resto %||% "Otras respuestas")
    if (identical(n, "varios")) return(el$rotulo_varios %||% "Más de un tipo")
    quien <- nombres[strsplit(n, "")[[1]] == "1"]
    if (length(quien) == 1L) paste("Solo", minus(quien)) else .gn_mayuscula(.base_lista(c(quien[1], vapply(quien[-1], minus, ""))))
  }, "", USE.NAMES = FALSE)
  col <- .gn_colores_tipos(G, sum(!niveles %in% c(solos, "resto")), "resto" %in% niveles)
  nom <- vapply(pub, `[[`, "", "nombre")
  list(tipo = "gn_barras", variante = "tipos_respuesta",
       filas = data.frame(rotulo = nom, n = vapply(pub, function(p) as.numeric(p$n), 0), seccion = 1L, separada = FALSE, stringsAsFactors = FALSE),
       secciones = NULL, paneles = NULL, tramos = list(V), colores = list(matrix(col, nrow(V), length(col), byrow = TRUE)), cifra = "dentro",
       derecha = NULL, leyenda = list(tipo = "claves", rotulos = rotulo, colores = col), nota_base = .gn_nota(.gn_nota_base(pub), r$nota))
}

#' Colores de los tramos: azules para un solo tipo, arena para más de uno y gris para el resto
#' @keywords internal
.gn_colores_tipos <- function(solos, varios, resto) {
  azules <- c("#081F5C", "#4F7FAF", "#9DC3E6", "#2A9D8F", "#8E9DBD", "#7B5BA6")
  c(if (solos <= 6L) azules[seq_len(solos)] else grDevices::colorRampPalette(azules)(solos),
    if (varios) grDevices::colorRampPalette(c("#E3B5A4", "#F2DDD5"))(varios), if (resto) "#C9CED8")
}

# --- Regla de diferencias del estudio --------------------------------------------------------------------------------

#' El elemento con los puntos y los casos de la regla de diferencias del estudio donde el analista no escribió otros
#'
#' La regla es la que gobierna las demás láminas (`.sig_contexto_render`). Si el estudio marca por prueba estadística sin
#' un mínimo de puntos, se usa el de fábrica: aquí el color mide distancia y necesita un paso.
#' @keywords internal
.gn_con_regla <- function(el, f, base) {
  if (!is.null(el$umbral) && !is.null(el$minimo_casos)) return(el)
  datos <- tryCatch(f$filtrar(list(), source = base), error = function(e) NULL)
  regla <- .sig_contexto_render(datos, base)$regla; fabrica <- .sig_regla_fabrica()
  puntos <- as.integer(regla$umbral_puntos %||% 0L)
  el$umbral <- el$umbral %||% (if (puntos > 0L) puntos else as.integer(fabrica$umbral_puntos))
  el$minimo_casos <- el$minimo_casos %||% as.integer(regla$base_minima %||% fabrica$base_minima)
  el
}

# --- Opciones que se eligen juntas -----------------------------------------------------------------------------------

#' @keywords internal
.gn_espec_opciones_juntas <- function(el, f) {
  r <- .gn_leer_publicos(el, f); p <- r$publicos[[1]]; el <- .gn_con_regla(el, f, p$base)
  if (!identical(p$tipo, "sm")) stop("Opciones que se eligen juntas: la pregunta tiene que ser de respuesta múltiple.", call. = FALSE)
  total <- .gn_prop(p$mat, p$valido, p$peso)
  o <- .gn_orden(matrix(total, ncol = 1L, dimnames = list(names(total), NULL)), "promedio", el$maximo)
  cd <- o$codigos[total[o$codigos] > 0]; k <- length(cd)
  if (k < 2L) stop("Opciones que se eligen juntas: hacen falta dos opciones con respuestas.", call. = FALSE)
  n <- vapply(cd, function(a) sum(p$mat[, a] & p$valido), 0)
  V <- t(vapply(cd, function(a) .gn_prop(p$mat[, cd, drop = FALSE], p$valido & p$mat[, a], p$peso), numeric(k)))
  diag(V) <- NA_real_
  pocos <- n < max(.COMPARACION_PISO_CASOS, if (el$ocultar_pocos) el$minimo_casos else 0)
  V[pocos, ] <- NA_real_
  D <- .gn_puntos(V, matrix(total[cd], k, k, byrow = TRUE))
  D <- matrix(D, k)
  # El color de una diferencia pide el mínimo de casos del estudio, tanto en la fila como en "Diferencias con el total".
  D[n < el$minimo_casos, ] <- NA_real_; claros <- cd[!pocos & n < el$minimo_casos]
  base <- .gn_color_celda(); arriba <- .GN_DIVERGENTE[6]; abajo <- .GN_DIVERGENTE[1]
  leyenda <- NULL
  if (identical(el$color, "diferencia")) {
    fondo <- matrix(base, k, k); fondo[which(D >= el$umbral)] <- arriba; fondo[which(D <= -el$umbral)] <- abajo
    leyenda <- list(tipo = "claves", rotulos = c(sprintf("%d puntos o más sobre el total", el$umbral), sprintf("Menos de %d puntos", el$umbral),
                                                 sprintf("%d puntos o más bajo el total", el$umbral)), colores = c(arriba, base, abajo))
    # La leyenda nombra solo los tonos que la tabla usa.
    usa <- c(any(D >= el$umbral, na.rm = TRUE), TRUE, any(D <= -el$umbral, na.rm = TRUE))
    leyenda$rotulos <- leyenda$rotulos[usa]; leyenda$colores <- leyenda$colores[usa]
  } else if (identical(el$color, "porcentaje")) {
    tramos <- unlist(.std_paleta("calor")$tramos); fondo <- matrix(base, k, k)
    i <- pmin(5L, floor(.gn_ent(V) / 20) + 1L); fondo[is.finite(i)] <- tramos[i[is.finite(i)]]
    leyenda <- list(tipo = "escala", titulo = el$titulo_leyenda %||% "Porcentaje", colores = tramos, cortes = paste0(seq(0, 100, 20), "%"))
  } else fondo <- matrix(base, k, k)
  fondo[!is.finite(V)] <- NA_character_
  eti <- p$niveles$etiqueta[match(cd, p$niveles$codigo)]
  list(tipo = "gn_tabla", variante = "opciones_juntas",
       filas = data.frame(rotulo = c(el$rotulo_total %||% "Total", eti), n = c(p$n, n), total = c(TRUE, rep(FALSE, k)), stringsAsFactors = FALSE),
       columnas = list(rotulo = eti, n = rep(NA_real_, k), color = rep(NA_character_, k)),
       texto = rbind(.gn_pct(total[cd]), matrix(.gn_pct(V), k)), cola = NULL, fondo = rbind(rep("#FFFFFF", k), fondo),
       negrita = rbind(rep(TRUE, k), matrix(identical(el$color, "diferencia") & is.finite(D) & abs(D) >= el$umbral, k)), con_n = TRUE,
       enc_filas = el$encabezado_filas %||% "Opción marcada", enc_n = el$encabezado_casos %||% "N", leyenda = if (el$leyenda) leyenda,
       nota_base = .gn_nota(.gn_nota_base(list(p)), .gn_nota_opciones(o, el), .gn_nota_pocos(eti[pocos], el), if (identical(el$color, "diferencia")) .gn_nota_sin_color(claros, el)))
}

#' @keywords internal
.gn_nota_sin_color <- function(filas, el) if (length(filas)) sprintf("Sin color las filas con menos de %d casos", as.integer(el$minimo_casos))

#' @keywords internal
.gn_nota_pocos <- function(nombres, el) {
  if (!length(nombres)) return(NULL)
  piso <- max(.COMPARACION_PISO_CASOS, if (el$ocultar_pocos) el$minimo_casos else 0)
  sprintf("Sin cifras las filas con menos de %d casos", as.integer(piso))
}

# --- Opciones y su detalle ---------------------------------------------------------------------------------------------

#' La pregunta de detalle de cada opción, por su condición de apertura o por el final de su nombre
#' @return Vector con nombre: código de la opción -> variable.
#' @keywords internal
.gn_emparejar_frecuencias <- function(ctx, codigos, declaradas = character(0)) {
  sv <- ctx$survey
  tipo <- trimws(as.character(sv$type)); nom <- as.character(sv$name)
  cand <- which(!is.na(nom) & grepl("^select_one(\\s|$)", tipo) & nom != ctx$var)
  if (length(declaradas)) cand <- cand[nom[cand] %in% vapply(declaradas, function(d) .graficos_ref_parts(d)$name, "")]
  rel <- if ("relevant" %in% names(sv)) as.character(sv$relevant) else rep(NA_character_, nrow(sv))
  escapa <- function(x) gsub("([][{}()+*^$|\\\\?.])", "\\\\\\1", x)
  madres <- unique(c(ctx$var, ctx$var_requested))
  abre <- lapply(cand, function(i) {
    r <- rel[i]; if (is.na(r)) return(character(0))
    m <- gregexpr(sprintf("selected\\(\\s*\\$\\{(?:%s)\\}\\s*,\\s*['\"]([^'\"]+)['\"]\\s*\\)", paste(escapa(madres), collapse = "|")), r, perl = TRUE)
    unique(sub("^.*['\"]([^'\"]+)['\"]\\s*\\)$", "\\1", regmatches(r, m)[[1]]))
  })
  out <- character(0)
  for (cd in codigos) {
    por_condicion <- cand[vapply(abre, function(a) identical(a, cd), TRUE)]
    por_nombre <- cand[nom[cand] %in% as.vector(outer(madres, c("_", "."), paste0) |> paste0(cd))]
    i <- if (length(por_condicion) == 1L) por_condicion else {
      comun <- intersect(por_condicion, por_nombre)
      if (length(comun)) comun[1] else if (length(por_condicion)) por_condicion[1] else if (length(por_nombre)) por_nombre[1] else NA
    }
    if (!is.na(i)) out[cd] <- nom[i]
  }
  out
}

#' @keywords internal
.gn_espec_opcion_frecuencia <- function(el, f) {
  ctx <- f$resolver(el$pregunta, arg_name = "var"); datos <- f$filtrar(el$filtros %||% list(), source = ctx$source)
  r <- .gn_leer_publicos(el, f); p <- r$publicos[[1]]
  total <- .gn_prop(p$mat, p$valido, p$peso)
  pares <- .gn_emparejar_frecuencias(ctx, names(total), el$frecuencias)
  if (!length(pares)) stop("Opciones y su detalle: ninguna opción tiene una pregunta de detalle.", call. = FALSE)
  sin <- setdiff(names(total)[total > 0], names(pares))
  if (length(sin)) .pulso_aviso(.aviso_en_lamina(sprintf("sin pregunta de detalle, no se muestran: %s.",
                                                         paste(p$niveles$etiqueta[match(sin, p$niveles$codigo)], collapse = ", "))))
  lec <- lapply(pares, function(v) .gn_leer(datos, f$resolver(v, source = ctx$source, arg_name = "frecuencias"), NULL))
  niv <- lec[[1]]$niveles
  for (i in seq_along(lec)) if (!setequal(lec[[i]]$niveles$codigo[lec[[i]]$niveles$en_lista], niv$codigo[niv$en_lista])) {
    stop(sprintf("Opciones y su detalle: %s no tiene las mismas respuestas que %s.", pares[i], pares[1]), call. = FALSE)
  }
  grupos <- .gn_grupos(el$grupos)
  tramos <- c(grupos, lapply(which(!niv$codigo %in% unlist(lapply(grupos, `[[`, "codigos"))), function(i)
    list(rotulo = niv$etiqueta[i], codigos = niv$codigo[i])))
  tramos <- tramos[order(vapply(tramos, function(t) min(match(t$codigos, niv$codigo), na.rm = TRUE), 0))]
  o <- .gn_orden(matrix(total[names(pares)], ncol = 1L, dimnames = list(names(pares), NULL)),
                 if (identical(el$orden, "declarado")) "declarado" else "promedio", el$maximo)
  cd <- o$codigos
  parte <- function(a, codigos) {
    m <- rowSums(lec[[a]]$mat[, intersect(codigos, colnames(lec[[a]]$mat)), drop = FALSE]) > 0 & p$mat[, a]
    unname(.gn_prop(matrix(m, ncol = 1L), p$valido, p$peso))
  }
  V <- t(vapply(cd, function(a) vapply(tramos, function(t) parte(a, t$codigos), 0), numeric(length(tramos))))
  V <- matrix(V, nrow = length(cd))
  falta <- pmax(0, total[cd] - rowSums(V)); rot <- vapply(tramos, `[[`, "", "rotulo")
  sv <- ctx$survey; fila <- match(f$resolver(pares[[1]], source = ctx$source, arg_name = "frecuencias")$var, as.character(sv$name))
  escala <- .gn_colores_detalle(niv$etiqueta, .escala_list_name_de_fila(sv, fila), f$paleta)
  col <- if (is.null(escala)) grDevices::colorRampPalette(c("#081F5C", "#4F7FAF", "#C6DBEF"))(length(tramos))
         else escala[vapply(tramos, function(t) min(match(t$codigos, niv$codigo), na.rm = TRUE), 0)]
  if (any(falta >= 0.005)) { V <- cbind(V, falta); rot <- c(rot, "Sin respuesta en el detalle"); col <- c(col, "#B7BECC") }
  suma <- intersect(el$suma, niv$codigo)
  # La suma es la de las cifras que se leen en los tramos (graficos_corte_rotulado.R).
  por_tramo <- Filter(length, lapply(tramos, function(t) intersect(t$codigos, suma)))
  sumado <- function(a) .pct_del_corte(vapply(por_tramo, function(k) parte(a, k), 0), 1, 0) / 100
  derecha <- list(list(titulo = if (el$encabezados) el$titulo_total %||% "Total" else "", textos = .gn_pct(total[cd]), negrita = TRUE, suave = FALSE))
  if (length(suma)) derecha[[2]] <- list(
    titulo = if (el$encabezados) el$titulo_suma %||% .gn_mayuscula(.base_lista(.gn_minusculas(.gn_nombres_suma(suma, tramos, niv)))) else "",
    textos = .gn_pct(vapply(cd, function(a) sumado(a), 0)), negrita = FALSE, suave = TRUE)
  list(tipo = "gn_barras", variante = "opcion_frecuencia",
       filas = data.frame(rotulo = p$niveles$etiqueta[match(cd, p$niveles$codigo)], n = NA_real_, seccion = 1L, separada = FALSE, stringsAsFactors = FALSE),
       secciones = NULL, paneles = NULL, tramos = list(V), colores = list(matrix(col, nrow(V), length(col), byrow = TRUE)), cifra = "dentro",
       derecha = derecha, leyenda = list(tipo = "claves", rotulos = rot, colores = col), nota_base = .gn_nota(.gn_nota_base(list(p)), r$nota, .gn_nota_opciones(o, el)))
}

#' Los tramos que cubre la suma, por el nombre de su grupo si entra completo
#' @keywords internal
.gn_nombres_suma <- function(suma, tramos, niv) {
  out <- character(0); resto <- suma
  for (t in tramos) if (all(t$codigos %in% suma)) { out <- c(out, t$rotulo); resto <- setdiff(resto, t$codigos) }
  c(out, niv$etiqueta[niv$codigo %in% resto])
}
#' @keywords internal
.gn_minusculas <- function(x) vapply(x, .base_rotulo_minuscula, "", USE.NAMES = FALSE)

# --- Diferencias con el total ----------------------------------------------------------------------------------------

.GN_DIVERGENTE <- c("#E98A5B", "#F4B183", "#FBE3D6", "#DCE6F3", "#A9BFDD", "#4F7FAF")

#' Color de una diferencia en puntos: seis pasos, naranja por debajo y azul por encima; el cero, neutro
#'
#' Los pasos cambian en `umbral` y en su doble.
#' @keywords internal
.gn_color_diferencia <- function(d, umbral = 10L) {
  i <- ifelse(d == 0, 0L, ifelse(d < 0, 3L, 4L) + sign(d) * (as.integer(abs(d) >= umbral) + as.integer(abs(d) >= 2 * umbral)))
  out <- rep(NA_character_, length(d)); ok <- is.finite(d)
  out[ok] <- ifelse(i[ok] == 0L, .gn_color_celda(), .GN_DIVERGENTE[pmax(1L, i[ok])])
  out
}

#' @keywords internal
.gn_espec_diferencias_total <- function(el, f) {
  todo <- .gn_publicos(el$pregunta, NULL, el$filtros %||% list(), el$excluir_opciones, f$resolver, f$filtrar)
  if (!length(todo)) stop("La pregunta no tiene respuestas con los filtros de la lámina.", call. = FALSE)
  p <- todo[[1]]; el <- .gn_con_regla(el, f, p$base)
  r <- .gn_leer_publicos(el, f); pub <- r$publicos
  if (length(pub) < 2L) stop("Diferencias con el total: la pregunta de los grupos no divide a la base en dos o más grupos.", call. = FALSE)
  op <- p$niveles; total <- .gn_porcentajes(list(p), op$codigo)
  o <- .gn_orden(total, if (identical(p$tipo, "so")) "declarado" else "promedio", el$maximo); cd <- o$codigos
  V <- t(.gn_porcentajes(pub, cd)); tot <- total[cd, 1]
  n <- vapply(pub, function(x) as.numeric(x$n), 0); pocos <- el$ocultar_pocos & n < el$minimo_casos
  V[pocos, ] <- NA_real_
  D <- .gn_puntos(V, matrix(tot, nrow(V), ncol(V), byrow = TRUE))
  fondo <- matrix(.gn_color_diferencia(as.vector(D), el$umbral), nrow(V))
  claros <- which(!pocos & n < el$minimo_casos); fondo[claros, ] <- .gn_color_celda()
  texto <- if (identical(el$valor, "porcentaje")) .gn_pct(V) else .gn_signo(D)
  azul <- .std_color("azul")
  cx <- f$resolver(el$cruce, source = p$base, arg_name = "cruce")
  list(tipo = "gn_tabla", variante = "diferencias_total",
       filas = data.frame(rotulo = c(el$rotulo_total %||% "Total", vapply(pub, `[[`, "", "nombre")), n = c(p$n, n), total = c(TRUE, rep(FALSE, length(pub))),
                          stringsAsFactors = FALSE),
       columnas = list(rotulo = op$etiqueta[match(cd, op$codigo)], n = rep(NA_real_, length(cd)), color = rep(NA_character_, length(cd))),
       texto = rbind(.gn_pct(tot), matrix(texto, nrow(V))), cola = NULL, fondo = rbind(rep(azul, length(cd)), fondo),
       negrita = rbind(rep(TRUE, length(cd)), matrix(FALSE, nrow(V), ncol(V))), con_n = TRUE, total_lleno = TRUE,
       enc_filas = el$encabezado_filas %||% .rotulo_sin_codigo(.explorar_label_var(cx$var, cx$instrumento), cx$var, "Escríbelo en \"Encabezado de los grupos\"") %||% "", enc_n = el$encabezado_casos %||% "N",
       leyenda = if (el$leyenda) list(tipo = "escala", titulo = el$titulo_leyenda %||% "Diferencia con el total, en puntos",
                                      colores = .GN_DIVERGENTE, cortes = c("", sprintf("%+d", c(-2L, -1L) * el$umbral), "0", sprintf("%+d", c(1L, 2L) * el$umbral), "")),
       nota_base = .gn_nota(.gn_nota_base(list(p)), r$nota, .gn_nota_opciones(o, el), .gn_nota_pocos(if (any(pocos)) "x", el), .gn_nota_sin_color(claros, el)))
}

# --- Casos por público -----------------------------------------------------------------------------------------------

#' @keywords internal
.gn_espec_casos_publico <- function(el, f, bases_todas) {
  bases <- if (length(el$bases)) intersect(el$bases, bases_todas) else bases_todas
  falta <- setdiff(el$bases, bases_todas)
  if (length(falta)) .pulso_aviso(sprintf("Casos por público: no están en el informe las bases %s.", .base_lista(falta)))
  filas <- do.call(rbind, lapply(bases, function(b) {
    datos <- f$filtrar(el$filtros %||% list(), source = b); nb <- if (.gn_base_sin_nombre(b)) "" else .radar_mb_capitalizar(b)
    for (cr in el$cruce) {
      pt <- .graficos_ref_parts(cr)
      if (nzchar(pt$source) && !identical(pt$source, b)) next
      cx <- tryCatch(f$resolver(pt$name, source = b, arg_name = "cruce"), error = function(e) NULL)
      if (is.null(cx) || !cx$var %in% names(cx$data)) next
      lec <- .gn_leer(datos, cx, NULL); n <- colSums(lec$mat); sin <- nrow(datos) - sum(lec$valido)
      out <- data.frame(base = b, nombre_base = nb, codigo = lec$niveles$codigo, rotulo = lec$niveles$etiqueta, n = as.numeric(n), stringsAsFactors = FALSE)
      if (sin > 0) out <- rbind(out, data.frame(base = b, nombre_base = nb, codigo = NA_character_, rotulo = "Sin respuesta", n = sin, stringsAsFactors = FALSE))
      return(out[out$n > 0, , drop = FALSE])
    }
    data.frame(base = b, nombre_base = nb, codigo = NA_character_, rotulo = NA_character_, n = as.numeric(nrow(datos)), stringsAsFactors = FALSE)
  }))
  if (is.null(filas) || !sum(filas$n)) stop("Casos por público: no hay respuestas con los filtros de la lámina.", call. = FALSE)
  N <- sum(filas$n); grupos <- .gn_grupos(el$grupos)
  texto <- function(n) sprintf("%s (%s %%)", .dumbbell_fmt_casos(n), format(.pulso_round_half_up(100 * n / N, 1), nsmall = 1, trim = TRUE))
  # Con una base, los grupos reúnen categorías del cruce; con varias, bases.
  clave <- if (length(bases) == 1L && !all(is.na(filas$codigo))) filas$codigo else filas$base
  g <- vapply(clave, function(k) { i <- which(vapply(grupos, function(x) k %in% x$codigos, TRUE)); if (length(i)) i[1] else NA_integer_ }, 0L)
  sec <- ifelse(is.na(g), if (length(bases) == 1L) paste0("f", seq_along(g)) else paste0("b", filas$base), paste0("g", g))
  titulo <- ifelse(is.na(g), if (length(bases) == 1L) ifelse(is.na(filas$rotulo), filas$nombre_base, filas$rotulo) else filas$nombre_base,
                   vapply(g, function(i) if (is.na(i)) "" else grupos[[i]]$rotulo, ""))
  dentro <- ifelse(is.na(filas$rotulo), filas$nombre_base, ifelse(is.na(g) | length(bases) == 1L, filas$rotulo, paste(filas$nombre_base, filas$rotulo, sep = ", ")))
  orden_sec <- unique(sec)
  if (identical(el$orden, "mayor")) {
    orden_sec <- orden_sec[order(-tapply(filas$n, factor(sec, orden_sec), sum))]
    i <- order(match(sec, orden_sec), -filas$n)
  } else i <- order(match(sec, orden_sec), seq_along(sec))
  filas <- filas[i, ]; sec <- sec[i]; titulo <- titulo[i]; dentro <- dentro[i]
  s <- match(sec, orden_sec); sola <- tabulate(s, length(orden_sec))[s] == 1L
  con_secciones <- any(!sola)
  subt <- vapply(seq_along(orden_sec), function(k) sum(filas$n[s == k]), 0)
  list(tipo = "gn_barras", variante = "casos_publico",
       filas = data.frame(rotulo = if (con_secciones) ifelse(sola, "", dentro) else titulo, n = NA_real_, seccion = if (con_secciones) s else 1L,
                          separada = FALSE, stringsAsFactors = FALSE),
       secciones = if (con_secciones) data.frame(titulo = titulo[match(seq_along(orden_sec), s)],
                                                 detalle = ifelse(tabulate(s, length(orden_sec)) > 1L, texto(subt), ""), stringsAsFactors = FALSE),
       paneles = NULL, tramos = list(matrix(filas$n / N, ncol = 1L)), colores = list(matrix(.std_color("azul"), nrow(filas), 1L)), cifra = "ninguna",
       derecha = list(list(titulo = "", textos = texto(filas$n), negrita = TRUE, suave = FALSE, alinear = "left")), leyenda = NULL,
       nota_base = sprintf("Base: %s", .dumbbell_fmt_casos(N)))
}

# --- Despacho --------------------------------------------------------------------------------------------------------

#' La especificación de un elemento, con las fuentes del render o de la vista previa
#' @keywords internal
.gn_espec <- function(el, resolver, filtrar, bases = character(0), paleta = NULL) {
  f <- .gn_fuentes(resolver, filtrar, paleta)
  switch(el$.element_type, puestos = .gn_espec_puestos(el, f), opciones_publico = .gn_espec_opciones_publico(el, f),
         opciones_tipo = .gn_espec_opciones_tipo(el, f), tipos_respuesta = .gn_espec_tipos_respuesta(el, f),
         opciones_juntas = .gn_espec_opciones_juntas(el, f), opcion_frecuencia = .gn_espec_opcion_frecuencia(el, f),
         diferencias_total = .gn_espec_diferencias_total(el, f), casos_publico = .gn_espec_casos_publico(el, f, bases))
}

#' Renderer común; los nombres por tipo los busca `.render_element_impl`
#' @keywords internal
.render_gn <- function(el, preset_args = list()) {
  .gn_grafico(.gn_espec(el, dynGet(".resolve_ref", ifnotfound = NULL), dynGet(".filter_data", ifnotfound = NULL),
                        names(dynGet("data_sources", ifnotfound = NULL)), dynGet(".paleta_auto", ifnotfound = NULL)))
}
.render_puestos <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_opciones_publico <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_opciones_tipo <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_tipos_respuesta <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_opciones_juntas <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_opcion_frecuencia <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_diferencias_total <- function(el, preset_args = list()) .render_gn(el, preset_args)
.render_casos_publico <- function(el, preset_args = list()) .render_gn(el, preset_args)
