# Protección del grupo vecino (decisión D7 del dueño, 2026-12-08; dashboard_tablero_grupo_vecino.R).
#
# Lo que fija este archivo, con protección estricta:
#   1. La regla de un juego de grupos: con el total publicado y un solo grupo oculto con casos, se oculta además
#      el visible de menor base; con dos ocultos no se oculta nada más; un grupo sin casos no dispara la regla.
#   2. En un cruce y en un promedio por grupo (acnur_acg, E2_sex: 640, 641 y 2 casos) la columna de 2 casos
#      arrastra a la de 640: sus celdas van suprimidas, sin n ni denominador, y el total sigue a la vista.
#      Un cruce sin grupo pequeño (M3_edu) no cambia.
#   3. En el índice del paquete y en el HTML único, `casos_por_estado` no trae la base de los grupos ocultos y
#      ningún estado oculto sale restando de los publicados.
#   4. En modo aviso no se oculta nada.
#   5. Decisión A: el estado oculto lo es en todo el tablero. Con E2_sex = 1 (Hombre, 640) oculto, la frecuencia
#      filtrada por Hombre, el bloque Cifra de casos con ese filtro, la fila Hombre de la frecuencia de sexo, los
#      pares Hombre con otro filtro y el archivo de datos del paquete de ese estado no publican ninguna cifra.

source("setup-load-all.R")

.tgv_abrir <- function(envir = parent.frame()) {
  ruta <- system.file("reference_projects", "acnur_acg", "acnur_acg.pulso", package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_acg", "acnur_acg.pulso")
  testthat::skip_if_not(file.exists(ruta), "sin el proyecto acnur_acg")
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tgv_bloque <- function(id, fila, consulta, tipo = "cruce") {
  list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 3L), consulta = consulta)
}

.tgv_doc <- function(proteccion = "estricta") list(
  proteccion = proteccion,
  cortes = list(variables = list("E2_sex", "M3_edu"), cruzar_dos = TRUE),
  escalas = list(confirmadas = list("likert"), descartadas = list()),
  paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
    .tgv_bloque("sexo", 0L, list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex")),
    .tgv_bloque("prom", 3L, list(medida = "promedio", variables = list("A7_trust"), cruce = "E2_sex")),
    .tgv_bloque("edu", 6L, list(medida = "cruce", variables = list("A7_trust"), cruce = "M3_edu"))))))

.tgv_guardar <- function(sid, doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)

# Columnas de un resultado que no publican su base (todas sus celdas suprimidas).
.tgv_ocultas <- function(r) {
  segs <- vapply(r$celdas, function(c) as.character(c$segmento_codigo), "")
  est <- vapply(r$celdas, `[[`, "", "estado")
  sort(unique(segs[!segs %in% segs[est != "suprimida"]]))
}

# --- 1. La regla ------------------------------------------------------------------------------------------------

test_that("un grupo pequeño oculto arrastra al visible de menor base; dos no arrastran a ninguno", {
  # 640, 641 y 2: el de 2 casos está oculto y se oculta además el de 640.
  expect_identical(.tablero_grupo_vecino_elegir(c(640L, 641L, 2L), c(FALSE, FALSE, TRUE), TRUE), 1L)
  # Dos ocultos con casos: la resta solo da su suma.
  expect_true(is.na(.tablero_grupo_vecino_elegir(c(100L, 3L, 2L), c(FALSE, TRUE, TRUE), TRUE)))
  # Un grupo sin casos no dispara la regla (como una celda en 0).
  expect_true(is.na(.tablero_grupo_vecino_elegir(c(10L, 20L, 0L), c(FALSE, FALSE, TRUE), TRUE)))
  # Sin ningún oculto, nada.
  expect_true(is.na(.tablero_grupo_vecino_elegir(c(10L, 20L, 30L), c(FALSE, FALSE, FALSE), TRUE)))
  # Total oculto y todos los grupos a la vista: sumarían el total, se oculta el de menor base.
  expect_identical(.tablero_grupo_vecino_elegir(c(10L, 20L, 30L), c(FALSE, FALSE, FALSE), FALSE), 1L)
  # Un grupo que no entra al juego (NA) no se elige.
  expect_identical(.tablero_grupo_vecino_elegir(c(NA, 50L, 3L), c(FALSE, FALSE, TRUE), TRUE), 2L)
})

