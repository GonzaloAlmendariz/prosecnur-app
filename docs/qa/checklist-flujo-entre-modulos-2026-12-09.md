# Checklist: flujo entre módulos (2026-12-09)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-09
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Recorrido de un estudio sintético de punta a punta en la app real: Ficha del estudio (telefónico, lista del cliente) → Formularios (armar, publicar revisión, exportar XLSForm y convertirlo con pyxform) → Material de campo (campaña telefónica con base del cliente) → Monitoreo telefónico → Procesamiento (carga con el formulario del editor, validación, analítica, Gráficos, Word y PPTX) → Dashboard. El objetivo es encontrar información que se pierde, se duplica o no se propaga entre módulos, enlaces rotos y nombres distintos para lo mismo.

Estados: hecho, bloqueado (decisión de Gonzalo), derivado (lo cierra el hilo dueño del archivo), nota.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| H1 | "Arma tu proyecto" ofrece Cálculo de muestra y Hojas de ruta en un estudio telefónico: la lista de módulos sugeridos no lee el tipo de la Ficha. | Home, armado del proyecto | hecho. Decisión de Gonzalo (09-12): "Filtrar por el tipo". `modulosSugeridos()` (features/home/modulosSugeridos.ts) quita Cálculo de muestra cuando el tipo no le fija modo (la muestra la entrega el cliente) y Hojas de ruta fuera de un territorial; sin tipo declarado se sugieren los siete. El "+" de la barra de módulos sigue ofreciendo todos. |
| H2 | La pantalla de carga del proyecto muestra el nombre del archivo y no el nombre del estudio de la Ficha. | BootGate | nota |
| H3 | La tarjeta de Material de campo del Home describe el flujo de aulas ("Espera la selección de la muestra") en un estudio telefónico. | `moduleCardModel.ts` | derivado al hilo de identidad (PR 40 toca el archivo) |
| H4 | La tarjeta de Monitoreo del Home decía "Sin tipo registrado" con la Ficha en telefónico. | `router_diseno_estudio.R`: `monitoring_family` cae a `.planner_modos(s)$monitoreo$familia` | hecho, test en `test-flujo-entre-modulos.R` |
| H5 | La ayuda del tipo en la Ficha no nombraba Material de campo ni Monitoreo, que también abren en ese modo. | `FichaDelEstudio.tsx` | hecho |
| H6 | Formularios pedía exportar el XLSForm y volver a cargarlo en Procesamiento, cuando Carga ya tiene "Usar el formulario del editor". | `formWorkflowView.ts` | hecho |
| H7 | El XLSForm exportado por el editor se convertía en un formulario vacío con pyxform: openxlsx escribe `<dimension ref="A1"/>` y openpyxl en modo de solo lectura lee una celda. | export del editor y materialización de revisiones | hecho en el PR 43 (`xlsx_corregir_dimension`), que llegó al mismo arreglo por otro camino; este PR no lo duplica. Comprobado con `xls2xform` |
| H8 | El diálogo de campaña nueva enlazaba a Hojas de ruta en un estudio telefónico. | `DialogoNuevaCampana.tsx` | hecho en el PR 39 (Material de campo), con la misma condición; este PR no lo duplica |
| H9 | La campaña telefónica mostraba "Casos de muestra 0, Respaldo 0" con una base del cliente de 200 y 40. | `CampanaTelefonicaShell.tsx` | derivado al hilo de Material de campo (PR 39 toca el archivo) |
| H10 | Monitoreo telefónico pide el universo por Google Sheets aunque Material de campo ya tiene la base del cliente con la muestra. | Monitoreo telefónico, fuente de universo | decidido por Gonzalo (09-12): la base del cliente de Material de campo por defecto, con Google Sheets como alternativa. Hecho el lado del motor en `monitoreo_universo_desde_material.R`: fuente virtual `kind = "material"`, `origen = "material"`, rol universo, y sus filas (llave, Origen, estratos; sin nombre ni teléfonos) al unir cada lectura; un universo conectado a mano gana. Test en `test-monitoreo-universo-desde-material.R`. La tarjeta de Insumos la pinta el hilo de Monitoreo. Límite: las cifras de universo aparecen tras el primer Actualizar, que necesita una fuente de respuestas conectada |
| H11 | La llave del caso no es común: Material la llama "Código" o "Cod pulso", Monitoreo espera "CodPulso" en las respuestas y el formulario usa su propio identificador; Formularios no sabe cuál es. | Material, Monitoreo y Formularios | hecho. Decisión de Gonzalo (09-12): la llave se declara en Material de campo y la heredan los demás. `estudio_llave_del_caso()` (api/R/estudio_llave_del_caso.R) toma la de la primera campaña telefónica con configuración guardada; Monitoreo la pone al frente de sus campos de universo y de respuesta en cada sincronización (antes una respuesta con `codigo_de_usuario` no se emparejaba: lo prueba test-estudio-llave-del-caso.R); el editor de formularios avisa "Falta la pregunta de la llave del caso" con el nombre sugerido, en la cabecera y en la tarjeta de la biblioteca con la misma cifra (shell/llaveDelCaso.ts). |
| H12 | Monitoreo rotula la fuente como "Encuesta en Kobo" aunque el dato puede venir de otra plataforma. | Monitoreo, fuentes | derivado al hilo de Monitoreo |
| H13 | La biblioteca de Formularios ofrecía importar como "instrumento del estudio" un formulario que ya era ese instrumento (comparaba nombre y número de preguntas). | `instrumentoDelEstudio.ts` + `form_id` en `xlsform_instrumento_estudio.R` | hecho, test en vitest y testthat |
| H14 | El aviso de Formularios nombraba la base por su identificador interno ("default"). | `formWorkflowView.ts` | hecho |
| H15 | Carga no avisaba cuando la base sigue con una revisión del formulario anterior a la última publicada. | `.instrument_revision_vigencia` + `InstrumentRevisionBindingNotice.tsx` | hecho, tests en vitest y testthat |
| H16 | El aviso de Carga sin coincidencia pedía exportar y volver a cargar el formulario antes de mencionar "Usar el formulario del editor". | `InstrumentRevisionBindingNotice.tsx` | hecho |
| H17 | En Gráficos, "Armar el resumen ejecutivo" con "Elegir todas" inserta una lámina "Aperturas por grupo" con error que bloquea la exportación. | Gráficos, resumen ejecutivo | derivado al hilo de Procesamiento |
| H18 | La lámina de cobertura toma padrón y meta solo de Cálculo de muestra o de Monitoreo de acreditación; no usa la base del cliente de Material de campo. | Gráficos, cobertura | cerrado sin cambio. Decisión de Gonzalo (09-12): "Dejarlo como está". |
| H19 | El Dashboard abría como "Tablero sin título" con el nombre del estudio declarado en la Ficha. | `dashboard_tablero_modelo.R`: `.tablero_leer` | hecho, test en `test-flujo-entre-modulos.R` |
| H20 | El formato de la base del cliente que descarga Material de campo no abría con openpyxl (relaciones de dibujo huérfanas). | `collection_telefonica_base_cliente.R` | hecho, test en `test-collection-telefonica-base-cliente.R` (rojo sin el arreglo). También corrige su rango "A1" con `xlsx_corregir_dimension` (del PR 43, ya en main) |
| H21 | El skill `dominio-prosecnur` listaba módulos retirados (Planner, Bitácora). | `.claude/skills/dominio-prosecnur/SKILL.md` | hecho, `sync-agentic-os --check` verde |

