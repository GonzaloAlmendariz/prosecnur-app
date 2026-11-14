/**
 * Oleada 2, línea B, ítems 3.7 y 4.11 (C5): el chip de estado de la pestaña
 * decía "Listo" en todas, también sobre "Falta el marco muestral" y "Todavía
 * no hay selección". El estado sale de que la superficie tenga su contenido.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { CalcMuestraEstudio, CalcMuestraWorkspace } from "../../../../api/calcMuestra";
import { defaultComponente } from "../../sharedCore";
import { labelMarcoOcasional } from "../marcoOcasional";
import { MesaGeneral } from "../MesaGeneral";
import { estadoDePestana, type ContenidoDeLaMesa } from "../modeloPestanas";

const VACIO: ContenidoDeLaMesa = {
  formaElegida: false,
  archivoDeclarado: false,
  N: 0,
  fichaConTitulo: false,
  calculado: false,
  estratifica: false,
  sorteable: true,
  sorteo: "sin-sorteo",
};

describe("estado de cada pestaña según su contenido", () => {
  it("sin marco ni selección, ninguna pestaña dice Listo", () => {
    for (const id of [
      "marco-forma", "marco-archivo", "marco-ficha", "metodo-tecnica", "metodo-parametros",
      "metodo-memoria", "metodo-estratos", "seleccion-marco", "seleccion-sorteo", "seleccion-corrida", "seleccion-unidades",
    ]) {
      expect(estadoDePestana(id, VACIO), id).toBeNull();
    }
  });

  it("con contenido, cada pestaña dice el suyo", () => {
    const lleno: ContenidoDeLaMesa = {
      formaElegida: true, archivoDeclarado: true, N: 1200, fichaConTitulo: true,
      calculado: true, estratifica: true, sorteable: true, sorteo: "vigente",
    };
    expect(estadoDePestana("marco-forma", lleno)).toBe("listo");
    expect(estadoDePestana("marco-archivo", lleno)).toBe("listo");
    expect(estadoDePestana("metodo-parametros", lleno)).toBe("listo");
    expect(estadoDePestana("metodo-estratos", lleno)).toBe("listo");
    expect(estadoDePestana("seleccion-unidades", lleno)).toBe("listo");
  });

  it("a medias se dice: N sin archivo, marco sin cálculo, selección desactualizada", () => {
    expect(estadoDePestana("marco-archivo", { ...VACIO, N: 500 })).toBe("parcial");
    expect(estadoDePestana("metodo-parametros", { ...VACIO, N: 500 })).toBe("parcial");
    expect(estadoDePestana("seleccion-sorteo", { ...VACIO, sorteo: "desactualizado" })).toBe("atencion");
  });

  it("una técnica que no selecciona no marca Selección como lista", () => {
    expect(estadoDePestana("seleccion-sorteo", { ...VACIO, sorteable: false, sorteo: "vigente" })).toBeNull();
  });
});

describe("la cabecera de la pestaña de Muestra general no dice Listo sobre una superficie vacía", () => {
  const workspace = {
    notas_diseno: "", fuente_marco: "", marco_disponible: "", unidad_observacion: "", unidad_muestreo: "",
    variables_control: [], escenarios: [],
  } as unknown as CalcMuestraWorkspace;
  const estudio = {
    titulo: "", modo_trabajo: "estimacion_preliminar",
    contexto: { cliente: "", tipo_cliente: "", descripcion_libre: "" },
    componentes: [defaultComponente({ id: "c1", actor: "Hogares" })],
  } as unknown as CalcMuestraEstudio;
  const noop = () => {};

  function mesa(seccion: string, pestana: string, ws: CalcMuestraWorkspace = workspace) {
    return renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/calc-muestra?modo=marco-disponible&seccion=${seccion}&pestana=${pestana}`]}>
        <MesaGeneral
          estudio={estudio} workspace={ws} activeSection={seccion}
          onTitulo={noop} onContexto={noop} onPatchEstudio={noop} onWorkspace={noop} onComponente={noop}
          onReplaceComponente={noop} onEnsureKind={noop} onCalcular={noop} onMonitoreo={noop}
          calculando={false} reporteListo={false}
          reporte={{ resultados: 0, disponible: false, estado: { fase: "inactiva" }, onCerrar: noop, onGenerar: noop }}
          onCambiarTipo={noop}
        />
      </MemoryRouter>,
    );
  }

  it.each([
    ["marco", "marco-forma"],
    ["marco", "marco-archivo"],
    ["metodo", "metodo-tecnica"],
    ["seleccion", "seleccion-sorteo"],
    ["seleccion", "seleccion-unidades"],
  ])("%s › %s", (seccion, pestana) => {
    const html = mesa(seccion, pestana);
    expect(html).toContain("pulso-tab-heading");
    expect(html).not.toMatch(/class="pulso-tab-heading-estado" data-estado="listo"/);
  });

  it("Forma del marco: un texto libre en el campo no es una forma elegida; una forma sí", () => {
    const listo = /class="pulso-tab-heading-estado" data-estado="listo"/;
    expect(mesa("marco", "marco-forma", { ...workspace, marco_disponible: "Universo validado" })).not.toMatch(listo);
    expect(mesa("marco", "marco-forma", { ...workspace, marco_disponible: labelMarcoOcasional("estratos") })).toMatch(listo);
  });
});
