# =============================================================================
# lamina_resumen_ranura.R — los gráficos de resumen en cualquier ranura (ADR 0139, ítem 9 del checklist del catálogo)
# =============================================================================
#
# Gonzalo, 2026-11-08: «Todos estos gráficos no deberían ser sólo del resumen ejecutivo… sino gráficos abiertos a todo
# tipo de láminas de gráficos». El panorama, las fortalezas, la cobertura, el contraste de públicos y las aperturas por
# grupo (`p_dumbbell` estilo resumen) y la escala con Sin información aparte (`p_barras_divergentes` estilo resumen)
# tenían lámina nativa sólo a página entera (lamina_contraste.R, lamina_fortalezas.R, lamina_cobertura.R,
# lamina_divergentes_resumen.R). En la lámina de dos y de cuatro gráficos ninguna ranura cabía en piezas nativas y la
# lámina entera caía a la plantilla anterior: rótulos montados, cifras encimadas y, con el panorama, un error que tumbaba
# el informe (`.espec_n_base` no sabe contar un gráfico de varios públicos).
#
# Aquí cada tipo tiene su geometría dentro del rectángulo de una ranura (`.lam_rr_geo`) y su dibujo (`.lam_rr_dibujar`),
# con el estándar de la casa: la columna de rótulos crece con su tinta hasta su tope y, si no basta, la letra baja de a
# medio punto hasta el piso de 10.5 pt y el rótulo se recorta con «…» (con aviso); la barra lleva el grosor de la tabla
# del estándar sin pasar del 60–74 % de su fila. `.lam_panel_geo` y `.lam_panel_mixto` (lamina_mixtas.R) los llaman.
# Nada cambia en los números: cada público conserva su base y su denominador (los de la espec que armó el graficador).
# Lo que la lámina de página entera escribe al pie (base por grupo, sentido de la diferencia, regla) va al pie de la
# lámina compuesta (`.lam_rr_pie`).

#' ¿Es un gráfico de resumen que sabe ir en una ranura? Devuelve su clase o `NA`
#' @keywords internal
.lam_rr_tipo <- function(espec) {
  if (!is.list(espec)) return(NA_character_)
  t <- as.character(espec$tipo %||% "")[1]
  if (t %in% c("panorama", "contraste", "fortalezas", "cobertura")) return(t)
  if (identical(t, "divergentes") && identical(espec$estilo, "resumen")) return("divergentes_resumen")
  NA_character_
}

#' Alto de una línea de `size` pt, en pulgadas
#' @keywords internal
.lam_rr_lh <- function(size) size * 1.2 / 72

#' Un rótulo cortado al medio: el comienzo, «…» y el final, para que el predicado no se pierda
#'
#' Ronda 2, ítem 2: recortar por el final dejaba «Los procesos de selección y contratación de los(as)…» en dos filas que
#' se leían iguales (una terminaba en «justos», la otra en «transparentes»). Aquí se conservan las últimas palabras (al
#' menos `e_min`, de preferencia tres) y se agregan las del comienzo que quepan en `lineas` líneas.
#' @return `list(lineas, texto, recortado)`, como `.lam_rotulo_recortar`.
#' @keywords internal
.lam_rr_recortar_medio <- function(s, w, size, lineas = 3L, e_min = 1L) {
  s <- trimws(as.character(s %||% "")[1]); if (is.na(s)) s <- ""
  util <- max(0.3, (w - 0.2 - 0.02) * 0.95)
  envolver <- function(t) .lam_tyc_envolver(t, util, size, FALSE)
  if (length(envolver(s)) <= lineas) return(list(lineas = envolver(s), texto = s, recortado = FALSE))
  util <- util * 0.9   # con holgura, como `.lam_rotulo_recortar`: el visor parte antes
  pal <- strsplit(s, "\\s+")[[1]]; n <- length(pal)
  cabe <- function(t) length(envolver(t)) <= lineas
  mejor <- NULL
  for (e in seq(min(max(1L, e_min), n - 1L), max(1L, n - 1L))) {
    fin <- paste(pal[(n - e + 1L):n], collapse = " ")
    if (!cabe(paste("…", fin))) break
    a <- 0L
    while (a + 1L < n - e && cabe(paste(paste(pal[seq_len(a + 1L)], collapse = " "), "…", fin))) a <- a + 1L
    t <- if (a > 0L) paste(paste(pal[seq_len(a)], collapse = " "), "…", fin) else paste("…", fin)
    puntaje <- a + 2 * min(e, 3L) + e / 100   # de preferencia tres palabras del final; luego, las más palabras
    if (is.null(mejor) || puntaje > mejor$puntaje) mejor <- list(texto = t, puntaje = puntaje)
  }
  if (is.null(mejor)) return(.lam_rotulo_recortar(s, w, size, lineas))
  list(lineas = envolver(mejor$texto), texto = mejor$texto, recortado = TRUE)
}

#' Rótulos cortados al medio sin que dos queden iguales (si coinciden, se conserva una palabra más del final)
#' @keywords internal
.lam_rr_recortar_lote <- function(textos, w, size, lineas) {
  e_min <- rep(1L, length(textos))
  rr <- lapply(textos, function(t) .lam_rr_recortar_medio(t, w, size, lineas))
  for (vuelta in 1:6) {
    tx <- vapply(rr, `[[`, "", "texto")
    dup <- which(duplicated(tx) | duplicated(tx, fromLast = TRUE))
    dup <- dup[!duplicated(textos[dup])]   # dos preguntas con el mismo enunciado se leen iguales y está bien
    if (!length(dup)) break
    for (i in dup) { e_min[i] <- e_min[i] + 1L; rr[[i]] <- .lam_rr_recortar_medio(textos[i], w, size, lineas, e_min = e_min[i]) }
  }
  rr
}

