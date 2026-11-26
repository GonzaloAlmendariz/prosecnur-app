# Plan de construcción del nuevo módulo Dashboard

Tipo: Plan de implementación
Estado: Vigente
Fecha: 2026-11-20
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 1, 2026-11-20. Va con el ADR 0151, `docs/qa/diseno-dashboard-2026-11-20.md` y `docs/qa/checklist-dashboard-reforma-2026-11-20.md` (indicación 27: prototipo aprobado).

## 1. Punto de partida

| Pieza | Estado | Cómo se comprobó |
|---|---|---|
| Motor R (modelo, resolver, caché, paquete, job, rutas) | Commiteado y montado en `plumber_app.R:190`. Clave `dashboard_tablero` censada en `session_schema.R:368`, capacidad en `pulso_version_minima.R:41` y 21 códigos `E_TABLERO_*` en `errors_registry.R` | `grep` sobre esos archivos |
| `tablero/v1` en alguna versión publicada | No. `v0.10.0` es del 2026-11-13; los commits del modelo (`ead4fcdf9`, `1e3b8a182`) son del 2026-11-20, y `git tag --contains` no devuelve nada | `git log`, `git tag --contains` |
| Frontend del tablero | No existe nada: ni `features/dashboard/tablero/`, ni `visor-tablero/`, ni `vite.visor.config.ts` | `ls` |
| `motion` | Instalado y sin usar | Checklist D1 |
| `lib/lienzo/` | Existe y nadie lo usa | Checklist D1 |
| Árbol compartido | Hay otra sesión con cambios sin commitear en `recopiladores`, `xlsformEditor` y `api/R/collection_*` | `git status` |

## 2. Lo que falta en el backend para el prototipo aprobado

Abreviaturas: M = `api/R/dashboard_tablero_modelo.R`, R = `dashboard_tablero_resolver.R`, P = `dashboard_tablero_paquete.R`.

