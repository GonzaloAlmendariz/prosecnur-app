# Pregunta filtro y subpregunta en el tablero (dashboard_tablero_salto.R; diseño de los gráficos de resumen,
# 2026-11-25, pregunta 5).
#
# Lo que fija este archivo:
#   1. La subpregunta se calcula solo sobre quienes dieron la respuesta que la habilita: su base y sus cifras
#      son las de `freq_table_spss` sobre esos casos (lo que hace Gráficos, `.fsub_elementos`).
#   2. Quien respondió la subpregunta sin habilitarla no entra en ella y el resultado lo dice con su número,
#      contado con la función de Gráficos (`.fsub_fuera_del_salto`).
#   3. La base escrita sale de cifras que el resultado ya publica: la base de la subpregunta y el porcentaje de
#      la respuesta que habilita en la pregunta filtro (del total o de cada grupo).
#   4. Un filtro del lector sobre la pregunta filtro no cambia la base de la subpregunta.
#   5. La consulta mal formada falla con su causa; nada se descarta.

source("setup-load-all.R")

.ts_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.ts_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.ts_consulta <- function(cruce = NULL, habilita = list("1")) {
  list(medida = "frecuencia", variables = list("E5_unhcr"), cruce = cruce,
       salto = list(subpregunta = "E6_impact", habilita = habilita))
}

.ts_parte <- function(res, clave) Find(function(p) identical(p$clave, clave), res$partes)$resultado

# Casos con peso > 0 que dieron la respuesta que habilita y respondieron la subpregunta.
.ts_base_a_mano <- function(data, filtro = "E5_unhcr", codigo = "1", sub = "E6_impact", extra = TRUE) {
  f <- as.character(data[[filtro]]); s <- trimws(as.character(data[[sub]]))
  sum(.peso_vec(data) > 0 & !is.na(f) & f == codigo & !is.na(s) & nzchar(s) & extra)
}

# Fuente con la base cambiada: sin la caché ni la memoria de la sesión, que son de la base sin cambiar.
.ts_con_data <- function(fuente, data) {
  fuente$data <- data
  fuente$cache <- new.env(parent = emptyenv())
  fuente$memoria <- NULL
  fuente
}

# --- Base de la subpregunta --------------------------------------------------------------------------------

test_that("la subpregunta se calcula solo sobre quienes la habilitan, con las cifras de freq_table_spss sobre esos casos (acnur_acg)", {
  sid <- .ts_abrir()
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .ts_consulta())
  expect_identical(vapply(res$partes, `[[`, "", "clave"), c("E5_unhcr", "E6_impact"))
  sub <- .ts_parte(res, "E6_impact")
  expect_identical(sub$base, .ts_base_a_mano(fuente$data))
  expect_true(any(vapply(sub$corte, function(p) identical(p$variable, "E5_unhcr") && identical(p$codigo, "1"), logical(1))))
  # Por otro camino: freq_table_spss sobre los casos que habilitan.
  d <- .tablero_filtrar(fuente$data, list(list(variable = "E5_unhcr", codigo = "1")))
  tab <- freq_table_spss(d, "E6_impact", survey = fuente$survey, orders_list = fuente$orders_list,
                         mostrar_todo = fuente$mostrar_todo, codigos_solo_si_presentes = fuente$codigos_especiales, casos = TRUE)
  cuerpo <- tab[seq_len(nrow(tab) - 1L), , drop = FALSE]
  publicadas <- Filter(function(c) identical(c$estado, "publicable"), sub$celdas)
  expect_gt(length(publicadas), 0L)
  for (c in publicadas) {
    i <- match(c$etiqueta, .freq_clean_other_label_es(as.character(cuerpo$Opciones)))
    expect_equal(c$valor, as.numeric(cuerpo$pct[[i]]), info = c$codigo)
  }
  # La pregunta filtro va sin el salto: su base es la de todos los que la respondieron.
  filtro <- .ts_parte(res, "E5_unhcr")
  expect_length(filtro$corte, 0L)
  v <- as.character(fuente$data$E5_unhcr)
  expect_identical(filtro$base, sum(.peso_vec(fuente$data) > 0 & !is.na(v) & nzchar(v)))
})

