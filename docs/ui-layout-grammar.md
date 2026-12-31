# Gramática de layout Prosecnur

Esta guía define una gramática desktop-first para que Prosecnur mantenga una interfaz consistente en escritorios grandes, compactos y bajos. No optimiza para móvil angosto; la matriz base de QA es `1710x1107`, `1440x1000`, `1366x768`, `1280x720` y `1024x600`.

La aplicación operativa y los errores históricos de esta gramática se
documentan en
`docs/qa/revamps-visuales-lecciones-operativas-2026-07-26.md`. En particular,
un layout no queda aprobado solo por carecer de overflow global: debe validar
contenido hidratado, cardinalidades extremas, geometría interna y dueños de
scroll.

## Jerarquía de navegación

La gramática de layout se apoya en una jerarquía fija de cinco niveles
(ADR 0044):

```
Módulo → [Modo] → Sección → Pestaña → Panel
```

- **Módulo**: familia de trabajo con homepage y paleta propia. Vive en el
  `pathname`.
- **Modo** (opcional): variante que reescribe el juego de secciones. Lo
  determina el estudio del proyecto, no un click — por eso no se navega entre
  modos, se aterriza en el que corresponde. Solo Monitoreo y Cálculo de muestra
  tienen modos.
- **Sección**: el recorrido del módulo; la top bar.
- **Pestaña**: subdivisión dentro de una sección.
- **Panel**: superficie superpuesta (popover, sideover, drawer, diálogo,
  inspector).

Reglas de layout que se derivan:

- UI nueva se cuelga de uno de esos cinco niveles. No se inventa un sexto.
- Nunca se duplica la navegación de un nivel en otro: si el rail de secciones
  ya es el recorrido del módulo, no puede existir una segunda barra de pasos.
- Los cinco niveles son direccionables:
  `/<modulo>?modo=&seccion=&pestana=&panel=`. Un panel nuevo se conecta con
  `usePanelDireccionable`, no con un `useState` suelto — si no está en la URL,
  el QA visual no puede alcanzarlo.

## Breakpoints canónicos

- `desktop`: ancho mayor a `1320px` y alto mayor a `720px`.
- `compact desktop`: `max-width: 1320px` o `max-height: 720px`. Reduce padding, compacta encabezados y permite que toolbars envuelvan controles.
- `narrow desktop`: `max-width: 900px`. Los workbenches apilan rail y contenido.
- `short desktop`: `max-height: 700px`. Los workbenches apilan rail y contenido aunque el ancho sea suficiente.

## Presets de disposición

Prosecnur tiene un selector manual en `Configuración > Apariencia`. El selector no cambia el tamaño real de la ventana; aplica una preferencia local de escritorio que sesga la gramática interna. Se guarda en `localStorage` como `pulso.layoutPreset`, no dentro del archivo `.pulso`.

Presets:
- `auto`: usa el tamaño real de ventana y los breakpoints canónicos.
- `large`: `1710x1107`, densidad cómoda.
- `portable`: `1440x1000`, densidad balanceada.
- `portable-compact`: `1366x768`, densidad compacta con rail lateral.
- `compact`: `1280x720`, shell compacto y rail lateral compacto.
- `short`: `1024x600`, rail apilado arriba y main preservado.

El shell expone el preset activo en `document.documentElement`:
- `data-pulso-layout-preset`
- `data-pulso-layout-density`
- `data-pulso-layout-mode`

## Disposiciones

### Shell

Es la envolvente global de la app: header, selector de módulo, fases y área de trabajo. En `compact desktop`, el rail de fases baja a una segunda fila para preservar el proyecto, el módulo y la navegación sin solapes.

Reglas:
- El shell no debe introducir scroll horizontal global.
- El `body` de la app permanece bloqueado, pero `.pulso-main` debe poder scrollear verticalmente cuando una disposición compacta o baja hace que el contenido exceda el alto disponible.
- Los grupos de navegación pueden envolver o hacer scroll interno horizontal.
- El contenido de fase vive dentro de `PageFrame`.

### Regla No Scroll Jail

Ninguna ruta puede dejar contenido vertical inaccesible por una cadena de `height: 100%` + `overflow: hidden`. Si una pantalla aumenta de alto al compactarse, debe existir un dueño de scroll visible y alcanzable.

