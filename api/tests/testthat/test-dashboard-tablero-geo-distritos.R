# Distritos del mapa del tablero: límites de todo el país (dashboard_tablero_geo_distritos.R).
#
# Lo que fija este archivo:
#   1. Un distrito fuera de las ciudades del atlas (Chachapoyas, 010101) tiene contorno: el límite del
#      IGN. En Lima Metropolitana sigue el límite del IMP, y una ciudad que solo tenía huella urbana
#      (Cusco, 080101) pasa al límite del IGN.
#   2. Un territorio por distrito con ubigeos de Amazonas se empareja entero y el mapa cita solo al IGN.
#   3. El mapa de un estudio con distritos de todo el país pesa menos de 2 MB: cabe en el HTML único.

source("setup-load-all.R")

.tgd_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

# Las seis categorías de M5_district en acnur_acg, llevadas a otros distritos.
.TGD_CODIGOS <- c("ate", "chorrillos", "olivos", "sjl", "sjm", "smp")

.tgd_territorio <- function(ubigeos) {
  .tablero_norm_territorio(list(variable = "M5_district", nivel = "distrito",
                                ambitos = lapply(seq_along(.TGD_CODIGOS), function(i) list(codigo = .TGD_CODIGOS[[i]], ubigeo = ubigeos[[i]]))))
}

test_that("un distrito conocido fuera de las ciudades del atlas tiene contorno: Chachapoyas, del IGN", {
  dis <- .tablero_geo_catalogo("distrito")
  cha <- dis[["010101"]]
  expect_false(is.null(cha))
  expect_identical(cha$nombre, "CHACHAPOYAS")
  expect_identical(cha$origen, "ign")
  expect_identical(cha$contorno, "limite")
  expect_gt(length(cha$anillos), 0L)
  expect_true(cha$centro[1] >= cha$caja[1] && cha$centro[1] <= cha$caja[3])
  # Lima Metropolitana conserva el límite del IMP; Cusco deja la huella urbana por el límite del IGN.
  expect_identical(dis[["150103"]]$origen, "imp")
  expect_identical(dis[["080101"]]$origen, "ign")
  expect_identical(dis[["080101"]]$contorno, "limite")
  # Un ubigeo, un área: ninguna fuente lo repite.
  expect_false(anyDuplicated(names(dis)) > 0L)
  expect_identical(sort(unique(vapply(dis, `[[`, "", "origen"))), c("ign", "imp"))
})

test_that("un territorio por distrito en Amazonas se empareja entero y el mapa cita solo al IGN", {
  sid <- .tgd_abrir()
  fuente <- .tablero_fuente(sid)
  ubigeos <- c("010101", "010102", "010103", "010104", "010105", "010106")
  ter <- .tgd_territorio(ubigeos)
  emp <- .tablero_geo_emparejar(fuente, ter)
  expect_length(emp$sin_area, 0L)
  # Cada código con el ubigeo que se le declaró (por código, no por posición).
  par <- stats::setNames(vapply(emp$emparejadas, `[[`, "", "ubigeo"), vapply(emp$emparejadas, `[[`, "", "codigo"))
  expect_identical(unname(par[.TGD_CODIGOS]), ubigeos)
  m <- .tablero_geo_mapa(fuente, ter, sugerir = FALSE)
  expect_identical(m$nivel, "distrito")
  expect_identical(m$procedencia$licencia, "CC BY 3.0 IGO")
  expect_identical(m$procedencia$archivo, "hojas_ruta/contornos_distritos")
  est <- Filter(function(a) isTRUE(a$estudio), m$areas)
  expect_setequal(vapply(est, `[[`, "", "ubigeo"), ubigeos)
  expect_true(all(vapply(est, `[[`, "", "contorno") == "limite"))
  cod <- stats::setNames(vapply(est, `[[`, "", "codigo"), vapply(est, `[[`, "", "ubigeo"))
  expect_identical(unname(cod[ubigeos]), .TGD_CODIGOS)
})

test_that("el mapa por distrito de un estudio de todo el país pesa menos de 2 MB y cabe en el HTML único", {
  sid <- .tgd_abrir()
  fuente <- .tablero_fuente(sid)
  # Tumbes, Tacna, Iquitos, Puerto Maldonado, Lima y Chachapoyas: la vista es casi todo el país.
  ter <- .tgd_territorio(c("240101", "230101", "160101", "170101", "150101", "010101"))
  m <- .tablero_geo_mapa(fuente, ter, sugerir = FALSE)
  expect_gt(length(m$areas), 1500L)
  bytes <- nchar(jsonlite::toJSON(m, auto_unbox = TRUE, digits = NA, null = "null", na = "null"), type = "bytes")
  expect_lt(bytes, 2 * 1024^2)
  expect_lt(bytes, TABLERO_HTML_UMBRAL_AVISO_BYTES)
})
