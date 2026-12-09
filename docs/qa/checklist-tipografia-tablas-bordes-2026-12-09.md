# Checklist: tipografía, tablas, bordes y diálogos (2026-12-09)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-09
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Fuente: medidas finas de la auditoría estética del 9 dic 2026 (A1 a A18, B1 a B18). Medición: texto cuyo tamaño y peso
coinciden con un rol de `app/tipografia.css`, y tarjetas con radio de token (10, 14, 16, 20), en 12 recorridos a
1440x900. Meta: 80 % del texto en rol y 95 % de tarjetas con radio de token en todos los recorridos.

| N.° | Ítem | Dónde vive | Estado |
|---|---|---|---|
| A1 | Título de pestaña único (18/700) | `components/kit-tab-heading.css` | Lo hace el hilo de identidad (PR 40) |
| A2 | Antetítulo de cabecera en 11/600 | `components/kit-tab-heading.css` | Lo hace el hilo de identidad (PR 40) |
| A3 | Alto y sangría de la cabecera de pestaña | `components/kit-tab-heading.css` | Bloqueado: la cabecera la reescribe el PR 40 (hilo de identidad); se hace tras su merge |
| A4 | Un solo borde derecho del contenido | módulos | Bloqueado: la diferencia de 15 px en Material (1383 contra 1398) es la barra de scroll vertical de `.rec-tab-panel`; el canal de scroll lo cambia el PR 40. Se vuelve a medir tras su merge |
| A5 | Título de tarjeta en dos niveles | kit y módulos | Hecho en el kit: roles nuevos "tarjeta" 14/700 y subtítulo 13/600 para el bloque interno; `.pulso-panel-title` pasa a tarjeta. Las hojas de los PR 38, 39, 41, 42 y 43 se pasan tras sus merges (listas en la auditoría) |
| A6 | Cabecera de tabla en el rol antetítulo | `components/kit-table.css` y tablas propias | Kit ya en 11/600 y 32 px. Tablas propias fuera de PR abiertos pasadas a 11/600; las de Monitoreo (10/700) y Material viven en los PR 42 y 39: tras sus merges |
| A7 | Fila de tabla de 36 o 48 px | kit y módulos | Kit ya usa `--pulso-density-row` (36, 30 compacta). Las tablas propias de alto distinto viven en hojas de los PR de módulo; pendiente tras sus merges |
| A8 | Nota usada como cuerpo pasa a cuerpo | módulos | Hecho fuera de los PR abiertos (11.5/400 a 11.5/500 o 13/400 según el contexto medido); resto tras merges |
| A9 | Nada por debajo de 10 px ni entre 10 y 11 | módulos | Hecho fuera de los PR abiertos. Se deja la ficha de pregunta de `components/procesamiento` (0.92 em): escala con la línea que la contiene a propósito |
| A10 | 12 y 12.5 px repartidos en la escala | módulos | Hecho: 12 es el rol "control" (botones, selects, segmentados); 12.5 pasa a control o cuerpo. Píldoras de sección 12.5/700 a 13/600; barras del editor XLSForm y de Gráficos, acciones de la fuente de Analítica y chip de selección al rol control. Se deja el botón sin clase de theme.css (13 con peso de control): cambiarlo mueve todos los botones sin estilo de la app |
| A11 | Pesos 650 y pares sueltos fuera | módulos | Hecho fuera de los PR abiertos; resto tras merges |
| A12 | Radios de tarjeta 14, 16 y 10 | módulos | Hecho en 125 hojas. Quedan: maquetas impresas de Material (PR 39), el tema propio del Dashboard publicado (`--tb-radio`, a propósito) Después: 486 radios más en theme.css, lobby, dock de módulos, selector de proyecto, estados, esqueleto y entregables (el PR 40 solo agrega dos bloques sin radio en esas hojas) |
| A13 | Radios de botón 8, 10 y 999 | módulos | Hecho: 5, 6 y 7 px pasan a `--pulso-control-radius` (8) |
| A14 | Altos de campo 28 y 36 | módulos | Pendiente tras merges: los altos de 30, 31 y 32 px viven en Formularios y Monitoreo (PR 43 y 42) |
| A15 | Interruptor único | kit | Hecho: 36 por 20 con zona de clic de 28 px; el de Analítica se pasa tras el PR 41 |
| A16 | Zona de clic mínima de 24 px | todos | Hecho en el enlace del kit, el control del chip, el código de caso de Discrepancias y el enlace del editor de fichas (pseudo-elemento, sin mover el dibujo). El interruptor de 36 por 20 recibe el clic en 28 px de alto con un pseudo-elemento (R31 de la pasada 4 mide la caja, no la zona). Asas de arrastre y botones de los PR abiertos tras sus merges |
| A17 | Contraste mínimo 4.5 | tokens y módulos | Hecho: `--pulso-text-faint` #5f6a7b y `--pulso-accent-steel` #416eb2. Lila de Formularios en el PR 40. El verde de Material y el azul del Dashboard solo bajan de 4.5 sobre su propio tinte: son colores de módulo y no se tocan |
| A18 | Relleno de tarjeta 16 y 12 | módulos | Pendiente tras merges: 16/18 está en Material (PR 39) y 12/14 en Formularios (PR 43) |
| B1 | Un solo botón de cierre | `components/Dialog.tsx` | Hecho: la "X en círculo" era la X del kit con el anillo de foco, porque el foco caía en ella al abrir (B2) |
| B2 | Foco inicial al primer campo, no a la X | `components/Dialog.tsx` | Hecho, con prueba (`Dialog.focoInicial.test.tsx`) |
| B3 | Una cabecera de diálogo | `components/Dialog.tsx` | Hecho: recuadro de ícono solo con pasos o en tono aviso o peligro. Decisión de Gonzalo (09-12 13:06 UTC): "Solo en asistentes de pasos" |
| B4 | Pie común | kit y módulos | El kit ya lo da (`footer` y `footerHint`). Los diálogos de Procesamiento los adopta su hilo; un diálogo que solo informa queda sin pie |
| B5 | Paneles laterales de 360, 480 y 720 | `components/Sideover.tsx` | Kit hecho (480 por defecto, `size` sm y lg). Los paneles propios son de Procesamiento: los adopta su hilo |
| B6 | Un indicador de pasos | `components/PasosDeDialogo.tsx` | Hecho en Anexar columnas, Nuevo filtro y Conectar fuente |
| B7 | Diálogo del alto de su contenido | módulos | Hecho en Actualizar la fuente, Ficha de cierre y Caso |
| B8 | Título enfocado sin contorno | Carga, emparejamiento | Hecho |
| B9 | Margen común de "Lógica SurveyMonkey" | Carga | Lo hace el hilo de Procesamiento |
| B10 | Popover del kit en "Diferencias de esta lámina" | Gráficos | Hecho: sin el doble contorno de foco |
| B11 | Títulos de panel en sustantivo | módulos | Hecho: "Emparejado de preguntas", "Identificación del caso", "Funcionamiento del experimento", "Motivo de la marca" |
| B12 | Primario del diálogo con el tono del módulo | Monitoreo | Hecho por el hilo de Monitoreo (PR 42) |
| B13 | Confirmación destructiva común | kit | Pendiente tras merges: los dos diálogos (borrar campaña y rehacer plan) viven en los PR 39 y 42 |
| B14 | Cierre en "Campañas hermanas" | Material | Hecho por el hilo de Material (PR 39) |
| B15 | Pasos y foco de "Conectar fuente" | Monitoreo | Hecho: indicador del kit, X del kit y anillo de foco común separado del campo |
| B16 | "Revisar la publicación cliente" | Monitoreo | Hecho por el hilo de Monitoreo (PR 42) |
| B17 | Direcciones de panel que no abren nada | Material y Monitoreo | Hecho en Monitoreo (PR 42); Material en su hilo |
| B18 | Interruptores de "Variables de los contactos" | Material | Hecho por el hilo de Material (PR 39) |

