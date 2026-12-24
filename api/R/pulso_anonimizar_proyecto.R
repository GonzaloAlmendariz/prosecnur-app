# =============================================================================
# Anonimización de un .pulso completo — orquestación
# =============================================================================
#
# `pulso_anonimizar.R` tiene las primitivas (clasificar, seudonimizar, desplazar
# GPS). Acá vive el recorrido: abrir el zip, barrer el `state.rds` y los XLSX de
# `files/`, y regrabar un `.pulso` equivalente sin datos personales.
#
# El recorrido del state es genérico y recursivo, no una lista de ramas
# conocidas. Es deliberado: el state tiene decenas de ramas (snapshot de
# monitoreo, caches de dashboard por scope, reportes territoriales, ocurrencias)
# y una lista explícita quedaría desactualizada al primer módulo nuevo. Buscar
# todo data.frame en cualquier profundidad falla del lado seguro.
#
# Se corre en DOS pasadas sobre el proyecto entero:
#   1. Recolección — se construye el diccionario de nombres reales barriendo
#      todas las tablas (state + XLSX).
#   2. Aplicación — se anonimizan las columnas estructuradas y se barren las
#      preguntas abiertas con el diccionario COMPLETO.
# Dos pasadas y no una porque un nombre puede estar estructurado en una base y
# suelto dentro de un texto abierto de otra; con una sola pasada el segundo caso
# se escaparía según el orden de recorrido.

.PULSO_ANON_MAX_PROFUNDIDAD <- 12L

# -----------------------------------------------------------------------------
# Recorrido genérico del state
# -----------------------------------------------------------------------------

# Aplica `fn` a cada data.frame encontrado y reconstruye la estructura con el
# resultado. `fn(df, ruta)` devuelve el data.frame reemplazado.
.pulso_anon_map_dataframes <- function(x, fn, ruta = "", profundidad = 0L) {
  if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD) return(x)
  if (is.data.frame(x)) return(fn(x, ruta))
  if (!is.list(x) || !length(x)) return(x)
  nombres <- names(x)
  for (i in seq_along(x)) {
    hijo <- x[[i]]
    if (!is.list(hijo) && !is.data.frame(hijo)) next
    etiqueta <- if (!is.null(nombres) && nzchar(nombres[[i]] %||% "")) nombres[[i]] else paste0("[[", i, "]]")
    x[[i]] <- .pulso_anon_map_dataframes(hijo, fn, paste0(ruta, "/", etiqueta), profundidad + 1L)
  }
  x
}

# Igual que el anterior pero solo lee: acumula sin reconstruir.
.pulso_anon_walk_dataframes <- function(x, fn, ruta = "", profundidad = 0L) {
  if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD) return(invisible(NULL))
  if (is.data.frame(x)) { fn(x, ruta); return(invisible(NULL)) }
  if (!is.list(x) || !length(x)) return(invisible(NULL))
  nombres <- names(x)
  for (i in seq_along(x)) {
    hijo <- x[[i]]
    if (!is.list(hijo) && !is.data.frame(hijo)) next
    etiqueta <- if (!is.null(nombres) && nzchar(nombres[[i]] %||% "")) nombres[[i]] else paste0("[[", i, "]]")
    .pulso_anon_walk_dataframes(hijo, fn, paste0(ruta, "/", etiqueta), profundidad + 1L)
  }
  invisible(NULL)
}

.pulso_anon_state_como_lista <- function(s) {
  if (is.environment(s)) {
    claves <- ls(envir = s, all.names = TRUE)
    out <- stats::setNames(lapply(claves, function(k) get(k, envir = s)), claves)
    return(list(datos = out, era_env = TRUE))
  }
  list(datos = s, era_env = FALSE)
}

.pulso_anon_lista_como_state <- function(lista, era_env) {
  if (!era_env) return(lista)
  env <- new.env(parent = emptyenv())
  for (k in names(lista)) assign(k, lista[[k]], envir = env)
  env
}

# -----------------------------------------------------------------------------
# XLSX de files/
# -----------------------------------------------------------------------------

# Los inputs del proyecto viajan en `files/`. Se anonimizan las hojas de datos;
# el XLSForm (survey/choices/settings) se deja intacto porque es el instrumento,
# no la respuesta — salvo que traiga una hoja de datos embebida.
.PULSO_ANON_HOJAS_INSTRUMENTO <- c("survey", "choices", "settings", "external_choices")

.pulso_anon_es_xlsx <- function(path) grepl("\\.xlsx?$", tolower(path))

