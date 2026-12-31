# Catálogo de desbordes de las láminas de Gráficos (2026-12-19)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-19
Autoridad: pedido de Gonzalo del 2026-12-19 (revisión profunda de Gráficos por desbordes), frente 1 del revamp de Gráficos.

Método: el catálogo del recetario (`.catalogo_recetario_sesion`, 142 láminas con todos los tipos de lámina y de gráfico)
se renderizó a PPT con el motor y a imagen con LibreOffice, una vez con sus datos y otra con datos llevados al extremo:
rótulos de opciones y de escalas de 40 a 60 caracteres, títulos de tres líneas, seis públicos (tres nuevos de 6, 23 y
41 casos), 16 opciones en una pregunta de varias respuestas y cifras chicas. Cada lámina se leyó en imagen. Todo es
sintético: ningún dato de cliente. El antes y el después de cada arreglo se comparan en el mismo mazo extremo, y el
catálogo normal se vuelve a renderizar para confirmar que no cambia donde no debe.

## Defectos por tipo

| # | Defecto | Láminas donde se vio | Dónde vive | Estado |
|---|---|---|---|---|
| A | Con un título de tres líneas, el subtítulo baja hasta la zona de datos y se monta sobre la primera fila y sus cifras chicas (escalas, multiapiladas, multilista) | escalas y multilistas con título largo | `lamina_titulo_alto.R` (`.lam_subtitulo_desplazo`) | Hecho: la zona de datos baja lo que invade el subtítulo |
| A2 | La lámina se recompone al cierre del mazo (grosor común de la familia) sin la zona bajada: el bloque de la multilista volvía a subir sobre el subtítulo | multilista con título de tres líneas | `lamina_grosor_familias.R` (`.lam_gf_con_contexto`) | Hecho: la recomposición usa las opciones con que se compuso |
| A3 | El tema de una escala con un solo tema y varios públicos ("Servicios de tutoría") se escribe sobre el subtítulo o sobre la tercera línea del título | multiapiladas por público | `lamina_escala_tope.R` (`.lam_escala_y_bajo_titulo`) | Hecho |
| B | Con seis públicos bajo una sola afirmación, la leyenda de dos filas tapa la última barra ("Empleadores") | multiapiladas por público, 6 públicos | `lamina_escala_tope.R` (`.lam_escala_apretar_al_tope`) | Hecho: la barra adelgaza hasta el piso y luego cede el aire |
| C | Afirmaciones de cuatro líneas en la divergente se montan sobre la siguiente | divergentes | `lamina_divergentes_area.R` | Hecho: la columna se ensancha y, si no basta, el cuerpo baja hasta 9.5 pt |
| C2 | En el resumen divergente, la leyenda de rótulos largos pisa la de "Sin información" | divergente estilo resumen | `lamina_divergentes_resumen_filas.R` | Hecho: el cuerpo de la leyenda baja hasta 9 pt |
| D | Boxplot y media con rango caen al gráfico de imagen con rótulos largos; ahí los rótulos del eje se pisan y salen por el borde izquierdo | boxplot, media y rango | `lamina_rotulos_numericos.R`, `graficador_rotulos_eje_cat.R` | Hecho: la columna nativa se ensancha hasta 3.4 in y el respaldo parte los rótulos |
| B2 | Con seis públicos y la barra apretada al tope, la cifra chica que va fuera de su segmento ("5 %") roza la barra de arriba | multiapiladas por público, 6 públicos | `lamina_escala_reparto.R` | Hecho (2026-12-22): el aire de la cifra chica es parte del reparto de la lámina (ADR 0164); la barra se asienta en su grosor y la fila con cifra afuera recibe el aire que necesita |
| E | Serie temporal: la leyenda de nombres largos sale por los dos bordes de la lámina | serie del recetario | `graficador_serie_leyenda.R` | Hecho: la leyenda se reparte en filas |
| E2 | Serie temporal: las cifras de series que empiezan o terminan cerca se enciman ("79 %" sobre "72 %"); con la leyenda en dos filas el gráfico es más bajo y se nota más | serie del recetario | `lamina_serie_lineas.R` (`.lam_serie_lineas_cifras`) | Hecho (2026-12-20): la serie de varias mediciones es nativa y cada cifra va en el primer lugar libre, sin pisar líneas, puntos ni otra cifra |
| I0 | Título de tres líneas sin subtítulo: el título del eje del boxplot, de la media con rango y de los cuadrantes, y la pregunta del filtro por subpregunta, se montan sobre la tercera línea | boxplot, media, cuadrantes, filtro por subpregunta | `lamina_titulo_alto.R` (`.lam_cabecera_desplazo`) | Hecho |
| J | "Los colores de la lámina" sigue bajo el pie y fuera de la lámina: la paleta tiene 56 colores y la grilla de cuatro columnas cabía 32 | reglas de la identidad | `lamina_estandar.R` | Hecho: se reparte en láminas con "(cont.)" |
| F1 | Radar con tabla y seis públicos: la tabla no cabe al lado del radar y en el respaldo queda cortada en el borde derecho (faltan dos columnas) | radar con tabla | `lamina_radar.R`, `graficador_radar.R` | Hecho: con más de cuatro públicos la tabla va en la lámina siguiente (decisión G11, `lamina_radar_tabla_aparte.R`) |
| F2 | Radar de seis públicos sin tabla: la leyenda de públicos se escribe arriba de la lámina, por encima del título | radar | `lamina_radar.R` | Pendiente |
| F3 | Radar con 16 ejes: rótulos encimados y polígono diminuto | radar | `lamina_radar_nativo.R` | Hecho (2026-12-20): el radar es nativo; los rótulos van enteros, se parten y bajan de letra (piso de 9 pt) hasta que ninguno pisa a otro. El polígono sigue chico porque la escala del radar de opción múltiple va de 0 a 100 % |
| G | Diseños antiguos (gráfico con texto a un lado, dos gráficos asimétricos, tres en fila, dos en vertical): sin filete del título, sin folio, "Base" flotando dentro de cada panel, leyenda de la torta fuera de la lámina | 5 tipos de lámina | `lamina_mixtas_ranuras.R`, `lamina_mixtas.R` | Hecho (2026-12-20): los cinco tipos pasan por la composición nativa de paneles, con filete, folio, una base al pie y la leyenda de la torta junto a ella |
| H | Panel de cuatro gráficos: rótulos de filas partidos que se pisan; seis gráficos de población: letra ilegible | paneles de 4 y 6 | `lamina_panel_ajustado.R` | Hecho (2026-12-20): la categórica que no cabe en su celda va en barras ajustadas a la celda (rótulos partidos, letra de 11 a 7.5 pt) en vez de su gráfico de respaldo; en la grilla de seis la letra sigue chica porque la celda lo es |
| I | Título de tres líneas sobre el distintivo "Citas sin aprobar" | citas | `lamina_citas.R` | Pendiente: el distintivo va fuera de la zona de datos y no lo baja el arreglo I0 |
| K | Nube de palabras: palabras encimadas, también con los datos normales | nube | `lamina_nube.R` (`.lam_nube_acomodar`) | Hecho (2026-12-20): la nube es nativa, cada palabra es un cuadro de una línea ubicado donde su tinta no toca a otra |
| L1 | Línea por nivel: rótulos del eje x encimados y texto duplicado | líneas por nivel | `lamina_lineas_nivel.R` | Pendiente |
| L2 | Partición de una escala en "(cont.)": cada parte reparte tres barras en toda la altura y queda con mucho aire | escalas partidas | `lamina_escala.R` (estirar hasta el doble) | Pendiente |

