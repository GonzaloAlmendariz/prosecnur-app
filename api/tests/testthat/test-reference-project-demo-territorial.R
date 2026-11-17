# Proyectos de demostración territorial probabilística (checklist `checklist-proyectos-demo-campo-2026-11-16.md`).
#
# Test rápido, sin reconstruir ni abrir la sesión: lee el manifiesto y el `state.rds` de cada .pulso y comprueba que
# el proyecto trae el recorrido completo (Ficha, Cálculo, Hojas de ruta con muestra y envío, Material con su
# asignación, Monitoreo con fuente, ocurrencias y manzana en uso), que el sha256 del manifiesto es el del archivo y
# que el estado guardado reproduce cifras del oráculo, que el generador cuenta sobre su tabla de casos.
#
# Base y grano de las cifras: formulario recibido en la fuente de respuestas de la fase de campo. Válido = con
# consentimiento, `_uuid` sin repetir (las copias de un envío duplicado quedan fuera hasta revisarse, como en el
# motor), UMP de la muestra y 18 años a más: las mismas reglas del oráculo.
#
# Si el .pulso falta, el test falla: se genera con `Rscript api/scripts/demo_campo_territorial.R`.

.dtr_slugs <- c("demo_lima", "demo_nacional")

.dtr_manifest <- function(slug) {
  path <- reference_project_path(slug)
  expect_true(file.exists(path), info = sprintf("falta %s: corre api/scripts/demo_campo_territorial.R", path))
  testthat::skip_if_not(file.exists(path))
  jsonlite::fromJSON(file.path(dirname(path), "reference-project.json"), simplifyVector = FALSE)
}

.dtr_state_cache <- new.env(parent = emptyenv())
.dtr_state <- function(slug) {
  if (is.null(.dtr_state_cache[[slug]])) .dtr_state_cache[[slug]] <- .reference_project_leer_state(reference_project_path(slug))
  .dtr_state_cache[[slug]]
}

# Válidos por la regla del oráculo, contados sobre la fuente de respuestas guardada en el snapshot.
.dtr_validos <- function(s) {
  d <- s$monitoreo_snapshot$data
  run <- s$hojas_ruta_runs$field
  hojas <- vapply(.hojas_ruta_envio_rows(run$envio$sample$blocks), function(b) as.character(b$hoja_num), "")
  edad <- suppressWarnings(as.integer(d$edad))
  dup <- duplicated(d$`_uuid`) | duplicated(d$`_uuid`, fromLast = TRUE)
  d$consent == "1" & !dup & sub("^R ", "", d$ump) %in% hojas & !is.na(edad) & edad >= 18L
}

test_that("el catálogo registra los dos demos con este generador", {
  for (slug in .dtr_slugs) {
    meta <- .reference_project_meta(slug)
    expect_true(isTRUE(meta$sintetico), info = slug)
    expect_identical(meta$generador, "api/scripts/demo_campo_territorial.R", info = slug)
    expect_true(file.exists(testthat::test_path("..", "..", "..", meta$generador)), info = slug)
  }
})

test_that("el manifiesto es sintético, declara su oráculo y sus direcciones, y el sha256 es el del archivo", {
  for (slug in .dtr_slugs) {
    m <- .dtr_manifest(slug)
    expect_identical(m$slug, slug)
    expect_true(isTRUE(m$sintetico), info = slug)
    expect_false(isTRUE(m$anonimizado), info = slug)
    expect_identical(m$project_sha256, digest::digest(file = reference_project_path(slug), algo = "sha256"), info = slug)
    expect_true(all(c("calc_muestra", "monitoreo") %in% unlist(m$modulos_cubiertos)), info = slug)
    dirs <- vapply(m$demo$direcciones, function(x) x$direccion, "")
    expect_true(all(startsWith(dirs, "/")), info = slug)
    expect_false(any(grepl("[?&](tab|stage|mesa|desk|step|reporte|vista|perfil)=", dirs)), info = slug)
    expect_gt(m$oraculo$validas, 0L)
  }
})