.pulso_anon_leer_hojas <- function(path) {
  hojas <- tryCatch(readxl::excel_sheets(path), error = function(e) character())
  out <- list()
  for (h in hojas) {
    if (tolower(h) %in% .PULSO_ANON_HOJAS_INSTRUMENTO) next
    df <- tryCatch(
      readxl::read_excel(path, sheet = h, col_types = "text", .name_repair = "minimal"),
      error = function(e) NULL
    )
    if (is.data.frame(df) && nrow(df)) out[[h]] <- as.data.frame(df, stringsAsFactors = FALSE)
  }
  out
}

# -----------------------------------------------------------------------------
# Guarda: el destino nunca es el origen
# -----------------------------------------------------------------------------

# Ruta canónica de un archivo, exista o no. `normalizePath` sólo resuelve
# enlaces simbólicos de lo que existe: para un destino nuevo se resuelve su
# carpeta y se le pega el nombre. En macOS y Windows el sistema de archivos no
# distingue mayúsculas, así que la comparación tampoco.
.pulso_anon_ruta_canonica <- function(path) {
  path <- path.expand(as.character(path))
  canon <- if (file.exists(path)) {
    normalizePath(path, mustWork = FALSE)
  } else {
    file.path(normalizePath(dirname(path), mustWork = FALSE), basename(path))
  }
  if (.Platform$OS.type == "windows" || identical(Sys.info()[["sysname"]], "Darwin")) {
    canon <- tolower(canon)
  }
  canon
}

#' Detiene la anonimización si el destino es el mismo archivo que el origen.
#'
#' Anonimizar escribe el destino borrando antes lo que haya, y el script borra
#' el destino cuando el fixture no pasa sus controles. Con `--destino` igual a
#' `--origen` (o la misma ruta escrita relativa, o por un enlace) eso borraba el
#' `.pulso` del cliente. Se comprueba antes de tocar ningún archivo, en las
#' funciones y no sólo en el script, porque las dos se pueden llamar sueltas.
#' @keywords internal
.pulso_anon_exigir_destino_distinto <- function(origen, destino) {
  if (is.null(origen) || is.null(destino)) return(invisible(TRUE))
  if (identical(.pulso_anon_ruta_canonica(origen), .pulso_anon_ruta_canonica(destino))) {
    stop("El destino es el mismo archivo que el origen; elige otro destino para no sobrescribir el .pulso original.",
         call. = FALSE)
  }
  invisible(TRUE)
}

# -----------------------------------------------------------------------------
# API principal
# -----------------------------------------------------------------------------

