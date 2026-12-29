// Las bases que son públicos en "Casos por público": un interruptor por base, en el orden del estudio. Sin elegir, todas.

import type { ReactNode } from "react";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { useVariables } from "../useVariables";
import { alternarPublico, publicoIncluido, ultimoPublico } from "./gruposPadron/modeloPadron";
import { nombreBase } from "./modeloMaqueta";
import "./gruposRespuestas.css";

export function PublicosDeCasos({ etiqueta, rotulo, args, onCambio }: {
  etiqueta: ReactNode; rotulo: string; args: Readonly<Record<string, unknown>>; onCambio: (bases: unknown) => void;
}) {
  const { sources } = useVariables();
  const todas = sources.map((s) => s.name);
  return (
    <div className="pulso-f6-dato is-apilado" data-campo="bases">
      {etiqueta}
      <div className="pulso-gr" role="group" aria-label={rotulo}>
        {todas.map((b) => (
          <PulsoSwitch key={b} size="sm" label={nombreBase(b)} checked={publicoIncluido(args, b)} disabled={ultimoPublico(args, todas, b)}
            onCheckedChange={(v) => onCambio(alternarPublico(args, todas, b, v).bases)} />
        ))}
      </div>
    </div>
  );
}
