# =============================================================================
# La cuota por lo que declara el estudiante (UNSA 2026)
# =============================================================================
#
# Dos opciones del estudio, apagadas por defecto: `facultad_atribucion =
# "declarada"` (la facultad que traduce `faculty_var` con `faculty_labels`, con
# el aula de respaldo) y `sin_sexo_cubre = FALSE` (quien no declaró sexo no cubre
# ninguna celda). Gonzalo, 2026-12-14: "debemos ceñirnos a lo que dice el
# alumno", y el libro de seguimiento de la UNSA, que cuenta así, tiene la razón.
#
# Lo que estas pruebas sujetan es doble: que CON las opciones apagadas nada se
# mueve (identidad, para HSVG y CCSS) y que ENCENDIDAS el PDF da lo que el
# libro. El caso rojo es el que motivó todo: respuestas de la facultad B
# recogidas en un aula de la A.

.mfd_aula <- function(id, fac, code) {
  list(classroom_id = id, operational_code = code, faculty = fac,
       label = paste("Aula", id), sample_role = "titular", wave = "M1",
       eligible_n = 30, expected_valid = 15, operational_status = "aplicada")
}

# FAC1 cuota 10 (F6 M4), FAC2 cuota 10 (F5 M5). El código de carrera "1" es FAC1
# y "2" es FAC2; "9" no está en el catálogo.
.mfd_cfg <- function(plan, declarada = FALSE, sin_sexo_cubre = TRUE) {
  list(aulas_universitarias = list(
    enabled = TRUE, plan = plan,
    design_targets = list(
      schema = "monitoreo_aulas_design_targets_v1",
      facultades = list(
        list(facultad = "FAC1", faculty_key = .cm_criterios_fac_key("FAC1"),
             cuota = 10, cuota_sexo = list(F = 6, M = 4), tau = 0.5),
        list(facultad = "FAC2", faculty_key = .cm_criterios_fac_key("FAC2"),
             cuota = 10, cuota_sexo = list(F = 5, M = 5), tau = 0.5)
      )
    ),
    facultad_atribucion = if (declarada) "declarada" else "aula",
    sin_sexo_cubre = sin_sexo_cubre,
    source_mapping = list(
      collector_var = "collectorID", faculty_var = "carrera",
      faculty_labels = list("1" = "FAC1", "2" = "FAC2"),
      sex_var = "sexo", sex_female_values = list("Femenino"),
      sex_male_values = list("Masculino")
    )
  ))
}

# Aula A1 (FAC1): 4 mujeres y 1 hombre de FAC1, y 3 mujeres que declaran FAC2.
# Aula B1 (FAC2): 5 mujeres y 5 hombres de FAC2, 2 personas sin sexo de FAC2 y 1
# con una carrera que el catálogo no conoce (cae a su aula).
.mfd_snap <- function() {
  fila <- function(aula, carrera, sexo) data.frame(
    collectorID = aula, carrera = carrera, sexo = sexo, stringsAsFactors = FALSE)
  d <- do.call(rbind, c(
    rep(list(fila("A1", "1", "Femenino")), 4), list(fila("A1", "1", "Masculino")),
    rep(list(fila("A1", "2", "Femenino")), 3),
    rep(list(fila("B1", "2", "Femenino")), 5), rep(list(fila("B1", "2", "Masculino")), 5),
    rep(list(fila("B1", "2", "Prefiero no responder")), 2),
    list(fila("B1", "9", "Femenino"))
  ))
  list(data = d, synced_at = "2026-12-14T10:00:00Z")
}

.mfd_plan <- function() list(.mfd_aula("A1", "FAC1", "CH 1"), .mfd_aula("B1", "FAC2", "CH 2"))

fila_de <- function(m, fac, col) {
  f <- m$facultades
  f[[col]][[which(f$Facultad == fac)]]
}

test_that("las opciones nacen apagadas y sobreviven al normalizador", {
  # La lista del normalizador es cerrada: una opción que no se nombra ahí no
  # sobrevive al primer "actualizar" y el estudio vuelve a medir por aula sin
  # avisar. Esta es la prueba de eso.
  d <- monitoreo_aulas_default_config()
  expect_identical(d$facultad_atribucion, "aula")
  expect_true(isTRUE(d$sin_sexo_cubre))

  n <- monitoreo_aulas_normalize_config(list(facultad_atribucion = "declarada",
                                             sin_sexo_cubre = FALSE))
  expect_identical(n$facultad_atribucion, "declarada")
  expect_false(isTRUE(n$sin_sexo_cubre))
  n2 <- monitoreo_aulas_normalize_config(n)
  expect_identical(n2$facultad_atribucion, "declarada")
  expect_false(isTRUE(n2$sin_sexo_cubre))
})

