/**
 * Checklist QA aulas o3b, ítem 8 (Estudio):
 * - el estado de Marco en "Recorrido del estudio" sale de la misma función que
 *   usa Selección para decir que el marco necesita reconstruirse;
 * - el mapa del recorrido lleva una flecha entre cajas.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { marcoCriteriosDesactualizado } from "../../shared/frame";
import { normalizeUniversityAulasConfig } from "../../shared/study";
import { estadosDelRecorrido, marcoDesactualizadoDelWorkspace } from "../recorridoEstado";
import { MapaDelRecorrido, RecorridoEstudioPanel } from "../RecorridoEstudioPanel";

const workspaceCon = (criterios: Record<string, unknown>) => ({
  version: 2,
  aulas_config: { criterios_seleccion: criterios },
}) as unknown as CalcMuestraWorkspace;

const frameCon = (criterios: Record<string, unknown>) => ({
  criterios_seleccion: criterios,
  aula_frame: [{ classroom_id: "CH-1", included: true }],
}) as unknown as CalcMuestraAulasState["frame"];

const CRIT_A = { byVariable: { modality: { mode: "include", categories: ["PRESENCIAL"] } } };
const CRIT_B = { byVariable: { modality: { mode: "include", categories: ["VIRTUAL"] } } };

describe("estado de Marco en el recorrido (o3b, 8)", () => {
  it("coincide con la función de Selección para el mismo marco y la misma configuración", () => {
    for (const [frame, ws] of [[frameCon(CRIT_A), workspaceCon(CRIT_A)], [frameCon(CRIT_A), workspaceCon(CRIT_B)]] as const) {
      const cfg = normalizeUniversityAulasConfig(ws.aulas_config);
      const seleccion = marcoCriteriosDesactualizado(frame, cfg.criterios_seleccion, cfg.teacher_type_orden, { config: cfg, opcionalesActivos: [] });
      expect(marcoDesactualizadoDelWorkspace(frame, ws, [])).toBe(seleccion);
    }
    // Selección también mira los opcionales guardados en el workspace: basta uno de los dos.
    const conGuardados = { ...workspaceCon(CRIT_A), motor_recorrido: { decisiones: { opcionalesActivos: ["c8"] } } } as unknown as CalcMuestraWorkspace;
    const cfg = normalizeUniversityAulasConfig(conGuardados.aulas_config);
    const frame = frameCon(CRIT_A);
    const seleccion = marcoCriteriosDesactualizado(frame, cfg.criterios_seleccion, cfg.teacher_type_orden, { config: cfg, opcionalesActivos: [] })
      || marcoCriteriosDesactualizado(frame, cfg.criterios_seleccion, cfg.teacher_type_orden, { config: cfg, opcionalesActivos: ["c8"] });
    expect(marcoDesactualizadoDelWorkspace(frame, conGuardados, [])).toBe(seleccion);
    // El caso discrimina: con criterios distintos el marco queda desactualizado.
    expect(marcoDesactualizadoDelWorkspace(frameCon(CRIT_A), workspaceCon(CRIT_A), [])).toBe(false);
    expect(marcoDesactualizadoDelWorkspace(frameCon(CRIT_A), workspaceCon(CRIT_B), [])).toBe(true);
  });

  it("con el marco desactualizado, Marco dice Por reconstruir y no Listo", () => {
    const estados = estadosDelRecorrido({ definicion: "ready", marco: "ready", calculo: "ready", aulas: "working", salidas: "pending" }, true);
    expect(estados.marco).toEqual({ tone: "warn", label: "Por reconstruir" });
    expect(estados.definicion.label).toBe("Listo");
    const html = renderToStaticMarkup(<RecorridoEstudioPanel estados={estados} />);
    const fila = html.slice(html.indexOf(">Marco<"), html.indexOf(">Cálculo<"));
    expect(fila).toContain("Por reconstruir");
    expect(fila).not.toContain(">Listo<");
  });

  it("con el marco al día, Marco conserva su estado", () => {
    const estados = estadosDelRecorrido({ marco: "ready" }, false);
    expect(estados.marco).toEqual({ tone: "success", label: "Listo" });
  });

  it("el mapa dibuja una flecha entre cada par de cajas", () => {
    const cajas = ["base", "marco", "calculo", "seleccion", "entrega"].map((id) => ({ id, rotulo: id, valor: "1", detalle: "d" }));
    const html = renderToStaticMarkup(<MapaDelRecorrido cajas={cajas} conCifras />);
    expect(html.match(/cmv2-recorrido-flecha/g)?.length).toBe(4);
  });
});
