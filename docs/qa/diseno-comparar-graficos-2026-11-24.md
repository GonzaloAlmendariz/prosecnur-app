# En qué se convierte cada gráfico al comparar: especificación del prototipo

Tipo: Diseño de funcionalidad
Estado: Vigente
Fecha: 2026-11-24
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Propuesta del 2026-11-24, por lectura de código, sin probar. Pedido textual en `docs/qa/checklist-dashboard-reforma-2026-11-20.md`.

**Resumen**
1. Regla central: al comparar, cada gráfico conserva lo que lo hace legible. Parte del todo: donas o barras apiladas. Opción por opción: barras pegadas o puntos. Muchas celdas: mapa de calor. Lugar o forma: paneles iguales.
2. Dona: 2 o 3 grupos dan 2 o 3 donas; 4 a 12, barras apiladas al 100 %. Barras: 2 o 3 grupos, barras pegadas; 4 o 5, puntos en una misma línea con sus cifras; 6 a 12, mapa de calor.
3. Un solo protagonista por gráfico: o el color es del grupo o es de la opción. El total va en gris y siempre a la vista.
4. Casi todo lo da el motor hoy. Lo que frena es `motivoSinComparar` y su gemela en R, no el cálculo. La batería por grupo ya se calcula.
5. Líneas, dispersión, cruce y mapa de calor se comparan con una consulta por grupo, dentro del tope de dos preguntas. Antes hay que probar que esa vía da la misma cifra que el cruce.
6. Faltan en el motor: total dentro del cruce (se sustituye pidiendo el gráfico sin comparar), marcas de varias opciones a la vez y mapa por un grupo no declarado como filtro.
7. Transición: "se parte en su sitio". La barra original se divide, su final queda como raya del total y las cifras entran ya finales, sin contar.
8. Más de 12 grupos: se eligen hasta 12 y se dice cuántos quedan fuera.
9. Prototipo en `<prototipos locales>/revamp-comparar/` (copia de `<prototipos locales>/revamp-foco/`), con un navegador de 17 gráficos por 6 tamaños de comparación.
10. Siete decisiones del dueño y doce revisiones metodológicas. Todo es lectura de código: no se corrió nada.

Rutas: `T/` = `frontend/src/features/dashboard/tablero/`, `R/` = `api/R/`. "u" es unidad de lámina (1280 x 720).

## 0. Hechos del lead: comprobados y afinados

| Hecho | Resultado |
|---|---|
| 22 tipos, 17 con datos | Cierto (`T/modelo/tipos.ts:35`) |
| Solo compara una pregunta de frecuencia, múltiple o promedio | Cierto (`T/modelo/consultaComparada.ts`; `.tablero_bloque_comparable`, `R/dashboard_tablero_escenas.R:520`) |
| Todo pasa a agrupadas o calor | Cierto (`bloqueComparado`, `T/escenas/formaComparada.ts`) |
| Batería no se compara | Cierto por regla. El motor sí la calcula: `.tablero_partes_de_variables` pasa `cruce` a cada parte (`R/dashboard_tablero_resolver_partes.R:139`); el mapa de calor ya usa esa consulta |

Además:
- **Se pierde más que la forma.** Cifra y hallazgo (con `aspecto.codigo`) pasan a todas las opciones. Ranking pierde `primeras`. Una pregunta con "Otros" vuelve a sus opciones sueltas, porque `opcionesDe` lee `celdas` y no `grupos` (`T/bloques/indicador.ts`).
- **El cruce no trae total** (`R/dashboard_tablero_resolver.R:881`, usa `tb$total` solo para la base).
- **Promedio comparado**: `Barras.tsx` dibuja las medidas que no son proporción desde cero contra la mayor. En una escala de 1 a 5 ese cero no existe.
- **Media numérica y conteo** no admiten segmento: solo `cruce` y `promedio` lo usan (`.tablero_resolver_consulta`).
- **Ya se suma en el navegador** en un caso: `T/bloques/donaConOtras.ts` suma "Otras opciones" con más de 8. Choca con la regla; la dona comparada (hasta 6) no llega a usarlo.
- **Marcas**: el motor las da para una opción por consulta (`POST /diferencias`). No hay marcas en un cruce.
- **Mapa con un filtro no declarado en vivo**: `useCargasEnVivo` lo manda como consulta suelta, que no devuelve `territorio`. Leído, no probado.
- **Exclusiones de Cruces**: un cruce con filtro se rechaza si Cruces quita filas (`.tablero_exigir_cruces_mismas_filas`); una frecuencia con filtro no.
- **Zona en foco**: la app mide 504 u de alto sin fila de fichas (`T/escenas/disposicion.ts`); el prototipo, 464. Uso 464.
- **Precedente de la casa**: la brecha de Gráficos (`R/graficador_dumbbell.R`, ADR 0134) usa 2 grupos como segmento, 3 o 4 como contraste y 5 o más no los dibuja; formas círculo, cuadrado, triángulo y rombo.