Reglas:
- El header global se mantiene fijo; el fallback de scroll vive en `.pulso-main`, no en `body`.
- `scrollOwner="page"` significa que el área principal de la app scrollea.
- `scrollOwner="body"` significa que el body del `PageFrame` scrollea internamente.
- `scrollOwner="panels"` mantiene rail/main con scroll interno, pero en `compact`, `short` o `max-height <= 720px` debe degradar a scroll de `.pulso-main` si headers, toolbars o rails envueltos exceden el alto disponible.
- Los contenedores con `overflow: hidden` solo pueden ocultar contenido decorativo o delegar scroll a un descendiente claramente scrollable.

### PageFrame

Es la envolvente de cada pantalla. Declara intención con `layout` y dueño del scroll con `scrollOwner`.

Layouts:
- `document`: lectura o formularios con scroll de página.
- `workbench`: rail + área principal; rail y main scrollean internamente.
- `canvas`: superficie visual con área mínima preservada; paneles colapsan o bajan.
- `data`: tabla o grilla con scroll interno en la superficie de datos.

Scroll owners:
- `page`: el frame/body puede scrollear.
- `body`: el body del frame scrollea.
- `panels`: los paneles internos son dueños del scroll.

Clases emitidas:
- `pulso-page-frame--layout-document`
- `pulso-page-frame--layout-workbench`
- `pulso-page-frame--layout-canvas`
- `pulso-page-frame--layout-data`
- `pulso-page-frame--scroll-page`
- `pulso-page-frame--scroll-body`
- `pulso-page-frame--scroll-panels`

### Workbench

Es la disposición de trabajo con rail lateral y panel principal. Se implementa con `AdaptiveSplitView`.

Reglas:
- Desktop: dos columnas, rail a la izquierda y main a la derecha.
- `<=1180px`: rail compacto.
- `<=900px` o `<=700px` de alto: layout apilado; el rail queda arriba con altura máxima y el main conserva el resto.
- `scrollOwner="panels"`: el contenedor no scrollea globalmente; rail y main son superficies scrollables.

### Contrato de Superficie

> Toda superficie **declara** qué es, **mantiene** su marco pase lo que pase con
> sus datos, **contiene** su propio vacío, deja todo su contenido **alcanzable**
> y **entrega** la información que su función promete.

Cinco cláusulas. Se citan por código (`C1`…`C5`) en direcciones, revisiones y
veredictos: `C2 en Modelo > Cuotas` es accionable; "las tarjetas están
desparejas" no lo es.

| | Cláusula | Cómo falla |
|---|---|---|
| **C1** | Declaración | `geometry-undeclared` |
| **C2** | Estabilidad | `equal-frame-drift` (alto y ancho) |
| **C3** | Pertenencia | `capacity-drift` |
| **C4** | Alcance | `scroll-jail`, `scroll-unreachable`, `placeholder-clipped` |
| **C5** | Suficiencia | *no automatizable — exige juicio de dominio* |

**C1–C4 las verifica `scripts/ui-quick-check.mjs`. C5 no.** Esa frontera es la
razón de que un revamp tenga dos gates: el visual cierra C1–C4; C5 pasa por
`.claude/rules/datos-de-encuesta.md` y, si cambia una cifra, por el agente
`revisor-metodologico`.

#### C1 — Declaración

Una superficie declara en markup qué es. Lo no declarado no existe para el gate,
y un gate solo puede aprobar lo que comprobó: **verde por conformidad, nunca por
ausencia**.

- `data-qa-geometry-group` nombra el grupo; `data-qa-geometry-contract` vale
  `equal` (pares y variantes repetidas) o `intrinsic` (secciones
  independientes). El runner **no** adivina cuál corresponde.
- `data-qa-geometry-member` marca los miembros cuando el hijo directo no lo es;
  `data-qa-geometry-capacity="owned"` marca quién posee el vacío interior, y se
  limita al contenedor visible de datos — nunca al panel ni al workbench.
- Cuando la corrida exige geometría, el runner infiere colecciones candidatas de
  hermanos visibles equivalentes y emite `geometry-undeclared`. Navegación,
  tablas, tabs, toolbars, menús y controles quedan excluidos.
