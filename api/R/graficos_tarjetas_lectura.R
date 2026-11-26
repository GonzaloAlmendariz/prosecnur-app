# La lectura de las tarjetas de diferencias, una sola vez por informe (ADR 0129, propuesta P08 §5, versión 6)
# ======================================================================================================
#
# Las láminas con tarjetas no llevan nota de significancia: solo base y fuente (Gonzalo, 2026-11-03: «innecesario
# cuando ya se definió al inicio»). La lectura se explica una vez:
#
#   - PPT: la lámina "Cómo leer las diferencias entre grupos" del plan pasa al formato de "Cómo leer las escalas":
#     antetítulo "CÓMO LEER ESTE INFORME", una frase, la figura de lectura (graficos_tarjetas_lectura_figura.R: un gráfico
#     del informe y, a su lado, sus recuadros de 99% y de 95% de confianza) y el método en una línea;
#   - Word: el apartado "Pautas para la lectura del informe", en prosa justificada, con la misma figura "como se
#     muestra en la siguiente imagen" (formato de los informes de Pulso: Acreditación Derecho y AMDT 2026).
#
# El ejemplo es REAL: una pregunta del informe con su gráfico y sus recuadros (`.tarjetas_lectura_elegir`). Se calcula en
# el worker del export (`.sig_plan_como_leer`), que tiene la base y la regla, y vive en el proceso mientras dura el export.
# La frase y la figura no describen la forma del recuadro (flechas, bordes): cada recuadro va rotulado con su nivel de
# confianza y quien lee lo ve (coordinación de CCSS, 2026-11-26).

.tarjetas_estado <- new.env(parent = emptyenv())

#' Fuente del informe para la lectura (la fija el worker al preparar la regla)
#' @keywords internal
.tarjetas_fuente_fijar <- function(data, inst) {
  .tarjetas_estado$fuente <- if (is.data.frame(data)) .sig_fuente(data, inst) else NULL
  .tarjetas_estado$lectura <- NULL
  .tarjetas_estado$registro <- list()
  invisible(NULL)
}

#' Lectura vigente del export en curso, o NULL
#' @keywords internal
.tarjetas_lectura_vigente <- function() .tarjetas_estado$lectura

#' ¿Es la lámina de lectura de las diferencias? (por su título, como `.sig_slide_como_leer`)
#' @keywords internal
.tarjetas_lectura_es <- function(titulo) {
  t <- as.character(titulo %||% "")[1]
  !is.na(t) && grepl(.SIG_COMO_LEER_RX, t, ignore.case = TRUE, perl = TRUE)
}

#' Variable y cruce de una lámina del plan (JSON del editor)
#' @keywords internal
.tarjetas_var_del_plan <- function(slide) {
  grafs <- Filter(function(z) is.list(z) && !is.null(z$graficador), slide$payload %||% list())
  if (!length(grafs)) return(NULL)
  a <- grafs[[1]]$args %||% list()
  list(vars = as.character(unlist(a$vars %||% a$var)), cruce = a$cruces %||% a$cruce %||% (a$overrides %||% list())$cruces)
}

#' Título del gráfico de una lámina del plan: el del gráfico si lo declara; si no, el de la lámina
#' @keywords internal
.tarjetas_titulo_del_plan <- function(slide, grafico = NULL) {
  grafs <- Filter(function(z) is.list(z) && !is.null(z$graficador), slide$payload %||% list())
  g <- grafico %||% (if (length(grafs)) grafs[[1]])
  for (x in list((g$args %||% list())$titulo, (slide$payload %||% list())$titulo, slide$titulo, slide$title)) {
    x <- trimws(as.character(x %||% "")[1])
    if (!is.na(x) && nzchar(x)) return(x)
  }
  NULL
}

