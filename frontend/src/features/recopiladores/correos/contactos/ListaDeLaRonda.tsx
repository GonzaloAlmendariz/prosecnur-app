// Contactos sin lista en una ronda posterior: propone la de quienes no respondieron, con quiénes quedan fuera y el
// corte que se leyó. Importar un archivo sigue disponible, y en la primera ronda es la única forma.

import { useEffect, useState, type ReactNode } from "react";

import { apiListaDeLaRonda, type ListaDeLaRonda as Oferta } from "../../../../api/mailRonda";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { PulsoButton } from "../../../../components/PulsoButton";
import { fechaCorta } from "../../../../lib/formatoFecha";
import { cifrasDeLaRonda } from "./modeloRonda";

type Props = {
  campaignId: string;
  ocupado: boolean;
  error: string | null;
  onUsar: () => void;
  /** El botón que importa un archivo. */
  importar: ReactNode;
  /** Lo que se muestra cuando no hay una lista que proponer. */
  sinOferta: ReactNode;
};

export function ListaDeLaRonda({ campaignId, ocupado, error, onUsar, importar, sinOferta }: Props) {
  const [oferta, setOferta] = useState<Oferta | null>(null);
  useEffect(() => {
    const c = new AbortController();
    setOferta(null);
    apiListaDeLaRonda(campaignId, c.signal)
      .then((o) => { if (!c.signal.aborted) setOferta(o); })
      .catch(() => { if (!c.signal.aborted) setOferta({ disponible: false, motivo: "" }); });
    return () => c.abort();
  }, [campaignId]);

  if (!oferta) return <CargaDeBloque label="Leyendo quién respondió en las rondas anteriores" />;
  if (!oferta.disponible || oferta.entran === 0) return <>{sinOferta}</>;
  const { titulo, fuera } = cifrasDeLaRonda(oferta);
  return (
    <section className="rec-contactos-enlace rec-lista-ronda" aria-labelledby="rec-lista-ronda-titulo" data-testid="contactos-lista-ronda">
      <h2 id="rec-lista-ronda-titulo" className="rec-contactos-titulo">Lista de la ronda</h2>
      <p className="rec-lista-ronda-cifra">{titulo}</p>
      {fuera ? <p className="rec-contactos-nota">{fuera}</p> : null}
      <p className="rec-contactos-nota">
        {`Origen: ${oferta.origen.charAt(0).toLocaleLowerCase("es")}${oferta.origen.slice(1)}${oferta.corte ? `, con el corte de Monitoreo del ${fechaCorta(oferta.corte)}` : ""}.`}
      </p>
      <span className="rec-lista-botones">
        <PulsoButton variant="primary" size="sm" disabled={ocupado} onClick={onUsar}>Usar esta lista</PulsoButton>
        {importar}
      </span>
      {error ? <p className="rec-contactos-error" role="alert">{error}</p> : null}
    </section>
  );
}