| # | Capacidad | Dónde está en el prototipo | Qué cubre hoy el backend | Qué falta |
|---|---|---|---|---|
| 1 | Posición en la rejilla | `modelo.js` `bloque()`, con `col, fila, w, h` planos | Sí. M `.tablero_norm_bloque` usa `posicion{col,fila,ancho,alto}` y `.tablero_validar_solapes` | Nada. El front usa `posicion` |
| 2 | Tipos de bloque | `TB.CATALOGO`, 19 tipos | M `TABLERO_TIPOS_BLOQUE`, 16 tipos, con nombres distintos (`fila_cifras`, `mapa_calor`, `ficha_tecnica`) | Sumar `dona`, `lineas`, `dispersion`, `mapa_cobertura`, `mapa_resultado` y `areas`. Quedan los nombres de R |
| 3 | Campos que el modelo no conoce | `b.formato` como clave propia del bloque; `p.filtro` y `p.slug` en la página | **Se pierden sin aviso**: `.tablero_norm_bloque` y `.tablero_norm_pagina` copian solo los campos que conocen. Contradice la cabecera de M ("Nada se descarta en silencio") | Que fallen con `E_TABLERO_INVALIDO`, con un test que lo pone en rojo. Declarar los campos nuevos |
| 4 | Rótulos y preguntas excluidas | `datos.js`: `cfg.rotulos`, `cfg.excluidas` | No. `.tablero_normalizar` rechaza las claves de primer nivel que no conoce | `rotulos {variable: texto}` y `excluidas [variable]` |
| 5 | Rótulo y forma de cada filtro | `tablero.cortes[{variable, rotulo, forma}]`, `filtros.js` `F.formaDe` | En parte: `cortes{variables, cruzar_dos}` | `cortes.formas {variable: fichas, segmentado o desplegable}`. El rótulo sale de `rotulos` |
| 6 | Filtro fijo de página | `filtros.js`, `pg.filtro` | No | `pagina.filtro {variable, codigo}`. `.tablero_resolver_bloques` lo junta con el filtro del lector, con tope de dos variables (ADR §7). En el paquete, los estados de la página llevan su filtro fijo |
| 7 | Filtro fijo de bloque | Estante "Filtro del bloque", `b.consulta.filtro` | M `.tablero_norm_consulta` lo rechaza: `filtro` no está en `.TABLERO_CLAVES_CONSULTA` | `consulta.filtro`, con la misma regla que el de página |
| 8 | Bloque que no responde a los filtros | `b.interaccion.responde`, `corteDe` | Sí: `consulta.cortes = FALSE` (R `.tablero_resolver_bloques`) | Nada. El front lo escribe en `consulta.cortes` |
| 9 | Interacciones entre bloques (resalta, filtra, no afecta) | `resaltado.js` `R.modo` | `interaccion` es un objeto libre | Nada en R. Es comportamiento del navegador y no cambia cifras |
| 10 | Varias preguntas en un bloque (escala, radar, mapa de calor, líneas) | `b.consulta.variables` con más de una | No: `.tablero_una_variable` exige una sola | Que el resultado traiga `partes[] {clave, resultado}`, una parte por variable |
| 11 | Fila de cifras con varias cifras | `consulta.items[{variable, medida, codigo}]` | No | `consulta.items[{id, medida, variables, codigo}]`, con una parte del resultado por cifra |
| 12 | Cifra de una opción | `valorCifra`, medida `opcion` con su código | La celda ya viene en la frecuencia | Nada. Elegir la celda por su código es seleccionar, no calcular |
| 13 | Sumas favorable y desfavorable | `extraer.R` `indicador`, con TOP2 y BOTTOM2 **buscados por rótulo** | No | Grupos declarados **por código** (fila 14) y sumados en R antes del mínimo. La plantilla puede proponerlos, pero se guardan por código (regla 4 de CLAUDE.md) |
| 14 | "Otros" y uniones de opciones vecinas | `agrupaciones.js`; `extraer.R` `agrupa`, `une` | No | `agrupaciones {variable: [{id, etiqueta, codigos[]}]}` en el documento. R suma filas de `freq_table_spss` o de `.cruces_tabla_archivo` antes de `.tablero_aplicar_minimo`. El código `_otros` queda reservado |
| 15 | Orden, primeras n, renombrar una opción, rango de filas | `presentarResultado`, `tramoDe`, `renombrar.js` | No hace falta R | Nada: ordenan o recortan celdas ya publicadas (`aspecto.orden`, `aspecto.primeras`, `aspecto.etiquetas`, `paso.tramo`) |
| 16 | Promedio de una escala | `extraer.R` `media`, sobre códigos sustantivos | No. `.tablero_medida_media` exige una columna numérica | Medida `promedio` para preguntas de una opción con códigos numéricos. Saca los códigos especiales con la regla de Analítica (`codigos_solo_si_presentes`), no con la expresión `RESIDUAL_RX` del prototipo. No se publica si hay filtro y alguna opción quedó oculta. Pasa por revisión metodológica |
| 17 | Comparar con el total | `extraer.R` `con_dif`, campo `d` | No | `consulta.comparar_total`. R escribe `valor_total` y `diferencia` en cada celda: el navegador no resta |
| 18 | Formato, tipografía, formato condicional, línea de referencia, detalle del puntero | `formato.js` (`b.formato`), `tipografia.js` | `aspecto` es libre, pero `formato` como clave aparte se pierde (fila 3) | Guardar `formato` dentro de `aspecto`. El color por valor se calcula sobre cifras ya publicadas: es presentación |
| 19 | Tema | `temas.js`: modo, densidad, radio, paleta | Sí: `tema` con valores escalares | Nada. Los temas propios que se reusan en otros estudios quedan fuera de la primera versión |
| 20 | Colores por lista | `paletas.js`, `tablero.paletas` | No. `.tablero_norm_tema` rechaza un objeto anidado | `paletas {lista: {codigo: color}}` en el primer nivel. La fuente tiene que decir la `lista` de cada variable (fila 31) |
| 21 | Vistas guardadas | `vistas.js`: `tablero.vistas[{id, nombre, paginaId, corte}]` | No | `vistas[{id, nombre, pagina, filtro[]}]`, validando que la página exista y que los filtros estén declarados |
| 22 | Recorridos y láminas (maqueta, estilo, patrón, anotaciones, énfasis) | `recorridos.js` y `laminas.js`: `recorridos[{id, nombre, estilo, patrones, pasos[]}]`. Cada paso usa `maqueta, paginaId, corte, corteA, corteB, foco, item, titular, apoyo, nota, enfasis, anotaciones, construir, transicion, duracion, tramo, imagen, division, comparar, mapaModo, saltarSinCifra` | No | `recorridos` en el primer nivel, validado en un archivo nuevo, `dashboard_tablero_recorridos.R`. Cada paso apunta a una página y un bloque que existen y a filtros declarados. Las claves nuevas entran en `TABLERO_PAQUETE_CLAVES` |
| 23 | Mapas (cobertura, resultado, burbujas, áreas ordenadas) | `bloques.js` `mapa`, `valoresTerritorio`; `extraer.R` `resolver_ubigeo`, `geometria`, `dp` | No hay ni tipos ni geometría | `territorio {variable, nivel, ambitos[]}` en el documento y un archivo nuevo, `dashboard_tablero_geo.R`, que resuelve el ubigeo de cada categoría con `inst/catalogos/ubigeo_peru.csv.gz`, arma los polígonos con `inst/hojas_ruta/contornos/*.json.gz` y `inst/cartografia/peru_departamentos.geojson`, y los simplifica. La cobertura es la frecuencia de la variable territorial; el resultado, un `cruce` de la pregunta con esa variable. El paquete lleva `recursos/geo.json`. Las provincias solo están en `frontend/src/features/hojasRuta/limitesPeru.json`: hay que copiarlas a `api/inst/` |
| 24 | Mapa con dos filtros | `extraer.R` `cobertura2`, `resultado2` | `.tablero_medida_cruce` acepta un corte de dos pares, así que **ya admite tres variables** (segmento más dos filtros), contra el tope de dos del ADR §7 | Un control con su test en rojo, más la decisión 4 |
| 25 | Líneas | `series.js`: el indicador por categoría de un filtro ordenado | Se arma con `cruce` más grupos (filas 13 y 14) | La fuente tiene que decir si la variable es `ordinal` (fila 31) |
| 26 | Dispersión | `series.js`: dos indicadores por unidad | Se arma con dos cruces contra el mismo segmento, en `partes` | Un aviso con las unidades que quedan sin cifra |
| 27 | Tabla | `aspecto.comoTabla` | Sí: el tipo `tabla` existe | Nada |
| 28 | Hallazgo con la cifra dentro de la frase | `consulta.texto`, `consulta.codigo` | `texto` no es clave de la consulta | El texto va en `aspecto.texto`; la cifra sale de una consulta normal |
| 29 | Ficha técnica | `ficha`, que lee `D.ficha` | No | Un archivo nuevo, `dashboard_tablero_ficha.R`: casos, fechas de campo, universo y margen, solo si están declarados en la Ficha del estudio o en Cálculo de muestra |
| 30 | Logos y plantillas | `TB.PLANTILLAS` y la cabecera | `identidad` solo trae título y subtítulo | `identidad.logos[]` y un archivo nuevo, `dashboard_tablero_plantillas.R`, con la ruta `POST /api/dashboard/tablero/plantilla` (devuelve el documento sin guardarlo). Lee `dashboard_config` (curación, `paletas_listas`, logos) sin escribirlo |
| 31 | Datos de cada pregunta para la biblioteca | `TB.variables`: `seccion`, `lista`, `ordinal`, `contexto`, `indicador` | `.tablero_fuente_resumen` da `variable`, `etiqueta`, `tipo` (unica, multiple, numerica), `opciones` y `categorias` | Sumar `seccion`, `lista`, `ordinal` y `contexto`. El tipo `escala` sale de `ordinal` |
| 32 | Abrir el paquete en local | Requisito del ADR §10 | P `.tablero_paquete_armar` escribe archivos `.json`. Un navegador que abre `index.html` desde el disco no deja leerlos con `fetch` (comportamiento conocido de Chromium y Firefox, no probado en este repo) | Escribir cada dato también como `.js` (`window.__TABLERO_DATOS[...] = ...`) o un `datos.js` por página |
| 33 | Lista de publicados y retiro | `publicacion.js` | No | Depende del destino (D9). La primera versión solo arma la carpeta o el zip (ya hecho) |

**Lo que pide enmienda del ADR 0151.** Las filas 3 a 7, 10, 11, 13, 14, 16, 17, 20 a 23 y 29 a 32 cambian la forma del documento (§1, que remite a la sección 2 del diseño) y la lista cerrada del paquete (§10). Además:

- Navegación (§9): conviven las secciones nuevas y la vieja; hay dos parámetros de alcance, `filtro` y `vista` (sección 3.4 de este plan); inspector y biblioteca son zonas fijas de Diseño y no paneles `?panel=`.
- §11: los componentes del tablero publicado quedan fuera de los contratos del kit (riesgo R1).
- §7: la fila 24 y la medida `promedio` (fila 16) necesitan su propia línea.

**Schema.** No hace falta subir a `tablero/v2`: `v1` no salió en ninguna versión. Se amplía `v1` y se congela antes del próximo corte (`/preparar-release`). Desde ese corte, cualquier cambio de forma pide `tablero/v2`, que el visor y `.tablero_normalizar` sepan leer `v1` y una entrada nueva en `PULSO_CAPACIDADES`.

Forma propuesta (lo nuevo va marcado):

```
tablero/v1
  schema, revision
  identidad      titulo, subtitulo, logos[]                                  (logos nuevo)
  tema           escalares: modo, densidad, radio, paleta, tipografia
  paletas        {lista: {codigo: color}}                                    nuevo
  rotulos        {variable: texto}                                           nuevo
  excluidas      [variable]                                                  nuevo
  cortes         variables[], cruzar_dos, formas{variable: forma}            (formas nuevo)
  minimo_casos   suprimir, insuficiente
  agrupaciones   {variable: [{id, etiqueta, codigos[]}]}                     nuevo, se calcula en R
  territorio     variable, nivel, ambitos[]                                  nuevo
  paginas[]      id, nombre, icono, filtro{variable,codigo}?, bloques[]      (filtro nuevo)
    bloque       id, tipo, posicion, consulta, aspecto (con formato), interaccion, animacion
      consulta   medida (+ promedio), variables[], cruce, cortes, filtro?, items[]?, comparar_total?
  vistas[]       id, nombre, pagina, filtro[]                                nuevo
  recorridos[]   id, nombre, estilo, patron, pasos[]                         nuevo
resultado        + partes[{clave, resultado}]; celda + valor_total, diferencia
```

