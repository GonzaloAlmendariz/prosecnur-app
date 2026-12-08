# Partes de un resultado del tablero (plan del Dashboard, etapa E2; ADR 0151 §7).
#
# Lo que fija este archivo:
#   1. Una consulta con varias variables (Escala, Tabla) o con ítems (Fila de
#      cifras) devuelve `partes[{clave, resultado}]`, una por variable o por
#      ítem, en el orden de la consulta. Arriba no viaja ninguna cifra.
#   2. Cada parte es EXACTAMENTE el resultado de la cifra suelta de esa
#      variable con el mismo filtro: mismo mínimo, misma complementaria, mismas
#      filas del total. No hay un segundo cálculo.
#   3. Los ítems se validan contra listas cerradas y fallan con su causa: un
#      código que la variable no tiene, una medida sin segmento posible o una
#      que todavía no se calcula.

source("setup-load-all.R")

.tp2_abrir <- function(slug, envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tp2_error <- function(expr) {
  tryCatch({ force(expr); NULL }, api_error = function(e) e)
}

.tp2_avisos <- function(r) vapply(r$avisos, `[[`, "", "codigo")

.tp2_claves <- function(r) vapply(r$partes, `[[`, "", "clave")

# Cada parte contra la cifra suelta de su variable, campo por campo.
.tp2_expect_partes_sueltas <- function(fuente, res, medida, corte = NULL, filtros = NULL, cruce = NULL,
                                       minimo = TABLERO_MINIMO_DEFECTO) {
  for (p in res$partes) {
    suelta <- .tablero_resolver_consulta(
      fuente, list(medida = medida, variables = list(p$clave), cruce = cruce),
      corte = corte, minimo = minimo, filtros = filtros)
    expect_identical(p$resultado, suelta, info = p$clave)
  }
}

# --- Partes por variable ----------------------------------------------------------------

test_that("una escala de tres preguntas trae una parte por pregunta, cada una igual a su cifra suelta (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  vars <- list("A1_leg", "A2_leg_inv", "A7_trust")
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = vars))
  expect_identical(.tp2_claves(res), unlist(vars))
  # Arriba no viaja ninguna cifra: cada parte tiene su base y sus celdas.
  expect_length(res$celdas, 0L)
  expect_true(is.na(res$base))
  expect_identical(res$orden_filas, "consulta")
  expect_identical(res$variables, vars)
  # Las tres comparten la lista "likert": no hay aviso de listas distintas.
  expect_false("partes_con_otra_lista" %in% .tp2_avisos(res))
  .tp2_expect_partes_sueltas(fuente, res, "frecuencia")
  expect_identical(res$partes[[1]]$resultado$base, 1283L)

  # Con un filtro, cada parte trae las filas de su total, en el mismo orden.
  corte <- list(list(variable = "M5_district", codigo = "ate"))
  con <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = vars), corte = corte)
  .tp2_expect_partes_sueltas(fuente, con, "frecuencia", corte = corte)
  for (i in seq_along(vars)) {
    total <- vapply(res$partes[[i]]$resultado$celdas, `[[`, "", "codigo")
    filtrada <- vapply(con$partes[[i]]$resultado$celdas, `[[`, "", "codigo")
    expect_identical(filtrada, total, info = vars[[i]])
  }
  expect_identical(con$corte, corte)
})

test_that("con base de 5 a 29 ninguna parte publica porcentaje; con menos de 5 ninguna trae celdas (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  vars <- list("A1_leg", "A7_trust")
  # E6_impact = 3: 14 casos.
  chico <- list(list(variable = "E6_impact", codigo = "3"))
  r <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = vars), corte = chico)
  .tp2_expect_partes_sueltas(fuente, r, "frecuencia", corte = chico)
  for (p in r$partes) {
    b <- p$resultado$base
    expect_true(b >= 5L && b < 30L, info = p$clave)
    estados <- vapply(p$resultado$celdas, `[[`, "", "estado")
    expect_false("publicable" %in% estados, info = p$clave)
    expect_true(all(vapply(p$resultado$celdas, function(c) is.na(c$valor), logical(1))), info = p$clave)
  }
  # E2_sex = 3: 2 casos.
  minimo <- list(list(variable = "E2_sex", codigo = "3"))
  s <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = vars), corte = minimo)
  .tp2_expect_partes_sueltas(fuente, s, "frecuencia", corte = minimo)
  for (p in s$partes) {
    expect_length(p$resultado$celdas, 0L)
    expect_true(is.na(p$resultado$base))
    expect_true("base_suprimida" %in% .tp2_avisos(p$resultado), info = p$clave)
  }
  # El aviso de base suprimida vive en cada parte, no arriba.
  expect_false("base_suprimida" %in% .tp2_avisos(s))
})

