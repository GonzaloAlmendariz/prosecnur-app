e <- leer_ejemplo()
casos <- function(regla, estudio = e) tabla_casos(revisar_reglas(estudio, list(r = regla)), "r")$caso

test_that("las reglas del formulario encuentran los errores puestos", {
  t <- tabla_hallazgos(revisar_reglas(e))
  expect_true(all(c("edad_restriccion", "sexo_lista") %in% t$regla))
  expect_equal(tabla_casos(revisar_reglas(e), "edad_restriccion")$caso, 12)
  expect_equal(tabla_casos(revisar_reglas(e), "sexo_lista")$caso, 88)
})

test_that("cada regla marca los casos que cumplen su condición", {
  n <- lengths(strsplit(crudo$servicios, " "))
  expect_equal(casos(regla_rango("horas", maximo = 60)), 45)
  expect_equal(casos(regla_obligatoria("comentario", cuando = distrito == 4)), which(is.na(crudo$comentario) & crudo$distrito == 4))
  expect_equal(casos(regla_condicion(edad < 20 & frecuencia == 3)), which(crudo$edad < 20 & crudo$frecuencia == 3))
  expect_equal(casos(regla_coherencia(frecuencia == 1, horas >= 5)), which(crudo$frecuencia == 1 & crudo$horas < 5))
  expect_equal(casos(regla_cantidad("servicios", maximo = 3)), which(n > 3))
  expect_equal(casos(regla_excluyente("servicios", "Otro")), which(grepl(5, crudo$servicios) & n > 1))
  expect_equal(casos(regla_juntas("servicios", c("2" = "1"))), which(grepl(2, crudo$servicios) & !grepl(1, crudo$servicios)))
  expect_equal(casos(regla_esperada("servicios", 1, cuando = frecuencia == 1)), which(!grepl(1, crudo$servicios) & crudo$frecuencia == 1))
  expect_equal(casos(regla_lista("distrito", c("Norte", "Centro", "Sur"))), which(crudo$distrito == 4))
  trato <- crudo[paste0("trato_", 1:4)]
  expect_equal(casos(regla_bateria(names(trato))), which(apply(trato, 1, function(x) length(unique(x)) == 1)))
  extremo <- (crudo$trato_1 >= 4 & crudo$trato_4 >= 4) | (crudo$trato_1 <= 2 & crudo$trato_4 <= 2)
  expect_true(all(casos(regla_opuestas(c("trato_1", "trato_4"))) %in% which(extremo)))
})

test_that("las reglas de formato, fechas, repetidos y lugar", {
  extra <- data.frame(id = crudo$id, celular = "987654321", inicio = "2026-03-02 10:00:00", fin = "2026-03-02 10:20:00", correo = paste0(crudo$id, "@ejemplo.org"),
                      folio_papel = seq_len(200), dep = "Lima", prov = "Lima", dist = "Miraflores")
  extra$celular[3] <- "12345"; extra$fin[4] <- "2026-03-02 10:01:00"; extra$fin[5] <- "2026-03-02 09:00:00"; extra$correo[6] <- "sin arroba"
  extra$folio_papel[8] <- 7; extra$dist[9] <- "Cayma"
  x <- unir_columnas(e, extra, llave = "id")
  expect_equal(casos(regla_formato("celular", digitos = 9, inicio = "9"), x), 3)
  expect_equal(casos(regla_formato("correo", "correo"), x), 6)
  expect_equal(casos(regla_fechas(c("inicio", "fin"), minimo = 5, unidad = "minutos"), x), 4:5)
  expect_equal(casos(regla_unica("folio_papel"), x), 7:8)
  expect_equal(casos(regla_lugar(departamento = "dep", provincia = "prov", distrito = "dist"), x), 9)
})

test_that("las decisiones cambian solo sus casos y quedan registradas", {
  r <- revisar_reglas(e)
  d <- corregir_valores(r, "edad", 21, regla = "edad_restriccion", motivo = "Ficha")
  expect_equal(d$datos$edad[12], 21)
  expect_equal(d$datos$edad[-12], crudo$edad[-12])
  expect_equal(r$datos$edad[12], 210)
  expect_equal(tabla_decisiones(d)$motivo, "Ficha")
  expect_error(corregir_valores(r, "edad", 21, casos = 12), "motivo")
  f <- filtrar_casos(e, edad >= 18, motivo = "Adultos")
  expect_equal(nrow(f$datos), sum(crudo$edad >= 18))
  # El número de caso sigue siendo el de la fila recibida.
  expect_equal(casos(regla_rango("horas", maximo = 60), f), 45)
})

test_that("una corrección avisa de las variables que ya salieron de ella", {
  r <- codificar_rangos(e, "edad", list("Joven" = c(16, 29), "Adulto" = c(30, Inf)))
  expect_warning(corregir_valores(r, "edad", 21, casos = 12, motivo = "Ficha"), "edad_recod se creó antes")
  expect_no_warning(corregir_valores(r, "horas", 9, casos = 12, motivo = "Ficha"))
})
