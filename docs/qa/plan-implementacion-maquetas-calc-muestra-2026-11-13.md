# Plan de implementación de las maquetas de Cálculo de muestra

Tipo: Plan de implementación
Estado: Vigente
Fecha: 2026-11-13
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 2026-11-13.

## Maquetas de referencia

| Modo | Clave | Maqueta |
|---|---|---|
| Muestra de cursos-horario (aulas) | `opinion-universitaria` | https://claude.ai/artifact/WDmzFwBYtNq6r4N745HkAf |
| Muestra general | `marco-disponible` | https://claude.ai/artifact/FGPeY3w4jyWBrMMnYMjtyN |
| Territorial | `territorial-handoff` | https://claude.ai/artifact/JbqAqneGXPJuqyjeFA1Mzt |
| Barridos por grupo (Acreditación y otros estudios por correo o teléfono) | `acreditacion` | https://claude.ai/artifact/5SaTpMfjFeNpVibbghmMDk |

Las cuatro se cotejaron contra el código el 2026-11-13: lo que la maqueta tenía distinto de la app se corrigió en la
maqueta. Ese cotejo fue de contenido (paneles, campos, textos, estados y cifras), no de aspecto. Por eso el plan de
trabajo empieza con una oleada que compara las capturas de la maqueta y de la app pestaña por pestaña, y lo que
encuentre se suma a las etapas 2 a 5.

## Reglas para quien implemente

1. **No se implementan las herramientas de la maqueta.** Son para revisar, no parte del producto:
   - la nota superior "Maqueta de…" y el conmutador "Maqueta / Cobertura de funciones";
   - el selector "Con datos / Estados" de cada pestaña y la vista "Cobertura de funciones";
   - los selectores "Variante de la maqueta" (Estratos, Archivo del marco, Selección aleatoria, Resultados, Marco);
   - los datos de ejemplo (facultades, actores, cifras).
2. **Cada etapa se cierra comparando contra la maqueta.** Antes de tocar código se toma la captura de la pestaña en la
   maqueta y en la app, con el mismo viewport. Al cerrar se toma de nuevo la de la app y se dice qué coincide y qué no.
3. **Textos tal cual.** Rótulos, avisos y estados se copian de la maqueta, que ya los tomó del código o del motor. Antes
   de entregar texto nuevo se corre `node scripts/revisar-redaccion.mjs`.
4. **Contrato de Superficie.** Toda superficie nueva declara su grupo de geometría (C1), mantiene su marco con o sin datos
   (C2), contiene su vacío (C3) y deja todo alcanzable (C4). Ver `/contrato-superficie`.
5. **Gates por etapa** (no la suite completa):
   - `make gate-front AREA=calcMuestra` (línea base: 3,268 pruebas en verde al 2026-11-13);
   - si se toca R: `make gate-area AREA=calc-muestra GATE_ARGS='--patron "<tema>"'`;
   - QA visual: `node scripts/ui-quick-check.mjs --project <copia.pulso> --route /calc-muestra --ir calc-muestra/<modo>/<seccion>/<pestana> --viewport 1440x1000 --viewport 1024x600 --require-geometry`.
6. **Proyectos de prueba** (siempre una copia escribible, nunca el original):
   - aulas: `api/inst/reference_projects/hsvg2026`;
   - Acreditación: `api/inst/reference_projects/acrconta`;
   - Muestra general y territorial: copia de un proyecto de referencia con el tipo cambiado en la Ficha del estudio
     (`/?panel=estudio`), porque el modo lo fija el tipo del estudio.
7. **Commits por nombre de archivo**, uno por etapa cerrada, en español y con conventional commits.

## Orden recomendado

| Etapa | Qué | Tamaño | Depende de |
|---|---|---|---|
| 1 | Defectos de la app hallados en los cotejos | Chico | Nada |
| 2 | Territorial: entrega a Hojas de ruta | Chico | Etapa 1 (el botón roto) |
| 3 | Muestra general: curvas en Parámetros y gráfico en Estratos | Mediano | Nada |
| 4 | Acreditación: rótulo "Barridos por grupo" y ajustes de cabecera, Marco y Selección | Mediano | Nada (D1 decidida) |
| 5 | Aulas: Histórico con varios estudios | Grande, con backend y ADR | ADR 0146 (D2 aprobada) |

Las etapas 2, 3 y 4 tocan archivos distintos y pueden ir en paralelo, con un máximo de dos writers a la vez
(`/orquestar-trabajo`). La etapa 5 va sola, porque cambia el contrato del `.pulso`.

## Decisiones que tiene que tomar Gonzalo antes de empezar

