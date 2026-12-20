# =============================================================================
# graficos_mapa_lugar.R: de la pregunta de lugar del estudio a la cartografía de un mapa de Gráficos
# =============================================================================
#
# Los dos mapas de Gráficos (decisión de Gonzalo, 2026-12-19): "Mapa de encuestados por área" (p_mapa_distribucion) y
# "Mapa de un resultado por área" (p_mapa_resultado_distrital). Los dos se piden por nivel y recorte y casan cada
# respuesta con su área por el ubigeo que el estudio declaró para su código (territorio_estudio.R), con la cartografía
# del Dashboard (graficos_mapa_cartografia.R).
#
# Un plan guardado antes con `area` ("lima_callao" o "peru") y sin `nivel` conserva su cartografía. Si su pregunta ya
# está marcada como lugar, se casa por ubigeo; si no, como antes, por nombre.
#
# Lo que el mapa no puede dibujar se dice en la lámina con su causa: la pregunta sin marcar, ninguna opción con
# código del INEI, un nivel más fino que el declarado o un recorte sin áreas del estudio.

#' `nivel` de un mapa: NULL, "auto" o uno de los niveles
#' @keywords internal
.mapa_nivel_arg <- function(nivel, fn) {
  v <- as.character(unlist(nivel %||% character(0)))
  v <- v[!is.na(v) & nzchar(trimws(v))]
  if (!length(v)) return(NULL)
  v <- trimws(v[[1]])
  if (!v %in% c("auto", names(TERRITORIO_NIVELES))) .plan_spec_abort(fn, "(): `nivel` es auto, departamento, provincia o distrito.")
  v
}

#' `recorte` de un mapa: NULL (auto), uno de los nombrados o el ubigeo de un departamento
#' @keywords internal
.mapa_recorte_arg <- function(recorte, fn) {
  v <- as.character(unlist(recorte %||% character(0)))
  v <- v[!is.na(v) & nzchar(trimws(v))]
  if (!length(v)) return(NULL)
  v <- trimws(v[[1]])
  if (!.mapa_recorte_valido(v)) .plan_spec_abort(fn, "(): `recorte` es auto, peru, lima_callao o el código de un departamento (\"04\").")
  v
}

#' Rótulo de la pregunta para los avisos
#' @keywords internal
.mapa_pregunta_rotulo <- function(var) sub("^[^$]*\\$", "", as.character(var %||% "")[1])

