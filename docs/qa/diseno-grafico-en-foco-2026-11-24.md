# Gráfico en foco y lenguaje común del Dashboard: especificación de interacción

Tipo: Diseño de funcionalidad
Estado: Vigente
Fecha: 2026-11-24
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Propuesta del 2026-11-24. Gonzalo pidió construirla guiándose del prototipo, sin esperar su visto bueno, y seguir mejorándola; las decisiones de la sección 8 se tomaron por la opción recomendada y quedan para su revisión. Pedido textual y desglose en `docs/qa/checklist-dashboard-reforma-2026-11-20.md`.

**Resumen**
1. Una sola idea: lo que se ve es un paso (disposición, condiciones y tarjeta) y cada escena tiene su hilo de pasos. Foco, dos a la vista, relación, respuestas, deshacer, frente al total y ficha editable son pasos de ese hilo.
2. Cabe en `tablero/v1` sin cambiar el documento. La relación se deduce de una escena de dos gráficos con un filtro sobre la pregunta de uno de ellos.
3. Adelante, fuera del guion, siempre vuelve al guion. Atrás siempre deshace un paso. Ninguno pasa de escena por accidente.
4. En foco el gráfico toma 1136 x 464 unidades. Los demás van a una repisa dentro del pie, que no quita alto. Nunca más de dos gráficos a la vista en foco.
5. La tarjeta en foco deja un solo gráfico a la vista.
6. Corrijo al lead: Retroceso ya es "escena anterior", el filtro por gráfico solo se guarda en una comparación, y el mapa sí se acerca hoy.
7. Riesgo táctil leído, no probado: la segunda vez que se toca la misma opción, su menú puede no abrir.
8. Esc con pantalla completa la atiende el navegador: hacen falta otras tres vías de retroceso.
9. Prototipo en `<prototipos locales>/revamp-foco/`, con el guion de la sección 1 y cifras sacadas de sus microdatos. En la app, nueve tandas.
10. Siete decisiones del dueño. Las tres primeras cambian algo que él ya aprobó.

Rutas: `T/` = `frontend/src/features/dashboard/tablero/`, `V/` = `frontend/src/visor-tablero/`.

## 0. Hechos comprobados y correcciones

| Hecho del lead | Resultado |
|---|---|
| Sin acercamiento ni gestos | Cierto, salvo el mapa: `T/bloques/Mapa.tsx` acerca con rueda, doble clic y teclas + y -, y arrastra. Sus botones se ocultan en lámina, pero rueda, doble clic y teclas siguen activos ahí |
| El clic avanza | Cierto (`T/vista/Presentacion.tsx:182-189`), también fuera del guion y sobre el cuerpo del gráfico |
| Un solo estado, sin historial | Cierto (`T/estado/useVivoStore.ts`, `entrarEn`, `volver`). Detalle: la tarjeta parte su estado en `vigente.tarjeta` y `comparacion`; un paso guarda los dos |
| No responde a su propio filtro | Cierto con uno o dos filtros. Con más de dos, `filtroDeCarga` no quita ninguno |
| Sin transición compartida | Cierto |

Además:
- **Retroceso** (`T/modelo/tecladoDePresentacion.ts`) es hoy "anterior". Intro, flechas arriba y abajo y Re Pág también mueven escenas. La decisión 4 choca con eso; lo resuelve la tabla de la sección 5.
- **Filtro por gráfico**: `T/modelo/validarEscena.ts` solo lo admite en `comparacion`. Por eso la relación usa el filtro de la escena, que ya hace lo correcto: la fuente muestra el total y marca su opción, y la otra se filtra.
- **Táctil**: `T/escenas/BloqueDeEscena.tsx` necesita la opción "encima" al hacer clic. En pantalla táctil `pointerleave` llega antes del clic y la borra. El foco la repone solo la primera vez y solo en marcas enfocables (las burbujas del mapa no lo son).
- **Barra**: despierta con `pointermove` y `keydown`. Un toque sin desplazamiento no la despierta.
- **Esc**: no hay `navigator.keyboard.lock` en el repo. En pantalla completa el navegador sale de ella y la tecla puede no llegar a la página.
- **1024x600** aplica al navegador y al publicado: la ventana de Electron no baja de 1040x700 (`desktop/main.cjs`). Bajo 1100 px el margen de la sala es 16/20/72, no 32/40/80.
- **Árbol sucio**: `Presentacion.tsx`, `EscenarioConVivo.tsx`, `Escenario.tsx`, `EscenaDibujada.tsx`, `BloqueDeEscena.tsx`, `fuente.ts`, `useVivoStore.ts` y `consultasEnVivo.ts` tienen cambios sin commitear de otros agentes.

## 1. Guion del uso

Escena 7 del prototipo: "Cuatro de cada diez no se sienten seguros de noche", gráfico Seguridad de noche, 1,283 casos.

Consultas en la app: **R** = consulta suelta de `POST /api/dashboard/tablero/resolver`; **D** = `POST /api/dashboard/tablero/diferencias`; **nada** = cifras ya cargadas. Mientras espera: señal sobre el gráfico afectado, "Calculando" en la barra y las cifras anteriores a la vista. El cambio aparece con todas sus cifras o no aparece, con su causa.

