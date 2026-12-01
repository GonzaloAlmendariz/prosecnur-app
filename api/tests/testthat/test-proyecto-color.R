# Color del proyecto: se declara en la Ficha, viaja en el manifest y sale en el estado del proyecto.

test_that("hay doce colores y una clave desconocida vuelve al de la marca", {
  expect_length(PROYECTO_COLORES, 12L)
  expect_false(anyDuplicated(PROYECTO_COLORES) > 0)
  expect_equal(.proyecto_color_norm("Burdeos "), "burdeos")
  expect_equal(.proyecto_color_norm("fucsia"), "marino")
  expect_equal(.proyecto_color_norm(NULL), "marino")
  expect_equal(.proyecto_color_norm(NA), "marino")
})

test_that("la Ficha guarda el color con la identidad y el estado del proyecto lo publica", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  expect_equal(.proyecto_color(session_get(sid)), "marino")
  .planner_declarar(sid, "estudio", list(nombre = "Estudio con color", color = "petroleo"), 0L)
  expect_equal(.planner_payload(session_get(sid))$planner$estudio$color, "petroleo")
  expect_equal(project_status(sid)$color_proyecto, "petroleo")
})

test_that("el color viaja en manifest.json y el selector lo lee sin abrir el proyecto", {
  skip_if_not_installed("zip")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  .planner_declarar(sid, "estudio", list(nombre = "Estudio con color", color = "ciruela"), 0L)
  destino <- tempfile("proyecto-color-", fileext = ".pulso")
  on.exit(unlink(destino, force = TRUE), add = TRUE)
  build_pulso(sid, destino, project_name = "Estudio con color", allow_empty_overwrite = TRUE)
  expect_equal(.pulso_manifest_peek(destino)$project_color, "ciruela")

  abierto <- load_pulso(destino)
  on.exit(session_delete(abierto$session_id), add = TRUE)
  expect_equal(project_status(abierto$session_id)$color_proyecto, "ciruela")
})

test_that("un .pulso sin color declarado se ve con el de la marca", {
  expect_equal(.pulso_manifest_peek(tempfile(fileext = ".pulso"))$project_color, "marino")
})
