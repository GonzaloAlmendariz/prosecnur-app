# Checklist: subida de archivos en Carga

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-23
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 1, 2026-11-23. Pedido de Gonzalo: la ventana de subir archivos de Procesamiento se demora, no deja claro qué hacer, no dice cuándo corresponde una sola base y el panel de una o varias bases sale en la esquina superior derecha.

Reproducido en una copia propia de la app (backend 8973, frontend 5293) con un proyecto vacío y los archivos de muestra `api/inst/samples/demo_instrumento.xlsx` (35 KB) y `demo_data.xlsx` (700 KB, 1,631 filas y 72 columnas), a 1440x1000.

Estado al 2026-11-23 por la noche: corregido y visto en pantalla a 1440x1000; la relación y la subida también a 1024x600.

## Indicaciones del pedido

| N.º | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | El panel de una o varias bases sale en la esquina superior derecha, no centrado | `pestanas/bases/RelacionEntreBases.tsx`, `panelesCarga.ts` | Corregido, pendiente de visto bueno de Gonzalo |
| 2 | No se sabe cuándo corresponde una sola base | `CargaTopologyDecision.tsx` | Corregido, pendiente de visto bueno de Gonzalo |
| 3 | No se entiende qué hacer ni cómo hacerlo en la ventana de subida | `pestanas/bases/AgregarBase.tsx`, `SubidaDeUnaBase.tsx`, `pestanas/TarjetaSubida.tsx` | Corregido, pendiente de visto bueno de Gonzalo |
| 4 | Se demora mucho | `api/R/carga_sin_rastro.R`, `router_carga.R` (`estudio_init_default_base`), `data_normalizer.R` | Corregido, medido |
| 5 | La ventana está con errores | Ver hallazgos 5.1 a 5.6 | Corregido, pendiente de visto bueno de Gonzalo |
| 6 | Revisión de toda la parte de Carga | Este documento | Parcial: ver "Fuera de esta tanda" |
| 7 | (2026-11-24) La interfaz del paso Datos: cada paso o etapa mejor centrado y sin tanto texto amontonado | `pestanas/bases/AgregarBase.tsx`, `pestanas/TarjetaSubida.tsx`, `RespuestasResumen.tsx` | Corregido, pendiente de visto bueno de Gonzalo |
| 8 | (2026-11-24) Seguir con las ventanas de SurveyMonkey y KoboToolbox | `pestanas/PanelPlataforma.tsx`, `pestanas/usePlataformaCarga.tsx` | Corregido, pendiente de visto bueno de Gonzalo |

## Hallazgos