| # | Quien presenta | La sala ve | Consulta |
|---|---|---|---|
| 1 | Está en la escena 7 | Gráfico, titular, cifra y cita. Al pasar el puntero, contorno suave y botón de foco | nada |
| 2 | Toca el cuerpo del gráfico | El gráfico crece a todo el ancho; la cifra, la cita y las anotaciones se retiran. Título "Seguridad de noche". Hilo: "Escena 7", "Seguridad de noche" | nada |
| 3 | Ficha "Comparar por", Sexo | Dos barras por opción. De acuerdo: Mujer 15.6 %, Hombre 40.8 %. Bases 655 y 628 | R con cruce |
| 4 | Paso atrás | Vuelve la distribución sin comparar | nada (caché) |
| 5 | Pulsa "De acuerdo", Comparar por Sexo | La tarjeta entra por la derecha: total 27.9 %, Mujer 15.6 % (-25 pts), Hombre 40.8 % (+25 pts), las dos marcadas | D |
| 6 | En la tarjeta cambia a Distrito | Seis filas: Villa Aurora 35.5 %, Puerto Viejo 18.9 %. Es el mismo paso, no suma otro | D |
| 7 | Deslizar hacia abajo | La tarjeta sale y el gráfico vuelve a todo el ancho | nada |
| 8 | Ficha "Filtro", Sexo: Mujer; tecla T | 655 casos. De acuerdo 15.6 % con la raya del total en 27.9 % y "-12.3 puntos". El pie añade "Total: 1,283 casos." | R con `comparar_total` |
| 9 | Ficha "Sexo: Mujer", elige Hombre | Barras de Mujer a Hombre: De acuerdo 40.8 %, "+12.9 puntos", 628 casos | R |
| 10 | Ficha, "Quitar" | Total del estudio | nada |
| 11 | Preguntar, "Traer principal problema" | Seguridad pasa a la izquierda y Principal problema entra a la derecha, del mismo tamaño. Inseguridad 34.2 % | R |
| 12 | Pulsa "De acuerdo", "Filtrar los demás gráficos" | Una línea sale de la fila "De acuerdo" y llega al otro gráfico. Encima: "Principal problema, entre quienes respondieron "De acuerdo" en Seguridad de noche". 358 casos, Inseguridad 15.4 %. Con T: total 34.2 %, "-18.9 puntos" | R |
| 13 | En la fuente elige "Totalmente en desacuerdo" | La línea se mueve a esa fila. 186 casos, Inseguridad 71.5 %, "+37.3 puntos". Reemplaza el paso | R |
| 14 | Atrás hasta "De acuerdo"; pulsa Inseguridad, por Sexo | La fuente baja a la repisa con su opción; queda Principal problema con la tarjeta: Mujer 17.6 %, Hombre 14.5 %, "Ninguna diferencia entre grupos es significativa". En el total eran 47.3 % y 20.5 % | D |
| 15 | Cierra la tarjeta y añade Distrito: Puerto Viejo | 42 casos. "Comparar por" queda apagado: "Con dos filtros no cabe otra pregunta." | R |
| 16 | Flecha derecha, otra vez flecha derecha | La primera vuelve a la escena 7; la segunda pasa a la 8 | nada |
| 17 | Vuelve a la 7 y pulsa "Retomar" | Reaparece el paso 15 | nada, o R si cambió la base |
| 18 | "Explorar el tablero" y "Volver a la escena" | El gráfico vuela a su lugar en Panorama, con el filtro admitido; al volver, regresa el paso 15 | R de la página |
| 19 | Termina | "Respuestas (3)": elige dos y las guarda en el guion | escritura normal del documento |

En la escena 5 (Vivienda y Situación laboral): tocar Vivienda la lleva al foco, Situación laboral queda en la repisa y deslizar cambia de una a otra.

No se usan palabras de causa. El dueño dice "depende de"; la pantalla dice "entre quienes respondieron". La frase "entre quienes están De acuerdo" del lead no sirve en general: el verbo depende de cada pregunta.

## 2. Modelo de estados

**Nombre.** (a) "Gráfico en foco", botón "Foco" (recomendado); (b) "Gráfico ampliado"; (c) "Vista de gráfico". Los demás: "Al lado", "Relación", "Respuestas", "Paso atrás", "Retomar".

```
Condiciones = EstadoEnVivo de hoy + conTotal (solo en vivo)
Disposicion = escena | foco(clave) | dos(a, b) | relacion(origen: clave, variable, código; destino: clave)
Paso        = { disposicion, condiciones, comparacion }      nunca guarda cifras
Hilo        = { escena, pasos[], cursor }                    uno por escena, hasta 20 pasos
```

