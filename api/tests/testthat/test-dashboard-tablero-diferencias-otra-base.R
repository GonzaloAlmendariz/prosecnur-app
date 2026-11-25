# Aviso `total_sobre_otra_base` de la tarjeta de diferencias (dashboard_tablero_diferencias_otra_base.R; fila A4 del
# checklist del Dashboard).
#
# El aviso publicaba `casos_cruces` y `casos_analitica` como las filas de cada base: contaba las filas de peso cero
# y no aplicaba el corte de la tarjeta. Medido sobre acnur_acg con Ate excluida de distrito en Cruces y el peso
# `duracion_total_start_end` (304 casos con peso mayor que cero de 1,283): escribía 1,073 y 1,283, y los casos que
# cuentan son 252 y 304. Lo que fija este archivo:
#   1. Sin peso y sin filtro, los dos números son los casos de cada base (1,073 y 1,283): los de antes.
#   2. Con un peso que tiene ceros son los casos con peso mayor que cero (252 y 304), el mismo conteo del bloque
#      Cifra de casos.
#   3. Si Cruces solo quita filas de peso cero, las dos bases cuentan los mismos casos y el aviso no va.
#   4. Con un filtro, los dos números son los del filtro (547 y 628; con el peso, 123 y 142). Hoy la tarjeta no
#      llega a escribirlos, porque su cruce con filtro no se publica si Cruces quita filas: la prueba apaga esa
#      guarda para fijar el número.
#   5. En protección estricta no va si alguna de las dos bases no se publica ni, con filtro, si difieren en menos
#      casos que el mínimo.

source("setup-load-all.R")

.tdo_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.TDO_PESO <- "duracion_total_start_end"   # 979 ceros o vacíos y 304 valores mayores que cero
.TDO_ATE <- list(list(name = "M5_district", excluidas = list("ate")), list(name = "E2_sex"))
.TDO_EDU <- list(list(variable = "M3_edu", codigo = "3"))

.tdo_preparar <- function(sid, cruces, peso = FALSE) {
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- cruces
  if (peso) cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = .TDO_PESO)
  .analitica_config_set(sid, cfg)
  doc <- list(cortes = list(variables = list("M5_district", "E2_sex", "M3_edu", "M4_employment"), cruzar_dos = TRUE),
              paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
                list(id = "leg", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 3L),
                     consulta = list(medida = "frecuencia", variables = list("A1_leg")))))))
  invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))
}

.tdo_pedir <- function(sid, ...) .tablero_diferencias(sid, .tablero_dif_entrada(list(...)))
.tdo_aviso <- function(r) Filter(function(a) identical(a$codigo, "total_sobre_otra_base"), r$avisos)

# Casos con peso mayor que cero de cada base, contados aparte del motor.
.tdo_contar <- function(sid, por, corte = list()) {
  f <- .tablero_ctx_fuente(.tablero_ctx(sid))
  fc <- .tablero_fuente_cruces(f, por)
  de <- function(d) as.integer(sum(.peso_vec(.tablero_filtrar(d, corte)) > 0))
  list(analitica = de(f$data), cruces = de(fc$data), filas_analitica = nrow(f$data), filas_cruces = nrow(fc$data))
}

# El conteo que publica el bloque Cifra de casos con ese corte.
.tdo_cifra_de_casos <- function(sid, corte = NULL) {
  ctx <- .tablero_ctx(sid)
  .tablero_resolver_consulta(.tablero_ctx_fuente(ctx), list(medida = "conteo", variables = list()), corte,
                             ctx$documento$minimo_casos, filtros = ctx$documento$cortes)$base
}

