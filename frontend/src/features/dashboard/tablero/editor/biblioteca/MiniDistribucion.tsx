/**
 * La distribución de una pregunta dentro de su tarjeta (prototipo aprobado, `maquetas.js`, `distribucion`): una tira
 * apilada o columnas, con las cifras del motor. Mientras llegan, y cuando el estudio no publica ninguna, queda la
 * pista vacía: la tarjeta mide lo mismo con cifras y sin ellas (C2), y nunca se dibuja una cifra que no existe.
 */

import type { CSSProperties } from "react";
import type { TipoPregunta } from "../../modelo/tipos";
import { distribucionDe, textoDeDistribucion, tieneDistribucion } from "./distribucion";
import type { DistribucionLeida } from "./distribuciones";

export type MiniDistribucionProps = {
  tipo: TipoPregunta;
  leida: DistribucionLeida | undefined;
  /** Color de una opción (`var(--token)`), el mismo que tendrá en sus gráficos; `null` usa el tono de su posición. */
  colorDe?: (codigo: string | null) => string | null;
  className?: string;
};

export function MiniDistribucion({ tipo, leida, colorDe, className }: MiniDistribucionProps) {
  if (!tieneDistribucion(tipo)) return null;
  const forma = tipo === "multiple" ? "columnas" : "tira";
  const d = leida?.estado === "lista" ? distribucionDe(tipo, leida.resultado) : null;
  const estado = d ? "lista" : !leida || leida.estado === "pedida" ? "espera" : "sin";
  const clases = ["tablero-bib-dist", className].filter(Boolean).join(" ");
  if (!d) return <span className={clases} data-forma={forma} data-estado={estado} aria-hidden="true" />;
  const mayor = Math.max(...d.tramos.map((t) => t.valor));
  return (
    <span className={clases} data-forma={forma} data-estado={estado} role="img" aria-label={textoDeDistribucion(d)}>
      {d.tramos.map((t, i) => {
        const color = colorDe?.(t.codigo) ?? null;
        const estilo: CSSProperties = forma === "tira" ? { flexGrow: t.valor } : { height: `${Math.max(8, Math.round((t.valor / mayor) * 100))}%` };
        if (color && forma === "tira") estilo.background = color;
        return <i key={`${t.codigo ?? "x"}-${i}`} data-i={i % 6} style={estilo} />;
      })}
      {d.resto > 0 ? <i className="is-resto" style={{ flexGrow: d.resto }} /> : null}
    </span>
  );
}
