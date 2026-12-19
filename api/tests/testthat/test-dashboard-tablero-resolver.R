# Resolver de consultas del tablero (ADR 0151, secciones 6 y 7).
#
# Lo que fija este archivo:
#   1. PARIDAD: cada porcentaje del tablero es el que publica Analítica para la
#      misma variable (vista previa de Frecuencias, el camino del archivo) y cada
#      n sin ponderar es el conteo de casos de la celda.
#   2. El corte filtra por código antes de calcular y una variable de corte que
#      no existe es un error, no un filtro ignorado.
#   3. Mínimo de casos: ninguna celda con menos de `suprimir` casos viaja con su
#      n o su valor, y la supresión complementaria impide despejarla del total.

source("setup-load-all.R")

# Categorías de un filtro, por otro camino que el motor: las del instrumento y las de la base.
.t_categorias <- function(fuente, var) {
  v <- as.character(fuente$data[[var]])
  unique(c(as.character(fuente$orders_list[[var]]$names), sort(unique(v[!is.na(v) & nzchar(v)]))))
}

# --- Ayudas ----------------------------------------------------------------------

.tr_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tr_abrir <- function(slug, envir = parent.frame()) {
  pulso <- .tr_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tr_configurar <- function(sid, cambiar) {
  .analitica_config_set(sid, cambiar(.analitica_config_get(sid)))
  invisible(sid)
}

.tr_codigo <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  if (is.null(e)) return(NA_character_)
  e$code
}

# Celdas como data.frame, para leer y comparar.
.tr_celdas <- function(res) {
  if (!length(res$celdas)) return(data.frame())
  do.call(rbind, lapply(res$celdas, function(c) data.frame(
    codigo = c$codigo, etiqueta = c$etiqueta, segmento = c$segmento_codigo,
    valor = c$valor, n = c$n, denominador = c$denominador, estado = c$estado,
    stringsAsFactors = FALSE)))
}

# Conteo de referencia SIN ponderar de una opción, con peso > 0. Usa la función
# de conteo de Cruces con una columna de peso inexistente (peso 1), no
# freq_table_spss: es un camino distinto del que usa el resolver para n.
.tr_n_referencia <- function(data, var, codigo, multiple) {
  con_peso <- .peso_vec(data) > 0
  as.integer(contar_por_opcion(data, var, codes = codigo, tp = if (multiple) "sm" else "so",
                               mask = con_peso, weight_col = ".tr_sin_columna_de_peso"))
}

# Paridad celda por celda contra la vista previa de Frecuencias de Analítica.
# `minimo` en 1/1: toda celda con al menos un caso queda publicable.
.tr_paridad <- function(sid, variables, multiples = character(0)) {
  fuente <- .tablero_fuente(sid)
  prev <- analitica_frecuencias_preview(sid, variables = variables, limite = 500L)
  comparadas <- 0L
  for (v in variables) {
    tabla <- Filter(function(t) identical(t$variable, v), prev$tablas)
    expect_length(tabla, 1L)
    tabla <- tabla[[1]]
    multiple <- v %in% multiples
    expect_identical(tabla$tipo, if (multiple) "multiple" else "unica")
    res <- .tablero_resolver_consulta(
      fuente, list(medida = if (multiple) "multiple" else "frecuencia", variables = list(v)),
      minimo = list(suprimir = 1L, insuficiente = 1L)
    )
    expect_identical(res$ponderado, isTRUE(prev$ponderado), info = v)
    expect_identical(res$base, as.integer(tabla$base$n), info = v)
    celdas <- .tr_celdas(res)
    expect_identical(nrow(celdas), length(tabla$filas), info = v)
    for (f in tabla$filas) {
      expect_false(is.na(f$codigo), info = paste(v, f$etiqueta))
      fila <- celdas[!is.na(celdas$codigo) & celdas$codigo == f$codigo, , drop = FALSE]
      expect_identical(nrow(fila), 1L, info = paste(v, f$codigo))
      n_ref <- .tr_n_referencia(fuente$data, v, f$codigo, multiple)
      # Con mínimo 1/1 toda celda es publicable, también la que tiene 0 casos.
      expect_identical(fila$estado, "publicable", info = paste(v, f$codigo))
      expect_identical(fila$valor, f$pct, info = paste(v, f$codigo))
      expect_identical(fila$n, n_ref, info = paste(v, f$codigo))
      expect_identical(fila$denominador, as.integer(tabla$base$n), info = paste(v, f$codigo))
      comparadas <- comparadas + 1L
    }
  }
  comparadas
}

# --- Fuente ------------------------------------------------------------------------

test_that("sin base analítica la fuente responde 409 E_TABLERO_SIN_BASE", {
  sid <- session_create()
  withr::defer(session_delete(sid))
  e <- tryCatch(.tablero_fuente(sid), api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$status, 409)
  expect_identical(e$code, "E_TABLERO_SIN_BASE")
})

test_that("la fuente es la base analítica activa, la misma de la vista previa de Frecuencias", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  prev <- analitica_frecuencias_preview(sid, variables = "E2_sex")
  expect_identical(fuente$base, prev$base$nombre)
  expect_identical(nrow(fuente$data), as.integer(prev$casos$cuentan))
  expect_false(fuente$ponderado)
  expect_null(fuente$peso)
})

# --- Paridad con Analítica ----------------------------------------------------------

test_that("paridad sin ponderar: cuatro de una opción y una múltiple (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  n <- .tr_paridad(sid, c("E2_sex", "M3_edu", "M4_employment", "A1_leg", "D1_information"),
                   multiples = "D1_information")
  expect_gt(n, 20L)
  # La múltiple va sobre personas: la base son quienes marcaron algo, no las menciones.
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "multiple", variables = list("D1_information")),
                                    minimo = list(suprimir = 1L, insuficiente = 1L))
  celdas <- .tr_celdas(res)
  expect_lt(res$base, sum(celdas$n, na.rm = TRUE))
  expect_gt(sum(celdas$valor, na.rm = TRUE), 1)
})

test_that("paridad ponderada: el tablero pondera igual que Analítica (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  .tr_configurar(sid, function(cfg) {
    cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
    cfg$codebook$codigos_solo_si_presentes <- list(98L, 99L)
    cfg
  })
  fuente <- .tablero_fuente(sid)
  expect_true(fuente$ponderado)
  expect_identical(fuente$peso, "peso")
  n <- .tr_paridad(sid, c("E2_sex", "M3_edu", "M4_employment", "D1_information"),
                   multiples = "D1_information")
  expect_gt(n, 15L)
  # Con peso el porcentaje deja de ser n / base: es la cifra ponderada.
  res <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("M3_edu")),
                                    minimo = list(suprimir = 1L, insuficiente = 1L))
  celdas <- .tr_celdas(res)
  expect_false(isTRUE(all.equal(celdas$valor, celdas$n / res$base)))
})

test_that("paridad en un segundo estudio: tres de una opción (acrconta)", {
  sid <- .tr_abrir("acrconta")
  n <- .tr_paridad(sid, c("p6", "p7", "p9"))
  expect_gt(n, 8L)
})

test_that("la media es el promedio que publica Analítica para la numérica", {
  sid <- .tr_abrir("acnur_acg")
  .tr_configurar(sid, function(cfg) {
    cfg$frecuencias$numericas_override <- list("E1_age")
    cfg
  })
  prev <- analitica_frecuencias_preview(sid, variables = "E1_age")
  tabla <- prev$tablas[[1]]
  esperado <- Filter(function(r) identical(r$estadistico, "Promedio"), tabla$resumen)[[1]]$valor
  res <- .tablero_resolver_consulta(.tablero_fuente(sid), list(medida = "media", variables = list("E1_age")))
  celda <- res$celdas[[1]]
  expect_identical(res$escala, "media")
  expect_identical(celda$valor, esperado)
  expect_identical(celda$n, as.integer(tabla$base$n))
  expect_identical(celda$estado, "publicable")
})

# Compara el cruce del tablero con la vista previa de Cruces, columna por
# columna y fila por fila, incluido el orden de las filas.
.tr_paridad_cruce <- function(sid, var, segmento) {
  prev <- analitica_cruces_preview(sid, variables = var, cruces = segmento)
  expect_length(prev$tablas, 1L)
  tabla <- prev$tablas[[1]]
  bloque <- Filter(function(cz) identical(cz$variable, segmento), tabla$cruces)[[1]]
  res <- .tablero_resolver_consulta(.tablero_fuente(sid),
    list(medida = "cruce", variables = list(var), cruce = segmento),
    minimo = list(suprimir = 1L, insuficiente = 1L))
  celdas <- .tr_celdas(res)
  expect_identical(res$orden_filas, paste0("cruces_", prev$opciones$orden))
  # El `orden` del cruce ("desc") es el de sus filas; no viaja como el resumen de una pregunta de ordenamiento (el
  # visor exige un objeto y el bloque se quedaba sin cifras).
  expect_null(res[["orden"]])
  expect_identical(res$base, if (tabla$base$n >= 1L) as.integer(tabla$base$n) else NA_integer_)
  comparadas <- 0L
  for (col in bloque$columnas) {
    en_col <- celdas[celdas$segmento == col$codigo, , drop = FALSE]
    expect_identical(en_col$codigo, vapply(tabla$filas, `[[`, "", "codigo"), info = col$codigo)
    for (ce in col$celdas) {
      fila <- en_col[en_col$codigo == ce$fila, , drop = FALSE]
      expect_identical(nrow(fila), 1L)
      if (col$base_n == 0L) {
        expect_identical(fila$estado, "suprimida")
        next
      }
      expect_identical(fila$denominador, as.integer(col$base_n), info = paste(col$codigo, ce$fila))
      expect_identical(fila$valor, ce$pct, info = paste(col$codigo, ce$fila))
      comparadas <- comparadas + 1L
    }
  }
  list(comparadas = comparadas, res = res, prev = prev)
}

