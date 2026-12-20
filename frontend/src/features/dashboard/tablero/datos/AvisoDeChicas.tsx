/**
 * Aviso de categorías chicas de los filtros declarados (auditoría estética D7): una línea con cuántas son y qué pasa
 * con ellas; la lista entera se despliega con "Ver cuáles". Antes era un párrafo de cinco líneas sobre los filtros.
 */

import { useState } from "react";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";

export function AvisoDeChicas({ kind, titulo, chicas }: { kind: "info" | "warn"; titulo: string; chicas: readonly string[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Alert
      kind={kind}
      acciones={(
        <PulsoButton variant="secondary" size="sm" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          {abierto ? "Ocultar" : "Ver cuáles"}
        </PulsoButton>
      )}
    >
      <strong>{titulo}</strong>
      {abierto ? <span className="tablero-datos-chicas-lista">{` ${chicas.join(", ")}.`}</span> : null}
    </Alert>
  );
}
