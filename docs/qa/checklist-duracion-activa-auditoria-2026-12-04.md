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
| 10 | Vista por encuestador en lugar de las tablas largas (pedido del 2026-12-04: "más visual, por entrevistador", "dashboardear su desempeño", "no alarmista: una encuesta de 20 minutos no es mala; centrarse en los percentiles más bajos") | Motor: `P10 minutos`, `En el 10 % más corto` y `Minutos` por responsable, bloques `calidad_duracion_parte_baja` y `calidad_duracion_secciones_responsable`. Front: `DuracionPorResponsable.tsx` (puntos por persona en gris, ámbar para el 10 % más corto y rojo solo bajo el umbral; escala hasta el P95; tablero con cifras frente al equipo, tiempo por sección frente al equipo y sus casos de la cola baja con la ficha), `FichaDelCaso.tsx`, `filasALaVista.tsx` (Apartadas y Recuperadas muestran 8 y "Ver las N"). Territorial: `duracionPorEncuestador.tsx` agrega distrito, UMP y GPS a los casos y el GPS a más de 150 m frente al equipo; las tablas viejas quedan solo para un corte sin los bloques | hecho, con tests; visto en telefónico a 1440 y 1024 sobre la copia de prueba con 9 operadores ficticios. Ajustes pedidos en la revisión: la tabla por sección del tablero muestra las dos medianas en minutos y una barra de más rápido o más lento, sin porcentajes; la ficha lleva la duración en grande y, por sección, "Este caso" frente a "Mediana del equipo"; cada tarjeta dice su base; el GPS no se pinta en rojo; rótulos sin posesivo ("Mediana", no "Su mediana"), con la regla nueva `rotulo-posesivo` en `scripts/revisar-redaccion.mjs`. Territorial sin ver en la app (paquete instalado) |
| 11 | GPS de la auditoría en el tablero (pedido del 2026-12-04, "sí, súmalo") | `auditoria_duracion_ubicacion` en `auditoria_duracion_engine.R` (posiciones con precisión de 100 m o mejor, mayor distancia desde la primera); columnas `_pulso_auditoria_puntos_gps` y `_pulso_auditoria_desplazamiento_m`; en Calidad, por responsable y equipo, `Con ubicación`, `Desplazamiento mediano m` y `Se movieron más de 150 m`; tarjeta "Más de 150 m durante la entrevista" en el tablero (solo si hay ubicación, sin rojo) y fila en la ficha | hecho, con tests (fixture con 6 posiciones y unos 210 m); visto en telefónico con desplazamientos simulados a 1440 y 1024. Un resumen cacheado antes de este cambio (sin ubicación) se vuelve a bajar, con test |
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
