# Valor por caso de los indicadores (ADR 0153 §2 y §3), etapa F1.2.
#
# Lo que fija este archivo:
#   1. Cada regla nueva (puntaje, suma, nivel, indice, condiciones, razon) da
#      el valor por caso esperado, con los códigos especiales 80–99 como sin
#      respuesta.
#   2. La cobertura mínima por caso y su borde exacto (2 de 4 con 0.5 tiene valor).
#   3. Un índice de índices con un subíndice sin dato.
#   4. Una condición sin respuesta deja el caso sin dato solo si el resultado
#      depende de ella, en "alguna", "todas" y "ninguna".
#   5. Orden de dependencias al materializar y ciclo rechazado.
#   6. Los tipos que entran al instrumento adaptado (decimal o select_one).
#   7. Los llamadores de `base_variables_materializar` dan la misma columna.

source("setup-load-all.R")

.ic_val <- function(df, cv, columnas = names(df), con_lista = character(0), multiples = character(0)) {
  cv <- indicadores_caso_validar_conjunto(list(cv), columnas, con_lista, multiples)[[1]]
  as.vector(base_variables_calcular(df, cv))
}

.ic_error <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  expect_false(is.null(e), info = "se esperaba un api_error")
  e
}

.ic_invalido <- function(cv, patron, columnas = c("a", "b", "c", "d"), multiples = character(0)) {
  e <- .ic_error(indicadores_caso_validar_conjunto(list(cv), columnas, multiples = multiples))
  expect_identical(e$code, "E_INDICADOR_CASO_INVALIDO")
  expect_identical(e$status, 422)
  expect_match(e$message, patron)
}

# --- puntaje --------------------------------------------------------------------------

test_that("puntaje lleva cada opción al rango según su orden, con inversión y especiales sin valor", {
  df <- data.frame(a = c("1", "3", "5", "99", "90", NA), b = c("1", "1", "1", "1", "1", "1"),
                   stringsAsFactors = FALSE)
  cv <- list(nombre = "p", regla = "puntaje", opciones = list("1", "2", "3", "4", "5", "99"),
             preguntas = list(list(variable = "a")), cobertura = 1)
  expect_identical(.ic_val(df, cv), c(0, 50, 100, NA, NA, NA))
  cv$preguntas <- list(list(variable = "a", invertir = TRUE))
  expect_identical(.ic_val(df, cv), c(100, 50, 0, NA, NA, NA))
  # Rango elegido.
  cv$preguntas <- list(list(variable = "a")); cv$rango <- list(1, 5)
  expect_identical(.ic_val(df, cv), c(1, 3, 5, NA, NA, NA))
})

test_that("puntaje con la escala de cada pregunta: sí o no, tres y cinco opciones juntas", {
  df <- data.frame(sn = c("1", "2"), tres = c("3", "1"), cinco = c("5", "2"), stringsAsFactors = FALSE)
  cv <- list(nombre = "mezcla", regla = "puntaje", cobertura = 1, preguntas = list(
    list(variable = "sn", opciones = list("2", "1")),          # 2 = No, 1 = Sí: Sí vale 100
    list(variable = "tres", opciones = list("1", "2", "3")),
    list(variable = "cinco", opciones = list("1", "2", "3", "4", "5"))))
  expect_equal(.ic_val(df, cv), c(100, (0 + 0 + 25) / 3))
})

test_that("una respuesta fuera de la lista declarada queda sin valor y se dice", {
  df <- data.frame(a = c("1", "7"), stringsAsFactors = FALSE)
  cv <- list(nombre = "p", regla = "puntaje", opciones = list("1", "2", "3"), preguntas = list("a"), cobertura = 1)
  expect_message(v <- .ic_val(df, cv), "fuera de la lista")
  expect_identical(v, c(0, NA))
})

test_that("cobertura: 2 de 4 con 0.5 tiene valor, 1 de 4 no; configurable por indicador", {
  df <- data.frame(a = c("5", "5", "5"), b = c("1", "99", "99"), c = c("99", "99", "99"),
                   d = c(NA, NA, NA), stringsAsFactors = FALSE)
  # Caso 1: a y b respondidas (2 de 4). Caso 2 y 3: solo a (1 de 4).
  df$b[[1]] <- "1"
  cv <- list(nombre = "p", regla = "puntaje", opciones = list("1", "2", "3", "4", "5"),
             preguntas = list("a", "b", "c", "d"))
  expect_identical(.ic_val(df, cv), c(50, NA, NA))
  cv$cobertura <- 0.25
  expect_identical(.ic_val(df, cv), c(50, 100, 100))
  cv$cobertura <- 0.75
  expect_identical(.ic_val(df, cv), c(NA_real_, NA, NA))
})

