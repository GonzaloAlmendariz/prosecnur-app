# ADR 0146: persistencia del histórico con varios estudios, contrato HTTP de
# sus rutas y los defectos 2 y 3 de la sección Consecuencias.
# El motor puro está en test-calc-muestra-historico-estudios.R.

# Libro de asistencia sintético por curso-horario, el mismo formato que lee
# `calc_muestra_asistencia_referencia` (D-6 a). `tasa` mueve las válidas para
# que dos libros no tengan el mismo agregado.
.hp_tabla <- function(tasa = 0.6, n = 14L, desde = 1L) {
  filas <- seq_len(n)
  matriculados <- 30L + (filas %% 3L)
  validas <- as.integer(round(30 * tasa))
  data.frame(
    curso_horario = sprintf("CH-%03d", desde + filas - 1L),
    estado_aplicacion = "APLICADA",
    matriculados = matriculados,
    asistieron = 26L,
    enviadas = validas + 1L,
    validas = validas,
    no_respondieron = 2L,
    rango_horario = "Manana",
    facultad = ifelse(filas %% 2L == 0L, "DERECHO", "Psicología"),
    tipo_sesion = "Teorica",
    elegibles = 30L,
    cadena = desde + filas - 1L,
    posicion = 1L,
    stringsAsFactors = FALSE
  )
}

.hp_subir_libro <- function(sid, nombre, tabla, hoja = "Hoja1") {
  ruta <- tempfile(fileext = ".xlsx")
  on.exit(unlink(ruta), add = TRUE)
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, hoja)
  openxlsx::writeData(wb, hoja, tabla)
  openxlsx::saveWorkbook(wb, ruta, overwrite = TRUE)
  save_upload(sid, "data", nombre, readBin(ruta, "raw", file.info(ruta)$size))
}

.hp_router <- function() {
  pr <- plumber::pr() |> plumber::pr_set_serializer(.api_serializer())
  pr <- mount_calc_muestra(pr)
  mount_calc_muestra_historico(pr)
}

.hp_estudio <- function(id, tasa, file_id, desde = 1L) {
  filas <- lapply(seq_len(14L), function(i) list(
    cadena = as.integer(desde + i - 1L), facultad = "DERECHO",
    escalones = list(list(estado = "aplicado", efectivas = 30 * tasa, elegibles = 30))
  ))
  calc_muestra_historico_nuevo_estudio(
    referencia_asistencia = list(
      schema = "calc_muestra_referencia_asistencia_v2",
      owner = "estudio_historico_externo",
      estudio = list(id = id, label = id, periodo = "", fuente = ""),
      cobertura = list(columnas_glosario = list("elegibles", "cadena")),
      global = list(tasa = 1.5, k = 14L),
      cadenas_reemplazo = list(filas = filas),
      # Contaminante: el saneo del guardado tiene que retirarlo.
      rows = data.frame(classroom_id = "CH-001", stringsAsFactors = FALSE)
    ),
    nombre = id, anio = 2024L,
    archivo = list(file_id = file_id, file_name = paste0(id, ".xlsx"), sheet_name = "Hoja1"),
    id = id
  )
}

test_that("session_schema censa la clave nueva y corrige la descripcion de la referencia", {
  censo <- session_schema()
  expect_true("calc_muestra_estudios_anteriores" %in% censo$clave)
  fila <- censo[censo$clave == "calc_muestra_estudios_anteriores", ]
  expect_identical(fila$categoria, "persistible")
  vieja <- censo[censo$clave == "calc_muestra_referencia_asistencia", ]
  expect_false(grepl("no viaja", vieja$nota, fixed = TRUE))
})

test_that("la app declara la capacidad estudios_anteriores", {
  expect_true("estudios_anteriores" %in% names(PULSO_CAPACIDADES))
})