#' Rótulos de fila de una ranura: letra, ancho, paso común, alto de cada fila y cuántas filas van
#'
#' S4 y S5 (Arte, 2026-11-09): los rótulos van enteros (hasta cuatro líneas, nunca «…») en una columna a la medida de sus
#' rótulos (`.lam_rotulos_columna`, lamina_rotulos_columna.R); si no caben, menos filas —las primeras, que son las que
#' eligió la regla en su orden—, hasta `n_min`, y la lámina lo dice al pie.
#' @param pasos Pasos por fila (1 en pares; k + 0.7 con k grupos). @param u_min,u_max Paso común admitido.
#' @param n_min Filas que deben quedar como mínimo.
#' @return Lista con `size`, `wq` (ancho de la columna), `u`, `alturas`, `textos`, `lineas`, `recortados = 0`, `largos`,
#'   `k` (filas que van), o `NULL` si las filas no caben.
#' @keywords internal
.lam_rr_filas <- function(textos, w_min, w_max, disponible, pasos, u_min, u_max, desde = 11, max_lin = .LAM_ROTULO_MAX_LIN,
                          n_min = max(2L, ceiling(length(textos) / 2))) {
  if (!length(textos) || w_max < w_min - 1e-9 || disponible <= 0) return(NULL)
  alto <- function(nl, size) {
    k <- length(nl); ps <- pasos[seq_len(k)]
    necesita <- nl * .lam_rr_lh(size) + 0.05
    a <- function(u) sum(pmax(ps * u, necesita))
    if (a(u_min) > disponible + 1e-9) return(NULL)
    lo <- u_min; hi <- u_max
    if (a(hi) <= disponible) lo <- hi else for (it in 1:40) { mid <- (lo + hi) / 2; if (a(mid) <= disponible) lo <- mid else hi <- mid }
    list(u = lo, alturas = pmax(ps * lo, necesita))
  }
  f <- .lam_rotulos_columna(textos, NULL, w_min = w_min, w_max = w_max, desde = desde, alto = alto, n_min = min(length(textos), n_min),
                            max_lin = max_lin)
  if (!is.null(f)) f$filas <- NULL   # van las `k` primeras: quien llama sabe cuáles son (lamina_resumen_ranura_prioridad.R)
  f
}

#' Geometría de un gráfico de resumen dentro de una ranura
#'
#' @param x,y,w,h Rectángulo libre de la ranura (bajo su enunciado, si lo lleva).
#' @return Lista con `tipo = "resumen"`, `clase`, `cabe` y lo que su dibujo necesita.
#' @keywords internal
.lam_rr_geo <- function(espec, x, y, w, h) {
  clase <- .lam_rr_tipo(espec)
  g <- switch(clase,
    contraste = .lam_rr_contraste_geo(espec, x, y, w, h),
    panorama = .lam_rr_panorama_geo(espec, x, y, w, h),
    fortalezas = .lam_rr_fortalezas_geo(espec, x, y, w, h),
    cobertura = .lam_rr_cobertura_geo(espec, x, y, w, h),
    divergentes_resumen = .lam_rr_divergentes_geo(espec, x, y, w, h),
    list(cabe = FALSE))
  c(list(tipo = "resumen", clase = clase, x = x, y = y, w = w, h = h), g)
}

#' Dibuja un gráfico de resumen en su ranura
#' @return El `y` donde terminó lo dibujado.
#' @keywords internal
.lam_rr_dibujar <- function(lz, espec, geo) {
  y <- switch(geo$clase,
    contraste = .lam_rr_contraste(lz, espec, geo),
    panorama = .lam_rr_panorama(lz, espec, geo),
    fortalezas = .lam_rr_fortalezas(lz, espec, geo),
    cobertura = .lam_rr_cobertura(lz, espec, geo),
    divergentes_resumen = .lam_rr_divergentes(lz, espec, geo))
  if (isTRUE(geo$recortados > 0L)) .lam_rotulos_aviso(geo$recortados, geo$lineas %||% 3L)
  if (length(geo$largos)) .lam_rotulos_largos_aviso(geo$largos)   # S4 (lamina_rotulos_columna.R)
  if (isTRUE(geo$k < geo$n_total)) .lam_rr_menos_filas(espec, geo)
  invisible(y %||% (geo$y + geo$h))
}

.LAM_RR_PIE <- new.env(parent = emptyenv())

#' Una ranura que muestra menos filas de las que eligió su regla: lo dice al pie de la lámina y avisa
#' @keywords internal
.lam_rr_menos_filas <- function(espec, geo) {
  etq <- .lam_rr_etiqueta(espec, NA_integer_)
  quien <- if (grepl("^Gráfico", etq)) "una ranura" else paste("la ranura de", etq)
  que <- if (identical(geo$clase, "fortalezas")) sprintf("las %d más altas y las %d más bajas", geo$k, geo$k)
         else if (isTRUE(geo$por_prioridad)) sprintf("las %d de mayor diferencia", geo$k) else sprintf("las %d primeras", geo$k)
  nota <- sprintf("Por espacio, %s muestra %s de %d", quien, que, geo$n_total)
  # Con regla, la nota de la regla se reemplaza por una sola frase (P7): no «Se muestran las 30…» y luego «muestra 9 de 30».
  if (.lam_rr_reemplazo_regla(espec, geo)) { .pulso_aviso(paste0(nota, "; para verlas todas, usa una lámina de un gráfico o nombres cortos.")); return(invisible()) }
  .LAM_RR_PIE$notas <- unique(c(.LAM_RR_PIE$notas, nota))
  .pulso_aviso(paste0(nota, "; para verlas todas, usa una lámina de un gráfico o nombres cortos."))
}

#' El pie de la lámina compuesta con las notas de filas de menos de sus ranuras (y las vacía para la siguiente lámina)
#' @keywords internal
.lam_rr_pie_menos_filas <- function(base) {
  # Las notas de las ranuras van al analista (lamina_pie_resumen.R), con la frase de la regla ya reescrita por el recorte
  # de la ranura (lamina_resumen_ranura_prioridad.R); al pie queda la base.
  pendientes <- .LAM_RR_PIE$pendientes; .LAM_RR_PIE$pendientes <- NULL
  pendientes <- .lam_rr_pie_reemplazar_en(pendientes)
  notas <- .LAM_RR_PIE$notas; .LAM_RR_PIE$notas <- NULL
  .lam_pie_resumen_avisar(c(pendientes, notas))
  base
}

#' Una guía rotulada de cada cuántas, para que las cifras del eje no se toquen (0.45 in entre rótulos como mínimo)
#' @keywords internal
.lam_rr_eje_cada <- function(px, eje) {
  paso <- px(eje[["lo"]] + eje[["paso"]]) - px(eje[["lo"]])
  if (!is.finite(paso) || paso <= 0) return(1L)
  as.integer(max(1L, ceiling(0.45 / paso)))
}