Sobre lectura: la posición en una escala común se lee mejor que el largo, y este mejor que ángulo, área y color ([Heer y Bostock](https://idl.uw.edu/papers/crowdsourcing-graphical-perception), sobre Cleveland y McGill). [Wilke, capítulo 10](https://clauswilke.com/dataviz/visualizing-proportions.html): las donas sirven para fracciones simples y pierden con varias distribuciones; las apiladas aguantan muchos grupos, pero sus tramos internos se comparan mal. [Pew](https://legacy.pewresearch.org/religion/religious-landscape-study/religious-tradition/catholic/gender-composition) recuerda el margen de cada subgrupo. Los umbrales en u y en número de grupos son míos y se prueban en el prototipo.

## 1. Inventario

| Tipo | Pregunta y contexto | Muestra bien | Opciones | Hoy al comparar |
|---|---|---|---|---|
| cifra | Una opción, escala o numérica; portada, dato clave | Un número | 1 | Frecuencia: agrupadas con todas las opciones. Promedio: barras por grupo. Media y conteo: no ("medida") |
| fila_cifras | De 2 a 6 cifras; resumen | Varios números | 6 | No ("con_items") |
| barras | Una opción o escala; perfil, opinión | Magnitud por opción | Hasta 12 | Agrupadas o calor; pierde "Otros", orden y primeras |
| multiple | Varias opciones; medios, problemas | Menciones | Hasta 15 | Agrupadas o calor (no suman 100 %) |
| escala, una | Acuerdo, satisfacción | Reparto ordenado | 3 a 7 | Agrupadas o calor; pierde la barra apilada |
| escala, batería | Hasta 12 preguntas de una lista | Reparto por ítem | 12 x 7 | No ("varias_preguntas") |
| ranking | Una opción o varias | Orden | 5 de partida | Agrupadas o calor, sin orden ni tope |
| cruce | Una pregunta por segmento | Reparto por grupo | 7 x 12 | No ("con_segmento") |
| mapa_calor | Batería por segmento | Patrón y cifra | 12 x 12 | No ("con_segmento") |
| radar | 3 o más preguntas de escala | Perfil | 3 a 8 ejes | No ("varias_preguntas") |
| hallazgo | Frase con cifra | Mensaje | 1 | Agrupadas con todas las opciones; pierde la frase |
| tabla | Una o varias preguntas | Cifra exacta | 12 x 7 | Una: agrupadas o calor. Varias: no |
| dona | Una opción | Parte del todo | Hasta 6 | Agrupadas o calor; pierde la dona |
| lineas | Escala por categorías ordenadas | Tendencia | 1 a 5 series | No ("con_segmento"; sin segmento aún, "medida") |
| dispersion | Dos preguntas por categoría | Relación | 12 puntos con nombre | No ("con_segmento") |
| mapa_cobertura | Territorio | Reparto de la muestra | Áreas | No ("tipo") |
| mapa_resultado | Pregunta por área | Patrón territorial | Áreas | No ("tipo") |
| areas | Áreas en lista | Orden | Áreas | No ("tipo") |

Sin datos (texto, imagen, ficha_tecnica, corte, comparar): no se comparan; con "Comparar por" quedan como están, sin nota.
Cualquiera con `comparar_bases`: no se compara ("compara_bases").

## 2. Matriz

### 2.1 Las formas

| Forma | Qué es | Por qué | Límite (g grupos, k opciones) | Protagonista |
|---|---|---|---|---|
| **Pegadas** | Bajo cada opción, una barra por grupo, sin aire entre ellas (1 u) y 14 u entre opciones; raya del total | El largo se compara dentro de la opción | g 2 o 3 (4 si cabe); `k x (20 g + 8) + 72 <= alto` | Grupo |
| **Puntos** | Una fila por opción, eje de 0 a 100, un punto por grupo unido por un hilo, raya del total y una columna de cifras por grupo a la derecha | Posición común; la distancia es el hilo; ninguna cifra se pisa | g 2 a 5; ancho >= 436 + 56 g; `34 k + 72 <= alto` | Grupo, con color y forma |
| **Apiladas** | Una fila al 100 % por grupo, Total arriba | Conserva parte del todo y orden | g 2 a 12 (fila de 28 u o más); k <= 7; no en múltiple | Opción |
| **Donas** | Un anillo por grupo, mismo diámetro, leyenda única al centro o debajo, grupo y base bajo cada una | Lo que el dueño pidió; conserva su forma | g 2 o 3; k <= 6; diámetro >= 150 u | Opción |
| **Calor** | Opciones en filas, grupos en columnas, cifra escrita, Total primera y separada | Todo cabe y se lee la cifra | g <= 12, k <= 10 a 464 u; columna >= 56 u | Intensidad de un tono |
| **Calor girado** | Grupos en filas | Rótulos de grupo largos | Rótulo mediano > 14 letras y k <= 8 | Intensidad |
| **Cifras** | Una cifra grande por grupo, del mismo cuerpo; Total encima | Conserva el número | g 2 a 4 | Grupo (solo su filete) |
| **Lista** | Una barra o punto por grupo, de una sola cifra, con línea del total | Orden y distancia al total | g 5 a 12 | Grupo en un solo tono |
| **Superpuestas** | Polígonos o líneas en un mismo plano | El perfil se compara en su eje | Radar g 2 o 3; líneas g 2 a 5 | Grupo |
| **Paneles** | El mismo gráfico repetido, misma escala, mismo orden, rótulos solo en el primero y Total en tenue en cada uno | Cuando el color ya está ocupado | g 2 a 4 (6 en 3 x 2 si cada panel >= 340 x 220 u) | El del original |
| **Tabla** | Total y una columna por grupo | Cifra exacta | g <= 8 (12 a letra 14) | Ninguno |

Colores: los del grupo salen de su lista (`tonoSegmento`), hoy ya es así. En Donas, Apiladas y Paneles el grupo no lleva color, solo nombre y base en tinta; los colores son los de la lista de la pregunta. Dos paletas nunca conviven en un gráfico. Con 4 o 5 grupos se suma la forma (círculo, cuadrado, triángulo, rombo, anillo), porque la rampa de azules no los separa. "No sabe" y afines, en gris y al final, sea opción o grupo. El color por valor (`condicional`) se apaga comparado.

### 2.2 Consultas

| Código | Consulta | Hoy |
|---|---|---|
| **C** | `{medida:"cruce", variables:[q], cruce:g}`, una | Existe y se publica (`escena~<id>.json`) |
| **CB** | Igual, con varias variables: una parte por pregunta con todos sus grupos y agrupaciones | Existe; frenada por la regla |
| **P** | `{medida:"promedio", cruce:g}`, una o varias preguntas | Existe (varias, frenada) |
| **F** | Una por grupo en un solo `POST /resolver`: `consultas:{"b@1":{...,filtro:{variable:g,codigo:"1"}},...}` | Existe. `corte` es común al pedido y `consulta.filtro` es propio de cada una. Si el gráfico ya tiene filtro fijo, ese pasa a `corte` |
| **M** | `{bloques:[id], corte:[{g,código}]}`, un pedido por grupo (mapas) | Existe si g es filtro declarado |
| **T** | El mismo gráfico sin comparar | Existe; en vivo suele estar en caché, guardado suma un grupo de carga (tope 4) |
| **D** | `POST /diferencias`, una opción | Existe |

### 2.3 Filas

"alt." = alternativa en "Ver como". Alto de referencia 464 u, ancho 1136. Más de 12 grupos: ver 3.4.

| Tipo | 2 | 3 | 4 | 5 | 6 a 8 | 9 a 12 |
|---|---|---|---|---|---|---|
| **dona** | Donas (k<=6); alt. Pegadas, Apiladas. C+T | Donas, anillo menor; alt. Apiladas. C+T | Apiladas: cuatro anillos ya no se comparan; alt. Calor. C+T | Apiladas; alt. Puntos. C+T | Apiladas; alt. Calor. C+T | Apiladas, filas de 28 u; alt. Calor. C+T |
| **barras** | Pegadas, k<=8; alt. Puntos, Apiladas. C+T | Pegadas, k<=5; más: Puntos. C+T | Puntos, k<=11; alt. Pegadas si k<=4, Calor. C+T | Puntos; alt. Calor. C+T | Calor; alt. Apiladas (k<=7). C+T | Calor, girado si rótulos largos. C+T |
| **multiple** | Pegadas, k<=8; alt. Puntos. C+T | Pegadas k<=5 o Puntos. C+T | Puntos. C+T | Puntos. C+T | Calor. C+T | Calor. C+T. Nunca Apiladas ni Donas |
| **ranking** | Puntos en el orden del total; alt. Pegadas, dos listas con hilo entre puestos. C+T | Puntos; alt. tres listas. C+T | Puntos. C+T | Puntos. C+T | Calor en el orden del total. C+T | Calor. C+T |
| **escala, una** | Apiladas emparejadas (Total, g1, g2) y columna del extremo; alt. Pegadas. C+T | Apiladas. C+T | Apiladas. C+T | Apiladas; alt. Lista del extremo. C+T | Apiladas; alt. Calor. C+T | Apiladas (28 u); alt. Lista del extremo. C+T |
| **escala, batería** | Apiladas por ítem si ítems x g <= 12; si no, Puntos de un indicador, una fila por ítem. CB+T | Igual (hasta 4 ítems apilados). CB+T | Puntos del indicador. CB+T | Puntos. CB+T | Calor ítem por grupo. CB+T | Calor. CB+T |
| **cifra** (opción) | Cifras, Total arriba; la diferencia del motor. C+T+D | Cifras. C+T+D | Cifras. C+T+D | Lista. C+T | Lista. C+T | Lista. C+T |
| **cifra** (promedio) | Cifras; alt. Lista de puntos en la escala. P+T | Cifras. P+T | Lista de puntos, eje de la escala entera. P+T | Lista. P+T | Lista. P+T | Lista. P+T |
| **cifra** (media, conteo) | Cifras. F+T | Cifras. F+T | Cifras. F+T | Lista. F+T | Lista. F+T | Lista. F+T (12 consultas, sin medir) |
| **fila_cifras** | Tabla de cifras: ítems en filas, grupos en columnas, cuerpo 28. C o P por ítem; F en media y conteo | Igual | Igual | Igual, cuerpo 20 | Tabla | Tabla (12 a letra 14) |
| **hallazgo** | La frase con su cifra del total queda arriba; debajo, Cifras. C+T+D | Igual | Igual | Frase y Lista. C+T | Frase y Lista | Frase y Lista |
| **tabla, una** | Columnas Total y grupos; alt. cualquiera de barras. C+T | Igual | Igual | Igual | Tabla | Calor; alt. Tabla |
| **tabla, batería** | Ítems en filas, un indicador, columnas por grupo. CB+T | Igual | Igual | Igual | Calor | Calor |
| **radar** | Superpuestas, Total punteado, ejes <=8; alt. Puntos. CB o P+T | Superpuestas; alt. Puntos. CB o P+T | Paneles 4 x 1 con Total tenue; alt. Puntos. CB o P+T | Puntos, una fila por eje. CB o P+T | Calor. CB o P+T | Calor |
| **lineas, una serie** | Superpuestas, nombre al final. F+T | Superpuestas | Superpuestas | Superpuestas; alt. Paneles | Calor (eje por grupo). F+T | Calor |
| **lineas, varias** | Paneles. F+T | Paneles | Paneles 2 x 2 | Paneles 3 x 2, <=3 series | Paneles hasta 6, <=3 series; 7 u 8, no: "Hasta 6 grupos." | No |
| **dispersion** | Dos puntos por categoría unidos, <=12 categorías; si no, Paneles. F+T | Paneles, mismos ejes. F+T | Paneles 2 x 2. F+T | Paneles 3 x 2 | Hasta 6; 7 u 8, no | No |
| **mapa_resultado** | Dos mapas, una leyenda y un rango. M | Tres mapas (352 u cada uno). M | Cuatro en 2 x 2 solo en foco; alt. Calor área por grupo. M | Calor área por grupo (<=10 áreas); más: las áreas que elija. M | Igual | Igual |
| **mapa_cobertura** | Dos mapas de la muestra de cada grupo; alt. Pegadas por área. M | Tres mapas. M | Calor área por grupo, reparto de cada grupo. `cruce` de la territorial por g (C) | Calor. C | Calor. C | Calor. C |
| **areas** (resultado) | Puntos, una fila por área, orden del total, <=11. M | Puntos | Puntos | Puntos | Calor | Calor |
| **areas** (cobertura) | Pegadas por área, <=8; alt. Calor. C | Puntos | Puntos | Puntos | Calor | Calor. C |
| **cruce** (s segmentos) | Paneles, s<=6. F+T | Paneles, s<=4; si no, se ofrece "Partir por Edad en lugar de Nivel educativo". F | Sustitución ofrecida, nunca silenciosa. C | Igual | Igual | Igual |
| **mapa_calor** | Paneles, columnas por panel <=4; si no, sustitución. F+T | Paneles, <=3 columnas; si no, sustitución | Sustitución. CB o P | Igual | Igual | Igual |

Por qué los quiebres: 3 a 4, porque el color de grupo deja de bastar y los anillos dejan de compararse; 5 a 6, porque los puntos se amontonan; 12, porque es el tope de columnas legibles a 1136 u y el tope de partes del motor (`TABLERO_MAX_PARTES`).

**Batería sin cientos.** 11 ítems por 8 grupos por 5 opciones son 440 tramos; con un indicador, 88 celdas. Indicador, en orden: `aspecto.codigo`, el primer extremo que calculó el motor (como ya hace `CuerpoDeEscala`), o el promedio si la lista es escala confirmada. Sin ninguno, la ficha "Respuesta" pide elegir: no se adivina.

## 3. Reglas

### 3.1 Árbol de decisión

1. **¿Se puede?** Tope de dos preguntas, base activa, no es su propia pregunta, 2 o más grupos con casos. Si no, apagado con causa.
2. **g** = grupos con casos (`gruposConCasos`). Si g > 12, elegir hasta 12.
3. **Familia**: una cifra (cifra, hallazgo, promedio); parte del todo (dona, escala); opciones (barras, múltiple, ranking, tabla); batería (escala varias, radar, tabla varias, mapa de calor); plano (líneas, dispersión, mapas).
4. **Familia una cifra**: g <= 4 Cifras; si no, Lista. Promedio con 4 o más: Lista.
5. **Parte del todo**: dona con g <= 3, k <= 6 y diámetro >= 150 u: Donas. Todo lo demás, Apiladas si k <= 7; si k > 7, regla de opciones.
6. **Opciones**: g <= 3 y Pegadas caben: Pegadas. g <= 5 y Puntos caben (ancho y alto): Puntos. Si no, Calor. Ranking salta Pegadas.
7. **Batería**: ítems x g <= 12 filas y una lista común: Apiladas. g <= 5 y caben: Puntos del indicador. Si no, Calor. Radar: g <= 3 y ejes <= 8, Superpuestas; g = 4, Paneles.
8. **Plano**: cada panel >= 340 x 220 u y g <= 4 (6 si caben 3 x 2): Paneles. Una serie y g <= 5: Superpuestas. Si no, lo de la matriz.
9. **Rótulos**: grupos con mediana > 14 letras en Calor y k <= 8, girado. Opción, dos líneas como mucho en su columna (40 % del ancho) y entera en `title`. Nada se escribe en diagonal.
10. **No cabe ni así**: se quitan filas enteras con la regla vigente de `T/escenas/ajuste.ts` y se dice cuántas y cuáles. Los grupos nunca se quitan así: se eligen.

| Lugar | Ancho x alto (u) | Qué cabe |
|---|---|---|
| Foco | 1136 x 464 | Todo lo de la matriz |
| Guion, un gráfico ancho | 909 x 436 | Puntos hasta 5, Calor hasta 9, 3 donas |
| Dos gráficos | 548 x 464 | Pegadas g<=3, 2 donas, Apiladas, Calor hasta 6 (a 1024 x 600 en letra mínima, ya visto por el equipo), Puntos solo con 2 |
| Relación | 484 y 564 | Pegadas g<=2, Apiladas, Calor hasta 5 |
| Con tarjeta | 664 | No convive: abrir la tarjeta quita la comparación, como hoy |

**Dos gráficos en la lámina**: mismo orden de grupos y mismos colores de grupo. De la misma familia, toman la misma forma (generaliza `formaDeLaEscena`). De familias distintas, cada uno la suya, con los rótulos y el inicio del dibujo en la misma línea. Uno que no se compara queda como está y lo dice.

### 3.2 "Ver como"
Ficha junto a "Comparar por", solo comparando y con 2 o más formas admisibles. Lista con miniatura y nombre: "Donas", "Barras pegadas", "Puntos", "Barras apiladas", "Mapa de calor", "Paneles", "Tabla". La automática va marcada. Las inadmisibles se ven apagadas con su causa.

| Forma inadmisible | Texto |
|---|---|
| Apiladas o donas en múltiple | "Cada persona pudo marcar varias respuestas: no suman 100 %." |
| Donas con más de 3 grupos | "Hasta 3 grupos." |
| Donas con más de 6 respuestas | "Hasta 6 respuestas." |
| Pegadas que no caben | "No caben las 9 respuestas con 4 grupos." |
| Radar superpuesto con más de 3 | "Hasta 3 grupos." |
| Paneles | "Hasta 4 grupos." o "Hasta 6 grupos.", según el tope |
| Batería apilada | "Son 24 filas: hasta 12." |
| Mapa, grupo no declarado | "Declara Sexo como filtro en Datos para comparar el mapa." |
| Cruce con un filtro puesto | "Con el filtro puesto no cabe otra pregunta." |
| Un solo grupo con casos | "Solo hay casos en Sí." |

### 3.3 Siempre a la vista
- **Base de cada grupo**, "Mujer, 655 casos", junto a su nombre, columna o fila; un rango si los ítems difieren (`baseDeGrupo.ts`).
- **Total**: raya en Pegadas, Puntos y Lista; fila en Apiladas; columna en Calor y Tabla; anillo fino o cifra en Donas; tenue en Paneles. Es el gráfico sin comparar, con el filtro vigente. Se llama "Total del estudio" sin filtro y "Total con el filtro" con él. Si el cruce avisa `columnas_excluidas`, se dice la base de cada uno.
- **Diferencias**: solo las de `/diferencias`. El gráfico no lleva marcas ni restas. Al abrir la tarjeta de una opción se ven sus marcas.
- **Grupo con base pequeña** (base < `minimo_casos.insuficiente`): se dibuja con trama y sus casos en aviso. En Calor, celda con trama y cifra en peso normal. Nunca lleva el énfasis de "el mayor".
- **Grupo sin casos**: se nombra una vez ("Cedros: sin casos."), no ocupa lugar.
- **Códigos especiales**: opción y grupo al final y en gris; cuentan en el porcentaje como hoy, no en el promedio.

### 3.4 Más de 12 grupos
La ficha abre su lista con casillas, en el orden del cuestionario; marca de partida los 12 de mayor base publicada. Se ve "12 de 16 grupos" junto a la ficha. Nunca se suman los demás en "Otros". El Total sigue siendo de todos.

## 4. Transición: se parte en su sitio

Curva `cubic-bezier(0.2, 0, 0, 1)`, 520 ms por layout, nada se escala como imagen. Tres principios: lo que es de la pregunta (rótulos, orden, enunciado, leyenda de opciones) no se funde; lo que se parte nace con la forma y el valor del total; el total queda donde estaba. Las cifras de grupo entran finales entre 300 y 460, sin contar: un número intermedio parecería cifra.

| De | A | Cómo |
|---|---|---|
| Barras | Pegadas | 0 a 140: la barra se corta en g franjas, todas con su largo. 140 a 520: las franjas toman su color y van del largo total al suyo; el grueso se reparte; el final original queda como raya. La cifra del total baja a la raya. Leyenda, desde 200 |
| Barras | Puntos | El extremo de la barra se vuelve punto (0 a 140), la barra se afina hasta ser hilo, el punto se separa en g desde la raya (140 a 520); columnas de cifras desde 260, 60 entre grupos |
| Barras | Calor | La barra se recoge hasta la celda Total de su fila; las columnas se abren a la derecha, 60 entre ellas (tope 300) |
| Dona | Donas | g anillos coinciden con el original y vuelan a su lugar; los arcos van del total al grupo; la leyenda queda y se centra; nombre y base bajo cada anillo desde 300 |
| Dona | Apiladas | Dos tiempos: el anillo se funde en 90 y entra su barra al 100 % a la altura del centro (102 a 240); esa barra es la fila Total, sube y las demás se desprenden de ella (200 a 520) |
| Escala | Apiladas | La barra es la fila Total; sube, y cada grupo sale de ella con sus tramos del total, 60 entre filas |
| Batería | Puntos o Calor | Las opciones que no son el indicador se retiran (0 a 140), el tramo del indicador se vuelve punto o celda, y se separa |
| Cifra | Cifras | El número sube a la línea del total, con su letra; g números salen de él hacia abajo |
| Radar | Superpuestas | El polígono del total queda punteado; g copias van de sus vértices a los suyos |
| Líneas | Superpuestas | La línea del total queda tenue; las copias se separan de ella |
| Dispersión | Puntos unidos | Cada punto se separa en dos y deja su hilo |
| Cualquiera | Paneles | El gráfico se reduce al primer lugar y g copias, montadas sobre él, vuelan a los suyos; los valores cambian durante el vuelo |
| Tabla | Tabla | "Porcentaje" pasa a "Total" en su sitio y las columnas se abren desde ella |
| Mapa | Mapas | Las copias salen del mapa original; los rellenos cambian en el vuelo; la leyenda no se mueve |

- **Vuelta**: lo inverso; los grupos regresan a la raya y la barra recupera color y cifra.
- **Otra variable** (Sexo por Nivel): vuelven al total (0 a 200) y se abren de nuevo (200 a 520). Nunca se transforma "Mujer" en "Primaria".
- **Otra forma**: los rótulos que conservan su sitio no se mueven; el dibujo anterior sale en 90 y el nuevo entra de 102 a 340 (regla de la GUIA).
- **Filtro estando comparado**: del valor anterior al nuevo, 520, sin vuelo.
- **Muchas marcas** (más de 60): se funde en vez de animar cada una.
- **Espera del motor**: nada se parte hasta tener todas las cifras.
- **Movimiento reducido**: todo en su sitio de inmediato.

## 5. Motor

| Forma | Consulta | Preguntas por cifra | Falta |
|---|---|---|---|
| Pegadas, Puntos, Apiladas, Donas, Calor, Tabla (una pregunta) | C + T | 1 de grupo, cabe un filtro | Nada |
| Batería, radar, tabla varias | CB o P + T | Igual | Abrir la regla en `consultaComparada.ts` y, para guardar y publicar, sus gemelas en R (sin cálculo nuevo) |
| Cifras de opción | C + T; diferencia con D | Igual | Nada |
| Media, conteo | F + T | Filtro de grupo | Armar el pedido en la app |
| Fila de cifras | C o P por ítem, en un pedido; F en media y conteo | Igual | Armar el pedido y juntar por ítem |
| Líneas, dispersión, cruce, mapa de calor en paneles | F + T | Segmento más grupo: 2. Sin sitio para filtro | Armar; en el publicado, leer los estados declarados que ya viajan |
| Líneas, una serie | F + T | 2 | Igual |
| Mapas y áreas de resultado | M | Territorio más grupo: 2 | Grupo declarado. Para no declarados, que la consulta suelta devuelva `territorio` |
| Cobertura por grupo en lista o calor | C con la territorial | 1 | Nada |

Reglas para quien construya:
- **F en una sola carga**: un grupo de carga con varias consultas (`b@codigo`), para no gastar `MAX_GRUPOS_DE_CARGA` (4).
- **Una vía por gráfico**: si una forma usa F, todas sus cifras usan F. No se mezclan C y F.
- **En otra base que la activa** C se rechaza; la frecuencia por F sí se calcula. No se ofrece hasta la revisión.
- **Tiempo**: las consultas sueltas no tienen caché en el motor; doce F no están medidas.

**Cálculo en el navegador, prohibido**: restar dos grupos, mapa de diferencias, suma de opciones, promedio entre grupos, "Otros" de grupos, grupo contra resto. Todo eso se pide. Sí es geometría: largo, posición, intensidad, orden y elegir celdas.

**Pedidos posibles al motor, ninguno necesario para empezar**: (1) `total` en el cruce; (2) `/diferencias` con todas las opciones; (3) `territorio` en consulta suelta; (4) aviso de base pequeña por grupo; (5) diferencia entre dos grupos por celda.

## 6. Método

| Forma | No se puede afirmar |
|---|---|
| Todas | "Es mayor" como hecho: se ve una distancia en puntos, no una prueba. "Significativa" solo en la tarjeta. Nada causal |
| Donas | Diferencias chicas: el ángulo no las muestra; la cifra manda |
| Apiladas | Comparar tramos internos a ojo: solo el primero y el último comparten línea |
| Puntos | Que un hilo largo sea diferencia probada |
| Calor | Ordenar por color; el color es contra la mayor del bloque y no se compara entre bloques |
| Radar | El área; depende del orden de los ejes |
| Líneas | Tendencia en el tiempo: el eje son categorías |
| Lista de promedios | Distancias sin la escala entera a la vista |
| Mapas | Áreas con base chica; el tamaño del área engaña |
| Ranking | Puestos con cifras cercanas como distintos |
| Cobertura | Resultado: es composición de la muestra |
| Paneles de cruce | Interacción entre las dos preguntas |

**Revisión metodológica antes de construir**
1. Que C y F den la misma cifra y base (con peso, sin peso, con códigos especiales, múltiple, con exclusiones de Cruces). Sin esa prueba no se construyen las formas con F.
2. Total de Frecuencias junto a grupos de Cruces cuando hay exclusiones.
3. Umbral de base pequeña del tablero (`minimo_casos`) frente a `base_minima` del ADR 0128: pueden diferir y verse a la vez.
4. Marcas en todas las opciones: cada p se ajusta por interpolación, así que pedirlas de a una da lo mismo, pero el público mira todas.
5. Base de cada grupo en múltiple (quienes marcaron algo).
6. Eje de la escala entera en promedios, y cero en medias numéricas.
7. Dos grupos: el resto es el otro solo si ninguna categoría queda sin columna.
8. Tautologías: comparar una pregunta por otra derivada de ella.
9. Base por área y grupo: con muchas áreas, la mayoría queda bajo 30.
10. Elegir 12 de muchos grupos sesga la lectura: cómo se rotula.
11. Ponderación: porcentaje ponderado, base sin ponderar; la nota sigue pendiente.
12. Modo estricto: F solo con filtros declarados y tras probar la protección entre estados de una consulta suelta (pendiente del ADR 0151).

## 7. Encargo del prototipo

**Carpeta** `<prototipos locales>/revamp-comparar/`, copia de `<prototipos locales>/revamp-foco/`, sin tocar el original. `<prototipos locales>/` está ignorado por git: al cerrar, copiar a la carpeta de continuidad.

| Archivo | Qué hace |
|---|---|
| `js/datos-comparar.js` (nuevo) | Preguntas y variables nuevas, con semilla propia; las cifras de hoy no cambian |
| `js/formas.js` (nuevo, puro) | Árbol de 3.1, admisibles, causas, umbrales. Sin nodos: se copia casi tal cual |
| `js/catalogo-comparar.js` (nuevo) | Los 17 tipos, su familia y sus consultas simuladas (C, CB, P, F, M, T, D) con su código a la vista en modo revisión |
| `js/dibujo-barras.js`, `js/dibujo-partes.js`, `js/dibujo-plano.js`, `js/dibujo-cifras.js` (nuevos) | Pegadas, Puntos, Lista; Donas, Apiladas; Radar, Líneas, Dispersión, Mapas, Paneles; Cifras, Tabla, Calor |
| `js/partir.js` (nuevo) | Sección 4, con ida, vuelta y ritmo |
| `js/ver-como.js` (nuevo) | Ficha y lista |
| `js/navegador.js` (nuevo) | Vista "Comparar" |
| `css/7-comparar.css` (nuevo) | Solo los tokens de `1-base.css` |
| `capturar-comparar.mjs` (nuevo) | Capturas y comprobaciones |
| `js/bloques.js`, `fichas.js`, `foco.js`, `app.js`, `index.html`, `armar-artefacto.py` | Enganchar formas, ficha, tercera pestaña y título |

**Datos** (1,283 casos)

| Variable de comparación | Grupos | Caso que cubre |
|---|---|---|
| Sexo | 2 | Base |
| Vive con discapacidad | 2 (24 y 1,259) | Base pequeña |
| Internet en casa | 2 (0 y 1,283) | Grupo sin casos, uno solo |
| Nivel educativo | 3 | Base |
| Zona | 4 | Quiebre a Puntos y Apiladas |
| Edad en tramos | 5 | Puntos |
| Distrito | 6 | Calor |
| Ocupación | 8, rótulos de más de 25 letras | Calor girado, "No sabe" como grupo |
| Centro de atención | 12 (uno de 22, uno de 9) | Tope y trama |
| Barrio | 16 | Elegir 12 |

Preguntas: única de 2, 3, 6 y 9 opciones; múltiple de 9; escala de 5 con "No sabe"; batería de 5 y de 11 ítems con extremo; batería con bases distintas por ítem; numérica; promedio confirmado; territorial de 6 áreas y otra de 12. Un caso con diferencias grandes, uno casi igual y uno con un grupo en 0 %.

**Pantalla del navegador**: columna izquierda de 264 px con los 17 gráficos (miniatura y nombre, por familia) y la comparación (fichas con su número de grupos); a la derecha la lámina real y, arriba, "Foco", "Un gráfico", "Dos gráficos", y "Ver como". La tecla C parte y vuelve; las flechas cambian de gráfico; 1 a 9, de comparación. A 1024 la columna pasa a dos desplegables. La dirección guarda el caso: `#t=dona&c=sexo&v=auto&d=foco`. Ningún texto en pantalla explica la regla: solo nombres, cifras, bases y causas.

**Capturas** (fuera del repo)
- 01: hoja de contacto 17 x 6 en foco, a 1440x1000, y cada celda suelta.
- 02: 30 casos a los cuatro tamaños (1440x1000, 1280x720, 1024x600, 1180x820 táctil): dona 2, 3, 4, 12; barras 2, 3, 4, 5, 8, 12; múltiple 2 y 8; ranking 2 y 5; escala 2 y 12; batería de 11 por 2, 5 y 8; cifra 2 y 5; fila 3; hallazgo 2; radar 2 y 4; líneas 5; dispersión 2; mapa 2 y 6; áreas 3; tabla 8; cruce 2.
- 03: dos gráficos (dona y barras por sexo; dos escalas por nivel; barras y mapa).
- 04: base pequeña, sin casos, 12 de 16, rótulos largos, 0 %, bases distintas por ítem.
- 05: "Ver como" abierta con causas, en dona por 8, múltiple por 2 y batería.
- 06: cuadros a 0, 130, 260, 390 y 520 de: barras a Pegadas, barras a Puntos, dona a Donas, dona a Apiladas, escala a Apiladas, batería a Calor, cifra a Cifras, mapa a Mapas; y la vuelta de las dos primeras.
- 07: cambio de variable, cambio de forma, movimiento reducido, estilos sala y acento, foco de teclado.

**Comprobaciones**
1. Nada cortado ni pisado; ninguna caja fuera de la zona; sin desplazamiento.
2. Grupos dibujados = grupos con casos, o "N de M" visible. Opciones dibujadas = k, o "y N más".
3. Cada grupo con su base visible; Total visible.
4. Cada cifra en pantalla igual a la del dato; la suma de bases de grupos igual a la del total cuando todos responden.
5. Letra >= 14 u; contraste de texto >= 4.5; marcas y grupos vecinos distinguibles también en gris (por forma o trama).
6. Margen izquierdo y derecho del dibujo iguales (tolerancia 2 u) y centrado vertical (4 u).
7. Donas y paneles: mismo diámetro, misma caja, misma línea de base.
8. Forma elegida = la de la matriz en las 102 celdas (tabla escrita aparte, no la función).
9. Ida y vuelta: la pantalla final igual a la inicial. En el cuadro 0 la barra partida mide lo mismo que la original.
10. Ningún control bajo 44 px en táctil; cero errores de consola.
11. Mutaciones que deben fallar: admitir dona por 4, quitar la base, apilar una múltiple, cortar un grupo.

**Simulado**: cifras y prueba en el navegador sobre microdatos; tope y causas sí; sin ponderación, varias bases, modo estricto ni paquete.

**Orden**: 1 datos y `formas.js` con sus 102 casos; 2 navegador; 3 Pegadas, Donas y Apiladas con su partida (lo que el dueño nombró); 4 Puntos y Calor; 5 Cifras, Lista, Tabla; 6 batería y radar; 7 Paneles, líneas, dispersión, mapas, áreas; 8 "Ver como"; 9 dos gráficos; 10 casos límite y capturas.

## 8. En la app, por tandas

Condición: cerrar el trabajo del foco (archivos de `escenas/`, `estado/` y `vista/` con cambios sin commitear). Cada tanda, `make gate-front AREA=dashboard` y peso del visor (tope 300 kB; última cifra registrada 178.8). Los archivos de regla son puros.

| Tanda | Qué | Archivos | Reutiliza |
|---|---|---|---|
| 1 Regla y lo que ya da el cruce | `formaComparada` pasa a familias; Apiladas para escala y dona; Total; calor girado; base pequeña; "Otros" y primeras | `T/escenas/formaComparada.ts`, `T/escenas/BloqueDeEscena.tsx`, `T/bloques/Cruce.tsx`, `T/escenas/entradas.ts` | `Apiladas`, `CalorDeOpciones`, `gruposConCasos`, caché |
| 2 Donas y partida | Donas por grupo, transición | `T/bloques/Dona.tsx`, `T/bloques/DonasPorGrupo.tsx` (nuevo), `T/escenas/partir.ts` (nuevo) | `arcosDeLaDona`, `vueloDeFoco` |
| 3 Puntos y Lista | Barras, múltiple, ranking, promedio | `T/bloques/PuntosPorGrupo.tsx` (nuevo) | `filasConGrupos`, `marcasDelEje`, formas del ADR 0134 |
| 4 Batería, radar, tabla | Varias preguntas en vivo | `T/modelo/consultaComparada.ts`, `T/bloques/Radar.tsx`, `T/bloques/Tabla.tsx` | `celdaDelIndicador`, `columnasDelCalor` |
| 5 Cifras | Cifra, hallazgo, fila | `T/bloques/CifrasPorGrupo.tsx` (nuevo) | `CifraSuelta`, `useDiferencias` |
| 6 Paneles | Líneas, dispersión, cruce, mapa de calor, mapas, áreas | `T/escenas/PanelesPorGrupo.tsx` (nuevo), `T/estado/useCargasEnVivo.ts` | los mismos bloques, `filtrosDelLado` |
| 7 Ver como | Ficha (con la tanda de fichas del foco) | `T/vista/` | `formas` |
| 8 Guardar y publicar | Gemelas en R, paquete, visor | `R/dashboard_tablero_escenas.R`, `R/dashboard_tablero_paquete_escenas.R`, `T/escenas/useCargasDeOrigen.ts` | `escena~<id>.json`, estados declarados |

Hasta la tanda 8, lo que hoy no se guarda comparado (batería, paneles, mapas) se ve solo al presentar; "Guardar" lo dice. Con forma distinta de la automática, la escena guardada vuelve a la automática y se avisa. Los tests de `consultaComparada` y su fixture con R deben cambiar juntos; ampliar la regla exige enmendar el ADR 0151.

**Decisiones del dueño**

| # | Pregunta | Opciones |
|---|---|---|
| 1 | ¿Hasta cuántas donas? | (a) 3 (recomendada). (b) 2. (c) 4 con pocas respuestas |
| 2 | ¿Barras por 4 o 5 grupos? | (a) Puntos con cifras al lado (recomendada). (b) Mapa de calor, como hoy. (c) Barras pegadas si caben |
| 3 | ¿Un cruce se compara otra vez? | (a) Paneles con 2 o 3 grupos y, si no, ofrecer cambiar la pregunta que lo parte (recomendada). (b) Solo cambiarla. (c) No |
| 4 | ¿Se guarda la forma elegida? | (a) Primero no: la automática (recomendada). (b) Sí: clave nueva en el documento, el paquete y el ADR |
| 5 | ¿Marcas de diferencia en el gráfico? | (a) Solo en la tarjeta (recomendada). (b) En todas las opciones, tras revisión metodológica |
| 6 | ¿Grupo con base pequeña? | (a) Trama y sus casos (recomendada). (b) Solo el texto. Estaba sin decidir |
| 7 | ¿Más de 12 grupos? | (a) Elegir hasta 12 (recomendada). (b) No ofrecer comparar por esa pregunta |

## Lo no comprobado
Ninguna medida se probó en pantalla; los umbrales salen de aritmética sobre cajas y letra mínima. No medí el tiempo de las consultas F ni el peso del visor. La igualdad C y F y el fallo del mapa con filtro no declarado son lectura. De la literatura consulté resultados de búsqueda, no los textos completos.

## Decisiones de Gonzalo del 2026-11-24

Preguntadas de una vez tras la revisión metodológica de C frente a F (veredicto: aprobado con supuestos; C de partida y F solo donde C no existe). Gonzalo eligió en las cuatro la opción recomendada:

| Pregunta | Decisión |
|---|---|
| De dónde salen las cifras de cada grupo al comparar | Del cruce (C), como la tarjeta de diferencias y las tablas de Cruces. Promedios de números, conteos y paneles se piden grupo por grupo (F), sin tarjeta, solo en la base activa, con los grupos que enumera el motor y apagados con la protección estricta |
| Qué Total se dibuja junto a los grupos si Cruces quitó casos | El del gráfico sin comparar, el mismo de la tarjeta, con las dos bases escritas ("Total: 1,283 casos; grupos: 1,263") |
| Cruce, dispersión, cobertura (mapa y áreas), líneas de varias series, mapa de calor y tabla de batería | Primero se terminan en el prototipo; llegan a la app después, con su captura para comparar. Mientras tanto siguen sin poder compararse, con su motivo a la vista |
| Dónde se elige la animación (Vuelo de partida, División y Fundido) | En el formato del tablero, junto al estilo. Se guarda con el tablero y el publicado anima igual (clave nueva en el documento) |

Arreglos que la revisión metodológica pide antes de la primera tanda: el aviso de "dos bases" del cruce se dispara por número de casos y lo da el motor; "comparar con el total" se apaga al comparar (evita dos "Total" con números distintos); el pie del mapa de calor girado dice "porcentaje de cada grupo"; la comprobación de que la suma de bases iguala al total excluye la comparación por una pregunta múltiple, los casos sin respuesta en la variable de comparación y las exclusiones de Cruces.

Fijado por defecto, reversible: la forma elegida no se guarda en esta construcción; "Exportar datos" queda fuera; no se compara en una base que no es la activa; la trama de base pequeña usa el mínimo del tablero (30); promedio de escala con el eje entero de la escala y media numérica desde 0; nota de ponderación "Porcentajes ponderados; n sin ponderar"; con más de 12 grupos se eligen los 12 de mayor base, nunca por su cifra; solo se bloquea comparar una pregunta por sí misma.

Cambio del 2026-11-24, por la tarde. Gonzalo, textual, sobre la tercera fila de la tabla: "Decidiste terminarlos primero en el prototipo; siguen ahí, al final impleméntalos nomás". Cruce, dispersión, cobertura (mapa y áreas), líneas de varias series, mapa de calor y tabla de batería ya no esperan al prototipo: se construyen directamente en la app, al final de las tandas (son las tandas 4 y 6 de la sección 8). Cada uno se entrega con sus capturas en la matriz de viewports y con la revisión metodológica de base y denominador, porque no habrá captura de prototipo contra la cual comparar. La tanda 8 (guardar y publicar) sigue necesitando la enmienda del ADR 0151.