test_that("los archivos de varios estudios viajan en files/ del .pulso y cada agregado se sanea", {
  skip_if_not_installed("zip")
  sid <- session_create()
  loaded_sid <- NULL
  pulso <- tempfile(fileext = ".pulso")
  on.exit({
    unlink(pulso, force = TRUE)
    session_delete(sid)
    if (!is.null(loaded_sid)) session_delete(loaded_sid)
  }, add = TRUE)
  f1 <- save_upload(sid, "data", "historico_2023.xlsx", as.raw(c(0x50, 0x4B, 0x03, 0x04, 1)))
  f2 <- save_upload(sid, "data", "historico_2024.xlsx", as.raw(c(0x50, 0x4B, 0x03, 0x04, 2)))
  estado <- calc_muestra_historico_estado_vacio()
  estado <- calc_muestra_historico_agregar(estado, .hp_estudio("E23", 0.6, f1$file_id, 1L))
  estado <- calc_muestra_historico_agregar(estado, .hp_estudio("E24", 0.5, f2$file_id, 100L))
  calc_muestra_historico_aplicar(sid, estado)

  build_pulso(sid, pulso, project_name = "Histórico con dos estudios")
  entradas <- zip::zip_list(pulso)$filename
  expect_true(any(grepl(f1$file_id, entradas, fixed = TRUE)))
  expect_true(any(grepl(f2$file_id, entradas, fixed = TRUE)))
  dir_manifest <- tempfile()
  utils::unzip(pulso, files = "manifest.json", exdir = dir_manifest)
  manifest <- jsonlite::fromJSON(file.path(dir_manifest, "manifest.json"), simplifyVector = FALSE)
  expect_identical(manifest$requiere$estudios_anteriores, "calc_muestra_estudios_anteriores/v1")

  loaded <- load_pulso(pulso)
  loaded_sid <- loaded$session_id
  restored <- session_get(loaded_sid)
  expect_true(all(c(f1$file_id, f2$file_id) %in% names(restored$files)))
  lista <- restored$calc_muestra_estudios_anteriores
  expect_length(lista$estudios, 2L)
  expect_identical(lista$referencia_id, "E23")
  for (e in lista$estudios) {
    expect_null(e$referencia_asistencia$rows)
    # Tasas imposibles migradas al abrir, estudio por estudio.
    expect_true(is.na(e$referencia_asistencia$global$tasa))
  }
  expect_false(isTRUE(restored$project_dirty))
})

test_that("un .pulso con una sola referencia vieja abre con la lista migrada y sin marcar cambios", {
  skip_if_not_installed("zip")
  sid <- session_create()
  loaded_sid <- NULL
  pulso <- tempfile(fileext = ".pulso")
  on.exit({
    unlink(pulso, force = TRUE)
    session_delete(sid)
    if (!is.null(loaded_sid)) session_delete(loaded_sid)
  }, add = TRUE)
  ref <- .hp_estudio("E25", 0.6, "sin-archivo")$referencia_asistencia
  ref$rows <- NULL
  session_set(sid, "calc_muestra_referencia_asistencia", ref)
  build_pulso(sid, pulso, project_name = "Referencia vieja")
  loaded <- load_pulso(pulso)
  loaded_sid <- loaded$session_id
  restored <- session_get(loaded_sid)
  lista <- restored$calc_muestra_estudios_anteriores
  expect_length(lista$estudios, 1L)
  expect_identical(lista$referencia_id, "E25")
  expect_false(isTRUE(restored$project_dirty))
})

