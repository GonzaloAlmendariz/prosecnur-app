# Escenas de los recorridos (ADR 0151, enmienda del 2026-11-22; dashboard_tablero_escenas*.R
# y dashboard_tablero_paquete_escenas.R).
#
# Lo que fija este archivo:
#   1. Una lámina guardada se lee como escena, campo por campo y maqueta por maqueta, y
#      vuelve igual por el cable (fixture recorrido-laminas-legado.json y su golden
#      recorrido-laminas-legado.escenas.json, que lee también el frontend).
#   2. Cada regla de guardado de una escena, con el caso que la pone roja.
#   3. "Comparar por": la consulta comparada y sus avisos.
#   4. Los lectores del paso fuera de los recorridos: ficha técnica, imágenes y base de
#      los gráficos propios en el paquete.
#   5. El paquete trae los gráficos propios en cada estado y la comparación de cada
#      escena, sin la nota del expositor (acnur_acg).

source("setup-load-all.R")

.tes_leer <- function(nombre) {
  jsonlite::fromJSON(paste(readLines(testthat::test_path("fixtures", "tablero", nombre), warn = FALSE, encoding = "UTF-8"),
                           collapse = "\n"), simplifyVector = FALSE)
}

.tes_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tes_escena <- function(t, id) Filter(function(p) identical(p$id, id), t$recorridos[[1]]$pasos)[[1]]

# --- 1. Láminas guardadas -----------------------------------------------------------------

test_that("cada maqueta de lámina se lee como su escena, sin perder lo que la lámina dibujaba", {
  t <- .tablero_normalizar(.tes_leer("recorrido-laminas-legado.json"))
  pasos <- t$recorridos[[1]]$pasos
  expect_length(pasos, 14L)
  # Las seis maquetas sin bloque son la clase del mismo nombre.
  for (id in c("l_portada", "l_separador", "l_cierre", "l_texto", "l_imagen", "l_metodologia")) {
    e <- .tes_escena(t, id)
    expect_identical(e$clase, sub("^l_", "", id), info = id)
    expect_null(e$composicion)
    expect_identical(e$encuadre$bloques, list(), info = id)
  }
  # Portada: la página se conserva, la imagen pasa a elemento con caja null, la transición a llegada.
  e <- .tes_escena(t, "l_portada")
  expect_identical(e$encuadre$pagina, "p_panorama")
  expect_identical(e$elementos[[1]][c("tipo", "alt")], list(tipo = "imagen", alt = "Logo del estudio"))
  expect_null(e$elementos[[1]]$caja)
  expect_identical(e$movimiento, list(llegada = "fundido", por_partes = NULL, segundos = 8L))
  expect_identical(e$nota, "Presentar el objetivo del estudio.")
  expect_identical(e$lectura, "")
  expect_null(e$estado$comparar)
  # Cifra: uno-ancho con forma cifra y el ítem; el filtro va al estado; transformar es viaje.
  e <- .tes_escena(t, "l_cifra")
  expect_identical(e$composicion, "uno-ancho")
  expect_identical(e$encuadre$bloques[[1]][c("bloque", "forma", "item")],
                   list(bloque = "b_cifras", forma = "cifra", item = "i_mujeres"))
  expect_identical(e$estado$filtro, list(list(variable = "M5_district", codigo = "sjl")))
  expect_identical(e$movimiento$llegada, "viaje")
  # Tres cifras: forma cifras; desplazar también es viaje.
  e <- .tes_escena(t, "l_tres_cifras")
  expect_identical(e$encuadre$bloques[[1]]$forma, "cifras")
  expect_identical(e$movimiento[c("llegada", "segundos")], list(llegada = "viaje", segundos = 10L))
  # Hallazgo y gráfico: uno-ancho; el tramo de una escala se conserva, el énfasis es la opción resaltada.
  expect_identical(.tes_escena(t, "l_cita")$composicion, "uno-ancho")
  e <- .tes_escena(t, "l_grafico")
  expect_identical(e$encuadre$bloques[[1]]$tramo, list(0L, 1L))
  expect_identical(e$estado$resaltada, "4")
  expect_identical(e$elementos[[1]][c("tipo", "estilo", "ancla", "texto", "dx", "dy")],
                   list(tipo = "anotacion", estilo = "llamada", ancla = "5", texto = "La opción más alta", dx = 12L, dy = -8L))
  # Gráfico y texto: uno-texto, la página sale del bloque, la división se conserva y el bloque
  # con cifra principal suma la cifra con código null (la pieza corta de la lámina).
  e <- .tes_escena(t, "l_grafico_texto")
  expect_identical(e$composicion, "uno-texto")
  expect_identical(e$encuadre$pagina, "p_panorama")
  expect_identical(e$division, 0.55)
  expect_identical(e$movimiento$por_partes, TRUE)
  expect_true(e$saltar_sin_cifra)
  cifra <- Filter(function(x) identical(x$tipo, "cifra"), e$elementos)[[1]]
  expect_identical(cifra[c("bloque", "codigo", "vista")], list(bloque = "b_confianza", codigo = NULL, vista = "numero"))
  # El tramo sobre unas barras no se dibujaba y no pasa: la escena lo rechazaría.
  expect_null(e$encuadre$bloques[[1]]$tramo)
  # Mapa: uno-texto con la forma burbujas.
  e <- .tes_escena(t, "l_mapa")
  expect_identical(e[c("composicion", "division")], list(composicion = "uno-texto", division = 0.6))
  expect_identical(e$encuadre$bloques[[1]]$forma, "burbujas")
  # Comparación de filtros: el mismo bloque en los dos lados, con el filtro de cada lado;
  # la anotación del lado b va al lado b y la que no tenía lado, al a.
  e <- .tes_escena(t, "l_comparacion_filtros")
  expect_identical(e$composicion, "comparacion")
  expect_identical(lapply(e$encuadre$bloques, `[`, c("bloque", "lado")),
                   list(list(bloque = "b_sexo", lado = "a"), list(bloque = "b_sexo", lado = "b")))
  expect_identical(e$encuadre$bloques[[2]]$filtro, list(list(variable = "M5_district", codigo = "sjm")))
  expect_identical(vapply(e$elementos, `[[`, "", "lado"), c("b", "a"))
  # mapa_modo en un bloque que no es mapa no se dibujaba y no pasa.
  expect_null(e$encuadre$bloques[[1]]$forma)
  # Comparación de gráficos: dos bloques, cada uno en su lado.
  e <- .tes_escena(t, "l_comparacion_graficos")
  expect_identical(vapply(e$encuadre$bloques, `[[`, "", "bloque"), c("b_sexo", "b_informacion"))
  expect_length(e$estado$filtro, 1L)
  # Ninguna clave de lámina sale del motor.
  claves <- unique(unlist(lapply(pasos, names)))
  expect_length(intersect(claves, .TABLERO_CLAVES_SOLO_LAMINA), 0L)
  expect_setequal(claves, .TABLERO_CLAVES_ESCENA)
})

