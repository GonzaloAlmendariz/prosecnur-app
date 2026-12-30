e <- leer_ejemplo()

test_that("las frecuencias coinciden con el conteo directo", {
  t <- tabla_frecuencias(e, c("distrito", "servicios"))
  d <- t[t$variable == "distrito", ]
  expect_equal(d$casos, as.integer(table(crudo$distrito)))
  expect_equal(d$porcentaje, as.numeric(pct(table(crudo$distrito), nrow(crudo))))
  s <- t[t$variable == "servicios", ]
  marca <- vapply(1:5, function(k) sum(grepl(k, crudo$servicios)), 1L)
  expect_equal(s$casos, marca)
  expect_equal(s$porcentaje, pct(marca, nrow(crudo)))
})

test_that("los cruces usan la base de cada grupo", {
  t <- tabla_cruces(e, "frecuencia", cruces = "distrito")
  g <- t[t$cruce == "distrito" & t$grupo == "Sur", ]
  expect_equal(g$casos, as.integer(table(factor(crudo$frecuencia[crudo$distrito == 3], 1:3))))
  expect_true(all(g$base == sum(crudo$distrito == 3)))
})

test_that("el orden de las opciones es el mismo en tablas y archivos", {
  esperado <- c("Cada semana", "Cada mes", "Primera visita")
  expect_equal(tabla_frecuencias(e, "frecuencia")$opcion, esperado)
  expect_equal(unique(tabla_cruces(e, "frecuencia", "sexo")$opcion), esperado)
  mayor <- names(sort(-table(factor(crudo$frecuencia, 1:3, esperado))))
  expect_equal(tabla_frecuencias(e, "frecuencia", orden = "mayor")$opcion, mayor)
  expect_equal(unique(tabla_cruces(e, "frecuencia", "sexo", orden = "mayor")$opcion), mayor)
  s <- tabla_frecuencias(e, "satisfaccion", orden = "mayor")$opcion
  expect_equal(s, tabla_frecuencias(e, "satisfaccion")$opcion)
})

test_that("los indicadores coinciden con su cálculo directo", {
  x <- marcar_especiales(e, 99) |> calcular_indicadores(list(
    satisfechos = indicador_porcentaje("satisfaccion", c("Satisfecho", "Muy satisfecho")),
    neto = indicador_neto("satisfaccion", c(4, 5), c(1, 2)),
    promedio = indicador_promedio("horas"),
    trato = indicador_puntaje(paste0("trato_", 1:4), invertir = "trato_4")
  ))
  t <- tabla_indicadores(x)
  v <- stats::setNames(t$valor, t$indicador)
  s <- crudo$satisfaccion[crudo$satisfaccion != 99]
  expect_equal(v[["satisfechos"]], 100 * mean(s >= 4), tolerance = 1e-3)
  expect_equal(v[["neto"]], 100 * (mean(s >= 4) - mean(s <= 2)), tolerance = 1e-3)
  expect_equal(v[["promedio"]], mean(crudo$horas, na.rm = TRUE), tolerance = 1e-3)
  p <- cbind(crudo$trato_1, crudo$trato_2, crudo$trato_3, 6 - crudo$trato_4)
  expect_equal(v[["trato"]], mean((rowMeans(p) - 1) / 4 * 100), tolerance = 1e-3)
  expect_equal(t$base[t$indicador == "satisfechos"], length(s))
})

test_that("la ponderación lleva la muestra a las metas y alcanza a tablas e indicadores", {
  metas <- c("Norte" = 30, "Centro" = 30, "Sur" = 25, "Este" = 15)
  p <- ponderar_margenes(e, list(distrito = metas))
  expect_equal(tabla_ponderacion(p)$ponderado, unname(metas))
  expect_equal(tabla_frecuencias(p, "distrito")$porcentaje, unname(metas))
  peso <- (metas / 100 / (table(crudo$distrito) / nrow(crudo)))[crudo$distrito]
  t <- tabla_indicadores(calcular_indicadores(p, list(m = indicador_porcentaje("frecuencia", 1))))
  expect_equal(t$valor, 100 * stats::weighted.mean(crudo$frecuencia == 1, peso), tolerance = 1e-3)
})