test_that("con sin_respuesta declarado cuentan las opciones declaradas, también un 98, y basta una", {
  df <- data.frame(a = c("1", "98", "99", "5"), stringsAsFactors = FALSE)
  cv <- list(nombre = "p", regla = "puntaje", cobertura = 1,
             preguntas = list(list(variable = "a", opciones = list("1", "98"), sin_respuesta = list("99"))))
  # 98 es sustantivo porque se declaró así (100); 99, sin respuesta sin aviso; 5, fuera de la lista.
  expect_message(v <- .ic_val(df, cv), "fuera de la lista")
  expect_identical(v, c(0, 100, NA, NA))
  # Una sola opción sustantiva vale el máximo del rango, como el cálculo anterior de Dimensiones.
  cv$preguntas <- list(list(variable = "a", opciones = list("1"), sin_respuesta = list()))
  expect_identical(suppressMessages(.ic_val(df, cv)), c(100, NA, NA, NA))
  # Sin declararlo, una sola opción no alcanza.
  cv$preguntas <- list(list(variable = "a", opciones = list("1", "99")))
  .ic_invalido(cv, "dos opciones sustantivas")
})

test_that("un código sin respuesta declarado fuera de 80 a 99 no cuenta como posición", {
  # Lista 1 a 5 más 7 "No sabe": el 7 es sin respuesta y la escala tiene 5 posiciones.
  df <- data.frame(a = c("1", "3", "5", "7"), stringsAsFactors = FALSE)
  cv <- list(nombre = "p", regla = "puntaje", cobertura = 1, preguntas = list(list(
    variable = "a", opciones = list("1", "2", "3", "4", "5", "7"), sin_respuesta = list("7"))))
  expect_identical(.ic_val(df, cv), c(0, 50, 100, NA))
})

# --- suma -----------------------------------------------------------------------------

test_that("suma con pesos y cobertura; especiales de una pregunta con lista sin respuesta", {
  df <- data.frame(a = c(2, 2, 99, NA), b = c(3, 98, 99, NA), stringsAsFactors = FALSE)
  cv <- list(nombre = "s", regla = "suma", fuentes = list(list(variable = "a", peso = 2), list(variable = "b")))
  # Caso 2: b es especial; a (peso 2) se prorratea al total de pesos: 2 * 2 * 3 / 2.
  expect_identical(.ic_val(df, cv, con_lista = c("a", "b")), c(7, 6, NA, NA))
  cv$cobertura <- 1
  expect_identical(.ic_val(df, cv, con_lista = c("a", "b")), c(7, NA, NA, NA))
  # Sin lista, 99 es un número.
  expect_identical(.ic_val(df, cv), c(7, 102, 297, NA))
})

test_that("suma en modo conteo cuenta las condiciones cumplidas", {
  df <- data.frame(a = c("1", "2", "99"), b = c("1", "1", "99"), stringsAsFactors = FALSE)
  cv <- list(nombre = "s", regla = "suma", modo = "conteo",
             condiciones = list(list(variable = "a", codigos = list("1")), list(variable = "b", codigos = list("1"))))
  expect_identical(.ic_val(df, cv, con_lista = c("a", "b")), c(2, 1, NA))
  # El conteo no se prorratea: 1 de 2 cumplida con la otra sin respuesta es 1.
  df$b[[2]] <- "99"
  expect_identical(.ic_val(df, cv, con_lista = c("a", "b")), c(2, 0, NA))
})

test_that("una suma con preguntas sin responder se prorratea al total de pesos; 4 de 6 y su borde", {
  fuentes <- paste0("p", 1:6)
  df <- as.data.frame(stats::setNames(rep(list(c(NA, NA, NA)), 6), fuentes))
  df[1, 1:4] <- c(1, 2, 3, 4)          # 4 de 6: 10 * 6 / 4
  df[2, 1:3] <- c(2, 2, 2)             # 3 de 6, justo la mitad: 6 * 6 / 3
  df[3, 1:2] <- c(5, 5)                # 2 de 6: no alcanza la mitad
  cv <- list(nombre = "s", regla = "suma", fuentes = as.list(fuentes))
  expect_identical(.ic_val(df, cv), c(15, 12, NA))
  # Con pesos: sum(v * w) * sum(w) / sum(w respondidas).
  cv$fuentes <- lapply(seq_along(fuentes), function(i) list(variable = fuentes[[i]], peso = if (i == 1) 3 else 1))
  expect_identical(.ic_val(df, cv), c((3 + 2 + 3 + 4) * 8 / 6, (6 + 2 + 2) * 8 / 5, NA))
})

