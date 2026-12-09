# Aviso `grupos_sobre_otra_base` de un cruce (dashboard_tablero_cruce_otra_base.R; contrato E3, sección 22).
#
# Al comparar, cada grupo se dibuja con la cifra del cruce y el Total es el gráfico sin comparar (la frecuencia de
# la base analítica). Si Cruces quita casos, el Total y la suma de los grupos son de bases distintas y la app
# escribe las dos. Lo que fija este archivo, sobre acnur_acg (1,283 casos, sin ponderación):
#   1. Con una exclusión de Cruces en OTRA variable de cruce (Ate en distrito), el cruce por sexo avisa con la
#      base del total (la de la frecuencia sin comparar) y la suma de las bases de sus grupos, y lo que falta son
#      los casos de Ate, contados por otro camino.
#   2. Sin exclusiones no avisa: los grupos suman el total.
#   3. Los casos sin respuesta en la pregunta de comparación no hacen el aviso: se cuentan aparte.
#   4. Comparar por una pregunta múltiple no lo lleva (una persona está en varios grupos).
#   5. Cada parte de un cruce de varias preguntas lleva el suyo, con la base de su pregunta.
#   6. La tarjeta de diferencias no lo repite (ya trae `total_sobre_otra_base`) y sus números son los del aviso.
#   7. Viaja en el paquete publicado: sus claves están en la lista cerrada.
#   8. En modo estricto, una base menor que `suprimir` no se escribe en el aviso.
#   10. A1 (Gonzalo, 2026-12-09): en el estricto, con un grupo de 1 a `suprimir - 1` casos, el aviso no escribe la
#       suma de los grupos ni los números que la despejan; en modo aviso no cambia.

source("setup-load-all.R")

.tco_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

# Variables de cruce de Analítica: con `ate`, la exclusión de Ate en distrito quita sus casos de toda la base.
.tco_cruces <- function(sid, ate = TRUE) {
  cfg <- .analitica_config_get(sid)
  distrito <- if (ate) list(name = "M5_district", excluidas = list("ate")) else list(name = "M5_district")
  cfg$cruces$cruces_vars <- list(distrito, list(name = "E2_sex"))
  .analitica_config_set(sid, cfg)
  invisible(sid)
}

.tco_doc <- function(bloques = list(), proteccion = NULL) {
  doc <- list(cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
              paginas = list(list(id = "p1", nombre = "Uno", bloques = bloques)))
  if (!is.null(proteccion)) doc$proteccion <- proteccion
  doc
}

.tco_guardar <- function(sid, doc = .tco_doc()) {
  invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))
}

# Lo que publicaría un bloque, con la fuente y el documento de la sesión (modo del documento).
.tco_resolver <- function(sid, consulta, corte = NULL) {
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  .tablero_resolver_consulta(f, consulta, corte, ctx$documento$minimo_casos, filtros = ctx$documento$cortes)
}

.tco_aviso <- function(r) Filter(function(a) identical(a$codigo, TABLERO_AVISO_GRUPOS_OTRA_BASE), r$avisos)

# El aviso con una cuenta dada. Su número de casos sin respuesta lo decide `.tablero_sin_respuesta_en_cruce`
# (dashboard_tablero_sin_respuesta.R) y el aviso lo recibe: aquí se arma como lo hace el resolver.
.tco_aviso_de <- function(f, var, cuenta, minimo) {
  modo <- list(estricta = minimo$suprimir > 0L, minimo = minimo)
  campo <- .tablero_sin_respuesta_en_cruce("grupos", cuenta, cuenta$base_cruce, modo)
  .tablero_cruce_aviso_otra_base(f, var, list(), cuenta, modo, campo)
}

# Suma de las bases de los grupos que publica el cruce: el `denominador` de una celda de cada columna (sección 19).
.tco_base_grupos <- function(r) {
  segs <- unique(vapply(r$celdas, function(c) as.character(c$segmento_codigo), ""))
  as.integer(sum(vapply(segs, function(s) {
    as.integer(Find(function(c) identical(c$segmento_codigo, s), r$celdas)$denominador)
  }, integer(1))))
}

.q_cruce <- function(var, por) list(medida = "cruce", variables = list(var), cruce = por)
.q_frec <- function(var) list(medida = "frecuencia", variables = list(var))

# --- 1. Exclusión en otra variable de cruce ---------------------------------------------------------------