- Una superficie nueva no está terminada sin C1, igual que no lo está sin ser
  enlazable.

#### C2 y C3 — Estabilidad y pertenencia

La geometría exterior de una superficie expresa su rol; no la cantidad casual
de datos que contiene. Dos tarjetas pares, dos columnas comparables o una serie
de cards de la misma variante deben verse como miembros del mismo sistema, no
como un mosaico de cajas que crecen con cada ítem.

Se distinguen tres niveles:

- **Marco exterior**: borde, material, ancho y alto que posicionan la
  superficie dentro de la composición.
- **Región de contenido**: lista, gráfico, tabla, texto o estado vacío que vive
  dentro del marco.
- **Capacidad no usada**: espacio interior disponible cuando el contenido no
  llena la región. Es válido y conserva estabilidad visual.

Reglas:

- Superficies pares o repetidas de la misma variante conservan el mismo alto y
  ancho dentro de un mismo régimen de viewport. Un grid puede estirar los
  **marcos exteriores** deliberadamente para igualarlos.
- El alto del marco se deriva del rol y del viewport, no de `items.length`. Un
  estado vacío, dos elementos y el máximo previsto conservan la misma caja
  exterior cuando pertenecen al mismo componente de capacidad acotada.
- La variación se resuelve dentro de la región de contenido: estado vacío,
  scroll interno, paginación, virtualización o divulgación progresiva. Las
  acciones esenciales no se ocultan ni quedan fuera del recorrido de teclado.
- El espacio sin usar es correcto cuando está **dentro** de un contenedor
  visible y estable. Un hueco sin borde, material, propósito o dueño entre dos
  superficies no es “aire”: es una rotura de composición.
- Las secciones semánticamente independientes y apiladas no tienen que heredar
  el alto de una vecina más larga. En ese caso usan altura intrínseca y el
  siguiente bloque empieza después del gutter canónico.
- Al cambiar de régimen responsive puede cambiar el alto objetivo, pero cambia
  para todo el grupo o variante, no tarjeta por tarjeta según su contenido.
- Igualar marcos no autoriza estirar filas, textos o controles internos. El
  espacio sobrante queda como capacidad interior o se entrega a la región
  scrollable declarada.

Ejemplos:

| Composición | Geometría correcta |
|---|---|
| Dos KPI o paneles comparables lado a lado | Marcos de igual alto; cada uno puede conservar espacio interior sin usar. |
| Cards repetidas con 0, 2 o 8 subítems | Card estable; estado vacío o lista interna con límite/scroll. |
| Tabla y filtros dentro de una DataSurface | Superficie estable; la tabla absorbe la capacidad y hace scroll. |
| Dos secciones distintas apiladas | Altura intrínseca; no se crea un hueco para igualarlas con una tercera columna. |

#### C4 — Alcance

Todo el contenido es alcanzable. Es la "Regla No Scroll Jail" de más arriba,
elevada a cláusula del contrato:

- un solo dueño de scroll por pantalla; sin cadenas anidadas que obliguen a
  agotar dos superficies;
- el dueño recorre `0 / maxScroll÷2 / maxScroll`, alcanza `atEnd` y deja visible
  el último contenido realmente pintado;
- cero recorte de texto operativo: nombre de fuente, rango, identificador o
  placeholder. Una elipsis deliberada en una etiqueta larga es aceptable; en un
  dato operativo, no.
- los descendientes de `details:not([open])` no cuentan hasta abrirlo: en estado
  cerrado solo el `summary` participa de la geometría visible.

#### C5 — Suficiencia

La superficie entrega la información que su función declarada —su `label` y su
`detail`— promete. El vacío es un **estado honesto**, no una ausencia sin
explicar. Ante una superficie vacía, el triaje decide y **solo una categoría
autoriza añadir contenido**:

| Categoría | Qué significa | Qué se hace |
|---|---|---|
| **1. Vacío legítimo** | El proyecto no tiene esos datos | Estado vacío dentro de la caja de su variante, que diga qué falta y cómo se llena |
| **2. Vacío por fixture** | El dato existe pero no en el proyecto de referencia | Deuda de evidencia declarada. No se repara. **No se fabrican datos** |
| **3. Vacío por desconexión** | El backend ya lo calcula y el frontend no lo consume | Defecto real de producto. Aquí sí se añade la información |

