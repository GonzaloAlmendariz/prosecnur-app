# La hoja de conteo de una zona o sede cuando el envío trae fichas: "Hoja de conteo" de Zonas y cuotas y el
# PDF de prueba de Hoja de conteo por zona piden la unidad con el id de la zona ("150128") o de la sede
# ("cusco"), pero las unidades de la campaña son las fichas ("F001"). Antes respondía 404
# E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD ("Esa UMP no está en la muestra enviada"). Sin red.

.zf_sesion <- function() {
  cond <- list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
               niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))
  cfg <- list(
    territorios = list("080101", "150128"), sample_size_mode = "external_district",
    n_por_distrito = list(`080101` = 16L, `150128` = 16L),
    dimensiones_cuota = list(
      dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), cond),
      filtro_edad = list(min = 18L, max = 25L),
      sedes = list(list(id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101"))),
      fichas = list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"), encuestas = 8L)))
  sid <- session_create()
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas jóvenes", fase = "field")
  sid
}

test_that("la hoja de conteo de una zona con fichas trae las fichas de esa zona", {
  sid <- .zf_sesion()
  u <- collection_territorial_unidades(sid, "territorial.principal")$units
  expect_true(all(vapply(u, function(x) identical(x$role, "ficha"), TRUE)))
  de_rimac <- Filter(function(x) identical(x$zona_o_area, "150128"), u)
  expect_gt(length(de_rimac), 0L)

  r <- collection_territorial_papel(sid, pieza = "conteo", unidad = "150128")
  expect_true(isTRUE(r$ok))
  expect_identical(as.integer(r$umps), length(de_rimac))
})

test_that("la hoja de conteo de una sede con fichas trae las fichas de la sede", {
  sid <- .zf_sesion()
  u <- collection_territorial_unidades(sid, "territorial.principal")$units
  de_cusco <- Filter(function(x) identical(x$sede, "cusco") || identical(x$zona_o_area, "cusco"), u)
  expect_gt(length(de_cusco), 0L)

  r <- collection_territorial_papel(sid, pieza = "conteo", unidad = "cusco")
  expect_true(isTRUE(r$ok))
  expect_identical(as.integer(r$umps), length(de_cusco))
})

test_that("una unidad que no es ficha, zona ni sede del envío sigue respondiendo 404", {
  sid <- .zf_sesion()
  err <- tryCatch(collection_territorial_papel(sid, pieza = "conteo", unidad = "999999"), error = function(e) e)
  expect_s3_class(err, "error")
  expect_identical(err$code %||% err$data$code %||% attr(err, "code"), "E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD")
})
