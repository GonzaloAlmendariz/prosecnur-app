# Publicación del tablero como paquete descargable (ADR 0151 §10), en segundo plano.
#
# Arma el paquete de `.tablero_paquete_armar` en un job y lo deja en las
# descargas de la sesión de dos formas: la carpeta y un zip registrado como
# entregable (descarga por /api/files/<file_id>/download y copia junto al
# proyecto con el registro de ADR 0133). No sube nada a ningún destino.
#
# Patrón copiado:
#   - snapshot de sesión para el worker: carga_platform_jobs.R. El hilo
#     principal guarda la sesión en un RDS (`job_save_rds`) y el worker la
#     siembra en su `.session_env[[sid]]`; así `.tablero_paquete_armar` corre sin
#     cambios. El snapshot se borra en `on_cleanup` en cualquier final.
#   - error de dominio y registro del archivo: xlsform_editor_export.R. Un
#     `stop_api` del armado viaja en `result_data = {ok: false, error}` (lo lee
#     `jobResultDomainError()` del front); el zip se registra en `on_complete`,
#     en el proceso principal.
#
# Contrato:
#   POST /api/dashboard/tablero/paquete {formato?: "zip" | "html"} -> {ok: true, job_id, kind}
#        kind = "dashboard.tablero_paquete"; sin formato, zip
#   GET  /api/jobs/<job_id>: progress.phase base -> estados (current/total) -> lista
#        -> datos_personales -> comprimir (zip) o html -> html_revision (HTML único,
#        dashboard_tablero_html_unico.R); status "done" con result_data
#        {ok: true, formato, html, file_id, filename, size, carpeta, resumen, ...} o
#        {ok: false, error: {code, status, message, details}} sin archivos.
#   GET  /api/dashboard/tablero/publicados -> los paquetes registrados en la sesión y los que
#        siguen junto al proyecto (`.tablero_publicados_proyecto`, dashboard_tablero_publicados_carpeta.R)

TABLERO_PUBLICAR_KIND <- "dashboard.tablero_paquete"
# Kind del entregable registrado (catálogo de entregables_catalogo.R, ADR 0133).
TABLERO_PUBLICAR_ENTREGABLE <- "dashboard_tablero_paquete"

# Estimación del resumen, medida el 2026-11-22 en acnur_acg con tres filtros
# declarados y la base ya preparada (carga de la máquina cerca de 10): Panorama
# con dos filtros cruzados, 58 archivos de datos en 14 s y 648 kB; Preguntas, 406
# archivos en 52 s y 3,165 kB, la mitad en las copias .js. Unos 0.12 s y 4.8 kB
# por archivo de datos (su .js pesa lo mismo), más unos 2 s fijos.
TABLERO_PUBLICAR_SEG_BASE <- 2
TABLERO_PUBLICAR_SEG_POR_ARCHIVO <- 0.12
TABLERO_PUBLICAR_BYTES_POR_ARCHIVO <- 4.8 * 1024

# --- Resumen previo (síncrono, sin armar nada) ------------------------------------

#' Casos sin ponderar, con peso > 0, de cada estado con filtro
#' @keywords internal
.tablero_publicar_casos_por_estado <- function(fuente, estados) {
  con_filtro <- Filter(length, estados)
  vars <- unique(unlist(lapply(con_filtro, function(e) vapply(e, `[[`, "", "variable"))))
  data <- fuente$data[, intersect(c(vars, "peso"), names(fuente$data)), drop = FALSE]
  vapply(con_filtro, function(e) .frecuencias_base_con_peso(.tablero_filtrar(data, e)), integer(1))
}