test_that("la codificación conserva los casos", {
  r <- codificar_rangos(e, "edad", list("16 a 29" = c(16, 29), "30 a más" = c(30, Inf)))
  expect_equal(tabla_frecuencias(r, "edad_recod")$casos, c(sum(crudo$edad <= 29), sum(crudo$edad >= 30)))
  o <- codificar_otro(e, "servicios", list("Actividades culturales" = c("Taller de lectura", "Talleres para niños")))
  t <- tabla_frecuencias(o, "servicios_recod")
  talleres <- grepl("^Taller", crudo$servicios_otro)
  expect_equal(t$casos[t$opcion == "Actividades culturales"], sum(grepl(4, crudo$servicios) | talleres))
  expect_equal(t$casos[t$opcion == "Otro"], sum(grepl(5, crudo$servicios) & !talleres))
})

test_that("la base exportada a SPSS lleva códigos y etiquetas", {
  f <- archivo_temporal("base.sav")
  suppressMessages(exportar_base(e, f))
  s <- haven::read_sav(f)
  expect_equal(as.numeric(s$distrito), crudo$distrito)
  expect_equal(unname(attr(s$distrito, "labels")["Norte"]), 1)
  expect_equal(attr(s$distrito, "label"), "Zona donde vive")
})

test_that("el tipo de muestra decide la prueba de las diferencias", {
  expect_warning(declarar_muestra(e, "conglomerados"), "Sin `conglomerado`")
  puntos <- tabla_cruces(declarar_muestra(e, "no_probabilistica"), "frecuencia", cruces = "sexo")
  p <- puntos$porcentaje[puntos$cruce == "sexo"]
  esperado <- abs(p[1:3] - p[4:6]) >= 10
  expect_equal(nzchar(puntos$mayor_que[puntos$cruce == "sexo"][1:3]) | nzchar(puntos$mayor_que[puntos$cruce == "sexo"][4:6]), esperado)
  x <- calcular_indicadores(e, list(m = indicador_porcentaje("frecuencia", 1)))
  expect_false(is.na(tabla_indicadores(x)$margen))
  expect_true(is.na(tabla_indicadores(declarar_muestra(x, "no_probabilistica"))$margen))
  expect_error(declarar_muestra(e, "aleatoria", conglomerado = "distrito"), "solo se usa")
})

test_that("las etiquetas nuevas llegan a tablas y cruces, también en respuesta múltiple", {
  x <- etiquetar_variables(e, c(servicios = "Servicios"))
  expect_equal(unique(tabla_frecuencias(x, "servicios")$pregunta), "Servicios")
  expect_equal(unique(tabla_cruces(x, "servicios", "sexo")$pregunta), "Servicios")
})

test_that("un cruce ponderado separa los casos de la suma de pesos", {
  x <- e
  x$datos$pesos <- ifelse(crudo$sexo == 1, 2, 0.5)
  x <- suppressWarnings(ponderar_columna(x, "pesos"))
  t <- tabla_cruces(x, "frecuencia", cruces = "distrito", orden = "mayor")
  s <- tabla_cruces(e, "frecuencia", cruces = "distrito", orden = "mayor")
  k <- function(z) paste(z$opcion, z$grupo)
  expect_equal(t$casos, s$casos[match(k(t), k(s))])
  g <- t[t$grupo == "Total", ]
  f <- tabla_frecuencias(x, "frecuencia", orden = "mayor")
  expect_equal(g[c("opcion", "casos", "ponderado", "porcentaje", "base")], f[c("opcion", "casos", "ponderado", "porcentaje", "base")])
  expect_equal(sum(g$casos), g$base[1])
  expect_false("ponderado" %in% names(s))
})
