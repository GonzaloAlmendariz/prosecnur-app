# La cascada debe replicar TODOS los pasos que el constructor ejecuto —
# incluidos los que no tienen gate en la radiografia. `faculty_curso` (las
# facultades declaradas recortan las aulas, ec1d5446) se aplicaba en el
# constructor pero no tenia spec en la cascada: la validacion final
# `current == included` fallaba y la cascada ENTERA se anulaba EN SILENCIO.
# Medido en HSVG2026: 101 CH cortadas por ese paso, cascada NULL, y la UI sin
# barras de «llegan N de M» ni matriz, diciendo «reconstruye el marco» — que
# no arregla nada porque el defecto es del motor.

.cc_fc_frame <- function(manual = NULL) {
  # FAC C existe en la base pero el estudio declara solo FAC A y FAC B: el
  # constructor corta sus aulas con el paso `faculty_curso`.
  ch <- rep(paste0("CH", 1:6), each = 2L)
  base <- data.frame(
    estudiante = paste0("E", 1:12),
    curso_horario = ch,
    formacion = "PREGRADO",
    condicion_alumno = "REGULAR",
    edad = rep(c(18, 22), 6L),
    facultad_alumno = rep(c("FAC A", "FAC B", "FAC C"), each = 4L),
    nivel_alumno = "3",
    modalidad = "PRESENCIAL",
    tipo_sesion = "TEORICO",
    matriculados = 20,
    stringsAsFactors = FALSE,
    check.names = FALSE
  )
  categorias <- as.list(prosecnurapp:::.cm_aulas_text_key(c("FAC A", "FAC B")))
  calc_muestra_aulas_construir(
    base_madre = base,
    config = list(
      mapping = list(
        student_id = "estudiante", classroom_id = "curso_horario",
        formation = "formacion", condition = "condicion_alumno", age = "edad",
        faculty = "facultad_alumno", level = "nivel_alumno",
        modality = "modalidad", session_type = "tipo_sesion",
        enrolled_total = "matriculados"
      ),
      filters = list(
        require_adult = FALSE, require_undergraduate = FALSE,
        require_in_person = FALSE, accepted_conditions = list(),
        exclude_session_patterns = list(), min_eligible_per_class = 1L
      ),
      criterios_seleccion = list(
        minEligible = list(threshold = 1),
        byVariable = list(
          faculty = list(mode = "include", categories = categorias)
        ),
        manualExcludedClassrooms = manual
      )
    )
  )
}

test_that("la cascada sobrevive al paso faculty_curso y lo declara", {
  frame <- .cc_fc_frame()

  # Sanidad del fixture: el paso tiene que estar CORTANDO algo.
  aulas <- frame$aula_frame
  fac_c <- grepl("FAC C", aulas$faculty, fixed = TRUE)
  expect_true(any(fac_c))
  expect_false(any(aulas$included[fac_c]))

  cascada <- frame$criterios_cascada
  expect_true(is.list(cascada))
  ids <- vapply(cascada$steps, function(s) s$criterion_id, character(1))
  expect_true("faculty_curso" %in% ids)

  paso <- cascada$steps[[match("faculty_curso", ids)]]
  expect_identical(paso$scope, "aula")
  expect_true(isTRUE(paso$applies))
  # gate = FALSE como manual_excluded: el frontend acredita que los gates sean
  # EXACTAMENTE el inventario de la radiografia; un gate extra invalida el
  # bundle i18b entero y la UI esconde cascada y barras.
  expect_false(isTRUE(paso$gate))
  # El paso corta las 2 aulas de FAC C y el embudo termina en las incluidas.
  ultimo <- cascada$steps[[length(cascada$steps)]]
  expect_identical(ultimo$total$after_ch, sum(aulas$included %in% TRUE))
})