#' Efecto del modo de las cifras en el estudio, solo con conteos
#'
#' Para cada estado con filtro del paquete (cada categoría de un filtro y, si se
#' cruzan dos, cada par) cuenta sus casos: sin ponderar, con peso > 0, en la base
#' analítica con el universo de análisis (`.frecuencias_base_con_peso` sobre
#' `.tablero_filtrar`, la misma cifra que la base de una tabla sin respuestas
#' perdidas). Nivel: el subgrupo del estado, no la base de cada pregunta, que
#' puede ser menor por las respuestas perdidas. No resuelve ni publica nada.
#'   - Modo aviso: `base_pequena` cuenta los estados con 1 a `insuficiente` - 1
#'     casos (llevan el aviso de base pequeña) y `sin_casos` los que tienen 0.
#'   - Modo estricto: `completas` cuenta los estados con `insuficiente` casos o
#'     más, `base_insuficiente` los de `suprimir` a `insuficiente` - 1 (solo
#'     conteos) y `sin_publicar` los de menos de `suprimir`.
#' Los campos del otro modo van null.
#' @keywords internal
.tablero_publicar_efecto <- function(fuente, documento, estados) {
  minimo <- .tablero_minimo_normalizar(documento$minimo_casos)
  estricta <- .tablero_modo(fuente, minimo)$estricta
  n <- .tablero_publicar_casos_por_estado(fuente, estados)
  ins <- as.integer(minimo$insuficiente)
  sup <- as.integer(minimo$suprimir)
  list(modo = if (estricta) "estricta" else "aviso", grupos = length(n), umbral = ins,
       suprimir = if (estricta) sup else NULL,
       base_pequena = if (estricta) NULL else sum(n > 0L & n < ins),
       sin_casos = if (estricta) NULL else sum(n == 0L),
       completas = if (estricta) sum(n >= ins) else NULL,
       base_insuficiente = if (estricta) sum(n >= sup & n < ins) else NULL,
       sin_publicar = if (estricta) sum(n < sup) else NULL)
}

