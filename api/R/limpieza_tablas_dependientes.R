# limpieza_tablas_dependientes.R — ADR 0157, punto 11 y decisión D4
#
# Excluir un encuestado en la limpieza excluye sus registros en las tablas de
# sus grupos que se repiten. Al cerrar la limpieza de una encuesta con tablas,
# la encuesta se promueve y cada tabla se promueve podada: salen los registros
# cuyo encuestado quedó fuera. Antes (ADR 0030) la promoción se bloqueaba.
#
# Decisiones conservadoras, revisables (checklist del repeat):
# - La tabla parte de su base VIGENTE sin la cascada: si ya tenía una limpieza
#   propia (validación de sus registros), se encadena encima y se guarda en el
#   linaje (`limpieza_propia`) para restituirla al revertir.
# - Un registro cuya llave no aparece en la encuesta de origen (sin encuesta)
#   NO se borra: no es de un encuestado excluido. Se cuenta (`n_sin_encuesta`).
#   El filtro de universo (`.cuf_prepare_tree`) sí los saca; aquí no se decide
#   un borrado que nadie pidió.
# - La llave es `link_key` -> `parent_index_key` (`_parent_index` -> `_index`);
#   los registros sin ella se resuelven por `link_key_fallback` -> `_id`.
# - Se recorre el árbol: la tabla de un repeat dentro de otro se poda contra su
#   tabla madre ya podada.
# - Si falta una llave o no se puede leer la encuesta de origen, la promoción
#   queda bloqueada con un motivo, nunca se poda a ciegas.
# - Depurar un registro de la tabla no toca la pregunta de la encuesta que lo
#   generó; esa diferencia la reporta Validación (`repeat_length`).

.ltd_chr <- function(x) {
  v <- as.character(x %||% "")[1]
  if (is.na(v)) "" else v
}

.ltd_leer <- function(s, fid) {
  fm <- s$files[[fid]]
  if (is.null(fm)) return(NULL)
  tryCatch(.read_data_for_validation(fm$path, fm$ext %||% "xlsx"), error = function(e) NULL)
}

# Base de la tabla sin la cascada de `madre`: en un re-cierre, la que regía
# antes de la cascada (la de su limpieza propia, si la tenía).
.ltd_base_sin_cascada <- function(meta, madre) {
  lin <- meta$limpieza %||% list()
  if (isTRUE(lin$enabled) && identical(.ltd_chr(lin$cascada_de), madre) && nzchar(.ltd_chr(lin$source_data_file_id))) {
    return(.ltd_chr(lin$source_data_file_id))
  }
  .ltd_chr(meta$data_file_id)
}

# Limpieza propia que la tabla tenía antes de la cascada (o NULL).
.ltd_limpieza_propia <- function(meta, madre) {
  lin <- meta$limpieza %||% list()
  if (isTRUE(lin$enabled) && identical(.ltd_chr(lin$cascada_de), madre)) return(lin$limpieza_propia %||% NULL)
  if (isTRUE(lin$enabled) && !nzchar(.ltd_chr(lin$cascada_de))) return(lin)
  NULL
}