# --- nivel ----------------------------------------------------------------------------

test_that("nivel clasifica por tramos, el último cerrado arriba, y entra con sus niveles", {
  df <- data.frame(x = c(0, 49.9, 50, 100, 120, NA), stringsAsFactors = FALSE)
  tramos <- list(list(codigo = "1", etiqueta = "Bajo", desde = 0, hasta = 50),
                 list(codigo = "2", etiqueta = "Alto", desde = 50, hasta = 100))
  cv <- list(nombre = "niv", regla = "nivel", fuente = "x", tramos = tramos)
  expect_message(v <- .ic_val(df, cv), "fuera de todos los tramos")
  expect_identical(v, c(1, 1, 2, 2, NA, NA))
  n <- indicadores_caso_validar(cv)
  expect_identical(base_variables_escala(n), list(list(codigo = "1", etiqueta = "Bajo"),
                                                  list(codigo = "2", etiqueta = "Alto")))
})

test_that("un tramo sin etiqueta se rotula con su rango; una etiqueta igual a un código se rechaza", {
  tramos <- list(list(codigo = "1", desde = 0, hasta = 50), list(codigo = "2", desde = 50, hasta = 100))
  n <- indicadores_caso_validar(list(nombre = "niv", regla = "nivel", fuente = "x", tramos = tramos))
  expect_identical(vapply(base_variables_escala(n), `[[`, character(1), "etiqueta"), c("0 a 50", "50 a 100"))
  tramos[[1]]$etiqueta <- "2"
  .ic_invalido(list(nombre = "niv", regla = "nivel", fuente = "a", tramos = tramos), "es un código de tramo")
})

# --- indice ---------------------------------------------------------------------------

test_that("índice por caso con pesos; un índice de índices con un subíndice sin dato", {
  df <- data.frame(a = c("5", "5", "99"), b = c("1", "99", "99"), c = c("5", "5", "5"), stringsAsFactors = FALSE)
  esc <- list("1", "2", "3", "4", "5")
  calcs <- list(
    list(nombre = "sub1", regla = "puntaje", opciones = esc, preguntas = list("a", "b"), cobertura = 1),
    list(nombre = "sub2", regla = "puntaje", opciones = esc, preguntas = list("c")),
    list(nombre = "total", regla = "indice",
         componentes = list(list(variable = "sub1", peso = 3), list(indicador = "sub2", peso = 1))))
  meta <- list(variables_calculadas = indicadores_caso_validar_conjunto(calcs, names(df)))
  out <- base_variables_materializar(df, meta)
  expect_identical(as.vector(out$sub1), c(50, NA, NA))
  # Caso 1: (3*50 + 1*100)/4. Casos 2 y 3: sub1 sin dato, 1 de 2 componentes alcanza 0.5.
  expect_identical(as.vector(out$total), c(62.5, 100, 100))
  calcs[[3]]$cobertura <- 1
  meta <- list(variables_calculadas = indicadores_caso_validar_conjunto(calcs, names(df)))
  expect_identical(as.vector(base_variables_materializar(df, meta)$total), c(62.5, NA, NA))
})

# --- condiciones ----------------------------------------------------------------------

test_that("una condición sin respuesta deja el caso sin dato solo si el resultado depende de ella", {
  # Casos: (sí, sin respuesta), (no, sin respuesta), (no, no), (sí, sí), (99, 90).
  df <- data.frame(a = c("1", "2", "2", "1", "99"), b = c(NA, "99", "2", "1", "90"), stringsAsFactors = FALSE)
  conds <- list(list(variable = "a", codigos = list("1")), list(variable = "b", codigos = list("1")))
  val <- function(modo) .ic_val(df, list(nombre = "c", regla = "condiciones", modo = modo, condiciones = conds),
                                con_lista = c("a", "b"))
  expect_identical(val("alguna"), c(1, NA, 0, 1, NA))
  expect_identical(val("todas"), c(NA, 0, 0, 1, NA))
  expect_identical(val("ninguna"), c(0, NA, 1, 0, NA))
})