#' Lo que tendría el paquete, sin escribir nada
#'
#' Páginas, bloques, filtros declarados, número de estados con el mismo conteo
#' que el armado (`.tablero_paquete_categorias` y `.tablero_paquete_contar_estados`),
#' si pasa el tope, los archivos de datos exactos del plan del armado
#' (`.tablero_paquete_plan`), qué viaja, peso y tiempo estimados, el efecto en el
#' estudio (`.tablero_publicar_efecto`), los avisos de los recorridos
#' (dashboard_tablero_recorridos.R) y los bloques que no viajan en algún archivo
#' (`omitidos`). Usa la base analítica que Analítica ya tiene preparada (la
#' primera vez la prepara).
#' @keywords internal
.tablero_publicar_resumen <- function(sid, recorrido = NULL) {
  s <- session_get(sid)
  # El dashboard sin recorridos o un recorrido solo (dashboard_tablero_paquete_entrega.R).
  documento <- .tablero_documento_a_publicar(.tablero_leer(s), recorrido)
  paginas <- length(documento$paginas)
  bloques <- sum(vapply(documento$paginas, function(p) length(p$bloques), integer(1)))
  imagenes <- length(.tablero_imagenes_del_documento(documento))
  pasos <- sum(vapply(documento$recorridos %||% list(), function(r) length(r$pasos), integer(1)))
  info <- .tablero_bases_info(sid, s)
  out <- list(paginas = paginas, bloques = bloques, filtros = documento$cortes,
              # Varias bases (contrato E3 §15): con más de una base y el tablero sin fijar la suya,
              # el armado falla con E_TABLERO_BASE_SIN_FIJAR (D8); el resumen lo anticipa.
              bases = list(usadas = list(), sin_fijar = .tablero_base_sin_fijar(documento, info),
                           faltantes = as.list(.tablero_bases_faltantes(.tablero_documento_con_graficos(documento), info)),
                           predeterminada = documento$bases$predeterminada %||% (if (is.na(info$activa)) NULL else info$activa)),
              estados = 0L, tope = TABLERO_PAQUETE_MAX_ESTADOS, pasa_tope = FALSE,
              archivos_de_datos = 0L, archivos_js = 0L, peso_estimado_bytes = 0L, segundos_estimados = 0,
              viaja = list(paginas = paginas, bloques = bloques, recorridos = length(documento$recorridos),
                           pasos = pasos, imagenes = imagenes, geo = FALSE,
                           ficha = .tablero_paquete_ficha_pedida(documento),   # dashboard_tablero_paquete_estudio.R
                           visor = !is.null(.tablero_paquete_visor_origen())),
              efecto = NULL, recorridos = .tablero_recorridos_sin_avisos(), omitidos = list(),
              # Peso del archivo HTML único por partes (dashboard_tablero_html_unico.R); null si no se puede armar.
              html = NULL)
  if (!paginas) return(out)
  # Los gráficos propios de los recorridos cuentan como bloques para las bases (dashboard_tablero_escenas.R).
  ctx <- .tablero_ctx(sid, .tablero_documento_con_graficos(documento))
  out$bases$usadas <- as.list(.tablero_bases_usadas(ctx$documento, .tablero_ctx_activa(ctx)))
  # Sin base fija o con una base que ya no existe no se calcula nada más: el armado fallaría igual.
  if (isTRUE(out$bases$sin_fijar) || length(out$bases$faltantes)) return(out)
  fuente <- .tablero_ctx_fuente(ctx)
  categorias <- .tablero_paquete_categorias_bases(ctx)
  # Con las combinaciones de varias opciones que admite cada filtro (dashboard_tablero_paquete.R).
  topes <- .tablero_paquete_opciones_a_la_vez(categorias, documento$cortes$cruzar_dos, documento$proteccion %||% "aviso",
                                              isTRUE(documento$cortes$varias_opciones))
  estados <- .tablero_paquete_contar_estados(categorias, documento$cortes$cruzar_dos, topes)
  out$estados <- estados
  out$opciones_a_la_vez <- topes
  out$pasa_tope <- estados > TABLERO_PAQUETE_MAX_ESTADOS
  activa <- .tablero_ctx_activa(ctx)
  out$viaja$geo <- any(unlist(lapply(documento$paginas, function(p) vapply(p$bloques, function(b) {
    .tablero_geo_es_mapa(b) && !is.null(.tablero_territorio_del_bloque(documento, p, b, activa))
  }, logical(1)))))
  out$recorridos <- .tablero_recorridos_revisar(fuente, documento, s, categorias, ctx = ctx)
  # Sobre el tope no se arma el plan (sería tan largo como el armado): basta el número de estados.
  if (out$pasa_tope) return(out)
  plan <- .tablero_paquete_plan(documento, categorias, activa)
  # Más los de `datos/_recorridos/` (dashboard_tablero_paquete_escenas.R).
  # El plan de "comparar por" es el del armado (dashboard_tablero_paquete_comparar.R).
  comparar <- .tablero_paquete_comparar_plan(ctx, documento)
  # Más los de `datos/_comparar/`, el "Comparar por" del lector en cada página
  # (dashboard_tablero_paquete_comparar_pagina.R), con el mismo plan que usa el armado.
  comparar_pagina <- .tablero_paquete_comparar_pagina_plan(ctx, documento)
  archivos_del_plan <- length(.tablero_paquete_plan_rutas(plan))
  archivos <- archivos_del_plan +
    length(.tablero_paquete_escenas_rutas(documento, categorias, activa, comparar)) +
    length(comparar_pagina)
  out$archivos_de_datos <- as.integer(archivos)
  # Cada JSON que lee el visor (tablero, datos, geo y ficha del estudio) va también como .js.
  out$archivos_js <- as.integer(archivos + 1L + as.integer(out$viaja$geo) + as.integer(out$viaja$ficha))
  # Más cada imagen y su copia .js (dashboard_tablero_paquete_recursos_js.R).
  out$peso_estimado_bytes <- as.integer(round(2 * archivos * TABLERO_PUBLICAR_BYTES_POR_ARCHIVO +
                                                .tablero_paquete_recursos_peso(s, documento)))
  out$segundos_estimados <- round(TABLERO_PUBLICAR_SEG_BASE + archivos * TABLERO_PUBLICAR_SEG_POR_ARCHIVO, 1)
  # El efecto se cuenta en la base predeterminada, con los filtros que se le aplican.
  out$efecto <- .tablero_publicar_efecto(fuente, .tablero_ctx_documento(ctx, fuente$base), plan$estados)
  # Con un filtro a la vez y dos o más declarados: cuánto pesaría combinar dos (dashboard_tablero_publicar_dos_filtros.R).
  out$con_dos_filtros <- .tablero_publicar_con_dos_filtros(fuente, documento, categorias, activa, archivos_del_plan, out)
  out$omitidos <- plan$omitidos
  out$html <- .tablero_html_unico_estimar_resumen(s, documento, plan, categorias, activa, out, comparar, comparar_pagina)
  out
}

