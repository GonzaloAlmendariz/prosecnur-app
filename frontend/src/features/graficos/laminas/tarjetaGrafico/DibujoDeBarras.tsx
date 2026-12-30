// "Forma de dibujo" en los ajustes de Barras: barras, lista ordenada o líneas y círculos (formaDeDibujo.ts).

import type { GraficadorRef } from "../../../../api/graficos";
import { usePlanStore } from "../../store";
import { useGraficosRegistry } from "../../useGraficosRegistry";
import { parseVarRef, useVariables } from "../../useVariables";
import { OpcionesConDibujo } from "../opcionesDibujadas/OpcionesConDibujo";
import { conFormaDeDibujo, formaDeDibujo, FORMAS_DE_DIBUJO, type FormaDeDibujo } from "./formaDeDibujo";

export function DibujoDeBarras({ slideId, slot, valor }: { slideId: string; slot: string; valor: GraficadorRef }) {
  const setSlot = usePlanStore((s) => s.setSlot);
  const { graficadoresById } = useGraficosRegistry();
  const { variables } = useVariables();
  const ref = parseVarRef(typeof valor.args?.var === "string" ? valor.args.var : "");
  const varias = !!variables.find((v) => v.name === ref.name && (!ref.source || v.source === ref.source))?.tipo.trim().toLowerCase().startsWith("select_multiple");
  const actual = formaDeDibujo(valor);
  // Una pregunta de varias respuestas solo se dibuja como lista: "Barras" cuenta una respuesta por persona.
  const opciones = FORMAS_DE_DIBUJO.filter((f) => f.value === actual || f.value !== "barras" || !varias);
  return (
    <OpcionesConDibujo id={`${slideId}-${slot}-forma-dibujo`} rotulo="Forma de dibujo" graficador={valor.graficador} arg="forma_dibujo"
      opciones={opciones} valor={actual} onCambio={(v) => { if (v !== actual) setSlot(slideId, slot, conFormaDeDibujo(valor, v as FormaDeDibujo, graficadoresById)); }} />
  );
}