test_that("en un resultado con segmento se oculta exactamente una columna más y el total queda", {
  celda <- function(seg, cod, n, den, estado = "publicable") {
    list(codigo = cod, etiqueta = cod, segmento_codigo = seg, segmento_etiqueta = seg,
         valor = if (estado == "publicable") n / den else NA_real_,
         n = if (estado == "suprimida") NA_integer_ else n, denominador = if (estado == "suprimida") NA_integer_ else den,
         estado = estado)
  }
  minimo <- list(suprimir = 5L, insuficiente = 30L)
  out <- list(base = 150L, celdas = list(
    celda("a", "1", 30L, 60L), celda("a", "2", 30L, 60L),
    celda("b", "1", 40L, 87L), celda("b", "2", 47L, 87L),
    celda("c", "1", NA, NA, "suprimida"), celda("c", "2", NA, NA, "suprimida")),
    grupos = list(celda("a", "g", 60L, 60L), celda("b", "g", 87L, 87L), celda("c", "g", NA, NA, "suprimida")))
  bases <- c(a = 60L, b = 87L, c = 3L)
  r <- .tablero_grupo_vecino_resultado(out, bases, minimo)
  expect_identical(.tgv_ocultas(r), c("a", "c"))
  for (c in Filter(function(c) identical(c$segmento_codigo, "a"), c(r$celdas, r$grupos))) {
    expect_identical(c$estado, "suprimida")
    expect_true(is.na(c$n) && is.na(c$denominador) && is.na(c$valor))
  }
  expect_identical(r$base, 150L)
  expect_identical(r$celdas[3:4], out$celdas[3:4])
  # Con dos columnas pequeñas no se oculta ninguna más.
  out2 <- out
  out2$celdas[3:4] <- list(celda("b", "1", NA, NA, "suprimida"), celda("b", "2", NA, NA, "suprimida"))
  expect_identical(.tablero_grupo_vecino_resultado(out2, c(a = 60L, b = 4L, c = 3L), minimo), out2)
  # Sin total publicado no hay resta.
  out3 <- out; out3$base <- NA_integer_
  expect_identical(.tablero_grupo_vecino_resultado(out3, bases, minimo), out3)
})

test_that("en las líneas de estados, un total oculto oculta a sus hijos y un oculto sin respuestas cuenta con casos", {
  # Raíz (1) con tres hijos (2, 3, 4) y el hijo 2 partido en dos (5, 6).
  lineas <- list(list(padre = 1L, hijos = 2:4), list(padre = 2L, hijos = 5:6))
  bases <- c(1283L, 640L, 641L, 2L, 300L, 340L)
  ocultos <- .tablero_grupo_vecino_lineas(lineas, bases, bases < 5L)
  # El de 2 arrastra al de 640, y el de 640 a sus dos partes.
  expect_identical(ocultos, c(FALSE, TRUE, FALSE, TRUE, TRUE, TRUE))
  # Un estado oculto por su filtro con 0 respuestas a la pregunta sigue contando como oculto con casos: el lector no
  # ve su base. Con dos ocultos no se oculta nada más.
  b2 <- c(1283L, 640L, 641L, 0L, 300L, 340L)
  forzado <- c(FALSE, TRUE, FALSE, TRUE, FALSE, FALSE)
  expect_identical(.tablero_grupo_vecino_lineas(lineas, b2, forzado | b2 < 5L, forzado | b2 > 0L),
                   c(FALSE, TRUE, FALSE, TRUE, TRUE, TRUE))
  # Un grupo sin casos que no está oculto por su filtro no dispara la regla: solo él queda sin base.
  expect_identical(.tablero_grupo_vecino_lineas(lineas, b2, b2 < 5L), c(FALSE, FALSE, FALSE, TRUE, FALSE, FALSE))
})