# --- Worker ------------------------------------------------------------------------

# Traduce un fallo del armado al error de dominio que viaja en `result_data`.
# Un `stop_api` viaja tal cual; cualquier otro error sale como
# E_TABLERO_PAQUETE_FALLO con su referencia y sin el mensaje crudo.
.tablero_publicar_error <- function(e) {
  if (inherits(e, "api_error")) {
    return(list(ok = FALSE, error = list(
      code = e$code, status = as.integer(e$status %||% 500L),
      message = conditionMessage(e), details = e$details)))
  }
  error_id <- .api_error_id()
  message(sprintf("[prosecnur-app] E_TABLERO_PAQUETE_FALLO %s: %s", error_id, conditionMessage(e)))
  list(ok = FALSE, error = list(
    code = "E_TABLERO_PAQUETE_FALLO", status = 500L,
    message = sprintf("No se pudo armar el paquete del tablero (ref. %s).", error_id),
    details = list(error_id = error_id)))
}

# Zip con todo lo que tiene la carpeta, rutas relativas a ella (carpetas vacías incluidas).
.tablero_publicar_comprimir <- function(carpeta, zip_path) {
  # Solo el primer nivel: `mode = "mirror"` ya recorre cada carpeta. Pasarle además
  # el listado recursivo metía cada archivo de datos/ varias veces en el zip.
  contenido <- list.files(carpeta, all.files = TRUE, recursive = FALSE, no.. = TRUE)
  if (file.exists(zip_path)) unlink(zip_path)
  zip::zip(zip_path, files = contenido, root = carpeta, mode = "mirror")
  invisible(zip_path)
}

#' Formato pedido para el paquete: "zip" (sin formato) o "html"
#' @keywords internal
.tablero_publicar_formato <- function(formato) {
  if (is.null(formato)) return("zip")
  if (!(is.character(formato) && length(formato) == 1L && !is.na(formato) && formato %in% c("zip", "html"))) {
    stop_api(400, "E_BAD_REQUEST", "'formato' debe ser \"zip\" o \"html\".",
             details = list(campo = "formato", admitidos = list("zip", "html")))
  }
  formato
}

# Un trabajo que falla no deja ni la carpeta ni el archivo.
.tablero_publicar_limpiar <- function(carpeta, result_path) {
  unlink(carpeta, recursive = TRUE, force = TRUE)
  if (!is.null(result_path)) unlink(result_path, force = TRUE)
}

