# Tarjeta de diferencias del menú de una opción (dashboard_tablero_diferencias.R;
# POST /api/dashboard/tablero/diferencias; contrato E3, sección 20).
#
# Lo que fija este archivo, sobre acnur_acg (prueba z, Bonferroni en la fila, base
# mínima de 30 y 10 puntos; sin ponderación):
#   1. Por grupo: valor y base de cada grupo son los del cruce publicado; el total, el de
#      la frecuencia; las marcas, las de la regla del estudio frente al resto.
#   2. Con el total: una parte por filtro declarado, sin la propia pregunta; el tope de
#      preguntas deja fuera un grupo con su causa.
#   3. Con otra respuesta: dos valores por grupo, sin prueba y con su motivo.
#   4. Un grupo con menos casos que la base mínima queda como referencia, sin prueba.
#   5. Sin diferencias: estado "ninguna" con la nota del motor, y la línea de bajo umbral.
#   6. Tope de dos preguntas por cifra: E_TABLERO_CORTE.
#   7. Filtros: el de la propia pregunta o del grupo no se aplica (y se avisa); el fijo de
#      la página sí.
#   8. Respuesta múltiple: base de personas, la del cruce.
#   9. Modo estricto: ninguna cifra que el cruce estricto no publique.
#  10. Paridad con las tarjetas de las láminas (misma prueba, misma regla, mismas marcas),
#      también con la familia de Benjamini-Hochberg.
#  11. Ruta HTTP y textos nuevos del motor.

source("setup-load-all.R")

.tdf_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  # La regla que fija este archivo (prueba z con Bonferroni en la fila) queda guardada como decisión del estudio: desde
  # el revamp de Gráficos (G4) la propuesta sale del diseño y en acnur_acg, territorial aleatorio, sería Rao-Scott por UMP.
  cfg <- .graficos_config_get(ld$session_id)
  cfg$significancia <- list(prueba = "z", correccion = "bonferroni_fila", conglomerado = "")
  .graficos_config_set(ld$session_id, cfg)
  ld$session_id
}

.tdf_doc <- function(proteccion = NULL, filtro_pagina = NULL) {
  doc <- list(
    cortes = list(variables = list("M5_district", "E2_sex", "M3_edu", "M4_employment"), cruzar_dos = TRUE),
    paginas = list(list(id = "p1", nombre = "Uno", filtro = filtro_pagina, bloques = list(
      list(id = "leg", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 3L),
           consulta = list(medida = "frecuencia", variables = list("A1_leg")))))))
  if (!is.null(proteccion)) doc$proteccion <- proteccion
  doc
}

.tdf_guardar <- function(sid, doc = .tdf_doc()) {
  invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))
}

.tdf_pedir <- function(sid, ...) .tablero_diferencias(sid, .tablero_dif_entrada(list(...)))

.tdf_grupo <- function(r, codigo) Filter(function(g) identical(g$codigo, codigo), r$grupos)[[1]]

# El cruce y la frecuencia que publicaría un bloque, con la fuente y el documento de la sesión.
.tdf_resolver <- function(sid, consulta, corte = NULL, filtro_pagina = NULL) {
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  .tablero_resolver_consulta(f, consulta, corte, ctx$documento$minimo_casos, filtros = ctx$documento$cortes,
                             filtro_pagina = filtro_pagina)
}

.tdf_celda <- function(r, codigo, segmento = NA_character_) {
  Filter(function(c) identical(c$codigo, codigo) && identical(c$segmento_codigo %||% NA_character_, segmento), r$celdas)[[1]]
}

# --- 1. Por grupo ------------------------------------------------------------------------

test_that("por grupo: valor y base del cruce publicado, total de la frecuencia y marcas frente al resto (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")
  expect_identical(r$modo, "por")
  expect_identical(r$estado, "con_marcas")
  expect_identical(r$etiqueta, "De acuerdo")
  cruce <- .tdf_resolver(sid, list(medida = "cruce", variables = list("A1_leg"), cruce = "M5_district"))
  frec <- .tdf_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg")))
  expect_identical(vapply(r$grupos, `[[`, "", "codigo"),
                   unique(vapply(cruce$celdas, `[[`, "", "segmento_codigo")))
  for (g in r$grupos) {
    c <- .tdf_celda(cruce, "4", g$codigo)
    expect_identical(g$valor, c$valor, info = g$codigo)
    expect_identical(g$base, c$denominador, info = g$codigo)
    expect_equal(g$diferencia, g$valor - g$resto, tolerance = 1e-12)
    expect_true(is.finite(g$p) && is.finite(g$p_ajustado) && g$p_ajustado >= g$p)
  }
  expect_identical(r$total$valor, .tdf_celda(frec, "4")$valor)
  expect_identical(r$total$base, frec$base)
  ate <- .tdf_grupo(r, "ate"); sjm <- .tdf_grupo(r, "sjm")
  expect_identical(c(ate$veredicto, ate$direccion, ate$marca), c("marcada", "mayor", "▲"))
  expect_identical(c(sjm$veredicto, sjm$direccion, sjm$marca), c("fragil", "menor", "▽"))
  # El resto es la proporción de los demás grupos juntos (sin ponderación: casos).
  otros <- Filter(function(g) !identical(g$codigo, "ate"), r$grupos)
  resto <- sum(vapply(otros, function(g) g$valor * g$base, 0)) / sum(vapply(otros, `[[`, 0L, "base"))
  expect_equal(ate$resto, resto, tolerance = 1e-12)
  expect_identical(r$nota[[1]], .sig_texto_linea_marcas(r$regla, hay_fragiles = TRUE, frente_al_resto = TRUE))
  expect_identical(r$regla$correccion, "bonferroni_fila")
  expect_identical(r$regla$base_minima, 30)
})

