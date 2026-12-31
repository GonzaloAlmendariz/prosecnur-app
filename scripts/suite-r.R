#!/usr/bin/env Rscript
# Corre archivos de prueba de R en varios procesos a la vez.
#
# **Por qué existe.** La suite suma 177 minutos de pruebas (medido el 2026-12-23). El CI las corría de una en una en
# cuatro máquinas que tienen cuatro procesadores, y cada PR esperaba más de una hora. Aquí cada proceso carga el paquete
# una vez y toma el siguiente archivo libre hasta que no queda ninguno. `scripts/gate-area.R` corre igual sus suites.
#
#   Rscript scripts/suite-r.R --parte 2/8              # lo que corre cada máquina del CI
#   Rscript scripts/suite-r.R --patron "^graficos-"    # los archivos test-graficos-*.R
#   Rscript scripts/suite-r.R                          # la suite entera en esta máquina
#
# `--procesos` cambia cuántos corren a la vez (4, o menos si la máquina tiene menos procesadores). `--margen-mb` cambia
# cuánta memoria suma un proceso antes de que otro lo releve.
#
# Sale con 1 si una prueba falla, si un archivo no se puede correr o si un proceso termina antes de tiempo.

# R no devuelve al sistema la memoria que deja de usar: tras un archivo pesado un proceso ocupa hasta 2.3 GB y usa 0.6
# (medido el 2026-12-23). Con cuatro procesos así, más los servidores y trabajos que abren las pruebas, la máquina del CI
# agotaba sus 16 GB y se caía. El proceso que suma más de este margen sobre lo que pesaba al cargar el paquete se cierra al
# terminar su archivo, y uno nuevo sigue con la cola.
MARGEN_MB <- 500
RELEVO <- 75L

# Los archivos que en el CI tardan más de 100 segundos, de mayor a menor (medidos el 2026-12-23). Se reparten primero,
# uno por máquina, y cada máquina empieza por los suyos: así ninguno arranca cuando los demás procesos ya terminaron. La
# lista solo cambia el orden: un nombre que falte o sobre no deja ninguna prueba sin correr. Al final de cada corrida
# salen los más lentos.
LENTOS <- c(
  "graficos-geometria-extrema", "calc-muestra-aulas-mc-grano-contracasos", "monitoreo-territorial-manzana-en-uso",
  "lamina-grilla-dona-histograma", "monitoreo-territorial-cache-fase", "calc-muestra-aulas-mc-grano-titular",
  "reference-projects-fixtures", "xlsform-formulario-tanda2", "word-multiapiladas-modos", "calc-muestra-aulas",
  "dashboard-tablero-paquete", "xlsform-formulario-pdf", "dashboard-tablero-resolver", "audit-reference",
  "monitoreo-supervision-dirigida", "dashboard-tablero-diferencias-grupos", "graficos-miniaturas-http",
  "ola3-cuatro-respaldo", "collection-territorial-papel-conteo-paridad", "lamina-partir-composicion",
  "analitica-cruces-preview", "dashboard-tablero-paquete-comparar", "calc-muestra-aulas-mc-budget",
  "lamina-resumen-ranura", "analitica-frecuencias-preview", "audit-projects",
  "dashboard-tablero-paquete-comparar-pagina", "monitoreo-publish-qa", "material-campo-qa-seed",
  "monitoreo-acreditacion-apertura-rapida", "monitoreo-engine", "monitoreo-supervision-rondas",
  "dashboard-tablero-publicar", "collection-deployment-huella-lectura", "validacion-methodology-report",
  "ola4-apilada-medio-espacio", "graficos-rotulos-resumen", "dashboard-tablero-bases", "ola2-base-composicion",
  "collection-render-zonas", "dashboard-tablero-diferencias", "api-http-transporte", "lamina-avisos-lineas",
  "http-contract-jobs"
)

nombre_corto <- function(archivo) sub("[.][rR]$", "", sub("^test-", "", archivo))
lentos_primero <- function(archivos) archivos[order(match(nombre_corto(archivos), LENTOS), na.last = TRUE)]

