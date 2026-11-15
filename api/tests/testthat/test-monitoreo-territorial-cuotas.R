# Territorial por cuotas (ADR 0125, anexo A1): el avance es por zona y celda,
# sobre la foto de envío de Hojas de ruta con kind = "cuotas".

envio_cuotas <- function() {
  list(kind = "cuotas", sample_fingerprint = "sha256:x", n_zonas = 2L, n_entrevistas = 6L, zonas = list(
    list(id_zona = "150101", ubigeo = "150101", nombre = "Lima", n = 4L, cuotas = list(
      list(sexo = "Hombre", rango_id = "r1", rango_edad = "18 a 29", n = 2L),
      list(sexo = "Mujer", rango_id = "r2", rango_edad = "60 o más", n = 2L)
    )),
    list(id_zona = "150132", ubigeo = "150132", nombre = "SJL", n = 2L, cuotas = list(
      list(sexo = "Mujer", rango_id = "r1", rango_edad = "18 a 29", n = 2L)
    ))
  ))
}

audit_cuotas <- function() {
  data.frame(
    ubigeo = c("150101", "150101", "150101", "150101", "150132", "150140", "150101"),
    sex    = c("hombre", "hombre", "mujer",  "mujer",  "Mujer",  "mujer",  "hombre"),
    age    = c(20,       25,       70,       45,       19,       30,       NA),
    advance_valid = c(TRUE, TRUE, TRUE, TRUE, FALSE, TRUE, TRUE),
    observation_status = c("sin_observacion", "en_observacion", "sin_observacion", "sin_observacion",
                           "no_valida", "sin_observacion", "sin_observacion"),
    stringsAsFactors = FALSE
  )
}

test_that("cuenta efectivas por zona y por celda, las en observación incluidas", {
  out <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit_cuotas())
  expect_identical(out$kind, "cuotas")
  lima <- out$zonas[[1]]
  expect_identical(lima$efectivas, 5L)
  expect_identical(lima$celdas[[1]]$efectivas, 2L)      # hombres 18 a 29
  expect_identical(lima$celdas[[1]]$en_observacion, 1L)
  expect_identical(lima$celdas[[1]]$falta, 0L)
  expect_identical(lima$celdas[[2]]$efectivas, 1L)      # mujer de 70 en «60 o más»
  expect_identical(lima$celdas[[2]]$falta, 1L)
  expect_identical(lima$celdas_completas, 1L)
  # La de SJL no es efectiva: no cuenta.
  expect_identical(out$zonas[[2]]$celdas[[1]]$efectivas, 0L)
  expect_identical(out$total$meta, 6L)
  expect_identical(out$total$celdas, 3L)
})

test_that("lo que no cae en una zona o en una celda se declara aparte", {
  out <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit_cuotas())
  expect_identical(out$sin_zona, 1L)   # 150140 no está en el envío
  # En Lima: la mujer de 45 (fuera de rangos) y el hombre sin edad.
  expect_identical(out$sin_celda, 2L)
})

test_that("un envío por UMP no es de cuotas", {
  expect_null(monitoreo_territorial_avance_cuotas(list(kind = "ump"), audit_cuotas()))
  expect_null(monitoreo_territorial_avance_cuotas(NULL, audit_cuotas()))
  vacio <- monitoreo_territorial_avance_cuotas(envio_cuotas(), data.frame())
  expect_identical(vacio$total$efectivas, 0L)
})

test_that("una zona con dos personas reparte su cuota y cada una lleva sus efectivas", {
  audit <- audit_cuotas()
  audit$pulso_code_normalized <- c("P101", "P102", "P101", "P101", "P103", "P101", "P102")
  asignacion <- list(
    list(id_zona = "150101", id_manzana = "150101", codigo = "P101", parte = 3L, role = "zona"),
    list(id_zona = "150101", id_manzana = "150101", codigo = "P102", parte = 1L, role = "zona"),
    list(id_zona = "150132", id_manzana = "150132", codigo = "P103", parte = 2L, role = "zona")
  )
  out <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit, asignacion)
  lima <- out$zonas[[1]]
  expect_length(lima$personas, 2L)
  expect_identical(lima$personas[[1]]$efectivas, 3L)   # P101: casos 1, 3 y 4
  expect_identical(lima$personas[[1]]$falta, 0L)
  expect_identical(lima$personas[[2]]$efectivas, 2L)   # P102: casos 2 y 7
  # El caso de P103 en SJL no es efectivo.
  expect_identical(out$zonas[[2]]$personas[[1]]$efectivas, 0L)
  expect_identical(out$zonas[[2]]$personas[[1]]$falta, 2L)
  # Sin asignación, las zonas no inventan personas.
  expect_length(monitoreo_territorial_avance_cuotas(envio_cuotas(), audit)$zonas[[1]]$personas, 0L)
})