#' Trabajo del job de publicación (corre en el worker callr)
#'
#' Top-level a propósito: el bootstrap de jobs.R lo vuelve a resolver por nombre
#' en el namespace cargado. Recibe solo rutas y escalares: la sesión viaja en el
#' RDS `state_path`. Si algo falla, no deja ni la carpeta ni el archivo. Con
#' `formato = "html"` el resultado es el HTML único armado desde la carpeta ya
#' verificada (dashboard_tablero_html_unico.R), y la carpeta se borra al terminar:
#' se arma solo el formato elegido.
#' @keywords internal
tablero_paquete_job_runner <- function(sid, state_path, carpeta, result_path, progress_path = NULL, formato = "zip",
                                       recorrido = NULL) {
  progreso <- job_progress_writer(progress_path)
  tryCatch({
    formato <- .tablero_publicar_formato(formato)
    .session_env[[sid]] <- readRDS(state_path)
    # Sin visor incrustable no se calcula nada.
    if (identical(formato, "html")) .tablero_html_unico_visor_partes(.tablero_paquete_visor_origen())
    progreso("base", percent = 2, message = "Preparando la base")
    indice <- .tablero_paquete_armar(sid, carpeta, progreso = progreso, recorrido = recorrido)
    html <- NULL
    if (identical(formato, "html")) {
      html <- .tablero_html_unico_publicar(carpeta, result_path, progreso)
      unlink(carpeta, recursive = TRUE, force = TRUE)
    } else {
      progreso("comprimir", percent = 97, message = "Comprimiendo")
      .tablero_publicar_comprimir(carpeta, result_path)
    }
    list(ok = TRUE, formato = formato, html = html, resumen = indice$resumen, recorrido = recorrido,
         peso_total_bytes = indice$peso_total_bytes, archivos = length(indice$archivos), visor = isTRUE(indice$visor))
  }, error = function(e) {
    .tablero_publicar_limpiar(carpeta, result_path)
    .tablero_publicar_error(e)
  })
}

# --- Lanzamiento y cierre (proceso principal) ----------------------------------------

# `on_complete`: registra el zip o el HTML único como entregable y publica el
# resultado. Un fallo del worker se publica como error de dominio y no deja archivos.
.tablero_publicar_on_complete <- function(sid, filename, carpeta, formato = "zip", recorrido = NULL) {
  force(sid); force(filename); force(carpeta); force(formato); force(recorrido)
  html <- identical(formato, "html")
  function(j) {
    data <- j$result_data %||% list()
    tryCatch({
      if (!isTRUE(data$ok)) {
        unlink(carpeta, recursive = TRUE, force = TRUE)
        if (!is.null(j$result_path)) unlink(j$result_path, force = TRUE)
        if (!is.list(data$error)) data <- .tablero_publicar_error(simpleError("el trabajo no devolvió resultado"))
        return(data)
      }
      if (is.null(j$result_path) || !file.exists(j$result_path)) stop("el trabajo terminó sin escribir el archivo")
      s <- session_get(sid)
      out_path <- file.path(s$dir, "downloads", paste0(uuid::UUIDgenerate(), if (html) ".html" else ".zip"))
      dir.create(dirname(out_path), recursive = TRUE, showWarnings = FALSE)
      if (!file.rename(j$result_path, out_path)) {
        file.copy(j$result_path, out_path, overwrite = TRUE)
        unlink(j$result_path)
      }
      meta <- .register_output_file(sid, .tablero_entrega_kind(formato, recorrido), out_path,
                                    original_name = filename)
      entregable_respuesta(list(
        ok = TRUE, formato = formato, html = data$html, recorrido = recorrido,
        file_id = meta$file_id, filename = meta$original_name, size = meta$size,
        # Solo el nombre de la carpeta: la ruta de la sesión no se publica. El HTML único no deja carpeta.
        carpeta = if (html) NULL else basename(carpeta),
        resumen = data$resumen, peso_total_bytes = data$peso_total_bytes,
        archivos = data$archivos, visor = data$visor
      ), meta)
    }, error = function(e) {
      unlink(carpeta, recursive = TRUE, force = TRUE)
      .tablero_publicar_error(e)
    })
  }
}

