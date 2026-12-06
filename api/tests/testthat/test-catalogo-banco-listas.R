# Banco de listas del editor de formularios (catalogo_banco_listas.R): lugares del Perú desde el catálogo de ubigeos
# del INEI y países desde inst/catalogos/paises.csv (build_paises.R).

test_that("la tabla de lugares trae los 1,890 distritos con el código de cada nivel y nombres en tipo título", {
  t <- catalogo_banco_territorio()
  f <- t$filas
  expect_identical(names(f), c("ubigeo", "departamento", "provincia", "distrito"))
  expect_identical(nrow(f), 1890L)
  expect_true(all(grepl("^[0-9]{6}$", f$ubigeo)))
  expect_false(is.unsorted(f$ubigeo))
  expect_identical(length(unique(substr(f$ubigeo, 1, 2))), 25L)
  expect_identical(length(unique(substr(f$ubigeo, 1, 4))), 196L)
  # El cero inicial se conserva: Amazonas es 01, no 1.
  expect_identical(f$departamento[f$ubigeo == "010101"], "Amazonas")
  # Tipo título sin inventar tildes, con la Ñ del INEI.
  expect_identical(f$distrito[f$ubigeo == "150113"], "Jesus Maria")
  expect_identical(f$distrito[f$ubigeo == "150105"], "Breña")
  expect_identical(f$distrito[f$ubigeo == "150135"], "San Martin de Porres")
  # Compuestos con guion y con paréntesis: cada parte con mayúscula.
  expect_identical(f$distrito[f$ubigeo == "050607"], "Huac-Huas")
  expect_identical(f$distrito[f$ubigeo == "100106"], "Quisqui (Kichki)")
  expect_match(t$fuente$fuente, "INEI")
  expect_true(nzchar(t$fuente$consultado))
})

test_that("Lima tiene 10 provincias y la provincia de Lima 43 distritos", {
  f <- catalogo_banco_territorio()$filas
  expect_identical(length(unique(substr(f$ubigeo[startsWith(f$ubigeo, "15")], 1, 4))), 10L)
  expect_identical(sum(startsWith(f$ubigeo, "1501")), 43L)
})

test_that("los países son los 249 códigos ISO 3166-1 con nombre en español y fuente declarada", {
  p <- catalogo_banco_paises()
  f <- p$filas
  expect_identical(names(f), c("alfa3", "alfa2", "nombre", "region", "subregion"))
  expect_identical(nrow(f), 249L)
  expect_true(all(grepl("^[A-Z]{3}$", f$alfa3)))
  expect_false(anyDuplicated(f$alfa3) > 0)
  expect_true(all(nzchar(f$nombre)))
  expect_identical(f$nombre[f$alfa3 == "PER"], "Perú")
  expect_identical(f$nombre[f$alfa3 == "USA"], "Estados Unidos")
  # Región y subregión de M49 (Naciones Unidas); solo Antártida y Taiwán quedan sin región.
  expect_identical(f$region[f$alfa3 == "PER"], "Américas")
  expect_identical(f$subregion[f$alfa3 == "PER"], "América Latina y el Caribe")
  expect_setequal(f$alfa3[!nzchar(f$region)], c("ATA", "TWN"))
  expect_setequal(unique(f$region[nzchar(f$region)]), c("África", "Américas", "Asia", "Europa", "Oceanía"))
  # Namibia tiene "NA" de alfa-2: es un código, no un vacío.
  expect_identical(f$alfa2[f$alfa3 == "NAM"], "NA")
  expect_false(anyNA(f))
  expect_match(p$fuente$fuente_codigos, "ISO 3166-1")
  expect_match(p$fuente$fuente_nombres, "CLDR")
})

test_that("las rutas del banco quedan montadas con el catálogo de ubigeos", {
  pr <- mount_catalogo_ubigeo(plumber::pr())
  rutas <- vapply(pr$endpoints[[1]], function(e) e$path, character(1))
  expect_true(all(c("/api/catalogos/ubigeo/tabla", "/api/catalogos/paises") %in% rutas))
})
