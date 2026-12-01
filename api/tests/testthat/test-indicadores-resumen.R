# Resumen de un indicador, la función única de cifras (ADR 0153 §4), etapa F1.3.
#
# Lo que fija este archivo:
#   1. Cada resumen contra un cálculo a mano con pesos desiguales.
#   2. Los tres estados de publicación en sus bordes (4/5 y 29/30).
#   3. Letras con la regla de significancia del estudio, la misma de Cruces:
#      un porcentaje cruzado da las mismas letras que la tabla de Cruces (con y
#      sin peso); el total nunca se compara con sus grupos; un cruce de
#      respuesta múltiple no lleva letras; una columna sin cifra no participa.
#   4. Desviación estándar ponderada del valor por caso.
#   5. Razón total sobre total frente a promedio de la razón por caso.
#   6. Casos fuera por causa.

source("setup-load-all.R")

.ir_ind <- function(tipo, ...) list(id = "ind", tipo = tipo, ...)

# Data con el valor por caso en `ind`, el peso en `peso` y un cruce opcional.
.ir_df <- function(y, w = NULL, g = NULL) {
  df <- data.frame(ind = y, stringsAsFactors = FALSE)
  if (!is.null(w)) df$peso <- w
  if (!is.null(g)) df$g <- g
  df
}

.ir_error <- function(expr, patron) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  expect_false(is.null(e), info = "se esperaba un api_error")
  expect_identical(e$code, "E_INDICADORES_RESUMEN")
  expect_identical(e$status, 422)
  expect_match(e$message, patron)
}

# --- Cada resumen a mano, con pesos desiguales ----------------------------------------

test_that("porcentaje: casos con valor ponderados, numerador sin ponderar y desviación", {
  # 10 casos con 1 y peso 2, 20 con 0 y peso 1, 5 sin dato: 20 / 40 = 50 %.
  df <- .ir_df(c(rep("1", 10), rep("0", 20), rep(NA, 5)), c(rep(2, 10), rep(1, 25)))
  r <- indicadores_resumen(.ir_ind("porcentaje"), df)
  expect_identical(r$total$estado, "ok")
  expect_equal(r$total$valor, 50)
  expect_identical(r$total$n, 30L)
  expect_identical(r$total$numerador, 10L)
  expect_equal(r$total$denominador, 40)
  expect_equal(r$total$desviacion, 50)
  expect_true(r$ponderado)
  expect_identical(r$unidad, "%")
  expect_identical(r$total$excluidos$sin_dato, 5L)
})

test_that("porcentaje: un código especial queda fuera de la base salvo que se pida dentro", {
  df <- .ir_df(c(rep("1", 15), rep("2", 15), rep("99", 10)))
  ind <- .ir_ind("porcentaje", codigos = list("1"))
  expect_equal(indicadores_resumen(ind, df)$total$valor, 50)
  ind$especiales <- "en_base"
  expect_equal(indicadores_resumen(ind, df)$total$valor, 15 / 40 * 100)
})

test_that("neto: porcentaje positivo menos negativo, con pesos", {
  # "5" pesa 2 (10 casos), "1" y "3" pesan 1 (10 cada uno): 20/40 - 10/40.
  df <- .ir_df(c(rep("5", 10), rep("1", 10), rep("3", 10)), c(rep(2, 10), rep(1, 20)))
  r <- indicadores_resumen(.ir_ind("neto", positivos = list("5"), negativos = list("1")), df)
  expect_equal(r$total$valor, 25)
  expect_identical(r$total$numerador, list(positivo = 10L, negativo = 10L))
  expect_identical(r$unidad, "puntos")
})

test_that("promedio, mediana ponderada y desviación estándar ponderada", {
  # 10 casos con 100 y peso 3, 20 con 40 y peso 1: 3800 / 50 = 76.
  df <- .ir_df(c(rep(100, 10), rep(40, 20)), c(rep(3, 10), rep(1, 20)))
  r <- indicadores_resumen(.ir_ind("puntaje"), df)
  expect_equal(r$total$valor, 76)
  # sum w (x - 76)^2 / sum w = (30 * 24^2 + 20 * 36^2) / 50 = 864.
  expect_equal(r$total$desviacion, sqrt(864))
  expect_true(any(grepl("ponderada del valor por caso", r$pie)))
  # La mediana ponderada es 100 (el 40 acumula 20 de 50); sin peso sería 40.
  expect_equal(indicadores_resumen(.ir_ind("puntaje", resumen = "mediana"), df)$total$valor, 100)
  expect_equal(indicadores_resumen(.ir_ind("puntaje", resumen = "mediana"), df[, "ind", drop = FALSE])$total$valor, 40)
  # Sin columna de peso no se pondera y el pie lo dice.
  sin <- indicadores_resumen(.ir_ind("puntaje"), df[, "ind", drop = FALSE])
  expect_false(sin$ponderado)
  expect_equal(sin$total$valor, 60)
  expect_true(any(grepl("^Desviación estándar del valor por caso", sin$pie)))
})

