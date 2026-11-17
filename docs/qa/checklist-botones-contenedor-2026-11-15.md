# Checklist: botones que no engloban su contenedor

Versión 4, 2026-11-16
Estado: tanda 2 cerrada en código (contrato, typecheck y gates por área). Las capturas de después quedaron pendientes por decisión de costo (uso semanal al 87 %); el estado de cada una de las 46 filas está en "Estado por fila".

Pedido de Gonzalo: "muchas veces los botones que tú creas no engloban al contenedor. O sea, yo puedo tener un contenedor donde todo el contenedor es un botón, pero en vez de poner todo el contenedor como botón, pones solo el texto como botón y pones un borde medio raro. Entonces, a veces uno aprieta intuitivamente en el bloque o el contenedor pensando de que va a llevarlo a algún sitio y resulta que no lo lleva a ninguna parte... Y se ve raro, se ve clunky, se ve poco sofisticado. Y creo que en realidad eso es algo que aplica a varias cosas." Pidió además botones "más sofisticados y elegantes respetando la identidad de la marca".

## Ítems

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Inventario de contenedores que se ven accionables y no lo son (o solo lo es un texto interno) | este documento, sección "Inventario" | Hecho en estático; runtime parcial (solo Home medido, ver "Cómo se midió") |
| 2 | Inventario de interactivos anidados dentro de otro interactivo | sección "Inventario", tipo A | Hecho en estático |
| 3 | Inventario de contenedores con onClick sin rol ni foco | sección "Inventario", tipo C | Hecho en estático |
| 4 | Medir área de clic contra caja visible (px) | runtime, `getBoundingClientRect` + `elementFromPoint` en rejilla 7x5 | Parcial: antes medido en Monitoreo telefónico Insumos y acreditación Fuentes (con PNG) y en Analítica y Validación (solo el log del detector; los PNG de `antes_acg` ya no están). Después pendiente: la corrida de 2026-11-16 se detuvo antes de abrir el primer proyecto, por costo |
| 5 | Primitiva canónica de "tarjeta accionable" | `components/TarjetaAccionable.tsx` + `tarjeta-accionable.css` | Hecho: `TarjetaAccionable`, `AccionPrincipal` y `TARJETA_SECUNDARIA`, con test propio (`TarjetaAccionable.test.tsx`) |
| 6 | Jerarquía de botones y acabado sofisticado | `PulsoButton`, `tokens.css` | Hecho conservador: `md` sigue en 28; token `--pulso-control-height-accion` (32) y `PulsoButton size="accion"` a pedido, sin adopciones todavía; transiciones del `button` global con `--motion-ease-out`. Migrar botones crudos a `PulsoButton` queda fuera de esta tanda |
| 7 | Contrato automático con su caso rojo | `components/tarjetaAccionable.contract.test.ts` + `tarjetaAccionable.lineaBase.json`, en los transversales de `scripts/gate-front.mjs` | Hecho: R1, R2 y R3 con caso rojo sintético cada una y línea base por archivo que solo baja |

## Cómo se midió

- Estático, sobre todo `frontend/src` (sin tests). Dos barridos con el AST de TypeScript del propio repo:
  1. JSX: elementos no nativos con `onClick` (rol, `tabIndex`, `onKeyDown`) e interactivos dentro de otro interactivo (`button`, `a`, `role="button"`, `onClick` real). 689 coincidencias brutas, 59 anidados reales tras quitar `select > option` e íconos lucide con nombre `*Link`; 86 `onClick` en no nativos, 57 sin rol o sin foco.
  2. Cruce CSS con JSX: 1.217 clases con `:hover` que pinta (fondo, borde, sombra, `transform`) o `cursor: pointer`; 209 elementos JSX no accionables llevan una de esas clases (82 con interactivos dentro y hover, 17 con interactivos dentro y cursor, 110 sin interactivo). El barrido trae falsos positivos conocidos: reglas calificadas por etiqueta (`button.x { cursor: pointer }`) se cuentan sobre el `span.x` hermano. Cada fila de abajo se revisó a mano contra su regla; las que resultaron calificadas por etiqueta quedaron fuera.
- Runtime: detector propio inyectado (lee `__reactProps$` para ver `onClick`, recorre las reglas `:hover` de las hojas cargadas, mide con `getBoundingClientRect` contenedor contra interactivo y excluye `details:not([open])`, `hidden`, `display:none` y `visibility:hidden`). Pila propia: API `pkgload::load_all` + `run_app` en 18798 (no `launch.R`) y Vite en 15798, proyecto `territorial_cuotas` copiado al scratchpad. Corrió bajo `/private/tmp/claude-501/maquina-pesado.sh`.
  - Home (`territorial_cuotas`, 1440x1000, readiness `home` tras 350 s de warm start): 214 reglas `:hover` cargadas, 0 hallazgos. Captura: `/private/tmp/claude-501/-Users-gonzaloalmendariz-repos-Pulso-prosecnur-app/85119400-e9a6-4070-b430-777ea09a4d33/scratchpad/qa/out_terr/home_1440x1000.png`. Las tarjetas de módulo (`ModuleStatusCard`) son el patrón correcto (ver "Referencias buenas").
  - El resto del recorrido (260 claves del manifiesto) no se midió: la máquina subió de carga 11 a 60 durante el warm start y el coordinador pidió cerrar el Chromium. Queda como deuda de evidencia, no como pase. `acnur_acg` tampoco llegó a medirse (su apertura tardó más de 5 min con carga 30).
- Recuento runtime: PASS 1 (Home), FAIL 0, DEBT el resto de vistas, INVALID 0.

## Referencias buenas (copiar su forma)

| Componente | Archivo | Por qué está bien |
|---|---|---|
| Tarjeta de módulo del Home | `features/home/ModuleStatusCard.tsx:178` (`.home-mc-enter`) | El `<button>` ocupa la tarjeta entera; el menú "..." es hermano, no hijo; hover y foco se pintan en la tarjeta con `:has()` (`home-v2.css:961`). Medido: 0 hallazgos. |
| Tarjeta de campaña | `features/recopiladores/campanas/TarjetaDeCampana.tsx:62` | Enlace estirado: `.rec-campana-abrir::after { inset: 0 }` (`campanas.css:219`) cubre la tarjeta; el menú queda por encima; foco en la tarjeta con `:has(:focus-visible)`. |
| Proyecto reciente | `components/RecentProjectCard.tsx:62` | Botón que llena la tarjeta y "Quitar" como hermano absoluto. |

## Inventario

Severidad: **Alta** = el usuario aprieta el bloque y no pasa nada, o hay un interactivo dentro de otro (HTML inválido o lector de pantalla que aplana); **Media** = se ve accionable sin serlo, o se clickea pero no se alcanza con teclado; **Baja** = decisión deliberada con alternativa de teclado, o hover suave en una lista densa.

