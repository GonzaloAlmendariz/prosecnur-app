# ADR 0146: histórico con varios estudios en Cálculo de muestra de aulas.
#
# Motor puro: lista de estudios anteriores, referencia, modo de la tasa y la
# función única `calc_muestra_historico_efectividad_por_facultad()`. La
# persistencia, las rutas y los defectos del ADR viven en
# test-calc-muestra-historico-persistencia.R.

# --- Fixtures sintéticos -----------------------------------------------------

.hx_esc <- function(efectivas, elegibles, estado = "aplicado") {
  list(estado = estado, efectivas = efectivas, elegibles = elegibles)
}

# k aulas aplicadas de una facultad, una por cadena, con `elegibles` alumnos que
# rindieron `tasa` cada una. `desde` numera las cadenas para que dos estudios no
# compartan contenido (y no los tome por duplicados).
.hx_aulas <- function(facultad, k, elegibles, tasa, desde = 1L) {
  lapply(seq_len(k), function(i) {
    list(cadena = as.integer(desde + i - 1L), facultad = facultad,
         escalones = list(.hx_esc(elegibles * tasa, elegibles)))
  })
}

.hx_agregado <- function(id, label = id, periodo = "", filas = list(),
                         denominador = "elegibles") {
  glosario <- if (identical(denominador, "elegibles")) list("elegibles", "cadena") else list("cadena")
  list(
    schema = "calc_muestra_referencia_asistencia_v2",
    owner = "estudio_historico_externo",
    estudio = list(id = id, label = label, periodo = periodo, fuente = ""),
    # Sin `cobertura` el denominador es "desconocido" (agregado v1).
    cobertura = if (identical(denominador, "desconocido")) NULL else list(columnas_glosario = glosario),
    cadenas_reemplazo = if (length(filas)) list(filas = filas) else NA
  )
}

.hx_estudio <- function(id, filas, anio = NA_integer_, denominador = "elegibles",
                        file_id = paste0("f-", id), sheet = "Hoja1", periodo = "") {
  calc_muestra_historico_nuevo_estudio(
    referencia_asistencia = .hx_agregado(id, label = paste("Estudio", id),
                                         periodo = periodo, filas = filas,
                                         denominador = denominador),
    nombre = paste("Estudio", id),
    anio = anio,
    archivo = list(file_id = file_id, file_name = paste0(id, ".xlsx"), sheet_name = sheet),
    id = id
  )
}

.hx_estado <- function(estudios, modo = "referencia", referencia_id = NULL,
                       eleccion = list()) {
  estado <- calc_muestra_historico_estado_vacio()
  for (e in estudios) estado <- calc_muestra_historico_agregar(estado, e)
  if (!is.null(referencia_id)) {
    estado <- calc_muestra_historico_marcar_referencia(estado, referencia_id)
  }
  if (!identical(modo, "referencia") || length(eleccion)) {
    estado <- calc_muestra_historico_fijar_efectividad(estado, modo, eleccion)
  }
  estado
}

.hx_fac <- function(res, clave) {
  for (f in res$facultades) if (identical(f$clave, clave)) return(f)
  NULL
}

.hx_code <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, error = identity)
  if (is.null(e)) return(NA_character_)
  if (inherits(e, "api_error")) e$code else paste("no_api_error:", conditionMessage(e))
}

.hx_status <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, error = identity)
  if (inherits(e, "api_error")) as.integer(e$status) else NA_integer_
}

.hx_emb <- function() .CM_EFECTIVIDAD_TRAMOS_EMBEBIDOS
.hx_r <- function(el) .cm_efectividad_rendimiento(el)

.hx_advertencias <- function(res, tipo) {
  Filter(function(a) identical(a$tipo, tipo), res$advertencias)
}

# --- Migración de un estudio -------------------------------------------------

.hx_sesion_vieja <- function(filas, periodo = "2025-II") {
  ref <- .hx_agregado("hsvg2025", label = "HSVG 2025", periodo = periodo, filas = filas)
  list(
    calc_muestra_referencia_asistencia = ref,
    calc_muestra_referencia_criterios = list(schema = "criterios_sinteticos"),
    calc_muestra_estudio = list(workspace = list(source_bindings = list(list(
      role = "referencia_asistencia", file_id = "f-hist", file_name = "historico.xlsx",
      sheet_name = "Base de control"
    )))),
    project_dirty = FALSE
  )
}

.hx_filas_migracion <- function() {
  c(
    .hx_aulas("DERECHO", 15L, 30, .hx_r(30) * 1.1, 1L),
    .hx_aulas("Psicología", 11L, 30, .hx_r(30) * 1.5, 100L),
    .hx_aulas("ECONOMÍA", 20L, 40, .hx_r(40) * 0.9, 200L),
    .hx_aulas("ARTE", 13L, 20, .hx_r(20) * 2.5, 300L)
  )
}

test_that("migrar un estudio arma una lista de uno, de referencia, sin recalcular el agregado", {
  s <- .hx_sesion_vieja(.hx_filas_migracion())
  m <- calc_muestra_historico_migrar(s)
  estado <- m$calc_muestra_estudios_anteriores
  expect_identical(estado$schema, "calc_muestra_estudios_anteriores/v1")
  expect_length(estado$estudios, 1L)
  e <- estado$estudios[[1L]]
  expect_identical(e$id, "hsvg2025")
  expect_identical(e$nombre, "HSVG 2025")
  expect_identical(e$anio, 2025L)
  expect_identical(e$archivo$file_id, "f-hist")
  expect_identical(e$archivo$sheet_name, "Base de control")
  expect_identical(e$referencia_asistencia, s$calc_muestra_referencia_asistencia)
  expect_identical(e$referencia_criterios, s$calc_muestra_referencia_criterios)
  expect_identical(estado$referencia_id, "hsvg2025")
  expect_identical(estado$efectividad_modo, "referencia")
  expect_false(isTRUE(m$project_dirty))
})

test_that("la tasa migrada coincide clave por clave con el sello del motor actual (curva embebida)", {
  filas <- .hx_filas_migracion()
  estado <- calc_muestra_historico_migrar(.hx_sesion_vieja(filas))$calc_muestra_estudios_anteriores
  res <- calc_muestra_historico_efectividad_por_facultad(estado, tramos = .hx_emb())
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  claves <- vapply(res$facultades, `[[`, "", "clave")
  # Mismo conjunto de claves que facultades con aulas utilizables, incluidas
  # las que quedan en 1 (k < 12 y F fuera de rango).
  expect_setequal(claves, c("derecho", "psicologia", "economia", "arte"))
  for (cl in claves) {
    f <- .hx_fac(res, cl)
    if (!is.null(viejo[[cl]])) {
      expect_identical(f$usa$multiplicador, viejo[[cl]]$tau, info = cl)
      expect_identical(f$usa$k, viejo[[cl]]$k, info = cl)
    } else {
      expect_identical(f$usa$multiplicador, 1, info = cl)
    }
  }
  expect_identical(.hx_fac(res, "psicologia")$usa$k, 11L)
  expect_identical(.hx_fac(res, "psicologia")$usa$motivo, "k_insuficiente")
})

test_that("F mayor que 2 queda en 1 y se declara en advertencias, no se descarta en silencio", {
  estado <- calc_muestra_historico_migrar(.hx_sesion_vieja(.hx_filas_migracion()))$calc_muestra_estudios_anteriores
  res <- calc_muestra_historico_efectividad_por_facultad(estado, tramos = .hx_emb())
  arte <- .hx_fac(res, "arte")
  expect_identical(arte$usa$multiplicador, 1)
  expect_identical(arte$usa$motivo, "fuera_de_rango")
  fuera <- .hx_advertencias(res, "multiplicador_fuera_de_rango")
  expect_true(any(vapply(fuera, function(a) identical(a$clave, "arte"), logical(1))))
})

test_that("la correccion de R* se mide aparte: F se calcula contra la curva sellada", {
  # Dos facultades con aulas en los cinco tramos: la curva se puede sellar y
  # es distinta de la embebida.
  tam <- c(10, 20, 30, 40, 60)
  tasas_a <- c(0.85, 0.66, 0.60, 0.48, 0.42)
  tasas_b <- c(0.75, 0.62, 0.50, 0.46, 0.36)
  filas <- c(
    unlist(lapply(seq_along(tam), function(i) .hx_aulas("DERECHO", 12L, tam[i], tasas_a[i], i * 100L)), recursive = FALSE),
    unlist(lapply(seq_along(tam), function(i) .hx_aulas("MEDICINA", 12L, tam[i], tasas_b[i], 1000L + i * 100L)), recursive = FALSE)
  )
  estado <- calc_muestra_historico_migrar(.hx_sesion_vieja(filas))$calc_muestra_estudios_anteriores
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  expect_identical(res$curva$origen, "historico")
  sellada <- calc_muestra_aulas_sello_tramos(filas)
  expect_equal(res$curva$tramos, sellada)
  emb <- calc_muestra_historico_efectividad_por_facultad(estado, tramos = .hx_emb())
  for (cl in c("derecho", "medicina")) {
    nombre <- toupper(cl)
    sub <- Filter(function(c) identical(c$facultad, nombre), filas)
    ef <- sum(vapply(sub, function(c) c$escalones[[1]]$efectivas, 0))
    el <- vapply(sub, function(c) c$escalones[[1]]$elegibles, 0)
    esperado <- sum(.cm_efectividad_rendimiento(el, sellada) * el)
    expect_equal(.hx_fac(res, cl)$usa$multiplicador, ef / esperado, tolerance = 1e-12)
    message(sprintf("Corrección de R* en %s: F embebida %.4f, F sellada %.4f",
                    nombre, .hx_fac(emb, cl)$usa$multiplicador,
                    .hx_fac(res, cl)$usa$multiplicador))
  }
})

test_that("invariante: si cada aula rinde exactamente su tramo sellado, F = 1 en todas las facultades", {
  tam <- c(10, 20, 30, 40, 60)
  tasas <- c(0.80, 0.70, 0.60, 0.50, 0.40)
  filas <- c(
    unlist(lapply(seq_along(tam), function(i) .hx_aulas("DERECHO", 12L, tam[i], tasas[i], i * 100L)), recursive = FALSE),
    unlist(lapply(seq_along(tam), function(i) .hx_aulas("MEDICINA", 13L, tam[i], tasas[i], 1000L + i * 100L)), recursive = FALSE)
  )
  estado <- .hx_estado(list(.hx_estudio("A", filas)))
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  expect_identical(res$curva$origen, "historico")
  for (cl in c("derecho", "medicina")) {
    expect_equal(.hx_fac(res, cl)$usa$multiplicador, 1, tolerance = 1e-12, info = cl)
  }
})