Rellenar espacio con copy ornamental sigue prohibido; la categoría 3 no es
relleno, es una promesa incumplida.

QA por cláusula, por viewport:

- **C1**: declarar qué nodos forman cada grupo par o variante repetida; cero
  `geometry-undeclared` en el alcance auditado;
- **C2**: medir `max - min` de alto **y de ancho**; tolerancia 2 px; repetir en
  vacío, baja y alta cardinalidad;
- **C3**: medir por separado marco y contenido para distinguir capacidad
  interior de hueco exterior;
- **C4**: confirmar que el exceso tiene dueño de scroll, que el recorrido llega
  a `maxScroll` y que el contenido completo sigue siendo alcanzable;
- **C5**: clasificar cada superficie vacía en 1 / 2 / 3 con evidencia; una celda
  sin clasificar no es un pase.

### Canvas

Es una superficie de dibujo, mapa o interacción visual. El canvas preserva un tamaño mínimo usable. Si el alto no alcanza, los paneles secundarios bajan, colapsan o pasan a menú.

### DataSurface

Es una tabla, matriz o grilla densa. La tabla es dueña del scroll y debe evitar que el body de la página genere scroll horizontal accidental.

Reglas:
- Encabezados y acciones pueden quedar sticky dentro de la superficie.
- La tabla usa scroll interno horizontal/vertical cuando los datos no caben.
- Los filtros envuelven controles antes de romper la tabla.

### SelectorGallery

Es una galería de tarjetas o alternativas seleccionables. En compacto reduce columnas y altura de tarjetas, pero conserva etiquetas completas y estados seleccionados visibles.

### MapPanel

Es un panel cartográfico o geográfico. Debe preservar área mínima del mapa y mover filtros, leyendas y acciones a rail, hoja o bloque apilado cuando el alto sea bajo.

## Foco post-navegación

La app aplica una sola política de foco al cambiar de contexto:

- Una navegación de ruta conserva el foco en el enlace activado. El nuevo
  contexto se anuncia actualizando el título de ventana y
  `aria-current="page"`; no se mueve el foco al canvas ni a un encabezado por
  defecto.
- El enlace activo debe seguir montado después del cambio. Si el estado
  responsivo lo desmonta —por ejemplo, al cerrar un drawer— el foco vuelve al
  control que abre la navegación. Solo cuando ese control también deja de
  existir puede pasar al contenedor principal con `tabIndex="-1"`.
- Atrás/Adelante del navegador y la restauración de una sesión no roban el
  foco a un control que todavía existe.
- Las pestañas ARIA de un panel local conservan el foco en la pestaña
  seleccionada. Las flechas cambian la selección según el patrón roving; no
  mueven el foco al panel.
- Flyouts, popovers y diálogos restauran el foco en su disparador al cerrar.
  Escape debe completar esa restauración antes de devolver el control al
  shell.
- La actualización de foco y atributos accesibles no espera a que termine una
  animación.

Esta política aplica igual en sidebar expandido, colapsado y drawer. Las rutas
usan enlaces con `aria-current`; `role="tab"` se reserva a tabs asociados con
un panel local.

## Reglas de implementación

- No mezclar más de un dueño de scroll por pantalla.
- No aceptar `scroll jail`: si un contenedor de layout puede crecer, debe tener `overflow-y: auto` o un ancestro scrollable dentro de `.pulso-main`.
- Las toolbars envuelven controles; acciones secundarias deben pasar a menú cuando ya no caben.
- Las clases locales de módulo son modificadores visuales, no la base del layout.
- En workbenches, los rails usan `pulso-adaptive-rail` y las áreas principales `pulso-adaptive-main`.
- Dashboard mantiene su gramática `dash-*` hasta una migración dedicada.

## Piezas únicas del kit

Cada una de estas cosas se dibuja de una sola manera en toda la app (identidad transversal, 9 dic 2026). Una vista
nueva o un revamp usa la pieza del kit; una piel propia del módulo encima de ella es deuda.