test_that("contrato HTTP de las rutas del historico", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .hp_router()
  llamar <- function(method, path, body = NULL) {
    .cmail_fx_call(pr, sid, method, path, if (is.null(body)) "" else .cmail_fx_json(body))
  }

  vacio <- llamar("GET", "/api/calc-muestra/historico")
  expect_identical(vacio$status, 200L, info = vacio$raw)
  expect_true(isTRUE(vacio$body$ok))
  expect_length(vacio$body$historico$estudios, 0L)

  f1 <- .hp_subir_libro(sid, "hist2023.xlsx", .hp_tabla(0.6, desde = 1L))
  f2 <- .hp_subir_libro(sid, "hist2024.xlsx", .hp_tabla(0.5, desde = 100L))

  sin_nombre <- llamar("POST", "/api/calc-muestra/historico/estudios",
                       list(archivo_file_id = f1$file_id, archivo_sheet = "Hoja1"))
  expect_identical(sin_nombre$status, 400L)
  expect_identical(sin_nombre$body$error$code, "E_CALC_MUESTRA_HISTORICO_INPUT")
  mal_anio <- llamar("POST", "/api/calc-muestra/historico/estudios",
                     list(archivo_file_id = f1$file_id, archivo_sheet = "Hoja1",
                          nombre = "HSVG", anio = "dos mil"))
  expect_identical(mal_anio$status, 400L)
  expect_identical(mal_anio$body$error$code, "E_CALC_MUESTRA_HISTORICO_INPUT")

  uno <- llamar("POST", "/api/calc-muestra/historico/estudios",
                list(archivo_file_id = f1$file_id, archivo_sheet = "Hoja1",
                     nombre = "HSVG 2023", anio = 2023))
  expect_identical(uno$status, 200L, info = uno$raw)
  expect_length(uno$body$historico$estudios, 1L)
  id1 <- uno$body$historico$estudios[[1]]$id
  expect_identical(uno$body$historico$referencia_id, id1)
  expect_true(isTRUE(uno$body$historico$estudios[[1]]$es_referencia))
  expect_identical(uno$body$historico$estudios[[1]]$anio, 2023L)
  # La copia vieja la escribe el motor nuevo (D-4 a).
  expect_identical(uno$body$state$referencia_asistencia$estudio$label, "HSVG 2023")
  # D-5 b: el resumen no trae agregados.
  expect_null(uno$body$historico$estudios[[1]]$referencia_asistencia)

  repetido <- llamar("POST", "/api/calc-muestra/historico/estudios",
                     list(archivo_file_id = f1$file_id, archivo_sheet = "Hoja1",
                          nombre = "Otra vez", anio = 2023))
  expect_identical(repetido$status, 409L)
  expect_identical(repetido$body$error$code, "E_CALC_MUESTRA_HISTORICO_DUPLICADO")

  dos <- llamar("POST", "/api/calc-muestra/historico/estudios",
                list(archivo_file_id = f2$file_id, archivo_sheet = "Hoja1",
                     nombre = "HSVG 2024", anio = 2024))
  expect_identical(dos$status, 200L, info = dos$raw)
  expect_length(dos$body$historico$estudios, 2L)
  id2 <- dos$body$historico$estudios[[2]]$id
  expect_identical(dos$body$historico$referencia_id, id1)

  en_uso <- llamar("DELETE", paste0("/api/calc-muestra/historico/estudios/", id1))
  expect_identical(en_uso$status, 409L)
  expect_identical(en_uso$body$error$code, "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO")

  ref <- llamar("POST", "/api/calc-muestra/historico/referencia", list(estudio_id = id2))
  expect_identical(ref$status, 200L, info = ref$raw)
  expect_identical(ref$body$historico$referencia_id, id2)
  expect_identical(ref$body$state$referencia_asistencia$estudio$label, "HSVG 2024")
  no_existe <- llamar("POST", "/api/calc-muestra/historico/referencia", list(estudio_id = "zzz"))
  expect_identical(no_existe$status, 404L)
  expect_identical(no_existe$body$error$code, "E_CALC_MUESTRA_HISTORICO_NO_EXISTE")

  mal_modo <- llamar("POST", "/api/calc-muestra/historico/efectividad", list(modo = "media"))
  expect_identical(mal_modo$status, 400L)
  expect_identical(mal_modo$body$error$code, "E_CALC_MUESTRA_HISTORICO_MODO")
  pro <- llamar("POST", "/api/calc-muestra/historico/efectividad", list(modo = "promedio"))
  expect_identical(pro$status, 200L, info = pro$raw)
  expect_identical(pro$body$historico$efectividad_modo, "promedio")
  epf <- pro$body$historico$efectividad_por_facultad
  expect_true(length(epf$facultades) >= 2L)

  detalle <- llamar("GET", paste0("/api/calc-muestra/historico/estudios/", id1))
  expect_identical(detalle$status, 200L, info = detalle$raw)
  expect_identical(detalle$body$estudio$referencia_asistencia$schema,
                   "calc_muestra_referencia_asistencia_v2")
  falta <- llamar("GET", "/api/calc-muestra/historico/estudios/zzz")
  expect_identical(falta$status, 404L)

  quitado <- llamar("DELETE", paste0("/api/calc-muestra/historico/estudios/", id1))
  expect_identical(quitado$status, 200L, info = quitado$raw)
  expect_length(quitado$body$historico$estudios, 1L)

  state <- llamar("GET", "/api/calc-muestra/state")
  expect_identical(state$status, 200L)
  expect_length(state$body$historico$estudios, 1L)
  expect_identical(state$body$historico$referencia_id, id2)
})