test_that("la facultad declarada exige variable: sin ella se queda con el aula", {
  cfg <- .mfd_cfg(.mfd_plan(), declarada = TRUE)
  expect_true(monitoreo_aulas_facultad_declarada_activa(cfg))
  expect_true(monitoreo_aulas_facultad_declarada_activa(cfg$aulas_universitarias))
  cfg$aulas_universitarias$source_mapping$faculty_var <- ""
  expect_false(monitoreo_aulas_facultad_declarada_activa(cfg))
  expect_false(monitoreo_aulas_facultad_declarada_activa(.mfd_cfg(.mfd_plan())))
  expect_false(monitoreo_aulas_facultad_declarada_activa(list()))
})

test_that("traduce el código a nombre y no devuelve el código crudo", {
  d <- data.frame(carrera = c("1", "2", "9", "", NA), stringsAsFactors = FALSE)
  out <- monitoreo_aulas_facultad_declarada_por_respuesta(d, .mfd_cfg(.mfd_plan(), TRUE))
  # "9" no está en el catálogo: compararía un número contra un nombre.
  expect_identical(out, c("FAC1", "FAC2", "", "", ""))
})

test_that("la facultad por respuesta: igual que siempre apagada, la declarada manda encendida", {
  snap <- .mfd_snap()
  plan_df <- data.frame(classroom_id = c("A1", "B1"), operational_code = c("CH 1", "CH 2"),
                        faculty = c("FAC1", "FAC2"), stringsAsFactors = FALSE)
  aula <- snap$data$collectorID
  apagada <- .monitoreo_aulas_response_faculty_values(snap$data, plan_df, aula)
  expect_identical(apagada, ifelse(aula == "A1", "FAC1", "FAC2"))
  # Con cfg pero con la opción apagada, idéntico.
  expect_identical(.monitoreo_aulas_response_faculty_values(
    snap$data, plan_df, aula, .mfd_cfg(.mfd_plan())), apagada)

  enc <- .monitoreo_aulas_response_faculty_values(
    snap$data, plan_df, aula, .mfd_cfg(.mfd_plan(), declarada = TRUE))
  # Las 3 mujeres que declaran FAC2 en el aula A1 son de FAC2; la carrera "9"
  # no se reconoce y la respuesta cae a su aula (FAC2, aula B1). 21 en total.
  expect_identical(sum(enc == "FAC1"), 5L)
  expect_identical(sum(enc == "FAC2"), 16L)
})

test_that("la brecha: sin sexo no cubre celdas cuando el estudio lo declara", {
  celdas <- list(list(target = 6, observed = 4), list(target = 4, observed = 1))
  # 10 conseguidas: 5 con sexo y 5 sin sexo. Faltan 2 mujeres y 3 hombres.
  expect_equal(monitoreo_aulas_brecha_facultad(10, 10, celdas), 0)  # ADR 0079: cubren
  expect_equal(monitoreo_aulas_brecha_facultad(10, 10, celdas, sin_celda_cubre = TRUE), 0)
  expect_equal(monitoreo_aulas_brecha_facultad(10, 10, celdas, sin_celda_cubre = FALSE), 5)
  # Sin celdas útiles sigue siendo el neto: no hay a qué celda no cubrir.
  expect_equal(monitoreo_aulas_brecha_facultad(10, 7, list(), sin_celda_cubre = FALSE), 3)
})

test_that("identidad: con las opciones apagadas el modelo es el de siempre", {
  snap <- .mfd_snap()
  m_ref <- build_monitoreo_aulas_report_model(snap, .mfd_cfg(.mfd_plan()))
  # Declarar el mapeo no mueve nada mientras la opción esté apagada.
  cfg_sin_mapeo <- .mfd_cfg(.mfd_plan())
  cfg_sin_mapeo$aulas_universitarias$source_mapping$faculty_var <- ""
  cfg_sin_mapeo$aulas_universitarias$source_mapping$faculty_labels <- list()
  m_sin <- build_monitoreo_aulas_report_model(snap, cfg_sin_mapeo)
  expect_equal(m_ref$facultades, m_sin$facultades)
  expect_equal(m_ref$total, m_sin$total)
  # Y es por aula: A1 tiene 8 respuestas, B1 13.
  expect_equal(fila_de(m_ref, "FAC1", "Efectivas"), 8)
  expect_equal(fila_de(m_ref, "FAC2", "Efectivas"), 13)
})

test_that("CASO ROJO: lo que dice el alumno manda sobre el aula donde respondió", {
  snap <- .mfd_snap()
  m <- build_monitoreo_aulas_report_model(snap, .mfd_cfg(.mfd_plan(), declarada = TRUE))
  # FAC1: 4 mujeres y 1 hombre. FAC2: las 3 mujeres del aula A1 que declaran
  # FAC2, las 5 mujeres y 5 hombres del aula B1, las 2 sin sexo y la de carrera
  # desconocida (cae a su aula, FAC2): 3 + 5 + 5 + 2 + 1 = 16.
  expect_equal(fila_de(m, "FAC1", "Efectivas"), 5)
  expect_equal(fila_de(m, "FAC2", "Efectivas"), 16)
  # Por sexo, sin mezclar con las 2 personas sin sexo.
  expect_equal(fila_de(m, "FAC1", "Efectivas mujeres"), 4)
  expect_equal(fila_de(m, "FAC1", "Efectivas hombres"), 1)
  expect_equal(fila_de(m, "FAC2", "Efectivas mujeres"), 9)   # 3 + 5 + 1
  expect_equal(fila_de(m, "FAC2", "Efectivas hombres"), 5)
  # Las aulas siguen siendo del aula: A1 y B1 aplicadas, una de cada facultad.
  expect_equal(fila_de(m, "FAC1", "Aulas aplicadas"), 1)
  expect_equal(fila_de(m, "FAC2", "Aulas aplicadas"), 1)
})

