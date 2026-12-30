#' Serializador unico de la API.
#'
#' `na = "null"` no es cosmetico. Sin el, `serializer_unboxed_json()` manda
#' `NA_real_`, `NaN` e `Inf` como las CADENAS "NA", "NaN" e "Inf"
#' (`NA_character_` ya salia `null` por su cuenta), y un campo numerico que
#' llega como texto atraviesa intacto todos los guards de la UI: en
#' `AulasEfectividadSeguimiento.tsx:116` y `:248` el `f.banda_bajo == null` esta
#' escrito para tapar «no hay banda» y nunca disparaba, asi que el panel
#' calculaba `("NA" - "NA") / 2` y publicaba el resultado. Medido el 2026-09-09;
#' nadie en el frontend lee esas tres cadenas: los `!== "NA"` de Bases y de
#' Hojas de ruta miran texto que viene del Excel, no del serializador.
#'
#' Vive en una funcion y no inline en el pipe para que el contrato
#' (`test-serializer-valores-especiales.R`) ejercite EL MISMO serializador que
#' monta la app. Un test que replique los flags a mano es un espejo, y un espejo
#' no falla cuando el original cambia.
#'
#' Interno: solo lo llama `build_plumber_app()`, y el contrato lo alcanza con
#' `prosecnurapp:::`.
#'
#' @return Un serializador de plumber.
#' @noRd
.api_serializer <- function() {
  plumber::serializer_unboxed_json(na = "null")
}

#' Override de etiquetas con alcance de pedido (label_overrides.R).
#'
#' `preroute` publica el override de la sesión del pedido y `postserialize` lo
#' retira: ninguna sesión hereda el override que otra dejó en el slot global.
#' Interno: sólo lo llama `build_plumber_app()`.
#' @noRd
.api_label_overrides_hooks <- function(pr) {
  plumber::pr_hooks(pr, list(
    preroute = function(data, req, res) {
      # Un override persistido malformado no puede tumbar todos los pedidos de
      # la sesión: se falla cerrado (slot vacío, nunca el de otra sesión) y el
      # motivo queda en stderr.
      tryCatch(.label_overrides_activate_for_request(req), error = function(e) {
        .label_overrides_activate(NULL)
        message(sprintf("[prosecnur-app] label_overrides no publicado: %s", conditionMessage(e)))
      })
      invisible(NULL)
    },
    postserialize = function(data, req, res, value) {
      .label_overrides_activate(NULL)
      value
    }
  ))
}

#' Cambios sin guardar, en cada respuesta.
#'
#' `X-Pulso-Cambios` vale "1" si la sesión del pedido tiene cambios que el
#' `.pulso` no trae y "0" si no. La interfaz lo sabía solo al consultar
#' `/api/project/status` cada 30 segundos, y entre tanto decía "guardado".
#' Interno: sólo lo llama `build_plumber_app()`.
#' @noRd
.api_cambios_hooks <- function(pr) {
  plumber::pr_hooks(pr, list(
    postserialize = function(data, req, res, value) {
      sid <- session_header(req)
      s <- if (length(sid) == 1L && !is.na(sid) && nzchar(sid)) .session_env[[sid]] else NULL
      if (!is.null(s$project_path)) {
        value$headers[["X-Pulso-Cambios"]] <- if (isTRUE(s$project_dirty)) "1" else "0"
      }
      value
    }
  ))
}

