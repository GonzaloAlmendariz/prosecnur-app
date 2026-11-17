# Cara 2 de la ficha urbana: el mapa del distrito asignado (checklist de zonas, Z22; collection_territorial_papel_mapa.R).
#
# El modelo decide qué se dibuja y por qué falta algo, sin dibujar. La integración abre el proyecto de referencia
# sintético territorial por cuotas: Lima y Cusco traen manzanas y vías, y la ficha periurbana no lleva mapa (su cara 2
# es la lista de centros poblados). El caso "manzanas sin vías" no depende de qué ciudades trae empaquetada la
# cartografía (cambia cuando se agregan capas): se dibuja con una geometría sintética.

test_that("sólo una ficha cuyo ámbito es un distrito lleva mapa; la periurbana y la zona no", {
  urbana <- list(role = "ficha", zona_o_area = "150110", area_asignada = list())
  expect_identical(.mtpm_ubigeo(urbana), "150110")
  periurbana <- urbana; periurbana$area_asignada <- list(list(codigo = "0801010001", nombre = "Huancaro"))
  expect_true(is.na(.mtpm_ubigeo(periurbana)))
  expect_true(is.na(.mtpm_ubigeo(modifyList(urbana, list(zona_o_area = "periurbano")))))
  expect_true(is.na(.mtpm_ubigeo(modifyList(urbana, list(role = "zona")))))
})

test_that("los nombres van en castellano: artículos en minúscula salvo el que abre el nombre de una vía", {
  expect_identical(.mtpm_nombre("SAN JUAN DE MIRAFLORES"), "San Juan de Miraflores")
  expect_identical(.mtpm_nombre("AV. SANTA ROSA DE LIMA"), "Av. Santa Rosa de Lima")
  expect_identical(.mtpm_nombre("AV. LOS PROCERES"), "Av. Los Proceres")
})

test_that("el modelo dice qué falta y por qué: sin cartografía, sin vías o mapa completo", {
  sin <- collection_territorial_papel_mapa_modelo("CUSCO", list(ok = FALSE))
  expect_identical(sin$estado, "sin_cartografia")
  expect_match(sin$causa, "No hay cartografía de manzanas de Cusco", fixed = TRUE)
  expect_match(sin$causa, "croquis", fixed = TRUE)
  manz <- list(list("m1", 10L, "001", 0L, list(c(0, 0, 10, 0, 10, 10, 0, 10))))
  sv <- collection_territorial_papel_mapa_modelo("SAN JERONIMO", list(ok = TRUE, manzanas = manz, vias = list(), fuente_manzanas = "INEI 2017 ciudades"))
  expect_identical(sv$estado, "sin_vias")
  expect_match(sv$causa, "La cartografía de San Jeronimo no trae vías", fixed = TRUE)
  expect_identical(sv$fuente_manzanas, "INEI 2017")
  vias <- list(list(2L, "AV. TUPAC AMARU", list(c(0, 0, 10, 10)), "a", 100), list(1L, "JR. LOS PINOS", list(c(0, 0, 5, 5)), "b", 50),
               list(3L, NULL, list(c(0, 0, 9, 9)), "c", 90))
  ok <- collection_territorial_papel_mapa_modelo("COMAS", list(ok = TRUE, manzanas = manz, vias = vias, fuente_vias = "INEI 2017 calles"))
  expect_identical(ok$estado, "mapa")
  expect_identical(ok$causa, "")
  expect_identical(ok$vias, 2L)            # el jirón no cuenta como vía principal
  expect_identical(ok$vias_con_nombre, 1L) # la troncal sin nombre se dibuja pero no se rotula
  expect_identical(ok$fuente_vias, "INEI 2017")
  # La fuente no se supone: sin dato, no se imprime.
  expect_identical(collection_territorial_papel_mapa_modelo("X", list(ok = TRUE, manzanas = manz, vias = vias))$fuente_vias, "")
})

