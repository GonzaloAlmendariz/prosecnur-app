# Checklist: panel del gráfico (2026-12-19)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-19
Autoridad: revamp de Gráficos aprobado por Gonzalo el 2026-12-19 (decisiones G5, GI4 y GI6) y su plan de aplicación, frente B.

Pedido: el panel de Láminas se abre según lo seleccionado (un gráfico o el fondo de la lámina) y el panel del gráfico
muestra grupos fijos (Datos, Forma, Detalle de la forma y Lo heredado), con los agregados dentro de Forma y los títulos y
textos libres. Se construye sobre el kit y la interfaz ya pulidos.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| B1 | Panel al seleccionar: un clic en un gráfico abre el panel del gráfico; un clic en el fondo de la hoja abre el de la lámina. Sale el selector Izquierda/Derecha y las pestañas del panel | `laminas/InspectorLamina.tsx`, `LaminasWorkbench.tsx` (`elegirFondo`), `VisorLamina.tsx` (`onFondo`) | Hecho |
| B2 | Grupos fijos en el gráfico: Datos, Forma, Detalle de la forma y Lo heredado, siempre en ese orden y sin pestañas | `laminas/DatosGrafico.tsx`, `gruposTarjeta.ts` | Hecho |
| B3 | Agregados dentro de Forma: columna de Top Two Box o de media, Top Two Box por cruce y marcas de diferencias | `DatosGrafico.tsx`, `panelGrafico.css` | Hecho. La medición anterior y la línea de referencia esperan la fase 1 |
| B4 | Lo heredado: rasgos del formato, redondeo y colores, con "Cambiar en Informe" y "Cambiar en Formato" | `DatosGrafico.tsx`, `InspectorLamina.tsx` | Hecho. Los botones abren las pestañas de hoy (Reglas e Identidad) hasta que cierre el frente C |
| B5 | Ajustes poco usados dentro de "Más ajustes" plegable, que recuerda si quedó abierto | `DatosGrafico.tsx`, `laminasStore.ts` | Hecho |
| B6 | Panel de la lámina: Reparto con la lista de gráficos (Ajustar o Elegir), Textos y Base | `tarjetaLamina/PestanaLamina.tsx`, `seccionesLamina.ts`, `TextosLamina.tsx` | Hecho |
| B7 | Vocabulario: "Dividir por" pasa a "Partir por una variable" ("Sin partir"); "Barra extra" pasa a "Columna de Top Two Box o de media"; "Marcas de diferencias" | `argsDatosGrafico.ts`, `BarraExtraControl.tsx`, `EnElWord.tsx`, `cruce/baseDelCruce.ts`, `reglaPreguntas/` | Hecho. Los rótulos del Word en `wordFijado.ts` quedan para el frente F |
| B8 | Sin botones que parecen enlaces en el panel: pasan a botones secundarios del kit, separados | `BarraExtraControl.tsx`, `TwoBoxGrafico.tsx`, `DiferenciasInspector.tsx`, `LadosEscala.tsx`, `PaletaDelGrafico.tsx` | Hecho |
| B9 | "Pregunta clave del estudio" | `DatosGrafico.tsx`, `propuestaResumen/CriterioPropuesta.tsx` | Se mantiene en Datos: la propuesta de resumen todavía manda a marcarla ahí. Retirarla va junto con el cambio del resumen a Síntesis, no en este frente |
| B10 | Antetítulo fijo "Metodología" de la ficha técnica | motor (`lamina_identidad.R`) | Bloqueado: vive en el motor, fuera de los archivos del frente B; se buscó en el front y el texto sale del motor |

Verificación: typecheck limpio, vitest de `features/graficos` en verde, capturas antes y después a 1440x900 y 1440x2400
con el proyecto sintético multiactor (lámina 8, panel de la lámina y del gráfico de la izquierda) y a 1024x600. Recorrido de selección comprobado: "Ajustar", clic en el gráfico, clic en el fondo, botón "Lámina" y Escape.
