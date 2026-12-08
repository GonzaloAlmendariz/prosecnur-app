# Códigos de área sugeridos por nombre para la pregunta territorial del tablero
# (Datos > Territorio; ADR 0151, contrato E6, sección 12).
#
# El emparejamiento sigue siendo por código (dashboard_tablero_geo.R): esto solo
# PROPONE, para cada opción sin código, el ubigeo del INEI cuyo nombre coincide con
# su rótulo en el nivel del mapa. La propuesta viaja en `territorio$sugeridas` de
# `GET /geo` (y en el detalle del 409 cuando ninguna opción tiene código todavía) y
# el analista la confirma con un clic; nunca se guarda sola, salvo cuando el código de la
# opción ya es el ubigeo propuesto (ver Reglas).
#
# Fuente de los nombres: el catálogo del INEI que ya usa el motor
# (inst/catalogos/ubigeo_peru.csv.gz: 25 departamentos, 196 provincias y 1.890
# distritos) y, en distrito, los alias de inst/catalogos/ubigeo_peru_alias.csv.
#
# Reglas:
#   - Se compara sin tildes, sin mayúsculas, sin signos y con los espacios juntos.
#   - Departamento: el nombre del INEI y "Provincia Constitucional del Callao" (07).
#     "Lima Metropolitana" (o "Provincia de Lima") va a la provincia de Lima (1501) y
#     "Lima provincias" al departamento (15): el mapa por departamento parte Lima en
#     esas dos áreas (dashboard_tablero_geo_recorte.R).
#   - Un nombre que el catálogo repite (Miraflores está en Lima, Arequipa, Huánuco y
#     Yauyos) se propone solo si las demás opciones de la lista lo ubican: entre los
#     candidatos queda uno solo en la provincia, o si no en el departamento, de las
#     opciones con nombre único. Si no, queda sin propuesta. Antes que eso, si el código de la
#     opción es uno de esos ubigeos (la opción "150122 Miraflores"), se propone ese.
#   - Una opción cuyo código ya es el ubigeo que su nombre propone recibe una propuesta con
#     `ubigeo == codigo`: Datos > Territorio la usa sin pedir confirmación, porque código y
#     nombre dicen la misma área.
#   - Lo que no es un área ("En el extranjero", "Otro") no se parece a ningún nombre y
#     queda sin propuesta.

# Sinónimos de un departamento que la cartografía sí distingue (nombre normalizado -> ubigeo). Un ubigeo de 4
# dígitos es una provincia que el mapa por departamento recorta de su departamento.
.TABLERO_GEO_SINONIMOS_DEPARTAMENTO <- c("provincia constitucional del callao" = "07",
                                         "lima metropolitana" = "1501", "provincia de lima" = "1501",
                                         "lima provincias" = "15", "lima provincia" = "15", "provincias de lima" = "15")
.TABLERO_GEO_NOMBRES_PROVINCIA_EN_DEPARTAMENTO <- c("1501" = "LIMA METROPOLITANA")

#' Nombre de lugar comparable: sin tildes, en minúsculas, sin signos y con un espacio entre palabras
#' @keywords internal
.tablero_geo_nombre_comparable <- function(x) {
  x <- tolower(enc2utf8(as.character(x)))
  x <- chartr("áàäâéèëêíìïîóòöôúùüûñç", "aaaaeeeeiiiioooouuuunc", x)
  x <- gsub("[^a-z0-9]+", " ", x)
  trimws(gsub(" +", " ", x))
}

