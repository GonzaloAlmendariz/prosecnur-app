/**
 * Oleada 2, línea B: Barridos por grupo › Selección (4.4, 4.11, 4.12, 4.13).
 * - 4.11 (C5): un actor sin marco ni selección no dice "Listo" en su pestaña.
 * - 4.4 y 4.12, como la maqueta: la mesa del actor con su rail; dentro, la cabecera de la pestaña, el listado de
 *   envío, el selector de actor y los pasos de la sección, en ese orden.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { CalcMuestraComponente, CalcMuestraTecnica } from "../../../../api/calcMuestra";
import { tecnicaDelActor } from "../actores";
import { SeleccionActoresVista } from "../SeleccionActores";
import type { ActorDelSelector } from "../SelectorActor";

function actor(id: string, nombre: string, tecnica: CalcMuestraTecnica): CalcMuestraComponente {
  return { id, actor: nombre, actor_id: id, tecnica, marco: { marco_validado: 0 } } as unknown as CalcMuestraComponente;
}

const ACTORES = [actor("cmp-adm", "Personal administrativo", "intencion_censal"), actor("cmp-egr", "Egresados", "prob_aleatorio_simple")];
const SELECTOR: ActorDelSelector[] = [
  { id: "cmp-adm", nombre: "Personal administrativo", tecnica: tecnicaDelActor("intencion_censal"), estado: { fase: "sin_marco", etiqueta: "Sin marco", detalle: "" }, conMarco: false },
  { id: "cmp-egr", nombre: "Egresados", tecnica: tecnicaDelActor("prob_aleatorio_simple"), estado: { fase: "marco", etiqueta: "Marco declarado", detalle: "N=9,850" }, conMarco: true },
];

function vista(pestana: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/calc-muestra?modo=acreditacion&seccion=seleccion&pestana=${pestana}`]}>
      <SeleccionActoresVista
        actores={SELECTOR}
        activo={ACTORES[0]}
        cargado
        onElegir={() => {}}
        pestana={pestana}
        antes={<div id="listado-de-prueba">Listado de envío</div>}
      />
    </MemoryRouter>,
  );
}

describe("Barridos por grupo › Selección", () => {
  it.each(["seleccion-marco", "seleccion-sorteo", "seleccion-unidades"])("sin marco ni selección, %s no dice Listo", (pestana) => {
    const html = vista(pestana);
    expect(html).toContain("pulso-tab-heading");
    expect(html).not.toMatch(/class="pulso-tab-heading-estado" data-estado="listo"/);
  });

  it("orden de la maqueta: cabecera de la pestaña, listado de envío, selector de actor y pasos, dentro del tabpanel", () => {
    const html = vista("seleccion-sorteo");
    const panel = html.indexOf('role="tabpanel"');
    const cabecera = html.indexOf("Selección de Personal administrativo, pestaña 2 de 4");
    const listado = html.indexOf('id="listado-de-prueba"');
    const selector = html.indexOf('aria-label="Actores del estudio"');
    const pasos = html.indexOf('aria-label="Pasos de Selección de Personal administrativo"');
    expect(panel).toBeGreaterThan(-1);
    expect(cabecera).toBeGreaterThan(panel);
    expect(listado).toBeGreaterThan(cabecera);
    expect(selector).toBeGreaterThan(listado);
    expect(pasos).toBeGreaterThan(selector);
  });

  // Desde el 09-12-2026 cada paso abre su pestaña (Gonzalo: hacer clic en la barra no cambiaba la vista).
  it("los pasos son los de la sección, el actual marcado, y cada uno es un botón", () => {
    const html = vista("seleccion-sorteo");
    const pasos = html.slice(html.indexOf('class="cmg-pasos"'), html.indexOf("</ol>", html.indexOf('class="cmg-pasos"')));
    expect(pasos).toContain("Archivo");
    expect(pasos).toContain("Selección aleatoria");
    expect(pasos).toContain("Resumen");
    expect(pasos).toContain("Unidades");
    expect(pasos).toMatch(/aria-current="step"[^>]*>[\s\S]*Selección aleatoria/);
    expect(pasos.match(/<button/g)).toHaveLength(4);
    expect(pasos).not.toContain("<a ");
  });

  it("el chip de cada actor lleva su detalle", () => {
    expect(vista("seleccion-sorteo")).toContain("N=9,850");
  });
});
