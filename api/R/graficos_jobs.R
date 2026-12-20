# graficos_jobs.R — workers de los jobs de exportación de Gráficos
# (PPT, PPT multibase en ZIP y Word).
#
# Historia: estos tres workers vivían como closures anónimos triplicados
# dentro de router_graficos.R (~600 líneas casi idénticas cada uno). Cada
# copia re-implementaba a mano el bootstrap que jobs.R ya resuelve:
# cargar el paquete en el subproceso callr, resolver funciones del
# namespace vigente vía `.pkg_fn` (el bug histórico de lexical scoping
# contra el paquete INSTALADO) y duplicaba los helpers de rebuild que ya
# existen como funciones top-level (.graficos_rebuild_slide_json y cía.).
#
# Ahora son funciones top-level del paquete con la marca
# `prosecnur_job_function_name`: el bootstrap de job_submit() (jobs.R)
# hace el load_all()/library() en el worker y RE-OBTIENE cada función
# fresca del namespace recién cargado. Con eso, todas las referencias por
# nombre pelado (reporte_ppt_plan, p_plan, .graficos_rebuild_slide_json…)
# resuelven contra el código dev vigente, sin `.pkg_fn` ni load_all manual.
# Mismo patrón que graficos_consolidado_job_runner y los jobs de
# calc-muestra.

# Prefija los errores del worker con la base activa, para que el usuario
# sepa QUÉ base rompió en estudios multibase. Con base vacía/NULL devuelve
# el mensaje tal cual (proyectos single-base).
# B48/G-23: la UI en vivo escopea las refs peladas ("p12_1") contra la base
# activa, pero el plan GUARDADO viaja con esas refs al worker, donde `data`
# trae TODAS las bases y el motor exige prefijo `fuente$`. Este helper
# replica la semantica de la UI en el export: califica las refs escalares y
# los bloques de `vars` con la base activa. Las refs ya calificadas y los
# planes sin base activa (informe conjunto) no se tocan.
.graficos_calificar_ref <- function(ref, active_base) {
  ref_chr <- as.character(ref %||% "")[1]
  if (is.na(ref_chr) || !nzchar(trimws(ref_chr))) return(ref)
  if (grepl("$", ref_chr, fixed = TRUE)) return(ref)
  paste0(active_base, "$", trimws(ref_chr))
}

.graficos_calificar_refs_plan <- function(plan, active_base) {
  base_chr <- as.character(active_base %||% "")[1]
  if (is.na(base_chr) || !nzchar(trimws(base_chr))) return(plan)
  slides <- plan$slides %||% list()
  if (!length(slides)) return(plan)

  calificar_args <- function(args) {
    if (!is.list(args)) return(args)
    # `objetivo` NO: es el nombre de un índice de dimensiones («idx_comp»), no una variable, y con el prefijo el motor
    # ya no lo encontraba —los gráficos de dimensiones salían «Sin datos» al exportar (catálogo del recetario, H2)—.
    for (nm in c("var", "cruce", "cruces", "iter_var", "var_texto", "grupo", "fila")) {
      if (!is.null(args[[nm]])) args[[nm]] <- .graficos_calificar_ref(args[[nm]], base_chr)
    }
    if (!is.null(args$vars)) {
      if (is.list(args$vars)) {
        args$vars <- lapply(args$vars, function(bloque) {
          if (is.character(bloque)) {
            vapply(bloque, .graficos_calificar_ref, character(1), active_base = base_chr, USE.NAMES = FALSE)
          } else if (is.list(bloque)) {
            lapply(bloque, .graficos_calificar_ref, active_base = base_chr)
          } else {
            bloque
          }
        })
      } else if (is.character(args$vars)) {
        args$vars <- vapply(args$vars, .graficos_calificar_ref, character(1), active_base = base_chr, USE.NAMES = FALSE)
      }
    }
    args
  }

  calificar_graf <- function(g) {
    if (!is.list(g)) return(g)
    if (!is.null(g$args)) g$args <- calificar_args(g$args)
    g
  }

  plan$slides <- lapply(slides, function(sl) {
    if (!is.list(sl)) return(sl)
    payload <- sl$payload
    if (is.list(payload)) {
      for (nm in names(payload)) {
        v <- payload[[nm]]
        if (is.list(v) && (!is.null(v$graficador) || !is.null(v$args))) {
          payload[[nm]] <- calificar_graf(v)
        }
      }
      sl$payload <- payload
    }
    .resbase_calificar_lamina(sl, base_chr)   # las láminas de resumen leen la base del plan (graficos_resumen_base.R)
  })
  plan
}