test_that("total solo con pesos de expansión; sin ellos, suma sin ponderar rotulada", {
  df <- .ir_df(c(rep(2, 20), rep(1, 10)), c(rep(10, 20), rep(5, 10)))
  ind <- .ir_ind("suma", resumen = "total")
  sin_exp <- indicadores_resumen(ind, df)
  expect_equal(sin_exp$total$valor, 50)
  expect_false(sin_exp$ponderado)
  expect_identical(sin_exp$resumen_rotulo, "Suma sin ponderar")
  attr(df, "ponderacion_estado") <- list(status = "aplicada", escala = "expansion")
  con_exp <- indicadores_resumen(ind, df)
  expect_equal(con_exp$total$valor, 2 * 10 * 20 + 1 * 5 * 10)
  expect_true(con_exp$ponderado)
  expect_identical(con_exp$resumen_rotulo, "Total")
  # Un total no es un resumen de un puntaje.
  .ir_error(indicadores_resumen(.ir_ind("puntaje", resumen = "total"), df), "no se resume como total")
})

test_that("razón total sobre total y promedio de la razón por caso dan cifras distintas", {
  # 10 casos 1/1 con peso 2, 10 casos 9/1 y 10 casos 10/10 con peso 1.
  df <- data.frame(num = c(rep(1, 10), rep(9, 10), rep(10, 10)), den = c(rep(1, 20), rep(10, 10)),
                   peso = c(rep(2, 10), rep(1, 20)))
  df$r <- df$num / df$den
  total <- indicadores_resumen(list(id = "r", tipo = "razon", razon = "total", numerador = "num", denominador = "den"), df)
  por_caso <- indicadores_resumen(list(id = "r", tipo = "razon", razon = "por_caso", numerador = "num", denominador = "den"), df)
  expect_equal(total$total$valor, (20 + 90 + 100) / (20 + 10 + 100))
  expect_equal(por_caso$total$valor, (20 * 1 + 10 * 9 + 10 * 1) / 40)
  expect_false(isTRUE(all.equal(total$total$valor, por_caso$total$valor)))
  expect_identical(total$resumen_rotulo, "Razón (total sobre total)")
  expect_identical(por_caso$resumen_rotulo, "Promedio de la razón por caso")
})

test_that("distribución por nivel de una clasificación, con pesos", {
  df <- .ir_df(c(rep("1", 10), rep("2", 10), rep("3", 10)), c(rep(2, 10), rep(1, 20)))
  r <- indicadores_resumen(.ir_ind("clasificacion", niveles = list(list(codigo = "1"), list(codigo = "2"),
                                                                   list(codigo = "3"))), df)
  expect_equal(vapply(r$total$valor, `[[`, numeric(1), "valor"), c(50, 25, 25))
  expect_identical(vapply(r$total$numerador, `[[`, integer(1), "n"), c(10L, 10L, 10L))
})

# --- Estados de publicación en sus bordes ---------------------------------------------

test_that("4 casos no publican nada; 5 y 29 publican n y numerador; 30 publican la cifra", {
  estado <- function(n) indicadores_resumen(.ir_ind("porcentaje"), .ir_df(rep(c("1", "0"), length.out = n)))$total
  t4 <- estado(4)
  expect_identical(t4$estado, "sin")
  expect_null(t4$n); expect_null(t4$valor); expect_null(t4$numerador)
  for (n in c(5, 29)) {
    t <- estado(n)
    expect_identical(t$estado, "insuf", info = n)
    expect_identical(t$n, as.integer(n))
    expect_identical(t$numerador, as.integer(ceiling(n / 2)))
    expect_null(t$valor); expect_null(t$desviacion); expect_null(t$denominador)
  }
  t30 <- estado(30)
  expect_identical(t30$estado, "ok")
  expect_equal(t30$valor, 50)
  # El mínimo se cuenta sobre los casos con valor, no sobre las filas.
  t_fuera <- indicadores_resumen(.ir_ind("porcentaje"), .ir_df(c(rep("1", 29), rep(NA, 10))))$total
  expect_identical(t_fuera$estado, "insuf")
})

