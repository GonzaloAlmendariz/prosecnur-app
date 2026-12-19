# La lectura de las tarjetas de diferencias, una sola vez por informe (ADR 0129, propuesta P08 §5, versión 6)
# ======================================================================================================
#
# Las láminas con tarjetas no llevan nota de significancia: solo base y fuente (Gonzalo, 2026-11-03: «innecesario
# cuando ya se definió al inicio»). La lectura se explica una vez:
#
#   - PPT: la lámina "Cómo leer las diferencias entre grupos" del plan pasa al formato de "Cómo leer las escalas":
#     antetítulo "CÓMO LEER ESTE INFORME", una frase, la figura de lectura (graficos_tarjetas_lectura_figura.R: un gráfico
#     de ejemplo pequeño y, debajo, los recuadros de 99% y de 95% de confianza) y el método en una línea;
#   - Word: el apartado "Pautas para la lectura del informe", en prosa justificada, con la misma figura "como se
#     muestra en la siguiente imagen" (formato de los informes de Pulso: Acreditación Derecho y AMDT 2026).
#
# El ejemplo es FICTICIO y fijo (`.tarjetas_lectura_ejemplo`): no es un resultado del estudio y su base lo dice. La
# lectura se prepara en el worker del export (`.sig_plan_como_leer`), que tiene la base y la regla del estudio para la
# prosa del Word, y vive en el proceso mientras dura el export.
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