## 3. Arquitectura del frontend

### 3.1 Árbol de archivos nuevos

```
frontend/src/features/dashboard/tablero/
  TableroModulo.tsx            PageFrame (layout canvas o data según la sección), barra de secciones, pestañas, data-audit-ready="tablero"
  BarraDelModulo.tsx           documento a la izquierda, secciones al centro, acciones de la sección y el interruptor Vista previa
  superficiePublicada.ts       lista de carpetas que no importan el kit (bloques/, vista/, visor-tablero/)
  tablero.css
  modelo/                      puro: sin React, sin src/lib, src/api ni src/components
    tipos.ts                   Tablero, Pagina, Bloque, Consulta, Resultado, Celda, EstadoCelda
    contratoVista.ts           props de PaginaRender, BloqueProps, OrigenDeResultados
    normalizar.ts (+test)      documento, resultado, fuente y resumen del paquete; la app y el visor lo comparten
    catalogo.ts                tipos con minW y minH, familias, "cambia a", bloque que crea cada tipo de pregunta
    rejilla.ts (+test)         acomodar, empacar, empacarPorAlto, reflujo a 6 y 1 columnas, choca
    operaciones.ts (+test)     mover, redimensionar, duplicar, borrar, cambiarTipo, página nueva, duplicar con otra categoría
    corteDeBloque.ts (+test)   fijosDe, corteDe, segmentoDe: qué filtro pide cada bloque
    compatibles.ts (+test)     cambio de tipo que conserva pregunta, segmento, filtros y formato
    rotulos.ts (+test)         cortoAuto, rotulo sin repetidos, tituloGrupo
    formato.ts (+test)         cifras es-PE, "421 (52.6 %)", plurales (copia pura de las reglas de lib/formatoNumero)
    formatoBloque.ts           valores de partida de aspecto.formato
    paletas.ts (+test)         color por lista y categórico
    movimiento.ts              duraciones y curvas (240/40/600, 400, 300, 200, 180, 120 ms) leídas de los tokens
    proyeccion.ts (+test)      proyección de los polígonos del mapa (etapa 6)
  bloques/                     uno por archivo; reciben resultado y aspecto por props; sin store
    BloqueMarco.tsx  Cifra.tsx  FilaCifras.tsx  Barras.tsx (barras, múltiple, ranking)  Dona.tsx  Escala.tsx
    Cruce.tsx  MapaCalor.tsx  Radar.tsx  Lineas.tsx  Dispersion.tsx  Mapa.tsx  AreasOrdenadas.tsx
    Texto.tsx  Hallazgo.tsx  Imagen.tsx  Tabla.tsx  FichaTecnica.tsx  CorteBloque.tsx
    estados.tsx                sin cifra, base insuficiente, vacío, con su causa en lenguaje llano
    causas.ts  registro.ts  bloques.css
    animacion/                 useTransicionValores.ts, CifraQueCuenta.tsx, useEntradaEscalonada.ts, reducido.ts
  vista/                       pura, la comparten Vista previa, Presentar y el visor
    PaginaRender.tsx  BarraFiltros.tsx  Lamina.tsx  maquetas/ (13: portada, separador, cifra, grafico,
    grafico-texto, comparacion, mapa, tres-cifras, cita, cierre, texto, imagen, metodologia)
    Presentacion.tsx  Anotaciones.tsx  usePresentacion.ts (teclado y pasos, sin router)
  estado/
    useTableroStore.ts (+test)      documento, revisión guardada, cambios pendientes, historial de 80 pasos, conflicto 409
    guardadoPorLotes.ts (+test)     pausa de unos 800 ms; nunca escribe en medio de un arrastre
    useResultados.ts (+test)        guardados por bloques[]; no guardados por consultas{}; caché por revisión, bloque y filtro
    useSeleccionStore.ts            selección, foco, zoom, ancho (escritorio, tableta, teléfono)
    useLectorStore.ts               filtro activo (hasta dos), resaltado, vista activa
    useRecorridosStore.ts           recorrido, lámina, deshacer propio (etapa 7)
    historial.ts (+test)
  navegacion/
    pestanasTablero.ts (+test)      Datos y Publicación con catálogo cerrado; Diseño y Recorridos contra el documento
    panelesTablero.ts               colores, tema, tipos, vistas, maquetas, presentar, revision-publicar
    useAlcanceTablero.ts            parámetros de alcance filtro= y vista=previa
  editor/      EditorDiseno, Empezar, Lienzo, BloqueEditable, useArrastreLienzo, useRedimensionar,
               MarcoSeleccion, Guias, BarraLienzo, MenuBloque, MenuPagina, GaleriaTipos, Temas, atajos.ts,
               biblioteca/ (Biblioteca, BibliotecaPreguntas, BibliotecaBloques),
               inspector/ (Inspector, InspectorBloque, InspectorPagina, InspectorTablero, TipoDeGrafico,
               GrupoDatos, GrupoAspecto, Estantes, Formato, FormatoCondicional, Interaccion, Animacion),
               colores/ (ColoresPorLista, EditorDeLista, SelectorDeColor, BibliotecaDePaletas)
  lector/      VistaPrevia, Resaltado.ts, VistasGuardadas, DetallePuntero, ExportarImagen.ts, PantallaCompleta
  datos/       SeccionDatos, PestanaPreguntas, PestanaFiltros, PestanaAgrupaciones, PestanaMinimo
  recorridos/  EditorRecorridos, TiraLaminas, Escenario, PanelLamina, EditorAnotaciones, VistaExpositor,
               LecturaPorLaminas, listos.ts, estilos.ts
  publicacion/ SeccionPublicacion, PestanaPaquete, PestanaPublicados, MarcosDispositivo
  contratos/   bloquesSinStore.contract.test.ts, superficiePublicadaSinApp.contract.test.ts

frontend/src/api/dashboardTablero.ts (+test)
frontend/src/visor-tablero/  index.html, main.tsx, VisorApp.tsx, origenPaquete.ts, direccionVisor.ts, visor.css,
                             visorSinApp.contract.test.ts
frontend/vite.visor.config.ts
scripts/visor-peso.mjs
```

### 3.2 Cliente de API

`frontend/src/api/dashboardTablero.ts` contiene `apiTableroLeer`, `apiTableroGuardar(documento, expectedRevision)` (un 409 `E_TABLERO_REVISION` se convierte en `ConflictoDeRevision` con `current_revision`), `apiTableroResolver({bloques?, consultas?, corte?})`, `apiTableroFuente`, `apiTableroPlantilla(clave)`, `apiTableroPaqueteResumen` y `apiTableroPaqueteLanzar` (el progreso se lee de `/api/jobs/<id>`). Usa `apiFetch`, `handle` y `headers` de `api/core.ts`.

