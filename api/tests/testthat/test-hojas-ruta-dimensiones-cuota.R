# Dimensiones de cuota declaradas por estudio (ADR 0147 §1-4): reparto por celda, validación al guardar y
# supervivencia de la declaración en la lista blanca. Datos sintéticos sobre el marco INEI empaquetado: sin red.

.hdc_condicion <- function() list(
  clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
  niveles = list(list(codigo = "cursa", etiqueta = "Cursa estudios superiores"),
                 list(codigo = "no_cursa", etiqueta = "No cursa estudios superiores"))
)

# Lima: tres distritos de 200, sexo × condición, filtro de 18 a 25, fichas de 8 con 2 por celda.
.hdc_lima <- function(reparto_sexo = "igual", n = c(200L, 200L, 200L)) list(
  territorios = list("150128", "150133", "150110"), sample_size_mode = "external_district",
  n_por_distrito = list(`150128` = n[[1]], `150133` = n[[2]], `150110` = n[[3]]),
  dimensiones_cuota = list(
    schema = "cuotas_dimensiones_v1",
    dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = reparto_sexo), .hdc_condicion()),
    filtro_edad = list(min = 18L, max = 25L),
    fichas = list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"), encuestas = 8L)
  )
)

# Regiones: sede Cusco con la cuota en la sede (200 = 70 + 70 + 60), más Rímac en Lima con su propia cuota.
# El lugar de nacimiento rige sólo en Cusco, con 0.76 urbano y 0.24 periurbano declarado para esa ciudad.
.hdc_regiones <- function(urbano = 0.76, fichas_por_zona = list(`080101` = 7L, `080104` = 6L, `080108` = 6L)) list(
  territorios = list("080101", "080104", "080108", "150128"), sample_size_mode = "external_district",
  n_por_distrito = list(`080101` = 70L, `080104` = 70L, `080108` = 60L, `150128` = 200L),
  dimensiones_cuota = list(
    dimensiones = list(
      list(clave = "sexo", tipo = "sexo", reparto = "igual"),
      .hdc_condicion(),
      list(clave = "lugar_nacimiento", etiqueta = "Lugar de nacimiento", tipo = "categorica", reparto = "proporciones",
           niveles = list(list(codigo = "urbano", etiqueta = "Urbano"), list(codigo = "periurbano", etiqueta = "Periurbano")),
           proporciones_por = list(`0801` = list(urbano = urbano, periurbano = 1 - urbano)),
           aplica_en = list(ciudades = list("0801")))
    ),
    filtro_edad = list(min = 18L, max = 25L),
    sedes = list(list(
      id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101", "080104", "080108"),
      ambitos = list(
        list(id = "urbano", nombre = "Ciudad", tipo = "zonas", estrato = list(lugar_nacimiento = "urbano"),
             fichas_por_zona = fichas_por_zona),
        list(id = "periurbano", nombre = "Centros poblados", tipo = "area", estrato = list(lugar_nacimiento = "periurbano"),
             centros_poblados = lapply(1:6, function(i) list(codigo = sprintf("cp%02d", i), nombre = sprintf("Centro poblado %d", i))),
             tope_por_punto = 10L)
      )
    )),
    fichas = list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"))
  )
)

.hdc_envio <- function(config) hojas_ruta_cuotas_envio_declarado(hojas_ruta_config_para_reparto(config))
.hdc_ns <- function(cuotas) vapply(cuotas, function(q) as.integer(q$n), 0L)
.hdc_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.hdc_validar <- function(config) {
  cfg <- hojas_ruta_integrada_normalize_config(config)
  hojas_ruta_dimensiones_cuota_validar(cfg$dimensiones_cuota, cfg)
}

