# La base de cada grupo de una comparación se publica siempre (decisión del dueño,
# 2026-11-23, "Publica todas la base de cada grupo"; dashboard_tablero_modo.R).
#
# Lo que fija este archivo:
#   1. En modo aviso sin `mostrar_casos`, toda celda (y agrupación) de un segmento trae
#      `denominador` = la base de su segmento, la misma en todas las celdas del segmento
#      e igual a la que publica con `mostrar_casos`; `n` sigue null. Vale para el cruce
#      de una opción y de una múltiple, el promedio por segmento, las partes de un mapa
#      de calor de varias preguntas y la consulta comparada de una escena.
#   2. Un resultado sin segmentos no cambia: sin `n` ni `denominador`, su base en `base`.
#   3. Un segmento sin casos publica base 0 y ninguna cifra.
#   4. El modo estricto no cambia: el resultado completo con filtro es el mismo que con
#      la regla anterior, y una celda suprimida sigue sin valor, sin n y sin denominador.
#   5. Paridad con Cruces de Analítica: la base de cada segmento es la de la columna.
#   6. El paquete trae la base por segmento en datos/<pagina>, datos/_recorridos/<r> y
#      escena~<escena>.json, y ningún `n`.
#   7. Una escena no compara por una pregunta excluida, y el paquete nunca lista una
#      pregunta excluida en `indice.json > listas`.

source("setup-load-all.R")

.tbg_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tbg_bloque <- function(id, fila, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 3L), consulta = consulta)
}

.TBG_CON_SEGMENTO <- c("cruce_f", "cruce_m", "prom_s", "calor", "comparada")
.TBG_SIN_SEGMENTO <- c("trust", "prom", "edad")

.tbg_doc <- function(proteccion = NULL, mostrar_casos = NULL) {
  comparada <- .tablero_consulta_comparada(list(medida = "frecuencia", variables = list("A7_trust")), "E2_sex")
  doc <- list(
    cortes = list(variables = list("M5_district", "E2_sex", "M3_edu"), cruzar_dos = FALSE),
    escalas = list(confirmadas = list("likert"), descartadas = list()),
    agrupaciones = list(A1_leg = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))),
    paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
      .tbg_bloque("cruce_f", 0L, "cruce", list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex")),
      .tbg_bloque("cruce_m", 3L, "cruce", list(medida = "cruce", variables = list("D1_information"), cruce = "E2_sex")),
      .tbg_bloque("prom_s", 6L, "cruce", list(medida = "promedio", variables = list("A7_trust"), cruce = "E2_sex")),
      .tbg_bloque("calor", 9L, "mapa_calor", list(medida = "cruce", variables = list("A1_leg", "A7_trust"), cruce = "M3_edu")),
      .tbg_bloque("comparada", 12L, "cruce", comparada),
      .tbg_bloque("trust", 15L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))),
      .tbg_bloque("prom", 18L, "cifra", list(medida = "promedio", variables = list("A7_trust"))),
      .tbg_bloque("edad", 21L, "cifra", list(medida = "media", variables = list("E1_age")))))))
  if (!is.null(proteccion)) doc$proteccion <- proteccion
  if (!is.null(mostrar_casos)) doc$mostrar_casos <- mostrar_casos
  doc
}

.tbg_resolver <- function(sid, doc, corte = NULL, ids = c(.TBG_CON_SEGMENTO, .TBG_SIN_SEGMENTO)) {
  rev <- .tablero_leer(session_get(sid))$revision
  .tablero_guardar(sid, doc, rev)
  .tablero_resolver_documento(sid, ids, corte)$resultados
}

# Resultados simples de un resultado (él mismo o sus partes).
.tbg_hojas <- function(r) if (length(r$partes)) lapply(r$partes, `[[`, "resultado") else list(r)

.tbg_seg <- function(c) {
  s <- c$segmento_codigo
  if (length(s) == 1L && !is.na(s) && nzchar(s)) s else NA_character_
}

# Base de cada segmento: segmento -> denominadores distintos de sus celdas y agrupaciones.
.tbg_bases <- function(hoja) {
  celdas <- c(hoja$celdas, hoja$grupos %||% list())
  segs <- vapply(celdas, .tbg_seg, "")
  out <- list()
  for (s in unique(segs[!is.na(segs)])) {
    out[[s]] <- unique(vapply(celdas[!is.na(segs) & segs == s], function(c) as.integer(c$denominador %||% NA_integer_), 1L))
  }
  out
}