test_that("el sexo con código de Kobo (1, 2) casa con las celdas Hombre y Mujer", {
  audit <- data.frame(ubigeo = "150101", sex = c("1", "2", "3"), age = c(20, 70, 25),
                      advance_valid = TRUE, observation_status = "sin_observacion", stringsAsFactors = FALSE)
  out <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit)
  lima <- out$zonas[[1]]
  expect_identical(lima$celdas[[1]]$efectivas, 1L)   # hombre 18 a 29
  expect_identical(lima$celdas[[2]]$efectivas, 1L)   # mujer 60 o más
  expect_identical(out$sin_celda, 1L)                # el código 3 no es una celda
})

test_that("cada zona trae su equipo, su ritmo diario y la mediana de duración", {
  audit <- audit_cuotas()
  audit$pulso_code_normalized <- c("P101", "P102", "P101", "P101", "P103", "P101", "12345678")
  audit$pulso_code_recognized <- c(TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, FALSE)
  audit$submission_date_iso <- c("2026-06-13", "2026-06-13", "2026-06-14", "2026-06-15", "2026-06-13", "2026-06-13", "2026-06-15")
  audit$duration_seconds <- c(600, 900, 1200, 300, 600, 600, NA)
  lima <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit)$zonas[[1]]
  eq <- lima$equipo
  expect_identical(vapply(eq$personas, function(p) p$codigo, ""), c("P101", "P102"))
  expect_identical(eq$personas[[1]]$efectivas, 3L)
  expect_identical(eq$personas[[1]]$dias, 3L)
  expect_identical(eq$personas[[2]]$en_observacion, 1L)
  # El código que no casa con la lista no se nombra: se cuenta.
  expect_identical(eq$sin_codigo, 1L)
  expect_false(any(grepl("12345678", unlist(eq))))
  expect_identical(vapply(lima$diario$dias, function(d) d$fecha, ""), c("2026-06-13", "2026-06-14", "2026-06-15"))
  expect_identical(vapply(lima$diario$dias, function(d) d$efectivas, 1L), c(2L, 1L, 2L))
  expect_identical(lima$diario$sin_fecha, 0L)
  expect_identical(lima$duracion_mediana_min, 12.5)   # 300, 600, 900 y 1200 s; la sin duración no entra
})

test_that("el equipo, el ritmo y la duración no pierden ni inventan casos", {
  audit <- audit_cuotas()
  audit$pulso_code_normalized <- c("P101", "P102", "P101", "P101", "P103", "P101", "P102")
  audit$submission_date_iso <- c("2026-06-13", "", "2026-06-14", "2026-06-15", "2026-06-13", "2026-06-13", "2026-06-15")
  audit$duration_seconds <- c(0, -5, 600, 1200, 600, 600, NA)
  lima <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit)$zonas[[1]]
  # Sin la marca de código reconocido no se nombra a nadie.
  expect_length(lima$equipo$personas, 0L)
  expect_identical(lima$equipo$sin_codigo, lima$efectivas)
  # La fecha vacía va aparte y la suma cuadra con las efectivas.
  expect_identical(lima$diario$sin_fecha, 1L)
  expect_identical(sum(vapply(lima$diario$dias, function(d) d$efectivas, 1L)) + lima$diario$sin_fecha, lima$efectivas)
  # Duraciones de 0 o negativas no entran en la mediana.
  expect_identical(lima$duracion_mediana_min, 15)
})

test_that("dos zonas con el mismo ubigeo se avisan", {
  envio <- envio_cuotas()
  envio$zonas[[2]]$ubigeo <- "150101"
  out <- monitoreo_territorial_avance_cuotas(envio, audit_cuotas())
  expect_length(out$avisos, 1L)
  expect_match(out$avisos[[1]], "150101")
  expect_length(monitoreo_territorial_avance_cuotas(envio_cuotas(), audit_cuotas())$avisos, 0L)
})

