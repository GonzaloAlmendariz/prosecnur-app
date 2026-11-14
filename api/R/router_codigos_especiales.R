# GET /api/analitica/codigos-especiales → { ok, conteo, codigos: [{codigo, etiqueta, etiquetas,
#   n_listas, por_base?: [{base, n_preguntas, n_con_casos}]}] }
# Sugerencias para el panel "Códigos especiales" del libro de códigos. El uso por
# base sale de las fuentes que la sesión ya preparó; `conteo` dice si vino
# ("por_base") o no ("sin_preparar", "sin_codigos"). Lógica en
# analitica_codigos_especiales.R.
mount_analitica_codigos_especiales <- function(pr) {
  pr |>
    plumber::pr_get("/api/analitica/codigos-especiales", wrap_endpoint(function(req, res) {
      analitica_codigos_especiales_respuesta(session_header(req))
    }))
}