#' Orden de las barras que declara el gráfico de una lámina del plan (`orden_barras`), o `NULL`
#' @keywords internal
.tarjetas_orden_del_plan <- function(slide, grafico = NULL) {
  grafs <- Filter(function(z) is.list(z) && !is.null(z$graficador), slide$payload %||% list())
  a <- (grafico %||% (if (length(grafs)) grafs[[1]]))$args %||% list()
  x <- as.character((a$overrides %||% list())$orden_barras %||% a$orden_barras %||% "")[1]
  if (is.na(x) || !nzchar(x)) NULL else x
}

#' Porcentaje del total de cada categoría de la pregunta (0 a 100), en el orden del instrumento
#'
#' El cálculo de las tarjetas solo guarda el total de las categorías que prueba; el gráfico de ejemplo lleva todas las
#' que tienen respuestas, como el gráfico del informe.
#' @keywords internal
.tarjetas_lectura_totales <- function(fuente, var) {
  v <- .reporte_plan_resolve_recod_var(.sig_var_local(var), fuente$data)
  ind <- .sig_indicadores(fuente$data, v, survey = fuente$survey, orders_list = fuente$orders_list)
  if (is.null(ind) || !ncol(ind$Y)) return(NULL)
  tot <- 100 * .tarjetas_total_filas(ind, colnames(ind$Y))
  tot <- stats::setNames(unname(tot), colnames(ind$Y))
  tot[is.finite(tot) & tot > 0]
}

#' Elige el ejemplo de la lectura entre las tarjetas candidatas del informe (puro: sin datos ni render)
#'
#' La figura muestra el gráfico de una pregunta con sus recuadros, así que se prefiere una pregunta que tenga un recuadro
#' de 99% con dos grupos y otro de 95%: los dos salen del mismo gráfico. Si ninguna los tiene, el de 99% es el de mayor
#' diferencia del informe y el de 95%, el principal con dos grupos, aunque sea de otra pregunta.
#' @param candidatas Lista de `list(t, r, pedido)`: la tarjeta, el cálculo de su pregunta y el índice de la pregunta.
#' @return `list(firme, fragil)` (cada una, una candidata o `NULL`), o `NULL` sin candidatas.
#' @keywords internal
.tarjetas_lectura_elegir <- function(candidatas) {
  if (!length(candidatas)) return(NULL)
  marcada <- function(x) !isTRUE(x$t$sin_diferencias) && nrow(x$t$grupos) >= 1L && !anyNA(x$t$grupos$dir)   # con `todas`, solo las de flechas completas
  dos <- function(x) marcada(x) && nrow(x$t$grupos) == 2L
  firme <- vapply(candidatas, function(x) dos(x) && !isTRUE(x$t$fragil), logical(1))
  fragil <- vapply(candidatas, function(x) marcada(x) && isTRUE(x$t$fragil), logical(1))
  fragil_dos <- fragil & vapply(candidatas, dos, logical(1))
  brecha <- vapply(candidatas, function(x) x$t$brecha, numeric(1))
  pedido <- vapply(candidatas, function(x) as.integer(x$pedido %||% NA_integer_)[1], integer(1))
  mejor <- function(cuales) if (any(cuales)) which(cuales)[which.max(brecha[cuales])] else NA_integer_
  juntas <- firme & !is.na(pedido) & pedido %in% pedido[fragil]
  if (any(juntas)) {
    i <- mejor(juntas); suyas <- fragil & pedido %in% pedido[i]
    j <- if (any(suyas & fragil_dos)) mejor(suyas & fragil_dos) else mejor(suyas)
    return(list(firme = candidatas[[i]], fragil = candidatas[[j]]))
  }
  i <- order(!firme, -brecha)[1]; j <- mejor(fragil_dos)
  list(firme = candidatas[[i]], fragil = if (is.na(j) || j == i) NULL else candidatas[[j]])
}