# --- 2. Con el total ---------------------------------------------------------------------

test_that("con el total: una parte por filtro declarado sin la propia pregunta; el tope deja fuera un grupo con su causa (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_pedir(sid, variable = "M4_employment", codigo = "1", por = "total")
  expect_identical(r$modo, "total")
  expect_identical(vapply(r$partes, `[[`, "", "por"), c("M5_district", "E2_sex", "M3_edu"))
  expect_length(r$omitidos, 1L)
  expect_identical(r$omitidos[[1]]$por, "M4_employment")
  expect_identical(r$omitidos[[1]]$motivo, "propia_pregunta")
  for (p in r$partes) {
    unico <- .tdf_pedir(sid, variable = "M4_employment", codigo = "1", por = p$por)
    expect_identical(p$grupos, unico$grupos, info = p$por)
  }
  expect_identical(r$estado, if (any(vapply(r$partes, `[[`, "", "estado") == "con_marcas")) "con_marcas" else "ninguna")

  # Con dos filtros, el grupo que no es ninguno de ellos suma tres preguntas: fuera, con su causa.
  corte <- list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "2"))
  t2 <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "total", corte = corte)
  expect_identical(vapply(t2$partes, `[[`, "", "por"), c("E2_sex", "M3_edu", "M4_employment")[1:2])
  fuera <- Filter(function(o) identical(o$por, "M5_district"), t2$omitidos)[[1]]
  expect_identical(fuera$motivo, "tope")
  expect_identical(t2$corte, corte)                          # arriba, el corte del total: sin la propia pregunta
  expect_match(fuera$mensaje, "tope es 2", fixed = TRUE)
  # La parte por sexo no responde al filtro de sexo: compara a hombres y mujeres con el de nivel.
  sexo <- Filter(function(p) identical(p$por, "E2_sex"), t2$partes)[[1]]
  expect_identical(sexo$corte, list(list(variable = "M3_edu", codigo = "2")))
  expect_gt(length(sexo$grupos), 1L)
})

test_that("con el total sin ninguna diferencia: estado ninguna y la frase de las láminas (acnur_acg)", {
  sid <- .tdf_abrir()
  doc <- .tdf_doc(); doc$cortes$variables <- list("E2_sex", "M3_edu")
  doc$rotulos <- list(E2_sex = "Sexo", M3_edu = "Nivel educativo")   # el rótulo del documento, no la pregunta entera
  .tdf_guardar(sid, doc)
  r <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "total")
  expect_identical(r$estado, "ninguna")
  expect_identical(vapply(r$partes, `[[`, "", "estado"), c("ninguna", "ninguna"))
  expect_identical(r$nota[[1]], "Sin diferencias por sexo ni nivel educativo.")
  expect_identical(r$nota[[2]], .sig_texto_metodo(r$regla))
  # Una pregunta excluida del tablero no sirve como grupo: fuera, con su causa.
  doc$excluidas <- list("M3_edu")
  .tdf_guardar(sid, doc)
  ex <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "total")
  expect_identical(vapply(ex$partes, `[[`, "", "por"), "E2_sex")
  expect_identical(ex$omitidos[[1]]$motivo, "excluida")
  doc$excluidas <- list()
  # Una parte que se abstiene (la página fija el sexo) se dice arriba y la cabecera ya no dice "Sin diferencias".
  pag <- .tdf_doc(filtro_pagina = list(variable = "E2_sex", codigo = "1")); pag$cortes$variables <- list("E2_sex", "M3_edu")
  pag$rotulos <- doc$rotulos
  .tdf_guardar(sid, pag)
  ab <- .tdf_pedir(sid, variable = "A7_trust", codigo = "1", por = "total")
  fijo <- .tdf_pedir(sid, variable = "A1_leg", codigo = "3", por = "total", bloque = "leg")
  expect_identical(ab$avisos[vapply(ab$avisos, function(a) identical(a$codigo, "parte_abstenida"), NA)], list())
  expect_identical(vapply(fijo$partes, `[[`, "", "estado"), c("abstencion", "ninguna"))
  expect_identical(c(fijo$estado, fijo$motivo), c("abstencion", "menos_de_dos_grupos"))
  expect_identical(fijo$nota[[1]], "Por sexo no se marcan diferencias: con este filtro el grupo no tiene dos categorías con casos.")
  expect_identical(fijo$nota[[2]], "Por nivel educativo, la prueba no marca ningún grupo.")
  expect_false(any(grepl("Sin diferencias", unlist(fijo$nota))))
  .tdf_guardar(sid, doc)
  # Sin filtros declarados no hay con qué comparar: error con su causa, no una tarjeta vacía.
  doc$cortes$variables <- list()
  .tdf_guardar(sid, doc)
  e <- tryCatch(.tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "total"), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_DIFERENCIAS")
  expect_equal(e$status, 409)
})

# --- 3. Con otra respuesta ---------------------------------------------------------------

test_that("con otra respuesta: dos valores por grupo del cruce publicado, sin prueba y con su motivo (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex", otra = "5")
  expect_identical(r$modo, "otra")
  expect_identical(r$estado, "sin_prueba")
  expect_identical(r$motivo, "misma_pregunta")
  expect_identical(r$etiqueta_otra, "Totalmente de acuerdo")
  expect_identical(r$nota, list(.sig_texto_abstencion("misma_pregunta")))
  cruce <- .tdf_resolver(sid, list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex"))
  for (g in r$grupos) {
    expect_identical(g$valor, .tdf_celda(cruce, "4", g$codigo)$valor)
    expect_identical(g$valor_otra, .tdf_celda(cruce, "5", g$codigo)$valor)
    expect_true(is.na(g$marca) && is.na(g$p) && is.na(g$resto) && is.na(g$veredicto))
  }
  frec <- .tdf_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg")))
  expect_identical(r$total$valor_otra, .tdf_celda(frec, "5")$valor)
  e <- tryCatch(.tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "total", otra = "5"), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_DIFERENCIAS")
})