test_that("el cruce es la tabla de Cruces: misma base por columna, mismo porcentaje y mismo orden", {
  sid <- .tr_abrir("acnur_acg")
  .tr_configurar(sid, function(cfg) {
    cfg$cruces$cruces_vars <- list(list(name = "E2_sex"))
    cfg
  })
  p <- .tr_paridad_cruce(sid, "M3_edu", "E2_sex")
  expect_gt(p$comparadas, 6L)
  # El n de cada celda es el conteo sin ponderar de la base de Cruces.
  d <- .tablero_fuente(sid)$data
  for (ce in p$res$celdas) {
    expect_identical(ce$n, as.integer(sum(as.character(d$E2_sex) == ce$segmento_codigo &
                                            as.character(d$M3_edu) == ce$codigo, na.rm = TRUE)))
  }
})

test_that("con una exclusión configurada en Cruces, el cruce del tablero la aplica igual (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  .tr_configurar(sid, function(cfg) {
    cfg$cruces$cruces_vars <- list(list(name = "M5_district", excluidas = list("ate")), list(name = "E2_sex"))
    cfg
  })
  # La exclusión de "ate" quita filas de toda la base: la columna 1 de sexo baja de 640 a 538.
  p <- .tr_paridad_cruce(sid, "M4_employment", "E2_sex")
  expect_gt(p$comparadas, 10L)
  col1 <- Filter(function(c) c$segmento_codigo == "1" && c$codigo == "1", p$res$celdas)[[1]]
  expect_identical(col1$denominador, 538L)
  expect_identical(p$res$base, as.integer(p$prev$tablas[[1]]$base$n))
  # Con el segmento excluido, su columna queda vacía, suprimida y avisada.
  q <- .tr_paridad_cruce(sid, "M4_employment", "M5_district")
  ate <- Filter(function(c) c$segmento_codigo == "ate", q$res$celdas)
  expect_true(all(vapply(ate, function(c) c$estado == "suprimida", logical(1))))
  expect_true("columnas_excluidas" %in% vapply(q$res$avisos, `[[`, "", "codigo"))
})

# --- Corte -------------------------------------------------------------------------

test_that("un corte filtra por código antes de calcular y cambia la base", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  consulta <- list(medida = "frecuencia", variables = list("M3_edu"))
  todo <- .tablero_resolver_consulta(fuente, consulta)
  ate <- .tablero_resolver_consulta(fuente, consulta, corte = list(list(variable = "M5_district", codigo = "ate")))
  d <- fuente$data
  en_ate <- as.character(d$M5_district) == "ate"
  expect_identical(todo$base, 1283L)
  expect_identical(ate$base, as.integer(sum(en_ate & !is.na(d$M3_edu))))
  expect_lt(ate$base, todo$base)
  expect_identical(ate$corte, list(list(variable = "M5_district", codigo = "ate")))
  celdas <- .tr_celdas(ate)
  pub <- celdas[celdas$estado == "publicable", ]
  expect_gt(nrow(pub), 0L)
  for (i in seq_len(nrow(pub))) {
    n_ref <- sum(en_ate & as.character(d$M3_edu) == pub$codigo[[i]], na.rm = TRUE)
    expect_identical(pub$n[[i]], as.integer(n_ref))
    expect_equal(pub$valor[[i]], n_ref / ate$base, tolerance = 1e-12)
  }
  # Dos cortes cruzados se aplican juntos.
  dos <- .tablero_resolver_consulta(fuente, consulta, corte = list(
    list(variable = "M5_district", codigo = "ate"), list(variable = "E2_sex", codigo = "1")))
  expect_identical(dos$base, as.integer(sum(en_ate & as.character(d$E2_sex) == "1" & !is.na(d$M3_edu))))
})

test_that("una variable de corte que no existe es un error con código, no un filtro ignorado", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  consulta <- list(medida = "frecuencia", variables = list("M3_edu"))
  e <- tryCatch(.tablero_resolver_consulta(fuente, consulta, corte = list(list(variable = "no_existe", codigo = "1"))),
                api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$variable, "no_existe")
  # Una categoría que la variable no tiene, tres cortes o, sin documento (protección estricta), dos opciones de la
  # misma variable, también (test-dashboard-tablero-filtro-varias.R).
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, consulta,
    corte = list(list(variable = "M5_district", codigo = "lima")))), "E_TABLERO_CORTE")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, consulta, corte = list(
    list(variable = "M5_district", codigo = "ate"), list(variable = "E2_sex", codigo = "1"),
    list(variable = "M3_edu", codigo = "1")))), "E_TABLERO_CORTE")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, consulta, corte = list(
    list(variable = "E2_sex", codigo = "1"), list(variable = "E2_sex", codigo = "2")))), "E_TABLERO_CORTE")
  # Una múltiple no sirve como corte.
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, consulta,
    corte = list(list(variable = "D1_information", codigo = "1")))), "E_TABLERO_CORTE")
})

test_that("variables y medidas que no calzan fallan con su código", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "frecuencia", variables = list("no_existe")))), "E_TABLERO_VARIABLE")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "frecuencia", variables = list("D1_information")))), "E_TABLERO_CONSULTA")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "multiple", variables = list("E2_sex")))), "E_TABLERO_CONSULTA")
  # Dos variables ya no fallan: van por partes (test-dashboard-tablero-resolver-partes.R).
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "frecuencia", variables = list()))), "E_TABLERO_CONSULTA")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "cruce", variables = list("M3_edu")))), "E_TABLERO_CONSULTA")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "cruce", variables = list("M3_edu"), cruce = "no_existe"))), "E_TABLERO_VARIABLE")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente,
    list(medida = "indicador", variables = list("M3_edu")))), "E_TABLERO_MEDIDA")
})

# --- Mínimo de casos ------------------------------------------------------------------

# Regla del mínimo celda por celda. `ref` es la misma consulta con mínimo 1/1,
# que deja ver el n, la base y el valor de todas las celdas. La base de una celda
# es su denominador: la tabla, la columna del segmento o las personas con marca.
.tr_expect_minimo <- function(res, ref, minimo = list(suprimir = 5L, insuficiente = 30L)) {
  a <- .tr_celdas(res)
  r <- .tr_celdas(ref)
  expect_identical(nrow(a), nrow(r))
  expect_identical(a$codigo, r$codigo)
  for (i in seq_len(nrow(a))) {
    base <- r$denominador[[i]]
    n <- r$n[[i]]
    que <- paste(a$codigo[[i]], a$segmento[[i]], "n =", n, "base =", base)
    if (a$estado[[i]] == "suprimida") {
      expect_true(is.na(a$n[[i]]) && is.na(a$valor[[i]]) && is.na(a$denominador[[i]]), info = que)
    }
    if (is.na(base) || base < minimo$suprimir) {
      expect_identical(a$estado[[i]], "suprimida", info = que)
    } else if (n >= 1L && n < minimo$suprimir) {
      expect_identical(a$estado[[i]], "suprimida", info = que)
    } else if (a$estado[[i]] == "suprimida") {
      # Solo la supresión complementaria suprime una celda de 5 o más, y nunca un 0.
      expect_gt(n, 0L)
    } else if (base < minimo$insuficiente) {
      expect_identical(a$estado[[i]], "base_insuficiente", info = que)
      expect_identical(a$n[[i]], n, info = que)
      expect_true(is.na(a$valor[[i]]), info = que)
    } else {
      expect_identical(a$estado[[i]], "publicable", info = que)
      expect_identical(a$n[[i]], n, info = que)
      expect_identical(a$valor[[i]], r$valor[[i]], info = que)
    }
  }
  invisible(list(a = a, r = r))
}

.tr_par <- function(fuente, consulta, corte = NULL) {
  list(res = .tablero_resolver_consulta(fuente, consulta, corte),
       ref = .tablero_resolver_consulta(fuente, consulta, corte, minimo = list(suprimir = 1L, insuficiente = 1L)))
}

test_that("una celda de 5 a 29 casos sobre una base grande es publicable con su porcentaje (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  # A1_leg, código 1: 19 de 1,283.
  p <- .tr_par(fuente, list(medida = "frecuencia", variables = list("A1_leg")))
  x <- .tr_expect_minimo(p$res, p$ref)
  uno <- x$a[x$a$codigo == "1", ]
  expect_true(uno$n >= 5L && uno$n < 30L)
  expect_identical(p$res$base, 1283L)
  expect_identical(uno$estado, "publicable")
  expect_false(is.na(uno$valor))
  # D1_information, opción 3: 26 de 560 personas, publicable (4.6 %).
  m <- .tr_par(fuente, list(medida = "multiple", variables = list("D1_information")))
  y <- .tr_expect_minimo(m$res, m$ref)
  tres <- y$a[y$a$codigo == "3", ]
  expect_identical(c(tres$n, tres$denominador), c(26L, 560L))
  expect_identical(tres$estado, "publicable")
  expect_equal(tres$valor, 26 / 560, tolerance = 1e-12)
  expect_false(m$res$proporciones_suman_uno)
  expect_true("multiple_no_suma_uno" %in% vapply(m$res$avisos, `[[`, "", "codigo"))
  expect_true(p$res$proporciones_suman_uno)
})

