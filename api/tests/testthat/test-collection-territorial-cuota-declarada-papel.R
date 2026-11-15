# Entregables territoriales con cuota declarada (ADR 0147; checklist de zonas Z20): el código 6 nombra las
# dimensiones declaradas, el ruteo y el consolidado tienen una columna por dimensión, el ámbito sólo sale
# cuando la unidad tiene estrato, la ficha con área imprime sus centros poblados con el tope, y el Excel
# dice lo que asigna, relee la etiqueta nueva y la anterior y mide sus cabeceras. Sin red.

.z20_config <- function() {
  cond <- list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
               niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))
  lugar <- list(clave = "lugar_nacimiento", etiqueta = "Lugar de nacimiento", tipo = "categorica", reparto = "proporciones",
                niveles = list(list(codigo = "urbano", etiqueta = "Urbano"), list(codigo = "periurbano", etiqueta = "Periurbano")),
                proporciones_por = list(`0801` = list(urbano = 0.5, periurbano = 0.5)), aplica_en = list(ciudades = list("0801")))
  list(
    territorios = list("080101", "150128"), sample_size_mode = "external_district",
    n_por_distrito = list(`080101` = 16L, `150128` = 8L),
    dimensiones_cuota = list(
      dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), cond, lugar),
      filtro_edad = list(min = 18L, max = 25L),
      sedes = list(list(id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101"),
        ambitos = list(
          list(id = "urbano", nombre = "Ciudad", tipo = "zonas", estrato = list(lugar_nacimiento = "urbano"),
               fichas_por_zona = list(`080101` = 1L)),
          list(id = "periurbano", nombre = "Centros poblados", tipo = "area", estrato = list(lugar_nacimiento = "periurbano"),
               centros_poblados = list(list(codigo = "cp01", nombre = "Huasao"), list(codigo = "cp02", nombre = "Tipón")),
               tope_por_punto = 10L)))),
      fichas = list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"), encuestas = 8L)))
}

.z20_sesion <- function(cfg = .z20_config()) {
  sid <- session_create()
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001"),
    list(codigo_pulso = "P930", nombre = "Encuestadora Ejemplo Dos", dni = "40000002")))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas jóvenes", fase = "field")
  sid
}

# Las fichas del envío por estrato: urbana (Cusco), periurbana (con área) y sin estrato (Rímac).
.z20_fichas <- function(sid) {
  u <- collection_territorial_unidades(sid, "territorial.principal")$units
  periurbana <- Find(function(f) length(f$area_asignada) > 0L, u)
  urbana <- Find(function(f) identical(f$estrato$lugar_nacimiento, "urbano"), u)
  rimac <- Find(function(f) !length(f$estrato), u)
  list(urbana = urbana, periurbana = periurbana, rimac = rimac)
}

.z20_texto <- function(sid, r) {
  force(r)  # registra el archivo antes de leer la sesión
  testthat::skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  path <- session_get(sid)$files[[r$file_id]]$path
  testthat::expect_true(file.exists(path))
  paste(system2("pdftotext", c("-layout", shQuote(path), "-"), stdout = TRUE), collapse = "\n")
}

test_that("el código 6 nombra las dimensiones declaradas; el heredado y un rótulo editado quedan como estaban", {
  sid <- .z20_sesion(); on.exit(session_delete(sid), add = TRUE)
  rot <- function(x) x$codigos[[match("6", vapply(x$codigos, `[[`, "", "codigo"))]]$rotulo
  f <- collection_territorial_formatos_get(sid)
  # Z23 (e): Cusco lleva el lugar de nacimiento como estrato de la ficha; sexo, condición de estudio y lugar de
  # nacimiento no caben en el rótulo y el 6 cae a "Fuera de cuota de la ficha".
  expect_identical(rot(f), "Fuera de cuota de la ficha")
  expect_identical(f$rotulos[["6"]], "Fuera de cuota de la ficha")
  # Lo que el estudio escribió no se toca.
  collection_territorial_formatos_put(sid, rotulos = list(`6` = "No cumple la cuota"))
  expect_identical(rot(collection_territorial_formatos_get(sid)), "No cumple la cuota")
  # Heredado (sexo × edad, por UMP): el rótulo de siempre.
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  sid2 <- .hre_session(); on.exit(session_delete(sid2), add = TRUE)
  hojas_ruta_enviar(sid2)
  collection_campaign_create(sid2, "territorial", "UMP Lima")
  expect_identical(rot(collection_territorial_formatos_get(sid2)), "Fuera de cuota (sexo o edad)")
  expect_identical(.mtf_rotulo_fuera_de_cuota(NULL), NULL)
})