#' Build the Plumber app with all routers mounted.
#'
#' @param static_dir Path to the directory containing the frontend build
#'   (typically `api/inst/www`). SPA fallback is wired to `index.html`.
#' @return A `plumber` object.
#' @export
build_plumber_app <- function(static_dir = system.file("www", package = "prosecnurapp")) {
  # Poblar el registry AST con los tipos de regla default. Hay que hacerlo
  # aquí (no al source de validacion_ast_registry.R) porque el package
  # carga sus archivos en orden alfabético y los constructores viven en
  # `validacion_ast_rules.R` — más tarde. Al arrancar la app ya están
  # todos disponibles.
  ensure_registry_populated()

  pr <- plumber::pr() |>
    plumber::pr_set_serializer(.api_serializer()) |>
    plumber::pr_set_error(function(req, res, err) handle_api_error(req, res, err)) |>
    .api_label_overrides_hooks() |>
    .api_cambios_hooks() |>
    # ADR 0157: tabla de trabajo de Codificación con alcance de pedido.
    .api_codif_tabla_hooks()

  pr <- mount_sistema(pr)
  if (is_public_mode()) {
    sid <- Sys.getenv("PULSO_BOOTSTRAP_SID", "")
    s <- if (nzchar(sid)) session_get(sid, required = FALSE) else NULL
    kind <- as.character(s$public_artifact$kind %||% "dashboard")[1]
    # El modo público solo sirve artefactos de Monitoreo: el tablero anterior se retiró (ADR 0159) y el de hoy
    # se publica como paquete (ADR 0151), sin backend.
    if (identical(kind, "monitoreo")) {
      pr <- mount_monitoreo(pr)
    }
  } else {
    pr <- mount_jobs(pr)
    pr <- mount_proyecto(pr)
    pr <- mount_proyecto_recuperacion(pr)
    pr <- mount_proteccion_diseno(pr)   # ADR 0162: clave que protege el diseño del estudio
    pr <- mount_project_overview(pr)
    pr <- mount_carga(pr)
    pr <- mount_equivalencias(pr)
    pr <- mount_origen_externo(pr)
    pr <- mount_base_variables(pr)
    pr <- mount_indicadores(pr)   # ADR 0153: indicadores por base; fuera del modo público
    pr <- mount_segmentos(pr)
    pr <- mount_codigos_observados(pr)
    pr <- mount_carga_fuentes(pr)
    pr <- mount_carga_formulario_publicado(pr)
    pr <- mount_carga_armonizacion(pr)
    pr <- mount_processing_intake(pr)
    pr <- mount_processing_release(pr)
    pr <- mount_acreditacion_sav(pr)
    pr <- mount_connections(pr)
    pr <- mount_xlsform_editor(pr)
    pr <- mount_xlsform_campanas(pr)
    pr <- mount_xlsform_sm_sugerencias(pr)
    pr <- mount_xlsform_logica_externa(pr)
    pr <- mount_formularios_conexion(pr)   # uso del formulario, Kobo y formularios de control
    pr <- mount_xlsform_usos(pr)           # usos de una pregunta en los demás módulos
    pr <- mount_xlsform_version_anterior(pr) # versión previa a una actualización por archivo
    pr <- mount_monitoreo_buscar_caso(pr)    # casos en el buscador general
    pr <- mount_xlsform_libro_codigos(pr)   # libro de códigos desde el formulario
    pr <- mount_xlsform_formulario_por_uso(pr)   # Monitoreo pide armar el formulario de control o de registro
    pr <- mount_surveymonkey_multibase(pr)
    pr <- mount_multi_integrated(pr)
    pr <- mount_estudio(pr)
    pr <- mount_carga_reemplazar_respuestas(pr)
    pr <- mount_carga_emparejamiento(pr)   # ítem 4: emparejar columnas por el texto de la pregunta
    pr <- mount_carga_actualizar(pr)      # vista previa, actualizar con copia y volver atrás
    pr <- mount_carga_monitoreo_diferencias(pr) # la base recibida frente al corte vigente de Monitoreo
    pr <- mount_carga_columnas_anexadas(pr)
    pr <- mount_validacion(pr)
    pr <- mount_validacion_caso_valido_manual(pr)
    pr <- mount_validacion_matriz_casos(pr)   # Hallazgos por caso (familias de reglas por encuesta)
    pr <- mount_validacion_detector(pr)   # ítem 31: sugerencias del detector de consistencia
    pr <- mount_catalogo_ubigeo(pr)       # ítem 43: catálogo de ubigeos (búsqueda, cascada, papeles)
    pr <- mount_explorador_ficha(pr)          # E10/E11: ficha de la pregunta en Validación › Explorar
    pr <- mount_explorador_diferencias(pr)   # Recibida frente a Limpia en Validación › Explorar
    pr <- mount_codificacion(pr)
    pr <- mount_codificacion_textos_en_otro(pr)
    pr <- mount_texto_abierto(pr)   # TXT-6/7: diccionario del proyecto por pregunta abierta
    pr <- mount_analitica(pr)
    pr <- mount_analitica_base_derivada(pr)   # D6: la base panel como base de Analítica
    pr <- mount_armonizada(pr)
    pr <- mount_ponderacion_bases(pr)
    pr <- mount_ponderacion_metas_cpv2025(pr)  # ADR 0131 paso 5: metas de calibración del CPV 2025
    pr <- mount_analitica_codigos_especiales(pr)
    pr <- mount_analitica_universo(pr)
    pr <- mount_analitica_frecuencias_preview(pr)   # M12: las tablas de Frecuencias tal como salen en el archivo
    pr <- mount_analitica_cruces_preview(pr)   # M13: las tablas de Cruces tal como salen en el archivo
    pr <- mount_analitica_cruces_diferencias(pr)   # la lista de diferencias entre grupos de esas tablas
    pr <- mount_analitica_uniones(pr)   # I3: unir opciones y "Otras respuestas" en Categorías
    pr <- mount_label_overrides(pr)
    pr <- mount_hojas_ruta(pr)
    pr <- mount_hojas_ruta_geometria(pr)
    pr <- mount_hojas_ruta_mapas(pr)
    pr <- mount_hojas_ruta_centros_poblados(pr)
    pr <- mount_hojas_ruta_muestra_rural(pr)  # ADR 0158
    pr <- mount_hojas_ruta_contornos(pr)
    pr <- mount_hojas_ruta_marco_elegible(pr)
    pr <- mount_hojas_ruta_icc(pr)
    pr <- mount_hojas_ruta_semillas(pr)
    pr <- mount_hojas_ruta_nse_diseno(pr)   # NSE de la muestra frente a lo esperado por el diseño
    pr <- mount_hojas_ruta_bitacora(pr)
    pr <- mount_hojas_ruta_vista_previa(pr)   # U15: ficha de una UMP
    pr <- mount_hojas_ruta_cuotas(pr)         # cuotas por ficha sin re-sortear
    pr <- mount_hojas_ruta_envio(pr)          # ADR 0118: foto de la muestra para Material de campo
    pr <- mount_hojas_ruta_dimensiones(pr)    # ADR 0147: dimensiones de cuota y vista previa de zonas
    pr <- mount_calc_muestra(pr)
    pr <- mount_calc_muestra_historico(pr)   # ADR 0146: estudios anteriores; fuera del modo público
    pr <- mount_calc_muestra_general(pr)
    pr <- mount_calc_muestra_marco_publico(pr)  # fase 5: marco de un público por correo o teléfono
    pr <- mount_plan_trabajo(pr)
    pr <- mount_diseno_estudio(pr)
    pr <- mount_bitacora(pr)
    pr <- mount_planner(pr)                   # ADR 0122: fuera del modo público (trae el equipo)
    pr <- mount_calc_muestra_representatividad(pr)  # ADR 0121 F4: declara en el Planner; fuera del modo público
    pr <- mount_recopiladores(pr)
    pr <- mount_recopiladores_fuera_muestra(pr)  # aulas fuera de la muestra en la campaña de aulas
    pr <- mount_telefonica_base_cliente(pr)    # ADR 0156: base del cliente y rondas; fuera del modo público
    pr <- mount_collection_telefonica_entrega(pr) # lo que cambió desde la última entrega al equipo telefónico
    pr <- mount_collection_telefonica_reparto(pr) # reparto en uso: vista previa del cambio y vuelta al anterior
    pr <- mount_territorial_reemplazos(pr)     # reemplazos puntuales entregados (ADR 0170)
    pr <- mount_territorial_por_encuestador(pr)  # material impreso por encuestador (ADR 0170)
    pr <- mount_territorial_contacto(pr)       # contacto de confirmación de credenciales y cartas
    pr <- mount_collection_territorial_pendientes(pr) # hojas de conteo con cuotas por completar
    pr <- mount_territorial_conservadas(pr)    # manzanas observadas que se conservan con una nota
    pr <- mount_telefonica_supervision(pr)     # ADR 0155 §2: cortes y base del supervisor; fuera del modo público
    pr <- mount_telefonica_drive(pr)           # ADR 0155 §3: generar y subir a Drive; fuera del modo público
    pr <- mount_telefonica_cierre(pr)          # el cierre de cada caso, en un archivo aparte; fuera del modo público
    pr <- mount_telefonica_guion(pr)           # Guion de llamada de los operadores; fuera del modo público
    pr <- mount_collection_traer(pr)           # ADR 0167: copiar guion, códigos, correos y fichas de otro estudio; fuera del modo público
    pr <- mount_telefonica_casos(pr)           # Comprobaciones de los casos y reparto de la hoja; fuera del modo público
    pr <- mount_mail_audiencia_columnas(pr)   # Vista previa de la carga a Mailchimp; fuera del modo público
    pr <- mount_mail_ruta(pr)                  # Correo › Entrega › Envío por Mailchimp; fuera del modo público
    pr <- mount_recopiladores_seguimiento(pr)   # Correo › Seguimiento: archivar, prueba de horarios, correo personal
    pr <- mount_recopiladores_reglas(pr)        # Correo › Origen › Reglas: siempre reciben y grupo de control
    pr <- mount_recopiladores_medicion(pr)      # Correo › Seguimiento: flujo de respuesta y medición de las pruebas
    pr <- mount_recopiladores_vista_impresa(pr)  # Territorial: las páginas reales de cada hoja en Material y Revisión
    pr <- mount_recopiladores_conjunto(pr)       # Campañas: el plan del estudio por público; fuera del modo público
    pr <- mount_campaigns_secciones(pr)        # secciones cerradas por campaña; fuera del modo público
    pr <- mount_mail_cronograma(pr)             # ADR 0155 §5: cronograma de envíos del estudio; fuera del modo público
    pr <- mount_mail_revision_cliente(pr)       # ADR 0155 §5: lista de prueba y aprobación del cliente; fuera del modo público
    pr <- mount_monitoreo(pr)
    pr <- mount_monitoreo_telefonico(pr)
    pr <- mount_monitoreo_telefonico_discrepancias(pr)
    pr <- mount_monitoreo_supervision_rondas(pr)
    pr <- mount_monitoreo_supervision_lotes(pr)      # ADR 0125 A3: el lote que Material convierte en campaña
    pr <- mount_monitoreo_rellamadas(pr)             # momento de una rellamada corregido a mano
    pr <- mount_monitoreo_supervision_marcados(pr)   # casos que el analista guarda para la próxima ronda
    pr <- mount_monitoreo_temas_revisados(pr)        # temas del corte ya revisados antes de entregar
    pr <- mount_monitoreo_lecturas(pr)               # historial de lecturas del campo, los cuatro modos
    pr <- mount_monitoreo_mapeo_columnas(pr)         # columna que se lee por dato del telefónico
    pr <- mount_monitoreo_equipo_padron(pr)          # el padrón del equipo, del que asigna Material
    pr <- mount_monitoreo_mailchimp(pr)
    pr <- mount_monitoreo_cuotas(pr)
    pr <- mount_monitoreo_recalcular(pr)       # Actualizar › Recalcular: limpia "Por recalcular" sin leer fuentes
    pr <- mount_monitoreo_segmentos(pr)   # avance por segmento del marco (Avance › Por segmento)
    pr <- mount_monitoreo_acreditacion_pool(pr)   # personas asignables bajo demanda (Por resolver)
    pr <- mount_monitoreo_publicar_ensayo(pr)
    pr <- mount_monitoreo_territorial_mapeo(pr)
    pr <- mount_monitoreo_territorial_dimensiones(pr)  # ADR 0147 §8: dimensión de cuota -> columna
    pr <- mount_monitoreo_territorial_gps(pr)  # volver a medir las distancias del GPS
    pr <- mount_monitoreo_territorial_manzana_uso(pr)  # ADR 0149: manzana en uso y consulta de casos en ambas
    pr <- mount_monitoreo_territorial_casos_ump(pr)
    pr <- mount_monitoreo_territorial_asignacion_planificada(pr)
    pr <- mount_monitoreo_territorial_muestra_enviada(pr)
    pr <- mount_monitoreo_aulas_entrega(pr)   # X8: Monitoreo trae la entrega de Material (ADR 0122 §11)
    pr <- mount_monitoreo_territorial_rechazos(pr)
    pr <- mount_monitoreo_aulas_plantilla(pr)
    pr <- mount_monitoreo_aulas_libro(pr)
    pr <- mount_monitoreo_aulas_tablas_construidas(pr)   # ADR 0125: Monitoreo comprueba lo que Material construyó
    pr <- mount_monitoreo_aulas_avance(pr)
    pr <- mount_monitoreo_aulas_distribucion(pr)
    pr <- mount_graficos(pr)
    pr <- mount_graficos_consolidado(pr)
    pr <- mount_graficos_estandar(pr)
    pr <- mount_graficos_categorias(pr)
    pr <- mount_graficos_citas(pr)
    pr <- mount_graficos_miniaturas(pr)
    pr <- mount_graficos_estilo(pr)
    pr <- mount_graficos_lineas(pr)
    pr <- mount_graficos_diferencias(pr)   # ADR 0128: diferencias entre grupos
    pr <- mount_conglomerado_monitoreo(pr)   # la manzana o el aula de cada entrevista, desde Monitoreo
    pr <- mount_graficos_informe(pr)   # G8, G12 y G13: datos del informe
    pr <- mount_graficos_mediciones(pr)   # ADR 0171: mediciones anteriores
    pr <- mount_graficos_bases_escritas(pr)   # base escrita que no es la de los casos del gráfico
    pr <- mount_graficos_propuesta(pr)   # H13: propuesta del motor para los resúmenes
    pr <- mount_graficos_regla(pr)   # ADR 0135: conteo en vivo de la regla de preguntas
    pr <- mount_graficos_maqueta(pr)   # las cifras de la maqueta conceptual de una lámina
    pr <- mount_graficos_inventario(pr)   # ADR 0135: qué tiene el estudio para cada tipo de gráfico
    pr <- mount_graficos_cobertura_categorias(pr)   # ADR 0140: categorías de una variable por base, para el universo
    pr <- mount_graficos_rotulos(pr)   # ADR 0141: ranking y guardado de los rótulos cortos del mazo
    pr <- mount_dashboard_tablero(pr)   # ADR 0151: tablero por bloques; fuera del modo público
    pr <- mount_territorio_estudio(pr)   # preguntas de lugar del estudio, con su ubigeo (mapas)
  }

  # Modo público (deploy web): filtro de whitelist para que solo pasen
  # endpoints read-only del dashboard. NO-OP cuando PULSO_PUBLIC_MODE
  # no está activo (Electron local).
  pr <- apply_public_mode_filter(pr)
  if (!is_public_mode()) {
    # ADR 0162: con el diseño protegido, las rutas de diseño responden 423 y
    # cualquier otra escritura que lo cambie se deshace.
    pr <- plumber::pr_filter(pr, "proteccion_diseno", .proteccion_diseno_filtro)
    pr <- .api_proteccion_diseno_hooks(pr)
  }

  if (nzchar(static_dir) && dir.exists(static_dir)) {
    pr <- plumber::pr_filter(pr, "frontend_no_cache", function(req, res) {
      path <- req$PATH_INFO
      if (is.null(path)) path <- req$path
      if (is.null(path)) path <- ""
      if (!startsWith(path, "/api/")) {
        res$setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        res$setHeader("Pragma", "no-cache")
        res$setHeader("Expires", "0")
      }
      plumber::forward()
    })
    pr <- plumber::pr_static(pr, "/", static_dir)
    pr <- plumber::pr_get(pr, "/<path:path>", function(req, res, path) {
      if (startsWith(path, "api/")) {
        res$status <- 404
        return(list(error = list(code = "E_NOT_FOUND", message = "Unknown API route")))
      }
      index <- file.path(static_dir, "index.html")
      if (file.exists(index)) plumber::include_file(index, res, content_type = "text/html")
      else {
        res$status <- 404
        list(error = list(code = "E_NO_FRONTEND", message = "Frontend build not found"))
      }
    })
  }

  pr
}

