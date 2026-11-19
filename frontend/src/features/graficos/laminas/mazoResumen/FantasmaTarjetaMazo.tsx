// La réplica de la tarjeta tomada en el mazo, para el `DragOverlay`: su número, su nombre, los públicos, la miniatura y
// la regla en palabras. No es la tarjeta viva (esa pide el conteo al motor y lleva sus botones): es lo que se ve de ella,
// en la misma caja, mientras se lleva.

import { Panel } from "../../../../components/Panel";
import { GripVertical } from "../../../../vendor/lucide-react";
import { ComposicionLamina } from "../../iconos/ComposicionLamina";
import { GlifoGrafico } from "../../iconos/GlifoGrafico";
import { SLIDE_GRAF_SLOTS } from "../../store";
import { listaPublicos, tipoLaminaDeTarjeta, type PropuestaMazo } from "./modeloMazo";

type Props = { numero: number; propuesta: PropuestaMazo; elegida: boolean; miniatura: string | null };

export function FantasmaTarjetaMazo({ numero, propuesta: p, elegida, miniatura }: Props) {
  return (
    <Panel className={`pulso-f6-mazo-tarjeta pulso-f6-mazo-tarjeta-fantasma${elegida ? " is-elegida" : ""}`}>
      <div className="pulso-f6-mazo-tarjeta-cabeza">
        <span className="pulso-f6-mazo-asa" aria-hidden="true"><GripVertical size={14} /></span>
        <span className="pulso-f6-mazo-numero" aria-hidden="true">{numero}</span>
        <span className="pulso-f6-mazo-cabeza-texto">
          <span className="pulso-f6-mazo-tipo-lamina" data-clase-tarjeta={p.claseTarjeta}>{tipoLaminaDeTarjeta(p)}</span>
          <span className="pulso-f6-mazo-tipo">
            <span className="pulso-f6-mazo-tipo-nombre">{p.nombre}</span>
          </span>
          <span className="pulso-f6-mazo-lee">{listaPublicos(p.publicos)}</span>
        </span>
      </div>
      <span className={`pulso-f6-mazo-miniatura${miniatura ? " has-imagen" : ""}`}>
        {miniatura
          ? <img src={miniatura} alt="" decoding="async" />
          : p.graficador
          ? <GlifoGrafico tipo={p.graficador} />
          : <ComposicionLamina tipo={p.tipo} slots={SLIDE_GRAF_SLOTS[p.tipo] ?? []} />}
      </span>
      <span className="pulso-f6-mazo-regla">{p.falta ?? p.reglaEnPalabras}</span>
    </Panel>
  );
}