#' Anonimiza un .pulso real y escribe un fixture publicable.
#'
#' @param origen ruta al .pulso real
#' @param destino ruta del .pulso anonimizado a escribir
#' @param sal cadena secreta que ancla los seudónimos. Misma sal -> mismo
#'   resultado; sales distintas producen fixtures no correlacionables entre sí.
#' @param slug identificador del proyecto, usado en el reporte.
#' @param agrupar_menores_de los valores de variables geográficas de texto
#'   libre con menos casos que este número pasan a "Otro"; 0 (por defecto) no
#'   agrupa y sólo avisa (pulso_anonimizar_celdas.R).
#' @return lista con el reporte de lo que se tocó.
pulso_anonimizar_archivo <- function(origen, destino, sal, slug = NULL, agrupar_menores_de = 0L) {
  .pulso_anon_exigir_destino_distinto(origen, destino)
  if (!file.exists(origen)) {
    stop(sprintf("No encuentro el .pulso de origen: %s", origen), call. = FALSE)
  }
  if (!nzchar(sal %||% "")) {
    stop("La sal de anonimizacion no puede ser vacia.", call. = FALSE)
  }
  slug <- slug %||% tools::file_path_sans_ext(basename(origen))
  offset <- .pulso_pii_gps_offset(sal)

  stage <- tempfile("pulso-anon-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(origen, exdir = stage)

  state_path <- file.path(stage, "state.rds")
  if (!file.exists(state_path)) {
    stop(sprintf("El .pulso no tiene state.rds: %s", origen), call. = FALSE)
  }
  s_raw <- readRDS(state_path)
  envuelto <- .pulso_anon_state_como_lista(s_raw)
  estado <- envuelto$datos

  # Deduplicar ANTES de tocar nada. Dos copias del mismo input son idénticas
  # byte a byte mientras nadie las reescriba; en cuanto el anonimizador las
  # regraba con openxlsx dejan de serlo —el formato xlsx es un zip y cada
  # escritura produce metadatos distintos— y el hash ya no las agrupa. Hacerlo
  # primero además ahorra anonimizar el mismo archivo dos veces.
  # Los contactos de las campañas de correo (ADR 0112) no se anonimizan: se
  # vacían. Antes de deduplicar, para que ni siquiera entren al hash.
  contactos_retirados <- .cmail_contactos_anon_vaciar(stage)
  # Igual la base del cliente de las campañas telefónicas (ADR 0156 §5).
  base_cliente_retirada <- .mtbc_anon_vaciar(stage)
  dedup <- .pulso_anon_deduplicar_files(estado, file.path(stage, "files"))
  estado <- dedup$estado

  archivos <- list.files(file.path(stage, "files"), full.names = TRUE, recursive = TRUE)
  archivos_xlsx <- archivos[.pulso_anon_es_xlsx(archivos)]

  # --- Pasada 1: diccionario global de nombres -------------------------------
  diccionario <- character()
  nombres_rol <- character()
  acumular <- function(df, ruta) {
    nombres_rol <<- c(nombres_rol, .pulso_pii_roles_nombres(df))
    res <- pulso_anonimizar_data(df, sal = sal, offset_gps = offset)
    nuevos <- res$diccionario[!(names(res$diccionario) %in% names(diccionario))]
    diccionario <<- c(diccionario, nuevos)
    invisible(NULL)
  }
  .pulso_anon_walk_dataframes(estado, acumular, ruta = "state")
  hojas_por_archivo <- list()
  for (p in archivos_xlsx) {
    hojas <- .pulso_anon_leer_hojas(p)
    if (!length(hojas)) next
    hojas_por_archivo[[p]] <- hojas
    for (h in names(hojas)) acumular(hojas[[h]], paste0(basename(p), "!", h))
  }
  # La lista de encuestadores de Monitoreo es una lista de registros, no un
  # data.frame: el recorrido genérico no la ve. Su mapa se toma del estado
  # original, que la pasada 1 no modifica (pulso_anonimizar_roster.R), y suma a
  # las personas de las columnas de rol (entrevistador, supervisor, digitador)
  # para que todas salgan de la misma derivación.
  roster <- .pulso_anon_roster_mapa(estado, sal, nombres_extra = unique(nombres_rol))
  # Los nombres de la lista entran al diccionario con SU seudónimo, para que una
  # abierta que nombre al encuestador diga lo mismo que la lista.
  diccionario <- c(roster$nombres, diccionario[!(names(diccionario) %in% names(roster$nombres))])

  # --- Pasada 2: aplicar ------------------------------------------------------
  reporte_tablas <- list()
  # Lo que cada tabla cambió (original -> anonimizado), para traducir después
  # las decisiones guardadas que nombran esos valores (pulso_anonimizar_criterios.R).
  pares_cambiados <- character()
  # Celdas pequeñas e instituciones (pulso_anonimizar_celdas.R).
  diseno <- .pulso_anon_variables_diseno(estado)
  celdas_agrupadas <- list()
  celdas_pequenas <- list()
  instituciones <- list()
  aplicar <- function(df, ruta) {
    res <- pulso_anonimizar_data(df, sal = sal, offset_gps = offset, roster = roster)
    marcado <- .pulso_anon_roster_marcar(res$data, roster)
    abiertas <- pulso_anonimizar_abiertas(marcado$data, diccionario, sal = sal)
    if (length(res$columnas) || abiertas$reemplazos > 0 || marcado$reemplazos > 0) {
      reporte_tablas[[length(reporte_tablas) + 1L]] <<- list(
        ruta = ruta,
        filas = nrow(df),
        columnas_pii = res$columnas,
        columnas_abiertas = abiertas$columnas,
        reemplazos_abiertas = abiertas$reemplazos,
        reemplazos_encuestadores = marcado$reemplazos
      )
    }
    final <- .pulso_anon_roster_restaurar(abiertas$data, roster)
    nuevos <- .pulso_anon_pares_cambiados(df, final)
    nuevos <- nuevos[!(names(nuevos) %in% names(pares_cambiados))]
    pares_cambiados <<- c(pares_cambiados, nuevos)
    # Después de los pares: "Otro" no es un seudónimo y no se traduce.
    if (!.pulso_anon_ruta_es_diseno(ruta, diseno)) {
      celdas <- .pulso_anon_agrupar_celdas(final, agrupar_menores_de, diseno$variables)
      final <- celdas$data
      celdas_agrupadas <<- c(celdas_agrupadas, .pulso_anon_filas_reporte(celdas$agrupadas, ruta))
      celdas_pequenas <<- c(celdas_pequenas, .pulso_anon_filas_reporte(celdas$candidatas, ruta))
    }
    instituciones <<- c(instituciones, .pulso_anon_filas_reporte(.pulso_anon_columnas_institucion(final), ruta))
    final
  }
  roster_aplicado <- .pulso_anon_roster_aplicar(estado, roster)
  estado <- roster_aplicado$estado
  estado <- .pulso_anon_map_dataframes(estado, aplicar, ruta = "state")
  # Y fuera de las tablas: los tokens de caché de Monitoreo llevan la lista
  # serializada en JSON.
  estado <- .pulso_anon_roster_barrer_textos(estado, roster)

  for (p in names(hojas_por_archivo)) {
    hojas <- hojas_por_archivo[[p]]
    tocado <- FALSE
    for (h in names(hojas)) {
      nueva <- aplicar(hojas[[h]], paste0(basename(p), "!", h))
      if (!identical(nueva, hojas[[h]])) { hojas[[h]] <- nueva; tocado <- TRUE }
    }
    if (!tocado) next
    # Reescribir solo las hojas de datos, preservando las del instrumento.
    .pulso_anon_reescribir_xlsx(p, hojas)
  }
  # Después del barrido de XLSX, que si no lo pisaría con su versión celda a celda.
  roster_fuentes <- .pulso_anon_roster_reescribir_fuentes(estado, file.path(stage, "files"))
  # Y el XML de todo xlsx: el genérico salta las hojas del instrumento y los
  # archivos que readxl no abre, y ahí también viajan encuestadores.
  roster_xlsx <- .pulso_anon_roster_barrer_xlsx_crudo(file.path(stage, "files"), roster)

  # Las decisiones guardadas nombran los valores que acaban de cambiar. Sin este
  # paso el fixture queda inconsistente consigo mismo y no puede reproducir su
  # propio marco; la lógica vive en pulso_anonimizar_criterios.R.
  criterios <- .pulso_anon_traducir_criterios(estado, diccionario, pares = pares_cambiados)
  estado <- criterios$estado
  # Control de la traducción: textos del estado que siguen siendo un original.
  # Fuera de Cálculo de muestra se esperan en el instrumento, que no se traduce
  # a propósito; el reporte dice en qué ramas, sin copiar los valores.
  sin_traducir <- .pulso_anon_valores_sin_traducir(estado, diccionario, pares = pares_cambiados)

  # **El padrón de aulas se purga aquí, no se anonimiza.** Seudonimizar sus
  # códigos no serviría de nada: su única función es traducir un código REAL que
  # viene en una respuesta, así que un padrón con códigos falsos no traduce —es
  # peso muerto con forma de PII—. Y este es el sitio: `.pulso_strip_caches()`
  # corre en el guardado normal, donde el padrón SÍ debe sobrevivir; lo que sale
  # del equipo pasa por aquí. Queda su corte: los conteos, sin códigos.
  purga <- monitoreo_aulas_padron_purgar(estado, motivo = "purga al exportar")
  estado <- purga$estado

  # Los logos del cliente identifican al cliente: PNG neutro + nombre genérico
  # (pulso_anonimizar_logos.R).
  logos <- .pulso_anon_logos_neutralizar(estado, file.path(stage, "files"), sal = sal)
  estado <- logos$estado

  # Las notas y justificaciones de la bitácora de Hojas de ruta son texto libre:
  # pueden nombrar personas o lugares. Se retiran (ADR 0115 §4, enmienda U17).
  estado <- hojas_ruta_bitacora_anonimizar(estado)
  # La nota de los casos marcados para supervisar también es texto libre
  # (monitoreo_supervision_marcados.R): se vacía, el código queda.
  estado <- monitoreo_supervision_marcados_anonimizar(estado)
  # La metadata de la base del cliente que se vació arriba (ADR 0156 §5): la ronda queda sin base.
  estado <- .mtbc_anon_estado(estado)

  saveRDS(.pulso_anon_lista_como_state(estado, envuelto$era_env), state_path)

  # Marca de procedencia en el manifest: un fixture publicado debe declarar que
  # fue anonimizado, para que nadie lo confunda con el proyecto del cliente.
  manifest_path <- file.path(stage, "manifest.json")
  if (file.exists(manifest_path)) {
    manifest <- jsonlite::fromJSON(manifest_path, simplifyVector = FALSE)
    manifest$anonimizacion <- list(
      schema = PULSO_ANONIMIZACION_SCHEMA,
      slug = slug,
      aplicada = TRUE,
      tablas_tocadas = length(reporte_tablas)
    )
    writeLines(jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE), manifest_path)
  }

  dir.create(dirname(destino), recursive = TRUE, showWarnings = FALSE)
  if (file.exists(destino)) unlink(destino, force = TRUE)
  entradas <- list.files(stage, recursive = FALSE)
  zip::zip(zipfile = destino, files = entradas, root = stage)

  list(
    schema = PULSO_ANONIMIZACION_SCHEMA,
    slug = slug,
    origen = origen,
    destino = destino,
    tablas = reporte_tablas,
    n_tablas_tocadas = length(reporte_tablas),
    n_nombres_seudonimizados = length(diccionario),
    # Cuántas categorías de las decisiones guardadas se reescribieron al
    # vocabulario nuevo. Un fixture con tablas tocadas y 0 aquí no es
    # sospechoso por sí solo —puede que ninguna decisión nombre una dimensión
    # anonimizada—, pero es lo primero que hay que mirar cuando un fixture
    # anonimizado no reproduce su propio marco.
    n_criterios_traducidos = criterios$traducidas,
    # Textos de las demás listas de Cálculo de muestra (catálogo de criterios,
    # particularidades, perfil, estratos) que pasaron al vocabulario nuevo.
    n_valores_traducidos_estado = criterios$valores_estado,
    n_claves_ambiguas = criterios$ambiguas,
    n_valores_originales_en_estado = nrow(sin_traducir),
    ramas_con_valores_originales = sort(unique(sin_traducir$rama)),
    n_encuestadores_seudonimizados = roster_aplicado$encuestadores,
    n_asignaciones_territoriales_recodificadas = roster_aplicado$asignaciones_recodificadas,
    n_fuentes_encuestadores_reescritas = roster_fuentes,
    n_xlsx_barridos_encuestadores = roster_xlsx,
    files_deduplicados = dedup$eliminados,
    contactos_retirados = contactos_retirados,
    base_cliente_retirada = base_cliente_retirada,
    n_logos_neutralizados = logos$neutralizados,
    # Sin valores: columna, cuántos valores distintos y cuántos casos.
    agrupar_menores_de = as.integer(agrupar_menores_de %||% 0L),
    celdas_agrupadas = celdas_agrupadas,
    columnas_celdas_pequenas = celdas_pequenas,
    columnas_institucion = instituciones,
    logos_retirados = logos$retirados,
    gps_offset = offset
  )
}

