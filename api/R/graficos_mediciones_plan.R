# =============================================================================
# graficos_mediciones_plan.R: "Resultado por medición" (ADR 0171), la quinta forma de Síntesis
# =============================================================================
#
# Columnas por medición, un panel por público (o por pregunta, si el gráfico muestra un solo público). Las mediciones
# anteriores van en un tono claro y la actual en el azul de la casa. Los datos salen de `.med_tabla()`; el dibujo nativo
# está en lamina_mediciones.R y el de respaldo, que usa el Word, en `graficar_sintesis_anios()`.

#' Resultado por medición: columnas por medición y un panel por público
#'
#' Las mediciones anteriores se agregan en Informe, "Mediciones anteriores". Una pregunta con varios públicos lleva un
#' panel por público; varias preguntas con un solo público, un panel por pregunta. De una pregunta que admite varias
#' respuestas se comparan varias con un solo público, una por panel: no se suman.
#'
#' @inheritParams p_sintesis_premisas
#' @param espacios_vacios `TRUE`: una medición sin dato o que no se compara conserva su lugar y lo dice.
#' @param texto_sin_dato,texto_no_compara Lo que se escribe en ese lugar.
#' @param casos_medicion `TRUE`: los casos de cada medición bajo su año, en lugar de los de la actual bajo el público.
#' @param nota_mediciones `TRUE`: el pie dice los casos de cada medición, cuál no se compara y por qué.
#' @param texto_nota_mediciones Texto que reemplaza esa nota.
#' @param pocos_casos,casos_minimos Trato de las columnas con pocos casos: "igual", "gris" u "ocultar", y desde cuántos.
#' @param publicos Públicos con panel, por su clave (`base` o `base|variable=código`) o su nombre. Vacío: los que muestra el informe.
#' @param rotulo_panel Encabezado cuando el gráfico tiene un solo panel. Vacío: el nombre del público, y ninguno si es el total.
#' @export
p_sintesis_anios <- function(vars,
                             corte,
                             corte_etiqueta = NULL,
                             espacios_vacios = TRUE,
                             texto_sin_dato = NULL,
                             texto_no_compara = NULL,
                             casos_medicion = FALSE,
                             nota_mediciones = TRUE,
                             texto_nota_mediciones = NULL,
                             rotulo_panel = NULL,
                             pocos_casos = NULL,
                             casos_minimos = NULL,
                             titulo = NULL,
                             overrides = list(),
                             base = list(),
                             filtros = list(),
                             publicos = NULL) {
  fn <- "p_sintesis_anios()"
  publicos <- trimws(as.character(unlist(publicos, use.names = FALSE)))
  if (length(.ppt_norm_filters(filtros))) {
    .plan_spec_abort(fn, ": no admite filtros, porque las mediciones anteriores son de todos los casos de cada público.")
  }
  .sintesis_elemento("anios", fn, vars, corte, corte_etiqueta, titulo, overrides, base, filtros, list(
    espacios_vacios = !isFALSE(espacios_vacios), texto_sin_dato = .sintesis_texto(texto_sin_dato),
    texto_no_compara = .sintesis_texto(texto_no_compara), casos_medicion = isTRUE(casos_medicion),
    nota_mediciones = !isFALSE(nota_mediciones), texto_nota_mediciones = .sintesis_texto(texto_nota_mediciones),
    rotulo_panel = .sintesis_texto(rotulo_panel), publicos = unique(publicos[!is.na(publicos) & nzchar(publicos)]), opciones = .cgr_opciones(.CGR_OPCIONES_MEDICIONES, environment(), fn)
  ))
}

