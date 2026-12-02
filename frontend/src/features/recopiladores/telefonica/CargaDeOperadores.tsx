// Telefónica › Entrega › Asignación › Carga (vista `telefonica.entrega.asignacion` del prototipo): la
// proporción de casos de cada operador dentro de cada cuota, de 0.1 a 2.0 en pasos de 0.1. El deslizador
// muestra el valor mientras se mueve y se guarda al soltarlo (puntero, tecla o salida del foco): un PUT por
// gesto, no uno por paso.
//
// Contrato de Superficie: una fila por operador con su nombre, el deslizador y el valor; altura intrínseca
// del panel (miembro de `material-campo/telefonica/entrega/asignacion/par`, intrinsic). Las filas son pares:
// `.../asignacion/cargas` (equal), mismo alto y ancho (C2).

import { useState } from "react";

import { CARGA_MAXIMA, CARGA_MINIMA, CARGA_PASO } from "../../../api/materialTelefonicaReparto";
import { Panel } from "../../../components/Panel";
import { SlidersHorizontal } from "../../../vendor/lucide-react";
import { redondearCarga } from "./modeloAsignacion";

type Props = {
  operadores: string[];
  cargaDe: (operador: string) => number;
  onCarga: (operador: string, carga: number) => void;
};

export function CargaDeOperadores({ operadores, cargaDe, onCarga }: Props) {
  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-asg-carga-panel"
      data-qa-geometry-member
      title={<><SlidersHorizontal size={16} aria-hidden /> Carga</>}
    >
      <p className="rec-terr-nota">Proporción de casos dentro de cada cuota: con 2.0 un operador recibe el doble que uno con 1.0.</p>
      <ul className="rec-tel-asg-cargas" data-qa-geometry-group="material-campo/telefonica/entrega/asignacion/cargas" data-qa-geometry-contract="equal">
        {operadores.map((o) => <FilaDeCarga key={o} operador={o} carga={cargaDe(o)} onCarga={onCarga} />)}
      </ul>
    </Panel>
  );
}

function FilaDeCarga({ operador, carga, onCarga }: { operador: string; carga: number; onCarga: Props["onCarga"] }) {
  // Lo que se mueve sin soltar todavía; al confirmar se guarda y la carga confirmada vuelve a mandar.
  const [borrador, setBorrador] = useState<number | null>(null);
  const valor = borrador ?? carga;
  const confirmar = () => {
    if (borrador === null) return;
    setBorrador(null);
    if (borrador !== carga) onCarga(operador, borrador);
  };
  return (
    <li className="rec-tel-asg-carga" data-qa-geometry-member>
      <span className="rec-tel-asg-carga-nombre" title={operador}>{operador}</span>
      <input
        type="range"
        min={CARGA_MINIMA}
        max={CARGA_MAXIMA}
        step={CARGA_PASO}
        value={valor}
        aria-label={`Carga de ${operador}`}
        aria-valuetext={valor.toFixed(1)}
        onChange={(e) => setBorrador(redondearCarga(Number(e.target.value)))}
        onPointerUp={confirmar}
        onKeyUp={confirmar}
        onBlur={confirmar}
      />
      <b className="rec-tel-asg-carga-valor">{valor.toFixed(1)}</b>
    </li>
  );
}