test_that("la ruta vieja de referencia reemplaza al estudio de referencia o lo agrega", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .hp_router()
  llamar <- function(method, path, body = NULL) {
    .cmail_fx_call(pr, sid, method, path, if (is.null(body)) "" else .cmail_fx_json(body))
  }
  f1 <- .hp_subir_libro(sid, "hist2023.xlsx", .hp_tabla(0.6, desde = 1L))
  f2 <- .hp_subir_libro(sid, "hist2024.xlsx", .hp_tabla(0.5, desde = 100L))
  primera <- llamar("POST", "/api/calc-muestra/asistencia/referencia", list(
    referencia_asistencia_file_id = f1$file_id, referencia_asistencia_sheet = "Hoja1",
    estudio = list(id = "e-compat", label = "Compat", periodo = "2023-II")
  ))
  expect_identical(primera$status, 200L, info = primera$raw)
  lista <- primera$body$state$historico
  expect_length(lista$estudios, 1L)
  expect_identical(lista$referencia_id, "e-compat")
  segunda <- llamar("POST", "/api/calc-muestra/asistencia/referencia", list(
    referencia_asistencia_file_id = f2$file_id, referencia_asistencia_sheet = "Hoja1",
    estudio = list(id = "e-compat", label = "Compat 2", periodo = "2024-II")
  ))
  expect_identical(segunda$status, 200L, info = segunda$raw)
  lista <- segunda$body$state$historico
  expect_length(lista$estudios, 1L)
  expect_identical(lista$referencia_id, "e-compat")
  expect_identical(lista$estudios[[1]]$archivo$file_id, f2$file_id)

  # Un reemplazo que duplica a otro estudio da 409 y no escribe el workspace:
  # workspace y referencia se escriben juntos o no se escriben.
  f3 <- .hp_subir_libro(sid, "hist2025.xlsx", .hp_tabla(0.4, desde = 200L))
  otro <- llamar("POST", "/api/calc-muestra/historico/estudios",
                 list(archivo_file_id = f3$file_id, archivo_sheet = "Hoja1", nombre = "Otro", anio = 2025))
  expect_identical(otro$status, 200L, info = otro$raw)
  antes <- session_get(sid)$calc_muestra_estudio
  dup <- llamar("POST", "/api/calc-muestra/asistencia/referencia", list(
    referencia_asistencia_file_id = f3$file_id, referencia_asistencia_sheet = "Hoja1",
    estudio = list(id = "e-compat", label = "Compat 3", periodo = "2025-II"),
    workspace = list(notas_diseno = "no debe quedar")
  ))
  expect_identical(dup$status, 409L)
  expect_identical(dup$body$error$code, "E_CALC_MUESTRA_HISTORICO_DUPLICADO")
  expect_identical(session_get(sid)$calc_muestra_estudio, antes)
})

