// Material de campo > Correo > Origen > Reglas > Siempre reciben (ADR 0155 §5, prototipo v42).
//
// Personas que reciben todos los envíos aunque hayan respondido. Se escriben con su código o su correo; la app las
// busca en la lista por identificador y dice cuáles no encontró y cuáles calzan con más de una persona, en lugar de
// descartarlas en silencio. "Quién respondió" no les pone la etiqueta "Respondió" ni las archiva.

import { useEffect, useId, useState } from "react";

import type { CambioDeReglas, ReglasDeCampana } from "../../../api/mailReglas";
import { EstadoChip } from "../../../components/EstadoChip";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { formatoConteoDe } from "../../../lib/formatoNumero";

type Props = {
  reglas: ReglasDeCampana;
  ocupado: boolean;
  onGuardar: (cambio: CambioDeReglas) => void;
};

export function ReglaSiempreReciben({ reglas, ocupado, onGuardar }: Props) {
  const id = useId();
  const s = reglas.siempre;
  const guardado = s.entradas.join(", ");
  const [texto, setTexto] = useState(guardado);
  useEffect(() => { setTexto(guardado); }, [guardado]);
  const cambiado = texto.trim() !== guardado;
  const sinLista = !reglas.contactos;

  return (
    <section className="rec-reg-regla" data-qa-geometry-member aria-labelledby={`${id}-t`}>
      <div className="rec-reg-cabeza">
        <h4 id={`${id}-t`}>Siempre reciben</h4>
        <span className="rec-reg-acciones">
          {s.activo ? <EstadoChip label={formatoConteoDe(s.personas, "persona")} tone={s.personas > 0 ? "success" : "neutral"} /> : null}
          <PulsoSwitch
          size="sm"
          checked={s.activo}
          disabled={ocupado || sinLista}
          onCheckedChange={(v) => onGuardar({ siempre_activo: v })}
          ariaLabel="Aplicar Siempre reciben"
          />
        </span>
      </div>
      <p className="rec-reg-nota">
        {sinLista
          ? "Se activa cuando la campaña tiene su lista de contactos."
          : "Reciben todos los envíos aunque hayan respondido: no se les pone la etiqueta \"Respondió\" ni se archivan."}
      </p>
      {s.activo ? (
        <div className="rec-reg-cuerpo">
          <label className="rec-reg-campo" htmlFor={`${id}-e`}>
            <span>Códigos o correos, separados por coma</span>
            <PulsoTextarea id={`${id}-e`} size="sm" lineas={2} lineasMaximas={5} value={texto} disabled={ocupado} onChange={(e) => setTexto(e.target.value)} />
          </label>
          <div className="rec-reg-acciones">
            <PulsoButton variant="secondary" size="sm" disabled={ocupado || !cambiado} onClick={() => onGuardar({ siempre: texto })}>
              Guardar la lista
            </PulsoButton>
          </div>
          {s.no_encontradas.length ? (
            <p className="rec-reg-aviso" role="status">
              No están en la lista de la campaña, así que no se aplican: {s.no_encontradas.join(", ")}.
            </p>
          ) : null}
          {s.ambiguas.length ? (
            <p className="rec-reg-aviso" role="status">
              Calzan con más de una persona, así que no se aplican (usa el correo): {s.ambiguas.join(", ")}.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