test_that("con una base de 5 a 29 salen los conteos y ningún porcentaje (acrconta)", {
  sid <- .tr_abrir("acrconta")
  fuente <- .tablero_fuente(sid)
  corte <- list(list(variable = "p5", codigo = "1"), list(variable = "p10_1", codigo = "4"))
  p <- .tr_par(fuente, list(medida = "frecuencia", variables = list("p6")), corte)
  expect_true(p$res$base >= 5L && p$res$base < 30L)
  x <- .tr_expect_minimo(p$res, p$ref)
  expect_true(all(is.na(x$a$valor)))
  expect_true(all(x$a$estado %in% c("base_insuficiente", "suprimida")))
  expect_true(any(x$a$estado == "base_insuficiente" & !is.na(x$a$n)))
  # El conteo de esa misma base no tiene "base insuficiente": se publica.
  k <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list()), corte)
  expect_identical(k$celdas[[1]]$estado, "publicable")
  expect_identical(k$celdas[[1]]$n, p$res$base)
  expect_identical(k$celdas[[1]]$valor, as.numeric(p$res$base))
})

test_that("con una base de menos de 5 no sale nada de la tabla (acrconta)", {
  sid <- .tr_abrir("acrconta")
  fuente <- .tablero_fuente(sid)
  corte <- list(list(variable = "p5", codigo = "2"), list(variable = "p10_1", codigo = "5"))
  p <- .tr_par(fuente, list(medida = "frecuencia", variables = list("p6")), corte)
  expect_true(p$ref$base >= 1L && p$ref$base < 5L)
  expect_true(is.na(p$res$base))
  # Ninguna celda: ni cifras ni la lista de opciones que tienen casos (ADR 0151 §7).
  expect_length(p$res$celdas, 0L)
  expect_true("base_suprimida" %in% vapply(p$res$avisos, `[[`, "", "codigo"))
  k <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list()), corte)
  expect_length(k$celdas, 0L)
  expect_true(is.na(k$base))
})

test_that("un 0 se publica y la celda de 1 a 4 arrastra a la visible de menor n mayor que 0 (acrconta)", {
  sid <- .tr_abrir("acrconta")
  fuente <- .tablero_fuente(sid)
  # p10_1 con p5 = 2: códigos 1 a 5 con 6, 0, 43, 13 y 2 casos.
  p <- .tr_par(fuente, list(medida = "frecuencia", variables = list("p10_1")),
               list(list(variable = "p5", codigo = "2")))
  x <- .tr_expect_minimo(p$res, p$ref)
  expect_identical(x$r$n, c(6L, 0L, 43L, 13L, 2L))
  expect_identical(p$res$base, 64L)
  expect_identical(x$a$estado, c("suprimida", "publicable", "publicable", "publicable", "suprimida"))
  cero <- x$a[x$a$codigo == "2", ]
  expect_identical(c(cero$n, cero$valor), c(0, 0))
  expect_identical(x$a$estado[x$a$codigo == "1"], "suprimida")   # arrastrada: la de menor n > 0
  expect_identical(x$a$estado[x$a$codigo == "5"], "suprimida")   # 2 casos
})

test_that("un 0 no dispara la complementaria y no es candidato", {
  minimo <- list(suprimir = 5L, insuficiente = 30L)
  g <- function(k, total) list(list(idx = seq_len(k), total = total))
  # Solo ceros y celdas grandes: nada se suprime.
  expect_identical(.tablero_aplicar_minimo(c(0L, 40L, 50L), 90L, minimo, g(3, 90L)),
                   rep("publicable", 3L))
  # Una celda de 3 con un 0 al lado: el arrastre salta el 0 y va a la de 40.
  expect_identical(.tablero_aplicar_minimo(c(3L, 0L, 40L, 50L), 93L, minimo, g(4, 93L)),
                   c("suprimida", "publicable", "suprimida", "publicable"))
  # Base de 5 a 29: el 0 sale como base insuficiente, no suprimido.
  expect_identical(.tablero_aplicar_minimo(c(0L, 12L), 12L, minimo, g(2, 12L)),
                   c("base_insuficiente", "base_insuficiente"))
  # Media: la base son los casos válidos.
  expect_identical(.tablero_estado_celdas(c(4L, 12L, 40L), c(4L, 12L, 40L), minimo),
                   c("suprimida", "base_insuficiente", "publicable"))
})

test_that("sin filtro la frecuencia solo suprime la opción chica; el cruce sigue estricto (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  # M4_employment: el código 98 tiene 4 casos y es la única celda de 1 a 4.
  conteo <- table(as.character(fuente$data$M4_employment))
  expect_identical(names(conteo)[conteo < 5], "98")
  p <- .tr_par(fuente, list(medida = "frecuencia", variables = list("M4_employment")))
  x <- .tr_expect_minimo(p$res, p$ref)
  visibles <- conteo[names(conteo) != "98"]
  menor <- names(visibles)[which.min(visibles)]
  # Sin corte no hay complementaria (ADR 0151 §7, enmienda P11): la opción de
  # menor n queda publicable y el 98 se despeja del total, que es lo aceptado.
  expect_identical(x$a$codigo[x$a$estado == "suprimida"], "98")
  expect_identical(x$a$estado[x$a$codigo == menor], "publicable")
  expect_identical(p$res$base - sum(x$a$n, na.rm = TRUE), as.integer(conteo[["98"]]))

  # Cruce por distrito sin corte: la complementaria se aplica como siempre. El 98
  # tiene 0 casos en varios distritos; esos ceros se publican y ninguna fila ni
  # columna queda con una sola suprimida con casos.
  c2 <- .tr_par(fuente, list(medida = "cruce", variables = list("M4_employment"), cruce = "M5_district"))
  y <- .tr_expect_minimo(c2$res, c2$ref)
  ceros <- y$r$n == 0L
  expect_true(any(ceros))
  expect_true(all(y$a$estado[ceros] == "publicable" & y$a$n[ceros] == 0L & y$a$valor[ceros] == 0))
  sup_con_casos <- y$a$estado == "suprimida" & y$r$n > 0L
  expect_false(any(tapply(sup_con_casos, y$a$segmento, sum) == 1L))
  expect_false(any(tapply(sup_con_casos, y$a$codigo, sum) == 1L))
})

test_that("con un filtro de distrito la frecuencia sigue con complementaria en cada distrito (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  filtros <- list(variables = list("M5_district"), cruzar_dos = FALSE)
  consulta <- list(medida = "frecuencia", variables = list("M4_employment"))
  distritos <- sort(unique(as.character(fuente$data$M5_district)))
  expect_gt(length(distritos), 3L)
  for (w in distritos) {
    corte <- list(list(variable = "M5_district", codigo = w))
    res <- .tablero_resolver_consulta(fuente, consulta, corte, filtros = filtros)
    ref <- .tablero_resolver_consulta(fuente, consulta, corte, minimo = list(suprimir = 1L, insuficiente = 1L))
    x <- .tr_expect_minimo(res, ref)
    sup_con_casos <- x$a$estado == "suprimida" & x$r$n > 0L
    expect_false(sum(sup_con_casos) == 1L, info = w)
  }
})

test_that("una celda suprimida en la frecuencia con corte W = w también lo está en el cruce sin corte (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  cruce <- .tr_celdas(.tablero_resolver_consulta(fuente,
    list(medida = "cruce", variables = list("M4_employment"), cruce = "M5_district")))
  distritos <- sort(unique(as.character(fuente$data$M5_district)))
  suprimidas <- 0L
  for (w in distritos) {
    fr <- .tr_celdas(.tablero_resolver_consulta(fuente,
      list(medida = "frecuencia", variables = list("M4_employment")),
      corte = list(list(variable = "M5_district", codigo = w))))
    for (cod in fr$codigo[fr$estado == "suprimida"]) {
      en_cruce <- cruce$estado[cruce$segmento == w & cruce$codigo == cod]
      expect_identical(en_cruce, "suprimida", info = paste(w, cod))
      suprimidas <- suprimidas + 1L
    }
  }
  expect_gt(suprimidas, 0L)
})

test_that("tabla de verdad de la complementaria (ADR 0151 §7, enmienda P11 y P12)", {
  dos <- list(variables = list("V", "W"), cruzar_dos = TRUE)
  uno <- list(variables = list("V", "W"), cruzar_dos = FALSE)
  corte_w <- list(list(variable = "W", codigo = "1"))
  corte_v <- list(list(variable = "V", codigo = "1"))
  corte_dos <- list(list(variable = "W", codigo = "1"), list(variable = "V", codigo = "1"))
  # Frecuencia sin corte: nunca, declarada o no.
  expect_false(.tablero_complementaria_aplica("Q", list(), NULL))
  expect_false(.tablero_complementaria_aplica("V", list(), dos))
  # Frecuencia de una declarada con corte de otra variable.
  expect_false(.tablero_complementaria_aplica("V", corte_w, dos))
  expect_true(.tablero_complementaria_aplica("V", corte_w, uno))
  expect_true(.tablero_complementaria_aplica("V", corte_v, dos))
  expect_true(.tablero_complementaria_aplica("V", corte_dos, dos))
  # No declarada: con corte, siempre.
  expect_true(.tablero_complementaria_aplica("Q", corte_w, dos))
  expect_true(.tablero_complementaria_aplica("Q", corte_w, NULL))
  # Cruce: estricto salvo dos declaradas sin corte con cruzar_dos.
  expect_false(.tablero_complementaria_aplica("V", list(), dos, segmento = "W"))
  expect_true(.tablero_complementaria_aplica("V", corte_w, dos, segmento = "W"))
  expect_true(.tablero_complementaria_aplica("V", list(), uno, segmento = "W"))
  expect_true(.tablero_complementaria_aplica("Q", list(), dos, segmento = "W"))
  expect_true(.tablero_complementaria_aplica("Q", list(), NULL, segmento = "W"))
})