test_that("defecto 2: los grupos de tamano del workspace llegan al lector del historico", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .hp_router()
  tabla <- .hp_tabla(0.6)
  r <- .cmail_fx_call(pr, sid, "POST", "/api/calc-muestra/asistencia/referencia", .cmail_fx_json(list(
    referencia_asistencia = lapply(seq_len(nrow(tabla)), function(i) as.list(tabla[i, ])),
    workspace = list(aulas_config = list(
      usar_grupos_tamano = TRUE,
      grupos_tamano = list(
        list(id = "G1", label = "Hasta 30", min = 0, max = 30),
        list(id = "G2", label = "Más de 30", min = 31, max = 999)
      )
    ))
  )))
  expect_identical(r$status, 200L, info = substr(r$raw, 1, 400))
  claves <- vapply(r$body$referencia_asistencia$dimensiones, function(d) d$dimension_key, "")
  expect_true("tamano" %in% claves)
})

test_that("defecto 3: filtros_corte sobrevive a la lista blanca del binding", {
  filtros <- list(list(id = "consent", etiqueta = "Consentimiento", columna = "corte_consent",
                       condicion = "== 0", clase = "rechazo"))
  ws <- calc_muestra_normalize_estudio(list(workspace = list(source_bindings = list(list(
    role = "referencia_asistencia", label = "Referencia", file_id = "f1",
    filtros_corte = filtros
  )))))$workspace
  expect_identical(ws$source_bindings[[1]]$filtros_corte, filtros)
})

test_that("D: un .pulso con un solo estudio anterior ya exige la capacidad estudios_anteriores", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  estado <- calc_muestra_historico_agregar(calc_muestra_historico_estado_vacio(),
                                           .hp_estudio("E23", 0.6, "f-uno", 1L))
  calc_muestra_historico_aplicar(sid, estado)
  requiere <- .pulso_requiere_de(session_get(sid))
  expect_identical(requiere$estudios_anteriores, "calc_muestra_estudios_anteriores/v1")
  # Sin estudios no se exige nada.
  expect_null(.pulso_requiere_de(list())$estudios_anteriores)
})

test_that("G: POST /historico/equivalencias fija la tabla de un estudio contra el marco vigente", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .hp_router()
  llamar <- function(method, path, body = NULL) {
    .cmail_fx_call(pr, sid, method, path, if (is.null(body)) "" else .cmail_fx_json(body))
  }
  estado <- calc_muestra_historico_agregar(calc_muestra_historico_estado_vacio(),
                                           .hp_estudio("E23", 0.6, "f-uno", 1L))
  calc_muestra_historico_aplicar(sid, estado)
  session_set(sid, "calc_muestra_aulas_frame", list(
    config = list(), aula_frame = data.frame(faculty = c("Ciencias Jurídicas", "Medicina"),
                                             eligible_n = 30, stringsAsFactors = FALSE)))
  ok <- llamar("POST", "/api/calc-muestra/historico/equivalencias", list(
    estudio_id = "E23",
    equivalencias = list(list(facultad_origen = "DERECHO", facultad_marco = "Ciencias Jurídicas"))
  ))
  expect_identical(ok$status, 200L, info = ok$raw)
  expect_true(isTRUE(ok$body$ok))
  expect_length(ok$body$historico$equivalencias, 1L)
  claves <- vapply(ok$body$historico$efectividad_por_facultad$facultades, function(f) f$clave, "")
  cj <- ok$body$historico$efectividad_por_facultad$facultades[[which(claves == "ciencias_juridicas")]]
  expect_identical(cj$usa$k, 14L)
  expect_false(is.null(ok$body$state))

  fuera <- llamar("POST", "/api/calc-muestra/historico/equivalencias", list(
    estudio_id = "E23",
    equivalencias = list(list(facultad_origen = "DERECHO", facultad_marco = "Arquitectura"))
  ))
  expect_identical(fuera$status, 400L)
  expect_identical(fuera$body$error$code, "E_CALC_MUESTRA_HISTORICO_INPUT")
  expect_match(fuera$body$error$message, "Arquitectura", fixed = TRUE)

  falta <- llamar("POST", "/api/calc-muestra/historico/equivalencias", list(
    estudio_id = "zzz", equivalencias = list()))
  expect_identical(falta$status, 404L)
  expect_identical(falta$body$error$code, "E_CALC_MUESTRA_HISTORICO_NO_EXISTE")
})