.graficos_job_base_error <- function(active_base) {
  function(msg) {
    if (!is.null(active_base) && nzchar(as.character(active_base))) {
      sprintf("Base '%s': %s", as.character(active_base), msg)
    } else {
      msg
    }
  }
}

# Rearma los slides de un plan JSON con las funciones reales del paquete.
# `report = NULL` omite el progreso por-slide (el worker multibase reporta
# por base, no por slide — divergencia deliberada que se conserva).
# `item_label` conserva el vocabulario de cada entregable en el mensaje de
# progreso: «la lámina» para PPT, «la sección» para Word.
.graficos_job_rebuild_slides <- function(plan, slide_registry, graficador_registry,
                                         icon_registry, report = NULL,
                                         base_error = identity,
                                         item_label = "la lámina") {
  slides <- plan$slides %||% list()
  total_slides <- length(slides)
  slides_r <- vector("list", total_slides)
  for (i in seq_len(total_slides)) {
    if (is.function(report)) {
      report(
        "rebuild",
        current = i,
        total = total_slides,
        percent = 5 + round(45 * (i - 1) / max(1, total_slides)),
        message = sprintf("Armando %s %s de %s…", item_label, i, total_slides)
      )
    }
    titulo_i <- .aviso_titulo_payload(slides[[i]])
    slides_r[[i]] <- tryCatch(
      .aviso_con_lamina(i, titulo_i, .graficos_rebuild_slide_json(   # avisos «Lámina i, …»
        slides[[i]],
        slide_registry = slide_registry,
        graficador_registry = graficador_registry,
        icon_registry = icon_registry
      )),
      # El error dice qué lámina, como el consolidado: «Revisa la lámina indicada» sin número dejaba al analista
      # buscando entre 50 (Arte, lámina 33: un radar `box` con un `var` de su modo anterior, 2026-10-20).
      error = function(e) {
        rotulo <- sub("^la ", "", item_label)
        rotulo <- paste0(toupper(substr(rotulo, 1, 1)), substring(rotulo, 2))
        titulo_txt <- if (!is.na(titulo_i) && nzchar(titulo_i)) paste0(" «", titulo_i, "»") else ""
        # Exportar sin bloquear (lamina_omitir.R): en el export la lámina que no se arma se omite con aviso.
        if (.lam_omitir_activo()) {
          .pulso_aviso(sprintf("%s %s%s: no se pudo armar y se omitió (%s). Revísala en Láminas.", rotulo, i, titulo_txt, conditionMessage(e)))
          return(NULL)
        }
        stop(base_error(sprintf("%s %s%s: %s", rotulo, i, titulo_txt, conditionMessage(e))), call. = FALSE)
      }
    )
  }
  Filter(Negate(is.null), slides_r)
}

# Las guías de layout (`config.debug_ph` de la UI, que `.enriquecer_presets()`
# materializa como `debug_ph_bordes`) son una herramienta del EDITOR y no llegan
# al entregable: decisión D17 de Gonzalo (2026-10-10, «que ignore las guías en la
# salida»). Los endpoints de export (/ppt, /ppt-all, /word y el consolidado) llaman
# a `.enriquecer_presets(..., NULL)`, que las fuerza a FALSE aunque la config las
# tenga encendidas; la vista previa sí las respeta. Revisar el mazo completo con
# guías se hará con la capa de guías del visor del editor (F6), no con marcas
# horneadas en el PPT del cliente.

