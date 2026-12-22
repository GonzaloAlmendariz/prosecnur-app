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
| 8 | Visto bueno en la app | Usuario | Pendiente |

Medición con el catálogo sintético de 139 láminas: sin letras encimadas ni fuera de su zona en 1728x1000, 1440x790,
1366x768, 1280x720 y 1024x600. A 1024x600 la hoja mide 464 px: los rótulos van en un renglón y se dibujan menos filas.
