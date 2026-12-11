# Promedio de una escala en el tablero (plan del Dashboard, etapa E3, fila 16).
#
# Lo que fija este archivo:
#   1. El promedio coincide con un cálculo de referencia hecho a mano sobre la
#      base (sin pasar por freq_table_spss), sin peso y con peso.
#   2. Entran los códigos numéricos que no son códigos especiales configurados en
#      Analítica; un código que parece especial y no está configurado falla.
#   3. Base: casos con respuesta sustantiva. Menos de 5 nada, de 5 a 29 sin valor.
#   4. Con dos o más opciones ocultas en la tabla, si alguna entra al promedio,
#      el promedio no se publica.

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

.tpr_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpr_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tpr_promedio <- function(fuente, var, corte = NULL, minimo = NULL, filtros = NULL, cruce = NULL) {
  .tablero_resolver_consulta(fuente, list(medida = "promedio", variables = list(var), cruce = cruce), corte,
                             minimo = minimo %||% list(suprimir = 5L, insuficiente = 30L), filtros = filtros)
}

# Referencia: promedio (ponderado si hay `peso`) de los códigos que entran, con peso > 0.
.tpr_referencia <- function(data, var, entran) {
  x <- as.character(data[[var]])
  w <- if ("peso" %in% names(data)) as.numeric(data$peso) else rep(1, nrow(data))
  ok <- !is.na(x) & x %in% entran & w > 0
  list(valor = sum(as.numeric(x[ok]) * w[ok]) / sum(w[ok]), n = as.integer(sum(ok)))
}

.tpr_con_filas <- function(fuente, filas) {
  f <- fuente
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL   # otra base: no comparte la caché de la fuente
  f$data$.tpr_sel <- ifelse(seq_len(nrow(fuente$data)) %in% filas, "1", "0")
  f$data <- .tablero_filtrar(f$data, list(list(variable = ".tpr_sel", codigo = "1")))
  f
}

test_that("el promedio de una escala coincide con el cálculo de referencia, sin peso y con peso (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  for (var in c("A7_trust", "A1_leg")) {
    res <- .tpr_promedio(fuente, var)
    ref <- .tpr_referencia(fuente$data, var, as.character(1:5))
    expect_identical(res$medida, "promedio")
    expect_identical(res$escala, "media")
    expect_length(res$celdas, 1L)
    c1 <- res$celdas[[1]]
    expect_identical(c1$codigo, "promedio")
    expect_identical(c1$estado, "publicable")
    expect_equal(c1$valor, ref$valor, tolerance = 1e-12, info = var)
    expect_identical(c1$n, ref$n, info = var)
    expect_identical(c1$denominador, ref$n, info = var)
    expect_identical(unlist(res$codigos), as.character(1:5))
    # La base del resultado es la del promedio (casos válidos); la de la tabla va en `base_tabla`.
    fr <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list(var)))
    expect_identical(res$base, c1$denominador)
    expect_identical(res$base_tabla, fr$base)
  }
  # Con peso: el promedio ponderado de los casos con peso mayor que 0.
  set.seed(151)
  fp <- fuente
  fp$cache <- new.env(parent = emptyenv()); fp$memoria <- NULL
  fp$data$peso <- round(stats::runif(nrow(fp$data), 0.2, 3), 3)
  fp$data$peso[1:20] <- 0
  fp$ponderado <- TRUE
  res <- .tpr_promedio(fp, "A7_trust")
  ref <- .tpr_referencia(fp$data, "A7_trust", as.character(1:5))
  expect_true(res$ponderado)
  expect_equal(res$celdas[[1]]$valor, ref$valor, tolerance = 1e-10)
  expect_identical(res$celdas[[1]]$n, ref$n)
  # El promedio sin peso es otro número: la referencia discrimina.
  expect_gt(abs(ref$valor - .tpr_referencia(fuente$data, "A7_trust", as.character(1:5))$valor), 1e-4)
})