| Nivel | Qué es | Pasa a | Conserva | Descarta |
|---|---|---|---|---|
| Guion | Escena tal cual | Foco, escena con cambios, exploración | Los hilos de todas las escenas | nada |
| Escena con cambios | Disposición escena, con condiciones (lo aprobado hoy) | Foco, dos, relación, guion | Condiciones | Titular, apoyo y anotaciones mientras dura |
| Foco | Un gráfico; los demás en la repisa | Otro foco, dos, escena con cambios, guion | Condiciones y tarjeta del mismo gráfico | La tarjeta, si se enfoca otro gráfico |
| Dos a la vista (foco comparado) | Dos gráficos iguales en tamaño | Foco de cualquiera, relación, guion | Condiciones | La tarjeta |
| Relación | Fuente con opción marcada y destino filtrado | Otra opción u otro destino (reemplazan), dos (al quitar ese filtro), foco del destino | El filtro de la fuente, también en foco y con tarjeta | nada |
| Exploración | La página del tablero con el filtro vigente | Volver al paso exacto, foco desde un bloque | El hilo | Filtros no declarados: se dicen y no viajan |

La tarjeta forma parte del paso. Con ella, en foco, hay un solo gráfico a la vista.

```
             tocar, Z, pellizcar                tocar "Al lado", traer
  GUION ------------------------------> FOCO <-------------------------> DOS
   |  ^                                  | ^                              |
   |  | Adelante o V, desde todo nivel   | | pellizcar cerrando, Z        | opción: "Filtrar
   |  |                                  v |                              |  los demás gráficos"
   +--> ESCENA CON CAMBIOS <-------------+-+                              v
                 ^------------- quitar la condición ------------- RELACION
   Todos: "Explorar el tablero" <-> EXPLORACION (vuelve al mismo paso)
   Todos: Paso atrás = el paso anterior del hilo
```

**Regla única de paso atrás**
1. Si hay algo encima (submenú, menú, lista de una ficha, buscador, pregunta de guardar, atajos, rejilla, Respuestas), lo cierra.
2. Si no, vuelve al paso anterior del hilo. Pulsar un paso del hilo va directo a él. Rehacer existe hasta que se hace algo distinto.
3. En el guion, Esc termina, salvo que en los 700 ms anteriores se haya atendido otra Esc o sea repetición de tecla.

**Qué suma un paso.** Suman: cambiar de disposición, poner o quitar filtro, comparar, tarjeta, gráfico traído o total. Reemplazan al último: otro grupo u otra respuesta en la misma tarjeta, otra categoría de la misma pregunta, otra opción de la misma fuente, otro resaltado. Un cambio que da el paso anterior cuenta como paso atrás.

**Coherencias.** En `relacion`, el filtro de la fuente está en `condiciones.filtro`; quitarlo la convierte en `dos`. La condición vale para todo gráfico, también los de la repisa. Un gráfico con filtro fijo distinto lo dice junto a su base.

**Volver al guion** deja el cursor en cero sin borrar el hilo. Al regresar a una escena se ve el guion, con "Retomar" si su hilo tiene pasos. Cada "Presentar" empieza con hilos vacíos; explorar y volver no los borra; `pulso:session-changed`, sí.

**Cómo se integran las propuestas**

| Propuesta | Pieza única |
|---|---|
| N1 respuestas y deshacer | Los hilos. "Respuestas" lista el último paso de cada uno y los anclados. Reabrir recalcula |
| N2 frente al total | `conTotal`. Se apaga con causa sin filtro o en un tipo que no lo dibuja |
| P2 protegida | Adelante vuelve al guion; el clic libre no avanza fuera de él; B en negro; número e Intro |
| P3 explorar con lo que se ve | Exploración es un nivel con retorno al paso |
| P4 filtro editable | Las fichas escriben condiciones. Una del guion cambia de categoría y no se quita |
| P1 agrupaciones | Apagadas con causa hasta que el motor las acepte |
| N3 traer un bloque del tablero | Aporta destinos a `dos` y `relacion`, y hereda el filtro fijo de su página |

**Qué se guarda con "Guardar como escena"**

| Disposición | Escena | ¿Cambia el documento? |
|---|---|---|
| foco | `uno-ancho`, con `diferencias` si hay tarjeta | no |
| dos | `dos-lado` | no |
| relacion | `dos-lado`, `principal` = fuente, `estado.filtro` | no. La línea se deduce |
| conTotal | No se guarda, salvo en un gráfico propio; se avisa | exigiría `estado.con_total` |

Fuera del documento, apartado: guardar la geometría de foco como composición, filtro propio por gráfico con tres o más y `estado.con_total`. No los propongo.

## 3. Geometría

Lámina de 1280 x 720, márgenes de 72. El guion no cambia (zona 72, 196, 1136 x 436).

**Marco en foco, dos y relación**

| Pieza | x | y | ancho | alto |
|---|---|---|---|---|
| Hilo | 72 | 20 | 1136 menos logo y 24 | 34 |
| Título (una línea de 34 o dos de 24) | 72 | 58 | 936 | 60 |
| Fichas | 72 | 122 | 1136 | 36 |
| Zona de foco | 72 | 168 | 1136 | 464 |
| Pie | 72 | 652 | 1136 | 68 |
| Base, en el pie | 72 | 652 | 360 | 68 |
| Repisa, en el pie, alineada a la derecha | 456 | 660 | hasta 632 | 52 |
| Número | 1112 | 652 | 96 | 68 |

