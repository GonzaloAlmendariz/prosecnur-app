---
paths:
  - "api/**/*.R"
  - "api/DESCRIPTION"
  - "launcher/**/*.R"
---

# Motor en R

**Errores.** Toda falla que llega al cliente sale con `stop_api(status, "E_...", mensaje)` y su código en `api/R/errors_registry.R`. En esas rutas no va `stop()` crudo ni un `try()` que calle el motivo. Para capturar otros errores sin perder el código, un solo manejador `error` que vuelve a lanzar si `inherits(e, "api_error")`.

**Nada se descarta en silencio.** Una búsqueda contra una lista cerrada que no encuentra el valor falla o avisa con su causa. Al añadir un valor a una lista se actualizan las demás de la misma cadena, desde quien lo produce hasta quien lo lee.

**Reparto.** El router valida, llama al motor y serializa. El cálculo vive en el motor, con su prueba. Un handler con `...` acepta sin avisar un parámetro que no usa: la prueba pasa por el contrato HTTP. Un `mount_*` nuevo se registra en `plumber_app.R`. Los helpers pequeños (`%||%`, `*_scalar`, `*_slug`) ya existen en `helpers_calc_comunes.R` y `reporte_helpers_*.R`. Los archivos con línea base en `agentic/manifest.json` no crecen: lo nuevo va en `<modulo>_<tema>.R`.

**Varias bases.** Un estudio puede tener varias, cada una con su instrumento y sus datos. `s$rp_data` y `s$rp_inst` apuntan a la primera, por compatibilidad: el código nuevo dice qué base lee y cuál escribe. Los motores de reporte trabajan con una y `run_report_multibase()` los envuelve.

**Sesión y `.pulso`.** Una clave de sesión nueva se declara en `api/R/session_schema.R` en el mismo commit. Si se guarda en el proyecto, se revisan guardar, abrir, anonimizar y los proyectos anteriores. Los entregables, las cachés y los secretos quedan fuera del archivo (ADR 0005).

**Trabajos en segundo plano.** Lo pesado va por `job_submit()`. El proceso arranca limpio: recibe rutas o identificadores (`job_save_rds()`), resuelve las funciones del paquete con `get(nombre, envir = asNamespace("prosecnurapp"))` y conserva el arranque en UTF-8. Su `kind` lleva el prefijo del módulo, informa su avance con `job_progress_writer()` y la interfaz lo sigue con `useJob`. Un error `E_*` vuelve dentro del resultado del trabajo y la interfaz lo lee con `jobResultDomainError()`. Un trabajo que corre código viejo está usando el paquete instalado.

**Red y rutas.** Toda llamada HTTP lleva tiempo límite y las pruebas corren sin red. El código no contiene carpetas de una persona (`/Users/<nombre>/`, `/home/<nombre>/`).

**Paquete.** `api/NAMESPACE` se genera con `Rscript -e 'roxygen2::roxygenise("api")'` y exporta solo lo que se llama desde fuera (ADR 0070). Una dependencia nueva va en `api/DESCRIPTION` y, con su versión exacta, en `api/renv.lock`, que es lo que instala el CI: `node scripts/check-r-lock.mjs` falla si falta ahí.

**`R CMD INSTALL`** borra el paquete antes de escribirlo: una instalación a la vez y sin interrumpirla, porque mientras tanto la app no abre. Solo hace falta para las pruebas que lanzan trabajos reales:

```bash
R CMD INSTALL --no-docs --no-multiarch --library="$(Rscript -e 'cat(.libPaths()[1])')" api
```
