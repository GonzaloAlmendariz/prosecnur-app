import { Fragment, type ReactNode } from "react";
import { ChevronRight, Hash, type LucideIcon } from "lucide-react";

import { Panel } from "../../../components/Panel";
import type { CifraBanda } from "./bandaDisenoModelo";
import "./mesa.css";
import "./movimiento.css";
import "./mesaFranja.css";

/**
 * Banda "Diseño vigente", fuera de la mesa como en la maqueta (3.6): una línea
 * con la cadena del diseño y, debajo, una franja unida de tarjetas con ícono y
 * separadores (la geometría de la banda de aulas). Sólo publica lo que ya
 * existe; una cifra sin dato dice "—" y su detalle dice por qué.
 *
 * Columnas por rol y viewport, nunca por cuántas cifras llegan sueltas (C2):
 * seis cifras van en 3 columnas y en 6 desde 1360 px; ocho (Selección), en 4.
 */
export function BandaDiseno({
  grupo,
  cadena,
  cifras,
  iconos = {},
  children,
}: {
  /** Nombre del grupo de geometría (C1). */
  grupo: string;
  cadena: readonly string[];
  cifras: readonly CifraBanda[];
  /** Ícono de cada cifra por su clave. */
  iconos?: Readonly<Record<string, LucideIcon>>;
  children?: ReactNode;
}) {
  return (
    <section
      className="cmg-franja"
      aria-labelledby="cmg-banda-titulo"
      data-qa-geometry-group={grupo}
      data-qa-geometry-contract="intrinsic"
    >
      <div className="cmg-franja-linea" data-qa-geometry-member>
        {/* Rótulo de la franja, no un encabezado: la sección abre con su H2 en la barra "Siguiente" y un H3 antes
            del H2 saltaba de nivel. */}
        <span id="cmg-banda-titulo" className="cmg-franja-titulo">Diseño vigente</span>
        <p className="cmg-franja-cadena">
          {cadena.map((paso, i) => (
            <Fragment key={`${i}-${paso}`}>
              {i > 0 && <ChevronRight size={12} aria-hidden="true" className="cmg-franja-flecha" />}
              {i > 0 && <span className="pulso-sr-only">, </span>}
              <span>{paso}</span>
            </Fragment>
          ))}
        </p>
      </div>
      {/* La cascada va a las celdas (movimiento.css), no a este contenedor. */}
      <Panel noPadding className="cmg-franja-marco" data-qa-geometry-member>
      <ul
        className="cmg-franja-cifras"
        data-cuantas={cifras.length}
        aria-label="Cifras del diseño vigente"
        data-qa-geometry-group={`${grupo}-cifras`}
        data-qa-geometry-contract="equal"
      >
        {cifras.map((c) => {
          const Icono = iconos[c.clave] ?? Hash;
          return (
            <li
              key={c.clave}
              className="cmg-franja-cifra"
              data-clave={c.clave}
              data-tono={c.tono}
              data-hero={c.hero || undefined}
              data-qa-geometry-member
            >
              <span className="cmg-franja-icono" aria-hidden="true"><Icono size={15} /></span>
              <span className="cmg-franja-copia">
                <small>{c.label}</small>
                <strong>{c.value}</strong>
                {c.detalle && <span title={c.detalle}>{c.detalle}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      </Panel>
      {children}
    </section>
  );
}
