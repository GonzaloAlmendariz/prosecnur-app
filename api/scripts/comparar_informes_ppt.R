#!/usr/bin/env Rscript
# =============================================================================
# comparar_informes_ppt.R — qué cambia en los informes completos entre dos versiones del motor
# =============================================================================
#
# Exporta los mismos informes con dos versiones del motor y dice, lámina por lámina, qué cambió: láminas, textos y cifras que se
# pierden, barras de escala bajo el mínimo, letra más chica, choques nuevos y cambios de grosor. Se corre antes de dar por
# buena una modificación del motor (ADR 0164).
#
# Uso, desde la raíz del repo:
#   Rscript api/scripts/comparar_informes_ppt.R [--antes origin/main] [--despues .] [--pulso ruta.pulso]... [--solo-pulso] [--salida carpeta]
#   Rscript api/scripts/comparar_informes_ppt.R --antes v1.pptx --despues v2.pptx
#
#   --antes, --despues  Rama, etiqueta, commit o carpeta de un árbol; o dos .pptx ya exportados. `.` es el árbol de trabajo.
#   --pulso             Un proyecto real además de los catálogos; se puede repetir. No se modifica ni se copia al repo.
#   --solo-pulso        Omite los catálogos (recetario y extremo).
#
# Escribe `diferencias.csv` y los .pptx en la carpeta de salida (por defecto, una temporal). Termina con código 1 si hay
# alguna diferencia grave (`.LAM_CMP_GRAVES`).

invisible(suppressWarnings(Sys.setlocale("LC_ALL", "en_US.UTF-8")))
a <- commandArgs(trailingOnly = TRUE)
opcion <- function(nombre, defecto = NULL) { i <- which(a == nombre); if (length(i) && max(i) < length(a)) a[i + 1L] else defecto }
raiz <- normalizePath(".", mustWork = TRUE)
if (!file.exists(file.path(raiz, "api", "DESCRIPTION"))) stop("Se corre desde la raíz del repo.", call. = FALSE)
antes <- opcion("--antes", "origin/main")[1]; despues <- opcion("--despues", ".")[1]
pulsos <- opcion("--pulso", character(0))
salida <- opcion("--salida", tempfile("comparar_informes_"))[1]; dir.create(salida, recursive = TRUE, showWarnings = FALSE)
salida <- normalizePath(salida)
suppressMessages(pkgload::load_all(file.path(raiz, "api"), quiet = TRUE))

es_pptx <- grepl("[.]pptx$", c(antes, despues), ignore.case = TRUE)
if (any(es_pptx) && !all(es_pptx)) stop("Con un .pptx, los dos lados deben ser .pptx.", call. = FALSE)

# Un árbol por versión: la carpeta dada o un worktree temporal, que se quita al terminar.
temporales <- character(0)
quitar_temporales <- function(...) { for (d in temporales) system2("git", c("worktree", "remove", "--force", shQuote(d)), stdout = FALSE, stderr = FALSE); temporales <<- character(0) }
invisible(reg.finalizer(globalenv(), quitar_temporales, onexit = TRUE))   # también si algo falla o se interrumpe
arbol_de <- function(ref) {
  if (dir.exists(ref)) return(normalizePath(ref))
  d <- tempfile("motor_"); r <- system2("git", c("worktree", "add", "--detach", shQuote(d), shQuote(ref)), stdout = FALSE, stderr = FALSE)
  if (r != 0L) stop(sprintf("No se pudo preparar la versión '%s'. ¿Existe esa rama o commit?", ref), call. = FALSE)
  temporales <<- c(temporales, d); d
}

pares <- if (all(es_pptx)) list(informe = c(antes, despues)) else {
  origenes <- c(if (!"--solo-pulso" %in% a) c("recetario", "extremo"), pulsos)
  if (!length(origenes)) stop("No hay nada que comparar: falta --pulso.", call. = FALSE)
  nombres <- make.unique(sub("[.]pulso$", "", basename(origenes)))
  arboles <- c(antes = arbol_de(antes), despues = arbol_de(despues))
  # Los dos lados de cada informe se exportan a la vez; los informes, uno tras otro (cada proceso ocupa cerca de 1.5 GB).
  estado <- lapply(seq_along(origenes), function(i) {
    cat("Exportando", nombres[i], "con las dos versiones\n")
    archivos <- file.path(salida, paste0(nombres[i], "_", names(arboles), ".pptx"))
    registros <- sub("[.]pptx$", ".log", archivos)
    procesos <- Map(function(arbol, archivo, registro) callr::process$new(file.path(R.home("bin"), "Rscript"),
      c(file.path(raiz, "api", "scripts", "informe_ppt_exportar.R"), arbol, origenes[i], archivo), stdout = registro, stderr = "2>&1"), arboles, archivos, registros)
    for (p in procesos) p$wait()
    mal <- vapply(procesos, function(p) p$get_exit_status() != 0L, TRUE)
    if (any(mal)) cat(sprintf("  No se pudo exportar con %s; el motivo está en %s\n", names(arboles)[mal], registros[mal]), sep = "")
    list(par = archivos, mal = any(mal))
  })
  quitar_temporales()
  if (any(vapply(estado, `[[`, TRUE, "mal"))) quit(status = 2)
  stats::setNames(lapply(estado, `[[`, "par"), nombres)
}

todo <- do.call(rbind, lapply(names(pares), function(n) {
  r <- .lam_comparar_mazos(pares[[n]][1], pares[[n]][2]); if (nrow(r)) cbind(informe = n, r) else NULL
}))
if (is.null(todo)) { cat("Sin diferencias.\n"); quit(status = 0) }
utils::write.csv(todo, file.path(salida, "diferencias.csv"), row.names = FALSE, fileEncoding = "UTF-8")
cat("\nDiferencias por tipo:\n"); print(table(todo$hallazgo, todo$informe))
graves <- todo[todo$grave, , drop = FALSE]
if (nrow(graves)) {
  cat("\nGraves:\n")
  cat(sprintf("  [%s] %s, \"%s\": %s -> %s\n", graves$informe, graves$hallazgo, substr(graves$titulo, 1, 70), graves$antes, substr(graves$despues, 1, 120)), sep = "")
}
cat(sprintf("\nDetalle: %s\n", file.path(salida, "diferencias.csv")))
quit(status = if (nrow(graves)) 1L else 0L)
