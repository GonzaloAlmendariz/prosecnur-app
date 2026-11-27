# Provincia recortada de su departamento en un mapa por departamento (dashboard_tablero_geo_recorte.R).
#
# Lo que fija este archivo:
#   1. Con el ubigeo de una provincia (1501) declarado por departamento, el catálogo del mapa tiene la provincia y el
#      resto de su departamento (15) como áreas distintas, que no se pisan y juntas cubren el departamento.
#   2. Sin provincias declaradas, el catálogo es el del nivel, sin cambios.
#   3. Las cifras: con Lima partida, la provincia y el resto suman los mismos casos que el área compartida de antes,
#      y los casos en el mapa no cambian. Cada opción conserva su cifra.

source("setup-load-all.R")

.tgr_abrir <- function(envir = parent.frame()) {
  slug <- "acnur_acg"
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

# Superficie de un área del catálogo, en grados cuadrados, sin s2.
.tgr_superficie <- function(a) sum(vapply(a$anillos, .tablero_geo_area_anillo, numeric(1)))

test_that("el catálogo por departamento con la provincia de Lima: Lima Metropolitana y el resto de Lima, aparte", {
  cat <- .tablero_geo_catalogo_territorio("departamento", c("1501", "15", "07"))
  expect_true(all(c("1501", "15", "07") %in% names(cat)))
  expect_identical(cat[["1501"]]$parte_de, "15")
  expect_true(isTRUE(cat[["15"]]$partido))
  # La provincia viene de la cartografía provincial, igual que el resto: las dos encajan.
  expect_equal(.tgr_superficie(cat[["1501"]]), .tgr_superficie(.tablero_geo_catalogo("provincia")[["1501"]]))
  provincias <- .tablero_geo_catalogo("provincia")
  de_lima <- names(provincias)[substr(names(provincias), 1L, 2L) == "15"]
  total <- sum(vapply(provincias[de_lima], .tgr_superficie, numeric(1)))
  # El resto más la provincia cubren el departamento (las provincias del IGN), con la holgura del cierre.
  expect_equal(.tgr_superficie(cat[["15"]]) + .tgr_superficie(cat[["1501"]]), total, tolerance = 0.02)
  # Que no se pisan: el centro de Lima Metropolitana no cae en el resto.
  centro <- cat[["1501"]]$centro
  dentro <- function(x, y, m) { n <- nrow(m); j <- n; d <- FALSE
    for (i in seq_len(n)) { if ((m[i, 2] > y) != (m[j, 2] > y) && x < (m[j, 1] - m[i, 1]) * (y - m[i, 2]) / (m[j, 2] - m[i, 2]) + m[i, 1]) d <- !d; j <- i }
    d }
  expect_false(any(vapply(cat[["15"]]$anillos, function(m) dentro(centro[[1]], centro[[2]], m), logical(1))))
  # El Callao toma el contorno provincial (0701) para encajar con la provincia de Lima.
  expect_equal(cat[["07"]]$anillos, provincias[["0701"]]$anillos)
})

test_that("sin provincias declaradas, el catálogo por departamento es el de siempre", {
  expect_identical(.tablero_geo_catalogo_territorio("departamento", c("15", "07")), .tablero_geo_catalogo("departamento"))
  expect_identical(.tablero_geo_catalogo_territorio("provincia", c("1501")), .tablero_geo_catalogo("provincia"))
})

test_that("un ubigeo de provincia es válido por departamento; uno de 3 o 6 dígitos, no", {
  t <- .tablero_norm_territorio(list(variable = "v", nivel = "departamento",
                                     ambitos = list(list(codigo = "1", ubigeo = "1501"), list(codigo = "2", ubigeo = "15"))))
  expect_identical(vapply(t$ambitos, `[[`, "", "ubigeo"), c("1501", "15"))
  for (u in c("150", "150101")) {
    expect_error(.tablero_norm_territorio(list(variable = "v", nivel = "departamento", ambitos = list(list(codigo = "1", ubigeo = u)))))
  }
})

test_that("Lima partida: la provincia y el resto suman los casos del área compartida y cada opción guarda su cifra (acnur_acg)", {
  sid <- .tgr_abrir()
  # Las seis opciones de M5_district puestas por departamento: smp y sjl van a Lima (juntas o partidas).
  doc <- function(smp, sjl) list(
    territorio = list(variable = "M5_district", nivel = "departamento",
                      ambitos = list(list(codigo = "smp", ubigeo = smp), list(codigo = "sjl", ubigeo = sjl),
                                     list(codigo = "chorrillos", ubigeo = "07"), list(codigo = "ate", ubigeo = "12"),
                                     list(codigo = "olivos", ubigeo = "04"), list(codigo = "sjm", ubigeo = "08"))),
    paginas = list(list(id = "p1", nombre = "Mapa", bloques = list(
      list(id = "cobertura", tipo = "mapa_cobertura", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 4L),
           consulta = list(medida = "frecuencia", variables = list("M5_district")))))))
  resolver <- function(d) {
    .tablero_guardar(sid, d, .tablero_leer(session_get(sid))$revision)
    .tablero_resolver_documento(sid, NULL, NULL)$resultados$cobertura$territorio
  }
  junta <- resolver(doc("15", "15"))
  partida <- resolver(doc("1501", "15"))
  por <- function(t) stats::setNames(t$areas, vapply(t$areas, `[[`, "", "ubigeo"))
  j <- por(junta); p <- por(partida)
  expect_setequal(names(p), c("1501", "15", "07", "12", "04", "08"))
  expect_identical(p[["1501"]]$codigo, "smp")
  expect_identical(p[["15"]]$codigo, "sjl")
  # La cifra de cobertura es la proporción de la opción: las dos partes suman la del área compartida.
  expect_equal(p[["1501"]]$valor + p[["15"]]$valor, j[["15"]]$valor, tolerance = 1e-9)
  expect_identical(partida$cuentas$casos_en_mapa, junta$cuentas$casos_en_mapa)
  expect_identical(partida$cuentas$casos_total, junta$cuentas$casos_total)
  expect_identical(partida$cuentas$areas_dibujadas, junta$cuentas$areas_dibujadas + 1L)
  # La geometría del mapa trae las dos áreas, la provincia marcada con su departamento.
  terr <- .tablero_leer(session_get(sid))$territorio
  if (is.null(terr$variable)) terr <- terr[[1]]
  g <- .tablero_geo_mapa(.tablero_fuente(sid, NULL), terr, sugerir = FALSE)
  ga <- stats::setNames(g$areas, vapply(g$areas, `[[`, "", "ubigeo"))
  expect_true(ga[["1501"]]$estudio && ga[["15"]]$estudio)
  expect_identical(ga[["1501"]]$parte_de, "15")
  expect_identical(ga[["15"]]$parte_de, "15")
  expect_true(is.na(ga[["07"]]$parte_de))
})
