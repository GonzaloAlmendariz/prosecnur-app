# Huecos del anonimizador medidos sobre un estudio territorial real (Z18):
# domicilio sin clasificar, roles de campo (entrevistador, supervisor,
# digitador) fuera del cajón de nombres, celdas geográficas pequeñas sin
# agrupar y columnas con nombres de institución sin aviso. Todo con datos
# sintéticos: ninguna cifra ni nombre viene del estudio real.

.z18_df <- function() {
  data.frame(
    direccion = c("Av. Los Olivos 123", "Jr. Huallaga 456", "Calle Las Begonias 789",
                  "Psje. San Martin 12", "Av. Los Olivos 123", "Jr. Carabaya 300",
                  "Calle Lima 45", "Av. Tupac Amaru 1500"),
    nro_mz_lote = c("Mz B Lt 4", "Mz C Lt 10", "Mz A Lt 1", "Mz D Lt 7",
                    "Mz B Lt 4", "Mz E Lt 2", "Mz F Lt 9", "Mz G Lt 3"),
    urbanizacion = c("Los Jardines de Santa Clara", "Villa Esperanza Baja", "Los Jardines de Santa Clara",
                     "Las Praderas del Norte", "Villa Esperanza Baja", "Las Praderas del Norte",
                     "Sol de Oro Segunda Etapa", "Sol de Oro Segunda Etapa"),
    referencia = c("frente al parque zonal", "a espalda del mercado modelo", "cerca a la iglesia matriz",
                   "esquina con la avenida principal", "frente al parque zonal", "costado de la posta",
                   "a la altura del paradero final", "cerca al colegio inicial"),
    entrevistador = c("Teodoro Villanueva Cornejo", "Teodoro Villanueva Cornejo", "Eusebia Choque Larico",
                      "Eusebia Choque Larico", "Teodoro Villanueva Cornejo", "E07", "Eusebia Choque Larico", ""),
    supervisor = c("Wilfredo Ccahuana Ticona", "Wilfredo Ccahuana Ticona", "Wilfredo Ccahuana Ticona",
                   "Wilfredo Ccahuana Ticona", "Teodoro Villanueva Cornejo", "Wilfredo Ccahuana Ticona",
                   "Wilfredo Ccahuana Ticona", "Wilfredo Ccahuana Ticona"),
    digitador = rep("Rosmery Apaza Mamani", 8),
    obs_entrevistador = c("revisado por Ccahuana en la tarde", "sin novedad", "sin novedad",
                          "lo digito Apaza al dia siguiente", "sin novedad", "sin novedad",
                          "sin novedad", "sin novedad"),
    distrito = c("San Juan de Lurigancho", "San Juan de Lurigancho", "San Juan de Lurigancho",
                 "Comas", "Comas", "Comas", "Pachacamac", "Punta Hermosa"),
    lugar_nacimiento = c("Lima", "Lima", "Lima", "Lima", "Huancavelica", "Lima", "Lima", "Lima"),
    provincia = c("Lima", "Lima", "Lima", "Lima", "Lima", "Lima", "Canta", "Lima"),
    colegio = c("I.E. 2025 Jose Galvez", "Colegio San Martin de Porres", "I.E. 2025 Jose Galvez",
                "Colegio San Martin de Porres", "I.E. 2025 Jose Galvez", "I.E. 2025 Jose Galvez",
                "Colegio San Martin de Porres", "I.E. 2025 Jose Galvez"),
    Facultad = c("CONSORCIO DE UNIVERSIDADES", "LETRAS", "LETRAS", "CIENCIAS",
                 "CONSORCIO DE UNIVERSIDADES", "LETRAS", "CIENCIAS", "CIENCIAS"),
    id_manzana = c("0012A", "0012A", "0013B", "0013B", "0014", "0014", "0015", "0016"),
    stringsAsFactors = FALSE
  )
}

.z18_originales_personales <- c(
  "Av. Los Olivos 123", "Jr. Huallaga 456", "Mz B Lt 4", "Los Jardines de Santa Clara",
  "Villa Esperanza Baja", "frente al parque zonal", "Teodoro Villanueva Cornejo",
  "Eusebia Choque Larico", "Wilfredo Ccahuana Ticona", "Rosmery Apaza Mamani",
  "Ccahuana", "Apaza"
)

.z18_sin_originales <- function(textos, originales = .z18_originales_personales) {
  todo <- paste(textos, collapse = "\n")
  for (o in originales) expect_false(grepl(o, todo, fixed = TRUE), info = o)
}

