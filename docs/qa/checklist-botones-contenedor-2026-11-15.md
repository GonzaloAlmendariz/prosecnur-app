# Checklist: botones que no engloban su contenedor

Versión 1, 2026-11-15
Estado: abierto (inventario y dirección; nada implementado)

Pedido de Gonzalo: "muchas veces los botones que tú creas no engloban al contenedor. O sea, yo puedo tener un contenedor donde todo el contenedor es un botón, pero en vez de poner todo el contenedor como botón, pones solo el texto como botón y pones un borde medio raro. Entonces, a veces uno aprieta intuitivamente en el bloque o el contenedor pensando de que va a llevarlo a algún sitio y resulta que no lo lleva a ninguna parte... Y se ve raro, se ve clunky, se ve poco sofisticado. Y creo que en realidad eso es algo que aplica a varias cosas." Pidió además botones "más sofisticados y elegantes respetando la identidad de la marca".

## Ítems

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Inventario de contenedores que se ven accionables y no lo son (o solo lo es un texto interno) | este documento, sección "Inventario" | Hecho en estático; runtime parcial (solo Home medido, ver "Cómo se midió") |
| 2 | Inventario de interactivos anidados dentro de otro interactivo | sección "Inventario", tipo A | Hecho en estático |
| 3 | Inventario de contenedores con onClick sin rol ni foco | sección "Inventario", tipo C | Hecho en estático |
| 4 | Medir área de clic contra caja visible (px) | runtime, `getBoundingClientRect` | Pendiente: la corrida se abortó por carga de máquina (41 a 82); solo Home quedó medido |
| 5 | Primitiva canónica de "tarjeta accionable" | sección "Dirección", (a) | Propuesta, sin implementar |
| 6 | Jerarquía de botones y acabado sofisticado | sección "Dirección", (b) | Propuesta, sin implementar |
| 7 | Contrato automático con su caso rojo | sección "Contrato", (c) | Diseñado, sin implementar |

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

## Pendiente

- Correr el detector sobre el manifiesto completo de `territorial_cuotas` (Monitoreo territorial, Hojas de ruta, Material de campo) y de `acnur_acg` (Procesamiento) en 1440x1000 y 1024x600, con la máquina bajo carga 18, y llenar la columna "Cajas" (px del contenedor y del interactivo) y las capturas de los diez más graves.
- Telefónico y acreditación no tienen proyecto de referencia cargado en esta revisión (`acrconta` cubre acreditación).
- Fuera de alcance, visto de paso en la captura del Home: el aviso "Terminando preparación" tapa los botones del pie a 1440x1000.