# --- 4 y 5. Base que no alcanza y sin diferencias -------------------------------------------

test_that("un grupo con menos casos que la base mínima se muestra como referencia y no se compara (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex")
  otro <- .tdf_grupo(r, "3")   # "Otro": 2 casos
  expect_identical(otro$base, 2L)
  expect_true(is.finite(otro$valor))
  expect_identical(otro$veredicto, "no_comparable")
  expect_identical(otro$motivo, "base")
  expect_identical(otro$motivo_texto, "n = 2, no se compara")
  expect_true(is.na(otro$marca) && is.na(otro$p))
  expect_true(.sig_texto_bases_chicas(r$regla, "Otro") %in% unlist(r$nota))
  # Hombre y mujer sí se prueban, cada uno frente al resto.
  expect_true(all(vapply(r$grupos[1:2], function(g) is.finite(g$p), logical(1))))
})

test_that("sin diferencias: estado ninguna con la nota del motor y la línea de las diferencias bajo el umbral (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M3_edu")
  expect_identical(r$estado, "ninguna")
  expect_true(all(vapply(r$grupos, function(g) is.na(g$marca), logical(1))))
  expect_identical(.tdf_grupo(r, "3")$veredicto, "bajo_umbral")
  # Educación superior difiere de forma significativa por menos de 10 puntos: la nota lo dice y no afirma "ninguna".
  expect_identical(r$nota, list("Hay diferencias significativas de menos de 10 puntos: no se marcan.", .sig_texto_metodo(r$regla)))
  # Sin ninguna significativa, la frase de las cifras extremas.
  s <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex")
  expect_identical(s$estado, "ninguna")
  expect_identical(s$nota[[2]], "Ninguno de los dos grupos comparados se distingue del resto con esta muestra: 51 % (Hombre) y 51 % (Mujer).")
  expect_identical(s$nota[[3]], .sig_texto_metodo(s$regla))
})

test_that("texto propio sin marcas: cada grupo frente al resto, con su forma para dos grupos, uno, iguales y frágiles ocultas", {
  g <- function(etiqueta, valor, veredicto = "no_significativa", motivo = NA_character_) {
    list(codigo = etiqueta, etiqueta = etiqueta, base = 100L, valor = valor, veredicto = veredicto, motivo = motivo)
  }
  regla <- list(prueba = "z", correccion = "bonferroni_fila", alfa = 0.05, umbral_puntos = 10, base_minima = 30)
  texto <- function(...) .tablero_dif_texto_ninguna(list(...))
  expect_identical(texto(g("A", 0.42), g("B", 0.5), g("C", 0.58)),
                   "Ningún grupo se distingue del resto con esta muestra: van del 42 % (A) al 58 % (C).")
  expect_identical(texto(g("A", 0.42), g("B", 0.5), g("C", 0.58), g("D", 0.9, "no_comparable", "base")),
                   "Ninguno de los grupos comparados se distingue del resto con esta muestra: van del 42 % (A) al 58 % (C).")
  expect_identical(texto(g("A", 0.5), g("B", 0.4)),
                   "Ninguno de los dos grupos se distingue del otro con esta muestra: 50 % (A) y 40 % (B).")
  # Con un tercero sin comparar, el resto de cada uno no es solo el otro.
  expect_identical(texto(g("A", 0.5), g("B", 0.4), g("C", 0.9, "no_comparable", "base")),
                   "Ninguno de los dos grupos comparados se distingue del resto con esta muestra: 50 % (A) y 40 % (B).")
  # Tampoco con una categoría con casos que no es columna del cruce.
  expect_identical(.tablero_dif_texto_ninguna(list(g("A", 0.5), g("B", 0.4)), con_casos = 3L),
                   "Ninguno de los dos grupos comparados se distingue del resto con esta muestra: 50 % (A) y 40 % (B).")
  expect_identical(texto(g("A", 0.5), g("B", 0.9, "no_comparable", "base")),
                   "El único grupo comparado no se distingue del resto con esta muestra: 50 % (A).")
  expect_identical(texto(g("A", 0.501), g("B", 0.502), g("C", 0.503)),
                   "Ningún grupo se distingue del resto con esta muestra: todos con cerca del 50 %.")
  # Un grupo sin casos no se ve en la tarjeta: no cuenta como grupo sin comparar.
  expect_identical(texto(g("A", 0.5), g("B", 0.4), g("C", NA_real_, "no_comparable", "sin_casos")),
                   "Ninguno de los dos grupos se distingue del otro con esta muestra: 50 % (A) y 40 % (B).")
  for (t in list(texto(g("A", 0.42), g("B", 0.58), g("C", 0.5)), texto(g("A", 0.5), g("B", 0.4)))) {
    expect_false(grepl("Ninguna diferencia|no se distinguen", t))
  }
  # Con la regla que oculta las frágiles, no se dice que ningún grupo se distingue.
  regla$fragiles <- "ocultar"
  nota <- .tablero_dif_nota("ninguna", list(g("A", 0.4, "fragil"), g("B", 0.5), g("C", 0.45)), regla, NULL)
  expect_false(any(grepl("se distingue", nota)))
  expect_match(nota[[1]], "frágiles", fixed = TRUE)
})

# --- 6 y 7. Tope y filtros -------------------------------------------------------------------

