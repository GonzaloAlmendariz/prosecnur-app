# Telefónico con meta única (sin eje de cuota), 2026-11-25

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-25
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido de Gonzalo: el modo telefónico no se ve bien cuando el estudio tiene una sola meta y no tiene cuotas (caso PDM InfoACNUR 2026 Q4, 400 entrevistas sin estratos). Decisión: "Meta única sin eje".

Hoy el estudio tiene que inventar un eje (el canal, con un solo valor) para que Avance muestre algo, y entonces se ven tablas de una fila más su Total, un bloque de Referenciales vacío y tablas "por canal".

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | La configuración declara "meta única" y el motor publica una sola cuota con el objetivo total, con su serie diaria | Motor telefónico (`api/R/monitoreo_telefonico*.R`) | hecho: una fila "Total" con la meta, sin campo nuevo en la config (meta única = objetivo total sin eje); la hoja interna de Sheets dice "Meta del estudio" |
| 2 | Modelo › Cuotas permite elegir "Meta única": solo el objetivo total, sin tabla de categorías | `profiles/telefonico/modelo/` | hecho: opción "Meta única" con confirmación; verificado en ACNURINFO a 1440x1000 y 1024x600 |
| 3 | La barra superior dice "Eje de cuota: Meta única" | `profiles/telefonico/navegacion/barraTelefonica.ts` | hecho: "Eje de cuota: Meta única" |
| 4 | Avance › Cuotas muestra una sola ficha (faltan, barra al cierre, efectivas sobre meta, ritmo al cierre, sin llamar), sin fila duplicada de Total ni Referenciales ni "Listado por X" | `profiles/telefonico/avance/` | hecho: ficha "Avance de la meta" y panel "Listado"; verificado en ACNURINFO |
| 5 | Avance › Ritmo no muestra "Efectivas por X y día" ni "por día y X" en el título | `profiles/telefonico/avance/Ritmo*` | hecho: "Efectivas de la plataforma por día", sin tabla por canal |
| 6 | Control › Barrido no muestra "Listado por cuota" | `profiles/telefonico/control/Barrido*` | hecho: sin "Listado por cuota" |
| 7 | El PDF de avance telefónico dice "Avance" con una sola línea, sin "por canal" ni Total repetido | `api/R/monitoreo_telefonico_report_pdf.R` | hecho: el PDF ya omite la tabla por grupo con un solo grupo; se ven los KPI (1.5 %, 6 de 400) |
| 8 | ACNURINFO.pulso pasa a meta única y se verifica en la app | proyecto del estudio, fuera del repo | hecho: ACNURINFO.pulso sin eje, objetivo 400 |

Notas:
- `api/R/monitoreo_engine.R` y `frontend/src/api/monitoreo.ts` tienen cambios sin commitear de otra sesión: no se tocan.
- Aparte, de antes de este cambio: Control › Barrido a 1024x600 marca "scroll-unreachable" también en ACNUREDP (con eje).
- Aparte (no es de este pedido): en Avance › Ritmo la fecha "24-11-2026" de la hoja se clasifica como "Con año 2020 (fuera del periodo)".