Columna "Cajas": "sin medir" mientras no haya runtime; la columna se llena con la corrida pendiente (ítem 4).

### A. Interactivo dentro de otro interactivo

| Módulo | Archivo:línea | Componente | Qué se ve accionable | Qué es clicable | Cajas | Sev. |
|---|---|---|---|---|---|---|
| Procesamiento (Analítica) | `features/analitica/VariableSelect.tsx:145` y `:182` | `VariableSelect` | El selector entero | `<button>` dentro de `<button>` ("Limpiar selección"): HTML inválido | sin medir | Alta |
| Monitoreo telefónico | `features/monitoreo/profiles/telefonico/insumos/TarjetaDeFuente.tsx:55`, `:92`, `:122` | `TarjetaDeFuente` | Tarjeta de fuente que sube 1 px al pasar (`profilePage.css:6727`) | `article role="button"` que contiene un `<a>` (origen) y un `<button>` ("Cambiar conexión") | sin medir | Alta |
| Monitoreo acreditación | `features/monitoreo/profiles/acreditacion/AcreditacionMonitoreoPage.tsx:7755`, `:7791` | tarjeta de fuente (copia de la anterior) | Igual | `article role="button"` con `<a>` dentro | sin medir | Alta |
| Procesamiento (Validación) | `features/validacion/components/RuleNarrative.tsx:140`, `:225` | `RuleNarrative` compacta (en `RuleDetailPanel`) | Tarjeta de regla | `article role="button"` con un `<button>` "detalle" dentro | sin medir | Alta |
| Formularios | `features/xlsformEditor/shell/RuleWizard.tsx:1695`, `:1720` | asistente de reglas | Encabezado plegable | `<summary>` con `<button>` dentro | sin medir | Media |
| Formularios | `features/xlsformEditor/canvas-graph/GraphNodeCard.tsx:234`, `:250` | nodo del grafo | Nodo | `div` con `onClick` (sin rol ni foco) que contiene `<button>` | sin medir | Media |
| Formularios | `features/xlsformEditor/resumen/TablaSecciones.tsx:145`, `:148` | tabla de secciones | Fila entera | `tr onClick` sin rol ni foco con `<button>` dentro | sin medir | Media |
| Formularios | `features/xlsformEditor/shell/VistaCuestionario.tsx:220`, `:223` | matriz del cuestionario | Fila entera | `tr onClick` sin rol ni foco con `<button>` dentro | sin medir | Media |

### B. Contenedor que se ve accionable (hover que eleva o cursor de mano) y no lo es

| Módulo | Archivo:línea | Componente | Qué se ve accionable | Qué es clicable | Cajas | Sev. |
|---|---|---|---|---|---|---|
| Toda la app | `app/theme.css:6622` (`.pulso-panel:hover`) | `Panel` y 138 `className="pulso-panel"` en 179 archivos | Cada panel gana borde de acento y sombra de 22 px al pasar | Nada en el panel; solo sus controles internos | sin medir | Alta (sistémica) |
| Monitoreo territorial | `territorialProfile.css:11327` sobre `TerritorialSourceConsole.tsx:976, 1022, 1073, 1146, 1178, 1209, 1250, 1294, 1434`, `TerritorialModelWorkbench.tsx:540, 656`, `TerritorialValidationGeoWorkbench.tsx:1172` | tarjetas de fuente, tabla, mapa y contexto de ruta | Sección con sombra de 44 px al pasar | Formularios internos (inputs, selects, botones sueltos) | sin medir | Alta |
| Monitoreo acreditación y telefónico | `profilePage.css:13473` sobre `AcreditacionMonitoreoPage.tsx:6294` y `TelefonicoMonitoreoPage.tsx:6836` | tarjeta de requisito | Tarjeta que sube 1 px y pinta borde | Un `<button>` (`:6302` / `:6844`) y un `<a>` (`:6314` / `:6856`) internos | sin medir | Alta |
| Monitoreo territorial | `territorialProfile.css:7378` sobre `TerritorialModelWorkbench.tsx:570` | ítem de acordeón de ruta | Ítem completo con hover | Botón de cabecera (`:571`) y dos botones (`:600`, `:610`) | sin medir | Media |
| Monitoreo territorial | `territorialProfile.css:5998` sobre `TerritorialValidationGeoWorkbench.tsx:1572` | `.mon-territorial-geo-district-trigger` | Se llama "trigger" y tiene hover | `div` con dos `<button>` (`:1573`, `:1583`) | sin medir | Media |
| Monitoreo territorial | `monitoreo.css:25824` sobre `TerritorialRouteCoverageAtlas.tsx:525` | KPI de cobertura de ruta | Tarjeta con hover | Nada | sin medir | Media |
| Monitoreo acreditación y telefónico | `profilePage.css:14483` (`.mon-sm-result`) sobre `AcreditacionMonitoreoPage.tsx:6812, 7109` y `TelefonicoMonitoreoPage.tsx:7379, 7783` | resultado de búsqueda de encuesta | Fila con hover | Casillas con `label`, un select y un botón | sin medir | Media |
| Monitoreo acreditación y telefónico | `profilePage.css:14743` (`.mon-source-item`) sobre `AcreditacionMonitoreoPage.tsx:7677` y `TelefonicoMonitoreoPage.tsx:8883` | ítem de fuente | Fila con hover | `label > input` y un `<a>` | sin medir | Media |
| Monitoreo acreditación y telefónico | `modelo/modeloOperativo.css:84` sobre `AcreditacionMonitoreoPage.tsx:643` y `TelefonicoMonitoreoPage.tsx:378` | actor del modelo | Tarjeta con hover | Dos casillas internas | sin medir | Media |
| Procesamiento (Carga) | `app/theme.css:9581` sobre `features/carga/pestanas/TarjetaSubida.tsx:29` | tarjeta de subida | Tarjeta con hover de borde y sombra | `<button>` (`:51`) y `label` de archivo (`:70`) internos | sin medir | Media |
| Procesamiento (Carga) | `carga-v2.css:509` sobre `features/carga/BasesPanel.tsx:833` | fila de base | Fila con hover | `input` y tres botones | sin medir | Baja |
| Procesamiento (Codificación) | `preguntas/preguntas.css:197` sobre `features/codificacion/preguntas/FilaUnidad.tsx:62` | fila de pregunta | Fila con filete al pasar | Dos `<button>` internos (`:79`, `:140`) | sin medir | Media |
| Procesamiento (Codificación) | `codificacion-v2.css:906` sobre `features/codificacion/GrupoCodificacionCard.tsx:82` | grupo de codificación | Tarjeta con hover | Inputs y dos `PulsoButton` | sin medir | Baja |
| Procesamiento (Analítica) | `analitica-v2.css:66` sobre `features/analitica/panes/MultibaseTablasPane.tsx:149`, `:190` | `.analitica-control-card` | Tarjeta con `cursor: pointer` | Solo los `SwitchRow` internos (o nada, en `:149`) | sin medir | Media |
| Procesamiento (Analítica) | `analitica-v2.css:1605` sobre `MultibaseTablasPane.tsx:228` | `.analitica-switch-row` | Fila entera con hover | Solo el `Switch` (`:233`) | sin medir | Media |
| Procesamiento (Analítica) | `categorias/categorias.css:184` sobre `features/analitica/categorias/FilaDeCategoria.tsx:30` | fila de categoría | Fila con hover | Un `<button>` (`:38`) | sin medir | Media |
| Procesamiento (Analítica) | `dimensiones/dimensiones.css:568` sobre `dimensiones/steps/Step2_ListasEvaluativas.tsx:180` | fila de lista | Fila con hover | Botón y `PulsoSwitch` | sin medir | Baja |
| Procesamiento (Gráficos) | `laminas/selectores/selectores.css:241` sobre `TarjetaTipoGrafico.tsx:47` y `TarjetaTipoLamina.tsx:53` | tarjeta de tipo | Tarjeta con hover | `label > input` interno (`:54`); hay que medir si el `label` cubre la tarjeta | sin medir | Media |
| Procesamiento (Gráficos) | `estilo/estilo.css:685`, `estilo/coloresRespuestas.css:138`, `v2/styles/editor-v2.css:7538` sobre `BibliotecaLineas.tsx:49`, `ColoresRespuestas.tsx:178`, `IconosEditor.tsx:177` | tarjetas de biblioteca | Tarjeta con hover | Botones sueltos internos | sin medir | Baja |
| Material de campo | `correos/correosGuia.css:102`, `correos/correosCapa.css:104`, `:338` sobre `features/recopiladores/correos/CapaDeEdicion.tsx:506, 527, 677` | capas del editor de correo | Bloque con hover | Barra de botones interna | sin medir | Baja |
| Dashboard | `features/dashboard/theme/tokens.css:519` (`.dash-cardbox:hover` en la barra lateral) | 10 secciones de `DashboardSourceGate`, `BaseDatosTab`, `DimensionesTab`, `RelacionTab`, `ResumenTab` | Sección con hover | Controles internos | sin medir | Media |
| Formularios | `app/theme.css:14257` sobre `canvas/PreviewQuestionCard.tsx:41` | tarjeta de pregunta en el lienzo | Tarjeta con hover | Solo el input de vista previa | sin medir | Media |
| Formularios | `app/theme.css:14193` sobre `outline/OutlineRow.tsx:75`, `FilaAgrupada.tsx:40`, `SeccionEstructura.tsx:80` | fila del índice | Fila entera con cursor de mano | `div role="button"` interno (`.pulso-outline-body`) más un botón; medir si el cuerpo cubre la fila | sin medir | Media |