Los normalizadores defensivos (arreglos de largo 1 a escalares, `NA` a `null`, estado desconocido a error) viven en `tablero/modelo/normalizar.ts`, porque el visor no puede importar `src/api`. Es la primera vez que un módulo de `src/api` de producción importa desde `features/`. El módulo importado es puro y no importa nada, así que no forma ciclo (lo vigila `chunksSinCiclos.contract.test.ts`).

### 3.3 Visor

- `frontend/vite.visor.config.ts`: `root: src/visor-tablero`, `outDir: ../api/inst/visor`, `emptyOutDir: true`, `base: "./"`, un solo trozo (`inlineDynamicImports`), `cssCodeSplit: false`, salida `visor.js` y `visor.css`.
- `scripts/visor-peso.mjs` mide el peso comprimido con gzip y falla por encima de 300 kB.
- Script `build:visor` en `frontend/package.json`. `make build` lo encadena en la etapa 8, y `api/inst/visor/` entra en `.gitignore`.
- El visor importa `tablero/modelo`, `tablero/bloques` y `tablero/vista`, más los tokens `app/tokens.css`, `tokens-datos.css`, `movimiento.css` y `tipografia.css`, que suman unos 47 kB sin comprimir. **No** importa `theme.css`, que pesa 612 kB.
- Lee `tablero.json` y `datos/<pagina>/<estado>` del paquete (`.json` o, desde el disco, su `.js`; fila 32). Lee la página y el filtro de su propia dirección (`?pagina=p3&filtro=sexo:2`).

### 3.4 Navegación y convivencia con el Dashboard actual

Mecanismo propuesto: **secciones nuevas dentro del mismo módulo y de la misma ruta `/tablero`**. Se descartaron un modo, porque el modo lo fija el estudio y no un clic, y una ruta aparte, porque rompe la regla de un módulo por ruta y los contratos del registro.

- En `lib/modules.ts`, el módulo `dashboard` pasa a tener `sections: [dashboard (vieja, la primera), datos, diseno, recorridos, publicacion]`. La vieja conserva el id `dashboard` y `tabs: DASHBOARD_PESTANAS`, así que `/tablero?pestana=relaciones` sigue abriendo lo mismo y `catalogos.test.ts` (`dashboard?.sections[0]?.tabs`) sigue en verde. Su rótulo y el aterrizaje los decide el dueño (decisión 1).
- Datos y Publicación tienen catálogo cerrado (`TABLERO_PESTANAS_DATOS`: variables, filtros, agrupaciones, minimo; `TABLERO_PESTANAS_PUBLICACION`: paquete, publicados), en `lib/navegacion/catalogos/dashboard.ts`.
- Diseño y Recorridos declaran `tabs: []` y un campo nuevo, `pestanasDelDocumento: true`, en `ProsecnurModuleSectionMeta`. `pestanasTablero.ts` resuelve `pestana=p3` contra el documento. Si la página ya no existe, abre la primera y lo dice en pantalla.
- `DashboardRuta.tsx` gana una rama: si `seccion` es una de las cuatro nuevas, monta `TableroModulo` con `lazyWithReload`. Si no, monta `DashboardPage` como hoy. `PublicArtifactApp` no cambia.
- Parámetros canónicos: `seccion`, `pestana` (página o recorrido por id estable), `foco` (bloque o lámina por id estable) y `panel`. Dos parámetros de alcance nuevos, declarados en `lib/navegacion/direccion.ts` junto a `PARAM_CIUDAD` y leídos solo desde `useAlcanceTablero`: `vista=previa` (Vista previa) y `filtro=var:cod,var:cod`.
- Paneles: `panelesTablero.ts` se suma a `manifiesto.ts` (`dashboard: [...PANELES_DASHBOARD, ...PANELES_TABLERO]`).
- Tests que cambian en el mismo commit: `manifiesto.test.ts` (de 4 pestañas del Dashboard a 10), `catalogos.test.ts` (nuevas aserciones), y una revisión de `panelesDeclarados`, `lectoresDeDireccion`, `TabSemanticsAudit` y `modulesNavigation.test.ts` (los dos últimos no se leyeron en detalle).

### 3.5 Stores

Siguen el patrón de `validacion/store.ts`: el estado duro está en R y en el front solo vive el estado de la interfaz.

- `useTableroStore` guarda el documento y el historial. Las operaciones son funciones puras de `modelo/operaciones.ts`.
- El guardado por lotes escribe con `expected_revision` y, ante un 409, muestra "El tablero cambió" con "Volver a cargar".
- `useResultados` pide los bloques guardados por `bloques[]`, que usan la caché de R. Los que aún no se guardaron van por `consultas{}`.
- Ningún archivo de `bloques/` ni de `vista/` importa un store (contrato `bloquesSinStore`, exigido por el ADR).

## 4. Etapas

Reglas comunes:

- El contrato de cada etapa se congela **antes** de lanzar a los escritores: el fixture de R más `modelo/tipos.ts` y `modelo/contratoVista.ts`.
- Cada carril tiene archivos disjuntos. Commits por nombre de archivo, sin push.
- Gates en cada etapa:
  - `pnpm -C frontend typecheck`
  - `make gate-front AREA=dashboard` (incluye `tablero/` y el Dashboard viejo)
  - `make gate-front AREA=visor-tablero` desde la etapa 1
  - `make gate-area AREA=dashboard GATE_ARGS='--patron "dashboard-tablero"'`
  - `node agentic/sync-agentic-os.mjs --audit`
  - `node scripts/revisar-redaccion.mjs`
- Revisión visual con `/ver-ui` sobre `acnur_acg` (más `acrconta` y `acnur_pdm` donde aplica), en 1440x1000, 1280x720 y 1024x600, comparando con la captura del prototipo nombrada (`<prototipos locales>/revamp-dashboard/cap/<nombre>-1440.png`).
- Toda etapa termina en `verificador`.
- Más de un escritor se coordina con `/orquestar-trabajo` (decisión 2).

### E0. Contrato congelado (sin interfaz)

Entrega: el documento `tablero/v1` ampliado que R y TypeScript validan igual; los campos desconocidos fallan; los contratos del kit eximen la superficie publicada.

| Carril | Archivos |
|---|---|
| Lead | Enmienda de `docs/adrs/0151-...md`; secciones 2 y 10 de `docs/qa/diseno-dashboard-2026-11-20.md` |
| backend-r | `api/R/dashboard_tablero_modelo.R` (fallo ante campos desconocidos en página y bloque), `api/R/dashboard_tablero_modelo_capas.R` (nuevo: rotulos, excluidas, paletas, agrupaciones, territorio, vistas y validación de forma de recorridos), `api/R/dashboard_tablero_paquete.R` (solo `TABLERO_PAQUETE_CLAVES`), `api/R/errors_registry.R`, `api/tests/testthat/fixtures/tablero/documento-v1-completo.json`, `test-dashboard-tablero-modelo.R`, `test-dashboard-tablero-paquete.R` |
| frontend-react | `tablero/modelo/{tipos,contratoVista,normalizar,catalogo}.ts`, `normalizar.test.ts` (lee el mismo fixture de R con `fs`), `frontend/src/api/dashboardTablero.ts(+test)`, `tablero/superficiePublicada.ts`, la exención en `components/tablasDelKit.contract.test.ts`, `components/estadosDelKit.contract.test.ts`, `features/dashboard/formatoDelModulo.contract.test.ts` y `features/dashboard/cajasPropias.contract.test.ts` (revisa `guardian-contratos`) |