test_that("preguntas con listas distintas se calculan y lo avisan, por el nombre de la lista (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A1_leg", "M3_edu")))
  aviso <- Filter(function(a) identical(a$codigo, "partes_con_otra_lista"), res$avisos)
  expect_length(aviso, 1L)
  expect_identical(aviso[[1]]$variables, list("M3_edu"))
  .tp2_expect_partes_sueltas(fuente, res, "frecuencia")
})

test_that("múltiple, media, conteo y cruce con varias variables también van por partes (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  cruce <- .tablero_resolver_consulta(fuente,
    list(medida = "cruce", variables = list("A1_leg", "A7_trust"), cruce = "M3_edu"))
  expect_identical(.tp2_claves(cruce), c("A1_leg", "A7_trust"))
  .tp2_expect_partes_sueltas(fuente, cruce, "cruce", cruce = "M3_edu")
  conteo <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list("A1_leg", "E1_age")))
  .tp2_expect_partes_sueltas(fuente, conteo, "conteo")
  # Una variable que no está en la base falla, aunque las demás sí estén.
  e <- .tp2_error(.tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A1_leg", "no_existe"))))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_VARIABLE")
})

# --- Fila de cifras ----------------------------------------------------------------------

.tp2_items <- function() list(
  list(id = "i_casos", medida = "conteo", variables = list(), codigo = NULL),
  list(id = "i_mujeres", medida = "frecuencia", variables = list("E2_sex"), codigo = "2"),
  list(id = "i_edad", medida = "media", variables = list("E1_age"), codigo = NULL),
  list(id = "i_confianza", medida = "frecuencia", variables = list("A7_trust"), codigo = "5")
)

test_that("una fila de cifras trae una parte por ítem, cada una igual a su cifra suelta (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  items <- .tp2_items()
  res <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list(), items = items))
  expect_identical(.tp2_claves(res), c("i_casos", "i_mujeres", "i_edad", "i_confianza"))
  expect_length(res$celdas, 0L)
  expect_true(is.na(res$base))
  for (k in seq_along(items)) {
    it <- items[[k]]
    suelta <- .tablero_resolver_consulta(fuente, list(medida = it$medida, variables = it$variables))
    expect_identical(res$partes[[k]]$resultado, suelta, info = it$id)
  }
  # La parte trae todas las celdas: la del código del ítem se elige por código.
  mujeres <- res$partes[[2]]$resultado
  expect_true("2" %in% vapply(mujeres$celdas, `[[`, "", "codigo"))
  expect_identical(res$partes[[1]]$resultado$base, 1283L)
})

test_that("cada ítem pasa por el mínimo de casos igual que una cifra suelta (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  items <- .tp2_items()[c(1, 4)]
  for (corte in list(list(list(variable = "E6_impact", codigo = "3")),     # 14 casos
                     list(list(variable = "E2_sex", codigo = "3")))) {      # 2 casos
    res <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list(), items = items), corte = corte)
    for (k in seq_along(items)) {
      it <- items[[k]]
      suelta <- .tablero_resolver_consulta(fuente, list(medida = it$medida, variables = it$variables), corte = corte)
      expect_identical(res$partes[[k]]$resultado, suelta, info = paste(it$id, corte[[1]]$codigo))
    }
  }
  # Con 2 casos, ni el conteo ni la frecuencia publican nada.
  res <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list(), items = items),
                                    corte = list(list(variable = "E2_sex", codigo = "3")))
  for (p in res$partes) expect_length(p$resultado$celdas, 0L)
})

test_that("la cifra de la misma pregunta que el filtro se calcula sin ese filtro y lo avisa (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  items <- .tp2_items()[1:2]
  corte <- list(list(variable = "E2_sex", codigo = "2"), list(variable = "M5_district", codigo = "ate"))
  res <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list(), items = items), corte = corte)
  mujeres <- res$partes[[2]]$resultado
  # Sin el filtro de su propia pregunta, pero con el otro.
  expect_identical(mujeres$corte, corte[2])
  expect_true("sin_su_propio_filtro" %in% .tp2_avisos(mujeres))
  sin_propio <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("E2_sex")), corte = corte[2])
  expect_identical(mujeres[setdiff(names(mujeres), "avisos")], sin_propio[setdiff(names(sin_propio), "avisos")])
  # El conteo de la base sí lleva los dos filtros.
  expect_identical(res$partes[[1]]$resultado$corte, corte)
})