### C. `onClick` sin rol o sin foco (se clickea, no se alcanza con teclado)

Se excluyen backdrops de diálogo, `role="option"` dentro de un listbox con `aria-activedescendant` y los manejadores que solo hacen `stopPropagation`.

| Módulo | Archivo:línea | Componente | Qué se ve accionable | Qué es clicable | Cajas | Sev. |
|---|---|---|---|---|---|---|
| Monitoreo territorial | `features/monitoreo/profiles/territorial/avance/MapaTab.tsx:401, 424, 444, 459` | mapa de avance | Distritos, manzanas, áreas y puntos | `path`/`g` con `onClick`, sin rol ni `tabIndex` | sin medir | Media |
| Monitoreo territorial | `features/monitoreo/profiles/territorial/avance/ExploracionUmp.tsx:229` | exploración de UMP | Puntos de casos | `g onClick` sin rol ni foco | sin medir | Media |
| Hojas de ruta | `features/hojasRuta/mapa/muestra/MargenCurva.tsx:47` | curva de margen | La curva (elige n) | `svg role="img"` con `onClick`, sin foco | sin medir | Media |
| Material de campo | `features/recopiladores/correos/contactos/SelectorDeVariables.tsx:85` | variable de contactos | Fila entera | `div onClick` sin rol; el teclado va al `Switch` (deliberado) | sin medir | Baja |
| Procesamiento (Codificación) | `features/codificacion/codificar/FilaRespuesta.tsx:56` | fila de respuesta | Fila entera (arrastrable) | `li onClick` sin rol; teclado por el botón interno `:83` (deliberado) | sin medir | Baja |
| Procesamiento (Codificación) | `features/codificacion/tabla/FilaCodificar.tsx:39` | fila de la tabla | Fila | `div role="row" onClick` sin foco | sin medir | Baja |
| Procesamiento (Codificación) | `features/codificacion/PreguntasLanding.tsx:152` | lista de preguntas | Lista | `div onClick` delegado | sin medir | Baja |
| Procesamiento (Analítica) | `comparativos/TablaDelComparativo.tsx:137`, `datos/FilaDeVariable.tsx:59` | filas de tabla | Fila | `div role="row" onClick` sin foco | sin medir | Baja |
| Procesamiento (Gráficos) | `laminas/emparejado/TablaEmparejado.tsx:146` | tabla emparejada | Tabla | `div onClick` delegado sin rol | sin medir | Baja |
| Formularios | `shell/FormsLibrary.tsx:221`, `canvas-graph/LogicCanvas.tsx:1401`, `:1452`, `canvas-graph/GraphEdgeArrow.tsx:140` | biblioteca, indicador de zoom, minimapa, aristas | Bloques y aristas | `div`/`svg`/`g` con `onClick`, sin rol ni foco | sin medir | Media |
| Dashboard | `tabs/DimensionesTab/index.tsx:2506`, `IndicadorAssembly.tsx:625` | tarjeta FODA heredada, grupo del ensamblaje | Tarjeta | `div tabIndex` sin rol; `g onClick` sin rol | sin medir | Media |

### Conteo por módulo y severidad (sin Cálculo de muestra)

| Módulo | Alta | Media | Baja | Total |
|---|---|---|---|---|
| Toda la app (`.pulso-panel`) | 1 | 0 | 0 | 1 |
| Monitoreo (territorial, acreditación, telefónico) | 4 | 8 | 0 | 12 |
| Procesamiento (Carga, Validación, Codificación, Analítica, Gráficos) | 2 | 6 | 9 | 17 |
| Hojas de ruta | 0 | 1 | 0 | 1 |
| Material de campo | 0 | 0 | 2 | 2 |
| Home | 0 | 0 | 0 | 0 (medido en runtime) |
| Formularios | 0 | 7 | 0 | 7 |
| Dashboard | 0 | 2 | 0 | 2 |
| **Total** | **7** | **24** | **11** | **42** |

