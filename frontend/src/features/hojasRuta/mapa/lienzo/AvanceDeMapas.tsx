// Cuántos distritos tienen ya su mapa de manzanas y cuáles fallaron. Con todos listos no dice nada.

import { PulsoButton } from "../../../../components/PulsoButton";

/** "3 de 8 distritos listos", o los que fallaron por su nombre; `null` cuando no falta ninguno. */
export function textoDeAvance(total: number, listos: number, fallidos: readonly string[]): string | null {
  const faltan = total - listos - fallidos.length;
  if (faltan > 0) return `${listos} de ${total} distritos listos`;
  if (!fallidos.length) return null;
  const nombres = fallidos.length > 3 ? `${fallidos.slice(0, 3).join(", ")} y ${fallidos.length - 3} más` : fallidos.join(", ");
  return `Sin mapa de manzanas: ${nombres}`;
}

export function AvanceDeMapas({ total, listos, fallidos, onReintentar }: {
  total: number;
  listos: number;
  /** Nombres de los distritos cuyo mapa no llegó. */
  fallidos: readonly string[];
  onReintentar: () => void;
}) {
  const texto = textoDeAvance(total, listos, fallidos);
  if (!texto) return null;
  return (
    <span className="hr-avance-mapas" role="status">
      {texto}
      {fallidos.length && listos + fallidos.length >= total ? <PulsoButton variant="link" size="sm" onClick={onReintentar}>Reintentar</PulsoButton> : null}
    </span>
  );
}
