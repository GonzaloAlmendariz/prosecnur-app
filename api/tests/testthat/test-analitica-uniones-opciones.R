# Unir opciones y "Otras respuestas" en Analítica › Categorías (analitica_uniones_opciones.R).
#
# Lo que importa: una sola declaración en Analítica da las MISMAS filas en Frecuencias, Cruces, Gráficos y el
# tablero; la base final no cambia; una múltiple une por persona; los especiales y las escalas no se tocan.

.uo_inst <- function() {
  list(
    survey = data.frame(
      name = c("transporte", "medios", "acuerdo"),
      type = c("select_one", "select_multiple", "select_one"),
      list_name = c("transporte", "medios", "likert"),
      stringsAsFactors = FALSE
    ),
    orders_list = list(
      transporte = list(names = c("1", "2", "3", "4", "5", "98"),
                        labels = c("Bus", "Combi", "Taxi", "Bicicleta", "Patineta", "No sabe"), label = "Transporte"),
      medios = list(names = c("1", "2", "3"), labels = c("Radio", "TV", "Diario"), label = "Medios"),
      acuerdo = list(names = c("1", "2", "3"), labels = c("Bajo", "Medio", "Alto"), label = "Acuerdo")
    )
  )
}

.uo_data <- function() {
  # transporte: 40 bus, 30 combi, 20 taxi, 3 bicicleta, 2 patineta, 5 no sabe (n = 100).
  transporte <- rep(c("1", "2", "3", "4", "5", "98"), c(40, 30, 20, 3, 2, 5))
  attr(transporte, "labels") <- stats::setNames(c("Bus", "Combi", "Taxi", "Bicicleta", "Patineta", "No sabe"),
                                                c("1", "2", "3", "4", "5", "98"))
  # medios: una persona marca radio y TV; las demás, una sola.
  d <- data.frame(id = seq_len(100))
  d$transporte <- transporte
  d$medios.1 <- c(1, 1, 0, 0, rep(0, 96))
  d$medios.2 <- c(1, 0, 1, 0, rep(0, 96))
  d$medios.3 <- c(0, 0, 0, 1, rep(NA, 96))
  d$medios.1[5:100] <- NA
  d$medios.2[5:100] <- NA
  d$acuerdo <- rep(c("1", "2", "3"), length.out = 100)
  d
}

.uo_cfg <- function(...) list(uniones_opciones = list(...))

test_that("unir deja una opción con el código de la primera y la etiqueta de la unión, en su lugar", {
  cfg <- .uo_cfg(transporte = list(uniones = list(list(etiqueta = "Transporte público", codigos = list("2", "1")))))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, ordinal_lists = character(0))
  g <- plan$variables$transporte$grupos[[1]]
  expect_identical(g$codigo, "1")                      # la primera en el orden de la lista, no en el de la declaración
  expect_identical(g$codigos, c("1", "2"))
  expect_identical(g$n, 70)
  out <- .uniones_opciones_aplicar(.uo_data(), .uo_inst(), plan)
  expect_identical(as.vector(table(out$data$transporte)[["1"]]), 70L)
  expect_false("2" %in% out$data$transporte)
  expect_identical(out$inst$orders_list$transporte$names, c("1", "3", "4", "5", "98"))
  expect_identical(out$inst$orders_list$transporte$labels[[1]], "Transporte público")
  expect_identical(unname(attr(out$data$transporte, "labels")[["1"]]), "Transporte público")
  expect_false("2" %in% names(attr(out$data$transporte, "labels")))
})

test_that("\"Otras respuestas\" junta las opciones bajo el umbral, sin especiales, al final antes de ellos", {
  cfg <- .uo_cfg(transporte = list(otras = list(activo = TRUE, umbral = 5, unidad = "porcentaje")))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, ordinal_lists = character(0))
  g <- plan$variables$transporte$grupos[[1]]
  expect_identical(g$clase, "otras")
  expect_identical(g$etiqueta, ETIQUETA_OTRAS_RESPUESTAS)
  expect_identical(g$codigos, c("4", "5"))             # el 98 (5 %) es especial y no entra
  out <- .uniones_opciones_aplicar(.uo_data(), .uo_inst(), plan)
  expect_identical(out$inst$orders_list$transporte$names, c("1", "2", "3", "4", "98"))
  expect_identical(out$inst$orders_list$transporte$labels[[4]], ETIQUETA_OTRAS_RESPUESTAS)
  expect_identical(sum(out$data$transporte == "4"), 5L)
})

test_that("el umbral en casos cuenta casos, y una sola opción bajo el umbral conserva su nombre", {
  en_casos <- .uniones_opciones_plan(.uo_data(), .uo_inst(),
    .uo_cfg(transporte = list(otras = list(activo = TRUE, umbral = 25, unidad = "casos"))), character(0))
  expect_identical(en_casos$variables$transporte$grupos[[1]]$codigos, c("3", "4", "5"))
  una <- .uniones_opciones_plan(.uo_data(), .uo_inst(),
    .uo_cfg(transporte = list(otras = list(activo = TRUE, umbral = 3, unidad = "casos"))), character(0))
  expect_length(una$variables, 0L)
})

