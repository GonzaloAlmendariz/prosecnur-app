# Agrupaciones del tablero (plan del Dashboard, etapa E3; ADR 0151 §7).
#
# Lo que fija este archivo:
#   1. Cada grupo es la suma de las filas de `freq_table_spss` de sus códigos:
#      n contra un conteo por otro camino y valor contra la vista previa de
#      Frecuencias de Analítica.
#   2. El mínimo de casos se aplica DESPUÉS de agrupar: dos opciones ocultas que
#      suman 5 o más se publican como grupo.
#   3. Un grupo publicado nunca despeja una opción oculta; si la tabla ya la
#      despejaba sola (frecuencia sin filtro, P11), el grupo no cambia nada.
#   4. Un código que la pregunta no tiene falla con su causa; nada se descarta.

source("setup-load-all.R")

# Fuente con las escalas que el analista confirmó (documento$escalas, decisión 2).
.t_fuente <- function(sid, confirmadas = list("likert", "employment_status")) {
  f <- .tablero_fuente(sid)
  f$escalas <- list(confirmadas = confirmadas, descartadas = list())
  f
}

# Categorías de un filtro, por otro camino que el motor: las del instrumento y las de la base.
.t_categorias <- function(fuente, var) {
  v <- as.character(fuente$data[[var]])
  unique(c(as.character(fuente$orders_list[[var]]$names), sort(unique(v[!is.na(v) & nzchar(v)]))))
}

.tg_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tg_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tg_grupo <- function(id, codigos, etiqueta = id) list(id = id, etiqueta = etiqueta, codigos = as.list(codigos))

.tg_agrupaciones <- function(...) .tablero_norm_agrupaciones(list(...))

.tg_por_codigo <- function(celdas) stats::setNames(celdas, vapply(celdas, `[[`, "", "codigo"))

# La fuente con solo las filas pedidas (mismo filtro que usa el corte: conserva atributos).
.tg_con_filas <- function(fuente, filas) {
  f <- fuente
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL   # otra base: no comparte la caché de la fuente
  f$data$.tg_sel <- ifelse(seq_len(nrow(fuente$data)) %in% filas, "1", "0")
  f$data <- .tablero_filtrar(f$data, list(list(variable = ".tg_sel", codigo = "1")))
  f
}

.tg_frecuencia <- function(fuente, var, agrupaciones, corte = NULL, filtros = NULL, minimo = NULL) {
  .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list(var)), corte,
                             minimo = minimo %||% list(suprimir = 5L, insuficiente = 30L),
                             filtros = filtros, agrupaciones = agrupaciones)
}

# --- Suma de filas ---------------------------------------------------------------------

test_that("cada grupo es la suma de sus filas de freq_table_spss: n por otro camino y valor de la vista previa (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  ag <- .tg_agrupaciones(
    A7_trust = list(.tg_grupo("favorable", c("4", "5")), .tg_grupo("desfavorable", c("1", "2"))),
    M4_employment = list(.tg_grupo("trabaja", c("1", "2")), .tg_grupo("_otros", c("98", "99"))))
  prev <- analitica_frecuencias_preview(sid, variables = c("A7_trust", "M4_employment"), limite = 500L)
  con_peso <- .peso_vec(fuente$data) > 0
  for (var in names(ag)) {
    res <- .tg_frecuencia(fuente, var, ag, minimo = list(suprimir = 1L, insuficiente = 1L))
    tabla <- Filter(function(t) identical(t$variable, var), prev$tablas)[[1]]
    pct <- stats::setNames(vapply(tabla$filas, function(f) as.numeric(f$pct), 0),
                           vapply(tabla$filas, function(f) as.character(f$codigo), ""))
    grupos <- .tg_por_codigo(res$grupos)
    expect_identical(names(grupos), vapply(ag[[var]], `[[`, "", "id"), info = var)
    for (g in ag[[var]]) {
      cods <- unlist(g$codigos)
      celda <- grupos[[g$id]]
      n_ref <- as.integer(sum(con_peso & as.character(fuente$data[[var]]) %in% cods))
      expect_identical(celda$n, n_ref, info = paste(var, g$id))
      expect_equal(celda$valor, sum(pct[cods]), tolerance = 1e-12, info = paste(var, g$id))
      expect_identical(celda$denominador, res$base, info = paste(var, g$id))
      expect_identical(celda$estado, "publicable", info = paste(var, g$id))
      expect_identical(unlist(celda$codigos), cods, info = paste(var, g$id))
      expect_identical(celda$etiqueta, g$etiqueta)
    }
    # Las opciones no cambian por agrupar.
    sin <- .tg_frecuencia(fuente, var, NULL, minimo = list(suprimir = 1L, insuficiente = 1L))
    expect_identical(res$celdas, sin$celdas, info = var)
    expect_null(sin$grupos)
  }
})