#' Calcula el ejemplo de lectura del informe y lo deja vigente para la lámina y el Word
#'
#' Recorre las láminas que piden tarjetas (de una sola pregunta, sin cruce), elige el ejemplo con
#' `.tarjetas_lectura_elegir()` y arma el gráfico de su pregunta (`.fig_ejemplo_grafico`) con el título y la base que la
#' lámina declara. Sin láminas con tarjetas, o sin fuente, no hay lectura y la lámina sigue con su texto de siempre.
#' @keywords internal
.tarjetas_plan_lectura <- function(plan) {
  .tarjetas_estado$lectura <- NULL
  fuente <- .tarjetas_estado$fuente
  sig <- .sig_informe_vigente()
  slides <- if (is.list(plan)) plan$slides %||% list() else list()
  # Cada gráfico con tarjetas: el de una lámina de un gráfico y, en una de dos (ADR 0129 §6), el de cada ranura que las pide.
  pedidos <- list()
  for (s in slides) {
    meta <- (s$payload %||% list())$meta
    opt <- .tarjetas_opcion(meta)
    base <- (s$payload %||% list())$base
    if (!is.null(opt)) {
      pedidos[[length(pedidos) + 1L]] <- list(v = .tarjetas_var_del_plan(s), opt = opt, titulo = .tarjetas_titulo_del_plan(s), base = base,
                                              orden = .tarjetas_orden_del_plan(s))
      next
    }
    mapa <- .tarjetas_mapa(meta)
    for (r in names(mapa)) if (!is.null(mapa[[r]]) && is.list(s$payload[[r]])) {
      pedidos[[length(pedidos) + 1L]] <- list(v = .tarjetas_var_del_plan(list(payload = list(g = s$payload[[r]]))), opt = mapa[[r]],
                                              titulo = .tarjetas_titulo_del_plan(s, s$payload[[r]]), base = base,
                                              orden = .tarjetas_orden_del_plan(s, s$payload[[r]]))
    }
  }
  if (!length(pedidos) || is.null(fuente) || is.null(sig)) return(invisible(NULL))
  candidatas <- list()
  for (k in seq_along(pedidos)) {
    pd <- pedidos[[k]]; v <- pd$v
    if (is.null(v) || length(v$vars) != 1L || length(unlist(v$cruce))) next
    opt <- pd$opt
    r <- tryCatch(.tarjetas_calcular(fuente, v$vars, opt, list(tipo = "categorica"), sig), error = function(e) NULL)
    if (is.null(r) || !length(r$tarjetas)) next
    for (t in r$tarjetas) candidatas[[length(candidatas) + 1L]] <- list(t = t, r = r, pedido = k)
  }
  if (!length(candidatas)) return(invisible(NULL))
  el <- .tarjetas_lectura_elegir(candidatas)
  elegida <- el$firme; c95 <- el$fragil
  t95 <- c95$t
  r <- elegida$r
  # El gráfico de la pregunta del recuadro de 99%: todas sus categorías con el porcentaje del total.
  pd <- pedidos[[elegida$pedido]]
  totales <- tryCatch(.tarjetas_lectura_totales(fuente, pd$v$vars), error = function(e) NULL) %||% r$totales[r$filas]
  # Como lo dibuja el graficador: las opciones con su rótulo imprimible ("Otra" sale "Otros") y en el orden que declara
  # el gráfico (`orden_barras`: de mayor a menor o el del instrumento).
  # Si el gráfico no se puede armar, la figura sale solo con sus recuadros: el export no se cae por el ejemplo.
  grafico <- if (length(totales)) tryCatch(
    .fig_ejemplo_grafico(pd$titulo, .etiqueta_opcion_imprimible(names(totales)), totales, base = pd$base,
                         orden = if (identical(pd$orden, "mayor_menor")) "descendente" else "declarado",
                         conservar = .etiqueta_opcion_imprimible(c(elegida$t$fila, if (identical(c95$pedido, elegida$pedido)) t95$fila))),
    error = function(e) { message("[graficos] el gráfico de ejemplo de la lectura no se pudo armar: ", conditionMessage(e)); NULL })
  bases <- lapply(r$cruces, function(cr) {
    g <- r$grupos[r$grupos$cruce == cr, , drop = FALSE]
    list(cruce = unname(r$rotulos_cruce[cr]), grupos = g$etiqueta, n = g$n)
  })
  .tarjetas_estado$lectura <- list(tarjeta = elegida$t, tarjeta_95 = t95, grafico = grafico,
                                   rotulo_cruce_95 = if (is.null(c95)) NULL else unname(c95$r$rotulos_cruce[t95$cruce]), tipo = r$tipo, rotulo_cruce = unname(r$rotulos_cruce[elegida$t$cruce]),
                                   opcion = r$opcion, regla = sig$regla, cruces = unname(r$rotulos_cruce), bases = bases)
  invisible(NULL)
}

