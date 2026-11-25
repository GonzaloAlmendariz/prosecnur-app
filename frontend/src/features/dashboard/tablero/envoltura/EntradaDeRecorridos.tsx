/**
 * Entrada a los recorridos bajo la cabecera del tablero: un botón por recorrido con su nombre y su número de
 * escenas. Sin recorridos con escenas no se dibuja nada (ni un texto de vacío): el lector no tiene nada que abrir.
 * En el tablero publicado abre la lectura del recorrido; en la Vista previa de la app, la lectura en Recorridos.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import type { Recorrido } from "../modelo/tipos";
import { Presentation } from "../../../../vendor/lucide-react";
import { nombreDelRecorrido, recorridosConEscenas, textoDeEscenas } from "./recorridos";
import "./envoltura.css";

export function EntradaDeRecorridos({ recorridos, alAbrir }: { recorridos: readonly Recorrido[]; alAbrir: (id: string) => void }) {
  const lista = recorridosConEscenas({ recorridos: [...recorridos] });
  if (!lista.length) return null;
  return (
    <nav className="tb-env-recorridos" aria-label="Recorridos" data-exportar="no">
      {lista.map((r) => (
        <button key={r.id} type="button" className="tb-lector-boton tb-env-recorrido" onClick={() => alAbrir(r.id)}>
          <Presentation size={16} aria-hidden="true" />
          <span className="tb-env-recorrido-nombre">{nombreDelRecorrido(r)}</span>
          <small>{textoDeEscenas(r.pasos.length)}</small>
        </button>
      ))}
    </nav>
  );
}
