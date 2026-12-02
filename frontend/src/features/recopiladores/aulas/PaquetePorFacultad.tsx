// Revisión › Paquetes: el árbol de carpetas del ZIP "Paquete por facultad" (vista `aulas.revision.paquetes` del
// prototipo v42). Se dibuja desde el plan con la misma regla de carpetas que el motor; cada facultad es un
// `details` y solo la primera llega abierta, así la lista larga (HSVG2026 tiene 15) no empuja el resto de la página.
//
// Contrato de Superficie: el panel es miembro intrínseco de la página de Paquetes; las facultades forman su propio
// grupo intrínseco (cada una mide lo suyo).

import type { CollectionUnit } from "../../../api/recopiladores";
import { Panel } from "../../../components/Panel";
import { Archive, Folder } from "../../../vendor/lucide-react";
import { paquetePorFacultad, type CarpetaDelPaquete } from "./modeloPaquete";
import "./piezasDeAulas.css";

const miles = (n: number) => n.toLocaleString("es-PE");
const fichas = (n: number) => `${miles(n)} ${n === 1 ? "ficha" : "fichas"}`;

function Carpetas({ carpetas }: { carpetas: readonly CarpetaDelPaquete[] }) {
  return (
    <ul className="rec-aul-arbol-carpetas">
      {carpetas.map((c) => (
        <li key={c.nombre}>
          <Folder size={14} aria-hidden />
          <span>{c.nombre}</span>
          <span className="rec-aul-arbol-n">{fichas(c.fichas)}</span>
        </li>
      ))}
    </ul>
  );
}

export function PaquetePorFacultad({ unidades }: { unidades: readonly CollectionUnit[] }) {
  const paquete = paquetePorFacultad(unidades);
  if (!paquete.fichas) return null;
  return (
    <Panel
      className="rec-aul-paquete"
      data-qa-geometry-member
      title={<><Archive size={16} aria-hidden /> Paquete por facultad</>}
      actions={<span className="rec-aul-arbol-total">{fichas(paquete.fichas)}</span>}
    >
      {paquete.separaPorFacultad ? (
        <ul
          className="rec-aul-arbol"
          aria-label="Carpetas del paquete"
          data-qa-geometry-group="material-campo/aulas/revision/paquetes/arbol"
          data-qa-geometry-contract="intrinsic"
        >
          {paquete.facultades.map((f, i) => (
            <li key={f.nombre} data-qa-geometry-member>
              <details open={i === 0}>
                <summary>
                  <Folder size={15} aria-hidden />
                  <strong>{f.nombre}</strong>
                  <span className="rec-aul-arbol-n">{fichas(f.fichas)}</span>
                </summary>
                <Carpetas carpetas={f.carpetas} />
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <Carpetas carpetas={paquete.facultades[0]?.carpetas ?? []} />
      )}
    </Panel>
  );
}