Cálculo de muestra (otra sesión, fuera del alcance de cambios, solo se anota): `universidad/marco/AulasFinalesCard.tsx:129` y `FacultadDecisionBloque.tsx:137, 271, 393, 515` son `section onClick` sin rol ni foco que contienen botones, inputs, `Switch` y un `<a>`; `universidad/criterios/TipoSesionPorFacultad.tsx` y `general/marcoPublico/PasoColumnas.tsx:66` con el mismo patrón. 15 hallazgos de hover y 5 de cursor en su CSS.

### Los diez más graves

Sin captura propia: la corrida runtime se cortó antes de llegar a estas vistas. Se marcan con la dirección para la próxima corrida.

1. `.pulso-panel:hover` eleva 138 paneles que no hacen nada (`app/theme.css:6622`). Toda la app.
2. `TarjetaDeFuente` con `<a>` y `<button>` dentro de un `role="button"` (`TarjetaDeFuente.tsx:55`). `monitoreo/telefonico/insumos`.
3. Su copia en acreditación (`AcreditacionMonitoreoPage.tsx:7755`). `monitoreo/acreditacion/insumos`.
4. `VariableSelect`: `<button>` dentro de `<button>` (`VariableSelect.tsx:145`). `procesamiento/analitica` (ponderación, notas al pie, numéricas).
5. `RuleNarrative` compacta con botón dentro de `role="button"` (`RuleNarrative.tsx:140`). `procesamiento/validacion`.
6. Tarjetas de fuente y de ruta territoriales con sombra de 44 px sobre formularios (`territorialProfile.css:11327`). `monitoreo/territorial/insumos` y `modelo`.
7. Tarjeta de requisito que sube 1 px y no lleva a nada; solo su botón y su enlace (`profilePage.css:13473`). `monitoreo/acreditacion` y `telefonico`.
8. `.analitica-switch-row` y `.analitica-control-card`: la fila se pinta y tiene mano, solo el interruptor responde (`MultibaseTablasPane.tsx:149, 190, 228`). `procesamiento/analitica`.
9. Mapa de avance territorial clicable sin teclado (`MapaTab.tsx:401-459`). `monitoreo/territorial/avance/mapa`.
10. Filas de Formularios con `tr onClick` y botón dentro (`TablaSecciones.tsx:145`, `VistaCuestionario.tsx:220`). `editor-xlsform`.

## Dirección

Fuentes leídas: `branding/identity.json` (`systems.motion`, `foundations.focus`), `branding/direccion-creativa-v3.md` (motion, economía del chrome), `frontend/src/app/tokens.css`, `app/movimiento.css`, `app/theme.css` (bloque "PulsoButton"), `components/PulsoButton.tsx`, `kit-buttons.css`, `kit-boton-quieto.css`, `RecentProjectCard.tsx`.

### (a) Primitiva canónica: `TarjetaAccionable`

Componente nuevo en `frontend/src/components/TarjetaAccionable.tsx` con su `tarjeta-accionable.css`, que generaliza lo que ya hacen `ModuleStatusCard` y `TarjetaDeCampana`:

- **Raíz no interactiva** (`article` o `li`) con `position: relative`. Dentro, **una sola acción principal**: un `<Link>` (navega) o un `<button>` (abre panel o elige) que lleva el título como texto accesible y se estira con `::after { content: ""; position: absolute; inset: 0; border-radius: inherit }`. Toda la caja es área de clic; el lector de pantalla oye un solo control con el nombre del destino.
- **Acciones secundarias** (menú "...", quitar, enlace externo) en una ranura `acciones` que se pinta con `position: relative; z-index: 1` por encima del `::after`. Nunca dentro del control principal. Así se resuelven sin anidar `TarjetaDeFuente`, `RuleNarrative` y la tarjeta de requisito.
- **Estados en la tarjeta, no en el texto**, con `:has()`, como ya hace el Home:
  - hover (solo bajo `@media (hover: hover) and (pointer: fine)`): borde a `--module-accent-border` y sombra `--pulso-shadow-med`; sin levantar más de `--mov-hover-lift` (1 px). Hoy conviven levantes de 1, 2, 3, 4, 6, 8 y 9 px.
  - presionado: `transform: scale(var(--mov-press-tarjeta))` (0.985) en `:has(> .principal:active)`.
  - foco: `outline: var(--mov-foco); outline-offset: 2px` en `:has(.principal:focus-visible)`; el control principal no dibuja anillo propio.
  - deshabilitado o archivado: sin hover, sin mano, `--pulso-surface-2`.
  - seleccionada: `aria-current` o `aria-pressed` en el control principal; fondo `--module-accent-soft`.
  - `prefers-reduced-motion`: sin `transform`, cambio de color inmediato.
- **Variante fila** (`TarjetaAccionable variante="fila"`) para listas densas: mismo estirado, hover solo de fondo `--pulso-surface-2`, sin sombra.
- **Regla de superficie**: lo que no tiene acción principal no lleva hover que eleve ni `cursor: pointer`. `Panel` deja de tener hover; la elevación queda reservada a la tarjeta accionable.

### (b) Jerarquía de botones

`PulsoButton` ya tiene casi todo. Falta cerrarlo y migrar los 2.289 `<button>` crudos con estilo propio (contra 1.206 `PulsoButton` y 9 `PulsoButtonEnlace`), que es de donde sale la sensación "clunky": cada módulo pinta su borde, su radio y su sombra.

| Nivel | Variante | Reposo | Hover | Presionado | Foco | Deshabilitado |
|---|---|---|---|---|---|---|
| Primario (uno por superficie) | `primary` | relleno `--pulso-button-accent`, texto blanco, sin sombra | `--pulso-button-accent-strong` | `scale(--mov-press)` 0.97, `--motion-dur-press` 120 ms | `--mov-foco`, offset 2 px | `--pulso-surface-3`, `--pulso-text-faint`, borde, `not-allowed` |
| Secundario | `secondary` | `--pulso-surface`, borde acento al 32 %, texto acento | fondo `--pulso-button-accent-soft` al 72 %, borde `--pulso-button-accent-border` | igual | igual | igual |
| Terciario | `ghost` y `link` | sin caja | caja suave del acento | igual | igual | texto `--pulso-text-faint` |
| Ícono | `icon` (`tone="quiet"` por defecto) | sin caja, 28 px a la vista y 32 px al puntero | `--pulso-surface-3` | igual | igual | igual |
| Peligro | `danger` / `confirm` | contorno `--pulso-danger-solid`; relleno solo en la confirmación final | 8 % de rojo | igual | anillo rojo | igual |

Lo que falta para que se sienta sofisticado:

