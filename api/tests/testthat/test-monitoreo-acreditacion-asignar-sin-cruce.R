# "Por resolver" debe poder asignar una respuesta de Kobo sin cruce a su
# persona del padrón (DCI 2026, 04/12/2026): el id de Kobo viene como `_id`, y
# un formulario compartido por varios públicos no fija el público de una
# respuesta que no cruzó.

test_that("el id de respuesta de Kobo (`_id`) llega a los casos", {
  df <- data.frame(`_id` = c("841998759", "841999544"), check.names = FALSE, stringsAsFactors = FALSE)
  expect_identical(.monitoreo_report_response_ids(df), c("841998759", "841999544"))
  df$response_id <- c("r1", "")
  expect_identical(.monitoreo_report_response_ids(df), c("r1", "841999544"))
})

test_that("una respuesta sin cruce de una fuente con público por padrón busca en todos los públicos", {
  filas <- data.frame(.actor_por_padron = c(TRUE, FALSE), stringsAsFactors = FALSE)
  expect_identical(.monitoreo_actor_para_asignar(filas, 1L, NULL, "Docentes"), "")
  # Si la fuente fija el público, se respeta.
  expect_identical(.monitoreo_actor_para_asignar(filas, 2L, NULL, "Docentes"), "Docentes")
  # Si ya cruzó con el padrón, el público es el del padrón.
  expect_identical(.monitoreo_actor_para_asignar(filas, 1L, list(actor = "Docentes"), "Docentes"), "Docentes")
  expect_identical(.monitoreo_actor_para_asignar(data.frame(x = 1), 1L, NULL, "Docentes"), "Docentes")
})
