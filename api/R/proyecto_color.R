# Color del proyecto (2026-12-01, pedido de Gonzalo: distinguir los proyectos en el selector).
#
# El estudio declara en la Ficha uno de doce colores para su isotipo. Se guarda como clave (no como hex) en la
# sección "estudio" del Planner, viaja en manifest.json (`project_color`) para que el selector lo pinte sin abrir
# el proyecto, y sale en /api/project/status. El hex de cada clave vive sólo en los tokens del frontend
# (`--pulso-proyecto-<clave>`). Sin declarar, o con una clave que no está en la lista, vale "marino", el navy de
# la marca, que es como se veían todos los proyectos antes.

PROYECTO_COLORES <- c(
  "marino", "acero", "indigo", "ciruela", "burdeos", "terracota",
  "ocre", "oliva", "bosque", "petroleo", "pizarra", "grafito"
)

PROYECTO_COLOR_POR_DEFECTO <- "marino"

.proyecto_color_norm <- function(x) {
  valor <- tolower(trimws(as.character(x %||% "")[1]))
  if (is.na(valor) || !valor %in% PROYECTO_COLORES) return(PROYECTO_COLOR_POR_DEFECTO)
  valor
}

# El color declarado de una sesión. Lectura pura; nunca falla.
.proyecto_color <- function(s) {
  declarado <- tryCatch(.planner_identidad(s)$color, error = function(e) NULL)
  .proyecto_color_norm(declarado)
}