test_that("los ítems fallan con su causa: código, medida, variables y consulta del bloque (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fuente$escalas <- list(confirmadas = list("likert"))   # el promedio exige la escala confirmada
  fila <- function(items, ...) .tablero_resolver_consulta(fuente, c(list(medida = "conteo", items = items), list(...)))
  # Un código que E2_sex no tiene no se descarta en silencio.
  e <- .tp2_error(fila(list(list(id = "i1", medida = "frecuencia", variables = list("E2_sex"), codigo = "favorable"))))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$item, "i1")
  expect_identical(e$details$codigo, "favorable")
  # Un código en una medida que no tiene opciones.
  e <- .tp2_error(fila(list(list(id = "i1", medida = "conteo", variables = list(), codigo = "2"))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  # Un ítem no tiene segmento: el cruce no sirve como cifra.
  e <- .tp2_error(fila(list(list(id = "i1", medida = "cruce", variables = list("E2_sex"), codigo = NULL))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  # Una cifra es de una sola pregunta.
  e <- .tp2_error(fila(list(list(id = "i1", medida = "frecuencia", variables = list("E2_sex", "M3_edu"), codigo = NULL))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  e <- .tp2_error(fila(list(list(id = "i1", medida = "frecuencia", variables = list(), codigo = NULL))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  # Desde la etapa E3 el promedio de un ítem se calcula (test-dashboard-tablero-promedio.R).
  expect_null(.tp2_error(fila(list(list(id = "i1", medida = "promedio", variables = list("A7_trust"), codigo = NULL)))))
  # Con ítems, la consulta del bloque no lleva variables propias: se ignorarían.
  e <- .tp2_error(fila(.tp2_items()[1], variables = list("E2_sex")))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
})

# --- Por bloques -----------------------------------------------------------------------

test_that("por bloques: fila de cifras y escala con el filtro del lector, y el filtro declarado exento (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  bloque <- function(id, fila, tipo, consulta) list(id = id, tipo = tipo,
    posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 2L), consulta = consulta)
  doc <- .tablero_normalizar(list(
    cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = TRUE),
    paginas = list(list(id = "p1", bloques = list(
      bloque("cifras", 0L, "fila_cifras", list(medida = "conteo", items = .tp2_items())),
      bloque("escala", 2L, "escala", list(medida = "frecuencia", variables = list("A1_leg", "E2_sex"))))))))
  corte <- list(list(variable = "M5_district", codigo = "ate"))
  out <- .tablero_resolver_bloques(fuente, doc$paginas[[1]]$bloques, doc$cortes, corte = corte)
  expect_identical(.tp2_claves(out$cifras), c("i_casos", "i_mujeres", "i_edad", "i_confianza"))
  # E2_sex es filtro declarado con un corte de otro filtro y cruzar_dos: su parte
  # sale sin complementaria (P12), igual que la cifra suelta con los mismos filtros.
  .tp2_expect_partes_sueltas(fuente, out$escala, "frecuencia", corte = corte, filtros = doc$cortes)
  expect_false(.tablero_complementaria_aplica("E2_sex", corte, doc$cortes))
  # El documento con ítems ya se calcula, también con un ítem de promedio (etapa E3).
  expect_silent(.tablero_exigir_calculable_documento(doc))
  doc$paginas[[1]]$bloques[[1]]$consulta$items[[4]]$medida <- "promedio"
  expect_silent(.tablero_exigir_calculable_documento(doc))
})

test_that("el fixture del contrato con sus ítems y su dona normaliza y su fila de cifras se valida", {
  fx <- jsonlite::fromJSON(testthat::test_path("fixtures", "tablero", "documento-v1-completo.json"),
                           simplifyVector = FALSE)
  doc <- .tablero_normalizar(fx)
  b <- doc$paginas[[1]]$bloques[[1]]
  expect_identical(b$tipo, "fila_cifras")
  expect_true(.tablero_consulta_con_partes(b$consulta))
  dona <- doc$paginas[[1]]$bloques[[2]]
  expect_identical(dona$tipo, "dona")
  expect_false(.tablero_consulta_con_partes(dona$consulta))
})

test_that("tope de partes: 6 cifras en una fila y 12 preguntas en un bloque; más falla con su código (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  conteo <- function(i) list(id = paste0("i", i), medida = "conteo", variables = list(), codigo = NULL)
  seis <- .tablero_resolver_consulta(fuente, list(medida = "conteo", items = lapply(1:6, conteo)))
  expect_length(seis$partes, 6L)
  e <- .tp2_error(.tablero_resolver_consulta(fuente, list(medida = "conteo", items = lapply(1:7, conteo))))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$tope, 6L)
  expect_identical(e$details$recibidos, 7L)
  # Doce preguntas sí; trece no, y falla antes de buscarlas en la base.
  r <- .tablero_fuente_resumen(fuente)
  unicas <- vapply(Filter(function(v) identical(v$tipo, "unica"), r$variables), `[[`, "", "variable")
  expect_gte(length(unicas), 12L)
  doce <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = as.list(unicas[1:12])))
  expect_length(doce$partes, 12L)
  e <- .tp2_error(.tablero_resolver_consulta(fuente, list(medida = "frecuencia",
    variables = as.list(c(unicas[1:12], "no_existe")))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$tope, 12L)
  # El documento con una fila de siete cifras tampoco se publica.
  doc <- .tablero_normalizar(list(paginas = list(list(id = "p1", bloques = list(list(id = "b1", tipo = "fila_cifras",
    posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 2L),
    consulta = list(medida = "conteo", items = lapply(1:7, conteo))))))))
  e <- .tp2_error(.tablero_exigir_calculable_documento(doc))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$bloque, "b1")
})