test_that("con una exclusión de Cruces en otra variable de cruce, el cruce avisa con la base del total y la de sus grupos (acnur_acg)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  .tco_guardar(sid)
  r <- .tco_resolver(sid, .q_cruce("M4_employment", "E2_sex"))
  frec <- .tco_resolver(sid, .q_frec("M4_employment"))
  a <- .tco_aviso(r)
  expect_length(a, 1L)
  a <- a[[1]]
  # El total es la base de la frecuencia sin comparar; los grupos, la suma de las bases de sus columnas.
  expect_identical(a$base_total, frec$base)
  expect_identical(a$base_total, 1283L)
  expect_identical(a$base_grupos, .tco_base_grupos(r))
  expect_identical(a$sin_respuesta, 0L)   # nadie deja sexo sin responder
  # Lo que falta son los casos de Ate que respondieron la pregunta, contados en la base analítica.
  d <- .tablero_fuente(sid)$data
  ate <- as.integer(sum(as.character(d$M5_district) == "ate" & !is.na(d$M4_employment)))
  expect_gt(ate, 0L)
  expect_identical(a$base_total - a$base_grupos - a$sin_respuesta, ate)
  # La base del cruce sigue siendo la de Cruces (sin Ate), como publica Analítica.
  expect_identical(r$base, a$base_total - ate)
  fmt <- function(x) format(x, big.mark = ",", trim = TRUE)
  expect_identical(a$mensaje, sprintf(
    "Los grupos suman %s casos y el total, %s: la base de Cruces tiene %d casos menos, porque sus exclusiones de categorías quitan casos de toda la base.",
    fmt(a$base_grupos), fmt(a$base_total), ate))
})

# --- 2. Sin exclusiones -----------------------------------------------------------------------------------

test_that("sin exclusiones de Cruces los grupos suman el total y no hay aviso (acnur_acg)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = FALSE)
  .tco_guardar(sid)
  r <- .tco_resolver(sid, .q_cruce("M4_employment", "E2_sex"))
  frec <- .tco_resolver(sid, .q_frec("M4_employment"))
  expect_identical(.tco_base_grupos(r), frec$base)
  expect_length(.tco_aviso(r), 0L)
})

# --- 3. Sin respuesta en la pregunta de comparación ---------------------------------------------------------

test_that("los casos sin respuesta en la pregunta de comparación no hacen el aviso; con exclusión se cuentan aparte (acnur_acg)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = FALSE)
  .tco_guardar(sid)
  # E6_impact solo lo responde una parte de la muestra: los demás no forman grupo.
  r <- .tco_resolver(sid, .q_cruce("M4_employment", "E6_impact"))
  frec <- .tco_resolver(sid, .q_frec("M4_employment"))
  expect_lt(.tco_base_grupos(r), frec$base)
  expect_length(.tco_aviso(r), 0L)
  # Con la exclusión de Ate sí avisa, y los casos sin respuesta van aparte, no como casos que Cruces quitó.
  .tco_cruces(sid, ate = TRUE)
  r2 <- .tco_resolver(sid, .q_cruce("M4_employment", "E6_impact"))
  a <- .tco_aviso(r2)
  expect_length(a, 1L)
  a <- a[[1]]
  d <- .tablero_fuente(sid)$data
  fuera_de_ate <- as.character(d$M5_district) != "ate"
  sin_e6 <- is.na(d$E6_impact) | !nzchar(as.character(d$E6_impact))
  expect_identical(a$sin_respuesta, as.integer(sum(fuera_de_ate & sin_e6 & !is.na(d$M4_employment))))
  expect_identical(a$base_grupos, .tco_base_grupos(r2))
  expect_identical(a$base_grupos + a$sin_respuesta, r2$base)
  expect_match(a$mensaje, sprintf("%s casos no respondieron la pregunta de los grupos", format(a$sin_respuesta, big.mark = ",")),
               fixed = TRUE)
})

# --- 4. Comparar por una múltiple ---------------------------------------------------------------------------

test_that("comparar por una pregunta múltiple no lleva el aviso: la suma de sus bases no es un número de casos", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  .tco_guardar(sid)
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  minimo <- .tablero_modo(f, .tablero_minimo_normalizar(ctx$documento$minimo_casos))$minimo
  cuenta <- .tablero_medida_cruce(f, list(), "M4_employment", "E2_sex", minimo)$cuenta
  expect_false(cuenta$multiple_segmento)
  expect_length(.tco_aviso_de(f, "M4_employment", cuenta, minimo), 1L)
  cuenta$multiple_segmento <- TRUE
  expect_length(.tco_aviso_de(f, "M4_employment", cuenta, minimo), 0L)
  # La marca la decide el instrumento: D1_information es de respuesta múltiple.
  fc <- .tablero_fuente_cruces(f, "E2_sex")
  expect_true(.tablero_cruce_segmento_multiple("D1_information", fc$ctx$survey, fc$data))
  expect_false(.tablero_cruce_segmento_multiple("E2_sex", fc$ctx$survey, fc$data))
})