test_that("H: GET /historico responde sin state", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  r <- .cmail_fx_call(.hp_router(), sid, "GET", "/api/calc-muestra/historico")
  expect_identical(r$status, 200L)
  expect_setequal(names(r$body), c("ok", "historico"))
  expect_null(r$body$state)
})

# --- Ronda 4: la ruta de construir el marco -------------------------------------

.hp_base_madre <- function() {
  n <- 84L
  base <- data.frame(
    student_id = paste0("s", seq_len(n)),
    aula_id = rep(paste0("A", 1:12), each = 7),
    curso_id = rep(paste0("C", 1:12), each = 7),
    curso = rep(paste("Curso", 1:12), each = 7),
    horario = rep(c("manana", "tarde"), length.out = n),
    facultad = rep(c("DERECHO", "MEDICINA"), each = n / 2),
    programa = "P1", sexo = rep(c("F", "M"), length.out = n), edad = 20,
    condicion = "regular", nivel = "pregrado", modalidad = "presencial",
    stringsAsFactors = FALSE
  )
  lapply(seq_len(nrow(base)), function(i) as.list(base[i, ]))
}

.hp_cfg_marco <- function(efectividad = NULL) {
  cfg <- list(filters = list(min_eligible_per_class = 1L))
  if (!is.null(efectividad)) cfg$efectividad <- efectividad
  cfg
}

.hp_estudio_fac <- function(id, tasa, desde) {
  filas <- lapply(seq_len(14L), function(i) list(
    cadena = as.integer(desde + i), facultad = "DERECHO",
    escalones = list(list(estado = "aplicado", efectivas = 30 * tasa, elegibles = 30))))
  calc_muestra_historico_nuevo_estudio(
    referencia_asistencia = list(schema = "calc_muestra_referencia_asistencia_v2",
                                 estudio = list(id = id, label = id, periodo = ""),
                                 cobertura = list(columnas_glosario = list("elegibles")),
                                 cadenas_reemplazo = list(filas = filas)),
    nombre = id, archivo = list(file_id = paste0("f-", id)), id = id)
}

.hp_construir <- function(pr, sid, config = NULL) {
  body <- list(base_madre = .hp_base_madre())
  if (!is.null(config)) body$config <- config
  .cmail_fx_call(pr, sid, "POST", "/api/calc-muestra/marco/construir", .cmail_fx_json(body))
}

.hp_f_derecho <- function(sid) {
  s <- session_get(sid)
  pf <- s$calc_muestra_aulas_frame$config$efectividad$por_facultad
  for (e in pf %||% list()) if (identical(e$clave, "derecho")) return(e$tau)
  NA_real_
}

test_that("R4-2 ruta: un sello_anterior se rehace al construir, con config en el body y sin ella", {
  skip_if_not_installed("plumber")
  anterior <- list(fuente = "historico", tau_base = 1, origen = "declarado", declaracion = "sello_anterior",
                   por_facultad = list(list(facultad = "DERECHO", tau = 0.5, k = 99L, aplicar = TRUE)))
  for (con_body in c(TRUE, FALSE)) {
    sid <- session_create()
    pr <- .hp_router()
    estado <- calc_muestra_historico_agregar(calc_muestra_historico_estado_vacio(), .hp_estudio_fac("A", 0.6, 0L))
    calc_muestra_historico_aplicar(sid, estado)
    cfg <- calc_muestra_aulas_normalize_config(.hp_cfg_marco(anterior))
    session_set(sid, "calc_muestra_aulas_config", cfg)
    session_set(sid, "calc_muestra_aulas_frame", list(config = cfg,
      aula_frame = data.frame(faculty = c("DERECHO", "MEDICINA"), eligible_n = 30, stringsAsFactors = FALSE)))
    r <- .hp_construir(pr, sid, if (con_body) .hp_cfg_marco(anterior) else NULL)
    expect_identical(r$status, 200L, info = substr(r$raw, 1, 300))
    pub <- calc_muestra_historico_publicar(session_get(sid))
    expect_identical(pub$sello$estado, "vigente", info = paste("con body:", con_body))
    vigente <- pub$efectividad_por_facultad$facultades
    f_vig <- vigente[[which(vapply(vigente, `[[`, "", "clave") == "derecho")]]$usa$multiplicador
    expect_equal(.hp_f_derecho(sid), f_vig, info = paste("con body:", con_body))
    session_delete(sid)
  }
})