# El golden está versionado y lo lee el frontend: esta prueba lo compara con lo que el motor produce hoy y solo lo
# reescribe a propósito, con TABLERO_REGENERAR_ESCENAS_LEGADO=1 (antes lo reescribía en cada corrida).
.TES_REGENERAR_GOLDEN <- "TABLERO_REGENERAR_ESCENAS_LEGADO"

test_that("un recorrido guardado con láminas se lee, se guarda y se vuelve a leer igual; su forma es la del golden guardado", {
  t <- .tablero_normalizar(.tes_leer("recorrido-laminas-legado.json"))
  expect_identical(.tablero_normalizar(t), t)
  cuerpo <- .tablero_cuerpo_json(list(ok = TRUE, documento = t))
  # Golden para el frontend: la escena esperada de cada lámina, tal como la devuelve el GET.
  golden <- testthat::test_path("fixtures", "tablero", "recorrido-laminas-legado.escenas.json")
  if (identical(Sys.getenv(.TES_REGENERAR_GOLDEN), "1")) writeLines(cuerpo, golden, useBytes = TRUE)
  expect_identical(jsonlite::fromJSON(golden, simplifyVector = FALSE), jsonlite::fromJSON(cuerpo, simplifyVector = FALSE),
                   info = paste0("la forma del GET ya no es la del golden; si el cambio es el esperado, regenéralo con ",
                                 .TES_REGENERAR_GOLDEN, "=1 y revisa su diff"))
  expect_identical(paste(readLines(golden, warn = FALSE, encoding = "UTF-8"), collapse = "\n"), enc2utf8(as.character(cuerpo)))
  vuelta <- jsonlite::fromJSON(cuerpo, simplifyVector = FALSE)$documento
  expect_identical(.tablero_normalizar(vuelta), t)
  # Por la sesión: el PUT guarda escenas y el GET las devuelve iguales.
  sid <- session_create()
  withr::defer(session_delete(sid))
  guardado <- .tablero_guardar(sid, .tes_leer("recorrido-laminas-legado.json"), 0L)
  expect_identical(guardado$recorridos, t$recorridos)
  expect_identical(.tablero_leer(session_get(sid))$recorridos, t$recorridos)
  expect_false(any(.TABLERO_CLAVES_SOLO_LAMINA %in% names(session_get(sid)$dashboard_tablero$recorridos[[1]]$pasos[[3]])))
})