# --- Promedio, por facultad y denominador -------------------------------------

.hx_tres <- function() {
  list(
    .hx_estudio("A", .hx_aulas("DERECHO", 8L, 30, 0.60, 1L), anio = 2023L),
    .hx_estudio("B", .hx_aulas("DERECHO", 8L, 30, 0.50, 100L), anio = 2024L),
    .hx_estudio("C", .hx_aulas("DERECHO", 6L, 30, 0.40, 200L), anio = 2025L)
  )
}

test_that("promedio con dos estudios es la razon de sumas y k >= 12 se mide sobre la suma", {
  estudios <- .hx_tres()[1:2]
  solo_ref <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios))
  expect_identical(.hx_fac(solo_ref, "derecho")$usa$multiplicador, 1)
  expect_identical(.hx_fac(solo_ref, "derecho")$usa$motivo, "k_insuficiente")

  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios, modo = "promedio"))
  d <- .hx_fac(res, "derecho")
  expect_identical(d$usa$k, 16L)
  expect_identical(d$usa$origen, "promedio")
  expect_setequal(unlist(d$usa$estudios), c("A", "B"))
  esperado <- (8 * 30 * 0.6 + 8 * 30 * 0.5) / (16 * 30 * .hx_r(30))
  expect_equal(d$usa$multiplicador, esperado, tolerance = 1e-12)
  expect_equal(d$usa$tasa, (8 * 30 * 0.6 + 8 * 30 * 0.5) / (16 * 30), tolerance = 1e-12)
  # Cada celda facultad por estudio publica su tasa con su k.
  celdas <- d$por_estudio
  expect_equal(vapply(celdas, function(c) c$tasa, 0), c(0.6, 0.5), tolerance = 1e-12)
  expect_identical(vapply(celdas, function(c) c$k, 0L), c(8L, 8L))
  expect_true(all(vapply(celdas, function(c) isTRUE(c$insuficiente), logical(1))))
})

test_that("promedio con tres estudios junta las aulas de los tres", {
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(.hx_tres(), modo = "promedio"))
  d <- .hx_fac(res, "derecho")
  expect_identical(d$usa$k, 22L)
  ef <- 8 * 30 * 0.6 + 8 * 30 * 0.5 + 6 * 30 * 0.4
  expect_equal(d$usa$multiplicador, ef / (22 * 30 * .hx_r(30)), tolerance = 1e-12)
  expect_equal(d$promedio$tasa, ef / (22 * 30), tolerance = 1e-12)
  expect_identical(d$promedio$k, 22L)
  # Total del estudio: todas sus aulas aplicadas, no la media de facultades.
  tot <- res$totales_por_estudio
  expect_equal(vapply(tot, function(t) t$tasa, 0), c(0.6, 0.5, 0.4), tolerance = 1e-12)
})

test_that("con un solo estudio, promedio y por_facultad sobre la referencia dan lo mismo que referencia", {
  e <- list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)))
  ref <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(e))
  pro <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(e, modo = "promedio"))
  pf <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(
    e, modo = "por_facultad", eleccion = list(list(facultad_clave = "derecho", estudio_id = "A"))
  ))
  for (r in list(pro, pf)) {
    expect_identical(.hx_fac(r, "derecho")$usa$multiplicador, .hx_fac(ref, "derecho")$usa$multiplicador)
    expect_identical(.hx_fac(r, "derecho")$usa$k, .hx_fac(ref, "derecho")$usa$k)
  }
})

test_that("por_facultad con k < 12 en el estudio elegido deja F = 1 declarado, sin buscar otro estudio", {
  estudios <- list(
    .hx_estudio("A", .hx_aulas("DERECHO", 20L, 30, 0.6, 1L)),
    .hx_estudio("B", .hx_aulas("DERECHO", 8L, 30, 0.4, 100L))
  )
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(
    estudios, modo = "por_facultad",
    eleccion = list(list(facultad_clave = "derecho", facultad = "Derecho", estudio_id = "B"))
  ))
  d <- .hx_fac(res, "derecho")
  expect_identical(d$usa$multiplicador, 1)
  expect_identical(d$usa$motivo, "k_insuficiente")
  expect_identical(unlist(d$usa$estudios), "B")
  expect_identical(d$usa$k, 8L)
})

test_that("facultad ausente: se avisa por estudio y elegirla en por_facultad da E_CALC_MUESTRA_HISTORICO_FACULTAD_AUSENTE", {
  estudios <- list(
    .hx_estudio("A", c(.hx_aulas("DERECHO", 12L, 30, 0.6, 1L),
                       .hx_aulas("ECONOMÍA", 12L, 30, 0.5, 100L),
                       .hx_aulas("ARTE", 5L, 30, 0.5, 200L))),
    .hx_estudio("B", .hx_aulas("Derecho", 12L, 30, 0.55, 300L))
  )
  estado <- .hx_estado(estudios)
  marco <- c("Derecho", "Economía", "Medicina")
  res <- calc_muestra_historico_efectividad_por_facultad(estado, marco = marco)
  # El conjunto es el del marco, con la etiqueta del marco.
  expect_setequal(vapply(res$facultades, `[[`, "", "clave"), c("derecho", "economia", "medicina"))
  expect_identical(.hx_fac(res, "economia")$facultad, "Economía")
  sin <- .hx_advertencias(res, "facultad_sin_aulas_en_estudio")
  pares <- vapply(sin, function(a) paste(a$estudio_id, a$clave), "")
  expect_true(all(c("B economia", "A medicina", "B medicina") %in% pares))
  no_emp <- .hx_advertencias(res, "facultad_no_emparejada")
  expect_true(any(vapply(no_emp, function(a) identical(a$clave, "arte") && identical(a$k, 5L), logical(1))))
  expect_identical(
    .hx_code(calc_muestra_historico_fijar_efectividad(
      estado, "por_facultad", list(list(facultad_clave = "economia", estudio_id = "B")))),
    "E_CALC_MUESTRA_HISTORICO_FACULTAD_AUSENTE"
  )
})

test_that("una tabla de equivalencias empareja renombres y fusiones con el marco", {
  estudios <- list(.hx_estudio("A", c(
    .hx_aulas("CIENCIAS CONTABLES", 7L, 30, 0.6, 1L),
    .hx_aulas("ADMINISTRACION", 7L, 30, 0.6, 100L)
  )))
  estado <- calc_muestra_historico_fijar_equivalencias(.hx_estado(estudios), list(
    list(estudio_id = "A", facultad_origen = "Ciencias Contables", facultad_marco = "Gestión"),
    list(estudio_id = "A", facultad_origen = "Administración", facultad_marco = "Gestión")
  ))
  res <- calc_muestra_historico_efectividad_por_facultad(estado, marco = c("Gestión"), tramos = .hx_emb())
  g <- .hx_fac(res, "gestion")
  expect_identical(g$usa$k, 14L)
  expect_equal(g$usa$multiplicador, 0.6 / .hx_r(30), tolerance = 1e-12)
})

test_that("promedio excluye con aviso a un estudio con otro denominador", {
  estudios <- list(
    .hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L)),
    .hx_estudio("B", .hx_aulas("DERECHO", 12L, 30, 0.3, 100L), denominador = "matriculados")
  )
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios, modo = "promedio"))
  d <- .hx_fac(res, "derecho")
  expect_identical(unlist(d$usa$estudios), "A")
  expect_identical(d$usa$k, 12L)
  avisos <- .hx_advertencias(res, "denominador_distinto")
  expect_true(any(vapply(avisos, function(a) identical(a$estudio_id, "B"), logical(1))))
})

test_that("un estudio sin cadenas utilizables se lista como sin aulas utilizables", {
  estudios <- list(
    .hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L)),
    .hx_estudio("B", list())
  )
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios))
  avisos <- .hx_advertencias(res, "estudio_sin_aulas_utilizables")
  expect_true(any(vapply(avisos, function(a) identical(a$estudio_id, "B"), logical(1))))
})

# --- Alta, baja, referencia y modo -------------------------------------------

test_that("el primer estudio queda de referencia y los siguientes no la cambian", {
  estado <- .hx_estado(.hx_tres())
  expect_identical(estado$referencia_id, "A")
  expect_length(estado$estudios, 3L)
  estado <- calc_muestra_historico_marcar_referencia(estado, "C")
  expect_identical(estado$referencia_id, "C")
  expect_identical(.hx_code(calc_muestra_historico_marcar_referencia(estado, "zzz")),
                   "E_CALC_MUESTRA_HISTORICO_NO_EXISTE")
  expect_identical(.hx_status(calc_muestra_historico_marcar_referencia(estado, "zzz")), 404L)
})

test_that("duplicado: mismo archivo y hoja, o mismo agregado con otro nombre, da 409", {
  a <- .hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L))
  estado <- .hx_estado(list(a))
  mismo_archivo <- .hx_estudio("Z", .hx_aulas("DERECHO", 12L, 30, 0.7, 500L),
                               file_id = "f-A", sheet = "Hoja1")
  expect_identical(.hx_code(calc_muestra_historico_agregar(estado, mismo_archivo)),
                   "E_CALC_MUESTRA_HISTORICO_DUPLICADO")
  expect_identical(.hx_status(calc_muestra_historico_agregar(estado, mismo_archivo)), 409L)
  # El mismo estudio con otro nombre, otro id y otro archivo inflaría k.
  copia <- .hx_estudio("A2", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L), file_id = "otro")
  copia$referencia_asistencia$estudio$label <- "Otro nombre"
  expect_identical(.hx_code(calc_muestra_historico_agregar(estado, copia)),
                   "E_CALC_MUESTRA_HISTORICO_DUPLICADO")
})