test_that("la frecuencia de un filtro declarado con corte de otro filtro y cruzar_dos no lleva complementaria (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  # E2_sex en sjm: códigos 1, 2 y 3 con 114, 108 y 2 casos.
  bloques <- .tablero_normalizar(list(paginas = list(list(id = "p1", bloques = list(
    list(id = "sexo", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 2L),
         consulta = list(medida = "frecuencia", variables = list("E2_sex")))
  )))))$paginas[[1]]$bloques
  corte <- list(list(variable = "M5_district", codigo = "sjm"))
  estados <- function(cruzar_dos) {
    declarados <- list(variables = list("M5_district", "E2_sex"), cruzar_dos = cruzar_dos)
    x <- .tr_celdas(.tablero_resolver_bloques(fuente, bloques, declarados, corte = corte)$sexo)
    stats::setNames(x$estado, x$codigo)
  }
  ref <- .tr_celdas(.tablero_resolver_consulta(fuente, bloques[[1]]$consulta, corte,
                                               minimo = list(suprimir = 1L, insuficiente = 1L)))
  expect_identical(ref$n, c(114L, 108L, 2L))
  # Decisión A (dashboard_tablero_grupo_vecino.R): E2_sex = 3 tiene 2 casos en todo el estudio, así que Hombre
  # (640, el de menor base) no se publica en todo el tablero, tampoco en sjm. Con cruzar_dos cada celda es la base
  # del estado (sjm, sexo): se suprimen la de 2 y la de Hombre.
  expect_identical(unname(estados(TRUE)), c("suprimida", "publicable", "suprimida"))
  # Sin cruzar_dos, con Hombre y la de 2 ocultas, la resta deja dos incógnitas: no se oculta nada más.
  expect_identical(unname(estados(FALSE)), c("suprimida", "publicable", "suprimida"))
})

test_that("casos límite de la frecuencia sin corte (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  consulta <- list(medida = "frecuencia", variables = list("M4_employment"))
  # Subconjunto de filas con el mismo filtro que usa el corte (conserva atributos).
  con_data <- function(filas) {
    f <- fuente
    f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL
    f$data$.tr_sel <- ifelse(seq_len(nrow(fuente$data)) %in% filas, "1", "0")
    f$data <- .tablero_filtrar(f$data, list(list(variable = ".tr_sel", codigo = "1")))
    f
  }
  emp <- as.character(fuente$data$M4_employment)
  minimo <- list(suprimir = 5L, insuficiente = 30L)

  # Base 0 y todas las opciones en 0: nada se publica.
  cero <- .tablero_resolver_consulta(con_data(integer(0)), consulta)
  expect_true(is.na(cero$base))
  expect_true(all(vapply(cero$celdas, `[[`, "", "estado") == "suprimida"))
  expect_identical(.tablero_aplicar_minimo(c(0L, 0L, 0L), 0L, minimo), rep("suprimida", 3L))

  # Una sola opción de 1 a 4 con base menor que 5: todo suprimido.
  tres <- .tr_celdas(.tablero_resolver_consulta(con_data(which(emp == "2")[1:3]), consulta))
  expect_true(all(tres$estado == "suprimida"))
  expect_true(all(is.na(tres$n)))

  # Base de 5 a 29 con una opción de 1 a 4, sin corte: solo esa se suprime y
  # las demás salen con su n, sin porcentaje.
  filas <- c(which(emp == "1")[1:12], which(emp == "4")[1:6], which(emp == "98")[1:2])
  p <- .tr_par(con_data(filas), consulta)
  x <- .tr_expect_minimo(p$res, p$ref)
  expect_identical(p$res$base, 20L)
  expect_identical(x$a$codigo[x$a$estado == "suprimida"], "98")
  expect_true(all(x$a$estado[x$a$codigo != "98"] == "base_insuficiente"))
  expect_identical(p$res$base - sum(x$a$n, na.rm = TRUE), 2L)

  # La múltiple no cambia: nunca tuvo complementaria, con o sin corte.
  for (corte in list(NULL, list(list(variable = "M5_district", codigo = "ate")))) {
    m <- .tr_par(fuente, list(medida = "multiple", variables = list("D1_information")), corte)
    y <- .tr_expect_minimo(m$res, m$ref)
    expect_true(all(y$a$estado != "suprimida" | (y$r$n >= 1L & y$r$n < 5L) | y$r$denominador < 5L))
  }
})

test_that("límite aceptado: sin corte, el caso de una opción suprimida se despeja con el 0 de un filtro binario", {
  # Límite aceptado en el ADR 0151 §7, enmienda P11. Q con opciones a, b y c;
  # W binario declarado como filtro. a tiene 1 caso, todo en W = 2.
  minimo <- list(suprimir = 5L, insuficiente = 30L)
  filtros <- list(variables = list("W"), cruzar_dos = FALSE)
  estado_de <- function(n, corte) {
    grupos <- if (.tablero_complementaria_aplica("Q", corte, filtros)) list(list(idx = seq_along(n), total = sum(n))) else list()
    .tablero_aplicar_minimo(n, sum(n), minimo, grupos)
  }
  total <- c(a = 1L, b = 60L, c = 70L)
  w1 <- c(a = 0L, b = 30L, c = 40L)
  w2 <- total - w1
  e_total <- estado_de(total, list())
  e_w1 <- estado_de(w1, list(list(variable = "W", codigo = "1")))
  e_w2 <- estado_de(w2, list(list(variable = "W", codigo = "2")))
  expect_identical(e_total, c("suprimida", "publicable", "publicable"))
  expect_identical(e_w1, rep("publicable", 3L))
  expect_identical(e_w2, c("suprimida", "suprimida", "publicable"))
  # Con lo publicado: a en el total es la base menos las visibles, y a en W = 1 es 0.
  a_total <- sum(total) - sum(total[e_total != "suprimida"])
  a_w2 <- a_total - w1[["a"]]
  expect_identical(a_w2, w2[["a"]])
})

test_that("la supresión complementaria se repite hasta que ningún grupo queda con una sola suprimida", {
  minimo <- list(suprimir = 5L, insuficiente = 30L)
  # Cruce 2x2 por columnas: [3, 50 / 40, 60]. Suprimir 3 obliga a suprimir en su
  # fila y en su columna, y eso obliga a cerrar la otra esquina.
  n <- c(3L, 40L, 50L, 60L)                        # columna 1: celdas 1-2; columna 2: celdas 3-4
  base <- c(43L, 43L, 110L, 110L)
  grupos <- list(list(idx = c(1, 2), total = 43L), list(idx = c(3, 4), total = 110L),
                 list(idx = c(1, 3), total = 53L), list(idx = c(2, 4), total = 100L))
  expect_identical(.tablero_aplicar_minimo(n, base, minimo, grupos), rep("suprimida", 4L))
})

# --- Bloques -------------------------------------------------------------------------

test_that("resolver bloques devuelve un resultado por id y NULL para un bloque sin consulta", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  doc <- .tablero_normalizar(list(cortes = list(variables = list("M5_district")), paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
    list(id = "texto1", tipo = "texto", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 1L)),
    list(id = "sexo", tipo = "barras", posicion = list(col = 0L, fila = 1L, ancho = 6L, alto = 2L),
         consulta = list(medida = "frecuencia", variables = list("E2_sex"))),
    list(id = "total", tipo = "cifra", posicion = list(col = 6L, fila = 1L, ancho = 6L, alto = 2L),
         consulta = list(medida = "conteo", variables = list(), cortes = FALSE))
  )))))
  corte <- list(list(variable = "M5_district", codigo = "ate"))
  res <- .tablero_resolver_bloques(fuente, doc$paginas[[1]]$bloques, doc$cortes, corte = corte)
  expect_identical(names(res), c("texto1", "sexo", "total"))
  expect_null(res$texto1)
  expect_identical(res$sexo$corte, corte)
  expect_identical(res$sexo$base, as.integer(sum(as.character(fuente$data$M5_district) == "ate")))
  # El bloque que no responde a los cortes ignora el corte de la página.
  expect_identical(res$total$corte, list())
  expect_identical(res$total$base, 1283L)
})

test_that("los bloques solo aceptan los cortes declarados; la consulta suelta acepta cualquier corte válido", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  bloques <- .tablero_normalizar(list(paginas = list(list(id = "p1", bloques = list(
    list(id = "edu", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 2L),
         consulta = list(medida = "frecuencia", variables = list("M3_edu")))
  )))))$paginas[[1]]$bloques
  declarados <- list(variables = list("M5_district", "E2_sex"), cruzar_dos = FALSE)
  distrito <- list(variable = "M5_district", codigo = "ate")
  sexo <- list(variable = "E2_sex", codigo = "1")
  empleo <- list(variable = "M4_employment", codigo = "1")

  # Una variable válida en la base, pero no declarada: el lector no la puede usar.
  e <- tryCatch(.tablero_resolver_bloques(fuente, bloques, declarados, corte = list(empleo)),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$variable, "M4_employment")
  # Dos cortes con un documento que no permite cruzarlos.
  expect_identical(.tr_codigo(.tablero_resolver_bloques(fuente, bloques, declarados, corte = list(distrito, sexo))),
                   "E_TABLERO_CORTE")
  # Declarados y permitidos, pasan.
  ok <- .tablero_resolver_bloques(fuente, bloques, modifyList(declarados, list(cruzar_dos = TRUE)),
                                  corte = list(distrito, sexo))
  expect_identical(length(ok$edu$corte), 2L)
  expect_identical(.tablero_resolver_bloques(fuente, bloques, declarados, corte = list(distrito))$edu$corte,
                   list(distrito))
  # La consulta suelta del editor no mira los cortes declarados.
  suelta <- .tablero_resolver_consulta(fuente, bloques[[1]]$consulta, corte = list(empleo))
  expect_identical(suelta$corte, list(empleo))
})

