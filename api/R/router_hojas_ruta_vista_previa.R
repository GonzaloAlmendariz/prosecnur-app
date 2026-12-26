# Vista previa de la hoja de ruta (ficha de una UMP, U15). La hoja del día se descarga desde Material de campo.
# Router delgado: valida el cuerpo, toma la muestra GUARDADA del run activo, llama
# al motor y registra el archivo para descargar (file_id). No guarda nada en el run.

.hojas_ruta_vp_requiere_muestra <- function(sid) {
  guardada <- .hojas_ruta_vp_muestra_guardada(sid)
  if (is.null(guardada)) {
    stop_api(409, "E_NO_SAMPLE", "Primero selecciona las manzanas: la hoja de ruta se arma sobre la muestra guardada.")
  }
  guardada
}

mount_hojas_ruta_vista_previa <- function(pr) {
  pr |>
    plumber::pr_post("/api/hojas-ruta/ficha-ump", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      parsed <- .hojas_ruta_parse_body(req)
      id <- trimws(as.character(parsed$id_manzana %||% "")[1])
      if (is.na(id) || !nzchar(id)) stop_api(400, "E_BAD_REQUEST", "Falta el id_manzana de la UMP.")
      formato <- tolower(trimws(as.character(parsed$formato %||% "png")[1]))
      if (!formato %in% c("png", "pdf")) stop_api(400, "E_BAD_REQUEST", "El formato debe ser \"png\" o \"pdf\".")
      guardada <- .hojas_ruta_vp_requiere_muestra(sid)
      guardada$sample <- .mtrp_muestra_guardada(sid, guardada$sample)
      found <- hojas_ruta_vp_buscar_bloque(guardada$sample, id)
      if (is.null(found)) {
        stop_api(404, "E_NOT_FOUND", sprintf("La manzana %s no está entre las titulares ni los reemplazos de la muestra.", id))
      }
      # Etapa 9: encuestador y supervisores de la campaña territorial de Material en la sección A.
      found$block <- hojas_ruta_ficha_con_personal(found$block, collection_territorial_personal_de_ficha(sid, id))
      out <- hojas_ruta_ficha_ump(guardada$sample, found, tempfile(fileext = paste0(".", formato)), formato)
      meta <- .hojas_ruta_vp_registrar(sid, .hojas_ruta_vp_kind_ficha(found$tipo), out$path,
                                       detalle = .hojas_ruta_vp_detalle_ficha(found$block))
      list(
        ok = TRUE,
        file_id = meta$file_id,
        filename = meta$original_name,
        formato = out$formato,
        id_manzana = id,
        tipo = found$tipo
      )
    }))
}

# Registra el PNG/PDF para descargarlo SIN marcar el proyecto como modificado: una
# vista previa no cambia el estudio (inventario de la brecha, B0). `.register_output_file`
# escribe la clave `files` de la sesión y eso, por sí solo, ensuciaba el .pulso.
.hojas_ruta_vp_registrar <- function(sid, kind, path, original_name = NULL, detalle = NULL) {
  antes <- session_get(sid)
  meta <- .register_output_file(sid, kind, path, original_name = original_name, detalle = detalle)
  s <- session_get(sid)
  s$project_dirty <- antes$project_dirty
  s$project_dirty_reasons <- antes$project_dirty_reasons
  .session_env[[sid]] <- s
  meta
}