Decididas el 2026-11-13: D1 = el modo se rotula "Barridos por grupo"; D2 = implementar el Histórico con varios
estudios. Decididas el 2026-11-14, tras la oleada 0: D4 = la estructura de las diez pestañas de aulas (5.5 a 5.15) va en
una oleada nueva, después de la oleada 3; D5 = H1 se arregla en la línea A de la oleada 2; D6 = la plantilla "Metas por
grupo de informantes" del selector de tipo se rotula "Barridos por grupo". Decididas el 2026-11-14, tras la oleada 2: D3 =
borrar `BandaDisenoAcreditacion.tsx`; D7 = ADR 0146 aceptado con sus seis recomendaciones; D8 = H1 con un interruptor en
la Ficha; D9 = "Etapa" se descarta fuera de aulas. Decididas el 2026-11-14, tras la oleada 3: D10 = el Histórico suma la
columna Meta y las cifras de la lectura del estudio; D11 = Selección de Barridos por grupo queda en el orden de la maqueta;
D12 = Meta, Contexto y Actores suman la cabecera de sección; D13 = el componente de cabecera suma el estado "Pendiente"
para territorial; D14 = H4 se arregla en el motor; D15 = la nota fija de 170 titulares del sustento queda quitada;
D16 = la pantalla de equivalencias se hace en el Histórico. El 2026-11-14, en modo sin consultas, para la oleada 3b: D17 a D22 en
`docs/qa/plan-oleada-3b-aulas-2026-11-14.md`.

| Id | Decisión | Opciones | Qué cambia con cada una |
|---|---|---|---|
| D1 | Rótulo del modo `acreditacion` | (a) mantener "Metas por grupo" / "Acreditación"; (b) "Barridos por grupo" | (b) cambia `label` en `frontend/src/lib/modules.ts` (~385), `MODO_ETIQUETA.acreditacion` en `general/secciones.ts:15` y el indicador "Tipo" de `CalcMuestraPage.tsx` (~484); Acreditación queda como un tipo de estudio que usa el modo. |
| D2 | Histórico con varios estudios | (a) implementarlo como en la maqueta; (b) dejar un solo estudio | (a) exige ADR nuevo y migración del estado del `.pulso`; (b) la etapa 5 se descarta. |
| D3 | Borrar `general/BandaDisenoAcreditacion.tsx` (no se importa desde ningún sitio) | Borrar / conservar | Borrar exige doble confirmación (gate 3 de CLAUDE.md). |

---

## Plan de trabajo

Cada oleada termina con evidencia (gates en verde y capturas contra la maqueta) y un commit por etapa. Ninguna oleada
empieza sin que la anterior esté cerrada, salvo donde se dice que van en paralelo. Gonzalo ve las capturas al cierre de
cada oleada y da el visto bueno antes de la siguiente.

| Oleada | Qué | Quién | En paralelo | Entra | Sale |
|---|---|---|---|---|---|
| 0 | Fidelidad visual: maqueta frente a app, pestaña por pestaña | `qa-visual-desktop` (solo lectura) | Sí, con la oleada 1 | Las cuatro maquetas y los proyectos de prueba | `docs/qa/fidelidad-maquetas-calc-muestra-<fecha>.md` con una fila por pestaña |
| 1 | Etapa 1 (defectos) y punto 4.5 (rótulo "Barridos por grupo") | `frontend-react` | Sí, con la oleada 0 | Este plan | Commit `fix(calc-muestra)` y commit del rótulo |
| 2 | Etapas 2 y 3 (territorial y Muestra general) en una línea; etapa 4 (Barridos por grupo) en otra | dos `frontend-react` | Sí, entre ellas | Brechas de la oleada 0 de esos modos | Un commit por etapa |
| 3 | Etapa 5 (Histórico con varios estudios) | ADR, luego `backend-r`, luego `frontend-react` | No | ADR 0146 aprobado | Commits de motor, cliente y pantalla |
| 4 | Cierre: se repite la comparación de la oleada 0 y se cierra el checklist | `qa-visual-desktop` y `verificador` | No | Oleadas 1 a 3 cerradas | Checklist con todos los ítems cerrados o declarados |

### Oleada 0. Fidelidad visual

El cotejo del 2026-11-13 comparó contenido. Falta comparar el aspecto: geometría, orden de los bloques, gráficos,
tamaños, colores y comportamiento en 1024.

1. Para cada pestaña de cada modo (32 de aulas, 12 de Muestra general, 1 territorial y 9 superficies de Barridos por
   grupo), tomar la captura de la maqueta y la de la app con el mismo viewport (1440x1000) y el mismo estado (con datos).
2. Navegar la app por dirección (`window.__pulsoNav.ir("calc-muestra/<modo>/<seccion>/<pestana>")`, ver `/ver-ui`) y la
   maqueta por su hash (`#<pestana>`).
