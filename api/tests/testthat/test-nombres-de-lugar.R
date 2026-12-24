test_that("los nombres en tipo título recuperan la tilde que la cartografía no escribe", {
  expect_identical(.nombre_de_lugar_con_tildes(c("San Jeronimo", "San Martin de Porres", "Martinez", NA, "Rimac y Lurin")),
                   c("San Jerónimo", "San Martín de Porres", "Martinez", NA, "Rímac y Lurín"))
  expect_identical(.hojas_ruta_title_case("SAN SEBASTIAN"), "San Sebastián")
})

test_that("un distrito guardado en una Mac sin tildes se muestra con el nombre del formulario", {
  expect_identical(nombre_de_distrito_guardado(c("R'IMAC", "SAN JER'ONIMO", "LIMA", "SAN JER'ONIMO"),
                                               c("Rímac", "San Jerónimo", "Cercado de Lima", "")),
                   c("RÍMAC", "SAN JERÓNIMO", "LIMA", "SAN JERONIMO"))
  cw <- .monitoreo_territorial_crosswalk_df(list(list(kobo_code = "150128", kobo_label = "Rímac", ubigeo = "150128", distrito = "R'IMAC")))
  expect_identical(cw$distrito, "RÍMAC")
  # La clave que se compara es la del nombre sin tilde, igual que la de los demás bloques.
  expect_identical(cw$distrito_key, .monitoreo_safe_name("RÍMAC"))
})