test_that("Lima: 4 celdas de 50 por zona con reparto igual; por censo el sexo da 49/51", {
  v <- .hdc_envio(.hdc_lima())
  expect_length(v$zonas, 3L)
  for (z in v$zonas) {
    expect_identical(z$n, 200L)
    expect_identical(.hdc_ns(z$cuotas), rep(50L, 4L))
    expect_identical(unlist(z$dimensiones), c("sexo", "condicion"))
    expect_identical(names(z$cuotas[[1]]), c("celda", "n"))
    expect_identical(z$cuotas[[1]]$celda, list(sexo = "hombre", condicion = "cursa"))
  }
  # El caso que pone rojo el test: con el sexo por censo, las celdas dejan de ser 50.
  censo <- .hdc_envio(.hdc_lima(reparto_sexo = "censo"))
  expect_false(all(unlist(lapply(censo$zonas, function(z) .hdc_ns(z$cuotas))) == 50L))
  expect_true(all(vapply(censo$zonas, function(z) sum(.hdc_ns(z$cuotas)), 0L) == 200L))
})

test_that("Lima: fichas de 8 con 2 por celda, 25 por zona, correlativas, y su suma es la cuota celda por celda", {
  v <- .hdc_envio(.hdc_lima())
  expect_length(v$fichas, 75L)
  por_zona <- table(vapply(v$fichas, function(f) f$zona_o_area, ""))
  expect_true(all(por_zona == 25L))
  expect_identical(vapply(v$fichas, function(f) f$ump, 0L), 1:75)
  expect_identical(v$fichas[[1]]$rango_encuestas, list(desde = 1L, hasta = 8L))
  expect_identical(v$fichas[[75]]$rango_encuestas, list(desde = 593L, hasta = 600L))
  expect_true(all(vapply(v$fichas, function(f) identical(.hdc_ns(f$metas), rep(2L, 4L)), TRUE)))
  expect_identical(names(v$fichas[[1]]), c("ump", "sede", "zona_o_area", "rango_encuestas", "metas", "estrato",
                                           "area_asignada", "tope_por_punto"))
  expect_length(hojas_ruta_cuotas_fichas_diferencias(v$fichas, v$unidades), 0L)
  # El invariante discrimina: quitar una ficha deja diferencias.
  expect_gt(length(hojas_ruta_cuotas_fichas_diferencias(v$fichas[-1], v$unidades)), 0L)
})

test_that("regiones: la cuota va en la sede, 38 urbanos y 12 periurbanos por celda; Lima sin lugar de nacimiento", {
  v <- .hdc_envio(.hdc_regiones())
  sede <- v$sedes[[1]]
  expect_identical(sede$id, "cusco")
  expect_identical(sede$n, 200L)
  expect_identical(unlist(sede$dimensiones), c("sexo", "condicion", "lugar_nacimiento"))
  urb <- Filter(function(q) identical(q$celda$lugar_nacimiento, "urbano"), sede$cuotas)
  per <- Filter(function(q) identical(q$celda$lugar_nacimiento, "periurbano"), sede$cuotas)
  expect_identical(.hdc_ns(urb), rep(38L, 4L))
  expect_identical(.hdc_ns(per), rep(12L, 4L))
  # Las zonas de la sede no llevan cuota propia: la lleva la sede.
  cusco <- Filter(function(z) identical(z$sede, "cusco"), v$zonas)
  expect_length(cusco, 3L)
  expect_true(all(vapply(cusco, function(z) length(z$cuotas) == 0L, TRUE)))
  # Rímac: el lugar de nacimiento no rige en Lima.
  rimac <- Filter(function(z) identical(z$ubigeo, "150128"), v$zonas)[[1]]
  expect_identical(unlist(rimac$dimensiones), c("sexo", "condicion"))
  expect_identical(.hdc_ns(rimac$cuotas), rep(50L, 4L))
})

