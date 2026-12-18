# Checklist: elegancia de botones y controles

Tipo: Checklist de pedido con varias indicaciones
Fecha: 2026-12-18
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 1, 2026-12-18
Estado: Vigente

Pedido: botones más elegantes y más dinamismo en toda la app. Revisar jerarquía y separación, sombras mal hechas y dobles capas, los estados de hover, foco, presión y deshabilitado (los botones de ícono deshabilitados casi no se distinguían), las microanimaciones y la coherencia entre módulos.

Medición: sonda en el DOM sobre 40 vistas de Formularios, Material de campo (correo), Monitoreo (multiactor), Procesamiento y Dashboard, con el proyecto de prueba multiactor a 1440x900. Cuenta cada botón visible con sombra proyectada o relieve, con degradado y, si está deshabilitado, su contraste contra el fondo (más de 3.2:1 se confunde con uno activo).

| # | Indicación | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 1 | Sin sombras mal hechas | `app/theme.css` (botón base, cabecera, chip del proyecto, píldoras de fase, indicador), `features/xlsformEditor`, `features/monitoreo` | Hecho | Botones con sombra: 409 antes, 6 después (4 de `tb-opcion` del Dashboard, de su hilo; el indicador de zoom flotante del grafo y la muestra de color, que la llevan con razón). |
| 2 | Sin dobles capas | `app/theme.css` (`.pulso-nav-cluster`, `.pulso-module-dock`, `.pulso-module-tile-icon`) | Hecho | El dock de módulos ya no dibuja una caja dentro del grupo de navegación y el módulo actual no lleva una segunda ficha para el ícono. Captura `01_cabecera`. |
| 3 | Sin degradados ni relieve | botón base, campos, interruptor, rail de pestañas (`app/nav-states.css`) | Hecho | Botones con degradado: 281 antes, 0 después. |
| 4 | Deshabilitado que se distingue | `app/tokens-controles.css` (`--pulso-control-disabled-*`), `components/kit-*.css` | Hecho | Deshabilitados que parecían activos: 22 antes, 0 después. El ícono apagado pasa de 5.5:1 a 2.3:1 sobre blanco; el activo queda en 8.4:1. |
| 5 | Hover | botón base y `button` sin kit con el tinte del módulo; segmentado con ficha tenue | Hecho | Galería de estados `02_estados_del_kit`. |
| 6 | Foco | `app/tokens-controles.css` | Hecho | El anillo salía navy en todos los módulos (`--mov-foco` se resolvía en `:root`); ahora toma el tono del módulo. |
| 7 | Presión | `components/kit-buttons.css`, `kit-chip-seleccion.css` | Hecho | Al apretar, el primario se oscurece, el secundario y el fantasma toman un tinte más hondo y el chip cede entero. |
| 8 | Microanimaciones sin elevar | cabecera, Monitoreo | Hecho | Los hover que subían 1 px con sombra (módulos de la cabecera, avance multiactor, sincronización de Monitoreo) ya no se mueven. |
| 9 | Coherencia entre módulos | sección activa y rail de Monitoreo, píldoras de Cálculo de muestra, botones de Formularios | Hecho | Mismo relleno liso del acento en las secciones activas de Procesamiento, Monitoreo y Cálculo de muestra. |
| 10 | Que no vuelva | `components/controlesSinRelieve.contract.test.ts` | Hecho | Falla sobre `main` (13 de 14) y pasa en la rama. |

Fuera de este pedido, anotado:

- `tb-opcion.is-activo` del Dashboard conserva una sombra de contacto de 1 px, la misma que el indicador del segmentado del kit: no es relieve.
- El rail de pestañas mantiene su ficha con borde teñido en reposo (decisión previa: que cada destino se vea antes de tocarlo); sólo perdió el degradado y la sombra.

## Segunda tanda: movimiento de los controles

| # | Indicación | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 11 | Diálogos | `components/kit-dialog.css` | Hecho | Entra con resorte suave solo en `transform` (desde 0.97 y 8 px abajo) y el fondo se difumina al abrir. Capturas a velocidad 0.05. |
| 12 | Interruptores | `components/kit-inputs.css` | Hecho | El pulgar se estira al presionar (1.18 en horizontal) hacia el lado al que va. |
| 13 | Menús desplegables | `components/kit-inputs.css` | Hecho | El ítem elegido queda en semibold y su marca aparece con un pop corto. |
| 14 | Pestañas | `app/theme.css` (indicador deslizante) | Hecho | El indicador viaja con resorte solo en posición; ancho y alto cambian sin rebote. Contrato `GlidingTabList`. |
| 15 | Campos y foco | `app/theme.css`, `components/kit-inputs.css` | Hecho | El anillo de foco se asienta (transición de `outline-offset`). |
| 16 | Peso de las fases | `app/theme.css` | Hecho | Procesamiento pasaba a 700 y los demás módulos 600; ahora 600 en todos (medido en el DOM). |

## Tercera tanda: Gráficos y Dashboard

Medición: sonda de superficies (degradado, sombra proyectada y desenfoque) sobre las 18 vistas de Gráficos y Dashboard del proyecto multiactor.

| # | Indicación | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 17 | Barra de mando en una sola capa | `app/theme.css` (`.pulso-command-bar`, `.pulso-phase-pillbar`, `.pulso-processing-phase-bar`) | Hecho | Las 18 vistas tenían degradado, relieve, desenfoque y sombra de 10 px en la barra de mando y en la de fases; ahora superficie lisa con sombra de contacto de 1 px. |
| 18 | Eliminar lámina separado | `features/graficos/laminas/AccionesLamina.tsx` | Hecho | Separadores entre crear, mover y eliminar en la barra de la lámina. |
| 19 | Tarjetas dentro de panel | `components/cifras-en-tarjeta.css` | Hecho | Las cifras de Publicación (y las demás `pulso-cifra-tarjeta`) quedan con borde, sin sombra. |
| 20 | Estado vacío | `components/states.css` | Hecho | El ícono del vacío pierde degradado y sombra. |
| 21 | Que no vuelva | `components/controlesSinRelieve.contract.test.ts` | Hecho | Cubre barra de mando, barra de fases y la de Procesamiento. |

Medido y sin cambio: los bloques del lienzo del Dashboard y las portadas de los recorridos conservan su sombra (son hojas sobre un lienzo); las tarjetas de recorrido ya tienen hover con borde del acento y flecha.

## Cuarta tanda: botones pegados en el riel lateral

Medición: sonda de separación (pares de botones con borde o fondo a menos de 6 px y botones a menos de 3 px del borde de su contenedor) sobre las 18 vistas de Gráficos y Dashboard, a 1440x900 y 1440x600.

| # | Indicación | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 22 | Riel de pestañas sin margen y con botones pegados | `components/ContextTabRail.css` | Hecho | `.pulso-adaptive-rail` reservaba 16 px de canal de barra de desplazamiento a la derecha: los botones quedaban a 0 px del borde izquierdo y a 4 px entre sí (a 600 de alto). Ahora 8 px de margen a cada lado y 8 px entre botones (6 px en pantallas de menos de 720 de alto). Rige para todos los rieles de pestañas de la app. |
| 23 | Filtros del Informe pegados | `features/graficos/vistaGeneral/vistaGeneral.css` | Hecho | De 4 a 8 px. |
| 24 | Que no vuelva | `components/separacionBotones.contract.test.ts` | Hecho | Falla sobre `main` (3 de 4) y pasa en la rama. Sonda a 1440x600: 143 casos en `main`, 0 en la rama. |