test_that("un paso con claves de lámina y de escena a la vez falla; un campo desconocido también", {
  fx <- .tes_leer("documento-v1-completo.json")
  fx$recorridos[[1]]$pasos[[3]]$foco <- "b_sexo"
  e <- .tes_error(.tablero_normalizar(fx))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$campo, "foco")
  expect_identical(e$details$paso, "e_uno_texto")
  fx <- .tes_leer("documento-v1-completo.json")
  fx$recorridos[[1]]$pasos[[3]]$sonido <- "aplausos"
  expect_identical(.tes_error(.tablero_normalizar(fx))$code, "E_TABLERO_INVALIDO")
  fx <- .tes_leer("documento-v1-completo.json")
  fx$recorridos[[1]]$fondo <- "negro"
  expect_identical(.tes_error(.tablero_normalizar(fx))$code, "E_TABLERO_INVALIDO")
})

# --- 2. Reglas de guardado ------------------------------------------------------------------

test_that("cada regla de guardado de una escena falla con su código", {
  base <- .tes_leer("documento-v1-completo.json")
  expect_identical(.tablero_normalizar(base), base)
  B <- function(bloque, lado = NULL, filtro = list()) list(bloque = bloque, lado = lado, filtro = filtro, forma = NULL,
                                                          item = NULL, tramo = NULL)
  sjl <- list(list(variable = "M5_district", codigo = "sjl"))
  P <- function(d, i, f) { d$recorridos[[1]]$pasos[[i]] <- f(d$recorridos[[1]]$pasos[[i]]); d }
  casos <- list(
    pagina_inexistente = list(function(d) P(d, 3, function(p) { p$encuadre$pagina <- "p9"; p }), "E_TABLERO_INVALIDO"),
    bloque_de_otra_pagina = list(function(d) P(d, 3, function(p) { p$encuadre$bloques[[1]]$bloque <- "b_empleo"; p }),
                                 "E_TABLERO_INVALIDO", list(bloque = "b_empleo")),
    sin_pagina_solo_propios = list(function(d) P(d, 4, function(p) { p$encuadre["pagina"] <- list(NULL); p }), "E_TABLERO_INVALIDO"),
    entradas_distintas = list(function(d) P(d, 6, function(p) { p$composicion <- "tres-fila"; p }), "E_TABLERO_INVALIDO",
                              list(composicion = "tres-fila", entradas = 2L)),
    mas_de_cuatro = list(function(d) P(d, 11, function(p) { p$encuadre$bloques[[5]] <- B("b_mapa"); p }), "E_TABLERO_INVALIDO",
                         list(entradas = 5L)),
    clase_con_bloques = list(function(d) P(d, 1, function(p) { p$encuadre$bloques <- list(B("b_sexo")); p }), "E_TABLERO_INVALIDO"),
    bloques_sin_composicion = list(function(d) P(d, 3, function(p) { p["composicion"] <- list(NULL); p }), "E_TABLERO_INVALIDO"),
    sin_clase_ni_composicion = list(function(d) P(d, 2, function(p) { p["clase"] <- list(NULL); p }), "E_TABLERO_INVALIDO"),
    bloque_repetido = list(function(d) P(d, 8, function(p) { p$encuadre$bloques[[2]]$bloque <- "b_confianza"; p }), "E_TABLERO_INVALIDO"),
    lado_ausente = list(function(d) P(d, 14, function(p) { p$encuadre$bloques[[2]]["lado"] <- list(NULL); p }), "E_TABLERO_INVALIDO"),
    lado_repetido = list(function(d) P(d, 14, function(p) { p$encuadre$bloques[[2]]$lado <- "a"; p }), "E_TABLERO_INVALIDO"),
    lado_fuera = list(function(d) P(d, 3, function(p) { p$encuadre$bloques[[1]]$lado <- "a"; p }), "E_TABLERO_INVALIDO"),
    filtro_de_entrada_fuera = list(function(d) P(d, 3, function(p) { p$encuadre$bloques[[1]]$filtro <- sjl; p }), "E_TABLERO_INVALIDO"),
    principal_fuera = list(function(d) P(d, 8, function(p) { p$encuadre$principal <- "b_mapa"; p }), "E_TABLERO_INVALIDO"),
    item_ajeno = list(function(d) P(d, 4, function(p) { p$encuadre$bloques[[1]]$item <- "i_x"; p }), "E_TABLERO_INVALIDO"),
    forma_ajena = list(function(d) P(d, 3, function(p) { p$encuadre$bloques[[1]]$forma <- "cifras"; p }), "E_TABLERO_INVALIDO"),
    tramo_fuera_de_escala = list(function(d) P(d, 3, function(p) { p$encuadre$bloques[[1]]$tramo <- list(0L, 2L); p }), "E_TABLERO_INVALIDO"),
    division_ajena = list(function(d) P(d, 6, function(p) { p$division <- 0.5; p }), "E_TABLERO_INVALIDO"),
    elemento_sin_entrada = list(function(d) P(d, 3, function(p) { p$elementos[[1]]$bloque <- "b_sexo"; p }), "E_TABLERO_INVALIDO",
                                list(elemento = "x1")),
    elemento_lado_fuera = list(function(d) P(d, 3, function(p) { p$elementos[[2]]$lado <- "a"; p }), "E_TABLERO_INVALIDO"),
    elemento_sin_lado_en_comparacion = list(function(d) P(d, 14, function(p) { p$elementos[[1]]["lado"] <- list(NULL); p }),
                                            "E_TABLERO_INVALIDO"),
    imagen_no_logo = list(function(d) P(d, 1, function(p) { p$elementos[[1]]$imagen <- "otra"; p }), "E_TABLERO_INVALIDO"),
    tipo_de_elemento = list(function(d) P(d, 3, function(p) { p$elementos[[1]]$tipo <- "flecha"; p }), "E_TABLERO_INVALIDO"),
    vista = list(function(d) P(d, 3, function(p) { p$elementos[[1]]$vista <- "barra"; p }), "E_TABLERO_INVALIDO"),
    estilo = list(function(d) P(d, 3, function(p) { p$elementos[[2]]$estilo <- "nube"; p }), "E_TABLERO_INVALIDO"),
    figura = list(function(d) P(d, 13, function(p) { p$elementos[[1]]$figura <- "estrella"; p }), "E_TABLERO_INVALIDO"),
    color = list(function(d) P(d, 13, function(p) { p$elementos[[1]]$color <- "#FF0000"; p }), "E_TABLERO_INVALIDO"),
    lugar = list(function(d) P(d, 9, function(p) { p$elementos[[1]]$lugar <- "arriba"; p }), "E_TABLERO_INVALIDO"),
    llegada = list(function(d) P(d, 3, function(p) { p$movimiento$llegada <- "transformar"; p }), "E_TABLERO_INVALIDO"),
    caja_fuera = list(function(d) P(d, 13, function(p) { p$elementos[[1]]$caja$x <- 1.5; p }), "E_TABLERO_INVALIDO"),
    forma_sin_caja = list(function(d) P(d, 13, function(p) { p$elementos[[1]]["caja"] <- list(NULL); p }), "E_TABLERO_INVALIDO"),
    mas_de_doce = list(function(d) P(d, 16, function(p) {
      p$elementos <- lapply(1:13, function(i) list(id = paste0("c", i), tipo = "cita", texto = "x", autor = "", lugar = NULL)); p }),
      "E_TABLERO_INVALIDO"),
    filtro_no_declarado = list(function(d) P(d, 3, function(p) { p$estado$filtro <- list(list(variable = "A1_leg", codigo = "1")); p }),
                               "E_TABLERO_CORTE"),
    filtro_de_entrada_no_declarado = list(function(d) P(d, 14, function(p) {
      p$encuadre$bloques[[1]]$filtro <- list(list(variable = "A1_leg", codigo = "1")); p }), "E_TABLERO_CORTE"),
    dos_filtros_sin_cruzar = list(function(d) {
      d$cortes$cruzar_dos <- FALSE; d$vistas <- list()
      P(d, 14, function(p) { p$estado$filtro <- list(list(variable = "E2_sex", codigo = "1")); p }) }, "E_TABLERO_CORTE"),
    comparar_no_es_variable = list(function(d) P(d, 6, function(p) { p$estado$comparar <- "M3 edu"; p }), "E_TABLERO_INVALIDO"),
    grafico_sin_consulta = list(function(d) { d$recorridos[[1]]$graficos[[1]]["consulta"] <- list(NULL); d }, "E_TABLERO_INVALIDO"),
    grafico_sin_datos = list(function(d) { d$recorridos[[1]]$graficos[[1]]$tipo <- "texto"; d }, "E_TABLERO_TIPO_BLOQUE"),
    grafico_tipo_inexistente = list(function(d) { d$recorridos[[1]]$graficos[[1]]$tipo <- "torta3d"; d }, "E_TABLERO_TIPO_BLOQUE"),
    grafico_consulta_mal_formada = list(function(d) { d$recorridos[[1]]$graficos[[1]]$consulta$suma <- TRUE; d }, "E_TABLERO_CONSULTA"),
    grafico_medida = list(function(d) { d$recorridos[[1]]$graficos[[1]]$consulta$medida <- "moda"; d }, "E_TABLERO_MEDIDA"),
    grafico_id_de_bloque = list(function(d) {
      d$recorridos[[1]]$graficos[[1]]$id <- "b_sexo"
      P(P(d, 5, function(p) { p$encuadre$bloques[[1]]$bloque <- "b_sexo"; p$elementos[[1]]$bloque <- "b_sexo"; p }),
        7, function(p) { p$encuadre$bloques[[1]]$bloque <- "b_mapa"; p }) }, "E_TABLERO_ID_DUPLICADO"),
    grafico_id_repetido = list(function(d) { d$recorridos[[1]]$graficos[[2]] <- d$recorridos[[1]]$graficos[[1]]; d },
                               "E_TABLERO_ID_DUPLICADO"),
    escena_repetida = list(function(d) { d$recorridos[[1]]$pasos[[2]]$id <- "e_portada"; d }, "E_TABLERO_ID_DUPLICADO"),
    elemento_repetido = list(function(d) P(d, 3, function(p) { p$elementos[[2]]$id <- "x1"; p }), "E_TABLERO_ID_DUPLICADO"),
    pagina_reservada = list(function(d) { d$paginas[[2]]$id <- "_recorridos"; d$vistas <- list()
      for (i in seq_along(d$recorridos[[1]]$pasos)) {
        if (identical(d$recorridos[[1]]$pasos[[i]]$encuadre$pagina, "p_comparaciones")) d$recorridos[[1]]$pasos[[i]]$encuadre$pagina <- "_recorridos"
      }
      d }, "E_TABLERO_INVALIDO", list(pagina = "_recorridos"))
  )
  for (nombre in names(casos)) {
    caso <- casos[[nombre]]
    e <- .tes_error(.tablero_normalizar(caso[[1]](base)))
    expect_s3_class(e, "api_error")
    expect_identical(e$code, caso[[2]], info = nombre)
    detalles <- if (length(caso) >= 3L) caso[[3]] else list()
    for (k in names(detalles)) expect_identical(e$details[[k]], detalles[[k]], info = paste(nombre, k))
  }
})