test_that("quitar la referencia con otros estudios da 409; quitar la ultima vacia la lista", {
  estado <- .hx_estado(.hx_tres()[1:2])
  expect_identical(.hx_code(calc_muestra_historico_quitar(estado, "A")),
                   "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO")
  expect_identical(.hx_status(calc_muestra_historico_quitar(estado, "A")), 409L)
  expect_identical(.hx_code(calc_muestra_historico_quitar(estado, "zzz")),
                   "E_CALC_MUESTRA_HISTORICO_NO_EXISTE")
  estado <- calc_muestra_historico_quitar(estado, "B")
  expect_length(estado$estudios, 1L)
  estado <- calc_muestra_historico_quitar(estado, "A")
  expect_length(estado$estudios, 0L)
  expect_null(estado$referencia_id)
  # Lista vacía: el cálculo vuelve a la calibración embebida, declarada.
  res <- calc_muestra_historico_efectividad_por_facultad(estado, marco = c("Derecho"))
  expect_identical(res$curva$origen, "calibracion_embebida")
  expect_identical(.hx_fac(res, "derecho")$usa$multiplicador, 1)
  expect_identical(.hx_fac(res, "derecho")$usa$motivo, "sin_estudios")
  cfg <- calc_muestra_aulas_sellar_efectividad(
    calc_muestra_aulas_normalize_config(list()),
    historico = .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  )
  expect_identical(cfg$efectividad$origen, "historico_derivado")
  vacia <- calc_muestra_aulas_sellar_efectividad(cfg, historico = estado)
  expect_null(vacia$efectividad)
})

test_that("modo invalido da E_CALC_MUESTRA_HISTORICO_MODO y un estudio inexistente en la eleccion da 404", {
  estado <- .hx_estado(.hx_tres())
  expect_identical(.hx_code(calc_muestra_historico_fijar_efectividad(estado, "media", list())),
                   "E_CALC_MUESTRA_HISTORICO_MODO")
  expect_identical(.hx_status(calc_muestra_historico_fijar_efectividad(estado, "media", list())), 400L)
  expect_identical(
    .hx_code(calc_muestra_historico_fijar_efectividad(
      estado, "por_facultad", list(list(facultad_clave = "derecho", estudio_id = "zzz")))),
    "E_CALC_MUESTRA_HISTORICO_NO_EXISTE"
  )
  # Fuera de por_facultad, la elección no se guarda.
  pro <- calc_muestra_historico_fijar_efectividad(
    estado, "promedio", list(list(facultad_clave = "derecho", estudio_id = "B")))
  expect_length(pro$eleccion_por_facultad, 0L)
})

test_that("un estudio elegido por facultad no se quita sin cambiar antes la eleccion", {
  estado <- .hx_estado(.hx_tres(), modo = "por_facultad",
                       eleccion = list(list(facultad_clave = "derecho", estudio_id = "B")))
  expect_identical(.hx_code(calc_muestra_historico_quitar(estado, "B")),
                   "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO")
})

test_that("migrar dos veces da lo mismo que una y no marca cambios", {
  s <- .hx_sesion_vieja(.hx_filas_migracion())
  una <- calc_muestra_historico_migrar(s)
  dos <- calc_muestra_historico_migrar(una)
  expect_identical(dos, una)
  expect_false(isTRUE(dos$project_dirty))
  # Una sesión sin histórico no gana la clave.
  vacia <- calc_muestra_historico_migrar(list(project_dirty = FALSE))
  expect_null(vacia$calc_muestra_estudios_anteriores)
})

# --- Sello: origen, firma e invalidación --------------------------------------

test_that("el sello se marca historico_derivado con firma y se rehace cuando la firma cambia", {
  a <- .hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L), periodo = "2024-II")
  b <- .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.4, 100L))
  e1 <- .hx_estado(list(a))
  cfg1 <- calc_muestra_aulas_sellar_efectividad(calc_muestra_aulas_normalize_config(list()), historico = e1)
  ef1 <- cfg1$efectividad
  expect_identical(ef1$origen, "historico_derivado")
  expect_true(nzchar(ef1$firma))
  expect_identical(ef1$periodo, "2024-II")
  # Idempotente: la misma firma no reescribe nada.
  expect_identical(calc_muestra_aulas_sellar_efectividad(cfg1, historico = e1), cfg1)
  # Cambiar el modo cambia la firma y el sello se rehace.
  e2 <- .hx_estado(list(a, b), modo = "promedio")
  cfg2 <- calc_muestra_aulas_sellar_efectividad(cfg1, historico = e2)
  expect_false(identical(cfg2$efectividad$firma, ef1$firma))
  expect_equal(cfg2$efectividad$por_facultad[[1]]$tau, (0.6 + 0.4) / 2 / .hx_r(30), tolerance = 1e-9)
  expect_identical(cfg2$efectividad$por_facultad[[1]]$k, 28L)
  # Lo declarado a mano no se toca.
  declarada <- cfg1
  declarada$efectividad$origen <- "declarado"
  expect_identical(calc_muestra_aulas_sellar_efectividad(declarada, historico = e2), declarada)
})

test_that("cambiar nombre, año o periodo no cambia la firma: no pide reconstruir el marco", {
  a <- .hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L), periodo = "")
  e1 <- .hx_estado(list(a))
  e2 <- e1
  e2$estudios[[1]]$anio <- 2024L
  e2$estudios[[1]]$nombre <- "Otro nombre"
  e2$estudios[[1]]$referencia_asistencia$estudio$periodo <- "2024-II"
  f1 <- calc_muestra_historico_efectividad_por_facultad(e1)$firma
  f2 <- calc_muestra_historico_efectividad_por_facultad(e2)$firma
  expect_identical(f1, f2)
})

test_that("un sello sin origen que coincide con la derivacion de la referencia se clasifica derivado; si no, declarado", {
  filas <- .hx_aulas("DERECHO", 14L, 30, .hx_r(30) * 1.1, 1L)
  estado <- .hx_estado(list(.hx_estudio("A", filas)))
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  ef_viejo <- list(fuente = "historico", periodo = "", tau_base = 1,
                   por_facultad = unname(lapply(viejo, function(e) list(
                     facultad = e$facultad, tau = e$tau, k = e$k,
                     suficiencia = e$suficiencia, aplicar = TRUE))))
  expect_identical(.cm_historico_clasificar_sello(ef_viejo, estado), "historico_derivado")
  otro <- ef_viejo
  otro$por_facultad[[1]]$tau <- 0.5
  expect_identical(.cm_historico_clasificar_sello(otro, estado), "declarado")
  # Migrar la sesión marca el origen sin tocar lo demás.
  s <- list(calc_muestra_estudios_anteriores = estado,
            calc_muestra_aulas_config = list(efectividad = otro), project_dirty = FALSE)
  m <- calc_muestra_historico_migrar(s)
  expect_identical(m$calc_muestra_aulas_config$efectividad$origen, "declarado")
  expect_identical(m$calc_muestra_aulas_config$efectividad$por_facultad, otro$por_facultad)
})

test_that("el sello guarda la etiqueta del marco y su clave", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("Psicologia", 14L, 30, .hx_r(30) * 1.2, 1L))))
  cfg <- calc_muestra_aulas_sellar_efectividad(
    calc_muestra_aulas_normalize_config(list()), historico = estado, marco = c("PSICOLOGÍA")
  )
  pf <- cfg$efectividad$por_facultad[[1]]
  expect_identical(pf$facultad, "PSICOLOGÍA")
  expect_identical(pf$clave, "psicologia")
  # Y sobrevive al normalizador de la config, que construye campo a campo.
  norm <- calc_muestra_aulas_normalize_config(cfg)
  expect_identical(norm$efectividad$origen, "historico_derivado")
  expect_identical(norm$efectividad$firma, cfg$efectividad$firma)
  expect_identical(norm$efectividad$por_facultad[[1]]$clave, "psicologia")
})

test_that("el motor empareja el sello con el marco por clave, no por la etiqueta exacta", {
  frame <- data.frame(
    faculty = c("Psicología ", "PSICOLOGÍA", "DERECHO"),
    eligible_n = c(30, 30, 30),
    teacher_type = "",
    stringsAsFactors = FALSE
  )
  cal <- list(fuente = "historico", periodo = "", tau_base = 1,
              por_facultad = list(list(facultad = "PSICOLOGIA", tau = 1.2, k = 14L, aplicar = TRUE)))
  out <- .cm_aulas_efectividad_anotar(frame, cal)
  expect_equal(out$factor_facultad, c(1.2, 1.2, 1))
  # Y la tasa por facultad agrupa por la misma clave.
  tasas <- calc_muestra_aulas_tasas_facultad(out)
  expect_length(tasas, 2L)
})

test_that("defecto 1: el periodo del sello sale de estudio$periodo de la referencia", {
  ref <- .hx_agregado("A", periodo = "2025-II", filas = .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))
  cfg <- calc_muestra_aulas_sellar_efectividad(calc_muestra_aulas_normalize_config(list()), ref)
  expect_identical(cfg$efectividad$periodo, "2025-II")
})

# --- Ronda 2 de la revisión metodológica ---------------------------------------

.hx_frame <- function(cfg, facultades = "DERECHO") {
  list(config = calc_muestra_aulas_normalize_config(cfg),
       aula_frame = data.frame(faculty = facultades, eligible_n = 30, stringsAsFactors = FALSE))
}

test_that("R2-1: la tasa unica declarada (tau_global) es declarada: no se pisa ni pide reconstruir", {
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = list(fuente = "tau_global", tau = 0.5)))
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  expect_identical(.cm_historico_clasificar_sello(cfg$efectividad, estado), "declarado")
  expect_identical(calc_muestra_aulas_sellar_efectividad(cfg, historico = estado), cfg)
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  sello <- .cm_historico_estado_sello(.hx_frame(cfg), estado, res)
  expect_identical(sello$estado, "declarado")
  expect_false(sello$reconstruir_marco)
})

test_that("R2-2: la curva declarada sobrevive a sellar dos veces y a aplicar, y el marco queda vigente", {
  propia <- list(list(hasta = 30, tasa = 0.9), list(hasta = NA_real_, tasa = 0.4))
  cfg0 <- calc_muestra_aulas_normalize_config(list(efectividad = list(
    fuente = "historico", rendimiento_tramos = propia)))
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  cfg1 <- calc_muestra_aulas_sellar_efectividad(cfg0, historico = estado)
  expect_equal(vapply(cfg1$efectividad$rendimiento_tramos, `[[`, 0, "tasa"), c(0.9, 0.4))
  expect_equal(cfg1$efectividad$por_facultad[[1]]$tau, (0.6 * 30) / (0.9 * 30), tolerance = 1e-12)
  cfg2 <- calc_muestra_aulas_sellar_efectividad(calc_muestra_aulas_normalize_config(cfg1), historico = estado)
  expect_equal(vapply(cfg2$efectividad$rendimiento_tramos, `[[`, 0, "tasa"), c(0.9, 0.4))
  expect_identical(cfg2$efectividad$firma, cfg1$efectividad$firma)
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "calc_muestra_aulas_config", calc_muestra_aulas_normalize_config(cfg1))
  session_set(sid, "calc_muestra_aulas_frame", .hx_frame(cfg1))
  calc_muestra_historico_aplicar(sid, estado)
  s <- session_get(sid)
  expect_equal(vapply(s$calc_muestra_aulas_config$efectividad$rendimiento_tramos, `[[`, 0, "tasa"), c(0.9, 0.4))
  pub <- calc_muestra_historico_publicar(s)
  expect_identical(pub$sello$estado, "vigente")
  expect_identical(pub$efectividad_por_facultad$curva$origen, "declarada")
})