test_that("tope: un grupo más dos filtros son tres preguntas y fallan con E_TABLERO_CORTE (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  corte <- list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "2"))
  e <- tryCatch(.tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district", corte = corte),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$tope, 2L)
  # Con un filtro sí cabe, y el filtro de la propia pregunta o del grupo no cuenta.
  uno <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district", corte = corte[1])
  expect_identical(uno$corte, corte[1])
  propio <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex", corte = corte)
  expect_identical(propio$corte, corte[2])
})

test_that("filtros: el del grupo no se aplica y se avisa; el fijo de la página sí, también en el total (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  sin <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")
  con <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district",
                    corte = list(list(variable = "M5_district", codigo = "ate")))
  expect_identical(con$grupos, sin$grupos)   # los seis distritos, no solo Ate
  expect_length(con$grupos, 6L)
  aviso <- Filter(function(a) identical(a$codigo, "filtro_propio_no_aplica"), con$avisos)
  expect_length(aviso, 1L)
  expect_identical(aviso[[1]]$variables, list("M5_district"))
  expect_length(Filter(function(a) identical(a$codigo, "filtro_propio_no_aplica"), sin$avisos), 0L)

  fijo <- list(variable = "E2_sex", codigo = "1")
  .tdf_guardar(sid, .tdf_doc(filtro_pagina = fijo))
  pag <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district", bloque = "leg")
  expect_identical(pag$corte, list(fijo))
  cruce <- .tdf_resolver(sid, list(medida = "cruce", variables = list("A1_leg"), cruce = "M5_district"), filtro_pagina = fijo)
  for (g in pag$grupos) expect_identical(g$base, .tdf_celda(cruce, "4", g$codigo)$denominador)
  frec <- .tdf_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg")), filtro_pagina = fijo)
  expect_identical(pag$total$base, frec$base)
  expect_lt(pag$total$base, sin$total$base)
  # Sin el bloque, la consulta no conoce la página: sin filtro.
  expect_identical(.tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")$corte, list())
  e <- tryCatch(.tdf_pedir(sid, variable = "A7_trust", codigo = "1", por = "M5_district", bloque = "leg"),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_DIFERENCIAS")
})

# --- 8. Múltiple -------------------------------------------------------------------------

test_that("respuesta múltiple: la base de cada grupo es de personas, la del cruce, y el total el de la múltiple (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_pedir(sid, variable = "D1_information", codigo = "1", por = "E2_sex")
  cruce <- .tdf_resolver(sid, list(medida = "cruce", variables = list("D1_information"), cruce = "E2_sex"))
  mult <- .tdf_resolver(sid, list(medida = "multiple", variables = list("D1_information")))
  expect_false(isTRUE(cruce$proporciones_suman_uno))
  for (g in r$grupos) {
    expect_identical(g$base, .tdf_celda(cruce, "1", g$codigo)$denominador, info = g$codigo)
    expect_identical(g$valor, .tdf_celda(cruce, "1", g$codigo)$valor, info = g$codigo)
  }
  expect_identical(r$total$base, mult$base)
  expect_identical(r$total$valor, .tdf_celda(mult, "1")$valor)
  # Personas, no menciones: la base no cambia de una opción a otra.
  r2 <- .tdf_pedir(sid, variable = "D1_information", codigo = "2", por = "E2_sex")
  expect_identical(vapply(r2$grupos, `[[`, 0L, "base"), vapply(r$grupos, `[[`, 0L, "base"))
})

# --- 9. Modo estricto --------------------------------------------------------------------

test_that("modo estricto: la tarjeta no publica ninguna cifra que el cruce estricto no publique (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid, .tdf_doc(proteccion = "estricta"))
  r <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex")
  expect_identical(r$proteccion, "estricta")
  ctx <- .tablero_ctx(sid)
  cruce <- .tablero_resolver_consulta(.tablero_ctx_fuente(ctx), list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex"),
                                      NULL, ctx$documento$minimo_casos, filtros = ctx$documento$cortes)
  for (g in r$grupos) {
    c <- .tdf_celda(cruce, "4", g$codigo)
    if (identical(c$estado, "publicable")) {
      expect_identical(g$valor, c$valor); expect_identical(g$base, c$denominador)
    } else {
      expect_true(is.na(g$valor), info = g$codigo)
      expect_identical(g$base, c$denominador, info = g$codigo)
      expect_identical(g$motivo, c$estado)
    }
  }
  otro <- .tdf_grupo(r, "3")
  expect_identical(otro$motivo, "suprimida")
  expect_true(is.na(otro$base))
  # Con una celda protegida en la fila, nadie publica el resto ni la diferencia: el resto despejaría la celda.
  for (g in r$grupos) expect_true(is.na(g$resto) && is.na(g$diferencia) && is.na(g$p) && is.na(g$p_ajustado))
  expect_length(Filter(function(a) identical(a$codigo, "resto_protegido"), r$avisos), 1L)
  # Discriminante: en modo aviso el mismo pedido sí publica el resto y la base de "Otro".
  .tdf_guardar(sid, .tdf_doc(proteccion = "aviso"))
  a <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex")
  expect_true(is.finite(.tdf_grupo(a, "1")$resto))
  expect_identical(.tdf_grupo(a, "3")$base, 2L)
  # Fila sin celdas protegidas: estricto y aviso publican lo mismo.
  .tdf_guardar(sid, .tdf_doc(proteccion = "estricta"))
  e3 <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M3_edu")
  .tdf_guardar(sid, .tdf_doc(proteccion = "aviso"))
  a3 <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M3_edu")
  expect_identical(e3$grupos, a3$grupos)
})

# --- 10. Paridad con las láminas -------------------------------------------------------------