3. Registrar en `docs/qa/fidelidad-maquetas-calc-muestra-<fecha>.md` una fila por pestaña: modo, pestaña, "coincide" o
   la brecha concreta (qué bloque, qué difiere, archivo de la app donde vive) y la etapa a la que se suma.
4. Repetir en 1024x600 solo las pestañas con tablas anchas o grillas de tarjetas.
5. No se toca código en esta oleada. Las capturas se guardan fuera del repo.

Salida esperada: la lista de brechas visuales por modo, que se agrega a las etapas 2 a 5 como ítems con número
(por ejemplo 3.4, 3.5) en el checklist de cierre.

### Oleada 1. Defectos y rótulo

1. Etapa 1 completa (1.1 se resuelve en la etapa 2, pero su prueba se escribe aquí).
2. Punto 4.5: rótulo "Barridos por grupo".
3. Gate: `make gate-front AREA=calcMuestra` y los dos contratos de navegación.
4. Capturas: Barridos por grupo › Meta (vacío de Propuestas) y el selector de tipo en la barra del módulo.

### Oleada 2. Territorial, Muestra general y Barridos por grupo

Dos líneas a la vez, sin archivos en común. Antes de lanzarlas se carga `/orquestar-trabajo` y se fija el
`ORCHESTRATION CONTRACT` con los archivos de cada una:

- Línea A (etapas 2 y 3): `general/TerritorialHandoff.tsx`, `CalcMuestraPage.tsx` (solo la línea del handoff),
  `general/MetodoGeneral.tsx`, `general/EstratosGeneral.tsx`, `general/BandaDisenoGeneral.tsx`,
  `universidad/calculo/parametrosVisuales.tsx`, `general/general.css`.
- Línea B (etapa 4): `general/CabeceraAcreditacion.tsx`, `general/MarcoAcreditacion.tsx`, `general/marcoPublico/*`,
  `general/SeleccionActores.tsx`, `general/SelectorActor.tsx`, `general/secciones-acreditacion.css`.
- Si una brecha de la oleada 0 pide tocar un archivo de la otra línea, se deja para después de cerrar las dos.

Cierre de cada línea: gate del área, capturas en 1440 y 1024 contra la maqueta, y el agente `guardian-contratos` si
se tocó la navegación.

### Oleada 3. Histórico con varios estudios

1. ADR 0146 (punto 5.0). Lo revisan `guardian-contratos` y `revisor-metodologico`; Gonzalo lo aprueba.
2. Contrato congelado: forma del estado, rutas, códigos de error y tipos del cliente. Se escribe en el ADR antes de
   lanzar a nadie.
3. `backend-r` (punto 5.1) con sus tests en rojo primero. `R CMD INSTALL` solo si hace falta para jobs y nunca dos a la
   vez.
4. `frontend-react` (puntos 5.2 y 5.3) contra el contrato congelado.
5. Punto 5.4: revisión de Diseño, Cursos-horario requeridos y Coincidencia con `hsvg2026`.
6. Prueba de migración: abrir un `.pulso` guardado antes del cambio y comprobar que su estudio único aparece como
   estudio de referencia, con la misma tasa por facultad.

### Oleada 4. Cierre

1. Repetir la comparación de la oleada 0 sobre la app final y marcar cada fila.
2. Agente `verificador` sobre el diff completo de las oleadas.
3. Checklist de cierre entero, con cada ítem cerrado, descartado o bloqueado con su motivo.
4. Notas de versión con `/notas-parche` cuando se corte la versión.

---

## Etapa 1. Defectos de la app hallados en los cotejos

Cada uno se cierra con su prueba en rojo antes del arreglo.

1.1 **"Volver a marcos" no hace nada en territorial.**
- Dónde: `frontend/src/features/calcMuestra/CalcMuestraPage.tsx:2245` llama `setWorkspace(EMPTY_WORKSPACE)`, pero el modo lo
  fija el tipo del estudio en la Ficha, así que la mesa vuelve a abrir la entrega territorial.
- Arreglo: reemplazar el botón por "Cambiar el tipo en la Ficha del estudio", que navega a `/?panel=estudio`. Se resuelve
  dentro de la etapa 2.
- Prueba: render de `TerritorialHandoff` que verifique que el botón secundario lleva a la Ficha.

1.2 **El motivo de "va por cuotas" muestra el código interno de la técnica.**
- Dónde: `general/modelo.ts:78-83` (`motivoSinSorteo`) arma `La técnica "no_prob_cuotas" no selecciona…`.
- Arreglo: usar `tecnicaLabel(tecnica)` de `general/catalogos.ts:42` para que diga `La técnica "Muestreo por cuotas"…`.
- Prueba: unitaria de `motivoSinSorteo` con `no_prob_cuotas` que no contenga `no_prob_`.

