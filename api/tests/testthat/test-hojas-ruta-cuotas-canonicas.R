# Lector canónico del envío por cuotas (ADR 0147 §7): lee la forma declarada y convierte la heredada.

.hcc_heredado <- function(sexos = c("Hombre", "Mujer"), rangos = list(list(id = "18_29", label = "18-29", min = 18L, max = 29L),
                                                                     list(id = "30_mas", label = "30+", min = 30L, max = NA_integer_))) {
  cuotas <- list()
  for (s in sexos) for (r in rangos) cuotas[[length(cuotas) + 1L]] <- list(sexo = s, rango_id = r$id, rango_edad = r$label, n = 5L)
  list(kind = "cuotas", config = list(age_ranges = rangos, subquota_var = if (identical(sexos, "Total")) "ninguna" else "sexo"),
       zonas = list(list(id_zona = "150101", ubigeo = "150101", nombre = "LIMA", n = 5L * length(cuotas), cuotas = cuotas)),
       sample_fingerprint = "sha256:x")
}

test_that("la forma heredada se lee como celda {sexo, edad} con un catálogo sintetizado de la config", {
  c <- hojas_ruta_cuotas_canonicas(.hcc_heredado())
  expect_false(c$declarado)
  expect_identical(c$schema, "cuotas_canonicas_v1")
  expect_identical(vapply(c$dimensiones, function(d) d$clave, ""), c("sexo", "edad"))
  edad <- c$dimensiones[[2]]
  expect_identical(edad$tipo, "rango_edad")
  expect_identical(vapply(edad$niveles, function(n) n$codigo, ""), c("18_29", "30_mas"))
  expect_identical(edad$niveles[[1]]$min, 18L)
  expect_true(is.na(edad$niveles[[2]]$max))
  z <- c$zonas[[1]]
  expect_identical(z$cuotas[[1]], list(celda = list(sexo = "hombre", edad = "18_29"), n = 5L))
  expect_identical(unlist(z$dimensiones), c("sexo", "edad"))
  expect_length(c$unidades, 1L)
  expect_identical(c$unidades[[1]]$tipo, "zona")
  expect_length(c$avisos, 0L)
})

test_that('sin división por sexo, "Total" quita el sexo de la celda y del catálogo', {
  c <- hojas_ruta_cuotas_canonicas(.hcc_heredado(sexos = "Total"))
  expect_identical(vapply(c$dimensiones, function(d) d$clave, ""), "edad")
  expect_identical(c$zonas[[1]]$cuotas[[1]]$celda, list(edad = "18_29"))
})

test_that("un rango o un sexo fuera del catálogo no se descarta: sigue en su celda y se avisa", {
  e <- .hcc_heredado()
  e$zonas[[1]]$cuotas[[1]]$rango_id <- "15_17"
  e$zonas[[1]]$cuotas[[1]]$rango_edad <- "15-17"
  e$zonas[[1]]$cuotas[[2]]$sexo <- "Otro"
  c <- hojas_ruta_cuotas_canonicas(e)
  expect_length(c$zonas[[1]]$cuotas, 4L)
  expect_identical(c$zonas[[1]]$cuotas[[1]]$celda$edad, "15_17")
  expect_true("15_17" %in% vapply(c$dimensiones[[2]]$niveles, function(n) n$codigo, ""))
  codes <- vapply(c$avisos, function(a) a$code, "")
  expect_true(all(c("W_CUOTA_RANGO_FUERA_DE_CATALOGO", "W_CUOTA_SEXO_FUERA_DE_CATALOGO") %in% codes))
})

test_that("el envío heredado real se lee sin perder ninguna celda", {
  sid <- .hre_session(field = NULL)
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(list(
    territorios = list("150103", "150132"), sample_size_mode = "external_district",
    n_por_distrito = list(`150103` = 100L, `150132` = 120L)))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid)
  envio <- session_get(sid)$hojas_ruta_runs$field[["envio"]]
  c <- hojas_ruta_cuotas_canonicas(envio)
  for (i in seq_along(envio$zonas)) {
    expect_identical(length(c$zonas[[i]]$cuotas), length(envio$zonas[[i]]$cuotas))
    expect_identical(sum(vapply(c$zonas[[i]]$cuotas, function(q) q$n, 0L)), envio$zonas[[i]]$n)
  }
  expect_length(c$avisos, 0L)
  expect_identical(c$sample_fingerprint, envio$sample_fingerprint)
})

test_that("la forma declarada se lee igual tras la ida y vuelta por JSON; la sede es una unidad", {
  sid <- .hre_session(field = NULL)
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(list(
    territorios = list("080101", "080104", "150128"), sample_size_mode = "external_district",
    n_por_distrito = list(`080101` = 100L, `080104` = 100L, `150128` = 200L),
    dimensiones_cuota = list(
      dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"),
                         list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica",
                              niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))),
      sedes = list(list(id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101", "080104")))
    )))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid)
  envio <- session_get(sid)$hojas_ruta_runs$field[["envio"]]
  c1 <- hojas_ruta_cuotas_canonicas(envio)
  expect_true(c1$declarado)
  expect_identical(vapply(c1$unidades, function(u) u$tipo, ""), c("sede", "zona"))
  expect_identical(c1$unidades[[1]]$n, 200L)
  expect_identical(vapply(c1$unidades[[1]]$cuotas, function(q) q$n, 0L), rep(50L, 4L))
  expect_identical(c1$dimensiones[[2]]$niveles[[1]]$etiqueta, "Cursa")
  json <- jsonlite::fromJSON(jsonlite::toJSON(envio, auto_unbox = TRUE, null = "null", na = "null", digits = NA), simplifyVector = FALSE)
  c2 <- hojas_ruta_cuotas_canonicas(json)
  expect_identical(c2$unidades, c1$unidades)
  expect_identical(c2$dimensiones, c1$dimensiones)
})

test_that("un envío que no es por cuotas no tiene lectura canónica", {
  expect_null(hojas_ruta_cuotas_canonicas(list(kind = "ump")))
  expect_null(hojas_ruta_cuotas_canonicas(NULL))
})