1. **Una sola altura de control**: hoy `--pulso-control-height-sm` y `-md` valen 28 px los dos; `lg` es 36. Definir `md` en 32 para acciones de cuerpo y dejar 28 para barras densas da el aire que hoy falta.
2. **Transiciones con nombre**: color y borde en `--motion-dur-fast` 160 ms con `--motion-ease-out`; presión en `--motion-dur-press` 120 ms. Nada de `ease` suelto ni de `120ms ease` en línea (lo usa `VariableSelect`).
3. **Hover sin salto**: los botones no se levantan (ya lo fija `kit-buttons.css`); las tarjetas, 1 px como máximo.
4. **Flecha de destino** (`nav`) como único gesto de movimiento al pasar (2 px), que ya existe.
5. **Sin bordes de adorno** alrededor de un texto clicable dentro de una tarjeta: si el bloque es la acción, el bloque es el botón (a); si no, el texto es un `link` sin caja.
6. **Migración por módulo** a `PulsoButton` de los botones crudos con clase propia, empezando por los de las tablas de arriba.

### (c) Contrato automático

Dos piezas, cada una con su caso rojo identificado.

1. **Vitest que escanea el árbol**: `frontend/src/components/tarjetaAccionable.contract.test.ts`, con el AST de TypeScript (mismo esquema que `enlacesDelKit.contract.test.ts`, centinela de más de 500 archivos para no quedar verde por ausencia). Tres reglas:
   - R1, sin anidar: ningún interactivo (`button`, `a`, `input`, `select`, `textarea`, `summary`, `*Button`, `Link`, `Switch`, `role` de control, `onClick`) dentro de otro (`button`, `a`, `summary`, `role="button"`, elemento con `onClick` real). Excepciones: `label > input` y `select > option`. Caso rojo: `features/analitica/VariableSelect.tsx:182` (`button` dentro de `button` en `:145`); también `TarjetaDeFuente.tsx:92`, `RuleNarrative.tsx:225`, `RuleWizard.tsx:1720`.
   - R2, clic con teclado: todo `onClick` en un elemento no nativo lleva `role` y `tabIndex`, salvo `role="option"` dentro de listbox, backdrops (`role="presentation"`) y manejadores que solo hacen `stopPropagation`. Un clic delegado deliberado se declara con `data-clic-delegado="<motivo>"`. Caso rojo: `features/xlsformEditor/resumen/TablaSecciones.tsx:145`; también `MapaTab.tsx:424`.
   - R3, sin falsa promesa: una clase CSS cuyo `:hover` cambia `transform`, `box-shadow` o `border-color`, o que lleva `cursor: pointer`, solo puede ir en un elemento interactivo, en una `TarjetaAccionable` o en un contenedor que tenga un `::after` estirado. Caso rojo: `.pulso-panel:hover` (`app/theme.css:6622`) sobre `components/Panel.tsx`; también `.mon-acr-requirement-card:hover` (`profilePage.css:13473`). Lo existente entra como línea base que solo puede bajar (ratchet), igual que otros contratos del kit.
   Se agrega a la lista de transversales de `scripts/gate-front.mjs` porque escanea todo el árbol.
2. **Regla del `ui-quick-check`** (`--require-tarjetas` o dentro de `--require-geometry`): el detector usado en esta revisión (`/private/tmp/claude-501/-Users-gonzaloalmendariz-repos-Pulso-prosecnur-app/85119400-e9a6-4070-b430-777ea09a4d33/scratchpad/qa/detector.js`) produce `clickTargetIssues` con cinco tipos: `interactivo-anidado`, `onclick-sin-rol-o-foco`, `hover-contenedor-no-accionable` (contenedor con regla `:hover` que pinta, sin acción propia, con 1 a 3 interactivos que suman menos del 60 % de su área), `cursor-sin-accion` y `tarjeta-con-area-chica` (tarjeta con borde o sombra y radio, un solo interactivo con menos del 45 % del área y señal de tarjeta: nombre `card|tarjeta|fila|item`, título dentro del interactivo o flecha). Con `--fail-on-issues` falla. Caso rojo esperado: `/monitoreo?modo=telefonico&seccion=insumos` (`TarjetaDeFuente`); caso verde ya medido: Home de `territorial_cuotas` con 0 hallazgos.

## Plan

Cuatro fases, en orden. Cada fila de "Estado por fila" lleva su fase.

| Fase | Qué | Estado |
|---|---|---|
| F1 | Primitiva `TarjetaAccionable` y contrato R1, R2, R3 con línea base | Hecho (9085f8497); rojo contra HEAD visto en la tanda 2 |
| F2 | Los 7 de severidad alta (A1 a A4, B1 a B3) | Hechos en código; capturas de después pendientes |
| F3 | Medios, por módulo | Hechos en código salvo C3 (otra sesión); capturas de después pendientes |
| F4 | Leves y jerarquía de botones | Leves hechos o conformes; jerarquía conservadora (token `accion`); migración de botones crudos fuera de alcance |

### Archivos de la tanda 1 (commiteados en 9085f8497)

| Archivo | Cambio | Tests | Falta verificar |
|---|---|---|---|
| `frontend/src/components/TarjetaAccionable.tsx` (nuevo) | Primitiva | `TarjetaAccionable.test.tsx` verde | Captura de una tarjeta real con hover, foco y presión |
| `frontend/src/components/tarjeta-accionable.css` (nuevo) | Estados con `:has()`, variante fila | idem | idem |
| `frontend/src/components/TarjetaAccionable.test.tsx` (nuevo) | Test de la primitiva | verde | |
| `frontend/src/components/tarjetaAccionable.contract.test.ts` (nuevo) | Contrato R1, R2, R3 | verde | Rojo contra HEAD |
| `frontend/src/components/tarjetaAccionable.lineaBase.json` (nuevo) | Línea base | verde | |
| `scripts/gate-front.mjs` | Contrato en `TRANSVERSALES` | vigía `gateFrontTransversales.test.mjs` verde | `make gate-front` de un área |
| `frontend/src/app/theme.css` | Sin hover en `.pulso-panel` (B1) | contratos de `app/` verdes | Captura de después de un panel |
| `frontend/src/features/analitica/VariableSelect.tsx` | Limpiar como hermano (A1); transiciones con nombre | typecheck | Captura con una variable elegida (notas al pie o numéricas) |
| `frontend/src/features/analitica/analitica-v2.css` | Mano y hover solo en `label` (B14, B15) | contratos verdes | Captura de Multibase (sin fixture en `acnur_acg`) |
| `frontend/src/features/analitica/panes/MultibaseTablasPane.tsx` | Fila de interruptor como `label` (B15) | typecheck | idem |
| `frontend/src/features/analitica/categorias/categorias.css` | Sin hover en la fila (B16) | | Captura de Orden |
| `frontend/src/features/carga/carga-v2.css` | Sin hover en la tarjeta de subida (B10) | | Captura de Carga |
| `frontend/src/features/dashboard/theme/tokens.css` | Sin hover en la barra lateral (B21) | | Captura del Dashboard |
| `frontend/src/features/monitoreo/monitoreo.css` | KPI de cobertura sin hover (B6) | `--audit` verde | Captura territorial |
| `frontend/src/features/monitoreo/profiles/territorial/territorialProfile.css` | Sin hover en tarjetas (B2, B4, B5) | `--audit` verde | Captura territorial |
| `frontend/src/features/monitoreo/profiles/acreditacion/AcreditacionMonitoreoPage.tsx` | Copia borrada, importa la compartida (A3) | typecheck, `--audit` verde | Proyecto con canal telefónico en acreditación |
| `frontend/src/features/monitoreo/profiles/telefonico/insumos/TarjetaDeFuente.tsx` | Acción estirada con `onSelect`; "Cambiar conexión" con `PulsoButton` ghost (A2) | `clavesSinRotulo.test.tsx` verde | Captura de después de Insumos > Llave |
| `frontend/src/features/monitoreo/profiles/telefonico/telefonicoProfile.css` | Píldora de "Cambiar conexión" reducida a colocación | | idem |
| `frontend/src/features/validacion/components/RuleNarrative.tsx` | Variante compacta con `TarjetaAccionable` (A4) | typecheck | Sin consumidores hoy |
| `docs/qa/checklist-botones-contenedor-2026-11-15.md` | Este plan | | |