| N.º | Hallazgo | Cómo se comprobó | Dónde vive | Estado |
|---|---|---|---|---|
| 1.1 | "Relación entre las bases" es un panel lateral de alto según contenido: queda pegado arriba a la derecha con toda la página velada | Captura con `?panel=relacion`; caja medida en x=920, y=0, 520 de ancho sobre un viewport de 1440 | `RelacionEntreBases.tsx` (`Sideover`), `panelesCarga.ts` (`clase: "sideover"`) | Corregido, visto en pantalla |
| 2.1 | Las opciones dicen qué son y no cuándo se usan; "Hermanas independientes" no coincide con "Bases independientes" de la franja | Lectura del panel abierto | `CargaTopologyDecision.tsx`, `CargaTopologyPlanBanner.tsx` | Corregido, visto en pantalla |
| 2.2 | En un proyecto sin bases la franja dice "Una base" y el panel no trae ninguna opción marcada | `input[type=radio]` leídos en el panel: los dos en `false` | `CargaTopologyDecision.tsx` (modo `undecided`) | Corregido, visto en pantalla |
| 2.3 | "Aplicar" se habilita con "Varias bases" sin haber elegido cómo se relacionan | Captura del panel con solo "Varias bases" marcado | `relacionBorrador.ts` | Corregido, visto en pantalla |
| 2.4 | Agregar la segunda base pide siete pasos: Agregar base, Varias bases, la relación, Aplicar, Activar varias bases, Agregar base otra vez y el origen | Recorrido en pantalla | `RelacionEntreBases.tsx`, `CargaTopologyPlanBanner.tsx`, `PestanaBases.tsx` | Corregido, visto en pantalla |
| 2.5 | Con una base cargada, "Agregar otra base desde Archivos" abre la relación entre las bases sin decir por qué | Clic en el origen: la dirección pasa a `?panel=relacion` | `PestanaBases.tsx` | Corregido, visto en pantalla |
| 3.1 | Al subir el formulario de la primera base el título cambia de "Agregar base" a "Cambiar la fuente" y aparece "Lo que traigas reemplaza el formulario o las respuestas que tiene la base" | Captura tras subir solo el formulario | `PestanaBases.tsx` (`cambiaFuente = unaBaseConArchivos`) | Corregido, visto en pantalla |
| 3.2 | Mientras se sube o se lee un archivo el diálogo no muestra avance: el aviso "Subiendo" y "Procesando" se dibuja en la página, detrás del velo | Registro de `role=status` durante la subida: el aviso está fuera de `.pulso-dialog` | `CargaPage.tsx` (`AvisosDeCarga`), `TarjetaSubida.tsx` | Corregido, visto en pantalla |
| 3.3 | Durante la lectura de las respuestas su tarjeta dice "En espera", "Carga el formulario primero" y "Disponible después de cargar el formulario", con el formulario ya cargado | Captura a 1 s de iniciar la subida de respuestas | `TarjetaSubida.tsx` (`disabled` mezcla "ocupado" y "falta el formulario") | Corregido, visto en pantalla |
| 3.4 | Con los dos archivos listos el diálogo no ofrece cómo terminar: el pie solo tiene "Atrás" y Esc | Captura con las dos tarjetas en "Listo" | `AgregarBase.tsx` | Corregido, visto en pantalla |
| 3.5 | El paso "Datos" con una base tiene alto fijo y la mitad inferior queda vacía | Captura del diálogo | `AgregarBase.tsx` (`formularioFijo`) | Corregido, visto en pantalla |
| 3.6 | Cada tarjeta explica dos veces lo mismo: la línea bajo el título y un recuadro ("Sin este archivo, la app no sabe qué variables significan qué") | Captura del diálogo | `SubidaDeUnaBase.tsx` (`whatIs`) | Corregido, visto en pantalla |
| 3.7 | En el estudio sin bases las tarjetas de origen quedan arriba y el aviso "El estudio todavía no tiene bases" flota en medio del panel | Captura de Bases vacía | `pestanas/bases/ColeccionDeBases.tsx`, `bases.css` | Corregido, visto en pantalla |
| 4.1 | Subir las respuestas tarda 4.1 s para 1,631 filas: el archivo se lee y se normaliza dos veces en el mismo pedido | `curl` a `/api/carga/data`: 4.15 s; `Rprof` sobre `.carga_procesar_data`: 3.90 s, de ellos 2.83 s en `estudio_init_default_base` (segunda lectura y normalización) y 1.24 s en `.bases_normalize_select_multiple_other` | `carga_sin_rastro.R`, `router_carga.R`, `data_normalizer.R` | Corregido: por HTTP, de 2.2 a 2.5 s a 0.8 a 1.0 s (servidor caliente) |
| 4.2 | La revisión que sigue a la subida lee y normaliza el archivo una tercera vez | `curl` a `/api/carga/review`: 1.01 s; `Rprof`: `.carga_normalized_data_for_export` | `router_carga.R` o donde viva `.carga_review_payload` | Corregido: de 0.35 s a 0.014 s |
| 4.3 | Reemplazar el formulario con respuestas ya cargadas tarda 4.6 s y mientras tanto el backend no atiende nada más (el chequeo de salud tardó 4.2 s) | Tiempos de `fetch` registrados en la página | `carga_formulario_del_editor.R` (`.carga_procesar_instrumento`) | Corregido: de 1.3 s a 0.35 s |
| 4.4 | Abrir un proyecto vacío tardó entre 33 y 49 s en la copia de desarrollo | Trabajo `project.warmup`: 139 ms de tarea real, el resto es el proceso de fondo cargando el código fuente (`pkgload::load_all`, `jobs.R:102`) | `api/R/jobs.R` | No es defecto del producto: con el paquete instalado el proceso de fondo hace `library(prosecnurapp)`. Solo afecta a quien corre la app desde el código |
| 5.1 | La primera subida de respuestas muestra "Respuestas actualizadas. Sigue con 0 respuestas." encima de "1,631 respuestas y 72 columnas" | Captura; el backend responde `cambios: {}` y `normalizarCambiosDeRespuestas` lo convierte en un cambio con ceros | `frontend/src/api/estudio.ts` | Corregido, visto en pantalla |
| 5.2 | El aviso "Respuestas actualizadas" sigue en pantalla después de reemplazar el formulario | Captura tras reemplazar el formulario | `accionesDeInsumos.ts` | Corregido, visto en pantalla |
| 5.3 | El diálogo de variables fuera del formulario se abre encima del diálogo de subida, con dos velos | Captura tras subir las respuestas | `CargaPage.tsx` (`ReconciliacionExtraDialog`) | Corregido: espera a que se cierre la subida; visto en pantalla |
| 5.4 | El nombre del archivo del formulario se lee "demo  _instrumento.xlsx", con un hueco | Captura del inspector de la base | `pestanas/bases/InspectorDeBase.tsx` | Corregido, visto en pantalla |
| 5.5 | "Normalización aplicada" se escribía letra por letra ("alias i -> 0") | Captura a 1024x600; el backend mandaba un vector con nombres como texto | `api/R/carga_vista_previa_json.R`, `pestanas/cargaPaginaModelo.ts` | Corregido, visto en pantalla |
| 5.6 | Al crear una segunda base desde archivos el diálogo quedaba vacío y pedía otra vez los archivos | Recorrido en pantalla | `pestanas/bases/AgregarBase.tsx`, `fuentes/NuevaBaseArchivos.tsx` | Corregido, visto en pantalla |
| 5.7 | La ayuda del nombre decía que se toma del formulario; el motor numera ("Base 1") | `session_store.R:1198` y captura | `fuentes/NuevaBaseArchivos.tsx` | Corregido |
| 5.9 | Si a la base le falta una sola columna, la tarjeta de respuestas se caía: el backend manda "p3" y no una lista, y Revisión perdía el nombre | Subida de una copia de la base de muestra sin la columna `p3`: `missing_columns` llega como texto | `respuestasResumenModel.ts`, `api/xlsformEditor.ts` | Corregido |
| 5.8 | El estado de la tarjeta salía a 16 px con el título a 13 px, y las tarjetas con alturas distintas: el diálogo se dibuja fuera de `.pulso-carga-frame` y no recibe sus reglas | Estilos computados en el navegador | `pestanas/tarjetaSubida.css`, `TarjetaSubida.tsx` | Corregido, visto en pantalla |
| 6.1 | Los pasos del recorrido quedan a la izquierda, en un recuadro vacío en su mitad derecha | Captura de Gonzalo, 2026-11-24 | `AgregarBase.tsx` (banda de pasos del diálogo), `bases.css` | Corregido: centros medidos a 168 px exactos y el grupo al centro del diálogo; visto a 1440x1000, 1366x768 y 1024x600 |
| 6.2 | El formulario y las respuestas comparten un paso: dos tarjetas de alto igual con una vacía en dos tercios | Captura de Gonzalo | `AgregarBase.tsx`, `SubidaDeUnaBase.tsx`, `agregarBaseModel.ts` (`foco=archivos~respuestas`) | Corregido: un paso por archivo, con "Siguiente" y "Listo", y el motivo mientras no se puede seguir |
| 6.3 | El resultado de las respuestas son dos frases largas y un listado con todas las columnas de cada selección múltiple | Captura de Gonzalo | `RespuestasResumen.tsx`, `respuestasResumenModel.ts` | Corregido: tres cifras y dos filas plegables con su conteo; lo que falta se avisa arriba |
| 6.4 | Al reabrir el proyecto el paso no dice qué tiene la base: las cifras de la lectura no se guardan | Recarga con la base cargada | `PestanaBases.tsx`, `SubidaDeUnaBase.tsx` | Corregido: nombre del archivo, respuestas y columnas registradas; las cifras del formulario solo salen tras subirlo |
| 6.5 | El aviso de lo que cambió al reemplazar quedaba debajo de todo | Captura tras reemplazar las respuestas | `pestanas/tarjetaSubida.css` | Corregido, visto en pantalla |
| 7.1 | El panel de plataforma vuelve a preguntar la plataforma elegida en "Origen" | Captura, 2026-11-24 | `PanelPlataforma.tsx` | Corregido, visto en pantalla |
| 7.2 | En "Agregar una fuente", cambiar a KoboToolbox y pulsar importar creaba o reemplazaba una base en vez de sumar la fuente: la rama de Kobo no mira la base de destino | Lectura de `onPlatformImport` | `PanelPlataforma.tsx`, `usePlataformaCarga.tsx` | Corregido: sin la pestaña no hay cómo llegar a esa rama |
| 7.3 | El catálogo no aparece hasta pulsar "Actualizar catálogo", al lado de otro botón sin rótulo que hace lo mismo a la fuerza | Captura | `PanelPlataforma.tsx` | Corregido: se lee al entrar, una vez por conexión, y queda un botón "Actualizar" |
| 7.4 | El catálogo de SurveyMonkey se cortaba en 80 encuestas sin decirlo, y la búsqueda no hacía nada hasta volver a actualizar | Con la cuenta real: 163 encuestas en los últimos 3 años | `usePlataformaCarga.tsx`, `catalogoPlataforma.ts` | Corregido: se lee completo y la búsqueda filtra al escribir, sin tildes |
| 7.5 | La primera fuente quedaba elegida sola: se podía importar la equivocada | Lectura de `loadPlatformCatalog` | `usePlataformaCarga.tsx` | Corregido: nada elegido de antemano, y la elegida se nombra junto a "Importar" |
| 7.6 | Importar sobre una base con archivos la reemplazaba sin confirmar | Lectura de `onPlatformImport` (desde Monitoreo sí se confirma) | `usePlataformaCarga.tsx` | Corregido, con prueba |
| 7.7 | Sin conexión, el panel decía "Elige una conexión" sin cómo hacerlo | Captura | `PanelPlataforma.tsx` | Corregido: "Abrir conexiones" lleva a Configuración; visto en pantalla |
| 7.8 | La importación aparecía encima del catálogo, con todo lo demás a la vista | Lectura y captura | `AgregarBase.tsx` | Corregido: "Importación" es el tercer paso; vistos en pantalla en curso, con error y lograda, con respuestas simuladas |
| 7.9 | Recuadros anidados, identificadores ("Survey ID", "Asset") y "Parciales" sin decir de qué | Captura | `PanelPlataforma.tsx`, `panelPlataforma.css` | Corregido, visto en pantalla |

Medición de 4.1 a 4.3: dos copias del backend, la de `HEAD` y la nueva, levantadas a la vez y alternando cuatro rondas por HTTP con los archivos de muestra. La primera subida tras levantar el servidor es más lenta en las dos (6.5 s antes, 3.6 s ahora, con la máquina cargada), por la compilación de R al vuelo.

## Fuera de esta tanda

Monitoreo, el asistente de varias bases desde archivos, el de varias fuentes o encuestas a la vez y la base .sav no se recorrieron en pantalla. "Agregar una fuente" comparte el catálogo nuevo y se comprobó por pruebas, no en pantalla: exige una base de SurveyMonkey ya importada. No se importó ninguna fuente real. `CargaTopologyPlanBanner.tsx` y las reglas `.pulso-upload-*` y `.pulso-platform-*` de `carga-v2.css` y `theme.css` quedaron sin uso.