test_that("modo aviso sin mostrar_casos: cada segmento publica su base, la misma que con mostrar_casos; n sigue null (acnur_acg)", {
  sid <- .tbg_abrir()
  sin <- .tbg_resolver(sid, .tbg_doc())
  con <- .tbg_resolver(sid, .tbg_doc(mostrar_casos = TRUE))
  segmentos <- 0L
  for (id in .TBG_CON_SEGMENTO) {
    hs <- .tbg_hojas(sin[[id]]); hc <- .tbg_hojas(con[[id]])
    expect_identical(length(hs), length(hc), info = id)
    expect_gt(length(hs), 0L)
    for (k in seq_along(hs)) {
      b_sin <- .tbg_bases(hs[[k]]); b_con <- .tbg_bases(hc[[k]])
      expect_gt(length(b_sin), 1L)
      expect_identical(b_sin, b_con, info = id)
      for (s in names(b_sin)) {
        expect_length(b_sin[[s]], 1L)                       # la misma base en todas las celdas del segmento
        expect_false(is.na(b_sin[[s]]), info = paste(id, s))
        segmentos <- segmentos + 1L
      }
      for (c in c(hs[[k]]$celdas, hs[[k]]$grupos %||% list())) expect_true(is.na(c$n), info = paste(id, c$codigo))
    }
  }
  expect_gt(segmentos, 10L)
  # El promedio por segmento: la base es la del promedio (casos con respuesta sustantiva).
  for (c in sin$prom_s$celdas) {
    par <- Filter(function(x) identical(x$segmento_codigo, c$segmento_codigo), con$prom_s$celdas)[[1]]
    expect_identical(c$denominador, par$n)
  }
  # La múltiple: base de personas (quienes marcaron al menos una), no de menciones.
  for (s in names(.tbg_bases(sin$cruce_m))) {
    en_s <- Filter(function(x) identical(.tbg_seg(x), s), con$cruce_m$celdas)
    menciones <- sum(vapply(en_s, `[[`, integer(1), "n"))
    base <- en_s[[1]]$denominador
    expect_true(base <= menciones || menciones == 0L, info = s)
    expect_true(all(vapply(en_s, `[[`, integer(1), "n") <= base), info = s)
  }
})

test_that("un resultado sin segmentos no cambia: sin n ni denominador, la base en base (acnur_acg)", {
  sid <- .tbg_abrir()
  sin <- .tbg_resolver(sid, .tbg_doc())
  for (id in .TBG_SIN_SEGMENTO) {
    r <- sin[[id]]
    expect_true(is.integer(r$base) && r$base > 0L, info = id)
    for (c in c(r$celdas, r$grupos %||% list())) {
      expect_true(is.na(c$n) && is.na(c$denominador), info = paste(id, c$codigo))
    }
  }
})

test_that("un segmento sin casos publica base 0 y ninguna cifra (acnur_acg)", {
  sid <- .tbg_abrir()
  doc <- .tbg_doc()
  vistas <- 0L
  for (cat in c("ate", "chorrillos", "olivos", "sjl", "sjm", "smp")) {
    r <- .tbg_resolver(sid, doc, list(list(variable = "M5_district", codigo = cat)), ids = "cruce_f")$cruce_f
    for (s in names(b <- .tbg_bases(r))) {
      if (!identical(b[[s]], 0L)) next
      vistas <- vistas + 1L
      for (c in Filter(function(x) identical(.tbg_seg(x), s), r$celdas)) {
        expect_true(isTRUE(c$sin_casos))
        expect_true(is.na(c$valor))
        expect_identical(c$denominador, 0L)
        expect_true(is.na(c$n))
      }
    }
  }
  expect_gt(vistas, 0L)
})

test_that("modo estricto: el resultado completo con filtro no cambia y la celda suprimida sigue sin cifras (acnur_acg)", {
  sid <- .tbg_abrir()
  doc <- .tbg_doc(proteccion = "estricta")
  corte <- list(list(variable = "M5_district", codigo = "smp"))
  ids <- c("cruce_f", "cruce_m", "prom_s", "calor", "comparada", "trust")
  ahora <- .tbg_resolver(sid, doc, corte, ids)
  # La regla anterior: `n` y `denominador` fuera de toda celda sin `mostrar_casos`.
  .tablero_cache_invalidar(sid)
  antes <- local({
    local_mocked_bindings(.tablero_modo_sin_casos = function(celdas) {
      lapply(celdas %||% list(), function(c) { c$n <- NA_integer_; c$denominador <- NA_integer_; c })
    })
    .tablero_resolver_documento(sid, ids, corte)$resultados
  })
  expect_identical(ahora, antes)
  suprimidas <- 0L
  for (id in ids) for (h in .tbg_hojas(ahora[[id]])) for (c in h$celdas) {
    if (!identical(c$estado, "suprimida")) next
    suprimidas <- suprimidas + 1L
    expect_true(is.na(c$valor) && is.na(c$n) && is.na(c$denominador), info = paste(id, c$codigo, c$segmento_codigo))
  }
  expect_gt(suprimidas, 0L)
})

