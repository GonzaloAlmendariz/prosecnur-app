import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { agruparVias } from "../lienzo/calles";
import { capaDentroVigente, causaSinCalles, TEXTO_SIN_CALLES } from "./capaDentro";
import { decidirAlcance } from "./useVistaDistrito";
import { leyendaCalles } from "./SelectorCapaDentro";
import { VIAS_A_LA_VISTA, ViasPrincipales } from "./ViasPrincipales";

// Miraflores (Lima) y Cayma (Arequipa): ubigeos reales del registro de ciudades.
const MIRAFLORES = "150122";
const CAYMA = "040103";

describe("alcance `distrito=` en Territorio (Z1)", () => {
  const d = (distrito: string, ciudadAbierta: string | null, ciudadEnfocada: string | null, lectura: "nuevo" | "esperando" | "confirmado") =>
    decidirAlcance({ distrito, ciudadAbierta, ciudadEnfocada, lectura }).accion;

  it("en la ciudad abierta, un distrito de otra ciudad se quita", () => {
    expect(d(MIRAFLORES, "lima", null, "nuevo")).toBe("nada");
    expect(d(CAYMA, "lima", null, "nuevo")).toBe("quitar");
  });

  it("en el atlas, al abrir el enlace o recargar, enfoca la ciudad del distrito y espera a verla", () => {
    expect(decidirAlcance({ distrito: MIRAFLORES, ciudadAbierta: null, ciudadEnfocada: null, lectura: "nuevo" })).toEqual({ accion: "enfocar-ciudad", lectura: "esperando" });
    // Segunda corrida del efecto antes de que la ciudad llegue al store (StrictMode): no se quita.
    expect(d(MIRAFLORES, null, null, "esperando")).toBe("nada");
    expect(decidirAlcance({ distrito: MIRAFLORES, ciudadAbierta: null, ciudadEnfocada: "lima", lectura: "esperando" })).toEqual({ accion: "nada", lectura: "confirmado" });
  });

  it("en el atlas, si después se enfoca otra ciudad o todo el Perú, el distrito se quita", () => {
    expect(d(MIRAFLORES, null, "0401", "confirmado")).toBe("quitar");
    expect(d(MIRAFLORES, null, null, "confirmado")).toBe("quitar");
  });

  it("un ubigeo que no es de ninguna ciudad con cartografía se quita", () => {
    expect(d("999999", null, null, "nuevo")).toBe("quitar");
    expect(decidirAlcance({ distrito: "999999", ciudadAbierta: null, ciudadEnfocada: null, lectura: "nuevo", rural: false }).accion).toBe("quitar");
  });

  it("un distrito fuera de las ciudades se abre desde el atlas sin ciudad, espera el índice y se quita en una ciudad", () => {
    const OLMOS = "140308";
    // El índice nacional todavía no llega: no se decide.
    expect(decidirAlcance({ distrito: OLMOS, ciudadAbierta: null, ciudadEnfocada: null, lectura: "nuevo", rural: null })).toEqual({ accion: "nada", lectura: "nuevo" });
    // Está en el índice y no hay ciudad enfocada: se queda.
    expect(decidirAlcance({ distrito: OLMOS, ciudadAbierta: null, ciudadEnfocada: null, lectura: "nuevo", rural: true }).accion).toBe("nada");
    // Con una ciudad enfocada, primero la suelta (su "ciudad" es ninguna).
    expect(decidirAlcance({ distrito: OLMOS, ciudadAbierta: null, ciudadEnfocada: "lima", lectura: "nuevo", rural: true }).accion).toBe("enfocar-ciudad");
    // Con una ciudad abierta no corresponde.
    expect(decidirAlcance({ distrito: OLMOS, ciudadAbierta: "lima", ciudadEnfocada: null, lectura: "nuevo", rural: true }).accion).toBe("quitar");
  });
});

describe("capa y vacío de la vista de distrito (Z3, Z5)", () => {
  it("la primera vez abre Calles; después, la elegida", () => {
    expect(capaDentroVigente(null)).toBe("calles");
    expect(capaDentroVigente("nse")).toBe("nse");
  });

  it("sin vías dice la causa: fuera de las ciudades del atlas, o la cartografía sin vías", () => {
    expect(causaSinCalles(CAYMA, 0)).toBe("sin-vias");
    expect(causaSinCalles("999999", 0)).toBe("fuera-de-cobertura");
    expect(causaSinCalles(MIRAFLORES, 0)).toBe("sin-vias");
    expect(causaSinCalles(MIRAFLORES, 12)).toBeNull();
    expect(causaSinCalles(MIRAFLORES, null)).toBeNull();
  });

  it("sin calles, la causa se dice una sola vez, en el vacío de Vías principales y no en la leyenda (Z15 c)", () => {
    expect(leyendaCalles("fuera-de-cobertura")).toBeNull();
    expect(renderToStaticMarkup(<>{leyendaCalles(null)}</>)).toContain("Avenida");
    const html = renderToStaticMarkup(<ViasPrincipales grupos={[]} sinCalles="fuera-de-cobertura" resaltada={null} encuadrada={null} onResaltar={() => {}} onEncuadrar={() => {}} />);
    expect(html.split(TEXTO_SIN_CALLES["fuera-de-cobertura"]).length - 1).toBe(1);
  });
});

describe("Vías principales en la tarjeta (Z4)", () => {
  const nada = () => undefined;
  const props = { resaltada: null, encuadrada: null, onResaltar: nada, onEncuadrar: nada };

  it("cada estado vacío tiene su texto dentro de la sección", () => {
    expect(renderToStaticMarkup(<ViasPrincipales grupos={null} sinCalles={null} {...props} />)).toContain("Cargando las calles del distrito");
    expect(renderToStaticMarkup(<ViasPrincipales grupos={[]} sinCalles="fuera-de-cobertura" {...props} />)).toContain(TEXTO_SIN_CALLES["fuera-de-cobertura"]);
    expect(renderToStaticMarkup(<ViasPrincipales grupos={[]} sinCalles={null} {...props} />)).toContain("Vías sin nombre");
  });

  it("muestra las primeras de cada grupo y ofrece el resto", () => {
    const vias = Array.from({ length: VIAS_A_LA_VISTA + 3 }, (_, i) => ({ nombre: `AV. NUMERO ${i}`, rango: 2 as const, longitudM: 1000 - i, caja: [0, 0, 1, 1] as [number, number, number, number] }));
    const html = renderToStaticMarkup(<ViasPrincipales grupos={agruparVias(vias)} sinCalles={null} {...props} />);
    expect(html.match(/class="hr-vias-fila"/g)).toHaveLength(VIAS_A_LA_VISTA);
    expect(html).toContain(`Ver las ${VIAS_A_LA_VISTA + 3} avenidas`);
    expect(html).toContain("Avenidas");
    expect(html).toContain("data-qa-geometry-group");
  });
});