.z18_pulso <- function(df = .z18_df(), roster = NULL) {
  stage <- tempfile("z18-src-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  estado <- list(
    rp_data = df,
    # La facultad es categoría de diseño: la usa un criterio de Cálculo de muestra.
    calc_muestra_estudio = list(criterios = list(list(
      variable = "Facultad", incluir = list("CONSORCIO DE UNIVERSIDADES", "LETRAS")
    ))),
    # La provincia es variable de cuota: no se agrupa aunque tenga celdas pequeñas.
    monitoreo_cuotas = list(variables = list("provincia"), metas = list(Lima = 7L, Canta = 1L))
  )
  if (!is.null(roster)) estado$monitoreo_config <- roster
  saveRDS(estado, file.path(stage, "state.rds"))
  writeLines(jsonlite::toJSON(list(format_version = 1, project_name = "z18"), auto_unbox = TRUE),
             file.path(stage, "manifest.json"))
  origen <- tempfile(fileext = ".pulso")
  zip::zip(zipfile = origen, files = list.files(stage), root = stage)
  origen
}

.z18_leer_estado <- function(path) {
  stage <- tempfile("z18-dst-"); dir.create(stage)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(path, exdir = stage)
  readRDS(file.path(stage, "state.rds"))
}

# -----------------------------------------------------------------------------
# Clasificación
# -----------------------------------------------------------------------------

test_that("el domicilio se clasifica por nombre fuerte o por nombre y contenido", {
  df <- .z18_df()
  expect_identical(.pulso_pii_clasificar_columna("urbanizacion"), "domicilio")
  expect_identical(.pulso_pii_clasificar_columna("nro_mz_lote"), "domicilio")
  expect_identical(.pulso_pii_clasificar_columna("domicilio_actual"), "domicilio")
  # "direccion" y "referencia" pueden ser otra cosa: sólo con contenido de domicilio.
  expect_identical(.pulso_pii_clasificar_columna("direccion", df$direccion), "domicilio")
  expect_identical(.pulso_pii_clasificar_columna("referencia", df$referencia), "domicilio")
  expect_true(is.na(.pulso_pii_clasificar_columna(
    "direccion", c("Direccion Academica", "Direccion de Personal", "Rectorado"))))
  # Unidades de muestreo de Hojas de ruta: no son domicilio.
  expect_true(is.na(.pulso_pii_clasificar_columna("id_manzana", df$id_manzana)))
  expect_true(is.na(.pulso_pii_clasificar_columna("manzana", c("0012A", "0013B", "0014"))))
  expect_true(is.na(.pulso_pii_clasificar_columna("cod_manzana", c("Mz A", "Mz B"))))
})

test_that("los roles de campo se clasifican y sus observaciones no", {
  for (nm in c("entrevistador", "Entrevistadora", "supervisor", "supervisora",
               "digitador", "nombre_supervisor", "encuestador")) {
    expect_identical(.pulso_pii_clasificar_columna(nm), "rol_campo", info = nm)
  }
  # El encuestado sigue en el cajón de nombres.
  expect_identical(.pulso_pii_clasificar_columna("entrevistado"), "nombre")
  # La observación del entrevistador es prosa: la barre el diccionario de abiertas.
  for (nm in c("obs_entrevistador", "id_supervisor", "fecha_supervisor", "codigo_entrevistador")) {
    expect_true(is.na(.pulso_pii_clasificar_columna(nm)), info = nm)
  }
})

# -----------------------------------------------------------------------------
# Reemplazo en una tabla
# -----------------------------------------------------------------------------

test_that("el domicilio se reemplaza por un valor neutro estable y los códigos quedan", {
  df <- .z18_df()
  df$urbanizacion[[8]] <- "12"
  r <- pulso_anonimizar_data(df, sal = "sal-z18")
  out <- r$data
  for (col in c("direccion", "nro_mz_lote", "urbanizacion", "referencia")) {
    expect_true(col %in% r$columnas, info = col)
  }
  expect_true(all(grepl("^Domicilio [0-9A-F]{6}$", out$direccion)))
  # Mismo domicilio, mismo valor neutro: los duplicados siguen siendo duplicados.
  expect_identical(out$direccion[[1]], out$direccion[[5]])
  expect_false(identical(out$direccion[[1]], out$direccion[[2]]))
  # Un código corto o numérico no es un domicilio escrito: se conserva.
  expect_identical(out$urbanizacion[[8]], "12")
  # El GPS se desplaza; el domicilio no conserva nada del original.
  .z18_sin_originales(unlist(out[c("direccion", "nro_mz_lote", "urbanizacion", "referencia")]))
  # Lo que no es domicilio queda intacto.
  expect_identical(out$id_manzana, df$id_manzana)
  expect_identical(out$Facultad, df$Facultad)
  expect_identical(out$colegio, df$colegio)
})