# ---- Un proceso ------------------------------------------------------------------------------------------------------

fallas_de <- function(resultado, archivo) {
  unlist(lapply(resultado, function(caso) {
    malas <- Filter(function(e) inherits(e, c("expectation_failure", "expectation_error")), caso$results)
    vapply(malas, function(e) {
      linea <- if (is.null(e$srcref)) "" else paste0(":", as.integer(e$srcref)[[1]])
      sprintf("%s%s, \"%s\"\n%s", archivo, linea, caso$test, paste(format(e, simplify = "branch"), collapse = "\n"))
    }, character(1))
  }))
}

saltos_de <- function(resultado, archivo) {
  unlist(lapply(resultado, function(caso) {
    saltos <- Filter(function(e) inherits(e, "expectation_skip"), caso$results)
    vapply(saltos, function(e) sprintf("%s, \"%s\": %s", archivo, caso$test, conditionMessage(e)), character(1))
  }))
}

peso_mb <- function() ps::ps_memory_info()[["rss"]] / 2^20

trabajar <- function(cola) {
  plan <- readRDS(file.path(cola, "plan.rds"))
  if (!is.null(plan$paquete)) {
    # Sin el árbol de análisis de la fuente, que nadie lee: 330 MB menos por proceso y 7 s menos de carga. La opción vuelve
    # a su valor porque algunas pruebas sí piden el árbol de los archivos que revisan.
    antes <- options(keep.parse.data = FALSE)
    suppressMessages(pkgload::load_all(plan$paquete, quiet = TRUE))
    options(antes)
  }
  peso_inicial <- peso_mb()
  for (i in seq_along(plan$archivos)) {
    # Crear una carpeta es atómico: solo un proceso lo logra, y ese se queda con el archivo.
    if (!dir.create(file.path(cola, sprintf("tomado-%05d", i)), showWarnings = FALSE)) next
    archivo <- plan$archivos[[i]]
    cat("\n##### ", archivo, "\n", sep = "")
    inicio <- proc.time()[["elapsed"]]
    r <- tryCatch(
      testthat::test_file(file.path(plan$carpeta, archivo), reporter = "summary", stop_on_failure = FALSE),
      error = identity
    )
    hecho <- list(archivo = archivo, segundos = proc.time()[["elapsed"]] - inicio, pasan = 0L, fallas = NULL, saltos = NULL)
    if (inherits(r, "error")) {
      hecho$fallas <- sprintf("%s no se pudo correr\n%s", archivo, conditionMessage(r))
    } else {
      hecho$pasan <- sum(as.data.frame(r)$passed)
      hecho$fallas <- fallas_de(r, archivo)
      hecho$saltos <- saltos_de(r, archivo)
    }
    destino <- file.path(cola, sprintf("hecho-%05d.rds", i))
    saveRDS(hecho, paste0(destino, ".parcial"))
    file.rename(paste0(destino, ".parcial"), destino)
    if (peso_mb() > peso_inicial + plan$margen_mb) quit(save = "no", status = RELEVO)
  }
}

# ---- El reparto ------------------------------------------------------------------------------------------------------

# Con `parte = "k/n"`, uno de cada n archivos empezando por el k: cada archivo va a una sola máquina.
elegir <- function(archivos, parte = NULL, patron = NULL) {
  if (!is.null(patron)) archivos <- archivos[grepl(patron, nombre_corto(archivos))]
  if (is.null(parte)) return(archivos)
  kn <- suppressWarnings(as.integer(strsplit(parte, "/", fixed = TRUE)[[1]]))
  if (length(kn) != 2L || anyNA(kn) || kn[[1]] < 1L || kn[[1]] > kn[[2]]) stop("--parte espera k/n, por ejemplo 2/8.")
  lentos_primero(archivos)[(seq_along(archivos) - 1L) %% kn[[2]] == kn[[1]] - 1L]
}