test_that("sin peso y sin filtro, el aviso lleva los casos de cada base: 1,073 y 1,283 (acnur_acg)", {
  sid <- .tdo_abrir()
  .tdo_preparar(sid, .TDO_ATE)
  a <- .tdo_aviso(.tdo_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex"))
  expect_length(a, 1L)
  expect_identical(a[[1]][c("casos_cruces", "casos_analitica")], list(casos_cruces = 1073L, casos_analitica = 1283L))
  expect_identical(a[[1]]$mensaje, paste0("Cruces trabaja sobre 1,073 casos y la base analítica sobre 1,283 (exclusiones de Cruces): ",
                                          "el total es el de la base analítica y los grupos, el de Cruces."))
  expect_identical(a[[1]]$casos_analitica, .tdo_cifra_de_casos(sid))
})

test_that("con un peso que tiene ceros, los dos números son casos con peso mayor que cero y no filas: 252 y 304 (acnur_acg)", {
  sid <- .tdo_abrir()
  .tdo_preparar(sid, .TDO_ATE, peso = TRUE)
  n <- .tdo_contar(sid, "E2_sex")
  # El caso no es verde por ausencia: las filas y los casos que cuentan son números distintos.
  expect_identical(n, list(analitica = 304L, cruces = 252L, filas_analitica = 1283L, filas_cruces = 1073L))
  r <- .tdo_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex")
  a <- .tdo_aviso(r)
  expect_length(a, 1L)
  expect_identical(a[[1]][c("casos_cruces", "casos_analitica")], list(casos_cruces = 252L, casos_analitica = 304L))
  expect_identical(a[[1]]$mensaje, paste0("Cruces trabaja sobre 252 casos y la base analítica sobre 304 (exclusiones de Cruces): ",
                                          "el total es el de la base analítica y los grupos, el de Cruces."))
  # El mismo conteo del bloque Cifra de casos; la base de la pregunta de la tarjeta no lo supera.
  expect_identical(a[[1]]$casos_analitica, .tdo_cifra_de_casos(sid))
  expect_lte(r$total$base, a[[1]]$casos_analitica)
  expect_lte(sum(vapply(r$grupos, function(g) as.integer(g$base), integer(1))), a[[1]]$casos_cruces)
})

test_that("si Cruces solo quita filas de peso cero, las dos bases cuentan los mismos casos y el aviso no va (acnur_acg)", {
  sid <- .tdo_abrir()
  # Con este peso, las 2 personas de sexo "Otro" tienen peso cero: excluirlas quita 2 filas y ningún caso.
  .tdo_preparar(sid, list(list(name = "E2_sex", excluidas = list("3")), list(name = "M3_edu")), peso = TRUE)
  n <- .tdo_contar(sid, "M3_edu")
  expect_identical(n, list(analitica = 304L, cruces = 304L, filas_analitica = 1283L, filas_cruces = 1281L))
  r <- .tdo_pedir(sid, variable = "A1_leg", codigo = "4", por = "M3_edu")
  expect_length(.tdo_aviso(r), 0L)
  # Y en efecto el total y los grupos cuentan lo mismo.
  expect_identical(r$total$base, as.integer(sum(vapply(r$grupos, function(g) as.integer(g$base), integer(1)))))
})

test_that("con un filtro, los dos números son los del filtro y no los del estudio: 547 y 628 (acnur_acg)", {
  sid <- .tdo_abrir()
  .tdo_preparar(sid, .TDO_ATE)
  # Tal como está el motor, la tarjeta con un filtro que aplica no llega al aviso: su cruce no se publica.
  e <- tryCatch(.tdo_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex", corte = .TDO_EDU), api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
  # Con esa guarda apagada, el aviso escribe los casos del filtro.
  local_mocked_bindings(.tablero_exigir_cruces_mismas_filas = function(...) invisible(TRUE))
  n <- .tdo_contar(sid, "E2_sex", .TDO_EDU)
  expect_identical(n[c("analitica", "cruces")], list(analitica = 628L, cruces = 547L))
  r <- .tdo_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex", corte = .TDO_EDU)
  expect_identical(r$corte, list(list(variable = "M3_edu", codigo = "3")))
  a <- .tdo_aviso(r)
  expect_length(a, 1L)
  expect_identical(a[[1]][c("casos_cruces", "casos_analitica")], list(casos_cruces = 547L, casos_analitica = 628L))
  expect_identical(a[[1]]$mensaje, paste0("Con este filtro, Cruces trabaja sobre 547 casos y la base analítica sobre 628 (exclusiones de Cruces): ",
                                          "el total es el de la base analítica y los grupos, el de Cruces."))
  # Los números del estudio entero no están en el aviso de una tarjeta con filtro.
  expect_false(grepl("1,283|1283|1,073|1073", a[[1]]$mensaje))
  expect_identical(a[[1]]$casos_analitica, .tdo_cifra_de_casos(sid, .TDO_EDU))
})

test_that("con un filtro y un peso que tiene ceros: 123 y 142 (acnur_acg)", {
  sid <- .tdo_abrir()
  .tdo_preparar(sid, .TDO_ATE, peso = TRUE)
  local_mocked_bindings(.tablero_exigir_cruces_mismas_filas = function(...) invisible(TRUE))
  a <- .tdo_aviso(.tdo_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex", corte = .TDO_EDU))
  expect_length(a, 1L)
  expect_identical(a[[1]][c("casos_cruces", "casos_analitica")], list(casos_cruces = 123L, casos_analitica = 142L))
})

test_that("en protección estricta el aviso no va si una base no se publica ni, con filtro, si difieren en menos que el mínimo", {
  estricta <- list(estricta = TRUE, minimo = list(suprimir = 5L, insuficiente = 30L))
  aviso <- list(estricta = FALSE, minimo = list(suprimir = 0L, insuficiente = 0L))
  filtro <- list(list(variable = "sexo", codigo = "1"))
  con <- function(analitica, cruces, corte, modo) {
    local_mocked_bindings(.tablero_dif_casos_de_las_bases = function(...) list(analitica = as.integer(analitica), cruces = as.integer(cruces)))
    .tablero_dif_aviso_total_otra_base(list(), list(), corte, modo)
  }
  # Sin filtro, las dos bases se publican por diseño: va también con 3 casos de diferencia.
  a <- con(310L, 307L, list(), estricta)
  expect_length(a, 1L)
  expect_identical(a[[1]][c("casos_cruces", "casos_analitica")], list(casos_cruces = 307L, casos_analitica = 310L))
  # Una base bajo el mínimo: no va.
  expect_length(con(310L, 4L, list(), estricta), 0L)
  expect_length(con(4L, 3L, list(), estricta), 0L)
  # Con filtro y 3 casos de diferencia (los de una categoría excluida dentro del filtro): no va; con 5, sí.
  expect_length(con(640L, 637L, filtro, estricta), 0L)
  expect_length(con(640L, 635L, filtro, estricta), 1L)
  # En modo aviso, siempre que difieran. Un caso, en singular.
  expect_length(con(640L, 637L, filtro, aviso), 1L)
  expect_match(con(2L, 1L, list(), aviso)[[1]]$mensaje, "^Cruces trabaja sobre 1 caso y la base analítica sobre 2 ")
  # Iguales: nunca.
  expect_length(con(640L, 640L, filtro, aviso), 0L)
})
