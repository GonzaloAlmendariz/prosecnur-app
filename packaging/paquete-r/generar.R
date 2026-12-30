# Genera el paquete de R `prosecnur` a partir del motor de la aplicación.
#
#   Rscript packaging/paquete-r/generar.R <carpeta de salida>
#
# El motor no se copia a mano ni se versiona dos veces: se lee `api/R`, se toman
# las funciones que usa la capa pública (`packaging/paquete-r/R/pq-*.R`) con
# todas las que ellas necesitan, y se escriben tal cual. Decisión: ADR 0173.

argumentos <- commandArgs(TRUE)
este <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE))
raiz <- normalizePath(file.path(dirname(este), "..", ".."))
aqui <- file.path(raiz, "packaging", "paquete-r")
salida <- if (length(argumentos)) argumentos[1] else file.path(raiz, "build", "paquete-r", "prosecnur")
PAQUETE <- "prosecnur"
MOTOR <- "prosecnurapp"

# Funciones de la aplicación que solo tienen sentido con una sesión abierta. El
# motor las consulta para saber si hay un proyecto: en el paquete nunca lo hay.
CORTES <- c(
  session_get = "function(...) stop(\"El paquete no trabaja con sesiones.\", call. = FALSE)"
)

leer_archivo <- function(ruta) {
  e <- parse(ruta, keep.source = TRUE, encoding = "UTF-8")
  textos <- vapply(attr(e, "srcref"), function(s) paste(as.character(s, useSource = TRUE), collapse = "\n"), "")
  lapply(seq_along(e), function(i) {
    x <- e[[i]]
    asigna <- is.call(x) && as.character(x[[1]])[1] %in% c("<-", "=")
    destino <- if (asigna) x[[2]]
    simple <- asigna && (is.name(destino) || is.character(destino))
    list(archivo = basename(ruta), nombre = if (simple) as.character(destino) else NA_character_,
         sobre = if (asigna && !simple) all.vars(destino)[1] else NA_character_, codigo = x, texto = textos[i])
  })
}

# Nombres que usa una expresión. Recorre también los valores por defecto de los
# argumentos, que all.names() no ve, y los nombres que se buscan como texto.
nombres_de <- function(x) {
  out <- new.env()
  paquetes <- new.env()
  recorrer <- function(e) {
    if (is.name(e)) {
      n <- as.character(e)
      if (nzchar(n)) assign(n, TRUE, out)
    } else if (is.call(e)) {
      f <- if (is.name(e[[1]])) as.character(e[[1]]) else ""
      if (f %in% c("::", ":::")) { assign(as.character(e[[2]]), TRUE, paquetes); return(invisible()) }
      if (f %in% c("exists", "get", "get0", "match.fun", "do.call", "requireNamespace") && length(e) > 1L && is.character(e[[2]])) {
        if (f == "requireNamespace") assign(e[[2]], TRUE, paquetes) else assign(e[[2]], TRUE, out)
      }
      if (f == "$" || f == "@") { recorrer(e[[2]]); return(invisible()) }
      partes <- as.list(e)
      for (i in seq_along(partes)) if (!identical(partes[[i]], quote(expr = ))) recorrer(partes[[i]])
    } else if (is.character(e)) {
      # Las reglas de validación se escriben como texto con el nombre de su función.
      for (n in unlist(regmatches(e, gregexpr("\\.[a-z][A-Za-z0-9_]*(?=\\()|\\.vd_[A-Za-z0-9_]+", e, perl = TRUE)))) assign(n, TRUE, out)
    } else if (is.pairlist(e) || is.list(e)) {
      for (i in seq_along(e)) if (!identical(e[[i]], quote(expr = ))) recorrer(e[[i]])
    }
  }
  recorrer(x)
  list(nombres = ls(out, all.names = TRUE), paquetes = ls(paquetes))
}

archivos <- function(carpeta) {
  a <- list.files(carpeta, "\\.R$", full.names = TRUE)
  a[order(basename(a), method = "radix")]
}

