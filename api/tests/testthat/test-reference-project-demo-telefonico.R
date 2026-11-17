# Proyecto de demostración sintético: encuesta telefónica con barrido en curso (`demo_telefonico`).
#
# Test rápido y sin reconstruir: lee el manifiesto y el `state.rds` del .pulso versionado, comprueba que cada
# módulo del recorrido trae su estado (Ficha, Cálculo con muestra y respaldo, Material, Monitoreo) y compara
# algunas cifras del tablero que el motor dejó en el corte con el oráculo, que el generador cuenta sobre la hoja y
# las respuestas sin llamar al motor. Si el fixture falta, el test falla: se genera desde el repo con
# `Rscript api/scripts/demo_campo_telefonico.R`.

.dtel_slug <- "demo_telefonico"

.dtel_manifest <- function() {
  path <- reference_project_path(.dtel_slug)
  expect_true(file.exists(path), info = sprintf("falta el fixture %s: corre api/scripts/demo_campo_telefonico.R", path))
  testthat::skip_if_not(file.exists(path))
  jsonlite::fromJSON(file.path(dirname(path), "reference-project.json"), simplifyVector = FALSE)
}

.dtel_cache <- new.env(parent = emptyenv())
.dtel_state <- function() {
  if (is.null(.dtel_cache$s)) .dtel_cache$s <- .reference_project_leer_state(reference_project_path(.dtel_slug))
  .dtel_cache$s
}

# Un bloque de la hoja telefónica del tablero guardado en el corte.
.dtel_bloque <- function(id) {
  reports <- .dtel_state()$monitoreo_snapshot$dashboard$acreditacion_reports
  .monitoreo_workbook_block_df(reports, "monitoreo_telefonico", id)
}

.dtel_operador <- function(m, codigo) Filter(function(o) identical(o$codigo, codigo), m$oraculo$por_operador)[[1]]

test_that("el catálogo registra la demostración y el manifiesto coincide con el .pulso", {
  meta <- .reference_project_meta(.dtel_slug)
  expect_true(isTRUE(meta$sintetico))
  expect_identical(meta$family, "telefonico")
  expect_true(file.exists(testthat::test_path("..", "..", "..", meta$generador)))
  m <- .dtel_manifest()
  expect_true(isTRUE(m$sintetico))
  expect_false(isTRUE(m$anonimizado))
  expect_identical(m$project_sha256, digest::digest(file = reference_project_path(.dtel_slug), algo = "sha256"))
  expect_true(all(c("calc_muestra", "monitoreo") %in% unlist(m$modulos_cubiertos)))
})

test_that("las direcciones de la demostración usan sólo los parámetros canónicos", {
  m <- .dtel_manifest()
  direcciones <- vapply(m$demo$direcciones, function(d) d$direccion, "")
  expect_gt(length(direcciones), 10L)
  rutas <- sub("\\?.*$", "", direcciones)
  expect_true(all(rutas %in% c("/", "/calc-muestra", "/material-campo", "/monitoreo")))
  claves <- unlist(lapply(strsplit(sub("^[^?]*\\??", "", direcciones), "&", fixed = TRUE), function(p) sub("=.*$", "", p)))
  # `campana` es parámetro de alcance (ADR 0111 §4, `PARAM_CAMPANA` en direccion.ts), no una sexta dimensión.
  expect_true(all(claves %in% c("modo", "seccion", "pestana", "panel", "foco", "campana")))
})

test_that("la Ficha declara un estudio telefónico diseñado en Cálculo y en etapa de campo", {
  .dtel_manifest()
  pl <- .dtel_state()$planner
  expect_identical(pl$estudio$codigo, "DEMO-TEL")
  expect_identical(pl$perfiles[[1]]$tipo, "telefonico")
  expect_identical(pl$perfiles[[1]]$diseno, "calc-muestra")
  expect_identical(pl$etapa$valor, "campo")
  expect_identical(.planner_modos_de(pl$perfiles)$calc$modo, "marco-disponible")
})

test_that("Cálculo guarda el marco, la muestra estratificada y el respaldo, con su archivo dentro del .pulso", {
  m <- .dtel_manifest()
  s <- .dtel_state()
  comp <- s$calc_muestra_estudio$componentes[[1]]
  expect_identical(comp$tecnica, "prob_estratificado")
  expect_identical(as.integer(comp$meta$valor), 400L)
  corrida <- s$calc_muestra_general$corridas[[comp$id]]
  expect_identical(as.integer(corrida$corrida$n_titulares), as.integer(m$oraculo$calculo$n_campo))
  expect_identical(as.integer(corrida$corrida$n_reservas), as.integer(m$oraculo$calculo$respaldo))
  expect_true(all(table(corrida$unidades$estrato[corrida$unidades$estado == "reserva"]) == 80L))
  fid <- s$calc_muestra_general$marcos[[comp$id]]$file_id
  expect_true(fid %in% names(s$files))
  dentro <- zip::zip_list(reference_project_path(.dtel_slug))$filename
  expect_true(any(startsWith(dentro, paste0("files/", fid, "__"))))
})