# Tarjeta de lámina para una opción y un cruce: la evaluación de las láminas (`.tarjetas_evaluar_cruce`) sobre la fuente
# de Gráficos, con la regla y la familia del inspector, armada como la lámina (`.tarjetas_seleccionar`).
.tdf_tarjeta_lamina <- function(sid, var, fila, cruce) {
  sc <- .sig_contexto_sesion(sid)
  ev <- .tarjetas_evaluar_cruce(sc$fuente, var, cruce, sc$ctx$regla, sc$ctx$familia, filas = fila)
  t <- .tarjetas_seleccionar(ev$pruebas, ev$celdas, ev$grupos, ev$totales, "multiple", cruce)
  list(ev = ev, tarjeta = if (length(t)) t[[1]] else NULL)
}

.tdf_marcados <- function(r) {
  m <- Filter(function(g) !is.na(g$marca), r$grupos)
  data.frame(codigo = vapply(m, `[[`, "", "codigo"),
             dir = ifelse(vapply(m, `[[`, "", "direccion") == "mayor", "up", "down"),
             fragil = vapply(m, function(g) identical(g$veredicto, "fragil"), logical(1)),
             p = 100 * vapply(m, `[[`, 0, "valor"), stringsAsFactors = FALSE)
}

.tdf_paridad <- function(sid, var, codigo, fila, cruce) {
  r <- .tdf_pedir(sid, variable = var, codigo = codigo, por = cruce)
  lam <- .tdf_tarjeta_lamina(sid, var, fila, cruce)
  mios <- .tdf_marcados(r)
  if (is.null(lam$tarjeta)) {
    expect_identical(nrow(mios), 0L)
  } else {
    esp <- lam$tarjeta$grupos[, c("codigo", "dir", "fragil", "p")]
    mios <- mios[match(esp$codigo, mios$codigo), , drop = FALSE]
    rownames(mios) <- NULL; rownames(esp) <- NULL
    expect_equal(mios, esp, tolerance = 1e-9)
  }
  # El mismo p ajustado de cada prueba significativa de la lámina.
  for (i in seq_len(nrow(lam$ev$pruebas))) {
    g <- .tdf_grupo(r, lam$ev$pruebas$grupo[i])
    expect_equal(g$p_ajustado, lam$ev$pruebas$p_ajustado[i], tolerance = 1e-12)
  }
  # Y la misma base y proporción de cada grupo que la lámina.
  for (g in r$grupos) {
    ce <- lam$ev$celdas[lam$ev$celdas$grupo == g$codigo, , drop = FALSE]
    expect_identical(as.integer(ce$n), g$base, info = g$codigo)
    expect_equal(ce$p / 100, g$valor, tolerance = 1e-12, info = g$codigo)
  }
  r
}

test_that("paridad con las tarjetas de las láminas: mismas marcas, mismo p ajustado, mismas bases (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  r <- .tdf_paridad(sid, "A1_leg", "4", "De acuerdo", "M5_district")
  expect_gt(nrow(.tdf_marcados(r)), 1L)                   # la paridad no es por ausencia de marcas
  r2 <- .tdf_paridad(sid, "A1_leg", "4", "De acuerdo", "E2_sex")
  expect_identical(nrow(.tdf_marcados(r2)), 0L)
  .tdf_paridad(sid, "A7_trust", "1", names(Filter(function(cs) "1" %in% cs,
    .sig_indicadores(.tablero_fuente(sid)$data, "A7_trust")$codigos))[[1]], "M3_edu")
})

test_that("paridad con la familia de Benjamini-Hochberg del estudio: el corte en vivo se ajusta por interpolación (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  cfg <- .graficos_config_get(sid)
  cfg$significancia <- list(correccion = "bh_informe")
  .graficos_config_set(sid, cfg)
  sc <- .sig_contexto_sesion(sid)
  expect_identical(sc$ctx$regla$correccion, "bh_informe")
  expect_gt(sc$ctx$m, 0L)
  r <- .tdf_paridad(sid, "A1_leg", "4", "De acuerdo", "M5_district")
  expect_identical(r$regla$correccion, "bh_informe")
  expect_match(r$nota[[1]], "Benjamini-Hochberg", fixed = TRUE)
  ate <- .tdf_grupo(r, "ate")
  expect_equal(ate$p_ajustado, .sig_bh_q(ate$p, sc$ctx$familia), tolerance = 1e-12)
})

# --- 12. Cortes declarados y filtros del lector (decisión D8) -------------------------------

test_that("D8: un filtro del lector da las cifras del corte sin marcar; el mismo filtro declarado por la escena sí marca (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  sexo <- list(list(variable = "E2_sex", codigo = "1"))
  declarado <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district", corte = sexo)
  vivo <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district", lector = sexo)
  # Las cifras son las mismas: los dos filtran por el mismo corte.
  expect_identical(vapply(vivo$grupos, `[[`, 0, "valor"), vapply(declarado$grupos, `[[`, 0, "valor"))
  expect_identical(vapply(vivo$grupos, `[[`, 0L, "base"), vapply(declarado$grupos, `[[`, 0L, "base"))
  expect_identical(vivo$total, declarado$total)
  # Solo el declarado prueba.
  expect_true(declarado$estado %in% c("con_marcas", "ninguna"))
  expect_identical(vivo$estado, "sin_prueba")
  expect_identical(vivo$motivo, "corte_en_vivo")
  expect_true(all(vapply(vivo$grupos, function(g) is.na(g$marca) && is.na(g$veredicto), logical(1))))
  expect_identical(vivo$nota[[1]], .sig_texto_abstencion("corte_en_vivo"))
  # Un filtro del lector igual al de la escena no es nuevo: se marca como el declarado.
  igual <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district", corte = sexo, lector = sexo)
  expect_identical(igual$estado, declarado$estado)
  # El del lector sobre la pregunta del grupo no se aplica (y se avisa): la tarjeta sigue marcando.
  grupo <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district",
                      lector = list(list(variable = "M5_district", codigo = "ate")))
  expect_identical(grupo$estado, "con_marcas")
  # Con el total: la parte por la pregunta del filtro se prueba (el filtro no se le aplica); las demás no, y la nota
  # las nombra.
  tot <- .tdf_pedir(sid, variable = "A1_leg", codigo = "4", por = "total", lector = list(list(variable = "M3_edu", codigo = "2")))
  motivos <- stats::setNames(vapply(tot$partes, function(p) p$motivo %||% NA_character_, ""), vapply(tot$partes, `[[`, "", "por"))
  expect_true(is.na(motivos[["M3_edu"]]))
  expect_true(all(motivos[names(motivos) != "M3_edu"] == "corte_en_vivo"))
  expect_true(tot$estado %in% c("con_marcas", "ninguna"))
  expect_true(any(grepl("se puso al presentar", unlist(tot$nota), fixed = TRUE)))
})