test_that("una divergencia real se declara con cifra y sospechoso, no en silencio", {
  frame <- .cc_fc_frame()
  context <- attr(frame, prosecnurapp:::.cm_criterios_contexto_attr, exact = TRUE)
  expect_true(is.list(context))
  # Forzamos la divergencia: un aula del marco cambia de opinion.
  context$aula_frame$included[[1]] <- !isTRUE(context$aula_frame$included[[1]])
  diag <- new.env(parent = emptyenv())
  res <- prosecnurapp:::.cm_criterios_cascada_ejecutada(context, diag)
  expect_null(res)
  div <- diag$divergencia
  expect_true(is.list(div))
  expect_identical(div$filas_divergentes, 1L)
  expect_true(is.numeric(div$marco) || is.integer(div$marco))
})

test_that("el preview reevalua faculty_curso con la seleccion nueva", {
  frame <- .cc_fc_frame()
  context <- attr(frame, prosecnurapp:::.cm_criterios_contexto_attr, exact = TRUE)
  seleccion_nueva <- frame$config$criterios_seleccion
  preview <- calc_muestra_aulas_criterios_preview(
    context = context,
    config = frame$config,
    source_frame_hash = context$source_frame_hash,
    criteria_hash = context$current_criteria_hash
  )
  ids <- vapply(preview$steps, function(s) s$criterion_id, character(1))
  expect_true("faculty_curso" %in% ids)
  paso <- preview$steps[[match("faculty_curso", ids)]]
  expect_true(isTRUE(paso$applies))
})

# Con cursos-horario excluidos a mano, el constructor publica el paso
# `manual_excluded` entre sus pasos de aula. La cascada lo tomaba como un paso
# operativo más y además añadía su propio cierre con el mismo id: dos pasos
# `manual_excluded`, y el frontend descarta una cascada con ids repetidos.
# Medido en hsvg2026 reconstruido: 7 exclusiones manuales, cascada de 19 pasos
# con el id repetido en el 7 y el 19, y Criterios del estudiante diciendo "No
# se pudo leer el recorte paso a paso de este marco".
test_that("la exclusion manual aparece una sola vez y cierra el embudo", {
  # CH1 es de FAC A: lo incluiria el marco y solo la exclusion manual lo saca.
  frame <- .cc_fc_frame(manual = list(prosecnurapp:::.cm_aulas_text_key("CH1")))
  expect_false(any(frame$aula_frame$included[frame$aula_frame$classroom_id == "CH1"]))
  cascada <- frame$criterios_cascada
  expect_true(is.list(cascada))
  ids <- vapply(cascada$steps, function(s) s$criterion_id, character(1))
  expect_identical(sum(ids == "manual_excluded"), 1L)
  expect_identical(ids[[length(ids)]], "manual_excluded")
  ultimo <- cascada$steps[[length(cascada$steps)]]
  expect_true(isTRUE(ultimo$applies))
  expect_identical(ultimo$total$excluded_ch, 1L)
  expect_identical(ultimo$total$after_ch, sum(frame$aula_frame$included %in% TRUE))
})

# Ronda 2: las exclusiones manuales cierran el embudo (el frontend exige que el
# ultimo paso sea `manual_excluded`), asi que a esa altura solo cuentan los
# cursos-horario que ningun criterio anterior descarto. El paso lo dice en su
# rotulo: CH5 es de FAC C (ya cortado por facultad del curso) y CH1 no.
test_that("el cierre de exclusiones manuales cuenta solo las que no descarto otro criterio", {
  frame <- .cc_fc_frame(manual = list(
    prosecnurapp:::.cm_aulas_text_key("CH1"),
    prosecnurapp:::.cm_aulas_text_key("CH5")
  ))
  aulas <- frame$aula_frame
  expect_false(any(aulas$included[aulas$classroom_id %in% c("CH1", "CH5")]))
  cascada <- frame$criterios_cascada
  ids <- vapply(cascada$steps, function(s) s$criterion_id, character(1))
  ultimo <- cascada$steps[[length(cascada$steps)]]
  expect_identical(ultimo$criterion_id, "manual_excluded")
  expect_identical(ultimo$total$excluded_ch, 1L)
  expect_identical(ultimo$label, "Exclusiones manuales (las que no descartó otro criterio)")
  expect_identical(sum(ids == "manual_excluded"), 1L)
})
