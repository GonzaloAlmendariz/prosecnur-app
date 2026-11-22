/**
 * Vista del expositor (prototipo aprobado, `recorridos.js`, `.tb-rec-pres-expositor`;
 * captura `22-v14-rec-pres-4-grafico-expositor`): el tiempo desde que empezó la
 * presentación, la lámina actual, la siguiente en miniatura y la nota del expositor.
 *
 * Solo la monta la presentación de la app: la nota no viaja al tablero publicado. El reloj
 * corre con un intervalo que se limpia al cerrar (X15).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { reloj } from "../modelo/tecladoDePresentacion";

export type ExpositorProps = {
  indice: number;
  total: number;
  nota: string;
  /** La lámina siguiente en miniatura; `null` en la última. */
  siguiente: ReactNode;
};

export function Expositor({ indice, total, nota, siguiente }: ExpositorProps) {
  const inicio = useRef(Date.now());
  const [ahora, setAhora] = useState(inicio.current);
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const texto = nota.trim();
  return (
    <aside className="tb-pres-expositor" aria-label="Vista del expositor">
      <div className="tb-pres-dato">
        <span>Tiempo</span>
        <b>{reloj(ahora - inicio.current)}</b>
      </div>
      <div className="tb-pres-dato">
        <span>Lámina</span>
        <b>{`${indice + 1} de ${total}`}</b>
      </div>
      <div className="tb-pres-sig">
        <span>Siguiente</span>
        {siguiente ? <div className="tb-pres-sig-caja">{siguiente}</div> : <p className="tb-pres-sig-fin">Última lámina</p>}
      </div>
      <div className="tb-pres-nota">
        <span>Nota del expositor</span>
        <p className={texto ? undefined : "is-vacia"}>{texto || "Sin nota para esta lámina."}</p>
      </div>
    </aside>
  );
}
