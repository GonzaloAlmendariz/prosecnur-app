#!/usr/bin/env Rscript
# Provincias del Perú con su ubigeo, para el mapa del tablero (plan del Dashboard, etapa E6).
#
# Entradas (ya en el repositorio; no se descarga nada):
#   - frontend/src/features/hojasRuta/limitesPeru.json: 196 provincias con nombre, departamento y anillos
#     (IGN vía OCHA ROLAC, CC BY 3.0 IGO; lo arma api/inst/hojas_ruta/build_limites_peru.R).
#   - api/inst/catalogos/ubigeo_peru.csv.gz: tabla de ubigeos del INEI.
# Salida: api/inst/cartografia/peru_provincias.geojson, una Feature por provincia con
#   `ubigeo` (4 dígitos), `provincia` y `departamento` (nombres del INEI) y la geometría simplificada.
#
# El ubigeo se asigna por el nombre de la provincia DENTRO de su departamento, comparado sin tildes ni
# mayúsculas, con una tabla corta de equivalencias declarada abajo. Si una provincia no encuentra un
# ubigeo único, o un ubigeo queda con dos provincias o sin ninguna, el script se detiene y las lista.
# Determinista: provincias ordenadas por ubigeo.
#
# Uso: Rscript api/inst/cartografia/build_peru_provincias.R

options(stringsAsFactors = FALSE, warn = 1)
`%||%` <- function(x, y) if (is.null(x) || length(x) == 0L) y else x

script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% ".")
script_dir <- dirname(normalizePath(script_path, mustWork = FALSE))
repo_root <- normalizePath(file.path(script_dir, "..", "..", ".."), mustWork = FALSE)
entrada <- file.path(repo_root, "frontend", "src", "features", "hojasRuta", "limitesPeru.json")
catalogo <- file.path(repo_root, "api", "inst", "catalogos", "ubigeo_peru.csv.gz")
salida <- file.path(script_dir, "peru_provincias.geojson")

norm <- function(x) {
  x <- toupper(iconv(trimws(x), from = "UTF-8", to = "ASCII//TRANSLIT"))
  x <- gsub("[^A-Z ]", "", x)   # la transliteración deja comillas sueltas: se quitan sin dejar espacio
  gsub("\\s+", " ", trimws(x))
}

# Nombres que la fuente escribe distinto que el INEI (fuente = INEI), dentro de su departamento.
EQUIVALENCIAS <- c("PROVINCIA CONSTITUCIONAL DEL CALLAO" = "CALLAO")

ub <- utils::read.csv(gzfile(catalogo), colClasses = "character", encoding = "UTF-8")
prov <- unique(data.frame(ubigeo = substr(ub$ubigeo, 1, 4), departamento = ub$departamento, provincia = ub$provincia))
prov$clave <- paste(norm(prov$departamento), norm(prov$provincia), sep = "|")
if (anyDuplicated(prov$ubigeo)) stop("El catálogo del INEI repite un ubigeo de provincia.", call. = FALSE)

limites <- jsonlite::fromJSON(entrada, simplifyVector = FALSE)
fuente <- limites$fuente %||% ""
claves <- vapply(limites$provincias, function(p) {
  n <- norm(p$nombre)
  if (!is.na(EQUIVALENCIAS[n])) n <- EQUIVALENCIAS[[n]]
  paste(norm(p$departamento), n, sep = "|")
}, "")
asignado <- prov$ubigeo[match(claves, prov$clave)]
malos <- vapply(limites$provincias[is.na(asignado)], function(p) sprintf("%s (%s)", p$nombre, p$departamento), "")
if (length(malos)) stop("Provincias sin ubigeo: ", paste(malos, collapse = "; "), call. = FALSE)
if (anyDuplicated(asignado)) stop("Ubigeos con dos provincias: ", paste(unique(asignado[duplicated(asignado)]), collapse = ", "),
                                  call. = FALSE)
faltan <- setdiff(prov$ubigeo, asignado)
if (length(faltan)) stop("Ubigeos de provincia sin geometría: ", paste(faltan, collapse = ", "), call. = FALSE)

# Simplificación de Douglas-Peucker sobre lon/lat, a unos 500 m (0.005 grados), y 4 decimales.
dp <- function(m, tol) {
  n <- nrow(m); if (n <= 4) return(m)
  keep <- rep(FALSE, n); keep[c(1, n)] <- TRUE; pila <- list(c(1, n))
  while (length(pila)) {
    s <- pila[[length(pila)]]; pila[[length(pila)]] <- NULL; i <- s[1]; j <- s[2]
    if (j <= i + 1) next
    a <- m[i, ]; b <- m[j, ]; ix <- (i + 1):(j - 1); dx <- b[1] - a[1]; dy <- b[2] - a[2]; L <- sqrt(dx^2 + dy^2)
    d <- if (L == 0) sqrt((m[ix, 1] - a[1])^2 + (m[ix, 2] - a[2])^2) else abs(dy * m[ix, 1] - dx * m[ix, 2] + b[1] * a[2] - b[2] * a[1]) / L
    k <- which.max(d)
    if (d[k] > tol) { keep[ix[k]] <- TRUE; pila <- c(pila, list(c(i, ix[k]), c(ix[k], j))) }
  }
  m[keep, , drop = FALSE]
}
TOL <- 0.005
anillo <- function(r) {
  m <- do.call(rbind, lapply(r, function(xy) c(as.numeric(xy[[1]]), as.numeric(xy[[2]]))))
  m <- dp(m, TOL)
  if (nrow(m) < 4) return(NULL)
  if (any(m[1, ] != m[nrow(m), ])) m <- rbind(m, m[1, ])
  lapply(seq_len(nrow(m)), function(i) round(m[i, ], 4))
}

features <- lapply(order(asignado), function(i) {
  p <- limites$provincias[[i]]
  rings <- Filter(Negate(is.null), lapply(p$anillos, anillo))
  if (!length(rings)) stop("La provincia ", p$nombre, " queda sin anillos al simplificar.", call. = FALSE)
  fila <- prov[prov$ubigeo == asignado[[i]], ]
  list(type = "Feature",
       properties = list(ubigeo = asignado[[i]], provincia = fila$provincia, departamento = fila$departamento),
       geometry = list(type = "MultiPolygon", coordinates = lapply(rings, function(r) list(r))))
})
geo <- list(type = "FeatureCollection", fuente = fuente, features = features)
writeLines(jsonlite::toJSON(geo, auto_unbox = TRUE, digits = NA), salida, useBytes = TRUE)
cat(sprintf("Escrito %s: %d provincias, %s bytes\n", salida, length(features), format(file.size(salida))))
