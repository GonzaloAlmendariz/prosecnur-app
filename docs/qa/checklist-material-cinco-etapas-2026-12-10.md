# Checklist: Material de campo en cinco etapas (2026-12-10)

Decisión: [ADR 0161](../adrs/0161-material-de-campo-en-cinco-etapas.md). Aprobada por Gonzalo el 10-12.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Cinco secciones (Preparación, Revisión, Salida a campo, Seguimiento, Cierre) en correo, telefónica, aulas y territorial | `lib/modules.ts`, `navegacion*.ts` de cada canal | pendiente |
| 2 | Direcciones de antes como alias (secciones y pestañas) | `navegacion.ts`, `navegacionTelefonica.ts`, `navegacionTerritorial.ts`, `navegacionCorreo.ts` | pendiente |
| 3 | Secciones cerradas guardadas con claves viejas cuentan para la sección nueva | `campanas/etapasDeMaterial.ts` | pendiente |
| 4 | Telefónica, Revisión: comprobaciones antes de salir | `telefonica/ComprobacionesTelefonicas.tsx` | pendiente |
| 5 | Aulas, Seguimiento: aulas fuera de la muestra en su propia pestaña | `RecopiladoresShell.tsx`, `PlanSection.tsx` | pendiente |
| 6 | Territorial, Seguimiento: reemplazos puntuales fuera de Paquetes | `territorial/PaquetesTerritoriales.tsx` | pendiente |
| 7 | Portada del módulo: Calendario del estudio fuera de la campaña de correo | `campanas/` | pendiente |
| 8 | Portada: Conexiones (Mailchimp: cuenta, audiencia, remitente) | `correos/ruta/` | pendiente |
| 9 | Portada: seguimiento de correos del estudio (flujo, horarios, correo personal) | `seguimiento/` | pendiente |
| 10 | Plan del estudio con canales por público y por ronda editables; en Monitoreo › Insumos › Públicos "Canales por ronda" y el interruptor Teléfono pasan a solo lectura con enlace "Cambiar en Material de campo"; los canales ya guardados se conservan (decisión de Gonzalo, 10-12) | `campanas/PlanDelEstudio.tsx`, `/api/monitoreo/actores`, Monitoreo Insumos | pendiente |
| 11 | Nueva campaña dice por qué solo ofrece correo y dónde se agregan canales | `campanas/DialogoNuevaCampana.tsx` | pendiente |
| 12 | Correo sin duplicaciones: Envío por Mailchimp sin los pasos que viven en otra etapa | `correos/ruta/` | pendiente |
| 13 | Editor de correo sin panel Personas duplicado | `correos/CorreosEditor.tsx` | pendiente |
| 14 | Verificación: typecheck, suites del área, capturas en la matriz de viewports | | pendiente |
