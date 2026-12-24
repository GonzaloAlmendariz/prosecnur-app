import { useState } from "react";

import { detalleParaSoporte } from "../api/detalleParaSoporte";
import { copiarTexto } from "../lib/portapapeles";
import { Check, Copy } from "../vendor/lucide-react";
import { PulsoButton } from "./PulsoButton";

const ROTULO = { listo: "Copiar detalle para soporte", copiado: "Detalle copiado", fallo: "No se pudo copiar" };

/** El botón que acompaña a un error interno. Sin referencia en el texto no se dibuja. */
export function CopiarDetalleParaSoporte({ error }: { error: string }) {
  const [copia, setCopia] = useState<{ de: string; resultado: "copiado" | "fallo" } | null>(null);
  const detalle = detalleParaSoporte(error);
  if (detalle === null) return null;
  const estado = copia?.de === detalle ? copia.resultado : "listo";
  return (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="pulso-error-block-soporte"
      onClick={() => {
        copiarTexto(detalle).then(
          () => setCopia({ de: detalle, resultado: "copiado" }),
          () => setCopia({ de: detalle, resultado: "fallo" }),
        );
      }}
    >
      {estado === "copiado" ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      <span role="status">{ROTULO[estado]}</span>
    </PulsoButton>
  );
}