# --- 2. Cruce y promedio por grupo ------------------------------------------------------------------------------

test_that("cruce y promedio por E2_sex en estricto: la columna de 2 casos oculta además la de 640 (acnur_acg)", {
  sid <- .tgv_abrir()
  .tgv_guardar(sid, .tgv_doc())
  res <- .tablero_resolver_documento(sid, c("sexo", "prom", "edu"), NULL)$resultados
  sexo <- res$sexo
  expect_identical(.tgv_ocultas(sexo), c("1", "3"))
  expect_identical(sexo$base, 1283L)
  for (c in Filter(function(c) identical(c$segmento_codigo, "1"), sexo$celdas)) {
    expect_true(is.na(c$n) && is.na(c$denominador) && is.na(c$valor), info = c$codigo)
  }
  # La columna 2 publica su base, la misma en toda celda visible.
  den2 <- unique(vapply(Filter(function(c) identical(c$segmento_codigo, "2") && c$estado != "suprimida", sexo$celdas),
                        function(c) as.integer(c$denominador), integer(1)))
  expect_identical(den2, 641L)
  # Promedio por grupo: ninguna columna con base sola entre las ocultas.
  expect_true(all(c("1", "3") %in% .tgv_ocultas(res$prom)))
  # Sin grupo pequeño (M3_edu: 58, 597 y 628) ninguna columna se oculta entera.
  expect_length(.tgv_ocultas(res$edu), 0L)
  expect_identical(res$edu$base, 1283L)
})

test_that("en modo aviso el cruce publica todas las columnas (acnur_acg)", {
  sid <- .tgv_abrir()
  .tgv_guardar(sid, .tgv_doc("aviso"))
  r <- .tablero_resolver_documento(sid, "sexo", NULL)$resultados$sexo
  expect_length(.tgv_ocultas(r), 0L)
  expect_true(all(vapply(r$celdas, `[[`, "", "estado") == "publicable"))
})

# --- 3. Índice del paquete y HTML único ------------------------------------------------------------------------

.tgv_visor <- function() {
  d <- tempfile("tgv_visor_")
  dir.create(d)
  writeLines(c("<!doctype html>", '<html lang="es">', "  <head>", '    <meta charset="UTF-8" />', "    <title>Tablero</title>",
               '    <script defer src="./visor.js"></script>', '    <link rel="stylesheet" href="./visor.css">',
               "  </head>", "  <body>", '    <div id="visor"></div>', "  </body>", "</html>"),
             file.path(d, "index.html"))
  writeLines("(function(){window.__visor='listo';})();", file.path(d, "visor.js"))
  writeLines(".visor{color:#222}", file.path(d, "visor.css"))
  list(dir = d, archivos = sort(list.files(d, recursive = TRUE)))
}

.tgv_casos <- function(cpe) {
  stats::setNames(vapply(cpe, function(e) if (is.null(e$casos)) NA_integer_ else as.integer(e$casos), integer(1)),
                  vapply(cpe, `[[`, "", "estado"))
}