# --- Letras ----------------------------------------------------------------------------

# Las letras de Cruces de la misma data, por la tabla de una pregunta (`.cruces_tabla_archivo`).
.ir_letras_cruces <- function(df) {
  t <- .cruces_tabla_archivo(df, "ind", CRUZAR_CON = "g", show_sig = TRUE,
                             sig_spec = .cruces_significancia_normalizar(NULL))
  trimws(as.character(t$sig$bloques$g$letras[match("1", t$codes_row), ]))
}

# Grupo 1: 50 unos con peso 2 y 50 ceros con peso 1 (66.7 % ponderado). Grupo 2: 50 y 50 con peso 1 (50 %).
.ir_paridad_df <- function() {
  .ir_df(c(rep("1", 50), rep("0", 50), rep("1", 50), rep("0", 50)),
         c(rep(2, 50), rep(1, 150)), rep(c("1", "2"), each = 100))
}

test_that("un porcentaje cruzado lleva las mismas letras que la tabla de Cruces, con y sin peso", {
  df <- .ir_paridad_df()
  con <- indicadores_resumen(.ir_ind("porcentaje"), df, cruce = "g")
  expect_identical(vapply(con$grupos, `[[`, character(1), "letras"), .ir_letras_cruces(df))
  expect_identical(vapply(con$grupos, `[[`, character(1), "letras"), c("B", ""))
  sin <- df[, c("ind", "g")]
  r_sin <- indicadores_resumen(.ir_ind("porcentaje"), sin, cruce = "g")
  expect_identical(vapply(r_sin$grupos, `[[`, character(1), "letras"), .ir_letras_cruces(sin))
  expect_identical(vapply(r_sin$grupos, `[[`, character(1), "letras"), c("", ""))
  # El pie es el de la tabla de Cruces para proporciones.
  expect_true(any(grepl("Las letras comparan las columnas de una misma variable de cruce", con$pie)))
  expect_true(any(grepl("prueba z de diferencia de proporciones", con$pie)))
  # Pesos iguales, 60 % contra 40 %: A supera a B en las dos funciones.
  iguales <- .ir_df(c(rep(c("1", "0"), c(60, 40)), rep(c("1", "0"), c(40, 60))), g = rep(c("1", "2"), each = 100))
  ri <- indicadores_resumen(.ir_ind("porcentaje"), iguales, cruce = "g")
  expect_identical(vapply(ri$grupos, `[[`, character(1), "letras"), .ir_letras_cruces(iguales))
  expect_identical(ri$grupos[[1]]$letras, "B")
  expect_true(ri$letras)
})

test_that("las letras de un grupo de casos se prueban solo con sus casos", {
  # Filas 1 a 200: 60 % contra 40 %. Filas 201 a 400 (fuera del grupo): 100 unos más en cada columna.
  df <- .ir_df(c(rep(c("1", "0"), c(60, 40)), rep(c("1", "0"), c(40, 60)), rep("1", 200)),
               g = c(rep(c("1", "2"), each = 100), rep(c("1", "2"), c(20, 180))))
  r <- indicadores_resumen(.ir_ind("porcentaje"), df, grupo = 1:200, cruce = "g")
  expect_identical(vapply(r$grupos, `[[`, character(1), "letras"), .ir_letras_cruces(df[1:200, ]))
  expect_identical(vapply(r$grupos, `[[`, character(1), "letras"), c("B", ""))
})

test_that("la configuración de significancia del estudio llega a la regla, igual que en Cruces", {
  df <- .ir_df(c(rep(c("1", "0"), c(60, 40)), rep(c("1", "0"), c(40, 60))), g = rep(c("1", "2"), each = 100))
  # Base mínima de 150 casos: ninguna columna de 100 se compara.
  r <- indicadores_resumen(.ir_ind("porcentaje"), df, cruce = "g", significancia = list(base_minima = 150))
  expect_identical(vapply(r$grupos, `[[`, character(1), "letras"), c(".b", ".b"))
  t <- .cruces_tabla_archivo(df, "ind", CRUZAR_CON = "g", show_sig = TRUE,
                             sig_spec = .cruces_significancia_normalizar(list(base_minima = 150)))
  expect_identical(trimws(as.character(t$sig$bloques$g$letras[match("1", t$codes_row), ])), c(".b", ".b"))
})