# Worker del job `graficos.ppt` (POST /api/graficos/ppt): exporta el PPT
# de la base activa. Los data/instrumento viajan por RDS (job_save_rds)
# porque las listas multibase no sobreviven la serialización de args.
# El estilo del cliente (D5) llega resuelto como en el Word: logos a la portada y el cierre nativos, letra K13.
graficos_job_worker_ppt <- function(rp_data_path, rp_inst_path, plan, presets, paletas,
                                    slide_registry, graficador_registry,
                                    icon_registry, active_base,
                                    template_pptx, template_id, auto_otros_slides,
                                    result_path, progress_path = NULL, estilo_cliente = list(), significancia = NULL) {
  report <- job_progress_writer(progress_path)
  inicio <- Sys.time()
  ms_desde <- function(t) as.integer(round(as.numeric(difftime(Sys.time(), t, units = "secs")) * 1000))
  .graficos_job_sin_jit()   # el worker es su propio proceso: no hay que restaurarlo
  op_omitir <- options(prosecnur.exportar_sin_bloquear = TRUE); on.exit(options(op_omitir), add = TRUE)   # lamina_omitir.R
  base_error <- .graficos_job_base_error(active_base)
  report("loading", percent = 2, message = "Cargando datos y plantilla...")
  ec <- .graficos_estilo_cliente_iniciar(estilo_cliente, "ppt", template_pptx)   # graficos_estilo_cliente_worker.R
  on.exit(options(ec$previas), add = TRUE)
  report("loading", percent = 4, message = "Calculando diferencias del informe...")
  inc <- .inclusivo_preparar_job(rp_data_path, rp_inst_path, plan, paletas)   # lenguaje inclusivo con paréntesis (graficos_inclusivo.R)
  rp_data_path <- inc$data; rp_inst_path <- inc$inst; plan <- inc$plan; paletas <- inc$paletas
  sig_previa <- .sig_informe_preparar(significancia, rp_data_path, rp_inst_path, active_base)   # ADR 0128
  on.exit(options(sig_previa), add = TRUE)
  palette_env <- .graficos_palette_env(paletas, parent = parent.frame())
  plan <- .sig_plan_como_leer(.graficos_calificar_refs_plan(plan, active_base))   # ADR 0128: «Cómo leer» desde la regla
  slides_r <- .graficos_job_rebuild_slides(
    plan, slide_registry, graficador_registry, icon_registry,
    report = report, base_error = base_error, item_label = "la lámina"
  )
  armado_ms <- ms_desde(inicio)
  t_render <- Sys.time()
  report("render", percent = 60, message = "Renderizando presentación...")
  tryCatch(
    reporte_ppt_plan(
      data = readRDS(rp_data_path),
      instrumento = readRDS(rp_inst_path),
      path_ppt = result_path,
      presets = .build_presets(presets),
      plan = p_plan(slides = slides_r),
      env_diapos = palette_env,
      template_pptx = template_pptx,
      template_id = template_id,
      auto_otros_slides = auto_otros_slides,
      mensajes_progreso = FALSE
    ),
    error = function(e) stop(base_error(conditionMessage(e)), call. = FALSE)
  )
  .graficos_estilo_cliente_cerrar_ppt(ec, slides_r)
  for (m in graficos_avisos_ponderacion_mazo(slides_r, readRDS(rp_data_path))) .pulso_aviso(m)   # D-b/D-c (S1–S4): en el job, no en la vista previa
  for (m in tryCatch(.graficos_fuera_de_lista_avisos_mazo(readRDS(rp_inst_path), plan), error = function(e) character(0))) .pulso_aviso(m)   # ítem 11: un aviso que no se arma no tumba el mazo ya dibujado
  report("export", percent = 96, message = "Guardando PPTX...")
  # Fases para el log de la app (`.job_log_final`): en Windows el export tardaba ~10 min y nada decía dónde.
  list(path = result_path, n_slides = .graficos_laminas_entregadas(result_path, length(slides_r)),
       tiempos_ms = list(armado = armado_ms, render = ms_desde(t_render), worker = ms_desde(inicio)))
}
attr(graficos_job_worker_ppt, "prosecnur_job_function_name") <- "graficos_job_worker_ppt"

#' Apaga la compilación JIT en el proceso del worker
#'
#' Los graficadores crean funciones anónimas en cada gráfico y el JIT las compilaba una por una: ~8-12 % del render del
#' mazo de Arte (40 s → 36 s en Mac, 2026-10-20). El código del paquete ya viene compilado; lo que se crea al vuelo se
#' usa una vez. Sólo en workers callr, que son procesos propios.
#' @keywords internal
.graficos_job_sin_jit <- function() {
  invisible(tryCatch(compiler::enableJIT(0L), error = function(e) NA_integer_))
}

