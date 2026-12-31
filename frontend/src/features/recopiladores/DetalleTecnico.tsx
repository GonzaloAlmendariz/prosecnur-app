// Lo interno de una vista (identificadores y huellas con que la app compara versiones), plegado y con su valor entero
// en el `title`. Quien prepara el campo no lo necesita para trabajar; quien revisa un problema lo encuentra aquí.

import type { ReactNode } from "react";
import "./styles/detalleTecnico.css";

export type DatoTecnico = { rotulo: string; valor: ReactNode; completo?: string };

export function DetalleTecnico({ datos, children }: { datos?: readonly DatoTecnico[]; children?: ReactNode }) {
  if (!datos?.length && !children) return null;
  return (
    <details className="rec-detalle-tecnico">
      <summary>Detalle técnico</summary>
      {datos?.length ? (
        <dl>
          {datos.map((d) => <div key={d.rotulo}><dt>{d.rotulo}</dt><dd title={d.completo}>{d.valor}</dd></div>)}
        </dl>
      ) : null}
      {children}
    </details>
  );
}
