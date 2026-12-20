/**
 * Revisión del guion en el formato del recorrido (`PanelDelFormato`): todo lo que la revisión de buenas prácticas
 * (`modelo/buenasPracticas.ts`) dice del recorrido abierto, en una sola lista. Primero lo del recorrido entero, después
 * cada escena en el orden del guion, con su número y su titular. Cada punto lleva, separados, "Ver la escena" (la elige
 * en el escenario sin dejar la revisión) y, cuando lo hay, el arreglo, que deja un paso de deshacer.
 *
 * El panel de la escena sigue mostrando lo de la escena elegida (`SugerenciasDelGuion`).
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { CheckCircle2, Lightbulb, TriangleAlert } from "../../../../vendor/lucide-react";
import type { AvisoDeGuion } from "../modelo/buenasPracticas";
import { nombreDeEscena } from "../modelo/operacionesDeEscenas";
import { useArmado } from "./armado";
import { aplicarArreglo } from "./revisionDelGuion";

type Bloque = { clave: string; titulo: string; escena: string | null; indice: number; avisos: AvisoDeGuion[] };

/** Los avisos por bloque: el recorrido entero primero, después cada escena en el orden del guion. */
export function bloquesDeLaRevision(avisos: readonly AvisoDeGuion[], escenas: readonly { id: string; nombre: string }[]): Bloque[] {
  const bloques: Bloque[] = [];
  const delRecorrido = avisos.filter((a) => a.escena === null);
  if (delRecorrido.length) bloques.push({ clave: "recorrido", titulo: "Del recorrido", escena: null, indice: -1, avisos: delRecorrido });
  escenas.forEach((e, i) => {
    const suyos = avisos.filter((a) => a.escena === e.id);
    if (suyos.length) bloques.push({ clave: e.id, titulo: `Escena ${i + 1}: ${e.nombre}`, escena: e.id, indice: i, avisos: suyos });
  });
  return bloques;
}

export function RevisionDelRecorrido({ avisos, alElegir }: { avisos: readonly AvisoDeGuion[]; alElegir: (id: string) => void }) {
  const a = useArmado();
  if (!avisos.length) {
    return (
      <p className="tablero-rec-revision-vacia">
        <CheckCircle2 size={15} aria-hidden="true" />
        <span>El guion no tiene avisos ni sugerencias.</span>
      </p>
    );
  }
  const escenas = a.escenas.map((e) => ({ id: e.id, nombre: e.titular.trim() || nombreDeEscena(e) }));
  return (
    <div className="tablero-rec-revision">
      {bloquesDeLaRevision(avisos, escenas).map((b) => (
        <section key={b.clave} className="tablero-rec-sugerencias tablero-rec-revision-bloque" aria-label={b.titulo}>
          <h4 className={b.escena === a.paso.id ? "is-actual" : undefined}>{b.titulo}</h4>
          <ul>
            {b.avisos.map((x) => (
              <li key={x.id} data-gravedad={x.gravedad} data-codigo={x.codigo}>
                {x.gravedad === "aviso" ? <TriangleAlert size={14} aria-label="Aviso" /> : <Lightbulb size={14} aria-label="Sugerencia" />}
                <span>
                  <span>{x.texto}</span>
                  {(b.escena && b.escena !== a.paso.id) || x.arreglo ? (
                    <span className="tablero-rec-revision-acciones">
                      {b.escena && b.escena !== a.paso.id ? (
                        <PulsoButton variant="secondary" size="sm" onClick={() => b.escena && alElegir(b.escena)}>
                          Ver la escena
                        </PulsoButton>
                      ) : null}
                      {x.arreglo ? (
                        <PulsoButton variant="secondary" size="sm" onClick={() => x.arreglo && aplicarArreglo(x.arreglo)}>
                          {x.arreglo.rotulo}
                        </PulsoButton>
                      ) : null}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