motor <- unlist(lapply(archivos(file.path(raiz, "api", "R")), leer_archivo), recursive = FALSE)
fachada <- unlist(lapply(archivos(file.path(aqui, "R")), leer_archivo), recursive = FALSE)
nombre_motor <- vapply(motor, `[[`, "", "nombre")
sobre_motor <- vapply(motor, `[[`, "", "sobre")
nombre_fachada <- stats::na.omit(vapply(fachada, `[[`, "", "nombre"))
# Con dos definiciones del mismo nombre R se queda con la última.
vigente <- !is.na(nombre_motor) & !duplicated(nombre_motor, fromLast = TRUE)
indice <- stats::setNames(which(vigente), nombre_motor[vigente])

choque <- intersect(nombre_fachada, names(indice))
if (length(choque)) stop("La capa pública redefine funciones del motor: ", paste(choque, collapse = ", "))

usa_fachada <- lapply(fachada, function(x) nombres_de(x$codigo))
pendientes <- setdiff(intersect(unlist(lapply(usa_fachada, `[[`, "nombres")), names(indice)), nombre_fachada)
# print() y compañía llegan por su clase, no por su nombre.
metodos <- character()
van <- integer()
por <- new.env()
paquetes <- unlist(lapply(usa_fachada, `[[`, "paquetes"))
usados <- unique(unlist(lapply(usa_fachada, `[[`, "nombres")))
vistos <- character()
while (length(pendientes)) {
  vistos <- c(vistos, pendientes)
  i <- indice[pendientes]
  i <- c(i, which(sobre_motor %in% pendientes))
  van <- union(van, i)
  nuevos <- character()
  for (k in i) {
    if (identical(motor[[k]]$nombre %in% names(CORTES), TRUE)) next
    u <- nombres_de(motor[[k]]$codigo)
    paquetes <- c(paquetes, u$paquetes)
    usados <- c(usados, u$nombres)
    n <- intersect(u$nombres, names(indice))
    for (z in setdiff(n, c(vistos, nuevos))) assign(z, motor[[k]]$nombre, por)
    nuevos <- union(nuevos, n)
  }
  pendientes <- setdiff(nuevos, vistos)
}
van <- sort(van)
usados <- unique(usados)

if (identical(Sys.getenv("PAQUETE_R_DETALLE"), "1")) {
  saveRDS(list(motor = motor[van], por = as.list(por, all.names = TRUE), paquetes = table(paquetes)), "/tmp/paquete-r-detalle.rds")
}

adaptar <- function(x) {
  x <- gsub(MOTOR, PAQUETE, x, fixed = TRUE)
  # Los archivos que escribe el paquete no llevan el nombre de una institución.
  x <- gsub('"(PULSO|Pulso) PUCP"', '""', x)
  # La aplicación busca las reglas de validación entre los objetos globales; en
  # un paquete están en su propio espacio.
  gsub("(get0?\\([^()]*?)(envir\\s*=\\s*)globalenv\\(\\)", "\\1\\2asNamespace('prosecnur')", x, perl = TRUE)
}

unlink(salida, recursive = TRUE)
dir.create(file.path(salida, "R"), recursive = TRUE)
escribir <- function(texto, ...) {
  con <- file(file.path(salida, ...), "wb")
  on.exit(close(con))
  writeBin(charToRaw(enc2utf8(paste0(paste(texto, collapse = "\n"), "\n"))), con)
}

de <- vapply(motor[van], `[[`, "", "archivo")
for (a in unique(de)) {
  escribir(unlist(lapply(motor[van][de == a], function(x) {
    if (identical(x$nombre %in% names(CORTES), TRUE)) return(c(paste(x$nombre, "<-", CORTES[[x$nombre]]), ""))
    c(adaptar(x$texto), "")
  })), "R", paste0("motor-", a))
}
invisible(file.copy(archivos(file.path(aqui, "R")), file.path(salida, "R")))

# --- NAMESPACE y DESCRIPTION --------------------------------------------------

