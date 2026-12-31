# Catálogo humano de slides y graficadores de `prosecnur`.
#
# Este archivo es la "capa de traducción" entre los formals() técnicos
# de las funciones R y la UI que construye el analista. Cada entrada
# expone:
#   - titulo_humano: cómo llamarla en la UI.
#   - descripcion: frase corta en español no técnico.
#   - icono_ui: sugerencia de ícono lucide para la UI.
#   - categoria: agrupador en el picker (estructural / 1grafico / 2graficos /
#     3graficos / 4graficos / poblacion).
#   - args: lista con nombre técnico + label humano + tipo_input + grupo +
#     descripcion + choices (si aplica).
#
# El contrato con el frontend es: todo lo que aparezca en esta lista se
# renderiza como control UI; lo que no, queda con defaults del backend.
# Un arg sin descripción se renderiza igual pero sin tooltip.

# ---- Tipos de input que la UI reconoce ------------------------------------
#
# "variable"         → dropdown de una sola variable del instrumento
# "variable_opt"     → idem + opción "(ninguna)"
# "variables_list"   → multi-select
# "string"           → input de texto
# "textarea"         → textarea multi-línea
# "number"           → input numérico
# "bool"             → switch
# "choice"           → radio pills / select con enum
# "codigos_list"     → lista editable de códigos (ej. sm_omit_codes)
# "series_colors"    → pares serie → color con filas editables
# "criteria_config"  → criterios/conductores con selector de variables
# "technical_rows"   → filas estructuradas {criterio, detalle}
# "icono"            → dropdown del catálogo de iconos subidos en sesión
# "overrides"        → editor especial de overrides (delta vs preset tipo)
# "filtros"          → editor de filtros por variable (avanzado)
# "base_config"      → editor de la base automática/manual (avanzado)
# "resumen_capitulos" → capítulos {titulo, filas: [{var, fila, rotulo}]} del resumen de diferencias
# "hallazgos_capitulos" → capítulos {titulo, titular, cifras: [{var, fila, texto, comparacion}]} del resumen ejecutivo
# "color"            → un color con selector y "Automático"
# "base_labels"      → {base: texto}; "base_colors", {base: color}: una fila por público del gráfico
# "publico"          → uno de los públicos del gráfico
# "secciones_filas"  → [{desde, texto}]: títulos que el analista escribe entre las filas de un gráfico
# "partes"           → filas {rotulo, codigos} de la pregunta elegida (líneas por nivel); conserva `y` y `color`
# "cierre_hallazgos" → hallazgos {lamina, cifra, texto, cifra_al_escribir?} del cierre (ADR 0135); las cifras de cada
#                      lámina salen de POST /api/graficos/resumenes/cifras
# "regla_preguntas"  → regla {tipo, n, umbral, agregar, quitar} con que una lámina de resumen elige sus preguntas
#                      (ADR 0135); el conteo en vivo sale de POST /api/graficos/resumenes/regla
# "universo_categorias" → universo por base {modo: "conteos"|"porcentajes", total?, variable?, categorias: [{codigo,
#                      etiqueta, valor}]} de la cobertura por categorías (ADR 0140); las categorías de cada base salen de
#                      POST /api/graficos/resumenes/cobertura-categorias
# "meta"             → objeto libre; casi nunca se expone en UI

# ---- Grupos semánticos ----------------------------------------------------
#
# "datos"        → qué variable, qué cruce, qué modo
# "lectura"      → títulos, etiquetas, textos y legibilidad
# "valores"      → porcentajes, decimales, top/bottom box, valores en barras
# "leyenda"      → posición, tamaño y distribución de la leyenda
# "espacio"      → distribución interna del gráfico y canvas
# "tabla"        → tabla derecha / tabla de apoyo
# "diagnostico"  → debug visual y controles de inspección
#
# Los grupos legacy ("textos", "estilo", "filtro", "semaforo", "canvas",
# "avanzado") siguen aceptándose para compatibilidad, pero el payload que
# consume el frontend los normaliza a los grupos de intención anteriores.

# ===========================================================================
# Helpers para args compartidos (deben definirse antes de .SLIDES_META porque
# la lista los llama directamente al momento de construirse).
# ===========================================================================

# Args de títulos + base + pie + etiqueta que casi todos los slides de
# contenido comparten. `incluir` filtra por slide: un arg solo se ofrece si el
# constructor del slide tiene el formal Y el motor lo consume — el puente de
# payload (router) descarta en silencio lo que el constructor no acepta, así
# que un arg de más aquí es un campo fantasma que el analista escribe en vano
# (auditoría P7 del GOAL loop del motor PPT).
.args_slide_titulos_base <- function(incluir = c("titulo", "etiqueta", "base", "pie")) {
  args <- list(
    titulo = list(name = "titulo",     label = "Título de la lámina",    tipo_input = "string",   grupo = "textos",
         descripcion = "Aparece arriba del gráfico como encabezado."),
    etiqueta = list(name = "etiqueta",   label = "Etiqueta corta",      tipo_input = "string",   grupo = "textos",
         descripcion = "Texto pequeño sobre el bloque de texto de la lámina (ej. el número de sección)."),
    base = list(name = "base",       label = "Base",                tipo_input = "string",   grupo = "textos",
         descripcion = "Nota al pie con la base real (ej. 'Base: 120 encuestados'). Si la dejas vacía, se infiere automáticamente."),
    pie = list(name = "pie",        label = "Pie (nota)",          tipo_input = "textarea", grupo = "textos",
         descripcion = "Fuente o nota al pie de la lámina.")
  )
  unname(args[intersect(names(args), incluir)])
}

.args_slide_poblacion_basico <- function(incluir = c("titulo", "icono", "base", "pie", "etiqueta")) {
  args <- list(
    titulo = list(name = "titulo",   label = "Título de la lámina", tipo_input = "string",   grupo = "textos"),
    icono = list(name = "icono",    label = "Ícono",            tipo_input = "icono",    grupo = "textos",
         descripcion = "Imagen central de la lámina, elegida entre los íconos subidos en Gráficos, Formato, Íconos propios."),
    base = list(name = "base",     label = "Base",             tipo_input = "string",   grupo = "textos",
         descripcion = "Nota al pie con la base real. Vacío = automática."),
    pie = list(name = "pie",      label = "Pie",              tipo_input = "textarea", grupo = "textos"),
    etiqueta = list(name = "etiqueta", label = "Etiqueta corta",   tipo_input = "string",   grupo = "textos")
  )
  unname(args[intersect(names(args), incluir)])
}

# Args compartidos por TODOS los graficadores.
#' Opciones del mando `referencia_barra` (B8, lamina_referencia_barra.R)
#' @keywords internal
.args_referencia_barra <- function() list(
  list(value = "pista", label = "Con barra de fondo", hint = "Cada barra sobre una barra gris que mide el 100 %."),
  list(value = "eje", label = "Sin barra de fondo", hint = "La barra sola, con un eje sobrio y sus marcas abajo."))

.args_rotulo_niveles <- function() list(
  list(name = "rotulo_niveles", label = "Rótulo en dos niveles", tipo_input = "choice", grupo = "estilo", default = "auto", via_overrides = TRUE,
       choices = list(list(value = "auto", label = "Automático", hint = "Debajo del nombre cuando la mayoría de las respuestas trae una explicación larga."),
                      list(value = "si", label = "En dos niveles", hint = "El nombre en negrita y la explicación debajo, más pequeña."),
                      list(value = "no", label = "En uno", hint = "El texto completo, como en el cuestionario.")),
       descripcion = "Dónde va la explicación entre paréntesis de cada respuesta."))

#' Marca de las diferencias entre dos públicos (lamina_lista_publicos.R); opcional y apagada de fábrica
#' @keywords internal
.args_resaltar_diferencias <- function() list(
  list(name = "resaltar_diferencias", label = "Color según la diferencia", tipo_input = "bool", grupo = "estilo", default = FALSE, via_overrides = TRUE,
       descripcion = "El color intenso queda en las respuestas donde los grupos se separan los puntos de la regla del estudio o más, sin prueba estadística. La nota al pie lo indica."))

#' Barras o puntos en las listas ordenadas (lamina_lollipop.R)
#' @keywords internal
.args_dibujo_lista <- function() list(
  list(name = "dibujo", label = "Dibujo", tipo_input = "choice", grupo = "estilo", default = "barras",
       choices = list(list(value = "barras", label = "Barras"), list(value = "puntos", label = "Líneas y círculos")),
       descripcion = "Una barra por respuesta, o una línea fina con un círculo en su extremo."))

.args_graf_comunes <- function() list(
  list(name = "titulo",     label = "Título del gráfico", tipo_input = "string",      grupo = "textos",
       descripcion = "Rótulo sobre el gráfico en las láminas de varios gráficos y en las barras agrupadas. En las apiladas de un solo gráfico no se dibuja, porque el título es el de la lámina. Si lo dejas vacío, se usa la etiqueta de la variable."),
  list(name = "overrides",  label = "Overrides de estilo",tipo_input = "overrides",   grupo = "estilo",
       descripcion = "Ajustes visuales sólo para este gráfico (tamaños, colores, márgenes); mandan sobre el estilo del informe."),
  list(name = "filtros",    label = "Filtros",            tipo_input = "filtros",     grupo = "filtro",
       descripcion = "Restringe los datos que entran al gráfico (ej. solo mujeres, solo Lima)."),
  list(name = "base",       label = "Base del gráfico",   tipo_input = "base_config", grupo = "textos",
       descripcion = "Texto al pie del gráfico. Puede ser automático (cuenta los casos) o manual.")
)

# ---- Textos en negrita ---------------------------------------------------
#
# Universo canónico de tokens que pueden ir en negrita. Cada graficador
# soporta un subset de estos tokens; el helper `.arg_textos_negrita`
# arma un arg tipo `multiflag` con el subset que corresponda.
#
# Notación: los tokens son snake_case sin acentos para matchear el
# código R de los graficadores, que los compara con `%in% textos_negrita`.
.TOKENS_NEGRITA <- list(
  titulo         = list(value = "titulo",        label = "Título"),
  subtitulo      = list(value = "subtitulo",     label = "Subtítulo"),
  leyenda        = list(value = "leyenda",       label = "Leyenda"),
  nota_pie       = list(value = "nota_pie",      label = "Nota al pie"),
  ejes           = list(value = "ejes",          label = "Ejes"),
  eje_x          = list(value = "eje_x",         label = "Eje X"),
  eje_y          = list(value = "eje_y",         label = "Eje Y"),
  valores        = list(value = "valores",       label = "Valores"),
  barra_extra    = list(value = "barra_extra",   label = "Barra extra"),
  titulos_grupo  = list(value = "titulos_grupo", label = "Títulos de grupo"),
  niveles        = list(value = "niveles",       label = "Niveles del radar"),
  etiquetas      = list(value = "etiquetas",     label = "Etiquetas (%)")
)

# Arma el arg "textos_negrita" tipo `multiflag` restringido al subset de
# tokens que el graficador acepta. `tokens` es un vector de keys de
# `.TOKENS_NEGRITA`. Si pasas un token desconocido se lanza error para
# fallar rápido en caso de typo.
.arg_textos_negrita <- function(tokens) {
  bad <- setdiff(tokens, names(.TOKENS_NEGRITA))
  if (length(bad) > 0) {
    stop(sprintf(
      "Token(s) de negrita desconocido(s): %s. Disponibles: %s",
      paste(bad, collapse = ", "),
      paste(names(.TOKENS_NEGRITA), collapse = ", ")
    ))
  }
  list(
    name = "textos_negrita",
    label = "Textos en negrita",
    tipo_input = "multiflag",
    grupo = "estilo",
    descripcion = "Partes del gráfico que van en negrita.",
    opciones = unname(.TOKENS_NEGRITA[tokens])
  )
}

# ---- Barra extra -----------------------------------------------------------
#
# Una sola opción (Gonzalo, 2026-10-23) reemplaza a `top2box`, `mostrar_barra_extra`, `barra_extra_preset` y
# `columna_bottom2box`: `barra_extra` es `false` o un vector de "top2box" / "bottom2box" / "conteos" (graficos_barra_extra.R).
.OPCIONES_BARRA_EXTRA <- list(
  list(value = "top2box",    label = "Top Two Box",    hint = "Las dos mejores categorías sumadas, en una columna a la derecha."),
  list(value = "bottom2box", label = "Bottom Two Box", hint = "Las dos peores categorías sumadas. Se combina con el Top Two Box."),
  list(value = "conteos",    label = "Conteos",        hint = "El número de casos de cada barra o fila, en una columna a la derecha. Por ahora va solo, sin los boxes.")
)

.arg_barra_extra <- function(grupo = "estilo") {
  list(
    name = "barra_extra", label = "Barra extra", tipo_input = "multiflag", grupo = grupo,
    opciones = .OPCIONES_BARRA_EXTRA,
    descripcion = paste("Columna que va a la derecha de las barras. Elige cuál o cuáles: Top Two Box, Bottom Two Box (se combinan)",
                        "o Conteos (solo). Sin ninguna, el gráfico no lleva barra extra. Las categorías de cada box se declaran en",
                        "«Categorías del Top 2 Box» y «Categorías del Bottom 2 Box».")
  )
}

# Las claves que `barra_extra` reemplaza siguen declaradas para planes y proyectos viejos (se migran al abrirlos), pero
# ya no se ofrecen: `heredado = TRUE`.
# Color de la columna Top Two Box de un gráfico (Gonzalo, 2026-12-23; lamina_color_box.R). Vacío: el del informe.
.arg_color_top_two_box <- function() {
  list(name = "color_barra_extra", label = "Color del Top Two Box", tipo_input = "color", grupo = "estilo", via_overrides = TRUE,
       descripcion = "Color del rótulo y las cifras de la columna Top Two Box de este gráfico. Vacío: el del informe.")
}

.arg_heredado_barra_extra <- function(arg) {
  arg$heredado <- TRUE
  arg$descripcion <- paste0("(Heredado: ahora es la opción «Barra extra».) ", arg$descripcion %||% "")
  arg
}

# ===========================================================================
# SLIDES
# ===========================================================================

.SLIDES_META <- list(

  # ---- Estructurales ------------------------------------------------------

  p_slide_portada = list(
    titulo_humano = "Portada",
    descripcion   = "Primera lámina del reporte, con el título principal, subtítulo, fecha y un texto descriptivo.",
    icono_ui      = "FileText",
    categoria     = "estructural",
    render_key    = "title_slide",
    blueprint     = list(
      kind = "cover",
      ppt_layout = "Title Slide",
      structure_label = "Portada editorial"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo",    label = "Título principal",   tipo_input = "string",   grupo = "textos",
           descripcion = "El título grande que aparece en la tapa del reporte."),
      list(name = "subtitulo", label = "Subtítulo",          tipo_input = "string",   grupo = "textos",
           descripcion = "Línea secundaria debajo del título (opcional)."),
      list(name = "fecha",     label = "Fecha",              tipo_input = "string",   grupo = "textos",
           descripcion = "Fecha o período que se muestra en la portada (ej. 'Abril 2026')."),
      list(name = "subtexto",  label = "Texto descriptivo",  tipo_input = "textarea", grupo = "textos",
           descripcion = "Párrafo breve que describe el alcance del reporte.")
    )
  ),

  p_slide_indice = list(
    titulo_humano = "Índice",
    descripcion   = "Los capítulos del informe con su ilustración. Sin capítulos escritos, toma los del informe.",
    icono_ui      = "List",
    categoria     = "estructural",
    render_key    = "indice",
    blueprint     = list(
      kind = "index",
      ppt_layout = "Indice",
      structure_label = "Índice editorial"
    ),
    slot_specs    = list(),
    args = list(
      list(
        name = "titulo",
        label = "Título",
        tipo_input = "string",
        grupo = "textos",
        descripcion = "Título visible del índice. Sin capítulos propios, el índice toma los capítulos del informe."
      ),
      list(
        name = "secciones",
        label = "Secciones principales",
        tipo_input = "textarea",
        grupo = "textos",
        descripcion = "Una sección por línea. Se muestran como filas numeradas."
      ),
      list(
        name = "subtemas",
        label = "Subtemas de resultados",
        tipo_input = "textarea",
        grupo = "textos",
        descripcion = "Uno por línea. Si no se define un subíndice por sección, se muestran bajo la última sección."
      ),
      list(
        name = "subindices",
        label = "Subíndices por sección",
        tipo_input = "textarea",
        grupo = "textos",
        descripcion = "Opcional. Usa una línea por subtema con el formato 'Sección: subtema' para asociarlo a una sección específica."
      ),
      list(
        name = "iconos_focos",
        label = "Íconos de los focos",
        tipo_input = "iconos_list",
        grupo = "espacio",
        # Una ranura por seccion declarada en este mismo slide. NO se listan
        # aqui: un estudio no siempre tiene «Inteligencia artificial» ni empieza
        # por «Metodologia»; eran los nombres de un mazo concreto.
        ranuras_desde = "secciones_indice",
        descripcion = "Cada foco toma un ícono del catálogo de Configuración global. Vacío conserva el de la plantilla."
      ),
      list(
        name = "redibujar_focos",
        label = "Redibujar focos desde cero",
        tipo_input = "bool",
        grupo = "espacio",
        default = FALSE,
        descripcion = "Úsalo solo si la plantilla no trae focos. Por defecto conserva los focos originales y limpia solo los íconos previos."
      ),
      list(
        name = "mostrar_iconos_focos",
        label = "Mostrar íconos en focos",
        tipo_input = "bool",
        grupo = "espacio",
        default = TRUE,
        descripcion = "Permite ocultar o mostrar los íconos internos de los focos."
      ),
      list(
        name = "iconos_focos_fill",
        label = "Colores de focos",
        tipo_input = "colores_list",
        grupo = "valores",
        ranuras_desde = "secciones_indice",
        descripcion = "Color del círculo de cada foco. Vacío usa la paleta Pulso del índice."
      ),
      list(
        name = "iconos_focos_objeto_unico",
        label = "Mover círculo e ícono juntos",
        tipo_input = "bool",
        grupo = "espacio",
        default = TRUE,
        descripcion = "Inserta cada foco como una sola imagen editable: círculo de color e ícono blanco juntos. Útil para moverlos en PowerPoint sin desalinearlos."
      ),
      list(
        name = "iconos_focos_diametro_cm",
        label = "Diámetro de círculos (cm)",
        tipo_input = "number",
        grupo = "espacio",
        default = 2.18,
        min = 0.8,
        max = 3.4,
        step = 0.01,
        descripcion = "Tamaño de cada círculo de ícono. El valor se aplica por igual a todos los focos."
      ),
      list(
        name = "iconos_focos_icon_scale",
        label = "Tamaño interno del ícono",
        tipo_input = "number",
        grupo = "espacio",
        default = 0.76,
        min = 0.30,
        max = 0.90,
        step = 0.01,
        descripcion = "Escala del ícono blanco dentro del círculo. Aumenta el ícono sin agrandar el círculo."
      ),
      list(
        name = "subtopic_badge_fill",
        label = "Color de numeración de subíndices",
        tipo_input = "color",
        grupo = "lectura",
        default = "#CA5651",
        descripcion = "Color del número tipográfico que jerarquiza cada subíndice."
      ),
      list(
        name = "subtopic_badge_width",
        label = "Ancho del número de subíndice",
        tipo_input = "number",
        grupo = "espacio",
        default = 0.26,
        min = 0.18,
        max = 0.70,
        step = 0.01,
        descripcion = "Ancho en pulgadas reservado para el número del subíndice."
      ),
      list(
        name = "subtopic_badge_gap",
        label = "Separación número-texto",
        tipo_input = "number",
        grupo = "espacio",
        default = 0.13,
        min = 0.02,
        max = 0.25,
        step = 0.01,
        descripcion = "Espacio en pulgadas entre el número y el texto del subíndice."
      ),
      # `iconos_focos_left_cm`/`top_cm` existen como formals y funcionan, pero
      # se mantienen SIN superficie por decisión previa (test de argumentos-ui
      # los excluye): posicionar focos en cm absolutos rompe la composición de
      # la plantilla con facilidad. Ver bandeja D4 del GOAL loop motor PPT.
      list(
        name = "estilo",
        label = "Ajustes avanzados de índice",
        tipo_input = "meta",
        grupo = "diagnostico",
        descripcion = "Permite ajustar posiciones, tamaños, colores, subíndices y focos cuando se requiere control fino."
      )
    )
  ),

  p_slide_top_two_box = list(
    titulo_humano = "Cómo se lee el Top Two Box",
    descripcion   = "La lámina estándar que explica cómo se lee el Top Two Box: barra, llave, flecha y leyenda.",
    icono_ui      = "BarChart3",
    categoria     = "estructural",
    render_key    = "top_two_box",
    blueprint     = list(
      kind = "topTwo",
      ppt_layout = "Title and Content",
      structure_label = "Explicación visual"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo", label = "Título", tipo_input = "string", grupo = "textos",
           descripcion = "Título principal de la lámina."),
      list(name = "texto", label = "Texto explicativo", tipo_input = "textarea", grupo = "textos",
           descripcion = "Párrafo que explica el uso de Top Two Box."),
      list(name = "valores", label = "Porcentajes de ejemplo", tipo_input = "string", grupo = "valores",
           default = "5, 5, 35, 55",
           descripcion = "Valores de la barra, separados por coma. Ejemplo: 5, 5, 35, 55."),
      list(name = "etiquetas", label = "Etiquetas de escala", tipo_input = "string", grupo = "valores",
           descripcion = "Etiquetas de la leyenda, separadas por coma. Ejemplo: 1, 2, 3, 4."),
      list(name = "top_two_indices", label = "Posiciones Top Two Box", tipo_input = "string", grupo = "valores",
           descripcion = "Posiciones que se suman para Top Two Box. Por defecto: 3, 4."),
      list(name = "extremo_izquierda", label = "Texto extremo izquierdo", tipo_input = "string", grupo = "textos",
           descripcion = "Etiqueta inferior del extremo izquierdo de la escala."),
      list(name = "extremo_derecha", label = "Texto extremo derecho", tipo_input = "string", grupo = "textos",
           descripcion = "Etiqueta inferior del extremo derecho de la escala."),
      list(name = "accent_color", label = "Color de acento", tipo_input = "color", grupo = "valores",
           default = "#CA5651",
           descripcion = "Color usado en el título y la anotación del Top Two Box. En Ingeniería se usa el rojo Pulso."),
      list(name = "colores", label = "Paleta de la escala", tipo_input = "string", grupo = "valores",
           default = "#F4B183, #FFD965, #ADD493, #70AD47",
           descripcion = "Colores de los segmentos de la escala, separados por coma. Por defecto usa la paleta de barras apiladas de Ingeniería."),
      list(name = "grosor_barra", label = "Grosor de la barra", tipo_input = "number", grupo = "espacio",
           default = 82, min = 30, max = 130, step = 2,
           descripcion = "Alto visual de la barra de referencia del Top Two Box. Sube este valor si quieres una barra más gruesa."),
      list(name = "size_texto_porcentajes", label = "Tamaño de porcentajes", tipo_input = "number", grupo = "lectura",
           default = 22, min = 8, max = 42, step = 1,
           descripcion = "Tamaño del texto de porcentajes dentro de la barra de referencia."),
      list(name = "size_texto_porcentajes_peq", label = "Tamaño de porcentajes pequeños", tipo_input = "number", grupo = "lectura",
           default = 16, min = 8, max = 32, step = 1,
           descripcion = "Tamaño alternativo para porcentajes en segmentos pequeños, como 5%."),
      list(name = "color_texto_porcentajes", label = "Color de porcentajes", tipo_input = "color", grupo = "lectura",
           default = "#FFFFFF",
           descripcion = "Color del texto que va dentro de la barra de referencia."),
      list(name = "margen_llave", label = "Margen de la llave", tipo_input = "number", grupo = "espacio",
           default = 4, min = 0, max = 24, step = 1,
           descripcion = "Margen lateral para que la llave englobe visualmente todo el Top Two Box."),
      list(name = "grosor_flecha", label = "Grosor de la flecha", tipo_input = "number", grupo = "espacio",
           default = 3.6, min = 1, max = 8, step = 0.2,
           descripcion = "Grosor de la flecha inferior que explica la dirección de la escala."),
      list(name = "estilo", label = "Estilo visual", tipo_input = "meta", grupo = "diagnostico",
           descripcion = "Permite ajustar colores, posiciones y tamaños de título, texto, diagrama y leyenda.")
    )
  ),

  p_slide_redondeo = list(
    titulo_humano = "Nota de redondeo",
    descripcion   = "La misma distribución rotulada con los dos métodos de redondeo, con su suma al lado.",
    icono_ui      = "Calculator",
    categoria     = "estructural",
    render_key    = "redondeo",
    blueprint     = list(
      kind = "topTwo",
      ppt_layout = "Title and Content",
      structure_label = "Explicación visual"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo", label = "Título", tipo_input = "string", grupo = "textos",
           descripcion = "Título principal de la lámina."),
      list(name = "texto", label = "Texto explicativo", tipo_input = "textarea", grupo = "textos",
           descripcion = "Párrafo que introduce el criterio. Vacío usa el de la casa."),
      list(name = "casos", label = "Frecuencias del ejemplo", tipo_input = "string", grupo = "valores",
           default = "1, 10, 72, 94, 1",
           descripcion = "Casos por categoría, separados por coma. El ejemplo por defecto no es redondo a propósito: tiene dos categorías de una sola persona, que es donde los dos métodos discrepan de forma visible."),
      list(name = "etiquetas", label = "Etiquetas del ejemplo", tipo_input = "string", grupo = "valores",
           descripcion = "Nombres de las categorías, separados por coma."),
      list(name = "decimales", label = "Decimales del ejemplo", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Resolución con la que se rotula el ejemplo. Conviene que coincida con la del mazo."),
      list(name = "accent_color", label = "Color de acento", tipo_input = "color", grupo = "valores",
           default = "#CA5651",
           descripcion = "Color del título y de la suma que no cierra en 100 %."),
      list(name = "colores", label = "Paleta del ejemplo", tipo_input = "string", grupo = "valores",
           descripcion = "Colores de los segmentos, separados por coma. Vacío usa la paleta de la casa."),
      list(name = "estilo", label = "Estilo visual", tipo_input = "meta", grupo = "diagnostico",
           descripcion = "Permite ajustar posiciones y tamaños de título, texto y diagrama.")
    )
  ),

  p_slide_seccion = list(
    titulo_humano = "Separador",
    descripcion   = "El título de un capítulo o un subcapítulo, en siete versiones.",
    icono_ui      = "Bookmark",
    categoria     = "estructural",
    render_key    = "section",
    blueprint     = list(
      kind = "section",
      ppt_layout = "Section Header",
      structure_label = "Separador editorial"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo",             label = "Título de la sección", tipo_input = "string",   grupo = "textos",
           descripcion = "Nombre del bloque que empieza (ej. 'Satisfacción con el servicio')."),
      list(name = "subtitulo",          label = "Subtítulo", tipo_input = "string",  grupo = "textos",
           descripcion = "Línea bajo el título del separador, en el PPT y en el Word. Sólo el separador de plantilla (el que sale cuando el título no cabe en el nativo) no la lleva."),
      list(name = "introduccion_word",  label = "Intro (solo Word)",    tipo_input = "textarea", grupo = "textos",
           descripcion = "Párrafo introductorio que solo aparece en el export a Word, no en PPT.")
    )
  ),

  p_slide_objetivo_icono = list(
    titulo_humano = "Objetivo",
    descripcion   = "El objetivo del estudio con su diana y, si se declaran, los actores consultados.",
    icono_ui      = "Target",
    categoria     = "estructural",
    render_key    = "objetivo_icono",
    blueprint     = list(
      kind = "objective",
      ppt_layout = "Objetivos_Secciones",
      structure_label = "Texto con ícono"
    ),
    slot_specs    = list(
      icono = list(role = "icon", label = "Ícono")
    ),
    args = list(
      list(name = "texto",  label = "Objetivo",   tipo_input = "textarea", grupo = "textos",
           descripcion = "El objetivo del estudio, en hasta cinco líneas. Los temas entre **dobles asteriscos** salen en negrita."),
      list(name = "titulo", label = "Rótulo", tipo_input = "string", grupo = "textos",
           descripcion = "Va junto a la diana. Vacío, sale \"Objetivo del estudio\".")
    )
  ),

  p_slide_texto = list(
    titulo_humano = "Texto",
    descripcion   = "Título, párrafo y viñetas opcionales.",
    icono_ui      = "Type",
    categoria     = "estructural",
    render_key    = "text_slide",
    blueprint     = list(
      kind = "text",
      ppt_layout = "Title and Content",
      structure_label = "Texto editorial"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo",  label = "Título",     tipo_input = "string",   grupo = "textos"),
      list(name = "texto",   label = "Párrafo",    tipo_input = "textarea", grupo = "textos",
           descripcion = "Texto principal, típicamente 1-3 párrafos."),
      list(name = "bullets", label = "Bullets",    tipo_input = "textarea", grupo = "textos",
           descripcion = "Lista de puntos, uno por línea. Se renderiza con viñetas."),
      list(name = "tema_izquierda", label = "Tema a la izquierda", tipo_input = "bool", grupo = "textos", default = FALSE,
           descripcion = "Cada punto escrito como \"Tema: conclusión\" lleva su tema en una columna a la izquierda."),
      list(name = "base",    label = "Base",       tipo_input = "string",   grupo = "textos",
           descripcion = "Texto pequeño al pie (ej. 'Base: 350 encuestados').")
    )
  ),

  p_slide_tabla_tecnica = list(
    titulo_humano = "Ficha técnica",
    descripcion   = "Una tabla de dos columnas: cada criterio con su detalle.",
    icono_ui      = "Table",
    categoria     = "estructural",
    render_key    = "technical_table",
    blueprint     = list(
      kind = "technical",
      ppt_layout = "Title and Content",
      structure_label = "Tabla editorial"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo", label = "Título de la tabla", tipo_input = "string",   grupo = "textos"),
      list(name = "filas",  label = "Filas",              tipo_input = "technical_rows", grupo = "datos",
           descripcion = "Filas estructuradas de la ficha, con un criterio y su detalle."),
      list(name = "pie",    label = "Nota al pie",        tipo_input = "string",   grupo = "textos")
    )
  ),

  # ---- 1 gráfico ----------------------------------------------------------

  p_slide_1_grafico = list(
    titulo_humano = "Un gráfico",
    descripcion   = "Un gráfico a todo el ancho, con antetítulo, título y subtítulo arriba.",
    icono_ui      = "BarChart2",
    categoria     = "1grafico",
    render_key    = "slide_1",
    blueprint     = list(
      kind = "single",
      ppt_layout = "Graficos2",
      structure_label = "Gráfico principal"
    ),
    slot_specs    = list(
      grafico = list(role = "chart", label = "Gráfico principal")
    ),
    # Sin `etiqueta`: el constructor no la acepta (el puente la descartaba).
    args = c(.args_slide_titulos_base(c("titulo", "base", "pie")), list(
      list(name = "subtitulo", label = "Subtítulo", tipo_input = "string", grupo = "textos",
           descripcion = "Línea secundaria justo debajo del título de la lámina.")
    ))
  ),

  p_slide_1_grafico_narrativo = list(
    titulo_humano = "Un gráfico con texto arriba",
    descripcion   = "Un gráfico con un bloque de texto encima.",
    icono_ui      = "AlignLeft",
    categoria     = "1grafico",
    render_key    = "slide_1_narrativo",
    blueprint     = list(
      kind = "singleNarrative",
      ppt_layout = "1_Grafico_narrativo",
      structure_label = "Narrativa + gráfico"
    ),
    slot_specs    = list(
      grafico = list(role = "chart", label = "Gráfico principal")
    ),
    args = c(list(
      list(name = "texto", label = "Texto narrativo", tipo_input = "textarea", grupo = "textos",
           descripcion = "Párrafo de 2 a 4 líneas que introduce o interpreta el gráfico.")
    ), .args_slide_titulos_base())
  ),

  p_slide_grafico_texto_derecha = list(
    titulo_humano = "Un gráfico con texto a la derecha",
    descripcion   = "El gráfico a la izquierda y un bloque de texto a la derecha.",
    icono_ui      = "LayoutPanelLeft",
    categoria     = "1grafico",
    render_key    = "text_r",
    blueprint     = list(
      kind = "splitRight",
      ppt_layout = "right_grafico_texto",
      structure_label = "Gráfico + texto"
    ),
    slot_specs    = list(
      grafico = list(role = "chart", label = "Gráfico principal")
    ),
    args = c(list(
      list(name = "texto", label = "Texto", tipo_input = "textarea", grupo = "textos")
    ), .args_slide_titulos_base())
  ),

  p_slide_grafico_texto_izquierda = list(
    titulo_humano = "Un gráfico con texto a la izquierda",
    descripcion   = "Un bloque de texto a la izquierda y el gráfico a la derecha.",
    icono_ui      = "LayoutPanelLeft",
    categoria     = "1grafico",
    render_key    = "text_l",
    blueprint     = list(
      kind = "splitLeft",
      ppt_layout = "left_grafico_texto",
      structure_label = "Texto + gráfico"
    ),
    slot_specs    = list(
      grafico = list(role = "chart", label = "Gráfico principal")
    ),
    args = c(list(
      list(name = "texto", label = "Texto", tipo_input = "textarea", grupo = "textos")
    ), .args_slide_titulos_base())
  ),

  # ---- 2 gráficos ---------------------------------------------------------

  p_slide_2_graficos = list(
    titulo_humano = "Dos gráficos lado a lado",
    descripcion   = "Dos gráficos del mismo tamaño en dos columnas.",
    icono_ui      = "Columns2",
    categoria     = "2graficos",
    render_key    = "slide_2",
    blueprint     = list(
      kind = "two",
      ppt_layout = "Graficos_2columnas",
      structure_label = "Dos columnas"
    ),
    slot_specs    = list(
      izquierda = list(role = "chart", label = "Izquierda"),
      derecha = list(role = "chart", label = "Derecha")
    ),
    # Sin `etiqueta`: el constructor no la acepta (el puente la descartaba).
    args = c(.args_slide_titulos_base(c("titulo", "base", "pie")), list(
      list(name = "subtitulo", label = "Subtítulo", tipo_input = "string", grupo = "textos",
           descripcion = "Línea secundaria justo debajo del título de la lámina.")
    ))
  ),

  p_slide_2_graficos_narrativo = list(
    titulo_humano = "Dos gráficos con texto arriba",
    descripcion   = "Dos gráficos lado a lado con un bloque de texto encima.",
    icono_ui      = "AlignLeft",
    categoria     = "2graficos",
    render_key    = "slide_2_narrativo",
    blueprint     = list(
      kind = "twoNarrative",
      ppt_layout = "1_Graficos_2columnas_narrativo",
      structure_label = "Narrativa + comparación"
    ),
    slot_specs    = list(
      izquierda = list(role = "chart", label = "Izquierda"),
      derecha = list(role = "chart", label = "Derecha")
    ),
    args = c(list(
      list(name = "texto", label = "Texto narrativo", tipo_input = "textarea", grupo = "textos")
    ), .args_slide_titulos_base())
  ),

  p_slide_2_graficos_texto_izquierda = list(
    titulo_humano = "Dos gráficos con texto a la izquierda",
    descripcion   = "Los dos gráficos a la derecha y un bloque de texto a la izquierda.",
    icono_ui      = "LayoutPanelLeft",
    categoria     = "2graficos",
    render_key    = "text_l2",
    blueprint     = list(
      kind = "twoTextLeft",
      ppt_layout = "left_2graficos_texto",
      structure_label = "Texto + dos gráficos"
    ),
    slot_specs    = list(
      grafico_1 = list(role = "chart", label = "Izquierda"),
      grafico_2 = list(role = "chart", label = "Derecha")
    ),
    args = c(list(
      list(name = "texto", label = "Texto", tipo_input = "textarea", grupo = "textos")
    ), .args_slide_titulos_base())
  ),

  p_slide_2_graficos_texto_derecha = list(
    titulo_humano = "Dos gráficos con texto a la derecha",
    descripcion   = "Los dos gráficos a la izquierda y un bloque de texto a la derecha.",
    icono_ui      = "LayoutPanelLeft",
    categoria     = "2graficos",
    render_key    = "text_r2",
    blueprint     = list(
      kind = "twoTextRight",
      ppt_layout = "right_2graficos_texto",
      structure_label = "Dos gráficos + texto"
    ),
    slot_specs    = list(
      grafico_1 = list(role = "chart", label = "Izquierda"),
      grafico_2 = list(role = "chart", label = "Derecha")
    ),
    args = c(list(
      list(name = "texto", label = "Texto", tipo_input = "textarea", grupo = "textos")
    ), .args_slide_titulos_base())
  ),

  # ---- Grids 4-6 ---------------------------------------------------------

  p_slide_4_graficos = list(
    titulo_humano = "Cuatro gráficos",
    descripcion   = "Cuatro gráficos en dos filas de dos.",
    icono_ui      = "LayoutGrid",
    categoria     = "4graficos",
    render_key    = "paneles_4",
    blueprint     = list(
      kind = "grid4",
      ppt_layout = "4_paneles",
      structure_label = "Matriz 2 × 2"
    ),
    slot_specs    = list(
      superior_izquierda = list(role = "chart", label = "Superior izquierda"),
      superior_derecha = list(role = "chart", label = "Superior derecha"),
      inferior_izquierda = list(role = "chart", label = "Inferior izquierda"),
      inferior_derecha = list(role = "chart", label = "Inferior derecha")
    ),
    # Sin `etiqueta`: el layout 4_paneles no tiene placeholder y el motor la
    # ignora explícitamente (reporte_plan_ppt.R, bloque paneles_4).
    args = .args_slide_titulos_base(c("titulo", "base", "pie"))
  ),

  # ---- Población (con ícono central) -------------------------------------

  p_slide_2_graficos_poblacion = list(
    en_selector   = FALSE,   # Gonzalo, 2026-10-10: «bórralos, en el recetario tampoco están»; se migran (graficos_migrar_poblacion.R)
    titulo_humano = "Dos gráficos + ícono (población)",
    descripcion   = "Dos gráficos con un ícono grande al centro. Usado para láminas de perfil poblacional.",
    icono_ui      = "UsersRound",
    categoria     = "poblacion",
    render_key    = "poblacion_2",
    blueprint     = list(
      kind = "population2",
      ppt_layout = "poblacion_2",
      structure_label = "Dos gráficos + ícono"
    ),
    slot_specs    = list(
      izquierda = list(role = "chart", label = "Izquierda"),
      derecha = list(role = "chart", label = "Derecha"),
      icono = list(role = "icon", label = "Ícono central")
    ),
    # Sin `pie`/`etiqueta` (el constructor no los acepta); con `texto`, que el
    # constructor sí renderiza bajo el título y no tenía superficie.
    args = c(.args_slide_poblacion_basico(c("titulo", "icono", "base")), list(
      list(name = "texto", label = "Texto", tipo_input = "textarea", grupo = "textos",
           descripcion = "Línea introductoria bajo el título de la lámina.")
    ))
  ),

  p_slide_3_graficos_poblacion_tira = list(
    titulo_humano = "Tres franjas",
    descripcion   = "Tres gráficos anchos, uno sobre otro.",
    icono_ui      = "LayoutGrid",
    categoria     = "poblacion",
    render_key    = "poblacion_3_tira",
    blueprint     = list(kind = "population3_row", ppt_layout = "poblacion_3_tira", structure_label = "Tres franjas"),
    slot_specs    = list(
      superior = list(role = "chart", label = "Superior"),
      medio = list(role = "chart", label = "Medio"),
      inferior = list(role = "chart", label = "Inferior")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_3_graficos_poblacion_corona = list(
    titulo_humano = "Tres gráficos: dos arriba y uno ancho",
    descripcion   = "Dos gráficos arriba y uno a lo ancho debajo.",
    icono_ui      = "LayoutGrid",
    categoria     = "poblacion",
    render_key    = "poblacion_3_corona",
    blueprint     = list(kind = "population3_crown", ppt_layout = "poblacion_3_corona", structure_label = "Dos arriba + uno ancho"),
    slot_specs    = list(
      superior_izquierda = list(role = "chart", label = "Superior izquierda"),
      superior_derecha = list(role = "chart", label = "Superior derecha"),
      inferior = list(role = "chart", label = "Inferior")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_3_graficos_poblacion_cifras = list(
    titulo_humano = "Tres gráficos con cifras",
    descripcion   = "Una columna de dos cifras a la izquierda y tres gráficos al lado.",
    icono_ui      = "LayoutGrid",
    categoria     = "poblacion",
    render_key    = "poblacion_3_cifras",
    blueprint     = list(kind = "population3_kpi", ppt_layout = "poblacion_3_cifras", structure_label = "Cifras + tres"),
    slot_specs    = list(
      superior_izquierda = list(role = "chart", label = "Superior izquierda"),
      derecha = list(role = "chart", label = "Derecha"),
      cifra_superior = list(role = "chart", label = "Cifra superior"),
      inferior_izquierda = list(role = "chart", label = "Inferior izquierda"),
      cifra_inferior = list(role = "chart", label = "Cifra inferior")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_cifras_y_graficos = list(
    titulo_humano = "Cifras y dos gráficos",
    descripcion   = "Hasta tres cifras arriba y dos gráficos debajo. Con una cifra y un gráfico, van lado a lado.",
    icono_ui      = "LayoutGrid",
    categoria     = "2graficos",
    render_key    = "cifras_y_graficos",
    blueprint     = list(kind = "kpi_band", ppt_layout = "cifras_y_graficos", structure_label = "Banda de cifras + dos"),
    slot_specs    = list(
      cifra_izquierda = list(role = "chart", label = "Cifra izquierda"),
      cifra_centro = list(role = "chart", label = "Cifra centro"),
      cifra_derecha = list(role = "chart", label = "Cifra derecha"),
      grafico_izquierda = list(role = "chart", label = "Gráfico izquierda"),
      grafico_derecha = list(role = "chart", label = "Gráfico derecha")
    ),
    args = c(.args_slide_poblacion_basico(c("titulo", "base")), list(
      list(name = "subtitulo", label = "Subtítulo", tipo_input = "string", grupo = "textos",
           descripcion = "Línea secundaria justo debajo del título de la lámina.")
    ))
  ),

  p_slide_3_graficos_2mas1 = list(
    titulo_humano = "Tres gráficos: dos apilados y uno alto",
    descripcion   = "Dos gráficos apilados a la izquierda y uno alto a la derecha.",
    icono_ui      = "LayoutGrid",
    categoria     = "3graficos",
    render_key    = "graficos_3_2mas1",
    blueprint     = list(kind = "grid3_2p1", ppt_layout = "graficos_3_2mas1", structure_label = "Dos apilados + uno alto"),
    slot_specs    = list(
      superior_izquierda = list(role = "chart", label = "Superior izquierda"),
      inferior_izquierda = list(role = "chart", label = "Inferior izquierda"),
      derecha = list(role = "chart", label = "Derecha")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_3_graficos_1mas2 = list(
    titulo_humano = "Tres gráficos: uno alto y dos apilados",
    descripcion   = "Un gráfico alto a la izquierda y dos apilados a la derecha.",
    icono_ui      = "LayoutGrid",
    categoria     = "3graficos",
    render_key    = "graficos_3_1mas2",
    blueprint     = list(kind = "grid3_1p2", ppt_layout = "graficos_3_1mas2", structure_label = "Uno alto + dos apilados"),
    slot_specs    = list(
      izquierda = list(role = "chart", label = "Izquierda"),
      superior_derecha = list(role = "chart", label = "Superior derecha"),
      inferior_derecha = list(role = "chart", label = "Inferior derecha")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_3_graficos_fila = list(
    titulo_humano = "Tres gráficos en fila",
    descripcion   = "Tres gráficos del mismo ancho en una fila.",
    icono_ui      = "LayoutGrid",
    categoria     = "3graficos",
    render_key    = "graficos_3_fila",
    blueprint     = list(kind = "grid3_row", ppt_layout = "graficos_3_fila", structure_label = "Tres en fila"),
    slot_specs    = list(
      izquierda = list(role = "chart", label = "Izquierda"),
      centro = list(role = "chart", label = "Centro"),
      derecha = list(role = "chart", label = "Derecha")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_3_graficos_1arriba = list(
    titulo_humano = "Tres gráficos: uno ancho arriba",
    descripcion   = "Un gráfico a lo ancho arriba y dos debajo.",
    icono_ui      = "LayoutGrid",
    categoria     = "3graficos",
    render_key    = "graficos_3_1arriba",
    blueprint     = list(kind = "grid3_1up", ppt_layout = "graficos_3_1arriba", structure_label = "Uno ancho + dos abajo"),
    slot_specs    = list(
      superior = list(role = "chart", label = "Superior"),
      inferior_izquierda = list(role = "chart", label = "Inferior izquierda"),
      inferior_derecha = list(role = "chart", label = "Inferior derecha")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_resumen_publico = list(
    titulo_humano = "Resumen de un público",
    descripcion   = "Cuatro preguntas de un público, una a lo ancho arriba.",
    icono_ui      = "LayoutGrid",
    categoria     = "4graficos",
    render_key    = "resumen_publico",
    blueprint     = list(kind = "grid4_1up", ppt_layout = "4_paneles", structure_label = "Uno ancho + tres abajo"),
    slot_specs    = list(
      superior = list(role = "chart", label = "Superior"),
      inferior_izquierda = list(role = "chart", label = "Inferior izquierda"),
      inferior_centro = list(role = "chart", label = "Inferior centro"),
      inferior_derecha = list(role = "chart", label = "Inferior derecha")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_2_graficos_vertical = list(
    titulo_humano = "Dos gráficos apilados",
    descripcion   = "Dos paneles en una sola columna ancha, uno sobre otro.",
    icono_ui      = "LayoutGrid",
    categoria     = "2graficos",
    render_key    = "graficos_2_vertical",
    blueprint     = list(kind = "grid2_col", ppt_layout = "graficos_2_vertical", structure_label = "Dos apilados"),
    slot_specs    = list(
      superior = list(role = "chart", label = "Superior"),
      inferior = list(role = "chart", label = "Inferior")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_2_graficos_asimetrico = list(
    titulo_humano = "Dos gráficos, uno ancho",
    descripcion   = "Un gráfico ancho y otro angosto al lado.",
    icono_ui      = "LayoutGrid",
    categoria     = "2graficos",
    render_key    = "graficos_2_asimetrico",
    blueprint     = list(kind = "grid2_asym", ppt_layout = "graficos_2_asimetrico", structure_label = "Principal + apoyo"),
    slot_specs    = list(
      principal = list(role = "chart", label = "Principal"),
      apoyo = list(role = "chart", label = "Apoyo")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "base"))
  ),

  p_slide_3_graficos_poblacion = list(
    en_selector   = FALSE,   # Gonzalo, 2026-10-10: «bórralos, en el recetario tampoco están»; se migran (graficos_migrar_poblacion.R)
    titulo_humano = "Tres gráficos + ícono (población)",
    descripcion   = paste(
      "Dos paneles apilados a la izquierda y uno alto a la derecha, que ocupa",
      "el alto de los dos. El alto es para la variable con más categorías",
      "—nivel, ciclo, año de egreso—: con la mitad sus barras quedan por debajo",
      "del piso de legibilidad. Antes de existir, tres gráficos se armaban con",
      "la de cuatro dejando un slot vacío."
    ),
    icono_ui      = "UsersRound",
    categoria     = "poblacion",
    render_key    = "poblacion_3",
    blueprint     = list(
      kind = "population3",
      ppt_layout = "poblacion_3",
      structure_label = "Dos apilados + uno alto + ícono"
    ),
    slot_specs    = list(
      superior_izquierda = list(role = "chart", label = "Izquierda arriba"),
      inferior_izquierda = list(role = "chart", label = "Izquierda abajo"),
      derecha = list(role = "chart", label = "Derecha (alto)"),
      icono = list(role = "icon", label = "Ícono central")
    ),
    args = .args_slide_poblacion_basico(c("titulo", "icono", "base"))
  ),

  p_slide_4_graficos_poblacion = list(
    en_selector   = FALSE,   # Gonzalo, 2026-10-10: «bórralos, en el recetario tampoco están»; se migran (graficos_migrar_poblacion.R)
    titulo_humano = "Cuatro gráficos + ícono (población)",
    descripcion   = "Cuatro gráficos en dos filas con un ícono al centro, para describir a un público.",
    icono_ui      = "UsersRound",
    categoria     = "poblacion",
    render_key    = "poblacion_4",
    blueprint     = list(
      kind = "population4",
      ppt_layout = "poblacion_4",
      structure_label = "Matriz 2 × 2 + ícono"
    ),
    slot_specs    = list(
      superior_izquierda = list(role = "chart", label = "Superior izquierda"),
      superior_derecha = list(role = "chart", label = "Superior derecha"),
      inferior_izquierda = list(role = "chart", label = "Inferior izquierda"),
      inferior_derecha = list(role = "chart", label = "Inferior derecha"),
      icono = list(role = "icon", label = "Ícono central")
    ),
    # Sin `pie`/`etiqueta`: el constructor no los acepta (el puente los descartaba).
    args = .args_slide_poblacion_basico(c("titulo", "icono", "base"))
  ),

  p_slide_5_graficos_poblacion = list(
    titulo_humano = "Cinco gráficos",
    descripcion   = "Tres gráficos arriba y dos debajo.",
    icono_ui      = "UsersRound",
    categoria     = "poblacion",
    render_key    = "poblacion_5",
    blueprint     = list(
      kind = "population5",
      ppt_layout = "poblacion_5",
      structure_label = "Matriz 3 + 2"
    ),
    slot_specs    = list(
      grafico_superior_1 = list(role = "chart", label = "Superior izquierda"),
      grafico_superior_2 = list(role = "chart", label = "Superior centro"),
      grafico_superior_3 = list(role = "chart", label = "Superior derecha"),
      grafico_inferior_1 = list(role = "chart", label = "Inferior izquierda"),
      grafico_inferior_2 = list(role = "chart", label = "Inferior derecha")
    ),
    # Sin `base` (el constructor no la acepta; el pie de lámina es `pie`) y
    # sin `etiqueta` (formal aceptado pero jamás dibujado — render P8).
    # Sin `icono` (Gonzalo, 2026-10-14): el constructor aún lo acepta para no romper planes guardados y el motor lo ignora.
    # Ítem 1 del checklist del catálogo: «3+2» o «2+3», a elección del analista; las ranuras van en orden de lectura.
    disposiciones = list(arg = "disposicion", default = "3+2",
                         valores = list(list(value = "3+2", label = "Tres arriba y dos abajo"),
                                        list(value = "2+3", label = "Dos arriba y tres abajo"))),
    args = c(.args_slide_poblacion_basico(c("titulo", "pie")), list(
      list(name = "disposicion", label = "Disposición", tipo_input = "choice", grupo = "textos", default = "3+2",
           choices = list(list(value = "3+2", label = "Tres arriba y dos abajo"), list(value = "2+3", label = "Dos arriba y tres abajo")),
           descripcion = "Cuántos gráficos van arriba y cuántos abajo. Los gráficos se ordenan en orden de lectura.")))
  ),

  p_slide_6_graficos_poblacion = list(
    titulo_humano = "Seis gráficos",
    descripcion   = "Seis gráficos en dos filas de tres.",
    icono_ui      = "UsersRound",
    categoria     = "poblacion",
    render_key    = "poblacion_6",
    blueprint     = list(
      kind = "population6",
      ppt_layout = "poblacion_6",
      structure_label = "Matriz 3 × 2"
    ),
    slot_specs    = list(
      grafico_superior_1 = list(role = "chart", label = "Superior izquierda"),
      grafico_superior_2 = list(role = "chart", label = "Superior centro"),
      grafico_superior_3 = list(role = "chart", label = "Superior derecha"),
      grafico_inferior_1 = list(role = "chart", label = "Inferior izquierda"),
      grafico_inferior_2 = list(role = "chart", label = "Inferior centro"),
      grafico_inferior_3 = list(role = "chart", label = "Inferior derecha")
    ),
    # Sin `base` (el constructor no la acepta; el pie de lámina es `pie`) y
    # sin `etiqueta` (formal aceptado pero jamás dibujado — render P8).
    # Sin `icono` (Gonzalo, 2026-10-14): el constructor aún lo acepta para no romper planes guardados y el motor lo ignora.
    args = .args_slide_poblacion_basico(c("titulo", "pie"))
  ),

  # ADR 0093 (N7): el cierre del recetario, láminas 61 a 65. Sin slots: el logo es de la plantilla y el contacto, texto.
  p_slide_cierre = list(
    titulo_humano = "Contraportada",
    descripcion   = "El logo centrado y el contacto, en una de sus cinco composiciones.",
    icono_ui      = "BookMarked",
    categoria     = "estructural",
    render_key    = "cierre",
    blueprint     = list(
      kind = "closing",
      ppt_layout = "Contraportada",
      structure_label = "Contraportada"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "variante", label = "Composición", tipo_input = "choice", grupo = "textos", default = "contraportada",
           choices = list(
             list(value = "contraportada", label = "Contacto al pie"),
             list(value = "banda_azul", label = "Banda azul al pie"),
             list(value = "banda_clara", label = "Banda clara al pie"),
             list(value = "contacto", label = "Contacto bajo el logo"),
             list(value = "tres_columnas", label = "Contacto en tres columnas")
           ),
           descripcion = "Dónde y cómo va el contacto. El logo de la plantilla queda siempre al centro."),
      list(name = "correo",    label = "Correo",    tipo_input = "string", grupo = "textos",
           descripcion = "Vacío para omitirlo. Sin tocar, el de PULSO PUCP."),
      list(name = "direccion", label = "Dirección", tipo_input = "string", grupo = "textos",
           descripcion = "Vacía para omitirla. Sin tocar, la de PULSO PUCP."),
      list(name = "web",       label = "Web",       tipo_input = "string", grupo = "textos",
           descripcion = "Vacía para omitirla. Sin tocar, la de PULSO PUCP.")
    )
  ),

  # Reglas de la identidad (checklist-recetario-desfase-2026-10-26.md, P5): la constitución del motor dibujada desde
  # estandar_pulso.json (lamina_estandar.R). Es del catálogo del recetario; no se ofrece en el selector.
  p_slide_estandar = list(
    titulo_humano = "Reglas de la identidad",
    descripcion   = "Dibuja el estándar visual del motor tal como está declarado: paletas con su regla de uso, colores con nombre o la escala tipográfica.",
    icono_ui      = "Palette",
    categoria     = "estructural",
    render_key    = "estandar",
    en_selector   = FALSE,
    blueprint     = list(
      kind = "topTwo",
      ppt_layout = "Title and Content",
      structure_label = "Reglas de la identidad"
    ),
    slot_specs    = list(),
    args = list(
      list(name = "titulo", label = "Título", tipo_input = "string", grupo = "textos",
           descripcion = "Vacío para el de la parte."),
      list(name = "parte", label = "Parte del estándar", tipo_input = "choice", grupo = "textos", default = "respuestas",
           choices = list(
             list(value = "respuestas", label = "Colores de las respuestas"),
             list(value = "apoyo", label = "Colores de apoyo"),
             list(value = "colores", label = "Colores de la lámina"),
             list(value = "tipografia", label = "Escala tipográfica")
           ),
           descripcion = "Qué parte de estandar_pulso.json dibuja la lámina.")
    )
  ),

  # Láminas de diferencias (especificación CCSS del 2026-11-04): el resumen por capítulo y los hallazgos clave. Las dos
  # son nativas y se componen como un `slide_1` (graficos_resumen_diferencias.R, graficos_hallazgos.R). Sus listas
  # (`capitulos`, `cifras`): los dos se arman en Inspector › Lámina (resumenDiferencias/ y hallazgos/) y se ofrecen en el
  # selector (ítem 15 de la revisión del PPT v7.23). Las `cifras` de los modos «cifras» de hallazgos siguen en el plan.
  p_slide_resumen_diferencias = list(
    titulo_humano = "Resumen de diferencias",
    descripcion   = "Tabla por capítulo con los puntos de diferencia de cada grupo frente al resto, con la prueba del informe.",
    icono_ui      = "Table",
    categoria     = "1grafico",
    render_key    = "resumen_diferencias",
    en_selector   = TRUE,
    blueprint     = list(kind = "single", ppt_layout = "Graficos2", structure_label = "Resumen de diferencias"),
    slot_specs    = list(),
    args = c(.args_slide_titulos_base(c("titulo", "etiqueta", "base")), list(
      list(name = "seleccion", label = "Selección de filas", tipo_input = "choice", grupo = "textos", default = "manual",
           choices = list(list(value = "manual", label = "Las escribo yo"),
                          list(value = "auto", label = "Las propone el motor")),
           descripcion = "Si las propone el motor, toma las filas con diferencias entre grupos: primero las de las preguntas clave del estudio, luego las del 99% y luego las más grandes, sin repetir pregunta, hasta 4 por capítulo y 18 en total."),
      # Ítem 15 de la revisión del PPT v7.23 («todo configurable en la UI»): la lámina se escribía entera en el plan.
      list(name = "cruces", label = "Cruces", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Los grupos de las columnas. Si lo dejas vacío, van los que la lámina rotula o, si no hay, los de las tarjetas de diferencias del informe."),
      list(name = "publico", label = "Cómo se nombran los casos", tipo_input = "string", grupo = "textos",
           descripcion = "Plural de la unidad («estudiantes»). Vacío, «personas encuestadas»."),
      list(name = "max_filas", label = "Filas en total", tipo_input = "number", grupo = "textos", default = 18, min = 4, max = 30, step = 1,
           depende = list(arg = "seleccion", valores = list("auto")),
           descripcion = "Tope de filas que propone el motor. Con más de las que caben, la tabla sigue en otra lámina sin partir un capítulo."),
      list(name = "max_por_capitulo", label = "Filas por capítulo", tipo_input = "number", grupo = "textos", default = 4, min = 1, max = 8, step = 1,
           depende = list(arg = "seleccion", valores = list("auto")),
           descripcion = "Tope de filas por capítulo que propone el motor."),
      list(name = "capitulos", label = "Capítulos y filas", tipo_input = "resumen_capitulos", grupo = "datos",
           descripcion = "Por capítulo, sus filas: la pregunta, la respuesta que se cuenta y el rótulo de la fila.")
    ))
  ),

  p_slide_hallazgos = list(
    titulo_humano = "Hallazgos clave",
    descripcion   = "Cifras destacadas con su intervalo de 95% calculado con el diseño y su diferencia frente al resto, con o sin gráfico de apoyo, o como resumen ejecutivo por capítulo.",
    icono_ui      = "LayoutGrid",
    categoria     = "1grafico",
    render_key    = "hallazgos",
    en_selector   = TRUE,
    blueprint     = list(kind = "single", ppt_layout = "Graficos2", structure_label = "Hallazgos clave"),
    slot_specs    = list(),
    args = c(.args_slide_titulos_base(c("titulo", "etiqueta", "base")), list(
      list(name = "modo", label = "Modo", tipo_input = "choice", grupo = "textos", default = "cifras",
           choices = list(list(value = "cifras", label = "Hasta seis cifras"),
                          list(value = "cifras_con_graficos", label = "Hasta tres cifras con su gráfico"),
                          list(value = "resumen", label = "Resumen ejecutivo en tabla por capítulo"),
                          list(value = "titulares", label = "Un titular por capítulo")),
           descripcion = "Las cifras solas, con su gráfico de apoyo o, al final del mazo, el resumen ejecutivo: una tabla por capítulo o un titular por capítulo."),
      # Revisión del PPT v7.11 de CCSS, ítem 2: el resumen ejecutivo (graficos_hallazgos_resumen.R, maqueta V1 y V3).
      list(name = "seleccion", label = "Selección de hallazgos", tipo_input = "choice", grupo = "textos", default = "manual",
           depende = list(arg = "modo", valores = list("resumen", "titulares")),
           choices = list(list(value = "manual", label = "Los escribo yo"),
                          list(value = "auto", label = "Los propone el motor")),
           # H14 (usabilidad del editor): el criterio con palabras de analista. Las preguntas clave son `plan$preguntas_clave`.
           descripcion = "Los propone el motor: por capítulo, la diferencia más fuerte entre grupos y una cifra de las preguntas clave del estudio, sin repetir pregunta. Si el capítulo no tiene preguntas clave, la cifra que más se aparta del 50%."),
      list(name = "max_por_capitulo", label = "Hallazgos por capítulo", tipo_input = "number", grupo = "textos", default = 3, min = 1, max = 3, step = 1,
           depende = list(arg = "modo", valores = list("resumen")),
           descripcion = "Tope por capítulo. Si los propone el motor, son dos."),
      list(name = "max_por_lamina", label = "Hallazgos por lámina", tipo_input = "number", grupo = "textos", default = 8, min = 4, max = 8, step = 1,
           depende = list(arg = "modo", valores = list("resumen", "titulares")),
           descripcion = "Con más, el motor abre otra lámina sin partir un capítulo. Hasta cuatro capítulos por lámina."),
      list(name = "tambien", label = "Mostrar «También»", tipo_input = "bool", grupo = "textos", default = FALSE,
           depende = list(arg = "modo", valores = list("resumen")),
           descripcion = "Si otro cruce también difiere, una línea corta bajo la diferencia principal."),
      # Ítem 2 de la v7.11 RV: «la UI pueda generarlos». Capítulos y cruces se escribían a mano en el plan.
      list(name = "cruces", label = "Cruces", tipo_input = "variables_list", grupo = "datos",
           depende = list(arg = "modo", valores = list("resumen", "titulares")),
           descripcion = "Contra qué grupos se busca la diferencia principal. Si lo dejas vacío, van los que la lámina rotula o, si no hay, los de las tarjetas de diferencias del informe."),
      list(name = "capitulos", label = "Capítulos y hallazgos", tipo_input = "hallazgos_capitulos", grupo = "datos",
           depende = list(arg = "modo", valores = list("resumen", "titulares")),
           descripcion = "Por capítulo, sus hallazgos: la pregunta, la respuesta que se cuenta, el texto que sigue a la cifra y la comparación (automática, ninguna o escrita).")
    ))
  ),

  # ADR 0135, punto 6: el cierre del resumen ejecutivo. Sus cifras son referencias vivas a otras láminas del mazo
  # (graficos_cierre_hallazgos.R); el control lista las cifras de cada lámina con POST /api/graficos/resumenes/cifras.
  p_slide_cierre_hallazgos = list(
    titulo_humano = "Cierre con hallazgos",
    descripcion   = "De tres a cinco hallazgos, cada uno con una cifra tomada de otra lámina del mazo y la frase que escribes.",
    icono_ui      = "Flag",
    categoria     = "1grafico",
    render_key    = "cierre_hallazgos",
    en_selector   = FALSE,   # G1 del revamp de Gráficos (19-12): sale del selector; los planes que la usan la siguen dibujando
    blueprint     = list(kind = "single", ppt_layout = "Graficos2", structure_label = "Cierre con hallazgos"),
    slot_specs    = list(),
    args = c(.args_slide_titulos_base(c("titulo", "etiqueta", "base")), list(
      list(name = "hallazgos", label = "Hallazgos", tipo_input = "cierre_hallazgos", grupo = "datos",
           descripcion = "De tres a cinco: la lámina de origen, su cifra y una frase propia. La cifra se lee de esa lámina al exportar.")
    ))
  )
)

# `slot_specs` es la única autoría de slots. Conservamos `slots` derivado para
# consumidores legacy del metadata interno y para el validador del builder.
.SLIDES_META <- lapply(.SLIDES_META, function(meta) {
  slot_names <- names(meta$slot_specs)
  meta$slots <- if (is.null(slot_names)) character(0) else as.character(slot_names)
  meta
})

# ===========================================================================
# GRAFICADORES
# ===========================================================================

# Las cuatro opciones de `tipo_rango` de `graficar_media_rango()`, compartidas por el graficador y el preset (C40).
# `custom` usa `probs_rango` (sin él, 25 y 75: el mismo dibujo que el 50 % central).
.MEDIA_RANGO_TIPOS_RANGO <- list(
  list(value = "minmax",  label = "Mínimo a máximo", hint = "Lo que se dibuja por defecto."),
  list(value = "iqr",     label = "50 % central (P25–P75)"),
  list(value = "p10_p90", label = "Percentiles 10 a 90"),
  list(value = "custom",  label = "Percentiles a medida", hint = "Con los percentiles guardados en el informe; sin ellos, P25–P75.")
)

.GRAFICADORES_META <- list(

  # ---- Básicos ------------------------------------------------------------

  p_barras_agrupadas = list(
    titulo_humano = "Barras agrupadas",
    descripcion   = "Barras horizontales o verticales, una por categoría. Si hay cruce, las barras se agrupan por grupo. Útil para comparar porcentajes de una variable entre segmentos.",
    icono_ui      = "BarChartHorizontal",
    categoria     = "distribution",
    blueprint     = "bars-grouped",
    args = c(list(
      list(name = "var",    label = "Variable",   tipo_input = "variable",     grupo = "datos",
           descripcion = "La pregunta que quieres graficar."),
      list(name = "cruces", label = "Variable de grupo",tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Segunda variable para segmentar (ej. sexo, región). Si la dejas vacía, muestra una serie única."),
      # I2 (Gonzalo, 2026-11-08): el analista decide qué grupos del cruce entran; misma forma que en p_histograma.
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Grupos de esa variable que no entran en el gráfico, por ejemplo uno con pocos casos. Salen de las barras y de la base, y el pie de la lámina lo dice."),
      list(name = "mostrar_significancia", label = "Marcar diferencias significativas", tipo_input = "bool", grupo = "datos",
           default = FALSE,
           descripcion = "Agrega a cada barra la letra de los grupos a los que supera de forma significativa, con la misma prueba que usan las tablas de cruces. Necesita un cruce con dos o más grupos."),
      list(name = "significancia_alpha", label = "Nivel de significancia", tipo_input = "number", grupo = "datos",
           default = 0.05, min = 0.001, max = 0.2, step = 0.005,
           descripcion = "Umbral del contraste. 0.05 es el estándar; bajarlo exige diferencias más grandes para marcar."),
      list(name = "orden_barras", label = "Orden de barras", tipo_input = "choice", grupo = "datos",
           default = "instrumento",
           choices = list(
             list(value = "instrumento", label = "Orden del instrumento"),
             list(value = "mayor_menor", label = "Mayor a menor"),
             list(value = "menor_mayor", label = "Menor a mayor"),
             list(value = "manual", label = "Manual (lo ordenas tú)")
           ),
           descripcion = "Define si las categorías respetan el orden del formulario, se ordenan por frecuencia o a mano."),
      # `via_overrides`: el constructor `p_barras_agrupadas()` sólo acepta ocho
      # args y no tiene `...`, así que un valor guardado al nivel del slot se
      # cae al construir el elemento y NUNCA llega al graficador. Medido con
      # `trace()`: cero llamadas lo recibían mientras el `.pulso` lo tenía
      # guardado y la UI lo mostraba reordenado — una reparación fantasma.
      # `overrides` es la puerta declarada para lo que no es formal.
      list(name = "orden_categorias_manual", label = "Orden manual de categorías", tipo_input = "orden_categorias", grupo = "datos",
           via_overrides = TRUE,
           depende = list(arg = "orden_barras", valores = list("manual")),
           descripcion = "Las etiquetas en el orden exacto que quieres, de arriba hacia abajo. Las que no listes se agregan al final, en su orden original."),
      list(name = "mostrar_ceros", label = "Mostrar opciones 0%", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Conserva opciones definidas en el instrumento aunque no tengan casos. Apágalo para graficar solo categorías con N."),
      # Gonzalo (2026-10-23): el gris de «Prefiero no responder» es adicional, no la regla.
      list(name = "residuales_gris", label = "Residuales en gris", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Pinta de gris “Prefiero no responder”, “No sabe”, “Otros”…; apagado por defecto. Siguen al final de la lista, con o sin gris."),
      # ADR 0130 (Gonzalo, 2026-11-04: «no entiendo por qué usamos paleta de colores y es barras agrupadas»).
      # `p_barras_agrupadas()` no lo tiene como formal: viaja por overrides (test-graficos-controles-llegan.R).
      list(name = "colorear_por_opcion", label = "Un color por opción", tipo_input = "bool", grupo = "estilo",
           default = FALSE, via_overrides = TRUE,
           descripcion = "Con una sola serie, pinta cada barra con el color que la paleta del estudio da a su opción. Apagado, todas van en un color."),
      list(name = "invertir_barras", label = "Invertir el orden de las barras", tipo_input = "bool", grupo = "filtro",
           default = TRUE, descripcion = "Dibuja las barras en el orden contrario."),   # O7c: formal del constructor desde 383c1fe2b
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "No se dibujan. En una pregunta de una sola respuesta, los porcentajes se recalculan sobre las opciones visibles. En una de varias respuestas no cambian: siguen sobre quienes respondieron la pregunta."),
      # Formal de ningún constructor: viaja por overrides (graficos_opciones_otra_lamina.R).
      list(name = "opciones_otra_lamina", label = "Respuestas en otra lámina", tipo_input = "codigos_list", grupo = "filtro",
           via_overrides = TRUE,
           descripcion = "No se dibujan aquí y siguen en el total de la pregunta. Sirve para repartir una pregunta larga en varias láminas."),
      # C40: `max_categorias`, `agrupar_resto_en_otros` y `etiqueta_otros` son formales de `p_barras_agrupadas()` (antes
      # se caían en `.clean_rebuild_args` y la tarjeta prometía un recorte que la lámina no hacía). Defaults = los de la
      # casa (`.PRESETS_DEFAULT_PULSO$barras_agrupadas`).
      list(name = "max_categorias", label = "Máximo de categorías", tipo_input = "number", grupo = "filtro",
           default = 20,
           descripcion = "Las categorías que pasan del máximo se suman en Otros, solo en el gráfico. Se aplica con \"Agrupar excedente en Otros\" activado."),
      list(name = "agrupar_resto_en_otros", label = "Agrupar excedente en Otros", tipo_input = "bool", grupo = "filtro",
           default = TRUE,
           descripcion = "Suma en Otros las categorías que pasan del máximo. Desactivado, el gráfico muestra todas las opciones."),
      list(name = "otros_al_final", label = "Otros al final", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Ubica Otro/Otros al final aunque su frecuencia sea alta."),
      list(name = "etiqueta_otros", label = "Etiqueta Otros", tipo_input = "string", grupo = "textos",
           default = "Otros",
           descripcion = "Nombre que recibirá la categoría agregada del excedente."),
      list(name = "normalizar_etiquetas", label = "Normalización de etiquetas", tipo_input = "choice", grupo = "textos",
           descripcion = "Uniforma la caja de las categorías del instrumento. «Mayúscula inicial» arregla listas transcritas en MAYÚSCULAS sin tocar el dato.",
           default = "ninguna",
           choices = list(
             list(value = "ninguna", label = "Sin cambios"),
             list(value = "mayuscula_inicial", label = "Mayúscula inicial")
           ),
           descripcion = "Ajusta solo el texto visible de las etiquetas. Mayúscula inicial convierte, por ejemplo, 'SUPERVISOR DE OBRA' en 'Supervisor de obra'."),
      list(name = "umbral_posicion", label = "Ubicación de etiquetas pequeñas", tipo_input = "number", grupo = "filtro",
           default = 0.07,
           descripcion = "Por debajo de este valor relativo, la etiqueta se muestra fuera de la barra para que no se pierda."),
      list(name = "ancho_max_eje_y", label = "Ancho de texto de etiquetas", tipo_input = "number", grupo = "filtro",
           default = 30,
           descripcion = "Cuántos caracteres puede ocupar cada línea de etiquetas antes de envolver el texto."),
      list(name = "lineheight_eje_y", label = "Interlineado de etiquetas", tipo_input = "number", grupo = "estilo",
           default = 1.05,
           min = 0.75,
           max = 1.60,
           step = 0.05,
           descripcion = "Separación vertical entre líneas cuando una etiqueta de categoría se envuelve en varias filas."),
      list(name = "forzar_ancho_max_eje_y", label = "Respetar ancho de etiquetas", tipo_input = "bool", grupo = "filtro",
           default = FALSE,
           descripcion = "Evita que el motor compacte automáticamente el wrap cuando hay muchas categorías. Útil para etiquetas descriptivas largas."),
      # Recetario p74–p75 («Opcional brindar ambas opciones»): la escala de 0 a 100 % es el defecto; las marcas, opcionales.
      list(name = "marcas_eje", label = "Marcas del eje", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Escribe 0, 25, 50, 75 y 100 % bajo las barras, con líneas guía. Sin ellas, cada barra lleva sólo su cifra."),
      # Revisión del PPT v7.11 de CCSS (lámina 9): «un gris suave que muestre el 100%». Lo dibuja la lámina nativa
      # (lamina_barras_pista.R). `p_*()` no lo tiene como formal: viaja por overrides hasta el graficador.
      list(name = "pista_barras", label = "Pista hasta el 100%", tipo_input = "choice", grupo = "estilo", default = "auto",
           via_overrides = TRUE,
           choices = list(
             list(value = "auto", label = "Automática", hint = "En toda barra de una serie, como el resto del mazo."),
             list(value = "siempre", label = "Siempre", hint = "La escala pasa a ir de 0 a 100%."),
             list(value = "nunca", label = "Nunca", hint = "La barra sola, sin pista.")),
           descripcion = "Pinta bajo cada barra una pista gris suave que llega al 100%, para leer cada parte frente al total."),
      # B8 (Gonzalo, 2026-11-09): fondo gris hasta el 100% o eje sobrio abajo. Manda sobre `pista_barras`; vacío, lo de
      # siempre (lamina_referencia_barra.R).
      .args_rotulo_niveles()[[1]], .args_resaltar_diferencias()[[1]],
      list(name = "series_en", label = "Grupos", tipo_input = "choice", grupo = "estilo", default = "auto", via_overrides = TRUE,
           choices = list(list(value = "auto", label = "Automático", hint = "Juntos en cada respuesta mientras las barras no queden muy delgadas."),
                          list(value = "grupos", label = "Juntos en cada respuesta", hint = "Las barras de todos los grupos, una bajo otra. Si no entran en la lámina, salen en columnas."),
                          list(value = "columnas", label = "Una columna por grupo", hint = "Las respuestas se escriben una sola vez.")),
           descripcion = "Con una variable de grupo: las barras de cada respuesta juntas, o cada grupo en su columna."),
      list(name = "referencia_barra", label = "Barra de fondo", tipo_input = "choice", grupo = "estilo",
           via_overrides = TRUE, choices = .args_referencia_barra(),
           descripcion = "Una barra gris hasta el 100 % detrás de cada barra, o la barra sola con un eje abajo. Sin elegir, sigue la barra de fondo del informe (Formato)."),
      # U-c (checklist de mandos del mazo, 2026-11-05): sin `default`. La lámina nativa sin el valor ajusta la columna a
      # la tinta de los rótulos (lamina_barras_ancho.R) y el 0.36 que se anunciaba aquí no lo usaba nadie: vacío = automático.
      list(name = "canvas_w_etiquetas", label = "Espacio para etiquetas", tipo_input = "number", grupo = "canvas",
           descripcion = "Ancho relativo reservado para textos largos a la izquierda del gráfico. Vacío, automático: la columna se ajusta a los rótulos.")
    ), .args_graf_comunes())
  ),

  p_dicotomica = list(
    titulo_humano = "Dicotómica",
    descripcion   = "Una pregunta de dos opciones (Sí/No) en una barra partida a todo el ancho, con las dos cifras grandes en los polos y los casos de cada una.",
    icono_ui      = "ChartBarStacked",
    categoria     = "distribution",
    blueprint     = "bars-categorical",
    args = list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de dos opciones. Con más opciones sale como barras categóricas."),
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Por ejemplo «Sin información», para que queden las dos opciones de la dicotomía. Los porcentajes se recalculan sobre las visibles."),
      list(name = "orientacion", label = "Orientación", tipo_input = "choice", grupo = "estilo", default = "horizontal",
           choices = list(list(value = "horizontal", label = "Horizontal"), list(value = "vertical", label = "Vertical")),
           descripcion = "Horizontal: la barra partida a todo el ancho. Vertical: la misma barra de pie, con cada cifra junto a su polo.")
    )
  ),

  p_barras_categoricas = list(
    titulo_humano = "Barras categóricas",
    descripcion   = "Barras verticales para pocas categorías (máximo 10), con un color propio por categoría. Útil para puntajes o distribuciones simples que necesitan una lectura más cuidada.",
    icono_ui      = "ChartColumn",
    categoria     = "distribution",
    blueprint     = "bars-categorical",
    args = c(list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta categórica que quieres resumir como barras de color por categoría."),
      list(name = "mostrar_ceros", label = "Mostrar opciones 0%", tipo_input = "bool", grupo = "datos",
           default = FALSE,
           descripcion = "Conserva opciones del instrumento aunque no tengan casos."),
      # Gonzalo (2026-10-23): el gris de «Prefiero no responder» es adicional, no la regla.
      list(name = "residuales_gris", label = "Residuales en gris", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Pinta de gris “Prefiero no responder”, “No sabe”, “Otros”…; apagado por defecto. Siguen al final de la lista, con o sin gris."),
      # Revisión del PPT v7.11 de CCSS (lámina 9): «un gris suave que muestre el 100%». Lo dibuja la lámina nativa
      # (lamina_barras_pista.R). `p_*()` no lo tiene como formal: viaja por overrides hasta el graficador.
      list(name = "pista_barras", label = "Pista hasta el 100%", tipo_input = "choice", grupo = "estilo", default = "auto",
           via_overrides = TRUE,
           choices = list(
             list(value = "auto", label = "Automática", hint = "En toda barra de una serie, como el resto del mazo."),
             list(value = "siempre", label = "Siempre", hint = "La escala pasa a ir de 0 a 100%."),
             list(value = "nunca", label = "Nunca", hint = "La barra sola, sin pista.")),
           descripcion = "Pinta bajo cada barra una pista gris suave que llega al 100%, para leer cada parte frente al total."),
      # B8 (Gonzalo, 2026-11-09): fondo gris hasta el 100% o eje sobrio abajo. Manda sobre `pista_barras`; vacío, lo de
      # siempre (lamina_referencia_barra.R).
      .args_rotulo_niveles()[[1]], .args_resaltar_diferencias()[[1]],
      list(name = "referencia_barra", label = "Barra de fondo", tipo_input = "choice", grupo = "estilo",
           via_overrides = TRUE, choices = .args_referencia_barra(),
           descripcion = "Una barra gris hasta el 100 % detrás de cada barra, o la barra sola con un eje abajo. Sin elegir, sigue la barra de fondo del informe (Formato)."),
      list(name = "direccion_barras", label = "Dirección", tipo_input = "choice", grupo = "estilo", default = "auto", via_overrides = TRUE,
           choices = list(
             list(value = "auto", label = "Automática", hint = "Columnas si el gráfico va solo en la lámina y sus rótulos caben. Con otros gráficos al lado, barras horizontales."),
             list(value = "columnas", label = "Columnas", hint = "Para respuestas con orden, como edad o ciclo. Si los rótulos no caben, salen barras horizontales."),
             list(value = "barras", label = "Barras horizontales", hint = "Para rótulos largos.")),
           descripcion = "Rige en las láminas. En el Word, las barras van horizontales."),
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "No se dibujan. En una pregunta de una sola respuesta, los porcentajes se recalculan sobre las opciones visibles. En una de varias respuestas no cambian: siguen sobre quienes respondieron la pregunta."),
      # Formal de ningún constructor: viaja por overrides (graficos_opciones_otra_lamina.R).
      list(name = "opciones_otra_lamina", label = "Respuestas en otra lámina", tipo_input = "codigos_list", grupo = "filtro",
           via_overrides = TRUE,
           descripcion = "No se dibujan aquí y siguen en el total de la pregunta. Sirve para repartir una pregunta larga en varias láminas."),
      list(name = "max_categorias", label = "Máximo de categorías", tipo_input = "number", grupo = "filtro",
           default = 10, min = 1, max = 10, step = 1,
           descripcion = "Este motor está pensado para gráficos pequeños y legibles. Para más categorías conviene usar barras agrupadas."),
      list(name = "orden_barras", label = "Orden de barras", tipo_input = "choice", grupo = "datos",
           default = "instrumento",
           choices = list(
             list(value = "instrumento", label = "Orden del instrumento"),
             list(value = "mayor_menor", label = "Mayor a menor"),
             list(value = "menor_mayor", label = "Menor a mayor")
           )),
      list(name = "mostrar_promedio", label = "Mostrar promedio en pie", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Agrega una línea de promedio en el pie cuando el gráfico tiene puntajes o códigos numéricos."),
      list(name = "promedio_label", label = "Etiqueta del promedio", tipo_input = "string", grupo = "valores",
           default = "Promedio"),
      list(name = "formato_valor", label = "Formato de etiquetas", tipo_input = "choice", grupo = "valores",
           descripcion = "Qué se escribe sobre cada barra: el porcentaje, el número de casos, o los dos.",
           default = "porcentaje",
           choices = list(
             list(value = "valor", label = "Valor"),
             list(value = "n", label = "Frecuencia"),
             list(value = "porcentaje", label = "Porcentaje"),
             list(value = "porcentaje_n", label = "Porcentaje + frecuencia"),
             list(value = "valor_n", label = "Valor + frecuencia")
           )),
      list(name = "colores_categorias", label = "Colores por categoría", tipo_input = "series_colors", grupo = "estilo",
           descripcion = "Asigna un color específico a cada categoría. Si lo dejas vacío, se usa la paleta Pulso."),
      list(name = "normalizar_etiquetas", label = "Normalización de etiquetas", tipo_input = "choice", grupo = "textos",
           descripcion = "Uniforma la caja de las categorías del instrumento. «Mayúscula inicial» arregla listas transcritas en MAYÚSCULAS sin tocar el dato.",
           default = "ninguna",
           choices = list(
             list(value = "ninguna", label = "Sin cambios"),
             list(value = "mayuscula_inicial", label = "Mayúscula inicial")
           )),
      list(name = "ancho_max_eje_x", label = "Caracteres por línea en las etiquetas", tipo_input = "number", grupo = "espacio",
           descripcion = "Caracteres por línea antes de partir la etiqueta de una categoría. Menos caracteres = más líneas y barras más separadas.",
           default = 18, min = 6, max = 40, step = 1),
      list(name = "grosor_barras", label = "Grosor de barras", tipo_input = "number", grupo = "espacio",
           default = 0.76, min = 0.25, max = 0.95, step = 0.01),
      list(name = "limite_y", label = "Límite del eje Y", tipo_input = "number", grupo = "espacio",
           descripcion = "Déjalo vacío para que el motor lo calcule automáticamente."),
      list(name = "mostrar_eje_y", label = "Mostrar eje Y", tipo_input = "bool", grupo = "estilo",
           descripcion = "Dibuja la escala numérica del eje. Con las cifras sobre las barras suele sobrar.",
           default = FALSE),
      list(name = "mostrar_linea_eje_x", label = "Mostrar línea del eje X", tipo_input = "bool", grupo = "estilo",
           descripcion = "Línea horizontal en la base de las barras.",
           default = FALSE),
      list(name = "mostrar_linea_eje_y", label = "Mostrar línea del eje Y", tipo_input = "bool", grupo = "estilo",
           descripcion = "Línea vertical a la izquierda de las barras.",
           default = FALSE),
      list(name = "mostrar_grid_y", label = "Mostrar grilla horizontal", tipo_input = "bool", grupo = "estilo",
           descripcion = "Líneas horizontales de referencia detrás de las barras.",
           default = FALSE),
      list(name = "size_texto_barras", label = "Tamaño de etiquetas", tipo_input = "number", grupo = "valores",
           default = 5.6),
      list(name = "color_texto_barras", label = "Color de etiquetas", tipo_input = "color", grupo = "valores",
           descripcion = "Color de la cifra que va sobre cada barra.",
           default = "#081F5C")
    ), .args_graf_comunes())
  ),

  p_barras_apiladas = list(
    titulo_humano = "Barras apiladas",
    descripcion   = "Barras donde cada segmento es una categoría de respuesta. Suma 100% por fila. Ideal para escalas Likert (satisfacción, acuerdo, etc.).",
    icono_ui      = "BarChartBig",
    categoria     = "distribution",
    blueprint     = "bars-stacked",
    args = c(list(
      list(name = "var",    label = "Variable",    tipo_input = "variable",     grupo = "datos",
           descripcion = "Variable categórica, típicamente de escala (Likert)."),
      list(name = "cruces", label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Si la eliges, cada barra es un grupo de la variable de cruce."),
      # I2 (Gonzalo, 2026-11-08): el analista decide qué grupos del cruce entran; misma forma que en p_histograma.
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Grupos de esa variable que no entran en el gráfico, por ejemplo uno con pocos casos. Salen de las barras y de la base, y el pie de la lámina lo dice."),
      list(name = "mostrar_significancia", label = "Marcar diferencias significativas", tipo_input = "bool", grupo = "datos",
           default = FALSE,
           descripcion = "Agrega a cada segmento la letra de los grupos a los que supera de forma significativa, con la misma prueba que usan las tablas de cruces. Necesita un cruce con dos o más grupos."),
      list(name = "significancia_alpha", label = "Nivel de significancia", tipo_input = "number", grupo = "datos",
           default = 0.05, min = 0.001, max = 0.2, step = 0.005,
           descripcion = "Umbral del contraste. 0.05 es el estándar; bajarlo exige diferencias más grandes para marcar."),
      list(name = "invertir_barras", label = "Invertir el orden de las barras", tipo_input = "bool", grupo = "filtro",
           default = FALSE, descripcion = "Dibuja las barras en el orden contrario."),   # O7c: formal del constructor desde 383c1fe2b
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Etiquetas/códigos que no deben aparecer en el gráfico. Los porcentajes se recalculan sobre las opciones visibles."),
      # C40: formal de `p_barras_apiladas()`; mismo default que el preset `barras_apiladas`.
      list(name = "mostrar_categorias_en_cero", label = "Mostrar categorías en 0 %", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Enseña las opciones de la escala que nadie eligió, con un ancho mínimo y la cifra 0 %."),
      # M10 de la maqueta (Gonzalo, 2026-10-13): «poder mostrar o quitar el número de respuestas por actor».
      list(name = "mostrar_respuestas", label = "Respuestas por público", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Opcional, apagado por defecto: escribe \"116 respuestas\" bajo el nombre de cada público. El pie \"Base\" y el \"x de y\" de las bases chicas no dependen de esto."),
      .arg_color_top_two_box()
    ), .args_graf_comunes())
  ),

  p_barras_multiapiladas = list(
    titulo_humano = "Multiapiladas",
    descripcion   = "Varias barras apiladas en un solo gráfico. Perfecto para comparar preguntas con la misma escala de respuesta.",
    icono_ui      = "Rows3",
    categoria     = "distribution",
    blueprint     = "bars-multi-stacked",
    args = c(list(
      # Mismas palabras que el editor por bloques (`multiapiladas/EditorBloque.tsx`),
      # que escribe `modo` por su cuenta: la persona elige qué es cada barra
      # (una pregunta, un grupo o un público) y cuántos bloques lleva.
      list(name = "modo", label = "Qué es cada barra", tipo_input = "choice", grupo = "datos",
           descripcion = "Decide qué ocupa cada fila del gráfico. Los campos de abajo cambian según lo elegido.",
           choices = list(
             list(value = "var",        label = "Una pregunta", hint = "Varias preguntas con la misma escala, una fila por pregunta."),
             list(value = "cruce",      label = "Un grupo", hint = "Una pregunta dividida por región, sexo, sede u otro grupo."),
             list(value = "var_cruce",  label = "Un grupo, en varias preguntas", hint = "Varias preguntas, cada una abierta por el mismo grupo."),
             list(value = "multilista", label = "Varios bloques", hint = "Varios bloques verticales, incluso con escalas distintas.")
           )),
      list(name = "vars",          label = "Preguntas",     tipo_input = "variables_list", grupo = "datos",
           depende = list(arg = "modo", valores = list("var", "var_cruce", "multilista")),
           descripcion = "Preguntas a incluir. Todas deben tener la misma escala de respuestas."),
      list(name = "var",           label = "Pregunta",tipo_input = "variable_opt",   grupo = "datos",
           depende = list(arg = "modo", valores = list("cruce")),
           descripcion = "Una sola pregunta partida por los grupos del cruce."),
      list(name = "cruces",        label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           depende = list(arg = "modo", valores = list("cruce", "var_cruce")),
           descripcion = "Cada grupo de esta variable abre su propia barra."),
      # I2 (Gonzalo, 2026-11-08): el analista decide qué grupos del cruce entran; misma forma que en p_histograma.
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           depende = list(arg = "modo", valores = list("cruce", "var_cruce")),
           descripcion = "Grupos de esa variable que no entran en el gráfico, por ejemplo uno con pocos casos. Salen de las barras y de la base, y el pie de la lámina lo dice."),
      # U11 (checklist de mandos del mazo, 2026-11-05): el render por cruce ya marcaba las diferencias
      # (`.graficos_sig_aplicar_transpuesto`, reporte_plan_ppt.R) pero el mando no se ofrecía ni era formal.
      list(name = "mostrar_significancia", label = "Marcar diferencias significativas", tipo_input = "bool", grupo = "datos",
           default = FALSE, depende = list(arg = "modo", valores = list("cruce")),
           descripcion = "Agrega a cada segmento la letra de los grupos a los que supera de forma significativa, con la misma prueba que usan las tablas de cruces. Necesita un cruce con dos o más grupos."),
      list(name = "significancia_alpha", label = "Nivel de significancia", tipo_input = "number", grupo = "datos",
           default = 0.05, min = 0.001, max = 0.2, step = 0.005, depende = list(arg = "modo", valores = list("cruce")),
           descripcion = "Umbral del contraste. 0.05 es el estándar; bajarlo exige diferencias más grandes para marcar."),
      list(name = "titulos_grupo", label = "Títulos por bloque", tipo_input = "textarea",  grupo = "textos",
           depende = list(arg = "modo", valores = list("var_cruce")),
           descripcion = "Formato: 'clave=Título'. Una línea por bloque."),
      # Era «Numerar OE», un interruptor que anteponía literalmente `OE 1:`. El
      # producto no sabe que un estudio de acreditación llama así a sus
      # objetivos; ahora el analista pone la palabra que use el suyo, y el
      # texto es el interruptor.
      list(name = "prefijo_grupos", label = "Numerar los grupos", tipo_input = "string", grupo = "textos",
           placeholder = "OE, Dimensión, Eje…",
           descripcion = "Antepone «OE 1:», «OE 2:»… a los grupos visibles, con la palabra que escribas. Vacío = sin numerar, salvo que las etiquetas ya vengan numeradas."),
      .arg_barra_extra("filtro"),
      .arg_heredado_barra_extra(
        list(name = "top2box",       label = "Mostrar Top 2",  tipo_input = "bool",          grupo = "filtro",
             descripcion = "Combina las dos mejores categorías (ej. 'Muy de acuerdo' + 'De acuerdo') en una barra extra.")),
      list(name = "top2box_labels",label = "Etiquetas Top 2",tipo_input = "codigos_list",  grupo = "filtro",
           descripcion = "Las dos categorías de la escala que suman el Top Two Box. Sin ellas, el gráfico omite la columna y lo avisa: no se deducen del orden."),
      .arg_color_top_two_box(),
      list(name = "wrap_y",        label = "Ancho etiquetas Y", tipo_input = "number",    grupo = "avanzado",
           descripcion = "Máximo de caracteres por línea en las etiquetas del eje Y. Recomendado: 30-80."),
      # C40: formal de `p_barras_multiapiladas()`; con varios bloques cada bloque lo hereda. Default = preset `multi_apiladas`.
      list(name = "invertir_barras", label = "Invertir el orden de las barras", tipo_input = "bool", grupo = "filtro",
           default = FALSE, descripcion = "Dibuja las barras en el orden contrario."),   # O7c: formal del constructor desde 383c1fe2b
      list(name = "mostrar_categorias_en_cero", label = "Mostrar categorías en 0 %", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Enseña las opciones de la escala que nadie eligió, con un ancho mínimo y la cifra 0 %."),
      # M10 de la maqueta (Gonzalo, 2026-10-13): «poder mostrar o quitar el número de respuestas por actor».
      list(name = "mostrar_respuestas", label = "Respuestas por público", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Opcional, apagado por defecto: escribe \"116 respuestas\" bajo el nombre de cada público. El pie \"Base\" y el \"x de y\" de las bases chicas no dependen de esto."),
      # N2 (Renzo, 2026-10-22): la línea gris que separa un tema del siguiente.
      list(name = "filete_temas", label = "Línea entre temas", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Dibuja una línea gris entre un tema y el siguiente. Apagada (lo habitual), los temas se separan sólo por el aire."),
      # N1 (2026-10-22) y ADR 0164: el proyecto puede pedir barras más gruesas, nunca más delgadas que el mínimo de la casa.
      list(name = "grosor_piso_cm", label = "Grosor mínimo de barra (cm)", tipo_input = "number", grupo = "valores",
           min = 0, max = 3, step = 0.01,
           descripcion = "Pide barras de escala más gruesas que las de la casa (1.30 cm con hasta cuatro barras y 1.12 cm con más). Si no caben, primero se acorta el aire entre ellas y después la lámina se parte. Un valor menor que 1.12 no tiene efecto. Vacío hereda el del informe."),
      # G8 (Gonzalo, 2026-12-09): la escala que llena la lámina conserva su grosor; la leyenda baja si roza la última barra.
      list(name = "leyenda_bajar_in", label = "Bajar la leyenda (pulgadas)", tipo_input = "number", grupo = "valores",
           min = 0, max = 0.4, step = 0.05,
           descripcion = "Baja la leyenda de la lámina cuando la última barra la roza, sin pasar la línea de la base."),
      # v7.25, ítem 4 (Gonzalo: «la etiqueta arriba de la barra ¿es configurable?»): dónde va el enunciado de cada barra.
      list(name = "premisa_posicion", label = "Enunciado de cada barra", tipo_input = "choice", grupo = "valores", default = "auto",
           choices = list(
             list(value = "auto", label = "Automático", hint = "Encima de su barra cuando la lámina lleva tarjetas de diferencias; si no, a la izquierda."),
             list(value = "arriba", label = "Encima de la barra", hint = "La barra usa todo el ancho y el enunciado va sobre ella."),
             list(value = "izquierda", label = "A la izquierda", hint = "El enunciado en su columna, a la izquierda de la barra.")),
           descripcion = "Dónde va el enunciado de cada barra en la lámina."),
      # G15 (Gonzalo, 2026-10-13): el reparto de ancho por lámina, en tres pasos y no en proporciones. Sólo lo usa la
      # lámina que compara públicos; «Automático» es el reparto del estilo del informe.
      list(name = "ancho_tema", label = "Ancho de los temas", tipo_input = "choice", grupo = "valores", default = "auto",
           choices = list(
             list(value = "auto", label = "Automático"),
             list(value = "ancho", label = "Más ancho"),
             list(value = "angosto", label = "Más angosto")),
           descripcion = "La columna donde va el enunciado de cada tema. Más ancho: menos líneas por tema y barras más cortas."),
      # W6/D6 (Gonzalo): cuántas figuras sale de esta lámina en el Word; vacío hereda Word › Gráficos
      # (`w_presets$chart_options$multiapiladas_word`). Sólo lo lee el Word (reporte_word_multi_modos.R).
      list(name = "word_multiapiladas", label = "En el Word", tipo_input = "choice", grupo = "word", default = "",
           choices = list(
             list(value = "", label = "Como el informe", hint = "Lo que diga Word › Gráficos; si no dice nada, por pregunta: una figura por pregunta, con una fila por actor; un mismo actor con varias preguntas va en una sola figura, con las preguntas en el eje."),
             list(value = "un_grafico", label = "Un gráfico", hint = "La lámina entera en una sola figura, con sus temas dentro."),
             list(value = "por_tema", label = "Por tema", hint = "Una figura por tema."),
             list(value = "por_barra", label = "Por barra", hint = "Una figura por barra, con el título del tema y el de la barra.")),
           descripcion = "Cuántas figuras sale de esta lámina en el Word. La lámina del PPT no cambia."),
      # D-b (usuario, 2026-10-22): título de la figura única del Word (Un gráfico). Vacío = sin título.
      list(name = "word_titulo_figura", label = "Título de la figura en el Word", tipo_input = "string", grupo = "word", default = "",
           descripcion = "Título de la figura cuando la lámina sale en una sola (Un gráfico). Vacío, la figura sale sin título.")
    ), .args_graf_comunes())
  ),

  p_nube_palabras = list(
    titulo_humano = "Nube de palabras",
    descripcion   = "Nube visual de términos frecuentes en respuestas abiertas. Útil para campos Otro/Otros y comentarios breves.",
    icono_ui      = "Cloud",
    categoria     = "text",
    blueprint     = "word-cloud",
    args = c(list(
      list(name = "var", label = "Variable de texto", tipo_input = "variable", grupo = "datos",
           descripcion = "Campo abierto que se usará para tokenizar las respuestas."),
      list(name = "parent_var", label = "Variable madre", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Pregunta cerrada que habilita el campo abierto, cuando existe."),
      list(name = "max_palabras", label = "Máximo de palabras", tipo_input = "number", grupo = "filtro",
           default = 40),
      list(name = "min_chars", label = "Mínimo de caracteres", tipo_input = "number", grupo = "filtro",
           default = 3),
      # G11 (2026-10-13): la lámina 101 del diseño pone junto a la nube las diez palabras más dichas con su conteo.
      list(name = "mostrar_ranking", label = "Ranking de palabras", tipo_input = "bool", grupo = "valores", default = TRUE,
           descripcion = "Junto a la nube, las diez palabras más mencionadas con su número de menciones."),
      # TXT-1 (plan-texto-abierto-ccss-2026-10-24): la nube limpia del comentario final. Todo apagado por defecto para
      # no cambiar las nubes ya hechas. `p_nube_palabras()` no los tiene como formales: viajan por overrides.
      list(name = "filtrar_no_respuestas", label = "Quitar no respuestas", tipo_input = "bool", grupo = "filtro", default = FALSE,
           via_overrides = TRUE,
           descripcion = "Deja fuera «-», «no», «ninguno», «nada» y parecidos. El ranking dice cuántos comentarios tienen contenido de cuántos escribieron algo."),
      list(name = "lematizar", label = "Agrupar flexiones", tipo_input = "bool", grupo = "filtro", default = FALSE,
           via_overrides = TRUE,
           descripcion = "Une plural y formas verbales de una palabra (no sinónimos), quita palabras de opinión como «considero» y une las frases que usan tres personas o más."),
      list(name = "contar", label = "Contar", tipo_input = "choice", grupo = "valores", default = "menciones",
           via_overrides = TRUE,
           choices = list(
             list(value = "menciones", label = "Menciones", hint = "Cada vez que aparece la palabra."),
             list(value = "personas", label = "Personas", hint = "Cada persona cuenta una vez por palabra, sin ponderar.")),
           descripcion = "Qué mide el tamaño de cada palabra y la cifra del ranking."),
      list(name = "min_personas", label = "Mínimo de personas", tipo_input = "number", grupo = "filtro", default = 3,
           via_overrides = TRUE,
           descripcion = "Contando personas, sólo entran las palabras que usan al menos estas personas."),
      # TXT-6/7: por defecto rige el diccionario de la pregunta (Codificación › abiertas). Sin default a propósito: una
      # lista que la lámina trae con algo dentro reemplaza la del proyecto; vacía, no la apaga.
      list(name = "excluir_terminos", label = "Términos que no informan", tipo_input = "codigos_list", grupo = "filtro",
           via_overrides = TRUE,
           descripcion = "Salen de la nube y del ranking. Uno de varias palabras se lleva sus palabras. Vacío, rige el diccionario de la pregunta."),
      list(name = "frases_fijas", label = "Frases fijas", tipo_input = "codigos_list", grupo = "filtro",
           via_overrides = TRUE,
           descripcion = "Se unen aunque no las usen tres personas. Vacío, rige el diccionario de la pregunta.")
    ), .args_graf_comunes())
  ),

  # TXT-4 (plan-texto-abierto-ccss-2026-10-24): citas representativas del comentario abierto, con aprobación del
  # analista (O3b: la tarjeta lee GET /api/graficos/citas-candidatas y aprueba ids u objetos {id, texto, sic}).
  # Selección y edición: texto_citas.R; lámina: lamina_citas.R.
  p_citas = list(
    titulo_humano = "Citas representativas",
    descripcion   = "De tres a cinco comentarios textuales, sin atribución, elegidos por las palabras que más se repiten. Se dibujan los que apruebes.",
    icono_ui      = "Quote",
    categoria     = "text",
    blueprint     = "quotes",
    args = c(list(
      list(name = "var", label = "Variable de texto", tipo_input = "variable", grupo = "datos",
           descripcion = "Comentario abierto del que salen las citas."),
      list(name = "citas_aprobadas", label = "Citas aprobadas", tipo_input = "codigos_list", grupo = "datos", default = list(),
           descripcion = "Las citas que apruebas, en el orden en que van: su id o {id, texto, sic}. El texto sólo puede recortar o corregir una errata; sic marca la errata sin corregirla. Sin ninguna, la lámina sale como borrador y lo dice."),
      list(name = "max_citas", label = "Máximo de citas", tipo_input = "number", grupo = "valores", default = 5,
           descripcion = "De tres a cinco por lámina."),
      list(name = "var_persona", label = "Identificador de persona", tipo_input = "variable_opt", grupo = "avanzado",
           descripcion = "Sólo si una persona tiene varias filas: así entra una cita por persona.")
    ), .args_graf_comunes())
  ),

  p_mapa_cobertura_territorial = list(
    titulo_humano = "Mapa de cobertura territorial",
    descripcion   = "Mapa distrital con zonas de aplicación. Disponible cuando el proyecto tiene Hojas de Ruta y Monitoreo territorial.",
    icono_ui      = "Map",
    categoria     = "territory",
    blueprint     = "territory-map",
    requisito     = "territorial_coverage",
    feature_kind  = "territorial_coverage",
    args = list(
      list(name = "scope", label = "Alcance", tipo_input = "choice", grupo = "datos",
           default = "district",
           choices = list(
             list(value = "district", label = "Distrito"),
             list(value = "overview_koica", label = "Vista general KOICA")
           )),
      list(name = "ubigeo", label = "UBIGEO", tipo_input = "string", grupo = "datos",
           descripcion = "Código distrital cuando el alcance es distrito."),
      list(name = "unit", label = "Unidad", tipo_input = "choice", grupo = "datos",
           default = "zonas",
           choices = list(list(value = "zonas", label = "Zonas"), list(value = "manzanas", label = "Manzanas"))),
      list(name = "coverage_mode", label = "Cobertura", tipo_input = "choice", grupo = "datos",
           default = "efectivas",
           choices = list(list(value = "efectivas", label = "Efectivas"), list(value = "rutas", label = "Rutas"))),
      list(name = "mostrar_manzanas", label = "Contornear manzanas", tipo_input = "bool", grupo = "estilo",
           default = FALSE)
    )
  ),

  p_pie = list(
    titulo_humano = "Pie",
    descripcion   = "Pie con porcentajes, para preguntas con pocas categorías.",
    icono_ui      = "PieChart",
    categoria     = "distribution",
    blueprint     = "pie",
    args = c(list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos"),
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Respuestas que no entran: salen del dibujo y de la base, y el 100 % es el de las que quedan."),
      list(name = "casos_leyenda", label = "Casos en la leyenda", tipo_input = "bool", grupo = "valores", default = FALSE,
           descripcion = "Escribe bajo cada respuesta de la leyenda sus casos, por ejemplo \"150 de 178 egresados\". Solo en láminas de un gráfico con leyenda: la dona de dos respuestas ya los dice en su frase."),
      list(name = "top_k", label = "Máximo de categorías", tipo_input = "number", grupo = "filtro",
           descripcion = "Muestra las categorías más frecuentes hasta este número y junta el resto en \"Otros\". Conviene con más de 6 categorías. Vacío: todas."),
      list(name = "etiqueta_otros", label = "Etiqueta de Otros", tipo_input = "string", grupo = "filtro",
           default = "Otros")
    ), .args_graf_comunes())
  ),

  p_donut = list(
    titulo_humano = "Gráfico de dona",
    descripcion   = "Pie con un hueco al centro, más compacto; sirve en láminas con varios gráficos.",
    icono_ui      = "CircleDot",
    categoria     = "distribution",
    blueprint     = "donut",
    args = c(list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos"),
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Respuestas que no entran: salen del dibujo y de la base, y el 100 % es el de las que quedan."),
      # Recetario p70: la respuesta del centro y su frase. La pestaña Gráfico los edita con su tarjeta (DonaCentro).
      list(name = "al_centro", label = "Al centro", tipo_input = "string", grupo = "valores",
           descripcion = "La respuesta cuya cifra va al centro de la dona y abre la lectura. Vacío: en lámina completa, la primera; en un panel, ninguna (cada cifra va en su porción)."),
      list(name = "frase_centro", label = "Frase del centro", tipo_input = "string", grupo = "textos",
           descripcion = "Lo que se lee bajo la cifra del centro («conoce la misión»). Vacío: el nombre de la respuesta."),
      list(name = "casos_leyenda", label = "Casos en la leyenda", tipo_input = "bool", grupo = "valores", default = FALSE,
           descripcion = "Escribe bajo cada respuesta de la leyenda sus casos, por ejemplo \"150 de 178 egresados\". Solo en láminas de un gráfico con leyenda: la dona de dos respuestas ya los dice en su frase."),
      list(name = "top_k", label = "Máximo de categorías", tipo_input = "number", grupo = "filtro",
           descripcion = "Muestra las categorías más frecuentes hasta este número y junta el resto en \"Otros\". Conviene con más de 6 categorías. Vacío: todas."),
      list(name = "etiqueta_otros", label = "Etiqueta de Otros", tipo_input = "string", grupo = "filtro",
           default = "Otros")
    ), .args_graf_comunes())
  ),

  p_numerico = list(
    titulo_humano = "Indicador numérico",
    descripcion   = "Cifra grande (media, mediana, N, %) cruzada opcionalmente por un segmento. Ideal para KPIs.",
    icono_ui      = "Hash",
    categoria     = "numeric",
    blueprint     = "numeric",
    args = c(list(
      list(name = "var",     label = "Variable",    tipo_input = "variable_opt", grupo = "datos"),
      list(name = "metrica", label = "Métrica",     tipo_input = "choice",       grupo = "filtro",
           default = "mean",
           descripcion = "Qué estadístico mostrar.",
           choices = list(
             list(value = "mean",   label = "Media",      hint = "Promedio aritmético."),
             list(value = "median", label = "Mediana",    hint = "Valor central."),
             list(value = "pct",    label = "Porcentaje", hint = "Participación del grupo sobre el total válido; sin cruce, la cobertura de la variable."),
             list(value = "N",      label = "Conteo (N)", hint = "Cantidad de casos válidos.")
           )),
      list(name = "cruce",   label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos"),
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Grupos de esa variable que no entran en el gráfico, por ejemplo uno con pocos casos. Salen del dibujo y de la base, y el pie de la lámina lo dice."),
      list(name = "decimales", label = "Decimales", tipo_input = "number", grupo = "valores", default = 1, min = 0, max = 4, step = 1,
           descripcion = "Decimales de la cifra. No lo gobierna Reglas: el numérico no rotula porcentajes."),   # O7c
      list(name = "mostrar_leyenda", label = "Mostrar la leyenda", tipo_input = "bool", grupo = "valores", default = TRUE,
           descripcion = "La leyenda de las series cuando el gráfico se divide por grupos."),   # O7c
      list(name = "formato", label = "Formato",     tipo_input = "string",       grupo = "avanzado",
           descripcion = "Plantilla del número. Con '%s' envuelve la cifra conservando los separadores de la casa (ej. 'S/ %s' → S/ 3.660,0); con una conversión numérica ('%.2f') formatea el valor crudo.")
    ), .args_graf_comunes())
  ),

  p_histograma = list(
    titulo_humano = "Histograma",
    descripcion   = "Distribución de una variable numérica por intervalos. Puede apilar cada intervalo por un grupo, como sexo o sede.",
    icono_ui      = "ChartColumnStacked",
    categoria     = "numeric",
    blueprint     = "histogram",
    args = c(list(
      list(name = "var",   label = "Variable numérica", tipo_input = "variable",     grupo = "datos",
           descripcion = "Variable continua o discreta que se agrupará en intervalos."),
      list(name = "grupo", label = "Apilar por grupo",  tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Variable categórica que divide cada intervalo. Ejemplo: sexo."),
      list(name = "modo",  label = "Qué muestra la barra", tipo_input = "choice", grupo = "valores",
           default = "porcentaje_total",
           descripcion = "Qué representa la altura: la distribución total, la composición dentro de cada intervalo o conteos.",
           choices = list(
             list(value = "porcentaje_total", label = "% del total", hint = "Cada segmento es parte del total de casos."),
             list(value = "porcentaje_bin",   label = "% dentro del intervalo", hint = "Cada barra suma 100%; útil para comparar hombres y mujeres por edad."),
             list(value = "conteo",           label = "Conteos", hint = "Muestra frecuencias absolutas.")
           )),
      list(name = "ancho_bin", label = "Ancho del intervalo", tipo_input = "number", grupo = "datos",
           descripcion = "Tamaño de cada intervalo. Ejemplo: 2 para edades 25-26, 27-28."),
      list(name = "bins", label = "Número de intervalos", tipo_input = "number", grupo = "datos",
           descripcion = "Se usa si no defines un ancho fijo de intervalo."),
      # C40: formal de `p_histograma()` (antes sólo en el preset; el slot lo descartaba). Sin default: vacío = sin tope.
      list(name = "limite_superior", label = "Límite superior", tipo_input = "number", grupo = "datos",
           descripcion = "Tope del eje. Los valores que lo superan se juntan en la última barra, rotulada con «+» (por ejemplo «60+»). Vacío: sin tope."),
      list(name = "decimales", label = "Decimales", tipo_input = "number", grupo = "valores", default = 0, min = 0, max = 4, step = 1,
           descripcion = "Decimales de las cifras. No lo gobierna Reglas: el histograma no rotula porcentajes."),   # O7c
      list(name = "mostrar_bins_vacios", label = "Mostrar intervalos vacíos", tipo_input = "bool", grupo = "datos",
           default = TRUE,
           descripcion = "Si se desactiva, oculta rangos sin casos para compactar el histograma."),
      list(name = "mostrar_frecuencia", label = "Mostrar frecuencia junto al %", tipo_input = "bool", grupo = "valores",
           default = FALSE, via_overrides = TRUE,
           descripcion = "Agrega el conteo al porcentaje: 42% (76) en vez de 42%. Apagado por defecto."),
      # Revisión del PPT v7.11 de CCSS (lámina 11): Gonzalo aún no elige entre la línea y el triángulo; la línea es el
      # defecto. Lo dibuja la lámina nativa (graficador_histograma_lamina.R) y viaja por overrides.
      list(name = "marca_mediana", label = "Marca de la mediana", tipo_input = "choice", grupo = "valores", default = "linea",
           via_overrides = TRUE,
           choices = list(
             list(value = "linea", label = "Línea", hint = "Una línea fina sube desde la base hasta su rótulo, por el borde de la barra."),
             list(value = "triangulo", label = "Triángulo", hint = "Un triángulo bajo el eje con el rótulo a su lado."),
             list(value = "ninguna", label = "Solo el rótulo", hint = "El texto de la mediana sobre su barra, sin línea ni triángulo.")),
           descripcion = "Cómo se marca la mediana en el histograma de una barra por valor."),
      list(name = "mostrar_resumen_grupos_subtitulo", label = "Resumen de grupos en subtítulo", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Agrega al subtítulo la distribución general de los grupos visibles. Ejemplo: Sexo: Hombre 82% · Mujer 18%."),
      list(name = "prefijo_resumen_grupos_subtitulo", label = "Prefijo del resumen de grupos", tipo_input = "string", grupo = "valores",
           default = "",
           descripcion = "Texto opcional antes del resumen. Ejemplo: Sexo: "),
      list(name = "separador_resumen_grupos_subtitulo", label = "Separador del resumen de grupos", tipo_input = "string", grupo = "valores",
           default = ", ",
           descripcion = "Separador entre grupos dentro del subtítulo."),
      list(name = "pos_y_subtitulo", label = "Separación título-subtítulo", tipo_input = "number", grupo = "textos",
           default = 0.25, min = 0.05, max = 0.55, step = 0.01,
           descripcion = "Posición vertical del subtítulo dentro del encabezado del gráfico. Valores menores lo bajan y lo separan más del título."),
      list(name = "excluir_grupos", label = "Excluir grupos del apilado", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Oculta grupos como 'Prefiero no responder' cuando el apilado debe mostrar solo categorías sustantivas."),
      list(name = "orden_grupos", label = "Orden de grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Orden opcional para los grupos apilados. Ejemplo: Hombre, Mujer."),
      list(name = "mostrar_n_intervalo", label = "Frecuencia del intervalo encima de la barra", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Escribe cuántos casos tiene cada intervalo sobre su barra, sin tocar las etiquetas de los segmentos. Da el N del tramo mientras los segmentos muestran porcentajes."),
      list(name = "posicion_etiquetas", label = "Ubicación de etiquetas", tipo_input = "choice", grupo = "valores",
           default = "segmento",
           descripcion = "Permite poner etiquetas dentro de cada segmento o una etiqueta resumida encima de cada barra.",
           choices = list(
             list(value = "segmento", label = "Dentro de segmentos"),
             list(value = "cima",     label = "Encima de la barra"),
             list(value = "ninguna",  label = "Sin etiquetas")
           )),
      list(name = "etiqueta_cima_modo", label = "Contenido de etiqueta superior", tipo_input = "choice", grupo = "valores",
           default = "conteos_grupo",
           descripcion = "Cuando la etiqueta va encima, define si muestra conteos por grupo abreviados o el total del intervalo.",
           choices = list(
             list(value = "conteos_grupo", label = "Conteos por grupo"),
             list(value = "conteo_total",  label = "Conteo total"),
             list(value = "porcentaje_conteos_grupo", label = "Porcentaje total + conteos por grupo"),
             list(value = "porcentaje_grupo_conteos_grupo", label = "Porcentaje por grupo + conteos")
           )),
      list(name = "etiqueta_cima_formato", label = "Formato de etiqueta superior", tipo_input = "choice", grupo = "valores",
           default = "lineal",
           descripcion = "Permite partir la etiqueta superior en dos líneas cuando los conteos por grupo son largos.",
           choices = list(
             list(value = "lineal", label = "Una línea"),
             list(value = "dos_lineas", label = "Dos líneas")
           )),
      list(name = "etiqueta_cima_orden_grupo", label = "Orden conteo/porcentaje por grupo", tipo_input = "choice", grupo = "valores",
           default = "frecuencia_porcentaje",
           descripcion = "Define como se combina cada grupo en la etiqueta superior. En histogramas suele priorizarse la frecuencia.",
           choices = list(
             list(value = "frecuencia_porcentaje", label = "Conteo y porcentaje: H 5(10%)"),
             list(value = "porcentaje_frecuencia", label = "Porcentaje y conteo: H 10%(5)")
           )),
      list(name = "abreviaturas_grupos", label = "Abreviaturas de grupos", tipo_input = "codigos_list", grupo = "valores",
           descripcion = "Mapa opcional para etiquetas superiores. Ejemplo: Hombre = H, Mujer = M."),
      list(name = "color_etiqueta_cima", label = "Color de etiqueta superior", tipo_input = "color", grupo = "valores",
           default = "#06245C"),
      list(name = "size_etiqueta_cima", label = "Tamaño de etiqueta superior", tipo_input = "number", grupo = "valores",
           default = 4.2),
      list(name = "umbral_etiqueta", label = "Mínimo para mostrar etiqueta", tipo_input = "number", grupo = "valores",
           default = 0.04,
           descripcion = "Oculta etiquetas de segmentos muy pequeños para evitar ruido visual.")
    ), .args_graf_comunes())
  ),

  p_boxplot = list(
    titulo_humano = "Box plot",
    descripcion   = "Caja con cuartiles y bigotes. Muestra la distribución de una variable numérica, opcionalmente por grupos.",
    icono_ui      = "BoxSelect",
    categoria     = "numeric",
    blueprint     = "boxplot",
    args = c(list(
      list(name = "var",                label = "Variable numérica", tipo_input = "variable",     grupo = "datos"),
      list(name = "cruce",              label = "Variable de grupo",       tipo_input = "variable_opt", grupo = "datos"),
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Grupos de esa variable que no entran en el gráfico, por ejemplo uno con pocos casos. Salen del dibujo y de la base, y el pie de la lámina lo dice."),
      list(name = "chip_decimales",     label = "Decimales del promedio", tipo_input = "number",   grupo = "filtro"),
      list(name = "cortes_chip",        label = "Cortes del semáforo",    tipo_input = "codigos_list", grupo = "semaforo",
           descripcion = "Valores numéricos que separan los colores (ej. [3, 4] → rojo <3, amarillo 3-4, verde >4)."),
      list(name = "modo_semaforo",      label = "Tipo de semáforo",  tipo_input = "choice",       grupo = "semaforo",
           choices = list(
             list(value = "grupos",                 label = "Por grupos",        hint = "Colores fijos entre cortes."),
             list(value = "degradado_automatico",   label = "Degradado auto",     hint = "Gradiente suave, cortes calculados."),
             list(value = "degradado_manual",       label = "Degradado manual",   hint = "Gradiente con cortes definidos por ti."),
             list(value = "degradado",              label = "Degradado simple",   hint = "Gradiente lineal sin cortes.")
           ))
    ), .args_graf_comunes())
  ),

  p_media_rango = list(
    titulo_humano = "Media y rango",
    descripcion   = "Puntos o burbujas con el promedio de una variable, uno por grupo. Opcional: barras de rango (min-max, IQR).",
    icono_ui      = "Activity",
    categoria     = "numeric",
    blueprint     = "mean-range",
    args = c(list(
      list(name = "var",                label = "Variable numérica", tipo_input = "variable",     grupo = "datos"),
      list(name = "cruce",              label = "Variable de grupo",       tipo_input = "variable_opt", grupo = "datos"),
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Grupos de esa variable que no entran en el gráfico, por ejemplo uno con pocos casos. Salen del dibujo y de la base, y el pie de la lámina lo dice."),
      # C40: el formal de `p_media_rango()` es `decimales_promedio` (lo traduce a `chip_decimales` del graficador); con
      # el nombre del graficador el slot lo descartaba en `.clean_rebuild_args`. Default 1 = graficador y recetario.
      list(name = "decimales_promedio", label = "Decimales",         tipo_input = "number",       grupo = "filtro",
           default = 1, min = 0, max = 2, step = 1,
           descripcion = "Decimales de la media que se escribe junto a cada grupo («Media 21,4»)."),
      # C40: un solo default, el del recetario (la lámina 82 dibuja mínimo a máximo, recetario_m3b.R:48-66); el suelo de
      # la casa (`.PRESETS_DEFAULT_PULSO$media_rango`) lo pone en el render. La leyenda de la lámina declara el rango.
      list(name = "tipo_rango",         label = "Qué abarca la barra", tipo_input = "choice",     grupo = "datos",
           default = "minmax",
           choices = .MEDIA_RANGO_TIPOS_RANGO,
           descripcion = "La barra de cada grupo va del mínimo al máximo, cubre el 50 % central o los percentiles 10 a 90. La leyenda de la lámina lo dice."),
      list(name = "mostrar_ref_label",  label = "Mostrar referencia",tipo_input = "bool",         grupo = "filtro",
           descripcion = "Muestra una línea o etiqueta con el promedio global como referencia."),
      list(name = "cortes_chip",        label = "Cortes del semáforo", tipo_input = "codigos_list", grupo = "semaforo"),
      list(name = "modo_semaforo",      label = "Tipo de semáforo",  tipo_input = "choice",       grupo = "semaforo",
           choices = list(
             list(value = "grupos",               label = "Por grupos"),
             list(value = "degradado_automatico", label = "Degradado auto"),
             list(value = "degradado_manual",     label = "Degradado manual"),
             list(value = "degradado",            label = "Degradado simple")
           ))
    ), .args_graf_comunes())
  ),

  # p_radar y p_tabla son wrappers de `p_radar_tabla` (ver api/R/p_radar_split.R).
  # Ofrecen el radar y la tabla por SEPARADO, cada uno ocupando su propio
  # placeholder. El combinado `p_radar_tabla` ya no se expone en el
  # registry — sigue vivo en el motor por compat de planes viejos.

  # =========================================================================
  # SERIE TEMPORAL
  # =========================================================================
  # Consume el MISMO corte que el radar entre públicos: los ejes llegan de la
  # matriz de equivalencias y el indicador se declara con códigos. Cambia sólo
  # cómo se lee — una línea por tema y un punto por base, en vez de un vértice
  # por tema y una serie por base. Por eso no se re-declaran las variables.
  # =========================================================================
  # BARRAS DIVERGENTES (Likert centrado)
  # =========================================================================
  p_barras_divergentes = list(
    titulo_humano = "Multiapilada divergente",
    version_base  = "Clásica",   # ADR 0139, enmienda: las variantes son versiones de su tipo

    descripcion   = "Escala Likert centrada en cero: cada lado conserva el significado declarado sin reordenar niveles. Excluir respuestas cambia el denominador.",
    icono_ui      = "AlignHorizontalJustifyCenter",
    categoria     = "distribution",
    blueprint     = "bars-diverging",
    args = c(list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de escala. Una barra por pregunta si eliges varias."),
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Varias preguntas que comparten la misma escala; cada una es una barra."),
      # ADR 0135: la lámina de resumen elige sus preguntas con una regla; sin regla, las declaradas.
      list(name = "regla", label = "Regla de preguntas", tipo_input = "regla_preguntas", grupo = "datos",
           descripcion = "Regla con que se eligen las preguntas de la escala con Sin información aparte: las de más Sin información, las extremas o a mano."),
      list(name = "direccion_escala", label = "Dirección de la escala", tipo_input = "choice", grupo = "datos",
           default = "auto",
           choices = list(
             list(value = "auto", label = "Según la escala", hint = "Cada respuesta va al lado que indican los extremos de su escala."),
             list(value = "negativo_positivo", label = "Negativo → positivo", hint = "Los primeros niveles son negativos y los últimos positivos."),
             list(value = "positivo_negativo", label = "Positivo → negativo", hint = "Los primeros niveles son positivos y los últimos negativos; no cambia el orden visible.")
           ),
           descripcion = "Define el significado de cada lado sin reordenar las categorías de la escala."),
      # U6 (ADR 0135, supuestos): sin valor, la mitad de las opciones sustantivas, con neutro si son impares.
      list(name = "n_negativas", label = "Niveles del lado negativo", tipo_input = "number", grupo = "datos",
           min = 1, max = 6, step = 1,
           descripcion = "Cuántos niveles, contando desde el primero de la escala, van a la izquierda del cero. Vacío: la mitad de las opciones sustantivas."),
      list(name = "incluir_neutro", label = "Partir el neutro", tipo_input = "bool", grupo = "datos",
           default = TRUE,
           descripcion = "Dibuja el nivel central mitad a cada lado. Ocultarlo infla los dos extremos y hace parecer que todos opinaron."),
      list(name = "mostrar_saldo", label = "Mostrar el saldo", tipo_input = "bool", grupo = "valores",
           default = TRUE,
           descripcion = "Escribe al margen la diferencia entre el lado positivo y el negativo, en puntos porcentuales."),
      list(name = "umbral_etiqueta_pct", label = "Umbral de etiqueta (%)", tipo_input = "number", grupo = "valores",
           default = 3, min = 0, max = 20, step = 1, unidad = "%",
           descripcion = "Los segmentos por debajo de este porcentaje no llevan cifra: no cabe."),
      list(name = "excluir_opciones", label = "Excluir del denominador", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Retira estas respuestas antes de calcular los porcentajes y el saldo; cambia el denominador."),
      # ADR 0134: la escala del resumen ejecutivo (Arte y Diseño FG 2026).
      list(name = "estilo", label = "Estilo", tipo_input = "choice", grupo = "estilo",
           default = "recetario",
           choices = list(
             list(value = "recetario", label = "Estándar", hint = "Lámina 71: totales de cada lado y la especial en su columna."),
             list(value = "resumen", label = "Escala con Sin información aparte", hint = "La del resumen ejecutivo: leyenda alineada con cada lado, cifras oscuras y la que no cabe en un extremo fuera de la barra.")
           ),
           descripcion = "Cómo se compone la lámina. El cálculo es el mismo."),
      list(name = "orden", label = "Orden de las filas", tipo_input = "choice", grupo = "estilo",
           default = "top_two_box",
           choices = list(
             list(value = "top_two_box", label = "Por acuerdo", hint = "De mayor a menor Top Two Box."),
             list(value = "sin_informacion", label = "Por Sin información", hint = "De mayor a menor desconocimiento."),
             list(value = "declarado", label = "Orden declarado")
           ))
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # PUNTOS COMPARATIVOS (un indicador por grupo, sin conectores)
  # =========================================================================
  p_puntos_comparativos = list(
    titulo_humano = "Un porcentaje por grupo",
    descripcion   = "Compara un porcentaje descriptivo entre grupos de una sola base. Muestra una barra y los casos válidos de cada grupo. No incluye intervalos ni pruebas.",
    icono_ui      = "CircleDot",
    categoria     = "comparison",
    blueprint     = "comparison-dots",
    args = c(list(
      list(name = "var", label = "Indicador", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de una sola respuesta sobre la que se calcula el porcentaje."),
      list(name = "cruces", label = "Comparar por", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de una sola respuesta que define los grupos (entre 2 y 45)."),
      list(name = "corte", label = "Respuestas que suman", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que forman el porcentaje (ej. Satisfecho y Muy satisfecho)."),
      list(name = "excluir_opciones", label = "Excluir del denominador", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Respuestas que no cuentan en el total (ej. No sabe); no pueden ser también respuestas que suman."),
      list(name = "excluir_grupos", label = "Excluir grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Grupos de esa variable que no entran en el gráfico. Salen del dibujo y de la base, y el pie de la lámina lo dice. Los de menos de 5 casos salen solos."),
      list(name = "orden_grupos", label = "Orden completo de grupos", tipo_input = "codigos_list", grupo = "estilo",
           descripcion = "Opcional. Todos los grupos, en el orden en que deben salir. Vacío conserva el orden del cuestionario."),
      list(name = "mostrar_encabezado_barras", label = "Encabezado de las barras", tipo_input = "bool", grupo = "textos", default = TRUE, via_overrides = TRUE,
           descripcion = "La línea sobre las barras que dice qué porcentaje muestran."),
      list(name = "encabezado_barras", label = "Texto del encabezado", tipo_input = "string", grupo = "textos", via_overrides = TRUE, placeholder = "Automático",
           descripcion = "Reemplaza el texto automático, que nombra las respuestas sumadas.")
    ), .args_dibujo_lista(), .args_graf_comunes())
  ),

  # Dónde están los encuestados (decisión de Gonzalo, 2026-12-19): la pregunta de lugar del estudio, por el nivel y el
  # recorte que se elijan, casada por ubigeo con la cartografía del Dashboard (graficos_mapa_lugar.R).
  p_mapa_distribucion = list(
    titulo_humano = "Mapa de encuestados por área",
    descripcion   = "Pinta cuántos encuestados hay en cada departamento, provincia o distrito y los lista con su número y porcentaje. Usa una pregunta marcada como lugar, con el código del INEI de cada opción.",
    icono_ui      = "Map",
    categoria     = "territory",
    blueprint     = "territory-map",
    args = c(list(
      list(name = "var", label = "Lugar", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de lugar del estudio (se marca en Formularios o en Procesamiento, Analítica, Lugares del estudio)."),
      .arg_mapa_nivel(), .arg_mapa_recorte(),
      list(name = "medida", label = "Qué se pinta", tipo_input = "choice", grupo = "datos", default = "conteo",
           choices = list(list(value = "conteo", label = "Número de encuestados"),
                          list(value = "tasa", label = "Encuestados por 10 000 habitantes (sólo Lima y Callao)"))),
      list(name = "encuadre", label = "Encuadre", tipo_input = "choice", grupo = "estilo", default = "datos",
           choices = list(list(value = "datos", label = "Acercar a las áreas con datos"),
                           list(value = "completo", label = "Todo el territorio"))),
      # Especificación aprobada de los mapas (Gonzalo, 2026-11-03; contrato docs/qa/contrato-ui-mapas-dependientes-2026-11-03.md).
      list(name = "juntar", label = "Juntar con", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Otras preguntas de área de la misma base cuyos conteos se suman (ej. el distrito del Callao con el de Lima)."),
      list(name = "unidad", label = "Se cuentan", tipo_input = "choice", grupo = "datos", default = "estudiantes",
           choices = list(list(value = "estudiantes", label = "Encuestados"), list(value = "personas", label = "Personas (ej. madres y padres)")),
           descripcion = "Personas: leyenda «Personas por…» y clases 1–5, 6–10, 11–20, 21–50 y 51 o más."),
      list(name = "excluir_opciones", label = "Excluir del total", tipo_input = "codigos_list", grupo = "filtro"),
      list(name = "otra_respuesta", label = "Áreas de otra respuesta", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Áreas que pertenecen a otra respuesta del filtro (ej. Lima y Callao): van en gris con rayado y lo que caiga en ellas va a la fila «otros»."),
      list(name = "otra_respuesta_rotulo", label = "Rótulo en la leyenda", tipo_input = "string", grupo = "textos",
           descripcion = "Vacío: «Lima y Callao»."),
      list(name = "cortes", label = "Dónde empieza cada clase", tipo_input = "codigos_list", grupo = "estilo",
           descripcion = "Desde la segunda clase, en la unidad de la medida. Vacío: las clases salen de los datos del mapa."),
      list(name = "puntos", label = "Puntos de referencia", tipo_input = "textarea", grupo = "textos",
           descripcion = "Uno por línea: Etiqueta | latitud, longitud o enlace de Google Maps | color opcional. Ej.: PUCP | -12.0693, -77.0794"),
      list(name = "ancho_mapa", label = "Ancho del mapa", tipo_input = "number", grupo = "estilo", min = 0.25, max = 0.8, step = 0.05,
           descripcion = "Fracción de la tarjeta que toma el mapa (0.25 a 0.8); el resto es de la lista. Vacío: automático, el mapa toma el ancho que su alto pide."),
      list(name = "agrupar_lista", label = "Agrupar en la lista", tipo_input = "textarea", grupo = "datos",
           descripcion = "Una fila de la lista que suma todos los distritos de una pregunta del mapa, con su rótulo. Una línea por fila: Rótulo | preguntas. Ej.: Callao | A6_2. El mapa no cambia."),
      list(name = "por_zonas", label = "Por zonas", tipo_input = "bool", grupo = "datos", default = FALSE,
           descripcion = "Pinta cada área con el color de su zona y la lista muestra una fila por zona. Las zonas son las de la lista del formulario."),
      list(name = "zonas", label = "Zonas escritas a mano", tipo_input = "textarea", grupo = "datos",
           descripcion = "Solo si la lista del formulario no trae zonas. Una línea por zona: Rótulo | áreas. Ej.: Lima Sur | Chorrillos, Lurín.")
    ), .args_graf_comunes())
  ),

  # ADR 0093 (lámina 104 del recetario), con la pregunta de lugar del estudio por nivel y recorte (decisión de Gonzalo,
  # 2026-12-19; graficos_mapa_resultado_lugar.R).
  p_mapa_resultado_distrital = list(
    titulo_humano = "Mapa de un resultado por área",
    descripcion   = "Pinta cada departamento, provincia o distrito según un porcentaje en clases y lista las áreas de mayor a menor. Usa la pregunta de lugar del estudio.",
    icono_ui      = "Map",
    categoria     = "territory",
    blueprint     = "territory-map",
    args = c(list(
      list(name = "var", label = "Pregunta del resultado", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de una sola respuesta sobre la que se calcula el porcentaje de cada área."),
      list(name = "cruces", label = "Lugar", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Vacío: la pregunta de lugar del estudio. Elegir solo si el estudio marca más de una."),
      .arg_mapa_nivel(), .arg_mapa_recorte(),
      list(name = "corte", label = "Respuestas que suman", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que forman el porcentaje (ej. Satisfecho y Muy satisfecho)."),
      list(name = "excluir_opciones", label = "Excluir del denominador", tipo_input = "codigos_list", grupo = "filtro"),
      list(name = "min_n", label = "Casos mínimos por área", tipo_input = "number", grupo = "filtro", default = 30, min = 1, step = 1,
           descripcion = "Con menos casos válidos el área no lleva porcentaje: va aparte en el mapa y en la leyenda (\"Con menos de 30 casos\") y se nombra al pie."),
      list(name = "cortes", label = "Límites de las clases (%)", tipo_input = "codigos_list", grupo = "estilo",
           descripcion = "Tres límites dan cuatro clases. Vacío: las clases salen de los datos del mapa."),
      list(name = "rotulo", label = "Rótulo del indicador", tipo_input = "string", grupo = "textos",
           descripcion = "Vacío lo arma con las etiquetas de los códigos objetivo.")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # CIFRA DESTACADA (F6.0b.6; tipos 21 y 22 del recetario, láminas 172–175)
  # =========================================================================
  p_cifra = list(
    titulo_humano = "Cifra destacada",
    descripcion   = "Una cifra grande con su rótulo: la de un indicador, como la da su ficha, o una calculada desde una pregunta (el porcentaje de una categoría, cuántos respondieron, la mediana o la media), con el peso del estudio. Va en las ranuras de cifra de las láminas \"Banda de cifras + dos gráficos\" y \"Tres gráficos + cifras (población)\".",
    icono_ui      = "Hash",
    categoria     = "numeric",
    blueprint     = "numeric",
    args = c(list(
      list(name = "var", label = "Pregunta", tipo_input = "variable", grupo = "datos",
           descripcion = "La pregunta de la que sale la cifra."),
      list(name = "modo", label = "Qué cifra", tipo_input = "choice", grupo = "datos", default = "porcentaje",
           choices = list(
             list(value = "porcentaje", label = "Porcentaje de una categoría", hint = "Sobre quienes respondieron, con el peso del estudio."),
             list(value = "n", label = "Cuántos respondieron"),
             list(value = "mediana", label = "Mediana"),
             list(value = "media", label = "Media"))),
      list(name = "categoria", label = "Categoría", tipo_input = "string", grupo = "datos",
           descripcion = "Para un porcentaje: el código o la etiqueta de la categoría que se cuenta."),
      list(name = "rotulo", label = "Rótulo", tipo_input = "string", grupo = "textos",
           descripcion = "Qué es la cifra («de los egresados tiene el título»). Vacío: el motor arma uno desde la pregunta y lo avisa."),
      list(name = "detalle", label = "Detalle", tipo_input = "string", grupo = "textos",
           descripcion = "Texto gris bajo el rótulo. Vacío: el motor pone la base («56 de 178»)."),
      list(name = "unidad", label = "Unidad", tipo_input = "string", grupo = "textos",
           descripcion = "Para mediana o media («años»)."),
      list(name = "icono", label = "Ícono", tipo_input = "string", grupo = "estilo",
           descripcion = "Nombre de un ícono de la biblioteca de íconos (opcional).")
    # Una cifra no lleva título: lo que la nombra es su rótulo. El `titulo` común no lo recibe p_cifra() ni
    # graficar_cifra(), así que ofrecerlo era un control que se movía sin efecto.
    ), Filter(function(a) !identical(a$name, "titulo"), .args_graf_comunes()))
  ),

  # =========================================================================
  # BARRAS DE INDICADORES (ADR 0153 §4; F3.4): la cifra sale de indicadores_resumen()
  # =========================================================================
  p_barras_indicadores = list(
    titulo_humano = "Barras de indicadores",
    descripcion   = "Una barra por indicador, por grupo de un cruce o por nivel de una clasificación, con la cifra de la ficha del indicador: el peso del estudio y sus mínimos de publicación (de 5 a 29 casos con valor se indica la base y no la cifra).",
    icono_ui      = "BarChart3",
    categoria     = "comparison",
    blueprint     = "bars-categorical",
    requisito     = "Indicadores de una misma base y con la misma unidad. Con cruce, un solo indicador; una clasificación va sola y sin cruce.",
    args = c(list(
      list(name = "vars", label = "Indicadores", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Los indicadores, en el orden de las barras."),
      list(name = "cruce", label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Con un solo indicador: una barra por grupo de esta pregunta."),
      list(name = "orden", label = "Orden", tipo_input = "choice", grupo = "estilo", default = "declarado",
           choices = list(
             list(value = "declarado", label = "El de la lista"),
             list(value = "mayor_menor", label = "De mayor a menor"))),
      list(name = "decimales", label = "Decimales", tipo_input = "number", grupo = "estilo", min = 0, step = 1,
           descripcion = "Vacío: los del indicador.")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # TABLA DE INDICADORES (ADR 0153 §4; F3.4): fila por indicador, Total y grupos del cruce
  # =========================================================================
  p_tabla_indicadores = list(
    titulo_humano = "Tabla de indicadores",
    descripcion   = "Una fila por indicador con su cifra en el total y en cada grupo de un cruce, con la letra de las diferencias significativas según la regla de Analítica. Cada celda es la cifra de la ficha del indicador: de 5 a 29 casos con valor se indica la base y no la cifra.",
    icono_ui      = "Table",
    categoria     = "comparison",
    blueprint     = "table",
    requisito     = "Indicadores de una misma base, de cualquier unidad. Una clasificación va en las barras de indicadores.",
    args = c(list(
      list(name = "vars", label = "Indicadores", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Los indicadores, en el orden de las filas."),
      list(name = "cruce", label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Cada grupo de esta pregunta es una columna, después del total."),
      list(name = "mostrar_significancia", label = "Letras de significancia", tipo_input = "bool", grupo = "estilo", default = TRUE,
           descripcion = "Con cruce, la letra de cada columna y las diferencias significativas en las celdas."),
      list(name = "encabezado", label = "Encabezado de la primera columna", tipo_input = "string", grupo = "textos", default = "Indicador"),
      list(name = "decimales", label = "Decimales", tipo_input = "number", grupo = "estilo", min = 0, step = 1,
           descripcion = "Vacío: los de cada indicador.")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # CUADRANTES DE INDICADORES (ADR 0153 §4; F3.4): cada grupo del cruce es un punto con dos indicadores
  # =========================================================================
  p_cuadrantes_indicadores = list(
    titulo_humano = "Cuadrantes de indicadores",
    descripcion   = "Cada grupo de un cruce es un punto con dos indicadores, uno por eje, con la cifra de su ficha; las líneas lo reparten en cuatro cuadrantes con nombre. Solo entran los grupos con 30 casos con valor o más en los dos indicadores; los demás se nombran en la nota.",
    icono_ui      = "Grid2x2",
    categoria     = "comparison",
    blueprint     = "quadrant",
    requisito     = "Dos indicadores de una misma base que vayan de 0 a 100 (porcentaje, puntaje de 0 a 100 o índice de ellos) y un cruce.",
    args = c(list(
      list(name = "vars", label = "Indicadores", tipo_input = "variables_list", grupo = "datos",
           descripcion = "El indicador del eje horizontal y el del vertical."),
      list(name = "cruce", label = "Variable de grupo", tipo_input = "variable", grupo = "datos",
           descripcion = "Cada grupo de esta pregunta es un punto."),
      list(name = "eje_x", label = "Nombre del eje horizontal", tipo_input = "string", grupo = "textos", placeholder = "El nombre del indicador"),
      list(name = "eje_y", label = "Nombre del eje vertical", tipo_input = "string", grupo = "textos", placeholder = "El nombre del indicador"),
      list(name = "linea", label = "Dónde cortan las líneas", tipo_input = "choice", grupo = "valores", default = "total",
           choices = list(list(value = "total", label = "En el total de cada indicador"),
                          list(value = "promedio", label = "En el promedio de los grupos"),
                          list(value = "valor", label = "En un valor"))),
      list(name = "linea_x", label = "Línea del eje horizontal", tipo_input = "number", grupo = "valores", min = 0, max = 100, step = 1),
      list(name = "linea_y", label = "Línea del eje vertical", tipo_input = "number", grupo = "valores", min = 0, max = 100, step = 1),
      list(name = "destacado", label = "Cuadrante destacado", tipo_input = "choice", grupo = "valores", default = "arriba_izq",
           choices = list(list(value = "arriba_izq", label = "Arriba a la izquierda"), list(value = "arriba_der", label = "Arriba a la derecha"),
                          list(value = "abajo_izq", label = "Abajo a la izquierda"), list(value = "abajo_der", label = "Abajo a la derecha"),
                          list(value = "ninguno", label = "Ninguno")))
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # DUMBBELL (brecha entre dos bases)
  # =========================================================================
  p_dumbbell = list(
    titulo_humano = "Brecha entre grupos",
    descripcion   = "La distancia entre dos y seis grupos o públicos en cada pregunta: grupos de una base (mujeres y hombres) o bases con preguntas equivalentes (docentes y estudiantes). Con dos, la diferencia es el primero menos el segundo; con más, el mayor menos el menor.",
    icono_ui      = "MoveHorizontal",
    categoria     = "comparison",
    blueprint     = "dumbbell",
    requisito     = "Entre grupos de una base: una pregunta que define de dos a seis grupos y, por tema, una pregunta de esa misma base. Entre bases: de dos a seis públicos, cada tema con su pregunta en cada base; la pregunta de cada público se elige y la matriz de equivalencias sugiere la equivalente.",
    args = c(list(
      # G17 (Gonzalo, 2026-10-13): la brecha también entre dos grupos de una base (lámina 250 del diseño).
      list(name = "cruce", label = "Comparar dos grupos de", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Pregunta que define los grupos (ej. sexo, condición). Vacía, compara dos bases."),
      list(name = "grupos", label = "Grupos que se comparan", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Los dos códigos del cruce, en orden: la brecha es el primero menos el segundo."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada punto (ej. Satisfecho y Muy satisfecho). Se calcula con los filtros y la ponderación activos."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      # ADR 0135: la lámina de resumen elige sus preguntas con una regla; sin regla, las declaradas.
      list(name = "regla", label = "Regla de preguntas", tipo_input = "regla_preguntas", grupo = "datos",
           descripcion = "Regla con que se eligen los temas del contraste de públicos: las comunes, las de mayor diferencia, las de diferencia mínima o a mano."),
      # ADR 0135 (graficos_dumbbell_auto.R): el par del contraste entre públicos; los temas son sus preguntas comunes.
      list(name = "bases", label = "Públicos que se comparan", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "De dos a seis bases. Con dos, la diferencia es la primera menos la segunda; con más, el mayor menos el menor."),
      list(name = "orden", label = "Orden de las filas", tipo_input = "choice", grupo = "estilo",
           default = "brecha",
           choices = list(
             list(value = "brecha", label = "Por diferencia", hint = "La diferencia mayor, con su signo, arriba."),
             list(value = "valor", label = "Por valor del primer grupo"),
             list(value = "declarado", label = "Orden declarado")
           )),
      list(name = "mostrar_brecha", label = "Mostrar la diferencia", tipo_input = "bool", grupo = "valores",
           default = TRUE,
           descripcion = "Escribe al margen el primer grupo menos el segundo (+6 pts si el primero está 6 puntos arriba). En antes y después, va primero la medición más reciente."),
      list(name = "umbral_brecha_pct", label = "Umbral de diferencia (pp)", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 50, step = 1, unidad = "pp",
           descripcion = "Solo se escriben las diferencias de al menos este tamaño."),
      # D6: vacía por defecto («+6»; el pie dice «en puntos»). Quien quiere «pts», la escribe.
      list(name = "etiqueta_brecha", label = "Unidad de la diferencia", tipo_input = "string", grupo = "valores",
           default = "",
           descripcion = "Texto opcional junto a la diferencia, por ejemplo \"pts\"."),
      # ADR 0134: el contraste del resumen ejecutivo (Arte y Diseño FG 2026): formas por grupo y tabla de base.
      list(name = "estilo", label = "Estilo", tipo_input = "choice", grupo = "estilo",
           default = "recetario",
           choices = list(
             list(value = "recetario", label = "Estándar", hint = "Dos grupos y la diferencia al margen."),
             list(value = "resumen", label = "Contraste de públicos", hint = "De dos a seis grupos en una línea por pregunta, con la base de cada uno en la nota.")
           ),
           descripcion = "Cómo se compone la lámina. La diferencia se calcula igual."),
      list(name = "universos", label = "Padrón de cada grupo", tipo_input = "string", grupo = "datos",
           descripcion = "Da la cobertura de las columnas de base: «Docentes: 123; Estudiantes: 327». La nota de la base lleva sólo los casos."),
      list(name = "universos_no_confiables", label = "Padrones no confiables", tipo_input = "string", grupo = "datos",
           descripcion = "Padrón de los grupos con «Padrón confiable» apagado. Se guarda y no se usa en el cálculo."),
      list(name = "base_en", label = "Dónde va la base", tipo_input = "choice", grupo = "estilo",
           default = "auto",
           choices = list(
             list(value = "auto", label = "En la nota de la base", hint = "Abajo a la izquierda: Base: 279 estudiantes y 115 docentes. Si cambia de pregunta a pregunta, su rango."),
             list(value = "leyenda", label = "En la leyenda", hint = "Docentes (n = 115, 93%). Sólo si es la misma en todas las preguntas."),
             list(value = "tabla", label = "En columnas de la tabla", hint = "Una columna por grupo, fila por fila.")
           ),
           descripcion = "Por defecto la base va en la nota, abajo a la izquierda, y la tabla lleva sólo la diferencia."),
      # Gonzalo, 2026-11-09: el n en la leyenda es una opción del analista (graficos_dumbbell_tres_grupos.R). Sin declarar:
      # con tres grupos o más va; con dos, como el dumbbell de siempre.
      list(name = "leyenda_con_n", label = "N en la leyenda", tipo_input = "bool", grupo = "estilo",
           descripcion = "Escribe junto a cada grupo sus casos sin ponderar: TC (24). Sin elegir, va con tres grupos o más."),
      list(name = "separar_tras", label = "Separador después de la fila", tipo_input = "number", grupo = "estilo",
           default = 0, min = 0, max = 30, step = 1,
           descripcion = "Una línea punteada entre dos grupos de preguntas (competencias de salida y genéricas). 0: sin separador. Fija el orden declarado.")
    ), .args_comparacion(.CGR_OPCIONES_DIFERENCIAS), .args_graf_comunes())
  ),

  # =========================================================================
  # PANORAMA (ADR 0134): todas las preguntas de cada público de un vistazo
  # =========================================================================
  p_panorama = list(
    titulo_humano = "Panorama de públicos",
    descripcion   = "Una fila por público y un punto por pregunta en su indicador (Top Two Box), con la mediana del público y una referencia punteada. A la derecha, la mediana y cuántas preguntas quedan bajo la referencia.",
    icono_ui      = "Rows3",
    categoria     = "comparison",
    blueprint     = "panorama",
    requisito     = "Las preguntas de escala de cada público (base$* toma todas las de una base) y las respuestas que suman el indicador.",
    args = c(list(
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Preguntas de escala de uno o más públicos; cada base es una fila de la lámina."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada punto (ej. De acuerdo y Totalmente de acuerdo)."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      # ADR 0135: la lámina de resumen elige sus preguntas con una regla; sin regla, las declaradas.
      list(name = "regla", label = "Regla de preguntas", tipo_input = "regla_preguntas", grupo = "datos",
           descripcion = "Regla con que se eligen las preguntas de cada público: todas, las comunes, las de mayor diferencia, las bajo un umbral o a mano."),
      list(name = "referencia", label = "Referencia (%)", tipo_input = "number", grupo = "valores",
           default = 60, min = 0, max = 100, step = 5, unidad = "%",
           descripcion = "La línea punteada y la columna «Bajo» de la tabla. Describe, no califica: no se rotula ningún tramo."),
      # Gonzalo, 2026-11-09: en su mazo revisado quitó las dos; sin ellas el gráfico ocupa el espacio que dejan.
      list(name = "mostrar_leyenda", label = "Leyenda", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "La leyenda «Mediana del público» y «Referencia». Sin ella, el gráfico sube y gana alto."),
      list(name = "mostrar_bajo_umbral", label = "Columna bajo el umbral", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "La columna «Bajo 60%» de la tabla («2 de 60»). Sin ella, el gráfico gana ancho; la columna «Mediana» queda.")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # FORTALEZAS Y ALERTAS (ADR 0135): las más altas y las más bajas de un público
  # =========================================================================
  p_fortalezas = list(
    titulo_humano = "Puntajes extremos",
    descripcion   = "Las preguntas más altas y las más bajas de un público, en dos columnas, con su barra y su cifra.",
    icono_ui      = "ArrowUpDown",
    categoria     = "comparison",
    blueprint     = "bars-categorical",
    requisito     = "Las preguntas de escala de un público (base$* toma todas) y las respuestas que suman el indicador.",
    args = c(list(
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Preguntas de escala de un solo público."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Respuestas que suman la cifra de cada barra."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      list(name = "n", label = "Preguntas por columna", tipo_input = "number", grupo = "datos",
           default = 5, min = 1, max = 10, step = 1,
           descripcion = "Cuántas van en Más altas y cuántas en Más bajas."),
      list(name = "regla", label = "Regla de preguntas", tipo_input = "regla_preguntas", grupo = "datos",
           descripcion = "Por defecto, las más altas y las más bajas."),
      list(name = "universos", label = "Padrón del público", tipo_input = "string", grupo = "datos",
           descripcion = "Se acepta por compatibilidad: la base lleva sólo los casos.")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # COBERTURA Y PARTICIPACIÓN (ADR 0135): casos, padrón, tasa y meta por público
  # =========================================================================
  p_cobertura = list(
    titulo_humano = "Cobertura y participación",
    version_base  = "Por públicos",   # ADR 0140: la otra versión es "Por categorías de una variable"
    descripcion   = "Por público, los casos con su padrón y, al lado, la tasa de respuesta junto a la meta de la propuesta.",
    icono_ui      = "Users",
    categoria     = "comparison",
    blueprint     = "bars-grouped",
    requisito     = "Los públicos (las bases); el padrón y la meta se proponen desde Cálculo de muestra o Monitoreo y los confirmas.",
    args = c(list(
      list(name = "bases", label = "Públicos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Bases que entran, en su orden. Vacío: todas."),
      list(name = "universos", label = "Padrón de cada público", tipo_input = "string", grupo = "datos",
           descripcion = "«Docentes: 123; Estudiantes: 327». Sin padrón, sólo n y sin tasa."),
      list(name = "universos_no_confiables", label = "Padrones no confiables", tipo_input = "string", grupo = "datos",
           descripcion = "Padrón de los públicos con «Padrón confiable» apagado. Se guarda y no se usa en el cálculo."),
      list(name = "metas", label = "Meta de cada público", tipo_input = "string", grupo = "datos",
           descripcion = "En % del padrón («Docentes: 60%») o en casos («Docentes: 74»)."),
      list(name = "extras", label = "Filas extra", tipo_input = "textarea", grupo = "datos",
           descripcion = "Sin barra, una por línea: cifra | rótulo | detalle. Ej. 34 | egresados(as) | en 4 grupos focales."),
      # ADR 0140: la versión "Por categorías de una variable" (variante p_cobertura:categorias, modo = "categorias").
      list(name = "modo", label = "Versión", tipo_input = "meta", grupo = "datos",
           descripcion = "\"publicos\" (vacío) o \"categorias\"; lo fija la versión elegida en el tipo de gráfico."),
      list(name = "variable", label = "Variable", tipo_input = "variable", grupo = "datos",
           depende = list(arg = "modo", valores = list("categorias")),
           descripcion = "La pregunta cuyas categorías se comparan con el universo."),
      list(name = "universo_categorias", label = "Universo por categoría", tipo_input = "universo_categorias", grupo = "datos",
           depende = list(arg = "modo", valores = list("categorias")),
           descripcion = "Por base, el universo de cada categoría en conteos (con su total) o en porcentajes. Las categorías salen de POST /api/graficos/resumenes/cobertura-categorias."),
      list(name = "tolerancia_pts", label = "Tolerancia (pts)", tipo_input = "number", grupo = "datos",
           depende = list(arg = "modo", valores = list("categorias")), min = 0, max = 50, step = 0.5, unidad = "pp",
           descripcion = "Opcional. La lámina dice cuántas categorías quedan dentro de ±X pts fijado por el analista."),
      # B8: fondo gris hasta el 100% o eje sobrio abajo; vacío, la línea de base de siempre (lamina_referencia_barra.R).
      list(name = "referencia_barra", label = "Barra de fondo", tipo_input = "choice", grupo = "estilo",
           choices = .args_referencia_barra(),
           descripcion = "Una barra gris hasta el 100 % detrás de cada barra, o la barra sola con un eje abajo. Sin elegir, sigue la barra de fondo del informe (Formato).")
    ), .args_graf_comunes())
  ),

  # Recetario p192–p194 (inventario de configuraciones, ítem 20): la pregunta filtro, lo que habilita y la subpregunta con
  # su propia base, unidas por una llave. Se arma en su tarjeta (FiltroSubpregunta en la pestaña Gráfico).
  p_filtro_subpregunta = list(
    titulo_humano = "Pregunta filtro y subpregunta",
    descripcion   = "La pregunta que habilita otra y, al lado o debajo, la subpregunta con su propia base: sólo quienes dieron la respuesta que la abre. Una llave une lo que habilita con el título de la subpregunta.",
    icono_ui      = "GitBranch",
    categoria     = "distribution",
    blueprint     = "bars-grouped",   # sus dos gráficos son barras; el dibujo del editor es el de ellas
    requisito     = "Una pregunta filtro de respuesta única, las respuestas que habilitan la subpregunta y la subpregunta, de la misma base.",
    args = c(list(
      list(name = "var", label = "Pregunta filtro", tipo_input = "variable", grupo = "datos",
           descripcion = "La pregunta que decide quién responde la subpregunta (ej. ¿Ha participado en intercambios?)."),
      list(name = "habilita", label = "Respuestas que habilitan", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas del filtro que abren la subpregunta. Con varias, la llave las abraza."),
      list(name = "subpregunta", label = "Subpregunta", tipo_input = "variable", grupo = "datos",
           descripcion = "La pregunta que respondieron sólo quienes dieron una de esas respuestas; su base es la de ellos."),
      list(name = "grafico_sub", label = "Gráfico de la subpregunta", tipo_input = "choice", grupo = "datos", default = "barras",
           choices = list(list(value = "barras", label = "Barras"), list(value = "escala", label = "Escala al 100 %"))),
      list(name = "disposicion", label = "Disposición", tipo_input = "choice", grupo = "estilo", default = "costado",
           choices = list(list(value = "costado", label = "Al costado"), list(value = "abajo", label = "Abajo (filtro de dos respuestas)"))),
      # F1 (checklist-poblacion-y-filtro): el filtro como torta o dona, con un conector desde lo que habilita.
      list(name = "grafico_filtro", label = "Gráfico del filtro", tipo_input = "choice", grupo = "datos", default = "auto",
           choices = list(list(value = "auto", label = "Barras"), list(value = "torta", label = "Pie"), list(value = "dona", label = "Dona")),
           descripcion = "Sólo con un filtro de dos respuestas. Con pie o dona, lo que habilita queda hacia la subpregunta y un conector lo une a su título; va al costado.")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # MATRIZ DE CUADRANTES (G16, lámina 91 del recetario)
  # =========================================================================
  # Las preguntas de cada tema (`temas`: tema -> c(pregunta horizontal, pregunta vertical)) se eligen en su propia
  # tarjeta, como las de la brecha: no son un control de una línea.
  p_matriz_cuadrantes = list(
    titulo_humano = "Matriz de cuadrantes",
    descripcion   = "Cada tema es un punto con dos medidas que el estudio ya tiene —por ejemplo satisfacción e importancia, o docentes y estudiantes—; las líneas lo reparten en cuatro cuadrantes con nombre.",
    icono_ui      = "Grid2x2",
    categoria     = "comparison",
    blueprint     = "quadrant",
    args = c(list(
      list(name = "corte_x", label = "Respuestas que suman el eje horizontal", tipo_input = "codigos_list", grupo = "datos"),
      list(name = "corte_y", label = "Respuestas que suman el eje vertical", tipo_input = "codigos_list", grupo = "datos"),
      list(name = "eje_x", label = "Nombre del eje horizontal", tipo_input = "string", grupo = "textos", placeholder = "Satisfacción"),
      list(name = "eje_y", label = "Nombre del eje vertical", tipo_input = "string", grupo = "textos", placeholder = "Importancia"),
      list(name = "linea", label = "Dónde cortan las líneas", tipo_input = "choice", grupo = "valores", default = "promedio",
           choices = list(list(value = "promedio", label = "En el promedio de cada eje"), list(value = "valor", label = "En un valor"))),
      list(name = "linea_x", label = "Línea del eje horizontal (%)", tipo_input = "number", grupo = "valores", min = 0, max = 100, step = 1),
      list(name = "linea_y", label = "Línea del eje vertical (%)", tipo_input = "number", grupo = "valores", min = 0, max = 100, step = 1),
      list(name = "destacado", label = "Cuadrante destacado", tipo_input = "choice", grupo = "valores", default = "arriba_izq",
           choices = list(list(value = "arriba_izq", label = "Arriba a la izquierda"), list(value = "arriba_der", label = "Arriba a la derecha"),
                          list(value = "abajo_izq", label = "Abajo a la izquierda"), list(value = "abajo_der", label = "Abajo a la derecha"),
                          list(value = "ninguno", label = "Ninguno"))),
      # Acreditación (2026-12-20): Gonzalo prefiere la matriz sola y grande, con el insight escrito; la lista es opcional.
      list(name = "lista", label = "Lista del cuadrante destacado", tipo_input = "bool", grupo = "valores", default = FALSE)
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # LOLLIPOP (ranking)
  # =========================================================================
  p_lollipop = list(
    titulo_humano = "Lista ordenada",
    descripcion   = "Las respuestas de una pregunta, de la más a la menos mencionada, con una barra por respuesta.",
    icono_ui      = "ListOrdered",
    categoria     = "distribution",
    blueprint     = "lollipop",
    args = c(list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta cuyas opciones se ordenan de más a menos mencionada. Si es de opción múltiple, cada opción sale sobre las personas que respondieron y pueden sumar más de 100 %."),
      list(name = "excluir_opciones", label = "Excluir del denominador", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Retira estas categorías antes de calcular porcentajes; sí cambia el denominador."),
      list(name = "orden", label = "Orden", tipo_input = "choice", grupo = "estilo",
           default = "mayor_menor",
           choices = list(
             list(value = "mayor_menor", label = "Mayor a menor"),
             list(value = "menor_mayor", label = "Menor a mayor"),
             list(value = "declarado", label = "Orden del instrumento")
           ),
           descripcion = "Un ranking existe para responder cuál es el más mencionado; el orden del instrumento obliga a recorrerlo entero."),
      list(name = "top_n", label = "Conservar sólo las primeras", tipo_input = "number", grupo = "filtro",
           min = 1, max = 40, step = 1,
           descripcion = "Recorte sólo visual: no cambia el denominador. Vacío = todas; si se recorta, el pie declara N de M categorías."),
      list(name = "resaltar", label = "Categorías a destacar", tipo_input = "codigos_list", grupo = "estilo",
           descripcion = "Se dibujan con el color de énfasis, para señalar la que la lámina viene a comentar."),
      # Gonzalo (2026-10-23): el gris de «Prefiero no responder» es adicional, no la regla.
      list(name = "residuales_gris", label = "Residuales en gris", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Pinta de gris “Prefiero no responder”, “No sabe”, “Otros”…; apagado por defecto. Siguen al final de la lista, con o sin gris.")
    ), .args_dibujo_lista(), .args_rotulo_niveles(), .args_graf_comunes())
  ),

  # =========================================================================
  # RANKING de una pregunta de ordenamiento (tipo `rank` del formulario)
  # =========================================================================
  p_ranking = list(
    titulo_humano = "Ranking de una pregunta de ordenamiento",
    descripcion   = "Para preguntas donde cada persona ordena las opciones. Las opciones van de la primera a la última del ranking, con la parte que puso cada una en cada lugar, su posición promedio, la parte que la puso en primer lugar o cómo le va contra cada otra opción.",
    icono_ui      = "ListOrdered",
    categoria     = "distribution",
    blueprint     = "bars-stacked",
    args = c(list(
      list(name = "var", label = "Variable", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de ordenamiento. Cada persona cuenta una vez, aunque haya ordenado sólo algunas opciones."),
      list(name = "estilo", label = "Lectura", tipo_input = "choice", grupo = "estilo", default = "distribucion",
           choices = list(
             list(value = "distribucion", label = "Lugares de cada opción", hint = "Barra al 100 % con la parte que la puso en cada lugar y la posición promedio al lado."),
             list(value = "promedio", label = "Lugar en el eje", hint = "Un punto por opción en el eje de lugares; al lado, la parte que la puso en primer lugar."),
             list(value = "primeros", label = "Primeros lugares", hint = "La parte que la puso en primer lugar, o entre los primeros."),
             list(value = "mapa", label = "Mapa de lugares", hint = "Una celda por opción y lugar, más oscura cuanta más gente la puso ahí."),
             list(value = "pares", label = "Preferencia por pares", hint = "Qué parte puso cada opción antes que cada otra, y a cuántas les gana."),
             list(value = "dos_tonos", label = "Primer lugar y otros lugares", hint = "La barra en dos tonos: quienes la ubicaron primero y quienes la ubicaron en otro lugar.")
           ),
           descripcion = "Qué lectura del orden muestra la lámina. El orden de las opciones es el mismo en todas."),
      list(name = "centro", label = "Centro de los lugares", tipo_input = "choice", grupo = "estilo", default = "promedio",
           choices = list(
             list(value = "promedio", label = "Posición promedio", hint = "El promedio de los lugares, con un decimal (rango medio de Friedman)."),
             list(value = "mediana", label = "Posición mediana", hint = "El lugar en que la mitad de las personas la puso igual o más arriba, con la banda del primer al tercer cuartil.")
           ),
           descripcion = "Qué resume el lugar de cada opción en la columna y en el eje."),
      list(name = "cifra_derecha", label = "Columna de la derecha", tipo_input = "choice", grupo = "estilo", default = "auto",
           choices = list(
             list(value = "auto", label = "Según el ordenamiento", hint = "La posición de cada opción; si cada persona ordenó sólo algunas, qué parte la ubicó."),
             list(value = "centro", label = "Posición", hint = "La posición promedio o mediana, según el centro elegido."),
             list(value = "primeros", label = "Entre los primeros", hint = "La parte que la puso entre los primeros lugares; cuántos se elige en Lugares que suman.")
           ),
           descripcion = "Qué cifra va a la derecha de la barra o del mapa."),
      list(name = "primeros", label = "Lugares que suman", tipo_input = "number", grupo = "estilo", min = 1, max = 20, step = 1, default = 1,
           descripcion = "En Primeros lugares y en la columna Entre los primeros: 1 es el primer lugar; 3 suma los tres primeros. No pasa del número de lugares."),
      list(name = "excluir_opciones", label = "Dejar fuera", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Opciones que no entran al ranking. La base no cambia: sigue siendo quienes ordenaron."),
      list(name = "top_n", label = "Conservar sólo las primeras", tipo_input = "number", grupo = "filtro", min = 1, max = 40, step = 1,
           descripcion = "Recorte sólo visual. Vacío = todas; si se recorta, el pie lo dice."),
      list(name = "resaltar", label = "Opciones a destacar", tipo_input = "codigos_list", grupo = "estilo",
           descripcion = "Llevan su puesto en coral y el rótulo en negrita."),
      list(name = "realce", label = "Realce", tipo_input = "choice", grupo = "estilo", default = "insignias",
           choices = list(
             list(value = "insignias", label = "Puesto en azul", hint = "El puesto de las primeras en azul lleno y su rótulo en negrita."),
             list(value = "coral", label = "Puesto en coral", hint = "El puesto de las primeras en coral y su rótulo en negrita."),
             list(value = "llave", label = "Llave con su rótulo", hint = "Una llave a la izquierda de las primeras, con su rótulo arriba."),
             list(value = "contorno", label = "Contorno de la barra", hint = "Un filo azul alrededor de la barra de las primeras."),
             list(value = "banda", label = "Tarjeta detrás", hint = "Un fondo blanco detrás de las primeras filas."),
             list(value = "filete", label = "Filete bajo las primeras", hint = "Una línea punteada después de la última realzada."),
             list(value = "ninguno", label = "Sin realce", hint = "Todas las filas iguales.")
           ),
           descripcion = "Marca de las primeras opciones del ranking. Las demás quedan como están."),
      list(name = "realce_n", label = "Cuántas se realzan", tipo_input = "number", grupo = "estilo", min = 1, max = 10, step = 1, default = 3,
           descripcion = "De partida, las tres primeras."),
      list(name = "mostrar_sin_ubicar", label = "Mostrar quienes no la ubicaron", tipo_input = "bool", grupo = "estilo", default = TRUE,
           descripcion = "Cuando cada persona ordena sólo algunas opciones, la barra termina con la parte que no ubicó la opción, en gris."),
      list(name = "encabezado_primero", label = "Encabezado del primer lugar", tipo_input = "string", grupo = "textos", placeholder = "En primer lugar",
           descripcion = "Texto sobre la primera columna de porcentajes. Vacío: En primer lugar."),
      list(name = "mostrar_total", label = "Columna de cualquier lugar", tipo_input = "bool", grupo = "estilo", default = TRUE,
           descripcion = "Segunda columna: la parte que ubicó la opción en cualquiera de los lugares. No sale si todas las personas ordenaron todas las opciones."),
      list(name = "encabezado_total", label = "Encabezado de cualquier lugar", tipo_input = "string", grupo = "textos", placeholder = "En cualquier lugar",
           descripcion = "Texto sobre la segunda columna de porcentajes. Vacío: En cualquier lugar."),
      list(name = "rotulo_otro_lugar", label = "Leyenda de los otros lugares", tipo_input = "string", grupo = "textos", placeholder = "En otro lugar",
           descripcion = "Vacío: En otro lugar."),
      list(name = "rotulo_sin_ubicar", label = "Leyenda de quienes no la ubicaron", tipo_input = "string", grupo = "textos", placeholder = "No la ubicó",
           descripcion = "Vacío: No la ubicó.")
    ), .args_graf_comunes())
  ),

  p_serie_temporal = list(
    titulo_humano = "Serie temporal",
    descripcion   = "Un indicador a lo largo de varias mediciones, una base por periodo. Un periodo sin datos queda como hueco: la línea no lo salta.",
    icono_ui      = "TrendingUp",
    categoria     = "comparison",
    blueprint     = "line-series",
    requisito     = "Cada tema necesita su pregunta en todas las mediciones: la pregunta de cada medición se elige y la matriz de equivalencias sugiere la equivalente. Un periodo sin datos no se inventa.",
    args = c(list(
      # L10-7 (bandeja CCSS, 2026-10-24): la evolución también por los niveles de una pregunta ordinal de la misma base.
      list(name = "cruce", label = "Evolución por los niveles de", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Opcional. Pregunta ordinal de la misma base (ej. nivel curricular): un punto por nivel, en el orden del instrumento. Vacía, un punto por medición (base)."),
      list(name = "grupos", label = "Niveles que se muestran", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Opcional, con un cruce. Los códigos del cruce en el orden del eje; vacío, todos los que tienen respuestas."),
      # L10-9 (bandeja CCSS, 2026-10-24): la serie por nivel reemplaza a apiladas con letras; los cruces se muestran con su prueba.
      list(name = "mostrar_significancia", label = "Marcar diferencias significativas", tipo_input = "bool", grupo = "datos",
           default = FALSE,
           descripcion = "Con un cruce: agrega a cada punto la letra de los niveles a los que supera de forma significativa, con la misma prueba que usan las tablas de cruces. La nota de la prueba va sobre la base."),
      list(name = "significancia_alpha", label = "Nivel de significancia", tipo_input = "number", grupo = "datos",
           default = 0.05, min = 0.001, max = 0.2, step = 0.005,
           descripcion = "Umbral del contraste. 0.05 es el estándar; bajarlo exige diferencias más grandes para marcar."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada periodo. Se calcula con los filtros y la ponderación activos."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos",
           descripcion = "Se muestra como subtítulo. Ej. «% de acuerdo o total acuerdo»."),
      list(name = "orden_periodos", label = "Orden completo de periodos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Opcional. Todas las mediciones, una vez cada una, en el orden en que deben salir."),
      list(name = "mostrar_valores", label = "Mostrar cifras", tipo_input = "bool", grupo = "datos",
           default = TRUE,
           descripcion = "Escribe el porcentaje sobre cada punto. Cuando dos series se cruzan, una cifra pasa debajo del punto para no pisarse."),
      list(name = "max_series_con_cifras", label = "Máximo de series con cifras", tipo_input = "number", grupo = "valores",
           default = 5, min = 1, max = 12, step = 1,
           descripcion = "Límite visual del motor: por encima de este número las cifras se apagan solas, porque se pisarían entre sí. La lectura queda en la leyenda y el punto destacado."),
      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1),
      list(name = "destacar_ultimo", label = "Destacar el último punto", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Engrosa el marcador de la última ola, que es el dato que el lector busca primero."),
      list(name = "mostrar_puntos", label = "Mostrar puntos", tipo_input = "bool", grupo = "estilo",
           default = TRUE),
      list(name = "mostrar_leyenda", label = "Mostrar la leyenda", tipo_input = "bool", grupo = "valores", default = TRUE,
           descripcion = "La leyenda de las series, con tres o más mediciones."),   # O7c
      list(name = "colores_series", label = "Colores por serie", tipo_input = "series_colors", grupo = "estilo",
           descripcion = "Asigna un color a cada tema. Si está vacío, se usa la paleta Pulso."),
      list(name = "mostrar_grid_y", label = "Mostrar grilla horizontal", tipo_input = "bool", grupo = "estilo",
           default = TRUE),
      list(name = "limite_y", label = "Límite del eje Y", tipo_input = "number", grupo = "espacio",
           descripcion = "Vacío = automático. Fijarlo permite comparar dos láminas entre sí.")
    ), .args_graf_comunes())
  ),

  p_radar = list(
    titulo_humano = "Radar",
    descripcion   = "Gráfico radar (telaraña) sin tabla al costado. Ocupa todo el espacio disponible. Adecuado cuando la tabla va en otro espacio o no se necesita.",
    icono_ui      = "Radar",
    categoria     = "comparison",
    blueprint     = "radar",
    args = c(list(
      list(name = "modo",         label = "Qué compara el radar", tipo_input = "choice",         grupo = "datos",
           descripcion = "Decide qué es un eje y qué es una línea. Los campos de abajo cambian según lo elegido.",
           choices = list(
             list(value = "sm",  label = "Las opciones de una pregunta", hint = "Un eje por opción de una pregunta de selección múltiple."),
             list(value = "box", label = "Varias preguntas de la misma escala", hint = "Un eje por pregunta, cada una resumida por un corte (ej. Top-Two-Box)."),
             list(value = "publicos", label = "Los públicos del estudio", hint = "Una línea por base y un eje por tema: la pregunta de cada público se elige y la matriz de equivalencias sugiere la equivalente. Necesita bases separadas.")
           )),
      # `depende` deja que la UI muestre sólo lo que el modo elegido usa. Antes,
      # el modo se repetía en cada etiqueta —«Variable (modo Select múltiple)»—
      # y el analista veía tres juegos de campos de los que dos sobraban: la
      # etiqueta hacía de aviso porque el panel no sabía filtrar.
      list(name = "var",          label = "Pregunta",  tipo_input = "variable_opt",   grupo = "datos",
           depende = list(arg = "modo", valores = list("sm")),
           descripcion = "La pregunta de selección múltiple cuyas opciones serán los ejes del radar."),
      list(name = "vars",         label = "Preguntas",  tipo_input = "variables_list", grupo = "datos",
           depende = list(arg = "modo", valores = list("box", "publicos")),
           descripcion = "Varias preguntas que comparten escala, resumidas por cortes (ej. Top-Two-Box); entre públicos, cada tema con su pregunta en cada base. El radar pide de 5 a 8 criterios: entre públicos, con menos se dibuja como barras comparativas y se avisa."),
      list(name = "cruce",        label = "Variable de grupo",          tipo_input = "variable_opt",   grupo = "datos",
           depende = list(arg = "modo", valores = list("sm", "box")),
           descripcion = "Cada grupo de esta variable es una línea del radar."),

      # ---- Modo «Entre públicos» (ADR 0064) ----
      # Mismo dibujo, otra procedencia de las series: aquí cada serie es una
      # fuente del estudio, no un cruce dentro de una base. Los ejes se arman en
      # la lámina (enmienda al ADR 0103): eliges la pregunta de cada público y la
      # matriz de equivalencias sólo sugiere; el título de cada tema viaja en
      # `titulos_grupo` y es lo que se dibuja en el vértice.
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Códigos de la escala que cuentan como indicador. El porcentaje se calcula sobre las respuestas válidas, no sobre el total: un público con más no-respuesta saldría artificialmente bajo. Ej. '3,4' para el top-two-box de una escala cuyo 5 es 'sin información'."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Aparece como subtítulo del gráfico: «% De acuerdo + Totalmente de Acuerdo». Vacío = se arma con las etiquetas de los códigos elegidos."),
      list(name = "estilo", label = "Estilo", tipo_input = "choice", grupo = "datos",
           default = "comparativo",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Cómo se dibuja la telaraña: líneas por público, siluetas rellenas, o la vista de auditoría con la grilla visible para revisar la lectura del eje.",
           # Se derivan del catálogo del motor y no se copian a mano: un estilo
           # nuevo aparece en la UI sin tocar este archivo, y uno retirado deja
           # de ofrecerse.
           choices = function() .radar_mb_choices_ui()),
      list(name = "eje_min", label = "El eje arranca en (%)", tipo_input = "number", grupo = "datos",
           default = 0,
           min = 0, max = 99,
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Piso del eje radial. Con 0 es automático, como en el estándar: si los valores son altos, el eje arranca en el múltiplo de 5 bajo el más bajo y los anillos se rotulan, para que el acercamiento se vea. Un valor mayor fija el piso; si deja fuera un dato, baja solo hasta el valor más bajo en vez de recortarlo al centro."),
      list(name = "forma", label = "Forma del gráfico", tipo_input = "choice", grupo = "datos",
           default = "auto",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Qué se dibuja. Automática: radar con 5 a 8 criterios y, con menos, lo que se elija abajo. Líneas y puntos o barras comparativas se dibujan siempre, con cualquier número de criterios (hasta 8 se leen bien). Radar fuerza la telaraña aunque haya 3 o 4 criterios (queda como triángulo o rombo); con menos de 3 no se puede dibujar.",
           choices = list(list(value = "auto", label = "Automática: radar con 5 a 8 criterios"),
                          list(value = "puntos", label = "Líneas y puntos"), list(value = "radar", label = "Radar"),
                          list(value = "barras", label = "Barras comparativas"))),
      # Paleta y color del mapa de calor (Gonzalo, 2026-12-20; lamina_calor_paleta.R).
      list(name = "paleta_calor", label = "Paleta del mapa de calor", tipo_input = "choice", grupo = "estilo", via_overrides = TRUE,
           default = "azul",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Azul ordena de menos a más sin calificar las cifras. Likert va de naranja (lo más bajo) a verde (lo más alto), como una escala de acuerdo. Rige cuando el radar se dibuja como mapa de calor (más de 5 públicos).",
           choices = list(list(value = "azul", label = "Azul"), list(value = "likert", label = "Likert, de naranja a verde"))),
      list(name = "color_calor", label = "Color de las celdas", tipo_input = "choice", grupo = "estilo", via_overrides = TRUE,
           default = "continuo",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Continuo: cada celda con el tono exacto de su cifra, y la escala como franja degradada. Por tramos: cinco tonos, uno por cada quinto del rango. Rige cuando el radar se dibuja como mapa de calor (más de 5 públicos).",
           choices = list(list(value = "continuo", label = "Continuo"), list(value = "tramos", label = "Por tramos"))),
      list(name = "fallback_pocos", label = "Con menos de 5 criterios", tipo_input = "choice", grupo = "datos",
           default = "puntos",
           descripcion = "Un radar con menos de 5 criterios no se lee bien. Por defecto se dibuja como líneas y puntos comparativos; también se pueden pedir barras comparativas. Solo rige con la forma Automática y menos de 5 criterios: no cambia los radares de 5 criterios o más ni una forma elegida en \"Forma del gráfico\".",
           depende = list(arg = "modo", valores = list("publicos")),
           choices = list(list(value = "puntos", label = "Líneas y puntos"), list(value = "barras", label = "Barras comparativas"))),
      list(name = "eje_pocos", label = "Eje del gráfico de líneas y puntos", tipo_input = "choice", grupo = "datos",
           default = "auto",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Eje del gráfico de líneas y puntos (con menos de 5 criterios, o con la forma Líneas y puntos). Por defecto se acerca a los datos; elige 0–100 % para verlo completo o fija un rango. No cambia los radares.",
           choices = list(list(value = "auto", label = "Acercado a los datos"), list(value = "0-100", label = "0–100 %"),
                          list(value = "personalizado", label = "Personalizado"))),
      list(name = "eje_pocos_min", label = "Eje de líneas y puntos: desde (%)", tipo_input = "number", grupo = "datos",
           min = 0, max = 99,
           depende = list(arg = "eje_pocos", valores = list("personalizado")),
           descripcion = "Mínimo del eje personalizado; debe ser menor que el máximo. Si deja fuera un dato, el eje se ensancha."),
      list(name = "eje_pocos_max", label = "Eje de líneas y puntos: hasta (%)", tipo_input = "number", grupo = "datos",
           min = 1, max = 100,
           depende = list(arg = "eje_pocos", valores = list("personalizado")),
           descripcion = "Máximo del eje personalizado; no puede pasar de 100."),
      list(name = "tabla", label = "Tabla de datos", tipo_input = "choice", grupo = "datos",
           default = "auto",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Da la cifra exacta de cada celda: lo que reporta el indicador, un criterio por fila y un público por columna. Automática: junto al radar y a las líneas y puntos; con barras, no. Sí: en cualquiera de las tres formas; en el PPT va al costado del gráfico y, si no cabe, debajo (y si tampoco, se omite, y se avisa). No: nunca. El Word sigue esta misma opción salvo que la cambies en «Tabla encima de la figura en el Word».",
           choices = list(list(value = "auto", label = "Automática: radar y líneas y puntos"),
                          list(value = "si", label = "Sí, en cualquier forma"), list(value = "no", label = "No"))),
      # Heredada: `tabla` la reemplaza (TRUE -> auto, FALSE -> no). Se migra al abrir el plan (graficos_radar_tabla.R).
      list(name = "mostrar_tabla", label = "Tabla al costado", tipo_input = "bool", grupo = "datos",
           default = TRUE, heredado = TRUE,
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "(Heredado: ahora es la opción «Tabla de datos».) TRUE equivale a Automática y FALSE a No."),
      # Solo el Word la lee: tabla nativa de Word, centrada y encima de la figura. No hereda `tabla`.
      list(name = "word_tabla", label = "Tabla encima de la figura en el Word", tipo_input = "bool", grupo = "word",
           default = FALSE,
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Pone en el Word una tabla nativa con las cifras del indicador, centrada y encima del gráfico. Marcada va siempre; sin marcar sigue a «Tabla de datos» (con «No» no va en ninguno). La lámina del PPT no cambia."),
      list(name = "tabla_titulo", label = "Encabezado de la primera columna", tipo_input = "string", grupo = "datos",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Lo escribe el analista (por ejemplo, «TOP TWO BOX»). Vacío, la celda queda vacía y el informe avisa."),
      list(name = "tabla_encabezados", label = "Nombres de las columnas", tipo_input = "base_labels", grupo = "datos",
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Una caja por base del estudio. Lo que dejes vacío conserva el nombre técnico con el que llega («docentes», «egresados»)."),
      list(name = "tabla_ancho_tema", label = "Ancho de la primera columna (%)", tipo_input = "number", grupo = "datos",
           min = 20, max = 80,
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "Vacío = lo que pida el contenido, que con un encabezado largo desbalancea la tabla. Con un valor, la primera columna toma ese porcentaje y las demás se reparten el resto en partes iguales."),
      list(name = "tabla_proporcion", label = "Ancho de la tabla frente al radar", tipo_input = "number", grupo = "datos",
           min = 0.3, max = 3, step = 0.1,
           depende = list(arg = "modo", valores = list("publicos")),
           descripcion = "1 deja el reparto por defecto. Súbelo cuando la tabla tenga muchas columnas; bájalo cuando el radar sea lo que hay que mirar."),
      list(name = "margen_etiquetas", label = "Aire para las etiquetas de los ejes", tipo_input = "number", grupo = "datos",
           min = 1, max = 2, step = 0.05,
           descripcion = "Holgura del panel, de 1 a 2. Súbela si la etiqueta de un eje se corta o llega a la tabla; el radar se dibuja un poco más chico. Vacío = automática según el largo de las etiquetas laterales (1,18 o más con cuatro o cinco ejes). Rige en la ruta anterior del radar; la lámina nativa la ajusta sola."),

      list(name = "top_n",        label = "Top N",                tipo_input = "number",         grupo = "filtro",
           descripcion = "Cantidad máxima de categorías a mostrar. Si vacío, se muestran todas."),
      list(name = "sm_omit_codes",label = "Códigos a omitir",     tipo_input = "codigos_list",   grupo = "filtro",
           descripcion = "Códigos de respuesta que no queremos en el radar (ej. 88=No sabe, 90=No aplica)."),
      list(name = "sm_omit_na",   label = "Omitir NA",            tipo_input = "bool",           grupo = "filtro",
           descripcion = "Excluir casos con respuesta vacía."),
      # Estos dos valen para los TRES modos y por eso no llevan `depende`. Y van
      # en «datos» y no en «valores»: el inspector renderiza el slot de
      # graficador con `mode="data"`, asi que un arg fuera de ese grupo se sirve
      # pero no tiene donde salir en la UI.
      list(name = "mostrar_valores", label = "Números en los vértices", tipo_input = "bool", grupo = "datos",
           default = FALSE,
           descripcion = "Escribe el porcentaje sobre cada vértice, del color de su serie. Con muchas series y valores parecidos los números se montan; ahí la tabla lee mejor."),
      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "datos",
           default = 0,
           min = 0, max = 3,
           descripcion = "0 muestra enteros. En el modo Entre públicos manda también sobre la tabla, para que la cifra del vértice y la de la celda sean la misma."),
      list(name = "valores_umbral_pct", label = "Umbral de valores (%)", tipo_input = "number", grupo = "valores",
           default = 3, unidad = "%",
           descripcion = "Los vértices por debajo de este porcentaje no se etiquetan — evita el amontonamiento con muchos ejes de valores chicos. 0 etiqueta todos.")
    ), .args_graf_comunes())
  ),

  p_tabla = list(
    titulo_humano = "Tabla",
    descripcion   = "Tabla de Top-Two-Box (o indicadores agregados) sin el radar al costado. Útil para acompañar un radar colocado en otro slot, o como resumen ejecutivo suelto.",
    icono_ui      = "Table",
    categoria     = "comparison",
    blueprint     = "table",
    args = c(list(
      list(name = "modo",         label = "Qué resume la tabla",  tipo_input = "choice",         grupo = "datos",
           choices = list(
             list(value = "sm",  label = "Las opciones de una pregunta", hint = "Una fila por opción de una pregunta de selección múltiple."),
             list(value = "box", label = "Varias preguntas de la misma escala", hint = "Una fila por pregunta, resumida por un corte (ej. Top-Two-Box).")
           )),
      list(name = "var",          label = "Pregunta",  tipo_input = "variable_opt",   grupo = "datos",
           depende = list(arg = "modo", valores = list("sm")),
           descripcion = "La pregunta de selección múltiple cuyas opciones serán las filas de la tabla."),
      list(name = "vars",         label = "Preguntas",  tipo_input = "variables_list", grupo = "datos",
           depende = list(arg = "modo", valores = list("box")),
           descripcion = "Varias preguntas que comparten escala, resumidas por cortes (ej. Top-Two-Box)."),
      list(name = "cruce",        label = "Variable de grupo",          tipo_input = "variable_opt",   grupo = "datos",
           descripcion = "Cada grupo de esta variable es una columna de la tabla."),
      list(name = "titulo_tabla", label = "Título de la tabla",   tipo_input = "string",         grupo = "textos"),
      list(name = "top_n",        label = "Top N",                tipo_input = "number",         grupo = "filtro"),
      list(name = "sm_omit_codes",label = "Códigos a omitir",     tipo_input = "codigos_list",   grupo = "filtro"),
      list(name = "sm_omit_na",   label = "Omitir NA",            tipo_input = "bool",           grupo = "filtro"),
      list(name = "umbral_rojo_pct", label = "Umbral de resaltado en rojo", tipo_input = "number", grupo = "semaforo",
           default = 60,
           descripcion = "Valores bajo este umbral (%) se resaltan en rojo. Pensado para T2B de satisfacción; usa 0 para desactivar la regla (ej. tablas de uso o menciones).")
    ), .args_graf_comunes())
  ),

  # ADR 0137 (decisión 1 de Gonzalo): la variante pregunta × cruce del heatmap de dimensiones como tipo propio
  # (graficos_heatmap_cruce.R). Las cifras son las de L10-6 y L10-10 de CCSS Perfil.
  p_heatmap_cruce = list(
    titulo_humano = "Mapa de calor por cruce",
    descripcion   = "Tabla de calor de una pregunta por los grupos de otra: el Total y cada grupo en las filas, las opciones en las columnas; cada fila suma 100 %.",
    icono_ui      = "LayoutGrid",
    categoria     = "comparison",
    blueprint     = "dimension-heatmap",
    args = c(list(
      list(name = "var",   label = "Pregunta", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de respuesta única: sus opciones van en las columnas, en el orden del instrumento."),
      list(name = "cruce", label = "Cruce",    tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta de respuesta única de la misma base: sus grupos van en las filas, después del Total."),
      # `via_overrides`: `p_heatmap_cruce()` los lee de `overrides` (graficos_heatmap_top2box.R).
      list(name = "top2box", label = "Columna Top Two Box", tipo_input = "bool", grupo = "valores", via_overrides = TRUE,
           descripcion = "Vacío: encendida si la escala es ordinal de cuatro o más puntos. Suma las categorías de \"Categorías del Top 2 Box\"; sin ellas se omite y se avisa."),
      list(name = "top2box_labels", label = "Categorías del Top 2 Box", tipo_input = "categorias_escala", grupo = "valores",
           via_overrides = TRUE, ejemplo = "ej. De acuerdo, Totalmente de acuerdo",
           descripcion = "Qué categorías suman al Top 2 Box, por su nombre exacto tal como aparece en la escala."),
      .arg_color_top_two_box(),
      # Paleta y color del mapa de calor (Gonzalo, 2026-12-20; lamina_calor_paleta.R).
      list(name = "paleta_calor", label = "Paleta del mapa de calor", tipo_input = "choice", grupo = "estilo", via_overrides = TRUE,
           default = "azul",
           descripcion = "Azul ordena de menos a más sin calificar las cifras. Likert va de naranja (lo más bajo) a verde (lo más alto), como una escala de acuerdo.",
           choices = list(list(value = "azul", label = "Azul"), list(value = "likert", label = "Likert, de naranja a verde"))),
      list(name = "color_calor", label = "Color de las celdas", tipo_input = "choice", grupo = "estilo", via_overrides = TRUE,
           default = "continuo",
           descripcion = "Continuo: cada celda con el tono exacto de su cifra, y la escala como franja degradada. Por tramos: cinco tonos, uno por cada quinto del rango.",
           choices = list(list(value = "continuo", label = "Continuo"), list(value = "tramos", label = "Por tramos")))
    ), .args_graf_comunes())
  ),

  # Lámina «total arriba y protagonista abajo», variante 05 (Gonzalo, 2026-11-04): graficos_lineas_nivel.R,
  # lamina_total_y_cruce.R y lamina_lineas_nivel.R.
  p_lineas_nivel = list(
    titulo_humano = "Total y línea por nivel",
    descripcion   = "Arriba, el total de la pregunta en una franja. Abajo, una línea por serie con un punto por nivel (nivel curricular, ciclo, grupo de edad). Cada nivel que se aparta del resto lleva su marca, y cada serie que crece o baja con el nivel lleva su aviso, con la regla de diferencias del estudio.",
    icono_ui      = "TrendingUp",
    categoria     = "comparison",
    blueprint     = "line-series",
    args = c(list(
      list(name = "var", label = "Pregunta", tipo_input = "variable", grupo = "datos",
           descripcion = "La pregunta que se muestra en el total y en las líneas."),
      list(name = "cruce", label = "Niveles del eje", tipo_input = "variable", grupo = "datos",
           descripcion = "Pregunta con niveles ordenados (ej. nivel curricular). Un punto por nivel, de menor a mayor."),
      list(name = "series", label = "Líneas", tipo_input = "partes", grupo = "datos",
           descripcion = "Una lista de líneas, hasta tres. Cada una tiene su rótulo y las respuestas de la pregunta que cuentan. Una línea puede sumar una segunda pregunta (ej. «trabaja y lo hace medio tiempo o más»). Todas se calculan sobre todos los casos de cada nivel."),
      list(name = "total_arriba", label = "Total arriba", tipo_input = "bool", grupo = "datos", default = TRUE,
           descripcion = "Muestra arriba la franja con el total de la pregunta."),
      list(name = "segmentos_total", label = "Partes del total", tipo_input = "partes", grupo = "datos",
           descripcion = "Cómo se parte la franja del total, con la misma forma que las líneas. Vacío: si las líneas van una dentro de otra, la interior, lo que falta para la exterior y el resto; si no, una parte por respuesta."),
      list(name = "mostrar_significancia", label = "Marcar diferencias", tipo_input = "bool", grupo = "datos", default = TRUE,
           descripcion = "Marca el nivel que se aparta del resto y avisa si la línea crece o baja con el nivel, con la regla de diferencias del estudio."),
      list(name = "grupos", label = "Niveles que se muestran", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Opcional. Los códigos de los niveles que entran al eje; vacío, todos los que tienen casos."),
      list(name = "titulo_seccion", label = "Título de las líneas", tipo_input = "string", grupo = "textos",
           descripcion = "Texto sobre las líneas. Ej. «Según nivel curricular»."),
      list(name = "rotulo_total", label = "Título del total", tipo_input = "string", grupo = "textos",
           descripcion = "Texto sobre la franja del total. Ej. «Total de estudiantes»."),
      list(name = "publico", label = "Cómo se nombran los casos", tipo_input = "string", grupo = "textos",
           descripcion = "Va bajo cada nivel con su número. Ej. «estudiantes» escribe «119 estudiantes»."),
      list(name = "nombre_nivel", label = "Qué crece", tipo_input = "string", grupo = "textos",
           descripcion = "La palabra del aviso de cada línea. Ej. «nivel» escribe «Crece con el nivel»."),
      list(name = "lectura", label = "Lectura al margen", tipo_input = "textarea", grupo = "textos",
           descripcion = "Texto en gris a la derecha, sin marcas. Sirve para un análisis complementario."),
      list(name = "leyenda_series", label = "Leyenda de las líneas", tipo_input = "choice", grupo = "textos", default = "abajo",
           choices = list(list(value = "abajo", label = "Abajo"), list(value = "derecha", label = "A la derecha")),
           descripcion = "Abajo, centrada, con el gráfico a todo el ancho; o a la derecha, junto a la lectura."),
      list(name = "mostrar_tendencia", label = "Aviso de tendencia", tipo_input = "bool", grupo = "datos", default = TRUE,
           descripcion = "Recuadro que dice si la línea crece o baja con el nivel. Apagado, quedan solo las marcas de cada nivel."),
      list(name = "rotular_bandas", label = "Rótulo de la banda entre líneas", tipo_input = "bool", grupo = "textos", default = TRUE,
           descripcion = "Texto en gris dentro de la banda sombreada entre dos líneas. Apagado, la banda va sin rótulo."),
      list(name = "leyenda_simbolos", label = "Explicar los símbolos", tipo_input = "bool", grupo = "textos", default = TRUE,
           descripcion = "Línea al pie del gráfico que explica las marcas. Apagada, se explican en la base o en «Cómo leer».")
    ), .args_graf_comunes())
  ),

  # =========================================================================
  # SÍNTESIS (decisión D3 del revamp de Gráficos): patrones entre preguntas y públicos, opcionales y sobrios.
  # Nombres del dibujo, no del propósito (graficos_sintesis_plan.R, graficador_sintesis.R).
  # =========================================================================
  p_sintesis_premisas = list(
    titulo_humano = "Premisas ordenadas",
    descripcion   = "Una barra horizontal por pregunta con su porcentaje, ordenadas. Con varios públicos o grupos, un panel para cada uno con las preguntas en las mismas filas.",
    icono_ui      = "ArrowUpDown",
    categoria     = "comparison",
    blueprint     = "bars-categorical",
    requisito     = "Las preguntas de escala de uno o más públicos (base$* toma todas las de una base) y las respuestas que suman el indicador. Para preguntas de Sí o No, el indicador es la respuesta Sí.",
    args = c(list(
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Preguntas de escala o de Sí o No; base$* toma todas las de escala de una base. Cada base es un público."),
      list(name = "cruce", label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Pregunta que divide a una base en los grupos que se comparan. Vacía, cada base es un público."),
      list(name = "grupos", label = "Grupos que se comparan", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Los códigos de los grupos, en su orden. Vacío, todos los que tienen casos."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada pregunta (ej. De acuerdo y Totalmente de acuerdo)."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      list(name = "orden", label = "Orden de las filas", tipo_input = "choice", grupo = "datos", default = "mayor",
           choices = list(list(value = "mayor", label = "Mayor a menor"), list(value = "menor", label = "Menor a mayor"),
                          list(value = "declarado", label = "Orden declarado")),
           descripcion = "Por la cifra del primer público o por el promedio, según la cifra que ordena."),
      list(name = "orden_por", label = "Cifra que ordena", tipo_input = "choice", grupo = "datos", default = "primero",
           choices = list(list(value = "primero", label = "La del primer público"), list(value = "promedio", label = "El promedio de los públicos")),
           descripcion = "Con varios públicos, las filas siguen el mismo orden en todos los paneles.")
    ), .args_comparacion(.CGR_OPCIONES_PREMISAS), .args_graf_comunes())
  ),
  p_sintesis_calor = list(
    titulo_humano = "Mapa de calor",
    descripcion   = "Preguntas en filas y públicos o grupos en columnas. Cada celda lleva su porcentaje y su tono. La paleta, la escala del color, las filas y los textos se eligen.",
    icono_ui      = "LayoutGrid",
    categoria     = "comparison",
    blueprint     = "dimension-heatmap",
    requisito     = "Las preguntas de escala de uno o más públicos (base$* toma todas las de una base) y las respuestas que suman el indicador.",
    args = c(list(
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Preguntas de escala; base$* toma todas las de una base. Cada base es un público."),
      list(name = "cruce", label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Pregunta que divide a una base en los grupos que se comparan. Vacía, cada base es un público."),
      list(name = "grupos", label = "Grupos que se comparan", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Los códigos de los grupos, en su orden. Vacío, todos los que tienen casos."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada pregunta (ej. De acuerdo y Totalmente de acuerdo)."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      list(name = "orden", label = "Orden de las filas", tipo_input = "choice", grupo = "datos", default = "mayor",
           choices = list(list(value = "mayor", label = "Mayor a menor"), list(value = "menor", label = "Menor a mayor"),
                          list(value = "diferencia", label = "Por diferencia", hint = "Arriba, la pregunta donde más se apartan el público más alto y el más bajo."),
                          list(value = "declarado", label = "Orden declarado")),
           descripcion = "Por el promedio de los públicos.")
    ), .args_comparacion(.CGR_OPCIONES_CALOR), .args_graf_comunes())
  ),
  p_sintesis_columnas = list(
    titulo_humano = "Respuestas en columnas",
    descripcion   = "Una pregunta de escala con una columna por respuesta y un panel por público o por grupo, con los mismos colores y cifras de la barra apilada.",
    icono_ui      = "BarChart3",
    categoria     = "comparison",
    blueprint     = "bars-categorical",
    requisito     = "La misma pregunta de escala en uno a cinco públicos, o una pregunta y la que divide a su base en grupos.",
    args = c(list(
      list(name = "vars", label = "Pregunta de cada público", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Una pregunta por público, en el orden de los paneles."),
      list(name = "cruce", label = "Variable de grupo", tipo_input = "variable_opt", grupo = "datos",
           descripcion = "Pregunta que divide a una base en los grupos que se comparan. Vacía, cada base es un público."),
      list(name = "grupos", label = "Grupos que se comparan", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Los códigos de los grupos, en su orden. Vacío, todos los que tienen casos."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Respuestas que suman la cifra bajo cada panel. Vacío, sin esa cifra.")
    ), .args_comparacion(.CGR_OPCIONES_COLUMNAS), .args_graf_comunes())
  ),
  p_sintesis_puntos = list(
    titulo_humano = "Puntos por grupo",
    descripcion   = "Preguntas en filas y un punto por público en el eje de 0 a 100 %, con la leyenda de los públicos abajo.",
    icono_ui      = "CircleDot",
    categoria     = "comparison",
    blueprint     = "comparison-dots",
    requisito     = "Las preguntas de escala de dos o más públicos (base$* toma todas las de una base) y las respuestas que suman el indicador.",
    args = c(list(
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Preguntas de escala; base$* toma todas las de una base. Cada base es un público."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada pregunta (ej. De acuerdo y Totalmente de acuerdo)."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      list(name = "orden", label = "Orden de las filas", tipo_input = "choice", grupo = "datos", default = "mayor",
           choices = list(list(value = "mayor", label = "Mayor a menor"), list(value = "menor", label = "Menor a mayor"),
                          list(value = "declarado", label = "Orden declarado")),
           descripcion = "Por el promedio de los públicos.")
    ), .args_graf_comunes())
  ),
  p_sintesis_pendiente = list(
    titulo_humano = "Pendiente entre mediciones",
    descripcion   = "Una línea por pregunta entre dos mediciones, con la cifra de cada una a los lados y el rótulo de la pregunta a la derecha.",
    icono_ui      = "TrendingUp",
    categoria     = "comparison",
    blueprint     = "line-series",
    requisito     = "Dos bases con las mismas preguntas de escala (la primera es la medición anterior), o una base y las cifras escritas de la medición anterior.",
    args = c(list(
      list(name = "vars", label = "Preguntas", tipo_input = "variables_list", grupo = "datos",
           descripcion = "Preguntas de escala; base$* toma todas las de una base. Cada base es una medición: la primera, la anterior."),
      list(name = "corte", label = "Indicador", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje de cada pregunta (ej. De acuerdo y Totalmente de acuerdo)."),
      list(name = "corte_etiqueta", label = "Nombre del indicador", tipo_input = "string", grupo = "datos"),
      list(name = "orden", label = "Orden de las filas", tipo_input = "choice", grupo = "datos", default = "mayor",
           choices = list(list(value = "mayor", label = "Mayor a menor"), list(value = "menor", label = "Menor a mayor"),
                          list(value = "declarado", label = "Orden declarado")),
           descripcion = "Por la cifra de la medición actual."),
      list(name = "anterior", label = "Cifras de la medición anterior", tipo_input = "textarea", grupo = "datos",
           descripcion = "Para usar una sola base: una pregunta por línea, con su nombre en el formulario y su cifra (ej. p1: 52). Vacío: la medición anterior es la primera base."),
      list(name = "etiqueta_anterior", label = "Nombre de la medición anterior", tipo_input = "string", grupo = "textos",
           descripcion = "Va sobre la columna izquierda (ej. 2024). Vacío: el nombre de la base."),
      list(name = "etiqueta_actual", label = "Nombre de la medición actual", tipo_input = "string", grupo = "textos",
           descripcion = "Va sobre la columna derecha (ej. 2025). Vacío: el nombre de la base.")
    ), .args_graf_comunes())
  ),
  # ADR 0171 (graficos_mediciones_plan.R)
  p_sintesis_anios = list(
    titulo_humano = "Resultado por medición",
    descripcion   = "Una columna por medición y un panel por público, con el resultado actual en azul y los anteriores en un tono claro.",
    icono_ui      = "BarChart3",
    categoria     = "comparison",
    blueprint     = "bars-categorical",
    requisito     = "Una pregunta con resultados de una o más mediciones anteriores, que se agregan en Informe, Mediciones anteriores.",
    sin_filtros   = TRUE,   # las cifras anteriores son de todos los casos de cada público
    args = c(list(
      list(name = "vars", label = "Pregunta", tipo_input = "variables_list", grupo = "datos",
           descripcion = "La pregunta que se compara. Con un solo público van varias preguntas, una por panel."),
      list(name = "corte", label = "Respuestas que suman", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Las respuestas que suman el porcentaje, las mismas de Mediciones anteriores. En una pregunta que admite varias respuestas no se suman: cada una lleva su panel."),
      list(name = "publicos", label = "Públicos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Los públicos que llevan panel. Vacío: los que muestra Mediciones anteriores. Con varias preguntas o respuestas va uno solo."),
      list(name = "corte_etiqueta", label = "Nombre de la suma en el pie", tipo_input = "string", grupo = "datos"),
      list(name = "espacios_vacios", label = "Espacio de las mediciones sin cifra", tipo_input = "bool", grupo = "datos", default = TRUE,
           descripcion = "Apagado, la medición que ningún público tiene no ocupa lugar."),
      list(name = "casos_medicion", label = "Casos de cada medición", tipo_input = "bool", grupo = "datos", default = FALSE,
           descripcion = "Los casos van bajo cada año, en lugar de los de la medición actual bajo el público."),
      list(name = "nota_mediciones", label = "Nota sobre las mediciones", tipo_input = "bool", grupo = "textos", default = TRUE,
           descripcion = "El pie dice los casos de cada medición, cuál no se compara y la causa registrada."),
      list(name = "texto_nota_mediciones", label = "Texto de la nota", tipo_input = "string", grupo = "textos",
           descripcion = "Reemplaza la nota del pie. Vacío: los casos y la causa registrada."),
      list(name = "rotulo_panel", label = "Encabezado del panel", tipo_input = "string", grupo = "textos",
           descripcion = "Solo con un público. Vacío: el nombre del público, y ninguno si es el total del estudio."),
      list(name = "texto_sin_dato", label = "Texto donde falta la cifra", tipo_input = "string", grupo = "textos", descripcion = "Vacío: Sin dato."),
      list(name = "texto_no_compara", label = "Texto donde no se compara", tipo_input = "string", grupo = "textos", descripcion = "Vacío: No se compara.")
    ), .args_comparacion(.CGR_OPCIONES_MEDICIONES, pocos_casos = list(label = "Mediciones con pocos casos", descripcion = "En gris o sin cifra, el pie lo dice.")), Filter(function(a) !identical(a$name, "filtros"), .args_graf_comunes()))
  )
)

.GRAFICADORES_META <- c(.GRAFICADORES_META, .graficos_fichas_publico(.args_graf_comunes()))   # graficos_fichas_publico.R

# Familia del selector "Tipo de gráfico" (la de su forma, graficos_formas.R) y salida de la lámina (K4, plan F6 §5.2). La salida se
# verificó contra el motor el 2026-10-10 (`.lam_compositor_aplica` y el clasificador de la vista previa) y la contrasta
# test-graficos-metadata-editor.R: «nativa» = piezas del recetario (puede caer a la ruta anterior si no cabe, lo dice
# la condición); «marco» = lámina del recetario con el dibujo ggplot adentro; «ruta_anterior» = sin pieza del recetario.
.GRAFICOS_FAMILIAS_EDITOR <- .GRAFICOS_FAMILIAS_FORMA   # G15 (19-12): familias por forma, graficos_formas.R
.GRAFICOS_SALIDA_EDITOR <- list(
  p_barras_agrupadas = list("comparadas", "nativa", condicion = "Con variable de grupo (dos o más series) va en piezas nativas si las barras caben en la lámina; si no, sale por la ruta anterior."),
  p_barras_categoricas = list("barras", "nativa", condicion = "Si los rótulos no caben ni en columnas ni en barras, sale por la ruta anterior."),
  p_dicotomica = list("barras", "nativa", condicion = "Sólo con dos opciones; con más, sale como barras categóricas."),
  p_barras_apiladas = list("barras_100", "nativa"),
  p_barras_multiapiladas = list("barras_100", "nativa", condicion = "Los bloques que no caben se reparten en láminas \"(cont.)\"."),
  p_nube_palabras = list("abiertas", "nativa", condicion = "Sin el ranking de palabras, la nube va sola en su lámina."),   # G11: lámina 101 del diseño
  p_citas = list("abiertas", "nativa", condicion = "Sin citas aprobadas sale como borrador y lo dice en la lámina."),   # TXT-4; O3b: en el selector con sus candidatas (GET /api/graficos/citas-candidatas)
  p_mapa_cobertura_territorial = list("mapa", "nativa", condicion = "Si el mapa no cabe en la lámina, sale por la ruta anterior.",
                                      en_selector = FALSE),  # 19-12: la cobertura del operativo pasa a Monitoreo (frente de mapas)
  p_pie = list("barras", "nativa", condicion = "Sólo con dos o tres porciones; con más, sale por la ruta anterior."),
  p_donut = list("barras", "nativa", condicion = "Sólo con dos porciones y sus frecuencias; si no, sale por la ruta anterior."),
  p_numerico = list("distribuciones", "nativa"),
  p_histograma = list("distribuciones", "nativa", condicion = "Hasta 30 valores distintos; con más, sale por la ruta anterior."),
  p_boxplot = list("distribuciones", "nativa"),
  p_media_rango = list("distribuciones", "nativa"),
  p_barras_divergentes = list("barras_100", "nativa"),
  p_puntos_comparativos = list("comparadas", "nativa", condicion = "Sale como lista de barras. Si los rótulos no caben, sale como imagen."),
  p_mapa_resultado_distrital = list("mapa", "nativa", condicion = "Si el mapa no cabe en la lámina, sale por la ruta anterior."),
  p_mapa_distribucion = list("mapa", "nativa"),
  p_cifra = list("distribuciones", "nativa", condicion = "Va en las ranuras de cifra; en una ranura de gráfico sale por la ruta anterior."),
  p_barras_indicadores = list("comparadas", "nativa", condicion = "Si los rótulos no caben, sale por la ruta anterior."),
  p_tabla_indicadores = list("comparadas", "nativa", condicion = "Con más de cinco grupos, o filas que no caben en la lámina, va por la ruta anterior."),
  p_cuadrantes_indicadores = list("especiales", "nativa", condicion = "Con un solo grupo publicado, o más de 20, va como dibujo de respaldo."),
  p_dumbbell = list("comparadas", "nativa", condicion = "En \"Contraste de públicos\", hasta 14 preguntas con dos grupos o 24 sub-filas con tres o cuatro; si no caben, va dibujado."),
  p_panorama = list("sintesis", "nativa", condicion = "Hasta cinco públicos; con más, va dibujado."),   # ADR 0134
  p_fortalezas = list("sintesis", "nativa", condicion = "Hasta ocho preguntas por columna; con más, va dibujado."),   # ADR 0135
  p_cobertura = list("especiales", "nativa", condicion = "Hasta siete filas; con más, va dibujado."),   # ADR 0135
  # Pieza interna de la dependencia entre los dos gráficos de una lámina (graficos_dependencia.R): no se elige como tipo.
  p_filtro_subpregunta = list("barras", "nativa", condicion = "Hasta siete respuestas en el filtro; \"Abajo\" pide un filtro de dos respuestas.", en_selector = FALSE),
  p_matriz_cuadrantes = list("especiales", "nativa", condicion = "Con más de 20 temas va como dibujo de respaldo."),   # G16: lámina 91
  p_lollipop = list("barras", "nativa"),
  p_ranking = list("lugar", "nativa", condicion = "Hasta 12 opciones con rótulos de dos líneas; con más, va dibujado dentro de una lámina estándar."),
  p_serie_temporal = list("comparadas", "nativa", condicion = "Con dos mediciones o niveles va en barras; con tres o más, en líneas."),
  p_radar = list("especiales", "nativa", condicion = "Si los ejes o la tabla no caben, sale por la ruta anterior."),
  p_tabla = list("comparadas", "nativa", condicion = "Con más de seis públicos, o filas que no caben en la lámina, va por la ruta anterior."),   # G11: láminas 197/225 del diseño
  p_heatmap_cruce = list("comparadas", "nativa", condicion = "Si la tabla no cabe en la lámina, sale por la ruta anterior."),   # ADR 0137
  # Fuera del selector (Gonzalo, 2026-10-10: «sí, sácalo»): no está en el recetario. Sigue registrado y renderizable
  # para los planes que ya lo usan.
  p_lineas_nivel = list("comparadas", "nativa", condicion = "Con dos niveles o más; en el Word sale como figura."),
  # Síntesis (D3): sin pieza nativa del recetario; el dibujo ggplot va dentro del marco de la lámina.
  p_sintesis_premisas = list("sintesis", "nativa", condicion = "Si las filas no caben en la lámina, sale como imagen dentro de ella."),
  p_sintesis_calor = list("sintesis", "nativa", condicion = "Si las filas no caben en la lámina, sale como imagen dentro de ella."),
  p_sintesis_columnas = list("sintesis", "nativa", condicion = "Si las columnas no caben en la lámina, sale como imagen dentro de ella."),
  p_sintesis_puntos = list("sintesis", "nativa", condicion = "Si las filas no caben en la lámina, sale como imagen dentro de ella."),
  p_sintesis_pendiente = list("sintesis", "nativa", condicion = "Si las filas no caben en la lámina, sale como imagen dentro de ella."),
  p_sintesis_anios = list("sintesis", "nativa", condicion = "Si los paneles no caben en la lámina, sale como imagen dentro de ella.")
)
.GRAFICOS_SALIDA_EDITOR <- c(.GRAFICOS_SALIDA_EDITOR, .graficos_fichas_publico_salida())
stopifnot(setequal(names(.GRAFICOS_SALIDA_EDITOR), names(.GRAFICADORES_META)))
.GRAFICADORES_META <- Map(function(meta, s) {
  meta$familia_editor <- s[[1]]
  meta$salida <- s[[2]]
  meta$salida_nativa <- identical(s[[2]], "nativa")
  meta$en_selector <- !identical(s$en_selector, FALSE)
  # Sin `%||%`: este código corre al cargar el paquete, antes de helpers_calc_comunes.R.
  meta$salida_motivo <- if (is.null(s$motivo)) "" else s$motivo
  meta$salida_condicion <- if (is.null(s$condicion)) "" else s$condicion
  meta
}, .GRAFICADORES_META, .GRAFICOS_SALIDA_EDITOR[names(.GRAFICADORES_META)])

# Contrato operativo aditivo del registry (`graficos/4`). Las claves de preset
# nombran la familia que el motor consume realmente; vacío significa que el
# graficador no tiene una familia de preset insertable deliberadamente.
.GRAFICADOR_PRESET_KEYS <- c(
  p_barras_agrupadas = "barras_agrupadas",
  p_barras_categoricas = "barras_categoricas",
  p_dicotomica = "barras_categoricas",
  p_barras_apiladas = "barras_apiladas",
  p_barras_multiapiladas = "multi_apiladas",
  p_nube_palabras = "nube_palabras",
  p_citas = "",
  p_mapa_cobertura_territorial = "",
  p_pie = "pie",
  p_donut = "donut",
  p_numerico = "barras_numericas",
  p_histograma = "histograma",
  p_boxplot = "boxplot",
  p_media_rango = "media_rango",
  p_barras_divergentes = "barras_divergentes",
  p_puntos_comparativos = "puntos_comparativos",
  p_mapa_resultado_distrital = "",
  p_mapa_distribucion = "",
  p_cifra = "",
  p_barras_indicadores = "",
  p_tabla_indicadores = "",
  p_cuadrantes_indicadores = "",
  p_dumbbell = "dumbbell",
  p_panorama = "",
  p_fortalezas = "",
  p_cobertura = "",
  p_filtro_subpregunta = "",
  p_lollipop = "lollipop",
  p_ranking = "",   # no lee presets: dibuja con los tamaños del recetario
  p_serie_temporal = "serie_temporal",
  p_radar = "radar_tabla",
  p_tabla = "radar_tabla",
  p_heatmap_cruce = "",   # no lee presets: dibuja con los tamaños del recetario
  p_lineas_nivel = "",
  p_sintesis_premisas = "",   # Síntesis (D3): no leen presets; tamaños propios de graficador_sintesis.R
  p_sintesis_calor = "",
  p_sintesis_columnas = "barras_apiladas",
  p_sintesis_puntos = "",
  p_sintesis_pendiente = "",
  p_sintesis_anios = "",
  p_opciones_publico = "", p_opciones_tipo = "", p_tipos_respuesta = "", p_opcion_frecuencia = "",   # tamaños de lamina_nuevos_piezas.R
  p_puestos = "", p_diferencias_total = "", p_opciones_juntas = "", p_casos_publico = ""
)

.graf_operational_contract <- function(name, meta) {
  # Enmienda al ADR 0103 (P21): la brecha entre dos bases, el radar entre públicos y la serie temporal se arman en la
  # lámina eligiendo la pregunta de cada público o medición; la matriz de equivalencias sólo sugiere. Ninguno queda
  # `generated`; el mecanismo se conserva para un graficador que de verdad sólo salga de una capacidad.
  generated <- stats::setNames(character(0), character(0))
  capability_key <- if (name %in% names(generated)) unname(generated[[name]]) else ""
  if (identical(meta$requisito %||% "", "dimensiones")) capability_key <- "dimensions"
  if (identical(meta$requisito %||% "", "territorial_coverage")) {
    capability_key <- "territorial_coverage"
  }

  data_requirement <- if (name %in% c("p_dumbbell", "p_serie_temporal")) {
    "named_vars"
  } else if (name %in% c("p_puntos_comparativos", "p_mapa_resultado_distrital")) {
    "var_cruces_corte"
  } else if (name %in% names(generated)) {
    "named_vars"
  } else if (capability_key %in% c("dimensions", "territorial_coverage")) {
    "capability"
  } else {
    "var_or_vars"
  }
  requirement_label <- if (identical(name, "p_puntos_comparativos")) {
    "La pregunta, la que define los grupos y las respuestas que suman, de la base activa."
  } else if (identical(name, "p_dumbbell")) {
    "La pregunta que define los grupos (de dos a cuatro), los grupos y las preguntas; entre bases, la pregunta de cada público, con la equivalente que sugiere la matriz de equivalencias."
  } else if (identical(name, "p_serie_temporal")) {
    "La pregunta de cada medición, tema por tema, y las respuestas que suman, con la equivalente que sugiere la matriz de equivalencias."
  } else if (identical(name, "p_mapa_resultado_distrital")) {
    "La pregunta, la del distrito y las respuestas que suman, de la base activa."
  } else if (identical(name, "p_fortalezas")) {
    "Las preguntas de escala de un público y las respuestas que suman."
  } else if (identical(name, "p_cobertura")) {
    "Los públicos, con su padrón y su meta confirmados."
  } else if (name %in% names(.graficos_fichas_publico_salida())) {
    meta$requisito
  } else if (identical(name, "p_filtro_subpregunta")) {
    "La pregunta filtro, las respuestas que habilitan y la subpregunta, de la misma base."
  } else {
    switch(
      capability_key,
      dimensions = "Necesita dimensiones calculadas en Analítica.",
      territorial_coverage = "Necesita la cobertura de Hojas de ruta y de Monitoreo territorial.",
      equivalences_exactly_two = "Sale de la matriz de equivalencias, con cada tema en exactamente dos bases; no se arma desde aquí.",
      equivalences_temporal = "Sale de la matriz de equivalencias, con una base por medición y en orden; no se arma desde aquí.",
      "Una o varias preguntas de la base activa."
    )
  }

  list(
    capability_key = capability_key,
    requirement_label = requirement_label,
    authoring_mode = if (name %in% names(generated)) "generated" else "direct",
    data_requirement = data_requirement,
    preset_key = if (name %in% names(.GRAFICADOR_PRESET_KEYS)) {
      as.character(unname(.GRAFICADOR_PRESET_KEYS[[name]]))
    } else {
      ""
    }
  )
}

# ===========================================================================
# PRESETS (estilo global por tipo de graficador)
# ===========================================================================
#
# `p_presets` acepta bloques de tipo: `base` (se hereda a todos
# los graficadores) + un bloque por cada tipo de gráfico (barras_apiladas,
# multi_apiladas, barras_agrupadas, barras_numericas, boxplot, media_rango,
# nube_palabras, pie, donut, radar_tabla). Cada bloque es `list(args = list(...))`; los `args` se pasan
# a la función del graficador correspondiente.
#
# Este catálogo cura los args MÁS útiles para estilo global: tipografía,
# tamaños, canvas heights, leyendas. Args técnicos muy específicos de un
# gráfico puntual quedan fuera de la UI principal. El objetivo es que el analista tenga un
# control real de estilo global en <10 campos por tipo, no 40.
#
# `grupo_hereda` indica si el arg viene también por herencia desde `base`
# (solo documentativo — sirve para que el editor muestre "también se puede
# setear en base").

.PRESETS_META <- list(

  # =========================================================================
  # BASE (se hereda a todos)
  # =========================================================================
  base = list(
    titulo_humano = "Base — estilo común",
    descripcion   = "Base visual que heredan todos los gráficos: fuente, tamaños, colores de texto, negritas, formato del texto 'Base: N' y guías para revisar la composición. Lo que ajustes aquí aplica a todo el reporte salvo que un tipo de gráfico tenga una base propia.",
    icono_ui      = "Layers",
    args = list(
      # --- Tipografía y fuente --------------------------------------------
      list(name = "font_family",       label = "Fuente",                 tipo_input = "string", grupo = "textos",
           default = "Arial",
           descripcion = "Familia tipográfica usada por todos los gráficos (ej. 'Arial', 'Helvetica', 'Open Sans', 'Roboto')."),
      list(name = "font_family_ppt",   label = "Tipografía (sólo PowerPoint)",      tipo_input = "string", grupo = "textos",
           descripcion = "Tipografía sólo para PowerPoint. Vacío, usa la general. Sirve cuando la general no está instalada en las computadoras donde se abre el PPT."),
      list(name = "formato",           label = "Formato del texto base", tipo_input = "string", grupo = "textos",
           default = "Base: %s",
           descripcion = "Plantilla del texto automático de la base. %s se reemplaza por el conteo. Ej. 'Base: %s' → 'Base: 120'. Otras opciones: 'n = %s', 'N = %s respuestas'."),
      list(name = "sufijo_auto",       label = "Sufijo de la base auto", tipo_input = "string", grupo = "textos",
           descripcion = "Texto extra que se añade al final del conteo. Ej. si formato='Base: %s' y sufijo='Establecimientos de Salud' → 'Base: 120 Establecimientos de Salud'."),
      list(name = "nota_redondeo",     label = "Declarar el redondeo al pie", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Añade al pie de las láminas de porcentaje una línea que declara cómo se redondearon las cifras. Con el redondeo estándar es lo que explica que una barra sume 99 % o 101 %, que es la objeción más común al revisar contra las tablas. Si la lámina ya trae una nota, se anexa; si esa nota ya habla del redondeo, no se repite."),
      list(name = "nota_redondeo_modo", label = "Cuándo va la nota de redondeo", tipo_input = "choice", grupo = "valores",
           choices = list(
             list(value = "nunca", label = "Nunca"),
             list(value = "si_no_cierra", label = "Sólo si una barra no suma 100 %"),
             list(value = "siempre", label = "Siempre")
           ),
           descripcion = "Nunca: sin nota. Sólo si una barra no suma 100 %: la nota va únicamente en las láminas donde alguna barra de categorías que cierran a 100 queda, con las cifras tal como se rotulan, en 99 % o 101 %; con el reparto a 100 % nunca hace falta. Siempre: en todas las láminas de porcentaje. Si falta, se deduce de «Declarar el redondeo al pie» (encendido = Siempre)."),
      list(name = "nota_redondeo_texto", label = "Texto de la nota de redondeo", tipo_input = "string", grupo = "valores",
           default = "",
           descripcion = "Vacío: el texto automático, que dice el método y los decimales del gráfico. Con texto, se usa tal cual en su lugar, con las mismas reglas: va después de la nota de la lámina y no se añade si esa nota ya habla del redondeo."),

      # --- Tamaños (pt) ---------------------------------------------------
      list(name = "size_titulo",       label = "Tamaño del título",      tipo_input = "number", grupo = "estilo",
           default = 14,
           descripcion = "Tamaño del título del gráfico, en puntos (14 por defecto). El título de la lámina se ajusta en la plantilla."),
      list(name = "size_titulo_slide", label = "Tamaño del título (láminas de texto)",      tipo_input = "number", grupo = "estilo",
           default = 24,
           descripcion = "Tamaño del título en portadas, separadores y láminas de texto, en puntos."),
      list(name = "size_subtitulo",    label = "Tamaño del subtítulo",   tipo_input = "number", grupo = "estilo",
           default = 14),
      list(name = "size_subtitulo_slide", label = "Tamaño del subtítulo (láminas de texto)", tipo_input = "number", grupo = "estilo",
           default = 16,
           descripcion = "Tamaño del subtítulo en portadas, separadores y láminas de texto, en puntos."),
      list(name = "size_cuerpo_slide", label = "Tamaño del texto (láminas de texto)",      tipo_input = "number", grupo = "estilo",
           default = 14,
           descripcion = "Tamaño del texto en portadas, separadores y láminas de texto, en puntos."),
      list(name = "size_leyenda",      label = "Tamaño de la leyenda",   tipo_input = "number", grupo = "estilo",
           default = 10.5),
      list(name = "size_ejes",         label = "Tamaño de los ejes",     tipo_input = "number", grupo = "estilo",
           default = 10.5,
           descripcion = "Tamaño de las etiquetas de los ejes, en puntos."),
      list(name = "size_nota_pie",     label = "Tamaño de la nota al pie", tipo_input = "number", grupo = "estilo",
           default = 10),
      list(name = "size_texto_barras", label = "Tamaño del texto de barras", tipo_input = "number", grupo = "estilo",
           default = 4.2,
           descripcion = "Tamaño de las cifras escritas dentro de las barras (ej. los %). Es un tamaño relativo, no puntos exactos."),

      # --- Colores de texto ----------------------------------------------
      # Dos títulos, dos colores. El de LÁMINA (y con él los separadores de
      # sección y la portada) va en el naranja de la casa; el del GRÁFICO va en
      # el azul de marca, con los ejes, las etiquetas y la leyenda. Compartían
      # `color_titulo`, así que tocar uno movía el otro.
      list(name = "color_titulo_slide", label = "Color del título de la lámina", tipo_input = "color", grupo = "estilo",
           default = "#CA5651",
           descripcion = "Título de la lámina, los separadores de sección y la portada."),
      list(name = "color_titulo",      label = "Color del título del gráfico", tipo_input = "color", grupo = "estilo",
           default = "#081F5C",
           descripcion = "Color del texto del título. Por defecto, el rojo principal de la marca."),
      list(name = "color_subtitulo",   label = "Color del subtítulo",    tipo_input = "color", grupo = "estilo",
           default = "#081F5C",
           descripcion = "Color del subtítulo del gráfico."),
      list(name = "color_leyenda",     label = "Color de la leyenda",    tipo_input = "color", grupo = "estilo",
           default = "#081F5C"),
      list(name = "color_ejes",        label = "Color de los ejes",      tipo_input = "color", grupo = "estilo",
           default = "#081F5C",
           descripcion = "Color de las etiquetas de los ejes."),
      list(name = "color_nota_pie",    label = "Color de la nota al pie", tipo_input = "color", grupo = "estilo",
           default = "#081F5C"),

      # --- Negritas -------------------------------------------------------
      # `base` expone el universo completo de tokens. Los presets tipo
      # graficador redeclaran el arg con su subset soportado.
      .arg_textos_negrita(c(
        "titulo", "subtitulo", "leyenda", "nota_pie",
        "ejes", "eje_x", "eje_y",
        "valores", "barra_extra", "titulos_grupo",
        "niveles", "etiquetas"
      )),

      # --- Debug de placeholders -----------------------------------------
      list(name = "debug_ph_bordes",   label = "Mostrar bordes", tipo_input = "bool",   grupo = "avanzado",
           default = FALSE,
           descripcion = "Muestra bordes de referencia alrededor de cada bloque interno del gráfico. Controlable con el botón global del encabezado."),
      list(name = "debug_ph_col",      label = "Color de los bordes", tipo_input = "string", grupo = "avanzado",
           default = "#0FA3B1",
           descripcion = "Color de las guías. El cian apagado por defecto se ve sobre el blanco y sobre el azul institucional sin tapar la lámina."),
      list(name = "debug_ph_lwd",      label = "Grosor de los bordes", tipo_input = "number", grupo = "avanzado",
           default = 0.6,
           descripcion = "Grosor de las guías, en puntos. Sólo se dibujan con las guías encendidas.")
    )
  ),

  # =========================================================================
  # BARRAS APILADAS — el preset más usado (escalas Likert)
  # =========================================================================
  barras_apiladas = list(
    titulo_humano = "Barras apiladas",
    descripcion   = "Estilo global de las barras apiladas horizontales (escalas Likert). Cada barra suma 100% y cada segmento es una categoría de respuesta. Hereda todo de 'Base'.",
    icono_ui      = "BarChartBig",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "eje_y", "valores", "barra_extra")),

      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Etiquetas/códigos que no deben aparecer en el gráfico. Los porcentajes se recalculan sobre las opciones visibles."),

      # --- Barra extra (Top2Box / Bottom2Box / N) ------------------------
      .arg_barra_extra(),
      .arg_heredado_barra_extra(
        list(name = "mostrar_barra_extra",  label = "Mostrar barra extra",   tipo_input = "bool",   grupo = "estilo",
             default = TRUE,
             descripcion = "Añade una barra adicional a la derecha con Top2Box, Bottom2Box o N. Se configura con 'Preset de la barra extra' del graficador.")),
      list(name = "color_barra_extra",    label = "Color de la barra extra", tipo_input = "color", grupo = "estilo",
           descripcion = "Color de la barra extra."),
      list(name = "size_barra_extra",     label = "Tamaño texto barra extra", tipo_input = "number", grupo = "estilo",
           descripcion = "Cuerpo de letra de la cifra de la columna extra."),
      .arg_heredado_barra_extra(
        list(name = "barra_extra_preset",   label = "Qué muestra la barra extra", tipo_input = "choice", grupo = "estilo",
             choices = list(
               list(value = "ninguno",   label = "Base / N"),
               list(value = "totales",   label = "Total"),
               list(value = "top2box",   label = "Top 2 box"),
               list(value = "top3box",   label = "Top 3 box"),
               list(value = "bottom2box",label = "Bottom 2 box")
             ),
             descripcion = "Define si la columna extra muestra la base o un indicador agregado como Top 2 Box.")),
      # Mismos rotulos que en multi_apiladas: este preset alimenta el mismo
      # motor y dibuja la misma columna, asi que la declaracion tiene que
      # existir en los dos. Sin ella el box se omite con aviso.
      list(name = "preservar_tamanos_texto", label = "Tamaño de texto fijo en todo el mazo", tipo_input = "bool", grupo = "lectura",
           descripcion = "Respeta los tamaños declarados aunque el texto no quepa: cede el espacio (canal más ancho, más alto) en vez de encoger la letra. Sin esto, cada bloque se achica por su cuenta y dos bloques de la misma lámina salen con tipografías distintas."),
      list(name = "top2box_labels",    label = "Categorías del Top 2 Box",    tipo_input = "categorias_escala", grupo = "estilo",
           ejemplo = "ej. De acuerdo, Totalmente de acuerdo",
           descripcion = "Qué categorías suman al Top 2 Box, por su nombre exacto tal como aparece en la escala."),
      list(name = "top3box_labels",    label = "Categorías del Top 3 Box",    tipo_input = "categorias_escala", grupo = "estilo",
           ejemplo = "ej. Ni de acuerdo ni en desacuerdo, De acuerdo, Totalmente de acuerdo",
           descripcion = "Qué categorías suman al Top 3 Box, por su nombre exacto tal como aparece en la escala."),
      list(name = "bottom2box_labels", label = "Categorías del Bottom 2 Box", tipo_input = "categorias_escala", grupo = "estilo",
           ejemplo = "ej. Totalmente en desacuerdo, En desacuerdo",
           descripcion = "Qué categorías suman al Bottom 2 Box, por su nombre exacto tal como aparece en la escala."),
      list(name = "size_titulo_extra",    label = "Tamaño título de la columna extra", tipo_input = "number", grupo = "estilo",
           descripcion = "Tamaño del título que va encima de la barra extra (ej. 'Top 2 Box')."),
      # --- Comparativo interanual de la columna extra ---------------------
      # `barra_extra_comparativo` (el histórico en sí) NO se expone aquí: es un
      # dato de cada pregunta, no una preferencia visual, y se declara en el
      # plan de láminas. Lo que vive aquí es cómo se JUZGA ese dato.
      list(name = "barra_extra_tendencia", label = "Flecha de tendencia", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Dibuja el triángulo que compara contra la medición anterior. Sin cambio no se dibuja nada."),
      list(name = "barra_extra_tolerancia_pp", label = "Tolerancia de la flecha (pp)", tipo_input = "number", grupo = "estilo",
           default = 0, min = 0, max = 100, step = 1, unidad = "pp",
           descripcion = "Diferencia mínima en puntos porcentuales para dibujar la flecha. Con 1, un 91 % contra 90 % no marca cambio."),
      list(name = "barra_extra_umbral_alto", label = "Umbral verde del Top 2 Box", tipo_input = "number", grupo = "estilo",
           default = 80, min = 0, max = 100, step = 1, unidad = "%",
           descripcion = "Desde este valor la cifra va en verde. Vara del informe de acreditación: 80."),
      list(name = "barra_extra_umbral_medio", label = "Umbral ámbar del Top 2 Box", tipo_input = "number", grupo = "estilo",
           default = 70, min = 0, max = 100, step = 1, unidad = "%",
           descripcion = "Desde este valor la cifra va en ámbar; por debajo, en rojo. Vara del informe de acreditación: 70."),
      list(name = "titulo_barra_extra",   label = "Título barra extra", tipo_input = "string", grupo = "textos",
           descripcion = "Texto que aparece encima de la columna extra. Déjalo vacío para usar el título automático del indicador."),
      list(name = "prefijo_barra_extra",  label = "Prefijo barra extra",   tipo_input = "string", grupo = "textos",
           descripcion = "Texto antes del valor de la barra extra. Déjalo vacío para mostrar solo el valor; ej. 'N = ' → 'N = 120'."),
      list(name = "size_titulos_grupo",   label = "Tamaño títulos de grupo", tipo_input = "number", grupo = "estilo",
           descripcion = "Tamaño de los títulos de bloque cuando se usan varias variables agrupadas."),

      # --- Etiquetas de valores ------------------------------------------
      list(name = "mostrar_valores",      label = "Mostrar valores",       tipo_input = "bool",   grupo = "estilo",
           default = TRUE,
           descripcion = "Escribe el % dentro de cada segmento de la barra."),
      list(name = "mostrar_n_en_etiquetas", label = "Mostrar frecuencia en porcentajes", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Agrega la frecuencia entre paréntesis junto al porcentaje, por ejemplo 9% (16)."),
      list(name = "color_texto_barras",   label = "Color texto en barras", tipo_input = "color", grupo = "estilo",
           default = "white",
           descripcion = "Color del porcentaje escrito dentro de cada segmento."),
      list(name = "color_texto_barras_fuera", label = "Color texto fuera de barras", tipo_input = "color", grupo = "estilo",
           default = "#081F5C",
           descripcion = "Color alternativo para etiquetas desplazadas. En apiladas Pulso los porcentajes pequeños se conservan dentro del ancho total de la barra."),
      list(name = "decimales",            label = "Decimales",             tipo_input = "number", grupo = "filtro",
           default = 0,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros)."),
      list(name = "mostrar_categorias_en_cero", label = "Mostrar categorías en 0 %", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Enseña las opciones que NADIE eligió, con un ancho mínimo visible y recomprimiendo el resto para que la barra siga sumando 100 %. Las que sí tienen casos y redondean a 0 % ya salen siempre, sin este interruptor: perderlas sería perder un dato. La cifra rotulada sigue siendo 0 % y al lado va su frecuencia."),
      # Un solo mando: el umbral ES el interruptor. Con el bool aparte, escribir
      # 15 % no hacía nada hasta encender otra cosa.
      list(name = "umbral_ocultar_etiqueta", label = "Ocultar porcentajes por debajo de", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 1, step = 0.01, unidad = "proporción",
           descripcion = "0 muestra todos los porcentajes, que es el comportamiento por defecto. Súbelo para esconder las cifras que no lleguen a ese valor."),
      list(name = "umbral_etiqueta",      label = "Umbral mínimo para etiqueta", tipo_input = "number", grupo = "filtro",
           default = 0.01,
           descripcion = "Compatibilidad: el motor ahora muestra todo valor positivo; este umbral solo ayuda a decidir desplazamiento."),
      list(name = "umbral_mostrar_etiqueta", label = "Umbral para mostrar etiqueta", tipo_input = "number", grupo = "filtro",
           default = 0.035,
           descripcion = "Segmentos positivos bajo este corte se muestran desplazados dentro de la barra total, no ocultos."),
      list(name = "umbral_etiqueta_normal", label = "Umbral etiqueta normal", tipo_input = "number", grupo = "filtro",
           default = 0.085,
           descripcion = "A partir de este umbral, la etiqueta va dentro del segmento sin desplazar."),
      list(name = "repeler_etiquetas_peq", label = "Repeler etiquetas pequeñas", tipo_input = "bool",   grupo = "filtro",
           default = TRUE,
           descripcion = "Si está activo, las etiquetas de segmentos muy chicos se desplazan horizontalmente para no superponerse."),
      list(name = "etiquetas_arriba_si_no_caben", label = "Etiquetas arriba si no caben", tipo_input = "bool", grupo = "filtro",
           default = TRUE,
           descripcion = "Lo fija el estándar: si un porcentaje no entra en su segmento, sube encima de la barra con una línea guía. En el estilo común se impone; sólo se puede apagar lámina por lámina."),
      list(name = "etiquetas_arriba_offset", label = "Separación etiquetas superiores", tipo_input = "number", grupo = "filtro",
           descripcion = "Separación vertical entre la barra y los porcentajes superiores."),
      list(name = "color_conectores_etiquetas", label = "Color conectores etiquetas", tipo_input = "choice", grupo = "estilo",
           default = "tenue",
           choices = list(
             list(value = "tenue", label = "Gris tenue (por defecto)"),
             list(value = "segmento", label = "Color del segmento"),
             list(value = "azul_pulso", label = "Azul Pulso")
           ),
           descripcion = "Define el color de las líneas que conectan porcentajes superiores con su segmento."),
      list(name = "posicion_conector_etiquetas", label = "Salida conectores etiquetas", tipo_input = "choice", grupo = "estilo",
           default = "centro",
           choices = list(
             list(value = "centro", label = "Centro del texto"),
             list(value = "izquierda", label = "Esquina izquierda del texto"),
             list(value = "derecha", label = "Esquina derecha del texto")
           ),
           descripcion = "Define desde qué punto del porcentaje superior sale la línea guía hacia la barra."),
      list(name = "linewidth_conectores_etiquetas", label = "Grosor conectores etiquetas", tipo_input = "number", grupo = "estilo",
           descripcion = "Grosor de las líneas que conectan porcentajes superiores con la barra."),
      list(name = "desplazamiento_max_etiquetas_peq", label = "Desplazamiento máximo etiquetas pequeñas", tipo_input = "number", grupo = "filtro",
           descripcion = "Cuánto puede moverse (fracción) una etiqueta chica al repelerla. 0.06 es típico."),

      # --- Eje Y ----------------------------------------------------------
      list(name = "ancho_max_eje_y",      label = "Ancho máximo eje Y",    tipo_input = "number", grupo = "filtro",
           default = 15,
           descripcion = "Máximo de caracteres por línea en las etiquetas del eje Y antes de romper. Valores 10-80 según cuánto espacio tengas."),
      list(name = "wrap_y",               label = "Caracteres por línea en el eje vertical (alternativo)", tipo_input = "number", grupo = "filtro",
           descripcion = "Lo mismo que «Ancho de texto de etiquetas»; se conserva para informes antiguos."),
      list(name = "invertir_barras",      label = "Invertir orden de las barras", tipo_input = "bool",   grupo = "datos",
           descripcion = "Invierte el orden de las barras: la primera abajo y la última arriba."),

      # --- Leyenda --------------------------------------------------------
      list(name = "leyenda_posicion",     label = "Posición de la leyenda", tipo_input = "choice", grupo = "estilo",
           choices = list(
             list(value = "abajo",    label = "Abajo"),
             list(value = "arriba",   label = "Arriba"),
             list(value = "derecha",  label = "Derecha"),
             list(value = "izquierda",label = "Izquierda"),
             list(value = "ninguna",  label = "Ocultar")
           )),
      list(name = "legend_key_cm",        label = "Tamaño icono leyenda (cm)", tipo_input = "number", grupo = "estilo",
           descripcion = "Lado del cuadrito de color de la leyenda, en centímetros.",
           default = 0.40),
      list(name = "legend_espaciado",     label = "Espaciado entre items de leyenda", tipo_input = "number", grupo = "estilo",
           default = 6,
           descripcion = "Puntos de aire entre el cuadrito de color y su texto, y entre items contiguos."),
      list(name = "legend_n_por_fila",    label = "Items por fila en leyenda", tipo_input = "number", grupo = "estilo",
           default = 6),
      list(name = "legend_ancho_rel",     label = "Ancho reservado leyenda", tipo_input = "number", grupo = "estilo",
           descripcion = "Ancho mínimo, relativo al gráfico, para centrar una leyenda corta. Vacío, se calcula solo."),
      list(name = "legend_gap_npc",       label = "Separación compacta leyenda", tipo_input = "number", grupo = "estilo",
           default = 0.018,
           descripcion = "Separación horizontal entre ítems de la leyenda compacta."),

      # --- Canvas (anchos y altos internos en pulgadas) ------------------
      list(name = "canvas_w_etiquetas",     label = "Ancho columna etiquetas", tipo_input = "number", grupo = "canvas",
           default = 0.12,
           descripcion = "Parte del ancho que ocupa la columna de etiquetas del eje vertical. 0.12 = 12 % del gráfico."),
      list(name = "canvas_w_buf_etq_bars",  label = "Espacio etiquetas→barras", tipo_input = "number", grupo = "canvas",
           default = 0.02,
           descripcion = "Fracción de separación entre las etiquetas y las barras."),
      list(name = "canvas_w_bars",          label = "Ancho zona de barras",   tipo_input = "number", grupo = "canvas",
           default = 0.60,
           descripcion = "Fracción del ancho para las barras principales. Debe sumar con los demás w_* aprox 1.0."),
      list(name = "canvas_w_buf_bars_extra",label = "Espacio barras→columna extra", tipo_input = "number", grupo = "canvas",
           default = 0.02),
      list(name = "canvas_w_extra",         label = "Ancho columna extra",    tipo_input = "number", grupo = "canvas",
           default = 0.12,
           descripcion = "Fracción del ancho para la columna de la barra extra (Top2Box, N, etc.)."),
      list(name = "canvas_h_toprow_in",     label = "Alto de la zona superior (pulg.)", tipo_input = "number", grupo = "canvas",
           default = 0.10,
           descripcion = "Espacio en blanco sobre el gráfico, en pulgadas."),
      list(name = "canvas_h_header_in",     label = "Alto del encabezado (pulg.)",   tipo_input = "number", grupo = "canvas",
           default = 0.15,
           descripcion = "Altura en pulgadas de la zona del título. Si el título no entra, aumenta este valor."),
      list(name = "encabezado_desplazamiento_in", label = "Mover encabezado", tipo_input = "number", grupo = "canvas",
           descripcion = "Desplazamiento vertical fino del bloque de título/subtítulo."),
      list(name = "encabezado_separacion_in", label = "Separación título-subtítulo", tipo_input = "number", grupo = "canvas",
           descripcion = "Distancia vertical entre el título del gráfico y su subtítulo."),
      list(name = "canvas_h_legend_in",     label = "Alto de la leyenda (pulg.)", tipo_input = "number", grupo = "canvas",
           default = 0.15),
      list(name = "leyenda_desplazamiento_in", label = "Mover leyenda", tipo_input = "number", grupo = "canvas",
           descripcion = "Desplazamiento vertical fino de la leyenda dentro del gráfico."),
      list(name = "canvas_h_caption_in",    label = "Alto del pie de página (pulg.)", tipo_input = "number", grupo = "canvas",
           default = 0.20),
      list(name = "canvas_h_panel_in",      label = "Alto fijo del panel (pulg.)", tipo_input = "number", grupo = "canvas",
           descripcion = "Si se define, fuerza el alto interno del panel de barras. Útil para compactar gráficos de pocas filas."),
      list(name = "canvas_min_filas",       label = "Filas virtuales mínimas", tipo_input = "number", grupo = "canvas",
           default = 1,
           descripcion = "Mínimo de filas virtuales usadas para calcular separación vertical. 1 compacta gráficos con una barra."),
      list(name = "canvas_pad_bars_y_in",   label = "Margen vertical de las barras (pulg.)", tipo_input = "number", grupo = "canvas",
           default = 0.08,
           descripcion = "Espacio interno superior e inferior alrededor del área de barras."),
      list(name = "alto_por_categoria",     label = "Alto por categoría (pulg.)", tipo_input = "number", grupo = "canvas",
           default = 0.36,
           descripcion = "Altura en pulgadas que ocupa cada fila (categoría). Más = barras más gruesas."),

      # --- Grosor de barras ----------------------------------------------
      list(name = "grosor_modo",          label = "Modo de grosor",        tipo_input = "choice", grupo = "avanzado",
           default = "auto",
           choices = list(
             list(value = "auto",   label = "Automático",   hint = "Se calcula según el alto por categoría."),
             list(value = "manual", label = "Manual",        hint = "Usa el grosor de las barras tal cual.")
           )),
      list(name = "grosor_barras",        label = "Grosor de las barras",  tipo_input = "number", grupo = "avanzado",
           default = 0.6,
           descripcion = "Sólo en modo manual. Valor entre 0 y 1."),
      list(name = "grosor_barras_mult",   label = "Grosor relativo (automático)", tipo_input = "number", grupo = "avanzado",
           default = 0.9,
           descripcion = "Sólo en modo automático. Parte del alto por categoría que ocupa la barra (0.9 = barras casi pegadas, 0.6 = más separadas)."),

      # «Modo de export» (rplot/image) se retiró de la UI: el backend fuerza la salida y «image» ni existía en el
      # graficador. Una opción que no hace nada no se muestra (loop UI R6, 2026-10-13).

      list(name = "metodo_redondeo", label = "Método de redondeo", tipo_input = "choice", grupo = "valores",
           default = "estandar",
           choices = list(
             list(value = "estandar", label = "Redondeo estándar"),
             list(value = "reparto", label = "Reparto a 100 %")
           ),
           descripcion = "Estándar: cada cifra se redondea sola y el 0,5 sube, igual que SPSS y Excel; a cambio las cifras impresas pueden sumar 99 % o 101 %. Reparto: las cifras suman exactamente 100 %, a costa de que alguna se aleje de su valor real y de que una categoría con muy pocos casos pueda quedar rotulada 0 %.")
    )
  ),

  # =========================================================================
  # MULTI-APILADAS (conjunto de preguntas con misma escala)
  # =========================================================================
  # El reparto de ancho de las láminas MULTIACTOR —varios públicos comparados
  # sobre la misma escala— vivía escrito a mano dentro del motor y se mezclaba
  # por encima de los presets: los cuatro anchos existían en el inspector y no
  # hacían nada. Medido: `canvas_w_grupo = 0.40` en `multi_apiladas` no cambiaba
  # un píxel. Ahora es un preset propio, que es lo que siempre fue.
  #
  # Las barras NO se declaran: son el resto. Así la suma cierra sola y ensanchar
  # el tema tiene una consecuencia visible en vez de romper la geometría por
  # detrás. Si el resto baja del piso, el motor avisa y vuelve al reparto de
  # fábrica en lugar de dibujar una lámina ilegible.
  multi_apiladas_multiactor = list(
    titulo_humano = "Multiapiladas que comparan públicos",
    descripcion   = "Reparto de ancho de las láminas que comparan varios públicos sobre la misma escala: el tema, el nombre del actor y la barra extra. Las barras se quedan con el resto.",
    icono_ui      = "Columns3",
    args = list(
      list(name = "canvas_w_grupo", label = "Ancho de la columna del tema", tipo_input = "number", grupo = "canvas",
           default = 0.20, min = 0.05, max = 0.40, step = 0.01, unidad = "proporción",
           descripcion = "El enunciado del bloque suele ser una pregunta completa. Súbelo si se corta con «…»; el texto se reenvuelve solo al ancho nuevo."),
      list(name = "canvas_w_etiquetas", label = "Ancho de la columna del actor", tipo_input = "number", grupo = "canvas",
           default = 0.10, min = 0.05, max = 0.30, step = 0.01, unidad = "proporción",
           descripcion = "El nombre del público. Va pegado al borde derecho de su canal, así que estrecharlo no mueve el texto: sólo recorta el hueco que tiene delante."),
      list(name = "canvas_w_extra", label = "Ancho de la barra extra", tipo_input = "number", grupo = "canvas",
           default = 0.10, min = 0, max = 0.25, step = 0.01, unidad = "proporción",
           descripcion = "Sólo ocupa cuando la lámina lleva barra extra (Top 2 Box y compañía)."),
      list(name = "canvas_w_buf_grupo_etq", label = "Separación tema → actor", tipo_input = "number", grupo = "canvas",
           default = 0.01, min = 0, max = 0.10, step = 0.005, unidad = "proporción"),
      list(name = "canvas_w_buf_etq_bars", label = "Separación actor → barras", tipo_input = "number", grupo = "canvas",
           default = 0.01, min = 0, max = 0.10, step = 0.005, unidad = "proporción"),
      list(name = "canvas_w_buf_bars_extra", label = "Separación barras → extra", tipo_input = "number", grupo = "canvas",
           default = 0.02, min = 0, max = 0.10, step = 0.005, unidad = "proporción")
    )
  ),

  multi_apiladas = list(
    titulo_humano = "Multiapiladas",
    descripcion   = "Varias barras apiladas en un solo gráfico (preguntas con misma escala). Hereda muchos args de 'Barras apiladas' por similitud visual.",
    icono_ui      = "Rows3",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "eje_y", "valores", "barra_extra", "titulos_grupo")),

      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Etiquetas/códigos que no deben aparecer en el gráfico. Los porcentajes se recalculan sobre las opciones visibles."),

      # --- Textos / tamaños ---------------------------------------------
      list(name = "size_titulos_grupo",   label = "Tamaño títulos de bloque", tipo_input = "number", grupo = "estilo",
           descripcion = "Cuando hay varios bloques temáticos, es el tamaño del título de cada bloque."),
      list(name = "color_texto_barras",   label = "Color texto en barras", tipo_input = "color", grupo = "estilo",
           descripcion = "Color de la cifra cuando cae DENTRO del segmento. Tiene que contrastar con la paleta, no con el fondo."),
      list(name = "color_texto_barras_fuera", label = "Color texto fuera de barras", tipo_input = "color", grupo = "estilo",
           descripcion = "Color de la cifra cuando el segmento es tan estrecho que la cifra sale fuera. Ahí contrasta con el fondo, no con la barra."),
      list(name = "mostrar_valores",      label = "Mostrar valores",       tipo_input = "bool",   grupo = "estilo"),
      list(name = "mostrar_n_en_etiquetas", label = "Mostrar frecuencia en porcentajes", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Agrega la frecuencia entre paréntesis junto al porcentaje, por ejemplo 9% (16)."),
      list(name = "decimales",            label = "Decimales",             tipo_input = "number", grupo = "filtro",
           descripcion = "Decimales de la cifra sobre la barra. Con 0, un segmento que no llega al 1 % se escribe «<1%» en vez de «0%»."),
      list(name = "mostrar_categorias_en_cero", label = "Mostrar categorías en 0 %", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Enseña las opciones que NADIE eligió, con un ancho mínimo visible y recomprimiendo el resto para que la barra siga sumando 100 %. Las que sí tienen casos y redondean a 0 % ya salen siempre, sin este interruptor: perderlas sería perder un dato. La cifra rotulada sigue siendo 0 % y al lado va su frecuencia."),
      # Un solo mando: el umbral ES el interruptor. Con el bool aparte, escribir
      # 15 % no hacía nada hasta encender otra cosa.
      list(name = "umbral_ocultar_etiqueta", label = "Ocultar porcentajes por debajo de", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 1, step = 0.01, unidad = "proporción",
           descripcion = "0 muestra todos los porcentajes, que es el comportamiento por defecto. Súbelo para esconder las cifras que no lleguen a ese valor."),
      list(name = "umbral_etiqueta",      label = "Umbral mínimo para etiqueta", tipo_input = "number", grupo = "filtro"),
      list(name = "repeler_etiquetas_peq", label = "Repeler etiquetas pequeñas", tipo_input = "bool", grupo = "filtro",
           descripcion = "Separa las cifras que se superponen en segmentos estrechos, manteniéndolas cerca de su centro."),
      list(name = "etiquetas_arriba_si_no_caben", label = "Etiquetas arriba si no caben", tipo_input = "bool", grupo = "filtro"),
      list(name = "etiquetas_arriba_offset", label = "Separación etiquetas superiores", tipo_input = "number", grupo = "filtro"),
      list(name = "color_conectores_etiquetas", label = "Color conectores etiquetas", tipo_input = "choice", grupo = "estilo",
           default = "tenue",
           choices = list(
             list(value = "tenue", label = "Gris tenue (por defecto)"),
             list(value = "segmento", label = "Color del segmento"),
             list(value = "azul_pulso", label = "Azul Pulso")
           )),
      list(name = "posicion_conector_etiquetas", label = "Salida conectores etiquetas", tipo_input = "choice", grupo = "estilo",
           default = "centro",
           choices = list(
             list(value = "centro", label = "Centro del texto"),
             list(value = "izquierda", label = "Esquina izquierda del texto"),
             list(value = "derecha", label = "Esquina derecha del texto")
           )),
      list(name = "linewidth_conectores_etiquetas", label = "Grosor conectores etiquetas", tipo_input = "number", grupo = "estilo"),

      # --- Barra extra ---------------------------------------------------
      .arg_barra_extra(),
      .arg_heredado_barra_extra(
        list(name = "mostrar_barra_extra",  label = "Mostrar barra extra",   tipo_input = "bool",   grupo = "estilo",
             descripcion = "Añade una columna a la derecha de las barras, para el Top 2 Box o el total.")),
      .arg_heredado_barra_extra(
        list(name = "barra_extra_preset",   label = "Qué muestra la barra extra", tipo_input = "choice", grupo = "estilo",
             choices = list(
               list(value = "ninguno",   label = "Base / N"),
               list(value = "totales",   label = "Total"),
               list(value = "top2box",   label = "Top 2 box"),
               list(value = "top3box",   label = "Top 3 box"),
               list(value = "bottom2box",label = "Bottom 2 box")
             ))),
      # Que categorias componen cada indicador, por NOMBRE de categoria.
      # Se declara una vez aqui y vale para todo el mazo: el proyecto del 10-08
      # tenia 42 graficos con barra extra y CERO declaraciones, resolviendose
      # todos por la regla posicional de `.default_box_cols()` —las dos ultimas
      # de la escala—, que asume un orden de peor a mejor y no avisa si no lo es.
      # Un Top 2 Box de escala de 5 y uno de escala de 2 no son el mismo
      # indicador; declararlo es la unica forma de que signifiquen lo que el
      # analista quiso decir.
      list(name = "preservar_tamanos_texto", label = "Tamaño de texto fijo en todo el mazo", tipo_input = "bool", grupo = "lectura",
           descripcion = "Respeta los tamaños declarados aunque el texto no quepa: cede el espacio (canal más ancho, más alto) en vez de encoger la letra. Sin esto, cada bloque se achica por su cuenta y dos bloques de la misma lámina salen con tipografías distintas."),
      list(name = "top2box_labels",    label = "Categorías del Top 2 Box",    tipo_input = "categorias_escala", grupo = "estilo",
           ejemplo = "ej. De acuerdo, Totalmente de acuerdo",
           descripcion = "Qué categorías suman al Top 2 Box, por su nombre exacto tal como aparece en la escala."),
      list(name = "top3box_labels",    label = "Categorías del Top 3 Box",    tipo_input = "categorias_escala", grupo = "estilo",
           ejemplo = "ej. Ni de acuerdo ni en desacuerdo, De acuerdo, Totalmente de acuerdo",
           descripcion = "Qué categorías suman al Top 3 Box, por su nombre exacto tal como aparece en la escala."),
      list(name = "bottom2box_labels", label = "Categorías del Bottom 2 Box", tipo_input = "categorias_escala", grupo = "estilo",
           ejemplo = "ej. Totalmente en desacuerdo, En desacuerdo",
           descripcion = "Qué categorías suman al Bottom 2 Box, por su nombre exacto tal como aparece en la escala."),
      list(name = "titulo_barra_extra",   label = "Título barra extra", tipo_input = "string", grupo = "textos",
           descripcion = "Encabezado de esa columna. Vacío usa el que corresponde al tipo (por ejemplo «Top 2 Box»)."),
      list(name = "prefijo_barra_extra",  label = "Prefijo barra extra",   tipo_input = "string", grupo = "textos"),
      list(name = "color_barra_extra",    label = "Color de la barra extra", tipo_input = "color", grupo = "estilo"),
      # --- Comparativo interanual de la columna extra ---------------------
      # `barra_extra_comparativo` (el histórico en sí) NO se expone aquí: es un
      # dato de cada pregunta, no una preferencia visual, y se declara en el
      # plan de láminas. Lo que vive aquí es cómo se JUZGA ese dato.
      list(name = "barra_extra_tendencia", label = "Flecha de tendencia", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Dibuja el triángulo que compara contra la medición anterior. Sin cambio no se dibuja nada."),
      list(name = "barra_extra_tolerancia_pp", label = "Tolerancia de la flecha (pp)", tipo_input = "number", grupo = "estilo",
           default = 0, min = 0, max = 100, step = 1, unidad = "pp",
           descripcion = "Diferencia mínima en puntos porcentuales para dibujar la flecha. Con 1, un 91 % contra 90 % no marca cambio."),
      list(name = "barra_extra_umbral_alto", label = "Umbral verde del Top 2 Box", tipo_input = "number", grupo = "estilo",
           default = 80, min = 0, max = 100, step = 1, unidad = "%",
           descripcion = "Desde este valor la cifra va en verde. Vara del informe de acreditación: 80."),
      list(name = "barra_extra_umbral_medio", label = "Umbral ámbar del Top 2 Box", tipo_input = "number", grupo = "estilo",
           default = 70, min = 0, max = 100, step = 1, unidad = "%",
           descripcion = "Desde este valor la cifra va en ámbar; por debajo, en rojo. Vara del informe de acreditación: 70."),

      # --- Eje Y + separación --------------------------------------------
      list(name = "ancho_max_eje_y",      label = "Ancho máximo eje Y",    tipo_input = "number", grupo = "filtro"),
      list(name = "invertir_barras",      label = "Invertir orden",        tipo_input = "bool",   grupo = "datos",
           descripcion = "Da la vuelta al orden de las filas. Útil cuando el instrumento las declara al revés de como se leen."),
      list(name = "alto_por_categoria",   label = "Alto por categoría (pulg.)", tipo_input = "number", grupo = "canvas"),

      # --- Leyenda --------------------------------------------------------
      list(name = "leyenda_posicion",     label = "Posición de la leyenda", tipo_input = "choice", grupo = "estilo",
           choices = list(
             list(value = "abajo",  label = "Abajo"),
             list(value = "arriba", label = "Arriba"),
             list(value = "derecha",label = "Derecha"),
             list(value = "izquierda",label = "Izquierda"),
             list(value = "ninguna",label = "Ocultar")
           )),
      list(name = "legend_key_cm",        label = "Tamaño icono leyenda",  tipo_input = "number", grupo = "estilo",
           descripcion = "Lado del cuadrito de color de la leyenda, en centímetros."),
      list(name = "legend_espaciado",     label = "Espaciado leyenda",     tipo_input = "number", grupo = "estilo"),
      list(name = "legend_n_por_fila",    label = "Items por fila leyenda", tipo_input = "number", grupo = "estilo"),
      list(name = "legend_gap_npc",        label = "Separación compacta leyenda", tipo_input = "number", grupo = "estilo",
           descripcion = "Separación horizontal fina entre ítems de la leyenda manual."),

      # --- Canvas ---------------------------------------------------------
      # B36/G-14: cada multiapilada reparte su ancho en columnas — tema
      # (títulos de bloque), nombres de base/actor, barras y columna extra.
      # Los cuatro anchos son fracciones del ancho total y se exponen todos:
      # un multi-tema con títulos largos necesita otra proporción que uno
      # de dos bloques cortos.
      list(name = "canvas_w_grupo",         label = "Ancho columna de tema",  tipo_input = "number", grupo = "canvas",
           descripcion = "Fracción del ancho para la columna de títulos de bloque/tema en multi-tema. 0 la colapsa (sin columna de tema)."),
      list(name = "canvas_w_buf_grupo_etq", label = "Espacio tema→bases",     tipo_input = "number", grupo = "canvas",
           descripcion = "Separación entre la columna de tema y la de nombres de base."),
      list(name = "canvas_w_etiquetas",     label = "Ancho columna de bases", tipo_input = "number", grupo = "canvas",
           descripcion = "Fracción del ancho para los nombres de base/actor de cada barra."),
      list(name = "canvas_w_buf_etq_bars",  label = "Espacio bases→barras", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_w_bars",          label = "Ancho zona de barras",   tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_w_buf_bars_extra",label = "Espacio barras→columna extra", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_w_extra",         label = "Ancho columna extra",    tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_toprow_in",     label = "Alto de la zona superior (pulg.)", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_header_in",     label = "Alto del encabezado (pulg.)",   tipo_input = "number", grupo = "canvas"),
      list(name = "encabezado_desplazamiento_in", label = "Mover encabezado", tipo_input = "number", grupo = "canvas"),
      list(name = "encabezado_separacion_in", label = "Separación título-subtítulo", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_legend_in",     label = "Alto de la leyenda (pulg.)", tipo_input = "number", grupo = "canvas"),
      list(name = "leyenda_desplazamiento_in", label = "Mover leyenda", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_caption_in",    label = "Alto del pie (pulg.)",      tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_panel_in",      label = "Alto fijo del panel (pulg.)", tipo_input = "number", grupo = "canvas",
           descripcion = "Fija el alto del área de barras en vez de dejar que se derive de las filas. Vacío = automático."),
      list(name = "canvas_min_filas",       label = "Filas virtuales mínimas", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_pad_bars_y_in",   label = "Margen vertical de las barras (pulg.)", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_gap_grupos",      label = "Separación entre bloques", tipo_input = "number", grupo = "canvas",
           descripcion = "Espacio vertical extra entre bloques temáticos, como fracción del alto de una fila."),

      # --- Grosor de barras ----------------------------------------------
      list(name = "grosor_modo",          label = "Modo de grosor", tipo_input = "choice", grupo = "canvas",
           choices = list(
             list(value = "auto", label = "Automático"),
             list(value = "manual", label = "Manual")
           )),
      list(name = "grosor_barras",        label = "Grosor de las barras", tipo_input = "number", grupo = "canvas"),
      list(name = "grosor_barras_mult",   label = "Grosor relativo (automático)", tipo_input = "number", grupo = "canvas"),

      list(name = "metodo_redondeo", label = "Método de redondeo", tipo_input = "choice", grupo = "valores",
           default = "estandar",
           choices = list(
             list(value = "estandar", label = "Redondeo estándar"),
             list(value = "reparto", label = "Reparto a 100 %")
           ),
           descripcion = "Estándar: cada cifra se redondea sola y el 0,5 sube, igual que SPSS y Excel; a cambio las cifras impresas pueden sumar 99 % o 101 %. Reparto: las cifras suman exactamente 100 %, a costa de que alguna se aleje de su valor real y de que una categoría con muy pocos casos pueda quedar rotulada 0 %.")
    )
  ),

  # =========================================================================
  # BARRAS AGRUPADAS
  # =========================================================================
  barras_agrupadas = list(
    titulo_humano = "Barras agrupadas",
    descripcion   = "Barras lado a lado (una por categoría), útil para comparar entre grupos. Puede tener una o varias series.",
    icono_ui      = "BarChartHorizontal",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "eje_y", "valores", "barra_extra")),

      # --- Serie y leyenda -----------------------------------------------
      # El `default` tiene que ser el del motor (`graficar_barras_agrupadas`).
      # Sin él, un preset guardado que no incluya la clave se pintaba como "No"
      # en la UI mientras el render usaba TRUE: el analista veía la leyenda
      # apagada y el gráfico salía con leyenda.
      list(name = "mostrar_leyenda",      label = "Mostrar leyenda",       tipo_input = "bool",   grupo = "estilo",
           default = TRUE,
           descripcion = "Con cruce, la leyenda es la única forma de saber qué serie es cuál. La serie única se oculta sola aunque esté en Sí."),
      list(name = "leyenda_posicion",     label = "Posición de la leyenda", tipo_input = "choice", grupo = "estilo",
           choices = list(
             list(value = "abajo",  label = "Abajo"),
             list(value = "arriba", label = "Arriba"),
             list(value = "derecha",label = "Derecha"),
             list(value = "izquierda",label = "Izquierda"),
             list(value = "ninguna",label = "Ocultar")
           )),
	      list(name = "colores_series",       label = "Colores por serie",     tipo_input = "series_colors", grupo = "estilo",
	           descripcion = "Asigna un color a cada serie que aparece en la leyenda."),
	      list(name = "orden_barras",         label = "Orden de barras",       tipo_input = "choice", grupo = "datos",
	           default = "instrumento",
	           choices = list(
	             list(value = "instrumento", label = "Orden del instrumento"),
	             list(value = "mayor_menor", label = "Mayor a menor"),
	             list(value = "menor_mayor", label = "Menor a mayor"),
	             # Tiene que estar también aquí: el preset y el graficador
	             # declaran el mismo selector, y el inspector mezcla los dos.
	             # Con «Manual» sólo en uno, la opción existía a medias.
	             list(value = "manual", label = "Manual (lo ordenas tú)")
	           ),
	           descripcion = "Define si las categorías respetan el orden del formulario, se ordenan por frecuencia o a mano."),
	      list(name = "otros_al_final",       label = "Otros al final",        tipo_input = "bool", grupo = "estilo",
	           default = TRUE,
	           descripcion = "Mueve categorías Otro/Otros al final del orden visual aunque su frecuencia sea alta."),
	      list(name = "invertir_barras",      label = "Invertir orden",        tipo_input = "bool",   grupo = "datos", default = TRUE),

      # --- Valores y cálculo ---------------------------------------------
      list(name = "mostrar_valores",      label = "Mostrar valores",       tipo_input = "bool",   grupo = "estilo", default = TRUE),
      list(name = "mostrar_n_en_etiquetas", label = "Mostrar frecuencia en porcentajes", tipo_input = "bool", grupo = "estilo",
           default = FALSE,
           descripcion = "Agrega la frecuencia entre paréntesis junto al porcentaje, por ejemplo 9% (16)."),
      list(name = "mostrar_ceros",        label = "Mostrar opciones 0%",   tipo_input = "bool",   grupo = "estilo",
           default = FALSE,
           descripcion = "Conserva opciones definidas en el instrumento aunque no tengan casos. Apágalo para graficar solo categorías con N."),
      list(name = "excluir_opciones", label = "Opciones a ocultar", tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "No se dibujan. En una pregunta de una sola respuesta, los porcentajes se recalculan sobre las opciones visibles. En una de varias respuestas no cambian: siguen sobre quienes respondieron la pregunta."),
      list(name = "max_categorias",       label = "Máximo de categorías",  tipo_input = "number", grupo = "filtro",
           default = 20,
           descripcion = "Número máximo de opciones visibles. Si hay más, conserva las más frecuentes y agrupa el resto como Otros solo en el gráfico."),
      list(name = "agrupar_resto_en_otros", label = "Agrupar excedente en Otros", tipo_input = "bool", grupo = "filtro",
           default = TRUE,
           descripcion = "Suma en Otros las categorías que pasan del máximo. Desactivado, el gráfico muestra todas las opciones."),
      list(name = "etiqueta_otros",       label = "Etiqueta Otros",        tipo_input = "string", grupo = "textos",
           default = "Otros"),
      list(name = "normalizar_etiquetas", label = "Normalización de etiquetas", tipo_input = "choice", grupo = "textos",
           default = "ninguna",
           choices = list(
             list(value = "ninguna", label = "Sin cambios"),
             list(value = "mayuscula_inicial", label = "Mayúscula inicial")
           ),
           descripcion = "Ajusta solo el texto visible de las etiquetas de categoría. No cambia códigos, orden ni porcentajes."),
      list(name = "decimales",            label = "Decimales",             tipo_input = "number", grupo = "filtro"),
      list(name = "umbral_etiqueta",      label = "Umbral mínimo para etiqueta", tipo_input = "number", grupo = "filtro",
           default = 0.001),
      list(name = "umbral_posicion",      label = "Ubicación de etiquetas pequeñas", tipo_input = "number", grupo = "filtro",
           default = 0.07,
           descripcion = "Por debajo de este valor relativo, la etiqueta se muestra fuera de la barra para que no se pierda."),

      # --- Barra extra (menos común acá) ---------------------------------
      list(name = "mostrar_barra_extra",  label = "Mostrar barra extra",   tipo_input = "bool",   grupo = "estilo", default = FALSE),
      list(name = "titulo_barra_extra",   label = "Título barra extra", tipo_input = "string", grupo = "textos",
           descripcion = "Texto que rotula la columna extra cuando se muestra."),
      list(name = "prefijo_barra_extra",  label = "Prefijo barra extra",   tipo_input = "string", grupo = "textos",
           descripcion = "Texto antes del valor extra. Déjalo vacío para mostrar solo el valor."),
      list(name = "size_barra_extra",     label = "Tamaño texto barra extra", tipo_input = "number", grupo = "estilo"),
      list(name = "color_texto_barras",   label = "Color texto en barras", tipo_input = "color", grupo = "estilo"),
      list(name = "color_texto_barras_fuera", label = "Color texto fuera de barras", tipo_input = "color", grupo = "estilo"),
      list(name = "size_texto_barras",    label = "Tamaño texto en barras", tipo_input = "number", grupo = "estilo"),
      list(name = "grosor_barras",        label = "Grosor de las barras", tipo_input = "number", grupo = "canvas"),

      # --- Eje Y / labels -------------------------------------------------
      list(name = "ancho_max_eje_y",      label = "Ancho de texto de etiquetas", tipo_input = "number", grupo = "filtro", default = 30),
      list(name = "lineheight_eje_y",     label = "Interlineado de etiquetas", tipo_input = "number", grupo = "estilo",
           default = 1.05,
           min = 0.75,
           max = 1.60,
           step = 0.05,
           descripcion = "Separación vertical entre líneas cuando una etiqueta de categoría se envuelve en varias filas."),
      list(name = "wrap_y",               label = "Caracteres por línea en el eje vertical",            tipo_input = "number", grupo = "filtro"),

      # --- Canvas ---------------------------------------------------------
      list(name = "canvas_w_etiquetas",     label = "Ancho columna etiquetas", tipo_input = "number", grupo = "canvas", default = 0.22),
      list(name = "canvas_w_buf_etq_bars",  label = "Espacio etiquetas→barras", tipo_input = "number", grupo = "canvas", default = 0.02),
      list(name = "canvas_w_bars",          label = "Ancho zona de barras",   tipo_input = "number", grupo = "canvas", default = 0.58),
      list(name = "canvas_w_buf_bars_extra",label = "Espacio barras→extra",   tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_w_extra",         label = "Ancho columna extra",    tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_toprow_in",     label = "Alto de la zona superior (pulg.)", tipo_input = "number", grupo = "canvas", default = 0.10),
      list(name = "canvas_h_header_in",     label = "Alto del encabezado (pulg.)",   tipo_input = "number", grupo = "canvas", default = 0.70),
      list(name = "encabezado_desplazamiento_in", label = "Mover encabezado", tipo_input = "number", grupo = "canvas"),
      list(name = "encabezado_separacion_in", label = "Separación título-subtítulo", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_legend_in",     label = "Alto de la leyenda (pulg.)",      tipo_input = "number", grupo = "canvas", default = 0),
      list(name = "leyenda_desplazamiento_in", label = "Mover leyenda", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_caption_in",    label = "Alto del pie (pulg.)",          tipo_input = "number", grupo = "canvas", default = 0),
      list(name = "canvas_min_filas",        label = "Filas mínimas para grosor", tipo_input = "number", grupo = "canvas", default = 8),
      list(name = "alto_por_categoria",     label = "Alto por categoría (pulg.)", tipo_input = "number", grupo = "canvas", default = 0.48)
    )
  ),

  # =========================================================================
  # BARRAS CATEGORICAS
  # =========================================================================
  barras_categoricas = list(
    titulo_humano = "Barras categóricas",
    descripcion   = "Estilo global para gráficos de pocas categorías, con una barra vertical y color propio por categoría. Recomendado hasta 10 categorías.",
    icono_ui      = "ChartColumn",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "ejes", "valores")),

      list(name = "max_categorias", label = "Máximo de categorías", tipo_input = "number", grupo = "filtro",
           default = 10, min = 1, max = 10, step = 1,
           descripcion = "Límite visual del motor. Para más categorías usa barras agrupadas."),
      list(name = "agrupar_resto_en_otros", label = "Agrupar excedente en Otros", tipo_input = "bool", grupo = "filtro",
           default = FALSE,
           descripcion = "Si hay más categorías que el máximo, agrupa el resto. Por defecto se exige revisar el gráfico."),
      list(name = "etiqueta_otros", label = "Etiqueta Otros", tipo_input = "string", grupo = "textos",
           default = "Otros"),
      list(name = "orden_barras", label = "Orden de barras", tipo_input = "choice", grupo = "datos",
           default = "instrumento",
           choices = list(
             list(value = "instrumento", label = "Orden del instrumento"),
             list(value = "mayor_menor", label = "Mayor a menor"),
             list(value = "menor_mayor", label = "Menor a mayor")
           )),
      list(name = "normalizar_etiquetas", label = "Normalización de etiquetas", tipo_input = "choice", grupo = "textos",
           default = "ninguna",
           choices = list(
             list(value = "ninguna", label = "Sin cambios"),
             list(value = "mayuscula_inicial", label = "Mayúscula inicial")
           ),
           descripcion = "Ajusta solo el texto visible de las categorías."),

      list(name = "formato_valor", label = "Formato de etiquetas", tipo_input = "choice", grupo = "valores",
           default = "porcentaje",
           descripcion = "Un gráfico de porcentajes muestra porcentajes. La frecuencia se agrega solo si la pides.",
           choices = list(
             list(value = "valor", label = "Valor"),
             list(value = "n", label = "Frecuencia"),
             list(value = "porcentaje", label = "Porcentaje"),
             list(value = "porcentaje_n", label = "Porcentaje + frecuencia"),
             list(value = "valor_n", label = "Valor + frecuencia")
           )),
      list(name = "mostrar_valores", label = "Mostrar etiquetas", tipo_input = "bool", grupo = "valores", default = TRUE),
      list(name = "mostrar_frecuencia", label = "Mostrar frecuencia", tipo_input = "bool", grupo = "valores", default = FALSE,
           descripcion = "Agrega el conteo junto al porcentaje. Apagado por defecto."),
      list(name = "decimales", label = "Decimales", tipo_input = "number", grupo = "valores", default = 0),
      list(name = "size_texto_barras", label = "Tamaño de etiquetas", tipo_input = "number", grupo = "valores", default = 5.6),
      list(name = "color_texto_barras", label = "Color de etiquetas", tipo_input = "color", grupo = "valores", default = "#081F5C"),

      list(name = "mostrar_promedio", label = "Mostrar promedio en pie", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Agrega un promedio al pie cuando existe un valor numérico o códigos numéricos."),
      list(name = "promedio_label", label = "Etiqueta del promedio", tipo_input = "string", grupo = "valores", default = "Promedio"),
      list(name = "promedio_decimales", label = "Decimales del promedio", tipo_input = "number", grupo = "valores", default = 1),
      list(name = "promedio_maximo", label = "Máximo de escala", tipo_input = "number", grupo = "valores",
           descripcion = "Opcional. Si lo completas, el pie puede decir Promedio: 3.5 / 4."),

      list(name = "colores_categorias", label = "Colores por categoría", tipo_input = "series_colors", grupo = "estilo",
           descripcion = "Asigna colores a categorías específicas. Si está vacío, se usa la paleta Pulso."),
      list(name = "mostrar_eje_y", label = "Mostrar eje Y", tipo_input = "bool", grupo = "estilo", default = FALSE),
      list(name = "mostrar_linea_eje_x", label = "Mostrar línea del eje X", tipo_input = "bool", grupo = "estilo", default = FALSE),
      list(name = "mostrar_linea_eje_y", label = "Mostrar línea del eje Y", tipo_input = "bool", grupo = "estilo", default = FALSE),
      list(name = "mostrar_grid_y", label = "Mostrar grilla horizontal", tipo_input = "bool", grupo = "estilo", default = FALSE),
      list(name = "color_ejes", label = "Color de ejes", tipo_input = "color", grupo = "estilo", default = "#081F5C"),
      list(name = "size_ejes", label = "Tamaño de ejes", tipo_input = "number", grupo = "estilo", default = 16),

      list(name = "grosor_barras", label = "Grosor de barras", tipo_input = "number", grupo = "espacio",
           default = 0.76, min = 0.25, max = 0.95, step = 0.01),
      list(name = "ancho_max_eje_x", label = "Caracteres por línea en las etiquetas", tipo_input = "number", grupo = "espacio",
           default = 18, min = 6, max = 40, step = 1),
      list(name = "limite_y", label = "Límite del eje Y", tipo_input = "number", grupo = "espacio",
           descripcion = "Vacío = automático."),
      list(name = "expand_y", label = "Aire superior", tipo_input = "number", grupo = "espacio",
           default = 0.14, min = 0, max = 0.50, step = 0.01),

      list(name = "metodo_redondeo", label = "Método de redondeo", tipo_input = "choice", grupo = "valores",
           default = "estandar",
           choices = list(
             list(value = "estandar", label = "Redondeo estándar"),
             list(value = "reparto", label = "Reparto a 100 %")
           ),
           descripcion = "Estándar: cada cifra se redondea sola y el 0,5 sube, igual que SPSS y Excel; a cambio las cifras impresas pueden sumar 99 % o 101 %. Reparto: las cifras suman exactamente 100 %, a costa de que alguna se aleje de su valor real y de que una categoría con muy pocos casos pueda quedar rotulada 0 %.")
    )
  ),

  # =========================================================================
  # NUBE DE PALABRAS
  # =========================================================================
  nube_palabras = list(
    titulo_humano = "Nube de palabras",
    descripcion   = "Estilo de las nubes de palabras de respuestas abiertas. Se aplica solo en las láminas de «Otros».",
    icono_ui      = "Cloud",
    args = list(
      list(name = "max_palabras", label = "Máximo de palabras", tipo_input = "number", grupo = "filtro", default = 40),
      list(name = "min_chars", label = "Mínimo de caracteres", tipo_input = "number", grupo = "filtro", default = 3),
      list(name = "colores_palabras", label = "Colores de palabras", tipo_input = "series_colors", grupo = "estilo",
           descripcion = "Paleta cíclica para colorear los términos. Vacía, la nube usa el degradado de azul por menciones."),
      list(name = "size_titulo", label = "Tamaño título", tipo_input = "number", grupo = "estilo", default = 16),
      list(name = "size_subtitulo", label = "Tamaño subtítulo", tipo_input = "number", grupo = "estilo", default = 12),
      list(name = "size_nota_pie", label = "Tamaño nota al pie", tipo_input = "number", grupo = "estilo", default = 10)
    )
  ),

  # =========================================================================
  # BARRAS NUMÉRICAS (medias, KPIs)
  # =========================================================================
  barras_numericas = list(
    titulo_humano = "Barras numéricas",
    descripcion   = "Barras de valores numéricos (medias, sumas, conteos). Útil para KPIs comparativos. Suele ir con orientación vertical y valor sobre cada barra.",
    icono_ui      = "BarChart",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "valores")),

      list(name = "orientacion",          label = "Orientación",            tipo_input = "choice", grupo = "estilo",
           default = "vertical",
           choices = list(
             list(value = "vertical",   label = "Vertical",   hint = "Barras de abajo hacia arriba."),
             list(value = "horizontal", label = "Horizontal", hint = "Barras de izquierda a derecha.")
           )),

      # --- Valores -------------------------------------------------------
      list(name = "mostrar_valores",      label = "Mostrar valor dentro",  tipo_input = "bool",   grupo = "estilo",
           default = TRUE,
           descripcion = "Escribe el valor dentro de cada barra."),
      list(name = "color_texto_barras",   label = "Color texto en barras", tipo_input = "color", grupo = "estilo",
           default = "white"),
      list(name = "size_texto_barras",    label = "Tamaño texto en barras", tipo_input = "number", grupo = "estilo", default = 4.4),
      list(name = "decimales",            label = "Decimales",             tipo_input = "number", grupo = "filtro",
           descripcion = "Decimales del valor. Ej. 1 → '4.3', 0 → '4'."),

      # --- N sobre barras ------------------------------------------------
      list(name = "mostrar_n_sobre_barras", label = "Mostrar N arriba de cada barra", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Imprime 'N = 120' encima de cada barra. Útil cuando el tamaño muestral varía entre grupos."),
      list(name = "prefijo_n_sobre_barras", label = "Prefijo del N",        tipo_input = "string", grupo = "textos",
           default = "N = "),
      list(name = "size_n_sobre_barras",    label = "Tamaño texto N",       tipo_input = "number", grupo = "estilo", default = 3.6),
      list(name = "color_n_sobre_barras",   label = "Color texto N",        tipo_input = "color", grupo = "estilo", default = "#0B3A67"),

      # --- Eje Y ---------------------------------------------------------
      list(name = "mostrar_eje_y",        label = "Mostrar eje Y numérico", tipo_input = "bool",   grupo = "estilo",
           default = FALSE,
           default = TRUE,
           descripcion = "Si los valores están dentro de las barras, normalmente el eje Y sobra."),

      # --- Serie ---------------------------------------------------------
      list(name = "colores_series",       label = "Colores por serie",     tipo_input = "series_colors", grupo = "estilo",
           descripcion = "Asigna un color a cada serie que aparece en la leyenda."),
      list(name = "mostrar_leyenda",      label = "Mostrar leyenda",       tipo_input = "bool",   grupo = "estilo", default = TRUE),
      list(name = "leyenda_posicion",     label = "Posición leyenda",      tipo_input = "choice", grupo = "estilo",
           choices = list(
             list(value = "abajo",   label = "Abajo"),
             list(value = "arriba",  label = "Arriba"),
             list(value = "derecha", label = "Derecha"),
             list(value = "izquierda", label = "Izquierda"),
             list(value = "ninguna", label = "Ocultar")
           )),

      # --- Canvas ---------------------------------------------------------
      list(name = "canvas_h_title",       label = "Alto de la zona del título (pulg.)",  tipo_input = "number", grupo = "canvas", default = 0.12),
      list(name = "canvas_h_legend",      label = "Alto de la leyenda (pulg.)",      tipo_input = "number", grupo = "canvas", default = 0.10),
      list(name = "canvas_h_caption",     label = "Alto del pie (pulg.)",          tipo_input = "number", grupo = "canvas", default = 0),
      list(name = "canvas_pad_top",       label = "Margen superior (pulg.)",  tipo_input = "number", grupo = "canvas", default = 0.01),

      # --- Textos --------------------------------------------------------
      list(name = "nota_pie",             label = "Nota al pie (fijo)",    tipo_input = "string", grupo = "textos",
           descripcion = "Texto opcional que siempre va al pie. Si está vacío, se usa la base automática.")
    )
  ),

  # =========================================================================
  # HISTOGRAMA
  # =========================================================================
  histograma = list(
    titulo_humano = "Histograma",
    descripcion   = "Estilo global para histogramas. Permite mostrar distribución de una variable numérica y apilarla por grupos.",
    icono_ui      = "ChartColumnStacked",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "valores", "ejes")),

      list(name = "modo", label = "Qué muestra la barra", tipo_input = "choice", grupo = "valores",
           default = "porcentaje_total",
           choices = list(
             list(value = "porcentaje_total", label = "% del total"),
             list(value = "porcentaje_bin",   label = "% dentro del intervalo"),
             list(value = "conteo",           label = "Conteos")
           )),
      list(name = "ancho_bin", label = "Ancho del intervalo", tipo_input = "number", grupo = "datos",
           descripcion = "Tamaño de cada intervalo. Ejemplo: 2 para edades de dos en dos."),
      list(name = "bins", label = "Número de intervalos", tipo_input = "number", grupo = "datos",
           default = 8),
      list(name = "limite_inferior", label = "Límite inferior", tipo_input = "number", grupo = "datos"),
      list(name = "limite_superior", label = "Límite superior", tipo_input = "number", grupo = "datos"),
      list(name = "mostrar_bins_vacios", label = "Mostrar intervalos vacíos", tipo_input = "bool", grupo = "datos", default = TRUE,
           descripcion = "Si se desactiva, oculta rangos sin casos para compactar el histograma."),
      list(name = "excluir_grupos", label = "Excluir grupos del apilado", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Oculta grupos como 'Prefiero no responder' cuando el apilado debe mostrar solo categorías sustantivas."),
      list(name = "orden_grupos", label = "Orden de grupos", tipo_input = "codigos_list", grupo = "datos",
           descripcion = "Orden opcional para los grupos apilados. Ejemplo: Hombre, Mujer."),

      list(name = "mostrar_valores", label = "Mostrar etiquetas", tipo_input = "bool", grupo = "valores", default = TRUE),
      list(name = "mostrar_frecuencia", label = "Mostrar frecuencia junto al %", tipo_input = "bool", grupo = "valores", default = FALSE,
           descripcion = "Rotula conteo y porcentaje: 76 (42%) con una barra por valor; 42% (76) con intervalos o grupos. Apagado por defecto."),
      list(name = "mostrar_resumen_grupos_subtitulo", label = "Resumen de grupos en subtítulo", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Agrega al subtítulo la distribución general de los grupos visibles. Ejemplo: Sexo: Hombre 82% · Mujer 18%."),
      list(name = "prefijo_resumen_grupos_subtitulo", label = "Prefijo del resumen de grupos", tipo_input = "string", grupo = "valores",
           default = "",
           descripcion = "Texto opcional antes del resumen. Ejemplo: Sexo: "),
      list(name = "separador_resumen_grupos_subtitulo", label = "Separador del resumen de grupos", tipo_input = "string", grupo = "valores",
           default = ", ",
           descripcion = "Separador entre grupos dentro del subtítulo."),
      list(name = "pos_y_subtitulo", label = "Separación título-subtítulo", tipo_input = "number", grupo = "textos",
           default = 0.25, min = 0.05, max = 0.55, step = 0.01,
           descripcion = "Posición vertical del subtítulo dentro del encabezado del gráfico. Valores menores lo bajan y lo separan más del título."),
      list(name = "mostrar_n_intervalo", label = "Frecuencia del intervalo encima de la barra", tipo_input = "bool", grupo = "valores",
           default = FALSE,
           descripcion = "Escribe cuántos casos tiene cada intervalo sobre su barra, sin tocar las etiquetas de los segmentos. Da el N del tramo mientras los segmentos muestran porcentajes."),
      list(name = "posicion_etiquetas", label = "Ubicación de etiquetas", tipo_input = "choice", grupo = "valores",
           default = "segmento",
           choices = list(
             list(value = "segmento", label = "Dentro de segmentos"),
             list(value = "cima",     label = "Encima de la barra"),
             list(value = "ninguna",  label = "Sin etiquetas")
           )),
      list(name = "etiqueta_cima_modo", label = "Contenido de etiqueta superior", tipo_input = "choice", grupo = "valores",
           default = "conteos_grupo",
           choices = list(
             list(value = "conteos_grupo", label = "Conteos por grupo"),
             list(value = "conteo_total",  label = "Conteo total"),
             list(value = "porcentaje_conteos_grupo", label = "Porcentaje total + conteos por grupo"),
             list(value = "porcentaje_grupo_conteos_grupo", label = "Porcentaje por grupo + conteos")
           )),
      list(name = "etiqueta_cima_formato", label = "Formato de etiqueta superior", tipo_input = "choice", grupo = "valores",
           default = "lineal",
           choices = list(
             list(value = "lineal", label = "Una línea"),
             list(value = "dos_lineas", label = "Dos líneas")
           )),
      list(name = "etiqueta_cima_orden_grupo", label = "Orden conteo/porcentaje por grupo", tipo_input = "choice", grupo = "valores",
           default = "frecuencia_porcentaje",
           choices = list(
             list(value = "frecuencia_porcentaje", label = "Conteo y porcentaje: H 5(10%)"),
             list(value = "porcentaje_frecuencia", label = "Porcentaje y conteo: H 10%(5)")
           )),
      list(name = "abreviaturas_grupos", label = "Abreviaturas de grupos", tipo_input = "codigos_list", grupo = "valores",
           descripcion = "Mapa opcional para etiquetas superiores. Ejemplo: Hombre = H, Mujer = M."),
      list(name = "color_etiqueta_cima", label = "Color de etiqueta superior", tipo_input = "color", grupo = "valores", default = "#06245C"),
      list(name = "size_etiqueta_cima", label = "Tamaño de etiqueta superior", tipo_input = "number", grupo = "valores", default = 4.2),
      list(name = "decimales", label = "Decimales", tipo_input = "number", grupo = "valores", default = 0),
      list(name = "umbral_etiqueta", label = "Mínimo para mostrar etiqueta", tipo_input = "number", grupo = "valores",
           default = 0.04,
           descripcion = "Segmentos más pequeños que este valor quedan sin etiqueta para evitar solapamientos."),
      list(name = "color_texto_barras", label = "Color de etiquetas", tipo_input = "color", grupo = "valores", default = "white"),
      list(name = "size_texto_barras", label = "Tamaño de etiquetas", tipo_input = "number", grupo = "valores", default = 4.8),

      list(name = "colores_grupos", label = "Colores por grupo", tipo_input = "series_colors", grupo = "estilo",
           descripcion = "Paleta para los grupos apilados."),
      list(name = "mostrar_leyenda", label = "Mostrar leyenda", tipo_input = "bool", grupo = "leyenda", default = TRUE),
      list(name = "leyenda_posicion", label = "Posición de leyenda", tipo_input = "choice", grupo = "leyenda",
           default = "abajo",
           choices = list(
             list(value = "abajo", label = "Abajo"),
             list(value = "arriba", label = "Arriba"),
             list(value = "derecha", label = "Derecha"),
             list(value = "izquierda", label = "Izquierda"),
             list(value = "ninguna", label = "Ocultar")
           )),
      list(name = "legend_n_por_fila", label = "Elementos de leyenda por fila", tipo_input = "number", grupo = "leyenda", default = 4),
      list(name = "legend_key_cm", label = "Tamaño del marcador", tipo_input = "number", grupo = "leyenda", default = 0.32),
      list(name = "legend_espaciado", label = "Separación de leyenda", tipo_input = "number", grupo = "leyenda", default = 0.6),
      list(name = "legend_text_gap", label = "Separación marcador-texto", tipo_input = "number", grupo = "leyenda", default = 0.12),
      list(name = "size_leyenda", label = "Tamaño de leyenda", tipo_input = "number", grupo = "leyenda", default = 10),

      list(name = "ancho_barras", label = "Ancho de barras", tipo_input = "number", grupo = "espacio", default = 0.78),
      list(name = "mostrar_eje_y", label = "Mostrar eje Y", tipo_input = "bool", grupo = "estilo", default = TRUE),
      list(name = "wrap_eje_x", label = "Caracteres por línea en los intervalos", tipo_input = "number", grupo = "espacio", default = 14),
      list(name = "canvas_h_title", label = "Alto de encabezado", tipo_input = "number", grupo = "espacio", default = 0.12),
      list(name = "canvas_h_legend", label = "Alto de leyenda", tipo_input = "number", grupo = "espacio", default = 0.12),
      list(name = "canvas_h_caption", label = "Alto de pie", tipo_input = "number", grupo = "espacio", default = 0.04)
    )
  ),

  # =========================================================================
  # PIE
  # =========================================================================
  pie = list(
    titulo_humano = "Pie",
    descripcion   = "Pie con porcentajes. La dona hereda de aquí su configuración por defecto.",
    icono_ui      = "PieChart",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "leyenda", "etiquetas")),

      list(name = "tipo_pie",             label = "Tipo",                   tipo_input = "choice", grupo = "estilo",
           default = "pie",
           choices = list(
             list(value = "pie",   label = "Pie lleno"),
             list(value = "donut", label = "Donut (con hueco)")
           )),

      # --- Etiquetas porcentuales ---------------------------------------
      list(name = "mostrar_etiquetas_pct", label = "Mostrar porcentajes",  tipo_input = "bool",   grupo = "estilo", default = TRUE),
      list(name = "mostrar_n_en_etiquetas", label = "Mostrar n junto al %", tipo_input = "bool",   grupo = "estilo", default = FALSE),
      list(name = "size_etiquetas_pct",    label = "Tamaño etiquetas %",   tipo_input = "number", grupo = "estilo", default = 5),
      list(name = "color_etiquetas_pct",   label = "Color etiquetas %",    tipo_input = "color", grupo = "estilo", default = "white"),
      list(name = "etiquetas_negrita",     label = "Etiquetas en negrita", tipo_input = "bool",   grupo = "estilo", default = TRUE),

      # --- Leyenda -------------------------------------------------------
      # `graficar_pie()` solo acepta abajo o derecha; «Ocultar» (`ninguna`)
      # reventaba su `match.arg` y se retiró del catálogo.
      list(name = "leyenda_posicion",      label = "Posición leyenda",     tipo_input = "choice", grupo = "estilo",
           default = "abajo",
           choices = list(
             list(value = "abajo",   label = "Abajo"),
             list(value = "derecha", label = "Derecha")
           )),
      list(name = "size_leyenda",         label = "Tamaño leyenda",        tipo_input = "number", grupo = "estilo", default = 11),
      list(name = "tamano_key_cm",        label = "Tamaño icono leyenda (cm)", tipo_input = "number", grupo = "estilo", default = 0.45),
      list(name = "espaciado_vertical_cm",label = "Espaciado vertical leyenda (cm)", tipo_input = "number", grupo = "estilo", default = 0.30),
      list(name = "ncol_leyenda_bajo",    label = "Columnas leyenda (abajo)", tipo_input = "number", grupo = "estilo", default = 2,
           descripcion = "Solo aplica cuando la leyenda va abajo. Distribuye los items en N columnas."),
      list(name = "invertir_leyenda",     label = "Invertir orden leyenda", tipo_input = "bool",   grupo = "estilo", default = TRUE),

      # --- Título y orden ------------------------------------------------
      list(name = "pos_titulo",           label = "Posición del título",   tipo_input = "choice", grupo = "textos",
           default = "centro",
           choices = list(
             list(value = "centro",    label = "Centro"),
             list(value = "izquierda", label = "Izquierda"),
             list(value = "derecha",   label = "Derecha")
           )),
      list(name = "size_titulo",          label = "Tamaño título",         tipo_input = "number", grupo = "estilo", default = 13),
      list(name = "subtitulo",            label = "Subtítulo (fijo)",      tipo_input = "string", grupo = "textos"),
      list(name = "nota_pie",             label = "Nota al pie (fija)",    tipo_input = "string", grupo = "textos"),
      list(name = "umbral_etiqueta_pct", label = "Ocultar porcentajes por debajo de", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 1, step = 0.01, unidad = "proporción",
           descripcion = "0 muestra todos los porcentajes, que es el comportamiento por defecto. Súbelo para esconder las porciones pequeñas."),
      # El selector va PRIMERO y el editor manual detrás: el editor es el
      # cuerpo de uno de los modos, y leerlo antes de saber que existe el modo
      # deja al analista con una lista que no sabe si aplica. El orden de esta
      # lista es el orden en el que el inspector los pinta.
      list(name = "ordenar_categorias",   label = "Orden de las categorías", tipo_input = "choice", grupo = "datos",
           default = "natural",
           choices = list(
             list(value = "natural", label = "Natural (orden del instrumento)"),
             list(value = "asc",     label = "Ascendente (menor → mayor)"),
             list(value = "desc",    label = "Descendente (mayor → menor)"),
             list(value = "manual",  label = "Manual (lo ordenas tú)")
           )),
      list(name = "orden_categorias_manual", label = "Orden manual de categorías", tipo_input = "orden_categorias", grupo = "datos",
           via_overrides = TRUE,
           depende = list(arg = "ordenar_categorias", valores = list("manual")),
           descripcion = "Las etiquetas en el orden exacto que quieres. Los modos automáticos dependen de los datos, así que la leyenda cambia de orden entre láminas; éste no."),

      # --- Canvas --------------------------------------------------------
      list(name = "canvas_h_title",         label = "Alto de la zona del título (pulg.)", tipo_input = "number", grupo = "canvas", default = 0.08),
      list(name = "canvas_h_caption",       label = "Alto de la zona del pie (pulg.)",    tipo_input = "number", grupo = "canvas", default = 0),
      list(name = "canvas_h_legend_bottom", label = "Alto de la leyenda inferior (pulg.)", tipo_input = "number", grupo = "canvas", default = 0.14),
      list(name = "canvas_w_legend_right",  label = "Ancho leyenda derecha", tipo_input = "number", grupo = "canvas",
           descripcion = "Fracción del ancho reservada cuando la leyenda va a la derecha. Ej. 0.30 = 30% para la leyenda."),
      list(name = "canvas_pad_top",         label = "Margen superior (pulg.)", tipo_input = "number", grupo = "canvas", default = 0),

      # --- Debug ---------------------------------------------------------
      # Era `debug_lw`, que `graficar_pie()` no acepta: el motor lo descartaba en
      # silencio y el control no hacia nada. El arg real es `debug_ph_lwd`.
      list(name = "debug_ph_lwd",         label = "Grosor de las guías",    tipo_input = "number", grupo = "avanzado", default = 1),

      list(name = "decimales_pct", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros)."),
      list(name = "metodo_redondeo", label = "Método de redondeo", tipo_input = "choice", grupo = "valores",
           default = "estandar",
           choices = list(
             list(value = "estandar", label = "Redondeo estándar"),
             list(value = "reparto", label = "Reparto a 100 %")
           ),
           descripcion = "Estándar: cada cifra se redondea sola y el 0,5 sube, igual que SPSS y Excel; a cambio las cifras impresas pueden sumar 99 % o 101 %. Reparto: las cifras suman exactamente 100 %, a costa de que alguna se aleje de su valor real y de que una categoría con muy pocos casos pueda quedar rotulada 0 %.")
    )
  ),

  # =========================================================================
  # DONUT (hereda pie)
  # =========================================================================
  donut = list(
    titulo_humano = "Gráfico de dona",
    descripcion   = "Pie con hueco central. Hereda la configuración del pie; lo que se ajuste aquí sólo la reemplaza.",
    icono_ui      = "CircleDot",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "leyenda", "etiquetas")),

      list(name = "tipo_pie",             label = "Tipo",                   tipo_input = "choice", grupo = "estilo", default = "donut",
           choices = list(
             list(value = "pie",   label = "Torta"),
             list(value = "donut", label = "Dona")
           )),
      list(name = "donut_hole",           label = "Tamaño del hueco",      tipo_input = "number", grupo = "estilo", default = 0.60,
           descripcion = "Fracción del radio ocupada por el hueco central. 0 = pie, 0.4 = donut grueso, 0.7 = donut fino."),

      # El donut hereda del pie en el MOTOR, no en la UI: el payload que arma
      # el inspector (`.presets_metadata_payload()`) sirve los args propios de
      # cada preset sin buscar padre. Sin estas dos líneas el donut no tenía
      # ningún control de orden — ni siquiera para ver el modo que el proyecto
      # ya trae guardado.
      list(name = "ordenar_categorias",   label = "Orden de las categorías", tipo_input = "choice", grupo = "datos",
           default = "natural",
           choices = list(
             list(value = "natural", label = "Natural (orden del instrumento)"),
             list(value = "asc",     label = "Ascendente (menor → mayor)"),
             list(value = "desc",    label = "Descendente (mayor → menor)"),
             list(value = "manual",  label = "Manual (lo ordenas tú)")
           )),
      list(name = "orden_categorias_manual", label = "Orden manual de categorías", tipo_input = "orden_categorias", grupo = "datos",
           via_overrides = TRUE,
           depende = list(arg = "ordenar_categorias", valores = list("manual")),
           descripcion = "Las etiquetas en el orden exacto que quieres. Los modos automáticos dependen de los datos, así que la leyenda cambia de orden entre láminas; éste no."),
      list(name = "leyenda_posicion",     label = "Posición leyenda",      tipo_input = "choice", grupo = "estilo",
           default = "derecha",
           choices = list(
             list(value = "abajo",   label = "Abajo"),
             list(value = "derecha", label = "Derecha"),
             list(value = "ninguna", label = "Ocultar")
           )),
      list(name = "size_titulo",          label = "Tamaño título",         tipo_input = "number", grupo = "estilo"),
      list(name = "size_leyenda",         label = "Tamaño leyenda",        tipo_input = "number", grupo = "estilo"),
      list(name = "size_etiquetas_pct",   label = "Tamaño etiquetas %",    tipo_input = "number", grupo = "estilo"),
      list(name = "tamano_key_cm",        label = "Tamaño icono leyenda (cm)", tipo_input = "number", grupo = "estilo"),
      list(name = "espaciado_vertical_cm",label = "Espaciado vertical leyenda (cm)", tipo_input = "number", grupo = "estilo"),
      list(name = "ncol_leyenda_bajo",    label = "Columnas leyenda (abajo)", tipo_input = "number", grupo = "estilo"),
      list(name = "canvas_h_title",       label = "Alto de la zona del título (pulg.)", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_legend_bottom", label = "Alto de la leyenda inferior (pulg.)", tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_w_legend_right",label = "Ancho leyenda derecha", tipo_input = "number", grupo = "canvas"),

      list(name = "decimales_pct", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros)."),
      list(name = "metodo_redondeo", label = "Método de redondeo", tipo_input = "choice", grupo = "valores",
           default = "estandar",
           choices = list(
             list(value = "estandar", label = "Redondeo estándar"),
             list(value = "reparto", label = "Reparto a 100 %")
           ),
           descripcion = "Estándar: cada cifra se redondea sola y el 0,5 sube, igual que SPSS y Excel; a cambio las cifras impresas pueden sumar 99 % o 101 %. Reparto: las cifras suman exactamente 100 %, a costa de que alguna se aleje de su valor real y de que una categoría con muy pocos casos pueda quedar rotulada 0 %.")
    )
  ),

  # =========================================================================
  # RADAR + TABLA (el más denso en args — 40+)
  # =========================================================================
  barras_divergentes = list(
    titulo_humano = "Barras divergentes",
    descripcion   = "Estilo global de la escala centrada en cero: grosor, cifras, saldo y leyenda.",
    icono_ui      = "AlignHorizontalJustifyCenter",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "leyenda", "valores", "ejes")),

      list(name = "grosor_barras", label = "Grosor de barras", tipo_input = "number", grupo = "espacio",
           default = 0.68, min = 0.25, max = 0.95, step = 0.01),
      list(name = "size_valores", label = "Tamaño de las cifras", tipo_input = "number", grupo = "valores",
           default = 3.0, min = 1.5, max = 8, step = 0.1),
      list(name = "color_texto_barras", label = "Color de las cifras", tipo_input = "color", grupo = "valores",
           default = "#FFFFFF",
           descripcion = "Las cifras van dentro del segmento, así que necesitan contraste con el relleno."),
      list(name = "etiqueta_saldo", label = "Etiqueta del saldo", tipo_input = "string", grupo = "valores",
           default = "Saldo"),
      list(name = "mostrar_leyenda", label = "Mostrar leyenda", tipo_input = "bool", grupo = "estilo",
           default = TRUE),
      list(name = "leyenda_posicion", label = "Posición de la leyenda", tipo_input = "choice", grupo = "estilo",
           default = "abajo",
           choices = list(
             list(value = "abajo", label = "Abajo"),
             list(value = "arriba", label = "Arriba"),
             list(value = "derecha", label = "Derecha"),
             list(value = "izquierda", label = "Izquierda"),
             list(value = "ninguna", label = "Ocultar")
           )),
      list(name = "color_ejes", label = "Color de ejes", tipo_input = "color", grupo = "estilo", default = "#081F5C"),
      list(name = "size_ejes", label = "Tamaño de ejes", tipo_input = "number", grupo = "estilo", default = 9),

      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros).")
    )
  ),

  puntos_comparativos = list(
    titulo_humano = "Un porcentaje por grupo",
    descripcion   = "Estilo global de la comparación descriptiva: una barra y una etiqueta con porcentaje y n válido por grupo. El subtítulo y la nota metodológica los fija el motor y este preset no los reemplaza.",
    icono_ui      = "CircleDot",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "valores", "ejes")),

      list(name = "color_punto", label = "Color del punto", tipo_input = "color", grupo = "estilo",
           default = "#002457"),
      list(name = "size_punto", label = "Tamaño del punto", tipo_input = "number", grupo = "estilo",
           default = 4.2, min = 1, max = 8, step = 0.2),
      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 3, step = 1,
           descripcion = "Precisión del porcentaje mostrado; el conteo n siempre permanece entero."),
      list(name = "color_etiqueta", label = "Color de la etiqueta", tipo_input = "color", grupo = "valores",
           default = "#081F5C"),
      list(name = "size_etiqueta", label = "Tamaño de la etiqueta", tipo_input = "number", grupo = "valores",
           default = 3.2, min = 1.5, max = 8, step = 0.1),
      list(name = "mostrar_grid_x", label = "Mostrar grilla vertical", tipo_input = "bool", grupo = "estilo",
           default = TRUE),
      list(name = "color_ejes", label = "Color de ejes", tipo_input = "color", grupo = "estilo",
           default = "#081F5C"),
      list(name = "size_ejes", label = "Tamaño de ejes", tipo_input = "number", grupo = "estilo",
           default = 9, min = 6, max = 16, step = 0.5)
    )
  ),

  dumbbell = list(
    titulo_humano = "Brecha entre grupos",
    descripcion   = "Estilo global del dumbbell: tamaño de punto, grosor del segmento, cifras y leyenda.",
    icono_ui      = "MoveHorizontal",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "leyenda", "valores", "ejes")),

      list(name = "size_punto", label = "Tamaño del punto", tipo_input = "number", grupo = "estilo",
           default = 3.6, min = 1, max = 8, step = 0.2),
      list(name = "size_segmento", label = "Grosor del segmento", tipo_input = "number", grupo = "estilo",
           default = 1.6, min = 0.4, max = 4, step = 0.1,
           descripcion = "El segmento ES la brecha: demasiado fino la esconde, demasiado grueso tapa los puntos."),
      list(name = "color_segmento", label = "Color del segmento", tipo_input = "color", grupo = "estilo",
           default = "#C7D2E0"),
      list(name = "size_valores", label = "Tamaño de las cifras", tipo_input = "number", grupo = "valores",
           default = 3.0, min = 1.5, max = 8, step = 0.1),
      # D6: vacía por defecto, como el motor (`graficar_dumbbell()`); el pie dice «en puntos».
      list(name = "etiqueta_brecha", label = "Unidad de la diferencia", tipo_input = "string", grupo = "valores",
           default = "",
           descripcion = "Texto opcional junto a la diferencia, por ejemplo \"pts\"."),
      list(name = "mostrar_leyenda", label = "Mostrar leyenda", tipo_input = "bool", grupo = "estilo",
           default = TRUE),
      list(name = "leyenda_posicion", label = "Posición de la leyenda", tipo_input = "choice", grupo = "estilo",
           default = "abajo",
           choices = list(
             list(value = "abajo", label = "Abajo"),
             list(value = "arriba", label = "Arriba"),
             list(value = "derecha", label = "Derecha"),
             list(value = "izquierda", label = "Izquierda"),
             list(value = "ninguna", label = "Ocultar")
           )),
      list(name = "color_ejes", label = "Color de ejes", tipo_input = "color", grupo = "estilo", default = "#081F5C"),
      list(name = "size_ejes", label = "Tamaño de ejes", tipo_input = "number", grupo = "estilo", default = 9),

      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros).")
    )
  ),

  lollipop = list(
    titulo_humano = "Lista ordenada",
    descripcion   = "Estilo global de la lista ordenada: color de énfasis y, en la versión con líneas y círculos, tamaño del círculo y grosor de la línea.",
    icono_ui      = "ListOrdered",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "valores", "ejes")),

      list(name = "size_punto", label = "Tamaño del punto", tipo_input = "number", grupo = "estilo",
           default = 3.6, min = 1, max = 8, step = 0.2),
      list(name = "size_tallo", label = "Grosor del tallo", tipo_input = "number", grupo = "estilo",
           default = 0.9, min = 0.2, max = 3, step = 0.1,
           descripcion = "Fino a propósito: el punto marca el valor y el tallo solo lo ancla al eje."),
      list(name = "color_punto", label = "Color del punto", tipo_input = "color", grupo = "estilo",
           default = "#081F5C"),
      list(name = "color_resalte", label = "Color de énfasis", tipo_input = "color", grupo = "estilo",
           default = "#CA5651",
           descripcion = "Se usa en las categorías que marques como destacadas."),
      list(name = "color_tallo", label = "Color del tallo", tipo_input = "color", grupo = "estilo",
           default = "#081F5C"),
      list(name = "size_valores", label = "Tamaño de las cifras", tipo_input = "number", grupo = "valores",
           default = 3.0, min = 1.5, max = 8, step = 0.1),
      list(name = "color_ejes", label = "Color de ejes", tipo_input = "color", grupo = "estilo", default = "#081F5C"),
      list(name = "size_ejes", label = "Tamaño de ejes", tipo_input = "number", grupo = "estilo", default = 9),

      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros).")
    )
  ),

  serie_temporal = list(
    titulo_humano = "Serie temporal",
    descripcion   = "Estilo global de las líneas de evolución: grosor, tamaño de punto y cifra, leyenda y grilla.",
    icono_ui      = "TrendingUp",
    args = list(
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "leyenda", "valores", "eje_x", "eje_y")),

      list(name = "size_linea", label = "Grosor de la línea", tipo_input = "number", grupo = "estilo",
           default = 0.9, min = 0.3, max = 2.5, step = 0.1),
      list(name = "size_punto", label = "Tamaño del punto", tipo_input = "number", grupo = "estilo",
           default = 2.4, min = 0, max = 6, step = 0.2),
      list(name = "size_valores", label = "Tamaño de las cifras", tipo_input = "number", grupo = "valores",
           default = 3.1, min = 1.5, max = 8, step = 0.1),
      list(name = "mostrar_leyenda", label = "Mostrar leyenda", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Con más de una serie, la leyenda es la única forma de saber qué línea es cuál."),
      list(name = "leyenda_posicion", label = "Posición de la leyenda", tipo_input = "choice", grupo = "estilo",
           default = "abajo",
           choices = list(
             list(value = "abajo", label = "Abajo"),
             list(value = "arriba", label = "Arriba"),
             list(value = "derecha", label = "Derecha"),
             list(value = "izquierda", label = "Izquierda"),
             list(value = "ninguna", label = "Ocultar")
           )),
      list(name = "color_ejes", label = "Color de ejes", tipo_input = "color", grupo = "estilo", default = "#081F5C"),
      list(name = "size_ejes", label = "Tamaño de ejes", tipo_input = "number", grupo = "estilo", default = 9),
      list(name = "expand_y", label = "Aire superior", tipo_input = "number", grupo = "espacio",
           default = 0.12, min = 0, max = 0.5, step = 0.01,
           descripcion = "Espacio sobre el punto más alto, para que su cifra no toque el borde."),

      list(name = "valores_decimales", label = "Decimales", tipo_input = "number", grupo = "valores",
           default = 0, min = 0, max = 2, step = 1,
           descripcion = "Cuántos decimales mostrar en los porcentajes (0 = enteros).")
    )
  ),

  radar_tabla = list(
    titulo_humano = "Radar + tabla",
    descripcion   = "Gráfico radar (telaraña) acompañado de una tabla a la derecha (típicamente Top Two Box). Muy configurable para reportes formales.",
    icono_ui      = "Radar",
    args = list(

      # --- Escala del radar ---------------------------------------------
      list(name = "escala_valor",         label = "Escala de valores",      tipo_input = "choice", grupo = "filtro",
           default = "proporcion_1",
           choices = list(
             # Solo lo que acepta `graficar_radar()`; el viejo `porcentaje_100`
             # se normaliza en el motor (graficador_radar_compat.R).
             list(value = "proporcion_1",   label = "Proporción (0 a 1)",   hint = "Los valores van de 0 a 1: 0,85 es el 85 %."),
             list(value = "proporcion_100", label = "Porcentaje (0 a 100)", hint = "Los valores van de 0 a 100: 85 es el 85 %.")
           )),
      list(name = "limites",              label = "Límites del radar",     tipo_input = "codigos_list", grupo = "filtro",
           descripcion = "Mínimo y máximo, separados por coma. Ej: 0, 1 o 0, 100. Vacío, se deduce de la escala de valores."),
      list(name = "cortes_grilla",        label = "Cortes de la grilla",   tipo_input = "number", grupo = "estilo", default = 6,
           descripcion = "Número de círculos concéntricos dentro del radar."),
      list(name = "mostrar_niveles",      label = "Mostrar etiquetas de grilla", tipo_input = "bool", grupo = "estilo", default = FALSE,
           descripcion = "Muestra los valores en cada círculo (ej. 20, 40, 60...)."),
      list(name = "mostrar_radios",       label = "Mostrar radios",        tipo_input = "bool",   grupo = "estilo", default = FALSE),
      list(name = "rellenar_poligono",    label = "Rellenar polígono",     tipo_input = "bool",   grupo = "estilo", default = FALSE,
           descripcion = "Colorea el área dentro del polígono."),
      list(name = "radar_scale",          label = "Escala del radar",      tipo_input = "number", grupo = "estilo", default = 0.85,
           descripcion = "Fracción del espacio disponible que ocupa el radar (0.85 deja ~15% para respirar)."),

      # --- Ejes ---------------------------------------------------------
      list(name = "eje_label_mult",       label = "Separación etiquetas de ejes", tipo_input = "number", grupo = "estilo", default = 1.2,
           descripcion = "Multiplicador que aleja las etiquetas del centro. 1 = pegadas al vértice, 1.2 = más afuera."),
      list(name = "wrap_ejes",            label = "Ancho etiquetas de ejes", tipo_input = "number", grupo = "estilo", default = 20,
           descripcion = "Caracteres máximo antes de quebrar la etiqueta del eje."),
      list(name = "size_ejes",            label = "Tamaño texto de ejes",   tipo_input = "number", grupo = "estilo", default = 10),
      list(name = "size_linea",           label = "Grosor de línea del radar", tipo_input = "number", grupo = "estilo", default = 1.2),
      .arg_textos_negrita(c("titulo", "subtitulo", "nota_pie", "leyenda", "ejes", "niveles")),

      # --- Leyenda -------------------------------------------------------
      list(name = "mostrar_leyenda",      label = "Mostrar leyenda",       tipo_input = "bool",   grupo = "estilo", default = TRUE),
      # El radar dibuja la leyenda abajo o a la derecha; «Arriba» se ofrecía
      # sin que el motor lo aceptara (el viejo `arriba` cae a abajo en el motor).
      list(name = "leyenda_posicion",     label = "Posición leyenda",      tipo_input = "choice", grupo = "estilo",
           default = "abajo",
           choices = list(
             list(value = "abajo",   label = "Abajo"),
             list(value = "derecha", label = "Derecha"),
             list(value = "ninguna", label = "Ocultar")
           )),
      list(name = "legend_n_por_fila",    label = "Items por fila",        tipo_input = "number", grupo = "estilo", default = 3),
      list(name = "legend_key_cm",        label = "Tamaño icono leyenda (cm)", tipo_input = "number", grupo = "estilo", default = 0.60),
      list(name = "legend_espaciado",     label = "Espaciado entre items",  tipo_input = "number", grupo = "estilo", default = 20),
      list(name = "legend_key_spacing_x_cm", label = "Espaciado horizontal key-texto (cm)", tipo_input = "number", grupo = "estilo", default = 0.12),
      list(name = "size_leyenda",         label = "Tamaño leyenda",        tipo_input = "number", grupo = "estilo", default = 12),

      # --- Tabla derecha: existencia + contenido ------------------------
      list(name = "mostrar_tabla_derecha",label = "Mostrar tabla a la derecha", tipo_input = "bool", grupo = "tabla", default = TRUE),
      list(name = "titulo_tabla",         label = "Título de la tabla",    tipo_input = "string", grupo = "tabla",
           default = "Top 2 Box"),
      list(name = "tabla_digits",         label = "Decimales en tabla",    tipo_input = "number", grupo = "tabla", default = 0),
      list(name = "umbral_rojo_pct",      label = "Umbral rojo (%)",       tipo_input = "number", grupo = "tabla", default = 60,
           descripcion = "Celdas por debajo de este porcentaje se marcan en rojo. 0 = deshabilitado."),

      # --- Tabla: colores y bordes --------------------------------------
      list(name = "tabla_header_fill",    label = "Color de fondo header",  tipo_input = "string", grupo = "tabla",
           descripcion = "Color de fondo del encabezado. Vacío, transparente."),
      list(name = "tabla_body_fill",      label = "Color de fondo body",    tipo_input = "string", grupo = "tabla",
           descripcion = "Color de fondo de las celdas. Vacío, transparente."),
      list(name = "tabla_grid_col",       label = "Color de la grilla",     tipo_input = "string", grupo = "tabla",
           default = "white"),
      list(name = "tabla_text_blue",      label = "Color del texto",        tipo_input = "string", grupo = "tabla",
           default = "#062A63"),
      list(name = "tabla_line_lwd",       label = "Grosor de líneas",       tipo_input = "number", grupo = "tabla"),

      # --- Tabla: tamaños y padding --------------------------------------
      list(name = "tabla_padding_mm",     label = "Margen interno (mm)",   tipo_input = "number", grupo = "tabla", default = 10),
      list(name = "tabla_header_size",    label = "Tamaño texto header",    tipo_input = "number", grupo = "tabla", default = 8),
      list(name = "tabla_body_size",      label = "Tamaño texto body",      tipo_input = "number", grupo = "tabla", default = 7),
      list(name = "tabla_firstcol_size",  label = "Tamaño texto 1ra columna", tipo_input = "number", grupo = "tabla"),
      list(name = "tabla_firstcol_bold",  label = "1ra columna en negrita", tipo_input = "bool",   grupo = "tabla", default = TRUE),
      list(name = "tabla_firstcol_wrap",  label = "Ancho de la primera columna (caracteres)", tipo_input = "number", grupo = "tabla",
           descripcion = "Máximo de caracteres por línea en la primera columna antes de romper."),
      list(name = "tabla_firstcol_indent_npc", label = "Indent 1ra columna", tipo_input = "number", grupo = "tabla"),
      list(name = "tabla_firstcol_frac",  label = "Fracción 1ra columna",   tipo_input = "number", grupo = "tabla",
           descripcion = "Fracción del ancho de la tabla que ocupa la primera columna (0.4 = 40%)."),
      list(name = "tabla_auto_fit",       label = "Auto-ajustar tamaños",   tipo_input = "bool",   grupo = "tabla", default = FALSE,
           descripcion = "Ajusta los tamaños para que quepa todo."),
      list(name = "tabla_height_frac",    label = "Fracción de altura",     tipo_input = "number", grupo = "tabla",
           descripcion = "Fracción del alto disponible que ocupa la tabla (0.72 = 72%)."),

      # --- Tabla: placeholder ppt ----------------------------------------
      list(name = "tabla_ph_ancho",       label = "Ancho del espacio en PowerPoint",  tipo_input = "number", grupo = "canvas", default = 0.46),
      list(name = "tabla_ph_gap",         label = "Gap placeholder-radar",  tipo_input = "number", grupo = "canvas", default = 0.01),
      list(name = "tabla_ph_margin_top",  label = "Margen superior PH",     tipo_input = "number", grupo = "canvas", default = 0.001),
      list(name = "tabla_ph_margin_bot",  label = "Margen inferior PH",     tipo_input = "number", grupo = "canvas", default = 0.001),

      # --- Canvas --------------------------------------------------------
      list(name = "canvas_h_header_in",   label = "Alto del encabezado (pulg.)",       tipo_input = "number", grupo = "canvas", default = 0.45),
      list(name = "canvas_h_legend_in",   label = "Alto de la leyenda (pulg.)",      tipo_input = "number", grupo = "canvas", default = 0.22)
    )
  ),

  # =========================================================================
  # BOX PLOT
  # =========================================================================
  boxplot = list(
    titulo_humano = "Box plot",
    descripcion   = "Cajas con cuartiles y bigotes. Muestra la distribución de una variable numérica por grupos. 'Media y rango' hereda muchos args de aquí.",
    icono_ui      = "BoxSelect",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "nota_pie")),

      # --- Elementos visibles --------------------------------------------
      list(name = "mostrar_outliers",     label = "Mostrar outliers",      tipo_input = "bool",   grupo = "estilo",
           descripcion = "Dibujar los puntos que caen fuera de los bigotes."),
      list(name = "mostrar_media",        label = "Mostrar media",         tipo_input = "bool",   grupo = "estilo",
           default = TRUE,
           descripcion = "Añade un marcador con la media además de la mediana."),
      list(name = "mostrar_leyenda",      label = "Mostrar leyenda",       tipo_input = "bool",   grupo = "estilo"),

      # --- Cálculo -------------------------------------------------------
      # Era `decimales_promedio`, que ningun graficador acepta: el arg real que
      # formatea la media del chip es `chip_decimales`. El nombre viejo se
      # descartaba en silencio y los decimales no cambiaban nunca.
      list(name = "chip_decimales",       label = "Decimales del promedio", tipo_input = "number", grupo = "filtro",
           default = 1,
           descripcion = "Decimales de la media que se muestra en el chip de cada categoría."),

      # --- Canvas --------------------------------------------------------
      list(name = "canvas_h_title",       label = "Alto de la zona del título (pulg.)",  tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_legend",      label = "Alto de la leyenda (pulg.)",      tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_pad_top",       label = "Margen superior (pulg.)",  tipo_input = "number", grupo = "canvas")
    )
  ),

  # =========================================================================
  # MEDIA Y RANGO
  # =========================================================================
  media_rango = list(
    titulo_humano = "Media y rango",
    descripcion   = "Puntos con el promedio por grupo y opcionalmente barras de rango (min-max o IQR). Hereda de 'Box plot' y 'Base'.",
    icono_ui      = "Activity",
    args = list(

      # --- Negritas -------------------------------------------------------
      .arg_textos_negrita(c("titulo", "subtitulo", "leyenda", "nota_pie")),

      # Era `decimales_promedio`, que ningun graficador acepta: el arg real que
      # formatea la media del chip es `chip_decimales`. El nombre viejo se
      # descartaba en silencio y los decimales no cambiaban nunca.
      list(name = "chip_decimales",       label = "Decimales del promedio", tipo_input = "number", grupo = "filtro",
           default = 1,
           descripcion = "Decimales de la media que se muestra en el chip de cada categoría."),
      list(name = "mostrar_rango",        label = "Mostrar rango",         tipo_input = "bool",   grupo = "estilo", default = TRUE),
      list(name = "tipo_rango",           label = "Tipo de rango",         tipo_input = "choice", grupo = "estilo",
           default = "minmax",
           choices = .MEDIA_RANGO_TIPOS_RANGO),
      list(name = "mostrar_ref_label",    label = "Mostrar línea/etiqueta de referencia", tipo_input = "bool", grupo = "estilo",
           default = TRUE,
           descripcion = "Añade una línea o texto con el promedio global como referencia visual."),
      list(name = "mostrar_leyenda",      label = "Mostrar leyenda",       tipo_input = "bool",   grupo = "estilo"),
      list(name = "canvas_h_title",       label = "Alto de la zona del título (pulg.)",  tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_h_legend",      label = "Alto de la leyenda (pulg.)",      tipo_input = "number", grupo = "canvas"),
      list(name = "canvas_pad_top",       label = "Margen superior (pulg.)",  tipo_input = "number", grupo = "canvas")
    )
  )
)

# ===========================================================================
# DEFAULTS PULSO — los valores iniciales de cada preset en una sesión nueva
# ===========================================================================
#
# Cuando el analista entra por primera vez a Gráficos (sin config persistida),
# el store se hidrata con estos presets. Vienen extraídos del QMD de
# referencia (prueba_plan_ppt.qmd) y reflejan el estilo institucional Pulso:
# paleta Pulso PUCP, fuente Arial, base 'Base: %s', Likert con mostrar_valores,
# barras_apiladas con barra_extra, radar_tabla con Top Two Box.
#
# Así el analista NO arranca con un canvas vacío — los gráficos ya se ven
# bien desde el primer export, y él solo ajusta lo que necesite cambiar.

.PULSO_PPT_COLORS <- list(
  azul = "#081F5C",
  rojo = "#CA5651",
  verde = "#85BB85",
  verde_top2 = "#3B7A2A",
  amarillo = "#EFD25E",
  gris = "#BFBFBF",
  naranja = "#E4A34C",
  azul_barras = "#081F5C",
  azul_secundario = "#7594CC",
  morado = "#9688D3",
  gris_secundario = "#D8D8D8",
  blanco = "#FFFFFF"
)

.PULSO_PPT_EXCLUIR_SIN_GRADO <- c(
  "Egresados sin grado",
  "Egresado sin grado",
  "Egresada sin grado",
  "Egresado/a sin grado",
  "Egresados/as sin grado",
  "Egresado/a (Sin grado)",
  "Egresado/a (Sin grado aún)",
  "Egresado/a (Sin grado aun)"
)

.PRESETS_DEFAULT_PULSO <- list(

  base = list(
    formato           = "Base: %s",
    sufijo_auto       = "respuestas",

    size_titulo       = 16,
    size_titulo_slide = 24,
    size_subtitulo    = 16,
    size_subtitulo_slide = 16,
    size_cuerpo_slide = 16,
    size_leyenda      = 12,
    size_ejes         = 12,
    # La base de la lámina va a 10 pt, como en el recetario (ADR 0092, `.std_pt("base")`);
    # test-estandar-tokens.R falla si este literal se aparta del estándar.
    size_nota_pie     = 11,
    size_texto_barras = 4.92,
    slide_1_plot_height_cm = 14.00,
    slide_1_narrativo_plot_top_cm = 3.10,
    slide_1_narrativo_plot_height_cm = 12.50,
    slide_1_plot_extra_height_cm_apiladas_arriba = 2.30,
    slide_1_plot_max_height_cm_apiladas_arriba = 16.45,

    color_titulo      = .PULSO_PPT_COLORS$rojo,
    color_subtitulo   = .PULSO_PPT_COLORS$azul,
    color_leyenda     = .PULSO_PPT_COLORS$azul,
    color_ejes        = .PULSO_PPT_COLORS$azul,
    color_nota_pie    = .PULSO_PPT_COLORS$azul,   # también es el color del texto de una lámina de conclusiones

    # UNA sola regla de negrita para todos los tipos de gráfico: lo que nombra
    # la lámina y lo que el lector va a citar. Título, subtítulo y las cifras
    # —`valores` en las barras, `etiquetas` en pie y donut—. Todo lo demás
    # apagado, y el analista lo enciende si lo necesita.
    #
    # Antes cada tipo traía su propio juego y no se parecían: el histograma no
    # ponía el título en negrita y sí la leyenda, el radar tampoco el título y
    # sí los ejes, las apiladas seis partes. Nadie lo había decidido así; era
    # sedimento. Un mazo con nueve tipos de gráfico se leía como nueve mazos.
    textos_negrita    = c("titulo", "subtitulo", "valores", "etiquetas"),

    font_family       = "Arial"
  ),

  barras_apiladas = list(
    color_barra_extra        = "#3B7A2A",  # ADR 0092: verde_top_two_box del estándar (Conta, 2026-10-29)

    canvas_w_etiquetas       = 0.18,
    canvas_w_buf_etq_bars    = 0.03,
    canvas_w_bars            = 0.54,
    canvas_w_buf_bars_extra  = 0.02,
    canvas_w_extra           = 0.12,

    canvas_h_toprow_in       = 0.10,
    canvas_h_header_in       = 0.20,
    canvas_h_legend_in       = 0.32,
    canvas_h_caption_in      = 0.26,

    alto_por_categoria       = 0.54,
    canvas_min_filas         = 1,
    canvas_pad_bars_y_in     = 0.08,

    grosor_modo              = "manual",
    grosor_barras            = 0.82,
    grosor_barras_mult       = 1,

    mostrar_valores          = TRUE,
    umbral_etiqueta          = 0.01,
    umbral_mostrar_etiqueta  = 0.12,
    umbral_etiqueta_normal   = 0.085,
    decimales                = 0,

    mostrar_barra_extra      = TRUE,
    # La columna extra de una apilada es el Top 2 Box, no la base: es el
    # indicador que la casa lee primero en toda escala ordinal. Sin esta línea
    # caía al default de la firma («ninguno») y mostraba el N, que ya va en la
    # nota de base al pie de la lámina.
    #
    # OJO: el COMPARATIVO interanual no entra aquí. El histórico es un dato de
    # cada pregunta y se declara por lámina; un default no puede inventarlo.
    barra_extra_preset       = "top2box",

    legend_key_cm            = 0.40,
    legend_espaciado         = 3,
    legend_n_por_fila        = 6,
    legend_gap_npc           = 0.012,

    size_texto_barras        = 4.92,
    size_texto_barras_peq    = 4.92,
    size_leyenda             = 12,
    size_barra_extra         = 14,  # ADR 0092: cifra de la columna Top Two Box
    size_titulo_extra        = 12,  # ADR 0092: rótulo «Top Two Box»; 12 como Contabilidad (token rotulo_top_two_box)
    # 22 partia las preguntas largas en 6+ lineas (feedback directo B36).
    ancho_max_eje_y          = 34,
    prefijo_barra_extra      = "",

    color_texto_barras       = "white",
    color_texto_barras_fuera = .PULSO_PPT_COLORS$azul,
    size_titulos_grupo       = 12,  # A3 ola 4: el estándar manda (tipografia.rotulo_categoria = 12); 14 se dibujaba a 12
    repeler_etiquetas_peq    = TRUE,
    # B45 (pedido directo): sacar la etiqueta chica ARRIBA de la barra con
    # flecha es una opcion, no el default — por defecto la etiqueta vive
    # dentro de su segmento (o se oculta bajo el umbral).
    etiquetas_arriba_si_no_caben = TRUE,  # ADR 0092: las cifras chicas suben con guía
    etiquetas_arriba_offset = 0.17,
    color_conectores_etiquetas = "tenue",
    posicion_conector_etiquetas = "centro",
    linewidth_conectores_etiquetas = 0.42,
    desplazamiento_max_etiquetas_peq = 0.09,
    etiquetas_peq_factor_ancho = 2.5,
    etiquetas_peq_padding = 0.012,
    excluir_opciones      = .PULSO_PPT_EXCLUIR_SIN_GRADO
  ),

  multi_apiladas = list(
    canvas_w_etiquetas       = 0.36,
    canvas_w_buf_etq_bars    = 0.05,
    canvas_w_bars            = 0.46,
    canvas_w_extra           = 0.10,

    canvas_h_toprow_in       = 0.10,
    canvas_h_header_in       = 0.20,
    canvas_h_legend_in       = 0.32,
    canvas_h_caption_in      = 0.22,

    alto_por_categoria       = 0.58,
    canvas_pad_bars_y_in     = 0.08,
    ancho_max_eje_y          = 40,
    grosor_modo              = "manual",
    grosor_barras            = 0.82,
    grosor_barras_mult       = 1,

    mostrar_valores          = TRUE,
    mostrar_ceros            = TRUE,
    umbral_mostrar_etiqueta  = 0.12,
    umbral_etiqueta_normal   = 0.085,
    decimales                = 0,

    legend_key_cm            = 0.35,
    legend_espaciado         = 3,
    legend_n_por_fila        = 6,
    legend_gap_npc           = 0.012,

    color_texto_barras       = "white",
    color_barra_extra        = "#3B7A2A",  # ADR 0092: verde_top_two_box del estándar (Conta, 2026-10-29)
    # Mismo criterio que en apiladas: la columna extra de una multiapilada es
    # el Top 2 Box. `mostrar_barra_extra` lo enciende el plan con `top2box` o
    # el propio preset; el preset del indicador tiene que estar puesto para que
    # encenderla muestre lo que se espera y no el N.
    barra_extra_preset       = "top2box",
    size_texto_barras        = 4.92,
    size_texto_barras_peq    = 4.92,
    size_titulo_extra        = 12,  # ADR 0092: rótulo «Top Two Box»; 12 como Contabilidad (token rotulo_top_two_box)
    color_texto_barras_fuera = .PULSO_PPT_COLORS$azul,
    size_titulos_grupo       = 12,  # A3 ola 4: el estándar manda (tipografia.rotulo_categoria = 12); 14 se dibujaba a 12
    size_ejes                = 12,
    size_leyenda             = 12,
    size_barra_extra         = 14,  # ADR 0092: cifra de la columna Top Two Box
    # B45: opt-in, igual que en apiladas.
    etiquetas_arriba_si_no_caben = TRUE,  # ADR 0092: las cifras chicas suben con guía
    etiquetas_arriba_offset = 0.17,
    color_conectores_etiquetas = "tenue",
    posicion_conector_etiquetas = "centro",
    linewidth_conectores_etiquetas = 0.42,
    desplazamiento_max_etiquetas_peq = 0.09,
    etiquetas_peq_factor_ancho = 2.5,
    etiquetas_peq_padding = 0.012,
    excluir_opciones      = .PULSO_PPT_EXCLUIR_SIN_GRADO
  ),

  barras_agrupadas = list(
    # La columna extra de esta familia escribe la N de la BASE, que es la misma
    # en todas las categorias: en el perfil del estudiante salia «172» repetido
    # dieciocho veces, y la base ya la dice el pie. El entregable aprobado no la
    # usa en ninguna lamina. `canvas_w_extra = 0` no bastaba —el texto se
    # dibujaba igual sobre un cajon de ancho cero—, hay que apagarla.
    mostrar_barra_extra      = FALSE,

    canvas_w_etiquetas       = 0.45,
    canvas_w_buf_etq_bars    = 0.03,
    canvas_w_bars            = 0.52,
    canvas_w_buf_bars_extra  = 0,
    canvas_w_extra           = 0,

    canvas_h_toprow_in       = 0.10,
    canvas_h_header_in       = 1.25,
    # 0.35 y no 0: con mostrar_leyenda=TRUE la leyenda del cruce necesita su
    # fila; con 0 invadía la última barra. Sin leyenda (serie única) el
    # graficador ya colapsa esta reserva a 0 solo.
    canvas_h_legend_in       = 0.35,
    canvas_h_caption_in      = 0.28,

    alto_por_categoria       = 0.64,
    ancho_max_eje_y          = 38,

    mostrar_valores          = TRUE,
    mostrar_ceros            = FALSE,
    decimales                = 0,
    umbral_etiqueta          = 0.001,
    umbral_posicion          = 0.07,
    grosor_barras            = 0.82,
    usar_eje_libre           = FALSE,
    marcas_eje               = FALSE,
    canvas_min_filas         = 7,

    mostrar_barra_extra      = FALSE,
    prefijo_barra_extra      = "",

    # TRUE y no FALSE: con cruce la leyenda es la única forma de saber qué
    # serie es cuál. La serie única sintética ("Porcentaje") se auto-oculta en
    # el graficador, así que este TRUE no mete ruido en gráficos sin cruce.
    mostrar_leyenda          = TRUE,
    orden_barras             = "instrumento",
    # 20 (Gonzalo, 2026-12-30: mejor todas las opciones que agruparlas): las que caben en una lámina con su rótulo a
    # 12 pt o más. Desde la 21 el resto va en "Otros". Era 12; se cambia por gráfico desde la UI (2 a 30).
    max_categorias           = 20,
    agrupar_resto_en_otros   = TRUE,
    etiqueta_otros           = "Otros",
    otros_al_final           = TRUE,
    invertir_barras          = TRUE,

    size_barra_extra         = 16,
    size_subtitulo           = 16,
    face_subtitulo           = "bold",
    encabezado_desplazamiento_in = 0.03,
    encabezado_separacion_in = 0.52,
    colores_series           = list(Porcentaje = .PULSO_PPT_COLORS$azul_barras),
    excluir_opciones         = .PULSO_PPT_EXCLUIR_SIN_GRADO
  ),

  barras_categoricas = list(
    max_categorias            = 10,
    agrupar_resto_en_otros    = FALSE,
    etiqueta_otros            = "Otros",
    orden_barras              = "instrumento",
    normalizar_etiquetas      = "ninguna",

    mostrar_valores           = TRUE,
    # Doctrina de la casa: un gráfico cuyo indicador principal es el porcentaje
    # muestra SOLO el porcentaje. La frecuencia es opcional y se enciende desde
    # la UI (`formato_valor = "porcentaje_n"` o `mostrar_frecuencia = TRUE`).
    formato_valor             = "porcentaje",
    mostrar_frecuencia        = FALSE,
    decimales                 = 0,
    size_texto_barras         = 4.92,
    color_texto_barras        = .PULSO_PPT_COLORS$azul,

    mostrar_promedio          = FALSE,
    promedio_label            = "Promedio",
    promedio_decimales        = 1,
    promedio_maximo           = NULL,

    # Sin `colores_categorias` de fábrica: las diez claves genéricas (`Categoria_1`…) no nombraban ninguna categoría y,
    # como suelo del render (`.enriquecer_presets`), `modifyList` descartaba la lista sin nombres de un perfil o del
    # proyecto: las columnas ACNUR salían con el realce de Pulso (checklist graficos-acnur-lamina-a-lamina, ítem 4).

    color_titulo              = .PULSO_PPT_COLORS$rojo,
    color_subtitulo           = .PULSO_PPT_COLORS$azul,
    color_nota_pie            = .PULSO_PPT_COLORS$azul,
    color_ejes                = .PULSO_PPT_COLORS$azul,
    size_titulo               = 16,
    size_subtitulo            = 12,
    size_nota_pie             = 12,
    size_ejes                 = 12,

    grosor_barras             = 0.76,
    limite_y                  = NULL,
    expand_y                  = 0.14,
    mostrar_eje_y             = FALSE,
    mostrar_linea_eje_x       = FALSE,
    mostrar_linea_eje_y       = FALSE,
    mostrar_grid_y            = FALSE,
    ancho_max_eje_x           = 18
  ),

  nube_palabras = list(
    max_palabras             = 40,
    min_chars                = 3,
    seed                     = 123,
    font_family              = "Arial",
    size_titulo              = 16,
    size_subtitulo           = 12,
    size_nota_pie            = 10,
    color_titulo             = .PULSO_PPT_COLORS$rojo,
    color_subtitulo          = .PULSO_PPT_COLORS$azul,
    color_nota_pie           = .PULSO_PPT_COLORS$azul,
    # Sin paleta de fábrica: la nube usa el degradado del recetario por menciones (graficador_nube_palabras.R).
    colores_palabras         = NULL
  ),

  barras_numericas = list(
    orientacion              = "vertical",

    canvas_h_title           = 0.12,
    canvas_h_legend          = 0.10,
    canvas_h_caption         = 0.00,
    canvas_pad_top           = 0.01,

    mostrar_valores          = TRUE,
    color_texto_barras       = "white",
    size_texto_barras        = 5.2,
    mostrar_eje_y            = FALSE,

    mostrar_n_sobre_barras   = TRUE,
    prefijo_n_sobre_barras   = "N = ",
    size_n_sobre_barras      = 4.2,
    color_n_sobre_barras     = .PULSO_PPT_COLORS$azul,
    colores_series           = list(Media = .PULSO_PPT_COLORS$azul)
  ),

  histograma = list(
    modo                     = "porcentaje_total",
    bins                     = NULL,  # ADR 0092: una barra por valor (histograma del recetario)
    ancho_bin                = NULL,
    mostrar_bins_vacios      = TRUE,
    mostrar_valores          = TRUE,
    # Doctrina de la casa: en los modos de porcentaje la lamina muestra SOLO el
    # porcentaje; el conteo se enciende desde la UI. En modo `conteo` el
    # indicador principal YA es la frecuencia y este arg no interviene.
    mostrar_frecuencia       = FALSE,
    mostrar_resumen_grupos_subtitulo = FALSE,
    prefijo_resumen_grupos_subtitulo = "",
    separador_resumen_grupos_subtitulo = ", ",
    pos_y_subtitulo       = 0.25,
    excluir_grupos           = NULL,
    orden_grupos             = NULL,
    posicion_etiquetas       = "segmento",
    etiqueta_cima_modo       = "conteos_grupo",
    etiqueta_cima_orden_grupo = "frecuencia_porcentaje",
    abreviaturas_grupos      = NULL,
    separador_etiquetas_cima = "  ",
    color_etiqueta_cima      = .PULSO_PPT_COLORS$azul,
    size_etiqueta_cima       = 4.2,
    decimales                = 0,
    umbral_etiqueta          = 0.04,
    color_texto_barras       = "white",
    size_texto_barras        = 4.8,
    mostrar_eje_y            = TRUE,
    mostrar_leyenda          = TRUE,
    leyenda_posicion         = "abajo",
    legend_n_por_fila        = 4,
    legend_key_cm            = 0.32,
    legend_espaciado         = 0.6,
    legend_text_gap          = 0.12,
    size_leyenda             = 10,
    ancho_barras             = 0.78,
    wrap_eje_x               = 14,
    canvas_h_title           = 0.12,
    canvas_h_legend          = 0.12,
    canvas_h_caption         = 0.04,
    canvas_pad_top           = 0.01,
    colores_grupos           = list(
      Grupo_1 = .PULSO_PPT_COLORS$azul,
      Grupo_2 = .PULSO_PPT_COLORS$azul_secundario
    )
  ),

  pie = list(
    tipo_pie                 = "pie",

    mostrar_etiquetas_pct    = TRUE,
    mostrar_n_en_etiquetas   = NA,   # según «Casos junto al porcentaje» del informe (antes TRUE: «(n)» siempre)
    size_etiquetas_pct       = 5,
    color_etiquetas_pct      = "white",
    etiquetas_negrita        = TRUE,

    leyenda_posicion         = "abajo",
    size_leyenda             = 12,
    tamano_key_cm            = 0.45,
    espaciado_vertical_cm    = 0.30,
    ncol_leyenda_bajo        = 2,
    invertir_leyenda         = TRUE,

    canvas_h_title           = 0.08,
    # El caption "Base: ..." con reserva 0 se dibujaba montado sobre el borde
    # inferior del cajon (residuo B20).
    canvas_h_caption         = 0.10,
    # 0.08 no alcanzaba para la leyenda a 2 columnas con 4+ categorias: las
    # filas desbordaban la banda y pisaban el caption (B-H24).
    canvas_h_legend_bottom   = 0.14,
    canvas_pad_top           = 0.00,

    pos_titulo               = "centro",
    size_titulo              = 14,

    # "asc" reordenaba por valor y destruia el orden del instrumento en
    # ordinales (B-H25): "ninguno" respeta los niveles que arma el glue.
    ordenar_categorias       = "ninguno"
  ),

  donut = list(
    tipo_pie                 = "donut",
    donut_hole               = 0.60,

    leyenda_posicion         = "derecha",
    size_leyenda             = 10.5,
    tamano_key_cm            = 0.48,
    espaciado_vertical_cm    = 0.50,

    mostrar_etiquetas_pct    = TRUE,
    size_etiquetas_pct       = 5.2,
    color_etiquetas_pct      = "white",
    etiquetas_negrita        = TRUE,

    canvas_h_title           = 0.10,
    canvas_h_caption         = 0.00,
    canvas_pad_top           = 0.00,
    canvas_w_legend_right    = 0.30,

    pos_titulo               = "centro",
    size_titulo              = 14
  ),

  # C40: la lámina 82 del recetario dibuja mínimo a máximo; sin este suelo el plan caía al «iqr» del motor desnudo.
  media_rango = list(
    tipo_rango               = "minmax"
  ),

  radar_tabla = list(
    escala_valor             = "proporcion_1",
    cortes_grilla            = 6,
    limites                  = NULL,  # ADR 0092: el eje arranca en el mínimo (radar del recetario)
    rellenar_poligono        = FALSE,
    mostrar_radios           = FALSE,
    mostrar_niveles          = TRUE,  # ADR 0092: cifras de los anillos en la diagonal
    eje_label_mult           = 1.2,
    radar_scale              = 0.85,
    wrap_ejes                = 20,

    mostrar_leyenda          = TRUE,
    leyenda_posicion         = "abajo",
    legend_n_por_fila        = 3,
    legend_key_cm            = 0.60,
    legend_espaciado         = 20,
    size_leyenda             = 10.5,
    size_ejes                = 10.5,
    size_linea               = 1.2,

    mostrar_tabla_derecha    = TRUE,
    titulo_tabla             = "Top 2 Box",
    umbral_rojo_pct          = 60,
    tabla_digits             = 0,
    tabla_padding_mm         = 10,

    tabla_header_fill        = .PULSO_PPT_COLORS$azul,
    tabla_body_fill          = "#F2F2F2",
    tabla_grid_col           = "white",
    tabla_text_blue          = .PULSO_PPT_COLORS$azul,

    tabla_ph_ancho           = 0.46,
    tabla_ph_gap             = 0.01,
    tabla_ph_margin_top      = 0.001,
    tabla_ph_margin_bot      = 0.001,

    tabla_header_size        = 10,
    tabla_body_size          = 9,
    tabla_firstcol_bold      = TRUE,
    tabla_auto_fit           = FALSE,

    canvas_h_header_in       = 0.45,
    canvas_h_legend_in       = 0.22
  )
)

# ===========================================================================
# OVERRIDES PRE-ESTABLECIDOS (reducido / compacto)
# ===========================================================================
#
# Dos overrides reutilizables que vienen cargados de fábrica cuando el
# analista entra por primera vez. Extraídos del QMD de referencia
# (`ovr_apiladas_compactas`, `ovr_pie_compacto`, etc.).
#
# Convención:
#   - "reducido": para slides con 2 gráficos en paralelo. Los tamaños
#     están algo achicados respecto al default pero todavía son legibles.
#   - "compacto": para slides densos de 4+ gráficos. Canvas apretado y
#     tipografía pequeña; el analista sacrifica detalle por densidad.
#
# Cada override aplica a un `tipo_preset` específico — por eso se
# declaran N overrides (uno por tipo × tamaño) en vez de uno genérico.
# El analista los edita libremente desde OverridesEditor (están en el
# store autosaveado como cualquier otro override).

.OVERRIDES_DEFAULT_PULSO <- list(
  # --- Barras apiladas ---
  list(
    id = "ovr-apiladas-reducido",
    nombre = "Apiladas · reducido (2 en slide)",
    tipo_preset = "barras_apiladas",
    args = list(
      size_titulo = 10,
      size_ejes = 8,
      size_leyenda = 8,
      size_texto_barras = 3.6,
      legend_key_cm = 0.32,
      legend_espaciado = 8,
      canvas_h_toprow_in = 0.08,
      canvas_h_header_in = 0.14,
      canvas_h_legend_in = 0.13,
      canvas_h_caption_in = 0.10
    )
  ),
  list(
    id = "ovr-apiladas-compacto",
    nombre = "Apiladas · compacto (4+ en slide)",
    tipo_preset = "barras_apiladas",
    args = list(
      size_titulo = 9,
      size_ejes = 6.8,
      size_leyenda = 6.8,
      size_texto_barras = 3.1,
      legend_key_cm = 0.28,
      legend_espaciado = 6,
      canvas_h_toprow_in = 0.07,
      canvas_h_header_in = 0.18,
      canvas_h_legend_in = 0.12,
      canvas_h_caption_in = 0.08
    )
  ),
  # --- Barras agrupadas ---
  list(
    id = "ovr-agrupadas-reducido",
    nombre = "Agrupadas · reducido (2 en slide)",
    tipo_preset = "barras_agrupadas",
    args = list(
      size_titulo = 10,
      size_ejes = 8,
      size_leyenda = 8,
      size_texto_barras = 3.6,
      canvas_h_toprow_in = 0.08,
      canvas_h_header_in = 0.64,
      canvas_h_caption_in = 0.04,
      canvas_w_etiquetas = 0.22
    )
  ),
  list(
    id = "ovr-agrupadas-compacto",
    nombre = "Agrupadas · compacto (4+ en slide)",
    tipo_preset = "barras_agrupadas",
    args = list(
      size_titulo = 9,
      size_ejes = 6.8,
      size_leyenda = 6.8,
      size_texto_barras = 3.0,
      canvas_h_toprow_in = 0.08,
      canvas_h_header_in = 0.62,
      canvas_h_caption_in = 0,
      mostrar_barra_extra = FALSE,
      canvas_w_extra = 0,
      canvas_w_buf_bars_extra = 0,
      canvas_w_etiquetas = 0.20
    )
  ),
  # --- Pie ---
  list(
    id = "ovr-pie-reducido",
    nombre = "Pie · reducido (2 en slide)",
    tipo_preset = "pie",
    args = list(
      size_titulo = 10,
      size_leyenda = 8,
      size_etiquetas_pct = 4.6,
      tamano_key_cm = 0.32,
      espaciado_vertical_cm = 0.20,
      ncol_leyenda_bajo = 2,
      canvas_h_title = 0.09,
      canvas_h_legend_bottom = 0.10
    )
  ),
  list(
    id = "ovr-pie-compacto",
    nombre = "Pie · compacto (4+ en slide)",
    tipo_preset = "pie",
    args = list(
      size_titulo = 9,
      size_leyenda = 7,
      size_etiquetas_pct = 4.2,
      tamano_key_cm = 0.28,
      espaciado_vertical_cm = 0.15,
      ncol_leyenda_bajo = 2,
      canvas_h_title = 0.10,
      canvas_h_legend_bottom = 0.12
    )
  ),
  # --- Barras numéricas ---
  list(
    id = "ovr-numericas-compacto",
    nombre = "Numéricas · compacto (4+ en slide)",
    tipo_preset = "barras_numericas",
    args = list(
      size_titulo = 9,
      size_texto_barras = 3.8,
      size_n_sobre_barras = 3,
      mostrar_eje_y = FALSE,
      mostrar_valores = TRUE,
      decimales = 1,
      mostrar_leyenda = FALSE,
      canvas_h_title = 0.12,
      canvas_h_legend = 0
    )
  )
)

# ===========================================================================
# ESTILOS VISUALES DE PRESENTACION (PPT)
# ===========================================================================
#
# A diferencia de los templates, estos perfiles no crean ni eliminan slides.
# Solo aplican un paquete visual al plan actual: presets PPT, paletas y
# overrides reutilizables. Sirven para que un informe armado manualmente pueda
# adoptar una linea grafica institucional sin reconstruir el plan.

.ACNUR_PPT_COLORS <- list(
  blue = "#0072BC",
  navy = "#18375F",
  green = "#00B398",
  text = "#1A1A1A",
  gray = "#666666",
  control = "#CBCBCB",
  red = "#EF4A60",
  yellow = "#FAEB00",
  footer = "#CCCCCC",
  light_blue = "#8EBAE5"
)

.PPT_STYLE_PROFILES <- list(
  acnur_kobo_cruncher_plus = list(
    template_id = "acnur_16_9",
    auto_otros_slides = FALSE,
    titulo_humano = "ACNUR institucional",
    descripcion = paste(
      "Portada azul, gráficos en azul institucional y logo en el pie.",
      "La variante territorial se activa aparte."
    ),
    icono_ui = "BarChart3",
    preview_colors = unname(c(
      .ACNUR_PPT_COLORS$blue,
      .ACNUR_PPT_COLORS$navy,
      .ACNUR_PPT_COLORS$green,
      .ACNUR_PPT_COLORS$control,
      .ACNUR_PPT_COLORS$yellow
    )),
    presets = list(
      base = list(
        font_family = "Arial",
        font_family_ppt = "Arial",
        font_family_portada = "Arial",
        font_family_titulo_portada = "Arial",
        font_family_subtitulo_portada = "Arial",
        formato = "Base: %s",
        sufijo_auto = "encuestas",
        # El texto y el lugar de la base de la lámina son del formato (graficos_formato_base.R): la base de la muestra,
        # dentro del gráfico y a la derecha sobre el pie.
        base_texto = "muestra",
        base_lugar = "pie_derecha",
        size_titulo = 13.5,
        size_titulo_slide = 24,
        size_subtitulo = 12,
        size_subtitulo_slide = 15,
        size_cuerpo_slide = 13,
        # Base, leyenda y cifras con los valores del estándar (`.std_claves_base`, estandar_presets.R): el estándar los
        # imponía igual en cada render y avisaba "se ajustó al estándar" en todo export ACNUR. El PPT no cambia.
        size_leyenda = 12,
        size_ejes = 16,
        size_nota_pie = 11,
        size_texto_barras = 4.92,
        size_titulo_portada = 50,
        size_subtitulo_portada = 22,
        size_titulo_seccion = 30,
        top_offset_subtitulo_portada = 0.58,
        height_subtitulo_portada = 0.95,
        # `color_titulo_slide` se separo de `color_titulo` para que el titulo de
        # la LAMINA pudiera ir en el naranja de la casa sin arrastrar el del
        # GRAFICO. La clave nueva no se propago a este perfil, asi que el
        # titulo de cada lamina ACNUR caia al default Pulso (#CA5651): 112 de
        # las 134 laminas del mazo de PDM MedVida 2026 salieron en terracota
        # donde el formato pide el negro institucional. Un perfil que declara
        # `color_titulo` y no `color_titulo_slide` esta incompleto por
        # construccion; el test lo vigila.
        color_titulo = .ACNUR_PPT_COLORS$text,
        color_titulo_slide = .ACNUR_PPT_COLORS$text,
        color_subtitulo = .ACNUR_PPT_COLORS$navy,
        color_leyenda = .ACNUR_PPT_COLORS$text,
        color_ejes = .ACNUR_PPT_COLORS$text,
        color_nota_pie = .ACNUR_PPT_COLORS$text,
        color_titulo_portada = "#FFFFFF",
        color_subtitulo_portada = .ACNUR_PPT_COLORS$yellow,
        color_titulo_seccion = .ACNUR_PPT_COLORS$blue,
        mayusculas_titulo_slide = FALSE,
        mayusculas_titulo_portada = TRUE,
        bold_titulo_slide = FALSE,
        bold_titulo_portada = TRUE,
        bold_titulo_seccion = TRUE,
        slide_1_plot_height_cm = 13.40,
        slide_title_height = 0.84,
        partner_logo_footer = TRUE,
        partner_logo_path = "api/inst/hojas_ruta/assets/logo_pulso.png",
        partner_logo_left = 0.46,
        partner_logo_height = 0.60,
        partner_logo_cover = TRUE,
        partner_logo_cover_variant = "white",
        partner_logo_cover_left = 0.46,
        partner_logo_cover_top = 6.75,
        partner_logo_cover_height = 0.60,
        partner_logo_section = TRUE,
        partner_logo_section_variant = "white",
        partner_logo_section_left = 0.46,
        partner_logo_section_top = 6.75,
        partner_logo_section_height = 0.60,
        source_footer_left = 2.15,
        source_footer_top = 6.96,
        source_footer_width = 4.00,
        source_footer_height = 0.28,
        source_footer_align = "left",
        textos_negrita = c("leyenda", "valores", "eje_y")
      ),
      barras_agrupadas = list(
        usar_canvas = TRUE,
        preservar_tamanos_texto = TRUE,
        canvas_w_adaptativo = TRUE,
        alinear_etiquetas = "derecha",
        canvas_w_etiquetas = 0.34,
        canvas_w_bars = 0.66,
        canvas_w_extra = 0,
        canvas_h_toprow_in = 0,
        canvas_h_header_in = 0.32,
        canvas_h_legend_in = 0.10,
        # La base va en su propia franja, bajo las marcas del eje: con 0.08 in chocaba con "75%" y "100%".
        canvas_h_caption_in = 0.42,
        alto_por_categoria = 0.42,
        grosor_barras = 0.66,
        lineheight_eje_y = 1.08,
        # Con 38 caracteres un rótulo largo se partía en tres líneas, el gráfico crecía en alto y al encajarlo en la
        # lámina se reducía entero: rótulos y cifras salían diminutos (checklist-informe-acnur-2026-11-11, P6).
        ancho_max_eje_y = 45,
        forzar_ancho_max_eje_y = TRUE,
        mostrar_valores = TRUE,
        mostrar_ceros = FALSE,
        decimales = 1,
        # El formato ACNUR escribe siempre los decimales: "2.0%" junto a "96.6%", no "2%" (P1).
        decimales_fijos = TRUE,
        # Eje con 0, 25, 50, 75 y 100 % y sus guías, como la referencia RMS 2025 (P3).
        marcas_eje = TRUE,
        size_nota_pie = 11,
        umbral_etiqueta = 0.001,
        umbral_posicion = 0.055,
        mostrar_barra_extra = FALSE,
        mostrar_leyenda = FALSE,
        leyenda_posicion = "ninguna",
        orden_barras = "instrumento",
        invertir_barras = TRUE,
        color_texto_barras_fuera = .ACNUR_PPT_COLORS$navy,
        colores_series = list(
          Intervencion = .ACNUR_PPT_COLORS$blue,
          `Intervención` = .ACNUR_PPT_COLORS$blue,
          Comparacion = .ACNUR_PPT_COLORS$control,
          `Comparación` = .ACNUR_PPT_COLORS$control,
          Porcentaje = .ACNUR_PPT_COLORS$blue
        )
      ),
      barras_apiladas = list(
        mostrar_barra_extra = FALSE,
        mostrar_valores = TRUE,
        color_texto_barras = "white",
        color_texto_barras_fuera = .ACNUR_PPT_COLORS$navy,
        decimales = 1,   # ACNUR pide un decimal, como en las barras
        legend_key_cm = 0.35,
        legend_espaciado = 5,
        legend_n_por_fila = 5,
        # La leyenda y la base van dentro del gráfico y sobre el pie de la plantilla: con 0.12 la base caía bajo el
        # logo y la leyenda bajaba hasta el pie (checklist-pestana-plantillas-2026-11-11, P1).
        canvas_h_legend_in = 0.36,
        canvas_h_caption_in = 0.42,
        canvas_h_reserva_pie_in = 0.62,
        size_nota_pie = 11
      ),
      multi_apiladas = list(
        mostrar_valores = TRUE,
        mostrar_ceros = FALSE,
        color_texto_barras = "white",
        color_texto_barras_fuera = .ACNUR_PPT_COLORS$navy,
        decimales = 0,
        legend_key_cm = 0.35,
        legend_espaciado = 5,
        legend_n_por_fila = 5,
        canvas_h_legend_in = 0.12,
        canvas_h_caption_in = 0.12
      ),
      barras_numericas = list(
        orientacion = "vertical",
        mostrar_valores = TRUE,
        color_texto_barras = "white",
        color_n_sobre_barras = .ACNUR_PPT_COLORS$blue,
        colores_series = list(Media = .ACNUR_PPT_COLORS$blue)
      ),
      pie = list(
        tipo_pie = "donut",
        leyenda_posicion = "derecha",
        # Una torta ocupa la lámina entera: a 9.5 la leyenda y las cifras se volvían ilegibles (como la del perfil).
        size_leyenda = 14,
        size_etiquetas_pct = 5.2,
        decimales_pct = 1,
        color_etiquetas_pct = "white",
        etiquetas_negrita = TRUE,
        mostrar_etiquetas_pct = TRUE,
        canvas_w_legend_right = 0.32,
        # Torta elegida en la pestaña Plantillas: los azules ACNUR y gris para la no respuesta, no la paleta Pulso.
        colores_categorias = list(.ACNUR_PPT_COLORS$blue, .ACNUR_PPT_COLORS$light_blue, .ACNUR_PPT_COLORS$control, .ACNUR_PPT_COLORS$footer)
      ),
      # Columnas elegidas en la pestaña Plantillas: un solo azul, como las barras del informe. El graficador completa
      # una paleta corta con los colores de la casa, así que el azul va repetido para cualquier número de columnas.
      barras_categoricas = list(
        colores_categorias = as.list(rep(.ACNUR_PPT_COLORS$blue, 40)),
        decimales = 1,
        ancho_max_eje_x = 14
      ),
      donut = list(
        tipo_pie = "donut",
        donut_hole = 0.62,
        leyenda_posicion = "derecha",
        size_leyenda = 9.5,
        mostrar_etiquetas_pct = TRUE,
        color_etiquetas_pct = "white",
        etiquetas_negrita = TRUE
      )
    ),
    paletas = list(
      yesno = list("Si" = .ACNUR_PPT_COLORS$blue, "Sí" = .ACNUR_PPT_COLORS$blue, "No" = .ACNUR_PPT_COLORS$control),
      likert = list(
        "Totalmente en desacuerdo" = "#D7DDE5",
        "En desacuerdo" = .ACNUR_PPT_COLORS$control,
        "Ni de acuerdo ni en desacuerdo" = "#8FA0B1",
        "De acuerdo" = .ACNUR_PPT_COLORS$green,
        "Totalmente de acuerdo" = .ACNUR_PPT_COLORS$blue
      )
    ),
    overrides_reusables = list(
      list(
        id = "ovr-acnur-agrupadas-par",
        nombre = "Comparativo por par de ACNUR",
        tipo_preset = "barras_agrupadas",
        args = list(
          usar_canvas = FALSE,
          mostrar_leyenda = TRUE,
          invertir_barras = TRUE,
          alto_por_categoria = 0.42,
          grosor_barras = 0.66,
          canvas_h_header_in = 0.32,
          canvas_h_caption_in = 0.08,
          colores_series = list(
            Intervencion = .ACNUR_PPT_COLORS$blue,
            `Intervención` = .ACNUR_PPT_COLORS$blue,
            Comparacion = .ACNUR_PPT_COLORS$control,
            `Comparación` = .ACNUR_PPT_COLORS$control
          )
        )
      )
    ),
    scope_rules = list(
      global = list(
        profile_id = "acnur_kobo_cruncher_plus",
        template_id = "acnur_16_9",
        auto_otros_slides = FALSE
      )
    )
  )
)

# ---- Normalización UI de args de graficadores -----------------------------
#
# La metadata histórica expone muchos nombres cercanos al motor R
# (canvas_w_*, wrap_y, etc.). Antes de enviarla al frontend, compactamos esa
# superficie en grupos y descripciones pensadas para quien está armando el PPT.

.graf_arg_ui_group <- function(arg_name, grupo = NULL) {
  nm <- as.character(arg_name %||% "")
  gp <- as.character(grupo %||% "")

  # Un `datos` declarado gana sobre la heurística de nombre. `datos` nunca es
  # fallback —nada cae ahí por accidente—, así que escribirlo es afirmar que el
  # arg decide QUÉ se dibuja y no cómo se ve. Sin esta línea, `mostrar_valores`
  # del radar volvía a «valores» por su nombre y desaparecía de la UI: el
  # inspector renderiza el slot de graficador con `mode="data"`.
  if (identical(gp, "datos")) return("datos")

  if (nm %in% c("debug_ph_bordes", "debug_ph_col", "debug_ph_lwd", "debug_lw", "exportar")) {
    return("diagnostico")
  }
  if (grepl("^(canvas_|tabla_ph_|alto_por_categoria$|ancho_max_eje_y$|lineheight_eje_y$|wrap_y$|wrap_ejes$|eje_label_mult$|grosor_)", nm)) {
    return("espacio")
  }
  if (grepl("^(tabla_|mostrar_tabla_derecha$|titulo_tabla$|umbral_rojo_pct$)", nm)) {
    return("tabla")
  }
  if (grepl("^(leyenda_|legend_|mostrar_leyenda$|invertir_leyenda$|size_leyenda$|color_leyenda$|tamano_key_cm$|espaciado_vertical_cm$|ncol_leyenda_bajo$)", nm)) {
    return("leyenda")
  }
  if (grepl("^(mostrar_valores$|mostrar_etiquetas_pct$|size_etiquetas_pct$|color_etiquetas_pct$|etiquetas_negrita$|decimales|umbral_|repeler_|desplazamiento_|top[23]box|bottom2box|barra_extra|mostrar_barra_extra|color_texto_barras|size_texto_barras|mostrar_n_sobre_barras|prefijo_n_sobre_barras|size_n_sobre_barras|color_n_sobre_barras|cortes_|modo_semaforo|mostrar_eje_y$)", nm)) {
    return("valores")
  }
  if (grepl("^(titulo$|subtitulo$|nota_pie$|prefijo_|pos_|size_titulo$|size_subtitulo$|size_nota_pie$|color_titulo$|color_subtitulo$|color_nota_pie$|font_family|formato$|sufijo_auto$|textos_negrita$|angle_x$)", nm)) {
    return("lectura")
  }

  switch(
    gp,
    textos = "lectura",
    estilo = "valores",
    filtro = "valores",
    semaforo = "valores",
    canvas = "espacio",
    avanzado = "diagnostico",
    if (nzchar(gp)) gp else "diagnostico"
  )
}

.graf_arg_ui_patch <- function(arg) {
  nm <- as.character(arg$name %||% "")

  patch <- switch(
    nm,
    formato = list(
      descripcion = "Plantilla del texto automático de la base. Usa %s como marcador del conteo. Ej. Base: %s -> Base: 120."
    ),
    sufijo_auto = list(
      descripcion = "Texto que se agrega después del conteo automático. Déjalo vacío si no quieres añadir nada. Ej. respuestas."
    ),
    prefijo_barra_extra = list(
      descripcion = "Texto antes del valor lateral. Déjalo vacío para mostrar solo el número o porcentaje. Ej. N = 120."
    ),
    ancho_max_eje_y = list(
      label = "Ancho de texto de etiquetas",
      descripcion = "Cuántos caracteres se permiten por línea en etiquetas. No reserva espacio; combínalo con Espacio para etiquetas. Ej. 24 compacto, 42 más largo.",
      unidad = "caracteres",
      min = 10,
      max = 80,
      step = 1,
      control = "stepper",
      relacionados = c("canvas_w_etiquetas"),
      efecto = "Cambia los saltos de línea de las etiquetas."
    ),
    wrap_y = list(
      label = "Ancho de texto de etiquetas",
      descripcion = "Ancho de corte del texto del eje. Úsalo junto con el espacio para etiquetas si el texto queda muy partido. Ej. 18 parte más; 36 deja frases completas.",
      unidad = "caracteres",
      min = 10,
      max = 80,
      step = 1,
      control = "stepper",
      relacionados = c("canvas_w_etiquetas"),
      efecto = "Cambia los saltos de línea de las etiquetas."
    ),
    canvas_w_etiquetas = list(
      label = "Espacio para etiquetas",
      descripcion = "Proporción del ancho interno reservada a etiquetas. Si sube, queda menos espacio para barras. Ej. 0.28 reserva 28%.",
      unidad = "proporción",
      min = 0,
      max = 0.55,
      step = 0.01,
      control = "slider",
      relacionados = c("ancho_max_eje_y", "wrap_y"),
      efecto = "Mueve el inicio de las barras hacia la derecha o izquierda."
    ),
    canvas_w_bars = list(
      label = "Espacio para barras",
      descripcion = "Proporción destinada al cuerpo principal de barras. Convive con etiquetas, columna derecha y separaciones. Ej. 0.62 reserva 62%.",
      unidad = "proporción",
      min = 0.2,
      max = 0.9,
      step = 0.01,
      control = "slider"
    ),
    canvas_w_extra = list(
      label = "Espacio para columna derecha",
      descripcion = "Proporción reservada para N, Total, top boxes u otro valor lateral. Si no usas barra extra, puede quedar en 0. Ej. 0.12 reserva 12%.",
      unidad = "proporción",
      min = 0,
      max = 0.35,
      step = 0.01,
      control = "slider"
    ),
    canvas_w_buf_etq_bars = list(
      label = "Separación etiquetas-barras",
      descripcion = "Espacio proporcional entre etiquetas y barras. Ej. 0.02 agrega una separación sutil.",
      unidad = "proporción",
      min = 0,
      max = 0.12,
      step = 0.005,
      control = "slider"
    ),
    canvas_w_buf_bars_extra = list(
      label = "Separación barras-columna derecha",
      descripcion = "Espacio proporcional entre el final de las barras y la columna derecha. Ej. 0.015 evita que el valor lateral se pegue.",
      unidad = "proporción",
      min = 0,
      max = 0.12,
      step = 0.005,
      control = "slider"
    ),
    alto_por_categoria = list(
      label = "Alto por fila",
      descripcion = "Aumenta el alto disponible para cada categoría. Útil cuando hay etiquetas largas o muchas barras.",
      unidad = "pulgadas",
      min = 0.2,
      max = 1.2,
      step = 0.02,
      control = "stepper"
    ),
    tabla_firstcol_wrap = list(
      descripcion = "Caracteres máximos por línea antes de partir la primera columna. Ej. 28 compacto; 45 deja textos más largos."
    ),
    tabla_firstcol_frac = list(
      descripcion = "Proporción del ancho total de la tabla reservada para la primera columna. Ej. 0.4 reserva 40%."
    ),
    tabla_height_frac = list(
      descripcion = "Proporción del alto disponible que ocupa la tabla dentro del placeholder. Ej. 0.72 usa 72%."
    ),
    umbral_rojo_pct = list(
      unidad = "%",
      descripcion = "Marca celdas por debajo del porcentaje indicado. Con 0 no se marca nada. Ej. 60 marca valores menores a 60%."
    ),
    leyenda_posicion = list(
      label = "Ubicación de la leyenda",
      descripcion = "Dónde se coloca la leyenda en el gráfico exportado.",
      efecto = "Cambia la posición real de la leyenda en el PPT."
    ),
    legend_n_por_fila = list(
      label = "Elementos por fila",
      descripcion = "Cuántas categorías se muestran por fila en la leyenda.",
      min = 1,
      max = 10,
      step = 1,
      control = "stepper"
    ),
    legend_key_cm = list(
      label = "Tamaño del marcador",
      unidad = "cm",
      min = 0.15,
      max = 1,
      step = 0.05,
      control = "stepper"
    ),
    legend_espaciado = list(
      label = "Separación en leyenda",
      descripcion = "Espacio entre los elementos de la leyenda.",
      min = 0,
      max = 40,
      step = 1,
      control = "stepper"
    ),
    legend_gap_npc = list(
      label = "Separación fina de leyenda",
      descripcion = "Ajusta la separación horizontal compacta entre elementos de la leyenda manual. Útil cuando la leyenda queda muy abierta o demasiado pegada.",
      unidad = "proporción",
      min = 0,
      max = 0.08,
      step = 0.002,
      control = "slider"
    ),
    mostrar_n_en_etiquetas = list(
      label = "Mostrar frecuencia en porcentajes",
      descripcion = "Agrega la frecuencia entre paréntesis junto al porcentaje, por ejemplo 9% (16).",
      efecto = "Hace más informativas las etiquetas de las barras."
    ),
    etiquetas_arriba_si_no_caben = list(
      label = "Subir porcentajes que no caben",
      descripcion = "Cuando algún porcentaje no entra bien dentro de su segmento, lo coloca encima de la barra con una línea guía.",
      efecto = "Evita superposiciones en segmentos pequeños."
    ),
    etiquetas_arriba_offset = list(
      label = "Distancia sobre la barra",
      descripcion = "Separación vertical entre la barra y los porcentajes que se colocan arriba.",
      unidad = "eje interno",
      min = 0.04,
      max = 0.5,
      step = 0.01,
      control = "stepper"
    ),
    color_conectores_etiquetas = list(
      label = "Color de la línea guía",
      descripcion = "Por defecto, el gris tenue; también puede usar el color del segmento o el azul Pulso.",
      efecto = "Solo afecta las líneas que conectan porcentajes superiores con la barra."
    ),
    posicion_conector_etiquetas = list(
      label = "Salida de la línea guía",
      descripcion = "Punto del texto superior desde donde sale la línea: centro, esquina izquierda o esquina derecha.",
      efecto = "Permite que la línea nazca del borde más natural del porcentaje, útil cuando la etiqueta queda desplazada."
    ),
    linewidth_conectores_etiquetas = list(
      label = "Grosor de la línea guía",
      descripcion = "Grosor de la línea que une un porcentaje superior con su segmento.",
      min = 0.1,
      max = 2,
      step = 0.05,
      control = "stepper"
    ),
    size_texto_barras = list(
      label = "Tamaño de porcentajes",
      descripcion = "Tamaño del texto de porcentajes dentro o encima de la barra.",
      min = 1,
      max = 12,
      step = 0.1,
      control = "stepper"
    ),
    size_texto_barras_peq = list(
      label = "Tamaño de porcentajes pequeños",
      descripcion = "Tamaño alternativo para porcentajes de segmentos pequeños. Déjalo igual al tamaño principal para una lectura consistente.",
      min = 1,
      max = 12,
      step = 0.1,
      control = "stepper"
    ),
    grosor_modo = list(
      label = "Cálculo de grosor",
      descripcion = "Define si el grosor de barras se respeta manualmente o se ajusta automáticamente según la cantidad de filas."
    ),
    grosor_barras = list(
      label = "Grosor de barras",
      descripcion = "Controla el grosor visual de las barras. Útil para hacer coherentes gráficos apilados y agrupados en una misma lámina.",
      min = 0.1,
      max = 1.2,
      step = 0.02,
      control = "stepper"
    ),
    grosor_barras_mult = list(
      label = "Multiplicador de grosor",
      descripcion = "Ajuste fino del grosor cuando el modo automático está activo.",
      min = 0.4,
      max = 1.8,
      step = 0.02,
      control = "stepper"
    ),
    canvas_min_filas = list(
      label = "Filas mínimas de referencia",
      descripcion = "Reserva filas virtuales para que una barra sola no se vea desproporcionada frente a gráficos con varias filas.",
      min = 1,
      max = 12,
      step = 1,
      control = "stepper"
    ),
    canvas_pad_bars_y_in = list(
      label = "Aire vertical de barras",
      descripcion = "Padding vertical interno del panel de barras. Aumentarlo da más respiración cuando hay etiquetas encima.",
      unidad = "pulgadas",
      min = 0,
      max = 0.3,
      step = 0.005,
      control = "stepper"
    ),
    mostrar_ceros = list(
      label = "Mostrar opciones 0%",
      descripcion = "Incluye categorías definidas en el instrumento aunque no tengan casos. Desactívalo para dejar solo categorías con N.",
      efecto = "En barras agrupadas, oculta o conserva barras de 0%."
    ),
    orden_barras = list(
      label = "Orden de barras",
      descripcion = "Si las opciones mantienen el orden del instrumento o se reordenan por frecuencia.",
      efecto = "Controla el orden visual sin cambiar la data."
    ),
    otros_al_final = list(
      label = "Otros al final",
      descripcion = "Ubica Otro/Otros al final aunque sea una de las categorías más frecuentes.",
      efecto = "Mejora la lectura cuando la categoría Otros aparece muy arriba por frecuencia."
    ),
    max_categorias = list(
      label = "Máximo de categorías",
      descripcion = "Cantidad máxima de opciones visibles. Si hay más, el excedente puede agruparse como Otros solo en el gráfico.",
      min = arg$min %||% 2,
      max = arg$max %||% 30,
      step = arg$step %||% 1,
      control = "stepper"
    ),
    agrupar_resto_en_otros = list(
      label = "Agrupar excedente en Otros",
      descripcion = "Combina las categorías que exceden el máximo visible en una opción Otros, sin modificar la base original.",
      efecto = "Evita gráficos demasiado altos o con opciones marginales."
    ),
    etiqueta_otros = list(
      label = "Etiqueta Otros",
      descripcion = "Nombre visible para la categoría que agrupa el excedente."
    ),
    umbral_posicion = list(
      label = "Ubicación de etiquetas pequeñas",
      descripcion = "Por debajo de este valor relativo, la etiqueta se mueve fuera de la barra para que porcentajes como 1% o 2% se lean mejor.",
      unidad = "proporción",
      min = 0,
      max = 1,
      step = 0.0001,
      control = "stepper",
      efecto = "Decide cuándo una etiqueta va dentro o fuera de la barra."
    ),
    color_barra_extra = list(
      label = "Color de Top/columna extra",
      descripcion = "Color del indicador lateral, por ejemplo Top 2 Box. El estándar Pulso usa verde para Top 2."
    ),
    barra_extra_preset = list(
      label = "Indicador lateral",
      descripcion = "Define si la columna adicional muestra Base/N, Total, Top 2 Box, Top 3 Box o Bottom 2 Box."
    ),
    canvas_h_header_in = list(
      label = "Alto del encabezado",
      descripcion = "Reserva alto interno para título, subtítulo o elementos superiores del gráfico exportado. Ej. 0.45 pulgadas.",
      unidad = "pulgadas",
      min = 0,
      max = 1.5,
      step = 0.02,
      control = "stepper"
    ),
    encabezado_desplazamiento_in = list(
      label = "Mover encabezado",
      descripcion = "Desplaza verticalmente el bloque de título/subtítulo del gráfico. Úsalo para pequeños ajustes finos.",
      unidad = "pulgadas",
      min = -0.5,
      max = 0.5,
      step = 0.01,
      control = "stepper"
    ),
    encabezado_separacion_in = list(
      label = "Separación título-subtítulo",
      descripcion = "Controla la distancia entre el título del gráfico y su subtítulo, por ejemplo Pregunta de opción múltiple.",
      unidad = "pulgadas",
      min = 0,
      max = 1,
      step = 0.01,
      control = "stepper"
    ),
    leyenda_desplazamiento_in = list(
      label = "Mover leyenda",
      descripcion = "Desplaza verticalmente la leyenda para acercarla o alejarla del panel de barras.",
      unidad = "pulgadas",
      min = -0.5,
      max = 0.5,
      step = 0.01,
      control = "stepper"
    ),
    canvas_h_legend_in = list(
      label = "Alto de leyenda",
      descripcion = "Reserva alto interno para la leyenda. Si la ocultas, normalmente puede quedar en 0. Ej. 0.22 para una leyenda baja.",
      unidad = "pulgadas",
      min = 0,
      max = 1.2,
      step = 0.02,
      control = "stepper"
    ),
    canvas_h_caption_in = list(
      label = "Alto del pie",
      descripcion = "Reserva alto para notas, fuente o pie dentro del gráfico exportado. Ej. 0.08 deja una franja pequeña.",
      unidad = "pulgadas",
      min = 0,
      max = 1,
      step = 0.02,
      control = "stepper"
    ),
    canvas_h_toprow_in = list(
      label = "Alto de fila superior",
      descripcion = "Alto reservado encima de las barras para títulos auxiliares como Top 2 Box. Mantén valores bajos para no separar demasiado el gráfico.",
      unidad = "pulgadas",
      min = 0,
      max = 0.8,
      step = 0.02,
      control = "stepper"
    ),
    debug_ph_bordes = list(
      label = "Mostrar bordes",
      descripcion = "Muestra bordes de referencia para revisar cómo se reparte el espacio interno."
    ),
    list()
  )

  # `umbral_*` sin `_pct` guarda una proporción 0–1: se declara así y el editor la pinta ×100 con «%»
  # (`escalaVisualDeArg`). Declararla «%» con rango 0–1 pintaba 0.01 como «0,01 %».
  if (grepl("^umbral_", nm) && !grepl("_pct$", nm)) {
    patch <- utils::modifyList(list(
      unidad = "proporción",
      min = 0,
      max = 1,
      step = 0.0001,
      control = "stepper",
      descripcion = "Porcentaje visible de la barra para mostrar o mover la etiqueta. Ej. escribe 0.05 para 0.05%; escribe 1 para 1%.",
      efecto = "Define desde qué tamaño se muestra o cambia de posición la etiqueta."
    ), patch)
  }

  if (identical(as.character(arg$tipo_input %||% ""), "number")) {
    numeric_patch <- .graf_arg_numeric_defaults(nm)
    for (key in names(numeric_patch)) {
      if (is.null(arg[[key]]) && is.null(patch[[key]])) {
        patch[[key]] <- numeric_patch[[key]]
      }
    }
  }

  utils::modifyList(arg, patch)
}

.graf_arg_numeric_defaults <- function(nm) {
  # Defaults defensivos para la UI: solo rellenan campos faltantes. Los rangos
  # explícitos del catálogo y los parches curados de arriba mantienen prioridad.
  if (nm %in% c("decimales", "tabla_digits")) {
    return(list(min = 0, max = 4, step = 1, control = "stepper"))
  }
  if (nm %in% c("decimales_promedio", "chip_decimales")) {
    return(list(min = 0, max = 2, step = 1, control = "stepper"))
  }
  if (identical(nm, "angle_x")) {
    return(list(min = -90, max = 90, step = 5, control = "stepper"))
  }
  if (nm %in% c("top_n")) {
    return(list(min = 1, max = 20, step = 1, control = "stepper"))
  }
  if (nm %in% c("radar_min_ejes")) {
    return(list(min = 3, max = 12, step = 1, control = "stepper"))
  }
  if (nm %in% c("cortes_grilla")) {
    return(list(min = 2, max = 12, step = 1, control = "stepper"))
  }
  if (nm %in% c("wrap_ejes")) {
    return(list(min = 8, max = 80, step = 1, control = "stepper"))
  }
  if (nm %in% c("ncol_leyenda_bajo")) {
    return(list(min = 1, max = 6, step = 1, control = "stepper"))
  }
  if (nm %in% c("umbral_rojo_pct")) {
    return(list(min = 0, max = 100, step = 1, control = "stepper"))
  }
  if (nm %in% c("donut_hole")) {
    return(list(min = 0, max = 0.9, step = 0.01, control = "slider"))
  }
  if (nm %in% c("radar_scale", "eje_label_mult")) {
    return(list(min = 0.1, max = 2, step = 0.05, control = "stepper"))
  }
  if (nm %in% c("espacio_entre_barras", "desplazamiento_max_etiquetas_peq")) {
    return(list(min = 0, max = 1, step = 0.01, control = "stepper"))
  }
  if (nm %in% c("tamano_key_cm", "legend_key_spacing_x_cm", "espaciado_vertical_cm")) {
    return(list(min = 0, max = 2, step = 0.05, control = "stepper"))
  }
  if (grepl("^(grosor_|debug_lw$|debug_ph_lwd$|tabla_line_lwd$|size_linea$)", nm)) {
    return(list(min = 0, max = 5, step = 0.1, control = "stepper"))
  }
  if (grepl("^(size_|tabla_(header|body|firstcol)_size$)", nm)) {
    return(list(min = 1, max = 40, step = 0.5, control = "stepper"))
  }
  if (nm %in% c("tabla_padding_mm")) {
    return(list(min = 0, max = 40, step = 1, control = "stepper"))
  }
  if (nm %in% c("tabla_firstcol_wrap")) {
    return(list(min = 8, max = 80, step = 1, control = "stepper"))
  }
  if (grepl("^(tabla_firstcol_frac$|tabla_height_frac$|tabla_ph_|canvas_w_legend_right$)", nm)) {
    return(list(min = 0, max = 1, step = 0.01, control = "stepper"))
  }
  if (grepl("^(canvas_h_|canvas_pad_top$)", nm)) {
    return(list(min = 0, max = 1.5, step = 0.02, control = "stepper"))
  }

  list(step = 1, control = "stepper")
}

.normalize_args_for_ui <- function(args) {
  if (is.null(args) || !length(args)) return(list())
  # La unidad de las medidas de layout se estampa aquí porque este es el embudo
  # único hacia la UI: presets y graficadores pasan los dos por acá. Sin ella el
  # editor de distribución del espacio degrada a «Medida exacta · Unidad no
  # publicada» y el analista ve «Grupo 0,22» sin saber de qué.
  args <- .graficos_estampar_unidades(args)
  arg_names <- vapply(args, function(a) as.character(a$name %||% ""), character(1))
  has_label_width <- "ancho_max_eje_y" %in% arg_names

  out <- list()
  for (arg in args) {
    nm <- as.character(arg$name %||% "")
    if (!nzchar(nm)) next
    # El export lo fuerza el backend; exponerlo en la UI principal confunde.
    if (identical(nm, "exportar")) next
    # Overrides, filtros y base tecnica ya tienen superficies dedicadas
    # (modos, panel de filtros, base automatica); como edición cruda ensucian
    # la UI principal del graficador.
    if (as.character(arg$tipo_input %||% "") %in% c("overrides", "filtros", "base_config", "meta")) next
    # Evita duplicar el mismo concepto cuando existe el nombre canónico.
    if (identical(nm, "wrap_y") && isTRUE(has_label_width)) next

    # `choices` puede llegar como función para resolverse AL SERVIR y no al
    # construir la lista. Hace falta cuando el catálogo vive en un archivo que R
    # carga después de éste — sin `Collate`, el orden es alfabético y
    # `graficos_metadata.R` se evalúa antes que `graficos_radar_multibase.R`.
    # A cambio, el motor es la única fuente de esos valores: un estilo nuevo
    # aparece en la UI sin tocar este archivo.
    if (is.function(arg$choices)) arg$choices <- arg$choices()

    arg$grupo <- .graf_arg_ui_group(nm, arg$grupo %||% NULL)
    out[[length(out) + 1L]] <- .graf_arg_ui_patch(arg)
  }
  out
}

# Serializa el catálogo de presets para el endpoint /presets-metadata.
.presets_metadata_payload <- function() {
  presets <- lapply(names(.PRESETS_META), function(nm) {
    meta <- .PRESETS_META[[nm]]
    args <- meta$args %||% list()
    out <- list(
      name          = nm,
      titulo_humano = as.character(meta$titulo_humano %||% nm),
      descripcion   = as.character(meta$descripcion %||% ""),
      icono_ui      = as.character(meta$icono_ui %||% "Sliders"),
      args          = .normalize_args_for_ui(args)
    )
    # Qué familia rotula porcentajes y cuál admite elegir método lo sabe el
    # motor; la pestaña «Cálculos» lo lee de aquí en vez de repetir la lista.
    calculos <- .calculos_meta_de_preset(nm, args)
    if (!is.null(calculos)) out$calculos <- calculos
    # Lo que el Word del recetario fija y el editor de ajustes Word no debe ofrecer como si mandara (C5): una lista por
    # preset y no un campo en cada `args[]`, porque varios fijados (size_leyenda, size_ejes…) no son args del preset.
    # Sale de las mismas constantes que lee el renderer (`reporte_word_escala_fijados.R`).
    word_fijado <- .word_fijado_de_preset(nm)
    if (!is.null(word_fijado)) out$word_fijado <- word_fijado
    out
  })
  list(presets = presets)
}

# ===========================================================================
# TEMPLATES (planes pre-armados)
# ===========================================================================
#
# Catálogo de planes "de arranque" que el analista puede cargar en un
# click. Sirven como punto de partida para reportes típicos: portada +
# índice + un par de bloques narrativos. El analista luego cambia los
# títulos, elige variables en los slots y exporta.
#
# Cada template define `plan.slides` con `id` placeholder (el frontend
# lo regenera al cargar para evitar colisiones). Los slots de graficador
# van vacíos (`null`) — al analista le corresponde elegir qué pregunta
# va en cada uno.

.TEMPLATES_META <- list(

  plan_vacio = list(
    titulo_humano = "Plan mínimo",
    descripcion   = "Portada + índice + un separador de sección + un gráfico. El arranque más sencillo — lo amplías desde ahí.",
    icono_ui      = "FileText",
    n_slides      = 4L,
    plan = list(
      slides = list(
        list(id = "tpl-1", tipo = "p_slide_portada",
             payload = list(titulo = "Informe", subtitulo = "", fecha = "", subtexto = "")),
        list(id = "tpl-2", tipo = "p_slide_indice", payload = list()),
        list(id = "tpl-3", tipo = "p_slide_seccion",
             payload = list(titulo = "Sección 1", subtitulo = "", introduccion_word = "")),
        list(id = "tpl-4", tipo = "p_slide_1_grafico",
             payload = list(titulo = "", grafico = NULL, base = "", pie = "", etiqueta = ""))
      )
    )
  ),

  acnur_kobo_cruncher_plus = list(
    titulo_humano = "ACNUR KOICA - Kobo-style + mapas",
    descripcion   = "Plantilla Prosecnur original para Kobo/ACNUR: portada, ficha técnica, diseño KOICA, mapas de cobertura al inicio y resultados por begin_group.",
    icono_ui      = "Map",
    n_slides      = 6L,
    plan = list(
      slides = list(
        list(id = "tpl-acnur-1", tipo = "p_slide_portada",
             payload = list(titulo = "ACNUR KOICA", subtitulo = "Resultados Kobo + mapas de cobertura territorial", fecha = "", subtexto = "")),
        list(id = "tpl-acnur-2", tipo = "p_slide_texto",
             payload = list(
               titulo = "Ficha técnica",
               texto = c("Fuente: KoboToolbox.", "Procesamiento: Motor Prosecnur."),
               bullets = "",
               base = ""
             )),
        list(id = "tpl-acnur-3", tipo = "p_slide_texto",
             payload = list(titulo = "Diseño KOICA", texto = "Intervencion y comparacion territorial.", bullets = "", base = "")),
        list(id = "tpl-acnur-4", tipo = "p_slide_1_grafico_narrativo",
             payload = list(titulo = "Cobertura territorial KOICA", texto = "", grafico = NULL, base = "", pie = "", etiqueta = "")),
        list(id = "tpl-acnur-5", tipo = "p_slide_indice", payload = list()),
        list(id = "tpl-acnur-6", tipo = "p_slide_seccion",
             payload = list(titulo = "Resultados", subtitulo = "", introduccion_word = ""))
      )
    )
  ),

  reporte_ejecutivo = list(
    titulo_humano = "Reporte ejecutivo (10 láminas)",
    descripcion   = "Portada, índice y dos bloques temáticos; cada bloque con separador, una lámina de texto, un gráfico y una comparación de dos gráficos. Para devolver hallazgos a quien encargó el estudio.",
    icono_ui      = "Layers",
    n_slides      = 10L,
    plan = list(
      slides = list(
        list(id = "tpl-1", tipo = "p_slide_portada",
             payload = list(titulo = "Reporte", subtitulo = "", fecha = "", subtexto = "")),
        list(id = "tpl-2", tipo = "p_slide_indice", payload = list()),
        # Bloque 1
        list(id = "tpl-3", tipo = "p_slide_seccion",
             payload = list(titulo = "Bloque 1", subtitulo = "", introduccion_word = "")),
        list(id = "tpl-4", tipo = "p_slide_1_grafico_narrativo",
             payload = list(titulo = "", grafico = NULL, texto = "", base = "", pie = "", etiqueta = "")),
        list(id = "tpl-5", tipo = "p_slide_2_graficos",
             payload = list(titulo = "", izquierda = NULL, derecha = NULL, base = "", pie = "", etiqueta = "")),
        # Bloque 2
        list(id = "tpl-6", tipo = "p_slide_seccion",
             payload = list(titulo = "Bloque 2", subtitulo = "", introduccion_word = "")),
        list(id = "tpl-7", tipo = "p_slide_grafico_texto_derecha",
             payload = list(titulo = "", grafico = NULL, texto = "", base = "", pie = "", etiqueta = "")),
        list(id = "tpl-8", tipo = "p_slide_2_graficos",
             payload = list(titulo = "", izquierda = NULL, derecha = NULL, base = "", pie = "", etiqueta = "")),
        # Conclusión
        list(id = "tpl-9", tipo = "p_slide_4_graficos",
             payload = list(titulo = "Hallazgos", base = "", pie = "", etiqueta = "",
                            superior_izquierda = NULL, superior_derecha = NULL,
                            inferior_izquierda = NULL, inferior_derecha = NULL)),
        list(id = "tpl-10", tipo = "p_slide_texto",
             payload = list(titulo = "Conclusiones", texto = "", bullets = "", base = ""))
      )
    )
  ),

  analisis_poblacional = list(
    titulo_humano = "Análisis poblacional",
    descripcion   = "Portada + bloques demográficos con íconos centrales. Ideal para caracterizar la muestra (género, edad, distrito, nivel educativo).",
    icono_ui      = "UsersRound",
    n_slides      = 5L,
    plan = list(
      slides = list(
        list(id = "tpl-1", tipo = "p_slide_portada",
             payload = list(titulo = "Perfil poblacional", subtitulo = "", fecha = "", subtexto = "")),
        list(id = "tpl-2", tipo = "p_slide_seccion",
             payload = list(titulo = "Quiénes respondieron", subtitulo = "", introduccion_word = "")),
        list(id = "tpl-3", tipo = "p_slide_2_graficos_poblacion",
             payload = list(titulo = "Género y edad", base = "", pie = "", etiqueta = "",
                            izquierda = NULL, derecha = NULL, icono = NULL)),
        list(id = "tpl-4", tipo = "p_slide_4_graficos_poblacion",
             payload = list(titulo = "Dimensiones demográficas", base = "", pie = "", etiqueta = "",
                            superior_izquierda = NULL, superior_derecha = NULL,
                            inferior_izquierda = NULL, inferior_derecha = NULL, icono = NULL)),
        list(id = "tpl-5", tipo = "p_slide_6_graficos_poblacion",
             payload = list(titulo = "Caracterización completa", base = "", pie = "", etiqueta = "",
                            grafico_superior_1 = NULL, grafico_superior_2 = NULL, grafico_superior_3 = NULL,
                            grafico_inferior_1 = NULL, grafico_inferior_2 = NULL, grafico_inferior_3 = NULL,
                            icono = NULL))
      )
    )
  ),

  acreditacion_multibase = list(
    titulo_humano = "Acreditación — Multi-base (3 roles)",
    descripcion   = "Para estudios de acreditación con tres bases paralelas (docentes, estudiantes y administrativos): portada, perfil por público y un bloque que compara a los tres públicos lado a lado, tema por tema.",
    icono_ui      = "GraduationCap",
    n_slides      = 7L,
    plan = list(
      slides = list(
        list(id = "tpl-1", tipo = "p_slide_portada",
             payload = list(
               titulo = "Estudio de opinión",
               subtitulo = "Acreditación de la carrera — 3 bases",
               fecha = "",
               subtexto = "Cada slide puede mezclar variables de las 3 fuentes con notación 'fuente$variable'."
             )),
        list(id = "tpl-2", tipo = "p_slide_seccion",
             payload = list(titulo = "Perfil del encuestado", subtitulo = "", introduccion_word = "")),
        # Perfil docentes (requiere 4 graficadores)
        list(id = "tpl-3", tipo = "p_slide_4_graficos_poblacion",
             payload = list(
               titulo = "Perfil del docente", base = "", pie = "", etiqueta = "",
               superior_izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "docentes$sexo", titulo = "Sexo")),
               superior_derecha   = list(graficador = "p_barras_agrupadas", args = list(var = "docentes$p3",   titulo = "Máximo grado")),
               inferior_izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "docentes$edadg", titulo = "Rango de edad")),
               inferior_derecha   = list(graficador = "p_barras_agrupadas", args = list(var = "docentes$anos_g", titulo = "Años de experiencia")),
               icono = NULL
             )),
        # Perfil estudiantes
        list(id = "tpl-4", tipo = "p_slide_4_graficos_poblacion",
             payload = list(
               titulo = "Perfil del estudiante", base = "", pie = "", etiqueta = "",
               superior_izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "estudiantes$sexo", titulo = "Sexo")),
               superior_derecha   = list(graficador = "p_barras_agrupadas", args = list(var = "estudiantes$ingreso_g", titulo = "Año de ingreso")),
               inferior_izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "estudiantes$edadg", titulo = "Rango de edad")),
               inferior_derecha   = list(graficador = "p_barras_agrupadas", args = list(var = "estudiantes$p5", titulo = "Ciclo de especialidad")),
               icono = NULL
             )),
        # Perfil administrativos
        list(id = "tpl-5", tipo = "p_slide_4_graficos_poblacion",
             payload = list(
               titulo = "Perfil del administrativo", base = "", pie = "", etiqueta = "",
               superior_izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "administrativos$sexo", titulo = "Sexo")),
               superior_derecha   = list(graficador = "p_barras_agrupadas", args = list(var = "administrativos$edadg", titulo = "Rango de edad")),
               inferior_izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "administrativos$anoingre_g", titulo = "Año de ingreso a la facultad")),
               inferior_derecha   = NULL,
               icono = NULL
             )),
        # Separador
        list(id = "tpl-6", tipo = "p_slide_seccion",
             payload = list(titulo = "Principales resultados", subtitulo = "", introduccion_word = "")),
        # Bloque comparativo con multi-apiladas var_cruce (patrón del QMD surveymonkey)
        list(id = "tpl-7", tipo = "p_slide_1_grafico",
             payload = list(
               titulo = "Misión y propósitos institucionales", base = "", pie = "", etiqueta = "",
               grafico = list(
                 graficador = "p_barras_multiapiladas",
                 args = list(
                   modo = "var_cruce",
                   vars = list(
                     mision     = c("docentes$p6_1", "estudiantes$p6_1", "administrativos$p4_1"),
                     consulta   = c("docentes$p6_2", "estudiantes$p6_2", "administrativos$p4_2"),
                     propositos = c("docentes$p6_3", "estudiantes$p6_3", "administrativos$p4_3")
                   ),
                   titulos_grupo = c(
                     mision     = "Conoce la misión y visión de la PUCP",
                     consulta   = "Sabe dónde consultarla",
                     propositos = "Conoce los propósitos de la Facultad"
                   )
                 )
               )
             ))
      )
    )
  )
)

# Serializa el catálogo de templates para /api/graficos/templates.
.templates_payload <- function() {
  templates <- lapply(names(.TEMPLATES_META), function(nm) {
    meta <- .TEMPLATES_META[[nm]]
    list(
      name          = nm,
      titulo_humano = as.character(meta$titulo_humano %||% nm),
      descripcion   = as.character(meta$descripcion %||% ""),
      icono_ui      = as.character(meta$icono_ui %||% "FileText"),
      n_slides      = as.integer(meta$n_slides %||% 0L),
      plan          = meta$plan
    )
  })
  list(templates = templates)
}

# Serializa estilos visuales de presentacion para la UI del Plan PPT.
.ppt_style_profiles_payload <- function() {
  # El perfil de acreditación se compone en tiempo de llamada y no en el
  # registro literal: sus valores viven en `graficos_preset_acreditacion.R`,
  # que R carga DESPUÉS de este archivo (orden alfabético), y así el perfil y
  # `presets_acreditacion()` no pueden derivar uno del otro.
  registro <- .PPT_STYLE_PROFILES
  registro$acreditacion_informe <- .ppt_style_profile_acreditacion()

  profiles <- lapply(names(registro), function(nm) {
    meta <- registro[[nm]]
    list(
      name = nm,
      titulo_humano = as.character(meta$titulo_humano %||% nm),
      descripcion = as.character(meta$descripcion %||% ""),
      icono_ui = as.character(meta$icono_ui %||% "Palette"),
      preview_colors = meta$preview_colors %||% character(0),
      presets = meta$presets %||% list(),
      paletas = meta$paletas %||% list(),
      overrides_reusables = meta$overrides_reusables %||% list(),
      scope_rules = meta$scope_rules %||% list(),
      template_id = as.character(meta$template_id %||% "generic_16_9"),
      auto_otros_slides = isTRUE(meta$auto_otros_slides %||% FALSE)
    )
  })
  list(style_profiles = profiles)
}

# ===========================================================================
# API helpers
# ===========================================================================

# Convierte la lista nombrada autoritativa a la forma de array que viaja por
# JSON. El nombre del slot proviene siempre de la key, nunca de una copia.
.slide_slot_specs_payload <- function(slot_specs) {
  if (length(slot_specs) == 0L) return(list())
  lapply(names(slot_specs), function(name) {
    spec <- slot_specs[[name]]
    list(
      name = as.character(name),
      role = as.character(spec$role),
      label = as.character(spec$label)
    )
  })
}

# Devuelve el metadata completo de un slide por nombre (o NULL si no existe).
.slide_meta <- function(name) .SLIDES_META[[name]]

# Devuelve el metadata completo de un graficador por nombre (o NULL).
.graf_meta <- function(name) .GRAFICADORES_META[[name]]

# Devuelve la lista canónica de nombres (para que router_graficos.R la use
# como fuente de verdad sin duplicar strings).
.slide_names <- function() names(.SLIDES_META)
.graf_names  <- function() names(.GRAFICADORES_META)

# Devuelve la lista de slots (nombres de argumentos que aceptan graficadores)
# para un tipo de slide. Usado por el validador y el builder en el worker.
.slide_slots <- function(name) {
  meta <- .SLIDES_META[[name]]
  if (is.null(meta)) return(character(0))
  as.character(meta$slots)
}

# Devuelve la categoría de un slide (para el agrupador del picker UI).
.slide_categoria <- function(name) {
  meta <- .SLIDES_META[[name]]
  if (is.null(meta)) return("otro")
  as.character(meta$categoria %||% "otro")
}

# Serializa el metadata completo a una lista lista para JSON (lo usa el
# endpoint /api/graficos/registry).
.graficos_registry_payload <- function(capabilities = list()) {
  coverage_caps <- capabilities$territorial_coverage %||% list()
  coverage_available <- isTRUE(coverage_caps$has_coverage_maps %||% coverage_caps$available)
  coverage_reason <- as.character(
    coverage_caps$disabled_reason %||%
      "Disponible cuando el proyecto tenga Hojas de Ruta y Monitoreo territorial."
  )
  slides <- lapply(names(.SLIDES_META), function(nm) {
    meta <- .SLIDES_META[[nm]]
    slot_specs <- .slide_slot_specs_payload(meta$slot_specs)
    # Recuperar formals reales de la función de prosecnur para documentar
    # args que no estén en la lista curada (todos los args técnicos viven
    # en `args_extra`).
    fn <- tryCatch(getExportedValue("prosecnurapp", nm), error = function(e) NULL)
    formals_names <- if (!is.null(fn)) names(formals(fn)) else character(0)
    curated_names <- vapply(meta$args, function(a) as.character(a$name), character(1))
    args_extra <- setdiff(formals_names, curated_names)
    list(
      name          = nm,
      titulo_humano = as.character(meta$titulo_humano %||% nm),
      descripcion   = as.character(meta$descripcion %||% ""),
      icono_ui      = as.character(meta$icono_ui %||% "FileText"),
      categoria     = as.character(meta$categoria %||% "otro"),
      render_key    = as.character(meta$render_key),
      blueprint     = list(
        kind = as.character(meta$blueprint$kind),
        ppt_layout = as.character(meta$blueprint$ppt_layout),
        structure_label = as.character(meta$blueprint$structure_label)
      ),
      slot_specs    = slot_specs,
      slots         = lapply(slot_specs, function(spec) spec$name),
      estandar      = .graficos_estandar_de_slide(nm),   # K1: tipo del recetario o NA (graficos_estandar_api.R)
      en_selector   = !identical(meta$en_selector, FALSE),  # FALSE: registrado y renderizable, fuera del selector
      guia          = .graficos_guia_uso(nm),   # qué responde, qué compara, con qué medida y cuándo no conviene
      args          = .normalize_args_for_ui(meta$args %||% list()),
      args_extra    = as.list(args_extra)
    )
  })
  graficadores <- lapply(names(.GRAFICADORES_META), function(nm) {
    meta <- .GRAFICADORES_META[[nm]]
    operational <- .graf_operational_contract(nm, meta)
    fn <- tryCatch(getExportedValue("prosecnurapp", nm), error = function(e) NULL)
    formals_names <- if (!is.null(fn)) names(formals(fn)) else character(0)
    curated_names <- vapply(meta$args, function(a) as.character(a$name), character(1))
    args_extra <- setdiff(formals_names, curated_names)
    requisito <- as.character(meta$requisito %||% "")
    feature_kind <- as.character(meta$feature_kind %||% requisito)
    available <- TRUE
    disabled_reason <- ""
    if (identical(requisito, "territorial_coverage") || identical(feature_kind, "territorial_coverage")) {
      available <- coverage_available
      disabled_reason <- if (available) "" else coverage_reason
    }
    list(
      name          = nm,
      titulo_humano = as.character(meta$titulo_humano %||% nm),
      descripcion   = as.character(meta$descripcion %||% ""),
      icono_ui      = as.character(meta$icono_ui %||% "BarChart"),
      categoria     = as.character(meta$categoria),
      blueprint     = as.character(meta$blueprint),
      requisito     = requisito,
      feature_kind  = feature_kind,
      capability_key = operational$capability_key,
      requirement_label = operational$requirement_label,
      authoring_mode = operational$authoring_mode,
      data_requirement = operational$data_requirement,
      preset_key = operational$preset_key,
      familia_editor = meta$familia_editor,       # K4: familia del selector y salida de la lámina (ver .GRAFICOS_SALIDA_EDITOR)
      salida = meta$salida,
      salida_nativa = meta$salida_nativa,
      salida_motivo = meta$salida_motivo,
      salida_condicion = meta$salida_condicion,
      en_selector = meta$en_selector,             # FALSE: registrado y renderizable, pero no se ofrece en el selector
      available     = available,
      disabled_reason = disabled_reason,
      guia          = .graficos_guia_uso(nm),   # qué responde, qué compara, con qué medida y cuándo no conviene
      args          = .normalize_args_for_ui(meta$args %||% list()),
      args_extra    = as.list(args_extra),
      # `filtros` no viaja en `args` (tiene su panel propio, "Filtrar respuestas"): sin esta marca el inspector no sabía
      # que el gráfico se puede filtrar y el botón no salía nunca (18-12).
      admite_filtros = !isTRUE(meta$sin_filtros) && "filtros" %in% c(curated_names, formals_names)
    )
  })
  familias_editor <- lapply(names(.GRAFICOS_FAMILIAS_EDITOR), function(id) list(id = id, label = .GRAFICOS_FAMILIAS_EDITOR[[id]]))
  # `retirados` (ADR 0137, aditivo): los tipos retirados con su nombre y su reemplazo (graficos_retirados.R).
  # `variantes` (ADR 0139, aditivo): entradas del catálogo con args fijos sobre un graficador (graficos_variantes.R).
  list(slides = slides, graficadores = graficadores, familias_editor = familias_editor,
       retirados = .graficos_retirados_payload(), variantes = .graficos_variantes())
}