#' Pie de la lámina compuesta con las notas de sus gráficos de resumen
#'
#' Tras la base, cada parte una vez. Lo que la base ya dice sale sólo si es la misma frase (comparación exacta de frases,
#' no de subcadenas: «Base: Docentes 93 a 115» no se come una nota más larga que la contenga). Si las ranuras son de
#' públicos distintos, la nota de cada una va con su etiqueta («Docentes: base 93 a 115; se muestran…»), para que no se
#' lea como de toda la lámina (revisión metodológica de la ronda 2).
#' @keywords internal
.lam_rr_pie <- function(base, especs) {
  conjuntos <- lapply(seq_along(especs), function(k) list(partes = .lam_rr_nota_partes(especs[[k]]), publico = .lam_rr_publico(especs[[k]]),
                                                         etiqueta = .lam_rr_etiqueta(especs[[k]], k)))
  conjuntos <- Filter(function(cj) length(cj$partes) > 0L, conjuntos)
  # Gonzalo, 2026-11-09 (lamina_pie_resumen.R): al pie, sólo las bases; lo demás de cada ranura va al analista, con la
  # etiqueta de su gráfico si la lámina tiene más de uno. Se avisa al cerrar la lámina (`.lam_rr_pie_menos_filas`), ya
  # con la frase de la regla reescrita si la ranura muestra menos filas.
  varios <- length(unique(lapply(conjuntos, `[[`, "partes"))) > 1L
  for (cj in conjuntos) {
    otras <- cj$partes[!.lam_pie_es_base(cj$partes)]
    if (length(otras)) .LAM_RR_PIE$pendientes <- c(.LAM_RR_PIE$pendientes, if (varios) paste0(cj$etiqueta, ": ", otras) else otras)
  }
  conjuntos <- lapply(conjuntos, function(cj) { cj$partes <- cj$partes[.lam_pie_es_base(cj$partes)]; cj })
  conjuntos <- Filter(function(cj) length(cj$partes) > 0L, conjuntos)
  if (!length(conjuntos)) return(base)
  b <- as.character(base %||% "")[1]; if (is.na(b)) b <- ""
  norm <- function(x) tolower(gsub("\\s+", " ", sub("[.[:space:]]+$", "", trimws(x))))
  frases_base <- norm(unlist(strsplit(b, "(?<=[.])\\s+", perl = TRUE)))
  quitar_base <- function(p) p[!norm(p) %in% frases_base]
  # Mismo gráfico en dos ranuras (o el mismo juego de notas): una sola vez.
  conjuntos <- conjuntos[!duplicated(lapply(conjuntos, `[[`, "partes"))]
  publicos <- unique(vapply(conjuntos, `[[`, "", "publico"))
  if (length(conjuntos) == 1L || length(publicos) == 1L) {
    partes <- quitar_base(unique(unlist(lapply(conjuntos, `[[`, "partes"))))
    if (!length(partes)) return(base)
    return(.lam_con_punto(do.call(.lam_unir_base, as.list(c(if (nzchar(b)) b, partes)))))
  }
  minuscula <- function(x) paste0(tolower(substr(x, 1, 1)), substring(x, 2))
  # La base de la lámina que es exactamente la unión de las bases por público («Base: Docentes 93 a 115 y Estudiantes
  # 279», `.lam_bases_unir`) ya dice la de cada ranura: no se repite bajo cada etiqueta.
  es_base <- function(p) grepl("^Base:", p)
  bases_pub <- unlist(lapply(conjuntos, function(cj) cj$partes[es_base(cj$partes)]))
  if (length(bases_pub) && norm(.lam_bases_unir(unique(bases_pub))) %in% frases_base) {
    for (k in seq_along(conjuntos)) conjuntos[[k]]$partes <- conjuntos[[k]]$partes[!es_base(conjuntos[[k]]$partes)]
  }
  # Lo que dicen todas las ranuras igual («Barras: Top Two Box de cada pregunta») va una vez, sin etiqueta, al final.
  comunes <- Reduce(intersect, lapply(conjuntos, `[[`, "partes"))
  for (k in seq_along(conjuntos)) conjuntos[[k]]$partes <- setdiff(conjuntos[[k]]$partes, comunes)
  notas <- vapply(conjuntos, function(cj) {
    p <- quitar_base(cj$partes)
    if (!length(p)) return("")
    # «Base: Docentes 93 a 115» bajo la etiqueta «Docentes» se lee «base 93 a 115».
    p <- sub(paste0("^Base:\\s*(", gsub("([.()+*?^$|\\[\\]])", "\\\\\\1", cj$etiqueta), "\\s+)?"), "base ", p)
    paste0(cj$etiqueta, ": ", paste(minuscula(p), collapse = "; "))
  }, "")
  notas <- c(notas[nzchar(notas)], quitar_base(comunes))
  if (!length(notas)) return(base)
  .lam_con_punto(do.call(.lam_unir_base, as.list(c(if (nzchar(b)) b, notas))))
}

#' El público de un gráfico de resumen (para saber si dos ranuras hablan de públicos distintos)
#' @keywords internal
.lam_rr_publico <- function(espec) {
  clase <- .lam_rr_tipo(espec)
  p <- switch(clase %||% "",
    fortalezas = espec$publico,
    contraste = sort(as.character(espec$grupos)),
    panorama = sort(as.character(espec$publicos)),
    divergentes_resumen = sort(unique(regmatches(espec$filas, regexpr("\\([^()]{1,24}\\)$", espec$filas)))),
    cobertura = if (.lam_es_cobcat(espec)) sort(vapply(espec$bloques, `[[`, "", "publico")) else character(0),   # ADR 0140
    character(0))
  paste(as.character(unlist(p)), collapse = "|")
}

#' Etiqueta de una ranura en el pie: su público si lo tiene; si no, «Gráfico k» en orden de lectura
#' @keywords internal
.lam_rr_etiqueta <- function(espec, k) {
  clase <- .lam_rr_tipo(espec)
  e <- switch(clase %||% "",
    fortalezas = espec$publico,
    contraste = { g <- as.character(espec$grupos); if (length(g) == 2L) paste(g[1], "y", tolower(g[2])) else NULL },
    cobertura = if (.lam_es_cobcat(espec) && length(espec$bloques) == 1L) espec$bloques[[1]]$publico else NULL,   # ADR 0140
    NULL)
  e <- as.character(unlist(e %||% character(0)))[1]
  if (length(e) && !is.na(e) && nzchar(trimws(e))) trimws(e) else sprintf("Gráfico %d", k)
}

#' Lo que la lámina de página entera escribe al pie de cada gráfico de resumen (base por grupo, sentido, regla)
#'
#' En la lámina compuesta va al pie, tras la base: el pie es el único lugar con ancho para decirlo.
#' @return Las partes de la nota, en orden (vacío si no es un gráfico de resumen).
#' @keywords internal
.lam_rr_nota_partes <- function(espec) {
  clase <- .lam_rr_tipo(espec)
  if (identical(espec$tipo, "sintesis_premisas")) return(sub("^Las", "las", .lam_pie_valores(espec$indicador)))
  if (is.na(clase)) return(character(0))
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else sub("\\.$", "", trimws(as.character(x)[1]))
  p <- switch(clase,
    contraste = list(texto(espec$nota_base), texto(.contraste_sentido_nota(espec)), texto(espec$nota_grupo_chico), texto(espec$texto_regla), texto(espec$nota_filas_chicas), texto(espec$nota_omitidas)),
    panorama = list(sprintf("Cada marca es una pregunta (%s)", espec$indicador %||% "Top Two Box"), texto(espec$texto_regla)),
    fortalezas = list(texto(espec$nota_base), texto(espec$texto_regla), sprintf("Barras: %s de cada pregunta", espec$indicador %||% "Top Two Box")),
    cobertura = as.list(sub("\\.$", "", espec$notas_pie %||% character(0))),   # ADR 0140: las notas de la versión por categorías
    divergentes_resumen = list(texto(espec$nota_porcentaje), texto(espec$texto_regla)))
  as.character(unlist(p))
}