| Qué | Pieza | Tamaños o variantes |
|---|---|---|
| Cabecera de pestaña | `components/TabHeading.tsx` | estándar (ícono, título y una línea opcional) para vistas de documento y mesas; compacta o sección (título y cifras en línea) para vistas densas de operación. Sin frase cuando el título ya dice qué es. Nada de migas en mayúsculas en lugar del título |
| Vacío | `components/EstadoVacio.tsx` | normal (pestaña entera, centrado) y compacto (bloque dentro de una sección). Dice la causa y ofrece la acción que lo resuelve. Nunca texto suelto, recuadro punteado propio ni una línea con ícono de información |
| Cifra | `components/CifrasEnTarjeta.tsx` (tarjetas) y `components/procesamiento/CifrasDePestana.tsx` (cabecera) | Rótulo en frase, valor, nota y barra opcionales; el tono pinta el número |
| Botón primario | `PulsoButton variant="primary"` | Uno por vista, en el tono del módulo (`--pulso-button-accent`). El marino o cualquier otro color de relleno no es primario de un módulo |
| Una opción entre pocas | `.pulso-segmentado` sobre `GlidingTabList` | normal y `is-compacto` |
| Ir a otro módulo | `components/AbrirEnModulo.tsx` | "Abrir X" o "Abrir vista en X", con el ícono y el tono del destino |
| Espera | `LoadingBlock` / `CargaDeBloque` | Rótulo con un solo carácter "…" |
| Aviso efímero | `toast` de `components/toasterStore.ts` | Una acción como máximo ("Deshacer") |
| Campo de fecha | `components/CampoFecha.tsx` | Nunca `<input type="date">`: el nativo cambia con el idioma del sistema |
| Hace cuánto | `haceCuanto` y `fechaDelDia` de `lib/tiempoRelativo.ts` | "hace 9 h", "ayer", "6 dic"; nunca "06/12/2026" ni "6 dic." |

Márgenes: el contenido de toda vista comparte los bordes de la barra del módulo (`--pulso-shell-gutter-*`). La reserva
del canal de scroll (`scrollbar-gutter`) no desplaza el contenido respecto de la barra.

## QA rápido de layout

Para comprobar layout sin pelear con servidores o navegación manual, usar `scripts/ui-quick-check.mjs`.

Modos:
- Sin proyecto: arranca Vite en un puerto libre, simula lo mínimo de `/api` y captura layout shell.
- Con `--project`: arranca API real y Vite en puertos libres, precarga el `.pulso` y captura la ruta con datos reales.
- Con `--url`: usa un frontend existente; si además recibe `--project`, abre el `.pulso` por API y siembra el `sid` en Playwright.

Ejemplos:

```bash
node scripts/ui-quick-check.mjs --route /validacion --viewport 1366x768 --layout-preset portable-compact
node scripts/ui-quick-check.mjs --project /ruta/proyecto.pulso --route /analitica --viewport 1024x600 --layout-preset short
node scripts/ui-quick-check.mjs --project /ruta/proyecto.pulso --matrix --fail-on-issues
```

Para llegar a una vista profunda se usa `--ir` con la dirección canónica, no
`--click-tab` con el texto visible:

```bash
node scripts/ui-quick-check.mjs --project /ruta/proyecto.pulso --route /monitoreo --ir monitoreo/territorial/avance
```

`--click-tab` sigue existiendo como fallback y es frágil por diseño: depende de
una etiqueta que puede renombrarse, truncarse en viewport compacto o no existir
todavía porque el warm start no terminó.

El reporte debe revisar además `scrollJails`: contenedores de layout con contenido vertical mayor que su caja, sin scroll propio ni ancestro scrollable dentro del área principal.

Al leer una corrida con `--click-tab`, tener presente que Playwright deja el cursor sobre el control que acaba de clickear: la captura y la inspección del DOM salen con ese elemento en `:hover`, así que las capas que solo existen en hover aparecen desplegadas. En el carril icon-only de Procesamiento eso significa que la burbuja flotante de la pestaña activa (`dec-sidebar-icon-tooltip`) se ve sobre el canvas — es el comportamiento correcto, no un label expandido. El detector de desborde exime ese caso: un botón `[data-rail-tooltip]` que no clippea y cuyo contenido en flujo sí cabe no se reporta aunque su `::before` absoluto infle `scrollWidth`. Si el botón llegara a clippear la burbuja o el ícono se saliera de la caja, el hallazgo vuelve a aparecer.
