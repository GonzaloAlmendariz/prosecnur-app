# Rutas del histórico con varios estudios (ADR 0146 punto 4). Router delgado:
# valida, lee el libro y llama al engine (calc_muestra_historico_estudios.R).
# Las rutas que cambian algo responden {ok, historico, state}. Las de lectura
# no llevan `state`: `GET /historico` responde {ok, historico} y el detalle de
# un estudio responde {ok, estudio} (D-5 b; ADR 0146, ajustes al implementar).

# Grupos de tamaño que el estudio declara en Marco. El campo del workspace es
# `aulas_config`; se leía `aulas$config`, que no existe, y los grupos nunca
# llegaban al lector (defecto 2 del ADR 0146).
.cm_historico_grupos_tamano <- function(workspace) {
  cfg <- if (is.list(workspace)) workspace$aulas_config else NULL
  if (!is.list(cfg) || !isTRUE(cfg$usar_grupos_tamano)) return(NULL)
  cfg$grupos_tamano
}

# Lee un libro agregado por curso-horario (D-6 a) y devuelve el agregado y la
# referencia de criterios. `payload` lleva `referencia_asistencia_file_id` y
# `referencia_asistencia_sheet`, o la tabla directa en `referencia_asistencia`.
# Lo comparten POST /historico/estudios y la ruta vieja POST /asistencia/referencia.
.cm_historico_leer_libro <- function(sid, payload, estudio_meta, workspace,
                                     filtros_corte = NULL, diseno = NULL) {
  # El diseño lo declara la propia base, en su hoja `diseno`. Precedencia: lo
  # que manda el cliente, lo que declara la base y lo que quedó en el workspace.
  diseno_de_la_base <- tryCatch(.cm_diseno_declarado_en_archivo(sid, payload),
                                error = function(e) list())
  # Las cuotas por facultad y sexo viven en su propia hoja.
  cuotas_de_la_base <- tryCatch(.cm_hoja_de_archivo(sid, payload, hoja = "cuotas"),
                                error = function(e) NULL)
  diseno_referencia <- diseno %||%
    (if (length(diseno_de_la_base)) diseno_de_la_base else NULL) %||%
    (if (is.list(workspace)) workspace$diseno_historico else NULL) %||%
    list()
  referencia <- tryCatch({
    tabla <- .cm_table_from_payload(sid, payload, "referencia_asistencia")
    calc_muestra_asistencia_referencia(
      tabla,
      estudio = estudio_meta,
      diseno = diseno_referencia,
      filtros_corte = filtros_corte,
      grupos_tamano = .cm_historico_grupos_tamano(workspace),
      cuotas = cuotas_de_la_base
    )
  }, error = function(e) {
    if (inherits(e, "api_error")) stop(e)
    stop_api(400, "E_CALC_MUESTRA_ASISTENCIA_REFERENCE", conditionMessage(e))
  })
  referencia_criterios <- tryCatch(
    calc_muestra_referencia_criterios_desde_base(
      cuotas_de_la_base,
      diseno = diseno_de_la_base,
      periodo = .cm_aulas_scalar(referencia$estudio$periodo, ""),
      estudio = .cm_aulas_scalar(referencia$estudio$label, "")
    ),
    error = function(e) NULL
  )
  list(referencia = referencia, referencia_criterios = referencia_criterios)
}

.cm_historico_respuesta <- function(sid) {
  list(ok = TRUE,
       historico = calc_muestra_historico_publicar(session_get(sid)),
       state = .cm_state_payload(sid))
}

