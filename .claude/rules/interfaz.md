---
paths:
  - "frontend/src/**/*.{ts,tsx,css}"
---

# Interfaz

**Navegación (ADR 0044).** Cinco niveles: módulo, modo, sección, pestaña y panel. `src/lib/modules.ts` los declara y `src/lib/navegacion/direccion.ts` los lee y los escribe. La ruta es el módulo; lo demás va en `modo`, `seccion`, `pestana`, `panel` y `foco`. Toda vista se abre con un enlace y un panel nuevo usa `usePanelDireccionable`. Los nombres antiguos (`tab`, `stage`, `mesa`) se leen y nunca se escriben. Todos los módulos usan la barra superior común (ADR 0042).

**Kit.** Antes de crear un control se busca en `src/components/`: `PulsoButton`, `PulsoSwitch` para todo sí o no y para elegir opciones de una lista corta (sin casillas en ninguna parte; las filas de una tabla se eligen con `CasillaDeSeleccion`, que dibuja un interruptor chico), `PulsoTable`, `EstadoVacio`, `Alert`, `Dialog`. Colores con tokens `--pulso-*` (`src/app/tokens.css` y sus hojas `tokens-*.css`), sin hexadecimales en el CSS de un módulo, e íconos desde `src/vendor/lucide-react.ts`.

**Aspecto.** Son las correcciones que más repite Gonzalo:

- Botones planos, a 6 px o más entre sí y con margen contra el borde de su contenedor. Un solo botón principal por grupo.
- Controles sin sombra ni degradado. Nada se resalta con una franja de color al costado.
- En el logo de Pulso la estrella va siempre clara: lo relleno y lo vacío no se invierten.
- La vista usa el ancho y el alto disponibles, y los controles de uso frecuente quedan a la vista.
- Ningún texto se corta ni pisa a su vecino. Se mira a 1440x1000 y 1024x600; si cambió un riel, una barra o la altura, también a 1440x600.

**Marco** (`docs/ui-layout-grammar.md`):

- C1, declaración: cada grupo lleva `data-qa-geometry-group` y su contrato, `equal` o `intrinsic`.
- C2, estabilidad: el alto y el ancho de tarjetas hermanas no dependen de cuántos datos tienen.
- C3, pertenencia: el espacio vacío queda dentro de un contenedor visible y con su texto. Un mensaje de que todo está en orden exige que haya datos.
- C4, alcance: un solo dueño del desplazamiento, que llega hasta el último elemento.
- C5, suficiencia: un vacío se clasifica. El proyecto no tiene el dato, el proyecto de prueba no lo trae o la interfaz no lo consume. Solo el tercer caso se arregla añadiendo contenido.

`PageFrame` recibe `layout` y `scrollOwner` explícitos. Una página auditable registra `data-audit-ready`.

**Estado.** Lo que se guarda vive en el motor, por base. Zustand lleva lo pasajero de la pantalla. Un proyecto se abre en su inicio y no arrastra nada del anterior. El nombre, el código, el cliente y el tipo del estudio se editan solo en la Ficha (`/?panel=estudio`); los módulos los leen.

**Código.** TypeScript estricto, sin `any` ni `@ts-ignore` nuevos. Un componente nuevo va en su archivo y los que tienen línea base en `agentic/manifest.json` no crecen. Las llamadas a la API van en `src/api/<dominio>.ts`. Las páginas pesadas se cargan con `lazyWithReload`.