test_that("una opción unida no vuelve a entrar en \"Otras respuestas\"", {
  cfg <- .uo_cfg(transporte = list(
    uniones = list(list(etiqueta = "Micromovilidad", codigos = list("4", "5"))),
    otras = list(activo = TRUE, umbral = 35, unidad = "porcentaje")))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, character(0))
  grupos <- plan$variables$transporte$grupos
  expect_identical(vapply(grupos, `[[`, "", "clase"), c("union", "otras"))
  expect_identical(grupos[[2]]$codigos, c("2", "3"))   # Bicicleta y Patineta ya están en la unión
})

test_that("en una múltiple se une por persona: quien marcó las dos cuenta una vez", {
  cfg <- .uo_cfg(medios = list(uniones = list(list(etiqueta = "Radio o TV", codigos = list("1", "2")))))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, character(0))
  expect_identical(plan$variables$medios$grupos[[1]]$n, 3L)      # personas 1, 2 y 3, no 4 marcas
  out <- .uniones_opciones_aplicar(.uo_data(), .uo_inst(), plan)
  expect_false("medios.2" %in% names(out$data))
  expect_identical(out$data$medios.1[1:4], c(1, 1, 1, 0))
  expect_true(all(is.na(out$data$medios.1[5:100])))
  expect_identical(attr(out$data$medios.1, "label"), "Radio o TV")
})

test_that("en una múltiple sin la dummy del código que se queda, la unión la crea con ese código", {
  d <- .uo_data()
  d$medios.1 <- NULL          # nadie marcó Radio: la base no trae su dummy
  cfg <- .uo_cfg(medios = list(uniones = list(list(etiqueta = "Radio o TV", codigos = list("1", "2")))))
  plan <- .uniones_opciones_plan(d, .uo_inst(), cfg, character(0))
  out <- .uniones_opciones_aplicar(d, .uo_inst(), plan)
  expect_true("medios.1" %in% names(out$data))
  expect_false("medios.2" %in% names(out$data))
  expect_identical(out$data$medios.1[1:4], c(1, 0, 1, 0))
  expect_identical(attr(out$data$medios.1, "label"), "Radio o TV")
})

test_that("una base hermana se une con su propia declaración, no con la de la activa", {
  cfg_activa <- .uo_cfg(transporte = list(uniones = list(list(etiqueta = "Bus", codigos = list("1", "2")))))
  propia <- .uo_cfg(transporte = list(otras = list(activo = TRUE, umbral = 10, unidad = "porcentaje")))
  local_mocked_bindings(
    .analitica_scoped_base = function(sid) "principal",
    .analitica_cfg_para_base = function(sid, base, s = NULL) if (identical(base, "hermana")) propia else NULL
  )
  expect_identical(.uniones_cfg_base("x", "principal", cfg_activa), cfg_activa)
  expect_identical(.uniones_cfg_base("x", NULL, cfg_activa), cfg_activa)
  expect_identical(.uniones_cfg_base("x", "hermana", cfg_activa)$uniones_opciones, propia$uniones_opciones)
  expect_null(.uniones_cfg_base("x", "otra", cfg_activa)$uniones_opciones)
})

test_that("en una escala no se aplica y se avisa la causa", {
  cfg <- .uo_cfg(likert = list(otras = list(activo = TRUE, umbral = 50)))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, ordinal_lists = "likert")
  expect_length(plan$variables, 0L)
  expect_identical(plan$avisos[[1]]$codigo, "lista_ordinal")
})

test_that("un código que la pregunta no tiene se avisa; una unión que se queda con una opción no se aplica", {
  cfg <- .uo_cfg(transporte = list(uniones = list(list(etiqueta = "Otro", codigos = list("1", "77")))))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, character(0))
  expect_length(plan$variables, 0L)
  expect_setequal(vapply(plan$avisos, `[[`, "", "codigo"), c("codigo_desconocido", "union_incompleta"))
})

test_that("la configuración rechaza uniones mal formadas con E_ANALITICA_UNIONES", {
  err <- function(x) tryCatch({ .uniones_opciones_validar(x); NULL }, api_error = function(e) e$code)
  expect_null(err(NULL))
  expect_null(err(list(a = list(uniones = list(list(etiqueta = "X", codigos = list("1", "2")))))))
  expect_identical(err(list(a = list(uniones = list(list(etiqueta = "", codigos = list("1", "2")))))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(uniones = list(list(etiqueta = "X", codigos = list("1")))))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(uniones = list(
    list(etiqueta = "X", codigos = list("1", "2")), list(etiqueta = "Y", codigos = list("2", "3")))))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(otras = list(activo = TRUE, umbral = 120, unidad = "porcentaje")))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(otras = list(activo = TRUE, umbral = 5, unidad = "filas")))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(uniones = list("x")))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(uniones = "x"))), "E_ANALITICA_UNIONES")
  expect_identical(err(list(a = list(otras = "x"))), "E_ANALITICA_UNIONES")
})