## Estudio territorial (Encuesta de opinión pública, Lima Metropolitana)

Proyecto sintético de la práctica de Material de campo (manzanas de demostración, 800 entrevistas en 100 manzanas). Las cifras cuadran entre módulos: el Home, Material de campo y Monitoreo dicen 100 titulares, 100 reemplazos, meta 800 y 498 que cuentan; la meta por distrito de Monitoreo es 8 por titular de Material (Lima 56, Ate 120, Comas 104); los estados de campo de Material (48 finalizadas, 19 en campo, 4 reemplazadas, 29 sin estado) calzan con las 48 completas, 23 en curso y 29 sin iniciar de Monitoreo.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| T1 | Carga, al traer el trabajo de campo de Monitoreo, decía "No defendibles excluidas 21" junto a 448 y 50: la suma daba 519 de 517. El 21 es la cuenta de casos con GPS lejos, que están en observación y sí entran; los que quedan fuera son los 19 que Monitoreo marca como "No cuentan". | `carga_monitoreo_handoff.R`: excluidas = total menos procesables | hecho, test en `test-carga-monitoreo-handoff.R` con las cifras del recorrido |
| T2 | La misma tarjeta nombraba estudios internos ("Corte territorial ACG", "Corte telefónico PDM") y usaba otras palabras que Monitoreo para lo mismo ("Validadas", "En revisión"). Ahora dice "Sin observación", "En observación" y "No cuentan", como el embudo de Monitoreo. | `CargaMonitoringDiscovery.tsx` | hecho, huellas de caracterización de Carga regeneradas (solo cambia el texto) |
| T3 | La primera apertura del proyecto tarda unos 6 minutos en la nube (el precalentamiento de mapas corre 220 s). | apertura del proyecto | nota: medir en el Mac antes de tocarlo |
| T4 | En Material de campo, cuando una titular está "Reemplazada", la fila de su reemplazo no muestra encuestador ni estado, aunque Monitoreo ya le hereda el encuestador de la titular (ADR 0149, regla 5). | tabla de Origen de la campaña territorial | derivado al hilo de campañas territoriales |

