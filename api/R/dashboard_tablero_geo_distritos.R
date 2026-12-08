# Distritos del mapa del tablero: límites de todo el país (ADR 0151; contrato de E6, sección 12).
#
# El nivel "distrito" (ubigeo de 6 dígitos) junta dos fuentes del repositorio, cada distrito una
# sola vez y con su origen:
#
#   imp     límite del IMP (PlanMet 2040) en Lima Metropolitana y el Callao, de
#           hojas_ruta/contornos/<dd>.json.gz (los distritos con `contorno = "limite"`). Es la
#           cartografía con que ya se publicaban esos distritos y gana donde existe.
#   ign     límite político del IGN vía OCHA (COD-AB Perú, nivel 3; 1,873 distritos, simplificados
#           a 100 m), de hojas_ruta/contornos_distritos/<dd>.json.gz, leído con
#           `hojas_ruta_contornos_distritos_json` (hojas_ruta_contornos_distritos.R).
#   huella  huella urbana de manzanas INEI 2017 de hojas_ruta/contornos: no es un límite
#           administrativo y solo se usa si el IGN no trae ese ubigeo.
#
# La procedencia de un mapa por distrito nombra las fuentes de las áreas que dibuja, no las del
# catálogo entero (`.tablero_geo_procedencia`).
#
# Peso: los 25 archivos del IGN suman 1.1 MB comprimidos y 4.8 MB de JSON. El paquete no lleva
# esa fuente: `recursos/geo.json` trae solo las áreas que tocan la vista del estudio, simplificadas
# a la escala de esa vista (`.tablero_geo_mapa`), y el HTML único incrusta ese mismo archivo. Un
# estudio con distritos de todo el país dibuja los 1,873 a una tolerancia de unos 2.5 km; su
# tamaño lo mide test-dashboard-tablero-geo-distritos.R.

.TABLERO_GEO_DISTRITO_CIUDADES <- "hojas_ruta/contornos"

.TABLERO_GEO_DISTRITO_ORIGENES <- list(
  imp = list(sigla = "IMP", fuente = "IMP PlanMet 2040 en Lima Metropolitana y el Callao",
             licencia = "Sin licencia anotada", archivo = "hojas_ruta/contornos"),
  ign = list(sigla = "IGN", fuente = "Instituto Geográfico Nacional (IGN) vía OCHA, COD-AB Perú nivel 3",
             licencia = "CC BY 3.0 IGO", archivo = "hojas_ruta/contornos_distritos"),
  huella = list(sigla = "INEI", fuente = "Huella urbana de manzanas INEI 2017",
                licencia = "Sin licencia anotada", archivo = "hojas_ruta/contornos")
)

#' Distritos de las ciudades del atlas (hojas_ruta/contornos), con su origen
#' @keywords internal
.tablero_geo_leer_distritos_ciudades <- function() {
  dir <- .tablero_geo_inst(.TABLERO_GEO_DISTRITO_CIUDADES)
  archivos <- sort(list.files(dir, pattern = "^[0-9]{2}\\.json\\.gz$", full.names = TRUE))
  unlist(lapply(archivos, function(f) {
    con <- gzfile(f, "rt", encoding = "UTF-8")
    on.exit(close(con), add = TRUE)
    g <- jsonlite::fromJSON(paste(readLines(con, warn = FALSE), collapse = "\n"), simplifyVector = FALSE)
    lapply(g$distritos$features %||% list(), function(ft) {
      p <- ft$properties
      huella <- grepl("^Huella urbana", p$fuente %||% "")
      c(.tablero_geo_area(sprintf("%06d", as.integer(p$ubigeo)), p$distrito, .tablero_geo_anillos(ft$geometry),
                          centro = suppressWarnings(as.numeric(c(p$label_lon %||% NA, p$label_lat %||% NA))),
                          contorno = if (huella) "huella_urbana" else "limite"),
        list(origen = if (huella) "huella" else "imp"))
    })
  }), recursive = FALSE)
}

#' Distritos del IGN de todo el país, con su origen
#'
#' Un archivo que falta o no se lee falla con su causa: un departamento sin distritos no se
#' descarta callado.
#' @keywords internal
.tablero_geo_leer_distritos_ign <- function() {
  dir <- .tablero_geo_inst(.TABLERO_GEO_DISTRITO_ORIGENES$ign$archivo)
  deps <- sort(sub("\\.json\\.gz$", "", list.files(dir, pattern = "^[0-9]{2}\\.json\\.gz$")))
  unlist(lapply(deps, function(dep) {
    txt <- hojas_ruta_contornos_distritos_json(dep)
    if (!nzchar(txt)) stop_internal(sprintf("No se pudieron leer los contornos distritales del departamento %s.", dep))
    g <- jsonlite::fromJSON(txt, simplifyVector = FALSE)
    lapply(g$features %||% list(), function(ft) {
      p <- ft$properties
      c(.tablero_geo_area(sprintf("%06d", as.integer(p$ubigeo)), p$distrito, .tablero_geo_anillos(ft$geometry),
                          centro = suppressWarnings(as.numeric(c(p$label_lon %||% NA, p$label_lat %||% NA))),
                          contorno = "limite"),
        list(origen = "ign"))
    })
  }), recursive = FALSE)
}

#' Distritos del mapa: IMP donde existe, luego IGN y, sin ninguno de los dos, la huella urbana
#' @keywords internal
.tablero_geo_leer_distritos <- function() {
  ciudades <- .tablero_geo_leer_distritos_ciudades()
  ign <- .tablero_geo_leer_distritos_ign()
  por_origen <- function(lista, origen) Filter(function(a) identical(a$origen, origen), lista)
  out <- list()
  for (a in c(por_origen(ciudades, "imp"), ign, por_origen(ciudades, "huella"))) {
    if (length(a$anillos) && is.null(out[[a$ubigeo]])) out[[a$ubigeo]] <- a
  }
  unname(out)
}

#' Procedencia de un mapa: la del nivel o, por distrito, la de las fuentes que dibuja
#'
#' @param areas Áreas del catálogo que el mapa dibuja (con `origen` en el nivel distrito).
#' @return `list(fuente, licencia, archivo)`. Con varias fuentes, cada licencia va con la sigla
#'   de su fuente ("IMP: Sin licencia anotada; IGN: CC BY 3.0 IGO").
#' @keywords internal
.tablero_geo_procedencia <- function(nivel, areas) {
  if (!identical(nivel, "distrito")) {
    f <- .TABLERO_GEO_FUENTES[[nivel]]
    return(list(fuente = f$fuente, licencia = f$licencia, archivo = f$archivo))
  }
  usados <- intersect(names(.TABLERO_GEO_DISTRITO_ORIGENES),
                      unique(vapply(areas, function(a) as.character(a$origen %||% NA_character_), character(1))))
  if (!length(usados)) usados <- "ign"
  o <- .TABLERO_GEO_DISTRITO_ORIGENES[usados]
  if (length(o) == 1L) return(list(fuente = o[[1]]$fuente, licencia = o[[1]]$licencia, archivo = o[[1]]$archivo))
  list(fuente = paste(vapply(o, `[[`, "", "fuente"), collapse = "; "),
       licencia = paste(vapply(o, function(x) paste0(x$sigla, ": ", x$licencia), ""), collapse = "; "),
       archivo = paste(unique(vapply(o, `[[`, "", "archivo")), collapse = ", "))
}
