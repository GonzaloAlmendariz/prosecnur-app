/**
 * Vista del expositor (prototipo aprobado, `recorridos.js`, `.tb-rec-pres-expositor`;
 * captura `22-v14-rec-pres-4-grafico-expositor`): el tiempo desde que empezó la
 * presentación, la lámina (o escena) actual, la siguiente en miniatura y la nota del expositor.
 * Con escenas, la siguiente es un escenario quieto de la escena siguiente.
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
  /** Cómo se llama cada paso: lámina (por defecto) o escena. */
  unidad?: "lámina" | "escena";
  /** El párrafo de la lectura de la escena: lo que el público lee en la narración. Vacío, no se muestra. */
  narracion?: string;
};

/** La hora del reloj de quien presenta, "10:42". */
function hora(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function Expositor({ indice, total, nota, siguiente, unidad = "lámina", narracion = "" }: ExpositorProps) {
  const Unidad = unidad === "escena" ? "Escena" : "Lámina";
  const inicio = useRef(Date.now());
  const [ahora, setAhora] = useState(inicio.current);
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  // El tiempo en la escena a la vista: vuelve a cero al cambiar de escena.
  const enEscena = useRef({ indice, desde: inicio.current });
  if (enEscena.current.indice !== indice) enEscena.current = { indice, desde: Date.now() };
  const texto = nota.trim();
  const leido = narracion.trim();
  return (
    <aside className="tb-pres-expositor" aria-label="Vista del expositor">
      <div className="tb-expo-datos">
        <div className="tb-pres-dato">
          <span>Tiempo</span>
          <b>{reloj(ahora - inicio.current)}</b>
        </div>
        <div className="tb-pres-dato">
          <span>{`En esta ${unidad}`}</span>
          <b>{reloj(Math.max(0, ahora - enEscena.current.desde))}</b>
        </div>
        <div className="tb-pres-dato">
          <span>{Unidad}</span>
          <b>{`${indice + 1} de ${total}`}</b>
        </div>
        <div className="tb-pres-dato">
          <span>Hora</span>
          <b>{hora(ahora)}</b>
        </div>
      </div>
      <div className="tb-pres-sig">
        <span>Siguiente</span>
        {siguiente ? <div className="tb-pres-sig-caja">{siguiente}</div> : <p className="tb-pres-sig-fin">{`Última ${unidad}`}</p>}
      </div>
      <div className="tb-pres-nota">
        <span>Nota del expositor</span>
        <p className={texto ? undefined : "is-vacia"}>{texto || `Sin nota para esta ${unidad}.`}</p>
      </div>
      {leido ? (
        <div className="tb-expo-narra">
          <span>Narración</span>
          <p>{leido}</p>
        </div>
      ) : null}
    </aside>
  );
}
