# =============================================================================
# graficos_mapa_resultado_lugar.R: el "Mapa de un resultado por área" sobre la pregunta de lugar del estudio
# =============================================================================
#
# El mapa de resultado nació para los distritos de Lima y Callao con clases fijas (55, 65 y 75 %). Con la pregunta de
# lugar marcada (territorio_estudio.R) se dibuja en el nivel y el recorte que se pidan, con la cartografía del Dashboard
# (graficos_mapa_cartografia.R), y las clases salen de los datos si el plan no escribe sus cortes.
#
# Los papeles no se invierten: el resultado es una pregunta del estudio y el lugar es la pregunta marcada como lugar. Sin
# lugar elegido se usa la pregunta de lugar del estudio si hay una sola.

#' El lugar del mapa de resultado: el elegido o la pregunta de lugar del estudio
#' @return `el` con `cruces` resuelto, o con `nulo` (el aviso de la lámina).
#' @keywords internal
.mapa_resultado_elegir_lugar <- function(el, data_sources, instrument_sources) {
  partes <- .graficos_ref_parts(el$var)
  fuente <- if (nzchar(partes$source %||% "")) partes$source else if (length(data_sources) == 1L) names(data_sources)[[1]] else NA_character_
  inst <- if (!is.na(fuente)) instrument_sources[[fuente]] else NULL
  lugares <- if (is.null(inst)) list() else territorio_estudio_lugares(inst)
  rot <- .mapa_pregunta_rotulo(el$var)
  if (!is.null(el$cruces)) {
    lugar_partes <- .graficos_ref_parts(el$cruces)
    if (partes$name %in% names(lugares) && !lugar_partes$name %in% names(lugares)) {
      el$nulo <- sprintf(paste0("mapa_resultado: \"%s\" es la pregunta de lugar y \"%s\" no lo es. El resultado va en \"Pregunta del ",
                                "resultado\" y el lugar en \"Lugar\"."), rot, .mapa_pregunta_rotulo(el$cruces))
    }
    return(el)
  }
  if (is.na(fuente)) {
    el$nulo <- "mapa_resultado: con varias bases, la pregunta del resultado lleva su base."
    return(el)
  }
  candidatos <- setdiff(names(lugares), partes$name)
  if (partes$name %in% names(lugares) && !length(candidatos)) {
    el$nulo <- sprintf(paste0("mapa_resultado: \"%s\" es la pregunta de lugar del estudio. El mapa de un resultado pinta otra pregunta ",
                              "en cada área; para contar encuestados por área va el \"Mapa de encuestados por área\"."), rot)
    return(el)
  }
  if (!length(candidatos)) {
    el$nulo <- paste0("mapa_resultado: el estudio no tiene una pregunta de lugar marcada. Márcala en Formularios o en Procesamiento ",
                      "(Analítica, Lugares del estudio), con el código del INEI de cada opción.")
    return(el)
  }
  if (length(candidatos) > 1L) {
    el$nulo <- sprintf("mapa_resultado: el estudio tiene %d preguntas de lugar (%s). Elige una en \"Lugar\".", length(candidatos),
                       paste(sprintf("\"%s\"", candidatos), collapse = ", "))
    return(el)
  }
  el$cruces <- if (nzchar(partes$source %||% "")) paste0(partes$source, "$", candidatos[[1]]) else candidatos[[1]]
  el
}

#' Polígonos de un `sf` como data.frame `x`, `y`, `group`, `fill` (la capa de `.lam_mapa_gg`)
#' @keywords internal
.mapa_sf_poligonos <- function(areas, fill) {
  if (is.null(areas) || !nrow(areas)) return(data.frame(x = numeric(0), y = numeric(0), group = character(0), fill = character(0)))
  co <- as.data.frame(sf::st_coordinates(sf::st_cast(sf::st_geometry(areas), "MULTIPOLYGON")))
  # L3 es la geometría (el área), L2 el polígono y L1 el anillo.
  grupo <- paste(co$L3, co$L2, co$L1, sep = "-")
  data.frame(x = co$X, y = co$Y, group = grupo, fill = fill[co$L3], stringsAsFactors = FALSE)
}