Pruebas: el fixture completo entra y sale igual en testthat y en vitest. Casos que se ponen en rojo: un campo desconocido en un bloque, un `pagina.filtro` mal formado, una vista que apunta a una página que no existe.

### E1. Esqueleto vertical

Entrega: abrir `/tablero?seccion=diseno` con un proyecto; Empezar arma una página Panorama mínima calculada en R (cifra de casos y barras de las primeras preguntas de una opción, con un filtro declarado); la página se ve con cifras reales; Vista previa cambia las cifras con el filtro; el guardado sube la revisión y marca el proyecto; al reabrir, la página sigue ahí. Sin arrastre todavía.

| Carril | Archivos |
|---|---|
| backend-r | `api/R/dashboard_tablero_plantillas.R` (nuevo, plantillas `panorama` mínima y `blanco`), `dashboard_tablero_resolver.R` (`.tablero_fuente_resumen`: seccion, lista, ordinal, contexto), `router_dashboard_tablero.R` (`POST /plantilla`), `test-dashboard-tablero-plantillas.R` (nuevo), `test-dashboard-tablero-router.R`, `test-dashboard-tablero-resolver.R` |
| frontend A (marco y estado) | `lib/modules.ts`, `lib/navegacion/catalogos/dashboard.ts`, `lib/navegacion/direccion.ts`, `lib/navegacion/manifiesto.ts`, `manifiesto.test.ts`, `catalogos/catalogos.test.ts`, `features/dashboard/DashboardRuta.tsx`, `tablero/{TableroModulo,BarraDelModulo}.tsx`, `tablero/tablero.css`, `tablero/navegacion/*`, `tablero/estado/{useTableroStore,guardadoPorLotes,useResultados,useLectorStore}.ts(+tests)`, `tablero/editor/{Empezar,EditorDiseno}.tsx`, `tablero/lector/VistaPrevia.tsx` |
| frontend B (bloques y visor de humo) | `tablero/bloques/{BloqueMarco,Cifra,Barras,estados}.tsx`, `bloques/{registro,causas}.ts`, `bloques/bloques.css`, `modelo/{formato,rejilla,corteDeBloque}.ts(+tests)`, `vista/{PaginaRender,BarraFiltros}.tsx(+tests)`, `contratos/bloquesSinStore.contract.test.ts`, `frontend/src/visor-tablero/{index.html,main.tsx,VisorApp.tsx,origenPaquete.ts,visorSinApp.contract.test.ts}`, `frontend/vite.visor.config.ts`, `scripts/visor-peso.mjs`, `frontend/package.json` (solo `build:visor`) |

Pruebas: vitest de Cifra y Barras con resultados en los tres estados (publicable, base insuficiente, suprimida); store con 409; guardado sin escrituras durante una ráfaga; testthat de la plantilla con `acnur_acg`; primera medición del peso del visor.

Capturas para comparar: `22-v15-maq-entrada-inicio-acnur_acg`, `22-v14-rec-barra-diseno`, `22-v14-rec-barra-vista-previa`, `22-v18-lec-hab-final-acnur_acg-claro` (solo cifras y barras), `22-v18-lec-hab-filtro-cifras`.

### E2. Edición en el lienzo

Entrega: arrastrar con `@dnd-kit` (sensores de puntero de 4 px y de teclado, fantasma propio, vecinos que ceden con reorden medido por layout como en `useReordenAnimado.ts`), redimensionar con el tamaño en vivo, selección múltiple con marco y Mayús, teclado (flechas, Supr, Cmd Z, Mayús Cmd Z, Cmd D), menú del bloque y de la página, biblioteca de preguntas y bloques, soltar una pregunta crea su bloque, galería de tipos con datos reales, inspector Datos y Aspecto, y los bloques Escala, Fila de cifras, Dona y Tabla.

| Carril | Archivos |
|---|---|
| backend-r | `api/R/dashboard_tablero_resolver_partes.R` (nuevo: `partes` por variable e ítems de `fila_cifras`), un enganche mínimo en `dashboard_tablero_resolver.R`, `test-dashboard-tablero-resolver.R` |
| frontend A | `editor/{Lienzo,BloqueEditable,MarcoSeleccion,Guias,BarraLienzo,MenuBloque,MenuPagina}.tsx`, `editor/{useArrastreLienzo,useRedimensionar,atajos}.ts`, `estado/{historial,useSeleccionStore}.ts(+tests)`, `modelo/operaciones.ts(+test)` |
| frontend B | `editor/biblioteca/*`, `editor/inspector/{Inspector,InspectorBloque,InspectorPagina,InspectorTablero,TipoDeGrafico,GrupoDatos,GrupoAspecto}.tsx`, `editor/GaleriaTipos.tsx`, `bloques/{Escala,FilaCifras,Dona,Tabla}.tsx(+tests)`, `modelo/compatibles.ts(+test)` |

Capturas: `22-v15-maq-lienzo-arrastre`, `-redimensionar`, `-seleccion`, `-marco-seleccion`, `-menu-contextual`, `-menu-pagina`, `-titulo-en-sitio`, `22-v14-maq-despues-biblioteca-variables-acnur_acg`, `22-v14-maq-despues-biblioteca-bloques-acnur_acg`, `22-v18-maq-hab-galeria`, `22-v14-maq-inspector-bloque-datos-acnur_acg`, `22-v17-maq-multiple`.

### E3. Datos y reglas de las cifras

Entrega: la sección Datos con sus cuatro pestañas; filtros fijos de página y de bloque; agrupaciones ("Otros", uniones, extremos favorable y desfavorable); promedio de escala; comparar con el total; estantes, formato, formato condicional y línea de referencia.

| Carril | Archivos |
|---|---|
| backend-r | `api/R/dashboard_tablero_agrupaciones.R` (nuevo), `api/R/dashboard_tablero_promedio.R` (nuevo), `dashboard_tablero_resolver.R` (filtro fijo, tope de dos variables que incluye el segmento del cruce, `comparar_total`), `test-dashboard-tablero-agrupaciones.R` (nuevo), `test-dashboard-tablero-resolver.R`. Revisa `revisor-metodologico` |
| frontend A | `datos/{SeccionDatos,PestanaPreguntas,PestanaFiltros,PestanaAgrupaciones,PestanaMinimo}.tsx(+tests)`, `datos/datos.css` |
| frontend B | `editor/inspector/{Estantes,Formato,FormatoCondicional}.tsx`, `modelo/formatoBloque.ts(+test)`, `bloques/marcas/{LineaReferencia,MarcaTotal}.tsx`, las marcas de total y referencia en `Barras.tsx` y `Cifra.tsx` |

