# Checklist: flujo entre módulos (2026-12-09)

Recorrido de un estudio sintético de punta a punta en la app real: Ficha del estudio (telefónico, lista del cliente) → Formularios (armar, publicar revisión, exportar XLSForm y convertirlo con pyxform) → Material de campo (campaña telefónica con base del cliente) → Monitoreo telefónico → Procesamiento (carga con el formulario del editor, validación, analítica, Gráficos, Word y PPTX) → Dashboard. El objetivo es encontrar información que se pierde, se duplica o no se propaga entre módulos, enlaces rotos y nombres distintos para lo mismo.

Estados: hecho, bloqueado (decisión de Gonzalo), derivado (lo cierra el hilo dueño del archivo), nota.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| H1 | "Arma tu proyecto" ofrece Cálculo de muestra y Hojas de ruta en un estudio telefónico: la lista de módulos sugeridos no lee el tipo de la Ficha. | Home, armado del proyecto | bloqueado: propuesta de que la Ficha se llene primero y filtre los módulos sugeridos |
| H2 | La pantalla de carga del proyecto muestra el nombre del archivo y no el nombre del estudio de la Ficha. | BootGate | nota |
| H3 | La tarjeta de Material de campo del Home describe el flujo de aulas ("Espera la selección de la muestra") en un estudio telefónico. | `moduleCardModel.ts` | derivado al hilo de identidad (PR 40 toca el archivo) |
| H4 | La tarjeta de Monitoreo del Home decía "Sin tipo registrado" con la Ficha en telefónico. | `router_diseno_estudio.R`: `monitoring_family` cae a `.planner_modos(s)$monitoreo$familia` | hecho, test en `test-flujo-entre-modulos.R` |
| H5 | La ayuda del tipo en la Ficha no nombraba Material de campo ni Monitoreo, que también abren en ese modo. | `FichaDelEstudio.tsx` | hecho |
| H6 | Formularios pedía exportar el XLSForm y volver a cargarlo en Procesamiento, cuando Carga ya tiene "Usar el formulario del editor". | `formWorkflowView.ts` | hecho |
| H7 | El XLSForm exportado por el editor se convertía en un formulario vacío con pyxform: openxlsx escribe `<dimension ref="A1"/>` y openpyxl en modo de solo lectura lee una celda. | export del editor y materialización de revisiones | hecho en el PR 43 (`xlsx_corregir_dimension`), que llegó al mismo arreglo por otro camino; este PR no lo duplica. Comprobado con `xls2xform` |
| H8 | El diálogo de campaña nueva enlazaba a Hojas de ruta en un estudio telefónico. | `DialogoNuevaCampana.tsx` | hecho en el PR 39 (Material de campo), con la misma condición; este PR no lo duplica |
| H9 | La campaña telefónica mostraba "Casos de muestra 0, Respaldo 0" con una base del cliente de 200 y 40. | `CampanaTelefonicaShell.tsx` | derivado al hilo de Material de campo (PR 39 toca el archivo) |
| H10 | Monitoreo telefónico pide el universo por Google Sheets aunque Material de campo ya tiene la base del cliente con la muestra. | Monitoreo telefónico, fuente de universo | bloqueado: decisión de Gonzalo (recomendado: Monitoreo toma el universo de Material de campo) |
| H11 | La llave del caso no es común: Material la llama "Código" o "Cod pulso", Monitoreo espera "CodPulso" en las respuestas y el formulario usa su propio identificador; Formularios no sabe cuál es. | Material, Monitoreo y Formularios | bloqueado: propuesta de declarar la llave una vez en la Ficha |
| H12 | Monitoreo rotula la fuente como "Encuesta en Kobo" aunque el dato puede venir de otra plataforma. | Monitoreo, fuentes | derivado al hilo de Monitoreo |
| H13 | La biblioteca de Formularios ofrecía importar como "instrumento del estudio" un formulario que ya era ese instrumento (comparaba nombre y número de preguntas). | `instrumentoDelEstudio.ts` + `form_id` en `xlsform_instrumento_estudio.R` | hecho, test en vitest y testthat |
| H14 | El aviso de Formularios nombraba la base por su identificador interno ("default"). | `formWorkflowView.ts` | hecho |
| H15 | Carga no avisaba cuando la base sigue con una revisión del formulario anterior a la última publicada. | `.instrument_revision_vigencia` + `InstrumentRevisionBindingNotice.tsx` | hecho, tests en vitest y testthat |
| H16 | El aviso de Carga sin coincidencia pedía exportar y volver a cargar el formulario antes de mencionar "Usar el formulario del editor". | `InstrumentRevisionBindingNotice.tsx` | hecho |
| H17 | En Gráficos, "Armar el resumen ejecutivo" con "Elegir todas" inserta una lámina "Aperturas por grupo" con error que bloquea la exportación. | Gráficos, resumen ejecutivo | derivado al hilo de Procesamiento |
| H18 | La lámina de cobertura toma padrón y meta solo de Cálculo de muestra o de Monitoreo de acreditación; no usa la base del cliente de Material de campo. | Gráficos, cobertura | bloqueado: decisión metodológica |
| H19 | El Dashboard abría como "Tablero sin título" con el nombre del estudio declarado en la Ficha. | `dashboard_tablero_modelo.R`: `.tablero_leer` | hecho, test en `test-flujo-entre-modulos.R` |
| H20 | El formato de la base del cliente que descarga Material de campo no abría con openpyxl (relaciones de dibujo huérfanas). | `collection_telefonica_base_cliente.R` | hecho, test en `test-collection-telefonica-base-cliente.R` (rojo sin el arreglo). Su rango "A1" se corrige cuando entre el PR 43, sumando ahí la misma llamada |
| H21 | El skill `dominio-prosecnur` listaba módulos retirados (Planner, Bitácora). | `.claude/skills/dominio-prosecnur/SKILL.md` | hecho, `sync-agentic-os --check` verde |

