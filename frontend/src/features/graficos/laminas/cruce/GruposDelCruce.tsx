// Los grupos de "Variable de grupo" con sus casos (oleada I2, ítem 7), leídos del detalle del motor: la base exacta de
// cada barra. R7-16: se excluye por el RÓTULO del grupo que se ve (el del detalle), nunca por el código de la lista
// original: con un recodificado que renumera (`<var>_recod`) ese código excluía otro grupo. El motor casa rótulos sin
// mayúsculas ni tildes y avisa si es ambiguo.

import { CifraEstado } from "../cifrasInspector/CifraEstado";
import { useDetalleCifras } from "../cifrasInspector/useDetalleCifras";
import { InterruptoresDeGrupos } from "./InterruptoresDeGrupos";
import { gruposDe, gruposExcluidos } from "./modeloGrupos";

type Props = {
  graficador: string;
  scope: "active" | "consolidated";
  args: Readonly<Record<string, unknown>>;
  /** Guarda los rótulos excluidos; sin ella la lista solo informa. */
  onExcluir?: (excluidos: string[]) => void;
};

export function GruposDelCruce({ graficador, scope, args, onExcluir }: Props) {
  const det = useDetalleCifras(graficador, scope, [{ clave: "actual", args }]).actual;
  const grupos = gruposDe(det?.detalle ?? null);
  const excluidos = onExcluir ? gruposExcluidos(args.excluir_grupos) : [];
  if (!grupos.length && !excluidos.length) return det && !det.vigente && !det.detalle ? <CifraEstado texto={null} vigente={false} qa="grupos-cruce-carga" /> : null;
  return <InterruptoresDeGrupos grupos={grupos} excluidos={excluidos} onCambiar={onExcluir} />;
}
