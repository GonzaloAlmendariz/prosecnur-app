#!/usr/bin/env Rscript
# El gate de un ÁREA del backend: sus suites MÁS los contratos transversales.
#
# **Por qué existe.** La clase 6 del loop de robustez: un gate que no se corre.
# `test-errors-registry.R` llevó tres commits en rojo porque el gate del área de
# aulas era «las suites que toqué», y los contratos transversales no se tocan
# nunca — se rompen desde lejos. Lo mismo vale para el contrato de NAMESPACE y
# para los guards de campos y vocabulario, que existen justamente para caer
# cuando alguien cambia algo en OTRO archivo.
#
# Una lista en un documento no arregla eso: hay que acordarse de leerla. Un
# comando sí, porque el que tiene prisa escribe el comando.
#
#   Rscript scripts/gate-area.R aulas --patron "refuerzo|reemplazo|marcas"
#   Rscript scripts/gate-area.R aulas        # TODAS las de aulas: 250 suites, lento
#   Rscript scripts/gate-area.R --transversales   # solo los contratos: unos 5 min
#
# `--patron` es lo normal durante el trabajo: el área entera se reserva para el
# cierre. Los transversales entran SIEMPRE, se acote lo que se acote — que es
# justamente el punto.
#
# Devuelve código 1 si algo falla, para poder encadenarlo.

args <- commandArgs(trailingOnly = TRUE)
area <- if (length(args)) args[[1]] else "aulas"
solo_transversales <- identical(area, "--transversales")
patron_arg <- if (length(args) > 2 && identical(args[[2]], "--patron")) args[[3]] else NULL

# Los que se corren SIEMPRE, sea cual sea el área. No son «de aulas»: son del
# backend, y cada uno cae por un cambio hecho en otro sitio.
TRANSVERSALES <- c(
  "test-errors-registry.R",          # un E_* nuevo sin registrar
  "test-namespace-contract.R",       # un @export sin roxygenise, o uno ajeno colado
  "test-monitoreo-aulas-campos-declarados.R",   # un campo que el normalizador se traga
  "test-monitoreo-aulas-estado-normalizado.R",  # un motor que compara el estado en crudo
  "test-helpers-sin-duplicar.R",                # un micro-helper redefinido por módulo
  "test-guards-que-guardan.R",                  # un guard que dejó de encontrar su objeto
  "test-session-schema.R",                      # una clave de sesión nueva sin censar (persistencia del .pulso)
  # Recorren todo api/R y vigilan el backend entero, pero ningún área los corría (2026-11-04):
  "test-api-http-transporte.R",                 # una llamada HTTP nueva sin timeout, en cualquier módulo
  "test-jobs-secretos-limpieza.R",              # un job que guarda un secreto sin limpiarlo al terminar
  "test-sin-rutas-personales.R",                # una ruta de usuario (/Users/<nombre>/) en código de producto
  "test-descargas-entrega.R",                   # un Content-Disposition a mano o un entregable escrito relativo al cwd
  "test-entregables-catalogo.R",                # un kind registrado en cualquier módulo sin entrada en el catálogo (ADR 0133)
  "test-ceros-izq-portable.R",                  # un sprintf("%0Ns") que en Linux y Windows rellena con espacios
  "test-errors-api-error-reemision.R",         # un tryCatch(api_error = stop, error = h) que pierde el código del error
  "test-analitica-config-lectura.R"             # un s$analitica_config en cualquier archivo, que por coincidencia parcial lee el contenedor por base
)

# Recorren todo api/R pero lo que vigilan es de UN área, y su área ya los corre: no son transversales.
# `scripts/tests/gateAreaTransversales.test.mjs` exige que toda suite que lee todos los .R esté en una de
# las dos listas, para que un contrato nuevo no quede fuera de los gates sin que nadie lo decida.
RECORREN_PERO_SON_DEL_AREA <- c(
  "test-hojas-ruta-bitacora.R",   # cada acción del vocabulario de la bitácora tiene quien la emita
  "test-hojas-ruta-ficha-pdf.R",  # un asset retirado de la ficha que nadie vuelva a referir
  "test-graficos-contraste-alto.R", # ningún texto que llega a una lámina promete "otra lámina": recorre api/R, pero vigila a Gráficos
  "test-comparaciones-solo-encuestas.R", # toda comparación entre bases compara encuestas (ADR 0157): recorre api/R, pero vigila a Analítica
  "test-leyenda-grob-graficadores.R" # la leyenda va abajo en todos los graficadores: recorre api/R, pero vigila a Gráficos
)

dir_tests <- file.path("api", "tests", "testthat")
if (!dir.exists(dir_tests)) stop("Ejecuta esto desde la raíz del repo.", call. = FALSE)

# Sin `%||%`: ese helper vive en el paquete y aquí todavía no está cargado.
patron <- if (is.null(patron_arg)) area else patron_arg
del_area <- if (solo_transversales) character(0) else
  list.files(dir_tests, pattern = paste0("^test-.*(", patron, ").*\\.R$"))
suites <- unique(c(del_area, TRANSVERSALES))
suites <- suites[file.exists(file.path(dir_tests, suites))]

if (solo_transversales) {
  cat(sprintf("Contratos transversales: %d suites\n\n", length(suites)))
} else {
  cat(sprintf("Gate del área «%s»: %d suites (%d del área + %d transversales)\n\n",
              area, length(suites), length(del_area), length(TRANSVERSALES)))
}

suppressMessages(pkgload::load_all("api", quiet = TRUE))
total_ok <- 0L
total_ko <- 0L
rotas <- character(0)
detalle <- character(0)
for (suite in suites) {
  res <- try(testthat::test_file(file.path(dir_tests, suite), reporter = "silent"), silent = TRUE)
  if (inherits(res, "try-error")) {
    cat(sprintf("  %-58s ERROR AL CARGAR\n", suite))
    rotas <- c(rotas, suite)
    detalle <- c(detalle, sprintf("%s\n%s", suite, trimws(res)))
    next
  }
  d <- as.data.frame(res)
  ok <- sum(d$passed)
  ko <- sum(d$failed) + sum(d$error)
  total_ok <- total_ok + ok
  total_ko <- total_ko + ko
  if (ko > 0) rotas <- c(rotas, suite)
  for (caso in res) for (e in caso$results) {
    if (inherits(e, c("expectation_failure", "expectation_error"))) {
      detalle <- c(detalle, sprintf("%s: %s\n%s", suite, caso$test, conditionMessage(e)))
    }
  }
  cat(sprintf("  %-58s %5d pass %s\n", suite, ok,
              if (ko > 0) sprintf("/ %d FALLA", ko) else ""))
}

cat(sprintf("\n%d pass · %d fail · %d suites rotas\n", total_ok, total_ko, length(rotas)))
if (length(rotas)) {
  cat("\n", paste(detalle, collapse = "\n\n"), "\n\n", sep = "")
  cat("ROTAS: ", paste(rotas, collapse = ", "), "\n")
  quit(status = 1L)
}