# Worker del job `graficos.ppt_all` (POST /api/graficos/ppt-all): exporta
# el PPT de TODAS las bases de un multibase independiente en un ZIP.
# `per_base_path` apunta a un RDS con la config YA GUARDADA por base
# (plan/presets/paletas/iconos/plantilla/filename) — cada base se renderiza
# con su propia receta, tal como quedó en el editor.
graficos_job_worker_ppt_all <- function(rp_data_path, rp_inst_path, per_base_path, bases,
                                        slide_registry, graficador_registry,
                                        result_path, progress_path = NULL) {
  report <- job_progress_writer(progress_path)
  report("loading", percent = 2, message = "Cargando datos y plantillas...")
  previas_job <- .graficos_estilo_cliente_previas()   # cada base trae su estilo del cliente (`info$estilo_cliente`)
  on.exit(options(previas_job), add = TRUE)
  op_omitir <- options(prosecnur.exportar_sin_bloquear = TRUE); on.exit(options(op_omitir), add = TRUE)   # lamina_omitir.R

  all_data <- readRDS(rp_data_path)
  all_inst <- readRDS(rp_inst_path)
  per_base <- readRDS(per_base_path)

  stage <- tempfile("ppt_all_stage_")
  dir.create(stage, recursive = TRUE)
  n_bases <- length(bases)
  results <- vector("list", n_bases)
  for (i in seq_along(bases)) {
    base <- bases[[i]]
    base_error <- .graficos_job_base_error(base)
    report(
      "render",
      current = i,
      total = n_bases,
      percent = round(90 * (i - 1) / max(1, n_bases)),
      message = sprintf("Generando %s (%d/%d)...", base, i, n_bases)
    )
    info <- per_base[[base]]
    # Sin progreso por-slide: el usuario ve una fase "render" por base.
    slides_r <- .graficos_job_rebuild_slides(
      info$plan, slide_registry, graficador_registry, info$icon_registry,
      report = NULL, base_error = base_error
    )
    palette_env <- .graficos_palette_env(info$paletas, parent = parent.frame())
    out_path <- file.path(stage, info$filename)
    ec <- .graficos_estilo_cliente_iniciar(info$estilo_cliente %||% list(), "ppt", info$template_pptx, base = base)
    tryCatch(
      .lam_avisos_con_base(base, reporte_ppt_plan(  # los avisos de líneas dicen de qué base es cada lámina (K12b)
        data = stats::setNames(list(all_data[[base]]), base),
        instrumento = stats::setNames(list(all_inst[[base]]), base),
        path_ppt = out_path,
        presets = .build_presets(info$presets),
        plan = p_plan(slides = slides_r),
        env_diapos = palette_env,
        template_pptx = info$template_pptx,
        template_id = info$template_id,
        auto_otros_slides = isTRUE(info$auto_otros_slides),
        mensajes_progreso = FALSE
      )),
      error = function(e) stop(base_error(conditionMessage(e)), call. = FALSE)
    )
    .graficos_estilo_cliente_cerrar_ppt(ec, slides_r, base = base)
    options(ec$previas)
    for (m in graficos_avisos_ponderacion_mazo(slides_r, stats::setNames(list(all_data[[base]]), base))) .pulso_aviso(sprintf("%s: %s", base, m))
    results[[i]] <- list(nombre = base, filename = info$filename,
                         n_slides = .graficos_laminas_entregadas(out_path, length(slides_r)))
  }
  report("zip", percent = 95, message = "Empaquetando ZIP...")
  old_wd <- setwd(stage)
  on.exit(setwd(old_wd), add = TRUE)
  zip::zip(zipfile = result_path, files = vapply(results, function(r) r$filename, character(1)))
  setwd(old_wd)
  report("export", percent = 99, message = "Guardando ZIP...")
  list(path = result_path, bases = results)
}
attr(graficos_job_worker_ppt_all, "prosecnur_job_function_name") <- "graficos_job_worker_ppt_all"

