/**
 * "Imprimir o guardar como PDF" en la cabecera del editor (prototipo aprobado,
 * `recorridos.js`, `R.imprimir`; hallazgo X1): arma la copia de todas las láminas con sus
 * cifras de R y abre el diálogo del sistema cuando todas las tienen.
 */

import { useCallback, useRef, useState } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { Download } from "../../../../vendor/lucide-react";
import type { Recorrido } from "../modelo/tipos";
import { ImpresionDeLaminas } from "../vista/ImpresionDeLaminas";
import { LaminaConCifras } from "./LaminaConCifras";

export function BotonImprimir({ recorrido }: { recorrido: Recorrido }) {
  const [imprimiendo, setImprimiendo] = useState(false);
  const pendientes = useRef(new Set<number>());
  const [faltan, setFaltan] = useState(recorrido.pasos.length);
  const terminar = useCallback(() => setImprimiendo(false), []);
  const empezar = () => {
    pendientes.current = new Set(recorrido.pasos.map((_, i) => i));
    setFaltan(recorrido.pasos.length);
    setImprimiendo(true);
  };
  const avisos = useRef(new Map<number, (calculando: boolean) => void>());
  const alCalcularDe = (i: number) => {
    let f = avisos.current.get(i);
    if (!f) {
      f = (calculando: boolean) => {
        if (calculando) pendientes.current.add(i);
        else pendientes.current.delete(i);
        setFaltan(pendientes.current.size);
      };
      avisos.current.set(i, f);
    }
    return f;
  };
  return (
    <>
      <PulsoButton
        variant="ghost"
        size="sm"
        className="tablero-rec-imprimir"
        aria-label="Imprimir o guardar como PDF"
        disabled={!recorrido.pasos.length || imprimiendo}
        onClick={empezar}
      >
        <Download size={15} aria-hidden="true" />
        <span className="tablero-rec-imprimir-rotulo">{imprimiendo ? "Preparando la copia" : "Imprimir o guardar como PDF"}</span>
      </PulsoButton>
      {imprimiendo ? (
        <ImpresionDeLaminas
          total={recorrido.pasos.length}
          lista={faltan === 0}
          alTerminar={terminar}
          dibujar={(i) => (
            <LaminaConCifras recorrido={recorrido} paso={recorrido.pasos[i]} indice={i} modo="presentar" sinMovimiento alCalcular={alCalcularDe(i)} />
          )}
        />
      ) : null}
    </>
  );
}
