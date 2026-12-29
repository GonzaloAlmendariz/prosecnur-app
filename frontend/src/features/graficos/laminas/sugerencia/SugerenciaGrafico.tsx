// La línea "Sugerencia" bajo un gráfico de perfil (modeloSugerencia.ts): el gráfico propuesto, su motivo y Aplicar.

import type { GraficadorRef, Slide } from "../../../../api/graficos";
import type { InventarioPublico } from "../../../../api/graficosInventario";
import { PulsoButton } from "../../../../components/PulsoButton";
import { toast } from "../../../../components/toasterStore";
import { graficadorDisplayName } from "../../graficadorDisplay";
import { usePlanStore } from "../../store";
import { useGraficosRegistry } from "../../useGraficosRegistry";
import { useVariables } from "../../useVariables";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { presentacionDeGrafico } from "../selectores/intencionesContar";
import { tipoDePregunta } from "../selectores/preguntaPrimero";
import { aplicarSugerencia, buscarVariable, preguntaUnica, reunirSiNo, sugerenciaDePregunta, sugerenciaSiNo, yaEsElSugerido } from "./modeloSugerencia";
import "./sugerencia.css";

export function SugerenciaGrafico({ slide, slot, inventario }: { slide: Slide; slot: string; inventario: readonly InventarioPublico[] | null }) {
  const { graficadoresById } = useGraficosRegistry();
  const { variables, baseActiva } = useVariables();
  const setSlot = usePlanStore((s) => s.setSlot);
  const undo = usePlanStore((s) => s.undo);
  const g = (slide.payload as Record<string, unknown>)[slot] as GraficadorRef | null | undefined;
  if (!g || !inventario?.length) return null;
  const ref = preguntaUnica(g, graficadoresById[g.graficador]);
  const v = buscarVariable(ref, variables, baseActiva);
  const s = v ? sugerenciaDePregunta(v, tipoDePregunta(ref, inventario, baseActiva)) : null;
  if (!ref || !s || yaEsElSugerido(g, s) || !graficadoresById[s.graficador]) return null;
  const nombre = s.args.direccion_barras === "columnas" ? "Columnas" : presentacionDeGrafico(s.graficador, s.args)?.nombre ?? graficadorDisplayName(s.graficador, graficadoresById[s.graficador]);
  const enOrden = s.args.orden_categorias ? ", en el orden de la pregunta" : "";
  return (
    <Linea texto={`Sugerencia: ${nombre}${enOrden}`} motivo={s.motivo} etiqueta={`Aplicar ${nombre}`}
      onAplicar={() => {
        setSlot(slide.id, slot, aplicarSugerencia(g, ref, s, graficadoresById));
        toast.exito(`Gráfico: ${nombre}`, { accion: { label: "Deshacer", onSelect: () => undo() } });
      }} />
  );
}

/** Varias preguntas de Sí o No de la lámina en un solo gráfico. */
export function SugerenciaSiNo({ slide }: { slide: Slide }) {
  const { graficadoresById } = useGraficosRegistry();
  const { variables, baseActiva } = useVariables();
  const setSlideTipo = usePlanStore((s) => s.setSlideTipo);
  const undo = usePlanStore((s) => s.undo);
  const s = sugerenciaSiNo(slide, graficadoresById, variables, baseActiva);
  const cambio = s ? reunirSiNo(slide, s) : null;
  if (!s || !cambio || cambio.sobrantes.length || !graficadoresById.p_sintesis_premisas) return null;
  return (
    <Linea texto={`Sugerencia: ${formatoConteo(s.slots.length)} preguntas de Sí o No en un solo gráfico`} motivo={'Una fila por pregunta con el porcentaje de "Sí"'}
      etiqueta="Reunir las preguntas de Sí o No"
      onAplicar={() => {
        setSlideTipo(slide.id, cambio.tipo, cambio.payload);
        toast.exito("Preguntas de Sí o No reunidas", { accion: { label: "Deshacer", onSelect: () => undo() } });
      }} />
  );
}

function Linea({ texto, motivo, etiqueta, onAplicar }: { texto: string; motivo: string; etiqueta: string; onAplicar: () => void }) {
  return (
    <div className="pulso-sugerencia" data-qa="sugerencia-grafico">
      <span>
        <span className="pulso-sugerencia-texto">{texto}</span>
        {motivo && <span className="pulso-f6-dato-ayuda">{motivo}</span>}
      </span>
      <PulsoButton variant="ghost" size="sm" aria-label={etiqueta} onClick={onAplicar}>Aplicar</PulsoButton>
    </div>
  );
}