#' La cartografía de un mapa y cómo se casan sus respuestas
#'
#' @param el Elemento del plan (`nivel`, `recorte`, `area`).
#' @param lugar La pregunta de lugar del estudio (`territorio_estudio_lugar`), o NULL.
#' @param prefijo Cómo empieza el aviso ("mapa_distribucion").
#' @return `list(carto, area, por_ubigeo, legado)` o `list(nulo = <aviso>)`.
#' @keywords internal
.mapa_sitio <- function(el, lugar, var, prefijo = "mapa_distribucion") {
  rot <- .mapa_pregunta_rotulo(var)
  if (!is.null(el$area) && is.null(el$nivel)) {
    carto <- .mapa_distribucion_cartografia(el$area)
    if (is.null(carto)) return(list(nulo = paste0(prefijo, ": el paquete no trae la cartografía de esta área.")))
    return(list(carto = carto, area = el$area, por_ubigeo = !is.null(lugar), legado = TRUE))
  }
  auto <- is.null(el$nivel) || identical(el$nivel, "auto")
  if (is.null(lugar) && auto) {
    # Compatibilidad: un mapa sin nivel elegido sobre una pregunta sin marcar se dibuja como antes (Lima y Callao, por
    # nombre), y se avisa para que la marquen.
    carto <- .mapa_distribucion_cartografia(el$area %||% "lima_callao")
    if (is.null(carto)) return(list(nulo = paste0(prefijo, ": el paquete no trae la cartografía de esta área.")))
    message(sprintf("[PULSO-AVISO] Mapa: \"%s\" no está marcada como pregunta de lugar y sus opciones se ubicaron por nombre en %s. ",
                    rot, if (identical(el$area, "peru")) "los departamentos del Perú" else "Lima y Callao"),
            "Márcala en Formularios o en Procesamiento (Analítica, Lugares del estudio) para ubicarlas por su código del INEI.")
    return(list(carto = carto, area = el$area %||% "lima_callao", por_ubigeo = FALSE, legado = TRUE))
  }
  if (is.null(lugar)) {
    return(list(nulo = sprintf(paste0("%s: \"%s\" no está marcada como pregunta de lugar. Márcala en Formularios o en Procesamiento ",
                                      "(Analítica, Lugares del estudio), con el código del INEI de cada opción."), prefijo, rot)))
  }
  nivel <- if (auto) lugar$nivel else el$nivel
  if (TERRITORIO_NIVELES[[nivel]] > TERRITORIO_NIVELES[[lugar$nivel]]) {
    return(list(nulo = sprintf("%s: \"%s\" está marcada por %s, así que el mapa no se puede dibujar por %s.", prefijo, rot, lugar$nivel, nivel)))
  }
  ub <- territorio_estudio_ubigeos(lugar)
  if (!length(ub)) {
    return(list(nulo = sprintf("%s: ninguna opción de \"%s\" tiene su código del INEI. Complétalos en Formularios o en Procesamiento.",
                               prefijo, rot)))
  }
  carto <- .mapa_cartografia_nivel(nivel, el$recorte %||% "auto", unname(ub))
  if (is.null(carto)) {
    return(list(nulo = sprintf("%s: el recorte elegido no tiene áreas de nivel %s.", prefijo, nivel)))
  }
  if (!any(!is.na(.mapa_clave_de_ubigeo(ub, carto)))) {
    return(list(nulo = sprintf("%s: ninguna área de \"%s\" cae en el recorte elegido.", prefijo, rot)))
  }
  list(carto = carto, area = carto$area, por_ubigeo = TRUE, legado = FALSE)
}

#' Casa las respuestas de una pregunta con las áreas del mapa
#' @keywords internal
.mapa_sitio_casar <- function(filas, sitio, lugar, var) {
  if (!is.null(lugar) && isTRUE(sitio$por_ubigeo)) return(.mapa_casar_por_ubigeo(filas, territorio_estudio_ubigeos(lugar), sitio$carto))
  if (isTRUE(sitio$legado)) return(.mapa_distribucion_casar(filas, sitio$carto, sitio$area))
  stop("mapa_distribucion: \"", .mapa_pregunta_rotulo(var), "\" (juntar) no está marcada como pregunta de lugar; ",
       "márcala para sumar sus casos al mapa.", call. = FALSE)
}

#' La tasa por habitantes pide la población de cada área con casos (solo los distritos de Lima y el Callao la tienen)
#' @keywords internal
.mapa_sitio_exigir_poblacion <- function(carto, filas) {
  con <- unique(filas$clave[!is.na(filas$clave) & filas$n > 0])
  pob <- carto$areas$pob[match(con, carto$areas$clave)]
  if (length(con) && any(!is.finite(pob) | pob <= 0)) {
    stop("mapa_distribucion: la tasa por habitantes solo está disponible para los distritos de Lima y el Callao ",
         "(población del Censo 2017).", call. = FALSE)
  }
  invisible(TRUE)
}

