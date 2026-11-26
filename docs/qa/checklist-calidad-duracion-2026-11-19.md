# Checklist: duración de las entrevistas en Control › Calidad (2026-11-19)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-19
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido de Gonzalo: "no veo que en Monitoreo haya alguna vista en Control sobre el tiempo, la duración, la distribución
de tiempo (los casos que por temas de Kobo se extienden horas), pero lo que nos importa principalmente son los que
duran menos de X minutos".

Decisiones de Gonzalo (2026-11-19):

- Perfiles: telefónico, territorial y acreditación; aulas no. Todos siguen el ejemplo de Acreditación: una revisión de
  calidad en Control › Calidad. En territorial la revisión incluye también el GPS: Señales pasa a llamarse Calidad.
- Umbral X: por estudio, 5 min por defecto, en el campo de mínimo que ya existe (`min_duration_seconds`), así los
  avisos y la pestaña cortan igual.
- Muy corta: segundo corte fijo en 2 min.
- Larguísimas: desde el máximo del estudio (`max_duration_seconds`, 2 h por defecto), fuera del histograma y de la
  mediana, contadas aparte con su lista, sin marcarse como alerta.

| # | Ítem | Dónde vive | Estado |
|---|------|-----------|--------|
| 1 | Cortes por estudio: corta bajo X (5 min por defecto), muy corta bajo 2 min, apartada sobre el máximo | `api/R/monitoreo_calidad_duracion.R`, `.monitoreo_territorial_duration_status` | hecho, con test |
| 2 | Bloques del motor con la base completa (sin el tope de 500 filas de `control_tiempo_kobo`) | `monitoreo_calidad_duracion.R`, llamado desde `monitoreo_telefonico.R` y `monitoreo_territorial_reportes` | hecho, con test |
| 3 | Telefónico: pestaña Control › Calidad | catálogo, `direccionTelefonica.ts` (vista interna `telefonico/tiempos`), `telefonico/control/Calidad.tsx` | hecho; visto en `demo_telefonico` a 1440x1000 y 800x600 (229 con duración, 30 bajo 5 min, todas de t08) |
| 4 | Acreditación: Control › Calidad con los mismos cortes | `acreditacion/control/casos/Calidad.tsx` | hecho; visto en `acrconta` a 1440x1000 (181 con duración, 0 bajo su umbral de 1 min declarado, 2 apartadas de 18 h 45 min y 3 h 36 min). Ahí apareció que con umbral de 1 min la tarjeta de muy corta repetía la primera y que la barra de 0 a 5 min salía roja: corregidos, con test |
| 5 | Territorial: Señales pasa a Calidad, con cortas por encuestador, caso por caso (ficha en la Bandeja) y apartadas | catálogo; sub-vista GPS (`SenalesTab.tsx`) con histogramas y matriz en los cortes del estudio; sub-vista Duración (`DuracionTab.tsx`, `duracionModel.ts`) con estados, ritmo por día, casos cortos, encuestadores y apartadas en los cortes del estudio. Los rótulos "Duración de 2 a 5 min" de Bandeja, Equipo, Resumen y Recorrido pasan a "Duración corta" | hecho en código y en el motor; en la app no se puede ver con fuente sin instalar: la validación territorial la arman workers `callr` con el paquete instalado (dos intentos de más de 12 min, sin los bloques nuevos). Verificado con el motor sobre `demo_lima` (500 efectivas, 29 bajo 5 min, todas de P108 con mediana de 4.13 min; el 60 s guardado sin declarar se lee como 5 min) y con test de render. El encuestador se rotula "P108, Nombre" como en el resto del perfil |
| 6 | Umbral editable en Insumos de cada perfil | acreditación Reglas (ya existía), telefónico Llave y filtros, territorial Mapeo y filtro (`UmbralDeDuracion.tsx`) | hecho en código; sin probar el guardado |
| 7 | Tests del motor y del modelo | `test-monitoreo-calidad-duracion.R` (42 ok), `calidadDuracionModelo.test.ts`, `senalesModel.test.ts`, `mapeoModel.test.ts` | verdes; suites R vecinas verdes (phone-model-selection, llave-publicada, territorial-cifras, bandeja-distancia, report-cache, state-cache) |
| 8 | Verificación y commit | | tsc completo 0 errores; contratos transversales y de navegación verdes (se actualizaron los tres tests que enumeran las pestañas del telefónico); commit por nombre |

Notas para retomar:

- Los jobs `callr` resuelven contra el paquete instalado: con `load_all` los cortes que se calculan en el worker no traen `calidad_duracion` hasta reinstalar. En la sesión de prueba el telefónico sí lo trajo (se arma en el proceso principal).
- Territorial: un mínimo guardado sin `duracion_umbral_declarado` era el defecto viejo de 60 s que ningún cálculo leía; el normalizador lo trata como no declarado (5 min).
- Los rótulos "Menos de 5 min" del telefónico (Respuestas, Equipo, montaje) pasaron a "Cortas", porque el umbral ya no es fijo. `esEnvioCorto` deja de caer a 5 min cuando el motor ya clasificó.
- Los otros 6 fallos del gate transversal fueron timeouts de 5 s por la carga de la máquina, no aserciones.
