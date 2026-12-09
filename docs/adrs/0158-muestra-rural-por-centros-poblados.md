# ADR 0158: Muestra rural por centros poblados en dos etapas

Estado: Aceptado en su núcleo (§1 a §4); los parámetros por defecto (§3, §5) y la integración con Material y
Monitoreo (§8, §9) quedan como propuesta del hilo, revisables.

Fecha: 2026-12-09

Autoridad: Gonzalo pidió el 2026-12-09 empezar la Fase 2 de los distritos rurales con este ADR y la población por
centro poblado del CPV 2017, y eligió la selección "Probabilística en dos etapas" (centro poblado con probabilidad
proporcional a su población y un número fijo de encuestas por centro) frente a "Cuotas repartidas por población" y
"Las dos, según el tipo de estudio".

Relación: extiende a los centros poblados el sistemático PPS del [ADR 0117](0117-hojas-de-ruta-sorteo-pps-sistematico-por-distrito.md),
con la misma cadena de pesos y el mismo tratamiento de reemplazos del
[ADR 0131](0131-muestra-probabilistica-urbana-multiciudad.md) §5 y §6. Usa la capa de centros poblados del CPV 2017
que abrió la Fase 1 (`docs/qa/checklist-distritos-rurales-fase1-2026-12-03.md`). No cambia el área de centros
poblados con tope de una sede por cuotas ([ADR 0147](0147-dimensiones-de-cuota-declaradas-por-estudio.md) §5), que sigue siendo
una lista cerrada elegida por el estudio.

## Contexto

Hojas de ruta sortea manzanas, y las manzanas solo existen en las ciudades del atlas. La Fase 1 dejó abrir cualquiera
de los 1,875 distritos del país y listar sus centros poblados (código IDCCPP de 10 dígitos, nombre, área urbana o
rural y coordenadas), pero sin muestra: fuera de las ciudades no hay marco con medida de tamaño. La capa empaquetada
(`api/inst/hojas_ruta/cartografia/centros_poblados_cpv2017/<ubigeo>.geojson.gz`) no trae población.

El INEI publica la población de cada centro poblado en el "Directorio Nacional de Centros Poblados" de los Censos
Nacionales 2017 (publicación 1541): por departamento, provincia y distrito, cada centro con su código, región natural,
altitud, población censada por sexo y viviendas particulares. Es información pública y la clave es el mismo código
del centro poblado.

## Decisión

### 1. Marco

- La unidad primaria de muestreo (UPM) es el centro poblado del CPV 2017. El marco son los centros de los distritos que
  declara el estudio que no están cubiertos por el marco de manzanas (ADR 0115): en un distrito sin ciudad, todos sus
  centros; en un distrito con ciudad, los centros de área rural.
- La población viene de la tabla del directorio del INEI empaquetada en
  `api/inst/hojas_ruta/fuentes/cpv2017_directorio_centros_poblados.csv.gz`, con su script de armado. El cruce con la
  capa es por código IDCCPP, nunca por nombre. Un centro de la capa sin fila en el directorio, o con población 0, queda
  fuera del marco con aviso y su conteo; no se le imputa medida.
- La medida de tamaño es la población censada 2017 del centro. Se declara el año. No se proyecta a 2025: el CPV 2025
  da población por distrito, no por centro poblado, y separar su parte rural exige supuestos que no se tienen.

### 2. Primera etapa: centros poblados con probabilidad proporcional a su población

- Un sistemático PPS por estrato sobre la lista ordenada distrito → código de centro poblado, con semilla guardada. El
  distrito queda como estrato implícito. El estrato explícito lo declara el estudio (por defecto, todo el ámbito es un
  estrato).
- Las encuestas se reparten entre estratos en proporción a su población, con mayor resto. En el estrato, la fracción
  es `f_h = n_h / Σ MOS_h` (encuestas por habitante). Un centro con `f_h × MOS_c ≥ k` entra con certeza; el resto se
  sortea con `m'_h = (n_h − tomas de los ciertos) / k` centros, redondeado.
- `π_c = m'_h × MOS_c / Σ MOS'_h` sobre los no ciertos, con las certezas que aún resulten resueltas por iteración,
  igual que en el ADR 0117.

### 3. Segunda etapa: un número fijo de encuestas por centro

- Cada centro sorteado lleva `k` encuestas (parámetro del estudio, 8 por defecto, una ficha de un encuestador). Así
  el diseño es autoponderado: la probabilidad de una vivienda es `π_c × k / V_c`, y como `π_c` es proporcional a la
  población, se compensa.
- Un centro que entra con certeza lleva `k_c = f_h × MOS_c` encuestas (redondeado), que por construcción no baja de
  `k`, para no romper la autoponderación. Las encuestas suman `n_h` salvo el redondeo de `m'_h`.
