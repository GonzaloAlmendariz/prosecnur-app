# Provincias dentro de un mapa por departamento: la provincia y el resto de su departamento
# (checklist del tablero armado real, ítem 23; ADR 0151).
#
# Un territorio por departamento puede declarar, para una opción, el ubigeo de una provincia
# (4 dígitos). El caso que lo pidió: "Lugar de nacimiento" con Lima Metropolitana (la provincia
# de Lima, 1501) y Lima provincias (el resto del departamento 15) como opciones aparte. El mapa
# las dibuja como dos áreas:
#   - la provincia, con su contorno de la cartografía provincial (IGN vía OCHA);
#   - el resto del departamento, con el ubigeo de 2 dígitos: la unión de las demás provincias del
#     departamento en la misma cartografía provincial, para que los dos trozos encajen entre sí
#     (el contorno del departamento de Natural Earth no coincide con el del IGN).
# Si el territorio declara varias provincias de un mismo departamento, el resto es el de todas.
# Si declara todas, el departamento deja de dibujarse. Un departamento de una sola provincia que
# toca al partido (el Callao) también toma su contorno provincial, para que encaje al ampliarlo.
#
# Por qué la cartografía provincial y no un recorte del departamento de Natural Earth: recortar
# un contorno con otro de una fuente distinta deja astillas en la costa y en el límite; las
# provincias del IGN ya están en el repositorio y comparten límites entre sí. La unión se hace con
# sf (ya en Imports), con un cierre de unos 300 m que tapa las rendijas que deja la simplificación
# de cada provincia por separado, y se guarda en la caché de la sesión de R.
#
# Las cifras no cambian de sitio: cada opción va a su área por su ubigeo, como siempre.

# Cierre (en grados) que junta las provincias simplificadas por separado.
.TABLERO_GEO_CIERRE <- 0.003

# Anillos exteriores de una geometría sf (sin huecos: el dibujo trata cada anillo como un polígono).
.tablero_geo_anillos_sf <- function(g) {
  partes <- suppressWarnings(sf::st_cast(sf::st_collection_extract(g, "POLYGON"), "POLYGON"))
  lapply(partes, function(p) {
    m <- unclass(p)[[1]]
    matrix(as.numeric(m[, 1:2]), ncol = 2L)
  })
}

#' Unión de los contornos de varias áreas del catálogo, como anillos exteriores
#' @keywords internal
.tablero_geo_unir <- function(areas) {
  s2 <- suppressMessages(sf::sf_use_s2(FALSE))
  on.exit(suppressMessages(sf::sf_use_s2(s2)), add = TRUE)
  pols <- unlist(lapply(areas, function(a) lapply(a$anillos, function(m) {
    if (any(m[1, ] != m[nrow(m), ])) m <- rbind(m, m[1, ])
    sf::st_polygon(list(m))
  })), recursive = FALSE)
  g <- sf::st_make_valid(sf::st_sfc(pols))
  u <- suppressWarnings(suppressMessages(sf::st_union(g)))
  u <- suppressWarnings(suppressMessages(sf::st_buffer(sf::st_buffer(u, .TABLERO_GEO_CIERRE), -.TABLERO_GEO_CIERRE)))
  anillos <- .tablero_geo_anillos_sf(u)
  Filter(function(m) nrow(m) >= 4L, anillos)
}

#' Catálogo del mapa de un territorio: el del nivel, con las provincias declaradas recortadas de su departamento
#'
#' Solo en el nivel departamento y solo si algún ubigeo tiene 4 dígitos; si no, el catálogo del nivel tal cual.
#' @param nivel Nivel del mapa.
#' @param ubigeos Ubigeos que declara el territorio.
#' @return Lista con nombres (ubigeo) de áreas `{ubigeo, nombre, anillos, contorno, centro, caja}`; las provincias
#'   recortadas llevan además `parte_de` (el departamento) y el resto de su departamento, `partido` TRUE.
#' @keywords internal
.tablero_geo_catalogo_territorio <- function(nivel, ubigeos) {
  catalogo <- .tablero_geo_catalogo(nivel)
  if (!identical(nivel, "departamento")) return(catalogo)
  prov <- sort(unique(as.character(ubigeos)[nchar(as.character(ubigeos)) == 4L]))
  if (!length(prov)) return(catalogo)
  clave <- paste0("recorte::", paste(prov, collapse = ","))
  if (!is.null(.tablero_geo_cache[[clave]])) return(.tablero_geo_cache[[clave]])
  provincias <- .tablero_geo_catalogo("provincia")
  prov <- intersect(prov, names(provincias))
  for (d in unique(substr(prov, 1L, 2L))) {
    propias <- prov[substr(prov, 1L, 2L) == d]
    for (p in propias) catalogo[[p]] <- c(provincias[[p]], list(parte_de = d))
    resto <- setdiff(names(provincias)[substr(names(provincias), 1L, 2L) == d], propias)
    nombre <- catalogo[[d]]$nombre %||% d
    if (length(resto)) {
      catalogo[[d]] <- c(.tablero_geo_area(d, nombre, .tablero_geo_unir(provincias[resto])), list(partido = TRUE))
    } else {
      catalogo[[d]] <- NULL
    }
  }
  # Un departamento de una sola provincia que toca uno partido (el Callao junto a Lima) toma también el contorno de
  # la provincial: con el de Natural Earth, mucho más tosco, no encaja con la provincia recortada al ampliarlo.
  partidos <- unique(substr(prov, 1L, 2L))
  cajas <- lapply(catalogo[intersect(c(partidos, prov), names(catalogo))], `[[`, "caja")
  toca <- function(a, b) !(a[3] < b[1] || a[1] > b[3] || a[4] < b[2] || a[2] > b[4])
  for (d in setdiff(names(catalogo)[nchar(names(catalogo)) == 2L], partidos)) {
    suyas <- names(provincias)[substr(names(provincias), 1L, 2L) == d]
    if (length(suyas) != 1L || !any(vapply(cajas, toca, logical(1), b = catalogo[[d]]$caja))) next
    catalogo[[d]] <- .tablero_geo_area(d, catalogo[[d]]$nombre, provincias[[suyas]]$anillos)
  }
  assign(clave, catalogo, envir = .tablero_geo_cache)
  catalogo
}

#' Ubigeos admitidos por el territorio en un nivel: en departamento, también los de provincia
#' @keywords internal
.tablero_geo_ubigeos_admitidos <- function(nivel) {
  out <- .tablero_geo_ubigeos_inei(nivel)
  if (identical(nivel, "departamento")) out <- c(out, .tablero_geo_ubigeos_inei("provincia"))
  out
}