1.3 **El vacío de Propuestas manda a Actores, pero el N se declara en Marco.**
- Dónde: `general/PropuestaEscenarios.tsx:60`, "Declara el N de al menos un actor en Actores para armar las propuestas."
- Arreglo: "…en Marco…" y botón "Ir a Marco" con `usePanelDireccionable`/dirección `calc-muestra/acreditacion/marco`.
- Prueba: render del vacío con el texto nuevo.

Gate: `make gate-front AREA=calcMuestra`. Commit: `fix(calc-muestra): …`.

---

## Etapa 2. Territorial: entrega a Hojas de ruta

Maqueta: pestaña "Diseño de rutas".

Archivos: `general/TerritorialHandoff.tsx` (28 líneas), `CalcMuestraPage.tsx:2245`, CSS en el `.css` que hoy estiliza
`.cmv2-handoff`.

Pasos:
1. Mantener el contenedor centrado con ícono, eyebrow "Territorial / hogares" y título "El territorial aleatorio se
   diseña en Hojas de Ruta".
2. Reemplazar el párrafo por el flujo de cuatro tarjetas de la maqueta: "Hojas de ruta / Zonas / marco cartográfico",
   "Hojas de ruta / Manzanas / selección aleatoria", "Hojas de ruta / Viviendas / titulares y reemplazos" y
   "Material y Monitoreo / Campo / rutas y seguimiento" (la última destacada). Usar las tarjetas de flujo que ya usa
   aulas en Población (buscar el componente del flujo "Universo → … → Población objetivo" en `universidad/marco/`).
3. Botones: primario "Abrir Hojas de ruta" (`navigate("/hojas-ruta")`) y secundario "Cambiar el tipo en la Ficha del
   estudio" (arreglo 1.1).
4. Estados de la maqueta: "Leyendo el tipo del estudio" (en curso), "No se pudo leer el tipo del estudio" con
   "Reintentar", "El tipo del estudio no está declarado" con "Ir a la Ficha", y el aviso "El tipo del estudio pide Áreas
   y viviendas" cuando la ficha y el escenario no coinciden (hoy lo cubre `AvisoDiferenciaDeTipo`; verificar que se vea).
5. C1: conservar `data-qa-geometry-group="calc-muestra/territorial-handoff"`; declarar las cuatro tarjetas del flujo
   como grupo `equal`.

Aceptación: captura en 1440 y 1024 igual a la maqueta; el botón secundario abre la Ficha.

---

## Etapa 3. Muestra general

Maqueta: secciones Marco, Método, Selección y Resultados. Todo lo demás ya coincide con la app.

3.1 **Parámetros: panel "Cómo pesan la confianza y la proporción en el n".**
- Dónde: `general/MetodoGeneral.tsx`, debajo del panel "Los que usa esta técnica" (`ParametrosTecnica.tsx`).
- Reutilizar `CampanaZ` y `CurvaP` de `universidad/calculo/parametrosVisuales.tsx:61,105`. Si hoy dependen de
  "universidad" y "facultades", generalizar sus props (`z` y `p` del componente) sin duplicarlos.
- Se muestra solo cuando la técnica usa `z` y `p` (lo dice el catálogo de parámetros del servidor,
  `api/R/calc_muestra_general_parametros.R`); en censo o cuotas no aparece.
- Las curvas se redibujan al cambiar confianza o proporción, sin esperar a "Recalcular".

3.2 **Estratos: gráfico de reparto debajo de la tabla.**
- Dónde: `general/EstratosGeneral.tsx`.
- Reutilizar `RepartoEstratosGrafico` (`general/RepartoEstratosGrafico.tsx`) con las filas del cálculo vigente
  (N del estrato, muestra a contactar, casos completos), escala Tamaño / Fracción y sin "Ver como tabla" (la tabla ya
  está arriba).
- Solo con técnica estratificada y más de un estrato; sin cálculo, el panel no se monta.

3.3 **Revisión de la banda y la cabecera.** La maqueta usa las cifras de `BandaDisenoGeneral` (Tamaño del marco,
Estratos, Casos completos, Muestra a contactar, Margen alcanzado, Técnica; en Selección, Semilla y A contactar) y el
"Siguiente" de `SiguienteCondicion`. Verificar en captura que la grilla no deje tarjetas sueltas en 1024 (la maqueta
usa 3 columnas, 4 en Selección y 6 desde 1360 px).

Pruebas: render de los dos paneles nuevos con y sin datos; contrato de geometría.
Aceptación: capturas de Parámetros y Estratos en 1440 y 1024 iguales a la maqueta.

---

## Etapa 4. Acreditación

El modo pasa a llamarse "Barridos por grupo" (D1); el punto 4.5 lo aplica.