#' Plan de la cascada: por cada tabla del árbol de `madre`, qué registros quedan.
#'
#' @param data_madre la base de la encuesta que se va a promover.
#' @return `list(ok, motivo, tablas)`; cada tabla con `data` podada, `n_antes`,
#'   `n_despues`, `n_sin_encuesta`, `source_fid`, `madre` y `limpieza_propia`.
#' @noRd
.limpieza_cascada_plan <- function(sid, madre, data_madre) {
  s <- session_get(sid)
  bases <- s$estudio$bases
  out <- list(ok = TRUE, motivo = "", tablas = list())
  if (!length(estudio_tablas_dependientes(bases, madre = madre))) return(out)
  bloquear <- function(motivo) list(ok = FALSE, motivo = motivo, tablas = list())

  # Encuestados de origen: los de la encuesta antes de esta limpieza (en un
  # re-cierre, la base anterior a la promoción, no la ya promovida).
  lin_madre <- (bases[[madre]] %||% list())$limpieza %||% list()
  fid_origen <- if (isTRUE(lin_madre$enabled) && nzchar(.ltd_chr(lin_madre$source_data_file_id))) {
    .ltd_chr(lin_madre$source_data_file_id)
  } else .ltd_chr(bases[[madre]]$data_file_id)
  data_origen <- .ltd_leer(s, fid_origen)
  if (!is.data.frame(data_origen)) {
    return(bloquear("No se pudo leer la encuesta de origen para saber qué registros de sus grupos que se repiten tienen encuesta."))
  }

  recorrer <- function(padre, data_padre, origen_padre) {
    for (tabla in names(estudio_tablas_dependientes(bases, madre = padre))) {
      meta <- bases[[tabla]]
      grupo <- .ltd_chr(meta$repeat_group %||% tabla)
      llave <- .ltd_chr(meta$link_key)
      llave_madre <- .ltd_chr(meta$parent_index_key)
      respaldo <- .ltd_chr(meta$link_key_fallback)
      source_fid <- .ltd_base_sin_cascada(meta, madre)
      data_tabla <- .ltd_leer(s, source_fid)
      if (!nzchar(llave) || !nzchar(llave_madre) || !is.data.frame(data_tabla) ||
          !(llave %in% names(data_tabla)) || !(llave_madre %in% names(data_padre)) ||
          !(llave_madre %in% names(origen_padre))) {
        return(sprintf("La tabla del grupo \"%s\" no se puede podar porque le falta la llave que la une con su encuesta.", grupo))
      }
      claves <- as.character(data_tabla[[llave]])
      quedan <- as.character(data_padre[[llave_madre]])
      en_origen <- as.character(origen_padre[[llave_madre]])
      # Respaldo: `_submission__id` -> `_id` para los registros sin `_parent_index`.
      sin_llave <- is.na(claves) | !nzchar(claves)
      usar_respaldo <- any(sin_llave) && nzchar(respaldo) && respaldo %in% names(data_tabla) &&
        "_id" %in% names(data_padre) && "_id" %in% names(origen_padre)
      dentro <- !sin_llave & claves %in% quedan
      de_origen <- !sin_llave & claves %in% en_origen
      if (usar_respaldo) {
        claves_r <- as.character(data_tabla[[respaldo]])
        dentro[sin_llave] <- claves_r[sin_llave] %in% as.character(data_padre[["_id"]])
        de_origen[sin_llave] <- claves_r[sin_llave] %in% as.character(origen_padre[["_id"]])
      }
      sin_encuesta <- !de_origen
      keep <- sin_encuesta | dentro
      podada <- data_tabla[keep, , drop = FALSE]
      out$tablas[[tabla]] <<- list(
        data = podada,
        n_antes = nrow(data_tabla),
        n_despues = as.integer(sum(keep)),
        n_sin_encuesta = as.integer(sum(sin_encuesta)),
        source_fid = source_fid,
        madre = padre,
        limpieza_propia = .ltd_limpieza_propia(meta, madre)
      )
      # Repeats anidados: la tabla podada es la madre de sus propias tablas.
      motivo <- recorrer(tabla, podada, data_tabla)
      if (nzchar(motivo)) return(motivo)
    }
    ""
  }
  motivo <- recorrer(madre, data_madre, data_origen)
  if (nzchar(motivo)) return(bloquear(motivo))
  out
}