- Dentro del centro, la vivienda se elige con arranque aleatorio y salto sistemático sobre el conteo de viviendas que
  hace el encuestador al llegar (`V_c`), `salto = V_c / k`. Si falta el conteo, se usa el de viviendas particulares
  del directorio y se marca la fuente.
- La persona dentro de la vivienda se elige como en el urbano (ADR 0131, decisión del 4/11): por cuota de sexo × edad,
  que es meta. El margen se informa como nominal en esa etapa.

### 4. Centros chicos

- Un centro con menos viviendas particulares que `2 × k` no entra solo a la selección: se junta con el centro más cercano del
  mismo distrito (por coordenadas) hasta pasar el mínimo, y el grupo es una UPM con la suma de sus poblaciones. La
  ficha lista los centros del grupo. Se publica la regla y los grupos formados.
- Un centro sin coordenadas que no llega al mínimo se junta con el siguiente de la lista ordenada del mismo distrito,
  con aviso.

### 5. Reemplazos

- Centro inaccesible o que no permite la entrada: se usa su reemplazo pareado, el centro siguiente de la lista del
  mismo distrito que no salió titular, que hereda la π y el estrato de la titular, con el motivo registrado (ADR 0131
  §5). Se avisa si un estrato pasa del 10 % de reemplazos.
- Un centro deshabitado no se reemplaza: es no elegible y se descuenta del marco.
- Vivienda que rechaza o no está: se sigue con la siguiente del salto, con su disposición registrada (ADR 0116).

### 6. Peso

- Peso de diseño: `d = (Σ MOS_h / (m_h × MOS_c)) × (V_c / c_c)`, con `c_c` las completas del centro. Con `V_c`
  proporcional a la población, `d` es casi constante dentro del estrato.
- Ajuste por no respuesta de UPM dentro del estrato y calibración como en el ADR 0131 §6, cuando existan los márgenes.

### 7. Margen

- Antes del campo, margen con efecto de diseño desde el ICC de la biblioteca (ADR 0116 §2) para conglomerados de `k`
  encuestas. El margen bajo muestreo simple solo sale rotulado así.
- Después del campo, la varianza usa el centro poblado (o el grupo del §4) como UPM y el estrato explícito.

### 8. Envío, Material y Monitoreo

- El envío publica cada centro sorteado con su código, nombre, distrito, coordenadas, población, π, encuestas,
  semilla y reemplazo. Material de campo reusa la lista de centros poblados de la Fase 1 para la ficha de cada centro.
  Monitoreo lleva el avance por centro poblado.
- Cuando una corrida usa este modo, el proyecto pide la capacidad `hojas_ruta_muestra_rural/v1`.

### 9. Avance en Monitoreo

- Monitoreo lee la muestra rural guardada en el proyecto (`hojas_ruta_muestra_rural`), igual que Material de campo.
  No hay un envío aparte: la muestra ya es una foto fija que solo cambia cuando se vuelve a calcular en Hojas de ruta
  con su semilla, y un tercer tipo de envío dejaría dos copias que pueden separarse sin aviso.
- Cada encuesta dice su centro en la columna `_centro_poblado` del mapeo de dimensiones de Monitoreo (ADR 0147 §8),
  con el código del Censo 2017. Se cruza por código, nunca por nombre.
- La base es la del avance territorial: encuesta efectiva, sin anuladas y dentro del filtro de edad del estudio.
- Por centro elegido: meta = sus encuestas; efectivas = las del centro (o de los centros agrupados con él) más las de
  su reemplazo, que lleva las mismas encuestas; falta = meta menos efectivas, sin compensar entre centros. Se avisa
  cuando un centro tiene encuestas en el elegido y en su reemplazo, y cuando hay encuestas en centros del distrito
  que no son elegidos ni reemplazos.
- Sin la columna atada no hay cifras (no se cuentan como 0).

## Consecuencias

- El motor de selección es un archivo nuevo, `api/R/hojas_ruta_muestra_rural.R`, con su test; no crece ningún archivo
  congelado.
- La tabla del directorio entra al repo con su script y su fuente. Su cobertura frente a la capa se publica en el
  manifiesto de la tabla (centros cruzados, sin fila, con población 0).
- La pantalla del modo rural en Hojas de ruta, la lectura en Material (Fase 2) y el avance en Monitoreo (§9) viven en
  archivos propios; los archivos congelados de Monitoreo solo cambian una línea cada uno.

## Cumplimiento

- Tests con el caso que los pone rojo: Σπ = m en cada estrato, certezas con π = 1 y su toma proporcional, diseño
  autoponderado (la probabilidad final por persona es la misma en ciertos y no ciertos), centros chicos agrupados con
  el más cercano, centro sin fila del directorio fuera del marco con aviso, misma semilla da la misma muestra y el
  reemplazo nunca es una titular.
