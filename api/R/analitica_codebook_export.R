# Export del libro de códigos del estudio (endpoint /api/analitica/codebook).
#
# Este archivo concentra la lógica de render por formato para mantener el
# router delgado. Lo consume `run_report_multibase()`, que corre la función
# devuelta una vez por base.

# Devuelve la función single-base de render del libro de códigos para el
# `formato` pedido ("xlsx" | "pdf"). Ambos formatos parten del MISMO `data_out`
# (mismas exclusiones, etiquetas y orden de dummies), garantizando que el PDF y
# el XLSX documenten exactamente las mismas variables.
#
# - XLSX (`reporte_codebook`): el libro de códigos es un entregable en sí mismo
#   y la ficha técnica tiene su propio botón; por eso NO se embebe la ficha
#   (`ficha_tecnica = FALSE`). Antes se colaba una 2ª hoja "tras bambalinas".
# - PDF (`reporte_codebook_pdf`): título/subtítulo/período se toman de
#   `cfg$codebook$*_pdf`, igual que en el panel multibase.
# Variables de metadata/control operativo del formulario (consentimiento, QA
# "¿es prueba?", disponibilidad del respondiente…) que no son análisis. Reusa el
# mismo clasificador que el auto-plan de Gráficos para que el libro de códigos
# quede CONSISTENTE con el PPT: si no se grafican, tampoco se documentan.
.analitica_operational_metadata_vars <- function(inst) {
  if (!exists(".graficos_is_operational_metadata", mode = "function")) return(character(0))
  vl <- (inst %||% list())$var_labels
  nms <- names(vl %||% character(0))
  if (!length(nms)) return(character(0))
  hit <- vapply(seq_along(nms), function(i) {
    isTRUE(.graficos_is_operational_metadata(nms[[i]], as.character(vl[[i]] %||% "")))
  }, logical(1))
  nms[hit]
}

.analitica_codebook_render_fn <- function(cfg, formato, codes, numericas_arg, excluidas,
                                          sid = NULL) {
  cb_cfg <- cfg$codebook %||% list()
  codigos <- if (length(codes) > 0L) codes else NULL
  color_recod <- .analitica_color_recod_enabled(cfg)

  function(rp_data, rp_inst, out_path, nombre = NULL) {
    reviewed <- .analitica_apply_data_review(rp_data, rp_inst, cfg)

    # El libro de un repeat describe la tabla que se entrega: un registro por
    # fila, como la hoja de la base relacional. Las variables heredadas de la
    # encuesta ya están en su libro y no se repiten. Las aperturas por servicio
    # son de Frecuencias, no del libro (ACNUR PDM EDP, 2026-12-02).
    if (!is.null(.repeat_child_instancia_grain(reviewed$inst))) {
      reviewed[c("data", "inst")] <- .repeat_strip_inherited(reviewed$data, reviewed$inst)
    }
    # Con libro relacional, el libro documenta también sus llaves públicas.
    reviewed$data <- .arx_llaves_para_libro(sid, nombre, reviewed$data)
    excluidas_eff <- union(
      as.character(excluidas %||% character(0)),
      .analitica_operational_metadata_vars(reviewed$inst)
    )
    data_out <- .analitica_filter_data(reviewed$data, reviewed$inst, numericas_arg, excluidas_eff)
    # El libro documenta también las preguntas sin lista (edad, índices,
    # calculadas): el filtro de Frecuencias las dejaba fuera.
    data_out <- .codebook_con_sin_lista(reviewed$data, data_out, excluidas_eff)
    # Dummies de múltiple en No/Sí y recodificadas con pregunta + opción, igual que el SAV.
    data_out <- .bases_dummies_si_no(data_out, reviewed$inst)
    # Códigos del estándar que la base trae y la lista no, con la misma etiqueta
    # que el .sav, el Excel y el CSV (helpers_bases_sav_instrumento.R).
    data_out <- .bases_etiquetas_de_valor_en_attr(data_out, reviewed$inst)

    if (identical(formato, "pdf")) {
      reporte_codebook_pdf(
        df = data_out,
        output_file = out_path,
        titulo = calc_str(cb_cfg$titulo_pdf, "LIBRO DE CÓDIGOS"),
        subtitulo = calc_str(cb_cfg$subtitulo_pdf, ""),
        ord = (attr(data_out, "instrumento_reporte", exact = TRUE) %||% list())$orders_list,
        codigos_solo_si_presentes = codigos,
        periodo = calc_str(cb_cfg$periodo_pdf, ""),
        incluir_indice = FALSE,  # el libro de códigos va directo al contenido, sin índice
        color_recod = color_recod
      )
    } else {
      reporte_codebook(
        data = data_out,
        path_xlsx = out_path,
        codigos_solo_si_presentes = codigos,
        # ARREGLO 3: el libro de códigos NO embebe la ficha técnica.
        ficha_tecnica = FALSE,
        color_recod = color_recod
      )
    }
  }
}