# -----------------------------------------------------------------------------
# Deduplicación de inputs por contenido
# -----------------------------------------------------------------------------

# Un proyecto real puede terminar con el MISMO archivo registrado bajo dos
# `file_id` distintos —el marco muestral de HSVG viajaba dos veces, 11.5 MB cada
# copia, porque se cargó una vez por cada pestaña que lo necesitaba—. Como los
# `file_id` son distintos, `build_pulso` los trata como inputs separados y copia
# ambos.
#
# Se agrupan los archivos por sha256, se elige un canónico por grupo y se
# reescribe el state para que todas las referencias apunten a él. El reemplazo
# es sobre strings exactos: un `file_id` es un UUID, no aparece como fragmento
# de otra cosa, así que sustituirlo donde sea que esté es seguro.
.pulso_anon_deduplicar_files <- function(estado, files_dir) {
  if (!dir.exists(files_dir)) return(list(estado = estado, eliminados = character()))
  archivos <- list.files(files_dir, full.names = TRUE, recursive = TRUE)
  if (length(archivos) < 2) return(list(estado = estado, eliminados = character()))

  hashes <- vapply(archivos, function(p) digest::digest(file = p, algo = "sha256"),
                   character(1), USE.NAMES = FALSE)
  # El nombre en el zip es "<file_id>__<nombre original>".
  fids <- sub("__.*$", "", basename(archivos))

  # El registro de canónicos va en un environment y no en una lista: `l[["x"]]`
  # sobre una lista que no tiene esa clave no devuelve NULL, revienta con
  # "subindice fuera de los limites".
  canon <- new.env(parent = emptyenv())
  alias <- character()
  eliminados <- character()
  for (i in seq_along(archivos)) {
    h <- hashes[[i]]
    if (!exists(h, envir = canon, inherits = FALSE)) {
      assign(h, fids[[i]], envir = canon)
      next
    }
    alias[fids[[i]]] <- get(h, envir = canon)
    unlink(archivos[[i]], force = TRUE)
    eliminados <- c(eliminados, fids[[i]])
  }
  if (!length(alias)) return(list(estado = estado, eliminados = character()))

  estado <- .pulso_anon_reemplazar_strings(estado, alias)
  if (is.list(estado$files)) {
    estado$files <- estado$files[setdiff(names(estado$files), names(alias))]
  }
  list(estado = estado, eliminados = eliminados)
}

