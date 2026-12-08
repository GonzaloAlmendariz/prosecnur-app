// Dibujo de la tabla de lugares: una fila por opción, una columna por lugar. Es un dibujo de cómo se responde, no una
// tabla de datos: las filas del XLSForm las genera el motor al exportar. La usan "Vista previa" (todas las ordenables) y
// Probar (las que se marcaron).

import type { CSSProperties } from "react";
import { ordinal } from "./modeloOrdenTabla";
import "./ordenTabla.css";

export function TablaLugares({ filas, columnas, instruccion, impreso, sangria, elegidos, onElegir }: {
  filas: readonly { clave: string; rotulo: string }[];
  columnas: number;
  instruccion: string;
  impreso?: boolean;
  /** Alineada con las opciones de "Vista previa", que llevan la sangría del número. */
  sangria?: boolean;
  /** Probar (H15, 2026-12-08): el lugar elegido de cada fila (1, 2, …); con `onElegir` las celdas se pueden marcar. */
  elegidos?: Readonly<Record<string, number>>;
  onElegir?: (clave: string, lugar: number) => void;
}) {
  if (filas.length < 2 || columnas < 2) return null;
  const lugares = Array.from({ length: columnas }, (_, i) => ordinal(i + 1));
  const clase = ["xfot-tabla", impreso ? "is-imp" : "", sangria ? "is-sangria" : "", onElegir ? "is-activa" : ""].filter(Boolean).join(" ");
  return (
    <figure className={clase} aria-label={`Tabla de lugares: ${filas.length} opciones y ${columnas} lugares`}>
      {instruccion ? <figcaption className="xfot-tabla__ins">{instruccion}</figcaption> : null}
      <div className="xfot-tabla__marco">
        <div className="xfot-tabla__rejilla" style={{ "--xfot-lugares": columnas } as CSSProperties} aria-hidden={onElegir ? undefined : true}>
          <div className="xfot-tabla__fila is-cab">
            <span />
            {lugares.map((l) => <span key={l} className="xfot-tabla__lugar">{l}</span>)}
          </div>
          {filas.map((f) => (
            <div key={f.clave} className="xfot-tabla__fila" role={onElegir ? "radiogroup" : undefined} aria-label={onElegir ? `Lugar de ${f.rotulo}` : undefined}>
              <span className="xfot-tabla__op">{f.rotulo}</span>
              {lugares.map((l, i) => onElegir ? (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={elegidos?.[f.clave] === i + 1}
                  aria-label={`${f.rotulo}, ${l} lugar`}
                  className={`xfot-tabla__celda${elegidos?.[f.clave] === i + 1 ? " is-elegida" : ""}`}
                  onClick={() => onElegir(f.clave, i + 1)}
                ><span /></button>
              ) : <span key={l} className="xfot-tabla__celda"><span /></span>)}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
