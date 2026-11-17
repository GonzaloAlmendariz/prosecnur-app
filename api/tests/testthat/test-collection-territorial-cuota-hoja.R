# La cuota de la hoja de una UMP, la misma que imprime la ficha, para la maqueta de Material (sección B). Se pide de a
# una UMP: calcularla para toda la muestra al leer las unidades costaba ~3 s (QA de la demo de Lima, 17/11/2026).

.cqh_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}

test_that("la cuota de una UMP es la de su ficha: por sexo y por edad, y ambas suman sus entrevistas", {
  sid <- .cqh_sesion(); on.exit(session_delete(sid), add = TRUE)
  u <- collection_territorial_unidades(sid, "territorial.principal")$units[[1]]
  r <- collection_territorial_cuota_hoja(sid, "territorial.principal", u$unit_id)
  expect_identical(r$unit_id, u$unit_id)
  c <- r$cuota
  expect_false(is.null(c))
  expect_identical(c$hombres + c$mujeres, c$total)
  expect_identical(sum(vapply(c$edad, `[[`, 0L, "n")), c$total)
  expect_true(all(nzchar(vapply(c$edad, `[[`, "", "rango"))))
  # Es la misma cuota que dibuja la ficha impresa.
  envio <- .mcamp_territorial_envio(session_get(sid), "field")
  block <- Find(function(b) identical(.hojas_ruta_envio_chr(b[["id_manzana"]]), u$unit_id), .hojas_ruta_envio_rows(envio$sample$blocks))
  ficha <- hojas_ruta_ficha_modelo(block, NULL, envio$sample$config)
  expect_identical(unname(ficha$cuota$sexo), c(c$hombres, c$mujeres))
  expect_identical(unname(ficha$cuota$edad), vapply(c$edad, `[[`, 0L, "n"))
})

test_that("una UMP que no está en la foto no inventa cuota", {
  sid <- .cqh_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_null(collection_territorial_cuota_hoja(sid, "territorial.principal", "999999999999")$cuota)
})

test_that("las unidades no calculan la cuota (la lista se lee al abrir la campaña)", {
  sid <- .cqh_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_null(collection_territorial_unidades(sid, "territorial.principal")$units[[1]]$cuota)
})
