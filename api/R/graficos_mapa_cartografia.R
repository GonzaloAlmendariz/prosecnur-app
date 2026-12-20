# =============================================================================
# graficos_mapa_cartografia.R: la cartografía del Dashboard para los mapas de Gráficos, por nivel y recorte
# =============================================================================
#
# Decisión de Gonzalo (2026-12-19): Gráficos usa la misma cartografía y el mismo emparejamiento por ubigeo que el
# Dashboard: departamentos, 196 provincias y 1,873 distritos (`.tablero_geo_catalogo`, dashboard_tablero_geo*.R).
# Antes Gráficos solo tenía los distritos de Lima y Callao y los departamentos (graficos_mapa_distribucion_carto.R),
# que sigue sirviendo a los planes guardados con `area`.
#
# Un mapa se pide por NIVEL (departamento, provincia, distrito) y RECORTE (qué parte del país se dibuja):
#   auto         el menor que abarca las áreas del estudio: Lima y Callao, su departamento o el Perú
#   peru         todo el país
#   lima_callao  Lima Metropolitana y el Callao
#   "04"         un departamento por su ubigeo (Arequipa)
# Las áreas del nivel dentro del recorte son las que se pintan; las de alrededor van de contexto, en tierra gris.
# Cada área lleva como clave su ubigeo, así que el emparejamiento es por código (`.mapa_casar_por_ubigeo`).
#
# La salida tiene la forma de `.mapa_distribucion_cartografia()` (`areas` sf con `clave`, `nombre`, `pob`, `cx`, `cy`;
# `contexto`; `unidad`), de modo que el dibujo, la lámina y el Word de los mapas no cambian.

.MAPA_CARTO_NIVEL <- new.env(parent = emptyenv())
.MAPA_RECORTES <- c("auto", "peru", "lima_callao")
.MAPA_UNIDADES <- list(departamento = c("departamento", "departamentos"), provincia = c("provincia", "provincias"),
                       distrito = c("distrito", "distritos"))

#' ¿Es un recorte válido? Uno de los nombrados o el ubigeo de un departamento
#' @keywords internal
.mapa_recorte_valido <- function(x) {
  x <- as.character(x %||% "")[1]
  !is.na(x) && (x %in% .MAPA_RECORTES || (grepl("^[0-9]{2}$", x) && x %in% .tablero_geo_ubigeos_inei("departamento")))
}

#' Los 25 departamentos del INEI con su nombre para mostrar. La ficha del gráfico se arma al cargar el paquete, antes de
#' que se pueda leer el catálogo de ubigeos, así que la lista va escrita; `test-graficos-mapa-lugar.R` la compara con el
#' catálogo.
#' @keywords internal
.MAPA_DEPARTAMENTOS <- c("01" = "Amazonas", "02" = "Áncash", "03" = "Apurímac", "04" = "Arequipa", "05" = "Ayacucho", "06" = "Cajamarca",
                         "07" = "Callao", "08" = "Cusco", "09" = "Huancavelica", "10" = "Huánuco", "11" = "Ica", "12" = "Junín",
                         "13" = "La Libertad", "14" = "Lambayeque", "15" = "Lima", "16" = "Loreto", "17" = "Madre de Dios", "18" = "Moquegua",
                         "19" = "Pasco", "20" = "Piura", "21" = "Puno", "22" = "San Martín", "23" = "Tacna", "24" = "Tumbes", "25" = "Ucayali")

#' Recortes que se ofrecen en la ficha del gráfico: los nombrados y cada departamento
#' @keywords internal
.mapa_recortes_opciones <- function() {
  extra <- lapply(names(.MAPA_DEPARTAMENTOS), function(u) list(value = u, label = .MAPA_DEPARTAMENTOS[[u]]))
  c(list(list(value = "auto", label = "El que abarca las áreas del estudio"),
         list(value = "peru", label = "Todo el Perú"),
         list(value = "lima_callao", label = "Lima Metropolitana y el Callao")), extra)
}

#' Nombre de un lugar del catálogo para mostrar: en tipo título y con las tildes que el INEI no escribe
#' @keywords internal
.mapa_nombre_lugar <- function(x) {
  s <- .catalogo_ubigeo_titulo(x)
  tildes <- c(Peru = "Perú", Rimac = "Rímac", Lurin = "Lurín", Maria = "María", Martin = "Martín", Jesus = "Jesús",
              Ancon = "Ancón", Pachacamac = "Pachacámac", Brena = "Breña", Apurimac = "Apurímac", Huanuco = "Huánuco",
              Junin = "Junín", Ancash = "Áncash")
  for (k in names(tildes)) s <- gsub(paste0("\\b", k, "\\b"), tildes[[k]], s)
  s
}