test_that("los roles de campo salen con el seudónimo que les daría la lista de encuestadores", {
  df <- .z18_df()
  r <- pulso_anonimizar_data(df, sal = "sal-z18")
  out <- r$data
  reales <- c("Teodoro Villanueva Cornejo", "Eusebia Choque Larico",
              "Wilfredo Ccahuana Ticona", "Rosmery Apaza Mamani")
  esperado <- .pulso_anon_roster_mapa(list(), "sal-z18", nombres_extra = reales)$nombres
  expect_identical(out$entrevistador[[1]], unname(esperado[["Teodoro Villanueva Cornejo"]]))
  # La misma persona como entrevistador y como supervisor: un solo seudónimo.
  expect_identical(out$supervisor[[5]], out$entrevistador[[1]])
  expect_identical(out$digitador[[1]], unname(esperado[["Rosmery Apaza Mamani"]]))
  # Un código del equipo no es un nombre; una celda vacía sigue vacía.
  expect_identical(out$entrevistador[[6]], "E07")
  expect_identical(out$entrevistador[[8]], "")
  .z18_sin_originales(unlist(out[c("entrevistador", "supervisor", "digitador")]))
  # Entran al diccionario, así la observación del entrevistador se barre igual.
  expect_true(all(reales %in% names(r$diccionario)))
})

test_that("con lista de encuestadores, el rol toma el seudónimo de la lista", {
  estado <- list(monitoreo_config = list(territorial = list(enumerator_roster = list(
    enabled = TRUE, code_format = "PXXX", code_var = "codigo_pulso",
    assignments = list(list(
      codigo_pulso = "P001", nombre = "Teodoro Villanueva Cornejo",
      nombre_normalizado = .monitoreo_territorial_enumerator_key("Teodoro Villanueva Cornejo"),
      dni = "", source_row = 1L))
  ))))
  roster <- .pulso_anon_roster_mapa(estado, "sal-z18",
                                    nombres_extra = c("Wilfredo Ccahuana Ticona"))
  skip_if(!length(roster$nombres), "el normalizador de la lista no reconoce el registro sintético")
  r <- pulso_anonimizar_data(.z18_df(), sal = "sal-z18", roster = roster)
  expect_identical(r$data$entrevistador[[1]], unname(roster$nombres[["Teodoro Villanueva Cornejo"]]))
  expect_identical(r$data$supervisor[[1]], unname(roster$nombres[["Wilfredo Ccahuana Ticona"]]))
})

test_that("los pares de domicilio y de roles cumplen las guardas de traducción", {
  df <- .z18_df()
  df$urbanizacion[[8]] <- "12"
  r <- pulso_anonimizar_data(df, sal = "sal-z18")
  pares <- .pulso_anon_pares_cambiados(df, r$data)
  expect_gt(length(pares), 0L)
  # Destino distinto del origen, y nada corto o numérico entre los originales.
  expect_true(all(names(pares) != unname(pares)))
  expect_false("12" %in% names(pares))
  expect_false("E07" %in% names(pares))
})

# -----------------------------------------------------------------------------
# Celdas pequeñas
# -----------------------------------------------------------------------------

test_that("con umbral se agrupan en Otro los valores geográficos raros, salvo los de diseño", {
  protegidas <- .pulso_anon_variables_diseno(list(
    monitoreo_cuotas = list(variables = list("provincia"))
  ))
  expect_true("provincia" %in% protegidas$variables)
  r <- .pulso_anon_agrupar_celdas(.z18_df(), umbral = 3L, protegidas = protegidas$variables)
  expect_identical(sum(r$data$distrito == "Otro"), 2L)
  expect_identical(sum(r$data$lugar_nacimiento == "Otro"), 1L)
  # Variable de cuota: intacta aunque "Canta" tenga un caso.
  expect_identical(r$data$provincia, .z18_df()$provincia)
  # Facultad no es geográfica; id_manzana tampoco se toca.
  expect_identical(r$data$Facultad, .z18_df()$Facultad)
  expect_identical(r$data$id_manzana, .z18_df()$id_manzana)
  info <- r$agrupadas
  expect_setequal(info$columna, c("distrito", "lugar_nacimiento"))
  expect_identical(info$n_valores[info$columna == "distrito"], 2L)
  expect_identical(info$n_casos[info$columna == "distrito"], 2L)
  # El reporte no lleva los valores agrupados.
  .z18_sin_originales(utils::capture.output(print(info)), c("Pachacamac", "Punta Hermosa", "Huancavelica"))
})