#' Promueve las tablas podadas del árbol de `madre`. Se llama después de
#' promover la encuesta; si una tabla falla, revierte la encuesta y las tablas
#' ya promovidas y corta con error: nunca queda la encuesta limpia con sus
#' tablas a medias.
#' @noRd
.limpieza_cascada_promover <- function(sid, madre, plan) {
  if (!isTRUE(plan$ok) || !length(plan$tablas)) return(invisible(list()))
  hechas <- character(0)
  resultado <- tryCatch({
    s <- session_get(sid)
    downloads_dir <- file.path(s$dir, "downloads")
    dir.create(downloads_dir, showWarnings = FALSE, recursive = TRUE)
    ts_slug <- format(Sys.time(), "%Y%m%d_%H%M%S")
    linajes <- list()
    for (tabla in names(plan$tablas)) {
      p <- plan$tablas[[tabla]]
      path <- file.path(downloads_dir, sprintf("base_limpia_%s_%s.xlsx", tabla, ts_slug))
      .bases_write_xlsx(p$data, p$data, path, valores = "codigos")
      clean_meta <- .limpieza_register_download(sid, "validacion_limpieza_base_limpia", path, base = tabla)
      s <- session_get(sid)
      meta <- s$estudio$bases[[tabla]]
      linaje <- list(
        enabled = TRUE,
        cascada_de = madre,
        source_data_file_id = p$source_fid,
        effective_data_file_id = as.character(clean_meta$file_id %||% ""),
        applied_at = .limpieza_now_utc(),
        n_casos_antes = as.integer(p$n_antes),
        n_casos_despues = as.integer(p$n_despues),
        n_sin_encuesta = as.integer(p$n_sin_encuesta)
      )
      if (!is.null(p$limpieza_propia)) linaje$limpieza_propia <- p$limpieza_propia
      meta$data_file_id <- as.character(clean_meta$file_id)
      meta$data_ext <- as.character(clean_meta$ext %||% "xlsx")
      meta$n_filas <- as.integer(p$n_despues)
      meta$n_columnas <- as.integer(ncol(p$data))
      meta$limpieza <- linaje
      s$estudio$bases[[tabla]] <- meta
      s <- .mark_project_dirty(s)
      .session_env[[sid]] <- s
      hechas <- c(hechas, tabla)
      .limpieza_invalidate_downstream(sid, tabla)
      linajes[[tabla]] <- linaje
    }
    linajes
  }, error = function(e) e)
  if (inherits(resultado, "error")) {
    .limpieza_cascada_revertir(sid, madre)
    tryCatch(.limpieza_revertir_promocion(sid, madre), error = function(e) NULL)
    stop_api(500, "E_LIMPIEZA_CASCADA",
             "No se pudo promover la limpieza en las tablas de los grupos que se repiten; la encuesta volvió a la base anterior.")
  }
  invisible(resultado)
}

#' Revierte las tablas que la cascada de `madre` había promovido y les
#' restituye su limpieza propia, si la tenían.
#' @noRd
.limpieza_cascada_revertir <- function(sid, madre) {
  s <- session_get(sid)
  revertidas <- character(0)
  for (tabla in names(s$estudio$bases)) {
    meta <- s$estudio$bases[[tabla]]
    lin <- meta$limpieza %||% list()
    if (!isTRUE(lin$enabled) || !identical(.ltd_chr(lin$cascada_de), madre)) next
    src <- .ltd_chr(lin$source_data_file_id)
    if (!nzchar(src) || is.null(s$files[[src]])) next
    meta$data_file_id <- src
    meta$data_ext <- as.character(s$files[[src]]$ext %||% meta$data_ext)
    meta$limpieza <- lin$limpieza_propia %||% utils::modifyList(
      lin[setdiff(names(lin), "limpieza_propia")], list(enabled = FALSE, reverted_at = .limpieza_now_utc())
    )
    s$estudio$bases[[tabla]] <- meta
    revertidas <- c(revertidas, tabla)
  }
  if (length(revertidas)) {
    s <- .mark_project_dirty(s)
    .session_env[[sid]] <- s
    for (tabla in revertidas) .limpieza_invalidate_downstream(sid, tabla)
  }
  invisible(revertidas)
}

#' ¿Alguna tabla de la cascada de `madre` ya se codificó sobre su base limpia?
#' Entonces revertir la dejaría junto a un formulario codificado (mismo criterio
#' que la encuesta, `.limpieza_codificada_sobre_la_limpia`).
#' @noRd
.limpieza_cascada_codificada <- function(sid, madre) {
  s <- session_get(sid)
  for (tabla in names(s$estudio$bases)) {
    lin <- s$estudio$bases[[tabla]]$limpieza %||% list()
    if (!isTRUE(lin$enabled) || !identical(.ltd_chr(lin$cascada_de), madre)) next
    if (isTRUE(.limpieza_codificada_sobre_la_limpia(sid, tabla))) return(TRUE)
  }
  FALSE
}