test_that("el índice del paquete y el HTML único no traen la base de los grupos ocultos (acnur_acg)", {
  sid <- .tgv_abrir()
  visor <- .tgv_visor()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)
  .tgv_guardar(sid, .tgv_doc())
  dir <- withr::local_tempdir()
  carpeta <- file.path(dir, "paquete")
  .tablero_paquete_armar(sid, carpeta)
  ix <- .tablero_paquete_leer(file.path(carpeta, "indice.json"))
  casos <- .tgv_casos(ix$resumen$casos_por_estado)
  # El total queda; el grupo de 2 casos y su vecino de 640 van sin cifra; el de 641 se publica.
  expect_identical(unname(casos[["todos.json"]]), 1283L)
  expect_identical(unname(casos[["todos.json"]]), as.integer(ix$resumen$casos))
  expect_true(is.na(casos[["E2_sex=3.json"]]))
  expect_true(is.na(casos[["E2_sex=1.json"]]))
  expect_identical(unname(casos[["E2_sex=2.json"]]), 641L)
  # M3_edu no tiene grupo pequeño en la raíz: sus tres categorías se publican.
  expect_false(anyNA(casos[c("M3_edu=1.json", "M3_edu=2.json", "M3_edu=3.json")]))

  # Ningún estado oculto sale de lo publicado: cada juego (padre = suma de sus hijos) como ecuación.
  cortes <- lapply(ix$resumen$casos_por_estado, `[[`, "corte")
  juegos <- .tablero_red_lineas(cortes, list())   # dashboard_tablero_auditoria.R
  ocultos <- which(is.na(casos))
  A <- do.call(rbind, lapply(juegos, function(g) {
    fila <- numeric(length(casos)); fila[g$hijos] <- 1; fila[[g$padre]] <- -1
    fila[ocultos]
  }))
  determinados <- .tablero_auditoria_determinadas(A[rowSums(abs(A)) > 0, , drop = FALSE])   # dashboard_tablero_auditoria.R
  expect_false(any(determinados), info = paste(names(casos)[ocultos][determinados], collapse = ", "))

  # El HTML único lleva el mismo índice: los mismos estados sin cifra.
  html <- file.path(dir, "tablero.html")
  .tablero_html_unico_escribir(carpeta, html, visor)
  d <- .tablero_html_capturas(.tablero_html_texto(.tablero_html_bytes(html)), .TABLERO_HTML_RE_DATO)
  bloque <- jsonlite::fromJSON(.tablero_html_unico_desescapar(d$contenido[[which(d$ruta == "indice.json")]]),
                               simplifyVector = FALSE)
  expect_identical(.tgv_casos(bloque$resumen$casos_por_estado), casos)
})

test_that("en modo aviso el índice publica los casos de todos los estados (acnur_acg)", {
  sid <- .tgv_abrir()
  doc <- .tgv_doc("aviso")
  doc$paginas[[1]]$bloques <- doc$paginas[[1]]$bloques[1]
  .tgv_guardar(sid, doc)
  carpeta <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, carpeta)
  casos <- .tgv_casos(.tablero_paquete_leer(file.path(carpeta, "indice.json"))$resumen$casos_por_estado)
  expect_identical(unname(casos[c("E2_sex=1.json", "E2_sex=2.json", "E2_sex=3.json")]), c(640L, 641L, 2L))
})

# --- 5. Decisión A: el estado oculto en todo el tablero -----------------------------------------------------------

.tgv_doc_a <- function(proteccion = "estricta") {
  d <- .tgv_doc(proteccion)
  d$paginas[[1]]$bloques <- c(d$paginas[[1]]$bloques, list(
    .tgv_bloque("trust", 9L, list(medida = "frecuencia", variables = list("A7_trust")), "barras"),
    .tgv_bloque("casos", 12L, list(medida = "conteo", variables = list()), "cifra"),
    .tgv_bloque("sexo_frec", 15L, list(medida = "frecuencia", variables = list("E2_sex")), "barras")))
  d
}

