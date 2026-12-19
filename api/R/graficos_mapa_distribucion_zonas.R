# =============================================================================
# graficos_mapa_distribucion_zonas.R: el mapa de distribución pintado por zonas
# =============================================================================
#
# CCSS Perfil 2026, Gráfico 12 (Gonzalo, 2026-11-25): "es mejor que este gráfico sea un mapa con las zonas en colores
# distintos y al lado el gráfico de barras como ya se muestra en otros gráficos de mapas". `zonas` declara qué distritos
# forman cada zona; el mapa pinta cada distrito con el color de su zona (tenga o no encuestados) y la lista de al lado
# pasa a tener una fila por zona, en el orden declarado, con "N (%)" y la barra en el color de la zona.
#
# Invariantes: los distritos se casan con la cartografía por nombre, igual que las respuestas
# (`.mapa_distribucion_casar`); un distrito declarado que no casa o que figura en dos zonas detiene el gráfico. Cada
# encuestado cuenta en la zona de su distrito; el que vive en un distrito sin zona no se descarta: va a la fila
# "Sin zona" y se avisa. La base y los porcentajes son los del mapa sin zonas.

#' Zonas del mapa: rótulo y distritos
#'
#' Acepta una lista con nombres (`list("Lima Sur" = c("Chorrillos", "Lurín"))`, lo que guarda el plan) o texto, una línea
#' por zona: "Rótulo | distrito, distrito" (lo que escribe el editor).
#' @return Lista con nombres (el rótulo) de vectores de distritos; lista vacía si no hay zonas.
#' @keywords internal
.mapa_dist_zonas_normalizar <- function(x) {
  if (is.null(x) || !length(x)) return(list())
  limpiar <- function(v) { v <- trimws(as.character(unlist(v %||% character(0)))); v[!is.na(v) & nzchar(v)] }
  if (is.character(x) && is.null(names(x))) {
    lineas <- trimws(unlist(strsplit(x, "\n", fixed = TRUE))); lineas <- lineas[!is.na(lineas) & nzchar(lineas)]
    if (!length(lineas)) return(list())
    partes <- strsplit(lineas, "|", fixed = TRUE)
    if (any(lengths(partes) != 2L)) .plan_spec_abort("p_mapa_distribucion(): cada línea de `zonas` va como \"Rótulo | distrito, distrito\".")
    z <- lapply(partes, function(p) limpiar(strsplit(p[2], ",", fixed = TRUE)[[1]]))
    names(z) <- trimws(vapply(partes, `[[`, "", 1L))
  } else {
    if (!is.list(x) && !is.character(x)) .plan_spec_abort("p_mapa_distribucion(): `zonas` debe ser una lista con nombres.")
    nm <- names(x)
    if (is.null(nm) || any(is.na(nm)) || any(!nzchar(trimws(nm)))) .plan_spec_abort("p_mapa_distribucion(): cada zona de `zonas` lleva su rótulo.")
    z <- lapply(as.list(x), limpiar); names(z) <- trimws(nm)
  }
  if (length(z) < 2L || length(z) > length(.mapa_dist_zonas_colores())) {
    .plan_spec_abort("p_mapa_distribucion(): `zonas` lleva entre 2 y ", length(.mapa_dist_zonas_colores()), " zonas.")
  }
  if (anyDuplicated(names(z))) .plan_spec_abort("p_mapa_distribucion(): dos zonas tienen el mismo rótulo.")
  if (any(lengths(z) == 0L)) .plan_spec_abort("p_mapa_distribucion(): la zona \"", names(z)[lengths(z) == 0L][1], "\" no nombra distritos.")
  claves <- .lam_clave(unlist(z, use.names = FALSE))
  if (anyDuplicated(claves)) .plan_spec_abort("p_mapa_distribucion(): el distrito \"", unlist(z, use.names = FALSE)[duplicated(claves)][1], "\" está en dos zonas.")
  z
}

#' Colores de las zonas: los de la paleta de grupos y, para la quinta, el ámbar de la de actores
#' @keywords internal
.mapa_dist_zonas_colores <- function() c(.std_paleta("grupos"), .std_paleta("actores")[3])