4.1 **Cabecera.** La app ya tiene `CabeceraAcreditacion` con tres cifras (población, encuestas, actores con
selección) y el enlace siguiente. La maqueta las muestra como tarjetas con ícono, igual que la banda de aulas.
- Dónde: `general/CabeceraAcreditacion.tsx` y su CSS (`secciones-acreditacion.css`).
- Pasar las tres cifras al formato de tarjeta con ícono (users, check, dice) usando los tokens de la banda de aulas.
- Mantener los tooltips actuales ("Suma de los marcos de N actores.", "Suma de las metas de los actores calculados.").
- El texto del siguiente paso sigue como `title` del enlace; el rótulo del enlace se adapta a la sección
  (`enlaceSiguiente`, `general/modeloPestanas.ts:80-108`).
- En Marco no se monta (Marco tiene su propia cabecera).

4.2 **Marco: vista "Marco declarado".** La app ya la tiene (`MarcoAcreditacion.tsx:107-161`). Verificar en captura
que la lista de actores muestre "Población" por actor y que el panel "{actor}, guardado" tenga Fuente, Hoja e
Identificador como en la maqueta.

4.3 **Marco: recorrido de cuatro pasos.** Comparar paso por paso con la maqueta (Archivo, Columnas, Quién se invita,
Segmentos). Puntos a revisar:
- Paso 3: el embudo muestra "− N" en cada escalón y las pastillas de columna y valores aparte (`MP/PasoInvitados.tsx:59-63`).
- Paso 4: la tabla no lleva fila Total, solo columna Total (`MP/PasoSegmentos.tsx:113`).

4.4 **Selección.** Orden de arriba abajo: Listado de envío, selector de actor, y debajo la cabecera de la pestaña
("Selección de {actor}, pestaña N de 4") con sus cuatro pestañas (`general/SeleccionActores.tsx`, `PestanasMesa.tsx`).
Verificar que el chip de cada actor lleve su detalle ("N=9,850", "no da π", "2,600 a contactar").

4.5 **Rótulo del modo: "Barridos por grupo" (D1).** Reemplazar "Acreditación" como rótulo del modo y "Metas por grupo"
como antetítulo y tipo por "Barridos por grupo" en los tres lugares listados en D1. La clave `acreditacion` de la
dirección no cambia (las rutas y los `.pulso` guardados siguen funcionando). Acreditación queda como un tipo de estudio
que usa este modo. Correr los contratos `auditReadyRoutes.contract.test.ts` y
`uiQuickCheckNavigation.contract.test.ts`.

Aceptación: capturas de las seis secciones en 1440 y 1024 contra la maqueta, con `acrconta`.

---

## Etapa 5. Aulas: Histórico con varios estudios (aprobada, D2)

Es la única función nueva de fondo. Hoy hay un solo estudio anterior por proyecto
(`CalcMuestraReferenciaAsistencia`, `owner: "estudio_historico_externo"`, `frontend/src/api/calcMuestra.ts:3615-3640`;
motor en `api/R/calc_muestra_asistencia_referencia.R`, `calc_muestra_asistencia_criterios.R`,
`calc_muestra_referencia_criterios.R`; ADR 0060 para el vocabulario del embudo).

5.0 **ADR.** Redactar `docs/adrs/0146-historico-con-varios-estudios.md` antes de tocar código:
- el estado guarda una lista de estudios anteriores, cada uno con su base, su hoja de asistencia, su año y su nombre;
- uno es "de referencia" y alimenta la tasa;
- la efectividad que usa el cálculo puede ser la del estudio de referencia, el promedio ponderado por meta o la elegida
  por facultad;
- migración: un proyecto guardado con un solo estudio se lee como lista de uno, marcado de referencia;
- los archivos de cada estudio viajan en `files/` del `.pulso`; ningún secreto.
Revisión: `guardian-contratos` y `revisor-metodologico` (el promedio ponderado por meta cambia la tasa del cálculo).

5.1 **Motor (R), agente `backend-r`.**
- Estado: lista `estudios_anteriores` en la sesión (`session_store.R`) y su persistencia en `project_pulso.R`, con la
  migración del formato de un estudio.
- Ruta para agregar, quitar y marcar de referencia un estudio (router delgado; lógica en un engine nuevo
  `calc_muestra_historico_estudios.R`, porque los archivos grandes están congelados: ver
  `node agentic/sync-agentic-os.mjs --audit`).
- La tasa por facultad sale de una función única según el modo elegido (referencia, promedio, por facultad).
- Errores con `stop_api` y códigos `E_*` nuevos registrados en `errors_registry.R`.
- Tests testthat: migración de un estudio, promedio ponderado con dos y tres estudios, facultad que falta en un estudio,
  quitar el de referencia.

