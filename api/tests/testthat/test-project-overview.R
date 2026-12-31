test_that("overview de proyecto reporta madurez 'new' en sesion vacia", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))

  overview <- .project_overview_payload(sid)

  expect_true(isTRUE(overview$ok))
  expect_equal(overview$schema, "project_overview_v1")
  expect_equal(overview$maturity$level, "new")
  expect_false(overview$maturity$has_any_work)
  expect_equal(overview$metrics$bases_count, 0L)
  # El agregador debe conservar los nodos por modulo canonicos.
  ids <- vapply(overview$modules, function(item) item$id, character(1))
  expect_true(all(c("carga", "calc-muestra", "monitoreo") %in% ids))
})

test_that("overview expone modulos agregados curados y normaliza slugs", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))

  overview <- .project_overview_payload(sid)
  expect_null(overview$added_modules)

  # Guardar una lista con un slug invalido: se normaliza (se descarta).
  session_set(sid, "project_modules", list("monitoreo", "procesamiento", "inexistente"))
  overview2 <- .project_overview_payload(sid)
  expect_equal(sort(unlist(overview2$added_modules)), c("monitoreo", "procesamiento"))

  expect_equal(.project_normalize_modules(list("dashboard", "dashboard")), list("dashboard"))
  expect_equal(length(.project_normalize_modules(list("no-existe"))), 0L)
})

test_that("facts.bitacora cuenta entradas del log y desglosa por tono", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "diseno_estudio_bitacora", list(
    list(title = "Decision A", tone = "decision", occurred_at = "2026-07-01T10:00:00Z"),
    list(title = "Riesgo B", tone = "riesgo", occurred_at = "2026-07-03T10:00:00Z"),
    list(title = "Nota C", tone = "nota", occurred_at = "2026-07-05T10:00:00Z")
  ))

  facts <- .project_overview_payload(sid)$facts

  expect_equal(facts$bitacora$entries_count, 3L)
  expect_equal(facts$bitacora$decisions_count, 1L)
  expect_equal(facts$bitacora$risks_count, 1L)
  # Ordenadas desc por occurred_at: la mas reciente encabeza.
  expect_equal(facts$bitacora$last_entry_title, "Nota C")
})

test_that("facts.monitoreo despacha KPIs por familia (territorial vs generico)", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))

  session_set(sid, "monitoreo_config", list(monitoreo_profile = list(family = "territorial")))
  session_set(sid, "monitoreo_snapshot", list(dashboard = list(territorial_reports = list(kpis = list(
    total_respuestas = 100L, validas = 80L, efectivas = 80L, meta = 200L, avance_pct = 40,
    revision = 5L, geo_no_defendible = 2L
  )))))
  mon_t <- .project_overview_payload(sid)$facts$monitoreo
  expect_equal(mon_t$family, "territorial")
  expect_equal(mon_t$collected, 100L)
  # Numerador = las efectivas (80, en observacion incluidas: el motor ya las
  # cuenta en `validas`), el mismo criterio que avance_pct (80/200 = 40 %). Las
  # en observacion (5) van ademas como alerta (Gonzalo, 2026-11-02).
  expect_equal(mon_t$valid, 80L)
  expect_equal(mon_t$valid_label, "efectivas")
  expect_equal(mon_t$avance_pct, 40)
  expect_equal(mon_t$avance_pct, round(100 * mon_t$valid / mon_t$target, 1))
  # Alertas = casos en revision, sin sumar el eje geo (ver
  # test-monitoreo-overview-facts.R).
  expect_equal(mon_t$alerts, 5L)

  # Un `avance_pct` de otro numerador no se cuela: la tarjeta decía «1,283 de
  # 1,200, meta cumplida» con «86 % avance de meta» (auditoría visual, 4 nov).
  session_set(sid, "monitoreo_snapshot", list(dashboard = list(territorial_reports = list(kpis = list(
    total_respuestas = 1693L, validas = 1283L, efectivas = 1283L, meta = 1200L, avance_pct = 86,
    revision = 89L
  )))))
  mon_d <- .project_overview_payload(sid)$facts$monitoreo
  expect_equal(mon_d$avance_pct, round(100 * 1283 / 1200, 1))

  # Telefonico sin modelo de efectividad todavia: se degrada a un conteo
  # honesto (cuantas respuestas hay) en vez de publicar el avance del bloque
  # generico, que divide filas crudas entre objetivo_total.
  session_set(sid, "monitoreo_config", list(monitoreo_profile = list(family = "telefonico")))
  session_set(sid, "monitoreo_snapshot", list(dashboard = list(kpis = list(
    total = 50L, valid = 45L, target = 100L, avance_pct = 45, inconsistencies = 3L
  ))))
  mon_g <- .project_overview_payload(sid)$facts$monitoreo
  expect_equal(mon_g$family, "telefonico")
  expect_equal(mon_g$collected, 50L)
  expect_equal(mon_g$alerts, 3L)
  expect_equal(mon_g$avance_pct, -1)
  expect_equal(mon_g$valid, 0L)
})