## Medición antes y después

Main 59fa3845 contra la rama del PR 44 (commit 7684a2e7), mismos proyectos de práctica y referencia, 1440x900. Los once roles cuentan en las dos columnas.

| Recorrido | Texto en rol, antes | Después | Tarjetas con radio de token, antes | Después |
|---|---|---|---|---|
| Dashboard | 30 % | 40 % | 72 % | 82 % |
| Material, correo | 50 % | 60 % | 100 % | 100 % |
| Material, telefónica | 37 % | 54 % | 94 % | 94 % |
| Material, territorial | 29 % | 43 % | 83 % | 91 % |
| Material, manzanas | 45 % | 62 % | 71 % | 70 % |
| Material, aulas | 44 % | 61 % | 100 % | 100 % |
| Monitoreo, telefónico | 49 % | 67 % | 92 % | 93 % |
| Monitoreo, territorial | 54 % | 81 % | 89 % | 90 % |
| Monitoreo, Multiactor | 46 % | 64 % | 86 % | 86 % |
| Monitoreo, cursos-horario | 19 % | 60 % | 78 % | 95 % |
| Procesamiento | 42 % | 62 % | 86 % | 86 % |
| Formularios | 47 % | 63 % | 74 % | 74 % |

La meta (80 % y 95 %) no se alcanza solo con este PR: 355 reglas fuera de rol viven en hojas de los PR 38, 39, 41, 42 y 43, y se aplican tras sus merges con la misma herramienta. Las tarjetas que quedan fuera de token son las maquetas impresas de Material, el tema del Dashboard publicado y filas de lista sin borde que la medición cuenta como tarjeta.