test_that("regiones: 19 fichas urbanas repartidas por distrito y 6 periurbanas sobre los centros poblados", {
  v <- .hdc_envio(.hdc_regiones())
  fc <- Filter(function(f) identical(f$sede, "cusco"), v$fichas)
  urb <- Filter(function(f) identical(f$estrato$lugar_nacimiento, "urbano"), fc)
  per <- Filter(function(f) identical(f$estrato$lugar_nacimiento, "periurbano"), fc)
  expect_length(urb, 19L)
  expect_length(per, 6L)
  expect_identical(as.vector(table(factor(vapply(urb, function(f) f$zona_o_area, ""), c("080101", "080104", "080108")))), c(7L, 6L, 6L))
  expect_true(all(vapply(per, function(f) identical(f$zona_o_area, "periurbano"), TRUE)))
  expect_identical(unlist(per[[1]]$area_asignada), sprintf("cp%02d", 1:6))
  expect_identical(per[[1]]$tope_por_punto, 10L)
  expect_null(urb[[1]]$tope_por_punto)
  # Cada ficha es toda urbana o toda periurbana, con 2 por celda sexo × condición.
  expect_true(all(vapply(fc, function(f) identical(.hdc_ns(f$metas), rep(2L, 4L)), TRUE)))
  expect_identical(names(fc[[1]]$metas[[1]]$celda), c("sexo", "condicion"))
  expect_length(Filter(function(f) identical(f$zona_o_area, "150128"), v$fichas), 25L)
  expect_length(hojas_ruta_cuotas_fichas_diferencias(v$fichas, v$unidades), 0L)
  expect_identical(vapply(v$fichas, function(f) f$ump, 0L), seq_along(v$fichas))
  expect_length(Filter(function(a) identical(a$code, "W_AREA_TOPE_INSUFICIENTE"), v$avisos), 0L)
})

test_that("las fichas por distrito declaradas deben sumar las que pide la cuota de la sede", {
  expect_identical(.hdc_code(.hdc_envio(.hdc_regiones(fichas_por_zona = list(`080101` = 7L, `080104` = 6L, `080108` = 5L)))),
                   "E_HOJAS_RUTA_DIMENSION_INVALIDA")
  # Sin el dato, se reparten por el N de cada distrito.
  v <- .hdc_envio(.hdc_regiones(fichas_por_zona = list()))
  urb <- Filter(function(f) identical(f$estrato$lugar_nacimiento, "urbano"), v$fichas)
  expect_length(urb, 19L)
  expect_length(hojas_ruta_cuotas_fichas_diferencias(v$fichas, v$unidades), 0L)
})

test_that("N = 201 suma 201; las fichas siguen cuadrando y avisan que las metas no son parejas", {
  v <- .hdc_envio(.hdc_lima(n = c(201L, 200L, 200L)))
  z <- Filter(function(z) identical(z$ubigeo, "150128"), v$zonas)[[1]]
  expect_identical(z$n, 201L)
  expect_identical(sum(.hdc_ns(z$cuotas)), 201L)
  expect_identical(sort(.hdc_ns(z$cuotas)), c(50L, 50L, 50L, 51L))
  expect_length(hojas_ruta_cuotas_fichas_diferencias(v$fichas, v$unidades), 0L)
  expect_true(any(vapply(v$avisos, function(a) identical(a$code, "W_FICHAS_METAS_DESIGUALES"), TRUE)))
})

test_that("más celdas que encuestas avisa W_CUOTA_CELDAS_EXCEDEN_N y aun así suma el N", {
  dims <- hojas_ruta_dimensiones_cuota_normalizar(list(dimensiones = list(
    list(clave = "sexo", tipo = "sexo", reparto = "igual"), .hdc_condicion())))
  r <- hojas_ruta_dimensiones_repartir_unidad(list(id = "z1", nombre = "Zona 1", n = 3L, zonas = list("z1"), ciudad = NA_character_), dims)
  expect_identical(sum(.hdc_ns(r$cuotas)), 3L)
  expect_identical(r$avisos[[1]]$code, "W_CUOTA_CELDAS_EXCEDEN_N")
})