#' Número en letras hasta diez (la prosa del informe: «seis diferencias», «diez puntos»)
#' @keywords internal
.tarjetas_en_letras <- function(n) {
  l <- c("una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez")
  n <- suppressWarnings(as.integer(n)[1])
  if (!is.na(n) && n >= 1L && n <= 10L) l[n] else format(n)
}

#' Nivel de confianza del segundo nivel («95%» con alfa 0.05)
#' @keywords internal
.tarjetas_confianza <- function(regla) paste0(format(round(100 * (1 - (regla$alfa %||% 0.05)))), "%")

#' Textos de la lectura, desde la regla del estudio (una sola fuente para el PPT y el Word)
#' @keywords internal
.tarjetas_textos_lectura <- function(lectura) {
  regla <- lectura$regla; opt <- lectura$opcion; pub <- opt$publico %||% "personas encuestadas"
  umbral <- regla$umbral_puntos %||% 10
  aula <- .sig_nombre_conglomerado(regla$conglomerado)
  rao <- identical(regla$prueba, "rao_scott")
  bh <- identical(regla$correccion, "bh_informe")
  t <- lectura$tarjeta; g <- t$grupos
  cruces_txt <- paste(tolower(lectura$cruces), collapse = ", ")
  cruces_txt <- sub(", ([^,]+)$", " y \\1", cruces_txt)
  bases <- paste(vapply(lectura$bases, function(b) sprintf("%s: %s", b$cruce, paste(sprintf("%s %s", b$grupos, format(b$n, big.mark = ",")), collapse = ", ")), ""),
                 collapse = ". ")
  list(
    frase_ppt = "Además del gráfico general, se muestra un recuadro con los grupos que se diferencian del resto.",
    # El umbral, que antes iba en la frase, va con el método: la frase ya no lo dice y el lector lo necesita.
    metodo_ppt = sprintf("Diferencias de al menos %s puntos. %s con corrección de %s. Se muestran hasta %s diferencias por gráfico y las demás están en las tablas de cruces.",
                         format(umbral), if (rao) sprintf("Prueba de Rao-Scott por %s", aula) else "Prueba z de diferencia de proporciones",
                         if (bh) "Benjamini-Hochberg" else "Bonferroni", .tarjetas_en_letras(opt$max %||% .TARJETAS_MAX)),
    mayor = "Mayor que el resto", menor = "Menor que el resto",
    nivel_1 = "99% de confianza", nivel_2 = paste(.tarjetas_confianza(regla), "de confianza"),
    rotulo_total = paste("Total de", pub), rotulo_grupos = "Grupos que se diferencian del resto",
    parrafos_word = c(
      sprintf(paste0("Además del gráfico general, se muestra un recuadro con los grupos de %s que se diferencian del resto ",
                     "según %s. Cada recuadro presenta, en primer lugar, el resultado del total de %s y, debajo, los grupos ",
                     "cuyo resultado se diferencia del resto, como se muestra en la siguiente imagen."), pub, cruces_txt, pub),
      NA_character_,   # la imagen va aquí
      sprintf(paste0("Cada grupo se compara con el resto de %s y el recuadro indica si su porcentaje es mayor o menor. ",
                     "En el ejemplo, en \"%s\", el %s de %s frente al %s del total de %s. En %s, la proporción es de %s."),
              pub, t$fila, .tarjetas_pct(g$p[1]), g$etiqueta[1], t$cifra_total %||% .tarjetas_pct(t$total), pub,
              g$etiqueta[nrow(g)], .tarjetas_pct(g$p[nrow(g)])),
      sprintf(paste0("Una diferencia se presenta solo si cumple dos condiciones: alcanza al menos %s puntos porcentuales y ",
                     "es estadísticamente significativa. Para evaluarla se empleó %s, con %s. La imagen muestra ",
                     "cómo se presenta una diferencia que se confirma con un 99%% de confianza y una que se confirma con un %s. ",
                     "Estas últimas se comentan con una formulación prudente."),
              .tarjetas_en_letras(umbral),
              if (rao) sprintf("la prueba de Rao-Scott, que considera que las personas fueron encuestadas por %s", aula) else
                "una prueba z de diferencia de proporciones",
              if (bh) "la corrección de Benjamini-Hochberg sobre el conjunto de comparaciones del informe" else
                "la corrección de Bonferroni dentro de cada fila",
              .tarjetas_confianza(regla)),
      sprintf(paste0("No se muestran los grupos que no se diferencian del resto ni las diferencias menores de %s puntos. ",
                     "Cuando una pregunta no presenta diferencias, el gráfico no incluye recuadros. Si una pregunta presenta ",
                     "más de %s diferencias, se muestran las %s principales y las demás pueden consultarse en las tablas de ",
                     "cruces. Solo se comparan grupos de al menos %s %s%s. Las bases de cada grupo son las siguientes. %s."),
              .tarjetas_en_letras(umbral), .tarjetas_en_letras(opt$max %||% .TARJETAS_MAX),
              .tarjetas_en_letras(opt$max %||% .TARJETAS_MAX), format(regla$base_minima %||% 30), pub,
              if (rao) sprintf(" y %s %ss", format(regla$conglomerados_minimos %||% 8L), aula) else "", bases)
    )
  )
}