- **Fichas**: lugares fijos, en orden: "Comparar por", "Filtro", segundo filtro (solo con uno puesto), "Frente al total". Vacías, con filete; puestas, llenas y con su valor ("Por sexo", "Sexo: Mujer"). Estado y mando son la misma pieza.
- **Letra de los mandos** en lámina: `max(14u, 12px / k)`. **Blanco**: 44 px reales con área extendida (`44px / k`): 41 u a 1440, 52 a 1280, 62 a 1024, 51 en tableta. El pie mide 68 u: alcanza en los cuatro.
- **Repisa**: pieza de 200 x 52, hueco 12 (tres = 624). Silueta 64 x 40, nombre en dos líneas y botón "Al lado" de 44 px. Con k menor que 0.8 se retira la silueta. Con cero piezas no existe.
- Si el hilo no cabe, sus pasos del medio se pliegan en un botón con su cuenta.

**Reparto de la zona**

| Caso | Gráficos | Tarjeta | Letra máxima / mínima |
|---|---|---|---|
| Foco | 72, 168, 1136 x 464 | | 26 / 14 |
| Foco con tarjeta | 72, 168, 664 x 464 | 776, 168, 432 x 464 | 21 / 14 |
| Dos | 72 y 660, de 548 x 464 | | 18 / 14 |
| Dos, al abrir tarjeta | El de la tarjeta, 664 x 464; el otro, a la repisa | 432 | 21 / 14 |
| Relación | Fuente 72, 484 x 464; canal 556 a 644; destino 644, 564 x 464 | | 18 / 14 |
| Relación con tarjeta | Destino 664 x 464; fuente en la repisa con su opción | 432 | 21 / 14 |

Hueco único de 40 entre columnas (P8 de la auditoría), menos el canal de 88. En la lámina guardada `dos-lado` conserva 48 hasta decidir P8.

| Gráficos en la escena | En foco | En dos o relación |
|---|---|---|
| 1 | Sin repisa; traer uno lo pone al lado | Sin repisa |
| 2 | 1 en la repisa | Sin repisa |
| 3 | 2 | 1 |
| 4 | 3 | 2. No se trae otro: "La escena ya tiene cuatro gráficos." |

Vista general de la página: foco permitido; la repisa toma los otros encendidos, hasta tres.

**En pantalla** (px)

| Ventana | Escenario | k | Zona de foco (x, y, ancho x alto) | Dos, cada uno | Foco con tarjeta | Barra |
|---|---|---|---|---|---|---|
| 1440x1000 | 1360x765 en 40, 93 | 1.063 | 116, 272, 1207x493 | 582x493 | 705 y 459 | 46, abajo 20 |
| 1280x720 | 1081x608 en 100, 32 | 0.844 | 160, 174, 959x392 | 463x392 | 561 y 365 | 46, abajo 20 |
| 1024x600 | 910x512 en 57, 16 | 0.711 | 108, 135, 808x330 | 390x330 | 472 y 307 | 46, abajo 12 |
| 1180x820 táctil | 1100x619 en 40, 77 | 0.859 | 102, 221, 976x399 | 471x399 | 571 y 371 | 54, botones de 44 |

En 1024 la barra (46 más 12) cabe en los 72 reservados; en tableta, 54 más 20 en los 80.

**Barra.** Mismo ancho en todo nivel, X siempre al final: Anterior, "7 de 10", Siguiente; Paso atrás, Respuestas; Preguntar, Escenas, Más (Explorar, Mapa, Expositor, Automática); Guardar, Volver al guion o Retomar (mismo lugar); Atajos, Pantalla completa, Terminar. Lo que no aplica queda apagado en su sitio. Fuera del guion no se aparta; en el guion, también la despierta un toque.

**Mapa del tablero** (M): solo en el guion y en escena con cambios. **Expositor**: las mismas medidas sobre el escenario que le quede.

## 4. Movimiento

Curva `CURVA_DE_VUELO`. El vuelo (caja y letra) dura 520 ms. Nada gira, rebota ni se amplía como imagen.

| Cambio | Qué vuela y desde dónde | Orden |
|---|---|---|
| Guion a foco | El gráfico, desde su lugar; los demás a la repisa, con su contenido fundido a silueta entre 30 % y 55 % | Texto sale 180; vuelos 0 a 520; título 120 a 300; hilo y fichas desde 140, 60 entre piezas |
| Foco a escena o guion | Lo inverso | Hilo y fichas salen 140; vuelos; texto 300 a 480 |
| Cambiar de gráfico | El de la repisa sube y el actual baja al lugar que deja | Simultáneo. Con deslizar, el gráfico sigue al dedo hasta 96 u |
| Foco a dos | El actual se angosta; el segundo, desde la repisa o, si se trae, desde la derecha | Simultáneo |
| A relación | Nada vuela si ya había dos, salvo el ajuste de ancho | Barras 520; línea 320 desde 420; punto y frase 160 desde 620 |
| Abrir tarjeta | Como hoy, desde la derecha; el segundo gráfico baja a la repisa | 520 |
| Filtro, categoría, total | Ningún vuelo; barras del valor anterior al nuevo | 520 |
| Paso atrás | El movimiento inverso | Igual |
| Tablero a foco | El bloque sale de su rectángulo en la página; la sala aparece detrás en 240; su lugar queda con filete | 520 |
| Foco a tablero | La página se sitúa antes; el bloque regresa a su lugar | 520, después sala 200 |

