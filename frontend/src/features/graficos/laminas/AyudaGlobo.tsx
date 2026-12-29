// El «?» junto a un ajuste de la tarjeta del gráfico. Antes era sólo un `title` nativo, que tarda en salir y en la app
// de escritorio a veces ni aparece («los signos de interrogación no están funcionando»). Ahora es un botón y el globo
// se abre SÓLO con clic (Gonzalo: «debe ser sólo al click»); se cierra con otro clic, con Escape o al hacer clic fuera.
// ADR 0135 §8: es el único lugar de la ayuda de un control (no hay párrafo debajo). Con `id`, el control lo nombra en su
// `aria-describedby` y el lector lo anuncia aunque el globo esté cerrado.

import { useId, useState } from "react";
import { HelpCircle } from "../../../vendor/lucide-react";
// Sus estilos (.pulso-f6-ayuda*) viven en la hoja de la tarjeta; el globo también sale fuera de ella (barra extra de un
// bloque de la multiapilada), así que la trae consigo.
import "./datosGrafico.css";

export function AyudaGlobo({ rotulo, detalle, id: idPropio }: { rotulo: string; detalle: string; id?: string }) {
  const idAuto = useId();
  const id = idPropio ?? idAuto;
  const [fijo, setFijo] = useState(false);
  if (!detalle) return null;
  return (
    <span className={fijo ? "pulso-f6-ayuda is-abierta" : "pulso-f6-ayuda"}>
      <button
        type="button"
        className="pulso-f6-ayuda-boton"
        aria-label={`Qué es “${rotulo}”`}
        aria-describedby={id}
        aria-expanded={fijo}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setFijo((v) => !v); }}
        onBlur={() => setFijo(false)}
        onKeyDown={(e) => {
          // Con el globo abierto, Escape cierra solo el globo: quien escucha detrás (la edición de la lámina) lo ve atendido.
          if (e.key === "Escape" && fijo) { e.preventDefault(); e.stopPropagation(); setFijo(false); }
        }}
      >
        <HelpCircle size={13} aria-hidden="true" />
      </button>
      <span id={id} role="tooltip" className="pulso-f6-ayuda-globo">{detalle}</span>
    </span>
  );
}
