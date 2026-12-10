# Checklist: el envío del correo como unidad (2026-12-10)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-10
Autoridad: pedido de Gonzalo del 2026-12-10: mejora sustancial del editor y del manejo de correos de Material de campo, después de la capacitación. Lo de concepto se le pregunta con una tarjeta.

Se apila sobre el reordenamiento en cinco etapas ([ADR 0161](../adrs/0161-material-de-campo-en-cinco-etapas.md), PR 128).

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | A quién va un recordatorio por Mailchimp. Hallazgo: el editor ofrecía "Sin respuesta" y "Sin respuesta y parcial", pero el borrador solo excluye "Respondió", así que salían igual ("Respuesta parcial" ya estaba bloqueada). Decisión de Gonzalo 10-12: un solo grupo. En Mailchimp el recordatorio dice "No completaron la encuesta" sin selector, los nuevos se guardan como "ambos" y uno guardado como "parcial" ofrece "Corregir" | `correos/modeloEnvios.ts` (`aQuienVa`, `audienciasDeRecordatorio`), `PanelEnvios.tsx`, `SelectorDeEnvio.tsx`, `collection_mail_cronograma.R` | hecho, con test (`modeloEnvios.test.ts`, `test-collection-mail-cronograma.R`) |
| 2 | Un solo vocabulario para el estado de un envío (R3): En preparación, Listo para salir, Borrador en Mailchimp (o Exportado en SurveyMonkey), Programado, Enviado, Medido; avisos aparte (fecha pasada sin salir, cambió después de aprobar, quién respondió no está al día, borrador borrado, revisión de Mailchimp) | `correos/estadoDelEnvio.ts` | hecho, con test (`estadoDelEnvio.test.ts`) |
| 3 | Los envíos como tabla en Preparación › Envíos (M3): fecha, a quién, a cuántos llega, estado y lo que falta, cada cosa con enlace a la etapa donde se resuelve; el calendario queda debajo sin la lista repetida | `correos/TablaDeEnvios.tsx`, `CalendarioDeEnvios.tsx`, `campanas/CampanaCorreoShell.tsx` | hecho, revisado en captura con el proyecto multiactor |
| 4 | Cada envío dice a cuántas personas llega hoy (R4): la invitación, los efectivos sin el grupo de control; un recordatorio, según la última lectura de quién respondió (sin lectura, lo dice) | `collection_mail_llega_a.R` (`llega_a` en el estado de Envío por Mailchimp) | hecho, con test (`test-collection-mail-llega-a.R`) |
| 5 | Quién respondió con la app cerrada (D3, decisión de Gonzalo 10-12: aviso y botón Actualizar): la tabla dice cuándo se leyó y tiene Actualizar (o "Elegir la encuesta" si nunca se eligió); el borrador de un recordatorio relee antes de crearse | `TablaDeEnvios.tsx`, `useQuienRespondioAlDia.ts`, `ruta/PasoEnvios.tsx` | hecho; la relectura con Mailchimp real queda sin probar (falta la cuenta de Gonzalo) |
| 6 | "Listo para salir" por envío (M1): lo que falta en la tabla, más la revisión de Mailchimp del borrador sin enviar (`GET /campaigns/{id}/send-checklist`) en Envío por Mailchimp y como aviso en la tabla | `.mc_send_checklist` (`collection_mail_llega_a.R`), `ruta/PasoEnvios.tsx` | hecho, con test; los textos de Mailchimp vienen en su idioma |
| 7 | Mandar el envío abierto a la lista de prueba desde el editor (M2): "Más" › "Mandar a la lista de prueba" lleva a Revisión › Lista de prueba con ese envío elegido | `BarraDelCorreo.tsx`, `CorreosEditor.tsx`, `llegada.ts` (`envioDePrueba`), `ListaDePrueba.tsx` | hecho, revisado en captura (Recordatorio 1 llega elegido) |
| 8 | Embudo por envío en Seguimiento (M4) | `seguimiento/` | pendiente |
| 9 | Exportar ordenado por destinatario (M5): en Mailchimp la salida principal es "Crear el borrador en Mailchimp" (lleva a Salida a campo) y la plantilla queda para importar a mano; "Para el cliente: vista para revisión" (con "Todos los envíos") y "Para el archivo del estudio" (textos en Word) | `PanelMailchimp.tsx`, `VistaParaRevision.tsx` | hecho, revisado en captura |
| 10 | El mismo estado del envío en el calendario (detalle y colores: Salió, Fecha pasada sin salir, Por salir) y en la tabla | `CalendarioDeEnvios.tsx`, `modeloCalendarioDeEnvios.ts` | hecho; la tarjeta de la campaña sigue con su resumen propio (lee el registro, no la campaña) |
| 11 | Verificación: typecheck, suites del área, testthat, capturas | | pendiente |
