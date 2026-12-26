// "Rango de valores" en una pregunta numérica (contraste del manual, 2026-12-02): desde y hasta en un solo paso, por
// ejemplo la edad de 18 a 99. Misma forma que "Número de opciones": siempre abierta, con Aplicar, conservando lo demás
// que la restricción exija.

import { useId, useState } from "react";
import { Hash } from "../../../../vendor/lucide-react";
import { PulsoInput } from "../../../../components/PulsoInput";
import { escribirRango, leerRango, mensajeRango, problemaRango, type Rango } from "./rangoModelo";

const numero = (v: string): number | null => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export function RangoEntrada({ constraint, onAplicar }: { constraint: string; onAplicar: (constraint: string, mensaje: string) => void }) {
  const tituloId = useId();
  const vigente = leerRango(constraint).rango;
  const [borrador, setBorrador] = useState<Rango | null>(null);
  const r = borrador ?? vigente;
  const problema = borrador ? problemaRango(r) : null;
  const siguiente = problema || !borrador ? null : escribirRango(constraint, r);
  const cambio = siguiente !== null && siguiente !== constraint.trim();
  return (
    <section className="xfa-bloque" data-testid="rango-valores" aria-labelledby={tituloId}>
      <header className="xfa-bloque__cabeza">
        <span className="xfa-bloque__icono" aria-hidden="true"><Hash /></span>
        <div className="xfa-bloque__titulos">
          <h4 id={tituloId} className="xfa-bloque__titulo">Rango de valores</h4>
        </div>
      </header>
      <div className="xfa-cuantas__frase">
        <span>Entre</span>
        <PulsoInput size="sm" type="number" step="any" aria-label="Desde" className="xfa-cuantas__numero" value={r.desde ?? ""} onChange={(e) => setBorrador({ ...r, desde: numero(e.target.value) })} />
        <span>y</span>
        <PulsoInput size="sm" type="number" step="any" aria-label="Hasta" className="xfa-cuantas__numero" value={r.hasta ?? ""} onChange={(e) => setBorrador({ ...r, hasta: numero(e.target.value) })} />
      </div>
      {problema ? (
        <p className="xfa-bloque__resultado is-aviso" role="status"><span>{problema}</span></p>
      ) : null}
      {cambio ? (
        <div className="xfa-bloque__acciones">
          <button type="button" onClick={() => setBorrador(null)}>Deshacer</button>
          <button type="button" className="pulso-primary" onClick={() => { if (siguiente !== null) { onAplicar(siguiente, mensajeRango(r)); setBorrador(null); } }}>
            Aplicar
          </button>
        </div>
      ) : null}
    </section>
  );
}
