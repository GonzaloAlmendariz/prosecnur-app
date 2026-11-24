# Paridad de las escenas entre R y TypeScript (contrato de escenas, sección 6, tests 4 y 5).
#
#   4. Las listas cerradas de `modelo/composiciones.ts` (y las claves de `normalizarEscena.ts`,
#      también `CLAVES_DIFERENCIAS` de la tarjeta de diferencias, contrato E3, 21.1) son las de
#      `dashboard_tablero_escenas*.R`. El test LEE los archivos TypeScript; si
#      alguien añade o quita un valor en un solo lado, falla con el nombre de la lista.
#   5. La consulta comparada de `fixtures/tablero/escenas-consultas-comparadas.json` sale igual
#      de `.tablero_consulta_comparada` y de `consultaComparada.ts` (este último lo comprueba
#      `consultaComparada.fixture.test.ts`, con el mismo fixture).

source("setup-load-all.R")

.par_modelo_ts <- function() testthat::test_path("..", "..", "..", "frontend", "src", "features", "dashboard", "tablero", "modelo")
.par_leer_ts <- function(archivo) paste(readLines(file.path(.par_modelo_ts(), archivo), warn = FALSE, encoding = "UTF-8"), collapse = "\n")

# Valores de una cadena de un literal TypeScript: `"a", "b"` -> c("a", "b").
.par_cadenas <- function(texto) regmatches(texto, gregexpr('"[^"]*"', texto))[[1]] |> gsub(pattern = '"', replacement = "")

# `export const NOMBRE = [ ... ]`
.par_lista <- function(src, nombre) {
  m <- regmatches(src, regexec(paste0("export const ", nombre, "\\b[^=]*=\\s*\\[([^]]*)\\]"), src))[[1]]
  if (length(m) < 2L) stop(sprintf("no encuentro la lista '%s' en el archivo TypeScript", nombre))
  .par_cadenas(m[[2]])
}

# `export const NOMBRE = { clave: [...], ... }` -> lista nombrada de vectores
.par_mapa_listas <- function(src, nombre) {
  m <- regmatches(src, regexec(paste0("export const ", nombre, "\\b[^=]*=\\s*\\{([^}]*)\\}"), src))[[1]]
  if (length(m) < 2L) stop(sprintf("no encuentro el mapa '%s' en el archivo TypeScript", nombre))
  filas <- regmatches(m[[2]], gregexpr("[a-z_]+:\\s*\\[[^]]*\\]", m[[2]]))[[1]]
  out <- lapply(filas, function(f) .par_cadenas(sub("^[a-z_]+:\\s*", "", f)))
  stats::setNames(out, sub(":.*$", "", filas))
}

# `export const NOMBRE = <numero>;`
.par_numero <- function(src, nombre) {
  m <- regmatches(src, regexec(paste0("export const ", nombre, "\\s*=\\s*([0-9]+)"), src))[[1]]
  if (length(m) < 2L) stop(sprintf("no encuentro el número '%s' en el archivo TypeScript", nombre))
  as.integer(m[[2]])
}

# `export const NOMBRE = "valor";`
.par_texto <- function(src, nombre) {
  m <- regmatches(src, regexec(paste0('export const ', nombre, '\\s*=\\s*"([^"]*)"'), src))[[1]]
  if (length(m) < 2L) stop(sprintf("no encuentro el texto '%s' en el archivo TypeScript", nombre))
  m[[2]]
}

# `ENTRADAS_POR_COMPOSICION`: entradas por composición, NA cuando es `null`.
.par_composiciones <- function(src) {
  m <- regmatches(src, regexec("export const ENTRADAS_POR_COMPOSICION\\b[^=]*=\\s*\\{([^}]*)\\}", src))[[1]]
  if (length(m) < 2L) stop("no encuentro ENTRADAS_POR_COMPOSICION en el archivo TypeScript")
  filas <- regmatches(m[[2]], gregexpr('"?[a-z-]+"?:\\s*[0-9a-z]+', m[[2]]))[[1]]
  nombres <- gsub('"', "", sub(":.*$", "", filas))
  valores <- trimws(sub("^[^:]*:", "", filas))
  stats::setNames(ifelse(valores == "null", NA_integer_, suppressWarnings(as.integer(valores))), nombres)
}

