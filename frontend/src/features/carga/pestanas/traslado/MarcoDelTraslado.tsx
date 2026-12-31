import type { ReactNode } from "react";
import { EstadoChip } from "../../../../components/EstadoChip";
import { fechaConHora } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import "./traslado.css";

/** Tarjeta del traslado de Monitoreo a Procesamiento: corte, título, cuántas cuentan, tabla y acciones. */
export function MarcoDelTraslado({ corte, titulo, entran, total, children, pie, acciones }: {
  corte?: string;
  titulo: string;
  entran: number;
  total: number;
  children: ReactNode;
  pie: ReactNode;
  acciones: ReactNode;
}) {
  return (
    <section className="carga-traslado" aria-label={titulo}>
      <header>
        <div>
          {corte ? <span>Corte del {fechaConHora(corte)}</span> : null}
          <h3>{titulo}</h3>
        </div>
        <EstadoChip
          tone={entran > 0 ? "success" : "warn"}
          label={`${formatoConteo(entran)} de ${formatoConteo(total)} cuentan`}
        />
      </header>
      {children}
      <footer>
        <div className="carga-traslado-notas">{pie}</div>
        <div className="carga-traslado-acciones">{acciones}</div>
      </footer>
    </section>
  );
}