5.2 **Cliente (TS), agente `frontend-react`.**
- Tipos y normalizador defensivo en `frontend/src/api/calcMuestra.ts` (lista, referencia, modo de efectividad).
- Funciones de API nuevas en ese módulo de dominio; `client.ts` no crece.

5.3 **Pantalla Datos › Histórico** (`universidad/definicion/DefHistoricoTab.tsx`, `HistoricoEstudioPanel.tsx`):
- panel "Estudios anteriores": cifras (estudios cargados, años, efectividad media ponderada por meta, estudio de
  referencia), tabla Estudio, Año, Aulas aplicadas, Meta, Logrado, Efectividad, Asistencia, Uso (chip "Referencia" o
  "Comparación") y acciones "Ver lectura", "Usar como referencia", "Quitar";
- control "Efectividad que usa el cálculo": "La del estudio de referencia", "Promedio de los estudios", "Elegir por
  facultad";
- botón "Agregar estudio anterior" que abre el asistente de cuatro pasos (Base del campo, Hoja de asistencia, Columnas,
  Revisión) con Nombre y Año;
- panel "Efectividad por facultad" con una columna por año y la columna "Usa";
- el desglose del estudio (las vistas que hoy tiene `HistoricoEstudioPanel`) queda para el estudio elegido en el
  selector "Estudio".
