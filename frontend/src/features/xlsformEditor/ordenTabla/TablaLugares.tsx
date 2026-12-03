// Dibujo de la tabla de lugares: una fila por opción, una columna por lugar. Es un dibujo de cómo se responde, no una
// tabla de datos: las filas del XLSForm las genera el motor al exportar. La usan "Vista previa" (todas las ordenables) y
// Probar (las que se marcaron).

import type { CSSProperties } from "react";
import { ordinal } from "./modeloOrdenTabla";
import "./ordenTabla.css";

export function TablaLugares({ filas, columnas, instruccion, impreso, sangria }: {
  filas: readonly { clave: string; rotulo: string }[];
  columnas: number;
  instruccion: string;
  impreso?: boolean;
  /** Alineada con las opciones de "Vista previa", que llevan la sangría del número. */
  sangria?: boolean;
}) {
  if (filas.length < 2 || columnas < 2) return null;
  const lugares = Array.from({ length: columnas }, (_, i) => ordinal(i + 1));
  const clase = ["xfot-tabla", impreso ? "is-imp" : "", sangria ? "is-sangria" : ""].filter(Boolean).join(" ");
  return (
    <figure className={clase} aria-label={`Tabla de lugares: ${filas.length} opciones y ${columnas} lugares`}>
      {instruccion ? <figcaption className="xfot-tabla__ins">{instruccion}</figcaption> : null}
      <div className="xfot-tabla__marco">
        <div className="xfot-tabla__rejilla" style={{ "--xfot-lugares": columnas } as CSSProperties} aria-hidden="true">
          <div className="xfot-tabla__fila is-cab">
            <span />
            {lugares.map((l) => <span key={l} className="xfot-tabla__lugar">{l}</span>)}
          </div>
          {filas.map((f) => (
            <div key={f.clave} className="xfot-tabla__fila">
              <span className="xfot-tabla__op">{f.rotulo}</span>
              {lugares.map((l) => <span key={l} className="xfot-tabla__celda"><span /></span>)}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
