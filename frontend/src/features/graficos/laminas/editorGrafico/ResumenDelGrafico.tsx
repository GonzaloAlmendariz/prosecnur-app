// Bajo el nombre del gráfico, en la cabecera del panel: su versión y cuántas piezas dibuja (resumenDeGrafico.ts).

import { useEdicionUi } from "./graficoEnEdicion";
import { resumenDeGrafico } from "./resumenDeGrafico";

export function ResumenDelGrafico({ slideId, slot, version }: { slideId: string; slot: string; version: string | null }) {
  const texto = useEdicionUi((s) => resumenDeGrafico(s.dibujos[`${slideId}|${slot}`]));
  if (!texto && !version) return null;
  return <>
    {version && <span className="pulso-mesa-tipo-resumen">{version}</span>}
    {texto && <span className="pulso-mesa-tipo-resumen">{texto}</span>}
  </>;
}
