#!/usr/bin/env Rscript
# =============================================================================
# Anonimiza un .pulso real y lo deja listo para versionar como fixture
# =============================================================================
#
#   Rscript api/scripts/pulso_anonimizar.R \
#     --origen "/ruta/ACNUR_PDM.pulso" \
#     --destino "api/inst/reference_projects/acnur_pdm/acnur_pdm.pulso" \
#     --slug acnur_pdm
#
# La sal sale de PROSECNUR_ANON_SALT. NO se versiona y no viaja en el fixture:
# es lo único que impide que alguien con una lista de nombres candidatos
# confirme, por fuerza bruta contra el fixture publicado, quién participó en el
# estudio real. Sin ella el seudónimo sería recomputable por cualquiera.
#
# Con --verificar solo corre el detector sobre un .pulso ya escrito.
#
# Si la traducción de decisiones deja valores originales en el estado, el script
# dice en qué ramas (sin los valores), borra el destino y sale con 1. Con
# --aceptar-originales los acepta y sigue: es para ramas que no se traducen a
# propósito, como el instrumento, y sólo después de revisarlas.
#
# Con --agrupar-menores-de N, los valores de variables geográficas de texto
# libre (distrito, provincia, lugar de nacimiento) con menos de N casos en su
# tabla pasan a "Otro". Apagado por defecto: agrupar cambia lo que el fixture
# reproduce, así que se decide viendo el aviso de columnas con celdas pequeñas
# que el script imprime siempre. Nunca toca las variables que citan Cálculo de
# muestra, Hojas de ruta o las cuotas (pulso_anonimizar_celdas.R).
#
# Las columnas cuyo contenido nombra instituciones (colegio, universidad,
# municipalidad, consorcio) se listan para revisarlas a mano; no se traducen.
#
# Con --solo-encuestadores el origen es un fixture YA anonimizado y sólo se trata
# el equipo de campo (lista de Monitoreo, asignación territorial, equipo del
# Planner y sus copias derivadas); el resto queda intacto. Es la vía para sanear
# un fixture publicado antes de que el anonimizador viera esas claves.

script_path <- local({
  a <- commandArgs(trailingOnly = FALSE)
  hit <- a[startsWith(a, "--file=")]
  if (length(hit)) sub("--file=", "", hit[[1]]) else "api/scripts/pulso_anonimizar.R"
})
repo_root <- normalizePath(file.path(dirname(script_path), "..", ".."), mustWork = FALSE)
api_dir <- file.path(repo_root, "api")
Sys.setenv(PULSO_REPO_ROOT = repo_root, PULSO_API_DIR = api_dir)
suppressMessages(pkgload::load_all(api_dir, quiet = TRUE))

args <- commandArgs(trailingOnly = TRUE)

arg_valor <- function(nombre, default = NULL) {
  eq <- paste0("--", nombre, "=")
  hit <- args[startsWith(args, eq)]
  if (length(hit)) return(sub(eq, "", hit[[1]], fixed = TRUE))
  idx <- match(paste0("--", nombre), args)
  if (!is.na(idx) && idx < length(args)) return(args[[idx + 1L]])
  default
}
tiene_flag <- function(nombre) paste0("--", nombre) %in% args

if (tiene_flag("help") || !length(args)) {
  cat("uso: pulso_anonimizar.R --origen <in.pulso> --destino <out.pulso> [--slug <slug>] [--aceptar-originales] [--agrupar-menores-de <N>]\n")
  cat("     pulso_anonimizar.R --verificar <fixture.pulso>\n")
  cat("     pulso_anonimizar.R --solo-encuestadores --origen <fixture.pulso> --destino <out.pulso>\n")
  cat("     pulso_anonimizar.R --sanear-restos --origen <fixture.pulso> --destino <out.pulso> [--renombrar viejo=nuevo,...]\n")
  quit(status = 0)
}

# --- modo verificación --------------------------------------------------------
verificar <- arg_valor("verificar")
if (!is.null(verificar)) {
  hallazgos <- pulso_detectar_pii(verificar)
  if (!nrow(hallazgos)) {
    cat(sprintf("[anonimizar] OK: sin PII detectable en %s\n", basename(verificar)))
    quit(status = 0)
  }
  cat(sprintf("[anonimizar] FALLA: %d hallazgos en %s\n", nrow(hallazgos), basename(verificar)))
  # Sólo tipo, ubicación y conteo: el valor hallado no sale a la consola.
  print(.pulso_pii_hallazgos_para_consola(hallazgos))
  quit(status = 1)
}

