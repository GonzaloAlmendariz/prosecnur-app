# =============================================================================
# graficos_tipos_catalogo.R — catálogo generado de los tipos de lámina y de gráfico (K9, plan F6)
# =============================================================================
#
# El `SlideType` del frontend era una lista tecleada de 22 tipos cuando el registro tiene 33. Este catálogo sale del
# metadata (`.SLIDES_META`, `.GRAFICADORES_META`) y se versiona en `inst/catalogos/graficos_tipos.json` para que el
# frontend derive sus tipos y sus íconos de ahí. Regenerar: `Rscript api/scripts/generar_graficos_tipos.R`;
# test-graficos-tipos-catalogo.R falla si el archivo versionado se desvía del metadata.

#' Catálogo de tipos: láminas y graficadores en el orden del registro
#' @return `list(fuente, slides, graficadores, familias_editor, variantes, formas, disposiciones)`; `ranuras`, las de cada lámina; `estandar` es el id del tipo del recetario o `NA` (sin ranuras); `usa`,
#'   qué datos usa cada graficador (`{pregunta, publicos, padron, cruce}`, graficos_tipos_usa.R).
#' @keywords internal
.graficos_tipos_catalogo <- function() {
  slides <- lapply(names(.SLIDES_META), function(nm) {
    e <- .graficos_estandar_de_slide(nm)
    meta <- .SLIDES_META[[nm]]
    list(name = nm, titulo_humano = as.character(meta$titulo_humano %||% nm), categoria = as.character(meta$categoria),
         estandar = if (is.list(e)) e$id else NA, en_selector = !identical(meta$en_selector, FALSE),
         ranuras = .slide_slot_specs_payload(meta$slot_specs))   # ADR 0139: {name, role, label} por ranura
  })
  graficadores <- lapply(names(.GRAFICADORES_META), function(nm) {
    m <- .GRAFICADORES_META[[nm]]
    g <- list(name = nm, titulo_humano = as.character(m$titulo_humano %||% nm), familia_editor = m$familia_editor,
         salida = m$salida, en_selector = m$en_selector,
         usa = .graficos_tipos_usa(nm, m))   # qué datos usa (graficos_tipos_usa.R)
    if (!is.null(m$version_base)) g$version_base <- as.character(m$version_base)   # ADR 0139: rótulo de la versión base
    g
  })
  list(
    fuente = "Generado desde api/R/graficos_metadata.R por api/scripts/generar_graficos_tipos.R; no editar a mano.",
    slides = slides,
    graficadores = graficadores,
    # ADR 0139: las familias del selector «Tipo de gráfico» y las variantes del catálogo (graficos_variantes.R).
    familias_editor = lapply(names(.GRAFICOS_FAMILIAS_EDITOR), function(id) list(id = id, label = .GRAFICOS_FAMILIAS_EDITOR[[id]])),
    variantes = .graficos_variantes(),
    # G15 (19-12): las formas del catálogo de gráficos, cada una con sus versiones (graficos_formas.R).
    formas = .graficos_formas(),
    # Las disposiciones que el analista elige en una lámina, por tipo de lámina (la de cinco gráficos: «3+2» o «2+3»).
    disposiciones = Filter(Negate(is.null), lapply(.SLIDES_META, `[[`, "disposiciones"))
  )
}

#' El catálogo como texto JSON estable (el que se versiona)
#' @keywords internal
.graficos_tipos_catalogo_json <- function() {
  as.character(jsonlite::toJSON(.graficos_tipos_catalogo(), auto_unbox = TRUE, na = "null", pretty = TRUE))
}