test_that("con una base mínima menor que 30, una columna sin cifra publicada sigue fuera de la prueba", {
  # La regla de Cruces compararía C (20 casos, base mínima 10); el indicador no publica su cifra y no la compara.
  df <- .ir_df(c(rep(c("1", "0"), c(60, 40)), rep(c("1", "0"), c(40, 60)), rep("0", 20)),
               g = c(rep(c("1", "2"), each = 100), rep("3", 20)))
  r <- indicadores_resumen(.ir_ind("porcentaje"), df, cruce = "g", significancia = list(base_minima = 10))
  expect_identical(r$grupos[[3]]$estado, "insuf")
  expect_identical(vapply(r$grupos, `[[`, character(1), "letras"), c("B", "", ".b"))
})

test_that("las letras de un promedio usan el peso del estudio", {
  # Grupo 1: 50 casos con 100 y peso 3, 50 con 0 y peso 1 (75). Grupo 2: 50 y 50 con peso 1 (50).
  df <- .ir_df(rep(c(rep(100, 50), rep(0, 50)), 2), c(rep(3, 50), rep(1, 150)), rep(c("1", "2"), each = 100))
  r <- indicadores_resumen(.ir_ind("puntaje"), df, cruce = "g")
  expect_equal(vapply(r$grupos, `[[`, numeric(1), "valor"), c(75, 50))
  expect_identical(vapply(r$grupos, `[[`, character(1), "letras"), c("B", ""))
  expect_true(any(grepl("Welch", r$pie)))
})

test_that("la letra se pide al 95 %: una z de 1.84 no la lleva", {
  # 60 % contra 47 % con 100 casos por grupo y pesos iguales: z = 0.13 / sqrt(0.535 * 0.465 * 2 / 100).
  df <- .ir_df(c(rep(c("1", "0"), c(60, 40)), rep(c("1", "0"), c(47, 53))), g = rep(c("1", "2"), each = 100))
  z <- 0.13 / sqrt(0.535 * 0.465 * 2 / 100)
  expect_true(z > stats::qnorm(0.95) && z < stats::qnorm(0.975))
  r <- indicadores_resumen(.ir_ind("porcentaje"), df, cruce = "g")
  expect_identical(r$grupos[[1]]$letras, "")
})

test_that("el total nunca se compara con sus grupos y una columna insuficiente no participa", {
  df <- .ir_df(c(rep(c("1", "0"), c(60, 40)), rep(c("1", "0"), c(40, 60)), rep("0", 20)),
               g = c(rep(c("1", "2"), each = 100), rep("3", 20)))
  r <- indicadores_resumen(.ir_ind("porcentaje"), df, cruce = "g")
  expect_null(r$total$letras)
  expect_null(r$total$letra)
  expect_identical(vapply(r$grupos, `[[`, character(1), "letra"), c("A", "B", "C"))
  expect_identical(r$grupos[[3]]$estado, "insuf")
  # C tiene 0 % con 20 casos: no participa (".b"), nadie la supera y ella no supera a nadie.
  expect_identical(vapply(r$grupos, `[[`, character(1), "letras"), c("B", "", ".b"))
})

test_that("letras en promedio y neto; no en mediana, razón ni cruce de respuesta múltiple", {
  y <- c(rep(80, 50), rep(60, 50), rep(40, 50), rep(20, 50))
  df <- .ir_df(y, g = rep(c("1", "2"), each = 100))
  expect_identical(indicadores_resumen(.ir_ind("puntaje"), df, cruce = "g")$grupos[[1]]$letras, "B")
  expect_false(indicadores_resumen(.ir_ind("puntaje", resumen = "mediana"), df, cruce = "g")$letras)
  neto <- .ir_df(c(rep("5", 70), rep("1", 30), rep("5", 30), rep("1", 70)), g = rep(c("1", "2"), each = 100))
  rn <- indicadores_resumen(.ir_ind("neto", positivos = list("5"), negativos = list("1")), neto, cruce = "g")
  expect_identical(rn$grupos[[1]]$letras, "B")
  # Cruce de respuesta múltiple: un caso puede estar en dos columnas.
  sm <- .ir_df(rep(c("1", "0"), 100), g = rep(c("1 2", "1", "2", "2"), 50))
  rs <- indicadores_resumen(.ir_ind("porcentaje"), sm, cruce = "g")
  expect_true(rs$cruce$multiple)
  expect_false(rs$letras)
  expect_identical(rs$grupos[[1]]$n, 100L)
})