test_that("una condición puede pedir un rango sobre otro indicador; un código especial declarado sí cuenta", {
  df <- data.frame(a = c("5", "1", "99"), b = c("99", "1", "2"), stringsAsFactors = FALSE)
  calcs <- list(
    list(nombre = "alto", regla = "condiciones", modo = "alguna",
         condiciones = list(list(indicador = "punt", min = 80))),
    list(nombre = "punt", regla = "puntaje", opciones = list("1", "2", "3", "4", "5"), preguntas = list("a"),
         cobertura = 1),
    list(nombre = "nr", regla = "condiciones", condiciones = list(list(variable = "b", codigos = list("99")))))
  meta <- list(variables_calculadas = indicadores_caso_validar_conjunto(calcs, names(df)))
  out <- base_variables_materializar(df, meta)
  expect_identical(as.vector(out$alto), c(1, 0, NA))
  expect_identical(as.vector(out$nr), c(1, 0, 0))
})

test_that("un 80 a 99 es sin respuesta solo en una variable con lista; en una numérica es un valor", {
  df <- data.frame(v = c("85", "1", NA), stringsAsFactors = FALSE)
  cv <- list(nombre = "c", regla = "condiciones", condiciones = list(list(variable = "v", codigos = list("1"))))
  expect_identical(.ic_val(df, cv), c(0, 1, NA))
  expect_identical(.ic_val(df, cv, con_lista = "v"), c(NA, 1, NA))
})

# --- razon ----------------------------------------------------------------------------

test_that("razón por caso: sin dato si falta un término o el denominador es cero", {
  df <- data.frame(n = c(10, 5, 3, NA), d = c(4, 0, NA, 2))
  expect_identical(.ic_val(df, list(nombre = "r", regla = "razon", numerador = "n", denominador = "d")),
                   c(2.5, NA, NA, NA))
})

# --- validación -----------------------------------------------------------------------

test_that("cada regla de validación rechaza su caso con E_INDICADOR_CASO_INVALIDO", {
  .ic_invalido(list(nombre = "x", regla = "promedio_movil"), "no es de indicadores")
  .ic_invalido(list(nombre = "x", regla = "puntaje", preguntas = list("a"), opciones = list("1", "99")),
               "dos opciones sustantivas")
  .ic_invalido(list(nombre = "x", regla = "puntaje", preguntas = list()), "preguntas")
  .ic_invalido(list(nombre = "x", regla = "puntaje", preguntas = list("a"), opciones = list("1", "2"),
                    rango = list(100, 0)), "rango")
  .ic_invalido(list(nombre = "x", regla = "puntaje", preguntas = list("a"), opciones = list("1", "2"),
                    cobertura = 0), "cobertura")
  .ic_invalido(list(nombre = "x", regla = "suma", modo = "promedio", fuentes = list("a")), "modo")
  .ic_invalido(list(nombre = "x", regla = "indice", componentes = list(list(variable = "a", peso = 0))), "peso")
  .ic_invalido(list(nombre = "x", regla = "nivel", fuente = "a",
                    tramos = list(list(codigo = "1", desde = 0, hasta = 60), list(codigo = "2", desde = 50, hasta = 100))),
               "no se pisan")
  .ic_invalido(list(nombre = "x", regla = "nivel", fuente = "a",
                    tramos = list(list(codigo = "1", desde = 0, hasta = 50), list(codigo = "1", desde = 50, hasta = 100))),
               "se repite")
  .ic_invalido(list(nombre = "x", regla = "condiciones", modo = "casi", condiciones = list(list(variable = "a", codigos = list("1")))),
               "modo")
  .ic_invalido(list(nombre = "x", regla = "condiciones", condiciones = list(list(variable = "a"))), "qué códigos")
  .ic_invalido(list(nombre = "x", regla = "condiciones", condiciones = list(list(variable = "a", min = 5, max = 1))),
               "mínimo")
  .ic_invalido(list(nombre = "x", regla = "indice", componentes = list("a", "x")), "sí misma")
  .ic_invalido(list(nombre = "x", regla = "indice", componentes = list("a", "fantasma")), "fantasma")
  .ic_invalido(list(nombre = "x", regla = "suma", fuentes = list("m")), "varias respuestas",
               columnas = c("a", "m"), multiples = "m")
})