test_that("los topes del tablero también se comprueban en los gráficos propios", {
  vistos <- character(0)
  local_mocked_bindings(.tablero_exigir_consulta_calculable = function(consulta, bloque = NA_character_) {
    vistos <<- c(vistos, bloque); invisible(TRUE)
  })
  .tablero_exigir_calculable_documento(.tablero_normalizar(.tes_leer("documento-v1-completo.json")))
  expect_true("g_trabajo" %in% vistos)
  expect_true("b_sexo" %in% vistos)
})

# --- 3. Comparar por ------------------------------------------------------------------------

test_that("la consulta comparada: frecuencia y múltiple pasan a cruce, promedio sigue promedio; lo demás se conserva", {
  q <- .tablero_norm_consulta(list(medida = "frecuencia", variables = list("A7_trust"),
                                   filtro = list(variable = "M3_edu", codigo = "3"), comparar_total = TRUE))
  c1 <- .tablero_consulta_comparada(q, "E2_sex")
  expect_identical(c1$medida, "cruce")
  expect_identical(c1$cruce, "E2_sex")
  expect_identical(c1[setdiff(names(q), c("medida", "cruce"))], q[setdiff(names(q), c("medida", "cruce"))])
  expect_identical(names(c1), names(q))
  expect_identical(.tablero_consulta_comparada(modifyList(q, list(medida = "multiple")), "E2_sex")$medida, "cruce")
  expect_identical(.tablero_consulta_comparada(modifyList(q, list(medida = "promedio")), "E2_sex")$medida, "promedio")
  b <- list(id = "b", tipo = "barras", consulta = q)
  # La regla única de comparar (dashboard_tablero_escenas_comparar.R): la vía de cada uno.
  expect_true(.tablero_bloque_comparable(b))
  expect_identical(.tablero_via_de_comparar(b), "cruce")
  expect_identical(.tablero_via_de_comparar(modifyList(b, list(tipo = "mapa_resultado"))), "mapas")
  expect_identical(.tablero_via_de_comparar(list(id = "b", tipo = "cruce", consulta = c1)), "paneles_o_sustitucion")
  expect_false(.tablero_bloque_comparable(list(id = "b", tipo = "barras", consulta = modifyList(q, list(medida = "conteo")))))
  expect_identical(.tablero_motivo_sin_comparar(list(id = "b", tipo = "barras", consulta = modifyList(q, list(medida = "conteo")))),
                   "medida")
})