test_that("Z23 (e): el código 6 nombra el estrato de la ficha o cae a \"Fuera de cuota de la ficha\"", {
  cond <- list(clave = "condicion", etiqueta = "Condición de estudio")
  lugar <- list(clave = "lugar_nacimiento", etiqueta = "Lugar de nacimiento")
  sexo <- list(clave = "sexo", etiqueta = "Sexo")
  lectura <- function(asignables) list(canon = list(declarado = TRUE, dimensiones = list(sexo, cond, lugar)), asignables = asignables)
  con <- function(lec) {
    local_mocked_bindings(collection_territorial_cuotas_lectura = function(envio) lec)
    .mtf_rotulo_fuera_de_cuota(list(kind = "cuotas"))
  }
  # Sin estrato (Lima): las dimensiones de la celda, como antes.
  expect_identical(con(lectura(list(list(role = "ficha", dimensiones = list(sexo, cond), estrato = list())))),
                   "Fuera de cuota (sexo o condición de estudio)")
  # Con estrato que cabe: lo nombra junto a las de la celda, en el orden del catálogo.
  expect_identical(con(lectura(list(list(role = "ficha", dimensiones = list(sexo), estrato = list(lugar_nacimiento = "urbano"))))),
                   "Fuera de cuota (sexo o lugar de nacimiento)")
  # No cabe: con fichas, "de la ficha"; sin fichas (cuota por zona), el genérico.
  largo <- list(dimensiones = list(sexo, cond), estrato = list(lugar_nacimiento = "periurbano"))
  expect_identical(con(lectura(list(c(list(role = "ficha"), largo)))), "Fuera de cuota de la ficha")
  expect_identical(con(lectura(list(c(list(role = "zona"), largo)))), "Fuera de cuota")
})

test_that("Z23 (e): el subtítulo del conteo dice la población elegible del filtro de edad del envío", {
  dims <- list(list(clave = "sexo", etiqueta = "Sexo"), list(clave = "condicion", etiqueta = "Condición de estudio"))
  expect_identical(.mtp_conteo_subtitulo(8L, list(), dims, "Urbano", list(min = 18L, max = 25L)),
                   "8 entrevistas a personas de 18 a 25 años por cuota de sexo y condición de estudio (Urbano)")
  expect_identical(.mtp_conteo_subtitulo(8L, list(), dims, "", list(min = 15L)),
                   "8 entrevistas a personas de 15 años o más por cuota de sexo y condición de estudio")
  # Sin filtro, ni la heredada ni la declarada suponen una edad.
  expect_identical(.mtp_conteo_subtitulo(8L, list(), dims), "8 entrevistas por cuota de sexo y condición de estudio")
  expect_identical(.mtp_conteo_subtitulo(120L), "120 entrevistas por cuota de sexo y edad")
  expect_identical(.mtp_conteo_poblacion(list(min = NA, max = NA)), "")

  sid <- .z20_sesion(); on.exit(session_delete(sid), add = TRUE)
  fx <- .z20_fichas(sid)
  for (f in list(fx$urbana, fx$periurbana, fx$rimac)) {
    txt <- gsub("\\s+", " ", .z20_texto(sid, collection_territorial_papel(sid, pieza = "conteo", unidad = f$unit_id)))
    expect_match(txt, "entrevistas a personas de 18 a 25 años por cuota de sexo y condición de estudio", fixed = TRUE, info = f$unit_id)
  }
  # El filtro sale del envío: con otro filtro declarado, otra población.
  cfg <- .z20_config(); cfg$dimensiones_cuota$filtro_edad <- list(min = 15L, max = 19L)
  sid2 <- .z20_sesion(cfg); on.exit(session_delete(sid2), add = TRUE)
  fx2 <- .z20_fichas(sid2)
  txt2 <- gsub("\\s+", " ", .z20_texto(sid2, collection_territorial_papel(sid2, pieza = "conteo", unidad = fx2$urbana$unit_id)))
  expect_match(txt2, "a personas de 15 a 19 años", fixed = TRUE)
})