Pruebas de R:

- Cada grupo se compara con la suma de las filas de `freq_table_spss`.
- El mínimo se aplica después de agrupar.
- El promedio se compara con un cálculo de referencia.
- Casos en rojo: un cruce con dos filtros (tres variables) y un grupo que cita un código inexistente.

Capturas: `22-v14-maq-despues-datos-variables-acnur_acg`, `22-v17-maq-datos-cortes`, `22-v17-maq-datos-agrupaciones`, `22-v15-maq-datos-minimo`, `22-v18-maq-hab-agrupaciones-extremos`, `22-v18-maq-hab-cifra-promedio`, `22-v19-maq-estante-casillas`, `22-v14-maq-inspector-formato`, `14-condicional`.

### E4. Bloques de comparación y texto, y movimiento

Entrega: Cruce, Mapa de calor, Radar, Líneas, Dispersión, Hallazgo, Texto, Ficha técnica, bloque de Filtro e Imagen (logos desde `dashboard_config`); plantillas completas (Panorama, Preguntas, Comparaciones, Perfil de la muestra); el movimiento de la sección 6 del diseño (entrada escalonada, cambio de filtro sin pasar por cero, cifras que cuentan, reorden y `prefers-reduced-motion`).

| Carril | Archivos |
|---|---|
| backend-r | `api/R/dashboard_tablero_ficha.R` (nuevo), `dashboard_tablero_resolver_partes.R` (cruce con grupos y partes), `dashboard_tablero_plantillas.R`, `test-dashboard-tablero-ficha.R` (nuevo), `test-dashboard-tablero-plantillas.R` |
| frontend A | `bloques/{Cruce,MapaCalor,Radar,Lineas,Dispersion,Hallazgo,Texto,FichaTecnica,CorteBloque,Imagen}.tsx(+tests)` |
| frontend B | `bloques/animacion/*`, `modelo/movimiento.ts`, la entrada y el cambio de página en `vista/PaginaRender.tsx` |

Capturas: `22-v14-lec2-radar-acnur_acg`, `22-v18-lec-hab-series-final-acnur_acg`, `22-v18-lec-hab-series-final-acrconta`, `22-v15-lec-hallazgo-conteo`, `22-v18-lec-hab-acrconta-segmento`, `22-v18-maq-hab-completar-calor`, `22-v18-maq-hab-completar-radar`, `22-v18-maq-hab-empezar-acreditacion`. Secuencias de movimiento: `22-v18-lec-hab-seq-filtro-0..4`, `-seq-orden-0..4`, `-seq-pagina-0..4`, `-seq-conteos-entra-0..4`.

### E5. Lector completo y edición fina (dos escritores)

Entrega: resaltado cruzado, interacciones entre bloques (Filtra, Resalta, No afecta), vistas guardadas con enlace, detalle del puntero a medida, imagen PNG del bloque y de la página (`html-to-image`), pantalla completa, colores por lista, temas y los grupos Interacción y Animación del inspector.

| Carril | Archivos |
|---|---|
| frontend A | `lector/{Resaltado.ts,VistasGuardadas,DetallePuntero,ExportarImagen.ts,PantallaCompleta}.tsx(+tests)`, `editor/inspector/{Interaccion,Animacion}.tsx` |
| frontend B | `editor/colores/*`, `modelo/paletas.ts(+test)`, `editor/Temas.tsx` |

Capturas: `22-v18-lec-hab-resaltado`, `22-v18-maq-hab-interaccion-declarar`, `22-v15-maq-lienzo-inspector-interaccion`, `22-v18-lec-hab-detalle-claro`, `22-v18-lec-hab-detalle-oscuro`, `22-v18-lec-hab-oscuro`, `7-colores-selector`, `16-temas`, `22-v14-maq-despues-inspector-temas`.

### E6. Territorio

Entrega: el estudio declara su variable territorial en Datos; mapas de cobertura, de resultado y de burbujas en SVG, con áreas ordenadas enlazadas, zoom, leyenda graduada y el cambio entre casos y resultado; un área con menos de 5 casos sin dato; un estudio sin geografía no ofrece el mapa y dice por qué.

| Carril | Archivos |
|---|---|
| backend-r | `api/R/dashboard_tablero_geo.R` (nuevo: ubigeo, polígonos, simplificación), `api/inst/cartografia/peru_provincias.geojson` (desde `limitesPeru.json`, con su procedencia en `LEEME.md`), `router_dashboard_tablero.R` (`GET /geo`), `test-dashboard-tablero-geo.R` (nuevo) |
| frontend A | `bloques/{Mapa,AreasOrdenadas}.tsx(+tests)`, `modelo/proyeccion.ts(+test)` |
| frontend B | `datos/PestanaTerritorio` dentro de `PestanaFiltros.tsx` o en archivo propio, `editor/inspector` (medida del mapa) |

Capturas: `22-v18-lec-hab-mapa-burbujas`, `-mapa-zoom`, `-mapa-leyenda`, `-mapa-dobleclic`, `-seq-mapa-medida-0..4`, `22-v18-lec-hab-acnur_acg-mapa-dos-filtros` (según la decisión 4).

### E7. Recorridos (dos oleadas)

Entrega: el editor de presentación (tira de láminas, escenario 16:9, panel de la lámina), las 13 maquetas, tres estilos, patrón de lámina, anotaciones ancladas al dato, énfasis, construcción por partes, recorridos listos, Grabar paso desde Diseño y Vista previa, Presentar con transiciones y vista del expositor, explorar el tablero y volver, lectura por láminas e impresión a PDF.

| Carril | Archivos |
|---|---|
| backend-r | `api/R/dashboard_tablero_recorridos.R` (nuevo: integridad de cada paso contra páginas, bloques y filtros), `test-dashboard-tablero-recorridos.R` (nuevo), claves en `dashboard_tablero_paquete.R` |
| frontend A | `recorridos/*`, `estado/useRecorridosStore.ts(+test)` |
| frontend B | `vista/{Lamina,Presentacion,Anotaciones}.tsx`, `vista/maquetas/*`, `vista/usePresentacion.ts(+test)` |

Capturas: las familias `22-v14-rec-*`, `22-v14-rec2-*`, `22-v16-rec-*`, `22-v17-rec-*` y `22-v18-rec-*`. Incluye `22-v18-rec2-x1-imprimir-acnur_acg` y los hallazgos X1 a X15 de la séptima QA como lista de aceptación.

### E8. Publicación y visor completo

Entrega: Publicación > Paquete (qué viaja, cuánto pesa, revisión previa, progreso por etapas, resultado con la carpeta o el zip registrado como entregable) y Publicados local. También el panel "Efecto en el estudio" de Datos > Mínimo de casos (combinaciones completas, solo con conteos y sin publicar), que sale del mismo resumen del paquete; en E3 la pestaña no lo muestra. El visor lee el paquete abierto desde el disco y servido, mide su peso en cada compilación y entra en `make build` y en el CI.