# --- 4. Lectores del paso -------------------------------------------------------------------

test_that("la ficha del estudio la pide una escena de cierre o de metodología, también si llegó como lámina", {
  t <- .tablero_normalizar(.tes_leer("documento-v1-completo.json"))
  expect_true(.tablero_paquete_ficha_pedida(t))
  t$recorridos[[1]]$pasos <- Filter(function(p) !isTRUE(p$clase %in% TABLERO_CLASES_CON_FICHA), t$recorridos[[1]]$pasos)
  expect_false(.tablero_paquete_ficha_pedida(t))
  legado <- .tablero_normalizar(.tes_leer("recorrido-laminas-legado.json"))
  expect_true(.tablero_paquete_ficha_pedida(legado))
  expect_identical(TABLERO_MAQUETAS_CON_FICHA, TABLERO_CLASES_CON_FICHA)
})

test_that("las imágenes del documento son los logos y las de los elementos imagen", {
  t <- .tablero_normalizar(.tes_leer("documento-v1-completo.json"))
  logo <- t$identidad$logos[[1]]$id
  expect_identical(.tablero_escenas_imagenes(t), logo)
  expect_identical(.tablero_imagenes_del_documento(t), logo)
})

test_that("la base de un gráfico propio viaja como código, nunca con su nombre interno", {
  t <- .tablero_normalizar(.tes_leer("documento-v1-completo.json"))
  t$recorridos[[1]]$graficos[[1]]$consulta$base_datos <- "Tercera ola"
  codigos <- c("Monitoreo territorial" = "b1", "Segunda ola" = "b2", "Tercera ola" = "b3")
  rotulos <- c("Monitoreo territorial" = "Monitoreo", "Segunda ola" = "Segunda ola", "Tercera ola" = "Tercera ola")
  pub <- .tablero_paquete_documento_codificado(.tablero_paquete_documento_publico(t), codigos, rotulos)
  expect_identical(pub$recorridos[[1]]$graficos[[1]]$consulta$base_datos, "b3")
  expect_false(grepl("Tercera ola", .tablero_cuerpo_json(pub$recorridos), fixed = TRUE))
  # La base del gráfico cuenta como base usada y se renombra con el estudio.
  expect_true("Tercera ola" %in% .tablero_bases_usadas(t))
  expect_identical(.tablero_documento_renombrar_base(t, "Tercera ola", "Ola 2")$recorridos[[1]]$graficos[[1]]$consulta$base_datos,
                   "Ola 2")
  # La nota del expositor no viaja.
  expect_false(any(vapply(pub$recorridos[[1]]$pasos, function(p) "nota" %in% names(p), logical(1))))
  expect_false("nota" %in% TABLERO_PAQUETE_CLAVES)
  expect_identical(.tes_error(.tablero_paquete_claves_json(list(recorridos = list(list(pasos = list(list(nota = "x"))))),
                                                           "tablero.json"))$code, "E_TABLERO_PAQUETE_LISTA")
})