## Estudio de aulas (proyecto canónico de auditoría)

Las bases de Procesamiento de este proyecto son las de la auditoría canónica y no salen de su Monitoreo, así que sus cifras no se comparan con las del campo. Lo que sí se comparó: Cálculo de muestra (4 aulas titulares, 32 estudiantes, 3 facultades), Material de campo (4 de 4 titulares con enlace) y Monitoreo (meta 32, 8 que cuentan de 12) cuadran.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| A1 | La tarjeta de Monitoreo del Home decía "8 casos válidas" (concordancia). | `moduleCardModel.ts` | hecho: "8 encuestas válidas" |
| A2 | La tarjeta de Monitoreo del Home no muestra avance ni meta en aulas ("8 válidas de 12"), mientras Monitoreo dice 25 % (8 de 32): los indicadores que Monitoreo guarda para el Home no traen la meta del plan. | espejo de indicadores de aulas (`monitoreo_overview_facts.R`) y armado del Home | derivado al hilo de Monitoreo |
| A3 | Cuota por facultad: "2 efectivas de 8, faltan 8" y "6 de 16, faltan 16"; la brecha sale de las celdas facultad por sexo y no descuenta las efectivas sin sexo que la columna sí cuenta. | `monitoreo_aulas_avance_celdas.R` / `monitoreo_aulas_avance_cuota.R` | derivado al hilo de Monitoreo |
| A4 | "El facultad sale del plan de cursos-horario" (artículo fijo en masculino). | `porFacultadModelo.ts` | derivado al hilo de Monitoreo |
| A5 | Los hechos del proyecto que lee el Home siguen trayendo la Bitácora (retirada por el ADR 0124), y Material publica `with_link 0` junto a una campaña con 4 de 4 con enlace. | `project_overview.R` | nota: no se ve en pantalla |

## Estudio multiactor (proyecto de referencia anonimizado)

Monitoreo reporta 4 públicos con meta 287 y 188 efectivas; la base de Procesamiento (172 registros) se cargó directo desde la plataforma y no pasa por Monitoreo, así que no se compara.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| M1 | El Home decía "188 de 287 efectivas" sin decir cuánto falta: la cifra "faltan" sin compensar entre públicos ya la sabía leer la tarjeta, pero nadie la publicaba. Con Egresados en 157 de 108, meta menos efectivas daría 99 cuando faltan 148. | `monitoreo_overview_facts.R` (`.monitoreo_overview_faltan`) y `project_overview.R` | hecho, test en `test-flujo-entre-modulos.R` con las cifras del recorrido |
| M2 | El tipo se llama "Aulas universitarias" en la Ficha y "Cursos-horario" en la tarjeta de Monitoreo del Home y en el modo de Monitoreo; "Multiactor" coincide en los tres. | `copiaDelEstudio.ts`, `moduleCardModel.ts`, `modules.ts` | hecho: Gonzalo eligió "Aulas universitarias" (09-12). Cambian el modo de Monitoreo, la tarjeta del Home y el registro de familias; "Cursos-horario" queda donde nombra la unidad |

Notas del recorrido:

- Carga dice "Formulario cargado (XLSForm)" también cuando el formulario vino del editor. Menor; queda como nota.
- Lo que depende de cuentas externas (Kobo, Google Sheets, Mailchimp) no se pudo recorrer en la nube; Monitoreo se revisó hasta la configuración de fuentes.
- La vista previa de LibreOffice de Word y PPTX falla en la nube por el entorno, no por el producto; los archivos se abrieron con python-docx y python-pptx.