test_that("D8: el filtro del lector reemplaza al de la escena en la misma pregunta y solo cuenta como nuevo si cambia", {
  j <- .tablero_dif_juntar_lector(list(list(variable = "a", codigo = "1"), list(variable = "b", codigo = "2")),
                                  list(list(variable = "b", codigo = "3")))
  expect_identical(vapply(j$corte, `[[`, "", "codigo"), c("1", "3"))
  expect_identical(j$en_vivo, "b")
  expect_identical(.tablero_dif_juntar_lector(list(list(variable = "a", codigo = "1")), list(list(variable = "a", codigo = "1")))$en_vivo,
                   character(0))
  expect_identical(.tablero_dif_juntar_lector(NULL, NULL), list(corte = list(), en_vivo = character(0)))
})

# --- Guardas unitarias ---------------------------------------------------------------------

test_that("un grupo cuya prueba no cuenta lo mismo que el cruce no se marca y se avisa", {
  cruce <- list(celdas = list(
    list(codigo = "1", etiqueta = "Sí", segmento_codigo = "a", segmento_etiqueta = "A", valor = 0.8, denominador = 50L, estado = "publicable"),
    list(codigo = "1", etiqueta = "Sí", segmento_codigo = "b", segmento_etiqueta = "B", valor = 0.2, denominador = 50L, estado = "publicable")))
  ev <- list(
    celdas = data.frame(fila = "Sí", grupo = c("a", "b"), p = c(0.8, 0.25), n = c(50, 50), comparable = TRUE,
                        motivo = NA_character_, stringsAsFactors = FALSE),
    pares = data.frame(fila = "Sí", a = c("a", ".resto"), b = c(".resto", "b"), p_a = c(0.8, 0.8), p_b = c(0.2, 0.2),
                       dif = 0.6, p = 1e-6, p_ajustado = 2e-6, veredicto = "marcada", stringsAsFactors = FALSE),
    marcas = data.frame(fila = "Sí", grupo = c("a", "b"), flecha = c("▲", "▼"), stringsAsFactors = FALSE))
  out <- .tablero_dif_grupos(cruce, ev, "1", "Sí", NULL, NULL, probar = TRUE, estricta = FALSE)
  expect_identical(out$grupos[[1]]$marca, "▲")
  expect_identical(out$grupos[[2]]$motivo, "no_cuadra")
  expect_true(is.na(out$grupos[[2]]$marca))
  expect_identical(out$avisos[[1]]$codigo, "no_cuadra")
})

test_that("textos nuevos del motor: dos respuestas de una pregunta, fuera de la prueba y bajo el umbral", {
  expect_match(.sig_texto_abstencion("misma_pregunta"), "salen de las mismas personas", fixed = TRUE)
  expect_match(.sig_texto_abstencion("fuera_de_prueba"), "^No se marcan diferencias:")
  expect_match(.sig_texto_abstencion("menos_de_dos_grupos"), "^No se marcan diferencias:")
  expect_identical(.sig_texto_bajo_umbral(list(umbral_puntos = 12)),
                   "Hay diferencias significativas de menos de 12 puntos: no se marcan.")
  expect_null(.sig_texto_bajo_umbral(list(umbral_puntos = 0)))
  expect_error(.sig_texto_abstencion("otra_cosa"))
})

# --- 11. Ruta HTTP ---------------------------------------------------------------------------

.tdf_llamar <- function(sid, body = NULL, crudo = NULL) {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, "/api/dashboard/tablero/diferencias") && "POST" %in% e$verbs,
                      logical(1)))
  expect_length(hit, 1L)
  req <- new.env(parent = emptyenv())
  req$HTTP_X_PULSO_SESSION <- sid
  req$postBody <- crudo %||% as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
  res <- new.env(parent = emptyenv())
  res$status <- 200L
  res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)
  list(status = as.integer(res$status), json = out, serializer = endpoints[[hit]]$serializer)
}