test_that("R4-3 ruta: un ajuste por facultad declarado en la config que manda el workspace sobrevive a construir", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .hp_router()
  calc_muestra_historico_aplicar(sid, calc_muestra_historico_agregar(
    calc_muestra_historico_estado_vacio(), .hp_estudio_fac("A", 0.6, 0L)))
  mano <- list(fuente = "historico", tau_base = 1, origen = "declarado",
               por_facultad = list(list(facultad = "DERECHO", tau = 0.5, k = 99L, aplicar = TRUE)))
  r <- .hp_construir(pr, sid, .hp_cfg_marco(mano))
  expect_identical(r$status, 200L, info = substr(r$raw, 1, 300))
  expect_equal(.hp_f_derecho(sid), 0.5)
  pub <- calc_muestra_historico_publicar(session_get(sid))
  expect_identical(pub$sello$estado, "declarado")
  expect_identical(pub$sello$declaracion, "por_facultad")
})

test_that("R4-3 ruta: cambiar la referencia y construir deja el sello vigente con la referencia nueva", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  pr <- .hp_router()
  estado <- calc_muestra_historico_agregar(calc_muestra_historico_estado_vacio(), .hp_estudio_fac("A", 0.6, 0L))
  estado <- calc_muestra_historico_agregar(estado, .hp_estudio_fac("B", 0.4, 100L))
  calc_muestra_historico_aplicar(sid, estado)
  expect_identical(.hp_construir(pr, sid)$status, 200L)
  f_a <- .hp_f_derecho(sid)
  calc_muestra_historico_aplicar(sid, calc_muestra_historico_marcar_referencia(estado, "B"))
  expect_identical(calc_muestra_historico_publicar(session_get(sid))$sello$estado, "desfasado")
  expect_identical(.hp_construir(pr, sid)$status, 200L)
  pub <- calc_muestra_historico_publicar(session_get(sid))
  expect_identical(pub$sello$estado, "vigente")
  expect_false(isTRUE(all.equal(.hp_f_derecho(sid), f_a)))
  expect_equal(.hp_f_derecho(sid), 0.4 / .cm_efectividad_rendimiento(30), tolerance = 1e-12)
})

test_that("R4-7: abrir un .pulso con tasas imposibles no convierte un sello derivado en sello_anterior", {
  skip_if_not_installed("zip")
  sid <- session_create()
  loaded_sid <- NULL
  pulso <- tempfile(fileext = ".pulso")
  on.exit({ unlink(pulso); session_delete(sid); if (!is.null(loaded_sid)) session_delete(loaded_sid) }, add = TRUE)
  est <- .hp_estudio_fac("A", 0.6, 0L)
  ref <- est$referencia_asistencia
  ref$global <- list(tasa = 1.5, k = 14L)
  session_set(sid, "calc_muestra_referencia_asistencia", ref)
  filas <- ref$cadenas_reemplazo$filas
  viejo <- calc_muestra_aulas_sello_por_facultad(filas)
  session_set(sid, "calc_muestra_aulas_config", calc_muestra_aulas_normalize_config(list(efectividad = list(
    fuente = "historico", tau_base = 1,
    por_facultad = unname(lapply(viejo, function(e) list(facultad = e$facultad, tau = e$tau, k = e$k, aplicar = TRUE)))))))
  build_pulso(sid, pulso, project_name = "Sello derivado con tasa imposible")
  loaded <- load_pulso(pulso)
  loaded_sid <- loaded$session_id
  ef <- session_get(loaded_sid)$calc_muestra_aulas_config$efectividad
  expect_true(is.na(session_get(loaded_sid)$calc_muestra_referencia_asistencia$global$tasa))
  expect_identical(ef$origen, "historico_derivado")
  expect_false(identical(ef$declaracion, "sello_anterior"))
})

