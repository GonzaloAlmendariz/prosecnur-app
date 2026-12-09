# Lista de centros poblados de una campaña territorial por cuotas (checklist-distritos-rurales-fase1-2026-12-03,
# ítem 7; ADR 0147 §5-§6): cada centro poblado del área de una sede, con su ubicación del Censo 2017 si el código es
# del censo, las fichas que lo llevan y quién las lleva. Sin red.

.mtcp_config <- function(centros = list(
  list(codigo = "0801040002", nombre = "Saucocalle"),
  list(codigo = "0801040003", nombre = "Huaccoto"),
  list(codigo = "cp99", nombre = "Anexo propio"),
  list(codigo = "0801049999", nombre = "Código que no existe")
)) {
  cond <- list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
               niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))
  lugar <- list(clave = "lugar_nacimiento", etiqueta = "Lugar de nacimiento", tipo = "categorica", reparto = "proporciones",
                niveles = list(list(codigo = "urbano", etiqueta = "Urbano"), list(codigo = "periurbano", etiqueta = "Periurbano")),
                proporciones_por = list(`0801` = list(urbano = 0.5, periurbano = 0.5)), aplica_en = list(ciudades = list("0801")))
  list(
    territorios = list("080101"), sample_size_mode = "external_district",
    n_por_distrito = list(`080101` = 32L),
    dimensiones_cuota = list(
      dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), cond, lugar),
      filtro_edad = list(min = 18L, max = 25L),
      sedes = list(list(id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101"),
        ambitos = list(
          list(id = "urbano", nombre = "Ciudad", tipo = "zonas", estrato = list(lugar_nacimiento = "urbano"),
               fichas_por_zona = list(`080101` = 2L)),
          list(id = "periurbano", nombre = "Periurbano", tipo = "area", estrato = list(lugar_nacimiento = "periurbano"),
               centros_poblados = centros, tope_por_punto = 10L)))),
      fichas = list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"), encuestas = 8L)))
}

# La misma sede sin área de centros poblados: sin lugar de nacimiento y con un solo ámbito de distritos.
.mtcp_sin_area <- function() {
  cfg <- .mtcp_config()
  cfg$dimensiones_cuota$dimensiones <- cfg$dimensiones_cuota$dimensiones[1:2]
  amb <- cfg$dimensiones_cuota$sedes[[1]]$ambitos[[1]]
  amb$estrato <- NULL
  amb$fichas_por_zona <- NULL
  cfg$dimensiones_cuota$sedes[[1]]$ambitos <- list(amb)
  cfg
}

.mtcp_sesion <- function(cfg = .mtcp_config()) {
  sid <- session_create()
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001"),
    list(codigo_pulso = "P930", nombre = "Encuestadora Ejemplo Dos", dni = "40000002")))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas Cusco", fase = "field")
  sid
}

test_that("cada centro poblado del área sale con su sede, su tope y, si el código es del censo, su ubicación", {
  sid <- .mtcp_sesion(); on.exit(session_delete(sid), add = TRUE)
  u <- collection_territorial_unidades(sid, "territorial.principal")
  cps <- u$centros_poblados
  expect_identical(vapply(cps, `[[`, "", "codigo"), c("0801040002", "0801040003", "cp99", "0801049999"))
  expect_true(all(vapply(cps, `[[`, "", "sede_nombre") == "Cusco"))
  expect_true(all(vapply(cps, `[[`, "", "area_nombre") == "Periurbano"))
  expect_true(all(vapply(cps, function(c) c$tope_por_punto, 0L) == 10L))
  expect_identical(cps[[1]]$estrato_rotulo, "Periurbano")
  # Del censo: distrito, área y coordenadas de la capa CPV 2017.
  expect_identical(cps[[1]]$censo$distrito, "SAN JERONIMO")
  expect_identical(cps[[1]]$censo$area, "rural")
  expect_equal(cps[[1]]$censo$lat, -13.509822, tolerance = 1e-6)
  expect_equal(cps[[1]]$censo$lon, -71.852068, tolerance = 1e-6)
  expect_true(is.na(cps[[1]]$sin_censo))
  # Código propio del estudio y código de 10 dígitos que no está en la capa: se listan sin ubicación y dicen por qué.
  expect_null(cps[[3]]$censo)
  expect_identical(cps[[3]]$sin_censo, "codigo_propio")
  expect_null(cps[[4]]$censo)
  expect_identical(cps[[4]]$sin_censo, "no_figura")
})