Notas para construir: `volar` acepta cajas de partida fuera de la lámina, pero el marco recorta: desbordar solo durante ese vuelo. Hoy la letra salta a su tamaño final al empezar; hay que animar también `--lam-zoom` (registrada como número) y medir los cuadros. La línea se mide por layout (`cajaDeLayout`) al terminar el vuelo.

**Movimiento reducido**: todo en su sitio de inmediato, línea incluida; deslizar no sigue al dedo. Además, `.tb-pagina *` no alcanza las escenas del publicado (hallazgo 9 de la auditoría).

## 5. Gestos, puntero y teclado

"Cuerpo": la caja del gráfico fuera de una opción o control. "Libre": el resto de la lámina.

| Entrada | Guion | Escena con cambios | Foco | Dos o relación |
|---|---|---|---|---|
| Clic o toque en opción | Su menú | Su menú | Su menú | Su menú |
| Clic o toque en cuerpo | Foco | Foco | nada | Foco de ese |
| Clic o toque en libre | Escena siguiente | nada | nada | nada |
| Doble clic o doble toque en cuerpo | El segundo se ignora (350 ms) | igual | Escena completa | El segundo se ignora |
| Deslizar horizontal (48 px o más, menos de 30 grados) | Escena siguiente o anterior | Cede y regresa | Gráfico siguiente o anterior; en el extremo, cede | Cede y regresa |
| Deslizar hacia abajo (64 px o más) | nada | Paso atrás | Paso atrás | Paso atrás |
| Pellizcar abriendo (1.15) | Foco | Foco | nada | Foco de ese |
| Pellizcar cerrando (0.87) | nada | nada | Escena completa | Escena completa |
| Pellizco de panel táctil (rueda con ctrlKey) | Como pellizcar | igual | igual | igual |
| Rueda sola | nada | nada | nada | nada |
| Pulsación larga | Como el toque | igual | igual | igual |
| Puntero encima | Contorno y botón Foco; con puntero grueso el botón está siempre | igual | Solo opciones | igual |
| Derecha, Av Pág, Espacio | Escena siguiente | Volver al guion | Volver al guion | Volver al guion |
| Abajo | Escena siguiente | nada | Gráfico siguiente | nada |
| Izquierda, Re Pág, Retroceso | Escena anterior | Paso atrás | Paso atrás | Paso atrás |
| Arriba | Escena anterior | nada | Gráfico anterior | nada |
| Intro sin control enfocado | Escena siguiente; con número, esa escena | Solo con número | Solo con número | Solo con número |
| Números | Escena a la que saltar | igual | igual | igual |
| Z | Foco del enfocado o del principal | igual | Escena completa | igual |
| V | nada | Volver al guion | igual | igual |
| R | Retomar | nada | nada | nada |
| T | Frente al total | igual | igual | igual |
| Cmd o Ctrl Z; con Mayús | Retomar | Paso atrás; rehacer | igual | igual |
| Esc | Regla única | igual | igual | igual |
| Inicio, Fin | Primera, última | nada | nada | nada |
| P, /, G, F, N, ? | Como hoy | Como hoy; G va a otra escena y conserva el hilo | igual | igual |
| A | Como hoy | Detenida | Detenida | Detenida |
| M | Como hoy | Como hoy | nada | nada |
| B | Negro; cualquier tecla o toque vuelve y no hace otra cosa | igual | igual | igual |
| Tab | Foco del gráfico, sus opciones, el siguiente | + fichas | hilo, fichas, opciones, repisa | hilo, fichas, fuente, destino, repisa |
| Intro o Espacio en opción; menú; Mayús F10 | Menú (como hoy) | igual | igual | igual |

Reglas:
- **Mando a distancia** (Av Pág, Re Pág): desde cualquier profundidad, dos pulsaciones a la siguiente escena, sin perder nada.
- **Los controles mandan**: una tecla sobre un botón es de ese botón; dentro de menú, buscador o lista de ficha, las flechas son suyas. Rejilla abierta: como hoy.
- **El cuerpo no se vuelve botón** (contiene opciones enfocables): el mando accesible es su botón "Foco".
- **Opciones de 44 px**: cada fila extiende su área hasta tocar la vecina. Si aun así queda bajo 44, el toque toma la más cercana y el menú, a tamaño de interfaz, dice cuál es.
- **Esc y pantalla completa**: pedir `navigator.keyboard.lock(["Escape"])` si existe. Si el navegador sale de pantalla completa por su cuenta, no se toma como paso atrás. Retroceso, Izquierda, deslizar y el botón cubren el caso.
- **`touch-action`**: `none` en el escenario, `pan-y` en menú, buscador, fichas y Respuestas; `overscroll-behavior: none`. Sin gestos desde el borde (los usa el sistema).
- **Mapa**: sin acercar en el guion. En foco se activa con sus botones; con acercamiento mayor que 1, arrastrar y doble toque son del mapa, y se sale por el botón, Z o pellizco fuera del mapa.
- **Toque real**: la opción se toma de la marca tocada, sin depender del puntero encima.
- Un toque que cierra un menú no hace nada más (como hoy).

