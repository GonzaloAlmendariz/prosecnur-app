# Checklist: interfaz de Recorridos para formatos, paletas y buenas prácticas (2026-12-17)

Tipo: Checklist vivo
Estado: Hecho, espera revisión de Gonzalo
Fecha: 2026-12-17
Autoridad: pedido de Gonzalo del 2026-12-17: muchos más formatos de recorrido, paletas de colores y buenas prácticas, integrados en una mejor interfaz.

Los formatos y las paletas los define el frente de formatos (modelo, R y hojas de estilo de la lámina); las reglas de buenas prácticas, el frente de buenas prácticas (`modelo/buenasPracticas.ts`). Este checklist es la interfaz que los elige, los previsualiza y los aplica.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Elegir el estilo del recorrido con una vista previa que se entienda, para muchos estilos | Vista Formato del panel de la derecha del armado (`InspectorDelArmado`, `PanelDelFormato`, `SelectorDeEstilo`); `?panel=formato` | Hecho. Galería con la escena elegida dibujada en cada estilo, claros y oscuros, una línea de uso por estilo (`fichasDeFormato.ts`). Pasar el puntero o el foco muestra el estilo en el escenario y el guion sin guardarlo; la cabecera dice "Vista previa". Antes: segmentado de tres en la cabecera, sin espacio para más |
| 2 | Patrón de escena junto al estilo, no en un desplegable aparte | `PatronDeLamina.tsx` dentro del formato; `panel=patron` se lee como `panel=formato` (`direccionDeRecorridos.ts`) | Hecho |
| 3 | Elegir el estilo al crear un recorrido | `FormatoDePartida.tsx` sobre `RecorridosListos`; `nuevoRecorrido(datos, listo, formato)` | Hecho. Las tarjetas de los listos se redibujan en el estilo elegido |
| 4 | Elegir la paleta de colores con muestras y vista previa | Formato del recorrido, grupo Paleta (`SelectorDePaleta.tsx`); al crear, fila Paleta de `FormatoDePartida` | Hecho. Ocho paletas con cuatro muestras cada una; el puntero o el foco la muestran en el escenario sin guardarla. Al crear, las tarjetas de los listos se dibujan con la paleta elegida. Arreglado al probar: `tableroParaR` (`modelo/escenas.ts`) no mandaba `paleta` al motor y el recorrido volvía a la del tablero al guardar; test en `normalizar.test.ts` |
| 5 | Ver y aplicar las buenas prácticas del guion | Formato del recorrido, grupo "Revisión del guion" (`RevisionDelRecorrido.tsx`); botón Revisión con la cuenta en la cabecera del armado (`BotonDelFormato.tsx`); marca en el guion (`GuionDeEscenas.tsx`) | Hecho. Avisos del recorrido primero y luego por escena, con "Ver la escena" y el arreglo como botones separados. La lista "Del recorrido" salió de `SugerenciasDelGuion` (avisado al frente de buenas prácticas). Test de `bloquesDeLaRevision` |
| 6 | Fluidez y animaciones del armado | Vista previa solo en el escenario, con transición de vista (sin ella con movimiento reducido); entrada de la vista del panel | Hecho. Cambiar la vista previa pasó de unas 16 tareas largas de 250 ms a una de unos 50 ms (PerformanceObserver longtask, Vite en desarrollo). Sala sin cambios de movimiento: pasos de 60 a 430 ms y rejilla hasta 485 ms en desarrollo, en la línea de lo medido en el PR 79 |
| 7 | Accesibilidad del armado y la sala | Radios nativos en las galerías, foco visible, segmentado "Escena N, Recorrido" con flechas | Hecho. Recorrido con Tab por el armado y el formato: orden barra, guion, cabecera, escenario, panel; todos los controles con foco visible. axe sin violaciones en armado (escena y formato), sala y rejilla. Arreglados: rejilla con nombre accesible distinto del texto visible (`RejillaDeEscenas.tsx`, ahora el texto visible con "Escena" solo para el lector) y Nuevo recorrido con h3 bajo h1 (`Panel` acepta `titleLevel`) |

Capturas antes y después (1440x1000, 1366x768, 1024x600) en la carpeta del proyecto, fuera del repo.
