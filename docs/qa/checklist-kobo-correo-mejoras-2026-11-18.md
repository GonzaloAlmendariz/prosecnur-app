# Checklist: mejoras de Kobo en campañas de correo (2026-11-18)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-18
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido de Gonzalo, sobre el ADR 0150: "Chequeo en Contactos" y "Campo t desde Formularios".

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Al elegir el formulario de Kobo en Contactos › Enlace personal, decir en ese momento si tiene el campo oculto y si acepta respuestas sin iniciar sesión (hoy solo se ve en Envíos o después de generar) | Backend: `api/R/collection_mail_kobo.R` (`collection_mail_kobo_form_check`, reusa `.cmail_kobo_veredicto`), ruta GET `mail-contacts/kobo-form-check` en `router_recopiladores.R`. Frontend: `correos/contactos/EnlaceDeEncuesta.tsx` y `src/api/mailContactos.ts` | Pendiente |
| 2 | El editor de Formularios agrega el campo `t` oculto (punto 6 del ADR 0150) | `xlsformEditor/ajustes/` (modelo y vista nuevos, junto a Calidad de campo), montado en `canvas/ficha/FichaAjustes.tsx` | Pendiente |

## Notas

- Ítem 2: el editor no tiene la idea de "encuesta por correo". El interruptor nuevo es esa marca: encenderlo escribe una fila `hidden` llamada `t` tras los automáticos del principio, fuera de grupos, que es lo que pide el chequeo del ADR 0150 §4. Comprobado con `grep -rn correo` en `frontend/src/features/xlsformEditor`: solo aparece en reglas de texto (validar correos) y en campañas complementarias.
- Ítem 2: el nombre es siempre `t`, el valor por defecto de la campaña. Si la campaña declara otro nombre, el chequeo de Contactos (ítem 1) lo dice.