# --- 5. Paquete y revisión con la base (acnur_acg) ---------------------------------------------

.tes_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tes_bloque <- function(id, col, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta)
}

.tes_e <- function(id, ..., bloques = list(), pagina = "p1", composicion = NULL, clase = NULL, estado = list(), elementos = list(),
                   nota = "") {
  list(id = id, clase = clase, encuadre = list(pagina = pagina, bloques = bloques, principal = NULL), composicion = composicion,
       elementos = elementos, estado = estado, nota = nota, ...)
}
.tes_en <- function(bloque, lado = NULL, filtro = list()) list(bloque = bloque, lado = lado, filtro = filtro)

.tes_doc <- function(escenas, base_grafico = NULL) list(
  cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = TRUE),
  escalas = list(confirmadas = list("likert")),
  agrupaciones = list(A7_trust = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))),
  paginas = list(list(id = "p1", nombre = "Panorama", bloques = list(
    .tes_bloque("confianza", 0L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))),
    .tes_bloque("sexo", 4L, "dona", list(medida = "frecuencia", variables = list("E2_sex"))),
    .tes_bloque("empleo", 8L, "cruce", list(medida = "cruce", variables = list("M4_employment"), cruce = "E2_sex")),
    # Una media en barras no se compara por ninguna vía (motivo `medida`).
    modifyList(.tes_bloque("edad", 0L, "barras", list(medida = "media", variables = list("E1_age"))),
               list(posicion = list(fila = 3L)))))),
  recorridos = list(list(id = "r1", nombre = "Gerencia",
    graficos = list(list(id = "g_trabajo", tipo = "barras",
                         consulta = list(medida = "frecuencia", variables = list("M4_employment"), base_datos = base_grafico))),
    pasos = escenas)))

