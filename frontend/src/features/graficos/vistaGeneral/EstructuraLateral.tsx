// Capítulos del mosaico (I4 del rediseño, 2026-10-14; GI3, 19-12): bajo la cabecera de la estructura, cada bloque y
// capítulo con su número, cuántas láminas tiene y un punto si alguna pide atención; un clic lleva al capítulo dentro del
// cuerpo. Bajo 1280 px de ancho la columna se oculta (el CSS lo decide): los capítulos ya ocupan todo el ancho.

import type { EstadoTarjeta } from "./estadoTarjetas";
import type { FilaVistaGeneral } from "./modeloVistaGeneral";
import { formatoConteo } from "../../../lib/formatoNumero";

type Props = {
  filas: readonly FilaVistaGeneral[];
  estados: ReadonlyMap<string, EstadoTarjeta>;
  onIr: (filaId: string) => void;
  /** El capítulo que se está leyendo en el cuerpo (se marca como la ubicación actual). */
  actual?: string | null;
  /** Con un filtro puesto, los capítulos sin ninguna lámina que lo pase (se atenúan, como sus tarjetas). */
  sinCoincidencias?: ReadonlySet<string>;
};

export function EstructuraLateral({ filas, estados, onIr, actual = null, sinCoincidencias }: Props) {
  return (
    <nav className="pulso-f6-vg-estructura" aria-label="Capítulos del informe">
      {filas.map((f) => {
        const atencion = f.ids.filter((id) => (estados.get(id)?.clave ?? "lista") !== "lista").length;
        return (
          <button key={f.id} type="button" className={`pulso-f6-vg-ol is-${f.clase}${f.id === actual ? " is-actual" : ""}${sinCoincidencias?.has(f.id) ? " is-apagada" : ""}`} onClick={() => onIr(f.id)}
            aria-current={f.id === actual ? "location" : undefined}
            aria-label={`${f.rotulo}: ${formatoConteo(f.ids.length)} láminas${atencion ? `, ${atencion} ${atencion === 1 ? "pide" : "piden"} atención` : ""}`}>
            {f.clase === "capitulo" && f.numero ? <span className="pulso-f6-vg-ol-n">{f.numero}</span> : null}
            <span className="pulso-f6-vg-ol-t" title={f.titulo}>{f.titulo}</span>
            <span className="pulso-f6-vg-ol-c">{formatoConteo(f.ids.length)}</span>
            {atencion > 0 && <i className="pulso-f6-vg-ol-punto" aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
  );
}