#' Lanza el job que arma el paquete del tablero
#'
#' Valida que haya documento con al menos una página antes de lanzar y, para el
#' HTML único, que el visor instalado se pueda incrustar.
#' @return `list(ok, job_id, kind)`, el formato de los demás jobs.
#' @keywords internal
.tablero_publicar_lanzar <- function(sid, formato = "zip", recorrido = NULL) {
  formato <- .tablero_publicar_formato(formato)
  s <- session_get(sid)
  documento <- .tablero_leer(s)
  # Un recorrido que no está o no tiene escenas falla aquí, antes de lanzar (dashboard_tablero_paquete_entrega.R).
  recorrido <- .tablero_entrega_recorrido(recorrido)
  if (!is.null(recorrido)) .tablero_documento_a_publicar(documento, recorrido)
  if (!length(documento$paginas)) {
    stop_api(409, "E_TABLERO_PAQUETE_VACIO", "El tablero no tiene páginas: no hay nada que publicar.")
  }
  # Un estudio de varias bases no publica un tablero que no dice de qué base es (D8).
  .tablero_exigir_base_fijada(documento, .tablero_bases_info(sid, s))   # dashboard_tablero_bases.R
  if (identical(formato, "html")) .tablero_html_unico_visor_partes(.tablero_paquete_visor_origen())
  kind <- .tablero_entrega_kind(formato, recorrido)
  filename <- .export_filename(sid, kind, if (identical(formato, "html")) "html" else "zip",
                               detalle = .tablero_entrega_detalle(documento, recorrido))
  # La copia junto al proyecto se mide antes de armar: una ruta larga falla aquí y no al final
  # (dashboard_tablero_publicar_ruta.R).
  .tablero_publicar_exigir_ruta_corta(s, kind, filename)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  state_path <- job_save_rds(sid, "tablero_paquete_estado", s)
  runner <- tablero_paquete_job_runner
  attr(runner, "prosecnur_job_function_name") <- "tablero_paquete_job_runner"
  job_id <- tryCatch(
    job_submit(
      sid = sid,
      kind = TABLERO_PUBLICAR_KIND,
      func = runner,
      args = list(sid = sid, state_path = state_path, carpeta = carpeta, formato = formato, recorrido = recorrido),
      result_filename = filename,
      on_complete = .tablero_publicar_on_complete(sid, filename, carpeta, formato, recorrido),
      # El snapshot de la sesión no sobrevive al job, termine como termine.
      on_cleanup = function(j) job_unlink_inputs(state_path)
    ),
    error = function(e) {
      job_unlink_inputs(state_path)
      stop(e)
    }
  )
  list(ok = TRUE, job_id = job_id, kind = TABLERO_PUBLICAR_KIND)
}

# --- Publicados (lectura pura) ---------------------------------------------------------

# Índice de un zip publicado, o NULL si el archivo ya no está o no trae un
# indice.json legible. NULL no se traga: quien llama lo lista sin cifras y avisa.
.tablero_publicados_indice <- function(path) {
  if (!is.character(path) || length(path) != 1L || is.na(path) || !file.exists(path)) return(NULL)
  leer <- function() {
    con <- unz(path, "indice.json", encoding = "UTF-8")
    on.exit(close(con), add = TRUE)
    readLines(con, warn = FALSE)
  }
  # Un zip roto o sin índice se reporta como no disponible (aviso con su causa), no como error de la ruta.
  tryCatch(jsonlite::fromJSON(paste(leer(), collapse = "\n"), simplifyVector = FALSE),
           error = function(e) NULL, warning = function(w) NULL)
}