lineas <- unlist(lapply(archivos(file.path(aqui, "R")), readLines, encoding = "UTF-8"))
exporta <- sub("^([a-z_0-9.]+) <- .*$", "\\1", lineas[which(trimws(lineas) == "#' @export") + 1L])
s3 <- grepl("^print\\.", exporta)
ns_app <- readLines(file.path(raiz, "api", "NAMESPACE"), encoding = "UTF-8")
trae <- regmatches(ns_app, regexec("^importFrom\\(([^,]+),\"?([^\")]+)\"?\\)$", ns_app))
trae <- Filter(length, trae)
trae <- Filter(function(x) x[3] %in% usados, trae)
incluidos <- stats::na.omit(vapply(motor[van], `[[`, "", "nombre"))
s3_app <- ns_app[grepl("^S3method", ns_app)]
s3_app <- s3_app[vapply(strsplit(gsub("^S3method\\(|\\)$|\"", "", s3_app), ","), function(p) paste(p[1], p[2], sep = ".") %in% incluidos, NA)]
escribir(c("# Escrito por packaging/paquete-r/generar.R", paste0("export(", sort(exporta[!s3]), ")"),
  sub("^print\\.(.*)$", "S3method(print,\\1)", exporta[s3]), s3_app, vapply(trae, `[[`, "", 1L)), "NAMESPACE")

de_base <- c("base", "stats", "utils", "tools", "methods", "graphics", "grDevices", "grid", "parallel", "compiler", "splines")
paquetes <- setdiff(unique(c(paquetes, vapply(trae, `[[`, "", 2L))), c(MOTOR, PAQUETE))
app <- read.dcf(file.path(raiz, "api", "DESCRIPTION"))
lista <- function(campo) trimws(sub("\\(.*", "", strsplit(app[1, campo], ",")[[1]]))
# vctrs no figura en la aplicación porque llega con dplyr; aquí se declara.
importa <- sort(c(intersect(paquetes, setdiff(c(lista("Imports"), "vctrs"), de_base)), setdiff(intersect(paquetes, de_base), "base")))
sugiere <- sort(setdiff(paquetes, c(importa, de_base)))
d <- readLines(file.path(aqui, "DESCRIPTION.plantilla"), encoding = "UTF-8")
d <- gsub("{{version}}", app[1, "Version"], d, fixed = TRUE)
d <- gsub("{{importa}}", paste0("    ", importa, collapse = ",\n"), d, fixed = TRUE)
d <- gsub("{{sugiere}}", paste0("    ", unique(c("testthat (>= 3.0.0)", "ragg", sugiere)), collapse = ",\n"), d, fixed = TRUE)
escribir(d, "DESCRIPTION")

# --- Archivos que lee el motor ------------------------------------------------

# El logotipo de Pulso no va en el paquete: el libro de códigos sale sin él.
for (r in c("estandar/estandar_pulso.json", "fonts/liberation-sans-narrow", "hojas_ruta/cpv2025_edad_simple_distrito.csv.gz", "hojas_ruta/cpv2025_margenes_distrito.csv.gz", "catalogos/ubigeo_peru.csv.gz", "catalogos/ubigeo_peru_alias.csv")) {
  if (!file.exists(file.path(raiz, "api", "inst", r))) stop("Falta api/inst/", r)
  dir.create(file.path(salida, "inst", dirname(r)), recursive = TRUE, showWarnings = FALSE)
  file.copy(file.path(raiz, "api", "inst", r), file.path(salida, "inst", dirname(r)), recursive = TRUE)
}
# Del nomenclátor de 2017 solo hacen falta los nombres de los distritos.
for (r in c("inei2017_ciudades_edad_simple_distrito.csv.gz", "inei2017_lima_callao_edad_simple_distrito.csv")) {
  n <- utils::read.csv(file.path(raiz, "api", "inst", "hojas_ruta", r), colClasses = "character", encoding = "UTF-8")
  n <- unique(n[, c("ubigeo", "departamento", "provincia", "distrito")])
  con <- if (grepl("gz$", r)) gzfile(file.path(salida, "inst", "hojas_ruta", r), "wb") else file(file.path(salida, "inst", "hojas_ruta", r), "wb")
  utils::write.csv(n, con, row.names = FALSE)
  close(con)
}
source(file.path(aqui, "ejemplo.R"), encoding = "UTF-8", local = TRUE)
escribir_ejemplo(file.path(salida, "inst", "ejemplo"))

# --- Ayuda --------------------------------------------------------------------