#' Especificación del mapa de resultado sobre una cartografía por nivel (forma "resultado" de mapa/1)
#'
#' @param filas De `.mapa_resultado_calcular()`, por opción de la pregunta de lugar (con `num` y `den` ponderados).
#' @param ubigeos Código de la opción -> ubigeo (`territorio_estudio_ubigeos`).
#' @param cortes Límites de las clases en puntos porcentuales, o NULL para sacarlos de los datos.
#' @return La espec, con `carto` y `area` para la lámina nativa, o NULL sin cartografía.
#' @keywords internal
.espec_mapa_resultado_lugar <- function(filas, carto, ubigeos, cortes = NULL, min_n = 30L, indicador = character(0), ponderado = FALSE) {
  if (is.null(carto)) return(NULL)
  filas <- .mapa_casar_por_ubigeo(filas, ubigeos, carto)
  # Varias opciones pueden caer en la misma área (distritos sumados en su provincia): se suman casos y pesos.
  con <- filas[!is.na(filas$clave), , drop = FALSE]
  claves <- unique(con$clave)
  areas_df <- if (length(claves)) {
    do.call(rbind, lapply(claves, function(k) {
      f <- con[con$clave == k, , drop = FALSE]
      data.frame(clave = k, n = sum(f$n), num = sum(f$num), den = sum(f$den),
                 nombre_op = if (nrow(f) == 1L && !is.na(f$nombre_area[1])) f$nombre_area[1] else NA_character_, stringsAsFactors = FALSE)
    }))
  } else data.frame(clave = character(0), n = integer(0), num = numeric(0), den = numeric(0), nombre_op = character(0))
  areas_df$porcentaje <- ifelse(areas_df$den > 0, 100 * areas_df$num / areas_df$den, NA_real_)
  nombre_carto <- as.character(carto$areas$nombre[match(areas_df$clave, carto$areas$clave)])
  areas_df$nombre <- ifelse(is.na(areas_df$nombre_op), nombre_carto, areas_df$nombre_op)
  ok <- areas_df[areas_df$n >= min_n & is.finite(areas_df$porcentaje), , drop = FALSE]
  pocos <- areas_df[areas_df$n > 0 & areas_df$n < min_n, , drop = FALSE]
  if (!length(cortes)) {
    cortes <- .mapa_cortes_de_datos(.pulso_round_half_up(ok$porcentaje), k = 4L, entero = TRUE, tope = 100)
    if (!length(cortes)) cortes <- if (nrow(ok)) min(99, max(1, .pulso_round_half_up(ok$porcentaje[1]))) else 50
  }
  # Con menos de cuatro clases, los colores se reparten de punta a punta de la escala (dos clases: el más claro y el azul).
  escala <- c(.MAPA_RESULTADO_PALETA, .std_color("azul"))
  pal <- escala[unique(round(seq(1, length(escala), length.out = min(length(escala), length(cortes) + 1L))))]
  if (length(cortes) + 1L > 4L) pal <- grDevices::colorRampPalette(c(.MAPA_RESULTADO_PALETA[1], .std_color("azul")))(length(cortes) + 1L)
  clase <- findInterval(.pulso_round_half_up(ok$porcentaje), cortes) + 1L
  col_pocos <- .MAPA_DIST()$otra
  fill_area <- ifelse(carto$areas$clave %in% ok$clave, pal[clase][match(carto$areas$clave, ok$clave)],
                      ifelse(carto$areas$clave %in% pocos$clave, col_pocos, .std_color("mapa_fuera")))
  capa <- .mapa_sf_poligonos(carto$areas, fill_area)
  sin_casos <- any(!carto$areas$clave %in% c(ok$clave, pocos$clave))
  rot <- .mapa_clases_rotulos(cortes, pal)
  rot_pocos <- sprintf("Con menos de %d casos", min_n)
  o <- order(-ok$porcentaje, ok$nombre)
  ind <- indicador[nzchar(indicador)]
  titulo_panel <- if (length(ind)) paste0(ind[1], if (length(ind) > 1L) paste0(" o ", paste(tolower(ind[-1]), collapse = " o ")) else "") else "Indicador"
  bb <- sf::st_bbox(carto$areas)
  por <- paste0("Por ", carto$unidad %||% "área")
  list(version = "mapa/1", tipo = "mapa", forma = "resultado",
       capas = list(list(datos = capa, borde = "#FFFFFF", grosor = 0.3)),
       caja = c(xmin = bb[["xmin"]], xmax = bb[["xmax"]], ymin = bb[["ymin"]], ymax = bb[["ymax"]]),
       leyenda = list(titulo = por, rotulos = c(rot, if (nrow(pocos)) rot_pocos, if (sin_casos) "Sin encuestados"),
                      colores = c(pal, if (nrow(pocos)) col_pocos, if (sin_casos) .std_color("mapa_fuera"))),
       clases = list(colores = pal, rotulos = rot, cortes = cortes), min_n = min_n, ponderado = isTRUE(ponderado),
       pocos = data.frame(distrito = pocos$nombre, n = as.integer(pocos$n), ubigeo = pocos$clave, stringsAsFactors = FALSE),
       ranking = data.frame(distrito = ok$nombre[o], valor = .pulso_round_half_up(ok$porcentaje[o]), n = ok$n[o], color = pal[clase][o],
                            ubigeo = ok$clave[o], stringsAsFactors = FALSE),
       panel = list(titulo = titulo_panel, sub = paste0(por, ", de mayor a menor")),
       # Lo que no cae en el mapa (sin código del INEI o fuera del recorte) se nombra al pie con sus casos.
       sin_casar = filas$etiqueta[is.na(filas$clave) & filas$n > 0], nota_fuera = .mapa_fuera_del_mapa_nota(filas),
       pocos_casos = pocos$nombre,
       carto = carto, area = carto$area, unidad = carto$unidad, unidad_plural = carto$unidad_plural)
}