## Gate permanente

`api/tests/testthat/test-graficos-geometria-extrema.R` renderiza este mismo catálogo con datos al extremo
(`helper-catalogo-extremo.R`) en cada corrida del CI y lee cada lámina del .pptx con `.lam_verificar_geometria()`
(`api/R/lamina_geometria_verificar.R`). El verificador mide la tinta de cada texto (las líneas que de verdad compone,
no el cuadro) y marca cuatro reglas: `fuera` (forma o texto fuera de la lámina), `texto_sobre_texto`,
`texto_sobre_forma` (un texto a medias sobre una barra o un filete) y `texto_duplicado`. Los pendientes de esta tabla
que el verificador detecta están declarados en el test con su código (I, L1). Un choque
nuevo pone el test en rojo, y un pendiente que deja de chocar también, para que se quite de la lista y se marque hecho
aquí. Lo que pasa dentro de una imagen (gráficos de respaldo sin rvg) no se ve en el XML: F2, L2, P1 a P10 y parte de G
siguen requiriendo mirar el render.

## Lecciones

Los defectos de esta auditoría tienen cinco causas comunes. Cada una quedó como regla del motor (también en la skill
`entregables-oficina`) y el gate de arriba es el que la hace cumplir.

1. **Posiciones fijas en lugar de medidas.** Las piezas se ubicaban desde constantes de la plantilla (inicio de la
   zona de datos, ancho fijo de la columna de rótulos, una fila de leyenda, grilla de cuatro por ocho) que suponen que
   el título, la leyenda o la paleta miden lo de siempre (A, A3, I0, I, D, E, J). Regla: cada pieza se ubica desde el
   borde medido de su vecina (`prosecnur.lam_titulo_fondo`, tope de la leyenda), nunca desde una constante.
