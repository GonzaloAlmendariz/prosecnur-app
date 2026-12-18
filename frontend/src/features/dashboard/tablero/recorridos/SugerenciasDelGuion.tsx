/**
 * Lo que la revisión del guion dice de la escena elegida (`modelo/buenasPracticas.ts`), en el panel de la escena debajo
 * de los avisos del motor. Un aviso (lo que el público no va a poder leer) va en el tono de aviso; una sugerencia, en
 * neutro con una bombilla. Cuando hay un arreglo evidente, su botón lo aplica (con deshacer). Las sugerencias del
 * recorrido entero van en su propia lista, "Del recorrido".
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { Lightbulb, TriangleAlert } from "../../../../vendor/lucide-react";
import type { AvisoDeGuion } from "../modelo/buenasPracticas";
import { aplicarArreglo } from "./revisionDelGuion";

function Lista({ avisos, titulo }: { avisos: readonly AvisoDeGuion[]; titulo: string }) {
  if (!avisos.length) return null;
  return (
    <section className="tablero-rec-sugerencias" aria-label={titulo}>
      <h4>{titulo}</h4>
      <ul>
        {avisos.map((a) => (
          <li key={a.id} data-gravedad={a.gravedad} data-codigo={a.codigo}>
            {a.gravedad === "aviso" ? <TriangleAlert size={14} aria-hidden="true" /> : <Lightbulb size={14} aria-hidden="true" />}
            <span>
              <span>{a.texto}</span>
              {a.arreglo ? (
                <PulsoButton variant="secondary" size="sm" onClick={() => a.arreglo && aplicarArreglo(a.arreglo)}>
                  {a.arreglo.rotulo}
                </PulsoButton>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SugerenciasDelGuion({ avisos, escena }: { avisos: readonly AvisoDeGuion[]; escena: string }) {
  return (
    <>
      <Lista titulo="En esta escena" avisos={avisos.filter((a) => a.escena === escena)} />
      <Lista titulo="Del recorrido" avisos={avisos.filter((a) => a.escena === null)} />
    </>
  );
}