# --- 5. Partes ---------------------------------------------------------------------------------------------

test_that("cada parte de un cruce de varias preguntas lleva su aviso, con la base de su pregunta (acnur_acg)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  .tco_guardar(sid)
  r <- .tco_resolver(sid, list(medida = "cruce", variables = list("M4_employment", "A1_leg"), cruce = "E2_sex"))
  expect_length(r$partes, 2L)
  for (p in r$partes) {
    a <- .tco_aviso(p$resultado)
    expect_length(a, 1L)
    expect_identical(a[[1]]$base_total, .tco_resolver(sid, .q_frec(p$clave))$base, info = p$clave)
    expect_identical(a[[1]]$base_grupos, .tco_base_grupos(p$resultado), info = p$clave)
  }
})

# --- 6. Tarjeta de diferencias -------------------------------------------------------------------------------

test_that("la tarjeta no repite el aviso del cruce y sus bases son las del aviso (acnur_acg)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  .tco_guardar(sid)
  a <- .tco_aviso(.tco_resolver(sid, .q_cruce("M4_employment", "E2_sex")))[[1]]
  t <- .tablero_diferencias(sid, .tablero_dif_entrada(list(variable = "M4_employment", codigo = "1", por = "E2_sex")))
  codigos <- vapply(t$avisos, `[[`, "", "codigo")
  expect_true("total_sobre_otra_base" %in% codigos)
  expect_false(TABLERO_AVISO_GRUPOS_OTRA_BASE %in% codigos)
  expect_identical(t$total$base, a$base_total)
  expect_identical(as.integer(sum(vapply(t$grupos, `[[`, 0L, "base"))), a$base_grupos)
})

# --- 7. Paquete publicado -------------------------------------------------------------------------------------

test_that("el aviso viaja en el paquete publicado con sus tres cifras (acnur_acg)", {
  expect_true(all(c("base_total", "base_grupos", "sin_respuesta") %in% TABLERO_PAQUETE_CLAVES))
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  bloque <- list(id = "cruce", tipo = "cruce", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 3L),
                 consulta = .q_cruce("M4_employment", "E2_sex"))
  doc <- .tco_doc(list(bloque))
  doc$cortes <- list(variables = list(), cruzar_dos = FALSE)
  .tco_guardar(sid, doc)
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  datos <- grep("^datos/p1/.*\\.json$", vapply(indice$archivos, `[[`, "", "ruta"), value = TRUE)
  expect_length(datos, 1L)
  archivo <- .tablero_paquete_leer(file.path(destino, datos))
  # `resultados` es un arreglo de `{bloque, resultado}` (dashboard_tablero_paquete.R).
  res <- Find(function(x) identical(x$bloque, "cruce"), archivo$resultados)$resultado
  expect_false(is.null(res))
  a <- Filter(function(x) identical(x$codigo, TABLERO_AVISO_GRUPOS_OTRA_BASE), res$avisos)
  expect_length(a, 1L)
  vivo <- .tco_aviso(.tco_resolver(sid, .q_cruce("M4_employment", "E2_sex")))[[1]]
  expect_identical(a[[1]][c("base_total", "base_grupos", "sin_respuesta")],
                   vivo[c("base_total", "base_grupos", "sin_respuesta")])
})

# --- 8. Modo estricto --------------------------------------------------------------------------------------------

test_that("en modo estricto una base menor que suprimir no se escribe en el aviso; en modo aviso siempre va (acnur_acg)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  .tco_guardar(sid, .tco_doc(proteccion = "estricta"))
  r <- .tco_resolver(sid, .q_cruce("M4_employment", "E2_sex"))
  expect_length(.tco_aviso(r), 1L)   # 1,283 y 1,073 casos: pasan el mínimo
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  cuenta <- .tablero_medida_cruce(f, list(), "M4_employment", "E2_sex", list(suprimir = 0L, insuficiente = 0L))$cuenta
  expect_length(.tco_aviso_de(f, "M4_employment", cuenta, list(suprimir = 0L, insuficiente = 0L)), 1L)
  expect_length(.tco_aviso_de(f, "M4_employment", cuenta, list(suprimir = 1200L, insuficiente = 1200L)), 0L)
})