# ---- PPT ------------------------------------------------------------------------------------------------------------

#' Backend nativo con zoom y desplazamiento (la tarjeta ampliada de la lámina de lectura)
#' @keywords internal
.lam_tarjeta_backend_zoom <- function(lz, z = 1, ox = 0, oy = 0) {
  list(
    rect = function(l, t, w, h, fill = NULL, borde = NULL, pt = 0.75, punteado = FALSE, radio = 0, nombre = "tarjeta:caja") {
      .lam_forma_borde(lz, ox + l * z, oy + t * z, w * z, h * z, fill = fill, borde = borde, borde_pt = pt * z, punteado = punteado,
                       geom = if (radio > 0) "roundRect" else "rect", radio = radio * z, nombre = nombre)
    },
    txt = function(s, l, t, w, h, size, color, bold = FALSE, align = "left", nombre = "tarjeta:texto", una_linea = FALSE) {
      .lam_txt(lz, s, ox + l * z - 0.1, oy + t * z - 0.05, w * z + 0.2, h * z + 0.1, size * z, color, bold = bold, align = align,
               nombre = nombre, una_linea = una_linea)
    },
    tri = function(x, yc, dir, fragil) .lam_tarjeta_triangulo(lz, ox + x * z, oy + yc * z, dir, fragil, alto = 0.075 * z)
  )
}