test_that("un cruce sin variables configuradas en Cruces lo avisa y no inventa exclusiones (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  .tr_configurar(sid, function(cfg) {
    cfg$cruces$cruces_vars <- list()
    cfg
  })
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"),
                                    minimo = list(suprimir = 1L, insuficiente = 1L))
  avisos <- vapply(res$avisos, `[[`, "", "codigo")
  expect_true("sin_configuracion_de_cruces" %in% avisos)
  expect_false("columnas_excluidas" %in% avisos)
  # Toda la base entra: la suma de las bases por columna es la de quienes respondieron.
  den <- unique(vapply(Filter(function(c) c$codigo == "1", res$celdas), function(c) c$denominador, integer(1)))
  d <- fuente$data
  expect_identical(sum(den), as.integer(sum(!is.na(d$M3_edu) & !is.na(d$E2_sex))))
  # Con Cruces configurado, el aviso no aparece.
  .tr_configurar(sid, function(cfg) {
    cfg$cruces$cruces_vars <- list(list(name = "E2_sex"))
    cfg
  })
  res2 <- .tablero_resolver_consulta(.tablero_fuente(sid),
    list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"))
  expect_false("sin_configuracion_de_cruces" %in% vapply(res2$avisos, `[[`, "", "codigo"))
})

test_that("base hija de repeats: frecuencia y cruce iguales a la vista previa con el mismo grano (acnur_pdm)", {
  sid <- .tr_abrir("acnur_pdm")
  hija <- "rep_servicios"
  expect_true(hija %in% names(session_get(sid)$estudio$bases))
  estudio_active_base_set(sid, hija)
  fuente <- .tablero_fuente(sid)
  expect_identical(fuente$base, hija)
  # Frecuencias desglosa por servicio en la hija: se compara la tabla del archivo.
  # (`current_label`, el rótulo del servicio, es texto sin códigos: no entra a la paridad por código.)
  n <- .tr_paridad(sid, c("srv_claridad__svc01", "srv_seguridad__svc02", "srv_satisfaccion__svc03"))
  expect_gt(n, 5L)
  # Cruce por una variable de la hija y por una de la madre (grano registro en ambos).
  .tr_configurar(sid, function(cfg) {
    cfg$cruces$cruces_vars <- list(list(name = "transport"), list(name = "srv_satisfaccion"))
    cfg
  })
  for (seg in c("srv_satisfaccion", "transport")) {
    p <- .tr_paridad_cruce(sid, "srv_seguridad", seg)
    expect_identical(p$prev$tablas[[1]]$grano, "registro", info = seg)
    expect_gt(p$comparadas, 1L)
  }
})

test_that("el resolver no usa las funciones de distribución del Dashboard actual (ADR 0151 §6)", {
  dir_r <- testthat::test_path("..", "..", "R")
  skip_if_not(dir.exists(dir_r), "fuentes api/R no disponibles")
  archivos <- list.files(dir_r, pattern = "^dashboard_tablero_.*\\.R$", full.names = TRUE)
  expect_gte(length(archivos), 2L)
  texto <- unlist(lapply(archivos, readLines, warn = FALSE))
  expect_false(any(grepl("dashboard_dist_so|dashboard_dist_sm|dashboard_relacion_one_cross", texto)))
})

# --- Filtro fijo, tope de variables y comparación con el total (plan E3) --------------------

.tr_bloque <- function(id, fila, consulta, tipo = "barras") {
  list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 6L, alto = 2L), consulta = consulta)
}

test_that("el filtro fijo del bloque filtra por código como un corte y entra al resultado (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  base <- list(medida = "frecuencia", variables = list("A7_trust"))
  par <- list(variable = "M3_edu", codigo = "3")
  # Antes de la etapa E3 esta consulta fallaba; sin filtrar daría la base de 1283.
  fijo <- .tablero_resolver_consulta(fuente, c(base, list(filtro = par)))
  expect_identical(fijo$base, as.integer(sum(as.character(fuente$data$M3_edu) == "3")))
  expect_identical(fijo$corte, list(par))
  # Mismas celdas que la consulta suelta con ese corte del lector: el fijo cuenta como filtro.
  suelta <- .tablero_resolver_consulta(fuente, base, corte = list(par))
  expect_identical(fijo$celdas, suelta$celdas)
  # Un fijo y uno del lector: los dos se aplican, el fijo primero.
  distrito <- list(variable = "M5_district", codigo = "ate")
  dos <- .tablero_resolver_consulta(fuente, c(base, list(filtro = par)), corte = list(distrito))
  expect_identical(dos$corte, list(par, distrito))
  d <- fuente$data
  expect_identical(dos$base, as.integer(sum(as.character(d$M3_edu) == "3" & as.character(d$M5_district) == "ate")))
})

test_that("el filtro fijo de la página se aplica por bloques, también desde el documento guardado (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  doc <- .tablero_normalizar(list(cortes = list(variables = list("M5_district")), paginas = list(
    list(id = "p1", filtro = list(variable = "E2_sex", codigo = "2"), bloques = list(
      .tr_bloque("b1", 0L, list(medida = "frecuencia", variables = list("A7_trust"))),
      .tr_bloque("b2", 2L, list(medida = "conteo", variables = list(), cortes = FALSE), tipo = "cifra"))),
    list(id = "p2", bloques = list(.tr_bloque("b3", 0L, list(medida = "frecuencia", variables = list("A7_trust"))))))))
  mujeres <- list(variable = "E2_sex", codigo = "2")
  n_mujeres <- as.integer(sum(as.character(fuente$data$E2_sex) == "2"))
  res <- .tablero_resolver_bloques(fuente, doc$paginas[[1]]$bloques, doc$cortes, pagina = doc$paginas[[1]])
  expect_identical(res$b1$corte, list(mujeres))
  expect_identical(res$b1$base, n_mujeres)
  # Un bloque que no responde al lector sigue con el filtro fijo de su página.
  expect_identical(res$b2$base, n_mujeres)
  # Con el corte del lector, los dos.
  ate <- list(variable = "M5_district", codigo = "ate")
  con <- .tablero_resolver_bloques(fuente, doc$paginas[[1]]$bloques, doc$cortes, corte = list(ate), pagina = doc$paginas[[1]])
  expect_identical(con$b1$corte, list(mujeres, ate))
  expect_identical(con$b2$corte, list(mujeres))
  # Desde el documento guardado (la caché no pasa la página): cada bloque lleva el de la suya.
  .tablero_guardar(sid, doc, 0L)
  vivo <- .tablero_resolver_documento(sid)$resultados
  expect_identical(vivo$b1$base, n_mujeres)
  expect_identical(vivo$b3$base, 1283L)
})

test_that("un filtro del lector sobre la variable de un fijo no se aplica y se avisa; dos fijos que se contradicen fallan", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  q <- list(medida = "frecuencia", variables = list("A7_trust"), filtro = list(variable = "E2_sex", codigo = "2"))
  r <- .tablero_resolver_consulta(fuente, q, corte = list(list(variable = "E2_sex", codigo = "1")))
  expect_identical(r$corte, list(list(variable = "E2_sex", codigo = "2")))
  expect_true("filtro_fijo_prevalece" %in% vapply(r$avisos, `[[`, "", "codigo"))
  # El mismo código: nada que avisar.
  r <- .tablero_resolver_consulta(fuente, q, corte = list(list(variable = "E2_sex", codigo = "2")))
  expect_false("filtro_fijo_prevalece" %in% vapply(r$avisos, `[[`, "", "codigo"))
  e <- tryCatch(.tablero_resolver_consulta(fuente, q, filtro_pagina = list(variable = "E2_sex", codigo = "1")),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$variable, "E2_sex")
  # Un fijo con una categoría que la variable no tiene falla, no filtra a cero.
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, modifyList(q, list(filtro = list(variable = "E2_sex", codigo = "9"))))),
                   "E_TABLERO_CORTE")
})

test_that("tope de dos variables por cifra: filtros fijos, del lector y segmento del cruce cuentan (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  ate <- list(variable = "M5_district", codigo = "ate")
  hombre <- list(variable = "E2_sex", codigo = "1")
  edu <- list(variable = "M3_edu", codigo = "3")
  frec <- list(medida = "frecuencia", variables = list("A7_trust"))
  # Un fijo y dos del lector: tres variables.
  e <- tryCatch(.tablero_resolver_consulta(fuente, c(frec, list(filtro = edu)), corte = list(ate, hombre)),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$tope, 2L)
  expect_setequal(unlist(e$details$variables), c("M3_edu", "M5_district", "E2_sex"))
  # Un cruce con un fijo de página y un filtro del lector: segmento más dos filtros.
  cruce <- list(medida = "cruce", variables = list("M4_employment"), cruce = "A1_leg")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, cruce, corte = list(ate), filtro_pagina = edu)),
                   "E_TABLERO_CORTE")
  expect_identical(length(.tablero_resolver_consulta(fuente, cruce, filtro_pagina = edu)$corte), 1L)
  # El promedio por segmento también cuenta su segmento.
  prom <- list(medida = "promedio", variables = list("A7_trust"), cruce = "M3_edu")
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, prom, corte = list(ate, hombre))), "E_TABLERO_CORTE")
})