2. **Cuenta gruesa de líneas.** Dividir el ancho total del texto por el ancho útil da una línea menos que el corte por
   palabras (rótulos de la media con rango en tres líneas). Regla: se cuenta con `.lam_lineas_tinta` y
   `.lam_partir_tinta`, la misma cuenta que usa el verificador.
3. **Sin escalera cuando no cabe.** Cuerpos y anchos fijos hacían que un texto largo se montara sobre el siguiente (C,
   C2, D). Regla: cada texto declara su escalera (ancho, cuerpo hasta su piso, partir la lámina) y avisa al tocar el piso.
4. **Ajustes que se pisan entre sí.** La recomposición por familia de grosor corría sin las opciones de su lámina (A2) y
   repetía el dibujo de la última parte; el grosor se anotaba antes de apretar el bloque (revisión del PR); conservar el
   aire de la cifra chica devolvía la barra bajo la leyenda (B2). Regla: lo que se anota o se recompone al cierre del
   mazo usa los valores finales y captura su contexto (`.lam_gf_con_contexto`), y un ajuste nuevo se prueba contra los
   mínimos de los anteriores en el mismo mazo extremo.
5. **Verificación con datos amables.** El catálogo tiene rótulos cortos y tres públicos, y las pruebas miraban la
   estructura del PPT: todo salía en verde. Regla: gate de geometría sobre el PPT escrito con datos al extremo en el CI,
   y todo tipo de lámina nuevo entra al catálogo del recetario para quedar bajo ese gate.

## Hallazgos de concepto (para la propuesta de revamp)

Estos no son desbordes: son láminas que salen bien armadas pero que no aportan, o estructuras que el plan impone.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| P1 | "Principales hallazgos" elige un solo hallazgo trivial del perfil ("20 % respondió Octavo ciclo") y deja la lámina casi vacía | `lamina_hallazgos.R`, selección de hallazgos | Para el revamp |
| P2 | "¿En qué se diferencian los grupos?" sale como una tabla vacía cuando no hay diferencias significativas | `lamina_resumen_diferencias.R` | Para el revamp |
| P3 | Conclusiones: lámina de viñetas chicas sin filete ni estructura | `p_slide_texto` | Para el revamp |
| P4 | Cobertura lista filas vacías para públicos sin universo | `lamina_cobertura.R` | Para el revamp |
| P5 | Base chica: el pie dice una sola base cuando los paneles tienen 3 y 7 casos | `lamina_pie_*.R` | Para el revamp |
| P6 | "Sin datos" no dice por qué no hay datos | compositor | Para el revamp |
| P7 | El histograma por grupo rotula los grupos con iniciales ("H", "M", "P") | `graficador_histograma_*.R` | Para el revamp |
| P8 | La leyenda del dumbbell escribe los públicos en minúscula ("docentes (52)") | `graficador_dumbbell.R` | Para el revamp |
| P9 | Lollipop con letra chica y media lámina vacía | `lamina_lollipop.R` | Para el revamp |
| P10 | Gráfico con texto al costado: gráfico chico, hueco grande y texto justificado | ruta ggplot | Para el revamp |
