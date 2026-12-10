import type { JSX } from "react";
/**
 * Oleada 2, línea A (Muestra general): curvas en Parámetros (3.1), gráfico de
 * reparto en Estratos (3.2), tarjetas de elección con ícono en cuadro (3.8),
 * Ficha con identidad en tabla y variables en tabla con el interruptor del
 * módulo (3.9) y cadena del n en tarjetas con flecha y la última destacada (3.10).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { CalcMuestraComponente, CalcMuestraEstudio, CalcMuestraWorkspace } from "../../../../api/calcMuestra";
import { normalizeCalcMuestraCatalogoParametros, type CalcMuestraCatalogoParametros } from "../../../../api/calcMuestraGeneral";
import { defaultComponente } from "../../sharedCore";
import { EstratosGeneralVista } from "../EstratosGeneral";
import { FichaEstudio } from "../FichaEstudio";
import { MarcoShapeSelector } from "../MarcoShapeSelector";
import { MetodoGeneralVista } from "../MetodoGeneral";
import { filasDelRepartoEnEstratos } from "../modeloEstratos";
import { curvasDeParametros } from "../modeloParametros";
import { VariablesControl } from "../VariablesControl";

const CATALOGO = normalizeCalcMuestraCatalogoParametros({
  ok: true,
  tecnicas: [
    {
      tecnica: "prob_aleatorio_simple",
      parametros: [
        { clave: "tipo_indicador", rotulo: "Qué se estima", ayuda: "", tipo: "opciones", opciones: ["proporcion", "media"] },
        { clave: "z", rotulo: "Confianza", ayuda: "" },
        { clave: "e", rotulo: "Margen de error", ayuda: "" },
        { clave: "p", rotulo: "Proporción esperada", ayuda: "" },
        { clave: "cv", rotulo: "Coeficiente de variación", ayuda: "" },
      ],
    },
    { tecnica: "intencion_censal", parametros: [{ clave: "tasa_respuesta", rotulo: "Tasa de respuesta", ayuda: "" }] },
  ],
}) as CalcMuestraCatalogoParametros;

function comp(patch: Partial<CalcMuestraComponente> = {}): CalcMuestraComponente {
  const base = defaultComponente({ id: "c1", actor: "Hogares" });
  return { ...base, ...patch, parametros: { ...base.parametros, z: 1.96, p: 0.5, ...(patch.parametros ?? {}) } };
}

const conRouter = (nodo: JSX.Element) => renderToStaticMarkup(<MemoryRouter>{nodo}</MemoryRouter>);

function metodo(c: CalcMuestraComponente, pestana: string) {
  return conRouter(
    <MetodoGeneralVista
      comp={c}
      pestana={pestana}
      calculando={false}
      onCalcular={() => {}}
      onComponente={() => {}}
      onReplaceComponente={() => {}}
      catalogo={{ fase: "listo", catalogo: CATALOGO }}
      marcoLeido
      marcoN={12480}
      onReintentar={() => {}}
    />,
  );
}

describe("3.1 Curvas de confianza y proporción en Parámetros", () => {
  it("aparecen sólo si la técnica consume z y p de una proporción", () => {
    expect(curvasDeParametros(CATALOGO, comp())).toEqual({ z: 1.96, nivel: "95 %", p: 0.5 });
    expect(curvasDeParametros(CATALOGO, comp({ tecnica: "intencion_censal" }))).toBeNull();
    expect(curvasDeParametros(CATALOGO, comp({ parametros: { tipo_indicador: "media" } as CalcMuestraComponente["parametros"] }))).toBeNull();
    expect(curvasDeParametros(null, comp())).toBeNull();
    // Un z fuera de los tres niveles se dibuja sin nombre de nivel.
    expect(curvasDeParametros(CATALOGO, comp({ parametros: { z: 2.2 } as CalcMuestraComponente["parametros"] }))?.nivel).toBeNull();
  });

  it("el panel se monta bajo los parámetros con el valor vigente, sin recalcular", () => {
    const html = metodo(comp({ parametros: { z: 2.576, p: 0.3 } as CalcMuestraComponente["parametros"] }), "metodo-parametros");
    expect(html).toContain("Cómo pesan la confianza y la proporción en el n");
    expect(html).toContain('data-qa-geometry-group="calc-muestra/general-curvas"');
    expect(html).toContain(">99 %<");
    expect(html).toContain("p = 0.3, varianza 0.21");
    // Sin los ámbitos de aulas.
    expect(html).not.toContain("Facultades");
    expect(metodo(comp({ tecnica: "intencion_censal" }), "metodo-parametros")).not.toContain("Cómo pesan la confianza");
  });
});

describe("3.2 Gráfico de reparto bajo la tabla de Estratos", () => {
  const resultado = {
    n_teorico: 226, n_objetivo: 226, n_operativo: 323, precision_alcanzada: 0.05, sobremuestra: 0,
    formula_n: "neyman",
    distribucion_estratos: [
      { estrato: "Norte", N: 3000, n: 110, n_campo: 157, precision_e: 0.05, regla: "proporcional" },
      { estrato: "Sur", N: 2000, n: 116, n_campo: 166, precision_e: 0.07, regla: "piso_30" },
    ],
  } as unknown as CalcMuestraComponente["resultado"];

  it("sólo con técnica estratificada, cálculo y más de un estrato", () => {
    expect(filasDelRepartoEnEstratos({ tecnica: "prob_estratificado", resultado }).map((f) => f.etiqueta)).toEqual(["Norte", "Sur"]);
    expect(filasDelRepartoEnEstratos({ tecnica: "prob_aleatorio_simple", resultado })).toEqual([]);
    expect(filasDelRepartoEnEstratos({ tecnica: "prob_estratificado", resultado: null })).toEqual([]);
    const unEstrato = { ...resultado, distribucion_estratos: resultado!.distribucion_estratos!.slice(0, 1) } as CalcMuestraComponente["resultado"];
    expect(filasDelRepartoEnEstratos({ tecnica: "prob_estratificado", resultado: unEstrato })).toEqual([]);
  });

  it("se dibuja sin Ver como tabla, porque la tabla ya está arriba", () => {
    const html = conRouter(<EstratosGeneralVista comp={comp({ tecnica: "prob_estratificado", resultado })} marcoDeclarado onComponente={() => {}} />);
    expect(html).toContain("Reparto por estrato");
    expect(html).not.toContain("Ver como tabla");
    const sin = conRouter(<EstratosGeneralVista comp={comp({ tecnica: "prob_estratificado", resultado: null })} marcoDeclarado onComponente={() => {}} />);
    expect(sin).not.toContain("Reparto por estrato");
  });
});

describe("3.8 Tarjetas de elección compactas con ícono en cuadro", () => {
  it("Forma del marco: ícono en cuadro, grupo equal declarado", () => {
    const html = renderToStaticMarkup(<MarcoShapeSelector selected="estratos" onSelect={() => {}} />);
    expect(html).toContain('data-qa-geometry-group="calc-muestra/general-formas"');
    expect(html.match(/class="cmg-eleccion-icono"/g)).toHaveLength(6);
  });

  it("Técnica: cada tarjeta lleva su ícono en cuadro y su antetítulo", () => {
    const html = metodo(comp(), "metodo-tecnica");
    expect(html.match(/class="cmg-eleccion-icono"/g)).toHaveLength(9);
    expect(html).toContain('class="cmg-eleccion-antetitulo">Muestra probabilística<');
    expect(html).toContain("lucide-shuffle");
  });
});

describe("3.9 Ficha del estudio", () => {
  const estudio = { titulo: "T", contexto: { cliente: "", tipo_cliente: "", descripcion_libre: "" } } as unknown as CalcMuestraEstudio;
  const workspace = {
    fuente_marco: "", marco_disponible: "", unidad_observacion: "", unidad_muestreo: "",
    variables_control: [
      { id: "v1", label: "Distrito", tipo: "estrato", disponible: true },
      { id: "v2", label: "Edad", tipo: "cuota", disponible: false },
    ],
  } as unknown as CalcMuestraWorkspace;

  it("identidad en tabla clave y valor con Editar la ficha arriba de los campos", () => {
    const html = conRouter(<FichaEstudio variante="general" estudio={estudio} workspace={workspace} onContexto={() => {}} onWorkspace={() => {}} onCambiarTipo={() => {}} />);
    expect(html).toMatch(/<dt>Título<\/dt><dd>sin título<\/dd>/);
    expect(html).toMatch(/<dt>Cliente<\/dt>/);
    expect(html.indexOf("Editar la ficha")).toBeLessThan(html.indexOf("<input"));
    expect(html).not.toContain("se declaran una vez");
  });

  it("variables en tabla Variable, Uso, En el marco, con el interruptor del módulo", () => {
    const html = renderToStaticMarkup(<VariablesControl workspace={workspace} onWorkspace={() => {}} />);
    expect(html).toContain('class="pulso-table"');
    expect(html).toMatch(/>Variable<\/th><th[^>]*>Uso<\/th><th[^>]*>En el marco<\/th>/);
    expect(html.match(/class="pulso-switch cmg-switch-modulo"/g)).toHaveLength(2);
  });
});

describe("3.10 Cadena del n", () => {
  it("tarjetas a todo el ancho con flecha, grupo equal y la muestra a contactar destacada", () => {
    const html = metodo(comp(), "metodo-memoria");
    expect(html).toMatch(/data-variante="tarjetas"[^>]*data-qa-geometry-group="calc-muestra\/general-cadena-del-n" data-qa-geometry-contract="equal"/);
    expect(html.match(/lucide-arrow-right/g)).toHaveLength(2);
    expect(html).toMatch(/data-destacada="true"[^>]*>(?:(?!data-destacada).)*Muestra a contactar/);
  });
});
