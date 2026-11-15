# ADR 0149: La manzana es la ficha de un encuestador y el reemplazo la sustituye

Estado: Aceptado
Fecha: 2026-11-15
Autoridad: Gonzalo dictó la regla el 2026-11-15 ("una manzana es el recorrido que hace una persona… los reemplazos están hechos… para decir, en caso no puedas ir a esta manzana, vas a su reemplazo… en vez del original, tiene que estar el reemplazo") y respondió las seis decisiones de la auditoría (checklist `docs/qa/checklist-zonas-monitoreo-territorial-2026-11-15.md`, ítem Z24).
Relacionados: ADR 0114 §5 (activación de reemplazo), ADR 0116, ADR 0118 (envío a Material), ADR 0024 (subsanaciones), ADR 0125, ADR 0147 (fichas en cuotas).

## Contexto

En territorial, una manzana (UMP) es una ficha: el recorrido de un solo encuestador. Se le asignan manzanas y él mismo devuelve cada una completa, con sus cuotas. El reemplazo existe para cuando no se puede ir a la titular: la sustituye, no la completa. En la vista de resultados por manzana, si no se fue a la titular y sí a su reemplazo, aparece el reemplazo en su lugar.

La auditoría del 2026-11-15 sobre el proyecto de referencia acnur_acg (150 UMP, 150 reemplazos, 1 283 casos válidos) encontró que la app no expresa esa regla:

- el reemplazo se agrupa con su titular por número de hoja y no por `titular_id_manzana` (17 reemplazos de Chorrillos corridos una UMP; `api/R/monitoreo_engine.R:10823-10828`);
- la hoja del cliente muestra 14 UMP sustituidas con la titular en 0/8 o casi, sin el reemplazo trabajado (`:30600`);
- la bandeja pide cerrar titulares sustituidas cuyo reemplazo ya se completó (`api/R/monitoreo_territorial_cifras.R:164-169`);
- la manzana en uso se infiere por un ranking de estados y no por una declaración (`:10833,10849`);
- los casos de la manzana fuera de uso salen de la UMP sin aviso (13 casos en acnur_acg);
- la manzana se atribuye a quien llenó el último caso y no al encuestador asignado (Avance › UMPs, Faltante, Equipo, Planificado, Reportes UMP);
- las subsanaciones miden déficits y toman casos de manzanas fuera de uso (17 de 19 déficits);
- Control › Recorrido une los GPS de la jornada con una línea que cruza de una manzana a otra.

## Decisión

1. **Pareja titular ↔ reemplazo por identificador.** El reemplazo se agrupa con su titular por `titular_id_manzana`, nunca por número de hoja ni por posición. Un reemplazo sin `titular_id_manzana` avisa; no se agrupa en silencio.
2. **Quién decide la sustitución: lo declarado manda.** La sustitución la declara coordinación (el "¿Se reemplaza?" del registro, que ya se lee, o una activación con motivo en Monitoreo, ADR 0114 §5). Esa declaración debe ser intuitiva de hacer y notificarse con claridad. Sin declaración, se infiere de los datos con una regla explícita (titular sin casos y reemplazo con casos) y se avisa cuando lo inferido y lo declarado no coinciden.
3. **Manzana en uso en los resultados.** Toda vista por manzana (Avance › UMPs, Faltante y Mapa, hoja del cliente, bandeja, PDF) muestra una fila por UMP con la manzana en uso; si es el reemplazo, sus cifras con el rótulo "Reemplazo". La titular sustituida no aparece como incompleta.
4. **Casos en la titular y en su reemplazo.** Pueden sumar a la UMP, pero se avisa y se consulta a coordinación, que decide para los casos de la manzana fuera de uso entre: descartarlos, reservarlos para subsanación (no suman a la UMP) o complementar la manzana en uso. Mientras no se decide, suman con el aviso a la vista.
5. **Encuestador.** La manzana se atribuye al encuestador asignado en Material; lo observado (quién llenó cada caso) se muestra aparte ("Llegaron: …"). Un reemplazo hereda al encuestador de su titular; si se le asigna otro, Material y Monitoreo avisan. Las cuentas de UMP por encuestador cuentan rutas asignadas, no manzanas tocadas ni reservas sin uso.
6. **Fichas en cuotas.** Una ficha es de un solo encuestador; una segunda persona en la misma ficha produce un aviso en Material y en Monitoreo (no se descarta en silencio). La excepción de varias personas queda para zonas o sedes sin fichas.
7. **Subsanaciones.** El déficit se mide solo en la manzana en uso de cada UMP. Los casos que coordinación reservó para subsanación (punto 4) pueden servir de origen, con aviso.
8. **GPS de la jornada.** Control › Recorrido pasa a ser "GPS de la jornada": sin una línea que una formularios de manzanas distintas. Como cada encuesta registra la UMP que se está llenando (con errores posibles), el GPS se agrupa por la UMP reportada: el recorrido se dibuja dentro de cada UMP y los casos cuya UMP reportada no calza con su manzana asignada o con su posición se señalan.

## Consecuencias

- Cambia lo que ve el cliente: las UMP sustituidas muestran el reemplazo trabajado.
- Cambian las cifras de la bandeja, de Equipo y de Planificado por encuestador (dejan de contar reservas y manzanas compartidas como propias).
- La subsanación deja de compensar titulares ya sustituidas.
- Se agrega la declaración de sustitución y la consulta de casos en ambas manzanas como acciones de coordinación en Monitoreo.

## Cumplimiento

Tests con el caso que los pone rojo, tomados de acnur_acg o del proyecto sintético `territorial_cuotas`: reemplazo con hoja corrida agrupado con su titular por identificador; hoja del cliente con titular en 0 y reemplazo 8/8 mostrando el reemplazo; bandeja sin titular sustituida como incompleta; suma de UMP por encuestador igual a las rutas asignadas; segunda persona en una ficha con aviso; casos en ambas manzanas con aviso y consulta; GPS agrupado por UMP reportada.
