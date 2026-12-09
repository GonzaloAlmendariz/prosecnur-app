# Checklist: tipografía, tablas, bordes y diálogos (2026-12-09)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-09
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Fuente: medidas finas de la auditoría estética del 9 dic 2026 (A1 a A18, B1 a B18). Medición: texto cuyo tamaño y peso
coinciden con un rol de `app/tipografia.css`, y tarjetas con radio de token (10, 14, 16, 20), en 12 recorridos a
1440x900. Meta: 80 % del texto en rol y 95 % de tarjetas con radio de token en todos los recorridos.

| N.° | Ítem | Dónde vive | Estado |
|---|---|---|---|
| A1 | Título de pestaña único (18/700) | `components/kit-tab-heading.css` | Lo hace el hilo de identidad (PR 40) |
| A2 | Antetítulo de cabecera en 11/600 | `components/kit-tab-heading.css` | Lo hace el hilo de identidad (PR 40) |
| A3 | Alto y sangría de la cabecera de pestaña | `components/kit-tab-heading.css` | Pendiente: espera el merge del PR 40 |
| A4 | Un solo borde derecho del contenido | módulos | Pendiente |
| A5 | Título de tarjeta en dos niveles | kit y módulos | Pendiente |
| A6 | Cabecera de tabla en el rol antetítulo | `components/kit-table.css` y tablas propias | Pendiente |
| A7 | Fila de tabla de 36 o 48 px | kit y módulos | Pendiente |
| A8 | Nota usada como cuerpo pasa a cuerpo | módulos | Pendiente |
| A9 | Nada por debajo de 10 px ni entre 10 y 11 | módulos | Pendiente |
| A10 | 12 y 12.5 px repartidos en la escala | módulos | Pendiente |
| A11 | Pesos 650 y pares sueltos fuera | módulos | Pendiente |
| A12 | Radios de tarjeta 14, 16 y 10 | módulos | Pendiente |
| A13 | Radios de botón 8, 10 y 999 | módulos | Pendiente |
| A14 | Altos de campo 28 y 36 | módulos | Pendiente |
| A15 | Interruptor único | kit | Pendiente |
| A16 | Zona de clic mínima de 24 px | todos | Pendiente |
| A17 | Contraste mínimo 4.5 | tokens y módulos | Lila de Formularios: hilo de identidad (PR 40). Resto pendiente |
| A18 | Relleno de tarjeta 16 y 12 | módulos | Pendiente |
| B1 | Un solo botón de cierre | `components/Dialog.tsx` | Hecho: la "X en círculo" era la X del kit con el anillo de foco, porque el foco caía en ella al abrir (B2) |
| B2 | Foco inicial al primer campo, no a la X | `components/Dialog.tsx` | Hecho, con prueba (`Dialog.focoInicial.test.tsx`) |
| B3 | Una cabecera de diálogo | `components/Dialog.tsx` | Hecho: recuadro de ícono solo con pasos o en tono aviso o peligro. Decisión consultada a Gonzalo |
| B4 | Pie común | kit y módulos | Pendiente |
| B5 | Paneles laterales de 360, 480 y 720 | `components/Sideover.tsx` | Kit hecho (480 por defecto, `size` sm y lg). Paneles propios pendientes |
| B6 | Un indicador de pasos | `components/PasosDeDialogo.tsx` | Hecho en Anexar columnas, Nuevo filtro y Conectar fuente |
| B7 | Diálogo del alto de su contenido | módulos | Pendiente |
| B8 | Título enfocado sin contorno | Carga, emparejamiento | Pendiente |
| B9 | Margen común de "Lógica SurveyMonkey" | Carga | Pendiente |
| B10 | Popover del kit en "Diferencias de esta lámina" | Gráficos | Pendiente |
| B11 | Títulos de panel en sustantivo | módulos | Pendiente |
| B12 | Primario del diálogo con el tono del módulo | Monitoreo | Del hilo de Monitoreo |
| B13 | Confirmación destructiva común | kit | Pendiente |
| B14 | Cierre en "Campañas hermanas" | Material | Pendiente |
| B15 | Pasos y foco de "Conectar fuente" | Monitoreo | Hecho: indicador del kit, X del kit y anillo de foco común separado del campo |
| B16 | "Revisar la publicación cliente" | Monitoreo | Pendiente |
| B17 | Direcciones de panel que no abren nada | Material y Monitoreo | De los hilos de Material y Monitoreo |
| B18 | Interruptores de "Variables de los contactos" | Material | Pendiente |
