# =============================================================================
# Banco de listas del editor de formularios: lugares y países
# =============================================================================
# El editor arma listas de opciones listas para usar (departamentos, provincias, distritos, países). Los datos no se
# copian al frontend: salen de los catálogos que ya trae el paquete.
#
#   - Lugares del Perú: el catálogo nacional de ubigeos (`catalogo_ubigeo_cargar("ubigeo_peru")`, INEI), el mismo
#     que usan Validación y el Dashboard. Los nombres van en tipo título sin tildes (`.catalogo_ubigeo_titulo`): el
#     INEI los publica en mayúsculas y sin tildes, y el título no inventa letras.
#   - Países: `inst/catalogos/paises.csv` (ISO 3166-1 con nombres de Unicode CLDR), armado por `build_paises.R`.
#
# Lectura pura: nada guarda ni marca el proyecto.

.catalogo_banco_cache <- new.env(parent = emptyenv())

# Metadatos de la fuente, sin las URL largas: lo que la interfaz necesita para citarla.
.catalogo_banco_fuente <- function(meta, campos) {
  out <- lapply(campos, function(k) if (is.null(meta[[k]])) NULL else as.character(meta[[k]]))
  names(out) <- campos
  Filter(Negate(is.null), out)
}

#' Tabla completa de ubigeos del Perú para el banco de listas
#'
#' Una fila por distrito con el código de cada nivel (2, 4 y 6 dígitos, con su cero inicial) y los nombres en tipo
#' título.
#' @return lista con `fuente` y `filas` (data.frame: ubigeo, departamento, provincia, distrito).
#' @keywords internal
catalogo_banco_territorio <- function() {
  hit <- .catalogo_banco_cache$territorio
  if (!is.null(hit)) return(hit)
  cat <- catalogo_ubigeo_cargar("ubigeo_peru")
  t <- cat$tabla
  titulos <- function(v) {
    u <- unique(v)
    unname(stats::setNames(.catalogo_ubigeo_titulo(u), u)[v])
  }
  filas <- data.frame(
    ubigeo = t$ubigeo,
    departamento = titulos(t$departamento),
    provincia = titulos(t$provincia),
    distrito = titulos(t$distrito),
    stringsAsFactors = FALSE
  )
  filas <- filas[order(filas$ubigeo), , drop = FALSE]
  rownames(filas) <- NULL
  out <- list(
    fuente = .catalogo_banco_fuente(cat$meta, c("fuente", "consultado", "version")),
    filas = filas
  )
  .catalogo_banco_cache$territorio <- out
  out
}

#' Países y territorios (ISO 3166-1) con su nombre común en español
#'
#' @return lista con `fuente` y `filas` (data.frame: alfa3, alfa2, nombre, region, subregion), en orden alfabético
#'   del nombre. La región y la subregión son las de M49 de Naciones Unidas (vacías en Antártida y Taiwán).
#' @keywords internal
catalogo_banco_paises <- function() {
  hit <- .catalogo_banco_cache$paises
  if (!is.null(hit)) return(hit)
  dir <- system.file("catalogos", package = "prosecnurapp")
  path <- file.path(dir, "paises.csv")
  if (!nzchar(dir) || !file.exists(path)) {
    stop_internal("Falta inst/catalogos/paises.csv en el paquete.")
  }
  # Sin `na.strings`, el alfa-2 de Namibia ("NA") se leería como vacío.
  filas <- utils::read.csv(path, colClasses = "character", encoding = "UTF-8", na.strings = character(0))
  meta_path <- file.path(dir, "paises.meta.json")
  meta <- if (file.exists(meta_path)) jsonlite::read_json(meta_path) else list()
  out <- list(
    fuente = .catalogo_banco_fuente(meta, c("fuente_codigos", "fuente_nombres", "version_cldr", "consultado")),
    filas = filas[, intersect(c("alfa3", "alfa2", "nombre", "region", "subregion"), names(filas))]
  )
  .catalogo_banco_cache$paises <- out
  out
}
