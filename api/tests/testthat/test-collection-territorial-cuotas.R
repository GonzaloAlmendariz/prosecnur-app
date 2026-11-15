# Material de campo lee el envío por cuotas sólo con el lector canónico (ADR 0147 §7): unidades por zona, sede o
# ficha con su catálogo, hoja de conteo y Excel sin "edad" fijo y rótulos de celda sin punto medio. Sin red.

.mtcq_config <- function(fichas = TRUE) {
  dims <- list(
    dimensiones = list(
      list(clave = "sexo", tipo = "sexo", reparto = "igual"),
      list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
           niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))
    ),
    filtro_edad = list(min = 18L, max = 25L)
  )
  if (fichas) dims$fichas <- list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"), encuestas = 8L)
  list(territorios = list("150128"), sample_size_mode = "external_district", n_por_distrito = list(`150128` = 16L),
       dimensiones_cuota = dims)
}

.mtcq_sesion <- function(fichas = TRUE) {
  sid <- session_create()
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(.mtcq_config(fichas))), "field"))
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001")))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas jóvenes", fase = "field")
  sid
}

test_that("las unidades salen del lector canónico: catálogo, fichas como unidades y la huella del envío declarado", {
  sid <- .mtcq_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_unidades(sid, "territorial.principal")
  envio <- .mcamp_territorial_envio(session_get(sid), "field")
  expect_true(r$declarado)
  expect_identical(vapply(r$dimensiones, function(d) d$clave, ""), c("sexo", "condicion"))
  expect_identical(r$sample_fingerprint, envio$sample_fingerprint)
  expect_false(r$stale)                                  # la huella vigente es la del envío declarado
  expect_identical(r$unit_type, "territorial_ficha")
  expect_identical(r$n_fichas, 2L)
  f <- r$units[[1]]
  expect_identical(f$unit_id, "F001")
  expect_identical(f$role, "ficha")
  expect_identical(f$n, 8L)
  expect_identical(c(f$rango_inicio, f$rango_fin), c(1L, 8L))
  expect_identical(vapply(f$cuotas, function(q) q$rotulo, ""), c("Hombre, cursa", "Hombre, no cursa", "Mujer, cursa", "Mujer, no cursa"))
  expect_identical(f$cuotas[[3]]$celda, list(sexo = "mujer", condicion = "cursa"))
  # La unidad de cuota (la zona) viaja aparte, con sus 4 celdas de 4.
  z <- r$unidades_cuota[[1]]
  expect_identical(z$unit_id, "150128")
  expect_identical(vapply(z$cuotas, function(q) q$n, 0L), rep(4L, 4L))
  expect_false(any(grepl("·", unlist(lapply(c(r$units, r$unidades_cuota), function(u) vapply(u$cuotas, function(q) q$rotulo, ""))), fixed = TRUE)))
  # Las fichas se asignan como una zona.
  a <- collection_territorial_asignacion_put(sid, asignacion = list(list(id_zona = "F002", codigo = "P844")))
  expect_identical(a$asignacion[[1]]$id_zona, "F002")
  expect_identical(a$asignacion[[1]]$role, "ficha")
})

test_that("sin fichas, la unidad es la zona con sus celdas canónicas; un envío heredado conserva sus campos", {
  sid <- .mtcq_sesion(fichas = FALSE); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_unidades(sid, "territorial.principal")
  expect_identical(r$unit_type, "territorial_zona")
  expect_identical(r$units[[1]]$unit_id, "150128")
  expect_identical(vapply(r$units[[1]]$dimensiones, function(d) d$clave, ""), c("sexo", "condicion"))
  expect_null(r$units[[1]]$cuotas[[1]]$sexo)            # sin campos heredados en un envío declarado
  # Heredado: la celda canónica más sexo, rango_id y rango_edad derivados por código.
  h <- collection_territorial_cuotas_lectura(list(kind = "cuotas", sample_fingerprint = "sha256:x",
    config = list(age_ranges = list(list(id = "r1", label = "18 a 29", min = 18L, max = 29L))),
    zonas = list(list(id_zona = "150101", ubigeo = "150101", nombre = "LIMA", n = 2L,
                      cuotas = list(list(sexo = "Mujer", rango_id = "r1", rango_edad = "18 a 29", n = 2L))))))
  q <- h$asignables[[1]]$cuotas[[1]]
  expect_identical(q$celda, list(sexo = "mujer", edad = "r1"))
  expect_identical(q$rotulo, "Mujer, 18 a 29")
  expect_identical(c(q$sexo, q$rango_id, q$rango_edad), c("Mujer", "r1", "18 a 29"))
})

test_that("la hoja de conteo de sexo × condición no dice edad: columnas por sexo y filas por condición", {
  sid <- .mtcq_sesion(fichas = FALSE); on.exit(session_delete(sid), add = TRUE)
  u <- collection_territorial_unidades(sid, "territorial.principal")$units[[1]]
  m <- .mtp_conteo_matriz(u$cuotas, u$dimensiones)
  expect_identical(dimnames(m), list(c("Cursa", "No cursa"), c("Hombre", "Mujer")))
  expect_identical(m[["No cursa", "Mujer"]], 4L)
  sub <- .mtp_conteo_subtitulo(u$n, list(), u$dimensiones)
  expect_identical(sub, "16 entrevistas por cuota de sexo y condición de estudio")
  tx <- .mtp_conteo_textos(list(), u$dimensiones)
  expect_false(any(grepl("edad", c(sub, unlist(tx)), ignore.case = TRUE)))
  # El sexo referencial: se exige la fila (la condición).
  ref <- .mtp_conteo_textos(list(sexo = "referencial"), u$dimensiones)
  expect_true(ref$fila_meta)
  expect_false(grepl("edad", ref$corte))
  r <- collection_territorial_papel(sid, pieza = "conteo")
  expect_identical(r$paginas, 1L)
})

test_that("el Excel de asignación por fichas rotula las celdas sin punto medio y se relee por el código de ficha", {
  sid <- .mtcq_sesion(); on.exit(session_delete(sid), add = TRUE)
  x <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[x$file_id]]$path
  t <- openxlsx::read.xlsx(path, sheet = "Asignación", startRow = 4, check.names = FALSE, sep.names = " ")
  t <- t[!is.na(t[["Código de ficha"]]), , drop = FALSE]
  expect_identical(as.character(t[["Código de ficha"]]), c("F001", "F002"))
  celdas <- names(t)[seq(match("Entrevistas", names(t)) + 1L, match("Encuestador", names(t)) - 1L)]
  expect_identical(celdas, c("Hombre, cursa", "Hombre, no cursa", "Mujer, cursa", "Mujer, no cursa"))
  expect_equal(unname(rowSums(t[celdas], na.rm = TRUE)), t$Entrevistas)
  wb <- openxlsx::loadWorkbook(path)
  openxlsx::writeData(wb, "Asignación", "P844 · Encuestador Ejemplo Uno", startCol = match("Encuestador", names(t)), startRow = 5)
  out <- tempfile(fileext = ".xlsx"); openxlsx::saveWorkbook(wb, out)
  imp <- collection_territorial_asignacion_importar(sid, file_raw = readBin(out, "raw", file.info(out)$size))
  expect_length(imp$problemas, 0L)
  expect_identical(vapply(imp$propuesta, `[[`, "", "id_manzana"), "F001")
})