test_that("validación al guardar: cada error tiene su código 422", {
  base <- .hdc_lima()
  mod <- function(f) { x <- base; x$dimensiones_cuota <- f(x$dimensiones_cuota); x }
  expect_true(isTRUE(.hdc_validar(base)))
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$clave <- ""; d }))), "E_HOJAS_RUTA_DIMENSION_INVALIDA")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$clave <- "sexo"; d }))), "E_HOJAS_RUTA_DIMENSION_INVALIDA")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$tipo <- "otra"; d }))), "E_HOJAS_RUTA_DIMENSION_INVALIDA")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$niveles <- d$dimensiones[[2]]$niveles[1]; d }))), "E_HOJAS_RUTA_DIMENSION_INVALIDA")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$niveles[[2]]$codigo <- "Cursa"; d }))), "E_HOJAS_RUTA_DIMENSION_INVALIDA")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$reparto <- "censo"; d }))), "E_HOJAS_RUTA_DIMENSION_CENSO")
  prop <- function(p) mod(function(d) { d$dimensiones[[2]]$reparto <- "proporciones"; d$dimensiones[[2]]$proporciones <- p; d })
  expect_true(isTRUE(.hdc_validar(prop(list(cursa = 0.3, no_cursa = 0.7)))))
  expect_identical(.hdc_code(.hdc_validar(prop(list(cursa = 0.3, no_cursa = 0.6)))), "E_HOJAS_RUTA_DIMENSION_PROPORCIONES")
  expect_identical(.hdc_code(.hdc_validar(prop(list(cursa = -0.2, no_cursa = 1.2)))), "E_HOJAS_RUTA_DIMENSION_PROPORCIONES")
  expect_identical(.hdc_code(.hdc_validar(prop(list(cursa = 1)))), "E_HOJAS_RUTA_DIMENSION_PROPORCIONES")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$aplica_en <- list(zonas = list("080101")); d }))),
                   "E_HOJAS_RUTA_DIMENSION_AMBITO")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$dimensiones[[2]]$aplica_en <- list(ciudades = list("0801")); d }))),
                   "E_HOJAS_RUTA_DIMENSION_AMBITO")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$sedes <- list(list(id = "s", cuota_en = "sede", zonas = list("150128", "080101"))); d }))),
                   "E_HOJAS_RUTA_DIMENSION_AMBITO")
  expect_identical(.hdc_code(.hdc_validar(mod(function(d) { d$fichas$encuestas <- 10L; d }))), "E_HOJAS_RUTA_DIMENSION_INVALIDA")
})