test_that("los códigos especiales de Analítica no entran; uno sin configurar que parece especial falla (acnur_acg)", {
  sid <- .tpr_abrir()
  # M4_employment: 1 a 4, 98 y 99. Sin códigos especiales configurados, 98 y 99 parecen especiales.
  e <- .tpr_error(.tpr_promedio(.t_fuente(sid), "M4_employment"))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_setequal(unlist(e$details$codigos), c("98", "99"))
  expect_identical(e$details$variable, "M4_employment")
  # El mensaje nombra la pregunta por su texto, nunca por el nombre de la columna.
  expect_false(grepl("M4_employment", conditionMessage(e), fixed = TRUE))
  # Configurados en Analítica, quedan fuera del promedio y de su base.
  cfg <- .analitica_config_get(sid)
  cfg$codebook$codigos_solo_si_presentes <- list(98L, 99L)
  .analitica_config_set(sid, cfg)
  fuente <- .t_fuente(sid)
  expect_setequal(as.character(fuente$codigos_especiales), c("98", "99"))
  res <- .tpr_promedio(fuente, "M4_employment")
  ref <- .tpr_referencia(fuente$data, "M4_employment", as.character(1:4))
  expect_equal(res$celdas[[1]]$valor, ref$valor, tolerance = 1e-12)
  expect_identical(res$celdas[[1]]$denominador, ref$n)
  expect_identical(unlist(res$codigos), as.character(1:4))
  expect_lt(res$celdas[[1]]$denominador, res$base_tabla)   # la tabla cuenta también a 98 y 99
  expect_identical(res$base, res$celdas[[1]]$denominador)
})

test_that("una escala con código no numérico lo deja fuera y lo avisa; una pregunta que no es de una opción falla", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  f <- fuente
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL
  f$data$A7_trust <- as.character(f$data$A7_trust)
  f$data$A7_trust[1:40] <- "ns"
  # Un valor que no es opción del instrumento: no se sabe si entra, y falla.
  e <- .tpr_error(.tpr_promedio(f, "A7_trust"))
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_identical(e$details$variable, "A7_trust")
  # Como opción del instrumento sin código numérico, no entra y se avisa.
  f$orders_list$A7_trust$names <- c(as.character(f$orders_list$A7_trust$names), "ns")
  f$orders_list$A7_trust$labels <- c(as.character(f$orders_list$A7_trust$labels), "No sabe")
  res <- .tpr_promedio(f, "A7_trust")
  aviso <- Filter(function(a) identical(a$codigo, "promedio_sin_no_numericos"), res$avisos)
  expect_length(aviso, 1L)
  expect_identical(unlist(aviso[[1]]$codigos), "ns")
  ref <- .tpr_referencia(f$data, "A7_trust", as.character(1:5))
  expect_equal(res$celdas[[1]]$valor, ref$valor, tolerance = 1e-12)
  expect_identical(res$celdas[[1]]$n, ref$n)
  expect_lt(res$celdas[[1]]$n, res$base_tabla)
  # Múltiple y numérica: el promedio de escala no corresponde.
  expect_identical(.tpr_error(.tpr_promedio(fuente, "D1_information"))$code, "E_TABLERO_MEDIDA")
  e <- .tpr_error(.tpr_promedio(fuente, "E1_age"))
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_match(e$message, "media")
})

