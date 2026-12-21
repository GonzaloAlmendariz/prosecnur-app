# Checklist: maquetas y vista previa en Láminas (2026-12-21)

Tipo: Checklist vivo
Estado: En revisión
Fecha: 2026-12-21
Autoridad: pedido de Gonzalo del 2026-12-21 en el hilo de Láminas.

Pedido de Gonzalo en el hilo de Láminas, con una captura de la lámina 37 (texto narrativo sobre un gráfico de barras).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | El visor de la lámina debe abrir en la maqueta, no en la lámina ya dibujada | `laminas/VisorLamina.tsx` (la hoja usa solo `presentacionPreview`), `miniaturas/imagenCacheada.ts` (sale la imagen del lote como respaldo) | Hecho |
| 2 | "Previsualizar" se activa solo para la lámina abierta y se apaga al pasar a otra; al volver sigue apagado | `laminas/previaLaminas.ts` (`previaAlCambiarDeLamina`), `laminasStore.ts`, `usePreviaLaminas.ts` | Hecho |
| 3 | Un botón para previsualizar todo de una, con cuidado | Botón "Todas" en la barra del visor. El dibujo en segundo plano (`useDibujoDeFondo`) solo corre con "Todas"; al apagarlo se cancelan los lotes pendientes (`useMiniaturasLote`) | Hecho |
| 4 | Las maquetas con texto sugieren previsualizar el gráfico para redactar | `maqueta/AvisoMaqueta.tsx` (`parrafo`), láminas con el argumento `texto` | Hecho |
| 5 | Con la vista previa encendida, escribir o borrar texto no redibuja a cada rato; un botón confirma los cambios | `previaLaminas.ts` (textos congelados), aviso "Actualizar texto" en `VisorLamina.tsx`; el motor y el lote reciben la lámina con los textos de antes (`usePreviewLamina.ts`, `useMiniaturasLote.ts`) | Hecho |

Decisiones tomadas sin consultar:

- "Todas" se apaga con el mismo botón o con "Previsualizar"; las dos cosas vuelven a las maquetas en todo el informe.
- Los textos que esperan confirmación son título, subtítulo, texto, fecha, subtexto, base, nota, pie, rótulo del bloque y antetítulo. Un cambio de gráfico con texto pendiente se dibuja con el texto anterior; el aviso sigue a la vista.
- Al cambiar de lámina se sueltan los textos sin confirmar: la anterior ya no se mira, y si "Todas" está encendido se redibuja con el texto nuevo.
- Con "Todas" en la barra, a 1024 con la Estructura abierta faltaban 51 px y "Ajustes" quedaba cortado. La barra suma un cuarto nivel de compactación que deja "+ Lámina" solo con su ícono y oculta el chip de estado (`barraCompacta.ts`).

Verificación: typecheck, `make gate-front AREA=graficos/laminas` (312 archivos, 3304 tests) y recorrido en la app con el proyecto de prueba multiactor: maqueta de fábrica, previsualizar la lámina 10, escribir en "Texto" sin redibujar, "Actualizar texto", pasar a la 11 y volver (maqueta), "Todas" en la 13; barra medida sin desborde a 1440, 1280 y 1024.