# --- 9. Varias bases --------------------------------------------------------------------------------------------

test_that("varias bases: el total del aviso es el de la base del bloque, no el de la primera base (acrconta_mazo)", {
  sid <- .tco_abrir("acrconta_mazo")
  activa <- estudio_active_base(sid)
  primera <- names(.load_rp_sources(sid)$data_sources)[[1]]
  expect_identical(c(activa, primera), c("estudiantes", "docentes"))
  prep <- .tablero_fuentes_preparadas(sid)
  f <- .tablero_fuente(sid, activa, preparadas = prep)
  f1 <- .tablero_fuente(sid, primera, preparadas = prep)
  minimo <- list(suprimir = 0L, insuficiente = 0L)
  base_de <- function(fuente) .tablero_resolver_consulta(fuente, .q_frec("p1"), minimo = list(suprimir = 1L, insuficiente = 1L))$base
  expect_false(identical(base_de(f), base_de(f1)))
  # Sin exclusiones, los grupos de la base activa suman su total: si el total saliera de la primera base, avisaría.
  r <- .tablero_medida_cruce(f, list(), "p1", "p3_recod", minimo)
  expect_identical(r$cuenta$base_cruce, r$base)
  expect_length(.tco_aviso_de(f, "p1", r$cuenta, minimo), 0L)
  # Con los grupos vacíos el aviso va, y su total es el de la base del bloque.
  cuenta <- r$cuenta
  cuenta$base_grupos <- 0L
  cuenta$sin_respuesta <- 0L
  a <- .tco_aviso_de(f, "p1", cuenta, minimo)
  expect_length(a, 1L)
  expect_identical(a[[1]]$base_total, base_de(f))
})

# --- 10. A1: un grupo con menos de 5 casos ------------------------------------------------------------------

test_that("A1: en estricto, con un grupo de menos de 5 casos, el aviso no escribe la suma de los grupos ni lo que la despeja (acnur_acg, sexo)", {
  sid <- .tco_abrir()
  .tco_cruces(sid, ate = TRUE)
  .tco_guardar(sid)
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  cero <- list(suprimir = 0L, insuficiente = 0L)
  cuenta <- .tablero_medida_cruce(f, list(), "M4_employment", "E2_sex", cero)$cuenta
  expect_equal(sum(cuenta$bases_grupos), cuenta$base_grupos)
  # En acnur_acg, sexo tiene un grupo de 2 casos (538, 533 y 2): el caso real de A1. Para comparar, los mismos
  # casos sin ese grupo chico (el de 2 sumado a otro): la suma no cambia, el aviso sí.
  expect_true(any(cuenta$bases_grupos > 0 & cuenta$bases_grupos < 5))
  chica <- cuenta
  cuenta$bases_grupos <- c(cuenta$base_grupos - 600, 600)
  cinco <- list(suprimir = 5L, insuficiente = 30L)

  con <- .tco_aviso_de(f, "M4_employment", cuenta, cinco)
  expect_length(con, 1L)
  expect_identical(con[[1]]$base_grupos, as.integer(cuenta$base_grupos))
  expect_match(con[[1]]$mensaje, paste0("Los grupos suman ", .tablero_aviso_casos(cuenta$base_grupos)), fixed = TRUE)

  sin <- .tco_aviso_de(f, "M4_employment", chica, cinco)
  expect_length(sin, 1L)
  expect_null(sin[[1]]$base_grupos)
  expect_identical(sin[[1]]$base_total, con[[1]]$base_total)
  msj <- sin[[1]]$mensaje
  expect_match(msj, "^Los grupos no suman el total")
  expect_match(msj, "un grupo tiene muy pocos casos", fixed = TRUE)
  # Ni la suma de los grupos ni los casos que Cruces quita.
  quitados <- con[[1]]$base_total - cuenta$base_cruce
  expect_gt(quitados, 0L)
  expect_false(grepl(.tablero_aviso_cifra(cuenta$base_grupos), msj, fixed = TRUE))
  expect_false(grepl(.tablero_aviso_casos(quitados), msj, fixed = TRUE))

  # En modo aviso las bases de los grupos se publican siempre: el aviso no cambia.
  aviso <- .tco_aviso_de(f, "M4_employment", chica, cero)
  expect_identical(aviso[[1]]$base_grupos, as.integer(cuenta$base_grupos))
  expect_identical(aviso[[1]]$mensaje, .tco_aviso_de(f, "M4_employment", cuenta, cero)[[1]]$mensaje)
})