| Carril | Archivos |
|---|---|
| backend-r | `dashboard_tablero_paquete.R` (datos también en `.js`, `recursos/geo.json` y logos, estados de páginas con filtro fijo, recuento de `TABLERO_PAQUETE_MAX_ESTADOS`), `test-dashboard-tablero-paquete.R`, `test-dashboard-tablero-publicar.R` |
| frontend A | `visor-tablero/*`, `Makefile` (meta `build`), `frontend/package.json` (`build`), `.gitignore`, `.github/workflows/quality.yml` solo si el `build` no basta (no comprobado) |
| frontend B | `publicacion/*` |

Capturas: `22-v15-maq-publicar-revision`, `-en-curso`, `-resultado`, `-error`, `-cancelado`, `-publicados`, `-publicados-vacio`, `22-v14-maq-despues-publicacion-final`, `22-v18-lec-hab-visor`.

### E9. QA de la matriz (D11)

QA independiente en los cinco viewports, con los cuatro estudios, accesibilidad y rendimiento (tiempo de resolver una página y peso del paquete). `make ui-quick-check UI_QA_ARGS='--route /tablero --ir dashboard/diseno ...'`, con readiness `data-audit-ready="tablero"` declarada.

## 5. Riesgos

| # | Riesgo | Qué se hace |
|---|---|---|
| R1 | Los bloques y el visor no pueden importar `src/components` ni `src/lib` (ADR §11), pero varios contratos del kit exigen justo eso. `tablasDelKit` exige `PulsoTable` y prohíbe una `<table>` nueva; `formatoDelModulo` (P4) exige `lib/formatoNumero`; `estadosDelKit` prohíbe un vacío dibujado a mano; `cajasPropias` es un ratchet sobre todo el CSS de `features/dashboard/`. También pueden chocar `letraPorRol`, `tooltipDelKit` y `dialogsDelKit` (sin comprobar) | Una lista declarada de carpetas de la superficie publicada (`superficiePublicada.ts`) que esos contratos leen, en E0 y con revisión de `guardian-contratos`. El editor sí usa el kit |
| R2 | El paquete abierto desde el disco no lee sus `.json` | Fila 32: datos también en `.js`. Se prueba en E1 con el visor de humo y en E8 con el paquete real |
| R3 | Peso del visor | Se mide desde E1. Si `motion` lo pasa de 300 kB, se usan transiciones CSS y la API de animaciones del navegador solo en el visor. Cifras sin medir |
| R4 | ¿Hace falta `R CMD INSTALL` para probar el paquete? | En desarrollo, `jobs.R:53` carga el código con `pkgload::load_all` cuando `PULSO_REPO_ROOT` está definido, y `system.file("visor")` debería apuntar a `api/inst/visor` por el atajo de `pkgload`. No lo comprobé, y el checklist dice lo contrario. Los tests llaman a `.tablero_paquete_armar` sin job. El instalador y el CI sí instalan. En E8, `verificador` hace una sola instalación controlada (`pgrep -f "R CMD INSTALL"`, sin `00LOCK-api`) para la prueba de punta a punta del job |
| R5 | Emparejar por rótulo: el prototipo arma los extremos favorables y los ubigeos buscando por rótulo | Se guarda por código. La plantilla propone y el analista confirma. Una categoría sin ubigeo único falla con su lista |
| R6 | El resolver admite hoy un cruce con dos filtros (fila 24), y el modelo descarta campos sin aviso (fila 3) | Se corrigen en E0 y E3, cada uno con su test en rojo |
| R7 | Cifras distintas en el mismo proyecto: el Dashboard actual no pondera | Lo dice el ADR en Consecuencias. La Ficha técnica nueva declara si la cifra está ponderada |
| R8 | Rendimiento en el editor: unos 0.086 s por bloque y estado (medido en P); la pestaña Preguntas pide una distribución por pregunta | Caché por revisión. Si una página de 12 bloques pasa de 1 s, se agrega un pedido por lote |
| R9 | Geometría: provincias solo en el frontend; distritos en 164 áreas urbanas | Se copian las provincias en E6. Fuera de cobertura, el mapa no se ofrece y se dice por qué |
| R10 | Archivos que otras sesiones también tocan: `lib/modules.ts`, `manifiesto.test.ts`, `Makefile` | Los tiene un solo carril por etapa y se commitean por nombre al cerrar la etapa |
| R11 | El schema se congela tarde | Se congela antes del próximo `/preparar-release`. Después, cualquier cambio de forma es `tablero/v2` |

## 6. Decisiones del dueño

| # | Qué decide | Opciones | Qué cambia |
|---|---|---|---|
| 1 | Cómo conviven las dos versiones mientras se construye | (a) Las cuatro secciones nuevas se ven desde E1, el módulo sigue abriendo en el Dashboard actual hasta la primera versión utilizable, y la sección vieja se rotula "Tablero anterior" (recomendada). (b) El módulo abre en el nuevo desde E1. (c) Las secciones nuevas solo se alcanzan por dirección hasta la primera versión | (a) se puede usar a medias sin cambiarle nada a quien abre el módulo. (b) adelanta la retroalimentación pero expone pantallas incompletas. (c) tiene la barra limpia, pero nadie las ve sin un enlace |
| 2 | Cuántos escritores por oleada | (a) Hasta tres (backend-r más dos frontend), como pidió para el prototipo (indicación 23). (b) Dos, como dice CLAUDE.md ("dos writers sin solape") | (a) unas 11 oleadas en total. (b) unas 15: el tercer carril pasa a la oleada siguiente |
| 3 | Qué entra en la primera versión utilizable | (a) E0 a E6 más E8: tablero con mapas y publicación como carpeta; recorridos después (recomendada por la prioridad P6). (b) Además E7, recorridos | (b) suma unas 3 oleadas antes de la primera entrega |
| 4 | Mapa con dos filtros (área más dos filtros, tres variables) | (a) El mapa responde a un filtro más su variable territorial. (b) Se mantiene como en el prototipo, con una enmienda del §7 que cuente el área como un filtro más | (a) se pierde lo que se vio en `17-mapa-dos-filtros`. (b) hacen falta revisión metodológica y más estados en el paquete |
| 5 | Enmienda del ADR 0151 | Aprobar o no: documento `v1` ampliado sin subir el schema; parámetros de alcance `filtro` y `vista`; inspector y biblioteca como zonas fijas; superficie publicada fuera del kit; datos del paquete legibles desde el disco | Sin ella no arranca E0 |

Respuestas de Gonzalo del 2026-11-20: decisión 1, opción (a); decisión 2, opción (a), ya autorizada en la indicación 23; decisión 3, opción (b), con Recorridos; decisión 4, opción (a), un filtro en mapas; decisión 5, se procede con la enmienda.

Sigue pendiente de antes la cuenta del destino público (D9), que no hace falta para la primera versión.

## 7. Estimación

Unidad: una oleada de escritores con su revisión y su verificación.

