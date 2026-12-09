# Evaluación funcional de Hojas de ruta y Cálculo de muestra

Tipo: Checklist
Estado: En curso
Fecha: 2026-12-09
Autoridad: Pedido de Gonzalo del 2026-12-09 ("evaluar la funcionalidad y ver si están en su versión final o se
pueden mejorar o establecer mejor"). No reemplaza los planes de cada módulo.

Base: `main` en 59fa3845. Las fórmulas se cotejaron contra Cochran (1977), Lohr (2019), Kish (1965) y Särndal,
Swensson y Wretman (1992). Cada defecto se fijó con un test que falla sobre `main` y pasa con el arreglo.

## Defectos de cálculo

| # | Módulo | Defecto | Dónde vive | Estado |
|---|---|---|---|---|
| 1 | Hojas de ruta | El margen total se calculaba como muestra aleatoria simple aunque el reparto entre distritos no fuera proporcional (piso por distrito, igualitario, intermedio o N por distrito). Con 900,000 y 100,000 personas y 192 entrevistas en cada distrito publicaba ±5.0 % y el margen real es ±6.4 %. Ahora es el estratificado, e = √(Σ W_h² e_h²) | `api/R/hojas_ruta_margen_total.R`; espejo `motorTamano.ts`; golden `tamanoMuestra.golden.json` rehecho desde R | Hecho |
| 2 | Hojas de ruta | Con N total escrito, la vista previa reparte entre distritos por la población total y con el piso de cada distrito, y las cuotas reparten por la población objetivo (por ejemplo, de 18 a 25 años) y sin piso. En cuatro distritos de Lima con N = 600 la vista previa da 150, 126, 186 y 138, y las cuotas 150, 78, 270 y 102. Alinear las cuotas con la vista previa rompe la regla, fijada en `test-hojas-ruta-dimensiones-cuota.R`, de que el filtro de edad decide el peso de cada distrito; lo correcto es que la vista previa use la misma población objetivo y diga si aplica el piso | `hojas_ruta_engine.R` (`hojas_ruta_sample_size_preview`), `hojas_ruta_n_calculado.R` Aplicado: la vista previa reparte por la población objetivo de los rangos de edad (o del filtro de edad de las cuotas; con la base 2025, adultos urbanos) y las cuotas toman el n por distrito de la vista previa, con su piso, también con N total escrito. Muestra dice qué población reparte ("4 distritos, población de 18 a 25 años"). Fuente: `hojas_ruta_poblacion_objetivo.R`; el test del filtro de edad ahora pide cuotas = vista previa. | Hecho (decisión de Gonzalo, 2026-12-09) |
| 3 | Hojas de ruta | La π de la manzana con cuota por zona era condicional a las rutas que la zona sacó en el redondeo aleatorio. Una zona que recibe 0.25 rutas en promedio publicaba π = 0.05 en vez de 0.0125 (peso 20 en vez de 80). Ahora usa la mezcla exacta de π(⌊x_z⌋) y π(⌈x_z⌉), la misma del estrato provincia. Comprobado por simulación: en 4,000 repartos con semillas distintas, el promedio de la π condicional coincide con la nueva π (0.075, 0.150, 0.300, 0.600 y 0.375 frente a 0.0754, 0.1507, 0.3014, 0.6028 y 0.3768) | `api/R/hojas_ruta_pi_muestra.R` | Hecho |
| 4 | Cálculo de muestra | En la matriz territorio × servicio, la precisión del total usaba la fórmula del MAS sobre ΣN aunque cada territorio se dimensiona con su propio margen. Con N = (10,000, 1,000) y n = (370, 278) publicaba ±3.7 % y el margen real es ±4.6 % | `api/R/calc_muestra_margen_total.R` | Hecho |
| 5 | Cálculo de muestra (aulas) | Una facultad con pocas aulas grandes puede recibir más aulas de las que tiene: con 3 aulas de 40 alumnos y 12 de 5, seis aulas se reparten (4, 2) y salen 5 titulares. La Auditoría lo avisa como "Cuota no factible", pero el sobrante no pasa a otro estrato. Topar y redistribuir cambia las aulas que salen en estudios ya seleccionados y contradice `test-calc-muestra-aulas-cuota-por-estrato.R`, que fija el reparto actual a propósito | `calc_muestra_aulas.R` (`.cm_aulas_quota_by_stratum`) Aplicado: la cuota se topa en las aulas del estrato y el sobrante pasa a los demás por mayor resto (`calc_muestra_aulas_cuota_tope.R`); la Auditoría avisa "Cuota topada en las aulas del estrato" en lugar de "Cuota no factible". En el ejemplo salen 3 y 3. | Hecho (decisión de Gonzalo, 2026-12-09) |
| 6 | Cálculo de muestra | Cuando la meta supera el n teórico del estratificado independiente, toda la diferencia va al estrato más grande. Repartirla por tamaño sería más defendible, pero hay un test que fija la regla actual y la réplica del escenario B de un estudio anterior depende de ella | `calc_muestra_engine.R` (`.cm_calc_estratificado_independiente`) Aplicado: la diferencia se reparte por N_h con mayor resto; si la meta queda bajo el n teórico, el recorte sigue en el estrato mayor. La réplica del escenario B sigue pasando. | Hecho (decisión de Gonzalo, 2026-12-09) |

Tests (en rojo sobre `main`, en verde con el arreglo): `api/tests/testthat/test-hojas-ruta-margen-total.R` y `test-calc-muestra-margen-y-cuotas.R`.

## Fórmulas verificadas como correctas

Tamaño con efecto de diseño y corrección finita (n = N·n₀/(N + n₀ − 1)), margen inverso, DEFF desde el ICC
(1 + (k − 1)·ICC), visitas por ruta, π PPS con certezas iterativas, sistemático PPS y de igual probabilidad con
arranque aleatorio, rutas por zona con redondeo aleatorio controlado, mezcla π(⌊e⌋)/π(⌈e⌉) de estrato, ciudad y
distrito, cuotas sexo × edad por mayor resto, aulas por estrato con asistencia, τ por facultad, estratificado
proporcional, de Neyman y de potencia (Cochran 5.24 a 5.26), media con coeficiente de variación, inflación por
respuesta estrato por estrato y reparto por mayor resto con piso y tope.

## Textos

| # | Dónde | Cambio | Estado |
|---|---|---|---|
| 7 | Cálculo › Cursos-horario requeridos | Quitada la frase "Esta vista no reconstruye estadísticas ni aulas en React" | Hecho |
| 8 | Cálculo › Cursos-horario requeridos | "Marco firmado: <hash>, confirmación <fecha ISO>" pasa a "Marco confirmado el <fecha local>", con la firma en el texto emergente | Hecho |
| 9 | Selección › Reemplazos (aulas) | "Calc-Muestra propone…" pasa a "Cálculo de muestra propone…" | Hecho |
| 15 | Hojas de ruta › Muestra | "Margen bajo muestreo aleatorio simple" pasa a "Margen con efecto de diseño 1": el margen total ya no es el de una muestra simple, lo que la nota avisa es que no incluye el conglomerado | Hecho |

## Propuestas que cambian el concepto (decide Gonzalo)

| # | Propuesta | Qué cambia |
|---|---|---|
| P1 | Con piso por distrito o reparto no proporcional, el N calculado no garantiza el margen total. ¿Subir el N calculado hasta que el margen estratificado cumpla el objetivo? | El N recomendado sube en diseños con piso; hoy la app avisa que el margen total queda alto Aprobado y aplicado (Gonzalo, 2026-12-09): el N calculado sube de a una ruta hasta que el margen total con el reparto real cumple el objetivo (`hojas_ruta_n_margen.R` + espejo `motorTamano.ts`; "¿De dónde sale este N?" muestra el paso). Sin cambio con estrato provincia. |
| P2 | Plan de campo, costo y hoja del día (U14, C3) están escritos y no se montan en ninguna vista | Montarlos en Material › Asignación o borrarlos con sus rutas Aprobado y aplicado (Gonzalo, 2026-12-09): borrados `PlanCampo.tsx`, `HojaDelDia.tsx`, `planCampo.css`, sus funciones de API y las rutas `/api/hojas-ruta/plan-campo` y `/api/hojas-ruta/hoja-dia`. El motor del plan y la hoja del día siguen: los usa Material de campo territorial. |
| P3 | La biblioteca de ICC no tiene quien la escriba: ningún flujo guarda el ICC medido al cerrar campo | Guardarlo desde el cierre de Monitoreo territorial o quitar la promesa del panel Aprobado y aplicado (Gonzalo, 2026-12-09): el panel de ICC no se muestra con la biblioteca vacía y el texto ya no promete traer el ICC de un estudio previo. |
| P4 | El botón de criterios precargados carga los de un estudio anterior concreto en todo estudio universitario | Volverlo "criterios del estudio anterior" genérico o mostrarlo solo si el cliente coincide Aprobado y aplicado (Gonzalo, 2026-12-09): el botón dice "Partir de los criterios de un estudio anterior", sin nombrar el estudio, y solo aparece si la base tiene alguna de esas categorías. |
| P5 | La semilla por defecto de aulas es fija | Una semilla por proyecto registrada en la bitácora Aprobado y aplicado (Gonzalo, 2026-12-09): un estudio de aulas nuevo recibe una semilla propia al azar que queda en su config; una config existente sin semilla conserva la de siempre. |
| P6 | Encuadre y atajos de zona de Hojas de ruta suponen Lima cuando no hay distritos | Encuadre en la ciudad del estudio Aprobado y aplicado (Gonzalo, 2026-12-09): sin distritos confirmados el mapa encuadra las ciudades del estudio y, sin ellas, el Perú. Las zonas de Lima siguen solo en Lima. |
| P7 | Meta sobre el n teórico del estratificado independiente (ítem 6) | Repartir por tamaño en vez de cargar todo al estrato mayor Aprobado y aplicado (Gonzalo, 2026-12-09) |
| P8 | Con N total escrito, ¿la vista previa y las cuotas reparten con la población objetivo y con el piso por distrito? (ítem 2) | Las cifras por distrito de Muestra pasan a ser las que se sortean Aprobado y aplicado (Gonzalo, 2026-12-09) |
| P9 | Borrar componentes sin uso: `didactica/MemoriaCalculoPanel.tsx`, `didactica/ParametrosInteractivos.tsx` y `useMemoriaCalculo.ts` (Cálculo de muestra) | Borrar archivos pide pedido explícito (gate 3 de CLAUDE.md) Aprobado y aplicado (Gonzalo, 2026-12-09): borrados los tres archivos. |
| P10 | Topar la cuota de aulas en las aulas del estrato y pasar el sobrante a los demás (ítem 5) | Se cumple el n de aulas pedido; cambia la selección cuando algún estrato tenía cuota no factible Aprobado y aplicado (Gonzalo, 2026-12-09) |

## Limpieza

| # | Dónde | Cambio | Estado |
|---|---|---|---|
| 10 | `frontend/src/api/calcMuestra.ts` | Quitado el bloque marcado como obsoleto de funciones que llamaban a `/api/muestra-aulas/*`, ruta que ya no existe en R, y sus tipos | Hecho |
| 11 | `CalcMuestraPage.tsx` | Si falla la lectura del estado de aulas se muestra el error en vez de dejar la mesa vacía | Hecho |
| 12 | `useCalcMuestraAutosave.ts`, `MarcoElegiblePanel.tsx` | Los errores que se ignoraban quedan explicados y en consola (son refrescos que no cambian la vista) | Hecho |
| 13 | `BitacoraSeccion.tsx`, `panelesSeleccion.ts` | Comentarios que hablaban de la página clásica de Hojas de ruta, retirada (ADR 0114 §8) | Hecho |
| 14 | Funciones del cliente sin uso con ruta viva en R (`apiCalcMuestraRecomendar`, `MarcoConfig`, `ModoTrabajo`, `ComponenteUpsert`/`Eliminar`, `apiHojasRutaPreview`, `apiHojasRutaSaveConfig`) | Se conservan: sus rutas siguen en R y quitarlas va con la decisión de retirar esas rutas | Sin cambio, motivo dicho |
| 16 | Aulas › Selección y Entrega | Indicador de pasos (D17, diferencia 5 de `fidelidad-maquetas-calc-muestra-final-2026-11-15.md`): Objetivo, Método (Comparar métodos y Simulación), Sorteo, Revisión (Solidez y Perfil) y Reemplazos; en Entrega cada pestaña es un paso. Relato, Sustento técnico y "¿Esta selección u otra?" quedan sin indicador, como Explorador e Histórico | Hecho |