.par_claves_r <- function() {
  list(CLAVES_ESCENA = .TABLERO_CLAVES_ESCENA, CLAVES_ENCUADRE = .TABLERO_CLAVES_ENCUADRE,
       CLAVES_ENTRADA = .TABLERO_CLAVES_ENTRADA, CLAVES_ESTADO = .TABLERO_CLAVES_ESTADO,
       CLAVES_DIFERENCIAS = .TABLERO_CLAVES_DIFERENCIAS,
       CLAVES_MOVIMIENTO = .TABLERO_CLAVES_MOVIMIENTO, CLAVES_CAJA = .TABLERO_CLAVES_CAJA,
       CLAVES_GRAFICO_PROPIO = .TABLERO_CLAVES_GRAFICO_PROPIO)
}

# Lista de lo que difiere. Vacía: R y TypeScript tienen las mismas listas cerradas.
# `comp`, `esc` y `tip` son el texto de composiciones.ts, normalizarEscena.ts y tipos.ts;
# `cat_r` el catálogo de R (parámetro para que el test lo mute sin tocar el paquete).
.par_diferencias <- function(comp, esc, tip, cat_r = .par_catalogo_r()) {
  dif <- character(0)
  igual <- function(nombre, ts, r) {
    if (!identical(sort(as.character(ts)), sort(as.character(r)))) {
      dif <<- c(dif, sprintf("%s: TypeScript {%s}, R {%s}", nombre, paste(sort(ts), collapse = ", "), paste(sort(r), collapse = ", ")))
    }
  }
  for (n in names(cat_r$listas)) igual(n, .par_lista(comp, n), cat_r$listas[[n]])
  igual("TIPOS_ANOTACION", .par_lista(tip, "TIPOS_ANOTACION"), cat_r$anotaciones)
  # Composiciones: nombres y número de entradas, `pagina` sin número en las dos.
  ts_c <- .par_composiciones(comp)
  r_c <- cat_r$composiciones
  igual("ENTRADAS_POR_COMPOSICION (nombres)", names(ts_c), names(r_c))
  comunes <- intersect(names(ts_c), names(r_c))
  for (n in comunes) {
    if (!identical(unname(ts_c[[n]]), unname(r_c[[n]]))) {
      dif <- c(dif, sprintf("ENTRADAS_POR_COMPOSICION[%s]: TypeScript %s, R %s", n, ts_c[[n]], r_c[[n]]))
    }
  }
  for (n in names(cat_r$numeros)) {
    if (!identical(.par_numero(comp, n), cat_r$numeros[[n]])) {
      dif <- c(dif, sprintf("%s: TypeScript %s, R %s", n, .par_numero(comp, n), cat_r$numeros[[n]]))
    }
  }
  if (!identical(.par_texto(comp, "PAGINA_RESERVADA"), cat_r$reservada)) {
    dif <- c(dif, sprintf("PAGINA_RESERVADA: TypeScript %s, R %s", .par_texto(comp, "PAGINA_RESERVADA"), cat_r$reservada))
  }
  # Una lista de claves que TypeScript no declara es una diferencia con su nombre, no un error del lector.
  for (n in names(cat_r$claves)) {
    ts <- tryCatch(.par_lista(esc, n), error = function(e) NULL)
    if (is.null(ts)) {
      dif <- c(dif, sprintf("%s: TypeScript no la declara, R {%s}", n, paste(sort(cat_r$claves[[n]]), collapse = ", ")))
    } else {
      igual(n, ts, cat_r$claves[[n]])
    }
  }
  el_ts <- .par_mapa_listas(esc, "CLAVES_ELEMENTO")
  igual("CLAVES_ELEMENTO (tipos)", names(el_ts), names(cat_r$elemento))
  for (n in intersect(names(el_ts), names(cat_r$elemento))) igual(sprintf("CLAVES_ELEMENTO[%s]", n), el_ts[[n]], cat_r$elemento[[n]])
  dif
}