## 6. Lenguaje común

| Pieza | Hoy en el tablero | Hoy en la presentación | Pieza única |
|---|---|---|---|
| Tarjeta de gráfico | `BloqueMarco` en `PaginaRender` | `BloqueDeEscena` con el mismo componente | El mismo bloque con tres densidades: página, escena, foco; una sangría, una pista por estilo, arranque arriba (T3, P3, T6) |
| Título | Título del bloque | Titular o rótulo | `tituloDelBloque` en todo; el titular es solo del guion |
| Base | Pie del bloque | Pie de escena o de bloque | Misma frase y lugar; con total, la segunda base al lado |
| Fichas | `BarraFiltros`, `FichaDelResaltado` | `tb-esc-ficha`, texto | `FichaDeCondicion`: rótulo, valor, lista, quitar, causa; dos tamaños |
| Menú de opción | No (clic resalta o filtra) | `MenuDeOpcion` | El mismo, en toda superficie de foco. En la página el clic no cambia |
| Tarjeta de diferencias | No | Columna | La misma, en todo foco de la app; fija en el publicado |
| Agrandar un bloque | "Pantalla completa" del bloque | No existe | "Foco". El permiso `pantalla` lo rige: sin cambio de documento |
| Transición | Fundido de página | `vuelo.ts` | `vuelo.ts`, también entre superficies |
| Barra | Acciones del lector | `tb-pres-ctl` | Misma familia (`tb-sala-b`, 36, o 44 táctil): Paso atrás, hilo, Presentar, Guardar |
| Historial | No (la dirección) | No | Hilo y Respuestas |
| Estados vacíos y causas | `estados.tsx` | `avisoNoPublicado` | Los mismos textos |
| Publicado | Los mismos bloques | Sin vivo | Foco y dos con lo que trae el paquete; lo que no trae, apagado con "No disponible con este filtro" |

**Del tablero a la presentación.** Vista previa: "Foco" abre la misma superficie, con el bloque volando desde su lugar y el filtro de la página ya en sus fichas. La repisa lleva tres vecinos y "Página" para volver. "Presentar desde aquí" abre la escena que encuadra ese bloque (con varias, la última vista) y lleva las condiciones como paso retomable; si ninguna lo encuadra, ofrece "Grabar escena". Al salir, el bloque vuelve a su lugar. La fuente es una escena transitoria de un bloque que nunca se escribe.

**Vistas del tablero** (modos de mirar las páginas que el analista armó; ninguna trae contenido):

| Vista | Qué es | De dónde salen las cifras |
|---|---|---|
| Página | La rejilla de siempre | Como hoy |
| Foco | Un bloque, con comparar, filtrar, relación y repisa | Motor en la app; en el publicado, lo publicado |
| Recorrer | La página bloque a bloque, deslizando en foco, en orden de lectura; "3 de 8" | Las de la página |
| Dos grupos | La página en dos lecturas de un filtro (Mujer, Hombre): cada bloque a ambos lados, misma escala, filas emparejadas. Un bloque que no responde al filtro va una vez y lo dice | Dos estados del motor; publicado, estados declarados. Sin restar cifras en el navegador |

La vista va en la dirección y no en el documento. Si el dueño quiere que una Vista guardada la recuerde, ahí sí cambia.

## 7. Encargo del prototipo

Carpeta nueva `<prototipos locales>/revamp-foco/`, copia de `<prototipos locales>/revamp-recorridos/` sin `respaldo-antes-de-navaja/` ni `cap-navaja/`. No tocar el original.

| Archivo | Qué hace |
|---|---|
| `js/hilo.js` (nuevo) | Modelo de la sección 2, puro: pasos, reemplazo, atrás, rehacer, retomar, respuestas, rótulos |
| `js/foco.js` (nuevo) | Cajas de la sección 3, título, fichas, letra |
| `js/repisa.js` (nuevo) | Siluetas, nombre, "Al lado", fuente con su opción |
| `js/relacion.js` (nuevo) | Línea, punto y frase |
| `js/fichas.js` (nuevo) | Las cuatro fichas, sus listas y causas |
| `js/gestos.js` (nuevo) | Punteros: toque, doble toque, deslizar, pellizco, panel táctil |
| `js/respuestas.js` (nuevo) | Panel y pantalla final |
| `js/tablero.js` (nuevo) | Página completa: Página, Foco, Recorrer, Dos grupos, "Presentar desde aquí", vuelo de ida y vuelta |
| `css/5-foco.css`, `css/6-tablero.css` (nuevos) | Estilos con los tokens de `1-base.css` |
| `capturar-foco.mjs` (nuevo) | Capturas y comprobaciones |
| `js/escenario.js`, `js/presentar.js`, `js/bloques.js`, `js/menu-opcion.js`, `js/app.js`, `js/escenas.js`, `index.html` | Disposiciones; barra fija; raya del total; menú en foco; pestañas Tablero y Presentar; escena extra de cuatro gráficos (Sexo, Vivienda, Situación laboral, Seguridad) al final |