#' Muestra de un nivel para la leyenda: cajita con su barra y su triángulo
#' @keywords internal
.lam_tarjeta_muestra <- function(lz, x, y, fragil) {
  .lam_forma_borde(lz, x, y, 0.55, 0.28, fill = .std_color(if (fragil) "tarjeta_fondo_95" else "tarjeta_fondo"),
                   borde = .std_color(if (fragil) "tarjeta_borde_95" else "tarjeta_borde"), borde_pt = if (fragil) 1.05 else 0.75,
                   punteado = fragil, geom = "roundRect", radio = 0.05, nombre = "lectura:muestra")
  .lam_caja(lz, x + 0.08, y + 0.095, 0.25, 0.09, .std_color(if (fragil) "tarjeta_barra_95" else "azul"), nombre = "lectura:muestra:barra")
  .lam_tarjeta_triangulo(lz, x + 0.38, y + 0.14, "up", fragil, alto = 0.08)
}

#' Lámina «Cómo leer las diferencias entre grupos» con la tarjeta de ejemplo (calco de `lectura()` de la maqueta)
#' @keywords internal
.lam_laminas_tarjetas_lectura <- function(doc, titulo, lectura, layout, master, por_lamina = function(doc) doc) {
  tx <- .tarjetas_textos_lectura(lectura)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = "Cómo leer este informe")
  lz <- .lam_lienzo()
  W <- .std_geom("ancho"); ML <- .std_geom("margen_izq")
  .lam_txt(lz, tx$frase_ppt, ML - 0.02, 1.4, W - 2 * ML, 0.6, 16, azul, nombre = "lectura:definicion")
  # La figura de lectura (graficos_tarjetas_lectura_figura.R): un gráfico del informe y, a su lado, sus recuadros de 99% y
  # de 95% de confianza, cada uno con su rótulo.
  M <- .tarjetas_lectura_figura_medidas(lectura, "horizontal")
  y_top <- 2.0; y_fin <- 6.2
  Z <- min(1.25, (W - 2 * ML) / M$w, (y_fin - y_top) / M$h)
  .tarjetas_lectura_figura(.tarjetas_lectura_mk_ppt(lz), lectura, "horizontal", Z = Z, X0 = (W - M$w * Z) / 2,
                           Y0 = y_top + max(0, (y_fin - y_top - M$h * Z) / 2))
  .lam_txt(lz, tx$metodo_ppt, 0.48, 6.4, .std_geom("ancho") - 0.98, 0.3, 9.5, suave, align = "center", nombre = "lectura:metodo")
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:lectura_diferencias")
  list(doc = por_lamina(doc), partes = 1L)
}

#' Gancho del motor sobre la lámina de texto «Cómo leer las diferencias» (desde `.nresp_colocar`)
#'
#' Con una lectura vigente, la lámina de texto que el motor acaba de agregar se cambia por la nativa. Lee la lámina en
#' curso del entorno del motor (`reporte_ppt_plan` está congelado).
#' @keywords internal
.tarjetas_lectura_colocar <- function(doc, solo_lista, env) {
  if (isTRUE(solo_lista) || is.null(doc) || !is.environment(env)) return(doc)
  lectura <- .tarjetas_lectura_vigente()
  if (is.null(lectura)) return(doc)
  if (!identical(get0("stype", envir = env, inherits = FALSE), "text_slide")) return(doc)
  titulo <- get0("title_slide", envir = env, inherits = FALSE)
  if (!.tarjetas_lectura_es(titulo)) return(doc)
  contrato <- get0("PPT_CONTRACT", envir = env, inherits = FALSE)
  layout <- (contrato$slide_1 %||% list())$layout %||% "Graficos2"
  master <- get0("master", envir = env, inherits = FALSE) %||% "Office Theme"
  por <- get0(".add_partner_footer_logo", envir = env, inherits = FALSE)
  doc <- officer::remove_slide(doc, index = length(doc))
  .lam_laminas_tarjetas_lectura(doc, as.character(titulo)[1], lectura, layout, master,
                                por_lamina = if (is.function(por)) por else function(d) d)$doc
}