Revertido a HEAD: `frontend/src/features/monitoreo/profiles/profilePage.css` (B3, B7, B8 y las reglas muertas de `.mon-phone-source-slot.is-clickable`).

### Evidencia tomada antes de la pausa

Capturas de antes (HEAD `dfa1ef08e`, Vite sobre una copia exportada, misma API), en `/private/tmp/claude-501/-Users-gonzaloalmendariz-repos-Pulso-prosecnur-app/85119400-e9a6-4070-b430-777ea09a4d33/scratchpad/qa/b2/`: `antes_tel/` (`ACNUR_PDM.pulso`, Insumos > Llave y Fuentes), `antes_acg/` (`acnur_acg`, Ponderación, Datos, Reglas) y `antes_acr/` (`acrconta`, Insumos > Fuentes), cada una a 1440x1000 y 1024x600, con `resultados.json` (detector y medida por rejilla). No hay capturas de después.

## Implementación, tanda 1 (2026-11-15)

### Primitiva

`frontend/src/components/TarjetaAccionable.tsx` y `tarjeta-accionable.css`. Raíz no interactiva (`article`, `li`, `div` o `section`); `AccionPrincipal` es `<button>`, `<Link to>` o `<a href>` según sus props, sin caja propia, con `::after { position: absolute; inset: 0 }` que cubre la tarjeta. Las secundarias van en la ranura `acciones` o con la clase `TARJETA_SECUNDARIA` (`position: relative; z-index: 1`), siempre como hermanas. Estados en la tarjeta con `:has()`: hover (borde `--module-accent-border`, sombra `--pulso-shadow-med`, levante `--mov-hover-lift` de 1 px, solo bajo `(hover: hover) and (pointer: fine)`), presión `scale(var(--mov-press-tarjeta))`, foco `outline: var(--mov-foco)` con offset 2 px, `is-seleccionada` (acento suave), `is-deshabilitada` (sin hover ni mano) y `prefers-reduced-motion` sin `transform`. Variante `fila`: mismo estirado, hover solo de fondo `--pulso-surface-2`, sin sombra. Transiciones con nombre: color, borde y sombra en `--motion-dur-fast` (160 ms), presión en `--motion-dur-press` (120 ms). `ModuleStatusCard`, `TarjetaDeCampana` y `RecentProjectCard` no se tocaron.

### Contrato

`frontend/src/components/tarjetaAccionable.contract.test.ts`, registrado en `TRANSVERSALES` de `scripts/gate-front.mjs` (el vigía `scripts/tests/gateFrontTransversales.test.mjs` lo detecta solo, porque usa `readSources`). Tres reglas sobre el AST de los `.tsx` de `src/` y las hojas `.css`:

- R1, sin anidar. Caso rojo sintético: `<button>` dentro de `<button>` y `<a href>` dentro de `article role="button"` (verde para `label > input`, `select > option` y el `icon={<X/>}` de un `PulsoButton`).
- R2, clic con teclado: `onClick` real en un no nativo exige `role` y `tabIndex`; `data-clic-delegado="<motivo>"` declara un clic delegado. Caso rojo sintético: `tr onClick` sin rol y `div role="button"` sin `tabIndex` (verde para `stopPropagation`, `role="presentation"` y el delegado declarado).
- R3, sin falsa promesa: clase cuyo `:hover` cambia `transform`, `box-shadow` o `border-color`, o que lleva `cursor: pointer`, en un elemento sin acción ni acción estirada dentro. Exige todas las clases del compuesto (`.a.b:hover` solo cuenta donde están `a` y `b`) y respeta lo calificado por etiqueta (`label.x`, `button.x`). Caso rojo sintético: un panel con hover que eleva y una fila con mano sin acción (verde para la tarjeta con `::after` estirado y para `AccionPrincipal`).
- Línea base por archivo y regla en `tarjetaAccionable.lineaBase.json`: solo puede bajar; un archivo nuevo entra en cero. Centinelas: más de 500 `.tsx`, más de 200 hojas y más de 300 promesas leídas.

Línea base inicial (árbol en pausa): R1 26 hallazgos en 12 archivos, R2 35 en 27, R3 119 en 87. Ninguno en `VariableSelect.tsx`, `RuleNarrative.tsx` ni `components/Panel.tsx`. Casos rojos sintéticos: los tres en verde por detectar lo que deben (`vitest`, 2026-11-15). Rojo del árbol: la primera corrida con línea base vacía listó cada hallazgo y falló, como se esperaba. **Pendiente**: correr el contrato contra HEAD con esta línea base para ver el rojo exacto de los casos corregidos.

### Estado por fila (las 46: 42 del inventario y 4 de Cálculo de muestra)

Leyenda: **Cerrado** (corregido y comprobado como se dice), **Conforme** (revisado: no era defecto), **Otra sesión** (vive en una carpeta de otra sesión activa; no se tocó). Estado al 2026-11-16, tanda 2. "Contrato" quiere decir que la fila del archivo bajó en `tarjetaAccionable.lineaBase.json` y que el contrato con esa línea base se pone rojo contra el código anterior (ver "Implementación, tanda 2").