test_that("R2-3: las aulas de un origen dividido no entran en ninguna facultad, aunque su clave exista en el marco", {
  estado <- .hx_estado(list(.hx_estudio("A", c(.hx_aulas("LETRAS", 14L, 30, 0.6, 1L),
                                               .hx_aulas("DERECHO", 12L, 30, 0.6, 100L)))))
  estado <- calc_muestra_historico_fijar_equivalencias(estado, list(
    list(estudio_id = "A", facultad_origen = "Letras", facultad_marco = "Letras"),
    list(estudio_id = "A", facultad_origen = "Letras", facultad_marco = "Humanidades")
  ))
  res <- calc_muestra_historico_efectividad_por_facultad(estado, marco = c("Letras", "Humanidades", "Derecho"))
  expect_identical(.hx_fac(res, "letras")$usa$k, 0L)
  expect_identical(.hx_fac(res, "humanidades")$usa$k, 0L)
  div <- .hx_advertencias(res, "equivalencia_division")
  expect_true(any(vapply(div, function(a) identical(a$clave, "letras") && identical(a$k, 14L), logical(1))))
  expect_identical(res$totales_por_estudio[[1]]$k, 26L)
})

.hx_sesion_sello_viejo <- function() {
  filas <- .hx_aulas("DERECHO", 14L, 30, .hx_r(30) * 1.1, 1L)
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  ef <- list(fuente = "historico", periodo = "", tau_base = 1,
             por_facultad = unname(lapply(viejo, function(e) list(
               facultad = e$facultad, tau = e$tau, k = e$k, suficiencia = e$suficiencia, aplicar = TRUE))),
             rendimiento_tramos = .hx_emb(), rendimiento_fuente = "calibracion_embebida")
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = ef))
  s <- .hx_sesion_vieja(filas)
  s$calc_muestra_aulas_config <- cfg
  s$calc_muestra_aulas_frame <- .hx_frame(cfg)
  s
}

test_that("R2-4: un proyecto anterior al ADR con F igual no pide reconstruir el marco", {
  m <- calc_muestra_historico_migrar(.hx_sesion_sello_viejo())
  pub <- calc_muestra_historico_publicar(m)
  expect_false(pub$sello$reconstruir_marco)
  expect_identical(pub$sello$estado, "vigente")
  # La migración le escribe origen y firma al sello de la config.
  expect_identical(m$calc_muestra_aulas_config$efectividad$origen, "historico_derivado")
  expect_identical(m$calc_muestra_aulas_config$efectividad$firma, pub$sello$firma_vigente)
})

test_that("R2-4: aplicar no vacia el sello por un cambio que no entra en el calculo", {
  s <- .hx_sesion_sello_viejo()
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "calc_muestra_referencia_asistencia", s$calc_muestra_referencia_asistencia)
  session_set(sid, "calc_muestra_estudio", s$calc_muestra_estudio)
  session_set(sid, "calc_muestra_aulas_config", s$calc_muestra_aulas_config)
  estado <- calc_muestra_historico_estado(session_get(sid))
  estado <- calc_muestra_historico_agregar(estado, .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.3, 500L)))
  calc_muestra_historico_aplicar(sid, estado)
  pf <- session_get(sid)$calc_muestra_aulas_config$efectividad$por_facultad
  expect_length(pf, 1L)
})

test_that("R2-6: un denominador desconocido no se junta con otro desconocido en promedio", {
  estudios <- list(
    .hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L), denominador = "desconocido"),
    .hx_estudio("B", .hx_aulas("DERECHO", 12L, 30, 0.3, 100L), denominador = "desconocido")
  )
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios, modo = "promedio"))
  expect_identical(unlist(.hx_fac(res, "derecho")$usa$estudios), "A")
  expect_true(length(.hx_advertencias(res, "denominador_desconocido")) >= 1L)
})

test_that("R2-7: signos_opuestos solo compara estudios con el mismo denominador y cada celda dice su denominador", {
  a <- .hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.70, 1L))
  b <- .hx_estudio("B", .hx_aulas("DERECHO", 12L, 30, 0.40, 100L), denominador = "matriculados")
  c <- .hx_estudio("C", .hx_aulas("DERECHO", 12L, 30, 0.45, 200L))
  res2 <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b)))
  d2 <- .hx_fac(res2, "derecho")
  expect_false(d2$signos_opuestos)
  expect_identical(vapply(d2$por_estudio, `[[`, "", "denominador"), c("elegibles", "matriculados"))
  res3 <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b, c)))
  expect_true(.hx_fac(res3, "derecho")$signos_opuestos)
})

test_that("R2-8: el mismo campo con otros filtros, diseño o cuotas es duplicado", {
  filas <- .hx_aulas("DERECHO", 12L, 30, 0.6, 1L)
  estado <- .hx_estado(list(.hx_estudio("A", filas)))
  copia <- .hx_estudio("A2", filas, file_id = "otro")
  copia$referencia_asistencia$filtros_corte <- list(list(id = "consent"))
  copia$referencia_asistencia$diseno <- list(muestra = 100)
  copia$agregado_hash <- ""
  copia$cadenas_hash <- ""
  expect_identical(.hx_code(calc_muestra_historico_agregar(estado, copia)),
                   "E_CALC_MUESTRA_HISTORICO_DUPLICADO")
})

test_that("R2-9: la firma no cambia por equivalencias de un estudio que no entra", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                            .hx_estudio("B", .hx_aulas("ECONOMIA", 14L, 30, 0.6, 100L))))
  f1 <- calc_muestra_historico_efectividad_por_facultad(estado)$firma
  con_eq <- calc_muestra_historico_fijar_equivalencias(estado, list(
    list(estudio_id = "B", facultad_origen = "Economia", facultad_marco = "Ciencias Economicas")))
  expect_identical(calc_muestra_historico_efectividad_por_facultad(con_eq)$firma, f1)
})

test_that("R2-10: elegir en por_facultad un estudio con otro denominador da 400", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                            .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.3, 100L), denominador = "matriculados")))
  intento <- function() calc_muestra_historico_fijar_efectividad(
    estado, "por_facultad", list(list(facultad_clave = "derecho", estudio_id = "B")))
  expect_identical(.hx_code(intento()), "E_CALC_MUESTRA_HISTORICO_DENOMINADOR")
  expect_identical(.hx_status(intento()), 400L)
})

test_that("R2-11: los mensajes nombran las opciones como las ve el usuario", {
  e <- tryCatch(calc_muestra_historico_fijar_efectividad(.hx_estado(.hx_tres()), "media"), error = identity)
  expect_match(conditionMessage(e),
               "del estudio de referencia, del promedio de los estudios o de un estudio por facultad", fixed = TRUE)
  estado <- calc_muestra_historico_migrar(.hx_sesion_vieja(.hx_filas_migracion()))$calc_muestra_estudios_anteriores
  res <- calc_muestra_historico_efectividad_por_facultad(estado, tramos = .hx_emb())
  fuera <- .hx_advertencias(res, "multiplicador_fuera_de_rango")[[1]]
  expect_match(fuera$mensaje, "queda fuera del rango de 0 a 2", fixed = TRUE)
})

test_that("un aula con elegibles = 0 no cuenta en k ni en el total", {
  filas <- c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
             list(list(cadena = 99L, facultad = "DERECHO", escalones = list(.hx_esc(0, 0)))))
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(.hx_estudio("A", filas))))
  expect_identical(.hx_fac(res, "derecho")$usa$k, 14L)
  expect_identical(res$totales_por_estudio[[1]]$k, 14L)
})

test_that("un estudio con todos sus escalones caidos no tiene aulas utilizables", {
  caidas <- lapply(1:5, function(i) list(cadena = i + 500L, facultad = "DERECHO",
                                        escalones = list(.hx_esc(NA, NA, estado = "cayo"))))
  estudios <- list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)), .hx_estudio("B", caidas))
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios))
  avisos <- .hx_advertencias(res, "estudio_sin_aulas_utilizables")
  expect_true(any(vapply(avisos, function(a) identical(a$estudio_id, "B"), logical(1))))
  expect_identical(res$totales_por_estudio[[2]]$k, 0L)
})

test_that("por_facultad: una facultad sin eleccion usa la referencia y lo declara", {
  estudios <- list(
    .hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L), .hx_aulas("ECONOMIA", 14L, 30, 0.5, 100L))),
    .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.4, 200L))
  )
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(
    estudios, modo = "por_facultad", eleccion = list(list(facultad_clave = "derecho", estudio_id = "B"))))
  eco <- .hx_fac(res, "economia")
  expect_identical(eco$usa$eleccion, "por_defecto")
  expect_identical(unlist(eco$usa$estudios), "A")
  expect_identical(.hx_fac(res, "derecho")$usa$eleccion, "elegida")
})

test_that("las aulas sin facultad entran al total del estudio y no a ninguna facultad", {
  filas <- c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L), .hx_aulas("", 3L, 30, 0.2, 100L))
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(.hx_estudio("A", filas))))
  expect_identical(.hx_fac(res, "derecho")$usa$k, 14L)
  expect_identical(res$totales_por_estudio[[1]]$k, 17L)
  expect_equal(res$totales_por_estudio[[1]]$tasa, (14 * 18 + 3 * 6) / (17 * 30), tolerance = 1e-12)
  sin <- .hx_advertencias(res, "aulas_sin_facultad")
  expect_identical(sin[[1]]$k, 3L)
})

test_that("B: el 400 por denominador dice la causa en llano", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                            .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.3, 100L), denominador = "matriculados")))
  e <- tryCatch(calc_muestra_historico_fijar_efectividad(
    estado, "por_facultad", list(list(facultad_clave = "derecho", estudio_id = "B"))), error = identity)
  expect_match(conditionMessage(e), "matriculados", fixed = TRUE)
  expect_match(conditionMessage(e), "elegibles", fixed = TRUE)
})