test_that("paridad con Cruces de Analítica: la base de cada segmento es la de su columna (acnur_acg)", {
  sid <- .tbg_abrir()
  # Cruces de Analítica solo cruza por las variables configuradas.
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "E2_sex"))
  .analitica_config_set(sid, cfg)
  sin <- .tbg_resolver(sid, .tbg_doc(), ids = c("cruce_f", "cruce_m"))
  pares <- list(cruce_f = c("A1_leg", "E2_sex"), cruce_m = c("D1_information", "E2_sex"))
  comparadas <- 0L
  for (id in names(pares)) {
    prev <- analitica_cruces_preview(sid, variables = pares[[id]][[1]], cruces = pares[[id]][[2]])
    tabla <- prev$tablas[[1]]
    cols <- Filter(function(cz) identical(cz$variable, pares[[id]][[2]]), tabla$cruces)[[1]]$columnas
    bases <- .tbg_bases(sin[[id]])
    expect_setequal(names(bases), vapply(cols, `[[`, "", "codigo"))
    for (col in cols) {
      expect_identical(bases[[col$codigo]], as.integer(col$base_n), info = paste(id, col$codigo))
      comparadas <- comparadas + 1L
    }
  }
  expect_gt(comparadas, 3L)
})

# --- Paquete ------------------------------------------------------------------------------

.tbg_doc_paquete <- function(mostrar_casos = FALSE) {
  doc <- .tbg_doc(mostrar_casos = mostrar_casos)
  doc$cortes <- list(variables = list("M5_district"), cruzar_dos = FALSE)
  doc$paginas[[1]]$bloques <- doc$paginas[[1]]$bloques[c(1L, 2L, 3L, 6L)]   # cruce_f, cruce_m, prom_s, trust
  doc$recorridos <- list(list(id = "r1", nombre = "Gerencia",
    graficos = list(list(id = "g_cruce", tipo = "cruce",
                         consulta = list(medida = "cruce", variables = list("A1_leg"), cruce = "M3_edu"))),
    pasos = list(
      list(id = "e_propio", encuadre = list(pagina = NULL, bloques = list(list(bloque = "g_cruce", lado = NULL, filtro = list())),
                                            principal = NULL),
           composicion = "uno-ancho", elementos = list(), estado = list(), nota = ""),
      list(id = "e_comparar", encuadre = list(pagina = "p1", bloques = list(list(bloque = "trust", lado = NULL, filtro = list())),
                                              principal = NULL),
           composicion = "uno-ancho", elementos = list(), estado = list(comparar = "E2_sex"), nota = ""))))
  doc
}

# Por archivo, bloque y segmento: la base que publica cada celda con segmento; y los
# hallazgos de `n` no nulo o de `denominador` en una celda sin segmento.
.tbg_recorrer <- function(x, ruta, acc) {
  if (!is.list(x)) return(acc)
  if (!is.null(names(x)) && all(c("codigo", "estado") %in% names(x)) && "valor" %in% names(x)) {
    seg <- .tbg_seg(x)
    if (!is.null(x$n)) acc$con_n <- c(acc$con_n, ruta)
    if (is.na(seg)) {
      if (!is.null(x$denominador)) acc$den_sin_segmento <- c(acc$den_sin_segmento, ruta)
    } else {
      clave <- paste(sub("/celdas/.*$|/grupos/.*$", "", ruta), seg, sep = "#")
      acc$bases[[clave]] <- unique(c(acc$bases[[clave]], as.integer(x$denominador %||% NA_integer_)))
    }
    return(acc)
  }
  for (i in seq_along(x)) acc <- .tbg_recorrer(x[[i]], paste0(ruta, "/", names(x)[i] %||% i), acc)
  acc
}

# `recorrido = NULL` arma el dashboard, que no lleva recorridos; con el id de un recorrido arma ese recorrido solo.
.tbg_paquete <- function(sid, doc, destino, recorrido = NULL) {
  rev <- .tablero_leer(session_get(sid))$revision
  .tablero_guardar(sid, doc, rev)
  .tablero_paquete_armar(sid, destino, recorrido = recorrido)
  acc <- list(con_n = character(0), den_sin_segmento = character(0), bases = list())
  for (f in list.files(file.path(destino, "datos"), pattern = "\\.json$", recursive = TRUE)) {
    acc <- .tbg_recorrer(.tablero_paquete_leer(file.path(destino, "datos", f)), f, acc)
  }
  acc$destino <- destino
  acc
}

