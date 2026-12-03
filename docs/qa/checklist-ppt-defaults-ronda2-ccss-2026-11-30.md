# Checklist: valores por defecto del PPT a partir de la ronda 2 de CCSS 2026

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-30
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 1, 30 de noviembre de 2026.

Origen: ajustes que una revisora hizo a mano sobre la presentación de CCSS Perfil 2026 (ronda 2), medidos forma a forma contra la versión que recibió. Cambios nuestros posteriores ("CPRIAS", "padre, madre o tutor(a)", "del sexto al noveno") no son de la revisora y no entran aquí.

| # | Ajuste de la revisora | Decisión | Dónde vive | Estado |
|---|---|---|---|---|
| 1 | Portada: tipo de entregable a 20 pt (antes 16) | Default | `estandar_pulso.json` (`portada_encargo` y `portada_encargo_izquierda` a 20) | Hecho |
| 2 | Portada: línea "Por encargo de <cliente>" bajo el tipo de entregable | Opción: una línea por salto en "Texto descriptivo" | `lamina_portada_pie.R` | Hecho |
| 3 | Portada: fecha aparte, en el marcador de fecha del layout, como "Noviembre, 2026" | Default (centrada e izquierda; la banda conserva la suya) | `lamina_portada_pie.R`, token `portada_fecha_pie` (16 pt) | Hecho |
| 4 | Portada: bloque más ancho y más alto (691x185 a 800x209 pt) | Descartado: es el efecto de estirar el grupo en PowerPoint. La variante centrada ya ocupa ese ancho | Plan del proyecto (`variante = centrada`) | Hecho en el proyecto |
| 5 | Objetivo general: recuadro más ancho y texto a 24 pt | Fuera del motor: esa lámina la arma un script del estudio sobre el layout "Objetivos_Secciones", no el motor | Script del estudio | Hecho en el script de la regeneración |
| 6 | Ficha técnica: título en mayúsculas | Contenido: el título lo escribe el analista; el resto de títulos va en oración | Plan del proyecto | Hecho en el proyecto |
| 7 | Láminas de lectura a 18 pt (antes 14 a 17) | Default, token `lectura` | `lamina_identidad.R`, `graficos_tarjetas_lectura.R` | Hecho |
| 8 | Láminas de lectura: recuadros más altos | Parcial: la definición de diferencias gana alto (0.7 in) y la figura baja; el Top Two Box y el redondeo conservan su figura | Mismos archivos | Hecho |
| 9 | Títulos: nombre corto cuando la pregunta es obvia ("Edad") | Contenido: el motor no puede saber cuándo una pregunta es obvia | Plan del proyecto | Hecho en el proyecto |
| 10 | Títulos: mayúscula inicial dentro del paréntesis | Contenido: el paréntesis lo escribió el analista en el título | Plan del proyecto | Hecho en el proyecto |
| 11 | Rótulos de categorías a 14 pt | Default, token `rotulo_barra`; la lámina lo baja si no cabe | `lamina_categorica.R` | Hecho |
| 12 | Rótulos de tema: 8.5 a 10 pt (resumen de diferencias) y 9 a 11 pt (resumen ejecutivo) | Default, tokens `resumen_capitulo` y `resumen_ejecutivo_capitulo`; en la columna angosta de titulares baja hasta 9 pt si no cabe en dos líneas | `lamina_resumen_diferencias.R`, `lamina_hallazgos_resumen.R` | Hecho |
| 13 | Gráficos más altos en láminas de barras con pocas categorías | Default: tope de la fila de 0.88 a 1.0 in y de la barra de 0.55 a 0.62 in | `lamina_uso_area.R` | Hecho |
| 14 | Gráficos de escala (Likert) más altos y subidos hacia el título | Bloqueado: choca con dos decisiones vigentes, el grosor común de las láminas gemelas de una misma batería y el centrado vertical del bloque | `lamina_escala_llenar.R` | Bloqueado |
| 15 | Gráficos ensanchados hasta el borde derecho | Default (Gonzalo, 2026-12-03). Falta fijar la regla del motor: medido forma a forma entre la v7.41 y la revisada (`[Repaired]_REV`), la revisora estiró el grupo entero (barras, rótulos y cifras) entre 0.3 y 0.93 in; el borde derecho de las categóricas pasó de 12.34 a 12.66–12.74 in (escala: de 9.42 a 10.18 in, antes de la columna Top Two Box). El motor ya usa el ancho útil hasta 0.315 in del borde: lo que queda libre a la derecha es lo que no llega la barra mayor con el eje de 0 a 100 %. Opciones: (a) eje de 0 al máximo con aire en todas las categóricas (cambia el defecto del recetario p74), (b) el bloque de tres categorías o menos a lo ancho en vez del 75 % centrado, (c) la escala sin la reserva de la columna de cifras | `lamina_barras_ancho.R` | Bloqueado: decide qué regla |
| 16 | Títulos de dos líneas subidos unos 10 pt | Default (Gonzalo, 2026-12-03): un título de dos líneas sube `titulo_sube_dos_lineas` (0.139 in); con antetítulo no sube, porque lo pisaría. Medido: la revisora los subió entre 0.04 y 0.19 in (media 0.12) | `lamina_compositor.R` (`.lam_titulo`), token en `estandar_pulso.json` y su exportador | Hecho: test visto en rojo con el token en 0; render real de una lámina Pulso (dentro de su barra, sin tocar el logo) y una ACNUR (ruta de plantilla, sin cambio) |

Cómo se comprobó:

- Medición: comparación forma a forma (posición, tamaño y cuerpo de letra) de la versión recibida contra la revisada, y render de las dos.
- Otros estudios: el mazo de referencia de Contabilidad (`acrconta_mazo`, 86 láminas) generado con el motor anterior y con el nuevo cambia solo en la lámina del Top Two Box (texto a 18 pt). Su portada va por la ruta de plantilla y no cambia. Los demás proyectos de referencia no tienen plan de láminas.
- CCSS: regenerado desde el proyecto, sin los `size_ejes = 14` que tenía cada gráfico (33), y revisado en render de LibreOffice lámina por lámina contra la versión entregada con los ajustes a mano.