#' Las zonas que declara la lista de la pregunta de lugar, casadas con el mapa por ubigeo
#'
#' La zona es una columna de la lista del formulario (decisión de Gonzalo, 2026-12-19). Van de 2 a 5 zonas, en el orden
#' en que aparecen en la lista; con menos o más se avisa y el mapa sale sin zonas.
#' @return data.frame `clave`, `zona` (índice) con atributo `zonas` (los rótulos), o NULL.
#' @keywords internal
.mapa_zonas_del_lugar <- function(lugar, carto) {
  op <- (lugar %||% list())$opciones
  if (is.null(op) || !nrow(op)) return(NULL)
  op$clave <- .mapa_clave_de_ubigeo(op$ubigeo, carto)
  op <- op[nzchar(op$zona) & !is.na(op$clave), , drop = FALSE]
  zonas <- unique(op$zona)
  if (length(zonas) < 2L || length(zonas) > length(.mapa_dist_zonas_colores())) {
    message("[PULSO-AVISO] Mapa por zonas: la lista de la pregunta declara ", length(zonas), " zonas; el mapa por zonas lleva de 2 a ",
            length(.mapa_dist_zonas_colores()), ". Sale sin zonas.")
    return(NULL)
  }
  dec <- unique(data.frame(clave = op$clave, zona = match(op$zona, zonas), stringsAsFactors = FALSE))
  dup <- dec$clave[duplicated(dec$clave)]
  if (length(dup)) stop("mapa_distribucion: el área ", dup[[1]], " está en dos zonas de la lista.", call. = FALSE)
  dec$etiqueta <- dec$clave
  attr(dec, "zonas") <- stats::setNames(lapply(seq_along(zonas), function(i) dec$clave[dec$zona == i]), zonas)
  dec
}

#' Dónde empieza cada clase, desde los datos: cortes "redondos" en los cuantiles de las áreas con valor
#'
#' Las clases fijas (3, 6, 11 y 21 encuestados; 55, 65 y 75 %) nacieron para un estudio: con 400 casos en 12 distritos
#' todo caía en la última clase, y con un resultado entre 20 y 40 % todo en la primera. Fuera de los planes guardados,
#' sin cortes escritos, las clases salen de los valores del mapa (diagnóstico de mapas, 2026-12-19).
#' @param valores Valores de las áreas con casos. @param k Clases. @param entero Cortes enteros (conteos).
#' @param tope Valor máximo admitido (100 en porcentajes).
#' @return Vector de cortes crecientes (k - 1 como mucho), o NULL si los valores no dan dos clases.
#' @keywords internal
.mapa_cortes_de_datos <- function(valores, k = 5L, entero = TRUE, tope = Inf) {
  v <- sort(unique(valores[is.finite(valores)]))
  if (length(v) < 2L) return(NULL)
  # Nunca más clases que valores distintos: con dos áreas, dos clases.
  k <- min(as.integer(k), length(v))
  q <- stats::quantile(valores[is.finite(valores)], probs = seq_len(k - 1L) / k, names = FALSE, type = 7)
  redondo <- function(x) {
    if (x <= 0) return(x)
    paso <- 10^floor(log10(x)); paso <- if (x / paso < 2) paso / 5 else if (x / paso < 5) paso / 2 else paso
    if (entero) paso <- max(1, paso)
    round(x / paso) * paso
  }
  cortes <- unique(vapply(q, redondo, numeric(1)))
  cortes <- cortes[cortes > min(v) & cortes <= max(v) & cortes < tope]
  if (entero) cortes <- unique(ceiling(cortes))
  cortes <- sort(unique(cortes))
  if (!length(cortes)) return(NULL)
  cortes
}

#' Argumento "Nivel" de los dos mapas (graficos_metadata.R)
#' @keywords internal
.arg_mapa_nivel <- function() {
  list(name = "nivel", label = "Nivel", tipo_input = "choice", grupo = "datos", default = "auto",
       choices = list(list(value = "auto", label = "El de la pregunta"),
                      list(value = "departamento", label = "Departamento"),
                      list(value = "provincia", label = "Provincia"),
                      list(value = "distrito", label = "Distrito")),
       descripcion = "Una pregunta por distrito se puede dibujar por provincia o por departamento; no al revés.")
}

#' Argumento "Recorte" de los dos mapas: el Perú, Lima y Callao o un departamento
#' @keywords internal
.arg_mapa_recorte <- function() {
  list(name = "recorte", label = "Recorte", tipo_input = "choice", grupo = "datos", default = "auto",
       choices = .mapa_recortes_opciones(),
       descripcion = "Automático: el departamento del estudio, Lima y Callao si todo cae ahí, o el Perú si abarca varios.")
}