# --- modo anonimización -------------------------------------------------------
origen <- arg_valor("origen")
destino <- arg_valor("destino")
if (is.null(origen) || is.null(destino)) {
  stop("Faltan --origen y/o --destino.", call. = FALSE)
}

# --- modo saneamiento de restos ------------------------------------------------
# Para un fixture YA publicado: bases .sav/.dta/.csv de files/, columnas de
# nombre neutro con etiqueta personal, catálogos de Monitoreo y dominios de
# correo (pulso_anonimizar_restos.R). --renombrar viejo=nuevo,viejo2=nuevo2
# cambia nombres de archivo que citan a la institución.
if (tiene_flag("sanear-restos")) {
  .pulso_anon_exigir_destino_distinto(origen, destino)
  pares <- strsplit(strsplit(arg_valor("renombrar", ""), ",", fixed = TRUE)[[1]], "=", fixed = TRUE)
  pares <- Filter(function(p) length(p) == 2L, pares)
  renombrar <- stats::setNames(vapply(pares, `[[`, "", 2L), vapply(pares, `[[`, "", 1L))
  r <- pulso_sanear_restos(origen, destino, renombrar = renombrar)
  cat(sprintf("[anonimizar] restos saneados: %d base(s) de files/\n", r$bases))
  hallazgos <- pulso_detectar_pii(destino)
  if (nrow(hallazgos)) {
    print(.pulso_pii_hallazgos_para_consola(hallazgos))
    unlink(destino)
    quit(status = 1)
  }
  cat(sprintf("[anonimizar] OK: sin PII detectable en %s\n", basename(destino)))
  quit(status = 0)
}
slug <- arg_valor("slug", tools::file_path_sans_ext(basename(destino)))
# Antes de cualquier otra cosa: con el destino igual al origen, un fallo más
# abajo borraría el .pulso original.
.pulso_anon_exigir_destino_distinto(origen, destino)

sal <- Sys.getenv("PROSECNUR_ANON_SALT", "")
if (!nzchar(sal)) {
  sal <- paste0("efimera-", paste(sample(c(letters, 0:9), 24, replace = TRUE), collapse = ""))
  cat("[anonimizar] AVISO: PROSECNUR_ANON_SALT no esta definida.\n")
  cat("[anonimizar] Se usa una sal efimera: el fixture sera valido pero NO reproducible.\n")
  cat("[anonimizar] Para regenerarlo identico, exporta una sal estable y guardala fuera del repo.\n")
}

# Sólo el nombre del archivo: la ruta completa puede identificar al cliente.
cat(sprintf("[anonimizar] origen : %s\n", basename(origen)))
cat(sprintf("[anonimizar] destino: %s\n", basename(destino)))

if (tiene_flag("solo-encuestadores")) {
  r <- pulso_anonimizar_encuestadores_archivo(origen, destino, sal = sal)
  cat(sprintf("[anonimizar] equipo: %d personas, %d DNI, %d registros reescritos, %d celdas derivadas, %d Excel de origen, %d xlsx barridos\n",
              r$n_personas, r$n_dnis, r$n_registros, r$n_celdas_derivadas, r$n_fuentes_reescritas, r$n_xlsx_barridos))
  hallazgos <- pulso_detectar_pii(destino)
  if (nrow(hallazgos)) {
    cat(sprintf("\n[anonimizar] FALLA: quedaron %d hallazgos de PII.\n", nrow(hallazgos)))
    print(.pulso_pii_hallazgos_para_consola(hallazgos))
    unlink(destino, force = TRUE)
    quit(status = 1)
  }
  cat(sprintf("[anonimizar] OK: %s, sin PII detectable.\n", basename(destino)))
  quit(status = 0)
}

agrupar_txt <- arg_valor("agrupar-menores-de", "0")
agrupar <- suppressWarnings(as.integer(agrupar_txt))
if (is.na(agrupar) || agrupar < 0L || !grepl("^[0-9]+$", agrupar_txt)) {
  stop("--agrupar-menores-de espera un entero mayor o igual que 0.", call. = FALSE)
}

reporte <- pulso_anonimizar_archivo(origen, destino, sal = sal, slug = slug, agrupar_menores_de = agrupar)

