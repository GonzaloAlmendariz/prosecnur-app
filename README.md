# Prosecnur

Prosecnur es una aplicación de escritorio para hacer estudios por encuesta de
principio a fin: diseñar el cuestionario, calcular y seleccionar la muestra,
preparar el material de campo, seguir el levantamiento, procesar la base y
entregar reportes y tableros de resultados. Corre en la computadora de quien
la usa, con un solo usuario, y guarda cada estudio en un archivo de proyecto
`.pulso`.

La versión vigente está en el campo `Version` de
[`api/DESCRIPTION`](api/DESCRIPTION), que es la fuente única de la versión
(serie 0.11 al momento de escribir este documento). Las notas de cada versión
están en [docs/versiones-app.md](docs/versiones-app.md) y en las
[releases de GitHub](https://github.com/GonzaloAlmendariz/prosecnur-app/releases).

## Módulos

Cada estudio se abre en un inicio con una tarjeta por módulo. La identidad del
estudio (nombre, código, cliente, objetivo y tipo de estudio) se declara una
sola vez en la Ficha del estudio, y los módulos la leen de ahí. El tipo de
estudio fija el modo con que se abren Cálculo de muestra, Hojas de ruta,
Material de campo y Monitoreo.

| Módulo | Qué hace |
| --- | --- |
| Formularios | Construye cuestionarios desde cero, edita un XLSForm existente y convierte cuestionarios de SurveyMonkey a XLSForm. Incluye lógica de saltos y condiciones, diagnóstico del instrumento y exportación a Word y PDF. |
| Cálculo de muestra | Arma y audita el marco muestral, calcula escenarios de tamaño (cuotas, estratos, conglomerados) y hace la selección aleatoria de estudiantes, cursos-horario o actores, con su reporte metodológico. |
| Hojas de ruta | Muestreo territorial aleatorio sobre cartografía: zonas, manzanas y viviendas, cuotas y rutas por conglomerado, y validación de territorio por UBIGEO. |
| Material de campo | Produce el material de cada unidad seleccionada: accesos trazables, fichas imprimibles con QR, paquetes para el reparto y las tablas de seguimiento en el Google Sheets del estudio. Registra qué recibió cada unidad. |
| Monitoreo | Seguimiento del trabajo de campo: avance contra las metas, control del equipo y de la calidad, tiempos atípicos, muestra para supervisión telefónica y reportes de avance. Lee las respuestas de Kobo y SurveyMonkey. |
| Procesamiento | Carga y normaliza una o varias bases contra el instrumento, valida y limpia, codifica preguntas abiertas, pondera y genera libro de códigos, frecuencias, cruces e indicadores. Su sección Gráficos arma reportes en PowerPoint y Word. |
| Dashboard | Tablero interactivo de resultados: resumen por sección del cuestionario, cruces con filtros y base consultable, con logo, paleta y título propios. Se exporta como HTML autosuficiente. |

El registro canónico de módulos, modos, secciones y pestañas es
[`frontend/src/lib/modules.ts`](frontend/src/lib/modules.ts).

## Instalación

### Para usar la app

Descarga el instalador de la
[última release](https://github.com/GonzaloAlmendariz/prosecnur-app/releases/latest):

- macOS: `Prosecnur-<versión>-arm64.dmg` (Apple Silicon) o
  `Prosecnur-<versión>.dmg` (Intel).
- Windows: `Prosecnur-Setup.exe`, o `Prosecnur-Windows-self-contained.zip`
  para instalar sin conexión.

El instalador trae su propio R y las dependencias, así que no hace falta
instalar nada más. En Windows la app revisa las releases nuevas y se actualiza
sola. En macOS se actualiza a mano, instalando el `.dmg` de la versión nueva;
como la app no está firmada para distribución, la primera vez macOS pide
confirmarla en Ajustes del Sistema, Privacidad y seguridad, "Abrir igualmente"
([ADR 0056](docs/adrs/0056-como-se-publica-prosecnur.md)).

Los registros de la app quedan en `~/Library/Logs/Prosecnur/` (macOS) o
`%LOCALAPPDATA%\Prosecnur\logs\` (Windows). El menú Ayuda, "Abrir carpeta de
logs", los abre.

### Para desarrollar

Requisitos:

- R 4.5.1 (la versión que usan el CI y el empaquetado; el paquete declara
  compatibilidad desde R 4.2). Las dependencias exactas están en
  [`api/renv.lock`](api/renv.lock).
- Node 20 o superior con pnpm (`corepack enable` si no lo tienes).
- Opcional: [Quarto](https://quarto.org) para el reporte de encuestadores en
  PDF, y LibreOffice para la vista previa de láminas PPTX
  ([docs/pptx-preview-renderer.md](docs/pptx-preview-renderer.md)).

Instalación de dependencias:

```bash
make install-r         # paquetes R
make install-frontend  # dependencias del frontend
make install-desktop   # dependencias de Electron
```

Hooks de git, una vez por clon:

```bash
git config core.hooksPath .githooks
```

Antes de cada `git push` corren `make preflight-rapido` (los pasos del CI que
tardan segundos) y detienen el push si algo queda en rojo. También quitan de los
mensajes de commit el enlace de sesión y la firma de Claude Code.

Formas de correr la app:

```bash
make desktop-fast                        # Electron sobre el build actual (compila el front si cambió)
make dev-api                             # solo la API R en 127.0.0.1:8787
make dev-frontend                        # Vite en :5173 con proxy de /api
make dev-pulso PULSO=/ruta/estudio.pulso # API y front con un proyecto ya abierto
make build                               # compila el front en api/inst/www/
```

También puedes abrir `Prosecnur.app` (macOS) o `Prosecnur.bat` (Windows) desde
la raíz del repo: verifican R, Node y pnpm, instalan los paquetes R la primera
vez, recompilan el frontend si hay cambios y abren la ventana. `make help`
lista todos los comandos, incluidos los de empaquetado.

## Arquitectura

```
api/        Paquete R "prosecnurapp": API REST en Plumber y motores de análisis y entregables
frontend/   React 18, Vite y TypeScript estricto (zustand, react-router)
desktop/    Shell de Electron: ventana, menú, asociación de .pulso y actualizador
launcher/   Arranque del backend (launch.R) e instalación de dependencias R
packaging/  Instaladores de macOS (.dmg) y Windows (NSIS y bundle sin conexión)
docs/       Arquitectura, ADR, gramática de layout y documentación por dominio
branding/   Identidad visual, tokens y logos
```

- **Backend.** Plumber escucha en `127.0.0.1:8787`, sirve la API bajo `/api/*`
  y los archivos estáticos del frontend. La sesión vive en memoria, con
  archivos temporales por sesión. Las operaciones pesadas (exportar
  PowerPoint o Word, cálculos de muestra) corren como trabajos en segundo
  plano con progreso.
- **Frontend.** Una SPA que se navega por direcciones enlazables: la ruta es
  el módulo y la query el resto (`/monitoreo?modo=territorial&seccion=avance`).
- **Escritorio.** Electron arranca el backend R, abre la ventana y maneja los
  archivos `.pulso` del sistema operativo.
- **Modo público.** Un build web de solo lectura reusa el mismo backend para
  publicar dashboards ([docs/deploy-web.md](docs/deploy-web.md)).

La guía canónica es [docs/arquitectura-prosecnur.md](docs/arquitectura-prosecnur.md)
y las decisiones están registradas como ADR en
[docs/adrs/README.md](docs/adrs/README.md).

### Proyectos `.pulso`

Un `.pulso` es un zip con un `manifest.json`, el estado del estudio y los
archivos de entrada (XLSForm, bases, plantillas editadas). Se guarda de forma
explícita con Cmd/Ctrl + S (Cmd/Ctrl + Shift + S para guardar como). Los
entregables no viven dentro del proyecto: se exportan a la carpeta del
proyecto. Las credenciales de SurveyMonkey, Kobo y Google Sheets se guardan
fuera del `.pulso`, de modo que un proyecto se puede compartir sin ellas.

### Conexiones externas

La app trabaja en local. Solo abre conexiones cuando el usuario lo pide:
descargar respuestas de Kobo o SurveyMonkey, escribir en el Google Sheets del
estudio o publicar un dashboard.

## Pruebas y verificación

```bash
pnpm -C frontend typecheck                     # TypeScript
make gate-front AREA=<área>                    # vitest del área y contratos transversales
make gate-area AREA=<área>                     # testthat del área y contratos del backend
Rscript -e 'pkgload::load_all("api"); testthat::test_file("api/tests/testthat/test-<X>.R")'
make ui-quick-check                            # chequeo visual rápido con Playwright
```

El CI ([`.github/workflows/quality.yml`](.github/workflows/quality.yml)) corre
el frontend (typecheck, vitest, build y auditoría de dependencias), los
contratos de interfaz con Chromium, la sincronización de agentes y el backend R
con las versiones exactas de `api/renv.lock`: los contratos transversales, que
avisan en unos 5 minutos, `R CMD check` y la suite testthat completa, repartida
en ocho máquinas (`scripts/suite-r.R`).

Para reproducir defectos sin datos reales, el repo trae un proyecto sintético
de auditoría (`make audit-reference-build`, ver
[docs/auditoria-canonica.md](docs/auditoria-canonica.md)) y proyectos de
referencia anonimizados en `api/inst/reference_projects/`.

## Documentación

- [Índice de la documentación](docs/README.md)
- [Arquitectura](docs/arquitectura-prosecnur.md) y
  [arquitectura multibase](docs/arquitectura-multi-base.md)
- [Registro de ADR](docs/adrs/README.md)
- [Gramática de layout](docs/ui-layout-grammar.md)
- [Versiones](docs/versiones-app.md)
- [Reglas de trabajo en el repo](CLAUDE.md) y [protocolo de reparación](docs/loops-reparacion.md)

## Licencia

Prosecnur se distribuye bajo la [licencia MIT](LICENSE).
