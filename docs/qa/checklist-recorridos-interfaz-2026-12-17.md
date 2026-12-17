# Checklist: interfaz de Recorridos para formatos, paletas y buenas prácticas (2026-12-17)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-17
Autoridad: pedido de Gonzalo del 2026-12-17: muchos más formatos de recorrido, paletas de colores y buenas prácticas, integrados en una mejor interfaz.

Los formatos y las paletas los define el frente de formatos (modelo, R y hojas de estilo de la lámina); las reglas de buenas prácticas, el frente de buenas prácticas (`modelo/buenasPracticas.ts`). Este checklist es la interfaz que los elige, los previsualiza y los aplica.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Elegir el estilo del recorrido con una vista previa que se entienda, para muchos estilos | Vista Formato del panel de la derecha del armado (`InspectorDelArmado`, `PanelDelFormato`, `SelectorDeEstilo`); `?panel=formato` | Hecho. Galería con la escena elegida dibujada en cada estilo, claros y oscuros, una línea de uso por estilo (`fichasDeFormato.ts`). Pasar el puntero o el foco muestra el estilo en el escenario y el guion sin guardarlo; la cabecera dice "Vista previa". Antes: segmentado de tres en la cabecera, sin espacio para más |
| 2 | Patrón de escena junto al estilo, no en un desplegable aparte | `PatronDeLamina.tsx` dentro del formato; `panel=patron` se lee como `panel=formato` (`direccionDeRecorridos.ts`) | Hecho |
| 3 | Elegir el estilo al crear un recorrido | `FormatoDePartida.tsx` sobre `RecorridosListos`; `nuevoRecorrido(datos, listo, formato)` | Hecho. Las tarjetas de los listos se redibujan en el estilo elegido |
| 4 | Elegir la paleta de colores con muestras y vista previa | Formato del recorrido, grupo Paleta | Pendiente: espera `PALETAS_RECORRIDO` y `conPaleta` del frente de formatos |
| 5 | Ver y aplicar las buenas prácticas del guion | Formato del recorrido, grupo Revisión | Pendiente: espera `useRevisionDelGuion` del frente de buenas prácticas |
| 6 | Fluidez y animaciones del armado | Fundido de la vista previa (transición de vista, sin ella con movimiento reducido); entrada de la vista del panel | En curso |
| 7 | Accesibilidad del armado | Radios nativos en las galerías, foco visible en la tarjeta, nombre accesible del panel | En curso |
