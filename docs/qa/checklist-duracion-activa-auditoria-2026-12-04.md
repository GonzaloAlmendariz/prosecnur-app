# Checklist: duración activa con el registro de auditoría de Kobo (2026-12-04)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-12-04
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido: contar solo inicio y fin a veces da duraciones de varias horas, porque el formulario se abrió, se dejó y luego
se continuó. Se mide la duración con el registro de auditoría de Kobo (`audit.csv`), descontando las pausas, y se
muestra el tiempo por sección. Límite acordado: solo para encuestas levantadas con la fila `audit`; SurveyMonkey sigue
con el método actual.

Decisión de Gonzalo sobre la vista (2026-12-04): diseño completo con el tiempo por sección también en la ficha de cada
caso (origen en la bajada y en las tablas, ficha con duración activa, inicio y fin y pausas, bloque de tiempo por
sección, bloque de recuperadas).

| # | Ítem | Dónde vive | Estado |
|---|------|-----------|--------|
| 1 | Verificar la API real de adjuntos de Kobo | Código de kpi: `kpi/deployment_backends/base_backend.py` (`_rewrite_json_attachment_urls`), `kobo/apps/openrosa/libs/utils/logger_tools.py`, `jsapp/js/api/models/_dataResponseAttachmentsItem.ts` | hecho: `_attachments[]` trae `download_url` (`/api/v2/assets/{uid}/data/{_id}/attachments/{uid}/`), `media_file_basename`, `uid`, `is_deleted`; el registro siempre se llama `audit.csv`. La página de Kobo sobre audit logs da 404 |
| 2 | Bajar `audit.csv` por la API | `kobo_api.R` (`kobo_api_fetch_adjuntos_texto`, 6 descargas a la vez, token solo al servidor de la conexión), `monitoreo_duracion_auditoria.R` (`monitoreo_auditoria_enriquecer`), llamado en `monitoreo_sync_source` | hecho, con test sin red. Sin probar contra un servidor real: no hay proyecto Kobo con `audit` a mano |
| 3 | Duración activa, por sección y por pregunta | `auditoria_duracion_engine.R` | hecho, con fixtures `api/tests/testthat/fixtures/auditoria_kobo/`. Caso medido: `con_pausa_larga.csv` da 3 h 03 min 54 s por inicio y fin, 3 h de pausa y 3 min 54 s activos |
| 4 | Adjuntos y secretos fuera del `.pulso` | Solo el resumen (5 columnas `_pulso_*`) entra a la base; el archivo no se guarda. Caché de resúmenes en `tools::R_user_dir("prosecnurapp", "cache")/auditoria_kobo` | hecho, con test |
| 5 | Calidad: la activa reemplaza a fin menos inicio, se recuperan apartadas, se dice el origen y el tiempo por sección | `monitoreo_calidad_duracion.R` (bloques `calidad_duracion_secciones` y `calidad_duracion_recuperadas`, columnas Origen, Inicio y fin, Pausas y Secciones en los casos); telefónico, acreditación y territorial (`.monitoreo_duracion_activa_si_hay` en la validación territorial) | hecho, con test |
| 6 | UI | `core/calidadDuracion/` (`TiempoPorSeccion`, `RecuperadasPorAuditoria`, ficha con secciones), `territorial/control/DuracionTab.tsx` | hecho, con test de render. Visto en la app con una copia de `ACNUR_PDM.pulso` (telefónico) con auditoría simulada en 320 de 430 respuestas Kobo, a 1440x1000 y 1024x600: apartadas de 57 a 17, 39 recuperadas, tiempo por sección con los rótulos del formulario. La ficha partía los tiempos letra por letra con rótulos largos de sección; corregido. Queda el ID de la respuesta en dos líneas a 1024 (anterior a este cambio). No visto en territorial ni acreditación en la app |
| 7 | Sin auditoría, el método actual igual | Sin columnas de auditoría la base no cambia y Calidad publica los mismos cinco bloques | hecho, con test |
| 8 | Formularios: fila `audit` y sus parámetros | El editor ya la escribe (Ajustes, Calidad de campo, tres niveles en `calidadCampoModel.ts`); documentado en `docs/monitoreo-digital.md` | hecho |
| 9 | Gate y commits | `make gate-area` (monitoreo, kobo, calidad: 782 ok), suites territoriales de cifras, bandeja, efectivas y caché verdes; `make gate-front AREA=monitoreo/core/calidadDuracion` (1093 ok); tsc completo sin errores | verificador: aprobado con pendientes. Corregidos: la base del tiempo por sección (ahora "con auditoría y de hasta 2 h", publicada por el motor), un ilegible ya no se cachea, el token exige mismo esquema, host y puerto, y la barra de progreso no retrocede. Commits por ruta hechos |

Notas para retomar:

- Los formularios web (Enketo) no generan `audit.csv` según xlsform.org: un estudio que levanta por enlace web no
  tendrá auditoría aunque el formulario lleve la fila. No se pudo confirmar en la documentación de Kobo (404).
- Un formulario abierto en una misma pantalla sin salir no registra pausa: cuenta como activo.
- Sin ver en la app: territorial y acreditación (la validación territorial corre en workers `callr` con el paquete instalado; hace falta reinstalar). Tampoco una descarga real contra un servidor Kobo.
- En la distribución, con umbral y mediana cercanos, sus dos rótulos se pisan (componente anterior a este cambio).
- El tiempo por pregunta se calcula en el motor pero no se guarda en la base ni se muestra; solo el de sección.
- En territorial la duración activa entra en la validación de cada fila, así que la usan todas sus vistas (Bandeja,
  Equipo, avisos). En telefónico y acreditación solo Control › Calidad la usa; sus avisos, Respuestas y Bandeja siguen
  con fin menos inicio.