test_that("un ciclo de dependencias se rechaza con E_INDICADOR_CASO_CICLO", {
  calcs <- list(list(nombre = "i1", regla = "indice", variables = list("i2"),
                     componentes = list(list(variable = "i2"))),
                list(nombre = "i2", regla = "indice", variables = list("i1", "a"),
                     componentes = list(list(variable = "i1"), list(variable = "a"))))
  e <- .ic_error(indicadores_caso_validar_conjunto(calcs, "a"))
  expect_identical(e$code, "E_INDICADOR_CASO_CICLO")
  expect_setequal(unlist(e$details$nombres), c("i1", "i2"))
  # Si llega uno igual, materializar deja las columnas sin dato y lo dice.
  df <- data.frame(a = 1:2)
  expect_message(out <- base_variables_materializar(df, list(variables_calculadas = calcs)), "depende de sí misma")
  expect_true(all(is.na(out$i1)) && all(is.na(out$i2)))
})

test_that("se materializa en orden de dependencias, no de declaración", {
  df <- data.frame(a = c("1", "5"), stringsAsFactors = FALSE)
  esc <- list("1", "2", "3", "4", "5")
  calcs <- list(
    list(nombre = "niv", regla = "nivel", fuente = "punt",
         tramos = list(list(codigo = "1", desde = 0, hasta = 50), list(codigo = "2", desde = 50, hasta = 100))),
    list(nombre = "punt", regla = "puntaje", opciones = esc, preguntas = list("a")))
  calcs <- indicadores_caso_validar_conjunto(calcs, names(df))
  expect_identical(indicadores_caso_orden(calcs)$orden, c(2L, 1L))
  out <- base_variables_materializar(df, list(variables_calculadas = calcs))
  expect_identical(as.vector(out$niv), c(1, 2))
  # Entre independientes se conserva la declaración.
  ind <- list(list(nombre = "x", variables = list("a")), list(nombre = "y", variables = list("a")))
  expect_identical(indicadores_caso_orden(ind)$orden, c(1L, 2L))
})

test_that("las reglas existentes no cambian sus cifras", {
  df <- data.frame(q1 = c("1", "2", "2", "99", NA), q2 = c("2", "1", "2", "99", NA), stringsAsFactors = FALSE)
  cv <- list(nombre = "r", regla = "alguna", variables = list("q1", "q2"), codigos = list("1"))
  expect_identical(as.vector(base_variables_calcular(df, cv)), c(1, 1, 0, NA, NA))
  df$q2[[1]] <- NA
  # "alguna" (ADR 0105) da 1 con una condición sin respuesta si otra se cumple, y 0 si
  # alguna es válida y ninguna se cumple; no se le aplica la regla de tres valores.
  df$q1[[3]] <- "2"; df$q2[[3]] <- NA
  expect_identical(as.vector(base_variables_calcular(df, cv)), c(1, 1, 0, NA, NA))
})

# --- instrumento adaptado -------------------------------------------------------------