test_that("paquete en modo aviso: la base de cada segmento viaja en las páginas, los recorridos y las escenas; ningún n (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tbg_abrir()
  # El dashboard trae las páginas y ningún recorrido.
  tablero <- .tbg_paquete(sid, .tbg_doc_paquete(), file.path(withr::local_tempdir(), "tablero"))
  expect_identical(tablero$con_n, character(0))
  expect_identical(tablero$den_sin_segmento, character(0))
  expect_true(any(startsWith(names(tablero$bases), "p1/")))
  expect_false(any(startsWith(names(tablero$bases), "_recorridos/")))
  # El recorrido r1, publicado aparte, trae las páginas, el recorrido y sus escenas.
  sin <- .tbg_paquete(sid, .tbg_doc_paquete(), file.path(withr::local_tempdir(), "sin"), recorrido = "r1")
  expect_identical(sin$con_n, character(0))
  expect_identical(sin$den_sin_segmento, character(0))
  claves <- names(sin$bases)
  expect_true(any(startsWith(claves, "p1/")))
  expect_true(any(startsWith(claves, "_recorridos/r1/todos.json")))
  expect_true(any(startsWith(claves, "_recorridos/r1/escena~e_comparar.json")))
  for (k in claves) {
    expect_length(sin$bases[[k]], 1L)
    expect_false(is.na(sin$bases[[k]]), info = k)
  }
  # Discriminante: con mostrar_casos el mismo paquete publica las mismas bases, y sí trae n.
  con <- .tbg_paquete(sid, .tbg_doc_paquete(mostrar_casos = TRUE), file.path(withr::local_tempdir(), "con"),
                      recorrido = "r1")
  expect_gt(length(con$con_n), 0L)
  expect_identical(sin$bases[sort(claves)], con$bases[sort(names(con$bases))])
})

# --- Preguntas excluidas -----------------------------------------------------------------

test_that("una escena que compara por una pregunta excluida se avisa y detiene el armado (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tbg_abrir()
  doc <- .tbg_doc_paquete()
  doc$excluidas <- list("E2_sex")
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  rev <- .tablero_recorridos_revision(sid)
  avisos <- unlist(lapply(rev$recorridos, function(r) lapply(r$pasos, function(p) {
    lapply(p$avisos, function(a) paste(p$paso, a$codigo, a$motivo %||% "", a$valor %||% "", sep = "|"))
  })))
  expect_true("e_comparar|comparar_no_aplica|excluida|E2_sex" %in% avisos)
  paso <- Filter(function(p) identical(p$paso, "e_comparar"), rev$recorridos[[1]]$pasos)[[1]]
  aviso <- Filter(function(a) identical(a$motivo, "excluida"), paso$avisos)[[1]]
  expect_match(aviso$mensaje, "E2_sex", fixed = TRUE)
  e <- tryCatch(.tablero_paquete_armar(sid, file.path(withr::local_tempdir(), "p"), recorrido = "r1"),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  # El dashboard no lleva el recorrido, así que su escena no detiene el armado del dashboard.
  indice <- .tablero_paquete_armar(sid, file.path(withr::local_tempdir(), "tablero"))
  expect_null(indice$entrega)
  # Sin la exclusión, la misma escena no tiene avisos.
  doc$excluidas <- list()
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  expect_identical(.tablero_recorridos_revision(sid)$total, 0L)
})

test_that("el paquete no lista ninguna pregunta excluida en indice.json, aunque un bloque la use (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tbg_abrir()
  doc <- .tbg_doc_paquete()
  doc$recorridos <- list()
  doc$excluidas <- list("E2_sex", "A1_leg")
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  indice <- .tablero_paquete_leer(file.path(destino, "indice.json"))
  listadas <- vapply(indice$listas, `[[`, "", "variable")
  expect_false(any(c("E2_sex", "A1_leg") %in% listadas))
  expect_true("A7_trust" %in% listadas)
  # La defensa también rige sobre el documento directo, con "comparar por" de una escena.
  fuente <- .tablero_fuente(sid)
  directo <- list(cortes = list(variables = list()), paginas = list(), excluidas = list("E2_sex"),
                  minimo_casos = list(suprimir = 5L, insuficiente = 30L),
                  recorridos = list(list(pasos = list(list(estado = list(comparar = "E2_sex"))))))
  expect_false("E2_sex" %in% vapply(.tablero_paquete_listas(fuente, directo), `[[`, "", "variable"))
  directo$excluidas <- list()
  expect_true("E2_sex" %in% vapply(.tablero_paquete_listas(fuente, directo), `[[`, "", "variable"))
})
