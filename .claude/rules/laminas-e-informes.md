---
paths:
  - "api/R/{lamina_,graficador_,graficos_,reporte_,ppt_,estandar_,pulso_pdf,xlsx_,interactivo_,entregables_}*.R"
  - "api/R/construir_plantilla_ppt.R"
  - "frontend/src/features/{graficos,dashboard}/**"
---

# Láminas, gráficos e informes

**Cierre.** El PPT, el Word o el PDF se convierte a imagen y se lee página por página: cortes, textos montados, aire vacío, leyenda, orden y cifras contra su tabla. Se dice qué páginas se vieron. LibreOffice dibuja igual `vert` y `vert270`, pone en horizontal un marcador vacío y no ajusta el texto a su caja como PowerPoint: lo que dependa de eso se declara sin comprobar. Cada conversión lleva su perfil (`-env:UserInstallation=file://<carpeta temporal>`), porque dos sesiones con el mismo se bloquean. En PPT pasa además `test-graficos-geometria-extrema.R`, y un tipo de lámina nuevo entra a ese catálogo.

**Estudios reales.** Se trabajan dentro de la app: lo que un informe necesita queda en su `.pulso`, no en un script aparte.

**Un gráfico, tres salidas.** El PPT, el Dashboard y Recorridos muestran lo mismo: color, orden, redondeo y base. Un cambio de estilo se comprueba en las tres. Todo gráfico sale con formas nativas y editables de PowerPoint, nunca como imagen (ADR 0093). El Dashboard y Recorridos son dos entregables distintos y ninguno lleva al otro.

**Composición.** Cada pieza se ubica desde el borde medido de su vecina, no desde una constante. El texto se mide con `.lam_lineas_tinta()`. Ninguna cifra ni categoría se pierde. En una lámina de escala, cuando algo no cabe cede el aire y después se parte la lámina: la letra no baja y el grosor lo fija el número de barras (ADR 0164). En las demás, primero más ancho, luego la letra hasta su mínimo, después otra forma con los mismos datos y al final otra lámina con el mismo eje; un tope de cantidad no la manda al gráfico de respaldo (ADR 0165).

**Pregunta partida en láminas.** Cada lámina "k de N" divide entre el total de la pregunta. `excluir_opciones` saca una respuesta también del total. Las que van en otra lámina se declaran en `opciones_otra_lamina`.

**Varios públicos y varias bases.** El color de un público es el mismo en todo el informe. En el radar, si dos se parecen, el segundo va con línea discontinua. El pie dice la base mayor, y la fila que contestó bastante menos gente que las demás de su público lleva su "N = ". La pregunta que comparten dos gráficos de una lámina se escribe una vez. Un público se nombra como en el estudio, nunca con el título del cuestionario ni con el nombre interno de su base. Dentro de una frase va en minúscula, salvo una sigla: "24 docentes y 91 estudiantes de pregrado". "Top Two Box" nombra solo a las dos respuestas del extremo favorable de una escala. Otro corte se llama por sus respuestas.

**Cambio en el motor.** Antes de proponerlo, `Rscript api/scripts/comparar_informes_ppt.R` genera los informes con las dos versiones y termina con código 1 si se pierde una cifra o un texto.

**Estilo aprobado por Gonzalo:**

- Las escalas Likert usan la rampa `likert` del estándar (`.graficos_paleta_likert()`).
- Top Two Box mide lo mismo que las demás cifras y su color se puede editar. Es la suma de las cifras rotuladas, también al comparar públicos (ADR 0093).
- En tortas y donas el porcentaje va grande sobre la figura y la leyenda lleva solo la categoría. Los casos bajo cada una ("150 de 178 egresados") van apagados de fábrica y se encienden en el panel del gráfico. Una categoría en 0 % conserva su cifra.
- En líneas por nivel, la leyenda va abajo y el gráfico usa todo el ancho.
- El gráfico empieza en el margen de la lámina, también si lleva una tabla debajo: la tabla se acomoda al gráfico. En una línea, la primera y la última medición van cerca de los bordes.
- Todos los gráficos empiezan en el mismo lugar de una lámina a otra y ocupan todo el ancho a su derecha. Hay dos inicios: el corto, si todos los rótulos entran en una línea ("Agua", "Grupos de mensajería"), y el común. Solo un rótulo que no entra corre el común, a un escalón fijo. La columna sale de `.lam_inicio_columna()` o `.lam_inicio_pasos()`, con los rótulos del gráfico entero (ADR 0172).
- El porcentaje de una barra va dentro de ella y sale solo si no entra. Las barras agrupadas no llevan tabla de fábrica.
- Dos públicos de la misma pregunta van en una sola lista aunque su formulario difiera en alguna opción. La celda dice "Opción no incluida", nunca 0 %. Si cada gráfico tiene un máximo de respuestas, la lista lleva la unión con sus valores. La base y la "N" de cada columna son los casos de sus porcentajes.
- Una lista ordenada va en barras. Las líneas y círculos son para mostrar diferencias entre grupos.
- Marcar diferencias, resaltar un público y atenuar grupos con pocos casos son opciones apagadas de fábrica. Lo que el motor rotula es neutro y se edita o se quita desde el panel.
- Los comparativos entre públicos en líneas, puntos o radar llevan tabla con una franja de color por público y la leyenda debajo. Cobertura y participación, una fila por público con barra, tasa, casos y meta.
- En una barra apilada, el "N = x" va siempre sobre su extremo derecho y no se mueve. Si choca con un porcentaje de afuera, el porcentaje se corre a la izquierda con su guía.
- Los casos de un público van bajo su nombre como "N = 627", más chicos, en cursiva y en gris. Si la fila es baja, van al lado.
- La llave de una pregunta filtro sale de la barra de la respuesta que abre la subpregunta. Si no se sabe a qué altura está, no se dibuja.
- Una escala y un Sí/No van en la misma lámina si caben, cada uno con su leyenda.
- En una pregunta de varias respuestas, juntar opciones ("Otros") cuenta a las personas que marcaron al menos una. No se suman sus porcentajes (`graficos_otros_multiple.R`).
- Las barras muestran todas las opciones de la pregunta. "Otros" junta el resto solo desde la 21, porque 20 es lo que cabe legible en una lámina, o si el analista baja el máximo (Gonzalo, 2026-12-30).
- Un informe con varios públicos va por pregunta, comparándolos, y no con un capítulo por público. Las barras agrupadas de nueve o más opciones quedan en una sola lámina, con la barra más delgada.
- Lo que ya dice el título no se repite junto al gráfico. Se prueban los dos usos: pregunta como título y hallazgo en el texto, y hallazgo como título con la pregunta de subtítulo.

**Motores.** El plan se arma con `p_plan()` y `p_slide_*()` (`reporte_plan_slides.R`). El PDF comparte `pulso_pdf_theme.R` y el Excel `xlsx_theme.R`: no se abre otra paleta ni otro estilo local. Un cambio en un preset se revisa en PPT y en Word.

**Archivo entregado.** Se registra con `.register_output_file()` y tiene su entrada en `entregables_catalogo.R` (ADR 0133). Una entrega de varios archivos lleva un solo `manifest`. El texto de cliente no lleva detalle interno, rondas de revisión ni nombres de columna.