test_that("con Hombre oculto, ningún bloque filtrado por Hombre publica cifras (acnur_acg)", {
  sid <- .tgv_abrir()
  .tgv_guardar(sid, .tgv_doc_a())
  ids <- c("trust", "casos", "prom")
  hombre <- .tablero_resolver_documento(sid, ids, list(list(variable = "E2_sex", codigo = "1")))$resultados
  for (id in ids) {
    r <- hombre[[id]]
    expect_true(is.na(r$base), info = id)
    expect_true(all(vapply(r$celdas, `[[`, "", "estado") == "suprimida"), info = id)
    expect_true(all(vapply(r$celdas, function(c) is.na(c$n) && is.na(c$valor) && is.na(c$denominador), logical(1))),
                info = id)
    expect_true("estado_protege_otro" %in% vapply(r$avisos, `[[`, "", "codigo"), info = id)
    expect_false("base_suprimida" %in% vapply(r$avisos, `[[`, "", "codigo"), info = id)
  }
  # El bloque Cifra de casos con Hombre: la celda va sin cifra.
  expect_length(hombre$casos$celdas, 1L)
  # Hombre con otro filtro tampoco.
  par <- .tablero_resolver_documento(sid, "trust", list(list(variable = "E2_sex", codigo = "1"),
                                                        list(variable = "M3_edu", codigo = "2")))$resultados$trust
  expect_true(is.na(par$base))
  # Mujer (641) se publica entera.
  mujer <- .tablero_resolver_documento(sid, ids, list(list(variable = "E2_sex", codigo = "2")))$resultados
  expect_identical(mujer$casos$base, 641L)
  expect_identical(mujer$casos$celdas[[1]]$estado, "publicable")
  expect_true(any(vapply(mujer$trust$celdas, `[[`, "", "estado") == "publicable"))
  expect_false("estado_protege_otro" %in% vapply(mujer$trust$avisos, `[[`, "", "codigo"))
  # La frecuencia de sexo sin filtro: la fila Hombre va sin cifra, el total sigue.
  sf <- .tablero_resolver_documento(sid, "sexo_frec", NULL)$resultados$sexo_frec
  est <- stats::setNames(vapply(sf$celdas, `[[`, "", "estado"), vapply(sf$celdas, `[[`, "", "codigo"))
  expect_identical(unname(est[c("1", "2", "3")]), c("suprimida", "publicable", "suprimida"))
  expect_identical(sf$base, 1283L)
})

test_that("el archivo de datos del paquete del estado Hombre no trae cifras (acnur_acg)", {
  sid <- .tgv_abrir()
  visor <- .tgv_visor()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)
  .tgv_guardar(sid, .tgv_doc_a())
  carpeta <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, carpeta)
  datos <- .tablero_paquete_leer(file.path(carpeta, "datos", "p1", "E2_sex=1.json"))
  # Los bloques que el lector filtra por sexo, el cruce por M3_edu incluido (los que parten o cuentan por E2_sex leen
  # todos.json): ninguno publica una cifra del estado Hombre.
  expect_setequal(vapply(datos$resultados, `[[`, "", "bloque"), c("edu", "trust", "casos"))
  for (x in datos$resultados) {
    r <- x$resultado
    expect_null(r$base, info = x$bloque)
    for (c in r$celdas) {
      expect_identical(c$estado, "suprimida", info = x$bloque)
      expect_null(c$n, info = x$bloque)
    }
  }
  # Los pares de Hombre con otro filtro tampoco publican sus casos en el índice.
  cpe <- .tablero_paquete_leer(file.path(carpeta, "indice.json"))$resumen$casos_por_estado
  casos <- .tgv_casos(cpe)
  expect_true(all(is.na(casos[grepl("^E2_sex=1\\+", names(casos))])))
  expect_false(all(is.na(casos[grepl("^E2_sex=2\\+", names(casos))])))
})

test_that("en modo aviso la frecuencia filtrada por Hombre publica su base (acnur_acg)", {
  sid <- .tgv_abrir()
  .tgv_guardar(sid, .tgv_doc_a("aviso"))
  r <- .tablero_resolver_documento(sid, c("trust", "casos"), list(list(variable = "E2_sex", codigo = "1")))$resultados
  expect_identical(r$casos$base, 640L)
  expect_true(is.integer(r$trust$base) && r$trust$base > 0L)
  expect_false("estado_protege_otro" %in% vapply(r$trust$avisos, `[[`, "", "codigo"))
})