test_that("un filtro fijo de una variable no declarada lleva supresión complementaria aunque la tabla sea de un filtro (P12)", {
  declarados <- list(variables = list("M5_district", "E2_sex"), cruzar_dos = TRUE)
  # Con un filtro declarado de otra variable, la frecuencia de E2_sex queda exenta (cada celda es base de otro estado).
  expect_false(.tablero_complementaria_aplica("E2_sex", list(list(variable = "M5_district", codigo = "ate")), declarados))
  # Con un fijo de M3_edu, que no es filtro declarado, ninguna celda es base de otro estado: va la complementaria.
  expect_true(.tablero_complementaria_aplica("E2_sex", list(list(variable = "M3_edu", codigo = "3")), declarados))
})

test_that("comparar con el total trae la cifra sin filtro y la diferencia en cada celda (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("M5_district", "E2_sex"), cruzar_dos = FALSE)
  q <- list(medida = "frecuencia", variables = list("M4_employment"), comparar_total = TRUE)
  ate <- list(list(variable = "M5_district", codigo = "ate"))
  r <- .tablero_resolver_consulta(fuente, q, ate, filtros = fil)
  total <- .tablero_resolver_consulta(fuente, modifyList(q, list(comparar_total = FALSE)), filtros = fil)
  # El total es el resultado sin ningún filtro, con sus propias reglas del mínimo.
  expect_identical(r$total$celdas, total$celdas)
  expect_identical(r$total$base, total$base)
  expect_identical(r$total$corte, list())
  expect_null(r$total$total)
  vt <- stats::setNames(lapply(total$celdas, function(c) if (identical(c$estado, "publicable")) c$valor else NA_real_),
                        vapply(total$celdas, `[[`, "", "codigo"))
  vistos <- c(con = 0L, sin = 0L)
  for (c in r$celdas) {
    expect_identical(c$valor_total, vt[[c$codigo]], info = c$codigo)
    if (identical(c$estado, "publicable") && !is.na(vt[[c$codigo]])) {
      expect_equal(c$diferencia, c$valor - vt[[c$codigo]], tolerance = 1e-12)
      vistos[["con"]] <- vistos[["con"]] + 1L
    } else {
      expect_true(is.na(c$diferencia), info = c$codigo)
      vistos[["sin"]] <- vistos[["sin"]] + 1L
    }
  }
  # 98 tiene 4 casos en el total: allí no se publica, así que no hay diferencia.
  expect_true(all(vistos > 0L))
  # Sin filtro el total es la misma cifra: diferencia 0 donde se publica.
  s <- .tablero_resolver_consulta(fuente, q, filtros = fil)
  pub <- Filter(function(c) identical(c$estado, "publicable"), s$celdas)
  expect_true(all(vapply(pub, `[[`, 0, "diferencia") == 0))
  # Un cruce compara celda por celda, por código y segmento.
  cr <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex",
                                                comparar_total = TRUE), ate, filtros = fil)
  ct <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"), filtros = fil)
  clave <- function(c) paste(c$codigo, c$segmento_codigo)
  vct <- stats::setNames(lapply(ct$celdas, function(c) if (identical(c$estado, "publicable")) c$valor else NA_real_),
                         vapply(ct$celdas, clave, ""))
  for (c in cr$celdas) expect_identical(c$valor_total, vct[[clave(c)]], info = clave(c))
  # Sin comparar_total no viajan las claves nuevas.
  sin <- .tablero_resolver_consulta(fuente, modifyList(q, list(comparar_total = FALSE)), ate, filtros = fil)
  expect_null(sin$total)
  expect_false("valor_total" %in% names(sin$celdas[[1]]))
})

test_that("un cruce no admite dos filtros: segmento más dos filtros son tres variables (C3, acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  cruce <- list(medida = "cruce", variables = list("M4_employment"), cruce = "M3_edu")
  e <- tryCatch(.tablero_resolver_consulta(fuente, cruce, corte = list(
    list(variable = "M5_district", codigo = "ate"), list(variable = "E2_sex", codigo = "1"))),
    api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
  # Con un filtro sí.
  uno <- .tablero_resolver_consulta(fuente, cruce, corte = list(list(variable = "M5_district", codigo = "ate")))
  expect_identical(length(uno$corte), 1L)
})

# --- Resumen de la fuente: sección, lista, escala ordenada y contexto (etapa E1) ---------

test_that("el resumen de la fuente trae sección, lista, ordinal y contexto por estructura (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  sv <- as.data.frame(fuente$survey)
  por_var <- function(r) stats::setNames(r$variables, vapply(r$variables, `[[`, "", "variable"))
  v <- por_var(.tablero_fuente_resumen(fuente))
  # Lo que ya traía sigue igual.
  expect_true(all(c("variable", "etiqueta", "tipo", "opciones", "sirve_como_corte", "categorias") %in% names(v$A1_leg)))
  # Sección: el grupo del instrumento que la contiene, por su nombre.
  expect_identical(v$A1_leg$seccion$id, "A")
  expect_identical(v$A1_leg$seccion$etiqueta, as.character(sv$label[which(sv$type == "begin_group" & sv$name == "A")]))
  expect_identical(v$M5_district$seccion$id, "Core")
  expect_null(v$consent$seccion)   # fuera de todo grupo
  # Sección raíz: el grupo de primer nivel. En acnur_acg todos son de primer nivel.
  expect_identical(v$A1_leg$seccion_raiz, v$A1_leg$seccion)
  expect_null(v$consent$seccion_raiz)
  # Largo de la batería: preguntas de opciones seguidas con la misma lista en el mismo grupo.
  expect_identical(v$A1_leg$bateria, 7L)
  expect_identical(v$C1_negative$bateria, 2L)
  expect_identical(v$M5_district$bateria, 1L)
  expect_identical(v$E6_impact$bateria, 1L)
  # Lista de opciones.
  expect_identical(v$A1_leg$lista, "likert")
  expect_identical(v$E2_sex$lista, "sex")
  expect_identical(v$E1_age$lista, NA_character_)
  # Detectada: lo que propone Analítica (likert sí, sex no). Confirmada y ordinal: las
  # escalas de Analítica (fuente$ordinal_lists); el documento ya no confirma (decisión D3).
  expect_identical(v$A1_leg$escala_detectada, TRUE)
  expect_identical(v$E2_sex$escala_detectada, FALSE)
  expect_identical(v$M4_employment$escala_detectada, TRUE)
  expect_identical(v$A1_leg$escala_confirmada, TRUE)
  expect_identical(v$A1_leg$ordinal, TRUE)
  expect_true(v$A1_leg$admite_promedio)
  expect_identical(v$M4_employment$ordinal, TRUE)
  expect_identical(v$E2_sex$ordinal, FALSE)
  expect_false(v$E2_sex$admite_promedio)
  # Lo que diga el documento no cambia nada.
  v <- por_var(.tablero_fuente_resumen(fuente, escalas = list(confirmadas = list(), descartadas = list("likert"))))
  expect_identical(v$A1_leg$escala_confirmada, TRUE)
  # Sin likert entre las escalas de Analítica: ni ordinal ni promedio.
  sin <- fuente
  sin$cache <- new.env(parent = emptyenv())
  sin$memoria <- NULL
  sin$ordinal_lists <- setdiff(as.character(unlist(fuente$ordinal_lists)), "likert")
  v <- por_var(.tablero_fuente_resumen(sin))
  expect_identical(v$A1_leg$ordinal, FALSE)
  expect_false(v$A1_leg$admite_promedio)
  expect_false(v$D1_information$admite_promedio)   # múltiple
  # Contexto: la nota que abre una batería (preguntas seguidas con la misma lista en un grupo).
  expect_identical(v$A1_leg$contexto, as.character(sv$label[which(sv$name == "note_blocka")]))
  expect_identical(v$A7_trust$contexto, v$A1_leg$contexto)
  expect_identical(v$M5_district$contexto, NA_character_)   # no es batería
  expect_identical(v$E6_impact$contexto, NA_character_)     # likert sola en su grupo

  # Lo declarado en Analítica manda sobre lo detectado.
  .tr_configurar(sid, function(cfg) { cfg$listas_ordinales <- list(likert = FALSE, sex = TRUE); cfg })
  v <- por_var(.tablero_fuente_resumen(.tablero_fuente(sid)))
  expect_identical(v$A1_leg$escala_detectada, FALSE)
  expect_identical(v$E2_sex$escala_detectada, TRUE)
  expect_identical(v$M3_edu$escala_detectada, FALSE)
})

# --- Ninguna fila depende de si tiene casos (ADR 0151 §7) ----------------------------------

test_that("con base menor que suprimir no viaja ninguna celda; con base, las filas son las del total (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("M5_district", "E2_sex"), cruzar_dos = FALSE)
  claves <- function(r) vapply(r$celdas, function(c) paste0(c$codigo, "@", c$segmento_codigo), "")
  consultas <- list(
    list(medida = "frecuencia", variables = list("D2_activity")),
    list(medida = "frecuencia", variables = list("M4_employment")),
    list(medida = "multiple", variables = list("D1_information")),
    list(medida = "cruce", variables = list("D2_activity"), cruce = "M3_edu"),
    list(medida = "media", variables = list("E1_age")),
    list(medida = "conteo", variables = list()))
  # E2_sex = 3 tiene 2 casos.
  tres <- list(list(variable = "E2_sex", codigo = "3"))
  for (q in consultas) {
    r <- .tablero_resolver_consulta(fuente, q, tres, filtros = fil)
    expect_true(is.na(r$base))
    expect_length(r$celdas, 0L)
    expect_true("base_suprimida" %in% vapply(r$avisos, `[[`, "", "codigo"), info = q$medida)
  }
  # Con base: mismas filas y en el mismo orden que sin filtro, también las que no tienen casos.
  for (q in consultas[1:4]) {
    total <- .tablero_resolver_consulta(fuente, q, NULL, filtros = fil)
    for (cod in c("ate", "sjm")) {
      r <- .tablero_resolver_consulta(fuente, q, list(list(variable = "M5_district", codigo = cod)), filtros = fil)
      expect_identical(claves(r), claves(total), info = paste(q$medida, unlist(q$variables), cod))
    }
  }
  # El 98 de empleo no tiene casos en Ate: se publica como 0, no desaparece.
  ate <- .tablero_resolver_consulta(fuente, consultas[[2]], list(list(variable = "M5_district", codigo = "ate")), filtros = fil)
  c98 <- Filter(function(c) identical(c$codigo, "98"), ate$celdas)[[1]]
  expect_identical(c98$estado, "publicable")
  expect_identical(c98$n, 0L)
  expect_identical(c98$valor, 0)
})