# Worker del job `graficos.word` (POST /api/graficos/word): mismo pipeline
# que /ppt pero renderiza con reporte_word_plan (presets Word aparte y sin
# plantilla PPTX). Con `auto_otros_slides`, la tabla «Otros» del recetario
# Word va tras cada gráfico con abierta (decisión 21, reporte_word_otros.R).
graficos_job_worker_word <- function(rp_data_path, rp_inst_path, plan, presets, w_presets,
                                     paletas, slide_registry, graficador_registry,
                                     icon_registry, active_base,
                                     result_path, progress_path = NULL, opciones_documento = list(),
                                     estilo_cliente = list(), auto_otros_slides = FALSE, significancia = NULL) {
  report <- job_progress_writer(progress_path)
  base_error <- .graficos_job_base_error(active_base)
  report("loading", percent = 2, message = "Cargando datos y plantilla...")
  # El texto de la base del formato (graficos_formato_base.R): "corto" y "encuestas" fijan el formato de la base de cada
  # figura. "muestra" y `base_lugar` no aplican: el Word compone la base del gráfico (`.base_auto_from_element`) y la
  # centra bajo la figura.
  presets <- .graficos_formato_base_presets(presets, .graficos_formato_base(presets, plantilla_cliente = FALSE))
  fuente_documento <- opciones_documento$fuente
  opciones_documento$fuente <- NULL
  # Estilo del cliente (A6 R3, graficos_estilo_cliente.R): llega ya resuelto a rutas y desplazamientos, y sólo si hay algo.
  # Los logos van a la portada y la contraportada; la letra K13 se fija como opción y se repone al salir.
  ec <- .graficos_estilo_cliente_iniciar(estilo_cliente, "word")   # graficos_estilo_cliente_worker.R
  on.exit(options(ec$previas), add = TRUE)
  if (length(ec$logos)) opciones_documento$logos <- ec$logos
  inc <- .inclusivo_preparar_job(rp_data_path, rp_inst_path, plan, paletas)   # lenguaje inclusivo con paréntesis (graficos_inclusivo.R)
  rp_data_path <- inc$data; rp_inst_path <- inc$inst; plan <- inc$plan; paletas <- inc$paletas
  sig_previa <- .sig_informe_preparar(significancia, rp_data_path, rp_inst_path, active_base)   # ADR 0128
  on.exit(options(sig_previa), add = TRUE)
  palette_env <- .graficos_palette_env(paletas, parent = parent.frame())
  plan <- .sig_plan_como_leer(.graficos_calificar_refs_plan(plan, active_base))   # ADR 0128: «Cómo leer» desde la regla
  slides_r <- .graficos_job_rebuild_slides(
    plan, slide_registry, graficador_registry, icon_registry,
    report = report, base_error = base_error, item_label = "la sección"
  )
  report("render", percent = 60, message = "Renderizando documento...")
  tryCatch(
    reporte_word_plan(
      data = readRDS(rp_data_path),
      instrumento = readRDS(rp_inst_path),
      path_docx = result_path,
      presets_ppt = .build_presets(presets),
      presets_word = .build_w_presets(w_presets),
      plan = p_plan(slides = slides_r),
      env_diapos = palette_env,
      mensajes_progreso = FALSE,
      fuente = fuente_documento,
      opciones_documento = opciones_documento %||% list(),
      auto_otros_slides = isTRUE(auto_otros_slides)
    ),
    error = function(e) stop(base_error(conditionMessage(e)), call. = FALSE)
  )
  report("export", percent = 96, message = "Guardando DOCX...")
  list(path = result_path, n_slides = length(slides_r))
}
attr(graficos_job_worker_word, "prosecnur_job_function_name") <- "graficos_job_worker_word"

#' Láminas que el pptx entregado trae de verdad (ADR 0093)
#'
#' Una entrada del plan puede producir varias láminas: la partición en «(cont.)»
#' del compositor nativo y las láminas de «Otros». Contar las entradas del plan
#' le decía a la UI un número que no era el del archivo. Si el archivo no se
#' puede leer, se informa el conteo del plan.
#' @keywords internal
.graficos_laminas_entregadas <- function(path, respaldo) {
  n <- tryCatch(length(officer::read_pptx(path)), error = function(e) NA_integer_)
  if (is.na(n) || n < 1L) respaldo else n
}