test_that("el estado trae el recorrido completo: Ficha, Cálculo, Hojas de ruta con muestra y envío, Material y Monitoreo", {
  for (slug in .dtr_slugs) {
    .dtr_manifest(slug)
    s <- .dtr_state(slug)
    perfiles <- .planner_leer(s)$secciones$perfiles$valor
    expect_identical(perfiles[[1]]$tipo, "territorial", info = slug)
    expect_identical(perfiles[[1]]$seleccion, "ump_aleatoria", info = slug)
    expect_identical(s$calc_muestra_estudio$macro_familia, "territorial", info = slug)
    expect_identical(s$calc_muestra_estudio$workspace$frame_mode, "territorial_handoff", info = slug)
    run <- s$hojas_ruta_runs$field
    expect_true(all(c("population", "sample_size_preview", "quota", "sample") %in% names(run$workspace_outputs)), info = slug)
    expect_false(is.null(run$envio), info = slug)
    expect_identical(run$envio$sample_fingerprint, .hojas_ruta_sample_fingerprint(run$workspace_outputs$sample), info = slug)
    expect_true(any(vapply(s$hojas_ruta_bitacora, function(e) identical(e$accion, "decision_cobertura"), TRUE)), info = slug)
    expect_identical(.mcamp_list(s)$territorial$entry$id, "territorial.principal", info = slug)
    asig <- s$material_territorial_asignacion
    expect_identical(asig$sample_fingerprint, run$envio$sample_fingerprint, info = slug)
    for (k in c("monitoreo_config", "monitoreo_sources", "monitoreo_snapshot", "monitoreo_territorial_occurrences_snapshot",
                "monitoreo_territorial_manzana_uso")) {
      expect_false(is.null(s[[k]]), info = paste(slug, k))
    }
    expect_identical(s$monitoreo_config$monitoreo_profile$family, "territorial", info = slug)
  }
})

test_that("el estado guardado reproduce las cifras del oráculo", {
  for (slug in .dtr_slugs) {
    m <- .dtr_manifest(slug)
    o <- m$oraculo
    s <- .dtr_state(slug)
    d <- s$monitoreo_snapshot$data
    run <- s$hojas_ruta_runs$field
    expect_identical(nrow(d), as.integer(o$formularios), info = slug)
    expect_identical(length(.hojas_ruta_envio_rows(run$envio$sample$blocks)), as.integer(o$titulares), info = slug)
    expect_identical(length(.hojas_ruta_envio_rows(run$envio$sample$replacement_blocks)), as.integer(o$reemplazos), info = slug)
    expect_identical(as.integer(sum(duplicated(d$`_uuid`))), as.integer(o$duplicados_uuid$uuid), info = slug)
    expect_identical(as.integer(sum(d$consent == "0")), as.integer(o$sin_consentimiento), info = slug)
    expect_identical(as.integer(sum(.dtr_validos(s))), as.integer(o$validas), info = slug)
    decl <- s$monitoreo_territorial_manzana_uso$field$declaraciones
    expect_identical(length(decl), as.integer(o$reemplazos_en_uso$declarados), info = slug)
    occ <- s$monitoreo_territorial_occurrences_snapshot$data
    expect_identical(nrow(occ), as.integer(o$ocurrencias$reportes), info = slug)
  }
})

test_that("las UMP completas cumplen la regla del motor: meta de casos y celdas de sexo y edad", {
  for (slug in .dtr_slugs) {
    u <- .dtr_manifest(slug)$oraculo$ump
    expect_identical(as.integer(u$completas + u$en_curso + u$sin_iniciar), as.integer(.dtr_manifest(slug)$oraculo$titulares), info = slug)
    expect_gt(u$completas, 0L)
    expect_lte(u$completas, u$con_meta_de_casos)
    expect_gt(u$faltan_por_sexo, 0L)
  }
})

test_that("Lima: ocho distritos, 100 titulares con un reemplazo pareado cada una y avance desigual por distrito", {
  m <- .dtr_manifest("demo_lima")
  o <- m$oraculo
  expect_identical(as.integer(o$titulares), 100L)
  expect_identical(as.integer(o$reemplazos), 100L)
  por <- stats::setNames(vapply(o$por_unidad, function(x) as.numeric(x$avance_pct), 0), vapply(o$por_unidad, function(x) x$id, ""))
  expect_setequal(names(por), c("150110", "150135", "150132", "150103", "150140", "150142", "150122", "150101"))
  # Comas y SJL adelantados; Miraflores y Surco atrasados.
  expect_true(min(por[c("150110", "150132")]) > max(por[c("150122", "150140")]))
  # Los GPS fuera de su manzana se concentran en dos encuestadores.
  expect_setequal(names(o$gps_fuera_300m$por_encuestador), c("P105", "P112"))
})

test_that("Nacional: estrato provincia con Lima en áreas, ciudades forzosas y sorteadas, alguna sin iniciar", {
  m <- .dtr_manifest("demo_nacional")
  o <- m$oraculo
  s <- .dtr_state("demo_nacional")
  cfg <- s$hojas_ruta_runs$field$config
  expect_identical(cfg$sample_size$estrato, "provincia_lima_areas")
  expect_identical(cfg$sample_size$base_reparto, "cpv2025_adultos_urbanos")
  expect_true(all(c("forzosa", "sorteada") %in% names(o$ciudades$condicion)))
  expect_gt(length(o$ciudades$sin_iniciar), 0L)
  b <- .hojas_ruta_rows_df(s$hojas_ruta_runs$field$envio$sample$blocks)
  rutas <- table(substr(b$ubigeo, 1L, 4L))
  expect_true(all(rutas >= 6L))
})