test_that("un código del instrumento sin casos en el estado vale 0 en el grupo (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("98", "99"))))
  ate <- list(list(variable = "M5_district", codigo = "ate"))
  res <- .tg_frecuencia(fuente, "M4_employment", ag, corte = ate, minimo = list(suprimir = 1L, insuficiente = 1L))
  d <- fuente$data[as.character(fuente$data$M5_district) == "ate", ]
  expect_identical(sum(as.character(d$M4_employment) == "98"), 0L)
  expect_identical(res$grupos[[1]]$n, as.integer(sum(as.character(d$M4_employment) == "99")))
})

# --- Mínimo después de agrupar ------------------------------------------------------------

test_that("el mínimo se aplica después de agrupar: dos opciones ocultas que suman 5 o más se publican como grupo", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  emp <- as.character(fuente$data$M4_employment)
  filas <- c(which(emp == "1")[1:40], which(emp == "2")[1:30], which(emp == "98")[1:3], which(emp == "99")[1:3])
  f <- .tg_con_filas(fuente, filas)
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("98", "99"))))
  res <- .tg_frecuencia(f, "M4_employment", ag)
  celdas <- .tg_por_codigo(res$celdas)
  expect_identical(celdas[["98"]]$estado, "suprimida")
  expect_identical(celdas[["99"]]$estado, "suprimida")
  g <- .tg_por_codigo(res$grupos)
  expect_identical(g[["_otros"]]$estado, "publicable")
  expect_identical(g[["_otros"]]$n, 6L)
  expect_equal(g[["_otros"]]$valor, 6 / 76, tolerance = 1e-12)
  # Un grupo de una sola opción de 1 a 4 casos sigue oculto: el mínimo mira la suma.
  solo <- .tg_frecuencia(f, "M4_employment", .tg_agrupaciones(M4_employment = list(.tg_grupo("solo98", "98"))))
  expect_identical(solo$grupos[[1]]$estado, "suprimida")
  expect_true(is.na(solo$grupos[[1]]$n))
  expect_true(is.na(solo$grupos[[1]]$valor))
  # Base de 5 a 29: el grupo publica su n y no su porcentaje.
  f2 <- .tg_con_filas(fuente, c(which(emp == "1")[1:12], which(emp == "98")[1:3], which(emp == "99")[1:3]))
  g2 <- .tg_por_codigo(.tg_frecuencia(f2, "M4_employment", ag)$grupos)
  expect_identical(g2[["_otros"]]$estado, "base_insuficiente")
  expect_identical(g2[["_otros"]]$n, 6L)
  expect_true(is.na(g2[["_otros"]]$valor))
})

test_that("con base menor que suprimir no viaja ningún grupo, igual que las celdas (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  # E2_sex = 3 tiene 2 casos: el corte deja la base en 2.
  res <- .tg_frecuencia(fuente, "M3_edu", .tg_agrupaciones(M3_edu = list(.tg_grupo("alta", c("2", "3")))),
                        corte = list(list(variable = "E2_sex", codigo = "3")))
  expect_true(is.na(res$base))
  expect_length(res$celdas, 0L)
  expect_identical(res$grupos, list())
  expect_true("base_suprimida" %in% vapply(res$avisos, `[[`, "", "codigo"))
})

# --- Ninguna opción despejada ---------------------------------------------------------------

test_that("un grupo que despejaría una opción oculta no se publica; tampoco si la deja sola en el resto", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  emp <- as.character(fuente$data$M4_employment)
  # 1 x 40, 2 x 30, 3 x 2, 98 x 3, 99 x 3: tres opciones ocultas (3, 98 y 99).
  filas <- c(which(emp == "1")[1:40], which(emp == "2")[1:30], which(emp == "3")[1:2],
             which(emp == "98")[1:3], which(emp == "99")[1:3])
  f <- .tg_con_filas(fuente, filas)
  # "trabaja_98" suma una publicada y una oculta: restando, la oculta saldría (3).
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("trabaja_98", c("1", "98"))))
  res <- .tg_frecuencia(f, "M4_employment", ag)
  expect_identical(res$grupos[[1]]$estado, "suprimida")
  expect_true("grupo_protege_opcion" %in% vapply(res$avisos, `[[`, "", "codigo"))
  # "_otros" suma dos ocultas (98 y 99), pero deja la opción 3 sola en el resto:
  # base - grupo - publicadas daría sus 2 casos.
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("98", "99"))))
  res <- .tg_frecuencia(f, "M4_employment", ag)
  expect_identical(res$grupos[[1]]$estado, "suprimida")
  celdas <- .tg_por_codigo(res$celdas)
  publicadas <- sum(vapply(Filter(function(c) c$estado != "suprimida", res$celdas), `[[`, 1L, "n"))
  expect_identical(res$base - 6L - publicadas, 2L)   # lo que el grupo habría despejado
  # Con las tres ocultas en el grupo, nada queda solo: se publica.
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("3", "98", "99"))))
  res <- .tg_frecuencia(f, "M4_employment", ag)
  expect_identical(res$grupos[[1]]$estado, "publicable")
  expect_identical(res$grupos[[1]]$n, 8L)
  expect_false("grupo_protege_opcion" %in% vapply(res$avisos, `[[`, "", "codigo"))
})