test_that("el equipo trae el nombre de la lista y no nombra a nadie si la lista va por DNI", {
  audit <- audit_cuotas()
  audit$pulso_code_normalized <- c("P101", "P102", "P101", "P101", "P103", "P101", "P102")
  audit$pulso_code_recognized <- TRUE
  audit$enumerator_assigned <- c("Ana Prueba", "Beto Ficticio", "Ana Prueba", "", "", "Ana Prueba", "Beto Ficticio")
  lima <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit)$zonas[[1]]
  expect_identical(vapply(lima$equipo$personas, function(p) p$nombre, ""), c("Ana Prueba", "Beto Ficticio"))
  dni <- monitoreo_territorial_avance_cuotas(envio_cuotas(), audit, sin_nombres = TRUE)$zonas[[1]]
  expect_length(dni$equipo$personas, 0L)
  expect_identical(dni$equipo$sin_codigo, dni$efectivas)
})

# ADR 0126: una zona de 4 celdas (sexo × dos rangos), 5 cada una; 3 efectivas:
# hombre de 20, mujer de 22 y mujer de 35.
.mtcu_envio <- function() {
  list(kind = "cuotas", sample_fingerprint = "sha256:x", n_zonas = 1L, n_entrevistas = 20L, zonas = list(
    list(id_zona = "150101", ubigeo = "150101", nombre = "Lima", n = 20L, cuotas = list(
      list(sexo = "Hombre", rango_id = "r1", rango_edad = "18 a 29", n = 5L),
      list(sexo = "Hombre", rango_id = "r2", rango_edad = "30 a 44", n = 5L),
      list(sexo = "Mujer", rango_id = "r1", rango_edad = "18 a 29", n = 5L),
      list(sexo = "Mujer", rango_id = "r2", rango_edad = "30 a 44", n = 5L)
    ))
  ))
}

.mtcu_audit <- function() {
  data.frame(ubigeo = "150101", sex = c("hombre", "mujer", "mujer"), age = c(20, 22, 35),
             advance_valid = TRUE, observation_status = "sin_observacion", stringsAsFactors = FALSE)
}

test_that("sin carácter declarado, cada celda es una meta y las unidades son las celdas (ADR 0126)", {
  out <- monitoreo_territorial_avance_cuotas(.mtcu_envio(), .mtcu_audit())
  z <- out$zonas[[1]]
  expect_identical(vapply(z$celdas, function(c) c$caracter, ""), rep("meta", 4L))
  expect_identical(z$unidades, 4L)
  expect_identical(z$unidades_completas, z$celdas_completas)
  expect_length(z$marginales, 0L)
  expect_identical(out$total$unidades, out$total$celdas)
})

test_that("con el sexo referencial, se exige la marginal de edad y el sexo se describe (ADR 0126)", {
  envio <- .mtcu_envio()
  envio$zonas[[1]]$caracter <- list(sexo = "referencial")
  out <- monitoreo_territorial_avance_cuotas(envio, .mtcu_audit())
  z <- out$zonas[[1]]
  # Celdas: ya no se exigen; su cifra pasa a referencia.
  expect_true(all(vapply(z$celdas, function(c) c$caracter == "referencial" && c$falta == 0L, logical(1))))
  expect_identical(vapply(z$celdas, function(c) c$referencia, 0L), c(5L, 5L, 5L, 5L))
  # Marginales por edad: 10 cada rango; 18-29 lleva 2 efectivas (una de cada sexo), 30-44 lleva 1.
  m <- stats::setNames(z$marginales, vapply(z$marginales, function(g) g$categoria, ""))
  expect_identical(m[["18 a 29"]]$meta, 10L)
  expect_identical(m[["18 a 29"]]$efectivas, 2L)
  expect_identical(m[["18 a 29"]]$falta, 8L)
  expect_identical(m[["30 a 44"]]$efectivas, 1L)
  expect_identical(z$unidades, 2L)
  # Composición por sexo frente al reparto de Hojas (mitad y mitad).
  comp <- stats::setNames(z$composicion, vapply(z$composicion, function(g) g$categoria, ""))
  expect_equal(comp[["Mujer"]]$esperada_pct, 50)
  expect_equal(comp[["Mujer"]]$obtenida_pct, 100 * 2 / 3)
  expect_identical(comp[["Mujer"]]$estado_cuota, "referencial")
  # Lo que falta de la zona sale de las marginales, no de las celdas.
  expect_identical(sum(vapply(z$marginales, function(g) g$falta, 0L)), 17L)
})