#' Run the app on localhost.
#'
#' @param host Host to bind. Default `"127.0.0.1"`.
#' @param port Port. Default `8787`.
#' @param static_dir Path to frontend build.
#' @param open_browser If TRUE, opens the default browser after boot.
#' @param shutdown_grace_secs Segundos máximos para esperar jobs activos antes
#'   de matar el proceso cuando se recibe /api/system/shutdown.
#' @export
run_app <- function(host = "127.0.0.1", port = 8787L,
                    static_dir = system.file("www", package = "prosecnurapp"),
                    open_browser = TRUE,
                    shutdown_grace_secs = 5) {
  pr <- build_plumber_app(static_dir = static_dir)
  url <- sprintf("http://%s:%d/", host, port)

  if (open_browser) {
    later::later(function() utils::browseURL(url), delay = 1.5)
  }

  tick_interval <- 0.5
  shutdown_deadline <- NULL

  tick <- function() {
    job_poll_all()

    if (!.proceso_padre_vivo()) {
      # Sin padre no hay quien lea stderr: un message() a la tubería cerrada falla y cortaría este tick antes
      # de apagar (medido en la prueba real del 2026-12-01). Por eso el aviso va en try() y se sale directo.
      try(message("[prosecnur-app] El proceso que lanzó este backend ya no existe: apagando."), silent = TRUE)
      try(jobs_kill_all(), silent = TRUE)
      try(.pulso_recuperacion_al_salir(inesperado = TRUE), silent = TRUE)
      quit(save = "no", status = 0)
    }

    if (shutdown_requested()) {
      if (is.null(shutdown_deadline)) {
        shutdown_deadline <<- Sys.time() + shutdown_grace_secs
        message("[prosecnur-app] Shutdown requested — esperando hasta ",
                shutdown_grace_secs, "s a que terminen jobs activos.")
      }
      running <- jobs_count_running()
      past_deadline <- Sys.time() >= shutdown_deadline
      if (running == 0L || past_deadline) {
        if (running > 0L) {
          message(sprintf("[prosecnur-app] Timeout con %d job(s) activos, matando.", running))
          jobs_kill_all()
        }
        try(.pulso_recuperacion_al_salir(inesperado = FALSE), silent = TRUE)
        message("[prosecnur-app] Shutdown: quit().")
        quit(save = "no", status = 0)
      }
    }

    later::later(tick, delay = tick_interval)
  }
  later::later(tick, delay = tick_interval)
  .pulso_recuperacion_iniciar()

  message(sprintf("[prosecnur-app] Listening on %s", url))
  plumber::pr_set_docs(pr, FALSE)
  plumber::pr_run(pr, host = host, port = port, quiet = FALSE)
}