test_that("sin filtro, con una sola opción oculta en la tabla, el grupo se publica: la tabla ya la despejaba (P11)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  # En el total, 98 tiene 4 casos y es la única opción oculta de M4_employment.
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("trabaja_98", c("1", "98"))))
  res <- .tg_frecuencia(fuente, "M4_employment", ag)
  celdas <- .tg_por_codigo(res$celdas)
  expect_identical(celdas[["98"]]$estado, "suprimida")
  expect_identical(sum(vapply(res$celdas, function(c) c$estado == "suprimida", logical(1))), 1L)
  expect_identical(res$grupos[[1]]$estado, "publicable")
  # Lo que el grupo deja calcular es lo mismo que la tabla sola: base menos publicadas.
  publicadas <- sum(vapply(Filter(function(c) c$estado != "suprimida", res$celdas), `[[`, 1L, "n"))
  expect_identical(res$grupos[[1]]$n - celdas[["1"]]$n, res$base - publicadas)
})

test_that("la regla de despeje se repite hasta que ninguna parte queda con una sola oculta (unidad)", {
  minimo <- list(suprimir = 5L, insuficiente = 30L)
  #        a    b   c   d   e
  n <- c(40L, 30L, 2L, 3L, 3L)
  estado <- c("publicable", "publicable", "suprimida", "suprimida", "suprimida")
  # g1 = {a}, g2 = {d, e}: g2 deja a c sola en el resto y se oculta.
  st <- .tablero_grupos_estado(c(40L, 6L), list(1L, c(4L, 5L)), n, estado, 78L, minimo)
  expect_identical(st$estado, c("publicable", "suprimida"))
  expect_identical(st$protege, c(FALSE, TRUE))
  # Una sola oculta en la tabla: nada que proteger.
  st <- .tablero_grupos_estado(43L, list(c(1L, 3L)), n[c(1, 2, 4)], c("publicable", "publicable", "suprimida"),
                               73L, minimo)
  expect_identical(st$estado, "publicable")
  # Un grupo en 0 se publica como 0.
  st <- .tablero_grupos_estado(0L, list(integer(0)), n, estado, 78L, minimo)
  expect_identical(st$estado, "publicable")
})

# --- Fallos con su causa ---------------------------------------------------------------------

test_that("un grupo que cita un código que la pregunta no tiene falla con E_TABLERO_CONSULTA y la causa (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  ag <- .tg_agrupaciones(A7_trust = list(.tg_grupo("favorable", c("4", "5")), .tg_grupo("raro", c("1", "77"))))
  e <- .tg_error(.tg_frecuencia(fuente, "A7_trust", ag))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$variable, "A7_trust")
  expect_identical(e$details$agrupacion, "raro")
  expect_identical(e$details$codigo, "77")
  expect_true(all(c("1", "2", "3", "4", "5") %in% unlist(e$details$conocidos)))
  # Al publicar se validan todas, también las de preguntas que ningún bloque usa.
  e <- .tg_error(.tablero_agrupaciones_validar(fuente, .tg_agrupaciones(
    M3_edu = list(.tg_grupo("x", c("1", "9"))))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$codigo, "9")
  e <- .tg_error(.tablero_agrupaciones_validar(fuente, .tg_agrupaciones(
    no_existe = list(.tg_grupo("x", "1")))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$variable, "no_existe")
})