#' El recorte efectivo: `auto` se resuelve con los ubigeos del estudio
#' @param ubigeos Ubigeos del estudio en el nivel declarado (2, 4 o 6 dígitos).
#' @keywords internal
.mapa_recorte_resolver <- function(recorte, ubigeos, nivel) {
  recorte <- as.character(recorte %||% "auto")[1]
  if (!identical(recorte, "auto")) return(recorte)
  u <- unique(as.character(ubigeos)[nzchar(as.character(ubigeos))])
  if (!length(u) || identical(nivel, "departamento")) return("peru")
  if (all(startsWith(u, "1501") | startsWith(u, "0701"))) return("lima_callao")
  # Por distrito, si todo cae en una provincia (la ciudad de Arequipa), el recorte es esa provincia: en el departamento
  # entero sus distritos se pierden. El recorte por departamento sigue a mano.
  provs <- unique(substr(u, 1L, 4L))
  if (identical(nivel, "distrito") && length(provs) == 1L) return(provs)
  deps <- unique(substr(u, 1L, 2L))
  if (length(deps) == 1L) return(deps)
  "peru"
}

#' ¿El ubigeo de un área cae en el recorte?
#' @keywords internal
.mapa_en_recorte <- function(ubigeo, recorte) {
  if (identical(recorte, "peru")) return(rep(TRUE, length(ubigeo)))
  if (identical(recorte, "lima_callao")) return(startsWith(ubigeo, "1501") | startsWith(ubigeo, "0701") | ubigeo %in% c("07"))
  startsWith(ubigeo, recorte)
}

#' Áreas del catálogo del tablero como `sf`
#' @keywords internal
.mapa_carto_sf <- function(areas, nombres = NULL) {
  if (!length(areas)) return(NULL)
  geoms <- lapply(areas, function(a) sf::st_multipolygon(lapply(a$anillos, function(m) list(m))))
  ub <- vapply(areas, `[[`, "", "ubigeo")
  nom <- if (is.null(nombres)) .mapa_nombre_lugar(vapply(areas, function(a) as.character(a$nombre %||% a$ubigeo), "")) else nombres
  x <- sf::st_sf(clave = ub, nombre = nom, geometry = sf::st_sfc(geoms, crs = 4326))
  suppressWarnings(sf::st_make_valid(x))
}

#' Cartografía de un mapa por nivel y recorte, con la forma de `.mapa_distribucion_cartografia()`
#'
#' @param ubigeos Ubigeos del estudio: deciden el recorte `auto` y, en departamento, qué provincias se recortan como
#'   áreas propias (Lima Metropolitana, como en el Dashboard).
#' @return La lista, o `NULL` si falta la cartografía o el recorte no tiene áreas de ese nivel.
#' @keywords internal
.mapa_cartografia_nivel <- function(nivel, recorte = "auto", ubigeos = character(0)) {
  if (!nivel %in% names(TERRITORIO_NIVELES) || !requireNamespace("sf", quietly = TRUE)) return(NULL)
  recorte <- .mapa_recorte_resolver(recorte, ubigeos, nivel)
  prov <- if (identical(nivel, "departamento")) sort(unique(ubigeos[nchar(ubigeos) == 4L])) else character(0)
  clave_cache <- paste(nivel, recorte, paste(prov, collapse = ","), sep = "|")
  if (!is.null(.MAPA_CARTO_NIVEL[[clave_cache]])) return(.MAPA_CARTO_NIVEL[[clave_cache]])
  s2 <- suppressMessages(sf::sf_use_s2(FALSE)); on.exit(suppressMessages(sf::sf_use_s2(s2)), add = TRUE)
  cat <- tryCatch(.tablero_geo_catalogo_territorio(nivel, prov), error = function(e) NULL)
  if (!length(cat)) return(NULL)
  ub <- names(cat)
  dentro <- .mapa_en_recorte(ub, recorte)
  if (!any(dentro)) return(NULL)
  areas <- suppressMessages(.mapa_carto_sf(unname(cat[dentro])))
  # La población del Censo 2017 solo está para los distritos de Lima y el Callao (la tasa por habitantes).
  pob <- rep(NA_real_, nrow(areas))
  if (identical(nivel, "distrito")) {
    lima <- tryCatch(.mapa_distribucion_cartografia("lima_callao"), error = function(e) NULL)
    if (!is.null(lima)) pob <- lima$areas$pob[match(areas$clave, lima$areas$clave)]
  }
  areas$pob <- pob
  # Contexto: las áreas del mismo nivel que tocan la caja del recorte (con aire) y, en el Perú, los países vecinos.
  bb <- sf::st_bbox(areas); pad <- 0.25 * max(bb[["xmax"]] - bb[["xmin"]], bb[["ymax"]] - bb[["ymin"]])
  caja <- c(bb[["xmin"]] - pad, bb[["ymin"]] - pad, bb[["xmax"]] + pad, bb[["ymax"]] + pad)
  toca <- function(a) !(a$caja[3] < caja[1] || a$caja[1] > caja[3] || a$caja[4] < caja[2] || a$caja[2] > caja[4])
  fuera <- Filter(toca, unname(cat[!dentro]))
  ctx <- if (length(fuera)) suppressMessages(.mapa_carto_sf(fuera)) else NULL
  ctx <- if (is.null(ctx)) NULL else sf::st_sf(nombre = "", rot_x = NA_real_, rot_y = NA_real_, geometry = sf::st_geometry(ctx))
  if (identical(recorte, "peru")) {
    vec <- .mapa_dist_leer("cartografia", "peru_vecinos.geojson")
    if (!is.null(vec)) {
      v <- sf::st_sf(nombre = "", rot_x = NA_real_, rot_y = NA_real_, geometry = sf::st_geometry(vec))
      ctx <- if (is.null(ctx)) v else rbind(ctx, v)
    }
  }
  u <- .MAPA_UNIDADES[[nivel]]
  out <- list(areas = cbind(areas, .mapa_dist_centro(areas)), contexto = ctx, unidad = u[[1]], unidad_plural = u[[2]], zona = NULL,
              nivel = nivel, recorte = recorte,
              # El dibujo trata al Perú entero como el mapa nacional: todo el territorio y poco margen.
              area = if (identical(recorte, "peru")) "peru" else "region")
  assign(clave_cache, out, envir = .MAPA_CARTO_NIVEL)
  out
}