test_that("quien respondió la subpregunta sin habilitarla no se cuenta y el resultado lo dice (acnur_acg)", {
  sid <- .ts_abrir()
  fuente <- .tablero_fuente(sid)
  d <- fuente$data
  # Dos casos que no la habilitan, con una respuesta en la subpregunta.
  otros <- which(!is.na(d$E5_unhcr) & as.character(d$E5_unhcr) != "1")[1:2]
  d$E6_impact[otros] <- "3"
  f2 <- .ts_con_data(fuente, d)
  res <- .tablero_resolver_consulta(f2, .ts_consulta())
  expect_identical(res$salto$fuera_del_salto, .fsub_fuera_del_salto(d[.peso_vec(d) > 0, ], "E5_unhcr", "1", "E6_impact"))
  expect_gte(res$salto$fuera_del_salto, 2L)
  aviso <- Find(function(a) identical(a$codigo, "fuera_del_salto"), res$avisos)
  expect_match(aviso$mensaje, sprintf("^%d casos respondieron la subpregunta sin haberla habilitado: no se cuentan\\.$",
                                      res$salto$fuera_del_salto))
  # La base de la subpregunta no los incluye.
  expect_identical(.ts_parte(res, "E6_impact")$base, .ts_base_a_mano(d))
  # Uno solo, en singular.
  d1 <- fuente$data; d1$E6_impact[otros[[1]]] <- "3"
  base_fuera <- .fsub_fuera_del_salto(fuente$data[.peso_vec(fuente$data) > 0, ], "E5_unhcr", "1", "E6_impact")
  if (base_fuera == 0L) {
    r1 <- .tablero_resolver_consulta(.ts_con_data(fuente, d1), .ts_consulta())
    expect_match(Find(function(a) identical(a$codigo, "fuera_del_salto"), r1$avisos)$mensaje,
                 "^1 caso respondió la subpregunta sin haberla habilitado: no se cuenta\\.$")
  }
})

test_that("la base escrita usa la base de la subpregunta y el porcentaje que la pregunta filtro ya publica (acnur_acg)", {
  sid <- .ts_abrir()
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .ts_consulta())
  h <- res$salto$habilitan
  expect_length(h, 1L)
  celda_f <- Find(function(c) identical(c$codigo, "1"), .ts_parte(res, "E5_unhcr")$celdas)
  expect_equal(h[[1]]$valor, celda_f$valor)
  base <- .ts_parte(res, "E6_impact")$base
  esperado <- sprintf("Solo quienes respondieron \"%s\": %s (%s %% del total)", celda_f$etiqueta,
                      .tablero_aviso_casos(base), .pulso_fmt_half_up(100 * celda_f$valor, 1L))
  expect_identical(h[[1]]$texto, esperado)
  expect_identical(unlist(res$salto$codigos), "1")
  expect_identical(res$salto$subpregunta, "E6_impact")
})

test_that("con grupos, cada grupo de la subpregunta lleva su propia base (acnur_acg)", {
  sid <- .ts_abrir()
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .ts_consulta(cruce = "E2_sex"), minimo = list(suprimir = 1L, insuficiente = 1L))
  sub <- .ts_parte(res, "E6_impact")
  expect_identical(sub$medida, "cruce")
  s <- as.character(fuente$data$E2_sex)
  for (h in res$salto$habilitan) {
    g <- h$segmento_codigo
    base_g <- Find(function(c) identical(c$segmento_codigo, g), sub$celdas)$denominador
    a_mano <- .ts_base_a_mano(fuente$data, extra = !is.na(s) & s == g)
    if (a_mano == 0L) {
      # Un grupo sin casos que la habiliten: su base no se publica y el texto no escribe casos.
      expect_true(is.na(base_g), info = g)
      expect_false(grepl("casos", h$texto), info = g)
      next
    }
    expect_identical(base_g, a_mano, info = g)
    expect_match(h$texto, sprintf(": %s \\(.* %% del grupo\\)$", .tablero_aviso_casos(base_g)), info = g)
  }
  expect_gte(sum(vapply(res$salto$habilitan, function(h) grepl("del grupo", h$texto), logical(1))), 2L)
})