# El único canal del sello hacia `aulas_base` es la tasa de cada estrato
# (`calc_muestra_aulas_resolver_tau_estratos`, que lee
# `frame$tasas_efectividad_facultad`): si esa tasa es idéntica, el
# dimensionamiento de cada estrato también lo es.
.hx_tau_estratos <- function(ef) {
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = ef))
  af <- data.frame(faculty = rep(c("DERECHO", "MEDICINA"), each = 4),
                   eligible_n = c(10, 20, 30, 60, 12, 22, 40, 70), teacher_type = "",
                   stringsAsFactors = FALSE)
  out <- .cm_aulas_efectividad_anotar(af, .cm_efectividad_calibracion(cfg))
  frame <- list(config = cfg, frame_hash = "h", tasas_efectividad_facultad = calc_muestra_aulas_tasas_facultad(out))
  estudio <- list(componentes = list(list(marco = list(estratos = list(
    list(label = "DERECHO", tau = 0), list(label = "MEDICINA", tau = 0))))))
  res <- calc_muestra_aulas_resolver_tau_estratos(estudio, frame)
  vapply(res$componentes[[1]]$marco$estratos, function(e) e$tau, 0)
}

test_that("F: con la curva sellada igual a la embebida, la tasa de cada estrato (y su aulas_base) no cambia", {
  pf <- list(list(facultad = "DERECHO", tau = 1.1, k = 14L, aplicar = TRUE))
  sin_curva <- .hx_tau_estratos(list(fuente = "historico", tau_base = 1, por_facultad = pf))
  sellada_igual <- .hx_tau_estratos(list(fuente = "historico", tau_base = 1, por_facultad = pf,
                                         rendimiento_tramos = .hx_emb()))
  expect_identical(sellada_igual, sin_curva)
  # El test discrimina: una curva sellada distinta sí mueve la tasa del estrato.
  otra <- .hx_emb()
  otra[[1]]$tasa <- 0.7
  expect_false(identical(.hx_tau_estratos(list(fuente = "historico", tau_base = 1, por_facultad = pf,
                                               rendimiento_tramos = otra)), sin_curva))
})

# --- Ronda 3 de la revisión metodológica ---------------------------------------

test_that("R3-A: con tasa unica declarada, el sello dice tasa_unica y ninguna facultad aplica el historico", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = list(fuente = "tau_global", tau = 0.5)))
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  calc_muestra_historico_aplicar(sid, estado)
  session_set(sid, "calc_muestra_aulas_config", cfg)
  session_set(sid, "calc_muestra_aulas_frame", .hx_frame(cfg))
  pub <- calc_muestra_historico_publicar(session_get(sid))
  expect_identical(pub$sello$estado, "declarado")
  expect_identical(pub$sello$declaracion, "tasa_unica")
  expect_equal(pub$sello$tasa_unica, 0.5)
  d <- .hx_fac(pub$efectividad_por_facultad, "derecho")
  expect_false(d$usa$aplicado)
  expect_true(isTRUE(d$usa$declarado))
  expect_identical(d$usa$motivo, "declarado")
  # Lo que daría el histórico sigue publicado al lado.
  expect_equal(d$usa$multiplicador, 0.6 / .hx_r(30), tolerance = 1e-12)
})

test_that("R3-A: un ajuste por facultad sin origen de otra referencia se publica como sello_anterior", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  ef <- list(fuente = "historico", tau_base = 1,
             por_facultad = list(list(facultad = "DERECHO", tau = 0.5, k = 99L, aplicar = TRUE)))
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  sello <- .cm_historico_estado_sello(.hx_frame(list(efectividad = ef)), estado, res)
  expect_identical(sello$declaracion, "sello_anterior")
  ef$origen <- "declarado"
  sello2 <- .cm_historico_estado_sello(.hx_frame(list(efectividad = ef)), estado, res)
  expect_identical(sello2$declaracion, "por_facultad")
  vig <- .cm_historico_estado_sello(.hx_frame(list()), estado, res)
  expect_null(vig$declaracion)
})

test_that("R3-B: reordenar o cambiar mayusculas en equivalencias y eleccion no cambia la firma ni vacia el sello", {
  estudios <- list(.hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
                                      .hx_aulas("ECONOMIA", 14L, 30, 0.5, 100L))))
  base <- .hx_estado(estudios)
  e1 <- calc_muestra_historico_fijar_equivalencias_estudio(base, "A", list(
    list(facultad_origen = "Derecho", facultad_marco = "Ciencias Juridicas"),
    list(facultad_origen = "Economia", facultad_marco = "Ciencias Economicas")))
  e1 <- calc_muestra_historico_fijar_efectividad(e1, "por_facultad", list(
    list(facultad_clave = "ciencias_juridicas", facultad = "Ciencias Jurídicas", estudio_id = "A"),
    list(facultad_clave = "ciencias_economicas", facultad = "Ciencias Económicas", estudio_id = "A")))
  e2 <- calc_muestra_historico_fijar_equivalencias_estudio(e1, "A", list(
    list(facultad_origen = "ECONOMIA", facultad_marco = "CIENCIAS ECONOMICAS"),
    list(facultad_origen = "derecho", facultad_marco = "ciencias juridicas")))
  e2 <- calc_muestra_historico_fijar_efectividad(e2, "por_facultad", list(
    list(facultad_clave = "CIENCIAS ECONOMICAS", facultad = "CC. EE.", estudio_id = "A"),
    list(facultad_clave = "Ciencias Juridicas", facultad = "", estudio_id = "A")))
  f1 <- calc_muestra_historico_efectividad_por_facultad(e1)$firma
  expect_identical(calc_muestra_historico_efectividad_por_facultad(e2)$firma, f1)
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  calc_muestra_historico_aplicar(sid, e1)
  cfg <- calc_muestra_aulas_sellar_efectividad(calc_muestra_aulas_normalize_config(list()), historico = e1)
  session_set(sid, "calc_muestra_aulas_config", cfg)
  calc_muestra_historico_aplicar(sid, e2)
  expect_identical(session_get(sid)$calc_muestra_aulas_config$efectividad$firma, f1)
})

test_that("R3-C (ronda 4): la curva de un sello anterior que no es de la referencia vigente se rehace", {
  filas <- .hx_aulas("DERECHO", 14L, 30, .hx_r(30) * 1.1, 1L)
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  propia <- list(list(hasta = 30, tasa = 0.9), list(hasta = NA_real_, tasa = 0.4))
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = list(
    fuente = "historico", tau_base = 1, rendimiento_tramos = propia,
    por_facultad = unname(lapply(viejo, function(e) list(facultad = e$facultad, tau = e$tau, k = e$k, aplicar = TRUE))))))
  s <- .hx_sesion_vieja(filas)
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "calc_muestra_referencia_asistencia", s$calc_muestra_referencia_asistencia)
  session_set(sid, "calc_muestra_estudio", s$calc_muestra_estudio)
  session_set(sid, "calc_muestra_aulas_config", cfg)
  estado <- calc_muestra_historico_agregar(calc_muestra_historico_estado(session_get(sid)),
                                           .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.3, 500L)))
  calc_muestra_historico_aplicar(sid, estado)
  # No coincide con la derivación vigente: aplicar limpia el sello de la sesión
  # y la próxima construcción lo rehace con la curva vigente.
  ef <- session_get(sid)$calc_muestra_aulas_config$efectividad
  expect_length(ef$por_facultad %||% list(), 0L)
  expect_null(ef$rendimiento_tramos)
  sellado <- calc_muestra_aulas_sellar_efectividad(calc_muestra_aulas_normalize_config(cfg), historico = estado)
  expect_null(sellado$efectividad$rendimiento_tramos)
  expect_identical(sellado$efectividad$origen, "historico_derivado")
})

test_that("R3-D: una equivalencia que deja sin aulas una facultad elegida da 409", {
  estudios <- list(.hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
                                      .hx_aulas("ECONOMIA", 14L, 30, 0.5, 100L))))
  estado <- .hx_estado(estudios, modo = "por_facultad",
                       eleccion = list(list(facultad_clave = "economia", estudio_id = "A")))
  intento <- function() calc_muestra_historico_fijar_equivalencias_estudio(estado, "A", list(
    list(facultad_origen = "Economia", facultad_marco = "Gestion")))
  expect_identical(.hx_code(intento()), "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO")
  e <- tryCatch(intento(), error = identity)
  expect_equal(as.integer(e$status), 409L)
  expect_identical(e$details$motivo, "elegido_por_facultad")
  expect_identical(unlist(e$details$facultades), "economia")
})

test_that("R3-E: un sello anterior al ADR con curva historica sin marca queda desfasado y reconstruir cambia F", {
  tam <- c(10, 20, 30, 40, 60)
  tasas <- c(0.85, 0.66, 0.60, 0.48, 0.42)
  filas <- unlist(lapply(seq_along(tam), function(i) .hx_aulas("DERECHO", 12L, tam[i], tasas[i], i * 100L)),
                  recursive = FALSE)
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = list(
    fuente = "historico", tau_base = 1, rendimiento_tramos = calc_muestra_aulas_sello_tramos(filas),
    por_facultad = unname(lapply(viejo, function(e) list(facultad = e$facultad, tau = e$tau, k = e$k, aplicar = TRUE))))))
  estado <- calc_muestra_historico_migrar(.hx_sesion_vieja(filas))$calc_muestra_estudios_anteriores
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  sello <- .cm_historico_estado_sello(.hx_frame(cfg), estado, res)
  expect_identical(sello$estado, "desfasado")
  expect_true(sello$reconstruir_marco)
  nuevo <- calc_muestra_aulas_sellar_efectividad(cfg, historico = estado)
  expect_false(isTRUE(all.equal(nuevo$efectividad$por_facultad[[1]]$tau, cfg$efectividad$por_facultad[[1]]$tau)))
  expect_equal(nuevo$efectividad$por_facultad[[1]]$tau, .hx_fac(res, "derecho")$usa$multiplicador)
})

test_that("R3-E: el aviso de un estudio sin denominador declarado lo dice", {
  estudios <- list(.hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L)),
                   .hx_estudio("B", .hx_aulas("DERECHO", 12L, 30, 0.3, 100L), denominador = "desconocido"))
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios, modo = "promedio"))
  aviso <- Filter(function(a) identical(a$estudio_id, "B"), res$advertencias)[[1]]
  expect_match(aviso$mensaje, "no declara su denominador", fixed = TRUE)
})

