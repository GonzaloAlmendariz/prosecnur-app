# ADR 0147: Cada estudio territorial por cuotas declara sus dimensiones, sus sedes y sus fichas

Estado: Aceptado
Fecha: 2026-11-15
Autoridad: Gonzalo decidió el 2026-11-15 que la cuota sea configurable ("Sí, configurable"; checklist `docs/qa/checklist-zonas-monitoreo-territorial-2026-11-15.md`, ítem Z17) y respondió las decisiones de diseño: dónde se declaran (Hojas de ruta, Ajustes), quién ata la variable (Monitoreo), vocabulario abierto, caso fuera del filtro de edad ("Tampoco cuenta en la zona"), solo códigos con aviso, proporciones por zona o ciudad. Para las fichas y la sede pidió seguir lo que ya definió el estudio que lo motiva ("Revisa las fichas de control, los pdf imprimibles de la carpeta y el drive").
Enmienda: ADR 0125, anexo A1 (la celda deja de ser sexo × rango de edad y se corrige la forma real de `cuotas[]`); ADR 0126 §3 (el carácter es por dimensión declarada) y §4 (el caso fuera del filtro de edad no cuenta en la zona).
Aclara: ADR 0086 (su catálogo cerrado rige el eje de aulas, no el territorial).
Respeta: ADR 0079 (sin compensación entre celdas), ADR 0118 §3 (foto del envío con huella), ADR 0146 (capacidades del `.pulso`).

## Contexto

Hojas de ruta en modo cuotas fija la celda en sexo × rango de edad (`.HOJAS_RUTA_DIMENSIONES_DE_CUOTA <- c("sexo","edad")` en `api/R/hojas_ruta_caracter_cuotas.R:8`) y reparte cada celda en proporción a la población censal sexo × edad de la zona (`api/R/hojas_ruta_engine.R:3872-3943`). Material lee esa forma y Monitoreo cruza la edad leyendo el texto del rango ("18 a 29") con una expresión regular (`api/R/monitoreo_territorial_cuotas.R:27-32`). La foto del envío escribe `list(sexo, rango_id, rango_edad, n)` y no la forma que anotó el ADR 0125 A1.

El estudio que lo motiva es de jóvenes de 18 a 25 años, por cuotas no probabilísticas, sin selección aleatoria de puntos:

- Lima: tres distritos (Rímac, San Juan de Miraflores, Comas), 200 encuestas cada uno, cuota sexo × condición de estudio (cursa o no cursa estudios superiores), 50 por celda.
- Cusco y San Martín: la cuota vive en la sede (la ciudad), 200 por sede, sexo × condición × lugar de nacimiento (urbano o periurbano), 38 y 12 por celda. El lugar de nacimiento cuenta dónde nació la persona, no dónde se aplica. El ámbito urbano son varios distritos de la ciudad; el periurbano es una lista cerrada de centros poblados con un tope de 10 encuestas por centro.
- El campo va en fichas de 8 encuestas con metas fijas de 2 por celda sexo × condición; la ficha se cierra solo cuando las cuatro celdas llegan a 2. En regiones cada ficha es toda urbana o toda periurbana: 19 fichas urbanas × 2 = 38 y 6 periurbanas × 2 = 12 por celda. Lima usa 25 fichas por distrito.
- La edad es un filtro de elegibilidad, no una dimensión.

Nada de eso se puede expresar hoy: las dimensiones están fijas, la proporción sale siempre del censo (daría 49 y 51 donde la cuota pide 50), Monitoreo empareja por rótulo, ninguna dimensión varía por zona, no existe la sede como agrupador ni la ficha con metas por celda.

## Decisión

1. **Dónde se declara.** Las dimensiones se declaran una sola vez, en la configuración de Hojas de ruta (Ajustes), en `config$dimensiones_cuota` dentro de `hojas_ruta_runs[[fase]]$config`, con `schema = "cuotas_dimensiones_v1"`. Material y Monitoreo las leen solo desde la foto del envío. La Ficha del estudio no las declara (ADR 0123).
2. **Tipos y vocabulario abierto.** Cada dimensión tiene `clave`, `etiqueta`, `tipo` y `niveles` con `{codigo, etiqueta}`:
   - `sexo` (niveles fijos hombre y mujer);
   - `rango_edad` (niveles con `min` y `max` numéricos);
   - `categorica` (niveles que escribe el estudio, de 2 a N).
   El vocabulario es abierto: la pantalla usa frases neutras ("Condición de estudio: cursa"). La edad puede ser filtro (`filtro_edad = {min, max}`) en lugar de dimensión.