# --- Contraste de públicos y aperturas por grupo (`contraste/1`) ------------------------------------------------------

#' @keywords internal
.lam_rr_contraste_geo <- function(espec, x, y, w, h) {
  n <- length(espec$rotulos); k <- length(espec$grupos)
  if (n < 1L || k < 2L || k > .DUMBBELL_GRUPOS_MAX) return(list(cabe = FALSE))
  if (identical(.dif_dibujo(espec), "barras")) return(.lam_rr_barras_geo(espec, x, y, w, h))
  ley <- espec$leyenda %||% espec$grupos
  wd <- max(0.8, .lam_ancho_tinta(espec$encabezado_diferencia %||% "Diferencia", 10, TRUE) + 0.25)
  cab <- 0.36; eje <- 0.28
  disponible <- h - cab - eje - 0.02
  pasos <- rep(1, n)
  wp_min <- 2.2
  w_max <- min(2.6, w - wd - 0.35 - wp_min - 0.15)
  f <- .lam_rr_contraste_filas(espec, w_max, disponible, pasos)   # en el orden de su prioridad (lamina_resumen_ranura_prioridad.R)
  if (is.null(f)) return(list(cabe = FALSE))
  xl <- x + f$wq + 0.15; xr <- x + w - wd - 0.35
  if (!.dif_nombres_caben(espec, w - f$wq - 0.15 - wd)) return(list(cabe = FALSE))   # la lámina sale en dos
  f$n_total <- n
  ancho_ley <- function(l) sum(vapply(l, function(t) 0.14 + .lam_ancho_tinta(t, 10.5, FALSE) + 0.25 + 0.25, 0))
  if (identical(.dif_dibujo(espec), "extremos")) ley <- .dif_leyenda(espec)$textos
  # Con tres o cuatro grupos la leyenda lleva el n de cada uno ("2do ciclo (139)"); si así no cabe en la ranura, va sólo con
  # el nombre: el n sigue en la nota de la base (graficos_dumbbell_tres_grupos.R).
  if (!identical(.dif_dibujo(espec), "extremos") && ancho_ley(ley) > w - wd + 1e-6) {
    if (isTRUE(espec$leyenda_con_n) && !identical(ley, espec$grupos)) {
      .pulso_aviso(.aviso_en_lamina("La leyenda va sin N: con el N no cabe en el ancho de su ranura; el N de cada grupo sigue en la nota de la base."))
    }
    ley <- espec$grupos
  }
  wley <- ancho_ley(ley)
  # P13: la leyenda va centrada en su ranura; si llegara a la columna de la diferencia, se corre a la izquierda.
  x_ley <- .lam_puntos_leyenda_x(ley, x + w / 2, x + w - wd - 0.1, x)
  c(f, list(cabe = (xr - xl) >= wp_min - 1e-6 && wley <= (x + w - wd) - x + 1e-6,
            xl = xl, xr = xr, wd = wd, cab = cab, eje = eje, disponible = disponible, ley = ley, x_ley = x_ley, pasos = pasos))
}

#' @keywords internal
.lam_rr_contraste <- function(lz, espec, ge) {
  if (!is.null(ge$filas)) espec <- .contraste_espec_filas(espec, ge$filas)   # las que caben, por prioridad
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  n <- ge$k %||% length(espec$rotulos)
  if (!is.null(ge$barras)) return(.lam_rr_barras(lz, espec, ge))
  espec$separadores <- (espec$separadores %||% integer(0))[(espec$separadores %||% integer(0)) < n]
  eje <- espec$eje; px <- function(v) ge$xl + (ge$xr - ge$xl) * (v - eje[["lo"]]) / (eje[["hi"]] - eje[["lo"]])
  alturas <- ge$alturas
  # P13: el bloque arranca arriba de la ranura (bajo su enunciado), no centrado en su alto con aire encima.
  y_ley <- ge$y; y0 <- y_ley + ge$cab; y1 <- y0 + sum(alturas)
  centros <- y0 + cumsum(alturas) - alturas / 2   # P10: sin panel blanco ni bandas alternas
  .lam_puntos_eje(lz, px, eje, y0, y1, cada = .lam_rr_eje_cada(px, eje))
  for (s in espec$separadores %||% integer(0)) {
    ys <- y0 + sum(alturas[seq_len(s)])
    .lam_linea(lz, ge$x, ys, ge$x + ge$w, ys, .std_color("texto_tenue"), pt = 0.9, nombre = "puntos:separador", dash = "dash")
  }
  xs <- ge$x + ge$w - ge$wd / 2
  if (identical(.dif_dibujo(espec), "extremos")) { xl <- ge$xl + 0.45; xr <- ge$xr - 0.45; px <- function(v) xl + (xr - xl) * (v - eje[["lo"]]) / (eje[["hi"]] - eje[["lo"]]) }
  for (i in seq_len(n)) {
    yc <- centros[i] - if (identical(.dif_dibujo(espec), "extremos")) 0.05 else 0
    .lam_txt(lz, ge$textos[i], ge$x - 0.1, yc - alturas[i] / 2, ge$wq + 0.1, alturas[i], ge$size, azul, nombre = "puntos:rotulo", anclaje = "ctr")
    .dif_fila(lz, espec, i, px, yc, c(ge$xl, ge$xr + 0.2), d = 0.14, pt = 10, pt_medio = 9)
    if (!isFALSE(espec$mostrar_diferencia)) .dif_celda(lz, espec, i, xs, ge$wd, yc, pt = 11)
  }
  enc <- espec$encabezado_diferencia %||% "Diferencia"
  if (!isFALSE(espec$mostrar_diferencia) && nzchar(enc)) .lam_txt(lz, enc, xs - ge$wd / 2, y0 - 0.32, ge$wd, 0.28, 10, suave, bold = TRUE, align = "center",
           nombre = "tabla:encabezado")
  ley <- .dif_leyenda(espec, ge$ley)
  .lam_puntos_leyenda(lz, ge$x_ley, y0 - ge$cab, ley$textos, ley$colores, ley$formas, ley$nombres)
  invisible(y1 + ge$eje)
}

#' Barras de diferencia en una ranura: rótulos, cifras de los dos públicos y barras (lamina_diferencias.R)
#' @keywords internal
.lam_rr_barras_geo <- function(espec, x, y, w, h) {
  n <- length(espec$rotulos); pie <- if (isTRUE(.dif_op(espec, "banda_diferencia"))) 0.3 else 0.02
  w_max <- min(2.6, w - 3.6); if (w_max < 1.2) return(list(cabe = FALSE))
  cab <- .dif_barras_geom(espec, x + w_max + 0.15, x + w, compacta = TRUE)$cab
  f <- .lam_rr_contraste_filas(espec, w_max, h - cab - pie, rep(1, n))
  if (is.null(f)) return(list(cabe = FALSE))
  b <- .dif_barras_geom(espec, x + f$wq + 0.15, x + w, compacta = TRUE); f$n_total <- n
  c(f, list(cabe = b$cabe, barras = b, cab = max(cab, b$cab), eje = pie))
}

