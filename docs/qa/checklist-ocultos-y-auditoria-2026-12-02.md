# Checklist: campos ocultos y campos de auditoría (2026-12-02)

Tipo: Checklist de pedido con varias indicaciones
Estado: Vigente
Fecha: 2026-12-02
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido de Gonzalo sobre el Editor de formularios: un campo oculto no debe quedar como "Campo oculto" a secas; los ocultos útiles se crean desde cero y se interpretan; inicio, fin y otros controles se agrupan como campos de auditoría.

Decisiones de Gonzalo (2026-12-02):

- Se crean desde "Añadir pieza" los cuatro: token del enlace personal, público del enlace, valor fijo e identificador de la unidad.
- Con un oculto que ya viene en el XLSForm, lo elige el analista. Mientras no elija, queda como "Campo oculto".
- Inicio, fin y la georreferenciación al abrir forman el grupo "Campos de auditoría", con ficha que los explique, duración calculada y aviso si falta uno del par.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Qué guarda un oculto: columna `pulso_oculto` (token, publico, fijo, unidad), que no viaja a Kobo | `ocultos/modeloOcultos.ts`; el export quita `pulso_*` (`.xlsform_editor_app_only_cols`) | hecho |
| 2 | Ficha del oculto: selector "Tipo de campo oculto" y la explicación de cada uno | `ocultos/FichaOculto.tsx` | hecho |
| 3 | Token: aviso si está dentro de una sección (el enlace no lo alcanza, ADR 0150) | ficha del oculto | hecho |
| 4 | Público: valores que el formulario usa en condiciones y dónde | ficha del oculto | hecho |
| 5 | Valor fijo: el valor se escribe en `default` | ficha del oculto | hecho |
| 6 | Identificador de la unidad: aviso si está dentro de una sección | ficha del oculto | hecho |
| 7 | Alta desde cero de los cuatro, al comienzo del formulario y fuera de secciones | `state/metadatos.ts`, `outline/tiposInsertables.ts` | hecho |
| 8 | Menú: familia "Campos ocultos" y "Datos automáticos" pasa a "Campos de auditoría" | `shell/familiasAlta.ts` | hecho |
| 9 | Georreferenciación al abrir (`start-geopoint`) en el alta | `outline/tiposInsertables.ts` | hecho |
| 10 | Ficha de auditoría: qué registra cada campo | `ocultos/FichaAuditoria.tsx` | hecho |
| 11 | Duración calculada en minutos con inicio y fin | `ocultos/modeloAuditoria.ts` | hecho |
| 12 | Aviso si hay inicio sin fin o fin sin inicio | ficha de auditoría | hecho |

Comprobación (2026-12-02): pruebas en `ocultos/ocultos.test.tsx` y `canvas/ficha/fichaInteraccion.test.ts`; vista en pantalla con la Encuesta de medios de la DCI:

- `publico` marcado como "Público del enlace", que es como se nombra en la Estructura.
- "Token del enlace personal" creado desde el menú.
- Inicio agregado, con el aviso "Falta el fin"; "Agregar el fin" y "Agregar la duración en minutos" crean `end` y `duracion_min`.

Decisiones tomadas en el loop sin consultas (2026-12-02):

- Un campo oculto no cuenta como pregunta en la cabecera ni en el Resumen, igual que un campo de auditoría: no se le pregunta a nadie. La prueba está en `ocultos/ocultos.test.tsx` ("conteo de preguntas").
- Un oculto importado con el código `t` o `publico` se marca con su tipo solo si el analista lo elige o lo pide desde el menú; nunca se deduce solo.