test_that("facts.calc detecta modo aulas y lee el summary data.frame", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "calc_muestra_aulas_selection", list(
    summary = data.frame(
      metric = c("n_aulas_m1", "unique_students_covered"),
      value = c("12", "480"),
      stringsAsFactors = FALSE
    ),
    selection = data.frame(faculty = c("Ingenieria", "Derecho", "Ingenieria"), stringsAsFactors = FALSE)
  ))

  calc <- .project_overview_payload(sid)$facts$calc
  expect_equal(calc$mode, "aulas")
  expect_equal(calc$aulas_titulares, 12L)
  expect_equal(calc$students_covered, 480L)
  expect_equal(calc$faculties_count, 2L)
})

test_that("facts de campo/formulario/dashboard se extraen de sus claves de sesion", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))

  session_set(sid, "hojas_ruta_active_phase", "field")
  session_set(sid, "hojas_ruta_config", list(territorios = list("150101", "150102"), n_objetivo = 300L))
  session_set(sid, "hojas_ruta_workspace_outputs", list(
    sample = list(n_blocks = 25L, total_entrevistas = 300L, n_replacement_blocks = 10L),
    quota = list(total_asignado = 300L)
  ))
  session_set(sid, "hojas_ruta_runs", list(pilot = list(role = "pilot"), field = list(role = "field")))

  session_set(sid, "monitoreo_aulas_plan", list(
    list(wave = "M1", link = "http://a", faculty = "Ing", eligible_n = 30),
    list(wave = "M1", link = "", faculty = "Der", eligible_n = 25),
    list(wave = "R1", sample_role = "chain_reserve", link = "http://c", faculty = "Ing", eligible_n = 0)
  ))

  session_set(sid, "xlsform_state", list(
    source = list(kind = "surveymonkey"),
    workbook = list(
      survey = list(
        columns = list("type", "name", "label"),
        rows = list(
          list("begin_group", "g1", "Grupo"),
          list("select_one si_no", "p1", "Pregunta 1"),
          list("text", "p2", "Nombre"),
          list("end_group", "", "")
        )
      ),
      choices = list(
        columns = list("list_name", "name", "label"),
        rows = list(list("si_no", "1", "Si"), list("si_no", "0", "No"))
      )
    )
  ))

  session_set(sid, "dashboard_curacion", list(confirmed = TRUE, exclude_vars = list("v1", "v2")))
  session_set(sid, "dashboard_source", list(n_filas = 500L))
  session_set(sid, "dashboard_config", list(last_deploy = list(published_at = "2026-07-05T10:00:00Z")))

  facts <- .project_overview_payload(sid)$facts

  expect_equal(facts$hojas$phase, "field")
  expect_equal(facts$hojas$districts_count, 2L)
  expect_equal(facts$hojas$blocks_count, 25L)
  expect_equal(facts$hojas$interviews_count, 300L)
  expect_true(facts$hojas$from_pilot)

  expect_equal(facts$`material-campo`$titulares, 2L)
  expect_equal(facts$`material-campo`$with_link, 1L)   # solo titulares con enlace
  expect_equal(facts$`material-campo`$without_link, 1L)
  expect_equal(facts$`material-campo`$faculties_count, 2L)

  expect_equal(facts$editor$source_kind, "surveymonkey")
  expect_equal(facts$editor$questions_count, 2L)
  expect_equal(facts$editor$sections_count, 1L)
  expect_equal(facts$editor$catalogs_count, 1L)

  # El tablero anterior ya no se cuenta (ADR 0159): solo el tablero, que sin guardar está en cero.
  expect_identical(names(facts$dashboard), "tablero")
  expect_equal(facts$dashboard$tablero$paginas, 0L)
  expect_equal(facts$dashboard$tablero$enlaces, 0L)
})

test_that("facts del dashboard cuentan el tablero: páginas, bloques, recorridos y enlaces", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "dashboard_tablero", list(
    schema = "tablero/v1", revision = 7L,
    cortes = list(variables = list("sexo", "turno")),
    paginas = list(
      list(id = "p1", nombre = "Resumen", bloques = list(list(id = "b1"), list(id = "b2"), list(id = "b3"))),
      list(id = "p2", nombre = "Gestión", bloques = list(list(id = "b4")))
    ),
    recorridos = list(list(id = "r1"))
  ))
  session_set(sid, "tablero_enlaces", list(
    list(nombre = "viejo-abc123", publicado_en = "2026-11-02T10:00:00Z", revision_publicada = 4L),
    list(nombre = "nuevo-def456", publicado_en = "2026-12-01T10:00:00Z", revision_publicada = 6L)
  ))
  t <- .overview_facts(session_get(sid))$dashboard$tablero
  expect_equal(t$revision, 7L)
  expect_equal(t$paginas, 2L)
  expect_equal(t$bloques, 4L)
  expect_equal(t$recorridos, 1L)
  expect_equal(t$filtros, 2L)
  expect_equal(t$enlaces, 2L)
  expect_equal(t$publicado_en, "2026-12-01T10:00:00Z")
  expect_equal(t$revision_publicada, 6L)
})

