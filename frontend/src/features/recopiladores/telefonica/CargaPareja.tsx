// Preparación › Operadores: las cuotas que dependen de una sola persona y la propuesta que las cubre. Nada cambia hasta
// aplicarla, y se puede deshacer mientras la pestaña siga abierta.

import { useState } from "react";

import type { AsignacionTelefonica, ConfigDelReparto } from "../../../api/materialTelefonicaReparto";
import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { conteoDe, enumerar } from "./modeloAsignacion";
import { cuotasConUnaPersona, propuestaDeReparto } from "./modeloCargaPareja";

type Props = {
  datos: ConfigDelReparto;
  vigente: AsignacionTelefonica;
  guardando: boolean;
  /** Con un reparto en uso, la propuesta se muestra caso por caso antes de aplicarse. */
  enUso: boolean;
  pedir: (asignacion: AsignacionTelefonica) => void;
};

export function CargaPareja({ datos, vigente, guardando, enUso, pedir }: Props) {
  const [anterior, setAnterior] = useState<AsignacionTelefonica | null>(null);
  if (anterior) {
    return (
      <Alert kind="info" acciones={(
        <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => { pedir(anterior); setAnterior(null); }}>Deshacer</PulsoButton>
      )}>
        Propuesta aplicada. Las cuotas de cada operador se ajustan en Salida a campo, Asignación.
      </Alert>
    );
  }
  const solas = cuotasConUnaPersona(datos, vigente);
  const p = propuestaDeReparto(datos, vigente);
  if (!solas.length && !p) return null;
  const porOperador = new Map<string, string[]>();
  for (const c of p?.cambios ?? []) porOperador.set(c.operador, [...(porOperador.get(c.operador) ?? []), c.cuota]);
  return (
    <Alert
      kind="warn"
      acciones={p ? (
        <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => { if (!enUso) setAnterior(vigente); pedir(p.asignacion); }}>{enUso ? "Ver el cambio" : "Aplicar propuesta"}</PulsoButton>
      ) : undefined}
    >
      {solas.length ? (
        <p className="rec-tel-pareja-causa">{enumerar(solas.map((s) => `${s.cuota} (${conteoDe(s.casos, "caso", "casos", formatoConteo)}, ${s.operador})`))} {solas.length === 1 ? "depende" : "dependen"} de una sola persona.</p>
      ) : null}
      {p ? (
        <p className="rec-tel-pareja-propuesta">
          Propuesta: {enumerar([...porOperador].map(([o, qs]) => `${o} también atiende ${enumerar(qs)}`))}.
          {p.mayorDespues < p.mayorAntes ? ` La carga más alta pasa de ${formatoConteo(p.mayorAntes)} a ${conteoDe(p.mayorDespues, "caso", "casos", formatoConteo)}.` : ""}
        </p>
      ) : null}
    </Alert>
  );
}