#' @keywords internal
.lam_rr_barras <- function(lz, espec, ge) {
  y0 <- ge$y + ge$cab; r <- .cgr_repartir_filas(ge$alturas, list(), y0)
  .dif_barras(lz, espec, ge$barras, r, ge$alturas, ge$x, y0, pt = 10)
  for (i in seq_along(ge$alturas)) .lam_txt(lz, ge$textos[i], ge$x - 0.1, r$filas[i], ge$wq + 0.1, ge$alturas[i], ge$size, .std_color("azul"), nombre = "puntos:rotulo", anclaje = "ctr")
  invisible(r$fin + ge$eje)
}

# --- Panorama (`panorama/1`) ------------------------------------------------------------------------------------------

#' @keywords internal
.lam_rr_panorama_geo <- function(espec, x, y, w, h) {
  k <- length(espec$publicos)
  if (k < 1L || k > 5L) return(list(cabe = FALSE))
  size_rot <- 12
  tinta <- max(vapply(espec$publicos, function(t) .lam_ancho_tinta(t, size_rot, TRUE), 0))
  if (tinta + 0.25 > 1.9) { size_rot <- 11; tinta <- max(vapply(espec$publicos, function(t) .lam_ancho_tinta(t, size_rot, TRUE), 0)) }
  wrot <- max(0.9, tinta + 0.25)
  enc_bajo <- espec$encabezado_bajo %||% ""
  # Sin la columna «Bajo» o sin leyenda (opciones del analista, graficador_panorama.R) el área de puntos toma su sitio.
  con_bajo <- .panorama_bool(espec$mostrar_bajo_umbral); con_ley <- .panorama_bool(espec$mostrar_leyenda)
  w_med <- max(0.8, .lam_ancho_tinta("Mediana", 10, TRUE) + 0.25)
  w_bajo <- if (!con_bajo) 0 else
    max(0.85, .lam_ancho_tinta(enc_bajo, 10, TRUE) + 0.25, max(vapply(espec$textos_bajo, function(t) .lam_ancho_tinta(t, 10.5, FALSE), 0)) + 0.25)
  ley <- if (con_ley) 0.32 else 0; cab <- 0.3; eje <- 0.32
  # Ronda 2, ítem 5 (C3): las filas crecen con el alto de la ranura hasta 1.4 in (la de página entera llega a 1.5).
  hrow <- min(1.4, (h - ley - cab - eje - 0.05) / k)
  xl <- x + wrot + 0.1; xr <- x + w - w_med - w_bajo - 0.3
  ref <- espec$referencia
  wley <- if (!con_ley) 0 else 0.45 + .lam_ancho_tinta("Mediana del público", 10.5, FALSE) + 0.5 +
    (if (is.finite(ref %||% NA_real_)) 0.45 + .lam_ancho_tinta(sprintf("Referencia %s%%", format(ref, trim = TRUE)), 10.5, FALSE) + 0.2 else 0)
  list(cabe = wrot + 0.1 <= 1.95 + 1e-6 && hrow >= 0.32 && (xr - xl) >= 1.9 - 1e-6 && wley <= w + 1e-6,
       size_rot = size_rot, wrot = wrot, w_med = w_med, w_bajo = w_bajo, ley = ley, cab = cab, eje = eje, hrow = hrow, xl = xl, xr = xr,
       wley = wley, con_bajo = con_bajo, con_ley = con_ley)
}

#' @keywords internal
.lam_rr_panorama <- function(lz, espec, ge) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  k <- length(espec$publicos); h <- ge$hrow
  eje <- espec$eje; px <- function(v) ge$xl + (ge$xr - ge$xl) * (v - eje[["lo"]]) / (eje[["hi"]] - eje[["lo"]])
  libre <- ge$h - ge$ley - ge$cab - ge$eje - 0.05 - h * k
  y_ley <- ge$y + max(0, libre) / 2; y0 <- y_ley + ge$ley + ge$cab; y1 <- y0 + h * k
  # P10: sin panel blanco ni bandas alternas.
  .lam_puntos_eje(lz, px, eje, y0, y1, cada = .lam_rr_eje_cada(px, eje))
  ref <- espec$referencia
  if (is.finite(ref %||% NA_real_)) .lam_linea(lz, px(ref), y0, px(ref), y1, tenue, pt = 1, nombre = "panorama:referencia", dash = "dash")
  xm <- ge$xr + 0.3 + ge$w_med / 2; xb <- ge$xr + 0.3 + ge$w_med + ge$w_bajo / 2
  for (i in seq_len(k)) {
    yc <- y0 + (i - 0.5) * h
    .lam_txt(lz, espec$publicos[i], ge$x - 0.1, .lam_y_centrada(yc, ge$size_rot), ge$wrot + 0.1, 0.32, ge$size_rot, azul, bold = TRUE, align = "right",
             nombre = "puntos:rotulo")
    v <- espec$valores[[i]]; xm_ <- px(espec$medianas[i]); fi <- .panorama_fila(espec$desplazamientos[[i]], px(v), xm_, h, 0.09)
    for (z in seq_along(v)) .lam_marca(lz, espec$formas[i], px(v[z]), yc + fi$dy[z], 0.09, espec$colores[i], nombre = "panorama:punto")
    if (is.finite(xm_)) .lam_caja(lz, xm_ - .PANORAMA_MEDIANA / 2, yc - fi$media, .PANORAMA_MEDIANA, 2 * fi$media, azul, nombre = "panorama:mediana")
    .lam_txt(lz, espec$textos_mediana[i], xm - ge$w_med / 2, .lam_y_centrada(yc, 12), ge$w_med, 0.3, 12, azul, bold = TRUE, align = "center",
             nombre = "puntos:diferencia")
    if (!isFALSE(ge$con_bajo)) {
      .lam_txt(lz, espec$textos_bajo[i], xb - ge$w_bajo / 2, .lam_y_centrada(yc, 10.5), ge$w_bajo, 0.28, 10.5, suave, align = "center", nombre = "puntos:base")
    }
  }
  yh <- y0 - 0.32
  .lam_txt(lz, "Mediana", xm - ge$w_med / 2, yh, ge$w_med, 0.28, 10, suave, bold = TRUE, align = "center", nombre = "tabla:encabezado")
  if (!isFALSE(ge$con_bajo)) {
    .lam_txt(lz, espec$encabezado_bajo %||% "", xb - ge$w_bajo / 2, yh, ge$w_bajo, 0.28, 10, suave, bold = TRUE, align = "center", nombre = "tabla:encabezado")
  }
  if (isFALSE(ge$con_ley)) return(invisible(y1 + ge$eje))
  # Leyenda: la mediana como línea y la referencia punteada, desde el área de puntos si cabe; si no, desde el margen.
  x <- if (ge$xl - 0.05 + ge$wley <= ge$x + ge$w) ge$xl - 0.05 else ge$x
  yl <- y_ley + 0.15
  .lam_caja(lz, x, yl - 0.02, 0.4, 0.04, azul, nombre = "leyenda:mediana")
  .lam_txt(lz, "Mediana del público", x + 0.45, y_ley, 2.2, 0.3, 10.5, azul, nombre = "leyenda:texto")
  x <- x + 0.45 + .lam_ancho_tinta("Mediana del público", 10.5, FALSE) + 0.5
  if (is.finite(ref %||% NA_real_)) {
    .lam_linea(lz, x, yl, x + 0.4, yl, tenue, pt = 1, nombre = "leyenda:referencia", dash = "dash")
    .lam_txt(lz, sprintf("Referencia %s%%", format(ref, trim = TRUE)), x + 0.45, y_ley, 2.0, 0.3, 10.5, azul, nombre = "leyenda:texto")
  }
  invisible(y1 + ge$eje)
}