test_that("con las dos dimensiones referenciales sólo se exige el total de la zona", {
  envio <- .mtcu_envio()
  envio$zonas[[1]]$caracter <- list(sexo = "referencial", edad = "referencial")
  z <- monitoreo_territorial_avance_cuotas(envio, .mtcu_audit())$zonas[[1]]
  expect_length(z$marginales, 1L)
  expect_identical(z$marginales[[1]]$dimension, "zona")
  expect_identical(z$marginales[[1]]$meta, 20L)
  expect_identical(z$marginales[[1]]$efectivas, 3L)
  expect_setequal(vapply(z$composicion, function(g) g$dimension, ""), c("sexo", "sexo", "edad", "edad"))
})

test_that("la marginal exigida se cuenta sobre los casos: un sexo ilegible sí suma a la meta de edad (ADR 0126)", {
  envio <- .mtcu_envio()
  envio$zonas[[1]]$caracter <- list(sexo = "referencial")
  audit <- rbind(.mtcu_audit(), data.frame(ubigeo = "150101", sex = "", age = c(25, 99), advance_valid = TRUE,
                                           observation_status = "sin_observacion", stringsAsFactors = FALSE))
  z <- monitoreo_territorial_avance_cuotas(envio, audit)$zonas[[1]]
  m <- stats::setNames(z$marginales, vapply(z$marginales, function(g) g$categoria, ""))
  # El de 25 sin sexo cuenta para 18 a 29; el de 99 no cae en ningún rango.
  expect_identical(as.integer(m[["18 a 29"]]$efectivas), 3L)
  # La composición por sexo sólo mira a quien tiene sexo legible (3).
  comp <- stats::setNames(z$composicion, vapply(z$composicion, function(g) g$categoria, ""))
  expect_equal(comp[["Mujer"]]$obtenida_pct, 100 * 2 / 3)
  # Con las dos referenciales, el total exigido es el de la zona: el mismo número.
  envio$zonas[[1]]$caracter <- list(sexo = "referencial", edad = "referencial")
  z2 <- monitoreo_territorial_avance_cuotas(envio, audit)$zonas[[1]]
  expect_identical(as.integer(z2$marginales[[1]]$efectivas), z2$efectivas)
})

# ---- ADR 0147: dimensiones declaradas por estudio (datos sintéticos) --------------------------------------

# Lima (Rímac) con sexo × condición y la sede Cusco con sexo × condición × lugar de nacimiento, en el mismo envío.
# Fichas de 2 por celda; en Cusco, dos fichas urbanas y una periurbana sobre dos centros poblados con tope de 5.
.mtd_catalogo <- function(rango_edad = NULL) {
  dims <- list(
    list(clave = "sexo", etiqueta = "Sexo", tipo = "sexo", reparto = "igual"),
    list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
         niveles = list(list(codigo = "cursa", etiqueta = "Cursa estudios superiores"),
                        list(codigo = "no_cursa", etiqueta = "No cursa estudios superiores"))),
    list(clave = "lugar", etiqueta = "Lugar de nacimiento", tipo = "categorica", reparto = "igual",
         niveles = list(list(codigo = "urbano", etiqueta = "Urbano"), list(codigo = "periurbano", etiqueta = "Periurbano")),
         aplica_en = list(ciudades = list("0801")))
  )
  if (!is.null(rango_edad)) dims <- c(dims, list(rango_edad))
  list(schema = "cuotas_dimensiones_v1", dimensiones = dims, filtro_edad = list(min = 18L, max = 25L))
}

.mtd_celdas <- function(claves, niveles, n) {
  out <- list(list())
  for (k in claves) out <- unlist(lapply(out, function(c) lapply(niveles[[k]], function(v) { c[[k]] <- v; c })), recursive = FALSE)
  lapply(out, function(c) list(celda = c, n = n))
}