# Vigilante del proceso padre (ADR 0154), sólo fuera de Windows. Electron pasa su pid en PULSO_PARENT_PID; si ese proceso ya no existe,
# el backend se apaga solo. Sin la variable (Plumber suelto, tests, modo público) siempre se considera vivo.
# Se consulta cada 5 s para no pagar un kill(0) en cada tick.
.proceso_padre_estado <- new.env(parent = emptyenv())
.proceso_padre_vivo <- function(pid_texto = Sys.getenv("PULSO_PARENT_PID", ""), ahora = Sys.time(),
                                existe = function(pid) isTRUE(tools::pskill(pid, signal = 0L)),
                                windows = .Platform$OS.type == "windows") {
  # En Windows pskill siempre llama a TerminateProcess: la señal 0 no consulta, mata. Ahí no hay vigilante.
  if (isTRUE(windows)) return(TRUE)
  pid <- suppressWarnings(as.integer(pid_texto))
  if (is.na(pid) || pid <= 1L) return(TRUE)
  ultima <- .proceso_padre_estado$ultima
  if (!is.null(ultima) && as.numeric(difftime(ahora, ultima, units = "secs")) < 5) {
    return(isTRUE(.proceso_padre_estado$vivo %||% TRUE))
  }
  .proceso_padre_estado$ultima <- ahora
  .proceso_padre_estado$vivo <- existe(pid)
  .proceso_padre_estado$vivo
}
