# Revisión de los casos de la campaña telefónica y reparto de la hoja de llamadas (collection_telefonica_casos.R).

.tca_casos <- function(tel1, tel2 = rep("", length(tel1)), llave = sprintf("U-%03d", seq_along(tel1)), cuota = NULL) {
  df <- data.frame(Llave = llave, Nombre = paste("Persona", seq_along(tel1)), `Teléfono 1` = tel1, `Teléfono 2` = tel2,
                   Responsable = "Ana", check.names = FALSE, stringsAsFactors = FALSE)
  list(df = df, llave = llave, cuota = cuota %||% rep(.MBR_UNA_CUOTA, nrow(df)), telefonos = c("Teléfono 1", "Teléfono 2"))
}

test_that("un caso sin teléfono válido y dos con el mismo número se nombran, con sus casos", {
  x <- .tca_casos(c("900 100 001", "+51 900-100-001", "12", NA, "01 4567890"), c("", "", "sin número", "900100005", ""))
  r <- .mtca_telefonos(x)
  expect_identical(r$sin_telefono$casos, 1L)
  expect_identical(r$sin_telefono$lista[[1]]$caso, "U-003")
  # El mismo número escrito con espacios y con el prefijo del país es el mismo número.
  expect_identical(r$repetidos$casos, 2L)
  expect_identical(vapply(r$repetidos$lista, `[[`, "", "caso"), c("U-001", "U-002"))
  expect_identical(r$repetidos$lista[[1]]$telefonos, list("900 100 001"))
})

test_that("un caso de muestra de una cuota sin operadores se cuenta; uno de respaldo, no", {
  x <- .tca_casos(rep("900100001", 4), cuota = c("Norte", "Norte", "Sur", NA))
  x$df$Responsable <- c("", NA, "Ana", "")
  r <- .mtca_sin_asignar(x, list(responsables = list("Ana")))
  expect_identical(vapply(r$lista, `[[`, "", "caso"), c("U-001", "U-002"))
  expect_null(.mtca_sin_asignar(x, list(responsables = list())))
})

test_that("las primeras filas salen con los nombres del libro y sin NA", {
  x <- .tca_casos(c("900100001", NA, "900100003"))
  x$df$Responsable[[2]] <- NA
  r <- .mtca_primeras(x$df, 2L)
  expect_length(r, 2L)
  expect_identical(names(r[[1]]), names(x$df))
  expect_identical(r[[1]][["Teléfono 1"]], "900100001")
  expect_identical(r[[2]]$Responsable, "")
  expect_identical(.mtca_primeras(x$df[0, ]), list())
})

test_that("sin columnas de teléfono en el libro no se afirma nada", {
  x <- .tca_casos("900100001"); x$telefonos <- character(0)
  expect_false(.mtca_telefonos(x)$sin_telefono$disponible)
})

test_that("los casos que ya respondieron por otro canal se cruzan por el código del universo", {
  x <- .tca_casos(rep("900100001", 4), llave = c("AAA1", "BBB2", "CCC3", "DDD4"))
  rollup <- data.frame(actor = c("Docentes", "Docentes", "Docentes", "Estudiantes"),
                       case_key = c("codigo:AAA1", "codigo:BBB2", "codigo:CCC3", "codigo:DDD4"),
                       channel = c("Correo", "Teléfono", "Correo", "Correo"),
                       counts_in_advance = c(TRUE, TRUE, FALSE, TRUE), stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.monitoreo_acreditacion_case_rollup_df = function(...) rollup,
                                  .cmail_universo_del_publico = function(...) data.frame())
  r <- .mtca_respondieron(list(), x, "Docentes", data.frame(a = 1))
  # Ni quien respondió por teléfono, ni la incompleta, ni quien es de otro público.
  expect_identical(vapply(r$lista, `[[`, "", "caso"), "AAA1")
  expect_null(.mtca_respondieron(list(), x, "", data.frame(a = 1)))
  expect_false(.mtca_respondieron(list(), x, "Docentes", NULL)$disponible)
})

test_that("el reparto se compara por quién atiende cada cuota, no caso por caso", {
  llaves <- sprintf("U-%03d", 1:6)
  x <- .tca_casos(rep("900100001", 6), llave = llaves, cuota = c("Sur", "Sur", "Sur", "Centro", "Centro", "Centro"))
  cfg <- list(responsables = list("Ana", "Bruno", "Carla"),
              asignacion = list(variable_cuota = "Zona", operadores_por_cuota = list(Sur = list("Ana", "Bruno"), Centro = list("Carla"))))
  igual <- data.frame(id = rev(llaves), responsable = c("Carla", "Carla", "carla", "Ana", "Bruno", "Bruno"), stringsAsFactors = FALSE)
  r <- .mtca_reparto_de_la_hoja(x, igual, cfg)
  expect_identical(r$casos, 0L); expect_identical(r$diferencias, list()); expect_identical(r$huella, "")

  distinto <- data.frame(id = llaves, responsable = c("Ana", "Bruno", "Bruno", "Ana", "Ana", "Diego"), stringsAsFactors = FALSE)
  r <- .mtca_reparto_de_la_hoja(x, distinto, cfg)
  expect_identical(r$casos, 3L)
  expect_identical(r$diferencias[[1]], list(cuota = "Centro", en_la_hoja = "Ana", casos = 2L, en_material = list("Carla")))
  expect_identical(r$propuesta, list(Sur = list("Bruno", "Ana"), Centro = list("Ana", "Diego")))
  expect_identical(r$nuevos, list("Diego"))
  # Con la propuesta aplicada ya no queda diferencia.
  cfg$asignacion$operadores_por_cuota <- r$propuesta; cfg$responsables <- c(cfg$responsables, r$nuevos)
  expect_identical(.mtca_reparto_de_la_hoja(x, distinto, cfg)$casos, 0L)
})

test_that("la diferencia que se decide conservar se recuerda al guardar la configuración otra vez", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido de usuarios")
  err <- tryCatch(collection_telefonica_hoja_conservar(sid, NULL, "abc"), api_error = function(e) e$code)
  expect_identical(err, "E_COLLECTION_TELEFONICA_CONFIG_STALE")
  collection_telefonica_config_put(sid, muestra = 10, backup = 5, expected_revision = 0L)
  guardada <- function() .mtel_config_cruda(session_get(sid)$material_telefonica_config, "telefonica.principal")$hoja_conservada
  collection_telefonica_hoja_conservar(sid, NULL, "abc")
  expect_identical(guardada(), "abc")
  collection_telefonica_config_put(sid, muestra = 20, backup = 5, expected_revision = 1L)
  expect_identical(guardada(), "abc")
  collection_telefonica_hoja_conservar(sid, NULL, "")
  expect_identical(guardada(), "")
})