### Pantallas comunes y módulos sin PR abierto

| Superficie | Texto en rol, antes | Después | Commit |
|---|---|---|---|
| Home | 14 de 45 | 28 de 45 | 27db080c |
| Panel Módulos | 7 de 24 | 18 de 24 | 27db080c |
| Panel Configuración | 18 de 69 | 48 de 69 | 27db080c |
| Paleta de comandos | 13 de 19 | 18 de 19 | 27db080c |
| Hojas de ruta | 36 % | 94 % | 47c1ba78 |
| Cálculo de muestra | 37 % | 85 % | 47c1ba78 |

Reglas base (T25 y pasada 7 de la auditoría): `b`, `strong`, `th`, `h3` y `h4` sin clase van a 600 y `small` sin clase a 500, con especificidad cero (8fffd19e, 6fc36a49). La fila de la tarjeta accionable del kit pasa al radio 10 (T27, 6fc36a49). La pantalla de arranque define sus propios pesos y la vigila `arranqueTokens.contract.test.ts` (eaa8f83e).

### Ramas de módulo con el codemod de roles (09-12, medido unido a PR 44)

Cada hilo de módulo aplicó `codemod2.py` en su rama; la medición une esa rama con PR 44 en local. Mismo método que la tabla de arriba (`fuentes.cjs`), así que las cifras de "solo PR 44" pueden diferir un punto de las del medidor fino.

| Recorrido | Solo PR 44 | Rama de módulo + PR 44 | Commit del módulo |
|---|---|---|---|
| Material, correo | 72 % | 89 % | 5f0c62db (PR 39) |
| Material, telefónica | 61 % | 89 % | 5f0c62db |
| Material, territorial | 46 % | 86 % | 5f0c62db |
| Material, manzanas | 68 % | 83 % | 5f0c62db |
| Material, aulas | 70 % | 90 % | 5f0c62db |
| Monitoreo, telefónico | 63 % | 90 % | ede8c0b8 (PR 42) |
| Monitoreo, Multiactor | 62 % | 90 % | ede8c0b8 |
| Monitoreo, territorial | 82 % | 95 % | ede8c0b8 |
| Procesamiento | 63 % | 76 % | 9a1c30ee (PR 41) |
| Formularios | 65 % | 85 % | 0e221ea5 (PR 43) |

