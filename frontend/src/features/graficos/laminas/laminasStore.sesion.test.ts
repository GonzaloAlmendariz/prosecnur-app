// @vitest-environment happy-dom
import { expect, test } from "vitest";
import type { Slide } from "../../../api/graficos";
import { PREVIA_APAGADA, textosDe } from "./previaLaminas";
import { EVENTOS_QUE_OLVIDAN_TEXTOS, useLaminasUi } from "./laminasStore";

const lamina = (texto: string): Slide => ({ id: "l1", tipo: "p_slide_1_grafico_narrativo", payload: { texto } } as Slide);

test.each(EVENTOS_QUE_OLVIDAN_TEXTOS)("%s olvida los textos sin confirmar y la vista previa", (ev) => {
  const s = useLaminasUi.getState();
  s.alternarPreviaLamina("l1");
  s.congelarTextos("l1", textosDe(lamina("Viejo")));
  window.dispatchEvent(new Event(ev));
  expect(useLaminasUi.getState().textosCongelados).toEqual({});
  expect(useLaminasUi.getState().previa).toEqual(PREVIA_APAGADA);
});