test_that("una cartografía con manzanas y sin vías imprime la causa bajo el mapa y no promete vías en la leyenda", {
  skip_if_not_installed("pdftools")
  # Geometría sintética en metros: una cuadrícula de 4 x 4 manzanas, sin contorno ni vecinos ni vías.
  manz <- unlist(lapply(0:3, function(i) lapply(0:3, function(j) {
    x <- i * 120; y <- j * 120
    list(sprintf("m%d%d", i, j), 10L, "001", 0L, list(c(x, y, x + 100, y, x + 100, y + 100, x, y + 100)))
  })), recursive = FALSE)
  cache <- new.env(parent = emptyenv())
  assign("999999", list(ok = TRUE, manzanas = manz, vias = list(), fuente_vias = "", fuente_manzanas = "INEI 2017 ciudades",
                        contorno = list(), vecinos = list()), envir = cache)
  cab <- list(role = "ficha", zona_o_area = "999999", zona_o_area_nombre = "SAN JERONIMO", area_asignada = list(),
              label = "Ficha 1", encuestador = "", rango = c(1L, 10L))
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type(); geo <- pulso_pdf_geo("portrait")
  pdf <- withr::local_tempfile(fileext = ".pdf")
  pulso_pdf_abrir(pdf, geo)
  modelo <- tryCatch(.mtpm_cara2(list(estudio = "Estudio de prueba"), cab, "999999", cache, 1L, tk, ty, geo),
                     finally = grDevices::dev.off())
  expect_identical(modelo$estado, "sin_vias")
  pagina <- gsub("\\s+", " ", pdftools::pdf_text(pdf)[[1]])
  expect_match(pagina, "Mapa de San Jeronimo", fixed = TRUE)
  expect_match(pagina, "La cartografía de San Jeronimo no trae vías", fixed = TRUE)
  expect_match(pagina, "Fuente: manzanas INEI 2017.", fixed = TRUE)
  expect_false(grepl("Avenida o vía principal", pagina, fixed = TRUE))
})

test_that("proyecto de referencia: fichas de Lima y Cusco a dos caras con el mapa y sus vías; periurbana sin cambio", {
  skip_if_not_installed("pdftools")
  path <- reference_project_path("territorial_cuotas")
  skip_if_not(file.exists(path))
  copia <- withr::local_tempfile(fileext = ".pulso")
  file.copy(path, copia); Sys.chmod(copia, mode = "0644")
  ld <- suppressMessages(load_pulso(copia)); sid <- ld$session_id
  on.exit(session_delete(sid), add = TRUE)
  fichas <- collection_territorial_cuotas_lectura(.mcamp_territorial_envio(session_get(sid), "field"))$fichas
  id_de <- function(z) Find(function(u) identical(u$zona_o_area, z), fichas)$unit_id
  texto <- function(unidad) {
    r <- collection_territorial_papel(sid, pieza = "conteo", unidad = unidad)
    list(r = r, paginas = pdftools::pdf_text(session_get(sid)$files[[r$file_id]]$path))
  }

  lima <- texto(id_de("150110"))
  expect_identical(lima$r$paginas, 2L)
  expect_length(lima$paginas, 2L)
  expect_match(lima$paginas[[1]], "cara 1 de 2", fixed = TRUE)
  expect_match(lima$paginas[[2]], "Mapa de Comas", fixed = TRUE)
  expect_match(lima$paginas[[2]], "cara 2 de 2", fixed = TRUE)
  expect_match(lima$paginas[[2]], "Límite del distrito", fixed = TRUE)
  expect_match(lima$paginas[[2]], "Av\\. ")          # vías principales con nombre
  expect_false(grepl("no trae vías|croquis", lima$paginas[[2]]))

  # Cusco: la fuente de las vías se lee de la capa que la sirvió, no se supone.
  geo_cusco <- hojas_ruta_geometria_compacta("080101")
  fuente_vias <- .mtpm_fuente(geo_cusco$fuente$calles)
  expect_true(nzchar(fuente_vias))
  cusco <- texto(id_de("080101"))
  expect_identical(cusco$r$paginas, 2L)
  cara2 <- gsub("\\s+", " ", cusco$paginas[[2]])
  expect_match(cara2, "Mapa de Cusco", fixed = TRUE)
  expect_match(cara2, "Avenida o vía principal", fixed = TRUE)
  expect_match(cara2, sprintf("vías %s.", fuente_vias), fixed = TRUE)
  expect_false(grepl("no trae vías|croquis", cara2))

  peri <- texto(id_de("periurbano"))
  expect_identical(peri$r$paginas, 1L)
  expect_false(grepl("Mapa de", peri$paginas[[1]], fixed = TRUE))
  expect_match(peri$paginas[[1]], "Centros poblados asignados", fixed = TRUE)
})