# Las pruebas que miden cuánto tarda algo corren al final y de una en una: con otras a la vez medirían la espera.
mide_tiempo <- function(rutas) {
  vapply(rutas, function(r) any(grepl("(system|proc)[.]time[(]", readLines(r, warn = FALSE), useBytes = TRUE)), logical(1),
         USE.NAMES = FALSE)
}

lineas_del_archivo <- function(registros, archivo) {
  for (registro in registros[file.exists(registros)]) {
    lineas <- readLines(registro, warn = FALSE)
    desde <- match(paste0("##### ", archivo), lineas)
    if (!is.na(desde)) return(utils::tail(lineas[desde:length(lineas)], 60L))
  }
  character(0)
}

repartir <- function(archivos, carpeta, paquete, n_procesos, margen_mb, al_terminar, en_cada_vuelta) {
  if (!length(archivos)) return(list())
  cola <- tempfile("suite-r-")
  dir.create(cola)
  on.exit(unlink(cola, recursive = TRUE), add = TRUE)
  saveRDS(list(archivos = archivos, carpeta = normalizePath(carpeta), paquete = paquete, margen_mb = margen_mb),
          file.path(cola, "plan.rds"))
  registros <- character(0)
  abrir <- function() {
    registros <<- c(registros, file.path(cola, sprintf("proceso-%d.txt", length(registros) + 1L)))
    processx::process$new(file.path(R.home("bin"), "Rscript"), c(file.path("scripts", "suite-r.R"), "--trabajador", cola),
                          stdout = registros[[length(registros)]], stderr = "2>&1", cleanup_tree = TRUE)
  }
  pide_relevo <- function(p) !p$is_alive() && identical(p$get_exit_status(), RELEVO)
  quedan <- function() length(list.files(cola, pattern = "^tomado-")) < length(archivos)
  hechos <- list()
  recoger <- function() {
    for (rds in setdiff(sort(list.files(cola, pattern = "^hecho-[0-9]+[.]rds$")), names(hechos))) {
      hechos[[rds]] <<- readRDS(file.path(cola, rds))
      al_terminar(hechos[[rds]])
    }
  }
  procesos <- lapply(seq_len(max(1L, min(n_procesos, length(archivos)))), function(i) abrir())
  repeat {
    recoger()
    en_cada_vuelta()
    procesos <- lapply(procesos, function(p) if (pide_relevo(p) && quedan()) abrir() else p)
    if (!any(vapply(procesos, function(p) p$is_alive(), logical(1)))) break
    Sys.sleep(0.5)
  }
  recoger()

  # Un proceso que muere (sin memoria, un `quit()` dentro de una prueba) deja su archivo tomado y sin resultado.
  perdidos <- setdiff(archivos, vapply(hechos, function(h) h$archivo, character(1)))
  cortes <- lapply(perdidos, function(archivo) {
    ultimas <- lineas_del_archivo(registros, archivo)
    causa <- if (length(ultimas)) "se cortó el proceso que lo corría" else "ningún proceso llegó a tomarlo"
    list(archivo = archivo, segundos = 0, pasan = 0L, saltos = NULL,
         fallas = paste(c(sprintf("%s no terminó: %s.", archivo, causa), ultimas), collapse = "\n"))
  })
  # Sin ningún resultado, lo que falló fue la carga del paquete: basta decirlo una vez.
  if (!length(hechos)) {
    cortes <- cortes[1]
    cortes[[1]]$fallas <- paste(c("Ningún proceso pudo empezar:", utils::tail(readLines(registros[[1]], warn = FALSE), 40L)),
                                collapse = "\n")
  }
  c(unname(hechos), cortes)
}

procesos_por_defecto <- function() {
  n <- parallel::detectCores()
  min(4L, if (is.na(n)) 1L else n)
}

