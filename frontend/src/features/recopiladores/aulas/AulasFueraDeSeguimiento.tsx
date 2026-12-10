// Seguimiento › Aulas fuera de la muestra (ADR 0161): las aulas que se agregan a mano cuando la campaña ya
// está en campo, como la lista de un ciclo que entrega el cliente después de la selección.

import { useMemo } from "react";

import type { CollectionStatePayload, CollectionUnit } from "../../../api/recopiladores";
import { AulasFueraDeMuestraPanel } from "./AulasFueraDeMuestraPanel";
import { esFueraDeMuestra } from "./fueraDeMuestra";

const SIN_UNIDADES: CollectionUnit[] = [];

type Props = {
  payload: CollectionStatePayload | null;
  onState: (payload: CollectionStatePayload) => void;
};

export function AulasFueraDeSeguimiento({ payload, onState }: Props) {
  const todas = payload?.state.plan?.units ?? SIN_UNIDADES;
  const fuera = useMemo(() => todas.filter(esFueraDeMuestra), [todas]);
  return (
    <div className="rec-fm-seguimiento" data-qa-geometry-group="material-campo/aulas/seguimiento/fuera" data-qa-geometry-contract="intrinsic">
      <AulasFueraDeMuestraPanel payload={payload} aulas={fuera} onState={onState} />
    </div>
  );
}