Cambios al copiar: quitar "Acercamiento real" del selector de viaje; sala a toda la ventana con los márgenes de la app (32/40/80; bajo 1100 px, 16/20/72), para que las medidas coincidan.

**Orden de construcción**: 1 barra y protección; 2 foco con 1 y 2 gráficos; 3 hilo, atrás y retomar; 4 fichas, comparar y total; 5 tarjeta en foco; 6 dos; 7 relación; 8 gestos; 9 Respuestas; 10 Tablero con vuelo; 11 Recorrer y Dos grupos; 12 con 3 y 4 gráficos.

**Capturas** (fuera del repo), a los cuatro tamaños salvo indicación:
- 01 a 19: cada paso de la sección 1.
- 20 a 23: foco con 1, 2, 3 y 4 gráficos; 24 a 27: los mismos con tarjeta.
- 28 cuadros a 0, 130, 260, 390 y 520 ms de: guion a foco, cambio de gráfico, dos a relación, tablero a foco (usar `R.ritmo`).
- 29 causas: tope, cuatro gráficos, total en dona. 30 base pequeña: Seguridad "Totalmente de acuerdo" con Puerto Viejo, 11 casos.
- 31 hilo plegado con 8 pasos. 32 estilos sala y acento. 33 movimiento reducido. 34 foco de teclado en hilo, ficha, opción y repisa.
- 35 tableta táctil (contexto con toque; pellizco por CDP).
- 36 Dos grupos y Recorrer. 37 par con el guion aprobado a 1440: escenas 3, 5 y 7 sin cambios visibles.

**Comprobaciones del guion de capturas**: ninguna caja se pisa ni sale de la lámina; todo blanco llega a 44 px (opciones: ver regla); X en la misma coordenada en todo nivel; tras N pasos y N atrás, pantalla igual a la inicial; la segunda Derecha pasa de escena y la primera no; cero errores de consola; segundo toque en la misma opción abre su menú.

**Simulado**: cifras y prueba calculadas en el navegador sobre microdatos sintéticos (la app no); espera del motor fingida de 600 ms, desactivable; "Guardar" en memoria; sin filtros fijos, ponderación, varias bases, modo estricto ni paquete. Conserva las reglas de `armar-artefacto.py`.

## 8. Plan en la app

Condición: cerrar y commitear el trabajo de los agentes sobre los archivos de la sección 0. Cada tanda es un commit con `make gate-front AREA=dashboard`; las que tocan `escenas/`, `vista/` o `bloques/` miden además el visor (tope 300 kB; última cifra registrada, 178.8).

| Tanda | Qué | Archivos | Reutiliza |
|---|---|---|---|
| 0 Protección | Clic libre solo en el guion; Adelante y Atrás; B; números; barra fija; toque real; mapa quieto en lámina; limpiar al terminar | `vista/Presentacion.tsx`, `vista/usePresentacion.ts`, `modelo/tecladoDePresentacion.ts`, `escenas/BloqueDeEscena.tsx`, `bloques/detalleDelBloque.tsx`, `bloques/Mapa.tsx`, `vista/presentacion.css`, `estado/useVivoStore.ts` | `interceptar`, `vigilarLaBarra`, ranuras |
| 1 Hilo | Modelo puro, paso atrás, retomar, Respuestas | `modelo/exploracion.ts` (nuevo), `estado/useVivoStore.ts`, `vista/HiloDePasos.tsx`, `vista/Respuestas.tsx` (nuevos), `vista/EscenarioConVivo.tsx`, `escenas/fuente.ts` | `proponer`, `confirmar`, `limpioDeVivo`, cachés |
| 2 Foco | Disposición, zona, repisa, vuelo y letra | `escenas/disposicion.ts`, `escenas/Repisa.tsx` (nuevos), `escenas/{reparto,vuelo,Escenario,EscenaDibujada,BloqueDeEscena,lateral}`, `escenario.css` | `repartir`, `volar`, `zonaConLateral`, `ajuste.ts` |
| 3 Gestos | Un solo intérprete de puntero | `vista/gestos.ts`, `vista/useGestos.ts` (nuevos), `Presentacion.tsx` | acciones del hilo |
| 4 Fichas y total | P4, N2, comparar en foco | `vista/FichaDeCondicion.tsx` (nuevo), `modelo/consultasEnVivo.ts`, `vista/accionesDelBuscador.ts`, `escenas/marco.ts` | `conFiltro`, `excedeElTope`, `comparar_total`, `MarcaTotal` |
| 5 Dos y relación | Disposiciones, línea, frase, guardar | `escenas/Relacion.tsx` (nuevo), `modelo/exploracion.ts`, `modelo/escenaDeLoEnVivo.ts`, `vista/opcion/modeloDelMenu.ts` | `conectar`, `filtroDeCarga`, `variablesPropias` |
| 6 Tablero y presentación | P3, foco en Vista previa, "Presentar desde aquí", vuelo entre superficies | `recorridos/{explorar,SeccionRecorridos,BarraExplorando}`, `TableroModulo.tsx`, `lector/FocoDelTablero.tsx` (nuevo), `bloques/BloqueMarco.tsx`, `estado/useRecorridosStore.ts` | `filtroParaExplorar`, `useFuenteDeEscenasEnVivo`, `Escenario` |
| 7 Publicado | Foco y dos con lo publicado; explorar y volver | `V/{RecorridoDelVisor,VisorApp}`, piezas compartidas de 1 a 3 | `useCargasDeOrigen`, `no_publicado` |
| 8 Vistas | Recorrer y Dos grupos | `vista/Recorrer.tsx`, `vista/DosGrupos.tsx` (nuevos), `navegacion/useAlcanceTablero.ts`, dirección y sus contratos | `PaginaRender`, `reflujo` |

