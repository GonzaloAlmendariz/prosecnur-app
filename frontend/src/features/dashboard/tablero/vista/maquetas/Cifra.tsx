/**
 * Cifra grande: la cifra a la izquierda y, al lado, la pregunta y el texto de apoyo
 * (prototipo aprobado, `MAQ.cifra`; `22-v14-rec2-*-cifra`). La cifra es la del bloque
 * con el filtro de la lámina; la ajusta `Lamina` a su caja para que el signo de
 * porcentaje nunca se corte (W1). Sin pregunta ni apoyo, la cifra ocupa la lámina.
 */

import { Apoyo, Cabecera, Pie, preguntaDe, Ranura, type MaquetaProps } from "./comun";

export function LaminaCifra(p: MaquetaProps) {
  const pregunta = preguntaDe(p.piezas.a, p.tablero, p.enunciados);
  const conLado = Boolean(pregunta || p.paso.apoyo.trim());
  return (
    <>
      <Cabecera p={p} />
      <div className={`tb-lam-cuerpo is-cifra${conLado ? "" : " sin-lado"}`}>
        <Ranura p={p} pieza={p.piezas.a} clase="is-cifra" />
        {conLado ? (
          <div className="tb-lam-lado" data-parte="3">
            {pregunta ? <p className="tb-lam-pregunta">{pregunta}</p> : null}
            <Apoyo texto={p.paso.apoyo} />
          </div>
        ) : null}
      </div>
      <Pie p={p} />
    </>
  );
}