test_that("POST /diferencias: 200 con la tarjeta, errores con su código y un p chico no sale como 0 (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  rev <- .tablero_leer(session_get(sid))$revision
  ok <- .tdf_llamar(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district"))
  expect_identical(ok$status, 200L)
  expect_true(ok$json$ok)
  expect_identical(ok$json$estado, "con_marcas")
  expect_identical(.tablero_leer(session_get(sid))$revision, rev)   # lectura pura: no guarda el documento
  # Un p del orden de 1e-5 sale con sus cifras significativas, no como 0; el valor, con la precisión del paquete
  # (TABLERO_JSON_DIGITOS, test-dashboard-tablero-precision.R), no redondeado a 4 cifras.
  res <- new.env(parent = emptyenv()); res$setHeader <- function(...) invisible(NULL)
  res$toResponse <- function() list(body = res$body)
  cuerpo <- ok$serializer(list(p = 1.5e-5, valor = 0.62068965), list(), res, function(req, res, err) stop(err))$body
  expect_identical(as.character(cuerpo), '{"p":1.5e-05,"valor":0.62068965}')

  no_es <- .tdf_llamar(sid, list(variable = "A1_leg", codigo = "77", por = "M5_district"))
  expect_identical(no_es$status, 400L)
  expect_identical(no_es$json$error$code, "E_TABLERO_DIFERENCIAS")
  ajeno <- .tdf_llamar(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district", comparar = TRUE))
  expect_identical(ajeno$json$error$code, "E_BAD_REQUEST")
  falta <- .tdf_llamar(sid, list(variable = "A1_leg", por = "M5_district"))
  expect_identical(falta$json$error$code, "E_TABLERO_DIFERENCIAS")
  tope <- .tdf_llamar(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district",
                                corte = list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "2"))))
  expect_identical(tope$status, 400L)
  expect_identical(tope$json$error$code, "E_TABLERO_CORTE")
  bloque <- .tdf_llamar(sid, list(variable = "A1_leg", codigo = "4", por = "M5_district", bloque = "no_existe"))
  expect_identical(bloque$status, 404L)
  expect_identical(bloque$json$error$code, "E_TABLERO_BLOQUE")
})

test_that("la ruta de diferencias no entra al modo público", {
  withr::local_envvar(PULSO_PUBLIC_MODE = "1")
  expect_false(public_request_allowed("POST", "/api/dashboard/tablero/diferencias"))
})

# --- 12. Servicio con contexto y proyección publicable (contrato E3, 21.3 y 21.4) ------------------

test_that("la ruta es un envoltorio del servicio con contexto; con la regla ya leída da lo mismo (acnur_acg)", {
  sid <- .tdf_abrir()
  .tdf_guardar(sid)
  entrada <- .tablero_dif_entrada(list(variable = "A1_leg", codigo = "4", por = "M5_district",
                                       corte = list(list(variable = "E2_sex", codigo = "1")), bloque = "leg"))
  r <- .tablero_diferencias(sid, entrada)
  ctx <- .tablero_ctx(sid)
  expect_identical(.tablero_diferencias_en(ctx, entrada), r)
  regla <- .tablero_dif_regla(sid, .tablero_ctx_fuente(ctx))
  expect_identical(.tablero_diferencias_en(.tablero_ctx(sid), entrada, regla = regla), r)
  # El contexto del armado trae el documento con los gráficos propios como páginas: misma tarjeta.
  ctx_armado <- .tablero_ctx(sid, .tablero_documento_con_graficos(.tablero_leer(session_get(sid))))
  expect_identical(.tablero_diferencias_en(ctx_armado, entrada), r)
})

test_that("la proyección publicable elige campos: sin p, p ajustado, regla, ok, base_datos ni nota; las líneas como 'lineas'", {
  g <- list(codigo = "1", etiqueta = "A", base = 40L, valor = 0.5, estado_celda = "publicable", resto = 0.4, diferencia = 0.1,
            p = 0.01, p_ajustado = 0.02, veredicto = "marcada", direccion = "mayor", marca = "▲", motivo = NA_character_,
            motivo_texto = NA_character_)
  r <- list(ok = TRUE, modo = "por", estado = "con_marcas", variable = "v", codigo = "1", etiqueta = "Sí", otra = NA_character_,
            etiqueta_otra = NA_character_, por = "g", etiqueta_por = "Grupo",
            corte = list(list(variable = "f", codigo = "2")), ponderado = FALSE, proteccion = "aviso",
            total = list(valor = 0.45, base = 80L, estado = "publicable"), grupos = list(g), partes = list(),
            omitidos = list(list(por = "x", motivo = "tope", mensaje = "m")),
            regla = list(prueba = "z"), nota = list("Línea uno."), motivo = NA_character_,
            avisos = list(list(codigo = "filtro_no_aplica", mensaje = "m", base_datos = "Interna", variables = list("f"))),
            base_datos = "Interna")
  x <- .tablero_dif_publicable(r)
  expect_identical(names(x), .TABLERO_DIF_PUBLICABLE_ARRIBA)
  expect_identical(x$lineas, list("Línea uno."))
  expect_identical(names(x$grupos[[1]]), setdiff(.TABLERO_DIF_PUBLICABLE_GRUPO, "valor_otra"))
  expect_identical(x$avisos, list(list(codigo = "filtro_no_aplica", mensaje = "m")))
  expect_false(grepl("Interna", jsonlite::toJSON(x, auto_unbox = TRUE), fixed = TRUE))
  # Con el total: cada parte con la misma proyección.
  parte <- r[setdiff(names(r), c("ok", "modo", "ponderado", "proteccion", "regla", "base_datos"))]
  rt <- r
  rt$modo <- "total"; rt$grupos <- list(); rt$partes <- list(parte)
  t <- .tablero_dif_publicable(rt)
  expect_identical(names(t$partes[[1]]), setdiff(.TABLERO_DIF_PUBLICABLE_ARRIBA, c("modo", "ponderado", "proteccion")))
  expect_false("p" %in% names(t$partes[[1]]$grupos[[1]]))
})

# --- Fixture compartido con TypeScript: respuesta de la ruta y su proyección ------------------------

.tdf_cuerpo_ruta <- function(sid, body) {
  ok <- .tdf_llamar(sid, body)
  expect_identical(ok$status, 200L)
  res <- new.env(parent = emptyenv()); res$setHeader <- function(...) invisible(NULL)
  res$toResponse <- function() list(body = res$body)
  cuerpo <- ok$serializer(ok$json, list(), res, function(req, res, err) stop(err))$body
  jsonlite::fromJSON(if (is.raw(cuerpo)) rawToChar(cuerpo) else as.character(cuerpo), simplifyVector = FALSE)
}