test_that("en una múltiple, suelta o cruzada, las agrupaciones no se calculan y se avisa (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  ag <- .tg_agrupaciones(D1_information = list(.tg_grupo("x", c("1", "2"))),
                         M4_employment = list(.tg_grupo("trabaja", c("1", "2"))))
  m <- .tablero_resolver_consulta(fuente, list(medida = "multiple", variables = list("D1_information")),
                                  agrupaciones = ag)
  expect_null(m$grupos)
  aviso <- Filter(function(a) identical(a$codigo, "agrupaciones_no_calculadas"), m$avisos)
  expect_length(aviso, 1L)
  expect_identical(unlist(aviso[[1]]$codigos), "x")
  # Un cruce de una múltiple tampoco; uno de una opción sí (test-dashboard-tablero-cruce-grupos.R).
  c <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("D1_information"), cruce = "M3_edu"),
                                  agrupaciones = ag)
  expect_null(c$grupos)
  expect_true("agrupaciones_no_calculadas" %in% vapply(c$avisos, `[[`, "", "codigo"))
  # Un ítem que pide la agrupación de una múltiple falla.
  e <- .tg_error(.tablero_resolver_consulta(fuente, list(medida = "conteo", items = list(
    list(id = "i1", medida = "multiple", variables = list("D1_information"), codigo = "x"))), agrupaciones = ag))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$item, "i1")
})

# --- Fila de cifras y estados -------------------------------------------------------------------

test_that("el ítem de una fila de cifras con el código de una agrupación se resuelve: el fixture del contrato (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  fx <- jsonlite::fromJSON(testthat::test_path("fixtures", "tablero", "documento-v1-completo.json"),
                           simplifyVector = FALSE)
  doc <- .tablero_normalizar(fx)
  b <- doc$paginas[[1]]$bloques[[1]]
  expect_identical(b$consulta$items[[3]]$codigo, "favorable")
  res <- .tablero_resolver_bloques(fuente, list(b), doc$cortes, NULL, doc$minimo_casos, pagina = doc$paginas[[1]],
                                   documento = doc)$b_cifras
  parte <- Filter(function(p) identical(p$clave, "i_confianza"), res$partes)[[1]]$resultado
  fav <- .tg_por_codigo(parte$grupos)[["favorable"]]
  # Las agrupaciones van por base (contrato E3 §15): las de la base de la fuente.
  suelta <- .tg_frecuencia(fuente, "A7_trust", doc$agrupaciones[[fuente$base]], filtros = doc$cortes)
  expect_identical(fav, .tg_por_codigo(suelta$grupos)[["favorable"]])
  expect_identical(fav$estado, "publicable")
  # Sin las agrupaciones del documento, el código no existe y falla con su causa.
  e <- .tg_error(.tablero_resolver_bloques(fuente, list(b), doc$cortes, NULL, doc$minimo_casos))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$codigo, "favorable")
})

test_that("los grupos son los mismos en todo estado, en el orden del documento (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  ag <- .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("98", "99")), .tg_grupo("trabaja", c("1", "2"))))
  fil <- list(variables = list("M5_district"), cruzar_dos = FALSE)
  ids <- function(r) vapply(r$grupos, `[[`, "", "codigo")
  for (cod in c("ate", "sjm", "olivos")) {
    r <- .tg_frecuencia(fuente, "M4_employment", ag, corte = list(list(variable = "M5_district", codigo = cod)),
                        filtros = fil)
    expect_identical(ids(r), c("_otros", "trabaja"), info = cod)
    # Ningún grupo publicado deja una sola opción oculta en su parte ni en el resto.
    oculta <- vapply(r$celdas, function(c) identical(c$estado, "suprimida"), logical(1))
    cods <- vapply(r$celdas, `[[`, "", "codigo")
    pub <- Filter(function(g) g$estado != "suprimida", r$grupos)
    if (sum(oculta) >= 2L && length(pub)) {
      for (g in pub) expect_false(sum(oculta[cods %in% unlist(g$codigos)]) == 1L, info = paste(cod, g$codigo))
    }
  }
})

# --- Cambios tras la revisión metodológica ---------------------------------------------------

test_that("un grupo con un valor de la base fuera del instrumento suma su fila sin código, nunca 0 (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  g <- fuente
  g$cache <- new.env(parent = emptyenv()); g$memoria <- NULL   # otra base: no comparte la caché de filas del total
  x <- as.character(g$data$A7_trust); x[1:40] <- "7"; g$data$A7_trust <- x
  res <- .tg_frecuencia(g, "A7_trust", .tg_agrupaciones(A7_trust = list(.tg_grupo("raro", "7"))))
  fila <- Filter(function(c) is.na(c$codigo), res$celdas)
  expect_length(fila, 1L)
  expect_identical(fila[[1]]$n, 40L)
  expect_identical(res$grupos[[1]]$n, 40L)
  expect_identical(res$grupos[[1]]$estado, "publicable")
  # Con una opción del instrumento: su fila con código más la fila sin código.
  res <- .tg_frecuencia(g, "A7_trust", .tg_agrupaciones(A7_trust = list(.tg_grupo("cinco_y_7", c("5", "7")))))
  expect_identical(res$grupos[[1]]$n, as.integer(sum(x %in% c("5", "7"))))
})