| # | Fila | Sev. | Estado | Cómo se comprobó |
|---|---|---|---|---|
| A1 | Analítica, `VariableSelect` (botón dentro de botón) | Alta | Cerrado en código (tanda 1, 9085f8497); capturas de después pendientes | R1 sin hallazgo en `VariableSelect.tsx`. Ponderación de `acnur_acg` no pinta el botón de limpiar (ponderación apagada): C5 categoría 2 |
| A2 | Monitoreo telefónico, `TarjetaDeFuente` | Alta | Cerrado en código; capturas de después pendientes | Tanda 1: acción estirada y secundarias hermanas. Tanda 2: R3 del archivo 1 a 0 al borrar las reglas muertas `.mon-phone-source-slot.is-clickable` |
| A3 | Monitoreo acreditación, copia de la tarjeta | Alta | Cerrado | Copia borrada en 9085f8497. Tanda 2: `TelefonicoSubsanacionGuia.test.ts` seguía leyendo la copia y quedó rojo desde 9085f8497 (2 tests); ahora lee la tarjeta compartida y exige el import |
| A4 | Validación, `RuleNarrative` compacta | Alta | Cerrado (sin consumidores) | `TarjetaAccionable` en la variante compacta; hoy solo se monta `variant="hero"` |
| A5 | Formularios, `RuleWizard` (`summary` con botón) | Media | Cerrado en código; capturas de después pendientes | "Restablecer" sale del `summary` y va como hermano absoluto sobre su esquina. Contrato R1 1 a 0 |
| A6 | Formularios, `GraphNodeCard` | Media | Cerrado en código; capturas de después pendientes | El título es `AccionPrincipal` estirada sobre la cabecera del nodo; el chevron va encima (`TARJETA_SECUNDARIA`, `data-graph-chevron`) y el arrastre solo se excluye en el chevron. Foco en la cabecera. Contrato R1 1 a 0, R2 1 a 0, R3 2 a 1 (queda el `g` arrastrable con hover, que sí es accionable por arrastre) |
| A7 | Formularios, `TablaSecciones` (`tr onClick`) | Media | Cerrado en código; capturas de después pendientes | Sin `onClick` en el `tr`: el `::after` del botón de la sección cubre la fila (`tr` posicionado), foco en la fila. Contrato R1 y R2 1 a 0; reintroducir el archivo de HEAD lo pone rojo (R1 148, R2 145) |
| A8 | Formularios, `VistaCuestionario` (`tr onClick`) | Media | Cerrado en código; capturas de después pendientes | Igual que A7 en la matriz; las marcas de la escala sin eventos de puntero. Contrato R1 y R2 1 a 0 |
| B1 | Toda la app, `.pulso-panel:hover` | Alta | Cerrado en código (tanda 1); capturas de después pendientes | Regla quitada de `app/theme.css` |
| B2 | Monitoreo territorial, tarjetas de fuente, tabla, mapa y contexto | Alta | Cerrado en código (tanda 1); capturas de después pendientes | Hover quitado en 9085f8497 |
| B3 | Monitoreo acreditación y telefónico, tarjeta de requisito | Alta | Cerrado en código; capturas de después pendientes | Hover quitado de `profilePage.css` con `SNAPSHOT_HOVER_SIN_GUARDA` bajado a la vez (3 a 1, autorizado). `AcreditacionSourceRequirementCard` sigue sin montarse (código muerto, no se borra sin confirmación) |
| B4 | Monitoreo territorial, ítem de acordeón de ruta | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B5 | Monitoreo territorial, `.mon-territorial-geo-district-trigger` | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B6 | Monitoreo territorial, KPI de cobertura | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B7 | Monitoreo, `.mon-sm-result` | Media | Cerrado en código; capturas de después pendientes | Hover quitado de `profilePage.css` |
| B8 | Monitoreo, `.mon-source-item` | Media | Cerrado en código; capturas de después pendientes | Hover quitado de `profilePage.css` |
| B9 | Monitoreo, actor del modelo | Media | Cerrado en código; capturas de después pendientes | Los dos hover de `.mon-acr-model-actor` (`profilePage.css`) y su anulación en `modeloOperativo.css` quitados. R3 de los dos page-files 6 a 1 (con B3, B7 y B8) |
| B10 | Carga, `TarjetaSubida` | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B11 | Carga, fila de base | Baja | Cerrado en código; capturas de después pendientes | Hover de `.pulso-base-row` quitado de `carga-v2.css`. Contrato R3 1 a 0 |
| B12 | Codificación, `FilaUnidad` | Media | Conforme | El botón de la fila ocupa la fila entera por grid |
| B13 | Codificación, `GrupoCodificacionCard` | Baja | Cerrado en código; capturas de después pendientes | Hover de `.pulso-cv2-grupo` quitado. Contrato R3 1 a 0 |
| B14 | Analítica, `.analitica-control-card` | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B15 | Analítica, `.analitica-switch-row` | Media | Cerrado en código (tanda 1); capturas de después pendientes | Multibase sin fixture en `acnur_acg` (C5 categoría 2) |
| B16 | Analítica, fila de categoría | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B17 | Analítica, fila de lista evaluativa | Baja | Cerrado en código; capturas de después pendientes | La fila entera elige la lista (`::after` del botón), el interruptor queda encima, foco en la fila |
| B18 | Gráficos, tarjetas de tipo | Media | Cerrado en código; capturas de después pendientes | El `::after` de la etiqueta cubre el relleno de la tarjeta; versiones y "Comparar" encima; hover solo con la etiqueta bajo el puntero. Contrato R3 1 a 0 en los dos archivos |
| B19 | Gráficos, tarjetas de biblioteca | Baja | Cerrado en código; capturas de después pendientes | Sin hover en la tarjeta de línea y en la de ícono; la fila de paleta se pinta solo con su cabecera (que la llena) bajo el puntero. Contrato R3 1 a 0 en los tres archivos |
| B20 | Material de campo, capas del editor de correo | Baja | Conforme | El botón de cada zona llena su marco (`inset: 0`) y el hueco es una línea con su botón: el hover revela un control real. Quedan 2 R3 en línea base como falso positivo |
| B21 | Dashboard, `.dash-cardbox:hover` | Media | Cerrado en código (tanda 1); capturas de después pendientes | |
| B22 | Formularios, `PreviewQuestionCard` | Media | Cerrado en código; capturas de después pendientes | Hover quitado de `theme.css` y `xf-canvas.css` (la tarjeta solo se monta en Carga, no es accionable). Contrato R3 1 a 0 |
| B23 | Formularios, fila del índice | Media | Cerrado en código; capturas de después pendientes | El cuerpo (`role="button"`) estira su área sobre la fila; asa, riel y "Diseño" encima; foco en la fila (`estructura.css`). Contrato R3 1 a 0 en `OutlineRow`, `FilaAgrupada` y `SeccionEstructura` |
| C1 | Monitoreo territorial, `MapaTab` | Media | Otra sesión (resuelto allí) | La otra sesión retiró Mapa y UMP de Avance territorial (`ecf6ca098`); el contrato ya no ve el archivo |
| C2 | Monitoreo territorial, `ExploracionUmp` | Media | Otra sesión (resuelto allí) | Mismo commit `ecf6ca098` |
| C3 | Hojas de ruta, `MargenCurva` | Media | Otra sesión | `hojasRuta/mapa/` es de otra sesión activa; sigue en línea base R2 |
| C4 | Material de campo, `SelectorDeVariables` | Baja | Cerrado en código; capturas de después pendientes | Clic delegado declarado (`data-clic-delegado`); de paso, "·" a coma en su detalle. Contrato R1 y R2 1 a 0 |
| C5 | Codificación, `FilaRespuesta` | Baja | Cerrado en código; capturas de después pendientes | Clic delegado declarado (la fila elige con Mayús o Cmd; el teclado entra por el botón). Contrato R1 2 a 0, R2 1 a 0 |
| C6 | Codificación, `FilaCodificar` | Baja | Cerrado en código; capturas de después pendientes | Clic delegado declarado (con teclado, las flechas del campo de código cambian de fila). Contrato R2 y R3 1 a 0 |
| C7 | Codificación, `PreguntasLanding` | Baja | Cerrado en código; capturas de después pendientes | Clic delegado declarado. Contrato R2 1 a 0 |
| C8 | Analítica, `TablaDelComparativo` y `FilaDeVariable` | Baja | Cerrado en código; capturas de después pendientes | Clic delegado declarado; teclado por el botón de cada fila. Contrato R2 1 a 0 en los dos; R3 2 a 1 y 1 a 0 |
| C9 | Gráficos, `TablaEmparejado` | Baja | Cerrado en código; capturas de después pendientes | Clic delegado declarado. Contrato R2 1 a 0 |
| C10 | Formularios, biblioteca, zoom, minimapa y aristas | Media | Cerrado en código; capturas de después pendientes | Zoom pasa a `<button>`; minimapa `role="img"` con delegado; arista clicable con `role="button"`, `tabIndex`, Enter y Espacio, `aria-pressed`; biblioteca con delegado. Contrato R2 3 a 1 en `LogicCanvas` y 1 a 0 en los otros dos |
| C11 | Dashboard, FODA heredada y ensamblaje | Media | Cerrado en código; capturas de después pendientes | La tarjeta FODA lleva `role="button"`; el fondo del ensamblaje declara su clic delegado. Contrato R1 y R2 1 a 0 |
| CM1 | Cálculo de muestra, `AulasFinalesCard` | Alta | Otra sesión | `calcMuestra/` excluido; sigue en línea base |
| CM2 | Cálculo de muestra, `FacultadDecisionBloque` | Alta | Otra sesión | Ídem |
| CM3 | Cálculo de muestra, `TipoSesionPorFacultad` | Media | Otra sesión | Ídem |
| CM4 | Cálculo de muestra, `PasoColumnas` | Media | Otra sesión | Ídem |

