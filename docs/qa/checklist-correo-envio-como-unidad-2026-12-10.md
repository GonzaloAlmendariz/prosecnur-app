# Checklist: el envío del correo como unidad (2026-12-10)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-10
Autoridad: pedido de Gonzalo del 2026-12-10: mejora sustancial del editor y del manejo de correos de Material de campo, después de la capacitación. Lo de concepto se le pregunta con una tarjeta.

Se apila sobre el reordenamiento en cinco etapas ([ADR 0161](../adrs/0161-material-de-campo-en-cinco-etapas.md), PR 128).

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | A quién va un recordatorio por Mailchimp. Hallazgo: el editor ofrecía "Sin respuesta" y "Sin respuesta y parcial", pero el borrador solo excluye "Respondió", así que salían igual ("Respuesta parcial" ya estaba bloqueada). Decisión de Gonzalo 10-12: un solo grupo. En Mailchimp el recordatorio dice "No completaron la encuesta" sin selector, los nuevos se guardan como "ambos" y uno guardado como "parcial" ofrece "Corregir" | `correos/modeloEnvios.ts` (`aQuienVa`, `audienciasDeRecordatorio`), `PanelEnvios.tsx`, `SelectorDeEnvio.tsx`, `collection_mail_cronograma.R` | hecho, con test (`modeloEnvios.test.ts`, `test-collection-mail-cronograma.R`) |
| 2 | Un solo vocabulario para el estado de un envío (R3): Sin fecha, Preparado, En Mailchimp, Enviado, Medido; avisos "Fecha pasada sin enviar" y "Cambió después de aprobar". "Exportado" solo para SurveyMonkey | `correos/estadoDelEnvio.ts` | pendiente |
| 3 | Los envíos como tabla en Preparación › Envíos (M3): fecha, a quién, a cuántos llega, estado y lo que falta, con el calendario debajo | `correos/TablaDeEnvios.tsx`, `CalendarioDeEnvios.tsx` | pendiente |
| 4 | Cada recordatorio dice a cuántos llega hoy, según la última lectura de quién respondió (R4) | backend `collection_mail_mailchimp_ruta.R` (`llega_a` por envío), tabla de envíos | pendiente |
| 5 | Quién respondió con la app cerrada (D3, decisión de Gonzalo 10-12: aviso y botón Actualizar): cada envío dice cuándo se leyó y se relee solo antes de crear el borrador de un recordatorio | tabla de envíos, `ruta/` | pendiente |
| 6 | "Listo para salir" por envío (M1): lo que la app comprueba más el checklist de Mailchimp del borrador (`GET /campaigns/{id}/send-checklist`) | backend borrador, `ruta/` | pendiente |
| 7 | Mandar el envío abierto a la lista de prueba desde el editor (M2) | editor, `ListaDePrueba.tsx` | pendiente |
| 8 | Embudo por envío en Seguimiento (M4) | `seguimiento/` | pendiente |
| 9 | Exportar ordenado por destinatario (M5): para el cliente, para la plataforma, para el archivo | `MenuExportar.tsx` | pendiente |
| 10 | El mismo estado del envío en el calendario, la tarjeta de la campaña y Envío por Mailchimp | `CalendarioDeEnvios.tsx`, `campanas/modeloRegistro.ts`, `ruta/` | pendiente |
| 11 | Verificación: typecheck, suites del área, testthat, capturas | | pendiente |