# --- Una declaración, las mismas filas en todas las salidas -------------------

.uo_abrir <- function(envir = parent.frame()) {
  pulso <- system.file("audit_reference", "prosecnur_audit_reference.pulso", package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "audit_reference", "prosecnur_audit_reference.pulso")
  testthat::skip_if_not(file.exists(pulso), "sin el proyecto de auditoría")
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

test_that("Frecuencias, el tablero, Gráficos y Cruces muestran las mismas opciones unidas; la base final no cambia", {
  sid <- .uo_abrir()
  cfg <- .analitica_config_get(sid)
  base_antes <- .analitica_apply_data_review(.load_rp_data(sid)$rp_data, .load_rp_data(sid)$rp_inst, cfg)$data
  cfg$uniones_opciones <- list(
    region = list(uniones = list(list(etiqueta = "Lima y Callao", codigos = list("1", "2")))),
    servicios = list(uniones = list(list(etiqueta = "Atención e información", codigos = list("1", "2")))))
  cfg$cruces$cruces_vars <- list(list(name = "region"))
  .analitica_config_set(sid, cfg)

  prev <- analitica_frecuencias_preview(sid, variables = list("region", "servicios"), limite = 50L)
  filas <- function(v) {
    t <- Filter(function(t) identical(t$variable, v), prev$tablas)[[1]]
    vapply(t$filas, function(f) f$etiqueta, "")
  }
  expect_identical(filas("region"), c("Lima y Callao", "Provincia"))
  expect_identical(filas("servicios")[[1]], "Atención e información")
  expect_false(any(c("Atencion", "Informacion") %in% filas("servicios")))

  f <- .tablero_fuente(sid, NULL)
  r <- .tablero_resolver_consulta(f, list(medida = "frecuencia", variables = list("region")),
                                  minimo = list(suprimir = 1L, insuficiente = 1L))
  expect_identical(vapply(r$celdas, function(c) c$etiqueta, ""), c("Lima y Callao", "Provincia"))
  expect_identical(vapply(r$celdas, function(c) as.integer(c$n), 1L), c(54L, 18L))

  src <- .graficos_processing_sources(sid)
  base_g <- names(src$data_sources)[[1]]
  expect_identical(src$inst_sources[[base_g]]$orders_list$region$labels, c("Lima y Callao", "Provincia"))
  expect_false("servicios.2" %in% names(src$data_sources[[base_g]]))

  cp <- analitica_cruces_preview(sid, variables = list("sexo"))
  cols <- cp$tablas[[1]]$cruces[[1]]$columnas
  expect_identical(vapply(cols, function(c) c$etiqueta, ""), c("Lima y Callao", "Provincia"))

  # La base final y el libro de códigos se arman con la revisión de datos, que no une nada (decisión de Gonzalo, 20-12).
  base_despues <- .analitica_apply_data_review(.load_rp_data(sid)$rp_data, .load_rp_data(sid)$rp_inst,
                                               .analitica_config_get(sid))$data
  expect_identical(sort(unique(as.character(base_despues$region))), c("1", "2", "3"))
  expect_true("servicios.2" %in% names(base_despues))
  expect_identical(as.character(base_despues$region), as.character(base_antes$region))
})

test_that("la vista de Categorías dice qué queda en cada pregunta sin guardar la declaración", {
  sid <- .uo_abrir()
  v <- .uniones_opciones_vista(sid, "sexo", list(otras = list(activo = TRUE, umbral = 30, unidad = "porcentaje")))
  expect_identical(v$lista, "sexo")
  expect_false(v$ordinal)
  expect_identical(v$preguntas[[1]]$variable, "sexo")
  clases <- vapply(v$preguntas[[1]]$grupos, function(g) g$clase, "")
  expect_true("otras" %in% clases)
  otras <- v$preguntas[[1]]$grupos[[which(clases == "otras")]]
  expect_identical(unlist(otras$codigos), c("2", "3"))
  expect_null(.analitica_config_get(sid)$uniones_opciones)
  escala <- .uniones_opciones_vista(sid, "likert5", list(otras = list(activo = TRUE, umbral = 40)))
  expect_true(escala$ordinal)
  expect_length(escala$preguntas, 0L)
})

test_that("\"Otras respuestas\" no se queda con todas las opciones: no se aplica y avisa", {
  cfg <- .uo_cfg(transporte = list(otras = list(activo = TRUE, umbral = 50, unidad = "porcentaje")))
  plan <- .uniones_opciones_plan(.uo_data(), .uo_inst(), cfg, character(0))
  expect_length(plan$variables, 0L)
  expect_identical(plan$avisos[[1]]$codigo, "otras_todas")
})