test_that("R3-5: en por_facultad la curva es la de la referencia y elegir para X no mueve a Y", {
  tam <- c(10, 20, 30, 40, 60)
  cinco <- function(fac, tasas, desde) unlist(lapply(seq_along(tam), function(i)
    .hx_aulas(fac, 12L, tam[i], tasas[i], desde + i * 100L)), recursive = FALSE)
  a <- .hx_estudio("A", c(cinco("DERECHO", c(0.85, 0.66, 0.60, 0.48, 0.42), 0L),
                          cinco("MEDICINA", c(0.75, 0.62, 0.50, 0.46, 0.36), 1000L)))
  b <- .hx_estudio("B", c(cinco("DERECHO", c(0.70, 0.50, 0.40, 0.30, 0.20), 5000L),
                          cinco("MEDICINA", c(0.90, 0.80, 0.70, 0.60, 0.50), 6000L)))
  ref_sola <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b)))
  x_en_a <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b), modo = "por_facultad",
    eleccion = list(list(facultad_clave = "derecho", estudio_id = "A"))))
  x_en_b <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b), modo = "por_facultad",
    eleccion = list(list(facultad_clave = "derecho", estudio_id = "B"))))
  expect_equal(x_en_b$curva$tramos, ref_sola$curva$tramos)
  expect_equal(x_en_a$curva$tramos, x_en_b$curva$tramos)
  expect_identical(.hx_fac(x_en_b, "medicina")$usa$multiplicador, .hx_fac(x_en_a, "medicina")$usa$multiplicador)
})

test_that("R3-I: una equivalencia cuyo destino no esta en el marco vigente se avisa con su k", {
  estado <- .hx_estado(list(.hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
                                               .hx_aulas("MEDICINA", 14L, 30, 0.5, 100L)))))
  e2 <- calc_muestra_historico_fijar_equivalencias_estudio(estado, "A",
          list(list(facultad_origen = "DERECHO", facultad_marco = "Ciencias Juridicas")), marco = NULL)
  res <- calc_muestra_historico_efectividad_por_facultad(e2, marco = c("Derecho", "Medicina"))
  sin <- .hx_advertencias(res, "equivalencia_sin_destino")
  expect_length(sin, 1L)
  expect_identical(sin[[1]]$estudio_id, "A")
  expect_identical(sin[[1]]$facultad_origen, "DERECHO")
  expect_identical(sin[[1]]$facultad_marco, "Ciencias Juridicas")
  expect_identical(sin[[1]]$k, 14L)
  # Con el destino presente en el marco no hay aviso.
  ok <- calc_muestra_historico_efectividad_por_facultad(e2, marco = c("Ciencias Jurídicas", "Medicina"))
  expect_length(.hx_advertencias(ok, "equivalencia_sin_destino"), 0L)
})

test_that("R3-J: en por_facultad una facultad elegida sin aulas se declara en advertencias", {
  estudios <- list(
    .hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L), .hx_aulas("ECONOMIA", 14L, 30, 0.5, 100L))),
    .hx_estudio("B", c(.hx_aulas("DERECHO", 14L, 30, 0.4, 200L),
                       list(list(cadena = 900L, facultad = "ECONOMIA",
                                 escalones = list(.hx_esc(NA, NA, estado = "cayo"))))))
  )
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(
    estudios, modo = "por_facultad", eleccion = list(list(facultad_clave = "economia", estudio_id = "B"))))
  eco <- .hx_fac(res, "economia")
  expect_identical(eco$usa$motivo, "sin_aulas")
  avisos <- .hx_advertencias(res, "sin_aulas")
  expect_true(any(vapply(avisos, function(a) identical(a$clave, "economia"), logical(1))))
})

# --- Ronda 4 -------------------------------------------------------------------

test_that("R4-2: la curva de un sello anterior que no coincide se marca derivada_anterior y se rehace", {
  filas <- .hx_aulas("DERECHO", 14L, 30, .hx_r(30) * 1.1, 1L)
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  otra <- list(list(hasta = 30, tasa = 0.9), list(hasta = NA_real_, tasa = 0.4))
  ef <- list(fuente = "historico", tau_base = 1, rendimiento_tramos = otra,
             por_facultad = unname(lapply(viejo, function(e) list(facultad = e$facultad, tau = e$tau, k = e$k, aplicar = TRUE))))
  estado <- calc_muestra_historico_migrar(.hx_sesion_vieja(filas))$calc_muestra_estudios_anteriores
  marcado <- .cm_historico_fechar_sello_viejo(ef, estado)
  expect_identical(marcado$rendimiento_fuente, "derivada_anterior")
  expect_null(.cm_historico_tramos_declarados(marcado, estado))
  cfg <- calc_muestra_aulas_sellar_efectividad(calc_muestra_aulas_normalize_config(list(efectividad = marcado)),
                                               historico = estado)
  expect_null(cfg$efectividad$rendimiento_tramos)
  expect_identical(cfg$efectividad$origen, "historico_derivado")
  expect_equal(cfg$efectividad$por_facultad[[1]]$tau,
               .hx_fac(calc_muestra_historico_efectividad_por_facultad(estado), "derecho")$usa$multiplicador)
})

test_that("R4-2: un sello_anterior no es intocable: sellar lo rehace", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = list(
    fuente = "historico", tau_base = 1, origen = "declarado", declaracion = "sello_anterior",
    por_facultad = list(list(facultad = "DERECHO", tau = 0.5, k = 99L, aplicar = TRUE)))))
  out <- calc_muestra_aulas_sellar_efectividad(cfg, historico = estado)
  expect_identical(out$efectividad$origen, "historico_derivado")
  expect_identical(out$efectividad$declaracion %||% "", "")
  expect_equal(out$efectividad$por_facultad[[1]]$tau, 0.6 / .hx_r(30), tolerance = 1e-12)
  # Uno escrito a mano (por_facultad) sí queda intocable.
  mano <- cfg
  mano$efectividad$declaracion <- ""
  expect_identical(calc_muestra_aulas_sellar_efectividad(mano, historico = estado), mano)
})

test_that("R4-4: con la referencia sin denominador declarado, el aviso dice esa causa", {
  estudios <- list(.hx_estudio("A", .hx_aulas("DERECHO", 12L, 30, 0.6, 1L), denominador = "desconocido"),
                   .hx_estudio("B", .hx_aulas("DERECHO", 12L, 30, 0.3, 100L)))
  res <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(estudios, modo = "promedio"))
  aviso <- Filter(function(a) identical(a$estudio_id, "B"), res$advertencias)[[1]]
  expect_identical(aviso$tipo, "denominador_desconocido")
  expect_match(aviso$mensaje, "referencia no declara su denominador", fixed = TRUE)
})

test_that("R4-5: un estudio que rinde 0.8 veces la referencia, elegido para X, deja F_X en 0.8 y no mueve a Y", {
  tam <- c(10, 20, 30, 40, 60)
  tasas <- c(0.80, 0.70, 0.60, 0.50, 0.40)
  cinco <- function(fac, factor, desde) unlist(lapply(seq_along(tam), function(i)
    .hx_aulas(fac, 12L, tam[i], tasas[i] * factor, desde + i * 100L)), recursive = FALSE)
  a <- .hx_estudio("A", c(cinco("DERECHO", 1, 0L), cinco("MEDICINA", 1, 1000L)))
  b <- .hx_estudio("B", c(cinco("DERECHO", 0.8, 5000L), cinco("MEDICINA", 0.8, 6000L)))
  ref <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b)))
  pf <- calc_muestra_historico_efectividad_por_facultad(.hx_estado(list(a, b), modo = "por_facultad",
    eleccion = list(list(facultad_clave = "derecho", estudio_id = "B"))))
  expect_equal(.hx_fac(pf, "derecho")$usa$multiplicador, 0.8, tolerance = 1e-9)
  expect_identical(.hx_fac(pf, "medicina")$usa$multiplicador, .hx_fac(ref, "medicina")$usa$multiplicador)
  expect_equal(.hx_fac(ref, "medicina")$usa$multiplicador, 1, tolerance = 1e-9)
})

.hx_sesion_viva <- function(s) {
  sid <- session_create()
  for (k in c("calc_muestra_referencia_asistencia", "calc_muestra_referencia_criterios", "calc_muestra_estudio",
              "calc_muestra_aulas_config", "calc_muestra_aulas_frame", "calc_muestra_estudios_anteriores")) {
    session_set(sid, k, s[[k]])
  }
  sid
}

test_that("R4-8: un marco anterior al ADR, tras cambiar la referencia, queda desfasado y pide reconstruir", {
  filas <- .hx_aulas("DERECHO", 15L, 30, .hx_r(30) * 1.1, 1L)
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  cfg_viejo <- calc_muestra_aulas_normalize_config(list(efectividad = list(
    fuente = "historico", tau_base = 1,
    por_facultad = unname(lapply(viejo, function(e) list(facultad = e$facultad, tau = e$tau, k = e$k, aplicar = TRUE))))))
  s <- .hx_sesion_vieja(filas)
  s$calc_muestra_aulas_config <- cfg_viejo
  s$calc_muestra_aulas_frame <- .hx_frame(cfg_viejo)
  s <- calc_muestra_historico_migrar(s)
  # La migración también fecha el sello del marco.
  expect_identical(s$calc_muestra_aulas_frame$config$efectividad$origen, "historico_derivado")
  sid <- .hx_sesion_viva(s)
  on.exit(session_delete(sid), add = TRUE)
  est <- calc_muestra_historico_agregar(s$calc_muestra_estudios_anteriores,
                                        .hx_estudio("B", .hx_aulas("DERECHO", 15L, 30, 0.3, 500L)))
  calc_muestra_historico_aplicar(sid, calc_muestra_historico_marcar_referencia(est, "B"))
  pub <- calc_muestra_historico_publicar(session_get(sid))
  expect_identical(pub$sello$estado, "desfasado")
  expect_true(pub$sello$reconstruir_marco)
  expect_true(.hx_fac(pub$efectividad_por_facultad, "derecho")$usa$aplicado)
})

test_that("R4-8: un sello_anterior en el marco se informa desfasado, no declarado", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  ef <- list(fuente = "historico", tau_base = 1, origen = "declarado", declaracion = "sello_anterior",
             por_facultad = list(list(facultad = "DERECHO", tau = 0.5, k = 99L, aplicar = TRUE)))
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  sello <- .cm_historico_estado_sello(.hx_frame(list(efectividad = ef)), estado, res)
  expect_identical(sello$estado, "desfasado")
  expect_true(sello$reconstruir_marco)
  expect_identical(sello$declaracion, "sello_anterior")
})