## Estudio territorial (Encuesta de opinión pública, Lima Metropolitana)

Proyecto sintético de la práctica de Material de campo (manzanas de demostración, 800 entrevistas en 100 manzanas). Las cifras cuadran entre módulos: el Home, Material de campo y Monitoreo dicen 100 titulares, 100 reemplazos, meta 800 y 498 que cuentan; la meta por distrito de Monitoreo es 8 por titular de Material (Lima 56, Ate 120, Comas 104); los estados de campo de Material (48 finalizadas, 19 en campo, 4 reemplazadas, 29 sin estado) calzan con las 48 completas, 23 en curso y 29 sin iniciar de Monitoreo.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| T1 | Carga, al traer el trabajo de campo de Monitoreo, decía "No defendibles excluidas 21" junto a 448 y 50: la suma daba 519 de 517. El 21 es la cuenta de casos con GPS lejos, que están en observación y sí entran; los que quedan fuera son los 19 que Monitoreo marca como "No cuentan". | `carga_monitoreo_handoff.R`: excluidas = total menos procesables | hecho, test en `test-carga-monitoreo-handoff.R` con las cifras del recorrido |
| T2 | La misma tarjeta nombraba estudios internos ("Corte territorial ACG", "Corte telefónico PDM") y usaba otras palabras que Monitoreo para lo mismo ("Validadas", "En revisión"). Ahora dice "Sin observación", "En observación" y "No cuentan", como el embudo de Monitoreo. | `CargaMonitoringDiscovery.tsx` | hecho, huellas de caracterización de Carga regeneradas (solo cambia el texto) |
| T3 | La primera apertura del proyecto tarda unos 6 minutos en la nube (el precalentamiento de mapas corre 220 s). | apertura del proyecto | nota: medir en el Mac antes de tocarlo |
| T4 | En Material de campo, cuando una titular está "Reemplazada", la fila de su reemplazo no muestra encuestador ni estado, aunque Monitoreo ya le hereda el encuestador de la titular (ADR 0149, regla 5). | tabla de Origen de la campaña territorial | derivado al hilo de campañas territoriales |

Notas del recorrido:

- Carga dice "Formulario cargado (XLSForm)" también cuando el formulario vino del editor. Menor; queda como nota.
- Lo que depende de cuentas externas (Kobo, Google Sheets, Mailchimp) no se pudo recorrer en la nube; Monitoreo se revisó hasta la configuración de fuentes.
- La vista previa de LibreOffice de Word y PPTX falla en la nube por el entorno, no por el producto; los archivos se abrieron con python-docx y python-pptx.