test_that("puntaje, suma, índice y razón entran como decimal; nivel y condiciones como select_one", {
  expect_true(all(vapply(c("formula", "puntaje", "suma", "indice", "razon"), base_variables_regla_numerica, logical(1))))
  expect_false(any(vapply(c("alguna", "recodificar", "nivel", "condiciones"), base_variables_regla_numerica, logical(1))))
  path <- tempfile(fileext = ".xlsx")
  on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(list(
    survey = data.frame(type = c("select_one e", "select_one e", "integer", "integer"), name = c("a", "b", "n", "d"),
                        label = c("A", "B", "N", "D"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = "e", name = c("1", "2", "3"), label = c("Uno", "Dos", "Tres"),
                         stringsAsFactors = FALSE)), path)
  esc <- list("1", "2", "3")
  calcs <- indicadores_caso_validar_conjunto(list(
    list(nombre = "punt", regla = "puntaje", opciones = esc, preguntas = list("a", "b")),
    list(nombre = "sum", regla = "suma", fuentes = list("n", "d")),
    list(nombre = "idx", regla = "indice", componentes = list("punt")),
    list(nombre = "raz", regla = "razon", numerador = "n", denominador = "d"),
    list(nombre = "niv", regla = "nivel", fuente = "punt",
         tramos = list(list(codigo = "1", etiqueta = "Bajo", desde = 0, hasta = 50),
                       list(codigo = "2", etiqueta = "Alto", desde = 50, hasta = 100))),
    list(nombre = "cond", regla = "condiciones", condiciones = list(list(variable = "a", codigos = list("3"))))),
    c("a", "b", "n", "d"), con_lista = c("a", "b"))
  fr <- .base_variables_frames_adaptados(path, list(propias = list(), calculadas = calcs, retiradas = character(0)))
  tipo <- stats::setNames(as.character(fr$survey$type), as.character(fr$survey$name))
  expect_identical(unname(tipo[c("punt", "sum", "idx", "raz")]), rep("decimal", 4))
  expect_match(tipo[["niv"]], "^select_one ")
  expect_match(tipo[["cond"]], "^select_one ")
  ln <- sub("^select_one ", "", tipo[["niv"]])
  expect_identical(as.character(fr$choices$label[fr$choices$list_name == ln]), c("Bajo", "Alto"))
  # El resumen de Carga lee las numéricas como número.
  expect_false(is.null(base_variables_resumen_calculada(c(1, NA), calcs[[1]])$n_validos))
})

# --- los llamadores de base_variables_materializar ------------------------------------

test_that("Codificación, la reconstrucción al abrir, Analítica y /codificacion/aplicar dan la misma columna", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio()
  on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  sn <- list("1", "2", "99")
  calcs <- indicadores_caso_validar_conjunto(list(
    list(nombre = "ind_punt", regla = "puntaje", opciones = sn, preguntas = list("q1", list(variable = "q2", invertir = TRUE))),
    list(nombre = "ind_suma", regla = "suma", modo = "conteo",
         condiciones = list(list(variable = "q1", codigos = list("1")), list(variable = "q2", codigos = list("1")))),
    list(nombre = "ind_idx", regla = "indice", componentes = list("ind_punt", "ind_suma")),
    list(nombre = "ind_niv", regla = "nivel", fuente = "ind_punt",
         tramos = list(list(codigo = "1", desde = 0, hasta = 50), list(codigo = "2", desde = 50, hasta = 100))),
    list(nombre = "ind_cond", regla = "condiciones", modo = "todas",
         condiciones = list(list(variable = "q1", codigos = list("1")), list(variable = "q3", min = 20)))),
    names(.bv_data_2026()), con_lista = c("q1", "q2"))
  s <- session_get(sid)
  s$estudio$bases[["2026"]]$variables_calculadas <- calcs
  .session_env[[sid]] <- s
  .base_variables_tras_mutar(sid, "2026")
  cols <- vapply(calcs, `[[`, character(1), "nombre")

  # 1. session_store.R: codif_data_cached.
  d_codif <- codif_data_cached(sid, "2026")
  # 2. project_pulso.R: la reconstrucción al abrir (la llama .base_variables_tras_mutar).
  d_reabrir <- estudio_data_sources(sid)[["2026"]]
  # 3. router_analitica.R: la lectura de Analítica.
  d_analitica <- .load_rp_sources(sid)$data_sources[["2026"]]
  # 4. router_codificacion.R: /api/codificacion/aplicar, capturando la data antes de adaptar.
  capturada <- NULL
  local_mocked_bindings(.codif_prepare_data_for_adapt = function(df) {
    capturada <<- df
    stop_api(418, "E_INTERNAL", "corte del test")
  })
  .bv_call(mount_codificacion, "POST", "/api/codificacion/aplicar", sid)
  expect_false(is.null(capturada))

  ref <- d_codif[cols]
  for (fuente in list(d_reabrir, d_analitica, capturada)) {
    # Por código: las lecturas que pasan por reporte_data (al abrir y en
    # Analítica) pueden dejar un select_one como texto y Codificación como
    # número; lo que se compara es el código de cada caso.
    for (k in cols) expect_identical(.codif_agrupar_codigo_chr(as.vector(fuente[[k]])),
                                     .codif_agrupar_codigo_chr(as.vector(ref[[k]])), info = k)
  }
  # Con sus tramos rotulados por rango, el nivel llega como número a las cuatro lecturas.
  for (fuente in list(d_codif, d_reabrir, d_analitica, capturada)) expect_true(is.numeric(fuente$ind_niv))
  # Cifras a mano sobre el ciclo de 5 de la fixture: (1,2) (2,1) (2,2) (99,99) (NA,NA).
  expect_identical(as.vector(ref$ind_punt)[1:5], c(0, 100, 50, NA, NA))
  expect_identical(as.vector(ref$ind_suma)[1:5], c(1, 1, 0, NA, NA))
  expect_identical(as.vector(ref$ind_niv)[1:5], c(1, 2, 2, NA, NA))
})