test_that("la sección raíz es el grupo de primer nivel, aunque la pregunta esté en un grupo interno", {
  fuente <- list(
    sid = NULL,
    data = data.frame(p1 = c("1", "2"), p2 = c("1", "1"), p3 = c("2", "1"), stringsAsFactors = FALSE),
    survey = data.frame(
      type = c("begin_group", "select_one si", "begin_group", "select_one si", "end_group", "end_group", "select_one si"),
      name = c("modulo_a", "p1", "bloque_a1", "p2", NA, NA, "p3"),
      label = c("Módulo A", "Pregunta 1", "Bloque A1", "Pregunta 2", NA, NA, "Pregunta 3"),
      list_name = c(NA, "si", NA, "si", NA, NA, "si"), stringsAsFactors = FALSE),
    orders_list = list())
  r <- .tablero_fuente_resumen(fuente)
  v <- stats::setNames(r$variables, vapply(r$variables, `[[`, "", "variable"))
  expect_identical(v$p2$seccion, list(id = "bloque_a1", etiqueta = "Bloque A1"))
  expect_identical(v$p2$seccion_raiz, list(id = "modulo_a", etiqueta = "Módulo A"))
  expect_identical(v$p1$seccion_raiz, list(id = "modulo_a", etiqueta = "Módulo A"))
  expect_null(v$p3$seccion_raiz)
})

# --- Cambios tras la revisión metodológica ---------------------------------------------------

test_that("una fila sin código no se compara con el total y se avisa (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  g <- fuente
  g$cache <- new.env(parent = emptyenv()); g$memoria <- NULL   # otra base: no comparte la caché de filas del total
  x <- as.character(g$data$A7_trust); x[1:40] <- "7"; g$data$A7_trust <- x
  r <- .tablero_resolver_consulta(g, list(medida = "frecuencia", variables = list("A7_trust"), comparar_total = TRUE),
                                  corte = list(list(variable = "M5_district", codigo = "ate")))
  fila <- Filter(function(c) is.na(c$codigo), r$celdas)
  expect_length(fila, 1L)
  expect_true(is.na(fila[[1]]$valor_total))
  expect_true("fila_sin_comparacion" %in% vapply(r$avisos, `[[`, "", "codigo"))
  # Sin filas sin código, no hay aviso.
  r <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust"), comparar_total = TRUE),
                                  corte = list(list(variable = "M5_district", codigo = "ate")))
  expect_false("fila_sin_comparacion" %in% vapply(r$avisos, `[[`, "", "codigo"))
})

# --- Protección entre estados (decisión A del dueño) -----------------------------------------

# Celdas ocultas con filtro que se despejan como el padre menos sus hermanas: para
# cada fila con el padre publicado, exactamente una hermana oculta.
.tr_despejables <- function(padre, hermanas) {
  clave <- function(c) paste(c$codigo %||% "", c$segmento_codigo %||% "")
  por <- function(r) stats::setNames(r$celdas, vapply(r$celdas, clave, ""))
  p <- por(padre); hs <- lapply(hermanas, por)
  if (any(vapply(hermanas, function(h) !length(h$celdas), logical(1)))) return(character(0))
  out <- character(0)
  for (k in names(p)) {
    if (identical(p[[k]]$estado, "suprimida")) next
    est <- vapply(hs, function(h) if (is.null(h[[k]])) NA_character_ else h[[k]]$estado, "")
    n <- vapply(hs, function(h) if (is.null(h[[k]])) NA_integer_ else h[[k]]$n %||% NA_integer_, 1L)
    if (anyNA(est)) next
    # Las celdas en 0 se publican: una oculta con casos y el resto visible es la fuga.
    if (sum(est == "suprimida") == 1L) out <- c(out, k)
  }
  out
}

test_that("una cifra oculta con filtro no se despeja como total menos las demás categorías (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district", "M3_edu"), cruzar_dos = TRUE)
  q <- function(v) list(medida = "frecuencia", variables = list(v))
  fr <- function(v, corte = NULL) .tablero_resolver_consulta(fuente, q(v), corte, filtros = fil)
  # El caso del revisor: A2_leg_inv = 1 tiene 12 en el total; con M3_edu, 1, 5 y 6.
  tot <- fr("A2_leg_inv")
  hermanas <- lapply(c("1", "2", "3"), function(k) fr("A2_leg_inv", list(list(variable = "M3_edu", codigo = k))))
  expect_length(.tr_despejables(tot, hermanas), 0L)
  est1 <- vapply(hermanas, function(h) Filter(function(c) c$codigo == "1", h$celdas)[[1]]$estado, "")
  expect_gte(sum(est1 == "suprimida"), 2L)
  # El barrido: once preguntas por dos filtros declarados.
  vars <- c("A1_leg", "A2_leg_inv", "A3_int", "A7_trust", "B1_coex", "B4_dist_inv", "C1_negative", "D2_activity",
            "E6_impact", "M4_employment")
  fugas <- character(0)
  for (v in vars) {
    t0 <- fr(v)
    for (fv in c("M5_district", "M3_edu")) {
      hs <- lapply(.t_categorias(fuente, fv), function(k) fr(v, list(list(variable = fv, codigo = k))))
      fugas <- c(fugas, paste(v, fv, .tr_despejables(t0, hs)))
    }
  }
  fugas <- fugas[!grepl(" $", fugas)]
  expect_identical(fugas, character(0))
  # Con dos filtros: el estado de un filtro menos las demás categorías del otro.
  for (v in c("A2_leg_inv", "M4_employment")) {
    for (d in c("ate", "sjl")) {
      padre <- fr(v, list(list(variable = "M5_district", codigo = d)))
      hs <- lapply(.t_categorias(fuente, "E2_sex"), function(k)
        fr(v, list(list(variable = "M5_district", codigo = d), list(variable = "E2_sex", codigo = k))))
      expect_length(.tr_despejables(padre, hs), 0L)
    }
  }
})

test_that("la frecuencia con filtro y el cruce pregunta por filtro dan el mismo estado por celda (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district", "M3_edu"), cruzar_dos = TRUE)
  cr <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("A2_leg_inv"), cruce = "M3_edu"),
                                   filtros = fil)
  for (k in c("1", "2", "3")) {
    r <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A2_leg_inv")),
                                    list(list(variable = "M3_edu", codigo = k)), filtros = fil)
    col <- Filter(function(c) identical(c$segmento_codigo, k), cr$celdas)
    expect_identical(vapply(r$celdas, `[[`, "", "estado"), vapply(col, `[[`, "", "estado"), info = k)
  }
})

# --- Segunda revisión: media, exclusiones de Cruces y memoria por sesión ------------------------

test_that("la media de una numérica oculta con filtro no se despeja como total menos las demás categorías (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district"), cruzar_dos = FALSE)
  q <- list(medida = "media", variables = list("E1_age"))
  total <- .tablero_resolver_consulta(fuente, q, filtros = fil)
  expect_identical(total$celdas[[1]]$estado, "publicable")
  # E2_sex = 3 tiene 2 casos: su media no se publica, y tampoco puede salir de total menos Hombre menos Mujer.
  est <- vapply(c("1", "2", "3"), function(k) {
    r <- .tablero_resolver_consulta(fuente, q, list(list(variable = "E2_sex", codigo = k)), filtros = fil)
    if (length(r$celdas)) r$celdas[[1]]$estado else "suprimida"
  }, "")
  expect_identical(est[["3"]], "suprimida")
  expect_gte(sum(est == "suprimida"), 2L)
  otra <- names(est)[est == "suprimida" & names(est) != "3"][1]
  r1 <- .tablero_resolver_consulta(fuente, q, list(list(variable = "E2_sex", codigo = otra)), filtros = fil)
  # Decisión A: la otra es Hombre, que no se publica en todo el tablero (dashboard_tablero_grupo_vecino.R).
  expect_identical(otra, "1")
  expect_true("estado_protege_otro" %in% vapply(r1$avisos, `[[`, "", "codigo"))
  expect_true(is.na(r1$base))
  # Sin filtro declarado no hay familia: la media se publica como antes.
  expect_identical(.tablero_resolver_consulta(fuente, q, list(list(variable = "E2_sex", codigo = "1")))$celdas[[1]]$estado,
                   "publicable")
})

