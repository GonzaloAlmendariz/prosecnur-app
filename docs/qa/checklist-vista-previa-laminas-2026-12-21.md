# Checklist: maquetas y vista previa en Láminas (2026-12-21)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-21
Autoridad: pedido de Gonzalo del 2026-12-21 en el hilo de Láminas.

Pedido de Gonzalo en el hilo de Láminas, con una captura de la lámina 37 (texto narrativo sobre un gráfico de barras).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | El visor de la lámina debe abrir en la maqueta, no en la lámina ya dibujada | `laminas/VisorLamina.tsx` (la hoja usa solo `presentacionPreview`), `miniaturas/imagenCacheada.ts` (sale la imagen del lote como respaldo) | Hecho |
| 2 | "Previsualizar" se activa solo para la lámina abierta y se apaga al pasar a otra; al volver sigue apagado | `laminas/previaLaminas.ts` (`previaAlCambiarDeLamina`), `laminasStore.ts`, `usePreviaLaminas.ts` | Hecho |
| 3 | Un botón para previsualizar todo de una, con cuidado | Botón "Todas" en la barra del visor. El dibujo en segundo plano (`useDibujoDeFondo`) solo corre con "Todas"; al apagarlo se cancelan los lotes pendientes (`useMiniaturasLote`) | Hecho |
| 4 | Las maquetas con texto ayudan a redactar | Revisión de Gonzalo: el aviso en la maqueta sobraba. La maqueta muestra el texto mientras se escribe (`maqueta/ParrafoMaqueta.tsx`, `MaquetaLamina.tsx`), y "Previsualizar" queda en la barra para ver el gráfico | Hecho |
| 5 | Escribir o borrar texto no redibuja a cada rato; un solo botón confirma todos los textos (antetítulo, título, subtítulo, texto, nota al pie, rótulo del bloque, base) | `previaLaminas.ts` (textos congelados, `camposSinConfirmar`), barra "Confirmar textos" al pie del panel (`tarjetaLamina/ConfirmarTextos.tsx`); el motor y el lote reciben la lámina con los textos de antes (`usePreviewLamina.ts`, `useMiniaturasLote.ts`) | Hecho |
| 6 | Al confirmar, el borde de cada campo confirmado hace una animación de luz que se ajusta | `laminasStore.ts` (`confirmados`), `tarjetaLamina/TextosLamina.tsx` (`pulso-f6-input-marco`), `inspectorLamina.css` (`pulso-f6-luz-borde`, `pulso-f6-encaje`; sin movimiento con `prefers-reduced-motion`) | Hecho |

Decisiones tomadas sin consultar:

- "Todas" se apaga con el mismo botón o con "Previsualizar"; las dos cosas vuelven a las maquetas en todo el informe.
- Los textos que esperan confirmación son título, subtítulo, texto, fecha, subtexto, base, nota, pie, rótulo del bloque y antetítulo. Un cambio de gráfico con texto pendiente se dibuja con el texto anterior; el aviso sigue a la vista.
- Los textos sin confirmar se conservan al cambiar de lámina o apagar la vista previa: solo "Confirmar textos" los pasa al dibujo. Si el texto vuelve a ser el del dibujo, deja de figurar como pendiente.
- Con "Todas" en la barra, a 1024 con la Estructura abierta faltaban 51 px y "Ajustes" quedaba cortado. La barra suma un cuarto nivel de compactación que deja "+ Lámina" solo con su ícono y oculta el chip de estado (`barraCompacta.ts`).

Verificación: typecheck, `make gate-front AREA=graficos/laminas` (312 archivos, 3304 tests) y recorrido en la app con el proyecto de prueba multiactor: maqueta de fábrica, previsualizar la lámina 10, escribir en "Texto" sin redibujar con la maqueta al día, "Confirmar textos" con la animación de los bordes, pasar a la 11 y volver (maqueta), "Todas" en la 13; barra medida sin desborde a 1440, 1280 y 1024.