#' Falla si `base_nombre` es una tabla con la cascada de su encuesta vigente.
#' Para limpiarla por su cuenta hay que revertir la limpieza de la encuesta,
#' cerrar la tabla y volver a cerrar la encuesta (que se encadena encima).
#' @noRd
.limpieza_cascada_exigir_tabla_libre <- function(sid, base_nombre) {
  s <- session_get(sid)
  nombre <- tryCatch(.resolve_base_nombre(s, base_nombre), error = function(e) NULL)
  if (is.null(nombre)) return(invisible(TRUE))
  lin <- ((s$estudio$bases %||% list())[[nombre]] %||% list())$limpieza %||% list()
  if (isTRUE(lin$enabled) && nzchar(.ltd_chr(lin$cascada_de))) {
    stop_api(409, "E_LIMPIEZA_TABLA_EN_CASCADA",
             paste0("Esta tabla se depura desde su encuesta: al cerrar la encuesta se quitaron los registros de los ",
                    "encuestados excluidos. Para limpiarla por su cuenta, revierte la limpieza de la encuesta, ",
                    "cierra la tabla y vuelve a cerrar la encuesta."))
  }
  invisible(TRUE)
}

#' Resumen de la cascada para el cierre: por tabla, los registros antes y
#' después, los que salieron con sus encuestados y los que no tienen encuesta.
#' @noRd
.limpieza_cascada_resumen <- function(sid, linajes) {
  if (!length(linajes)) return(list())
  bases <- tryCatch(estudio_list_bases(sid), error = function(e) list())
  unname(lapply(names(linajes), function(tabla) {
    lin <- linajes[[tabla]]
    meta <- bases[[tabla]] %||% list()
    antes <- as.integer(lin$n_casos_antes %||% NA_integer_)
    despues <- as.integer(lin$n_casos_despues %||% NA_integer_)
    list(
      tabla = tabla,
      nombre = .limpieza_cascada_nombre(sid, meta, tabla),
      n_antes = antes,
      n_despues = despues,
      n_quitados = if (is.na(antes) || is.na(despues)) NA_integer_ else antes - despues,
      n_sin_encuesta = as.integer(lin$n_sin_encuesta %||% 0L)
    )
  }))
}

#' El nombre de una tabla como lo ve el analista: el rótulo del grupo en el
#' formulario (sin sus referencias `${...}`), o su nombre si no lo tiene.
#' @noRd
.limpieza_cascada_nombre <- function(sid, meta, tabla) {
  grupo <- .ltd_chr(meta$repeat_group %||% tabla)
  madre <- .ltd_chr(meta$parent_base)
  sv <- tryCatch(estudio_inst_sources(sid)[[madre]]$survey, error = function(e) NULL)
  rotulo <- ""
  if (is.data.frame(sv) && all(c("type", "name") %in% names(sv))) {
    col <- intersect(c("label", grep("^label", names(sv), value = TRUE)), names(sv))[1]
    i <- which(grepl("^begin[ _]repeat", tolower(trimws(as.character(sv$type)))) & as.character(sv$name) == grupo)[1]
    if (!is.na(i) && !is.na(col)) rotulo <- .ltd_chr(sv[[col]][i])
  }
  rotulo <- trimws(gsub("[:,]\\s*$", "", trimws(gsub("\\$\\{[^}]*\\}", "", rotulo))))
  if (nzchar(rotulo)) rotulo else grupo
}

#' Retira la codificación aplicada sobre las tablas de la cascada de `madre`, antes de volver a podarlas.
#' @noRd
.limpieza_cascada_retirar_codificacion <- function(sid, madre) {
  bases <- session_get(sid)$estudio$bases
  for (tabla in names(bases)) {
    lin <- bases[[tabla]]$limpieza %||% list()
    if (isTRUE(lin$enabled) && identical(.ltd_chr(lin$cascada_de), madre)) .limpieza_retirar_codificacion(sid, tabla)
  }
  invisible(NULL)
}
