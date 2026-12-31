# =============================================================================
# router_graficos_maqueta.R: las cifras de la maqueta conceptual de una lámina
# =============================================================================
#
#   POST /api/graficos/maqueta-cifras   {slide, config?, scope?}
#     -> {ok, graficos: {<slot>: {forma, ...}}}     formas en graficos_maqueta_cifras.R
#   con `composicion: true`
#     -> {ok, laminas, base}     en cuántas láminas sale y su pie, para una lámina con varios gráficos
#
# Sólo lectura. `slide`, `config` y `scope` son los de `/api/graficos/preview-slide`: la maqueta y la vista previa leen
# las mismas fuentes, presets y paletas. No arma el PowerPoint ni usa LibreOffice.

mount_graficos_maqueta <- function(pr) {
  pr |>
    plumber::pr_post("/api/graficos/maqueta-cifras", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      session_get(sid)
      parsed <- .graficos_preview_leer_body(req)
      if (!is.list(parsed$slide) || !length(parsed$slide)) stop_api(400, "E_NO_SLIDE", "Body debe incluir 'slide'.")
      comun <- .graficos_con_fuentes_una_vez(sid, .graficos_preview_comun(sid, parsed, .graficos_preview_fuentes(sid, parsed)))
      ctx <- .graficos_preview_lamina_ctx(comun, parsed$slide, parsed$folio)
      if (isTRUE(parsed$composicion)) .maqueta_composicion(ctx) else .maqueta_cifras_lamina(ctx)
    }))
}
