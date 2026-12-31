#!/usr/bin/env Rscript
# =============================================================================
# informe_ppt_exportar.R — exporta un informe PPT completo con el motor de un árbol dado, sin levantar la app
# =============================================================================
#
# Uso: Rscript api/scripts/informe_ppt_exportar.R <árbol> <origen> <salida.pptx>
#   <árbol>   carpeta del repo cuyo motor se usa (la de trabajo o un worktree de otra versión).
#   <origen>  `recetario` (catálogo de láminas), `extremo` (el mismo con textos largos) o la ruta de un .pulso.
#
# Usa los mismos argumentos y el mismo worker que la exportación de la app (`.graficos_ppt_job_args`,
# `graficos_job_worker_ppt`). Lo llama `comparar_informes_ppt.R` una vez por versión, cada una en su proceso.

invisible(suppressWarnings(Sys.setlocale("LC_ALL", "en_US.UTF-8")))
a <- commandArgs(trailingOnly = TRUE)
if (length(a) != 3L) stop("uso: Rscript api/scripts/informe_ppt_exportar.R <árbol> <recetario|extremo|ruta.pulso> <salida.pptx>", call. = FALSE)
arbol <- normalizePath(a[[1]], mustWork = TRUE); origen <- a[[2]]; salida <- file.path(normalizePath(dirname(a[[3]]), mustWork = TRUE), basename(a[[3]]))
if (!origen %in% c("recetario", "extremo")) origen <- normalizePath(origen, mustWork = TRUE)
setwd(arbol); Sys.setenv(PULSO_REPO_ROOT = arbol)
suppressMessages(pkgload::load_all("api", quiet = TRUE))
set.seed(20261219)   # las posiciones que el motor sortea no son diferencias entre versiones
ns <- asNamespace("prosecnurapp")

if (identical(origen, "extremo")) {
  library(testthat)
  e <- new.env(parent = ns); sys.source("api/tests/testthat/helper-catalogo-extremo.R", e)
  suppressMessages(e$catalogo_extremo_mazo(salida))
} else {
  sid <- if (identical(origen, "recetario")) ns$.catalogo_recetario_sesion(file.path(tempdir(), "recetario")) else ns$load_pulso(origen)$session_id
  cfg <- ns$session_get(sid)$graficos_config
  args <- ns$.graficos_ppt_job_args(sid, cfg, ns$.normalize_plan(cfg$plan), cfg$presets, ns$.graficos_processing_sources(sid))
  args$result_path <- salida
  suppressMessages(suppressWarnings(do.call(ns$graficos_job_worker_ppt, args)))
}
if (!file.exists(salida)) stop("El motor no escribió el informe.", call. = FALSE)