test_that("R6-11: iniciar-estudio deja el workspace del modo nuevo, sin heredar el de aulas", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "calc_muestra_estudio", calc_muestra_normalize_estudio(list(
    macro_familia = "encuesta_estudiantes",
    workspace = list(frame_mode = "opinion_universitaria",
                     aulas_config = list(n_aulas = 47L),
                     source_bindings = list(list(role = "base_madre", label = "Base", file_id = "f-viejo")))
  )))
  testthat::local_mocked_bindings(.cm_familia_del_planner = function(s) "estudio_propio")
  r <- .cmail_fx_call(.hp_router(), sid, "POST", "/api/calc-muestra/iniciar-estudio", .cmail_fx_json(list(variante = "vacio")))
  expect_identical(r$status, 200L, info = substr(r$raw, 1, 300))
  ws <- session_get(sid)$calc_muestra_estudio$workspace
  expect_identical(ws$frame_mode, "marco_disponible")
  expect_length(ws$source_bindings, 0L)
  expect_false(identical(ws$aulas_config$n_aulas, 47L))
})

test_that("R7-7: iniciar-estudio con una referencia sin migrar conserva el libro y el nombre del estudio", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  f <- save_upload(sid, "data", "historico_2025.xlsx", as.raw(c(0x50, 0x4B, 0x03, 0x04, 9)))
  ref <- .hp_estudio("E25", 0.6, f$file_id)$referencia_asistencia
  ref$rows <- NULL
  ref$estudio$label <- "HSVG 2025"
  session_set(sid, "calc_muestra_referencia_asistencia", ref)
  session_set(sid, "calc_muestra_estudio", calc_muestra_normalize_estudio(list(
    macro_familia = "encuesta_estudiantes",
    workspace = list(frame_mode = "opinion_universitaria", source_bindings = list(list(
      role = "referencia_asistencia", label = "Histórico", file_id = f$file_id,
      file_name = "historico_2025.xlsx", sheet_name = "Base")))
  )))
  expect_null(session_get(sid)$calc_muestra_estudios_anteriores)
  testthat::local_mocked_bindings(.cm_familia_del_planner = function(s) "estudio_propio")
  r <- .cmail_fx_call(.hp_router(), sid, "POST", "/api/calc-muestra/iniciar-estudio", .cmail_fx_json(list(variante = "vacio")))
  expect_identical(r$status, 200L, info = substr(r$raw, 1, 300))
  s <- session_get(sid)
  expect_true(f$file_id %in% .pulso_collect_calc_muestra_fids(s))
  lista <- calc_muestra_historico_estado(s)
  expect_identical(lista$estudios[[1]]$nombre, "HSVG 2025")
  expect_identical(lista$estudios[[1]]$archivo$file_id, f$file_id)
})

test_that("R8-3: iniciar-estudio con una referencia vacia no escribe una lista vacia", {
  skip_if_not_installed("plumber")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "calc_muestra_referencia_asistencia", list())
  testthat::local_mocked_bindings(.cm_familia_del_planner = function(s) "estudio_propio")
  r <- .cmail_fx_call(.hp_router(), sid, "POST", "/api/calc-muestra/iniciar-estudio", .cmail_fx_json(list(variante = "vacio")))
  expect_identical(r$status, 200L, info = substr(r$raw, 1, 300))
  expect_null(session_get(sid)$calc_muestra_estudios_anteriores)
})
