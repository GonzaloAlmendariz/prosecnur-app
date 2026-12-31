# ADR 0092 — Los recetarios son el estándar del motor de PPT y Word

- **Estado**: Aceptado
- **Implementación**: En curso — fuente de verdad en `api/inst/estandar/estandar_pulso.json`
  (exportada por `docs/qa/motor-ppt-2026-10-06/herramientas/exportar_estandar.R`); fases F0 a F7 en
  [goal-remasterizacion-motor-2026-10-08.md](../qa/goal-remasterizacion-motor-2026-10-08.md)
- **Ámbito**: Procesamiento › Gráficos (motor PPT, motor Word, graficadores y editor)
- **Fecha**: 2026-10-08 · **Ratificado**: 2026-10-08 (Gonzalo: «el recetario de PPT, tanto como el
  recetario de Word, son a lo que tenemos que apuntar. Y precisamente ante eso es lo que el motor debe ajustarse»)
- **Relación**: deja histórico el estilo «fiel» del recetario como norma; conserva
  [estandar-ppt-acreditacion-2026-08-14.md](../qa/estandar-ppt-acreditacion-2026-08-14.md) sólo como referencia de contenido.

## Contexto

El motor se construyó por capas, lámina a lámina y caso a caso. Hoy el estilo vive en al menos cuatro lugares
que se contradicen: los presets de `graficos_metadata.R`, los defaults de cada `graficar_*`, valores sueltos
dentro de `reporte_plan_ppt.R` y paletas que sólo existen en perfiles. La geometría la deciden las plantillas
(márgenes de 0.315, 0.347 o 0.505 in según el layout). El Word arma el documento a mano, sin estilos ni campos.

Entre el 6 y el 8 de octubre de 2026 se cerraron dos recetarios con Gonzalo: la propuesta de diseño en PPT
(`recetario-moderna.pptx`, 22 tipos de lámina) y la propuesta en Word (`propuesta-word.docx`).

## Decisión

1. **Una sola fuente de verdad.** Todo valor visual del motor (color, tamaño, margen, grosor, aire, posición de
   ranuras, estilos de Word) sale de `estandar_pulso.json`. Ningún graficador ni renderer declara un valor
   visual propio. Lo que hoy es un número suelto pasa a ser un token con nombre.
2. **El recetario moderno es el estilo por defecto.** Los perfiles de cliente (acreditación, ACNUR) quedan como
   variantes que sólo cambian logo y paleta, sobre la misma geometría y las mismas reglas.
3. **Los proyectos existentes migran solos.** Un plan guardado se abre y se regenera con el estándar; lo que no
   tenga equivalente se avisa con nombre (`[PULSO-AVISO]`), nunca se descarta en silencio.
4. **La app produce el Word completo**: portada, índices, capítulos con apertura y encabezado, «Cómo leer este
   informe», figuras con rótulo, base y lectura, tablas y contraportada.
5. **Conformidad medida.** Las reglas de `verificar_mazo` se amplían con la conformidad al estándar; una fase
   se cierra en verde por conformidad, no por ausencia de errores.

## Consecuencias

- Cambiar el estilo es cambiar el JSON (y el recetario que lo origina), no un graficador.
- `reporte_plan_ppt.R` y `graficador_dimensiones.R` siguen congelados: lo nuevo va en archivos propios y el
  renderer sólo delega.
- Los mazos de proyectos ya entregados se verán distintos al regenerarse: es el efecto buscado.

## Registro de decisiones del motor

Gonzalo (2026-10-26): «el estandar_pulso.json debe quedar en el ADR que se actualiza con las decisiones del motor». Este
registro es esa fuente: cada decisión que cambia cómo dibuja el motor (PPT o Word) se anota aquí con su fecha, su
origen y el token de `api/inst/estandar/estandar_pulso.json` que la sostiene. El JSON guarda los valores; este registro
dice qué significan y por qué existen. Un valor visual que todavía vive suelto en el código figura como «por crear» y su
ítem del [checklist del desfase](../qa/checklist-recetario-desfase-2026-10-26.md) lo sigue hasta que pase al JSON
(los tokens se agregan en el exportador `docs/qa/motor-ppt-2026-10-06/herramientas/exportar_estandar.R`, no a mano).

Formato: **fecha · decisión** — origen · token · ítem del checklist.

### Escalas y Top Two Box