test_that("cada centro poblado dice qué fichas lo llevan: las del área, no las urbanas", {
  sid <- .mtcp_sesion(); on.exit(session_delete(sid), add = TRUE)
  u <- collection_territorial_unidades(sid, "territorial.principal")
  periurbanas <- Filter(function(f) length(f$area_asignada) > 0L, u$units)
  expect_gt(length(periurbanas), 0L)
  ids <- vapply(periurbanas, `[[`, "", "unit_id")
  for (c in u$centros_poblados) {
    expect_setequal(unlist(c$fichas), ids)
    expect_identical(c$encuestas_fichas, as.integer(sum(vapply(periurbanas, function(f) as.integer(f$n), 0L))))
  }
})

test_that("sin áreas de centros poblados la lista viene vacía", {
  cfg <- .mtcp_sin_area()
  sid <- .mtcp_sesion(cfg); on.exit(session_delete(sid), add = TRUE)
  expect_length(collection_territorial_unidades(sid, "territorial.principal")$centros_poblados, 0L)
  expect_length(collection_territorial_centros_poblados(NULL), 0L)
})

test_that("el Excel de asignación trae la hoja Centros poblados con coordenadas y el encuestador de sus fichas", {
  sid <- .mtcp_sesion(); on.exit(session_delete(sid), add = TRUE)
  u <- collection_territorial_unidades(sid, "territorial.principal")
  ficha <- Find(function(f) length(f$area_asignada) > 0L, u$units)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_zona = ficha$unit_id, codigo = "P930")))
  x <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[x$file_id]]$path
  expect_true("Centros poblados" %in% openxlsx::getSheetNames(path))
  t <- openxlsx::read.xlsx(path, sheet = "Centros poblados", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_identical(t[["Código"]], c("0801040002", "0801040003", "cp99", "0801049999"))
  expect_identical(t$Distrito[[1]], "San Jeronimo")
  expect_identical(t[["Urbano o rural"]][[1]], "Rural")
  expect_equal(t$Latitud[[1]], -13.509822, tolerance = 1e-6)
  expect_true(is.na(t$Latitud[[3]]))
  expect_match(t$Encuestador[[1]], "P930", fixed = TRUE)
  expect_match(t$Fichas[[1]], ficha$unit_id, fixed = TRUE)
  # La hoja Asignación se sigue leyendo igual: la hoja nueva no cambia el importador.
  expect_true("Asignación" %in% openxlsx::getSheetNames(path))
})

test_that("un envío sin áreas no agrega la hoja al Excel", {
  cfg <- .mtcp_sin_area()
  sid <- .mtcp_sesion(cfg); on.exit(session_delete(sid), add = TRUE)
  x <- collection_territorial_asignacion_excel(sid)
  expect_false("Centros poblados" %in% openxlsx::getSheetNames(session_get(sid)$files[[x$file_id]]$path))
})

test_that("las coordenadas viajan también como texto con 6 decimales (el número sale redondeado a 4)", {
  sid <- .mtcp_sesion(); on.exit(session_delete(sid), add = TRUE)
  c1 <- collection_territorial_unidades(sid, "territorial.principal")$centros_poblados[[1]]
  expect_identical(c1$censo$lat_txt, "-13.509822")
  expect_identical(c1$censo$lon_txt, "-71.852068")
  json <- jsonlite::toJSON(c1$censo, auto_unbox = TRUE, digits = 4)
  expect_match(json, "\"lat_txt\":\"-13.509822\"", fixed = TRUE)
})