test_that("si Cruces quita casos de la base, el cruce no se publica con filtro y lo dice (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  .tr_configurar(sid, function(cfg) {
    cfg$cruces$cruces_vars <- list(list(name = "E2_sex", excluidas = list("3")))
    cfg
  })
  fuente <- .tablero_fuente(sid)
  q <- list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex")
  # Sin filtro el cruce se publica, con su aviso de columnas excluidas.
  expect_identical(.tr_codigo(.tablero_resolver_consulta(fuente, q)), NA_character_)
  e <- tryCatch(.tablero_resolver_consulta(fuente, q, list(list(variable = "M5_district", codigo = "ate"))),
                api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$casos_analitica, 1283L)
  expect_identical(e$details$casos_cruces, 1281L)
  expect_identical(e$details$segmento, "E2_sex")
})

test_that("las familias de estados se guardan por sesión y se descartan con la firma o al guardar (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fil <- list(variables = list("M5_district"), cruzar_dos = FALSE)
  f1 <- .tablero_fuente(sid)
  expect_true(is.environment(f1$memoria))
  .tablero_resolver_consulta(f1, list(medida = "frecuencia", variables = list("A7_trust")),
                             list(list(variable = "M5_district", codigo = "ate")), filtros = fil)
  guardadas <- ls(f1$memoria)
  expect_gt(length(guardadas), 0L)
  # El pedido siguiente (otra fuente, otra categoría del mismo filtro) usa la misma memoria.
  f2 <- .tablero_fuente(sid)
  expect_identical(f2$memoria, f1$memoria)
  .tablero_resolver_consulta(f2, list(medida = "frecuencia", variables = list("A7_trust")),
                             list(list(variable = "M5_district", codigo = "sjl")), filtros = fil)
  expect_true(all(grepl("^(universo|final|familia|red|estados_ocultos):", ls(f2$memoria))))
  # La familia del filtro se calculó una vez: el segundo estado no agrega otra.
  expect_gt(sum(grepl("^red:", guardadas)), 0L)
  expect_identical(sum(grepl("^red:", ls(f2$memoria))), sum(grepl("^red:", guardadas)))
  # Guardar el documento la vacía.
  .tablero_cache_invalidar(sid)
  expect_length(ls(.tablero_fuente(sid)$memoria), 0L)
  # Cambiar la configuración de Analítica cambia la firma: memoria nueva.
  f3 <- .tablero_fuente(sid)
  .tablero_resolver_consulta(f3, list(medida = "frecuencia", variables = list("A7_trust")),
                             list(list(variable = "M5_district", codigo = "ate")), filtros = fil)
  .tr_configurar(sid, function(cfg) { cfg$listas_ordinales <- list(likert = FALSE); cfg })
  expect_false(identical(.tablero_fuente(sid)$memoria, f3$memoria))
})

# --- Decisión 1: una sola red y auditoría de despeje ---------------------------------------------

# Auditoría independiente (el método del revisor, scratchpad/rm/k3.R): con todo lo
# publicado como ecuaciones (celdas visibles, bases, ejes que suman al padre, grupos
# y promedio) cuenta las celdas ocultas con casos que quedan determinadas.
.tr_auditar <- function(fuente, v, fil, ag = NULL) {
  F <- unlist(fil$variables)
  cats <- lapply(stats::setNames(F, F), function(x) .t_categorias(fuente, x))
  estados <- list(list())
  for (x in F) for (k in cats[[x]]) estados[[length(estados) + 1]] <- list(list(variable = x, codigo = k))
  for (i in 1:(length(F) - 1)) for (j in (i + 1):length(F)) for (a in cats[[F[i]]]) for (b in cats[[F[j]]])
    estados[[length(estados) + 1]] <- list(list(variable = F[i], codigo = a), list(variable = F[j], codigo = b))
  key <- function(s) if (!length(s)) "" else paste(sort(vapply(s, function(p) paste0(p$variable, "=", p$codigo), "")), collapse = "&")
  res <- lapply(estados, function(s) .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list(v)), s,
                                                                filtros = fil, agrupaciones = ag))
  codes <- unique(unlist(lapply(res, function(r) vapply(r$celdas, `[[`, "", "codigo"))))
  codes <- codes[!is.na(codes)]
  K <- vapply(estados, key, "")
  vn <- as.vector(outer(codes, K, function(c, k) paste0("n|", c, "|", k))); vb <- paste0("b|", K)
  todas <- c(vn, vb); idx <- stats::setNames(seq_along(todas), todas)
  known <- rep(NA_real_, length(todas)); truth <- rep(NA_real_, length(todas))
  for (si in seq_along(estados)) {
    d <- .tablero_filtrar(fuente$data, estados[[si]]); x <- as.character(d[[v]])
    for (c in codes) truth[idx[paste0("n|", c, "|", K[si])]] <- sum(x == c, na.rm = TRUE)
    r <- res[[si]]
    if (!is.na(r$base)) known[idx[paste0("b|", K[si])]] <- r$base
    for (cl in r$celdas) if (!is.na(cl$codigo) && cl$estado != "suprimida") known[idx[paste0("n|", cl$codigo, "|", K[si])]] <- cl$n
  }
  eqs <- list()
  for (si in seq_along(estados)) { co <- numeric(length(todas) + 1); co[idx[paste0("n|", codes, "|", K[si])]] <- 1
    co[idx[paste0("b|", K[si])]] <- -1; eqs[[length(eqs) + 1]] <- co }
  for (si in seq_along(estados)) { s <- estados[[si]]; if (length(s) >= 2) next
    for (ax in F) { if (ax %in% vapply(s, `[[`, "", "variable")) next
      hijos <- vapply(cats[[ax]], function(k) key(c(s, list(list(variable = ax, codigo = k)))), "")
      if (!all(hijos %in% K)) next
      for (c in c(codes, "B")) { co <- numeric(length(todas) + 1)
        if (c == "B") { co[idx[paste0("b|", hijos)]] <- 1; co[idx[paste0("b|", K[si])]] <- -1 } else {
          co[idx[paste0("n|", c, "|", hijos)]] <- 1; co[idx[paste0("n|", c, "|", K[si])]] <- -1 }
        eqs[[length(eqs) + 1]] <- co } } }
  for (si in seq_along(estados)) for (g in res[[si]]$grupos %||% list()) if (g$estado != "suprimida") {
    co <- numeric(length(todas) + 1); co[idx[paste0("n|", unlist(g$codigos), "|", K[si])]] <- 1; co[length(co)] <- g$n
    eqs[[length(eqs) + 1]] <- co }
  M <- do.call(rbind, eqs)
  unk <- which(is.na(known))
  A <- M[, unk, drop = FALSE]
  rA <- qr(A, tol = 1e-9)$rank
  det <- vapply(seq_along(unk), function(j) { e <- numeric(length(unk)); e[j] <- 1; qr(rbind(A, e), tol = 1e-9)$rank == rA }, TRUE)
  cel <- unk[det & grepl("^n\\|", todas[unk]) & truth[unk] > 0]
  if (!length(cel)) return(character(0))
  paste0(todas[cel], "=", truth[cel])
}

test_that("con dos filtros cruzados ninguna celda oculta queda determinada (auditoría, acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district", "M3_edu"), cruzar_dos = TRUE)
  # Los casos del revisor: A2_leg_inv en (Primaria, SMP), B4_dist_inv 2, B2_inter 4 y A5_soc 5 en (Hombre, Primaria).
  determinadas <- unlist(lapply(c("A2_leg_inv", "B4_dist_inv", "B2_inter", "A5_soc"), function(v) {
    x <- .tr_auditar(fuente, v, fil)
    if (length(x)) paste(v, x) else character(0)
  }))
  expect_identical(determinadas, character(0))
})

test_that("la frecuencia con dos filtros y el cruce con un filtro dan el mismo estado por celda (acnur_acg)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district", "M3_edu"), cruzar_dos = TRUE)
  distintas <- character(0)
  for (v in c("A1_leg", "A2_leg_inv", "B2_inter")) for (k in c("1", "2", "3")) {
    m3 <- list(variable = "M3_edu", codigo = k)
    cr <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list(v), cruce = "E2_sex"), list(m3), filtros = fil)
    for (s in c("1", "2")) {
      fr <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list(v)),
                                       list(list(variable = "E2_sex", codigo = s), m3), filtros = fil)
      col <- Filter(function(c) identical(c$segmento_codigo, s), cr$celdas)
      if (!length(fr$celdas) || !length(col)) next
      a <- vapply(fr$celdas, `[[`, "", "estado"); b <- vapply(col, `[[`, "", "estado")
      if (!identical(a, b)) distintas <- c(distintas, paste(v, s, k))
    }
  }
  expect_identical(distintas, character(0))
  # El caso del revisor: A1_leg 4, Hombre, M3_edu = 1. El cruce no publica lo que la frecuencia oculta.
  fr <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A1_leg")),
                                   list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "1")), filtros = fil)
  cr <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex"),
                                   list(list(variable = "M3_edu", codigo = "1")), filtros = fil)
  e_fr <- Filter(function(c) c$codigo == "4", fr$celdas)[[1]]$estado
  e_cr <- Filter(function(c) c$codigo == "4" && identical(c$segmento_codigo, "1"), cr$celdas)[[1]]$estado
  expect_identical(e_fr, e_cr)
})

test_that("si la auditoría no converge, el estado de dos filtros no se publica y lo dice (falla cerrado)", {
  sid <- .tr_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  fil <- list(variables = list("E2_sex", "M3_edu"), cruzar_dos = TRUE)
  # Una auditoría que siempre encuentra una celda determinada.
  testthat::local_mocked_bindings(.tablero_red_auditar = function(red, minimo) 1L)
  r <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust")),
                                  list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "2")),
                                  filtros = fil)
  expect_length(r$celdas, 0L)
  expect_true(is.na(r$base))
  expect_true("dos_variables_no_se_publica" %in% vapply(r$avisos, `[[`, "", "codigo"))
})