#' Pinta el mapa por zonas y cambia la lista por una fila por zona
#'
#' @param espec La espec del mapa (`.espec_mapa_distribucion`). @param filas Las respuestas casadas con la cartografía.
#' @param zonas Salida de `.mapa_dist_zonas_normalizar`.
#' @keywords internal
.mapa_dist_zonas_aplicar <- function(espec, filas, carto, area, zonas, dec = NULL) {
  # `dec`: las zonas que declara la lista del formulario, ya casadas por ubigeo (`.mapa_zonas_del_lugar`).
  if (!is.null(dec)) zonas <- attr(dec, "zonas", exact = TRUE)
  if (is.null(espec) || !length(zonas)) return(espec)
  M <- .MAPA_DIST()
  if (is.null(dec)) {
    dec <- data.frame(codigo = NA_character_, etiqueta = unlist(zonas, use.names = FALSE),
                      zona = rep(seq_along(zonas), lengths(zonas)), stringsAsFactors = FALSE)
    dec <- .mapa_distribucion_casar(dec, carto, area)
  }
  if (anyNA(dec$clave)) {
    stop("mapa_distribucion: los distritos de `zonas` ", paste0("\"", dec$etiqueta[is.na(dec$clave)], "\"", collapse = ", "),
         " no están en la cartografía.", call. = FALSE)
  }
  if (anyDuplicated(dec$clave)) stop("mapa_distribucion: dos nombres de `zonas` son el mismo distrito: \"", dec$etiqueta[duplicated(dec$clave)][1], "\".", call. = FALSE)
  cols <- .mapa_dist_zonas_colores()[seq_along(zonas)]
  a <- espec$areas
  a$zona <- dec$zona[match(a$clave, dec$clave)]
  a$color <- ifelse(is.na(a$zona), M$vacio, cols[a$zona])
  a$clase <- a$zona
  # Cada encuestado en la zona de su distrito; lo que no casa con el mapa o cae fuera de las zonas va a "Sin zona".
  ok <- !is.na(filas$clave)
  zona_fila <- dec$zona[match(filas$clave, dec$clave)]
  n_z <- vapply(seq_along(zonas), function(i) sum(filas$n[ok & zona_fila %in% i]), numeric(1))
  fuera <- filas[!ok | is.na(zona_fila), , drop = FALSE]
  fuera <- fuera[fuera$n > 0, , drop = FALSE]
  base <- espec$base
  espec$areas <- a
  espec$lista <- data.frame(nombre = names(zonas), n = n_z, valor = as.character(n_z), pct = .mapa_dist_pct(n_z, base), color = cols,
                            stringsAsFactors = FALSE)
  espec$extra <- data.frame(nombre = fuera$etiqueta, n = fuera$n, stringsAsFactors = FALSE)
  espec$otros_rotulo <- "Sin zona"
  espec$ranking <- data.frame(nombre = names(zonas), barra = n_z / max(c(1e-9, n_z)), color = cols, valor = as.character(n_z),
                              detalle = paste0("(", espec$lista$pct, ")"), stringsAsFactors = FALSE)
  # La lista, con el color de cada zona, hace de leyenda. Bajo el mapa no va nada: la leyenda solo tendría el blanco de
  # "Distrito fuera de las zonas" y un único ítem no se dibuja (Gonzalo, CCSS, 2026-11-26: "aquí no hace falta leyenda").
  espec$clases <- list(colores = character(0), rotulos = character(0), cortes = numeric(0))
  espec$leyenda_titulo <- ""
  espec$leyenda_extras <- data.frame(texto = character(0), tipo = character(0), grupo = integer(0), stringsAsFactors = FALSE)
  espec$zonas <- names(zonas)
  espec$sin_zona <- fuera$etiqueta
  espec
}

#' ¿El mapa va sin leyenda? Sin clases ni ítems extra no hay nada que dibujar bajo el mapa (el mapa por zonas)
#' @keywords internal
.mapa_dist_sin_leyenda <- function(espec) {
  !length((espec$clases %||% list())$colores) && !is.null(espec$leyenda_extras) && !NROW(espec$leyenda_extras)
}
