/**
 * Metodología: lo que el estudio declara (universo, casos, campo, márgenes, ponderación) en una lista de dos
 * columnas (prototipo aprobado, `MAQ.metodologia`; `22-v15-rec-metodologia`). Las filas salen de la Ficha
 * técnica del motor (`CuerpoDeFicha`): lo no declarado no se escribe, ni al presentar ni en el editor (W5). Una
 * lámina es para el lector: sin la marca de lo deducido. Con varias bases, una columna por base.
 */

import { EstadoCargando } from "../../bloques/estados";
import { CuerpoDeFicha } from "../../bloques/FichaTecnica";
import { Apoyo, Cabecera, Pie, type MaquetaProps } from "./comun";

export function Metodologia(p: MaquetaProps) {
  const carga = p.cargas.ficha;
  const ficha = carga?.estado === "listo" ? carga.resultado?.ficha ?? null : null;
  return (
    <>
      <Cabecera p={p} />
      <div className="tb-lam-cuerpo is-metodo">
        {ficha ? (
          <div data-parte="2">
            <CuerpoDeFicha ficha={ficha} marcarDeducidos={false} clase="tb-lam-metodo" />
          </div>
        ) : carga?.estado === "error" ? null : (
          <EstadoCargando />
        )}
        <Apoyo texto={p.paso.apoyo} clase="is-lectura-lado" />
      </div>
      <Pie p={p} />
    </>
  );
}