test_that("Material tiene la campaña telefónica configurada y la supervisión del lote de Monitoreo", {
  m <- .dtel_manifest()
  s <- .dtel_state()
  ids <- vapply(s$material_campaigns$campaigns, function(c) c$id, "")
  expect_true(all(c("telefonica.principal", "supervision.ronda-1") %in% ids))
  cfg <- s$material_telefonica_config
  expect_identical(as.integer(cfg$muestra), as.integer(m$oraculo$calculo$n_campo))
  expect_identical(as.integer(cfg$backup), as.integer(m$oraculo$calculo$respaldo))
  expect_true(isTRUE(cfg$reemplazo))
  expect_length(cfg$status, 9L)
  expect_length(cfg$responsables, 10L)
})

test_that("Monitoreo trae su configuración telefónica, sus dos fuentes y un corte completo", {
  .dtel_manifest()
  s <- .dtel_state()
  expect_identical(s$monitoreo_config$monitoreo_profile$family, "telefonico")
  expect_true(isTRUE(s$monitoreo_config$monitoreo_profile$status_from_rules))
  roles <- vapply(s$monitoreo_sources, function(f) f$role, "")
  expect_setequal(roles, c("barrido", "respuestas"))
  expect_identical(s$monitoreo_snapshot$generation_status, "complete")
  expect_length(.monitoreo_supervision_rondas_normalizar(s$monitoreo_supervision_rondas), 1L)
})

test_that("el tablero del corte cuadra con el oráculo: barrido, operadores e insistencia", {
  m <- .dtel_manifest()
  resumen <- .dtel_bloque("resumen_telefonico")
  casos <- stats::setNames(as.integer(resumen$Casos), resumen$Indicador)
  expect_identical(casos[["Casos barridos"]], as.integer(m$oraculo$barrido$barridos))
  expect_identical(casos[["No barridos"]], as.integer(m$oraculo$barrido$no_barridos))
  ops <- .dtel_bloque("operacion_responsable")
  fila <- function(nombre) ops[ops$Responsable == nombre, , drop = FALSE]
  # T03 no barre su lista; T10 declara efectivas que no llegaron a la plataforma.
  t03 <- .dtel_operador(m, "T03")
  expect_identical(as.integer(fila(t03$responsable)$`No barridos`), as.integer(t03$no_barridos))
  t10 <- .dtel_operador(m, "T10")
  expect_identical(as.integer(fila(t10$responsable)$`Tel. efectiva sin efectiva Kobo`), as.integer(t10$hoja_sin_plataforma))
  # T04 cierra "No contesta" con uno o dos intentos.
  t04 <- .dtel_operador(m, "T04")
  ins <- .dtel_bloque("insistencia_no_contesta")
  ins <- ins[ins$Responsable == t04$responsable, , drop = FALSE]
  expect_identical(as.integer(ins$`1 intento`) + as.integer(ins$`2 intentos`) + as.integer(ins$`3 intentos`),
                   as.integer(t04$no_contesta_bajo_4))
  expect_identical(nrow(.dtel_bloque("cola_insistencia")), as.integer(m$oraculo$cola_insistencia))
})

test_that("el tablero del corte cuadra con el oráculo: avance por región y conciliación", {
  m <- .dtel_manifest()
  cuotas <- .dtel_bloque("cuotas_variable")
  region <- cuotas[cuotas$Actor == "Total" & cuotas$Variable == "Región", , drop = FALSE]
  for (r in m$oraculo$por_region) {
    f <- region[region$Valor == r$region, , drop = FALSE]
    expect_identical(as.integer(f$Efectivas), as.integer(r$efectivas), info = r$region)
    expect_identical(as.integer(f$Meta), as.integer(r$meta), info = r$region)
  }
  expect_identical(region$`Estado cuota`[region$Valor == "Centro"], "Cumple")
  comp <- .dtel_bloque("comparacion_codpulso")
  expect_identical(sum(comp$Coincidencia == "Tel. efectiva sin efectiva Kobo"), as.integer(m$oraculo$efectivas$hoja_sin_plataforma))
  expect_identical(sum(comp$Coincidencia == "Efectiva Kobo sin tel. efectiva"), as.integer(m$oraculo$efectivas$plataforma_sin_hoja))
  expect_identical(sum(comp$Coincidencia == "Efectiva Kobo fuera de base"), as.integer(m$oraculo$plataforma$fuera_de_base))
  expect_identical(nrow(.dtel_bloque("conflicto_enlace_codpulso")), as.integer(m$oraculo$plataforma$enlace_distinto))
})
