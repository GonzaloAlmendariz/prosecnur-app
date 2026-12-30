// El «?» junto a un ajuste de la tarjeta del gráfico. Antes era sólo un `title` nativo, que tarda en salir y en la app
// de escritorio a veces ni aparece («los signos de interrogación no están funcionando»). Ahora es un botón y el globo
// se abre SÓLO con clic (Gonzalo: «debe ser sólo al click»); se cierra con otro clic, con Escape o al hacer clic fuera.
// ADR 0135 §8: es el único lugar de la ayuda de un control (no hay párrafo debajo). Con `id`, el control lo nombra en su
// `aria-describedby` y el lector lo anuncia aunque el globo esté cerrado.

import { useId, useState, type CSSProperties } from "react";
import { HelpCircle } from "../../../vendor/lucide-react";
// Sus estilos (.pulso-f6-ayuda*) viven en la hoja de la tarjeta; el globo también sale fuera de ella (barra extra de un
// bloque de la multiapilada), así que la trae consigo.
import "./datosGrafico.css";

const ANCHO = 260;

/**
 * Dónde se abre: bajo el "?" sin salir de la ventana, o encima si abajo no cabe. Va fijo a la ventana porque la cabecera
 * del panel recorta lo que se le sale, y ahí el globo quedaba abierto sin verse.
 */
export function lugarDelGlobo(b: { left: number; top: number; bottom: number }, alto: number, vw: number, vh: number): CSSProperties {
  const left = Math.max(8, Math.min(b.left - 8, vw - ANCHO - 8)), abajo = b.bottom + 6 + alto <= vh - 8;
  return { position: "fixed", left, top: abajo ? b.bottom + 6 : Math.max(8, b.top - 6 - alto) };
}

export function AyudaGlobo({ rotulo, detalle, id: idPropio }: { rotulo: string; detalle: string; id?: string }) {
  const idAuto = useId();
  const id = idPropio ?? idAuto;
  const [fijo, setFijo] = useState(false);
  const [lugar, setLugar] = useState<CSSProperties>();
  if (!detalle) return null;
  return (
    <span className={fijo ? "pulso-f6-ayuda is-abierta" : "pulso-f6-ayuda"}>
      <button
        type="button"
        className="pulso-f6-ayuda-boton"
        aria-label={`Qué es "${rotulo}"`}
        aria-describedby={id}
        aria-expanded={fijo}
        onClick={(e) => { e.preventDefault(); e.stopPropagation();
          const largo = Math.ceil(detalle.length / 34) + (detalle.match(/\n/g)?.length ?? 0) + 1;
          setLugar(lugarDelGlobo(e.currentTarget.getBoundingClientRect(), largo * 21 + 18, window.innerWidth, window.innerHeight));
          setFijo((v) => !v);
        }}
        onBlur={() => setFijo(false)}
        onKeyDown={(e) => {
          // Con el globo abierto, Escape cierra solo el globo: quien escucha detrás (la edición de la lámina) lo ve atendido.
          if (e.key === "Escape" && fijo) { e.preventDefault(); e.stopPropagation(); setFijo(false); }
        }}
      >
        <HelpCircle size={13} aria-hidden="true" />
      </button>
      <span id={id} role="tooltip" className="pulso-f6-ayuda-globo" style={fijo ? lugar : undefined}>{detalle}</span>
    </span>
  );
}

/** Un nombre con su "?", que no queda solo en otro renglón: baja con la última palabra. */
export function NombreConAyuda({ nombre, rotulo, detalle }: { nombre: string; rotulo: string; detalle: string }) {
  if (!detalle) return <>{nombre}</>;
  const corte = nombre.lastIndexOf(" ") + 1;
  return <>{nombre.slice(0, corte)}<span className="pulso-f6-ayuda-ultima">{nombre.slice(corte)}<AyudaGlobo rotulo={rotulo} detalle={detalle} /></span></>;
}
