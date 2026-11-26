# Checklist: avance por segmento en Monitoreo de acreditación (2026-11-24)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-24
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido: seguir el avance de campo por segmentos de control dentro de cada público (Acreditación Institucional PUCP
2026, pedido de la DAA), operable desde la app y entregable en PDF y Excel. Maqueta del resultado: el Excel
"Avance por segmentos 24 NOV.xlsx" armado a mano con un script R.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Docentes por departamento académico | Corte "Docentes Campus, Departamento académico", columna del marco | Hecho. 15 departamentos; cuadra con el avance por público (643 completas, 57 parciales) |
| 2 | Administrativos por familia de puestos y por unidad | Cortes "Familia" (7) y "Unidad" (412 valores: 171 publicados más "Otras unidades") | Hecho |
| 3 | Egresados de pregrado por año de egreso y por unidad académica | Cortes "Cohorte" (4) y "Unidad académica" (13) | Hecho |
| 4 | Egresados de posgrado por ciclo de egreso | Cortes "Ciclo de egreso" en Campus y en CENTRUM (2 cada uno) | Hecho |
| 5 | Marco, completas, parciales, sin respuesta y % de completas por segmento | `monitoreo_segmentos_tabla()` en `api/R/monitoreo_acreditacion_segmentos.R` | Hecho. Sin respuesta = marco menos completas menos parciales (incluye los rechazos de plataforma) |
| 6 | Vista en Monitoreo, enlazable, donde se eligen público y corte | Avance › Por segmento (`pestana=segmentos`, `foco=<corte>`), `avance/PorSegmento.tsx` | Hecho |
| 7 | Rápida: medir el tiempo antes y después | Estado por persona guardado con el corte (`estado_marco`) | Ver "Tiempos" abajo |
| 8 | PDF de avance con los cortes como sección opcional, elegibles por público | `monitoreo_acreditacion_client_report_pdf()` + `monitoreo_acreditacion_segmentos_salidas.R`; Salidas › PDF de avance, interruptor por público | Hecho. Render leído página por página |
| 9 | Excel con tablas filtrables: una hoja por corte y "Todos los cortes" | `monitoreo_segmentos_xlsx()`; botón Excel en la vista y en Salidas | Hecho. Hoja "Avance por público" más una por corte y la larga; cada una es tabla de Excel con filtro |
| 10 | Unidades con menos de 5 personas agrupadas en "Otras unidades"; sin detalle por persona | Regla en `monitoreo_segmentos_tabla()`; el estado por persona no sale al navegador (`.monitoreo_sin_estado_marco`) | Hecho. Si el grupo no llega a 5, se le suma la categoría publicable más chica |
| 11 | Las variables de corte salen de las columnas del marco; nada codificado para la PUCP | `monitoreo_segmentos_columnas()`: toda columna del marco con 2 a 600 valores que no sea identificador | Hecho. Los cortes se guardan en el `.pulso` (`monitoreo_segmentos`) |

## Tiempos

- Antes: un corte nuevo exigía declararlo en Modelo › Cuotas y esperar el siguiente corte. Armar el corte de avance
  tarda 335 s con este estudio (`build_ms` guardado en el `.pulso`), y abrir Monitoreo registró 318.6 s de warm start
  el 23/11. El cruce por persona que hay debajo tarda 3.6 min medido aparte.
- Después, con el estado por persona ya en el corte: la respuesta completa de la vista (unión con el marco, columnas
  candidatas de los 9 públicos y las 7 tablas) tarda entre 0.7 y 1.9 s; con el marco ya en memoria, las 7 tablas salen en
  0.07 s. Agregar o cambiar un corte no rehace el cruce. Medido en R sobre el corte del 24/11, 09:08.
- Con el `.pulso` real (copia con el estado guardado), la pila de QA abrió la vista lista en las 6 capturas.
- Costo nuevo: calcular el estado por persona suma 25 s al armado del corte.
- Un `.pulso` guardado antes de este cambio rearma el corte una vez al abrirlo (sube la versión de la caché de
  acreditación, `monitoreo_acreditacion_report_cache_v3`); desde que se guarda de nuevo, el estado viaja en él.

## Pendiente o por decidir

| # | Tema | Estado |
|---|---|---|
| 12 | Tabla de equivalencias de unidades de Administrativos (nivel, dependencia, nombre legible) | Bloqueado: necesita decisión. Comprobado el 24/11: la columna "Unidad como viene en la base" del archivo de equivalencias cubre las 412 unidades del marco, pero 8 nombres ("ADMINISTRACIÓN", "COMUNICACIONES", "DECANATO", "DIRECCIÓN", "DIRECCIÓN DE ESTUDIOS", "JEFATURA" y las dos "SECRETARÍA ACADÉMICA") van a dependencias distintas según el código de unidad. El marco de Monitoreo solo trae Token como llave por persona: no trae el código de la persona ni el de su unidad (columnas no vacías: Token, Sede, Sexo, Familia, Puesto, Tipo de contrato, Unidad). Cruzar por el texto asignaría mal esas 8 |
| 13 | Los 25 s del estado por persona | Se pueden bajar vectorizando el emparejamiento con el cruce (`.monitoreo_marco_estado_unidad`) |
| 14 | 7 fallas de `test-monitoreo-engine.R` en la clasificación de duraciones de territorial | Ajeno a este cambio: fallan igual sobre el código de HEAD (comprobado corriendo ese test en una copia de HEAD) |
