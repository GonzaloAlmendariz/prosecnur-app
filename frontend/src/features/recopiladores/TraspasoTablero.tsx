// Aulas › Entrega: el recibo pendiente enseña lo que va a llevar en vez de un hueco. El
// recorrido del traspaso que vivía aquí lo reemplazó la tabla común de los tres tipos
// (campanas/TraspasoAMonitoreo.tsx, ADR 0155 §3).

import "./styles/traspasoTablero.css";

/** Antes de entregar: el recibo que se va a firmar, con sus campos todavía por llenar. */
export function ReciboPendiente({ motivo }: { motivo: string }) {
  return (
    <article className="rec-tras-recibo" role="status">
      <header>
        <strong>Aún no se entrega a Monitoreo</strong>
        <span>{motivo}</span>
      </header>
      <dl>
        {["Fecha", "Revisión", "Plan", "Accesos"].map((campo) => (
          <div key={campo}>
            <dt>{campo}</dt>
            <dd>al entregar</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