test_that("overview de proyecto reporta madurez 'in_progress' con trabajo real", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", file.path(tempdir(), "Estudio de prueba.pulso"))
  session_set(sid, "calc_muestra_estudio", list(
    titulo = "Título del diseño en Cálculo",
    contexto = list(cliente = "Cliente"),
    componentes = list(
      list(actor = "estudiantes", resultado = list(n_objetivo = 200L))
    )
  ))
  session_set(sid, "monitoreo_snapshot", list(synced_at = "2026-07-01T10:00:00Z"))

  overview <- .project_overview_payload(sid)

  expect_equal(overview$maturity$level, "in_progress")
  expect_true(overview$maturity$has_any_work)
  expect_equal(overview$metrics$sample_target_n, 200L)
  expect_equal(overview$metrics$monitoreo_last_cut, "2026-07-01T10:00:00Z")
  # Sin identidad declarada en el Planner, el Home nombra el proyecto por su
  # archivo y no por el título de Cálculo (ADR 0123 §5).
  expect_equal(overview$project$name, "Estudio de prueba")
  expect_equal(overview$project$client, "")
  .planner_declarar(sid, "estudio", list(nombre = "Percepción del servicio", cliente = "Cliente"), 0L)
  overview <- .project_overview_payload(sid)
  expect_equal(overview$project$name, "Percepción del servicio")
  expect_equal(overview$project$client, "Cliente")
})

test_that("overview deriva el nombre del proyecto del .pulso cuando el titulo es sentinel o vacio", {
  # Titulo real del estudio: se respeta tal cual.
  expect_equal(
    .overview_project_name(list(title = "Encuesta ACNUR 2026"), "/x/y/HSVG2026.pulso"),
    "Encuesta ACNUR 2026"
  )
  # Sentinel por defecto: deriva del nombre del archivo .pulso.
  expect_equal(
    .overview_project_name(list(title = "Estudio sin título"), "/ruta/al/HSVG2026.pulso"),
    "HSVG2026"
  )
  # Titulo vacio + ruta estilo Windows con backslashes.
  expect_equal(
    .overview_project_name(list(title = ""), "C:\\Users\\me\\Padron 2026.pulso"),
    "Padron 2026"
  )
  # Sin titulo ni ruta: cae al sentinel.
  expect_equal(.overview_project_name(list(), ""), "Estudio sin título")
})

test_that("facts.editor lee el instrumento vinculado y no el borrador del editor", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))

  # Caso real (ACNUR ACG): el estudio tiene un instrumento vinculado de decenas
  # de preguntas y el borrador del editor esta practicamente vacio. La tarjeta
  # decia "1 pregunta" para un cuestionario de 100 variables.
  session_set(sid, "xlsform_state", list(workbook = list(
    survey = list(
      columns = list("type", "name"),
      rows = list(list("text", "unica_del_borrador"))
    ),
    choices = list(columns = list("list_name"), rows = list(list("si_no")))
  )))
  session_set(sid, "rp_inst", list(
    survey = data.frame(
      type = c("begin_group", "text", "select_one", "integer", "end_group", "note"),
      name = c("grupo", "p1", "p2", "p3", "", "aviso"),
      stringsAsFactors = FALSE
    ),
    choices = data.frame(
      list_name = c("sexo", "sexo", "edad"),
      stringsAsFactors = FALSE
    )
  ))

  editor <- .project_overview_payload(sid)$facts$editor
  # La nota no se le pregunta a nadie: 3 preguntas, como en la cabecera del editor.
  expect_equal(editor$questions_count, 3L)
  expect_equal(editor$sections_count, 1L)
  expect_equal(editor$catalogs_count, 2L)
  expect_equal(editor$instruments_count, 1L)
})

test_that("sin instrumento vinculado, facts.editor sigue leyendo el borrador", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "xlsform_state", list(
    source = list(kind = "xlsform"),
    workbook = list(
      survey = list(
        columns = list("type", "name"),
        rows = list(list("text", "p1"), list("text", "p2"), list("begin_group", "g"))
      ),
      choices = list(columns = list("list_name"), rows = list(list("si_no")))
    )
  ))
  editor <- .project_overview_payload(sid)$facts$editor
  expect_equal(editor$questions_count, 2L)
  expect_equal(editor$sections_count, 1L)
  expect_equal(editor$instruments_count, 0L)
})