#' Nota de las mediciones que no se comparan: el año y la causa registrada, sin interpretar el resultado
#' @param dibujadas Mediciones con lugar en el gráfico: de otra, la nota dice que no se incluye.
#' @keywords internal
.med_nota <- function(variables, corte, sources, informe, dibujadas = NULL) {
  med <- informe$mediciones; out <- character(0)
  unidades <- .med_unidades(variables, corte, .med_preguntas(sources, .med_bases_anteriores(med)), med)
  # Las entradas que dan alguna cifra: los públicos de una respuesta pueden leerse de distintas.
  fuentes <- function(u, a) { f <- lapply(unique(vapply(a$cifras, function(c_) as.character(c_$publico), "")), function(k) .med_fuente(u, a, k)); f[!duplicated(vapply(f, function(x) x$q$id, ""))] }
  for (a in med$anteriores) for (u in unidades) for (f in fuentes(u, a)) {
    p <- u$pregunta; q <- f$q; cel <- f$cifras; d <- (a$detalles %||% list())[[q$id]]
    if (!length(cel) || !identical(.med_comparabilidad(q, p, d, cel)$estado, "no_comparable")) next
    n_act <- sum(p$opciones$sustantiva)
    causa <- if (identical(p$tipo, "una") && !is.null(d$opciones) && d$opciones != n_act) sprintf("la escala tenía %d opciones", d$opciones) else "las respuestas no son equivalentes"
    # Con varias preguntas o respuestas, la nota dice de cuál es.
    de <- if (length(unidades) > 1L) sprintf(", \"%s\"", if (nzchar(q$rotulo) || !identical(u$item, u$variable)) u$rotulo else p$rotulo) else ""
    out <- c(out, sprintf("%s%s%s: %s.", a$rotulo, de, if (is.null(dibujadas) || a$rotulo %in% dibujadas) "" else " no se incluye", causa))
  }
  paste(unique(out), collapse = " ")
}

#' Casos en el pie: con un panel, los de cada medición; con varios, de qué medición es el "N" de cada uno
#' @keywords internal
.med_nota_casos <- function(datos) {
  act <- as.character(datos$medicion[datos$actual][1])
  d <- datos[datos$estado == "cifra" & is.finite(datos$n), , drop = FALSE]
  if (length(unique(datos$panel)) > 1L || !any(!d$actual)) return(sprintf("N corresponde a %s.", act))
  d <- d[order(d$medicion), , drop = FALSE]
  p <- sprintf("%s en %s", format(d$n, big.mark = ",", trim = TRUE), d$medicion); k <- length(p)
  sprintf("Casos: %s.", if (k < 2L) p else paste(paste(p[-k], collapse = ", "), "y", p[k]))
}

#' @keywords internal
.render_sintesis_anios <- function(el, preset_args = list()) {
  sources <- .sintesis_fuentes("anios"); informe <- .informe_vigente() %||% list()
  el$vars <- .refs_con_su_base(el$vars, sources)
  variables <- unique(vapply(el$vars, function(r) .graficos_ref_parts(r)$name, ""))
  if ("*" %in% variables) stop_api(400, "E_MEDICIONES_PREGUNTA", "El resultado por medición necesita la pregunta: no admite todas las de una base.")
  preg <- .med_preguntas(sources, .med_bases_anteriores(informe$mediciones))
  for (r in as.list(el$vars)) {
    p <- .graficos_ref_parts(r); q <- preg[[p$name]]
    if (nzchar(p$source %||% "") && !is.null(q) && !p$source %in% q$bases) {
      stop_api(400, "E_MEDICIONES_PREGUNTA", sprintf("%s es otra pregunta en la base \"%s\": no se compara con la de las demás.", p$name, p$source))
    }
  }
  # Los paneles son los públicos de las bases que nombra la lámina: los mismos que cuenta la base del pie.
  datos <- .med_tabla(variables, el$corte, sources, informe, .sintesis_decimales(el, preset_args, "anios"), .refs_bases_nombradas(el$vars), el$publicos)
  n_pub <- length(unique(datos$clave)); n_preg <- length(unique(datos$item))
  if (n_pub > 1L && n_preg > 1L) {
    stop_api(400, "E_MEDICIONES_PANELES",
             sprintf("El gráfico tiene %d %s y %d públicos: con más de una, se elige un solo público.", n_preg,
                     if (n_preg > length(variables)) "respuestas" else "preguntas", n_pub),
             details = list(preguntas = n_preg, publicos = n_pub))
  }
  datos$panel <- factor(if (n_preg > 1L) datos$rotulo else datos$publico, levels = unique(if (n_preg > 1L) datos$rotulo else datos$publico))
  if (isFALSE(el$espacios_vacios)) {
    con <- unique(as.character(datos$medicion[datos$estado == "cifra"]))
    datos <- datos[as.character(datos$medicion) %in% con, , drop = FALSE]
    datos$medicion <- droplevels(datos$medicion)
  }
  nota <- if (isFALSE(el$nota_mediciones)) "" else el$texto_nota_mediciones %||%
    trimws(paste(if (!isTRUE(el$casos_medicion)) .med_nota_casos(datos), .med_nota(variables, el$corte, sources, informe, levels(datos$medicion))))
  base_preset <- if (length(preset_args)) preset_args else .ola4_preset("sintesis_anios")
  args <- utils::modifyList(
    list(data = datos, indicador = if (n_preg > length(variables) && !nzchar(trimws(el$corte_etiqueta %||% ""))) .INDICADOR_CADA_RESPUESTA else .corte_indicador(el, sources$inst_sources), texto_sin_dato = el$texto_sin_dato %||% "Sin dato",
         texto_no_compara = el$texto_no_compara %||% "No se compara", casos_medicion = isTRUE(el$casos_medicion), nota = nota, opciones = el$opciones %||% list(),
         rotulo_panel = if (nlevels(datos$panel) == 1L) el$rotulo_panel %||% (if (n_preg == 1L && isTRUE(datos$total[1])) "") else NULL,
         titulo = el$title_slide),
    utils::modifyList(as.list(base_preset %||% list()), as.list(el$overrides %||% list())))
  p <- do.call(graficar_sintesis_anios, .keep_formals(graficar_sintesis_anios, args, contexto = "graficar_sintesis_anios"))
  # En la lámina la nota va en el pie; en el Word, bajo la figura: ahí se dibuja sin su texto inferior.
  pie <- attr(p, "pulso_espec")$pie_mediciones
  if (isTRUE(el$.word_render) && nzchar(pie)) attr(p, "note_outside") <- pie
  p
}