- Vacío: "Todavía no hay un estudio anterior cargado" con la pista de la app ("Sube la base del estudio anterior en
  Fuentes y aquí verás cuánto rindió cada facultad y cada curso-horario.") y "Ir a Fuentes", más el botón del asistente.

5.4 **Efectos en el resto de aulas.** Revisar que Cálculo › Diseño (referencia τ), Cursos-horario requeridos ("De dónde
sale la tasa") y Entrega › Coincidencia (columna 2025) lean la tasa vigente según el modo elegido y nombren el estudio
de referencia.

Gates: `make gate-area AREA=calc-muestra GATE_ARGS='--patron "asistencia|referencia|historico"'`,
`make gate-front AREA=calcMuestra`, QA visual de Datos › Histórico, Cálculo › Diseño y Cursos-horario requeridos con
`hsvg2026` en 1440 y 1024. Cierre con el agente `verificador`.

---

## Checklist de cierre

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1.1 | "Volver a marcos" en territorial | `CalcMuestraPage.tsx:2245`, `TerritorialHandoff.tsx` | Cerrado (oleada 1): el botón dice "Cambiar el tipo en la Ficha del estudio" y abre la Ficha con `?panel=estudio` sobre la vista actual; prueba `oleada1-territorial-handoff.test.tsx` vista en rojo |
| 1.2 | Código interno en el motivo de cuotas | `general/modelo.ts:78-83` | Cerrado (oleada 1): `tecnicaLabel` en las dos ramas; prueba `oleada1-motivo-sin-sorteo.test.ts` vista en rojo |
| 1.3 | Vacío de Propuestas manda a Actores | `general/PropuestaEscenarios.tsx:60` | Cerrado (oleada 1): "…en Marco…" y botón "Ir a Marco"; prueba `oleada1-propuesta-vacia.test.tsx` vista en rojo |
| 2 | Entrega territorial con flujo y estados | `general/TerritorialHandoff.tsx` | Cerrado (oleada 2, 40018e3b3): recorrido de cuatro tarjetas, estados de lectura, error y sin tipo |
| 3.1 | Curvas en Parámetros | `general/MetodoGeneral.tsx`, `universidad/calculo/parametrosVisuales.tsx` | Cerrado (40018e3b3): `CurvasParametros.tsx`, solo si el catálogo declara z y p |
| 3.2 | Gráfico de reparto en Estratos | `general/EstratosGeneral.tsx` | Cerrado (40018e3b3): `RepartoEstratosGrafico` con técnica estratificada y más de un estrato |
| 3.3 | Grilla de la banda en 1024 | `general/BandaDisenoGeneral.tsx` | Cerrado (7cf58190b): 3 columnas, 4 en Selección, 6 desde 1360 px, sin tarjetas sueltas en 1024 |
| 4.1 | Cabecera de Acreditación con tarjetas | `general/CabeceraAcreditacion.tsx` | Cerrado (7cf58190b); ícono Shuffle en lugar del dado de la maqueta (`Dices` no está en el shim de íconos) |
| 4.2 a 4.4 | Revisión de Marco y Selección contra la maqueta | `general/MarcoAcreditacion.tsx`, `marcoPublico/*`, `SeleccionActores.tsx` | Cerrado (7cf58190b); Selección sigue el orden de la maqueta (cabecera, Listado de envío y selector dentro de la mesa del actor), no el escrito en 4.4: confirmar con Gonzalo |
| 4.5 | Rótulo del modo: "Barridos por grupo" | `lib/modules.ts`, `general/secciones.ts`, `CalcMuestraPage.tsx`, `SelectorTipo.tsx` | Cerrado (oleada 1, 0720c0663; plantilla del selector en 5a8aa332c, D6) |
| 5 | Histórico con varios estudios | ADR 0146, `api/R/`, `api/calcMuestra.ts`, `universidad/definicion/` | En curso: motor (cb346c828, 9a6be3541, 003d797d2) y pantalla (2d907b2a0) commiteados y verificados; faltan el arreglo del sello sin estudios cargados (en curso), la captura final de la pantalla y la columna Meta (requiere que el motor publique la meta de cada estudio) |
| 0 | Matriz de fidelidad visual maqueta frente a app | `docs/qa/fidelidad-maquetas-calc-muestra-2026-11-13.md` | Cerrado (oleada 0): 53 superficies, 11 fieles con diferencias menores, 13 no fieles, 29 sin revisar por falta de datos en los proyectos de prueba; la comparación final es la oleada 4 |
| 2.6 | Territorial: cabecera de pestaña ("Diseño de rutas, pestaña 1 de 1", chip "Pendiente") | `general/TerritorialHandoff.tsx` | Cerrado (D13): cabecera y chip "Pendiente" en el componente compartido de cabecera; falta verlo en pantalla |
| 2.7 | Territorial: línea "Tipo fijado en la Ficha del estudio: Territorial aleatorio." bajo la banda | `general/TerritorialHandoff.tsx` | Cerrado (40018e3b3); la línea queda dentro del marco `.cmv2-main` de `CalcMuestraPage.tsx`, en la maqueta va fuera |
| 2.8 | Territorial: ícono "send" y "Hojas de ruta" con minúscula | `general/TerritorialHandoff.tsx` | Cerrado (40018e3b3) |
| 3.4 | "Etapa" en la banda del módulo en Muestra general, Barridos por grupo y territorial (aulas ya la tiene) | `CalcMuestraPage.tsx` (~487) | Descartado (Gonzalo, 2026-11-14): fuera de aulas la banda no muestra "Etapa", porque ese dato solo se declara en aulas |
| 3.5 | Indicador de pasos de la sección en Muestra general | `general/MesaGeneral.tsx`, `general/PestanasMesa.tsx` | Cerrado (7cf58190b) |
| 3.6 | Banda de Muestra general fuera de la mesa: franja unida con ícono y barra "Siguiente" aparte | `general/BandaDisenoGeneral.tsx`, `BandaDiseno.tsx`, `EncabezadoSeccion.tsx` | Cerrado (7cf58190b); falta la procedencia "Marco: archivo, hoja", que el estado no trae |
| 3.7 | Chip "Listo" sobre pestañas vacías en Muestra general (C5) | `general/PestanasMesa.tsx`, `general/modeloPestanas.ts` | Cerrado (7cf58190b): el estado de la pestaña sale de su contenido |
| 3.8 | Tarjetas-botón compactas con ícono a la izquierda (Forma del marco, Técnica) | `general/MarcoShapeSelector.tsx`, `general/MetodoGeneral.tsx` | Cerrado (40018e3b3) |
| 3.9 | Ficha de Muestra general en dos columnas, variables en tabla y Switch con el color del módulo | `general/FichaEstudio.tsx`, `general/VariablesControl.tsx` | Cerrado (40018e3b3); a 1024 "Ver otros tipos de estudio" se oculta por la regla D6 de `mesa.css` (intencional) |
| 3.10 | Cadena del n a todo el ancho, con flechas y la última caja destacada | `general/MemoriaCalculoGeneral.tsx`, `general/cadenaDelN.ts` | Cerrado (40018e3b3) |
| 4.6 a 4.8 | Marco de Barridos por grupo: pasos en la fila del actor con "Cancelar" y "Siguiente", fuentes en dos tarjetas, columnas sin blanco estirado hasta el pie (C2) | `general/MarcoAcreditacion.tsx`, `general/marcoPublico/*` | Cerrado (7cf58190b) |
| 4.9 | Meta: nombre del actor como texto con punto, sin pastilla de color | `general/MetaAcreditacion.tsx` | Cerrado (7cf58190b) |
| 4.10 | Contexto: requisitos en tabla con chips, Título e Institución en tabla clave y valor, proporción 1:1; defecto: a 1440 "Fuente de los marcos" corta el texto | `general/ContextoReporte.tsx` | Cerrado (40018e3b3, 7cf58190b): tabla de requisitos con chips, 1:1, "Fuente de los marcos" entera en 1440 |
| 4.11 | Chip "Listo" sobre pestañas vacías en Barridos por grupo (C5) | `general/PestanasMesa.tsx`, `general/modeloPestanas.ts` | Cerrado (7cf58190b) |
| 4.12 | Indicador de pasos de la sección en Barridos por grupo | `general/PestanasMesa.tsx` | Cerrado (7cf58190b) |
| 4.13 | Selector de actor en grilla a todo el ancho | `general/SelectorActor.tsx` | Cerrado (7cf58190b) |
| 5.5 | Indicador de pasos en Datos, Marco y Cálculo de aulas | `universidad/` | Hecho en código (7c002d7bc, verificador aprobado); falta captura con proyecto calculado |
| 5.6 a 5.15 | Aulas: estructura de Estudio, Fuentes, Consistencia, Variables, Explorador, Criterios del estudiante, Radiografía, Población, Cursos-horario y Cobertura distinta de la maqueta | `universidad/definicion/`, `universidad/marco/` | Hecho en código con verificador aprobado: línea B (487831db2, b4d5f46b2, f7167e1f1, 55b0bac5c) y línea A (0208f0568 a 0ff12c697). Descartes D18 a D21b en `plan-oleada-3b-aulas-2026-11-14.md`. Falta: captura a 1440 y 1024 con proyecto calculado, y el borrado de `marco/InventarioUnicosPanel.tsx` (ya sin uso) espera el visto bueno de Gonzalo |
| H1 | La Ficha no lleva a Muestra general ("Telefónico" siempre declara diseño "cliente") ni saca a `acrconta` del diseño "cliente" | `estudio/copiaDelEstudio.ts` (`perfilDeOpcion`) | Cerrado (8b2361ee6): interruptor en la Ficha y enmiendas de ADR 0124 y 0143; capturas con Telefónico y Acreditación vistas el 2026-11-14 |
| H2 | En Muestra general "Alinear con la ficha" reaparece después de "Reiniciar como" | aterrizaje de `CalcMuestraPage.tsx` | Cerrado (e58603ea9 y d54454e43): aterrizaje sin reabrir el aviso; botón principal con estilo; capturas vistas el 2026-11-14 |
| H3 | Proyectos de prueba con datos para las 29 superficies sin revisar (marco y N en `acrconta`, escenario calculado y estratificado en Muestra general, cálculo y selección en `hsvg2026`) | copias en el scratchpad | Parcial: `lineaB_acr_datos.pulso` (marcos de 640 y 2,450 en acrconta) y `lineaB_gen_datos.pulso` (Muestra general con marco de 2,450 y 6 estratos, cálculo y selección) en el scratchpad, con `scripts/appB.mjs`; falta `hsvg2026` con cálculo y selección y un estudio anterior |
| H4 | `POST /api/calc-muestra/iniciar-estudio` conserva el `workspace` viejo (por ejemplo `frame_mode` de aulas) hasta el autosave: si algo rehidrata en ese intervalo, el modo vuelve al anterior | `api/R/router_calc_muestra.R:545-573` | Cerrado (4e4a7fdfc, D14): iniciar-estudio deja el escenario del modo nuevo y conserva el libro del estudio anterior en el .pulso |
| H5 | En una Ficha sin tipo declarado, tras elegir un tipo el disparador del Select queda en blanco aunque el tipo se guarda | `components/PulsoSelect.tsx` | Cerrado (4d7cb5232): el disparador muestra el rótulo al elegir; prueba de interacción en rojo contra HEAD |
| D12 | Cabecera de sección en Actores, Meta y Contexto de Barridos por grupo | `general/MesaAcreditacion.tsx`, `general/EncabezadoSeccion.tsx` | Cerrado (commit de cabeceras): chip desde el contenido y un solo encabezado; falta verlo en pantalla. El chip "Listo" queda neutro como en el resto de la app (diferencia decidida con la maqueta) |
| D3 | Borrar `BandaDisenoAcreditacion.tsx` | `general/` | Cerrado (Gonzalo, 2026-11-14): borrado en 90a433b37, sin referencias en frontend/src, api, docs/adrs ni scripts |

## Cierre (2026-11-15)

Cerrado por decisión de Gonzalo ("Cerramos con eso, no armamos nada más"). Oleadas 0 a 4 hechas y commiteadas; la matriz final está en `docs/qa/fidelidad-maquetas-calc-muestra-final-2026-11-15.md` (29 coinciden, 10 con diferencia declarada, 12 abiertas, 7 no observadas). Las 12 diferencias abiertas quedan como pendientes de una próxima tanda; las de mayor severidad son el scroll propio de Reemplazos, la bitácora de Solidez y el alto de Criterios del curso-horario a 1024. Checklists cerrados: `checklist-qa-aulas-o3b-2026-11-15.md`, `checklist-qa-aulas-final-2026-11-15.md` y `checklist-datos-aulas-2026-11-15.md`.