.tes_escenas_validas <- function() list(
  .tes_e("e_cierre", clase = "cierre", pagina = NULL, nota = "Interno: no publicar esta nota"),
  .tes_e("e_propio", pagina = NULL, composicion = "uno-ancho", bloques = list(.tes_en("g_trabajo"))),
  .tes_e("e_comparar", composicion = "dos-lado", bloques = list(.tes_en("confianza"), .tes_en("empleo")),
         estado = list(filtro = list(list(variable = "M5_district", codigo = "sjl")), resaltada = "favorable", comparar = "M3_edu"),
         elementos = list(list(id = "x1", tipo = "cifra", bloque = "confianza", codigo = "favorable", vista = "numero"))),
  .tes_e("e_lados", composicion = "comparacion",
         bloques = list(.tes_en("sexo", "a", list(list(variable = "M5_district", codigo = "ate"))),
                        .tes_en("confianza", "b")),
         estado = list(comparar = "M3_edu"),
         elementos = list(list(id = "x1", tipo = "anotacion", bloque = "confianza", lado = "b", estilo = "llamada", ancla = "5"))))

test_that("revisión: cifra, anotación, resaltada y comparar se avisan con su causa; nada se descarta (acnur_acg)", {
  sid <- .tes_abrir()
  escenas <- .tes_escenas_validas()
  .tablero_guardar(sid, .tes_doc(escenas), .tablero_leer(session_get(sid))$revision)
  expect_identical(.tablero_recorridos_revision(sid)$total, 0L)
  escenas[[3]]$elementos[[1]]$codigo <- "77"                       # cifra con un código que la pregunta no tiene
  escenas[[3]]$estado$resaltada <- "zz"                            # opción resaltada huérfana
  escenas[[4]]$elementos[[1]]$ancla <- "Mujer"                     # un rótulo no es un código
  escenas[[4]]$estado$comparar <- "M5_district_texto"              # pregunta que la base no tiene
  escenas[[2]]$estado <- list(comparar = "M3_edu")                 # gráfico propio comparable: sin aviso
  escenas[[5]] <- .tes_e("e_tope", composicion = "uno-ancho", bloques = list(.tes_en("confianza")),
                         estado = list(filtro = list(list(variable = "M5_district", codigo = "sjl"),
                                                     list(variable = "E2_sex", codigo = "1")), comparar = "M3_edu"))
  escenas[[6]] <- .tes_e("e_sin_comparable", composicion = "uno-ancho", bloques = list(.tes_en("edad")),
                         estado = list(comparar = "E2_sex"))
  # El cruce ya partido por la pregunta de comparar: causa del documento (`misma`), detiene el armado.
  escenas[[8]] <- .tes_e("e_misma", composicion = "uno-ancho", bloques = list(.tes_en("empleo")),
                         estado = list(comparar = "E2_sex"))
  escenas[[7]] <- .tes_e("e_multiple", composicion = "uno-ancho", bloques = list(.tes_en("confianza")),
                         estado = list(comparar = "A7_trust_no_existe"))
  .tablero_guardar(sid, .tes_doc(escenas), .tablero_leer(session_get(sid))$revision)
  rev <- .tablero_recorridos_revision(sid)
  avisos <- unlist(lapply(rev$recorridos[[1]]$pasos, function(p) vapply(p$avisos, function(a) paste(p$paso, a$codigo, a$valor %||% "", sep = "|"), "")))
  expect_true("e_comparar|ancla_huerfana|77" %in% avisos)
  expect_true("e_comparar|enfasis_huerfano|zz" %in% avisos)
  expect_true("e_lados|ancla_huerfana|Mujer" %in% avisos)
  expect_true("e_lados|comparar_no_aplica|M5_district_texto" %in% avisos)
  expect_true("e_tope|comparar_fuera_del_tope|M3_edu" %in% avisos)
  expect_true("e_sin_comparable|comparar_sin_bloque|E2_sex" %in% avisos)
  expect_true("e_misma|comparar_no_aplica|E2_sex" %in% avisos)
  expect_false(any(grepl("^e_propio", avisos)))
  expect_true(all(sub("^[^|]*\\|([^|]*)\\|.*$", "\\1", avisos) %in% TABLERO_RECORRIDO_AVISOS))
  expect_identical(rev$total, length(avisos))
  cifra <- Filter(function(a) identical(a$codigo, "ancla_huerfana"),
                  Filter(function(p) identical(p$paso, "e_comparar"), rev$recorridos[[1]]$pasos)[[1]]$avisos)[[1]]
  expect_identical(cifra[c("elemento", "campo", "bloque")], list(elemento = "x1", campo = "codigo", bloque = "confianza"))
  no_aplica <- Filter(function(a) identical(a$codigo, "comparar_no_aplica"),
                      Filter(function(p) identical(p$paso, "e_lados"), rev$recorridos[[1]]$pasos)[[1]]$avisos)
  expect_identical(unique(vapply(no_aplica, `[[`, "", "motivo")), "no_esta")
  # Con avisos el paquete del recorrido no se arma.
  e <- .tes_error(.tablero_paquete_armar(sid, file.path(withr::local_tempdir(), "p"), recorrido = "r1"))
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
})

