/**
 * Láminas de los recorridos que impiden publicar (contrato E7 y E8, 13.1): la lista por recorrido y por lámina, en
 * llano (`textoDelAviso`), con el enlace a Recorridos. La usa la pestaña Paquete antes de publicar y el diálogo
 * cuando el armado falla con `E_TABLERO_RECORRIDO`.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { Presentation } from "../../../../vendor/lucide-react";
import { normalizarRevisionDeRecorridos, textoDelAviso } from "../modelo/revisionDeRecorridos";
import type { Tablero } from "../modelo/tipos";

export type LaminaConAvisos = { clave: string; recorrido: string; lamina: string; avisos: string[] };

/** Las láminas con avisos, con el nombre del recorrido y el número de la lámina. */
export function laminasConAvisos(cuerpo: unknown, tablero: Tablero, rotulo: (v: string) => string): LaminaConAvisos[] {
  const revision = normalizarRevisionDeRecorridos(cuerpo);
  const out: LaminaConAvisos[] = [];
  for (const [rid, pasos] of Object.entries(revision.porPaso)) {
    const recorrido = tablero.recorridos.find((r) => r.id === rid);
    for (const [pid, avisos] of Object.entries(pasos)) {
      const i = recorrido ? recorrido.pasos.findIndex((p) => p.id === pid) : -1;
      out.push({
        clave: `${rid}/${pid}`,
        recorrido: recorrido?.nombre?.trim() || "Recorrido sin nombre",
        lamina: i >= 0 ? `Lámina ${i + 1}` : "Una lámina",
        avisos: avisos.map((a) => textoDelAviso(a, rotulo)),
      });
    }
  }
  return out;
}

export function AvisosDeRecorridos({ laminas, onIrARecorridos }: { laminas: readonly LaminaConAvisos[]; onIrARecorridos: () => void }) {
  if (!laminas.length) return null;
  return (
    <div className="tablero-publicacion-recorridos">
      <ul className="tablero-publicacion-lista">
        {laminas.map((l) => (
          <li key={l.clave}>
            <strong>{`${l.recorrido}, ${l.lamina.toLowerCase()}`}</strong>
            {l.avisos.map((a) => <span key={a}>{a}</span>)}
          </li>
        ))}
      </ul>
      <PulsoButton variant="secondary" size="sm" onClick={onIrARecorridos}>
        <Presentation size={14} aria-hidden="true" />
        Ir a Recorridos
      </PulsoButton>
    </div>
  );
}