# --- Fortalezas y alertas (`fortalezas/1`) ----------------------------------------------------------------------------

#' Las dos columnas lado a lado si caben; si no, una sobre otra. Gana la que recorta menos rótulos (a igualdad, lado a lado)
#' @keywords internal
.lam_rr_fortalezas_geo <- function(espec, x, y, w, h) {
  cols <- espec$columnas %||% list()
  if (length(cols) != 2L) return(list(cabe = FALSE))
  ns <- vapply(cols, function(cl) length(cl$rotulos), 0L)
  if (sum(ns) < 1L || any(ns > .FORTALEZAS_FILAS_MAX)) return(list(cabe = FALSE))
  size <- .LAM_ROTULO_PT_PISO; cab <- 0.42; n <- max(ns)
  prueba <- function(disp, k) {
    nk <- pmin(ns, k)
    if (identical(disp, "lado")) {
      wc <- (w - 0.35) / 2; hrow <- min(0.75, (h - cab) / max(nk)); xs <- c(x, x + wc + 0.35); ys <- c(y, y)
    } else {
      wc <- w; hrow <- min(0.6, (h - 2 * cab - 0.1) / sum(nk)); xs <- c(x, x); ys <- c(y, y + cab + hrow * nk[1] + 0.1)
    }
    wb <- max(0.7, wc * (if (identical(disp, "lado")) 0.25 else 0.4))
    wr <- min(3.2, wc - wb - 0.15 - 0.4)
    max_lin <- as.integer(max(1L, min(.LAM_ROTULO_MAX_LIN, floor((hrow - 0.06) / .lam_rr_lh(size)))))
    if (hrow < 0.24 || wr < 1.0) return(NULL)
    rot <- unlist(lapply(seq_along(cols), function(j) cols[[j]]$rotulos[seq_len(nk[j])]))
    largos <- rot[vapply(rot, .lam_rotulo_lineas, 0L, w = wr + 0.1, size = size) > max_lin]
    list(disp = disp, wc = wc, hrow = hrow, xs = xs, ys = ys, wr = wr, wb = wb, lineas = max_lin, recortados = 0L, largos = largos, k = k,
         n_total = n, g = min(.std_grosor(max(nk), "categorias"), hrow * 0.6), cab = cab, size = size)
  }
  # S4 (Arte, 2026-11-09): nunca «…». Primero los enunciados enteros con todas las filas; luego con menos filas (las más
  # altas y las más bajas primeras, que son las que eligió la regla). Si ni con una fila caben, va la de una fila con el
  # rótulo entero y la lámina pide un rótulo corto (lamina_rotulos_columna.R).
  for (k in rev(seq_len(n))) {
    for (disp in c("lado", "apilado")) {
      o <- prueba(disp, k)
      if (!is.null(o) && !length(o$largos)) return(c(o, list(cabe = TRUE)))
    }
  }
  o <- prueba("lado", 1L) %||% prueba("apilado", 1L)
  if (is.null(o)) return(list(cabe = FALSE))
  c(o, list(cabe = TRUE))
}

#' @keywords internal
.lam_rr_fortalezas <- function(lz, espec, ge) {
  azul <- .std_color("azul"); pista <- .std_color("banda_clara")
  fin <- ge$y
  for (j in seq_along(espec$columnas)) {
    cl <- espec$columnas[[j]]; x <- ge$xs[j]; y0 <- ge$ys[j]
    .lam_caja(lz, x, y0 + 0.08, 0.16, 0.16, cl$color, nombre = "fortalezas:tono")
    .lam_txt(lz, cl$titulo, x + 0.2, y0 - 0.02, ge$wc - 0.3, 0.34, 12, azul, bold = TRUE, nombre = "fortalezas:columna")
    .lam_caja(lz, x, y0 + ge$cab - 0.1, ge$wc, 0.025, cl$color, nombre = "fortalezas:filete")
    xb <- x + ge$wr + 0.15
    textos <- cl$rotulos   # S4: enteros
    for (i in seq_len(min(ge$k %||% length(cl$rotulos), length(cl$rotulos)))) {
      yc <- y0 + ge$cab + (i - 0.5) * ge$hrow
      .lam_txt(lz, textos[i], x - 0.1, yc - ge$hrow / 2, ge$wr + 0.1, ge$hrow, ge$size, azul, nombre = "fortalezas:rotulo", anclaje = "ctr")
      .lam_caja(lz, xb, yc - ge$g / 2, ge$wb, ge$g, pista, nombre = "fortalezas:pista", borde = NA)
      lb <- max(0.01, ge$wb * max(0, min(100, cl$valores[i])) / 100)
      .lam_caja(lz, xb, yc - ge$g / 2, lb, ge$g, cl$color, nombre = "fortalezas:barra", borde = NA)
      tinta <- .lam_ancho_tinta(cl$cifras[i], 10.5, TRUE) + 0.22
      if (lb >= tinta && ge$g >= 0.2) {
        .lam_txt(lz, cl$cifras[i], xb + lb - tinta - 0.02, .lam_y_centrada(yc, 10.5), tinta, 0.28, 10.5, .lam_texto_sobre(cl$color), bold = TRUE,
                 align = "right", nombre = "fortalezas:cifra")
      } else {
        .lam_txt(lz, cl$cifras[i], xb + lb + 0.02, .lam_y_centrada(yc, 10.5), 0.6, 0.28, 10.5, azul, bold = TRUE, nombre = "fortalezas:cifra")
      }
      fin <- max(fin, yc + ge$hrow / 2)
    }
  }
  invisible(fin)
}