test_that("R4-9: aplicar no reescribe el marco si la referencia no cambia", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                            .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.4, 100L))))
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  calc_muestra_historico_aplicar(sid, estado)
  session_set(sid, "calc_muestra_aulas_frame", .hx_frame(list()))
  session_set(sid, "project_path", file.path(tempdir(), "x.pulso"))
  session_set(sid, "project_dirty_reasons", NULL)
  calc_muestra_historico_aplicar(sid, calc_muestra_historico_fijar_efectividad(estado, "promedio"))
  expect_false("calc_muestra_aulas_frame" %in% names(session_get(sid)$project_dirty_reasons %||% list()))
})

test_that("R4-9: por_facultad es solo el ajuste por facultad escrito a mano", {
  ef_sin_pf <- list(fuente = "historico", tau_base = 1, origen = "declarado")
  expect_null(.cm_historico_tipo_declaracion(ef_sin_pf, "declarado"))
  ef_pf <- c(ef_sin_pf, list(por_facultad = list(list(facultad = "DERECHO", tau = 0.5, k = 99L))))
  expect_identical(.cm_historico_tipo_declaracion(ef_pf, "declarado"), "por_facultad")
})

# --- Ronda 5 -------------------------------------------------------------------

test_that("R5-1: un sello anterior sin ningun estudio cargado se conserva declarado (sin_historico)", {
  ef <- list(fuente = "historico", tau_base = 1,
             por_facultad = list(list(facultad = "DERECHO", tau = 0.7, k = 20L, aplicar = TRUE)))
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = ef))
  vacio <- calc_muestra_historico_estado_vacio()
  res <- calc_muestra_historico_efectividad_por_facultad(vacio, marco = c("DERECHO"))
  sello <- .cm_historico_estado_sello(.hx_frame(list(efectividad = ef)), vacio, res)
  expect_identical(sello$estado, "declarado")
  expect_identical(sello$declaracion, "sin_historico")
  expect_false(sello$reconstruir_marco)
  expect_identical(calc_muestra_aulas_sellar_efectividad(cfg, historico = vacio), cfg)
  expect_identical(.cm_historico_fechar_sello_viejo(cfg$efectividad, vacio)$declaracion, "sin_historico")
  # La migración lo fecha así y la pantalla lo publica como declarado.
  s <- calc_muestra_historico_migrar(list(calc_muestra_aulas_config = cfg, calc_muestra_aulas_frame = .hx_frame(cfg),
                                          project_dirty = FALSE))
  expect_identical(s$calc_muestra_aulas_frame$config$efectividad$declaracion, "sin_historico")
  pub <- calc_muestra_historico_publicar(s)
  expect_identical(pub$sello$estado, "declarado")
  expect_identical(pub$sello$declaracion, "sin_historico")
  d <- .hx_fac(pub$efectividad_por_facultad, "derecho")
  expect_true(isTRUE(d$usa$declarado))
  expect_identical(d$usa$motivo, "declarado")
})

test_that("R5-3: en por_facultad, un estudio elegido que no declara su denominador lo dice", {
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                            .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.3, 100L), denominador = "desconocido")))
  # Estado al que no se llega por fijar_efectividad (lo rechaza con 400), pero sí
  # si la referencia cambia después de elegir.
  estado$efectividad_modo <- "por_facultad"
  estado$eleccion_por_facultad <- list(list(facultad_clave = "derecho", facultad = "", estudio_id = "B"))
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  d <- .hx_fac(res, "derecho")
  expect_identical(d$usa$motivo, "denominador_desconocido")
  aviso <- Filter(function(a) identical(a$clave, "derecho") && identical(a$estudio_id, "B"), res$advertencias)[[1]]
  expect_identical(aviso$tipo, "denominador_desconocido")
  expect_match(aviso$mensaje, "no declara su denominador", fixed = TRUE)
})

# --- Ronda 6 -------------------------------------------------------------------

test_that("R6-10: el resumen de cada estudio publica meta, logrado, sobremuestra y cumplimiento con su base", {
  con <- .hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))
  con$referencia_asistencia$diseno <- list(muestra = 200)
  con$referencia_asistencia$cadena <- list(efectividad = list(numerador = 252, denominador = 300))
  con$referencia_asistencia$cuotas <- list(filas = list(
    list(facultad = "Derecho", aulas = 14L, cuota_total = 180),
    list(facultad = "Medicina", aulas = 3L, cuota_total = 20)))
  sin <- .hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.4, 100L))
  estado <- .hx_estado(list(con, sin))
  pub <- calc_muestra_historico_publicar(list(calc_muestra_estudios_anteriores = estado))
  a <- pub$estudios[[1]]
  expect_equal(a$meta, 200)
  expect_identical(a$meta_origen, "diseno")
  expect_equal(a$logrado, 252)
  expect_identical(a$logrado_origen, "cadena_efectividad")
  expect_equal(a$diferencia_meta, 52)
  expect_equal(a$cumplimiento, 252 / 200)
  expect_identical(a$lectura_bases$nivel, "estudio")
  expect_true(all(c("meta", "logrado", "diferencia_meta", "cumplimiento") %in% names(a$lectura_bases)))
  b <- pub$estudios[[2]]
  expect_true(is.na(b$meta))
  expect_identical(b$meta_origen, "sin_dato")
  expect_true(is.na(b$diferencia_meta))
  expect_true(is.na(b$cumplimiento))
  d <- .hx_fac(pub$efectividad_por_facultad, "derecho")
  celda_a <- Filter(function(c) identical(c$estudio_id, "A"), d$por_estudio)[[1]]
  celda_b <- Filter(function(c) identical(c$estudio_id, "B"), d$por_estudio)[[1]]
  expect_equal(celda_a$meta, 180)
  expect_identical(celda_a$meta_k, 14L)
  expect_true(is.na(celda_b$meta))
})

test_that("R6-12: un sello sin_historico pasa a sello_anterior al cargar el primer estudio", {
  ef <- list(fuente = "historico", tau_base = 1, origen = "declarado", declaracion = "sin_historico",
             por_facultad = list(list(facultad = "DERECHO", tau = 0.7, k = 20L, aplicar = TRUE)))
  cfg <- calc_muestra_aulas_normalize_config(list(efectividad = ef))
  estado <- .hx_estado(list(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L))))
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  sello <- .cm_historico_estado_sello(.hx_frame(list(efectividad = ef)), estado, res)
  expect_identical(sello$estado, "desfasado")
  expect_identical(sello$declaracion, "sello_anterior")
  expect_true(sello$reconstruir_marco)
  out <- calc_muestra_aulas_sellar_efectividad(cfg, historico = estado)
  expect_identical(out$efectividad$origen, "historico_derivado")
  expect_equal(out$efectividad$por_facultad[[1]]$tau, 0.6 / .hx_r(30), tolerance = 1e-12)
})

# --- Ronda 7 -------------------------------------------------------------------

.hx_con_lectura <- function(e, diseno = NULL, numerador = NULL, cuotas = NULL, cobertura = NULL) {
  ra <- e$referencia_asistencia
  if (!is.null(diseno)) ra$diseno <- diseno
  if (!is.null(numerador)) ra$cadena <- list(efectividad = list(numerador = numerador))
  if (!is.null(cuotas)) ra$cuotas <- list(filas = cuotas)
  if (!is.null(cobertura)) ra$cobertura <- c(ra$cobertura, cobertura)
  e$referencia_asistencia <- ra
  e
}
.hx_cuota <- function(fac, total, logradas, aulas = 7L) {
  list(facultad = fac, aulas = aulas, cuota_total = total, logradas = logradas)
}
.hx_resumen <- function(estudios, ...) {
  calc_muestra_historico_publicar(list(calc_muestra_estudios_anteriores = .hx_estado(estudios, ...)))
}
.hx_celda <- function(pub, clave, id) {
  Filter(function(c) identical(c$estudio_id, id), .hx_fac(pub$efectividad_por_facultad, clave)$por_estudio)[[1]]
}

test_that("R7-1: diferencia_meta (logrado menos meta) no se llama como la sobremuestra planificada del diseño", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                       diseno = list(muestra = 200, sobremuestra = 220), numerador = 180)
  a <- .hx_resumen(list(e))$estudios[[1]]
  expect_equal(a$diferencia_meta, -20)
  expect_equal(a$sobremuestra_planificada, 220)
  expect_null(a[["sobremuestra"]])
  expect_true("diferencia_meta" %in% names(a$lectura_bases))
  expect_false("sobremuestra" %in% names(a$lectura_bases))
})

test_that("R7-2: una meta 0 es sin dato, tambien por facultad", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                       diseno = list(muestra = 0), numerador = 180,
                       cuotas = list(.hx_cuota("DERECHO", 0, 180)))
  pub <- .hx_resumen(list(e))
  expect_true(is.na(pub$estudios[[1]]$meta))
  expect_identical(pub$estudios[[1]]$meta_origen, "sin_dato")
  celda <- .hx_celda(pub, "derecho", "A")
  expect_true(is.na(celda$meta))
  expect_identical(celda$meta_motivo, "sin_cuota")
})

test_that("R7-3: con la meta de las cuotas, el logrado sale de las mismas filas", {
  completa <- .hx_con_lectura(.hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
                                                 .hx_aulas("MEDICINA", 14L, 30, 0.5, 100L))),
                              numerador = 999,
                              cuotas = list(.hx_cuota("DERECHO", 100, 90), .hx_cuota("MEDICINA", 50, 30)))
  a <- .hx_resumen(list(completa))$estudios[[1]]
  expect_identical(a$meta_origen, "cuotas")
  expect_equal(a$meta, 150)
  expect_equal(a$logrado, 120)
  expect_identical(a$logrado_origen, "cuotas")
  parcial <- .hx_con_lectura(.hx_estudio("B", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 200L),
                                                .hx_aulas("MEDICINA", 14L, 30, 0.5, 300L))),
                             numerador = 999,
                             cuotas = list(.hx_cuota("DERECHO", 100, 90), .hx_cuota("MEDICINA", NA_real_, 30)))
  b <- .hx_resumen(list(parcial))$estudios[[1]]
  expect_identical(b$meta_origen, "cuotas_parcial")
  expect_equal(b$meta, 100)
  expect_equal(b$logrado, 90)
})

