/**
 * Entrada a los recorridos del tablero publicado: un botón por recorrido con su nombre y
 * su número de láminas. Sin recorridos con láminas no se dibuja nada (ni un texto de vacío):
 * el lector no tiene nada que abrir.
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import type { Recorrido } from "../features/dashboard/tablero/modelo/tipos";
import { Presentation } from "../vendor/lucide-react";
import { nombreDelRecorrido, recorridosDelVisor, textoDeLaminas } from "./recorridosDelVisor";

export function EntradaDeRecorridos({ recorridos, alAbrir }: { recorridos: readonly Recorrido[]; alAbrir: (id: string) => void }) {
  const lista = recorridosDelVisor({ recorridos: [...recorridos] });
  if (!lista.length) return null;
  return (
    <nav className="visor-recorridos" aria-label="Recorridos">
      {lista.map((r) => (
        <button key={r.id} type="button" className="tb-lector-boton visor-recorrido-entrada" onClick={() => alAbrir(r.id)}>
          <Presentation size={16} aria-hidden="true" />
          <span className="visor-recorrido-nombre">{nombreDelRecorrido(r)}</span>
          <small>{textoDeLaminas(r.pasos.length)}</small>
        </button>
      ))}
    </nav>
  );
}
