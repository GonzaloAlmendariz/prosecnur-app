/**
 * La matriz de cascada lee el último marco construido; las barras, el cierre y
 * la lista de cada facultad leen el recorrido vivo, que ya incluye el borrador.
 * Cuando los dos difieren, el aviso va junto a la matriz (estudio del embudo,
 * desajuste 2).
 */
import { AvisoModulo } from "../shared/AvisoModulo";
import { avisoMatrizMarco } from "./embudoCursosHorarioModel";

export function AvisoMatrizAtrasada({
  previewVivo,
  hayBorrador,
}: {
  /** Las barras ya leen el recorrido recalculado con el borrador. */
  previewVivo: boolean;
  /** Hay cambios sin confirmar o confirmados sin recalcular. */
  hayBorrador: boolean;
}) {
  if (!avisoMatrizMarco({ previewVivo, hayBorrador })) return null;
  return (
    <AvisoModulo tone="info" role="note" compact className="cmv2-chfp-matriz-aviso">
      Esta tabla es la del último marco construido. Las barras de cada facultad ya incluyen los cambios que aún
      no recalculas.
    </AvisoModulo>
  );
}
