/**
 * Texto: titular y hasta seis puntos numerados, con una nota opcional (prototipo
 * aprobado, `MAQ.texto`; `22-v15-rec-texto`). Desde el cuarto punto la letra y el aire bajan un escalón
 * (`data-n`, `laminas.css`) para que los seis quepan en la escena (prueba con Acredita y DCI, 2026-12-20).
 */

import { PUNTOS_A_LA_VISTA } from "../../modelo/tiempoDeLectura";
import { Apoyo, Cabecera, Pie, type MaquetaProps } from "./comun";

export function Texto(p: MaquetaProps) {
  const puntos = p.paso.puntos.map((t) => t.trim()).filter(Boolean).slice(0, PUNTOS_A_LA_VISTA);
  return (
    <>
      <Cabecera p={p} />
      <div className="tb-lam-cuerpo is-texto">
        {puntos.length ? (
          <ol className="tb-lam-puntos" data-n={puntos.length}>
            {puntos.map((t, i) => <li key={`${i}-${t}`} data-parte={i + 2}>{t}</li>)}
          </ol>
        ) : p.modo === "escenario" && !p.paso.titular.trim() && !p.paso.apoyo.trim() ? (
          <p className="tb-lam-vacia">El titular y los puntos se escriben en el panel de la escena.</p>
        ) : null}
        <Apoyo texto={p.paso.apoyo} clase="is-nota" parte={5} />
      </div>
      <Pie p={p} />
    </>
  );
}
