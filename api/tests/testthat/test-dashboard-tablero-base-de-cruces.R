# Aviso `base_de_cruces_distinta` de una cifra con filtro (dashboard_tablero_base_de_cruces.R; hallazgo M2 de la
# revisión metodológica del 2026-11-24).
#
# Caso medido por la revisión, sobre acnur_acg (1,283 casos) con Ate excluida de distrito en Cruces: la media por
# grupo de la app (la consulta con el filtro del grupo, sobre la base analítica) decía "Mujer, 640 casos" y las
# barras del cruce de la misma lámina "Mujer, 538 casos", sin ningún aviso. Lo que fija este archivo:
#   1. Con la exclusión, la frecuencia, la media, el conteo y el promedio con el filtro del grupo avisan con su base
#      (`base_analitica`, la `base` que publican) y la del mismo grupo en Cruces (`base_cruces`), que es el
#      denominador de ese grupo en el cruce.
#   2. Sin exclusiones, y sin filtro, no avisan.
#   3. En modo estricto no va si la diferencia es menor que `suprimir` (serían los casos excluidos dentro del
#      filtro, una celda); en modo aviso sí. La decisión del 2026-11-25 sobre los casos sin respuesta no cambia esta
#      regla: con 5 o más de diferencia va también en estricto.
#   4. Viaja en el paquete: sus claves están en la lista cerrada y el estado con filtro lo trae.

source("setup-load-all.R")

.tbc_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tbc_cruces <- function(sid, vars) {
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- vars
  .analitica_config_set(sid, cfg)
  invisible(sid)
}
.TBC_ATE <- list(list(name = "M5_district", excluidas = list("ate")), list(name = "E2_sex"))
.TBC_SIN <- list(list(name = "M5_district"), list(name = "E2_sex"))

.tbc_doc <- function(proteccion = "aviso", bloques = list()) {
  list(proteccion = proteccion, cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
       escalas = list(confirmadas = list("likert"), descartadas = list()),
       paginas = list(list(id = "p1", nombre = "Uno", bloques = bloques)))
}
.tbc_guardar <- function(sid, doc = .tbc_doc()) invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))

.tbc_resolver <- function(sid, consulta, corte = NULL) {
  ctx <- .tablero_ctx(sid)
  f <- .tablero_fuente_con_documento(.tablero_ctx_fuente(ctx), ctx$documento)
  .tablero_resolver_consulta(f, consulta, corte, ctx$documento$minimo_casos, filtros = ctx$documento$cortes)
}
.tbc_aviso <- function(r) Filter(function(a) identical(a$codigo, "base_de_cruces_distinta"), r$avisos)
.tbc_grupo <- function(cod) list(variable = "E2_sex", codigo = cod)

# Denominador del grupo `cod` en el cruce de `var` por sexo: la base de Cruces de ese grupo.
.tbc_den_cruce <- function(sid, var, cod) {
  r <- .tbc_resolver(sid, list(medida = "cruce", variables = list(var), cruce = "E2_sex"))
  as.integer(Find(function(c) identical(c$segmento_codigo, cod), r$celdas)$denominador)
}

test_that("con Ate excluida en Cruces, la cifra de un grupo avisa con su base y la del grupo en el cruce (acnur_acg)", {
  sid <- .tbc_abrir()
  .tbc_cruces(sid, .TBC_ATE)
  .tbc_guardar(sid)
  for (cod in c("1", "2")) {
    # Frecuencia (la consulta F del frontend: el filtro del grupo viaja en `filtro`).
    f <- .tbc_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg"), filtro = .tbc_grupo(cod)))
    a <- .tbc_aviso(f)
    expect_length(a, 1L)
    expect_identical(a[[1]]$base_analitica, f$base, info = cod)
    expect_identical(a[[1]]$base_cruces, .tbc_den_cruce(sid, "A1_leg", cod), info = cod)
    expect_lt(a[[1]]$base_cruces, a[[1]]$base_analitica)
    # Media numérica: los casos válidos de cada base.
    m <- .tbc_resolver(sid, list(medida = "media", variables = list("E1_age"), filtro = .tbc_grupo(cod)))
    am <- .tbc_aviso(m)
    expect_length(am, 1L)
    expect_identical(am[[1]]$base_analitica, m$base, info = cod)
    d <- .tablero_fuente(sid)$data
    fuera <- sum(as.character(d$M5_district) == "ate" & as.character(d$E2_sex) == cod & !is.na(d$E1_age))
    expect_identical(am[[1]]$base_analitica - am[[1]]$base_cruces, as.integer(fuera), info = cod)
    # Mediana: la misma base que la media (antes el contador no la conocía y devolvía NULL).
    md <- .tbc_resolver(sid, list(medida = "mediana", variables = list("E1_age"), filtro = .tbc_grupo(cod)))
    amd <- .tbc_aviso(md)
    expect_length(amd, 1L)
    expect_identical(amd[[1]]$base_cruces, am[[1]]$base_cruces, info = cod)
    # Conteo de casos del grupo, por la vía del lector (corte) y no del filtro fijo.
    k <- .tbc_resolver(sid, list(medida = "conteo", variables = list()), list(.tbc_grupo(cod)))
    ak <- .tbc_aviso(k)
    expect_length(ak, 1L)
    expect_identical(ak[[1]]$base_analitica, k$base)
    expect_identical(ak[[1]]$base_analitica - ak[[1]]$base_cruces,
                     as.integer(sum(as.character(d$M5_district) == "ate" & as.character(d$E2_sex) == cod)))
    # Promedio de una escala confirmada, sin segmento.
    p <- .tbc_resolver(sid, list(medida = "promedio", variables = list("A7_trust"), filtro = .tbc_grupo(cod)))
    ap <- .tbc_aviso(p)
    expect_length(ap, 1L)
    expect_identical(ap[[1]]$base_analitica, p$base)
    expect_lt(ap[[1]]$base_cruces, ap[[1]]$base_analitica)
  }
  # El caso de la revisión, con sus números y su mensaje.
  f <- .tbc_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg"), filtro = .tbc_grupo("1")))
  a <- .tbc_aviso(f)[[1]]
  expect_identical(c(a$base_analitica, a$base_cruces), c(640L, 538L))
  expect_identical(a$mensaje, paste0("Esta cifra se calcula sobre la base analítica: 640 casos con este filtro. ",
    "En Cruces el mismo filtro tiene 538, porque sus exclusiones de categorías quitan casos de toda la base; ",
    "los grupos de un cruce se cuentan sobre la base de Cruces."))
})

