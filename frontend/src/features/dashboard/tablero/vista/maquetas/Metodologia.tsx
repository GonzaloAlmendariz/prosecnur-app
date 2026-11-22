/**
 * Metodología: lo que el estudio declara (universo, casos, campo, ponderación) en una
 * lista de dos columnas (prototipo aprobado, `MAQ.metodologia`; `22-v15-rec-metodologia`).
 * Las filas salen de la Ficha técnica del motor (`filasDeLaFicha`): lo no declarado no
 * se escribe, ni al presentar ni en el editor (W5).
 */

import { EstadoCargando } from "../../bloques/estados";
import { filasDeLaFicha } from "../../bloques/FichaTecnica";
import { Apoyo, Cabecera, Pie, type MaquetaProps } from "./comun";

export function Metodologia(p: MaquetaProps) {
  const carga = p.cargas.ficha;
  const ficha = carga?.estado === "listo" ? carga.resultado?.ficha ?? null : null;
  const filas = ficha ? filasDeLaFicha(ficha) : [];
  return (
    <>
      <Cabecera p={p} />
      <div className="tb-lam-cuerpo is-metodo">
        {ficha ? (
          <dl className="tb-lam-metodo" data-parte="2">
            {filas.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : carga?.estado === "error" ? null : (
          <EstadoCargando />
        )}
        <Apoyo texto={p.paso.apoyo} clase="is-lectura-lado" />
      </div>
      <Pie p={p} />
    </>
  );
}