- **2026-10-23 · Una sola «Barra extra» por gráfico** (Top Two Box, Bottom Two Box o conteos); el Word la hereda y
  `word_barra_extra` la cambia sólo allí — `5706e40c8` · contrato en `graficos_barra_extra.R` · E2.
- **2026-10-23 · Piso de grosor de la barra de escala**: no baja de `grosor_piso_cm`; antes que apretar, la lámina se
  parte — `51aafe5c8` · `ppt.grosor.piso_escala_cm` · E3.
- **2026-10-26 · El piso de 1,12 cm rige sin declararlo**: era opt-in por proyecto (Arte lo declaraba; el catálogo y
  los proyectos nuevos no) y las apiladas por grupos salían delgadas (Gonzalo: «Las barras se ven muy delgadas cuando
  pensé que ya habíamos solucionado eso en el motor actual»). El estándar trae 1,12 cm; `grosor_piso_cm = 0` lo
  apagaba hasta el 22-12 — `ppt.grosor.piso_escala_cm` · E3.
- **2026-10-23 · Hasta seis barras sin «(cont.)»**: se comprime el aire, no la barra — `51aafe5c8`, `7a301695b` · por
  crear `ppt.geometria.apretado.*` · E4.
- **2026-10-23 · Cifra chica** a 0,28 in sobre la barra, ≥ 0,075 de la de arriba, caja de 0,22 — reemplaza
  `ppt.geometria.aire_cifra_chica = 0.36` · E5.
- **2026-10-24 · Cifras chicas vecinas** repartidas sin solaparse, centradas en su grupo, 0,12 in de aire; ninguna se
  omite — `0a3133f60` · reemplaza `ppt.reglas.cifras_chicas` (0,46 in) · E6.
- **2026-10-23 · Filete entre temas apagado por defecto** — `51aafe5c8` · E7.
- **2026-10-23 · `ancho_enunciado_extra_in`** (tope 1,5 in) ensancha el enunciado sin mover el Top Two Box — E8.
- **2026-12-22 · Orden de las normas y un solo reparto** de la lámina de escala: nada se pierde, grosor, letra, aire,
  partición y separación pareja, en ese orden (ADR 0164) — `ppt.composicion.reparto` · reemplaza los ajustes de E3 a E5.
- **2026-12-22 · Grosor por número de barras**: 1.30 cm hasta cuatro, 1.12 cm desde cinco y 0.95 cm con ocho o nueve
  públicos de una afirmación; `grosor_piso_cm` del proyecto solo engrosa — `ppt.composicion.reparto.grosor_cm`
  y `publicos`; el mínimo es `ppt.grosor.piso_escala_cm`.
- **2026-12-22 · Separación igual entre todas las barras** de una lámina, lleven o no una cifra chica encima, salvo que así
  no quepa — `ppt.composicion.reparto.cifra_chica`, `entre_barras`, `entre_temas`.
- **2026-12-22 · Entre dos afirmaciones de varios públicos, 1.42 cm como mínimo**: si no caben, la lámina se parte. Entre
  dos enunciados largos, 0.30 cm — `ppt.composicion.reparto.entre_temas_visible` y `entre_textos_visible`.
- **2026-12-22 · Nueve públicos**: solo la cifra chica baja, a 9 pt; las demás siguen a 14 — `ppt.composicion.reparto.publicos`.
- **2026-12-22 · Hueco entre temas de hasta 0.75 in**: con tres o cuatro barras el sobrante queda arriba y abajo del
  conjunto, no entre ellas — `ppt.composicion.reparto.entre_temas_tope`.
- **2026-12-22 · Letra mayor en las láminas de escala** (Gonzalo eligió entre dos muestras): enunciado a 14 pt, público a 13
  y leyenda a 14; los paneles siguen a 13 y 12 — `ppt.tipografia.enunciado`, `actor`, `leyenda_escala`.
- **2026-12-22 · Enunciado a la izquierda**, en el margen del título (Gonzalo eligió entre dos muestras); antes iba
  centrado en su columna.
- **2026-12-22 · Columna Bottom Two Box** de 1.55 in para que su rótulo quede en una línea —
  `ppt.composicion.escala.columna_box_con_btb`.