test_that("ruteo y consolidado declarados: una columna por dimensión, la edad como elegibilidad y el ámbito sólo con estrato", {
  sid <- .z20_sesion(); on.exit(session_delete(sid), add = TRUE)
  fx <- .z20_fichas(sid)
  expect_false(is.null(fx$urbana)); expect_false(is.null(fx$periurbana)); expect_false(is.null(fx$rimac))
  ctx <- .mtp_contexto(sid, NULL, fx$rimac$unit_id, "titulares")
  cab <- ctx$cabeceras[[1]]
  expect_identical(.mtp_columnas_persona(ctx, cab), c("Edad (18 a 25)", "Sexo", "Condición de estudio"))
  expect_null(.mtp_ambito(ctx, cab))                      # Rímac: sin estrato, sin recuadro
  ctx_p <- .mtp_contexto(sid, NULL, fx$periurbana$unit_id, "titulares")
  cab_p <- ctx_p$cabeceras[[1]]
  expect_identical(.mtp_columnas_persona(ctx_p, cab_p), c("Centro poblado", "Edad (18 a 25)", "Sexo", "Condición de estudio"))
  amb <- .mtp_ambito(ctx_p, cab_p)
  expect_identical(amb$etiqueta, "Lugar de nacimiento")
  expect_identical(amb$opciones, c("Urbano", "Periurbano"))
  expect_identical(amb$marcada, "Periurbano")
  # Heredado: edad y sexo, y el ámbito de siempre.
  expect_identical(.mtp_columnas_persona(list(declarado = FALSE), list(role = "titular")), c("Edad", "Sexo"))
  expect_identical(.mtp_ambito(list(declarado = FALSE), list())$opciones, c("Urbano", "Periurbano"))

  rimac <- .z20_texto(sid, collection_territorial_papel(sid, pieza = "ruteo", unidad = fx$rimac$unit_id))
  expect_match(rimac, "Condición de", fixed = TRUE)
  expect_match(rimac, "Fuera de cuota de la ficha", fixed = TRUE)
  expect_false(grepl("Ámbito|Periurbano|ÁMBITO|ENCUESTADOR", rimac))
  cons <- .z20_texto(sid, collection_territorial_papel(sid, pieza = "consolidados", unidad = fx$periurbana$unit_id))
  expect_match(cons, "Centro poblado", fixed = TRUE)
  expect_match(cons, "Lugar de nacimiento", fixed = TRUE)
  expect_match(cons, "Huasao, Tipón", fixed = TRUE)
})

test_that("la ficha con área imprime sus centros poblados con el tope; la que no tiene área, no", {
  sid <- .z20_sesion(); on.exit(session_delete(sid), add = TRUE)
  fx <- .z20_fichas(sid)
  expect_identical(.mtp_centros_texto(list(area_asignada = list(list(codigo = "cp01", nombre = "Huasao"), list(codigo = "cp02", nombre = "Tipón")),
                                           tope_por_punto = 10L)),
                   "Centros poblados asignados (hasta 10 encuestas en cada uno): Huasao, Tipón.")
  expect_identical(.mtp_centros_texto(list(area_asignada = list())), "")
  p <- .z20_texto(sid, collection_territorial_papel(sid, pieza = "conteo", unidad = fx$periurbana$unit_id))
  expect_match(p, "Centros poblados asignados: hasta 10 encuestas en cada uno", fixed = TRUE)
  expect_match(p, "Huasao", fixed = TRUE)
  expect_match(p, "Tipón", fixed = TRUE)
  u <- .z20_texto(sid, collection_territorial_papel(sid, pieza = "conteo", unidad = fx$urbana$unit_id))
  expect_false(grepl("Centros poblados asignados", u, fixed = TRUE))
  r <- .z20_texto(sid, collection_territorial_papel(sid, pieza = "ruteo", unidad = fx$periurbana$unit_id))
  expect_match(r, "Centros poblados asignados (hasta 10 encuestas en cada uno): Huasao, Tipón.", fixed = TRUE)
})

test_that("Excel por fichas: área y tope, Fichas asignadas, etiqueta sin punto medio y cabeceras medidas", {
  sid <- .z20_sesion(); on.exit(session_delete(sid), add = TRUE)
  fx <- .z20_fichas(sid)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_zona = fx$urbana$unit_id, codigo = "P844")))
  x <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[x$file_id]]$path
  t <- openxlsx::read.xlsx(path, sheet = "Asignación", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_true(all(c("Centros poblados asignados", "Tope por centro poblado") %in% names(t)))
  fila_p <- match(fx$periurbana$unit_id, t[["Código de ficha"]])
  expect_identical(t[["Centros poblados asignados"]][[fila_p]], "Huasao, Tipón")
  expect_equal(t[["Tope por centro poblado"]][[fila_p]], 10)
  expect_true(is.na(t[["Tope por centro poblado"]][[match(fx$rimac$unit_id, t[["Código de ficha"]])]]))
  expect_identical(t$Encuestador[[match(fx$urbana$unit_id, t[["Código de ficha"]])]], "Encuestador Ejemplo Uno (P844)")
  eq <- openxlsx::read.xlsx(path, sheet = "Encuestadores", colNames = FALSE, rows = 1)
  expect_identical(eq[[4]], "Fichas asignadas")
  expect_false(any(grepl("·", unlist(t), fixed = TRUE)))
})