test_that("CASO ROJO: la persona sin sexo no cubre celdas y el faltante es la suma de las celdas", {
  snap <- .mfd_snap()
  con <- build_monitoreo_aulas_report_model(snap, .mfd_cfg(.mfd_plan(), declarada = TRUE))
  sin <- build_monitoreo_aulas_report_model(
    snap, .mfd_cfg(.mfd_plan(), declarada = TRUE, sin_sexo_cubre = FALSE))
  # FAC1: F 4 de 6 y M 1 de 4, faltan 2 y 3.
  expect_equal(fila_de(sin, "FAC1", "Faltantes muestra"), 5)
  expect_equal(fila_de(sin, "FAC1", "Faltantes mujeres muestra"), 2)
  expect_equal(fila_de(sin, "FAC1", "Faltantes hombres muestra"), 3)
  # FAC2: F 9 de 5 y M 5 de 5. Las 2 sin sexo y las 4 de sobra no cubren nada y
  # no hay nada que falte: sin celda pendiente, la brecha es 0 en los dos.
  expect_equal(fila_de(sin, "FAC2", "Faltantes muestra"), 0)
  # Con la regla de siempre las sin sexo de FAC1 (ninguna) no cambian FAC1; el
  # caso distintivo es una facultad con sin sexo y una celda pendiente:
  cfg <- .mfd_cfg(.mfd_plan(), declarada = TRUE)
  extra <- data.frame(collectorID = c("A1", "A1"), carrera = c("1", "1"),
                      sexo = c("Prefiero no responder", "Prefiero no responder"),
                      stringsAsFactors = FALSE)
  snap2 <- snap
  snap2$data <- rbind(snap$data, extra)
  cubren <- build_monitoreo_aulas_report_model(snap2, cfg)
  no_cubren <- build_monitoreo_aulas_report_model(
    snap2, .mfd_cfg(.mfd_plan(), declarada = TRUE, sin_sexo_cubre = FALSE))
  # FAC1 tiene ahora 7 efectivas (2 sin sexo) y le faltan 5 por celdas.
  expect_equal(fila_de(cubren, "FAC1", "Faltantes muestra"), 3)    # 5 - 2 sin sexo
  expect_equal(fila_de(no_cubren, "FAC1", "Faltantes muestra"), 5) # las celdas, sin descuento
  expect_gt(fila_de(no_cubren, "FAC1", "Faltantes muestra"),
            fila_de(cubren, "FAC1", "Faltantes muestra"))
})

test_that("el avance sale de lo cubierto y cuadra con el faltante en modo declarado", {
  snap <- .mfd_snap()
  m <- build_monitoreo_aulas_report_model(
    snap, .mfd_cfg(.mfd_plan(), declarada = TRUE, sin_sexo_cubre = FALSE))
  expect_equal(m$total$faltan, 5)
  expect_equal(m$total$cubierto, 20 - 5)
  expect_equal(m$total$avance, 15 / 20)
})

test_that("la serie diaria por facultad sigue a la facultad declarada", {
  snap <- .mfd_snap()
  snap$data$fecha <- "2026-12-10T10:00:00"
  snap$data$fecha[snap$data$collectorID == "B1"] <- "2026-12-11T10:00:00"
  names(snap$data)[names(snap$data) == "fecha"] <- "_submission_time"
  plan <- .mfd_plan()
  cfg_ap <- .mfd_cfg(plan)$aulas_universitarias
  cfg_de <- .mfd_cfg(plan, declarada = TRUE)$aulas_universitarias
  unidades <- plan
  d_ap <- .calad_avance_diario(unidades, snap$data, cuotas = cfg_ap$design_targets, cfg = cfg_ap)
  d_de <- .calad_avance_diario(unidades, snap$data, cuotas = cfg_de$design_targets, cfg = cfg_de)
  del_dia <- function(d, fac, dia) {
    d[d$Facultad == fac & d[["Día"]] == dia, "Efectivas del día"]
  }
  # Por aula: el 10/12 todo FAC1 (8 respuestas de A1).
  expect_equal(del_dia(d_ap, "FAC1", "2026-12-10"), 8)
  # Por lo que declaran: el 10/12 FAC1 tiene 5 y FAC2 las 3 que respondieron en A1.
  expect_equal(del_dia(d_de, "FAC1", "2026-12-10"), 5)
  expect_equal(del_dia(d_de, "FAC2", "2026-12-10"), 3)
})
