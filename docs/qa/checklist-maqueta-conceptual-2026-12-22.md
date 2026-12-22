# Checklist: maqueta conceptual de Láminas

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-22
Autoridad: maqueta conceptual aprobada por Gonzalo el 2026-12-22

Pedido: una maqueta más elaborada, fiel a la información y animada, que se lea en un MacBook y consuma pocos recursos.
Contrato: `contrato-maqueta-lamina-2026-10-13.md`, cláusulas M1, M7 y M8.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Cifras y proporciones reales de la lámina | Motor: `graficos_maqueta_cifras.R` | Hecho. Comparadas con el PPT de la misma lámina en los 18 tipos |
| 2 | Legible en un MacBook | `laminas/maqueta/concepto/` | Hecho. Letra mínima medida: 13 px con la hoja a 780 px (12.9 px con la ventana a 1280x720) |
| 3 | Conceptual y fácil de entender | `laminas/maqueta/concepto/` | Hecho. Una cifra principal por fila, hasta seis filas |
| 4 | Un dibujo por tipo de gráfico | `dibujosBarras.ts`, `dibujosOtros.ts` | Hecho en los 18 tipos. Citas textuales y total con cruce por nivel conservan la ficha |
| 5 | Pocos recursos | Motor y `useCifrasMaqueta.ts` | Hecho. No se genera PPT ni imagen; las cifras ya pedidas se reutilizan |
| 6 | Animación | `conceptoRanura.css` | Hecho. Entrada una sola vez; sin movimiento con "reducir movimiento" |
| 7 | Estados sin cifras | `MaquetaLamina.tsx`, `textosMaqueta.ts` | Hecho: en espera, sin pregunta, sin respuestas, cálculo fallido, ranura vacía |
| 8 | Radar con su tabla | `dibujosOtros.ts`, `.mq_radar` | Hecho. Al costado, y sin ella cuando la lámina la apaga |
| 9 | Nube de palabras con mejor forma | `dibujosOtros.ts` | Hecho. Hasta 28 palabras en espiral, sin pisarse |
| 10 | Una sola leyenda si los bloques comparten escala | `escenaConcepto.ts` (`leyendasPorTramo`) | Hecho. Dos leyendas solo cuando un mismo color nombra respuestas distintas |
| 11 | Consumo medido | Motor: `prosecnur.solo_espec` | Hecho. El motor no dibuja lo que nadie verá: las cifras de las 139 láminas toman 66 s en vez de 134 s |
| 12 | Prueba con varias formas distintas | App, 41 escenarios | Hecho. Ver "Escenarios" |
| 13 | Conservar o no "Previsualizar" | Usuario | Bloqueado: decisión del usuario |
| 14 | Visto bueno en la app | Usuario | Pendiente |

Medición con el catálogo sintético de 139 láminas: sin letras encimadas ni fuera de su zona en 1728x1000, 1440x790,
1366x768, 1280x720 y 1024x600. A 1024x600 la hoja mide 464 px: los rótulos van en un renglón y se dibujan menos filas.

## Escenarios

Sobre el catálogo sintético, a 1440x790: barras apiladas de 1 a 12 filas; una o varias afirmaciones por dos a cinco
públicos; dos y tres bloques con la misma escala y con escalas distintas; con y sin Top Two Box; radar de dos y cinco
públicos; barras de 2 a 10 opciones; columnas; tortas y donas de 2 a 6 porciones; brecha; filtro con y sin casos; y
láminas de dos y cuatro gráficos. En todos: letra de 13 px o más, nada fuera de su zona y ningún rótulo encimado.

Corregido a partir de esa prueba: tortas de más de dos porciones sin color, cifra central de la dona, leyenda que faltaba
con tres bloques y dos escalas, rótulos que empiezan igual, mapa recortado y radar chico en láminas de cuatro gráficos,
y la llave de una dependencia, que ahora abraza las filas que habilitan. La vista previa también arma esa dependencia
como al exportar (`.mini_rebuild_slide`); antes mostraba los dos gráficos sueltos.

La maqueta no muestra: citas textuales, total con cruce por nivel, las filas después de la sexta, el reparto exacto de
una lámina que sale en varias, los porcentajes de cada respuesta cuando hay Top Two Box, ni la posición final de los textos.

| Lámina | Maqueta, procesador | Imagen, procesador | Maqueta, datos | Imagen, datos |
|---|---|---|---|---|
| Barras de una pregunta | 0.2 s | 1.7 s | 0.6 KB | 127 KB |
| Seis afirmaciones | 0.5 s | 2.9 s | 1.7 KB | no medido |
| Radar | 0.1 s | 3.7 s | 0.6 KB | no medido |
| Cuatro gráficos | 2.5 s | 16.6 s | 1.6 KB | no medido |

Imagen: armar el PPT de cada lámina más 1.2 s de conversión, medida en una de ellas. Volver a una lámina ya vista no pide
nada al motor.