test_that("el importador lee la etiqueta nueva, la anterior con punto medio y la de coma", {
  sid <- .z20_sesion(); on.exit(session_delete(sid), add = TRUE)
  x <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[x$file_id]]$path
  t <- openxlsx::read.xlsx(path, sheet = "Asignación", startRow = 4, check.names = FALSE, sep.names = " ")
  ids <- t[["Código de ficha"]][!is.na(t[["Código de ficha"]])]
  wb <- openxlsx::loadWorkbook(path)
  col <- match("Encuestador", names(t))
  valores <- c("Encuestador Ejemplo Uno (P844)", "P930 · Encuestadora Ejemplo Dos", "P844, Encuestador Ejemplo Uno")
  for (i in seq_along(valores)) openxlsx::writeData(wb, "Asignación", valores[[i]], startCol = col, startRow = 4 + i)
  out <- tempfile(fileext = ".xlsx"); openxlsx::saveWorkbook(wb, out)
  imp <- collection_territorial_asignacion_importar(sid, file_raw = readBin(out, "raw", file.info(out)$size))
  expect_length(imp$problemas, 0L)
  por <- stats::setNames(vapply(imp$propuesta, `[[`, "", "codigo"), vapply(imp$propuesta, `[[`, "", "id_manzana"))
  expect_identical(unname(por[ids[1:3]]), c("P844", "P930", "P844"))
  expect_identical(.mtx_partes_etiqueta("Ana Ruiz (P101)"), list(codigo = "P101", nombre = "Ana Ruiz"))
  expect_identical(.mtx_partes_etiqueta("P101 · Ana Ruiz")$codigo, "P101")
})

test_that("las cabeceras de rango de edad no se parten: el ancho se mide con la fuente", {
  w <- .mtx_ancho_cabecera(c("Hombre, 18-24", "Mujer, 65+", "Mujer, no cursa"))
  # 11 era el ancho fijo con el que "Hombre, 18-24" salía como "18-" y "24".
  expect_true(all(w > 11))
  expect_true(all(w <= 18))
  expect_gte(w[[1]], 14)
})

test_that("la hoja del día y el router no usan mayúsculas forzadas ni comillas angulares", {
  tx <- .hojas_ruta_hd_textos(list(jornada = "J01", distrito = "LIMA", ubigeo = "150101", entrevistas = 8L, visitas = NA,
                                   km = 1, rutas = list(list(orden = 1L))))
  rot <- c(tx$rotulos_dato, unlist(tx$rotulos_campo), tx$rotulo_mapa)
  expect_identical(tx$rotulos_dato, c("Rutas", "Entrevistas", "Visitas esperadas", "Jornada"))
  expect_false(any(rot == toupper(rot)))
  fuente <- readLines(test_path("..", "..", "R", "hojas_ruta_hoja_dia.R"), encoding = "UTF-8")
  expect_false(any(grepl("toupper\\(campos", fuente)))
  papel <- readLines(test_path("..", "..", "R", "collection_territorial_papel.R"), encoding = "UTF-8")
  expect_false(any(grepl("toupper\\((campos|etiqueta)", papel)))
  router <- readLines(test_path("..", "..", "R", "router_hojas_ruta_vista_previa.R"), encoding = "UTF-8")
  expect_false(any(grepl("\u00ab|\u00bb", router)))
})

test_that("la memoria parte una tabla corta de texto largo y deja flotar la tabla corta de cifras", {
  skip_if_not_installed("kableExtra")
  qmd <- readLines(system.file("plantillas/muestra_territorial.qmd", package = "prosecnurapp"), encoding = "UTF-8")
  ini <- grep("^tabla_pulso_largas <- function", qmd)
  fin <- grep("^parrafos <- function", qmd) - 1L
  env <- new.env(parent = asNamespace("prosecnurapp"))
  env$pulsoazul <- "#1F3864"
  suppressPackageStartupMessages({ library(knitr); library(kableExtra) })
  eval(parse(text = qmd[ini:fin]), envir = env)
  old <- knitr::opts_knit$get("rmarkdown.pandoc.to"); knitr::opts_knit$set(rmarkdown.pandoc.to = "latex")
  on.exit(knitr::opts_knit$set(rmarkdown.pandoc.to = old), add = TRUE)
  texto <- paste(rep("Las manzanas con más viviendas tienen mayor probabilidad de selección, lo que compensa el número fijo.", 3), collapse = " ")
  larga <- data.frame(Decision = paste("Decisión", 1:7), Valor = rep("Probabilístico hasta la manzana; no probabilístico dentro de ella", 7),
                      Justificacion = rep(texto, 7))
  expect_gt(env$tabla_pulso_lineas(larga), 32L)
  expect_match(as.character(env$tabla_pulso(larga, caption = "Decisiones")), "longtable", fixed = TRUE)
  corta <- data.frame(Distrito = c("ATE", "LIMA"), Poblacion = c(552053, 268352))
  expect_false(grepl("longtable", as.character(env$tabla_pulso(corta, caption = "Territorios")), fixed = TRUE))
})
