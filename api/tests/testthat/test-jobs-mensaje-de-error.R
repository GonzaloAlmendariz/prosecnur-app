# El error de un job llega sin la envoltura de callr (validación de flujos,
# 2026-12-10: el informe de diseño muestral mostraba «! in callr subprocess.
# Caused by error: ! El paquete `quarto`…»).

test_that("el mensaje del job es el de la causa, no la envoltura de callr", {
  causa <- structure(class = c("api_error", "error", "condition"),
                     list(message = "El paquete `quarto` es necesario para generar el reporte.",
                          call = NULL, status = 500, code = "E_NO_QUARTO_PKG"))
  envuelto <- structure(class = c("callr_status_error", "callr_error", "rlib_error", "error", "condition"),
                        list(message = "in callr subprocess.", call = NULL, parent = causa))
  expect_identical(.job_mensaje_de_error(envuelto),
                   "El paquete `quarto` es necesario para generar el reporte.")
})

test_that("un error que no es de callr queda igual", {
  expect_identical(.job_mensaje_de_error(simpleError("se cayó")), "se cayó")
})
