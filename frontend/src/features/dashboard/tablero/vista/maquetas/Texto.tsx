/**
 * Texto: titular y hasta tres puntos numerados, con una nota opcional (prototipo
 * aprobado, `MAQ.texto`; `22-v15-rec-texto`).
 */

import { Apoyo, Cabecera, Pie, type MaquetaProps } from "./comun";

export function Texto(p: MaquetaProps) {
  const puntos = p.paso.puntos.map((t) => t.trim()).filter(Boolean).slice(0, 3);
  return (
    <>
      <Cabecera p={p} />
      <div className="tb-lam-cuerpo is-texto">
        {puntos.length ? (
          <ol className="tb-lam-puntos">
            {puntos.map((t, i) => <li key={`${i}-${t}`} data-parte={i + 2}>{t}</li>)}
          </ol>
        ) : p.modo === "escenario" && !p.paso.titular.trim() && !p.paso.apoyo.trim() ? (
          <p className="tb-lam-vacia">Escribe el titular y los puntos en el panel de la lámina.</p>
        ) : null}
        <Apoyo texto={p.paso.apoyo} clase="is-nota" parte={5} />
      </div>
      <Pie p={p} />
    </>
  );
}
