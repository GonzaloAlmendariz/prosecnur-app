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

- `tb-opcion.is-activo` del Dashboard conserva su sombra: lo están rehaciendo los hilos del Dashboard y se les avisó.
- El rail de pestañas mantiene su ficha con borde teñido en reposo (decisión previa: que cada destino se vea antes de tocarlo); sólo perdió el degradado y la sombra.