test_that("un filtro del lector sobre la pregunta filtro no cambia la base de la subpregunta (acnur_acg)", {
  sid <- .ts_abrir()
  fuente <- .tablero_fuente(sid)
  otro <- setdiff(unique(as.character(fuente$data$E5_unhcr)), c("1", NA))[[1]]
  res <- .tablero_resolver_consulta(fuente, .ts_consulta(), corte = list(list(variable = "E5_unhcr", codigo = otro)))
  expect_identical(.ts_parte(res, "E6_impact")$base, .ts_base_a_mano(fuente$data))
  expect_true(any(vapply(.ts_parte(res, "E6_impact")$avisos, function(a) identical(a$codigo, "filtro_fijo_prevalece"), logical(1))))
  expect_true(any(vapply(.ts_parte(res, "E5_unhcr")$avisos, function(a) identical(a$codigo, "sin_su_propio_filtro"), logical(1))))
  # Un filtro de otra pregunta sí se aplica a las dos partes.
  r2 <- .tablero_resolver_consulta(fuente, .ts_consulta(), corte = list(list(variable = "E2_sex", codigo = "1")))
  s <- as.character(fuente$data$E2_sex)
  expect_identical(.ts_parte(r2, "E6_impact")$base, .ts_base_a_mano(fuente$data, extra = !is.na(s) & s == "1"))
})

# --- Consulta ------------------------------------------------------------------------------------------------

test_that("la consulta con salto falla con su causa cuando no se puede calcular", {
  norm <- function(...) { q <- .ts_consulta(); cambios <- list(...); q[names(cambios)] <- cambios; .ts_error(.tablero_norm_consulta(q)) }
  q <- .tablero_norm_consulta(.ts_consulta())
  expect_identical(q$salto$subpregunta, "E6_impact")
  expect_identical(norm(salto = list(subpregunta = "E6_impact", habilita = list("1", "2")))$code, "E_TABLERO_CONSULTA")
  expect_identical(norm(salto = list(subpregunta = "E6_impact", habilita = list()))$code, "E_TABLERO_CONSULTA")
  expect_identical(norm(salto = list(subpregunta = "E5_unhcr", habilita = list("1")))$code, "E_TABLERO_CONSULTA")
  expect_identical(norm(salto = list(subpregunta = "E6_impact", habilita = list("1"), otra = 1))$code, "E_TABLERO_CONSULTA")
  expect_identical(norm(comparar_total = TRUE)$code, "E_TABLERO_CONSULTA")
  expect_identical(norm(variables = list("E5_unhcr", "A7_trust"))$code, "E_TABLERO_CONSULTA")
  expect_identical(norm(medida = "multiple")$code, "E_TABLERO_MEDIDA")
  expect_true(all(c("salto", "subpregunta", "habilita", "habilitan", "fuera_del_salto") %in% TABLERO_PAQUETE_CLAVES))
})

test_that("una respuesta que la pregunta filtro no tiene, o una subpregunta que no es de opciones, fallan con su causa (acnur_acg)", {
  sid <- .ts_abrir()
  fuente <- .tablero_fuente(sid)
  e <- .ts_error(.tablero_resolver_consulta(fuente, .ts_consulta(habilita = list("7"))))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_match(e$message, "'7'")
  numerica <- as.character(fuente$survey$name[fuente$survey$type %in% c("integer", "decimal") & fuente$survey$name %in% names(fuente$data)])[1]
  testthat::skip_if(is.na(numerica), "sin pregunta numérica")
  q <- .ts_consulta(); q$salto$subpregunta <- numerica
  e <- .ts_error(.tablero_resolver_consulta(fuente, q))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
})

test_that("el paquete cuenta la respuesta que habilita como un filtro fijo de la subpregunta", {
  b <- list(tipo = "barras", consulta = .tablero_norm_consulta(.ts_consulta()))
  uno <- list(list(variable = "E2_sex", codigo = "1"))
  dos <- list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "1"))
  expect_true(.tablero_paquete_cabe_en_r(b, list(filtro = NULL), uno))
  expect_false(.tablero_paquete_cabe_en_r(b, list(filtro = NULL), dos))
  # Sobre la misma pregunta filtro, el fijo manda y no suma otra variable.
  expect_true(.tablero_paquete_cabe_en_r(b, list(filtro = NULL), list(list(variable = "E5_unhcr", codigo = "2"),
                                                                      list(variable = "E2_sex", codigo = "1"))))
})