.mtd_envio <- function() {
  niv <- list(sexo = c("hombre", "mujer"), condicion = c("cursa", "no_cursa"), lugar = c("urbano", "periurbano"))
  sede_cuotas <- c(lapply(.mtd_celdas(c("sexo", "condicion"), niv, 4L), function(q) { q$celda$lugar <- "urbano"; q }),
                   lapply(.mtd_celdas(c("sexo", "condicion"), niv, 2L), function(q) { q$celda$lugar <- "periurbano"; q }))
  metas <- function() lapply(.mtd_celdas(c("sexo", "condicion"), niv, 2L), function(q) list(celda = q$celda, n = 2L))
  ficha <- function(ump, sede, dst, estrato, area = list(), tope = NULL) {
    list(ump = ump, sede = sede, zona_o_area = dst, rango_encuestas = list(desde = (ump - 1L) * 8L + 1L, hasta = ump * 8L),
         metas = metas(), estrato = estrato, area_asignada = area, tope_por_punto = tope)
  }
  list(
    kind = "cuotas", sample_fingerprint = "sha256:x", n_zonas = 3L, n_entrevistas = 32L,
    dimensiones = .mtd_catalogo(),
    zonas = list(
      list(id_zona = "150128", ubigeo = "150128", nombre = "RIMAC", n = 8L, cuotas = .mtd_celdas(c("sexo", "condicion"), niv, 2L),
           dimensiones = list("sexo", "condicion")),
      list(id_zona = "080101", ubigeo = "080101", nombre = "CUSCO", n = 12L, cuotas = list(), dimensiones = list(), sede = "cusco"),
      list(id_zona = "080104", ubigeo = "080104", nombre = "SANTIAGO", n = 12L, cuotas = list(), dimensiones = list(), sede = "cusco")
    ),
    sedes = list(list(id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101", "080104"), n = 24L,
                      dimensiones = list("sexo", "condicion", "lugar"), cuotas = sede_cuotas,
                      ambitos = list(
                        list(id = "urbano", nombre = "Ciudad", tipo = "zonas", estrato = list(lugar = "urbano"), zonas = list("080101", "080104")),
                        list(id = "periurbano", nombre = "Centros poblados", tipo = "area", estrato = list(lugar = "periurbano"),
                             centros_poblados = list(list(codigo = "cp01", nombre = "Centro uno"), list(codigo = "cp02", nombre = "Centro dos")),
                             tope_por_punto = 5L)))),
    fichas = list(
      ficha(1L, NULL, "150128", stats::setNames(list(), character(0))),
      ficha(2L, "cusco", "080101", list(lugar = "urbano")),
      ficha(3L, "cusco", "080104", list(lugar = "urbano")),
      ficha(4L, "cusco", "periurbano", list(lugar = "periurbano"), area = list("cp01", "cp02"), tope = 5L)
    )
  )
}

# Casos: (ubigeo, sexo, edad, condición, lugar, ficha, centro poblado).
.mtd_casos <- function(...) {
  filas <- list(...)
  col <- function(i) vapply(filas, function(f) as.character(f[[i]]), "")
  data <- data.frame(sexo = col(2), edad = col(3), p_cond = col(4), p_lugar = col(5), n_ficha = col(6), cp = col(7),
                     stringsAsFactors = FALSE)
  audit <- data.frame(row_index = seq_along(filas), ubigeo = col(1), sex = col(2), age = suppressWarnings(as.numeric(col(3))),
                      advance_valid = TRUE, observation_status = "sin_observacion", stringsAsFactors = FALSE)
  list(audit = audit, data = data)
}

.mtd_mapeo <- function(...) utils::modifyList(list(condicion = "p_cond", lugar = "p_lugar", `_ficha` = "n_ficha", `_centro_poblado` = "cp"), list(...))
.mtd_tcfg <- function() list(sex_var = "sexo", age_var = "edad")
.mtd_correr <- function(casos, mapeo = .mtd_mapeo(), envio = .mtd_envio()) {
  ctx <- list(envio = envio, canonico = hojas_ruta_cuotas_canonicas(envio), mapeo = mapeo, fase = "field")
  monitoreo_territorial_cuotas_tablero(ctx, casos$audit, casos$data, .mtd_tcfg())
}
.mtd_celda <- function(u, ...) {
  q <- list(...)
  Filter(function(c) identical(c$celda[names(q)], q) && length(c$celda) == length(q), u$celdas)[[1]]
}