test_that("base del promedio: menos de 5 nada, de 5 a 29 su n sin valor (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  # E2_sex = 3 tiene 2 casos.
  r <- .tpr_promedio(fuente, "A7_trust", corte = list(list(variable = "E2_sex", codigo = "3")))
  expect_true(is.na(r$base))
  expect_length(r$celdas, 0L)
  expect_true("base_suprimida" %in% vapply(r$avisos, `[[`, "", "codigo"))
  x <- as.character(fuente$data$A7_trust)
  f <- .tpr_con_filas(fuente, c(which(x == "2")[1:8], which(x == "3")[1:8], which(x == "4")[1:6]))
  r <- .tpr_promedio(f, "A7_trust")
  expect_identical(r$celdas[[1]]$estado, "base_insuficiente")
  expect_identical(r$celdas[[1]]$n, 22L)
  expect_true(is.na(r$celdas[[1]]$valor))
  # De 30 en adelante se publica.
  f <- .tpr_con_filas(fuente, c(which(x == "2")[1:12], which(x == "3")[1:12], which(x == "4")[1:6]))
  r <- .tpr_promedio(f, "A7_trust")
  expect_identical(r$celdas[[1]]$estado, "publicable")
  expect_equal(r$celdas[[1]]$valor, (2 * 12 + 3 * 12 + 4 * 6) / 30, tolerance = 1e-12)
})

test_that("con dos o más opciones ocultas, si una entra al promedio, el promedio no se publica (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  x <- as.character(fuente$data$A7_trust)
  # Sin filtro, una sola oculta (la tabla ya la despeja, P11): se publica.
  f <- .tpr_con_filas(fuente, c(which(x == "1")[1:3], which(x == "2")[1:20], which(x == "3")[1:20], which(x == "4")[1:10]))
  r <- .tpr_promedio(f, "A7_trust")
  expect_identical(r$celdas[[1]]$estado, "publicable")
  # Sin filtro, dos ocultas que entran al promedio: con su base y su valor se despejarían.
  f <- .tpr_con_filas(fuente, c(which(x == "1")[1:3], which(x == "2")[1:20], which(x == "3")[1:20],
                                which(x == "5")[1:2], which(x == "4")[1:10]))
  r <- .tpr_promedio(f, "A7_trust")
  expect_identical(r$celdas[[1]]$estado, "suprimida")
  expect_true(is.na(r$celdas[[1]]$n))
  expect_true(is.na(r$celdas[[1]]$valor))
  expect_true("promedio_con_opcion_oculta" %in% vapply(r$avisos, `[[`, "", "codigo"))
  # Oculto, tampoco viaja su base: daría la suma de las opciones sustantivas.
  expect_true(is.na(r$base))
  expect_identical(r$base_tabla, 55L)
  # Con filtro, un distrito con una opción de 1 a 4 casos: la complementaria oculta
  # otra más, y el promedio de ese estado no se publica.
  fil <- list(variables = list("M5_district"), cruzar_dos = FALSE)
  vistos <- 0L
  for (cod in unique(as.character(fuente$data$M5_district))) {
    corte <- list(list(variable = "M5_district", codigo = cod))
    fr <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("A7_trust")), corte,
                                     filtros = fil)
    if (is.na(fr$base)) next
    ocultas <- sum(vapply(fr$celdas, function(c) identical(c$estado, "suprimida"), logical(1)))
    p <- .tpr_promedio(fuente, "A7_trust", corte = corte, filtros = fil)
    if (ocultas >= 2L) {
      expect_identical(p$celdas[[1]]$estado, "suprimida", info = cod)
      vistos <- vistos + 1L
    } else if (identical(p$celdas[[1]]$estado, "publicable")) {
      d <- fuente$data[as.character(fuente$data$M5_district) == cod, ]
      expect_equal(p$celdas[[1]]$valor, .tpr_referencia(d, "A7_trust", as.character(1:5))$valor,
                   tolerance = 1e-12, info = cod)
    }
  }
  expect_gt(vistos, 0L)
})

test_that("el promedio por segmento es el de cada columna del cruce, con su base (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  r <- .tpr_promedio(fuente, "A1_leg", cruce = "M3_edu", minimo = list(suprimir = 1L, insuficiente = 1L))
  expect_identical(r$orden_filas, paste0("cruces_", .tablero_fuente_cruces(fuente, "M3_edu")$orden))
  segs <- vapply(r$celdas, `[[`, "", "segmento_codigo")
  expect_setequal(segs, c("1", "2", "3"))
  for (c1 in r$celdas) {
    d <- fuente$data[as.character(fuente$data$M3_edu) == c1$segmento_codigo, ]
    ref <- .tpr_referencia(d, "A1_leg", as.character(1:5))
    expect_equal(c1$valor, ref$valor, tolerance = 1e-12, info = c1$segmento_codigo)
    expect_identical(c1$n, ref$n, info = c1$segmento_codigo)
  }
})