# --- Cambios tras la revisión metodológica ---------------------------------------------------

test_that("una parte sin su propio filtro dice el corte aplicado, el filtro quitado y la base usada (acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  items <- list(list(id = "i_mujeres", medida = "frecuencia", variables = list("E2_sex"), codigo = "2"),
                list(id = "i_casos", medida = "conteo", variables = list()))
  sexo <- list(variable = "E2_sex", codigo = "1")
  # Filtro del lector sobre la pregunta de la parte.
  r <- .tablero_resolver_consulta(fuente, list(medida = "conteo", items = items), corte = list(sexo))
  p <- r$partes[[1]]$resultado
  expect_identical(p$corte, list())
  aviso <- Filter(function(a) identical(a$codigo, "sin_su_propio_filtro"), p$avisos)[[1]]
  expect_identical(aviso$filtro, sexo)
  expect_identical(aviso$base, 1283L)
  expect_identical(aviso$base, p$base)
  # Filtro fijo del bloque sobre esa pregunta: igual, y la otra parte sí lo lleva.
  r <- .tablero_resolver_consulta(fuente, list(medida = "conteo", items = items, filtro = sexo))
  p <- r$partes[[1]]$resultado
  expect_identical(p$corte, list())
  expect_identical(Filter(function(a) identical(a$codigo, "sin_su_propio_filtro"), p$avisos)[[1]]$base, 1283L)
  expect_identical(r$partes[[2]]$resultado$corte, list(sexo))
})

test_that("con dos filtros, la parte sin su propio filtro dice qué corte sí quedó y su base (G1, acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  items <- list(list(id = "i_mujeres", medida = "frecuencia", variables = list("E2_sex"), codigo = "2"))
  smp <- list(variable = "M5_district", codigo = "smp")
  r <- .tablero_resolver_consulta(fuente, list(medida = "conteo", items = items),
                                  corte = list(list(variable = "E2_sex", codigo = "1"), smp))
  p <- r$partes[[1]]$resultado
  aviso <- Filter(function(a) identical(a$codigo, "sin_su_propio_filtro"), p$avisos)[[1]]
  expect_identical(aviso$filtro, list(variable = "E2_sex", codigo = "1"))
  expect_identical(aviso$corte, list(smp))
  expect_identical(aviso$corte, p$corte)
  expect_identical(aviso$base, as.integer(sum(as.character(fuente$data$M5_district) == "smp")))
  expect_lt(aviso$base, 1283L)
})

test_that("Mujer en San Martín de Porres (un filtro, 222 casos) sale con su base y nunca como base suprimida (QA, acnur_acg)", {
  sid <- .tp2_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  items <- list(list(id = "i_casos", medida = "conteo"),
                list(id = "i_mujeres", medida = "frecuencia", variables = list("E2_sex"), codigo = "2"))
  smp <- list(list(variable = "M5_district", codigo = "smp"))
  for (cd in c(TRUE, FALSE)) for (vars in list(list("M5_district", "E2_sex"), list("M5_district", "E2_sex", "M3_edu"))) {
    info <- paste("cruzar_dos", cd, "filtros", length(vars))
    r <- .tablero_resolver_consulta(fuente, list(medida = "conteo", items = items), smp,
                                    filtros = list(variables = vars, cruzar_dos = cd))
    p <- r$partes[[2]]$resultado
    expect_identical(p$base, 222L, info = info)
    avisos <- vapply(p$avisos, `[[`, "", "codigo")
    expect_false("base_suprimida" %in% avisos, info = info)
    expect_false("dos_variables_no_se_publica" %in% avisos, info = info)
    mujer <- Filter(function(c) identical(c$codigo, "2"), p$celdas)
    expect_length(mujer, 1L)
    # Decisión A (dashboard_tablero_grupo_vecino.R): Hombre no se publica en todo el tablero, tampoco en San Martín
    # (110 casos). Ahí E2_sex = 3 publica 0, así que la cifra de Mujer (112) dejaría a Hombre en San Martín saliendo
    # de 222 - 112 - 0: va sin cifra, con la base de la parte a la vista.
    expect_identical(mujer[[1]]$estado, "suprimida", info = info)
    otro <- Filter(function(c) identical(c$codigo, "3"), p$celdas)[[1]]
    expect_identical(c(otro$estado, as.character(otro$n)), c("publicable", "0"), info = info)
  }
})