# Una página por función, escrita desde el diccionario.
dic <- new.env()
sys.source(file.path(aqui, "R", "pq-90-diccionario.R"), dic)
rd <- function(x) {
  x <- gsub("([\\\\%{}])", "\\\\\\1", x)
  gsub("`([^`]+)`", "\\\\code{\\1}", x)
}
firma <- function(n) {
  f <- Filter(function(x) identical(x$nombre, n), fachada)[[1]]$codigo[[3]][[2]]
  paste0(n, "(", paste(vapply(names(f), function(a) if (identical(f[[a]], quote(expr = ))) a else paste(a, "=", paste(deparse(f[[a]]), collapse = "")), ""), collapse = ", "), ")")
}
funciones <- exporta[!s3]
sin <- c(setdiff(funciones, names(dic$.PQ_FUNCIONES)), setdiff(names(dic$.PQ_FUNCIONES), funciones))
if (length(sin)) stop("El diccionario y las funciones no coinciden: ", paste(sin, collapse = ", "))
PREPARA <- c("carpeta <- system.file(\"ejemplo\", package = \"prosecnur\")",
             "estudio <- leer_estudio(file.path(carpeta, \"datos.xlsx\"), file.path(carpeta, \"formulario.xlsx\"))")
REVISA <- "revisado <- revisar_reglas(estudio, list(horas = regla_rango(\"horas\", maximo = 60)))"
dir.create(file.path(salida, "man"))
for (n in funciones) {
  x <- dic$.PQ_FUNCIONES[[n]]
  a <- names(Filter(function(z) identical(z$nombre, n), fachada)[[1]]$codigo[[3]][[2]])
  tipo <- sub("_.*", "", n)
  devuelve <- if (n == "leer_codigos") "Una tabla (data.frame) para `codificar_abierta()` o `codificar_otro()`." else if (n == "leer_estudio") "Un estudio." else
    unname(dic$.PQ_DEVUELVE[if (tipo %in% names(dic$.PQ_DEVUELVE)) tipo else "otra"])
  ejemplo <- c(if (grepl("estudio|revisado", x$ejemplo)) PREPARA, if (grepl("revisado", x$ejemplo)) REVISA, strsplit(x$ejemplo, "\n")[[1]])
  escribir(c(paste0("\\name{", n, "}"), paste0("\\alias{", n, "}"), paste0("\\title{", rd(x$titulo), "}"),
    "\\description{", paste0("Sección ", dic$.PQ_SECCIONES[[x$seccion]], ". ", rd(x$titulo), if (nzchar(x$detalle)) paste0(". ", rd(x$detalle)) else "."), "}",
    "\\usage{", rd(firma(n)), "}",
    if (length(a)) c("\\arguments{", vapply(a, function(z) {
      d <- if (z %in% names(x$precisa)) x$precisa[[z]] else dic$.PQ_ARGUMENTOS[z]
      if (is.na(d)) stop("El argumento `", z, "` de ", n, "() no está en el diccionario.")
      paste0("  \\item{", z, "}{", rd(d), "}")
    }, ""), "}"),
    "\\value{", rd(devuelve), "}", "\\examples{", gsub("%", "\\%", ejemplo, fixed = TRUE), "}"), "man", paste0(n, ".Rd"))
}

invisible(file.copy(file.path(aqui, "tests"), salida, recursive = TRUE))
# R pide el año y el titular en LICENSE. El texto completo va aparte.
licencia <- readLines(file.path(raiz, "LICENSE"), encoding = "UTF-8")
titular <- regmatches(licencia, regexec("^Copyright \\(c\\) ([0-9]+) (.+)$", licencia))
titular <- Filter(length, titular)[[1]]
escribir(c(paste("YEAR:", titular[2]), paste("COPYRIGHT HOLDER:", titular[3])), "LICENSE")
escribir(licencia, "inst", "LICENCIA.txt")
guia <- readLines(file.path(aqui, "GUIA.md"), encoding = "UTF-8")
escribir(guia, "inst", "GUIA.md")
escribir(sub("```r-sin-correr", "```r", guia, fixed = TRUE), "README.md")

cat("Paquete en ", salida, ": ", sum(!s3), " funciones públicas, ", length(incluidos), " del motor en ", length(unique(de)), " archivos.\n",
    "Usa: ", paste(importa, collapse = ", "), "\nOpcionales: ", paste(sugiere, collapse = ", "), "\n", sep = "")