- **2026-10-24 · Tabla de calor Likert con columna Top Two Box** — `8c3176b01` · `ppt.colores.verde_top_two_box` · E9.
- **2026-10-26 · Columna Top Two Box del Word**: se mide en pulgadas, centrada con 0,12 in de aire a cada lado (0,16
  entre Top y Bottom) y termina en el margen derecho; cae en el mismo lugar en todas las figuras (Gonzalo: «el top two
  box debe finalizar cuando finaliza el margen derecho») — `824e06338` · por crear `word.figura.columna_box` · E1.

### Columna de rótulos y alineación (Word)

- **2026-10-26 · Arranque común**: las figuras de barras con rótulo corto (≤ 1,6 in) arrancan en la misma columna,
  calculada por capítulo; el rótulo largo conserva la suya — `6328befb2`, `baa8098d8` · por crear
  `word.figura.rotulo_corto_in` · A1.
- **2026-10-26 · Rótulo mediano** se parte en hasta dos líneas para entrar en la columna común — `7aa7ace25` · por crear
  `word.figura.rotulo_lineas_max` · A2.
- **2026-10-26 · Sin rótulo de fila** la figura no reserva columna y va a todo el ancho (Gonzalo: «si no tiene etiqueta,
  no tiene por qué reservar espacio») — `ce8ffb540`, `397232f91` · A3.

### Categóricas y dicotomía (PPT)

- **2026-10-25 · Barras de una serie**: columna de rótulos ≤ 35 %, hasta 3 líneas, piso de 11 pt; el 0–100 % sigue por
  defecto y el eje libre (máximo × 1,15) es opcional — `a865d7b60` · por crear `ppt.geometria.barras_ancho.*` · A4.
- **2026-10-24 · Pocas categorías**: barra ≤ 0,55 in, fila ≤ 0,88, bloque centrado — `98e6690db` · reemplaza
  `ppt.grosor.categorias` · A5.
- **2026-10-23 · La dicotomía es sólo para Sí/No**; el sexo y otras nominales de dos categorías van en barras —
  `51aafe5c8` · S1.
- **2026-10-23 · «N respuestas» y «x de y» sólo con `mostrar_respuestas`** (apagado) — `51aafe5c8`, `6ec72b494` ·
  reemplaza `ppt.reglas.base_chica` · S5.
- **2026-10-23 · Sí/No de una pregunta al 85 % del ancho**, centrado — `6ec72b494` · por crear
  `ppt.geometria.dicotomia_unica_frac` · S3.

### No sustantivos, residuales, base y pie

- **2026-10-24 · No sustantivo** (9, 77, NS/NR) al final en gris azulado, distinto del neutro de la escala; el
  denominador no cambia — `8bc71f483`, `bd8fd87b6`, `623146ac2` · hoy `texto_tenue`; por crear
  `ppt.colores.no_sustantivo` · N1.
- **2026-10-23 · Residuales con el color de su serie**; `residuales_gris` es opción apagada — `0e16a0a94` · reemplaza
  `ppt.reglas.orden_escala` en lo del color · N2.
- **2026-10-24 · Una sola forma del pie**: «Base: N» si el preset no declara sufijo — `67822ba19` · B1.
- **2026-10-24 · Base de un cruce**: los válidos en la variable y en el cruce — `f26d10c0a` · B2.

### Word: documento y figuras

- **2026-10-26 · Los ejemplos de «Cómo leer» no se numeran**: van como «Ejemplo: …» sin campo SEQ; el primer gráfico
  del estudio es el 1 — `cee79a0d3` · `word.rotulo` · W1.
- **2026-10-23 · «Cómo leer» automático**: cada sección entra si su recurso aparece en ≥ 2 láminas — `51aafe5c8` ·
  reemplaza `word.documento` («siempre») · W2.
- **2026-10-23 · Grosor de barra común de 0,70 cm** — `51aafe5c8` · por crear `word.figura.grosor_barra_cm` · W3.
- **2026-10-26 · Filtro y subpregunta en dos figuras**, la subpregunta sólo con su enunciado y la base de quienes la
  habilitan — `3d7526549`, `e60cc25d1` · F1.

### Texto abierto

- **2026-10-24 · Nube** con no respuestas, flexiones, frases de ≥ 3 personas y conteo de personas, todo opcional —
  `3516aab43`, `5acb31d46` · X1.
- **2026-10-25 · Temas de un texto codificado**: % sobre comentarios con contenido, módulo con sus subtemas debajo y
  jerarquía visual — `d596bb4f1`, `37e9c6ed3`, `eaa599f57` · X2.