test_that("un ítem de una fila de cifras con promedio se resuelve como la cifra suelta (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, list(medida = "conteo", items = list(
    list(id = "i_casos", medida = "conteo"),
    list(id = "i_confianza", medida = "promedio", variables = list("A7_trust")))))
  parte <- res$partes[[2]]
  expect_identical(parte$clave, "i_confianza")
  expect_identical(parte$resultado, .tpr_promedio(fuente, "A7_trust"))
  # Un promedio no tiene opciones: un código en el ítem falla.
  e <- .tpr_error(.tablero_resolver_consulta(fuente, list(medida = "conteo", items = list(
    list(id = "i1", medida = "promedio", variables = list("A7_trust"), codigo = "4")))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
})

# --- Cambios tras la revisión metodológica ---------------------------------------------------

# Escala sintética: agrega a A7_trust una opción del instrumento con su código y su rótulo.
.tpr_con_opcion <- function(fuente, codigo, rotulo, filas = 1:30) {
  f <- fuente
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL   # otra base: no comparte la caché de filas del total
  x <- as.character(f$data$A7_trust); x[filas] <- codigo; f$data$A7_trust <- x
  f$orders_list$A7_trust$names <- c(as.character(f$orders_list$A7_trust$names), codigo)
  f$orders_list$A7_trust$labels <- c(as.character(f$orders_list$A7_trust$labels), rotulo)
  f
}

test_that("la salvaguarda de no respuesta usa el detector único: No recuerda, 9 No sabe y 0 Prefiero no responder (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  # D2_activity: 1 Sí, 2 No, 3 No recuerda. Aunque Analítica tenga su lista por ordinal, sin el 3
  # configurado como especial el promedio falla.
  sv <- as.data.frame(fuente$survey)
  lista_d2 <- as.character(sv$list_name[match("D2_activity", sv$name)])
  fd <- fuente
  fd$cache <- new.env(parent = emptyenv()); fd$memoria <- NULL
  fd$ordinal_lists <- unique(c(as.character(unlist(fuente$ordinal_lists)), lista_d2))
  e <- .tpr_error(.tpr_promedio(fd, "D2_activity"))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_identical(unlist(e$details$codigos), "3")
  # Un 9 "No sabe" pegado a una escala 1 a 5 no es el sexto punto.
  e <- .tpr_error(.tpr_promedio(.tpr_con_opcion(fuente, "9", "No sabe"), "A7_trust"))
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_identical(unlist(e$details$codigos), "9")
  # Un 0 "Prefiero no responder" tampoco es el punto más bajo.
  e <- .tpr_error(.tpr_promedio(.tpr_con_opcion(fuente, "0", "Prefiero no responder"), "A7_trust"))
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_identical(unlist(e$details$codigos), "0")
  # Configurado como especial en Analítica, queda fuera del promedio.
  f9 <- .tpr_con_opcion(fuente, "9", "No sabe")
  f9$codigos_especiales <- 9L
  r <- .tpr_promedio(f9, "A7_trust")
  expect_equal(r$celdas[[1]]$valor, .tpr_referencia(f9$data, "A7_trust", as.character(1:5))$valor, tolerance = 1e-12)
  expect_identical(r$base, .tpr_referencia(f9$data, "A7_trust", as.character(1:5))$n)
})

test_that("una escala de promedios en varias preguntas dice media arriba y en cada parte (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  y <- .tablero_resolver_consulta(fuente, list(medida = "promedio", variables = list("A1_leg", "A7_trust")))
  expect_identical(y$escala, "media")
  for (p in y$partes) expect_identical(p$resultado$escala, "media")
})