# --- Casos fuera por causa -------------------------------------------------------------

test_that("casos fuera por causa: sin dato, cobertura, denominador cero y peso cero", {
  df <- data.frame(a = c(rep("5", 32), "99", NA, "5"), b = c(rep("5", 32), "99", NA, NA),
                   c = c(rep("1", 32), NA, NA, NA), d = c(rep("1", 32), NA, NA, NA),
                   stringsAsFactors = FALSE)
  df$peso <- c(rep(1, 31), 0, 1, 1, 1)
  cv <- indicadores_caso_validar_conjunto(list(list(nombre = "ind", regla = "puntaje",
    opciones = list("1", "2", "3", "4", "5"), preguntas = list("a", "b", "c", "d"))), names(df))[[1]]
  df <- base_variables_materializar(df, list(variables_calculadas = list(cv)))
  r <- indicadores_resumen(.ir_ind("puntaje"), df, caso = cv)
  # 33: especiales (sin dato). 34: vacío (sin dato). 35: solo a (1 de 4, fuera por cobertura). 32: peso 0.
  expect_identical(r$total$excluidos, list(sin_dato = 2L, cobertura = 1L, denominador_cero = 0L, peso_cero = 1L,
                                              fuera_de_base = 0L))
  expect_identical(r$total$n, 31L)
  # Sin la definición del valor por caso no se puede separar la cobertura: todo es sin dato.
  expect_identical(indicadores_resumen(.ir_ind("puntaje"), df)$total$excluidos$sin_dato, 3L)

  dr <- data.frame(num = c(rep(2, 30), 5, NA), den = c(rep(1, 30), 0, 1))
  dr$r <- ifelse(dr$den == 0, NA, dr$num / dr$den)
  rr <- indicadores_resumen(list(id = "r", tipo = "razon", razon = "por_caso", numerador = "num", denominador = "den"), dr)
  expect_identical(rr$total$excluidos$denominador_cero, 1L)
  expect_identical(rr$total$excluidos$sin_dato, 1L)
})

# --- Lectura ---------------------------------------------------------------------------

test_that("la lectura sale del indicador y solo con la cifra publicada", {
  df <- .ir_df(rep(c(70, 60), 20))
  ind <- .ir_ind("puntaje", lectura = list(tipo = "semaforo", modo = "bandas", cortes = list(40, 70)))
  expect_identical(indicadores_resumen(ind, df)$total$lectura[c("nivel", "tono")], list(nivel = "medio", tono = "regular"))
  ind$lectura$sentido <- "menor_mejor"
  ind$lectura$cortes <- list(40, 60)
  expect_identical(indicadores_resumen(ind, df)$total$lectura$tono, "malo")
  ind$lectura <- list(tipo = "semaforo", modo = "degradado", min = 0, max = 100)
  expect_equal(indicadores_resumen(ind, df)$total$lectura$posicion, 0.65)
  ind$lectura <- list(tipo = "meta", meta = 80, linea_base = 50)
  l <- indicadores_resumen(ind, df)$total$lectura
  expect_equal(l$avance, 0.5)
  expect_false(l$alcanzada)
  expect_null(indicadores_resumen(ind, df[1:10, , drop = FALSE])$total$lectura)
  ind$lectura <- list(tipo = "termometro")
  .ir_error(indicadores_resumen(ind, df), "no existe")
})

# --- Lo que no se calcula todavía ------------------------------------------------------

test_that("unidades, promedio de componentes, columna ausente y grupo mal formado responden 422", {
  df <- .ir_df(rep(1, 40))
  .ir_error(indicadores_resumen(.ir_ind("porcentaje", nivel = "unidad"), df), "unidades")
  .ir_error(indicadores_resumen(.ir_ind("compuesto", combinar = "componentes"), df), "componentes")
  .ir_error(indicadores_resumen(list(id = "otro", tipo = "promedio"), df), "no trae la columna")
  .ir_error(indicadores_resumen(.ir_ind("promedio"), df, grupo = c(TRUE, FALSE)), "grupo")
  .ir_error(indicadores_resumen(.ir_ind("promedio"), df, cruce = "nada"), "cruce")
  # El grupo acota los casos.
  r <- indicadores_resumen(.ir_ind("promedio"), .ir_df(c(rep(10, 30), rep(20, 30))), grupo = 31:60)
  expect_equal(r$total$valor, 20)
})