# Sustituye, en cualquier profundidad, los valores de texto que coinciden
# exactamente con alguna clave de `mapa` (y las claves de listas nombradas).
.pulso_anon_reemplazar_strings <- function(x, mapa, profundidad = 0L) {
  if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD) return(x)
  if (is.character(x)) {
    hit <- x %in% names(mapa)
    if (any(hit)) x[hit] <- unname(mapa[x[hit]])
    return(x)
  }
  if (is.data.frame(x) || !is.list(x) || !length(x)) return(x)
  for (i in seq_along(x)) {
    # `is.list()` es TRUE para objetos que no se indexan como una lista simple
    # (clases con `[[` propio, estructuras con atributos donde `length()` y los
    # índices válidos no coinciden). Acceder a ciegas revienta con "subindice
    # fuera de los limites"; una rama que no se puede leer se deja como está.
    hijo <- tryCatch(x[[i]], error = function(e) NULL)
    if (is.null(hijo)) next
    nuevo <- .pulso_anon_reemplazar_strings(hijo, mapa, profundidad + 1L)
    if (!identical(nuevo, hijo)) {
      asignado <- tryCatch({ x[[i]] <- nuevo; TRUE }, error = function(e) FALSE)
      if (!asignado) next
    }
  }
  nms <- names(x)
  if (!is.null(nms)) {
    hit <- nms %in% names(mapa)
    if (any(hit)) {
      nms[hit] <- unname(mapa[nms[hit]])
      names(x) <- nms
    }
  }
  x
}