test_that("HTTP: POST /cuotas/dimensiones guarda y valida (422); GET /cuotas/zonas da la vista previa con la huella", {
  sid <- .hre_session(field = NULL)
  on.exit(session_delete(sid), add = TRUE)
  cfg <- .hdc_lima()
  dims <- cfg$dimensiones_cuota
  cfg$dimensiones_cuota <- NULL
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(cfg)
  .session_env[[sid]] <- s
  pr <- mount_hojas_ruta_dimensiones(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  mal <- dims
  mal$dimensiones[[2]]$reparto <- "censo"
  r <- .hre_call(pr, sid, "POST", "/api/hojas-ruta/cuotas/dimensiones", .hre_json(list(dimensiones_cuota = mal)))
  expect_identical(r$status, 422L)
  expect_identical(r$body$error$code, "E_HOJAS_RUTA_DIMENSION_CENSO")
  expect_null(session_get(sid)$hojas_ruta_runs$field$config$dimensiones_cuota)
  ok <- .hre_call(pr, sid, "POST", "/api/hojas-ruta/cuotas/dimensiones", .hre_json(list(dimensiones_cuota = dims)))
  expect_identical(ok$status, 200L)
  expect_identical(ok$body$dimensiones_cuota$schema, "cuotas_dimensiones_v1")
  expect_true(isTRUE(session_get(sid)$project_dirty))
  guardada <- session_get(sid)$hojas_ruta_runs$field$config$dimensiones_cuota
  expect_identical(guardada, hojas_ruta_dimensiones_cuota_normalizar(dims))
  g <- .hre_call(pr, sid, "GET", "/api/hojas-ruta/cuotas/zonas", query = "fase=field")
  expect_identical(g$status, 200L)
  expect_true(g$body$declarado)
  expect_length(g$body$unidades, 3L)
  expect_identical(vapply(g$body$unidades[[1]]$cuotas, function(q) as.integer(q$n), 0L), rep(50L, 4L))
  expect_length(g$body$fichas, 75L)
  # La huella de la vista previa es la que tendría el envío.
  hojas_ruta_enviar_cuotas(sid)
  expect_identical(g$body$sample_fingerprint, session_get(sid)$hojas_ruta_runs$field[["envio"]]$sample_fingerprint)
  # Quitar la declaración vuelve a sexo × rango de edad.
  q <- .hre_call(pr, sid, "POST", "/api/hojas-ruta/cuotas/dimensiones", '{"dimensiones_cuota": null}')
  expect_identical(q$status, 200L)
  expect_null(session_get(sid)$hojas_ruta_runs$field$config$dimensiones_cuota)
})

test_that("la declaración sobrevive la lista blanca, el JSON del cliente, state.rds y la normalización de la corrida", {
  cfg <- hojas_ruta_integrada_normalize_config(.hdc_regiones())
  expect_false(is.null(cfg$dimensiones_cuota))
  expect_identical(cfg$dimensiones_cuota$schema, "cuotas_dimensiones_v1")
  json <- jsonlite::fromJSON(jsonlite::toJSON(cfg, auto_unbox = TRUE, null = "null", na = "null", digits = NA), simplifyVector = FALSE)
  expect_identical(hojas_ruta_integrada_normalize_config(json)$dimensiones_cuota, cfg$dimensiones_cuota)
  f <- tempfile(fileext = ".rds"); on.exit(unlink(f), add = TRUE)
  saveRDS(cfg, f)
  expect_identical(hojas_ruta_integrada_normalize_config(readRDS(f))$dimensiones_cuota, cfg$dimensiones_cuota)
  run <- .hojas_ruta_run_normalize(list(config = json), "field")
  expect_identical(run$config$dimensiones_cuota, cfg$dimensiones_cuota)
  expect_identical(hojas_ruta_config_para_reparto(json)$dimensiones_cuota, cfg$dimensiones_cuota)
  # Sin declaración la configuración no gana la clave.
  expect_false("dimensiones_cuota" %in% names(hojas_ruta_integrada_normalize_config(list())))
})

test_that("el filtro de edad acota la población censal con que se pesan las zonas", {
  base <- list(territorios = list("150128", "150133", "150110"), sample_size_mode = "external_total", n_objetivo = 600L,
               dimensiones_cuota = list(dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), .hdc_condicion())))
  con_filtro <- function(mn, mx) { x <- base; x$dimensiones_cuota$filtro_edad <- list(min = mn, max = mx); x }
  n_de <- function(config) {
    v <- .hdc_envio(config)
    stats::setNames(vapply(v$zonas, function(z) z$n, 0L), vapply(v$zonas, function(z) z$ubigeo, ""))
  }
  jovenes <- n_de(con_filtro(18L, 25L))
  mayores <- n_de(con_filtro(60L, 99L))
  expect_identical(sum(jovenes), 600L)
  expect_false(identical(jovenes, mayores))
  # El N de cada zona es el que muestra la vista previa del tamaño, calculada sobre la población de 18 a 25 de la
  # base censal y con el piso por distrito (decisión de Gonzalo del 2026-12-09: vista previa y cuotas usan la
  # misma población y el mismo piso).
  cfg <- hojas_ruta_config_para_reparto(con_filtro(18L, 25L))
  b <- hojas_ruta_dimensiones_base_censal(cfg, cfg$dimensiones_cuota)
  expect_true(all(b$cells$rango_id == "filtro_edad"))
  tam <- hojas_ruta_sample_size_preview(hojas_ruta_integrada_normalize_config(con_filtro(18L, 25L)))
  filas <- if (is.data.frame(tam$district_rows)) tam$district_rows else do.call(rbind, lapply(tam$district_rows, as.data.frame))
  pob <- tapply(b$cells$poblacion, as.character(b$cells$ubigeo), sum)
  expect_equal(as.numeric(filas$poblacion), as.numeric(round(pob[filas$ubigeo])))
  expect_identical(unname(jovenes), as.integer(filas$n_used[match(names(jovenes), filas$ubigeo)]))
})
