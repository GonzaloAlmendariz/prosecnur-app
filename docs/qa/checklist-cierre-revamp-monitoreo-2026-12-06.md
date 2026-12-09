# Checklist de cierre del revamp de Monitoreo (2026-12-06)

Tipo: Checklist de pedido con varias indicaciones
Fecha: 2026-12-06
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 1, 2026-12-06
Estado: Vigente

Recorrido completo de los cuatro modos con `ui-quick-check` a 1440x900 (y aulas a 1024x600) sobre proyectos de referencia y sintéticos: telefónico `demo_telefonico`, territorial `demo_lima`, cursos-horario `aulas_campo` (sintético) y acreditación `acrconta`. Cada fila dice dónde vive, su estado y cómo se comprobó. Los pendientes heredados vienen de `pendientes-cierre-loop-monitoreo-2026-10-28.md`.

## Hallazgos del recorrido

| N.° | Hallazgo | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 1 | Aulas: insignias de Control y Avance, franja solo en Fuentes, bloque de calidad vacío | `profiles/aulas/` (541c8807) | Hecho | Recaptura 1440 y 1024 sin hallazgos de geometría |
| 2 | Telefónico: columna Sin llamar en Avance > Cuotas y nota de supervisión recortada | `profiles/telefonico/` (6588272a) | Hecho | Recaptura de las 15 pestañas del telefónico |
| 3 | Aulas, Modelo > Muestra: paneles sin nombre y reserva adicional explicada con rayas | `MuestraAulas.tsx`, `AulasAlcanceDelBanco.tsx`, `AulasMedioDeContacto.tsx` (89fb6146) | Hecho | Test de `MuestraAulas` y captura |
| 4 | Acreditación, Control > Reintentos: la cabecera fija tapaba 14 px de la primera fila al desplazar | `core/colaDeInsistencia/colaDeInsistencia.css` (alto fijo de cabecera y `scroll-padding-top`) | Hecho | Recaptura de acrconta: 0 cabeceras que tapan |
| 5 | Territorial, Control > Señales: misma cabecera que tapa | `territorial/tablasTerritoriales.css` (snap con relleno de 36 px) | Hecho | Recaptura de demo_lima: 0 cabeceras que tapan |
| 6 | Territorial, Control > Subsanaciones vacío: panel estirado y texto sin causa | `SubsanacionesTab.tsx`, `subsanaciones.css` | Hecho | Recaptura: el vacío dice "Ninguna UMP cercana tiene casos de más en las celdas que faltan." |
| 7 | Territorial: grupos sin contrato geométrico en Reportes, Recorrido, Lado de la jornada y Ritmo del campo | `ReportesTab.tsx`, `RecorridoTab.tsx`, `RecorridoGps.tsx`, `LadoDeLaJornada.tsx`, `RitmoDelCampo.tsx` | Hecho | Recaptura de seis pestañas: `geometryIssues=0`, `geometryCoverageMisses=0` |
| 8 | Cursos-horario: matriz de umbrales y eje de fechas de Avance > Resumen sin contrato | `AulasMatrizUmbrales.tsx`, `avance/ResumenAulas.tsx` | Hecho | Recaptura de Avance > Resumen: `ok=true`, 0 hallazgos |
| 9 | La barra decía "Preparando" cuando el corte tiene cambios sin recalcular | `core/barraComun.ts`, `shell/BarraDelModo.tsx` | Hecho: ahora "Por recalcular" | Test de `BarraDelModo` y captura tras confirmar estados |
| 10 | Insumos > Estados: "Confirmar estados" seguía deshabilitado con todo "Detectado" si no se cambiaba una fila | `estados/useDeclaracionDeEstados.ts` (`declaracionesConDetectados`) | Hecho | Test nuevo y prueba en la app: el botón se habilita y deja "9 confirmados" |
| 11 | Aulas a 1024: capacity-drift del aviso de partes (2m) y desborde en Estado del campo | `AulasControlDelLibro.tsx` | Hecho: ya no se reproduce | Recaptura a 1024x600: `geometryIssues=0`, `desbordes=0` |
| 12 | Telefónico, Control > Discrepancias: la cabecera tapa 29 px al final del desplazamiento | `telefonico/control/discrepancias.css` | Aceptado | La tabla desborda 65 px (scrollHeight 565, clientHeight 500); alinear la fila siguiente pide 72. Al tope del desplazamiento la fila parcial es la que ya se leyó; no hay posición de encaje posible |
| 13 | Telefónico, Control > Avisos: capacity-drift de 3 px en la cifra de la ficha | `telefonico/control/` (`mon-avisos-ficha-cifra`) | Aceptado | Es el descendente de una cifra de 40 px con `line-height: 1`; no es hueco de layout |
| 14 | Acreditación, Control > Reintentos: rótulos partidos | datos de la hoja del cliente | Aceptado | Son textos libres de la hoja que se parten en "/" |
| 15 | Cursos-horario, Control > Calidad a 1024: columnas ocultas | tabla Base de control | Aceptado | Unas 30 columnas con desplazamiento horizontal deliberado |
| 16 | Territorial: la insignia de Control falta al abrir directo otra pestaña | insignia de la barra | Aceptado | Sin datos no hay insignia; aparece al leer el alcance de consultas y se mantiene |
| 17 | Territorial, Ocurrencias: la tabla por distrito muestra 4 motivos | `OcurrenciasTab` | Aceptado | Diseño: los cuatro motivos principales |
| 18 | Acreditación, Control > Correo redirige a Barrido | pestaña condicional | Aceptado | El proyecto no tiene canal de correo |
| 19 | Cursos-horario, "No cuadra" en Avance | motor de aulas | Aceptado | Señal correcta: la semilla tiene más efectivas que elegibles |
| 20 | Territorial, Resumen: "437 vs 498" (antes "Meta 243 vs 800") | runner de QA | Bloqueado | No se reproduce al abrir limpio (sonda: 498 de 517) ni en los alcances de la API; solo aparece dentro de la corrida del runner tras unos 130 popovers |
| 21 | Telefónico, Control > Calidad nombra al operador por su usuario de plataforma ("t08") y no por su nombre | `api/R/monitoreo_telefonico.R` (el responsable de Calidad sale de `.monitoreo_enumerador_persona`, `monitoreo_telefonico_discrepancias.R`) | Hecho | Decisión: Calidad mide a quien hizo la entrevista, así que se nombra a la persona que la envió con la misma regla de Discrepancias (pregunta del enumerador si la cuenta es compartida, y la equivalencia confirmada en Insumos > Operador y responsable). `test-monitoreo-calidad-responsable.R` (5 expectativas) y la práctica resuelta muestra "Ines Cardenas", "Julia Navarro" en la tabla por responsable |
| 22 | El PDF de avance telefónico cuenta 229 válidas (57.2 %) y la app, 226 efectivas de 400 (56.5 %), en el mismo corte | `api/R/monitoreo_telefonico_report_pdf.R` (`.mtpdf_engine_meta_daily`, `.mtpdf_meta_effective`) | Hecho | Decisión: el PDF cuenta las efectivas de la meta, una por código y con caso en la base, como la app. La serie diaria sale del motor (Efectivas menos Fuera de la base). En `demo_telefonico`: portada 226, igual que la suma por región. `test-monitoreo-telefonico-pdf-efectivas.R` (4 tests) |
| 23 | Tras un cambio de configuración (por ejemplo Confirmar estados) la barra queda en "Por recalcular" y "Recalcular" no la limpia; el PDF para el cliente queda bloqueado hasta una lectura de fuentes | `api/R/monitoreo_recalcular.R` (`POST /api/monitoreo/recalcular`, `.monitoreo_marcar_por_recalcular`) y `sync/ejecutarActualizacion.ts` | Hecho | Decisión: un cambio de configuración no cambia las filas, solo cómo se cuentan, así que Recalcular arma el tablero con la configuración vigente y limpia la marca. Un cambio de fuentes sigue pidiendo una lectura y Recalcular avisa "Faltan leer las fuentes". `test-monitoreo-recalcular.R` (14 expectativas) y `ejecutarActualizacion.test.ts` |
| 24 | El PDF escribe "57.2%" y "1401", sin espacio antes de % ni separador de miles | `api/R/monitoreo_acreditacion_avance_pdf.R` (`.acav_pct`) | Hecho | Porcentaje con espacio, "57.2 %". El separador de miles se mantiene sin poner: un test del motor fija "1200" a propósito para todos los PDF de Monitoreo. `test-monitoreo-acreditacion-avance-pdf.R` verde |
| 25 | Resúmenes de estado decían "1 rechazos" y "1 parciales" | `TelefonicoMonitoreoPage.tsx`, `AcreditacionMonitoreoPage.tsx`, `internalQueries.ts` | Hecho | Singular cuando la cifra es 1; tsc y `make gate-front AREA=monitoreo/profiles/telefonico` verdes (1565 tests) |
| 26 | Territorial, Control > Bandeja, pestaña GPS: 13 columnas no caben a 1440 sin desplazamiento | `profiles/territorial/` | Cerrado | Decisión de Gonzalo (08-12): se quedan las 13 columnas (Fecha, Hora, UMP, Manzana, Distrito, Encuestador, Sexo, Edad, Duración, Clasificación tiempo, Clasificación GPS, UUID, Acciones) con desplazamiento horizontal |
| 27 | Multiactor, gráfico "Por día": rótulos del eje se pisan cuando hay muchos días | `profiles/acreditacion/avance/graficosDeAvance.tsx` | Hecho | Decisión de Gonzalo (08-12): una fecha cada N días (2, 3 o 7 según el ancho, como el eje común) y siempre la última, sin girar; las barras siguen diarias. Visto en Avance > Resumen de acrconta a 1440: rótulos cada 3 días |
| 28 | Territorial, Avance > Resumen a 1024: hueco de 58 px bajo la columna izquierda | `territorial/avance/resumen.css` (`align-items: stretch` en la grilla de dos columnas) | Hecho | demo_lima a 1024x600: la cifra y el embudo miden 222 px (144 a 366), antes 155 y 222 |
| 29 | Intentos: el barrido suma 756 y la ficha del equipo 798 | motor telefónico (barrido frente a equipo) | Cerrado | Decisión de Gonzalo (08-12): cerrado como no reproducido. En la práctica actual el barrido suma 2,208 intentos sobre 833 casos, todos con responsable |
| 30 | Calidad llamaba "efectivas" a los 229 envíos válidos; la meta cuenta 226 | `core/calidadDuracion` (compartido) | Hecho | Decisión de Gonzalo (08-12): la cifra se queda y se llama "envíos válidos" en títulos, bajadas, tablero por operador y etiquetas accesibles; tests de render actualizados |
| 31 | Salvedades vacía decía "Las 228 efectivas revisadas" | `telefonico/control/Salvedades.tsx` | Hecho | Dice "Los 228 envíos únicos revisados con los filtros activos", la base de únicos por código |
| 32 | Calidad (telefónico y Multiactor) escribía la fecha del envío en ISO, "2026-11-09", y el resto del módulo "09/11" | `core/calidadDuracion/calidadDuracionModelo.ts` (`fechaDelEnvio`) | Hecho | Captura de la práctica de la Sesión 4: tabla "09/11", ficha "Envío 09/11/2026"; test del helper |
| 33 | Multiactor: Control > Correo solo existía con audiencia de Mailchimp, que se elige en esa misma pestaña; con la campaña de correo armada en Material, el enlace del Traspaso caía en otra pestaña | `acreditacion/navegacion/useNavegacionAcreditacion.ts`, `modeloDelRail.ts` | Hecho | Hallazgo del hilo de Material de campo. Existe con audiencia o con campaña de correo no archivada en Material; `modeloDelRail.test.ts` |
| 34 | Telefónico, Control > Avisos: los avisos que se corrigen en la hoja del equipo no tenían cómo llegar al equipo | `telefonico/control/Avisos.tsx`, `avisosModel.ts` (`mensajeDelAviso`) | Hecho | "Copiar para el equipo" en la ficha del aviso, por responsable y un caso por línea; probado en la práctica: "Lista copiada" |
| 35 | Capturas en "Cargando" con la vista declarada lista (Avance > Cuotas del telefónico) | `lib/navegacion/runtime.ts` | Hecho | Hallazgo del hilo de identidad. Tras `ir()` la marca de la vista anterior seguía verde unos 0.7 s; ahora `listo()` responde "navegando" hasta que cambian las marcas (tope 3 s). Medido antes y después con un sondeo por cuadro |
| 36 | Al terminar Actualizar, el recibo decía qué se trajo de cada fuente pero no cuánto movió la meta | `shell/cambioDelAvance.ts` (en el chrome, los cuatro modos) | Hecho | Aviso "Avance: +12 con esta lectura" con las dos cifras si la píldora de Avance cambia en los 20 s siguientes; tests de la máquina de espera. No probado con una lectura real: en la nube las fuentes no traen datos nuevos |
| 37 | Insistencia: la cola filtrada por responsable no tenía cómo llegar al operador | `core/ColaDeInsistencia.tsx`, `colaDeInsistenciaModel.ts` (`mensajeDeLaCola`) | Hecho | "Copiar la cola" en la cabecera, un caso por línea con intentos, resultado y fecha; captura a 1440 y 1024 en la práctica |
| 38 | Telefónico, Insistencia a 1440: la cabecera tapaba 14 px de la primera fila al cargar | `telefonico/navegacion/chromeTelefonico.css` | Hecho | Medido: cabecera 41.5 px con encaje de 28 px; con 42 px la primera fila empieza a 42 px |
| 39 | Telefónico, Avance > Cuotas sin categorías referenciales: el vacío del kit iba dentro de una tarjeta con borde casi del mismo tamaño (dos marcos) | `telefonico/avance/CuotasFaltante.tsx`, `cuotasFaltante.css` | Hecho | Sin referenciales la tarjeta no pinta marco: queda el rótulo y el vacío con su borde. Visto a 1440 con la práctica telefónica |

