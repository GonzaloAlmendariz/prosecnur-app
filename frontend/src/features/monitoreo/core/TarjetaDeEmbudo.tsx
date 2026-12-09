import { formatoConteo } from "../../../lib/formatoNumero";
import "./tarjetaDeEmbudo.css";

export type TramoDeEmbudo = { clave: string; valor: number };

/**
 * Una cifra del embudo del Barrido: rótulo, valor, barra por tramos sobre una
 * base y una nota. La usan Telefónico y Multiactor para que el Barrido se lea
 * igual en los dos perfiles (N23).
 */
export function TarjetaDeEmbudo({ rotulo, valor, base, tramos, nota, notaTitulo }: {
  rotulo: string;
  valor: number;
  base: number;
  tramos: TramoDeEmbudo[];
  nota: string;
  /** Lo que la nota no dice en la tarjeta: va en su tooltip. */
  notaTitulo?: string;
}) {
  return (
    <div className="mon-embudo-tarjeta" data-qa-geometry-member>
      <span className="mon-embudo-tarjeta-rotulo">{rotulo}</span>
      <strong className="is-num">{formatoConteo(valor)}</strong>
      <span className="mon-embudo-tarjeta-barra" aria-hidden="true">
        {tramos.map((tramo) => (
          <i key={tramo.clave} className={`is-${tramo.clave}`} style={{ width: `${base > 0 ? Math.min(100, (tramo.valor / base) * 100) : 0}%` }} />
        ))}
      </span>
      <span className="mon-embudo-tarjeta-nota" title={notaTitulo}>{nota}</span>
    </div>
  );
}