test_that("paquete: gráficos propios en cada estado, la comparación de cada escena, ficha y base codificada, sin la nota (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tes_abrir()
  base <- estudio_active_base(sid)
  doc <- .tablero_guardar(sid, .tes_doc(.tes_escenas_validas(), base_grafico = base), .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(), "paquete")
  # Las escenas viajan en la entrega del recorrido r1, aparte del dashboard.
  ix <- .tablero_paquete_armar(sid, destino, recorrido = "r1")
  expect_identical(ix$entrega, list(tipo = "recorrido", recorrido = "r1"))
  rutas <- vapply(ix$archivos, `[[`, "", "ruta")
  t <- .tablero_paquete_leer(file.path(destino, "tablero.json"))
  expect_identical(vapply(t$recorridos, `[[`, "", "id"), "r1")
  # La nota del expositor no viaja, en ningún archivo.
  texto <- paste(vapply(list.files(destino, recursive = TRUE, full.names = TRUE), function(f) paste(readLines(f, warn = FALSE), collapse = ""), ""),
                 collapse = "")
  expect_false(grepl("Interno: no publicar", texto, fixed = TRUE))
  expect_false(any(vapply(t$recorridos[[1]]$pasos, function(p) "nota" %in% names(p), logical(1))))
  # La base del gráfico propio viaja como código.
  expect_match(t$recorridos[[1]]$graficos[[1]]$consulta$base_datos, "^b[0-9]+$")
  # Ficha técnica: la pide la escena de cierre.
  expect_true("ficha.json" %in% rutas)
  # Gráfico propio: para cada estado, el archivo que el visor le pide existe y lo trae.
  declaradas <- as.character(unlist(doc$cortes$variables))
  pg <- .tablero_pagina_de_recorrido(doc$recorridos[[1]])
  estados <- .tablero_paquete_estados(.tablero_paquete_categorias_bases(.tablero_ctx(sid)), TRUE)
  for (corte in estados) {
    cb <- .tablero_visor_corte_del_bloque(pg$bloques[[1]], pg, corte, NULL)
    ruta <- file.path("datos", "_recorridos", "r1", .tablero_paquete_nombre_estado(.tablero_visor_ordenar_corte(cb$aplica, declaradas)))
    expect_true(ruta %in% rutas, info = ruta)
    expect_true(sub("\\.json$", ".js", ruta) %in% rutas, info = ruta)
    x <- .tablero_paquete_leer(file.path(destino, ruta))
    expect_identical(x$recorrido, "r1")
    expect_true("g_trabajo" %in% vapply(x$resultados, `[[`, "", "bloque"), info = ruta)
  }
  # Comparación: un archivo por escena con "comparar por", con cada entrada comparable en su estado.
  cm <- .tablero_paquete_leer(file.path(destino, "datos", "_recorridos", "r1", "escena~e_comparar.json"))
  expect_identical(cm[c("recorrido", "escena")], list(recorrido = "r1", escena = "e_comparar"))
  # El cruce "empleo" (partido por sexo) se compara por sustitución: con el filtro de la escena no
  # caben los paneles (dashboard_tablero_escenas_comparar.R).
  expect_identical(vapply(cm$resultados, `[[`, "", "bloque"), c("confianza", "empleo"))
  expect_identical(vapply(cm$resultados, `[[`, "", "via"), c("cruce", "sustitucion"))
  r <- cm$resultados[[1]]
  expect_identical(r$comparar, "M3_edu")
  expect_identical(r$corte, list(list(variable = "M5_district", codigo = "sjl")))
  expect_true(any(vapply(r$resultado$celdas, function(c) !is.null(c$segmento_codigo) && !is.na(c$segmento_codigo), logical(1))))
  lados <- .tablero_paquete_leer(file.path(destino, "datos", "_recorridos", "r1", "escena~e_lados.json"))
  expect_identical(lapply(lados$resultados, function(x) x[c("bloque", "lado")]),
                   list(list(bloque = "sexo", lado = "a"), list(bloque = "confianza", lado = "b")))
  expect_identical(lados$resultados[[1]]$corte, list(list(variable = "M5_district", codigo = "ate")))
  # El resumen previo cuenta los archivos de _recorridos y, desde e74c01d98, los de "Comparar por" de cada página
  # (`datos/_comparar/`, clase "comparar"): los mismos JSON de datos que arma el paquete.
  res <- .tablero_publicar_resumen(sid, recorrido = "r1")
  datos <- sum(vapply(ix$archivos, function(a) a$clase %in% c("datos", "comparar"), logical(1)))
  expect_identical(res$archivos_de_datos, as.integer(datos))
})
