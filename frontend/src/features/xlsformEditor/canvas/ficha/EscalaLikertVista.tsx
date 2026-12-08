// Escala Likert como se lee: una fila de puntos con el texto de cada uno debajo, entero aunque sea largo ("Ni
// satisfecho ni insatisfecho" pasa a dos o tres líneas, nunca se corta). La comparten la Vista previa de la ficha
// (Encuestado e Impreso) y la Vista del cuestionario, igual que Probar y el PDF la ponen en fila (2026-12-08).

import type { CSSProperties, ReactNode } from "react";
import "./escalaLikert.css";

export type PuntoEscala = {
  clave: string;
  /** Código de la opción: solo en el impreso, sobre el texto, como en el papel. */
  codigo: string;
  etiqueta: ReactNode;
  /** Lo que va bajo el texto (el salto a otra pregunta en el Cuestionario). */
  extra?: ReactNode;
};

export function EscalaLikertVista({ puntos, impreso = false, nombre }: { puntos: readonly PuntoEscala[]; impreso?: boolean; nombre?: string }) {
  return (
    <ol
      className={impreso ? "xf-likert is-imp" : "xf-likert"}
      style={{ "--xf-likert-n": Math.max(puntos.length, 1) } as CSSProperties}
      aria-label={nombre}
      data-apariencia="likert"
      data-qa-geometry-group="xlsform/escala-likert"
      data-qa-geometry-contract="equal"
    >
      {puntos.map((p) => (
        <li key={p.clave} className="xf-likert__punto">
          <span className="xf-likert__marca" aria-hidden="true" />
          {impreso && p.codigo ? <span className="xf-likert__codigo">{p.codigo}</span> : null}
          <span className="xf-likert__texto">{p.etiqueta}</span>
          {p.extra}
        </li>
      ))}
    </ol>
  );
}
