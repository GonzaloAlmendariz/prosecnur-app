# Contrato HTTP real de /api/indicadores (ADR 0153, F1.5 y F2.2).
#
# El backend Plumber real en un subproceso, con la base mínima subida por el
# flujo de carga. Lo que se fija en el cable, no en la función:
#   - base explícita (400 sin base, 404 con una que no existe);
#   - PUT por el escritor único (409 con revisión vieja, 422 con un campo mal formado);
#   - el resumen sale con `null` donde la cifra no se publica (no `{}`);
#   - la vista previa de un borrador y la distribución del valor por caso (F2.2);
#   - Carga responde 410 al crear una calculada.

.hci_code <- function(r) r$json$error$code %||% r$json$code

test_that("contrato HTTP de /api/indicadores: base explícita, escritor único, resumen y usos", {
  .http_contract_skip_if_unavailable()
  srv <- http_contract_server()
  up <- http_contract_upload_base(srv)
  sid <- up$sid
  est <- http_get(srv, "/api/estudio", sid = sid)
  base <- vapply(est$json$bases, function(b) as.character(b$nombre %||% b$name), character(1))[[1]]

  sin_base <- http_get(srv, "/api/indicadores", sid = sid)
  expect_identical(sin_base$status, 400L)
  expect_identical(.hci_code(sin_base), "E_BASE_REQUIRED")
  otra <- http_get(srv, "/api/indicadores?base=no_existe", sid = sid)
  expect_identical(otra$status, 404L)

  g <- http_get(srv, paste0("/api/indicadores?base=", utils::URLencode(base, reserved = TRUE)), sid = sid)
  expect_identical(g$status, 200L)
  expect_identical(g$json$revision, 0L)
  expect_identical(g$json$documento$analisis, list())
  expect_identical(g$json$documento$indicadores, list())
  expect_true("migracion" %in% names(g$json))
  expect_null(g$json$migracion)

  doc <- list(indicadores = list(
    list(id = "edad", nombre = "Edad", tipo = "promedio", columna = "edad"),
    list(id = "clara", nombre = "Información clara", tipo = "porcentaje",
         caso = list(regla = "condiciones", modo = "alguna",
                     condiciones = list(list(variable = "claridad", codigos = list("clara")))))))
  p <- http_put_json(srv, "/api/indicadores", body = list(base = base, documento = doc, expected_revision = 0L), sid = sid)
  expect_identical(p$status, 200L)
  expect_identical(p$json$revision, 1L)
  expect_true("analisis" %in% names(p$json$documento))
  expect_identical(p$json$documento$analisis, list())
  ids <- vapply(p$json$documento$indicadores, `[[`, character(1), "id")
  expect_identical(ids, c("edad", "clara"))
  expect_identical(p$json$documento$indicadores[[2]]$columna, "ind_clara")
  expect_identical(p$json$documento$indicadores[[2]]$caso$indicador, "clara")

  viejo <- http_put_json(srv, "/api/indicadores", body = list(base = base, documento = doc, expected_revision = 0L), sid = sid)
  expect_identical(viejo$status, 409L)
  expect_identical(.hci_code(viejo), "E_INDICADORES_REVISION")
  malo <- doc; malo$indicadores[[1]]$resumen <- "total"
  r422 <- http_put_json(srv, "/api/indicadores", body = list(base = base, documento = malo, expected_revision = 1L), sid = sid)
  expect_identical(r422$status, 422L)
  expect_identical(.hci_code(r422), "E_INDICADORES_INVALIDO")

  # 8 casos: se publica n, y la cifra viaja como null.
  rs <- http_post_json(srv, "/api/indicadores/resumen", body = list(base = base, indicador = "ind:clara", cruce = "region"),
                       sid = sid)
  expect_identical(rs$status, 200L)
  expect_identical(rs$json$total$estado, "insuf")
  expect_identical(rs$json$total$n, 8L)
  expect_identical(rs$json$total$numerador, 5L)
  expect_true("valor" %in% names(rs$json$total))
  expect_null(rs$json$total$valor)
  # Los cuartiles viajan como claves con null cuando no aplican (F2.5).
  expect_true(all(c("p25", "p50", "p75", "minimo", "maximo") %in% names(rs$json$total)))
  for (k in c("p25", "p50", "p75", "minimo", "maximo")) expect_null(rs$json$total[[k]], info = k)
  expect_length(rs$json$grupos, 2L)
  expect_identical(http_post_json(srv, "/api/indicadores/resumen", body = list(base = base, indicador = "nada"),
                                  sid = sid)$status, 404L)

  # Vista previa (F2.2): un borrador como objeto, validado como el PUT y sin escribir.
  borrador <- list(id = "edad_mediana", nombre = "Edad (mediana)", tipo = "promedio", columna = "edad",
                   resumen = "mediana")
  vp <- http_post_json(srv, "/api/indicadores/resumen",
                       body = list(base = base, indicador = borrador, distribucion = TRUE), sid = sid)
  expect_identical(vp$status, 200L)
  expect_true(isTRUE(vp$json$vista_previa))
  expect_identical(vp$json$indicador, "edad_mediana")
  expect_identical(vp$json$resumen, "mediana")
  dis <- vp$json$distribucion
  expect_identical(dis$estado, "ok")
  expect_identical(dis$de, "indicador")
  expect_identical(dis$n, 8L)
  expect_true(all(c("desde", "hasta", "n", "porcentaje") %in% names(dis$barras[[1]])))
  expect_equal(unlist(dis$terciles), c(29, 41))
  expect_true("aviso" %in% names(dis))
  expect_null(dis$aviso)
  expect_true("fuera_de_base" %in% names(vp$json$total$excluidos))
  sigue <- http_get(srv, paste0("/api/indicadores?base=", utils::URLencode(base, reserved = TRUE)), sid = sid)
  expect_identical(sigue$json$revision, 1L)
  expect_identical(length(sigue$json$documento$indicadores), 2L)
  malo_b <- borrador; malo_b$decimales <- 9
  vp422 <- http_post_json(srv, "/api/indicadores/resumen", body = list(base = base, indicador = malo_b), sid = sid)
  expect_identical(vp422$status, 422L)
  expect_identical(.hci_code(vp422), "E_INDICADORES_INVALIDO")
  # Un porcentaje no tiene distribución: estado y motivo, sin barras.
  pc <- http_post_json(srv, "/api/indicadores/resumen", body = list(base = base, indicador = "clara", distribucion = TRUE),
                       sid = sid)
  expect_identical(pc$json$distribucion$estado, "no_aplica")

  # Carga ya no crea calculadas (ADR 0153 §3).
  cc <- http_post_json(srv, "/api/carga/base-variables/calculada",
                       body = list(base = base, nombre = "nueva", regla = "alguna", variables = list("claridad"),
                                   codigos = list("clara")), sid = sid)
  expect_identical(cc$status, 410L)
  expect_identical(.hci_code(cc), "E_BASE_VARIABLE_CALCULADA_EN_INDICADORES")

  u <- http_get(srv, paste0("/api/indicadores/usos?base=", utils::URLencode(base, reserved = TRUE), "&id=clara"), sid = sid)
  expect_identical(u$status, 200L)
  expect_identical(u$json$indicadores, list())
  expect_false(u$json$tablero$admite)
})