| Etapa | Oleadas | Escritores |
|---|---|---|
| E0 Contrato | 1 | 2 más el lead |
| E1 Esqueleto vertical | 1.5 | 3 |
| E2 Edición en el lienzo | 2 | 3 |
| E3 Datos y reglas | 2 | 3 |
| E4 Comparaciones, texto y movimiento | 2 | 3 |
| E5 Lector y edición fina | 1.5 | 2 |
| E6 Territorio | 1.5 | 3 |
| E7 Recorridos | 3 | 3 |
| E8 Publicación y visor | 2 | 3 |
| E9 QA de la matriz | 1 | QA y verificador |
| **Primera versión utilizable (E0 a E6, más E8 y E9)** | **14.5** | |
| Con recorridos | 17.5 | |

Fuera de la primera versión utilizable:

- Publicar a un destino con enlace, la lista de publicados en línea y el retiro (D9).
- El paso de los tableros viejos al modelo nuevo y el retiro de las pestañas actuales (D10).
- La base consultable (P2).
- Temas y plantillas propias que se reusan en otros estudios.
- Profundizar en el mapa de ciudad a distrito.
- La copia del recorrido en PPT y la conexión con las láminas de Gráficos (necesita su propio ADR).
- Dimensiones, FODA, matriz y medidor.
- Subir imágenes que no sean los logos de `dashboard_config`.

Sin recorridos (decisión 3), también E7.

## 8. Lo que no se comprobó

- Que `TabSemanticsAudit`, `modulesNavigation.test.ts`, `letraPorRol`, `tooltipDelKit`, `dialogsDelKit` y `movimiento.contract.test.ts` acepten una sección con `tabs: []`, la superficie publicada y el uso de `motion`: no los leí enteros.
- Que el job del paquete corra con `make dev-api` sin instalar el paquete (R4).
- El bloqueo de lectura desde el disco en el navegador de Electron y en los navegadores del cliente (R2).
- El peso real de React con `motion` y los bloques en el visor.
- Que `quality.yml` corra el `pnpm build` tal cual o con argumentos que dejen fuera `build:visor`.

## 9. Contratos transversales por etapa

De la revisión de contratos de la etapa E0 (2026-11-20). Dice con qué contrato del repo choca cada etapa y cómo se resuelve.

| Contrato | Choque previsto | Etapas | Qué hacer |
|---|---|---|---|
| `tablasDelKit` | Tablas del editor (Datos, Publicados) | E1, E3, E8 | Superficie: eximida, con lista de archivos que pueden tener `<table>`. Editor: cumplir con `PulsoTable` |
| `cajasPropias` | Hojas del editor (`tablero.css`, `editor/`, `datos/`, `recorridos/`, `publicacion/`) | E1 a E8 | Cumplir con `Panel`. Superficie eximida |
| `formatoDelModulo` | Regla P5 con clases `dash-*-vacio`; P4 con `toLocaleString` | E1, E4 | Cumplir: prefijo `tb-` y formateador puro con opciones. Enmendar los dos mensajes |
| `estadosDelKit` | Ninguno | | Cumplir |
| `letraPorRol` | `features/dashboard` está en `MODULOS`; los SVG en unidades de `viewBox` (radar, mapa, dispersión) | E1, E4, E6 | Cumplir con `var(--pulso-type-*)`, que el visor carga con `tipografia.css`. Excepciones con motivo para el texto de SVG. Enmendar para sumar `visor-tablero` con meta 0 |
| `pisoTipografico` | Miniaturas de lámina y marcos de dispositivo | E7, E8 | Cumplir o declarar excepción con motivo |
| `movimiento` | Entrada escalonada, redimensionar en vivo, barras que crecen, transiciones de lámina | E2, E4, E7 | Cumplir: `transform` y `opacity`, retardo de 90 ms o menos, o movimiento desde `motion` en línea |
| `microinteracciones`, `anilloUnicoDeFoco` | El visor no carga `theme.css` ni su anillo global | E1, E8 | Un solo anillo en la hoja del visor; si la cuenta, excepción declarada |
| `tokensDefinidos` | Hueco: da por definido un `--pulso-*` que solo vive en `theme.css`, que el visor no carga | E1 | Contrato nuevo: la CSS de la superficie solo usa tokens de `tokens.css`, `tokens-datos.css`, `movimiento.css` y `tipografia.css` |
| `dialogsDelKit` | Detalle del puntero, vista del expositor y desplegable del visor sin `Dialog` | E5, E7, E8 | Evitar `role="dialog"` (rol `tooltip`, Fullscreen API) o declarar una sola primitiva de la superficie en `PRIMITIVA` |
| `tooltipDelKit` | Solo mira `components/` | | Sin cambio |
| `inputsDelKit` | Casillas en filtros e inspector | E1, E3, E5 | Cumplir: superficie sin casillas, editor con `PulsoSwitch` y `PulsoFieldRow` |
| `indicadorDelKit` | Forma "segmentado" de `BarraFiltros` | E1, E3 | Clase propia o declararla |
| `GlidingTabList`, `TabSemanticsAudit` | Pestañas de página en el visor y la vista | E1, E8 | Superficie: `data-gliding-opt-out` con motivo. Tablist solo con más de una pestaña |
| `teclado` | `usePresentacion` y atajos del visor sin `lib/teclado` | E2, E7 | Editor: `lib/teclado`. Superficie: un helper puro en `modelo/`, con `metaKey` y `ctrlKey` en la misma línea y sin "⌘" |
| `toaster` | Aviso de "imagen exportada" en el visor | E5 | Sin región viva de avisos propia |
| `chunksSinCiclos` | `api-client` importa `modelo/` por valor | E1, E8 | Cumplir: `modelo/` sin chunk con nombre que importe la app. Mantener el test "modelo puro" |
| `lectoresDeDireccion` | `useAlcanceTablero` con `useSearchParams` en `tablero/navegacion/` queda marcado | E1 | Ubicar el lector de `vista` y `filtro` en `lib/navegacion/` (su dueño) o extender `useDireccion`. `direccionVisor.ts` sin `useSearchParams` |
| `panelesDeclarados`, `aliasLegacyNoSeEscribe`, `direccionesRenombradasNoSeEscriben` | `panelesTablero` | E1 | Cumplir. Inspector y biblioteca como zonas, según la enmienda |
| `modulesNavigation`, `uiQuickCheckNavigation`, `manifiesto.test`, `catalogos.test` | `tabs: []` y `pestanasDelDocumento` | E1 | Enmendar en el mismo commit (carril A), con `--ir dashboard/diseno` |
| `auditReadyRoutes`, `readinessQueSeDeclara`, `readinessAnidada` | `data-audit-ready="tablero"` | E1, E9 | Declarar la marca en el contrato de QA |
| `descargasContrato`, `entregablesRatchet` | Paquete registrado como entregable | E8 | Cumplir con el kit de entregables |
| `tarjetaAccionable`, `cssConcatenable`, `comillasRectas`, `ModuleChrome` | Tarjetas de plantilla y galería, `BarraDelModulo` | E1, E2 | Cumplir |
| `publicModeSinRouter` | Ninguno: `PublicArtifactApp` no cambia | | Sin cambio |
| Gate del área | `AREA=dashboard` no corre `src/api/dashboardTablero.test.ts` | Todas | Sumarlo a mano en los gates del plan |
