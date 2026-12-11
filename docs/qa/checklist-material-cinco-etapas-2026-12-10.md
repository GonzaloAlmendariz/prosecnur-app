# Checklist: Material de campo en cinco etapas (2026-12-10)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-10
Autoridad: pedido de Gonzalo del 2026-12-10 tras la capacitación de Material de campo: un recorrido formal y ordenado para todas las campañas.

Decisión: [ADR 0161](../adrs/0161-material-de-campo-en-cinco-etapas.md). Aprobada por Gonzalo el 10-12.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Cinco secciones (Preparación, Revisión, Salida a campo, Seguimiento, Cierre) en correo, telefónica, aulas y territorial | `lib/modules.ts`, `navegacion*.ts` de cada canal | hecho (commit 939ddfdf) |
| 2 | Direcciones de antes como alias (secciones y pestañas) | `navegacion.ts`, `navegacionTelefonica.ts`, `navegacionTerritorial.ts`, `navegacionCorreo.ts` | hecho (commit 939ddfdf) |
| 3 | Secciones cerradas guardadas con claves viejas cuentan para la sección nueva | `campanas/etapasDeMaterial.ts` | hecho (commit 939ddfdf) |
| 4 | Telefónica, Revisión: comprobaciones antes de salir | `telefonica/ComprobacionesTelefonicas.tsx` | hecho (commit 939ddfdf) |
| 5 | Aulas, Seguimiento: aulas fuera de la muestra en su propia pestaña | `RecopiladoresShell.tsx`, `PlanSection.tsx` | hecho (commit 939ddfdf) |
| 6 | Territorial, Seguimiento: reemplazos puntuales fuera de Paquetes | `territorial/PaquetesTerritoriales.tsx` | hecho (commit 939ddfdf) |
| 7 | Portada del módulo: Calendario del estudio fuera de la campaña de correo | `campanas/` | hecho: diálogo "Calendario de envíos" sobre la lista (`?panel=calendario-envios`); la vieja pestaña Entrega › Cronograma aterriza ahí |
| 8 | Portada: Conexiones (Mailchimp: cuenta, audiencia, remitente) | `correos/ruta/` | bloqueado: los pasos Conexión, Audiencia y Remitente se leen del estado de una campaña (`apiEstadoDeLaRuta(campaignId)`, `api/mailchimpRuta.ts`); sacarlos a la portada pide una lectura del estudio sin campaña en el backend. Mientras, Envío por Mailchimp los agrupa como "Cuenta de Mailchimp del estudio, vale para todas las campañas" |
| 9 | Portada: seguimiento de correos del estudio (flujo, horarios, correo personal) | `seguimiento/` | hecho: Seguimiento de una campaña de correo con sus cuatro pestañas; desde la lista, "Seguimiento de correos" del estudio |
| 10 | Plan del estudio con canales por público y por ronda editables; en Monitoreo › Insumos › Públicos "Canales por ronda" y el interruptor Teléfono pasan a solo lectura con enlace "Cambiar en Material de campo"; los canales ya guardados se conservan (decisión de Gonzalo, 10-12) | `campanas/PlanDelEstudio.tsx`, `/api/monitoreo/actores`, Monitoreo Insumos | hecho: diálogo "Canales por público" (`campanas/canales/`), `?panel=canales-publicos&foco=<id>`; Monitoreo en solo lectura con "Cambiar"; lo guardado se lee igual (el interruptor viejo migra a correo y teléfono) |
| 11 | Nueva campaña dice por qué solo ofrece correo y dónde se agregan canales | `campanas/DialogoNuevaCampana.tsx` | hecho: dice qué tipos ofrece y por qué, con botón a "Canales por público" |
| 12 | Correo sin duplicaciones: Envío por Mailchimp sin los pasos que viven en otra etapa | `correos/ruta/` | hecho: Envío por Mailchimp agrupa sus 9 pasos en "Cuenta de Mailchimp del estudio", "Comprobación de Preparación y Revisión" y "Salida de esta campaña" |
| 13 | Editor de correo sin panel Personas duplicado | `correos/contactos/ListaDelCorreo.tsx`, `correos/PanelDestinatarios.tsx`, `correos/listaDelCorreo.ts` | hecho (tras el merge del PR 127): la lista se importa, se cambia, se olvida y elige sus columnas de correo y nombre en Preparación › Contactos; Personas del editor queda con "Ver como", saludo y variables, con enlace a Contactos. Los atajos de importar (Contactos vacío, Envío por Mailchimp, Seguimiento) llegan a Contactos con el selector abierto |
| 14 | Verificación: typecheck, suites del área, capturas en la matriz de viewports | | hecho: `tsc --noEmit` limpio; `make gate-front AREA=recopiladores` 2,881 tests en verde tras integrar main; testthat de correo por ronda, otras rondas, Mailchimp y acreditación sin fallas; CI del PR 128 en verde. Capturas en la app con `multi.pulso` a 1440x1000 y 1024x600 (Nueva campaña con público y ronda, canales por público, Contactos con la lista, Personas del editor); 1710, 1366 y 1280 no se capturaron |
| 15 | Correo, llamadas y correo otra vez: cada ronda de correo es su campaña, enlazada con la anterior (decisión de Gonzalo 10-12) | `collection_campaigns_acreditacion.R`, `collection_mail_campaigns.R`, `DialogoNuevaCampana.tsx` | hecho, con test (`test-collection-campaigns-acreditacion.R`) |
| 16 | El correo de una ronda posterior no le llega a quien ya respondió en otra ronda del público | `collection_mail_otras_rondas.R`, `.mc_sync_run` | hecho: correos anteriores con test; el cruce con Monitoreo por llaves del universo queda sin test con datos reales (falta un .pulso con respuestas telefónicas por persona) |
| 17 | Supervisiones por lote como cortes de la telefónica (decisión de Gonzalo, 2026-12-11) | `campanas/modeloRegistro.ts`, `campanas/redirecciones.ts`, `telefonica/CortesDeSupervision.tsx`, `lib/modules.ts`, `collection_telefonica_supervision.R` | hecho: la supervisión por lote no se lista; su dirección abre el corte `lote-<lote_id>` en la telefónica; el Sheets que ya tenía figura como base del corte; "Ir a Material" de Monitoreo › Control › Supervisión lleva al corte |