mount_calc_muestra_historico <- function(pr) {
  pr |>
    # GET /api/calc-muestra/historico
    plumber::pr_get("/api/calc-muestra/historico",
                    serializer = .cm_serializer_sin_redondeo(),
                    wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      list(ok = TRUE, historico = calc_muestra_historico_publicar(session_get(sid)))
    })) |>

    # POST /api/calc-muestra/historico/estudios
    # Body: { archivo_file_id, archivo_sheet, nombre, anio, filtros_corte? }
    plumber::pr_post("/api/calc-muestra/historico/estudios",
                     serializer = .cm_serializer_sin_redondeo(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .cm_parse_body(req)
      s <- session_get(sid)
      nombre <- trimws(calc_str(body$nombre, ""))
      file_id <- trimws(calc_str(body$archivo_file_id, ""))
      hoja <- trimws(calc_str(body$archivo_sheet, ""))
      if (!nzchar(nombre)) {
        stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT", "Falta el nombre del estudio anterior.",
                 details = list(campo = "nombre"))
      }
      if (!nzchar(file_id)) {
        stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT", "Falta el archivo del estudio anterior.",
                 details = list(campo = "archivo_file_id"))
      }
      anio <- .cm_historico_anio(list(body$anio), estricto = TRUE)
      meta <- get_file(sid, file_id)
      estado <- calc_muestra_historico_estado(s)
      calc_muestra_historico_verificar_archivo(estado, file_id, hoja)
      id <- paste0("estudio-", substr(.cm_random_id(), 5L, 12L))
      filtros_corte <- if (is.list(body$filtros_corte)) body$filtros_corte else NULL
      leido <- .cm_historico_leer_libro(
        sid,
        payload = list(referencia_asistencia_file_id = file_id,
                       referencia_asistencia_sheet = if (nzchar(hoja)) hoja else NULL),
        estudio_meta = list(id = id, label = nombre,
                            periodo = if (is.na(anio)) "" else as.character(anio),
                            fuente = "historico"),
        workspace = (s$calc_muestra_estudio %||% list())$workspace,
        filtros_corte = filtros_corte
      )
      nuevo <- calc_muestra_historico_nuevo_estudio(
        referencia_asistencia = leido$referencia,
        nombre = nombre, anio = anio,
        archivo = list(file_id = file_id, file_name = meta$original_name %||% "", sheet_name = hoja),
        filtros_corte = filtros_corte,
        referencia_criterios = leido$referencia_criterios,
        id = id
      )
      calc_muestra_historico_aplicar(sid, calc_muestra_historico_agregar(estado, nuevo))
      .cm_historico_respuesta(sid)
    })) |>

    # GET /api/calc-muestra/historico/estudios/<id> — el estudio con su agregado.
    plumber::pr_get("/api/calc-muestra/historico/estudios/<id>",
                    serializer = .cm_serializer_sin_redondeo(),
                    wrap_endpoint(function(req, res, id) {
      sid <- session_header(req)
      list(ok = TRUE, estudio = calc_muestra_historico_detalle(session_get(sid), id))
    })) |>

    # DELETE /api/calc-muestra/historico/estudios/<id>
    plumber::pr_delete("/api/calc-muestra/historico/estudios/<id>",
                       serializer = .cm_serializer_sin_redondeo(),
                       wrap_endpoint(function(req, res, id) {
      sid <- session_header(req)
      estado <- calc_muestra_historico_estado(session_get(sid))
      calc_muestra_historico_aplicar(sid, calc_muestra_historico_quitar(estado, id))
      .cm_historico_respuesta(sid)
    })) |>

    # POST /api/calc-muestra/historico/referencia  Body: { estudio_id }
    plumber::pr_post("/api/calc-muestra/historico/referencia",
                     serializer = .cm_serializer_sin_redondeo(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .cm_parse_body(req)
      estado <- calc_muestra_historico_estado(session_get(sid))
      estado <- calc_muestra_historico_marcar_referencia(estado, calc_str(body$estudio_id, ""))
      calc_muestra_historico_aplicar(sid, estado)
      .cm_historico_respuesta(sid)
    })) |>

    # POST /api/calc-muestra/historico/equivalencias
    # Body: { estudio_id, equivalencias: [{facultad_origen, facultad_marco}] }
    plumber::pr_post("/api/calc-muestra/historico/equivalencias",
                     serializer = .cm_serializer_sin_redondeo(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .cm_parse_body(req)
      s <- session_get(sid)
      estado <- calc_muestra_historico_fijar_equivalencias_estudio(
        calc_muestra_historico_estado(s), calc_str(body$estudio_id, ""),
        body$equivalencias %||% list(), marco = s$calc_muestra_aulas_frame
      )
      calc_muestra_historico_aplicar(sid, estado)
      .cm_historico_respuesta(sid)
    })) |>

    # POST /api/calc-muestra/historico/efectividad
    # Body: { modo, eleccion_por_facultad? [{facultad_clave|facultad, estudio_id}] }
    plumber::pr_post("/api/calc-muestra/historico/efectividad",
                     serializer = .cm_serializer_sin_redondeo(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .cm_parse_body(req)
      estado <- calc_muestra_historico_estado(session_get(sid))
      estado <- calc_muestra_historico_fijar_efectividad(
        estado, calc_str(body$modo, ""), body$eleccion_por_facultad %||% list()
      )
      calc_muestra_historico_aplicar(sid, estado)
      .cm_historico_respuesta(sid)
    }))
}