.pulso_anon_reescribir_xlsx <- function(path, hojas_datos) {
  wb <- tryCatch(openxlsx::loadWorkbook(path), error = function(e) NULL)
  if (is.null(wb)) return(invisible(FALSE))
  existentes <- names(wb)
  for (h in names(hojas_datos)) {
    if (!(h %in% existentes)) next
    openxlsx::removeWorksheet(wb, h)
    openxlsx::addWorksheet(wb, h)
    openxlsx::writeData(wb, h, hojas_datos[[h]])
  }
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  invisible(TRUE)
}

# -----------------------------------------------------------------------------
# Auditoría de un fixture ya escrito
# -----------------------------------------------------------------------------

#' Busca PII residual en un .pulso. Es el gate: si devuelve filas, el fixture no
#' se publica.
#'
#' Escanea por CONTENIDO las columnas que la clasificación por nombre NO marca
#' como PII. Ese reparto no es arbitrario: la garantía se construye en dos capas
#' que cubren huecos distintos.
#'
#'   - Las columnas clasificadas como PII las garantiza el anonimizador por
#'     construcción — toda columna que matchea un patrón es reemplazada, y los
#'     tests unitarios verifican que el reemplazo no deja rastro del original.
#'   - Las columnas NO clasificadas son el hueco real: una columna de nombre
#'     inocente (`nota`, `observacion`, `detalle_incidencia`) con un correo o un
#'     celular escrito adentro. Eso es lo que este detector busca.
#'
#' Escanearlas todas sería peor que inútil: el anonimizador preserva la FORMA
#' del dato (correo con dominio institucional, celular de nueve dígitos que
#' arranca en 9) justamente para que los parsers y validadores de la app se
#' sigan ejercitando, así que los seudónimos matchean los mismos patrones que
#' los originales. Un detector que mirara esas columnas reportaría el 100% de
#' los fixtures correctos como sucios y se volvería ruido que nadie lee.
#'
#' @param incluir_columnas_pii escanear también las columnas clasificadas como
#'   PII. Solo para depurar el anonimizador; con `TRUE` los seudónimos legítimos
#'   aparecen como hallazgos.
pulso_detectar_pii <- function(path, max_ejemplos = 3L, incluir_columnas_pii = FALSE) {
  stage <- tempfile("pulso-pii-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(path, exdir = stage)

  patrones <- list(
    correo = "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    celular_pe = "(?<![0-9])9[0-9]{8}(?![0-9])",
    dni_pe = "(?<![0-9])[0-9]{8}(?![0-9])"
  )
  # Dominios que el propio anonimizador emite: no son hallazgos. El seudónimo
  # conserva el dominio de origen como prefijo y cierra bajo `example.test`
  # (`alguien@pucp.edu.pe.example.test`), así que el ancla no puede exigir la
  # arroba pegada: basta con que el correo TERMINE en el TLD reservado.
  correo_sintetico <- "(^|@|\\.)example\\.test$"

  # Seudónimos emitidos ANTES de que el anonimizador marcara el dominio con
  # `.example.test`. Los fixtures de esa época —`hsvg2026`, `acrconta`— llevan
  # correos con forma real (`carla.valdiviaf4f@pucp.edu.pe`) y el gate los
  # reportaba a todos: 5 y 6 hallazgos que nadie podía accionar, con el efecto
  # de siempre — un gate que lleva meses rojo deja de leerse y ya no protege.
  #
  # Se reconocen por el LOCAL-PART, que no cambió entre versiones: el
  # anonimizador compone `nombre.apellido` + 3 hex del hash, tomando nombre y
  # apellido de dos catálogos CERRADOS (32 x 26). No es una heurística de forma
  # sino la firma del propio emisor, y por eso se construye desde sus catálogos
  # y no desde una copia: si mañana se amplían, esto los sigue.
  #
  # Lo que NO afloja: la comprobación es por valor, no por columna. Un correo
  # real que sobreviva entre seudónimos no lleva esa firma y se marca igual, que
  # es justo el caso que este detector existe para atrapar.
  correo_seudonimo_legacy <- paste0(
    "^(", paste(tolower(.PULSO_PII_NOMBRES), collapse = "|"), ")\\.",
    "(", paste(tolower(.PULSO_PII_APELLIDOS), collapse = "|"), ")",
    "[0-9a-f]{3}@"
  )

  hallazgos <- list()
  registrar <- function(df, ruta) {
    if (!is.data.frame(df) || !nrow(df)) return(invisible(NULL))
    for (nm in names(df)) {
      # Una columna que el clasificador reconoce como PII (`email_address`,
      # `telefono`, `dni`) NO se salta entera: se salta solo para los patrones
      # cuyo seudónimo es indistinguible del dato real.
      #
      # El correo sí se escanea, porque desde que los seudónimos se emiten bajo
      # `.example.test` se reconocen por dominio. Un DNI o un celular sintético,
      # en cambio, preserva la forma —8 y 9 dígitos— y no hay manera de
      # separarlo de uno auténtico: marcarlos convertiría el gate en ruido.
      #
      # Saltarse la columna entera era lo que dejaba pasar un correo real
      # sobreviviente: comprobado inyectando uno en `email_address` de una data
      # adaptada, el gate devolvía «sin PII detectable».
      col_es_pii <- !is.na(.pulso_pii_clasificar_columna(nm))
      col <- df[[nm]]
      if (!is.character(col) && !is.factor(col)) next
      v <- as.character(col)
      v <- v[!is.na(v) & nzchar(v)]
      if (!length(v)) next
      for (tipo in names(patrones)) {
        if (col_es_pii && !incluir_columnas_pii && tipo != "correo") next
        # Las exclusiones se miran solo en los valores que coinciden: sobre la
        # columna entera eran la mayor parte de lo que tardaba el gate.
        hits <- grepl(patrones[[tipo]], v, perl = TRUE)
        if (!any(hits)) next
        if (tipo == "correo") {
          hits[hits] <- !grepl(correo_sintetico, v[hits]) &
            !grepl(correo_seudonimo_legacy, v[hits])
        }
        # Mismo criterio que el anonimizador: una fecha compacta yyyymmdd no es
        # un documento. Sin esta exclusión el gate rechazaría todo fixture de
        # campo por sus propias fechas de captura.
        if (tipo == "dni_pe") hits[hits] <- !.pulso_pii_solo_fechas_compactas(v[hits])
        if (!any(hits)) next
        hallazgos[[length(hallazgos) + 1L]] <<- data.frame(
          ruta = ruta, columna = nm, tipo = tipo,
          n = sum(hits),
          ejemplo = paste(utils::head(v[hits], max_ejemplos), collapse = " | "),
          stringsAsFactors = FALSE
        )
      }
    }
    invisible(NULL)
  }

  state_path <- file.path(stage, "state.rds")
  if (file.exists(state_path)) {
    s <- readRDS(state_path)
    envuelto <- .pulso_anon_state_como_lista(s)
    .pulso_anon_walk_dataframes(envuelto$datos, registrar, ruta = "state")
    # La bitácora de Hojas de ruta es una lista de entradas, no un data.frame: el
    # recorrido de arriba no la ve. Su texto libre se escanea igual.
    registrar(hojas_ruta_bitacora_textos(envuelto$datos), "state$hojas_ruta_bitacora")
    # Las notas de los marcados para supervisar, por la misma razón.
    registrar(monitoreo_supervision_marcados_textos(envuelto$datos), "state$monitoreo_supervision_marcados")
    # **El padrón de aulas no es un data.frame**, así que el recorrido de arriba
    # pasa de largo por él: es una lista de listas con códigos de alumno reales
    # (la única clave del proyecto que los guarda sin subrogar, ver
    # `monitoreo_aulas_padron_purga.R`). Sin esta comprobación la purga al
    # exportar sería una intención; con ella es un gate, y
    # `make reference-project-verify` se pone rojo si una copia sale con padrón.
    # **La lista de encuestadores tampoco**: nombres, DNI y códigos en una lista
    # de registros, más el Excel con que se subió (pulso_anonimizar_roster.R).
    roster <- .pulso_anon_roster_hallazgos(envuelto$datos, file.path(stage, "files"))
    if (nrow(roster)) hallazgos[[length(hallazgos) + 1L]] <- roster
    hallado <- monitoreo_aulas_padron_hallazgo_pii(envuelto$datos)
    if (is.list(hallado)) {
      hallazgos[[length(hallazgos) + 1L]] <- data.frame(
        ruta = "state$monitoreo_aulas_padron",
        columna = "codigo",
        tipo = hallado$tipo,
        n = as.integer(hallado$personas),
        ejemplo = hallado$ejemplo,
        stringsAsFactors = FALSE
      )
    }
    # Logos del cliente: sólo el PNG neutro del anonimizador puede viajar.
    logos <- .pulso_anon_logos_hallazgos(envuelto$datos, file.path(stage, "files"))
    if (nrow(logos)) hallazgos[[length(hallazgos) + 1L]] <- logos
    # Correos en vectores sueltos dentro de listas (`values`, `examples`): el
    # recorrido de data.frames no los ve (pulso_anonimizar_sueltos.R).
    sueltos <- .pulso_anon_hallazgos_correos_sueltos(envuelto$datos, function(v) {
      grepl(correo_sintetico, v) | grepl(correo_seudonimo_legacy, v)
    }, max_ejemplos)
    if (nrow(sueltos)) hallazgos[[length(hallazgos) + 1L]] <- sueltos
    catalogos <- .pulso_anon_hallazgos_catalogos(envuelto$datos, max_ejemplos)
    if (nrow(catalogos)) hallazgos[[length(hallazgos) + 1L]] <- catalogos[c("ruta", "columna", "tipo", "n", "ejemplo")]
  }
  # Bases .sav, .dta y .csv de `files/`, que antes no se abrían.
  ilegibles <- .pulso_anon_hallazgos_bases(file.path(stage, "files"), registrar)
  if (nrow(ilegibles)) hallazgos[[length(hallazgos) + 1L]] <- ilegibles
  contactos <- .cmail_contactos_hallazgos(stage)
  if (!is.null(contactos)) hallazgos[[length(hallazgos) + 1L]] <- contactos
  base_cliente <- .mtbc_hallazgos(stage)
  if (!is.null(base_cliente)) hallazgos[[length(hallazgos) + 1L]] <- base_cliente
  for (p in list.files(file.path(stage, "files"), full.names = TRUE, recursive = TRUE)) {
    if (!.pulso_anon_es_xlsx(p)) next
    hojas <- .pulso_anon_leer_hojas(p)
    for (h in names(hojas)) registrar(hojas[[h]], paste0(basename(p), "!", h))
    # Un xlsx que readxl no abre (el XLSForm de ocurrencias de acnur_acg no trae
    # `_rels/.rels`) no es un xlsx vacío: se escanea su XML.
    ilegible <- inherits(tryCatch(readxl::excel_sheets(p), error = function(e) e), "error")
    if (ilegible) {
      crudos <- .pulso_anon_xlsx_textos_crudos(p)
      if (length(crudos)) {
        registrar(data.frame(texto = crudos, stringsAsFactors = FALSE), paste0(basename(p), " (xml)"))
      }
    }
  }

  if (!length(hallazgos)) {
    return(data.frame(ruta = character(), columna = character(), tipo = character(),
                      n = integer(), ejemplo = character(), stringsAsFactors = FALSE))
  }
  do.call(rbind, hallazgos)
}