## Pendientes heredados (2026-10-28)

| N.° | Pendiente | Estado | Cómo se comprobó o por qué |
|---|---|---|---|
| 3 | Aulas, resto de fichas (I1–I3, M1–M2, Ctl1–Ctl8) | Hecho | Tabla de verificación en `docs/qa/revamp-monitoreo/aulas.md` |
| 2b | Territorial asignado contra observado | Hecho | Existe `api/R/monitoreo_territorial_asignacion_planificada.R` |
| 2c | Cruces X5–X8 con Hojas de ruta y Cálculo | Bloqueado | El arreglo va en el router congelado y X7–X8 esperan el turno coordinado con Material |
| 2f | Revisión metodológica de A1–A5 y Ctl1 | Hecho | Commiteado |
| 2g | "Vencida" contra hoy | Hecho | Los casts de `vencida_al` y `agendado_tras_corte` se quitaron en este PR |
| 2l y 3f | "308 en observación" frente a 255 | Bloqueado | Cambia una cifra visible: decisión de Gonzalo con `revisor-metodologico` |
| 2m | Capacity-drift del aviso de partes | Hecho | Ver hallazgo 11 |
| 3a–3e, 3g | Rondas de supervisión de acreditación, sugerencia de ronda, anonimato en exports, cuotas en territorial, pestaña de barrido por ronda, asignación de aplicadores | Bloqueado | Cada uno espera su condición escrita en el documento de origen (primer estudio con telefónica por ronda, Material de aulas, diseño) |
| 3h y 8 | Relanzar servidores y limpiar worktrees | Bloqueado | Piden la máquina de Gonzalo |
| 5 y 6 | L33, L14, L25 y L26 | Bloqueado | Pertenecen al GOAL de Meta B |