Reglas de frontera: `modelo/exploracion.ts` y `escenas/*` sin store; la app los alimenta con zustand y el visor con `useReducer`. El tope `MAX_GRUPOS_DE_CARGA` (4) no se toca: la repisa no pide cifras y la disposición solo pide lo visible. Al volver a la escena se usan las cachés (`TOPE_CACHE` 400).

**Decisiones del dueño**

| # | Pregunta | Opciones y qué cambia |
|---|---|---|
| 1 | ¿Qué hace tocar el cuerpo de un gráfico en el guion? | (a) Foco; se avanza con el espacio libre, flechas, deslizar o botón (recomendada; con cuatro gráficos queda poco espacio libre). (b) Sigue avanzando; foco con botón, Z o pellizco |
| 2 | ¿Qué se ve al regresar a una escena explorada? | (a) El guion, con "Retomar" (recomendada). (b) Como quedó: se entra con cifras ajenas al titular. Lo aprobado hoy lo descarta |
| 3 | ¿Qué hace Esc? | (a) Un paso (recomendada). (b) Lo aprobado: cierra la tarjeta y después todo lo hecho |
| 4 | ¿Qué llega al publicado? | (a) Foco y dos (recomendada primero). (b) Además, relación con filtros declarados: sin cifras nuevas, exige enmendar el ADR porque hoy el visor no tiene modo en vivo. (c) Nada |
| 5 | ¿La línea de relación se ve en escenas guardadas? | (a) Sí, deducida: también aparece en escenas antiguas de dos gráficos con un filtro así (recomendada). (b) Solo en vivo. (c) Un campo nuevo: se elige escena por escena y cambia documento, paquete y ADR |
| 6 | ¿Menú y tarjeta en el foco de la Vista previa? | (a) Solo en foco; el clic de la página no cambia (recomendada). (b) Solo al presentar |
| 7 | Nombre | "Gráfico en foco", "Gráfico ampliado" o "Vista de gráfico" |

Las decisiones 2 y 3 enmiendan el diseño del 22 y del 23 de noviembre.

## 9. Riesgos y lo no comprobado

1. **Nada se probó en la app.** Todo es lectura de código y medidas calculadas con `presentacion.css` y `reparto.ts`. Solo ejecuté con node los scripts de datos del prototipo para obtener las cifras del guion.
2. **Táctil**: el fallo del segundo toque es inferencia del orden de eventos. Falta un iPad y una pantalla táctil de Windows. Safari de iPad puede reclamar gestos, y no comprobé su pantalla completa.
3. **Esc**: no comprobé que Electron conceda el bloqueo de teclado ni qué llega a la página al salir de pantalla completa.
4. **Vuelo con letra animada**: redibuja en cada cuadro; con mapa, cruce de muchas filas o Dos grupos puede no llegar a 60 cuadros. Si no llega, fundir el contenido a mitad de vuelo, como ya hace `seCruzan`.
5. **Altura a 1024x600**: 330 px para 8 o más opciones bordea la letra mínima (14 u, unos 10 px). La regla vigente ("y 4 más") actúa; hay que verla.
6. **Formas comparadas**: con 464 u caben más barras agrupadas que hoy, así que un gráfico puede ser mapa de calor en el guion y barras en foco. Aceptable si se ve como el mismo gráfico; mirarlo.
7. **Lectura metodológica**: filtrar por una respuesta es describir un subgrupo. Sin palabras de causa, sin "significativa" fuera de la tarjeta, con base y aviso de base pequeña siempre. El total es el estudio entero, no el resto: rotularlo. Dos grupos invita a comparar a ojo.
8. **Modo estricto**: se ofrecen solo filtros declarados y sigue pendiente probar la protección entre estados de una consulta suelta (ADR 0151). Guardar una relación puede declarar un filtro y hacer crecer el paquete; la confirmación actual ya lo dice.
9. **Varias bases**: comparar y la tarjeta se calculan en la base activa. Una relación entre gráficos de bases distintas se apaga con causa; confirmar qué devuelve el motor.
10. **Accesibilidad**: `touch-action: none` quita el pellizco del navegador dentro de la presentación. El foco lo suple para gráficos, no para el texto.
11. **Peso del visor**: no medido. `gestos`, `exploracion` y `disposicion` entran en él.
12. **Dominancia del guion**: si todo se explora, el guion pierde fuerza. Contención: siempre se regresa a él, el titular solo afirma en él y no hay más de dos gráficos en foco.