cat(sprintf("[anonimizar] tablas tocadas       : %d\n", reporte$n_tablas_tocadas))
cat(sprintf("[anonimizar] nombres seudonimizados: %d\n", reporte$n_nombres_seudonimizados))
# ADR 0156 §5: la base del cliente de las campañas telefónicas no se anonimiza, se vacía (files/base_cliente/).
cat(sprintf("[anonimizar] base del cliente      : %d archivo(s) retirados de files/base_cliente/\n",
            as.integer(reporte$base_cliente_retirada %||% 0L)))
cat(sprintf("[anonimizar] logos neutralizados  : %d (retirados sin PNG: %d)\n",
            reporte$n_logos_neutralizados, length(reporte$logos_retirados)))
cat(sprintf("[anonimizar] encuestadores (lista) : %d (asignaciones recodificadas: %d, Excel reescritos: %d)\n",
            reporte$n_encuestadores_seudonimizados, reporte$n_asignaciones_territoriales_recodificadas,
            reporte$n_fuentes_encuestadores_reescritas))
for (t in reporte$tablas) {
  cat(sprintf("  - %s (%d filas)\n", t$ruta, t$filas))
  if (length(t$columnas_pii)) {
    cat(sprintf("      columnas PII : %s\n", paste(t$columnas_pii, collapse = ", ")))
  }
  if (t$reemplazos_abiertas > 0) {
    cat(sprintf("      abiertas     : %d reemplazos en %s\n",
                t$reemplazos_abiertas, paste(t$columnas_abiertas, collapse = ", ")))
  }
}

# Celdas pequeñas e instituciones: ruta, columna y conteos, nunca los valores.
linea_celdas <- function(x) sprintf("  - %s: %s (%d valor%s, %d caso%s)", x$ruta, x$columna,
                                    x$n_valores, if (x$n_valores == 1L) "" else "es",
                                    x$n_casos, if (x$n_casos == 1L) "" else "s")
if (length(reporte$celdas_agrupadas)) {
  cat(sprintf("[anonimizar] celdas agrupadas en \"Otro\" (menos de %d casos):\n", agrupar))
  cat(paste0(vapply(reporte$celdas_agrupadas, linea_celdas, ""), "\n"), sep = "")
}
if (length(reporte$columnas_celdas_pequenas)) {
  cat(sprintf("[anonimizar] AVISO: columnas geográficas con valores de menos de %d casos (sin agrupar; usa --agrupar-menores-de):\n",
              .PULSO_ANON_UMBRAL_AVISO))
  cat(paste0(vapply(reporte$columnas_celdas_pequenas, linea_celdas, ""), "\n"), sep = "")
}
if (length(reporte$columnas_institucion)) {
  cat("[anonimizar] AVISO: columnas con nombres de institución, para revisar a mano (no se traducen):\n")
  cat(paste0(vapply(reporte$columnas_institucion, function(x) {
    sprintf("  - %s: %s (%d valor%s)", x$ruta, x$columna, x$n_valores, if (x$n_valores == 1L) "" else "es")
  }, ""), "\n"), sep = "")
}

# Originales que la traducción de decisiones dejó en el estado: conteo y ramas,
# nunca los valores. Fuera de lo aceptado explícitamente, el fixture no sale.
originales <- .pulso_anon_resumen_originales(reporte, aceptar = tiene_flag("aceptar-originales"))
cat(paste0(originales$lineas, "\n"), sep = "")
if (originales$estado != 0L) {
  unlink(destino, force = TRUE)
  cat("[anonimizar] El destino fue borrado para que no se publique por accidente.\n")
  quit(status = 1)
}

# El gate corre siempre: un fixture no se da por bueno sin verificarlo.
hallazgos <- pulso_detectar_pii(destino)
if (nrow(hallazgos)) {
  cat(sprintf("\n[anonimizar] FALLA: quedaron %d hallazgos de PII.\n", nrow(hallazgos)))
  print(.pulso_pii_hallazgos_para_consola(hallazgos))
  unlink(destino, force = TRUE)
  cat("[anonimizar] El destino fue borrado para que no se publique por accidente.\n")
  quit(status = 1)
}

tam <- file.info(destino)$size
cat(sprintf("\n[anonimizar] OK: %s (%.1f MB), sin PII detectable.\n", basename(destino), tam / 1024^2))