#' Resultado por medición: columnas por medición, un panel por público
#'
#' @param data Una fila por (panel, medicion) con `panel`, `medicion` (factor, en orden), `actual`, `valor` (0 a 100), `n` y
#'   `estado` ("cifra", "sin_dato" o "no_se_compara").
#' @param color_actual,color_anterior Colores de la medición actual y de las anteriores.
#' @inheritParams graficar_sintesis_premisas
#' @param texto_sin_dato,texto_no_compara Lo que se escribe donde no hay columna.
#' @param casos_medicion `TRUE` pone los casos bajo cada medición.
#' @param nota Nota de las mediciones, para el pie.
#' @param opciones Trato de los pocos casos (`pocos_casos`, `casos_minimos`), como lo devuelve `.cgr_opciones()`.
#' @param rotulo_panel Encabezado del único panel: `NULL`, el nombre del público; `""`, sin encabezado.
#' @family graficador
#' @export
graficar_sintesis_anios <- function(data, indicador = "Top Two Box", valores_decimales = 0L, color_actual = NULL,
                                    color_anterior = NULL, texto_sin_dato = "Sin dato", texto_no_compara = "No se compara",
                                    casos_medicion = FALSE, nota = "", rotulo_panel = NULL, titulo = NULL, subtitulo = NULL, nota_pie = NULL,
                                    font_family = "Arial", ancho = NULL, alto = NULL, opciones = list()) {
  d <- data; dec <- .sintesis_dec(valores_decimales); paneles <- levels(d$panel); med <- levels(d$medicion)
  d$texto <- ifelse(d$estado == "cifra", .pulso_fmt_pct_half_up(d$valor, dec, escala = 1), ifelse(d$estado == "sin_dato", texto_sin_dato, texto_no_compara))
  # Las columnas con pocos casos van aparte solo si el analista lo pide; sin cifra, su lugar queda en blanco y el pie dice por qué.
  d$poco <- d$estado == "cifra" & is.finite(d$n) & d$n < .cgr_valor(opciones, "casos_minimos") & !identical(.cgr_valor(opciones, "pocos_casos"), "igual")
  if (identical(.cgr_valor(opciones, "pocos_casos"), "ocultar")) { d$texto[d$poco] <- ""; d$valor[d$poco] <- NA_real_; d$estado[d$poco] <- "pocos_casos" }
  azul <- color_actual %||% .std_color("azul"); claro <- color_anterior %||% .med_color_anterior()
  casos <- .lam_n_texto
  act <- d[d$actual, , drop = FALSE]; n_panel <- act$n[match(paneles, act$panel)]
  d$casos <- casos(d$n)
  espec <- list(version = "sintesis_anios/1", tipo = "sintesis_anios", publicos = paneles, nombres = if (length(paneles) == 1L) rotulo_panel %||% paneles else paneles, items = med, rotulos = med,
                celdas = data.frame(publico = as.character(d$panel), item = as.character(d$medicion), valor = d$valor, texto = d$texto,
                                    estado = d$estado, actual = d$actual, casos = d$casos, poco = d$poco, stringsAsFactors = FALSE),
                casos = casos(n_panel), casos_medicion = isTRUE(casos_medicion), colores = c(actual = azul, anterior = claro, poco_actual = .std_color("no_sustantivo"), poco_anterior = .std_color("filete")),
                indicador = indicador, decimales = dec, vacios = data.frame(), pie_mediciones = .lam_unir_base(nota, .cgr_nota_pocos(opciones, any(d$poco))))
  # En el Word los paneles van más juntos que en la lámina: con cinco mediciones, dos por fila.
  filas <- .med_filas(length(paneles), length(med), columnas = if (isTRUE(casos_medicion)) 8 else 14)
  cab <- stringr::str_wrap(espec$nombres, max(14, floor(76 / ceiling(length(paneles) / filas))))
  if (!isTRUE(casos_medicion) && any(nzchar(espec$nombres))) cab <- trimws(ifelse(nzchar(espec$casos), paste0(cab, "\n", espec$casos), cab))
  d$cab <- factor(cab[as.integer(d$panel)], levels = cab)
  # Cada columna tiene su propio rótulo de eje: así lleva los casos de su medición y todas las filas dicen el año.
  d <- d[order(d$panel, d$medicion), , drop = FALSE]; eje <- paste(as.integer(d$panel), d$medicion, sep = "\r")
  d$eje <- factor(eje, levels = eje)
  rotulos <- stats::setNames(if (isTRUE(casos_medicion)) trimws(paste0(d$medicion, "\n", d$casos)) else as.character(d$medicion), eje)
  d$tono <- paste0(ifelse(d$poco, "poco_", ""), ifelse(d$actual, "actual", "anterior"))   # en gris, la actual sigue más oscura que las anteriores
  hay <- d[d$estado == "cifra", , drop = FALSE]; falta <- d[d$estado != "cifra", , drop = FALSE]
  pie <- paste(c(.sintesis_nota(indicador, data.frame(), nota_pie), if (nzchar(espec$pie_mediciones)) espec$pie_mediciones), collapse = " ")
  p <- ggplot2::ggplot(d, ggplot2::aes(x = .data$eje, y = .data$valor)) +
    ggplot2::geom_blank(ggplot2::aes(y = 0)) +
    ggplot2::geom_col(data = hay, ggplot2::aes(fill = .data$tono), width = 0.84) +
    ggplot2::geom_text(data = hay, ggplot2::aes(label = .data$texto, fontface = ifelse(.data$actual, "bold", "plain")), vjust = -0.5,
                       size = .sintesis_pt(.SINTESIS_PT_CIFRA), colour = ifelse(hay$poco, .std_color("texto_suave"), .std_color("azul")), family = font_family) +
    ggplot2::scale_fill_manual(values = espec$colores, guide = "none") +
    ggplot2::scale_x_discrete(labels = function(x) unname(rotulos[x])) +
    ggplot2::scale_y_continuous(limits = c(0, 118), expand = c(0, 0)) +
    ggplot2::facet_wrap(ggplot2::vars(.data$cab), nrow = filas, drop = FALSE, scales = "free_x") +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = .sintesis_nota_partida(pie, .sintesis_medida(ancho, .SINTESIS_ANCHO_IN))) +
    .sintesis_tema(font_family) +
    ggplot2::theme(axis.text.y = ggplot2::element_blank(), axis.text.x = ggplot2::element_text(colour = .std_color("azul"), size = 10),
                   strip.text = ggplot2::element_text(colour = .std_color("azul"), face = "bold", size = 11, hjust = 0, vjust = 1),
                   panel.spacing.x = grid::unit(16, "pt"))
  if (nrow(falta)) {
    falta$texto <- stringr::str_wrap(falta$texto, 9)
    p <- p + ggplot2::geom_text(data = falta, ggplot2::aes(y = 2, label = .data$texto), vjust = 0, lineheight = 0.9,
                                size = .sintesis_pt(8.5), colour = .std_color("texto_suave"), family = font_family, fontface = "italic")
  }
  attr(p, "pulso_espec") <- espec
  attr(p, "alto_word") <- 0.3 + filas * if (isTRUE(casos_medicion)) 1.9 else 1.7
  p + ggplot2::coord_cartesian(clip = "off")   # la cifra de una columna de 100 % no se corta
}

#' Tono claro de las mediciones anteriores
#' @keywords internal
.med_color_anterior <- function() .lam_aclarar(.std_color("azul"), 0.7)

#' Filas de paneles: una mientras cada columna tenga ancho para su cifra; si no, dos o más
#' @keywords internal
.med_filas <- function(paneles, mediciones, columnas = 22) {
  por_fila <- max(1L, min(6L, floor(columnas / max(1L, mediciones))))
  as.integer(ceiling(paneles / por_fila))
}
