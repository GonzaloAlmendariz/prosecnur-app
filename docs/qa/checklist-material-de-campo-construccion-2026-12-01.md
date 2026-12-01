# Construcción de Material de campo según el prototipo aprobado

Versión del 01.12.2026. Especificación: prototipo versión 42, aprobado por Gonzalo
(https://claude.ai/artifact/81P24UktKqUYTuqw4ZUEGN). Decisión: ADR 0155. Cada etapa se cierra comparando, vista por
vista, la app con la captura del prototipo.

| # | Etapa | Qué incluye | Dónde vive | Estado |
|---|---|---|---|---|
| 1 | Marco del módulo | Lista de campañas por estudio, "Nueva campaña" con cuatro tipos, barra de campaña, secciones por tipo y rail de pestañas | `frontend/src/features/recopiladores/`, `lib/modules.ts`, catálogo de navegación | En curso. Hecho (2fe38dfc2): lista por estudio y barra común en aulas, territorial, telefónica y supervisión; verificador aprobó con pendientes (tsc limpio, gate 2451/2451, capturas a 1440 y 1024). Falta: secciones por tipo del ADR en `modules.ts`, barra en correo (espera el commit de la oleada del editor, que tiene cambios en `CampanaCorreoShell.tsx`), "Nueva campaña" sin supervisión (etapa 6) y el check por sección, bloqueado porque el registro no publica qué sección está cerrada (se buscó en `materialCampanas.ts`, `modeloRegistro.ts` y `useRegistroDeCampanas.ts`). |
| 2 | Traspaso a Monitoreo | Una sola vista para los cuatro tipos (qué recibe, cómo, dónde lo lee y estado) | Frontend de Material; contrato con Monitoreo › Insumos | En curso. Hecho (0c7f603e4) en aulas, telefónica y territorial: columnas alineadas, medidas a 1440 y 1024; un rechazo del verificador corregido (fila de tablas vieja); tsc limpio y 96/96 tests focales. Falta: correo (espera el commit de la tanda del editor), pestaña propia "Traspaso" (requiere `modules.ts`) y las filas de supervisión, que dicen "Sin dato" hasta la etapa 6. |
| 3 | Telefónica, Origen | Base del cliente (formato y subida), rondas, Status del barrido por clase con arrastre y definiciones, Operadores | `collection_barrido_*.R`, frontend telefónico | Pendiente |
| 4 | Telefónica, Material | Libro de barrido con Barrido, Información e Incidencias; columnas con arrastre; opciones de orden y protección | `collection_barrido_plantilla.R`, `collection_barrido_sheets.R` | Pendiente |
| 5 | Telefónica, Entrega | Operadores por cuota con arrastre, carga de 0.1 a 2, reparto aleatorio con semilla; subida a Drive | `collection_barrido_base.R` y nuevo motor de reparto | Pendiente |
| 6 | Telefónica, Supervisión | Cortes con fechas en cronograma, motivo de cada caso, base del supervisor dentro o aparte, enlaces | `collection_supervision_*.R`; lectura de `monitoreo_supervision_dirigida.R` | Pendiente |
| 7 | Monitoreo toma las bases de Material | Sin conexión manual del Sheets del barrido; lee cortes y bases | `monitoreo_*` telefónico, Insumos › Fuentes | Pendiente |
| 8 | Aulas | Origen de la lista con huella y re-sembrado, accesos, fichas dibujadas, paquetes, plantillas, traspaso con recibo | `collection_aulas_*.R`, `collection_origen.R`, frontend de aulas | Pendiente |
| 9 | Territorial | Ficha con encuestador y supervisores, hojas de ruteo y consolidados, códigos de resultado, juego para imprimir con LEEME, plan con supervisores | `collection_territorial_*.R`, `hojas_ruta_ficha_pdf.R` | En curso. Hecho (b2f9948b0): PDF de ruteo y consolidados como los de Ser Adolescente y sección A de la ficha como la de ACNUR Acogida, verificados con render página por página; motor del LEEME. Falta: exponer el LEEME (catálogo de entregables, router y ZIP); que el Plan de campo guarde supervisor de mesa y de campo (no existe en el backend: se buscó en `collection_territorial_*`, `hojas_ruta_plan_campo.R` y `hojas_ruta_*`); apagar la columna "SUP. (Sí / No)", que era una mala lectura del criterio "Cursa estudios sup." de Ser Adolescente; pantallas de Material territorial. |
| 10 | Territorial por cuotas | Zonas y cuotas, hoja de conteo por zona, encuestador por zona | `collection_territorial_papel_conteo.R`, `collection_territorial_excel.R` | Pendiente |
| 11 | Correo, Origen y reglas | Contactos con "También figura en", exclusiones con motivo, varios públicos, grupo de control y prueba de horario con semilla | `collection_mail_contactos.R`, `collection_mail_campaigns.R` | Pendiente |
| 12 | Correo, cronograma y calendario | Cronograma de envíos del estudio exportable a Excel, recordatorios sin tope fijo, refuerzo dirigido, calendario por campaña con audiencia compartida | `collection_mail_sends.R` y nuevo motor de cronograma | Pendiente |
| 13 | Correo, revisión | Lista de prueba con agregar persona y aprobación del cliente con historial. **El editor de correos (HTML) no se toca**: Gonzalo, 01.12: "ya funciona bastante bien, no modifiquemos cosas que ya funcionan a la perfección". La pestaña Editor del prototipo solo muestra dónde va. | `collection_mail_*` (revisión y aprobación) | Pendiente |
| 14 | Cómo funciona hoy | No entra a la app: es una vista del prototipo | Solo en el prototipo | No aplica |

Lo que queda fuera, con su causa:

- **Dimensionamiento de envíos** (cobertura esperada y meta por público): está en el límite con Cálculo de muestra.
  Falta decidir de qué módulo es.
- **Asignación de aplicadores de aulas** (R7 del ADR 0125): sigue pendiente.
- **Fechas de las rondas anteriores de PDM CBI**: no se encontraron en Drive. El prototipo no las muestra.