Dashboard (PR 38) tenía solo 5 reglas pendientes y se mide cuando su hilo las aplique. Choques de merge con PR 44 encontrados al unir y resueltos en las ramas de módulo: `senales.css` y `salidasDeMonitoreo.css` (PR 42), `ActualizarFuenteContenido.tsx` (PR 41, queda la versión de B7) y el snapshot de `letraPorRol.contract.test.ts` (PR 43: home-v2 1, impreso 15).

### Cabecera única de pestaña (A3) y borde derecho (A4)

Decisión tomada por criterio del coordinador el 09-12 a las 13:00 UTC, sobre la elección de Gonzalo de una cabecera estándar en las 12 pestañas de Formularios y su pedido de unificar entre módulos: una sola cabecera, la tarjeta de Procesamiento, para toda la app.

| Ítem | Qué | Dónde vive | Estado |
|---|---|---|---|
| A3 | Tarjeta de 68 px (borde, radio de tarjeta, relleno 12 y 20), ícono de 36 y texto a 12 px del ícono en las tres variantes; compacta de 56 sin antetítulo; con detalle el relleno baja a 8 para seguir en 68; dentro de un `.pulso-panel` no repite borde | `components/kit-tab-heading.css` | Hecho. Medido: Dashboard 68, Material 68, Procesamiento 68, Gráficos 56 |
| A3, módulos | Dashboard (marco de Datos sin relleno: la tarjeta toca el borde del marco), Monitoreo aulas (90 por su propia regla), Procesamiento Analítica (ícono de 40) | hojas de PR 38, 42 y 41 | Pasado a cada hilo |
| A3, Monitoreo | Telefónico, territorial y Multiactor usan `features/monitoreo/core/cabeceraDePestana`, no el kit | PR 42 | Pasado al hilo de Monitoreo |
| A4 | Borde derecho del contenido en 1422, el de la barra de comandos. Hoy: Formularios 1367 y 1375, Material correo 1383, Dashboard 1386, Procesamiento 1392, Material 1398, Monitoreo 1400 | hojas de cada módulo | Pasado a cada hilo con su desvío |
### Medición final sobre main (09-12, 315f0701, con PR 39, 42, 43 y 44)

| Recorrido | Texto en rol |
|---|---|
| Material, correo | 89 % |
| Material, telefónica | 89 % |
| Material, territorial | 86 % |
| Material, manzanas | 83 % |
| Material, aulas | 90 % |
| Monitoreo, telefónico | 92 % |
| Monitoreo, territorial | 98 % |
| Monitoreo, Multiactor | 93 % |
| Monitoreo, cursos-horario | 89 % |
| Formularios | 89 % |
| Dashboard | 71 % (sus arreglos están en el PR 54, sin merge) |
| Procesamiento | 65 % (T26 y pesos en la rama del hilo de Procesamiento, sin merge) |

Todos los módulos ya unidos a main pasan la meta del 80 %. Dashboard y Procesamiento la alcanzan con sus PR abiertos; medidos unidos a esas ramas dieron 80 % o más sin las láminas. La tanda posterior a los merges no tiene reglas pendientes en hojas ya unidas.

## Cierre

Cada ítem A1 a A18 y B1 a B18 está hecho o con su dueño anotado. La cabecera única entró con el PR 59. Lo que queda abierto vive en otros frentes: cabecera propia de Monitoreo telefónico, territorial y Multiactor pasada al kit (hilo de Monitoreo), y Dashboard y Procesamiento con sus ramas.
