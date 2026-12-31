// La barra de la lámina en miniatura, en la fila de sus variables: las mismas partes, con los colores del informe.

import type { BarraDibujada } from "./graficoEnEdicion";

export function DistribucionDeBarra({ barra }: { barra: BarraDibujada | undefined }) {
  const partes = barra?.fila.u.map((u, i) => ({ u, color: barra.categorias[i]?.color })).filter((p) => p.u > 0 && p.color) ?? [];
  if (!partes.length) return null;
  return (
    <span className="pulso-lb-distribucion" aria-hidden="true">
      {partes.map((p, i) => <i key={i} style={{ flexGrow: p.u, background: p.color }} />)}
    </span>
  );
}