#' Prepara la lectura del informe y la deja vigente para la lámina y el Word
#'
#' Recorre las láminas que piden tarjetas (de una sola pregunta, sin cruce): si alguna las tiene, hay lectura. La figura
#' usa el ejemplo ficticio de `.tarjetas_lectura_ejemplo()`, no un resultado del estudio; del estudio salen la regla, los
#' cruces y las bases de cada grupo, que van en la prosa del Word. Sin láminas con tarjetas, o sin fuente, no hay lectura
#' y la lámina sigue con su texto de siempre.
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
    if (!is.null(opt)) { pedidos[[length(pedidos) + 1L]] <- list(v = .tarjetas_var_del_plan(s), opt = opt); next }
    mapa <- .tarjetas_mapa(meta)
    for (r in names(mapa)) if (!is.null(mapa[[r]]) && is.list(s$payload[[r]])) {
      pedidos[[length(pedidos) + 1L]] <- list(v = .tarjetas_var_del_plan(list(payload = list(g = s$payload[[r]]))), opt = mapa[[r]])
    }
  }
  if (!length(pedidos) || is.null(fuente) || is.null(sig)) return(invisible(NULL))
  candidatas <- list()
  for (pd in pedidos) {
    v <- pd$v
    if (is.null(v) || length(v$vars) != 1L || length(unlist(v$cruce))) next
    opt <- pd$opt
    r <- tryCatch(.tarjetas_calcular(fuente, v$vars, opt, list(tipo = "categorica"), sig), error = function(e) NULL)
    if (is.null(r) || !length(r$tarjetas)) next
    for (t in r$tarjetas) candidatas[[length(candidatas) + 1L]] <- list(t = t, r = r)
  }
  if (!length(candidatas)) return(invisible(NULL))
  # Del estudio solo salen los cruces y sus bases: los de la pregunta con la diferencia más clara (dos grupos al 99%).
  ok <- vapply(candidatas, function(x) !isTRUE(x$t$fragil) && !isTRUE(x$t$sin_diferencias) && nrow(x$t$grupos) == 2L &&
                 !anyNA(x$t$grupos$dir), logical(1))
  brecha <- vapply(candidatas, function(x) x$t$brecha, numeric(1))
  r <- candidatas[[order(!ok, -brecha)[1]]]$r
  ej <- .tarjetas_lectura_ejemplo(sig$regla)
  bases <- lapply(r$cruces, function(cr) {
    g <- r$grupos[r$grupos$cruce == cr, , drop = FALSE]
    list(cruce = unname(r$rotulos_cruce[cr]), grupos = g$etiqueta, n = g$n)
  })
  .tarjetas_estado$lectura <- c(ej, list(opcion = r$opcion, regla = sig$regla, cruces = unname(r$rotulos_cruce), bases = bases))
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
  rao <- .sig_por_conglomerado(regla)
  diseno <- identical(regla$prueba, "rao_scott") && !rao
  sin_prueba <- .sig_sin_prueba(regla)
  bh <- identical(regla$correccion, "bh_informe")
  t <- lectura$tarjeta; g <- t$grupos
  cruces_txt <- paste(tolower(lectura$cruces), collapse = ", ")
  cruces_txt <- sub(", ([^,]+)$", " y \\1", cruces_txt)
  bases <- paste(vapply(lectura$bases, function(b) sprintf("%s: %s", b$cruce, paste(sprintf("%s %s", b$grupos, format(b$n, big.mark = ",")), collapse = ", ")), ""),
                 collapse = ". ")
  list(
    frase_ppt = "Además del gráfico general, se muestra un recuadro con los grupos que se diferencian del resto.",
    # El umbral, que antes iba en la frase, va con el método: la frase ya no lo dice y el lector lo necesita.
    metodo_ppt = if (sin_prueba) {
      sprintf("Diferencias de al menos %s puntos, sin prueba de significancia (la muestra no es aleatoria). Se muestran hasta %s diferencias por gráfico y las demás están en las tablas de cruces.",
              format(umbral), .tarjetas_en_letras(opt$max %||% .TARJETAS_MAX))
    } else {
      sprintf("Diferencias de al menos %s puntos. %s con corrección de %s. Se muestran hasta %s diferencias por gráfico y las demás están en las tablas de cruces.",
              format(umbral), if (rao) sprintf("Prueba de Rao-Scott por %s", aula) else if (diseno) "Prueba con la varianza del diseño" else "Prueba z de diferencia de proporciones",
              if (bh) "Benjamini-Hochberg" else "Bonferroni", .tarjetas_en_letras(opt$max %||% .TARJETAS_MAX))
    },
    mayor = "Mayor que el resto", menor = "Menor que el resto",
    nivel_1 = "99% de confianza", nivel_2 = paste(.tarjetas_confianza(regla), "de confianza"),
    rotulo_total = paste("Total de", pub), rotulo_grupos = "Grupos que se diferencian del resto",
    parrafos_word = c(
      sprintf(paste0("Además del gráfico general, se muestra un recuadro con los grupos de %s que se diferencian del resto ",
                     "según %s. Cada recuadro presenta, en primer lugar, el resultado del total de %s y, debajo, los grupos ",
                     "cuyo resultado se diferencia del resto, como se muestra en la siguiente imagen."), pub, cruces_txt, pub),
      NA_character_,   # la imagen va aquí
      # El ejemplo es ficticio: la prosa lo dice y lee sus cifras, no las del estudio.
      sprintf(paste0("Cada grupo se compara con el resto de %s y el recuadro indica si su porcentaje es mayor o menor. ",
                     "En el ejemplo, que usa cifras ficticias, en \"%s\" el grupo \"%s\" alcanza %s frente al %s del total, ",
                     "y el grupo \"%s\", %s."),
              pub, t$fila, g$etiqueta[1], .tarjetas_pct(g$p[1]), t$cifra_total %||% .tarjetas_pct(t$total),
              g$etiqueta[nrow(g)], .tarjetas_pct(g$p[nrow(g)])),
      if (sin_prueba) sprintf(paste0("Una diferencia se presenta cuando alcanza al menos %s puntos porcentuales. Como la ",
                     "muestra no es aleatoria, no se aplica una prueba de significancia: la diferencia describe a las ",
                     "personas encuestadas y no se generaliza a la población."), .tarjetas_en_letras(umbral)) else
      sprintf(paste0("Una diferencia se presenta solo si cumple dos condiciones: alcanza al menos %s puntos porcentuales y ",
                     "es estadísticamente significativa. Para evaluarla se empleó %s, con %s. La imagen muestra ",
                     "cómo se presenta una diferencia que se confirma con un 99%% de confianza y una que se confirma con un %s. ",
                     "Estas últimas se comentan con una formulación prudente."),
              .tarjetas_en_letras(umbral),
              if (rao) sprintf("la prueba de Rao-Scott, que considera que las personas fueron encuestadas por %s", aula) else
                if (diseno) "una prueba con la varianza del diseño de la muestra" else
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
  .lam_txt(lz, tx$frase_ppt, ML - 0.02, 1.4, W - 2 * ML, 0.7, .std_pt("lectura"), azul, nombre = "lectura:definicion")   # 18 pt: ronda 2 de CCSS 2026
  # La figura de lectura (graficos_tarjetas_lectura_figura.R): un ejemplo ficticio con su gráfico general pequeño y, como
  # pieza principal, los recuadros de 99% y de 95% de confianza, todo sobre el eje central de la lámina.
  M <- .tarjetas_lectura_figura_medidas(lectura)
  y_top <- 2.1; y_fin <- 6.6   # bajo la definición de dos líneas a 18 pt
  Z <- min(1.15, (W - 2 * ML) / M$w, (y_fin - y_top) / M$h)
  .tarjetas_lectura_figura(.tarjetas_lectura_mk_ppt(lz), lectura, Z = Z, X0 = (W - M$w * Z) / 2,
                           Y0 = y_top + max(0, (y_fin - y_top - M$h * Z) / 2))
  .lam_txt(lz, tx$metodo_ppt, 0.48, 6.72, .std_geom("ancho") - 0.98, 0.3, 9.5, suave, align = "center", nombre = "lectura:metodo")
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