.par_catalogo_r <- function() {
  list(
    listas = list(
      CLASES_ESCENA = TABLERO_CLASES_ESCENA,
      COMPOSICIONES_CON_DIVISION = TABLERO_COMPOSICIONES_CON_DIVISION,
      ELEMENTOS_ESCENA = TABLERO_ELEMENTOS_ESCENA,
      LLEGADAS = TABLERO_LLEGADAS,
      FORMAS_ENTRADA = TABLERO_FORMAS_ENTRADA,
      VISTAS_CIFRA = TABLERO_VISTAS_CIFRA,
      LUGARES_ELEMENTO = TABLERO_LUGARES_ELEMENTO,
      FIGURAS = TABLERO_FIGURAS,
      COLORES_FORMA = TABLERO_COLORES_FORMA,
      TIPOS_POR_FORMA_DE_CIFRA = .tablero_tipos_por_forma()$cifra,
      TIPOS_CIFRA_PRINCIPAL = .TABLERO_TIPOS_CIFRA_PRINCIPAL,
      TIPOS_MAPA = TABLERO_TIPOS_MAPA,
      TIPOS_SIN_DATOS = .tablero_tipos_sin_datos()),
    anotaciones = TABLERO_ANOTACIONES,
    composiciones = TABLERO_COMPOSICIONES,
    numeros = list(MAX_ELEMENTOS = TABLERO_MAX_ELEMENTOS, MAX_ENTRADAS = TABLERO_MAX_ENTRADAS),
    reservada = TABLERO_PAGINA_RESERVADA,
    claves = .par_claves_r(),
    elemento = .TABLERO_CLAVES_ELEMENTO)
}

.par_fuentes <- function() {
  skip_if_not(dir.exists(.par_modelo_ts()), "sin el frontend en el árbol")
  list(comp = .par_leer_ts("composiciones.ts"), esc = .par_leer_ts("normalizarEscena.ts"), tip = .par_leer_ts("tipos.ts"))
}

# --- Test 4: listas cerradas ----------------------------------------------------------------

test_that("las listas cerradas de las escenas son las mismas en R y en composiciones.ts", {
  f <- .par_fuentes()
  expect_identical(.par_diferencias(f$comp, f$esc, f$tip), character(0))
  # Con datos: el lector no devuelve vacíos (verde por ausencia).
  expect_gte(length(.par_lista(f$comp, "CLASES_ESCENA")), 6L)
  expect_identical(unname(.par_composiciones(f$comp)[["comparacion"]]), 2L)
  expect_true(is.na(.par_composiciones(f$comp)[["pagina"]]))
  expect_length(.par_composiciones(f$comp), 11L)
})

test_that("la paridad se pone roja si se añade o se quita un valor en un solo lado", {
  f <- .par_fuentes()
  mutar <- function(texto, de, a) {
    nuevo <- sub(de, a, texto, fixed = TRUE)
    expect_false(identical(nuevo, texto), info = sprintf("la mutación '%s' no cambió nada", de))
    nuevo
  }
  # TypeScript: un valor quitado, uno añadido, un número de entradas cambiado, una composición nueva.
  expect_match(.par_diferencias(mutar(f$comp, '"separador", ', ""), f$esc, f$tip), "CLASES_ESCENA", all = FALSE)
  expect_match(.par_diferencias(mutar(f$comp, '"fundido"]', '"fundido", "cortina"]'), f$esc, f$tip), "LLEGADAS", all = FALSE)
  expect_match(.par_diferencias(mutar(f$comp, '"dos-lado": 2', '"dos-lado": 3'), f$esc, f$tip), "dos-lado", all = FALSE)
  expect_match(.par_diferencias(mutar(f$comp, "pagina: null,", "pagina: null,\n  \"cinco-fila\": 5,"), f$esc, f$tip), "nombres", all = FALSE)
  expect_match(.par_diferencias(mutar(f$comp, '"tenue"]', '"tenue", "rojo"]'), f$esc, f$tip), "COLORES_FORMA", all = FALSE)
  expect_match(.par_diferencias(mutar(f$comp, "MAX_ENTRADAS = 4", "MAX_ENTRADAS = 5"), f$esc, f$tip), "MAX_ENTRADAS", all = FALSE)
  expect_match(.par_diferencias(f$comp, mutar(f$esc, '"saltar_sin_cifra",', ""), f$tip), "CLAVES_ESCENA", all = FALSE)
  expect_match(.par_diferencias(f$comp, f$esc, mutar(f$tip, '"referencia"]', '"referencia", "flecha"]')), "TIPOS_ANOTACION", all = FALSE)
  # R: lo mismo desde el otro lado.
  cat_r <- .par_catalogo_r()
  cat_r$listas$FIGURAS <- c(cat_r$listas$FIGURAS, "triangulo")
  expect_match(.par_diferencias(f$comp, f$esc, f$tip, cat_r), "FIGURAS", all = FALSE)
  cat_r <- .par_catalogo_r()
  cat_r$composiciones[["dos-lado"]] <- 3L
  expect_match(.par_diferencias(f$comp, f$esc, f$tip, cat_r), "dos-lado", all = FALSE)
  cat_r <- .par_catalogo_r()
  cat_r$composiciones <- cat_r$composiciones[setdiff(names(cat_r$composiciones), "comparacion")]
  expect_match(.par_diferencias(f$comp, f$esc, f$tip, cat_r), "nombres", all = FALSE)
  # La tarjeta de diferencias (contrato E3, 21.1): una clave de más en R o la lista ausente en TypeScript.
  cat_r <- .par_catalogo_r()
  cat_r$claves$CLAVES_DIFERENCIAS <- c(cat_r$claves$CLAVES_DIFERENCIAS, "nota")
  expect_match(.par_diferencias(f$comp, f$esc, f$tip, cat_r), "CLAVES_DIFERENCIAS", all = FALSE)
  sin_lista <- sub("export const CLAVES_DIFERENCIAS", "const CLAVES_DIFERENCIAS_NO", f$esc, fixed = TRUE)
  expect_match(.par_diferencias(f$comp, sin_lista, f$tip), "CLAVES_DIFERENCIAS: TypeScript no la declara", all = FALSE)
})