# --- Decisiones del dueño -----------------------------------------------------------------------

test_that("el promedio va en las escalas de Analítica, sin confirmación en el Dashboard (acnur_acg)", {
  # Decisión de Gonzalo del 2026-12-10: las escalas se declaran solo en Analítica (`ordinal_lists`);
  # `documento$escalas` ya no decide nada.
  sid <- .tpr_abrir()
  fuente <- .tablero_fuente(sid)
  expect_true("likert" %in% fuente$ordinal_lists)
  expect_identical(.tpr_promedio(fuente, "A7_trust")$celdas[[1]]$estado, "publicable")
  # Descartarla en el documento no la saca: manda Analítica.
  descartada <- fuente
  descartada$escalas <- list(confirmadas = list(), descartadas = list("likert"))
  expect_identical(.tpr_promedio(descartada, "A7_trust")$celdas[[1]]$estado, "publicable")
  # Sin la lista entre las ordinales de Analítica, no hay promedio y el error dice cuál lista.
  sin <- fuente
  sin$cache <- new.env(parent = emptyenv()); sin$memoria <- NULL
  sin$ordinal_lists <- setdiff(as.character(unlist(fuente$ordinal_lists)), "likert")
  e <- .tpr_error(.tpr_promedio(sin, "A7_trust"))
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  expect_identical(e$details$lista, "likert")
  expect_match(e$message, "Analítica")
  for (v in c("E2_sex", "M3_edu")) expect_identical(.tpr_error(.tpr_promedio(fuente, v))$code, "E_TABLERO_MEDIDA", info = v)
})

test_that("un promedio oculto con filtro no se despeja del total menos las demás categorías (acnur_acg)", {
  sid <- .tpr_abrir()
  fuente <- .t_fuente(sid)
  fil <- list(variables = list("E2_sex", "M5_district", "M3_edu"), cruzar_dos = TRUE)
  for (v in c("A7_trust", "A1_leg")) {
    total <- .tpr_promedio(fuente, v, filtros = fil)$celdas[[1]]
    expect_identical(total$estado, "publicable")
    for (fv in c("M5_district", "M3_edu")) {
      est <- vapply(.t_categorias(fuente, fv), function(k) {
        r <- .tpr_promedio(fuente, v, corte = list(list(variable = fv, codigo = k)), filtros = fil)
        if (length(r$celdas)) r$celdas[[1]]$estado else "sin_base"
      }, "")
      if (any(est == "sin_base")) next
      expect_false(sum(est == "suprimida") == 1L, info = paste(v, fv))
    }
  }
})

test_that("el promedio por grupo publica como base la de casos con respuesta sustantiva, igual que sin grupos (acnur_acg)", {
  sid <- .tpr_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$codebook$codigos_solo_si_presentes <- list(98L, 99L)
  .analitica_config_set(sid, cfg)
  fuente <- .t_fuente(sid)
  var <- "M4_employment"; entran <- as.character(1:4)
  minimo <- list(suprimir = 1L, insuficiente = 1L)
  sin <- .tpr_promedio(fuente, var, minimo = minimo)
  con <- .tpr_promedio(fuente, var, cruce = "M3_edu", minimo = minimo)
  ref <- .tpr_referencia(fuente$data, var, entran)
  # Hay códigos especiales con casos: la base de la tabla es mayor que la sustantiva.
  expect_gt(con$base_tabla, ref$n)
  expect_identical(sin$base, ref$n)
  expect_identical(con$base, ref$n)
  # Suma de las bases de los grupos (todos los casos tienen grupo).
  expect_true(all(nzchar(as.character(fuente$data$M3_edu)) & !is.na(fuente$data$M3_edu)))
  expect_identical(sum(vapply(con$celdas, `[[`, integer(1), "denominador")), con$base)
})