# Corre los archivos, imprime el avance y el resumen, y devuelve TRUE si todo pasó.
correr_pruebas <- function(archivos, carpeta = file.path("api", "tests", "testthat"), paquete = "api",
                           n_procesos = procesos_por_defecto(), margen_mb = MARGEN_MB) {
  if (!file.exists(file.path("scripts", "suite-r.R"))) stop("Ejecuta esto desde la raíz del repo.")
  if (!length(archivos)) stop("Ningún archivo de pruebas coincide.")
  paquete <- if (is.null(paquete)) NULL else normalizePath(paquete)
  archivos <- lentos_primero(archivos)
  solos <- mide_tiempo(file.path(carpeta, archivos))
  cat(sprintf("%d archivos de prueba, hasta %d a la vez\n\n", length(archivos), n_procesos))

  vistos <- 0L
  avisar <- function(h) {
    vistos <<- vistos + 1L
    cat(sprintf("%5d/%d %7.1f s  %-62s %5d bien%s%s\n", vistos, length(archivos), h$segundos, nombre_corto(h$archivo), h$pasan,
                if (length(h$saltos)) sprintf(", %d sin correr", length(h$saltos)) else "",
                if (length(h$fallas)) sprintf(", %d EN ROJO", length(h$fallas)) else ""))
  }
  # Una máquina del CI que agota su memoria se pierde sin dejar registro. En las que terminan, este mínimo dice cuánto
  # margen queda.
  libre_gb <- Inf
  medir <- function() libre_gb <<- min(libre_gb, ps::ps_system_memory()[["avail"]] / 2^30)
  inicio <- Sys.time()
  hechos <- c(repartir(archivos[!solos], carpeta, paquete, n_procesos, margen_mb, avisar, medir),
              repartir(archivos[solos], carpeta, paquete, 1L, margen_mb, avisar, medir))
  minutos <- as.numeric(difftime(Sys.time(), inicio, units = "mins"))

  segundos <- vapply(hechos, function(h) h$segundos, numeric(1))
  saltos <- unlist(lapply(hechos, function(h) h$saltos))
  fallas <- unlist(lapply(hechos, function(h) h$fallas))
  if (length(saltos)) cat("\nSin correr:\n", paste0("  ", gsub("\n", " ", saltos), "\n"), sep = "")
  lentos <- utils::head(hechos[order(-segundos)], 10L)
  cat("\nLos más lentos:\n", vapply(lentos, function(h) sprintf("  %7.1f s  %s\n", h$segundos, nombre_corto(h$archivo)), ""), sep = "")
  cat(sprintf("\n%d comprobaciones bien, %d en rojo, %d sin correr. %.1f minutos (%.1f de pruebas).\n",
              sum(vapply(hechos, function(h) h$pasan, numeric(1))), length(fallas), length(saltos), minutos, sum(segundos) / 60))
  cat(sprintf("Memoria libre en el momento más cargado: %.1f de %.1f GB.\n", libre_gb, ps::ps_system_memory()[["total"]] / 2^30))
  if (length(fallas)) cat("\nEN ROJO\n\n", paste(fallas, collapse = "\n\n"), "\n", sep = "")
  !length(fallas)
}

# ---- Entrada ---------------------------------------------------------------------------------------------------------

principal <- function(args) {
  valor <- function(nombre, defecto = NULL) {
    i <- match(nombre, args)
    if (is.na(i)) return(defecto)
    if (i == length(args)) stop(sprintf("%s espera un valor.", nombre))
    args[[i + 1L]]
  }
  if ("--trabajador" %in% args) return(trabajar(valor("--trabajador")))
  carpeta <- valor("--carpeta", file.path("api", "tests", "testthat"))
  paquete <- valor("--paquete", "api")
  archivos <- elegir(sort(list.files(carpeta, pattern = "^test-.*[.][rR]$")), valor("--parte"), valor("--patron"))
  bien <- correr_pruebas(archivos, carpeta, if (paquete == "ninguno") NULL else paquete,
                         as.integer(valor("--procesos", procesos_por_defecto())), as.numeric(valor("--margen-mb", MARGEN_MB)))
  if (!bien) quit(status = 1L)
}

# Con `source()` (así lo usa scripts/gate-area.R) quedan solo las funciones.
if (sys.nframe() == 0L) principal(commandArgs(TRUE))