test_that("ADR 0147: una zona de Lima con 2 dimensiones y una sede con 3 en el mismo envío, cruzadas por código", {
  casos <- .mtd_casos(
    c("150128", "Hombre", 20, "cursa", "", "1", ""), c("150128", "hombre", 22, "CURSA", "", "1", ""),
    c("150128", "mujer", 19, "no cursa", "", "1", ""),
    c("080104", "mujer", 21, "cursa", "Urbano", "3", ""), c("080101", "hombre", 24, "no_cursa", "periurbano", "4", "cp01"))
  out <- .mtd_correr(casos)
  expect_identical(out$schema, "monitoreo_territorial_cuotas_v2")
  expect_identical(vapply(out$unidades, function(u) u$tipo, ""), c("zona", "sede"))
  lima <- out$unidades[[1]]
  expect_length(lima$celdas, 4L)
  hc <- .mtd_celda(lima, sexo = "hombre", condicion = "cursa")
  expect_identical(hc$rotulo, "Hombre, cursa estudios superiores")
  expect_identical(hc$efectivas, 2L)              # "CURSA" casa con el código sin mayúsculas
  expect_identical(hc$estado_cuota, "cumple")
  expect_identical(.mtd_celda(lima, sexo = "mujer", condicion = "no_cursa")$efectivas, 1L)  # "no cursa" sin espacios
  cusco <- out$unidades[[2]]
  expect_length(cusco$celdas, 8L)
  expect_identical(cusco$efectivas, 2L)          # las dos zonas de la sede cuentan en la sede
  expect_identical(.mtd_celda(cusco, sexo = "mujer", condicion = "cursa", lugar = "urbano")$efectivas, 1L)
  expect_identical(out$total$meta, 32L)
  expect_identical(out$sin_celda, 0L)
  # Faltan por perfil y el perfil más atrasado por sede y ámbito.
  expect_identical(cusco$perfil_mas_atrasado$falta, 4L)
  urbano <- Filter(function(a) identical(a$id, "urbano"), cusco$ambitos)[[1]]
  expect_identical(urbano$meta, 16L)
  expect_identical(urbano$falta, 15L)
})

test_that("ADR 0147 §10: una persona de 30 en un estudio de 18 a 25 no cuenta en ninguna celda ni en la zona", {
  casos <- .mtd_casos(c("150128", "hombre", 20, "cursa", "", "1", ""), c("150128", "hombre", 30, "cursa", "", "1", ""))
  out <- .mtd_correr(casos)
  lima <- out$unidades[[1]]
  expect_identical(lima$efectivas, 1L)
  expect_identical(.mtd_celda(lima, sexo = "hombre", condicion = "cursa")$efectivas, 1L)
  expect_identical(out$fuera_del_filtro$n, 1L)
  expect_match(out$fuera_del_filtro$message, "fuera del filtro de edad")
  expect_identical(out$sin_celda, 0L)
  expect_identical(out$fichas$items[[1]]$efectivas, 1L)
})

test_that("ADR 0147 §9: un valor no declarado va a sin_celda con su cuenta y su valor en el aviso", {
  casos <- .mtd_casos(c("150128", "hombre", 20, "a veces", "", "1", ""), c("150128", "mujer", 20, "cursa", "", "1", ""))
  out <- .mtd_correr(casos)
  expect_identical(out$sin_celda, 1L)
  expect_identical(out$sin_celda_por_dimension$condicion, 1L)
  d <- out$unidades[[1]]$sin_celda_por_dimension$condicion
  expect_identical(d$valores[[1]], list(valor = "a veces", n = 1L))
  aviso <- Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_VALOR_NO_DECLARADO"), out$avisos)
  expect_length(aviso, 1L)
  expect_match(aviso[[1]]$message, "\"a veces\": 1")
  expect_identical(aviso[[1]]$n, 1L)
  # El caso sigue en las efectivas de su zona: sólo le falta la celda.
  expect_identical(out$unidades[[1]]$efectivas, 2L)
})