test_that("las claves de la tarjeta de diferencias son las congeladas en el contrato E3, 21.1", {
  expect_identical(.TABLERO_CLAVES_ESTADO, c("filtro", "resaltada", "comparar", "diferencias"))
  expect_identical(.TABLERO_CLAVES_DIFERENCIAS, c("bloque", "lado", "variable", "codigo", "por", "otra"))
})

# --- Test 5: consulta comparada con el fixture compartido -----------------------------------

.par_ordenar <- function(x) {
  if (is.list(x) && !is.null(names(x))) lapply(x[order(names(x))], .par_ordenar)
  else if (is.list(x)) lapply(x, .par_ordenar)
  else x
}

.par_casos_comparada <- function() {
  ruta <- testthat::test_path("fixtures", "tablero", "escenas-consultas-comparadas.json")
  jsonlite::fromJSON(paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n"), simplifyVector = FALSE)$casos
}

# Lo que R responde para un caso: la consulta comparada o NULL si el bloque no se compara.
.par_comparada_r <- function(caso) {
  b <- list(id = "b", tipo = caso$bloque$tipo)
  b["consulta"] <- list(caso$bloque$consulta)
  if (!.tablero_bloque_comparable(b)) return(NULL)
  .tablero_consulta_comparada(caso$bloque$consulta, caso$comparar)
}

test_that("la consulta comparada de R es la del fixture compartido con consultaComparada.ts", {
  casos <- .par_casos_comparada()
  expect_gte(length(casos), 15L)
  for (caso in casos) {
    esperado <- caso$esperado
    obtenido <- .par_comparada_r(caso)
    expect_identical(is.null(obtenido), is.null(esperado), info = caso$nombre)
    expect_identical(is.null(caso$motivo), !is.null(esperado), info = paste(caso$nombre, "(motivo)"))
    if (!is.null(esperado)) expect_identical(.par_ordenar(obtenido), .par_ordenar(esperado), info = caso$nombre)
  }
  # Hay casos de las dos clases: el fixture no es verde por ausencia.
  expect_true(any(vapply(casos, function(k) !is.null(k$esperado), NA)))
  expect_true(any(vapply(casos, function(k) is.null(k$esperado), NA)))
})

test_that("el fixture de consultas comparadas se pone rojo si R cambia su respuesta", {
  caso <- .par_casos_comparada()[[1]]
  esperado <- caso$esperado
  esperado$medida <- "frecuencia"                      # lo que pasaría si R dejara de pasar a cruce
  expect_false(identical(.par_ordenar(.par_comparada_r(caso)), .par_ordenar(esperado)))
  caso$bloque$consulta$cruce <- "M5_district"          # un bloque con segmento propio ya no se compara
  expect_null(.par_comparada_r(caso))
})