# Catálogo de nombres por nivel: data.frame(ubigeo, nombre, clave, provincia, departamento), leído una vez.
.tablero_geo_nombres <- function(nivel) {
  clave_cache <- paste0("nombres_", nivel)
  if (!is.null(.tablero_geo_cache[[clave_cache]])) return(.tablero_geo_cache[[clave_cache]])
  ub <- utils::read.csv(gzfile(.tablero_geo_inst("catalogos", "ubigeo_peru.csv.gz")), colClasses = "character",
                        encoding = "UTF-8")
  dig <- TABLERO_NIVELES_TERRITORIO[[nivel]]
  col <- switch(nivel, departamento = "departamento", provincia = "provincia", distrito = "distrito")
  t <- unique(data.frame(ubigeo = substr(ub$ubigeo, 1L, dig), nombre = ub[[col]], stringsAsFactors = FALSE))
  t$provincia <- substr(t$ubigeo, 1L, 4L)
  t$departamento <- substr(t$ubigeo, 1L, 2L)
  t$clave <- .tablero_geo_nombre_comparable(t$nombre)
  if (identical(nivel, "distrito")) {
    alias_ruta <- system.file("catalogos", "ubigeo_peru_alias.csv", package = "prosecnurapp")
    if (nzchar(alias_ruta)) {
      al <- utils::read.csv(alias_ruta, colClasses = "character", encoding = "UTF-8")
      al <- al[al$nivel == "distrito" & al$ubigeo %in% t$ubigeo, , drop = FALSE]
      if (nrow(al)) {
        extra <- t[match(al$ubigeo, t$ubigeo), c("ubigeo", "nombre", "provincia", "departamento")]
        extra$clave <- .tablero_geo_nombre_comparable(al$texto)
        t <- rbind(t, extra)
      }
    }
  }
  if (identical(nivel, "departamento")) {
    sin <- .TABLERO_GEO_SINONIMOS_DEPARTAMENTO
    extra <- t[match(substr(unname(sin), 1L, 2L), t$ubigeo), c("ubigeo", "nombre", "provincia", "departamento")]
    extra$ubigeo <- unname(sin)
    prov <- nchar(extra$ubigeo) == 4L
    extra$nombre[prov] <- unname(.TABLERO_GEO_NOMBRES_PROVINCIA_EN_DEPARTAMENTO[extra$ubigeo[prov]])
    extra$provincia[prov] <- extra$ubigeo[prov]
    extra$clave <- names(sin)
    t <- rbind(t, extra)
  }
  rownames(t) <- NULL
  assign(clave_cache, t, envir = .tablero_geo_cache)
  t
}

#' Ubigeo sugerido por nombre para cada opción
#'
#' @param opciones Lista de `{codigo, etiqueta}` (las opciones sin código de área).
#' @param nivel Nivel del mapa.
#' @return Lista de `{codigo, ubigeo, nombre}`, solo de las opciones con propuesta, en su orden.
#' @keywords internal
.tablero_geo_sugerir_codigos <- function(opciones, nivel) {
  if (!length(opciones) || !nivel %in% names(TABLERO_NIVELES_TERRITORIO)) return(list())
  cat <- .tablero_geo_nombres(nivel)
  claves <- .tablero_geo_nombre_comparable(vapply(opciones, function(o) as.character(o$etiqueta %||% "")[1], ""))
  candidatos <- lapply(claves, function(k) if (nzchar(k)) unique(cat[cat$clave == k, c("ubigeo", "nombre", "provincia", "departamento")]) else cat[0, ])
  unicos <- Filter(function(x) nrow(x) == 1L, candidatos)
  provincias <- unique(unlist(lapply(unicos, `[[`, "provincia")))
  departamentos <- unique(unlist(lapply(unicos, `[[`, "departamento")))
  elegir <- function(x, codigo) {
    if (nrow(x) == 1L) return(x)
    # El código de la opción que ya es uno de los ubigeos con ese nombre lo decide: se cruza por identificador.
    propio <- x[x$ubigeo == codigo, , drop = FALSE]
    if (nrow(propio) == 1L) return(propio)
    if (nrow(x) < 2L) return(NULL)
    for (en in list(x[x$provincia %in% provincias, , drop = FALSE], x[x$departamento %in% departamentos, , drop = FALSE])) {
      if (nrow(en) == 1L) return(en)
    }
    NULL
  }
  out <- list()
  for (i in seq_along(opciones)) {
    e <- elegir(candidatos[[i]], as.character(opciones[[i]]$codigo %||% "")[1])
    if (is.null(e)) next
    out[[length(out) + 1L]] <- list(codigo = as.character(opciones[[i]]$codigo)[1], ubigeo = e$ubigeo[[1]], nombre = e$nombre[[1]])
  }
  out
}

#' Propuestas de la variable territorial para las opciones que no tienen código
#'
#' @param fuente Fuente del tablero.
#' @param var Variable territorial.
#' @param nivel Nivel declarado.
#' @param con_codigo Códigos de opción que ya tienen ubigeo (no se proponen).
#' @keywords internal
.tablero_geo_sugeridas <- function(fuente, var, nivel, con_codigo = character()) {
  codigos <- setdiff(.tablero_ee_categorias(fuente, var), con_codigo)
  if (!length(codigos)) return(list())
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  etiqueta <- function(cod) {
    if (is.null(entrada)) return(cod)
    i <- match(cod, as.character(entrada$names))
    if (is.na(i)) cod else as.character(entrada$labels[[i]])
  }
  .tablero_geo_sugerir_codigos(lapply(codigos, function(cod) list(codigo = cod, etiqueta = etiqueta(cod))), nivel)
}