.tdf_claves_todas <- function(x) if (is.list(x)) c(names(x), unlist(lapply(x, .tdf_claves_todas), use.names = FALSE)) else character(0)

# El fixture está versionado y lo leen tres pruebas del frontend. Esta prueba lo compara con lo que la ruta produce
# hoy y falla si difieren (K16 de la revisión de contratos del 2026-11-25: antes lo reescribía en cada corrida y lo
# comparaba con la función que acababa de producirlo, así que no podía fallar). Solo se reescribe a propósito:
#   TABLERO_REGENERAR_DIFERENCIAS_PUBLICADA=1 Rscript -e 'pkgload::load_all("api"); testthat::test_file("api/tests/testthat/test-dashboard-tablero-diferencias.R")'
# y el cambio del archivo se revisa en el diff antes de versionarlo.
.TDF_REGENERAR_FIXTURE <- "TABLERO_REGENERAR_DIFERENCIAS_PUBLICADA"

test_that("diferencias-publicada.json: la respuesta de la ruta y su proyección son las del fixture guardado (acnur_acg)", {
  sid <- .tdf_abrir()
  doc <- .tdf_doc()
  doc$cortes$variables <- list("M5_district", "E2_sex", "M3_edu")
  doc$rotulos <- list(M5_district = "Distrito", E2_sex = "Sexo", M3_edu = "Nivel educativo")
  .tdf_guardar(sid, doc)
  pedidos <- list(
    por_grupo = list(variable = "A1_leg", codigo = "4", por = "M5_district", corte = list(list(variable = "E2_sex", codigo = "1")),
                     bloque = "leg"),
    grupo_chico = list(variable = "A1_leg", codigo = "4", por = "E2_sex"),
    con_el_total = list(variable = "A1_leg", codigo = "4", por = "total"),
    otra_respuesta = list(variable = "A1_leg", codigo = "4", por = "E2_sex", otra = "5"))
  casos <- lapply(names(pedidos), function(n) {
    resp <- .tdf_cuerpo_ruta(sid, pedidos[[n]])
    list(nombre = n, pedido = pedidos[[n]], respuesta = resp, proyeccion = .tablero_dif_publicable(resp))
  })
  doc$proteccion <- "estricta"
  .tdf_guardar(sid, doc)
  pedido <- list(variable = "A1_leg", codigo = "4", por = "E2_sex")
  resp <- .tdf_cuerpo_ruta(sid, pedido)
  casos[[length(casos) + 1L]] <- list(nombre = "estricto", pedido = pedido, respuesta = resp, proyeccion = .tablero_dif_publicable(resp))
  por_nombre <- stats::setNames(casos, vapply(casos, `[[`, "", "nombre"))
  for (k in casos) {
    expect_length(intersect(.tdf_claves_todas(k$proyeccion), c("p", "p_ajustado", "regla", "nota", "ok", "base_datos")), 0L)
    expect_true(all(c("p", "regla", "nota", "base_datos") %in% .tdf_claves_todas(k$respuesta)), info = k$nombre)
    expect_identical(k$proyeccion$lineas, k$respuesta$nota, info = k$nombre)
  }
  # Cada caso trae lo que lo distingue: el fixture no es verde por ausencia.
  expect_identical(por_nombre$por_grupo$proyeccion$estado, "con_marcas")
  chico <- Filter(function(g) identical(g$codigo, "3"), por_nombre$grupo_chico$proyeccion$grupos)[[1]]
  expect_identical(chico$motivo_texto, "n = 2, no se compara")
  expect_gte(length(por_nombre$con_el_total$proyeccion$partes), 2L)
  expect_true(all(vapply(por_nombre$otra_respuesta$proyeccion$grupos, function(g) "valor_otra" %in% names(g), logical(1))))
  expect_identical(por_nombre$estricto$proyeccion$proteccion, "estricta")
  expect_true(any(vapply(por_nombre$estricto$proyeccion$grupos, function(g) is.null(g$valor), logical(1))))
  json <- enc2utf8(as.character(jsonlite::toJSON(
    list(origen = "acnur_acg; POST /api/dashboard/tablero/diferencias y .tablero_dif_publicable", casos = casos),
    auto_unbox = TRUE, null = "null", na = "null", digits = NA, pretty = TRUE)))
  ruta <- testthat::test_path("fixtures", "tablero", "diferencias-publicada.json")
  if (identical(Sys.getenv(.TDF_REGENERAR_FIXTURE), "1")) writeLines(json, ruta, useBytes = TRUE)
  expect_true(file.exists(ruta))
  guardado <- jsonlite::fromJSON(ruta, simplifyVector = FALSE)
  # Lo que la ruta produce hoy, leído como lo lee el frontend, contra lo guardado: caso por caso y el archivo entero.
  hoy <- jsonlite::fromJSON(json, simplifyVector = FALSE)
  expect_identical(vapply(guardado$casos, `[[`, "", "nombre"), vapply(hoy$casos, `[[`, "", "nombre"))
  for (i in seq_along(hoy$casos)) {
    k <- hoy$casos[[i]]
    expect_identical(guardado$casos[[i]]$respuesta, k$respuesta,
                     info = paste0(k$nombre, ": la respuesta de la ruta ya no es la del fixture; si el cambio es el esperado, ",
                                   "regenéralo con ", .TDF_REGENERAR_FIXTURE, "=1 y revisa su diff"))
    expect_identical(guardado$casos[[i]]$proyeccion, k$proyeccion, info = k$nombre)
  }
  expect_identical(guardado, hoy)
  expect_identical(paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n"), json)
  # La proyección de la respuesta guardada es la proyección guardada.
  for (k in guardado$casos) expect_identical(.tablero_dif_publicable(k$respuesta), k$proyeccion, info = k$nombre)
})