# --- Decisiones del dueño -----------------------------------------------------------------------

test_that("un grupo cuya suma solo admite un reparto de sus ocultas no se publica: 98 y 99 con Otros = 8", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  emp <- as.character(fuente$data$M4_employment)
  filas <- c(which(emp == "1")[1:40], which(emp == "2")[1:30], which(emp == "98")[1:4], which(emp == "99")[1:4])
  f <- .tg_con_filas(fuente, filas)
  res <- .tg_frecuencia(f, "M4_employment", .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("98", "99")))))
  celdas <- .tg_por_codigo(res$celdas)
  expect_identical(c(celdas[["98"]]$estado, celdas[["99"]]$estado), c("suprimida", "suprimida"))
  expect_identical(res$grupos[[1]]$estado, "suprimida")
  expect_true("grupo_protege_opcion" %in% vapply(res$avisos, `[[`, "", "codigo"))
  # No oculta opciones de más.
  expect_identical(celdas[["1"]]$estado, "publicable")
  expect_identical(celdas[["2"]]$estado, "publicable")
  # Dos ocultas que suman 2 (1 y 1) tampoco; las que suman 6 (3 y 3, o 2 y 4) sí se publican.
  f1 <- .tg_con_filas(fuente, c(which(emp == "1")[1:40], which(emp == "2")[1:30], which(emp == "98")[1], which(emp == "99")[1]))
  expect_identical(.tg_frecuencia(f1, "M4_employment", .tg_agrupaciones(
    M4_employment = list(.tg_grupo("_otros", c("98", "99")))))$grupos[[1]]$estado, "suprimida")
})

test_that("un grupo oculto con filtro no se despeja como total menos las demás categorías (acnur_acg)", {
  sid <- .tg_abrir()
  fuente <- .t_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district", "M3_edu"), cruzar_dos = TRUE)
  ext <- list(.tg_grupo("favorable", c("4", "5")), .tg_grupo("desfavorable", c("1", "2")))
  fugas <- character(0)
  for (v in c("A1_leg", "A2_leg_inv", "A3_int", "A7_trust", "B1_coex", "B4_dist_inv")) {
    ag <- .tablero_norm_agrupaciones(stats::setNames(list(ext), v))
    t0 <- .tg_frecuencia(fuente, v, ag, filtros = fil)
    for (fv in c("M5_district", "M3_edu")) {
      hs <- lapply(.t_categorias(fuente, fv), function(k)
        .tg_frecuencia(fuente, v, ag, corte = list(list(variable = fv, codigo = k)), filtros = fil))
      if (any(vapply(hs, function(h) !length(h$grupos), logical(1)))) next
      for (gi in seq_along(t0$grupos)) {
        if (identical(t0$grupos[[gi]]$estado, "suprimida")) next
        est <- vapply(hs, function(h) h$grupos[[gi]]$estado, "")
        if (sum(est == "suprimida") == 1L) fugas <- c(fugas, paste(v, fv, t0$grupos[[gi]]$codigo))
      }
    }
  }
  expect_identical(fugas, character(0))
})

test_that("un extremo de escala exige que Analítica tenga la lista por ordinal; Otros y las uniones no (acnur_acg)", {
  sid <- .tg_abrir()
  # La escala se declara solo en Analítica (decisión de Gonzalo del 2026-12-10): sin la lista entre sus ordinales,
  # no hay extremos.
  sin <- .tablero_fuente(sid)
  sin$ordinal_lists <- setdiff(as.character(sin$ordinal_lists), "likert")
  ext <- .tg_agrupaciones(A7_trust = list(.tg_grupo("favorable", c("4", "5"))))
  e <- .tg_error(.tg_frecuencia(sin, "A7_trust", ext))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$agrupacion, "favorable")
  expect_identical(e$details$lista, "likert")
  # Al publicar también.
  expect_identical(.tg_error(.tablero_agrupaciones_validar(sin, ext))$code, "E_TABLERO_CONSULTA")
  # Ordinal en Analítica, se calcula; "Otros" no la necesita.
  expect_identical(.tg_frecuencia(.tablero_fuente(sid), "A7_trust", ext)$grupos[[1]]$codigo, "favorable")
  otros <- .tg_agrupaciones(M4_employment = list(.tg_grupo("_otros", c("98", "99"))))
  expect_identical(.tg_frecuencia(sin, "M4_employment", otros)$grupos[[1]]$codigo, "_otros")
})