# --- Cobertura y participación (`cobertura/1`) ------------------------------------------------------------------------

.COBERTURA_RANURA_PT <- c(14, 11)   # la tasa y su meta en una ranura

#' @keywords internal
.lam_rr_cobertura_geo <- function(espec, x, y, w, h) {
  if (!identical(espec$tipo, "cobertura")) return(list(cabe = FALSE))
  if (.lam_es_cobcat(espec)) return(.lam_rr_cobcat_geo(espec, x, y, w, h))   # ADR 0140 (lamina_cobertura_categorias.R)
  pb <- espec$publicos; ex <- espec$extras
  filas <- NROW(pb) + NROW(ex)
  if (filas < 1L || filas > .COBERTURA_FILAS_MAX) return(list(cabe = FALSE))
  barras <- isTRUE(espec$con_barras) && NROW(pb) > 0L
  ley <- if (barras) 0.34 else 0
  hrow <- min(1.15, (h - ley - 0.05) / filas)
  size_c <- if (hrow >= 0.75) 28 else if (hrow >= 0.55) 22 else 18
  cifras <- c(as.character(pb$texto_casos), as.character(ex$cifra))
  wc <- max(vapply(cifras, function(t) .lam_ancho_tinta(t, size_c, TRUE), 0)) + 0.2
  rotulos <- c(as.character(pb$rotulo), as.character(ex$rotulo)); detalles <- c(as.character(pb$texto_padron), as.character(ex$detalle))
  tinta_txt <- max(c(vapply(rotulos, function(t) .lam_ancho_tinta(t, 12, TRUE), 0), vapply(detalles, function(t) .lam_ancho_tinta(t %||% "", 10.5, FALSE), 0)))
  wtxt <- if (barras) min(2.2, tinta_txt + 0.25) else w - wc - 0.1
  wv <- if (barras) .lam_cobertura_cifras_ancho(pb, .COBERTURA_RANURA_PT) else 0
  xt <- x + wc + 0.05; xb <- xt + wtxt + 0.15; wb <- x + w - wv - xb
  list(cabe = hrow >= 0.45 && (!barras || (wb >= 1.4 && tinta_txt + 0.25 <= 2.2 + 1e-6)) && wc < w * 0.4,
       barras = barras, ley = ley, hrow = hrow, size_c = size_c, wc = wc, xt = xt, wtxt = wtxt, xb = xb, wb = wb, wv = wv,
       g = min(.std_grosor(max(1L, NROW(pb)), "categorias"), hrow * 0.4))
}

#' @keywords internal
.lam_rr_cobertura <- function(lz, espec, ge) {
  if (.lam_es_cobcat(espec)) return(.lam_rr_cobcat(lz, espec, ge))   # ADR 0140 (lamina_cobertura_categorias.R)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  pb <- espec$publicos; ex <- espec$extras; filas <- NROW(pb) + NROW(ex)
  ref <- .lam_referencia_barra(espec, "pista")   # B8: la pista del 100 % o un eje sobrio (lamina_referencia_barra.R)
  y0 <- ge$y + max(0, ge$h - ge$ley - 0.05 - ge$hrow * filas) / 2
  fila <- function(cifra, color, rotulo, detalle, i) {
    yc <- y0 + (i - 0.5) * ge$hrow
    hc <- .lam_rr_lh(ge$size_c) + 0.1
    .lam_txt(lz, cifra, ge$x - 0.1, yc - hc / 2, ge$wc + 0.1, hc, ge$size_c, color, bold = TRUE, align = "right", nombre = "cobertura:cifra", anclaje = "ctr")
    con_detalle <- nzchar(detalle %||% "")
    .lam_txt(lz, rotulo, ge$xt, yc - (if (con_detalle) 0.29 else 0.16), ge$wtxt, 0.3, 12, azul, bold = TRUE, nombre = "cobertura:rotulo")
    if (con_detalle) .lam_txt(lz, detalle, ge$xt, yc - 0.03, ge$wtxt, 0.28, 10.5, suave, nombre = "cobertura:detalle")
    yc
  }
  centros <- numeric(NROW(pb))
  for (i in seq_len(NROW(pb))) centros[i] <- fila(pb$texto_casos[i], if (isTRUE(espec$colores_propios)) pb$color[i] else azul, pb$rotulo[i], pb$texto_padron[i], i)
  for (j in seq_len(NROW(ex))) fila(ex$cifra[j], azul, ex$rotulo[j], ex$detalle[j], NROW(pb) + j)
  if (isTRUE(ge$barras)) {
    for (i in seq_len(NROW(pb))) {   # la misma fila que en la lámina completa (lamina_cobertura_barra.R)
      .lam_cobertura_barra(lz, pb, i, ge$xb, ge$wb, centros[i], ge$g, color = espec$colores[["tasa"]], pista = identical(ref, "pista"))
      .lam_cobertura_cifras(lz, pb, i, ge$xb + ge$wb + 0.02, ge$wv + 0.1, centros[i], .COBERTURA_RANURA_PT)
    }
    .lam_cobertura_leyenda(lz, espec, ge$x, ge$x + ge$w, y0 + ge$hrow * filas + 0.08, pt = 11, color = espec$colores[["tasa"]])
    if (identical(ref, "eje")) .lam_eje_barras(lz, ge$xb, ge$wb, y0 + ge$hrow * NROW(pb) - 0.06, marcas = c(0, 50, 100), nombre = "cobertura:eje")
  }
  invisible(y0 + ge$hrow * filas + ge$ley)
}

# --- Escala con Sin información aparte (`divergentes/1`, estilo resumen) ----------------------------------------------

#' Filas de la leyenda de la escala en el ancho de la ranura (en orden lógico: desacuerdo del extremo al centro, neutro,
#' acuerdo y Sin información)
#' @keywords internal
.lam_rr_div_leyenda <- function(espec, w, size = 10) {
  C <- espec$categorias
  neg <- espec$orden_neg %||% rev(which(C$lado == "neg")); pos <- espec$orden_pos %||% which(C$lado == "pos")
  orden <- c(rev(neg), which(C$lado == "neu"), pos, which(C$lado == "sin_inf"))
  anchos <- vapply(orden, function(k) 0.12 + .lam_ancho_tinta(C$rotulo[k], size, FALSE) + 0.3, 0)
  filas <- list(); actual <- integer(0); usado <- 0
  for (i in seq_along(orden)) {
    if (length(actual) && usado + anchos[i] > w) { filas[[length(filas) + 1L]] <- actual; actual <- integer(0); usado <- 0 }
    actual <- c(actual, i); usado <- usado + anchos[i]
  }
  if (length(actual)) filas[[length(filas) + 1L]] <- actual
  list(orden = orden, anchos = anchos, filas = filas, cabe = all(anchos <= w))
}