#' Clave del mapa de cada ubigeo declarado, en el nivel del mapa
#'
#' Un lugar declarado por distrito se puede dibujar por provincia o por departamento: el ubigeo se corta a los dígitos
#' del nivel. En departamento, una provincia que la cartografía recorta como área propia (Lima Metropolitana) la
#' conserva. En los mapas guardados con `area`: Lima y Callao usa el ubigeo del distrito; el Perú parte Lima en Lima
#' Metropolitana (15M), el Callao (07) y Lima provincias (15P).
#' @keywords internal
.mapa_clave_de_ubigeo <- function(ubigeo, carto) {
  u <- as.character(ubigeo); u[is.na(u)] <- ""
  claves <- as.character(carto$areas$clave)
  nivel <- carto$nivel %||% NA_character_
  if (is.na(nivel)) {
    # Cartografía de los planes guardados (graficos_mapa_distribucion_carto.R).
    if (!is.null(carto$zona)) {
      out <- ifelse(u == "15" | startsWith(u, "1501"), "15M", ifelse(startsWith(u, "15"), "15P", substr(u, 1L, 2L)))
    } else {
      out <- ifelse(nchar(u) == 6L, u, NA_character_)
    }
  } else {
    dig <- TERRITORIO_NIVELES[[nivel]]
    out <- ifelse(nchar(u) >= dig, substr(u, 1L, dig), NA_character_)
    if (identical(nivel, "departamento")) {
      propia <- nchar(u) >= 4L & substr(u, 1L, 4L) %in% claves
      out[propia] <- substr(u[propia], 1L, 4L)
    }
  }
  out[!nzchar(u)] <- NA_character_
  ifelse(out %in% claves, out, NA_character_)
}

#' Casa cada respuesta con su área por el ubigeo que el estudio declaró para su código
#'
#' @param filas data.frame con `codigo` y `etiqueta` (de `.mapa_distribucion_calcular`).
#' @param ubigeos Vector con nombres: código de la opción -> ubigeo (`territorio_estudio_ubigeos`).
#' @return `filas` con `clave` (NA si la opción no tiene ubigeo o su área no está en el recorte), `nombre_area` (el
#'   rótulo de la opción cuando es la única de su área) y `lima_entera` en FALSE.
#' @keywords internal
.mapa_casar_por_ubigeo <- function(filas, ubigeos, carto) {
  cod <- trimws(as.character(filas$codigo))
  filas$ubigeo <- unname(ubigeos[cod])
  filas$clave <- .mapa_clave_de_ubigeo(filas$ubigeo, carto)
  # El nombre con que la pregunta llama al área ("Cercado de Lima"), si es la única opción de su área y del mismo nivel.
  n_por_clave <- table(filas$clave[!is.na(filas$clave)])
  propio <- !is.na(filas$clave) & as.integer(n_por_clave[filas$clave] %||% 0L) == 1L & nchar(filas$ubigeo %||% "") == nchar(filas$clave)
  filas$nombre_area <- ifelse(propio %in% TRUE, as.character(filas$etiqueta), NA_character_)
  filas$lima_entera <- rep(FALSE, nrow(filas))
  filas
}

#' Lo que no se dibuja, dicho al pie: las opciones sin ubigeo y las que caen fuera del recorte, con sus casos
#' @keywords internal
.mapa_fuera_del_mapa_nota <- function(filas) {
  f <- filas[is.na(filas$clave) & filas$n > 0, , drop = FALSE]
  if (!nrow(f)) return(NULL)
  partes <- sprintf("%s (%s)", f$etiqueta, format(f$n, big.mark = ","))
  paste0("Fuera del mapa: ", paste(partes, collapse = ", "), ".")
}