test_that("ADR 0147 §9: una base con etiquetas en lugar de códigos avisa que se exporte con los valores", {
  casos <- .mtd_casos(c("150128", "hombre", 20, "Cursa estudios superiores", "", "1", ""))
  out <- .mtd_correr(casos)
  aviso <- Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_BASE_CON_ETIQUETAS"), out$avisos)
  expect_length(aviso, 1L)
  expect_match(aviso[[1]]$message, "exporta la base con los valores")
  # No adivina: el caso queda sin celda y no se repite como valor no declarado.
  expect_identical(.mtd_celda(out$unidades[[1]], sexo = "hombre", condicion = "cursa")$efectivas, 0L)
  expect_identical(out$sin_celda, 1L)
  expect_length(Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_VALOR_NO_DECLARADO"), out$avisos), 0L)
})

test_that("ADR 0147 §9: una dimensión sin columna da NA y sin_variable, no 0 con falta; las demás marginales se cuentan", {
  casos <- .mtd_casos(c("080101", "mujer", 20, "cursa", "urbano", "2", ""), c("080101", "hombre", 22, "cursa", "urbano", "2", ""))
  out <- .mtd_correr(casos, mapeo = .mtd_mapeo(lugar = NULL))
  cusco <- out$unidades[[2]]
  expect_true(all(vapply(cusco$celdas, function(c) is.na(c$efectivas) && identical(c$estado_cuota, "sin_variable") && is.na(c$falta), TRUE)))
  m <- Filter(function(x) identical(x$dimension, "condicion") && identical(x$codigo, "cursa"), cusco$marginales)[[1]]
  expect_identical(m$efectivas, 2L)
  l <- Filter(function(x) identical(x$dimension, "lugar"), cusco$marginales)
  expect_true(all(vapply(l, function(x) is.na(x$efectivas) && identical(x$estado_cuota, "sin_variable"), TRUE)))
  expect_length(Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_DIMENSION_SIN_VARIABLE"), out$avisos), 1L)
  # Lima no tiene esa dimensión: sigue con cifras.
  expect_false(anyNA(vapply(out$unidades[[1]]$celdas, function(c) c$efectivas, 0L)))
  # Una columna atada que la base no trae, igual.
  ausente <- .mtd_correr(casos, mapeo = .mtd_mapeo(lugar = "no_existe"))
  expect_true(is.na(ausente$unidades[[2]]$celdas[[1]]$efectivas))
})

test_that("ADR 0147 §9: un rango sin dígitos en el rótulo se cuenta por su edad mínima y máxima", {
  # Envío heredado: el rótulo "Jóvenes" no tiene números; la config del envío trae min y max.
  heredado <- list(kind = "cuotas", sample_fingerprint = "sha256:x",
                   config = list(age_ranges = list(list(id = "jov", label = "Jóvenes", min = 18L, max = 29L),
                                                   list(id = "adu", label = "Adultos", min = 30L, max = NA_integer_))),
                   zonas = list(list(id_zona = "150101", ubigeo = "150101", nombre = "Lima", n = 4L, cuotas = list(
                     list(sexo = "Hombre", rango_id = "jov", rango_edad = "Jóvenes", n = 2L),
                     list(sexo = "Hombre", rango_id = "adu", rango_edad = "Adultos", n = 2L)))))
  audit <- data.frame(ubigeo = "150101", sex = "hombre", age = c(20, 45), advance_valid = TRUE,
                      observation_status = "sin_observacion", stringsAsFactors = FALSE)
  ctx <- list(envio = heredado, canonico = hojas_ruta_cuotas_canonicas(heredado), mapeo = list())
  out <- monitoreo_territorial_cuotas_tablero(ctx, audit, data.frame(), list())
  expect_identical(vapply(out$zonas[[1]]$celdas, function(c) c$efectivas, 0L), c(1L, 1L))
  expect_identical(out$sin_celda, 0L)
  # Declarado: la dimensión de edad con niveles sin dígitos.
  envio <- .mtd_envio()
  envio$dimensiones <- .mtd_catalogo(list(clave = "edad", etiqueta = "Edad", tipo = "rango_edad", reparto = "igual",
                                          niveles = list(list(codigo = "jov", etiqueta = "Jóvenes", min = 18L, max = 21L),
                                                         list(codigo = "may", etiqueta = "Mayores", min = 22L, max = 25L))))
  envio$zonas[[1]]$dimensiones <- list("sexo", "edad")
  envio$zonas[[1]]$cuotas <- .mtd_celdas(c("sexo", "edad"), list(sexo = c("hombre", "mujer"), edad = c("jov", "may")), 2L)
  out2 <- .mtd_correr(.mtd_casos(c("150128", "hombre", 20, "", "", "1", ""), c("150128", "hombre", 24, "", "", "1", "")), envio = envio)
  lima <- out2$unidades[[1]]
  expect_identical(.mtd_celda(lima, sexo = "hombre", edad = "jov")$efectivas, 1L)
  expect_identical(.mtd_celda(lima, sexo = "hombre", edad = "may")$efectivas, 1L)
})

test_that("ADR 0147 §6: la ficha con excedente no lo suma y no cierra hasta completar sus 4 celdas", {
  base <- list(c("150128", "hombre", 20, "cursa", "", "1", ""), c("150128", "hombre", 20, "cursa", "", "1", ""),
               c("150128", "hombre", 20, "cursa", "", "1", ""),                          # tercera: excedente
               c("150128", "mujer", 20, "cursa", "", "1", ""), c("150128", "mujer", 21, "cursa", "", "1", ""),
               c("150128", "hombre", 22, "no_cursa", "", "1", ""), c("150128", "hombre", 23, "no_cursa", "", "1", ""),
               c("150128", "mujer", 24, "no_cursa", "", "1", ""))
  out <- .mtd_correr(do.call(.mtd_casos, base))
  f <- out$fichas$items[[1]]
  expect_identical(f$id, "F001")
  expect_identical(f$efectivas, 8L)
  expect_identical(f$avance, 7L)                 # 2 + 2 + 2 + 1: el excedente no suma
  expect_identical(f$excedente, 1L)
  expect_identical(f$falta, 1L)
  expect_false(f$completa)
  expect_identical(f$estado, "en_curso")
  cerrada <- .mtd_correr(do.call(.mtd_casos, c(base, list(c("150128", "mujer", 25, "no_cursa", "", "1", "")))))
  expect_true(cerrada$fichas$items[[1]]$completa)
  expect_identical(cerrada$fichas$completas, 1L)
  # Sin la columna de la ficha, el avance por ficha no es 0: es NA y se avisa.
  sin <- .mtd_correr(do.call(.mtd_casos, base), mapeo = .mtd_mapeo(`_ficha` = NULL))
  expect_false(sin$fichas$disponible)
  expect_true(is.na(sin$fichas$items[[1]]$metas[[1]]$efectivas))
  expect_length(Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_FICHA_SIN_VARIABLE"), sin$avisos), 1L)
})

test_that("ADR 0147 §11: el tope por centro poblado se consume por encuesta y un centro faltante avisa, no cuenta 0", {
  filas <- c(rep(list(c("080101", "hombre", 20, "cursa", "periurbano", "4", "cp01")), 6L),
             list(c("080101", "mujer", 20, "cursa", "periurbano", "4", "")))
  out <- .mtd_correr(do.call(.mtd_casos, filas))
  area <- out$topes[[1]]
  expect_identical(area$ambito, "periurbano")
  cp01 <- Filter(function(c) identical(c$codigo, "cp01"), area$centros)[[1]]
  expect_identical(cp01$efectivas, 6L)
  expect_identical(cp01$exceso, 1L)
  expect_identical(cp01$estado, "excede")
  expect_identical(area$sin_centro, 1L)
  aviso <- Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_TOPE_SIN_CENTRO"), out$avisos)
  expect_length(aviso, 1L)
  expect_match(aviso[[1]]$message, "1 encuesta de Centros poblados sin centro poblado")
  # Sin la columna del centro, el consumo no es 0.
  sin <- .mtd_correr(do.call(.mtd_casos, filas), mapeo = .mtd_mapeo(`_centro_poblado` = NULL))
  expect_true(is.na(sin$topes[[1]]$centros[[1]]$efectivas))
})

test_that("ADR 0147: con dos dimensiones el tablero declarado coincide con el heredado sexo × edad", {
  # Carácter generalizado: la unidad de meta es la celda colapsada sobre las referenciales; con 2 dimensiones
  # y el sexo referencial, se exige la marginal de la otra, como en el ADR 0126.
  envio <- .mtd_envio()
  envio$zonas[[1]]$caracter <- list(sexo = "referencial")
  casos <- .mtd_casos(c("150128", "hombre", 20, "cursa", "", "1", ""), c("150128", "mujer", 20, "cursa", "", "1", ""),
                      c("150128", "", 20, "no_cursa", "", "1", ""))
  lima <- .mtd_correr(casos, envio = envio)$unidades[[1]]
  expect_true(all(vapply(lima$celdas, function(c) identical(c$caracter, "referencial"), TRUE)))
  ex <- stats::setNames(lima$exigidas, vapply(lima$exigidas, function(e) e$celda$condicion, ""))
  expect_identical(ex$cursa$meta, 4L)
  expect_identical(ex$cursa$efectivas, 2L)
  expect_identical(ex$no_cursa$efectivas, 1L)       # el sexo ilegible sí suma a la marginal exigida
  expect_identical(lima$unidades, 2L)
  expect_identical(vapply(lima$composicion, function(c) c$dimension, ""), c("sexo", "sexo"))
})