### Altura de control: decidido conservador (tanda 2)

`--pulso-control-height-md` sigue en 28 (lo usan la regla global de `button`, campos y cabeceras de panel). Token nuevo `--pulso-control-height-accion: 32px` y `PulsoButton size="accion"` para la acción de cuerpo (tarjeta, vacío, pie de panel) sin un campo de 28 al lado. Se pide a mano; ninguna superficie lo adoptó todavía. La regla global de `button` pasa sus transiciones de `ease` a `--motion-ease-out` (160 ms color y borde, 120 ms presión).

## Implementación, tanda 2 (2026-11-16)

- Contrato: `data-clic-delegado` declara que el elemento no es un control propio. R1 no lo cuenta como contenedor interactivo; R3 lo trata como elemento con acción (caso sintético verde: `svg` delegado con un `g role="button"` dentro). Se agregó el ratchet que falta: la línea base no guarda conteos que ya bajaron.
- Línea base bajada a lo medido: R1 26 a 18 (12 a 5 archivos), R2 30 a 14 (25 a 11), R3 119 a 92 (87 a 72). Ningún archivo subió.
- Rojo contra el código anterior: el contrato nuevo con esta línea base sobre el `frontend/` de `5bc8ef80f` falla con 43 excesos por archivo y regla (los de la tabla de arriba, más `MapaTab` y `ExploracionUmp`, que la otra sesión retiró después), y `microinteracciones` falla con `profilePage.css: 1 → 3`. Caso reintroducido: el árbol actual con `TablaSecciones.tsx` de HEAD pone el contrato rojo con exactamente R1 `148: button dentro de tr:145` y R2 `145: tr con onClick sin role sin tabIndex`.
- `SNAPSHOT_HOVER_SIN_GUARDA` de `profilePage.css` 3 a 1 (autorizado, con comentario).
- Tests que se arreglaron por el camino: `TelefonicoSubsanacionGuia.test.ts` estaba rojo desde 9085f8497 (leía la copia borrada de la tarjeta en Acreditación); `VistaComparar.test.tsx` esperaba comillas curvas en el rótulo de Comparar, que pasa a rectas.
- Evidencia: `tsc --noEmit` rc 0; `make gate-front` rc 0 en xlsformEditor, analitica, codificacion, dashboard, carga y recopiladores; graficos y monitoreo rc 2 con un rojo cada uno (los dos tests de arriba), corregidos y verificados con vitest focal (4 archivos, 36 tests verdes) y tsc rc 0 de nuevo; `revisar-redaccion` sin hallazgos en lo tocado; `sync-agentic-os --audit` rc 0 (`tokens.css` congelado: el token entra sin crecer el archivo).

## Pendiente

- Capturas de después en 1440x1000 y 1024x600 con el detector de área de clic (pipeline listo en el scratchpad de la sesión, `cap/pipeline.sh`): Monitoreo telefónico Insumos, Carga, Analítica (Datos, Ponderación, Dimensiones), Validación Reglas y Formularios (Constructor, Resumen, Cuestionario, Lógica). Sin ellas, ninguna fila "Cerrado en código" está vista.
- Adoptar `PulsoButton size="accion"` donde corresponda, con su captura.
- Correr el detector sobre el manifiesto completo de `territorial_cuotas` (Monitoreo territorial, Hojas de ruta, Material de campo) y de `acnur_acg` (Procesamiento) en 1440x1000 y 1024x600, con la máquina bajo carga 18, y llenar la columna "Cajas" (px del contenedor y del interactivo) y las capturas de los diez más graves.
- Telefónico y acreditación no tienen proyecto de referencia cargado en esta revisión (`acrconta` cubre acreditación).
- Fuera de alcance, visto de paso en la captura del Home: el aviso "Terminando preparación" tapa los botones del pie a 1440x1000.