test_that("facts.editor no cuenta notas, cálculos ni datos automáticos como preguntas", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "xlsform_state", list(
    source = list(kind = "xlsform"),
    workbook = list(
      survey = list(
        columns = list("type", "name"),
        rows = list(
          list("start", "inicio"), list("end", "fin"), list("note", "saludo"),
          list("text", "p1"), list("select_one si_no", "p2"), list("calculate", "total"),
          list("hidden", "origen"), list("integer", "p3")
        )
      ),
      choices = list(columns = list("list_name"), rows = list(list("si_no")))
    )
  ))
  expect_equal(.project_overview_payload(sid)$facts$editor$questions_count, 3L)
})

test_that("Hojas de ruta aplica a todo territorial, también por cuotas, y no a otro tipo (ADR 0125 §2)", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  antes <- .project_overview_payload(sid)
  expect_true(antes$facts$hojas$aplica)  # sin perfiles en el Planner no se sabe: aplica
  .planner_declarar(sid, "perfiles", list(list(tipo = "territorial", seleccion = "conveniencia")), 0L)
  expect_true(.project_overview_payload(sid)$facts$hojas$aplica)
  .planner_declarar(sid, "perfiles", list(list(tipo = "telefonico")), 1L)
  o <- .project_overview_payload(sid)
  expect_false(o$facts$hojas$aplica)
  hr <- Filter(function(m) identical(m$id, "hojas-ruta"), o$modules)
  if (length(hr)) expect_false(hr[[1]]$aplica)
  expect_identical(o$maturity$total_count, antes$maturity$total_count - length(hr))
  expect_false(any(grepl("hojas-ruta", vapply(o$next_actions, function(a) as.character(a$id %||% a$module %||% ""), ""))))
  .planner_declarar(sid, "perfiles", list(list(tipo = "territorial", seleccion = "ump_aleatoria")), 2L)
  expect_true(.project_overview_payload(sid)$facts$hojas$aplica)
})

test_that("la tarjeta de Cálculo cuenta un público por componente aunque compartan categoría", {
  s <- list(calc_muestra_estudio = list(componentes = list(
    list(actor = "Estudiantes de pregrado", actor_categoria = "estudiantes", tecnica = "censo"),
    list(actor = "Estudiantes de posgrado", actor_categoria = "estudiantes", tecnica = "censo"),
    list(actor = "", actor_categoria = "docentes", tecnica = "censo")
  )))
  expect_identical(.overview_calc_facts(s)$actors_count, 3L)
  expect_true(.overview_calc_facts(s)$censal)
})

test_that("abrir Hojas de ruta no la da por hecha", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  estado_de <- function() {
    nodo <- Filter(function(m) identical(m$id, "hojas-ruta"), .project_overview_payload(sid)$modules)
    nodo[[1]]$state
  }
  # La configuración inicial que guarda el módulo al abrirse.
  session_set(sid, "hojas_ruta_config", list(territorios = list(), n_objetivo = 120L))
  session_set(sid, "hojas_ruta_workspace_outputs", list(quota = list(total_asignado = 0L)))
  expect_equal(estado_de(), "pending")
  session_set(sid, "hojas_ruta_config", list(territorios = list("150101"), n_objetivo = 120L))
  expect_equal(estado_de(), "active")
  session_set(sid, "hojas_ruta_workspace_outputs", list(sample = list(n_blocks = 25L)))
  expect_equal(estado_de(), "ready")
})

test_that("cada estudio lleva su identificador y una copia recibe otro", {
  skip_if_not_installed("zip")
  dir <- withr::local_tempdir()
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  id <- function() .project_overview_payload(sid)$project$study_id
  expect_equal(id(), "")
  a <- file.path(dir, "a.pulso")
  build_pulso(sid, a, allow_empty_overwrite = TRUE)
  primero <- id()
  expect_true(nzchar(primero))
  build_pulso(sid, a, allow_empty_overwrite = TRUE)
  expect_equal(id(), primero)
  # Viaja en el archivo: el mismo .pulso con otro nombre sigue siendo el mismo estudio.
  movido <- file.path(dir, "movido.pulso")
  file.copy(a, movido)
  abierto <- load_pulso(movido)
  on.exit(session_delete(abierto$session_id), add = TRUE)
  expect_equal(.project_overview_payload(abierto$session_id)$project$study_id, primero)
  build_pulso(sid, file.path(dir, "b.pulso"), allow_empty_overwrite = TRUE)
  expect_false(identical(id(), primero))
  # Guardado antes de existir el identificador: el de su ruta, estable al guardar.
  session_set(sid, "project_id", NULL)
  de_ruta <- id()
  build_pulso(sid, file.path(dir, "b.pulso"), allow_empty_overwrite = TRUE)
  expect_equal(id(), de_ruta)
})