#' Paquetes del tablero publicados en la sesión
#'
#' Lee el registro de entregables de la sesión (`s$files`, kinds
#' `dashboard_tablero_paquete`, `dashboard_tablero_html` y los dos de un recorrido): es lo único que el contrato de artefactos
#' registra, y no viaja en el `.pulso` (los entregables se guardan al lado del
#' proyecto, ADR 0005 y 0133), así que el alcance es la sesión (`alcance:
#' "sesion"`). Por paquete: `file_id` (descarga por /api/files/<id>/download),
#' `archivo` (nombre público), `formato` ("zip" o "html"), `entrega` ("tablero" o "recorrido"), `fecha` (registro, UTC),
#' `peso_bytes` (del archivo), `disponible` y, leídos del `indice.json` del zip o del
#' bloque `indice.json` del HTML (`.tablero_html_unico_indice`), `paginas`, `bloques` y
#' `combinaciones` (estados de filtro del lector: sin filtro, cada categoría y
#' cada par). `guardado_en`: la copia junto al proyecto, o null. `origen`: "sesion" si se
#' publicó en esta sesión, "carpeta" si se leyó de Entregables/Dashboard al volver a abrir el
#' proyecto (dashboard_tablero_publicados_carpeta.R). `revision`: la del documento con que se armó
#' (`NA` si no se lee); `titulo`: el del tablero dentro del archivo (`NA` si no se lee); `desactualizado`: el tablero tiene una revisión posterior. Del más reciente al
#' más antiguo.
#'
#' Un archivo que ya no está o no se puede leer se lista igual con `disponible:
#' false` y sin las cifras del índice, y lleva el aviso `paquete_sin_archivo`.
#' @return `list(alcance, publicados, avisos)`.
#' @keywords internal
.tablero_publicados <- function(s) {
  kinds <- .tablero_publicados_kinds()   # dashboard y recorridos (dashboard_tablero_publicados_carpeta.R)
  de_recorrido <- c(TABLERO_RECORRIDO_ENTREGABLE, TABLERO_RECORRIDO_HTML_ENTREGABLE)
  metas <- Filter(function(m) is.list(m) && isTRUE(m$kind %in% kinds), s$files %||% list())
  metas <- unname(metas)
  # Del más reciente al más antiguo; a igual segundo, el último registrado primero.
  fechas <- vapply(metas, function(m) as.character(m$uploaded_at %||% ""), character(1))
  metas <- metas[order(fechas, seq_along(metas), decreasing = TRUE)]
  avisos <- list()
  vigente <- suppressWarnings(as.integer(.tablero_leer(s)$revision %||% NA_integer_))
  publicados <- lapply(metas, function(m) {
    formato <- names(kinds)[match(m$kind, kinds)]
    ix <- if (identical(formato, "html")) .tablero_html_unico_indice(m$path) else .tablero_publicados_indice(m$path)
    origen <- if (identical(m$origen, "carpeta")) "carpeta" else "sesion"
    if (is.null(ix)) {
      donde <- if (identical(origen, "carpeta")) "en Entregables/Dashboard junto al proyecto" else "en la carpeta de la sesión"
      avisos[[length(avisos) + 1L]] <<- list(
        codigo = "paquete_sin_archivo", file_id = m$file_id, archivo = m$original_name,
        mensaje = sprintf("%s '%s' ya no está %s o no se puede leer: publícalo otra vez para descargarlo.",
                          if (identical(formato, "html")) "El archivo" else "El paquete", m$original_name, donde))
    }
    resumen <- ix$resumen
    doc <- .tablero_publicado_documento(m$path, formato)
    revision <- doc$revision
    list(file_id = m$file_id, archivo = m$original_name, formato = formato,
         entrega = if (m$kind %in% de_recorrido) "recorrido" else "tablero", fecha = m$uploaded_at %||% NA_character_,
         peso_bytes = as.integer(m$size %||% NA_integer_), disponible = !is.null(ix),
         paginas = as.integer(resumen$paginas %||% NA_integer_),
         bloques = as.integer(resumen$bloques %||% NA_integer_),
         combinaciones = as.integer(resumen$estados %||% NA_integer_),
         guardado_en = as.character(m$guardado_en %||% NA_character_), origen = origen,
         titulo = doc$titulo,   # dashboard_tablero_publicados_revision.R
         revision = revision,
         desactualizado = .tablero_publicado_desactualizado(revision, vigente))
  })
  list(alcance = "sesion", publicados = publicados, avisos = avisos)
}