- **2026-10-24 · Citas** sin atribución, con aprobación del analista; sin aprobadas sale como borrador —
  `c782ba495`, `896cebfa2` · por crear `ppt.citas.*` · X3.

### Paleta

- **2026-10-27 · Manda el JSON**: el catálogo, las sugerencias de la app y todo respaldo sin paleta pintan con las
  paletas del estándar; el coral va sólo en los títulos — Gonzalo («el recetario es la fuente de verdad y la
  constitución»; ante la pregunta, «manda el JSON») · `ppt.paletas.*`, `ppt.reglas.coral` · P1, P3, P4.
- **2026-10-27 · Lista nominal sin paleta**: dos opciones, la dicotómica (Sí azul oscuro, No celeste, como el mazo
  entregado de ACRD Conta); más, la rampa de azules — token nuevo `ppt.paletas.categorica`, leído por
  `.std_paleta_nominal()` · P4.
- **2026-10-27 · Cada paleta declara su regla de uso** (`uso`) y los públicos y roles de una serie sus rótulos; la
  lámina «Reglas de la identidad» del catálogo los dibuja tal cual (`p_slide_estandar`) — `ppt.paletas.*.uso`,
  `ppt.paletas.actores.rotulos`, `ppt.paletas.categorias.rotulos` · P5.

- **2026-10-27 · Un solo semáforo**: el de Analítica › Dimensiones (rojo `#D84B55`, ámbar `#E0B44C`, verde `#3A9A5B`)
  para todo el motor: chips del boxplot y de media y rango, comparativo Top Two Box y su tendencia, que tenían dos
  semáforos propios — Gonzalo («usa el semáforo de Dimensiones como ppt.paletas.semaforo para todo») ·
  `ppt.paletas.semaforo`, leído por `.std_semaforo()`; paridad con la Analítica y el dashboard en
  `test-semaforo-estandar.R` y `semaforoEstandar.test.ts` · P10.
- **2026-10-27 · El perfil «Acreditación · informe institucional» pinta con el estándar**: rampa Likert, series del
  radar en `actores` y título en coral (antes la rampa, el ámbar y el rojo `#C00000` medidos sobre el mazo 2021) —
  Gonzalo («alinea el perfil de acreditación 2021 al JSON») · `ppt.paletas.likert`, `ppt.paletas.actores`,
  `ppt.colores.coral` · P9.
- **2026-10-27 · Trinquete de colores**: en el motor de entregables cada literal hex es un token o una excepción
  declarada con su motivo (`fixtures/hex_fuera_del_estandar.csv`, `test-hex-fuera-del-estandar.R`) · P8.

### Otros

- **2026-10-23 · Radar de 5 a 8 criterios**; con menos, líneas y puntos — `51aafe5c8`, `fb148d02b` · por crear
  `ppt.reglas.radar_criterios` · O1.
- **2026-12-22 · Tabla al costado del radar** con una franja del color de cada público sobre su columna, sin nombres en el
  encabezado, cifras de 12 a 15 pt según los públicos y la mayor de cada criterio en negrita. La leyenda va debajo,
  centrada en la tabla y sin salir de su ancho, en dos filas si hace falta (Gonzalo: "la leyenda se debe ajustar al
  gráfico y estar centrada y puede estar en dos filas"). Reemplaza en esa lámina a la leyenda en el antetítulo (G4) y a
  la tabla a 11 pt del 20-12; con seis públicos o más sigue la tabla aparte (G11) — `ppt.composicion.tabla_radar`.
- **2026-12-23 · La tabla sigue al costado hasta siete públicos** mientras quepa a 11 pt; la aparte queda para cuando no
  cabe. Enmienda G11 (ADR 0165) — `ppt.composicion.tabla_radar`.
- **2026-10-26 · Grilla de seis** con filete vertical en las dos filas — `b433855dc` · G1.

### Texto

- **2026-12-22 · Conclusiones y recomendaciones con el texto justificado**, y también la lámina que es solo una lista de
  viñetas — `reporte_ppt_texto_vinetas.R` · lo comprueba `verificar_mazo` (R12).

El resto de reglas del inventario (donas y guías T1–T4, grillas G2–G4, divergente, dumbbell y marco de respaldo
O2–O8) sigue en el checklist con su estado; se anotan aquí a medida que su valor pasa al JSON.
