import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { SelectedBlock } from "../../../../api/hojasRuta";
import { lectorNseDelMarco, ordenNse, TEXTO_FUERA_DEL_MARCO, TEXTO_MARCO_SIN_CARGAR } from "./nseDeManzana";
import { SeleccionCajon } from "./SeleccionPaneles";

// Z8: el sorteo no trae `nse_nivel`; el NSE sale de la manzana del marco, la misma que lee "¿Se parece al marco?".
const bloque = (id: string, extra: Partial<SelectedBlock> = {}): SelectedBlock => ({
  id_manzana: id, departamento: "LIMA", provincia: "LIMA", distrito: "ATE", ubigeo: id.slice(0, 6), zona: id.slice(6, 11),
  manzana: id.slice(11), viviendas: 34, poblacion: 120, territorio_muestral: `${id.slice(0, 6)}-${id.slice(6, 11)}`,
  metodo: "pps", orden_seleccion: 1, hoja_num: 1, rango_inicio: 1, rango_fin: 8, entrevistas: 8, medida_tamano: 34,
  lat: null, lon: null, tipo_manzana: "titular", ...extra,
});

const marco = new Map([
  ["150103001000390", { nse: 3 }],
  ["150103003000200", { nse: 4 }],
  ["150103006000530", { nse: 0 }],
]);
const leer = lectorNseDelMarco(marco, new Set(["150103"]));

describe("NSE de la manzana sorteada", () => {
  it("cruza por id_manzana con el marco y rotula el nivel", () => {
    expect(leer(bloque("150103001000390"))).toEqual({ nivel: 3, texto: "Medio", cruce: "marco" });
    expect(leer(bloque("150103003000200")).texto).toBe("Medio bajo");
    expect(leer(bloque("150103006000530"))).toEqual({ nivel: 0, texto: "Sin dato", cruce: "marco" });
  });

  it("una manzana que no está en un distrito cargado lo dice", () => {
    expect(leer(bloque("150103099999999"))).toEqual({ nivel: null, texto: TEXTO_FUERA_DEL_MARCO, cruce: "fuera-del-marco" });
  });

  it("un distrito sin geometría todavía no se da por fuera del marco", () => {
    expect(leer(bloque("150132001000010", { distrito: "SAN JUAN DE LURIGANCHO" }))).toEqual({ nivel: null, texto: TEXTO_MARCO_SIN_CARGAR, cruce: "marco-sin-cargar" });
  });

  it("no cruza por posición: el orden del sorteo no cambia el nivel", () => {
    const a = bloque("150103003000200", { orden_seleccion: 1 });
    const b = bloque("150103001000390", { orden_seleccion: 2 });
    expect([a, b].map((x) => leer(x).texto)).toEqual(["Medio bajo", "Medio"]);
  });

  it("ordena de alto a bajo, luego sin dato y al final lo que no cruzó", () => {
    const orden = ["150103099999999", "150103006000530", "150103001000390", "150103003000200"].map((id) => ordenNse(leer(bloque(id))));
    expect(orden).toEqual([7, 6, 3, 4]);
  });
});

describe("Tabla de titulares", () => {
  const html = () => renderToStaticMarkup(
    <MemoryRouter initialEntries={["/hojas-ruta?seccion=seleccion&pestana=titulares"]}>
      <SeleccionCajon titulares={[bloque("150103001000390"), bloque("150103099999999", { hoja_num: 2 })]} reemplazos={[]} cuotas={null} nseDe={leer} />
    </MemoryRouter>,
  );

  it("muestra el NSE del marco y no un sin dato en silencio", () => {
    const h = html();
    expect(h).toContain(">Medio<");
    expect(h).toContain(TEXTO_FUERA_DEL_MARCO);
    expect(h).not.toContain("S/D");
  });

  it("lleva el identificador de manzana entero", () => {
    expect(html()).toContain(">150103001000390<");
  });
});