test_that("R7-4: por facultad se publican meta, meta_logradas, meta_k y el motivo cuando falta", {
  e <- .hx_con_lectura(.hx_estudio("A", c(.hx_aulas("ARTE Y DISEÑO", 14L, 30, 0.6, 1L),
                                          .hx_aulas("MEDICINA", 14L, 30, 0.5, 100L))),
                       cuotas = list(.hx_cuota("Arte y Diseño", 80, 75, 14L),
                                     .hx_cuota("Arte y Diseño", 80, 75, 14L)))
  pub <- .hx_resumen(list(e))
  arte <- .hx_celda(pub, .cm_criterios_fac_key("ARTE Y DISEÑO"), "A")
  # Cuota duplicada para la misma facultad: no se cuenta dos veces.
  expect_equal(arte$meta, 80)
  expect_equal(arte$meta_logradas, 75)
  expect_identical(arte$meta_k, 14L)
  expect_null(arte$meta_motivo)
  med <- .hx_celda(pub, "medicina", "A")
  expect_true(is.na(med$meta))
  expect_identical(med$meta_motivo, "sin_cuota")
})

test_that("R7-4: la clave de cuotas y la del histórico son la misma (eñe y tildes)", {
  x <- c("Arte y Diseño", "ARTE Y DISEÑO", "Psicología", "AÑO")
  expect_identical(.cm_criterios_fac_key(x), .cm_criterios_fac_key(.cm_aulas_text_key(x)))
})

test_that("R7-4: dividida y muchos-a-uno parcial se declaran en meta_motivo", {
  e <- .hx_con_lectura(.hx_estudio("A", c(.hx_aulas("LETRAS", 14L, 30, 0.6, 1L),
                                          .hx_aulas("CONTABILIDAD", 7L, 30, 0.6, 100L),
                                          .hx_aulas("ADMINISTRACION", 7L, 30, 0.6, 200L))),
                       cuotas = list(.hx_cuota("LETRAS", 50, 40), .hx_cuota("CONTABILIDAD", 30, 25)))
  estado <- calc_muestra_historico_fijar_equivalencias(.hx_estado(list(e)), list(
    list(estudio_id = "A", facultad_origen = "Letras", facultad_marco = "Letras"),
    list(estudio_id = "A", facultad_origen = "Letras", facultad_marco = "Humanidades"),
    list(estudio_id = "A", facultad_origen = "Contabilidad", facultad_marco = "Gestion"),
    list(estudio_id = "A", facultad_origen = "Administracion", facultad_marco = "Gestion")))
  # Con marco: una facultad dividida no tiene aulas y solo aparece como facultad del marco.
  pub <- calc_muestra_historico_publicar(list(
    calc_muestra_estudios_anteriores = estado,
    calc_muestra_aulas_frame = .hx_frame(list(), c("Letras", "Humanidades", "Gestion"))))
  for (cl in c("letras", "humanidades")) {
    celda <- .hx_celda(pub, cl, "A")
    expect_true(is.na(celda$meta), info = cl)
    expect_identical(celda$meta_motivo, "dividida", info = cl)
  }
  gestion <- .hx_celda(pub, "gestion", "A")
  expect_equal(gestion$meta, 30)
  expect_identical(gestion$meta_motivo, "parcial")
})

test_that("R7-5/6: aulas aplicadas sin asistentes se publican y marcan la lectura; logrado ausente es sin dato", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                       diseno = list(muestra = 200), numerador = 180,
                       cobertura = list(aplicados = 14L, observados = 12L))
  a <- .hx_resumen(list(e))$estudios[[1]]
  expect_identical(a$aulas_sin_observar, 2L)
  expect_true(a$lectura_incompleta)
  sin_logrado <- .hx_con_lectura(.hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.6, 100L)),
                                 diseno = list(muestra = 200))
  b <- .hx_resumen(list(sin_logrado))$estudios[[1]]
  expect_true(is.na(b$logrado))
  expect_identical(b$logrado_origen, "sin_dato")
  expect_true(is.na(b$diferencia_meta))
  expect_true(is.na(b$aulas_sin_observar))
  # Sin cobertura no se sabe si la lectura está completa (ronda 8).
  expect_true(is.na(b$lectura_incompleta))
})

# --- Ronda 8 -------------------------------------------------------------------

test_that("R8-1: sin cobertura, lectura_incompleta es NA y no FALSE", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                       diseno = list(muestra = 200), numerador = 180)
  e$referencia_asistencia$cobertura <- NULL
  a <- .hx_resumen(list(e))$estudios[[1]]
  expect_true(is.na(a$aulas_sin_observar))
  expect_true(is.na(a$lectura_incompleta))
  completa <- .hx_con_lectura(.hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.6, 100L)),
                              diseno = list(muestra = 200), numerador = 180,
                              cobertura = list(aplicados = 14L, observados = 14L))
  b <- .hx_resumen(list(completa))$estudios[[1]]
  expect_identical(b$aulas_sin_observar, 0L)
  expect_false(b$lectura_incompleta)
})

test_that("R8-2: con el logrado de las cuotas, aulas_sin_observar no aplica", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                       cuotas = list(.hx_cuota("DERECHO", 100, 90)),
                       cobertura = list(aplicados = 14L, observados = 12L))
  a <- .hx_resumen(list(e))$estudios[[1]]
  expect_identical(a$logrado_origen, "cuotas")
  expect_true(is.na(a$aulas_sin_observar))
  expect_true(is.na(a$lectura_incompleta))
  expect_match(a$lectura_bases$aulas_sin_observar, "No aplica", fixed = TRUE)
})

test_that("R8-4: meta 0 en el diseño con una cuota válida da cuotas_parcial", {
  e <- .hx_con_lectura(.hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
                                          .hx_aulas("MEDICINA", 14L, 30, 0.5, 100L))),
                       diseno = list(muestra = 0), numerador = 999,
                       cuotas = list(.hx_cuota("DERECHO", 100, 90), .hx_cuota("MEDICINA", 0, 30)))
  a <- .hx_resumen(list(e))$estudios[[1]]
  expect_identical(a$meta_origen, "cuotas_parcial")
  expect_equal(a$meta, 100)
  expect_equal(a$logrado, 90)
})

test_that("R8-4: cuotas con logradas NA dejan logrado y cumplimiento en NA sin mezclar con la cadena", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("DERECHO", 14L, 30, 0.6, 1L)),
                       numerador = 999, cuotas = list(.hx_cuota("DERECHO", 100, NA_real_)))
  a <- .hx_resumen(list(e))$estudios[[1]]
  expect_identical(a$meta_origen, "cuotas")
  expect_true(is.na(a$logrado))
  expect_identical(a$logrado_origen, "sin_dato")
  expect_true(is.na(a$cumplimiento))
})

test_that("R8-4: la misma facultad escrita con eñe, tilde o espacios distintos cuenta una vez", {
  e <- .hx_con_lectura(.hx_estudio("A", .hx_aulas("ARTE Y DISEÑO", 14L, 30, 0.6, 1L)),
                       cuotas = list(.hx_cuota("Arte y Diseño", 80, 75, 14L),
                                     .hx_cuota("  ARTE Y DISENO ", 80, 75, 14L)))
  pub <- .hx_resumen(list(e))
  expect_equal(pub$estudios[[1]]$meta, 80)
  celda <- .hx_celda(pub, .cm_criterios_fac_key("ARTE Y DISEÑO"), "A")
  expect_equal(celda$meta, 80)
})

# --- Ronda 9 -------------------------------------------------------------------

test_that("R9: la meta del estudio cuadra con la meta por facultad mas las cuotas sin pareja en el marco", {
  e <- .hx_con_lectura(.hx_estudio("A", c(.hx_aulas("DERECHO", 14L, 30, 0.6, 1L),
                                          .hx_aulas("CIENCIAS CONTABLES", 14L, 30, 0.5, 100L))),
                       cuotas = list(.hx_cuota("DERECHO", 100, 90, 14L),
                                     .hx_cuota("CIENCIAS CONTABLES", 50, 40, 14L)))
  marco <- .hx_frame(list(), c("Derecho", "Gestion"))
  suma_facultades <- function(pub) {
    sum(vapply(pub$efectividad_por_facultad$facultades, function(f) {
      m <- Filter(function(c) identical(c$estudio_id, "A"), f$por_estudio)[[1]]$meta
      if (is.finite(m)) m else 0
    }, 0))
  }
  # Renombrada sin equivalencia: la cuota vieja queda sin pareja.
  estado <- .hx_estado(list(e))
  pub <- calc_muestra_historico_publicar(list(calc_muestra_estudios_anteriores = estado,
                                              calc_muestra_aulas_frame = marco))
  a <- pub$estudios[[1]]
  expect_equal(a$meta, 150)
  expect_length(a$metas_sin_pareja, 1L)
  expect_identical(a$metas_sin_pareja[[1]]$facultad_origen, "CIENCIAS CONTABLES")
  expect_equal(a$metas_sin_pareja[[1]]$meta, 50)
  expect_equal(a$metas_sin_pareja[[1]]$logradas, 40)
  sin_pareja <- sum(vapply(a$metas_sin_pareja, `[[`, 0, "meta"))
  expect_equal(suma_facultades(pub) + sin_pareja, a$meta)
  expect_identical(.hx_celda(pub, "gestion", "A")$meta_motivo, "sin_cuota_emparejada")
  # Con la equivalencia, todo cuadra y no queda nada sin pareja.
  con_eq <- calc_muestra_historico_fijar_equivalencias(estado, list(
    list(estudio_id = "A", facultad_origen = "Ciencias Contables", facultad_marco = "Gestion")))
  pub2 <- calc_muestra_historico_publicar(list(calc_muestra_estudios_anteriores = con_eq,
                                               calc_muestra_aulas_frame = marco))
  expect_length(pub2$estudios[[1]]$metas_sin_pareja, 0L)
  expect_equal(suma_facultades(pub2), pub2$estudios[[1]]$meta)
  expect_equal(.hx_celda(pub2, "gestion", "A")$meta, 50)
  # Sin cuotas sin pareja, la facultad sin cuota sigue siendo "sin_cuota".
  solo <- .hx_con_lectura(.hx_estudio("B", .hx_aulas("DERECHO", 14L, 30, 0.6, 500L)),
                          cuotas = list(.hx_cuota("DERECHO", 100, 90, 14L)))
  pub3 <- calc_muestra_historico_publicar(list(calc_muestra_estudios_anteriores = .hx_estado(list(solo)),
                                               calc_muestra_aulas_frame = marco))
  expect_identical(.hx_celda(pub3, "gestion", "B")$meta_motivo, "sin_cuota")
  expect_length(pub3$estudios[[1]]$metas_sin_pareja, 0L)
})