test_that("sin exclusiones en Cruces, o sin filtro, la cifra no lleva el aviso; el cruce tampoco (acnur_acg)", {
  sid <- .tbc_abrir()
  .tbc_cruces(sid, .TBC_SIN)
  .tbc_guardar(sid)
  f <- .tbc_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg"), filtro = .tbc_grupo("1")))
  expect_length(.tbc_aviso(f), 0L)
  .tbc_cruces(sid, .TBC_ATE)
  .tbc_guardar(sid)
  expect_length(.tbc_aviso(.tbc_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg")))), 0L)
  expect_length(.tbc_aviso(.tbc_resolver(sid, list(medida = "media", variables = list("E1_age")))), 0L)
  cr <- .tbc_resolver(sid, list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex"))
  expect_length(.tbc_aviso(cr), 0L)
})

test_that("en estricto una diferencia menor que suprimir no se escribe; en aviso sí (acnur_acg)", {
  sid <- .tbc_abrir()
  # Excluir "Otro" (2 casos) en sexo: dentro de un nivel educativo quedan fuera 0 a 2 casos.
  .tbc_cruces(sid, list(list(name = "E2_sex", excluidas = list("3")), list(name = "M3_edu")))
  d <- .tablero_fuente(sid)$data
  edu <- names(which(table(as.character(d$M3_edu[as.character(d$E2_sex) == "3"])) > 0))[[1]]
  q <- list(medida = "frecuencia", variables = list("A1_leg"), filtro = list(variable = "M3_edu", codigo = edu))
  .tbc_guardar(sid, .tbc_doc("aviso"))
  a <- .tbc_aviso(.tbc_resolver(sid, q))
  expect_length(a, 1L)
  expect_lt(a[[1]]$base_analitica - a[[1]]$base_cruces, 5L)
  .tbc_guardar(sid, .tbc_doc("estricta"))
  expect_length(.tbc_aviso(.tbc_resolver(sid, q)), 0L)
  # Esos 1 o 2 casos son las personas de sexo "Otro" de ese nivel educativo: la celda que la frecuencia de sexo con
  # el mismo filtro no publica.
  sexo <- .tbc_resolver(sid, list(medida = "frecuencia", variables = list("E2_sex"), filtro = list(variable = "M3_edu", codigo = edu)))
  otro <- Find(function(c) identical(c$codigo, "3"), sexo$celdas)
  expect_identical(otro$estado, "suprimida")
  expect_true(is.na(otro$n))
  # Con 5 o más casos de diferencia (Ate excluida: 641 y 533) el aviso va también en estricto. Es el grupo 2: el 1
  # (640) no se publica en estricto, porque con él saldrían restando los 2 casos del grupo 3 (decisión A,
  # dashboard_tablero_grupo_vecino.R), y su cifra tampoco lleva el aviso.
  .tbc_cruces(sid, .TBC_ATE)
  .tbc_guardar(sid, .tbc_doc("estricta"))
  b <- .tbc_aviso(.tbc_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg"), filtro = .tbc_grupo("2"))))
  expect_length(b, 1L)
  expect_identical(c(b[[1]]$base_analitica, b[[1]]$base_cruces), c(641L, 533L))
  uno <- .tbc_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg"), filtro = .tbc_grupo("1")))
  expect_true(is.na(uno$base))
  expect_length(.tbc_aviso(uno), 0L)
})

test_that("el aviso viaja en el paquete: claves en la lista cerrada y en el estado con filtro (acnur_acg)", {
  expect_true(all(c("base_analitica", "base_cruces") %in% TABLERO_PAQUETE_CLAVES))
  sid <- .tbc_abrir()
  .tbc_cruces(sid, .TBC_ATE)
  .tbc_guardar(sid, .tbc_doc(bloques = list(list(id = "leg", tipo = "barras",
    posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 3L),
    consulta = list(medida = "frecuencia", variables = list("A1_leg"))))))
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  archivos <- list.files(file.path(destino, "datos", "p1"), pattern = "\\.json$")
  con_filtro <- setdiff(archivos, "todos.json")
  expect_gt(length(con_filtro), 0L)
  estado <- .tablero_paquete_leer(file.path(destino, "datos", "p1", con_filtro[[1]]))
  r <- estado$resultados[[1]]$resultado
  a <- Filter(function(x) identical(x$codigo, "base_de_cruces_distinta"), r$avisos)
  expect_length(a, 1L)
  expect_true(is.numeric(a[[1]]$base_analitica) && is.numeric(a[[1]]$base_cruces))
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "todos.json"))
  expect_length(Filter(function(x) identical(x$codigo, "base_de_cruces_distinta"), todos$resultados[[1]]$resultado$avisos), 0L)
})