test_that("sin umbral no se agrupa nada, pero se avisan las columnas con celdas pequeñas", {
  r <- .pulso_anon_agrupar_celdas(.z18_df(), umbral = 0L, protegidas = "provincia")
  expect_identical(r$data, .z18_df())
  expect_identical(nrow(r$agrupadas), 0L)
  expect_true("distrito" %in% r$candidatas$columna)
  expect_false("provincia" %in% r$candidatas$columna)
})

# -----------------------------------------------------------------------------
# Instituciones
# -----------------------------------------------------------------------------

test_that("las columnas con nombres de institución se avisan sin traducirse", {
  inst <- .pulso_anon_columnas_institucion(.z18_df())
  expect_true(all(c("colegio", "Facultad") %in% inst$columna))
  expect_false("distrito" %in% inst$columna)
  expect_false("direccion" %in% inst$columna)
  .z18_sin_originales(utils::capture.output(print(inst)), c("Jose Galvez", "CONSORCIO", "San Martin"))
})

# -----------------------------------------------------------------------------
# Punta a punta
# -----------------------------------------------------------------------------

test_that("un .pulso territorial sale sin domicilio ni equipo de campo y con su diseño intacto", {
  origen <- .z18_pulso()
  destino <- tempfile(fileext = ".pulso")
  reporte <- pulso_anonimizar_archivo(origen, destino, sal = "sal-z18", slug = "z18",
                                      agrupar_menores_de = 3L)
  s <- .z18_leer_estado(destino)
  d <- s$rp_data
  .z18_sin_originales(rawToChar(serialize(s, NULL, ascii = TRUE)))
  expect_identical(d$id_manzana, .z18_df()$id_manzana)
  expect_identical(d$Facultad, .z18_df()$Facultad)
  expect_identical(d$colegio, .z18_df()$colegio)
  expect_identical(d$provincia, .z18_df()$provincia)
  expect_identical(sum(d$distrito == "Otro"), 2L)
  # El criterio de Cálculo de muestra sigue nombrando su categoría.
  expect_identical(s$calc_muestra_estudio$criterios[[1]]$incluir[[1]], "CONSORCIO DE UNIVERSIDADES")
  expect_identical(nrow(pulso_detectar_pii(destino)), 0L)
  # El reporte declara lo agrupado y lo que pide revisión, sin valores.
  expect_true(any(vapply(reporte$celdas_agrupadas, function(x) x$columna == "distrito", logical(1))))
  expect_true(all(c("colegio", "Facultad") %in%
                    vapply(reporte$columnas_institucion, function(x) x$columna, character(1))))
  .z18_sin_originales(utils::capture.output(str(reporte[c("celdas_agrupadas", "columnas_institucion",
                                                          "columnas_celdas_pequenas")])),
                      c(.z18_originales_personales, "Pachacamac", "Punta Hermosa", "CONSORCIO"))
})

test_that("sin la opción, las celdas pequeñas quedan y el reporte las nombra", {
  origen <- .z18_pulso()
  destino <- tempfile(fileext = ".pulso")
  reporte <- pulso_anonimizar_archivo(origen, destino, sal = "sal-z18", slug = "z18")
  s <- .z18_leer_estado(destino)
  expect_identical(s$rp_data$distrito, .z18_df()$distrito)
  expect_length(reporte$celdas_agrupadas, 0L)
  expect_true("distrito" %in% vapply(reporte$columnas_celdas_pequenas, function(x) x$columna, character(1)))
})

test_that("el script agrupa con --agrupar-menores-de y avisa instituciones sin imprimir valores", {
  skip_if_not_installed("zip")
  script <- normalizePath(testthat::test_path("..", "..", "scripts", "pulso_anonimizar.R"), mustWork = FALSE)
  skip_if_not(file.exists(script), "sin el script del repo")
  origen <- .z18_pulso()
  destino <- tempfile(fileext = ".pulso")
  salida <- suppressWarnings(system2(
    file.path(R.home("bin"), "Rscript"),
    c(shQuote(script), "--origen", shQuote(origen), "--destino", shQuote(destino),
      "--slug", "z18", "--agrupar-menores-de", "3"),
    stdout = TRUE, stderr = TRUE, env = "PROSECNUR_ANON_SALT=sal-z18"
  ))
  todo <- paste(salida, collapse = "\n")
  expect_identical(as.integer(attr(salida, "status") %||% 0L), 0L, info = todo)
  expect_true(grepl("celdas agrupadas en \"Otro\" \\(menos de 3 casos\\)", todo), info = todo)
  expect_true(grepl("distrito", todo), info = todo)
  expect_true(grepl("revisar a mano.*colegio", todo), info = todo)
  .z18_sin_originales(salida, c(.z18_originales_personales, "Pachacamac", "Punta Hermosa",
                                "CONSORCIO", "Jose Galvez"))
  expect_true(file.exists(destino))
})