#' «n = 115» por fila cuando las filas mezclan públicos (su sufijo o su n difieren); vacío si son de un solo público
#' @keywords internal
.lam_rr_div_n <- function(espec) {
  n <- suppressWarnings(as.numeric(espec$n_casos %||% espec$n))
  if (length(n) != length(espec$filas) || !all(is.finite(n))) return(character(0))
  suf <- regmatches(espec$filas, regexpr("\\([^()]{1,24}\\)$", espec$filas))
  mixto <- length(unique(round(n))) > 1L || length(unique(suf)) > 1L
  if (!mixto) return(character(0))
  paste("n =", format(round(n), big.mark = ",", trim = TRUE))
}

# `.lam_rr_divergentes_geo` vive en lamina_resumen_ranura_escala.R (S1, S2: tope de filas y área de barras en la ranura).

#' @keywords internal
.lam_rr_divergentes <- function(lz, espec, ge) {
  azul <- .std_color("azul")
  if (length(ge$filas) && length(ge$filas) < length(espec$filas)) {   # S1: las que caben, en la prioridad (lamina_resumen_ranura_escala.R)
    if (length(ge$ns)) ge$ns <- ge$ns[ge$filas]
    espec <- .lam_div_resumen_subset(espec, ge$filas)
  }
  C <- espec$categorias; U <- espec$unidades; X <- espec$cifras; n <- length(espec$filas)
  alturas <- ge$alturas; g <- ge$g
  # P13: el bloque arranca arriba de la ranura (bajo su enunciado), no centrado en su alto con aire encima.
  y_ley <- ge$y; y0 <- y_ley + ge$hley
  centros <- y0 + cumsum(alturas) - alturas / 2
  pt_cifra <- if (ge$u < 0.3) 9.5 else 10
  neu <- which(C$lado == "neu"); mitades <- if (length(neu)) rowSums(U[, neu, drop = FALSE]) / 2 else rep(0, n)
  neg <- espec$orden_neg %||% rev(which(C$lado == "neg")); pos <- espec$orden_pos %||% which(C$lado == "pos"); si <- which(C$lado == "sin_inf")
  izq <- max(rowSums(U[, neg, drop = FALSE]) + mitades, 1); der <- max(rowSums(U[, pos, drop = FALSE]) + mitades, 1)
  if (length(espec$serie$izq)) { izq <- espec$serie$izq; der <- espec$serie$der }   # S6 (lamina_divergentes_serie.R)
  px <- (ge$xb - ge$xa - 1.1) / (izq + der); xc <- ge$xa + 0.55 + izq * px
  # Leyenda en filas a lo ancho de la ranura, en orden lógico.
  for (r in seq_along(ge$ley$filas)) {
    # P13: cada fila de la leyenda va centrada en su ranura (en un panel, la leyenda se centra en el panel).
    x <- ge$x + max(0, (ge$w - sum(ge$ley$anchos[ge$ley$filas[[r]]])) / 2); yl <- y_ley + (r - 1) * 0.27
    for (i in ge$ley$filas[[r]]) {
      k <- ge$ley$orden[i]
      .lam_caja(lz, x, yl + 0.07, 0.13, 0.13, C$color[k], nombre = "leyenda:cuadro")
      .lam_txt(lz, C$rotulo[k], x + 0.1, yl, ge$ley$anchos[i], 0.27, 10, azul, nombre = "leyenda:texto")
      x <- x + ge$ley$anchos[i]
    }
  }
  xsi <- ge$x + ge$w - (ge$wn %||% 0) - ge$wsi
  max_si <- if (ge$hay_si) espec$serie$max_si %||% max(1, max(U[, si[1]])) else 1
  for (i in seq_len(n)) {
    yc <- centros[i]; yb <- yc - g / 2
    .lam_txt(lz, ge$textos[i], ge$x - 0.1, yc - alturas[i] / 2, ge$wq + 0.1, alturas[i], ge$size, azul, align = "right", nombre = "divergentes:afirmacion",
             anclaje = "ctr")
    mitad <- mitades[i]; segs <- list()
    for (k in neu) segs[[length(segs) + 1L]] <- list(k = k, x = xc - mitad * px, w = 2 * mitad * px, lado = "neu")
    off <- mitad; for (k in neg) { segs[[length(segs) + 1L]] <- list(k = k, x = xc - (off + U[i, k]) * px, w = U[i, k] * px, lado = "neg"); off <- off + U[i, k] }
    off <- mitad; for (k in pos) { segs[[length(segs) + 1L]] <- list(k = k, x = xc + off * px, w = U[i, k] * px, lado = "pos"); off <- off + U[i, k] }
    for (sg in segs) if (U[i, sg$k] > 0) .lam_caja(lz, sg$x - 0.002, yb, sg$w + 0.004, g, C$color[sg$k], nombre = "divergentes:segmento")
    # Ronda 2, ítem 3 y H3: dentro si cabe (`.lam_tiene_peq`); si no, fuera, la del extremo pegada a la barra y la
    # interior a continuación, sin pasar de la columna de las afirmaciones ni de la de «Sin información»
    # (lamina_divergentes_cifras.R).
    .lam_div_cifras_dibujar(lz, segs, U[i, ], X[i, ], C$color, pt_cifra, yc, 0.26, 0.56, lim_izq = ge$xa - 0.1,
                            lim_der = if (ge$hay_si) xsi - 0.1 else ge$x + ge$w - (ge$wn %||% 0) - 0.05)
    if (ge$hay_si && U[i, si[1]] > 0) {
      wbar <- (ge$wsi - 0.1) * U[i, si[1]] / max_si
      .lam_caja(lz, xsi, yb, wbar, g, C$color[si[1]], nombre = "divergentes:sin_inf")
      cabe <- wbar >= .lam_ancho_txt(X[i, si[1]], pt_cifra, TRUE) + 0.12
      .lam_txt(lz, X[i, si[1]], if (cabe) xsi - 0.2 else .lam_cifra_fuera_x(xsi + wbar, 0.6, "der"), .lam_y_centrada(yc, pt_cifra), if (cabe) wbar + 0.4 else 0.6, 0.26, pt_cifra, azul,
               align = if (cabe) "center" else "left", nombre = "divergentes:cifra_sin_inf")
    }
  }
  if (length(ge$ns)) for (i in seq_len(n)) {
    .lam_txt(lz, ge$ns[i], ge$x + ge$w - ge$wn, .lam_y_centrada(centros[i], 9.5), ge$wn + 0.05, 0.26, 9.5, .std_color("texto_suave"),
             align = "right", nombre = "divergentes:n")
  }
  .lam_caja(lz, xc - 0.008, y0 - 0.04, 0.016, sum(alturas) + 0.08, azul, nombre = "divergentes:centro")
  invisible(y0 + sum(alturas))
}