3. **Reparto por dimensión.** Cada dimensión declara `reparto`: `censo` (solo sexo y rango de edad), `igual` o `proporciones`. Las proporciones pueden ser globales o declararse por zona o por ciudad (`proporciones_por = {<ciudad o zona>: {nivel: parte}}`). La parte de una celda es la parte censal conjunta de las dimensiones con `censo` por la parte de cada nivel en las demás; el entero de la celda sale con mayor resto y las celdas siempre suman el N de su unidad.
4. **Ámbito de una dimensión.** `aplica_en` acepta ciudades o zonas; sin `aplica_en`, la dimensión rige en todas. Cada unidad publica las dimensiones que la rigen.
5. **Sede.** Una sede agrupa zonas y puede llevar la cuota en lugar de sus zonas (`cuota_en = "sede" | "zona"`). Una sede tiene ámbitos: zonas-distrito (con su número de fichas por distrito, dato editable) y, si corresponde, un área no distrital definida por una lista cerrada de centros poblados con tope por centro (`tope_por_punto`). En Lima la cuota va en cada distrito; en Cusco y San Martín, en la sede.
6. **Fichas.** Cuando el estudio organiza el campo en fichas, Hojas de ruta las arma en Entrega y viajan en el envío: `fichas[] = {ump, sede, zona_o_area, rango_encuestas, metas: [{celda, n}], estrato, area_asignada, tope_por_punto}`. Cada ficha tiene metas fijas por celda; las dimensiones que no van dentro de la ficha (como el lugar de nacimiento) se fijan como estrato de la ficha. Invariante con test: la suma de las fichas reproduce exactamente la cuota de su sede o zona, celda por celda.
7. **Forma del envío.** `zonas[].cuotas[] = {celda: {<clave>: <codigo>, ...}, n}`, más `zonas[].dimensiones`, `sedes[]` y `fichas[]` cuando existen, y el catálogo en `envio$dimensiones`. Los rótulos no viajan en la celda: salen del catálogo. **Sin declaración se escribe exactamente la forma heredada** (`sexo, rango_id, rango_edad, n`) y la huella de los envíos existentes no cambia. Hay un solo lector canónico en R, `hojas_ruta_cuotas_canonicas(envio)`, que convierte la forma heredada; Material y Monitoreo leen solo a través de él.
8. **Variable de la base: la ata Monitoreo.** Monitoreo guarda el mapeo de cada dimensión a su columna en una clave propia y persistible, `monitoreo_territorial_dimensiones` (`schema = "monitoreo_territorial_dimensiones_v1"`, por fase). Hojas nunca ve la base y renombrar una columna no deja desactualizado el envío.
9. **Cruce por código, nunca por rótulo.** La edad se cruza contra `min` y `max`; una categórica, contra el `codigo` del nivel (sin espacios ni mayúsculas). Si la base trae etiquetas en lugar de códigos, Monitoreo no adivina: avisa que la base viene con etiquetas y pide exportarla con los valores. Un valor que no es un nivel declarado va a `sin_celda` con su cuenta y su valor en el aviso. Una dimensión sin variable mapeada publica `efectivas = NA` con `estado_cuota = "sin_variable"`, nunca 0 con "falta".
10. **Fuera del filtro de edad.** El caso fuera del filtro no cuenta en ninguna celda **ni en las efectivas de la zona**; se informa aparte (`fuera_del_filtro`) con su conteo. Esto enmienda el ADR 0126 §4 para los estudios que declaran `filtro_edad`.
11. **Tope por punto.** El consumo del tope por centro poblado se lleva con un identificador por encuesta; si falta, avisa, no cuenta como 0.
12. **Capacidad del `.pulso`.** Cuando una corrida declara dimensiones, el proyecto pide la capacidad `hojas_ruta_cuotas_dimensiones/v1` (`api/R/pulso_version_minima.R`); una app vieja lo abre con candado y no guarda encima.

### Precisiones de Gonzalo (2026-11-15)

- **Efectiva sin edad legible:** no cuenta en la cuota de su zona mientras no tenga edad; se avisa con su conteo por zona o sede para que el equipo la corrija, y entra cuando se corrige ("No cuenta, se avisa").
- **Menores de 18 y filtro declarado:** si el estudio declara un `filtro_edad` que incluye menores (p. ej. 15 a 19), manda el filtro: los de 15 a 17 cuentan. La regla fija de excluir a los menores de 18 rige solo cuando no hay filtro declarado ("Manda el filtro").
- **Rótulo:** el caso fuera del filtro no es un rechazo ni una encuesta "no defendible": se informa como "Fuera del filtro de edad (no elegible)", en una línea propia de lo que no cuenta.

## Consecuencias

- Un estudio vigente sexo × edad no cambia ni un byte de su envío: la vara de identidad es `test-monitoreo-territorial-cuotas.R` sin tocar una aserción y la huella heredada byte a byte.
- Material dibuja la ficha, la hoja de conteo y el Excel desde el catálogo; el rótulo de celda deja de usar "·".
- Monitoreo lee el avance por ficha y por celda: el excedente no suma, una ficha cierra solo con todas sus celdas completas, "Faltan por perfil" y el perfil más atrasado salen por sede y ámbito.
- El modo por UMP no cambia.
- Archivos congelados en la ruta (`hojas_ruta_engine.R`, `monitoreo_engine.R`, `router_monitoreo.R`): solo se reemplaza una llamada por línea, sin crecer.
- Errores nuevos de validación al guardar (422): dimensión inválida, proporciones que no suman 1, `censo` en una categórica, ámbito fuera de Territorio, mapeo de una dimensión que no está en el envío; avisos `W_` que no bloquean.

## Cumplimiento

- Tests por pieza con el caso que los pone rojo: Lima 4 celdas de 50 (rojo si el sexo se reparte por censo), regiones 38 y 12 con fichas puras urbana o periurbana, suma de fichas igual a la cuota, huella heredada sin cambios, valor no declarado con aviso, dimensión sin variable con NA, rango sin dígitos en el rótulo contado por `min` y `max`, caso de 30 años fuera de la zona.
- `make gate-area` del área de Hojas de ruta y de Monitoreo territorial, `make gate-front` de `hojasRuta`, `recopiladores/territorial` y `monitoreo/profiles/territorial`.
- Un proyecto de referencia sintético territorial por cuotas (checklist Z13) armado con este modelo y verificado por `make reference-project-verify`.
