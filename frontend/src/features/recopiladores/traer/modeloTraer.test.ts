import { describe, expect, it } from "vitest";

import type { DestinoDePieza, PiezaImportable } from "../../../api/materialTraer";
import { normalizarOferta } from "../../../api/materialTraer";
import { avisoDeLaCopia, choque, destinoPropuesto, elegirGrupo, eleccionInicial, gruposDeLaOferta, motivoDelGrupo, piezaDeLaPestana, sePuedeCopiar } from "./modeloTraer";

const destino = (id: string, cambio: Partial<DestinoDePieza> = {}): DestinoDePieza => ({ id, name: id, nueva: false, actual: "", igual: false, misma_ronda: false, ...cambio });
const pieza = (id: string, cambio: Partial<PiezaImportable> = {}): PiezaImportable => ({
  id, pieza: "guion", tipo: "telefonica", titulo: "Guion de llamada", campana: "Barrido", resumen: "6 pasos", detalle: [], enlaces: 0, motivo: "",
  destinos: [destino("telefonica.principal")], ...cambio,
});
const oferta = (...piezas: PiezaImportable[]) => ({ estudio: "Estudio 2025", propio: false, piezas });

describe("Importar de otro estudio", () => {
  it("propone lo que no reemplaza nada y deja a mano correos y contacto", () => {
    const o = oferta(
      pieza("guion:a"),
      pieza("status:a", { pieza: "status", destinos: [destino("telefonica.principal", { actual: "5 estados" })] }),
      pieza("correo:x", { pieza: "correo", tipo: "correo", destinos: [destino("nueva", { nueva: true })] }),
      pieza("contacto:t", { pieza: "contacto", tipo: "territorial", destinos: [destino("territorial.principal")] }),
    );
    expect(eleccionInicial(o, null)).toEqual({ "guion:a": "telefonica.principal" });
  });

  it("dice una sola vez el motivo que comparte todo el grupo", () => {
    const sin = { destinos: [], motivo: "El estudio abierto no usa este tipo de campaña." };
    expect(motivoDelGrupo([pieza("a", sin), pieza("b", sin)])).toBe(sin.motivo);
    expect(motivoDelGrupo([pieza("a", sin), pieza("b")])).toBe("");
  });

  it("lo que este estudio no usa va después de lo que se puede importar", () => {
    const sin = { destinos: [], motivo: "El estudio abierto no usa este tipo de campaña." };
    const o = oferta(pieza("a", sin), pieza("b", { pieza: "correo", tipo: "correo", destinos: [destino("nueva", { nueva: true })] }));
    expect(gruposDeLaOferta(o).map((g) => g.titulo)).toEqual(["Correo", "Campaña telefónica"]);
  });

  it("desde una pestaña marca solo su pieza, aunque reemplace lo que hay", () => {
    const o = oferta(pieza("guion:a"), pieza("status:a", { pieza: "status", destinos: [destino("telefonica.principal", { actual: "5 estados" })] }));
    expect(eleccionInicial(o, "status")).toEqual({ "status:a": "telefonica.principal" });
  });

  it("con dos guiones de origen marca uno solo por campaña y avisa si se eligen los dos", () => {
    const o = oferta(pieza("guion:a"), pieza("guion:b"));
    expect(Object.keys(eleccionInicial(o, null))).toEqual(["guion:a"]);
    expect(choque(o, { "guion:a": "telefonica.principal", "guion:b": "telefonica.principal" })).toContain("deja uno");
    expect(choque(o, { "guion:a": "telefonica.principal" })).toBeNull();
  });

  it("dos correos pueden crear campañas nuevas, pero no la misma ronda", () => {
    const correo = (id: string) => pieza(id, { pieza: "correo", tipo: "correo", destinos: [destino("nueva"), destino("nueva:1:Docentes", { name: "Docentes, ronda 1" })] });
    const o = oferta(correo("correo:a"), correo("correo:b"));
    expect(choque(o, { "correo:a": "nueva", "correo:b": "nueva" })).toBeNull();
    expect(choque(o, { "correo:a": "nueva:1:Docentes", "correo:b": "nueva:1:Docentes" })).toBe("Dos correos van a Docentes, ronda 1: elige otra ronda.");
  });

  it("lo que ya es igual no se ofrece y el destino vacío va primero", () => {
    expect(sePuedeCopiar(pieza("g", { destinos: [destino("a", { igual: true })] }))).toBe(false);
    expect(destinoPropuesto(pieza("g", { destinos: [destino("a", { igual: true }), destino("b", { actual: "2 pasos" }), destino("c")] }))?.id).toBe("c");
  });

  it("elegir todos manda cada correo a su mismo público y ronda, y ninguno a otra", () => {
    const rondas = (mia: string) => ["correo.est-r1", "correo.doc-r1"].map((id) => destino(id, { actual: "el correo", misma_ronda: id === mia }));
    const correo = (id: string, mia: string) => pieza(id, { pieza: "correo", tipo: "correo", destinos: rondas(mia) });
    const piezas = [correo("correo:a", "correo.doc-r1"), correo("correo:b", "correo.est-r1"), correo("correo:c", "")];
    expect(elegirGrupo(piezas, {})).toEqual({ "correo:a": "correo.doc-r1", "correo:b": "correo.est-r1" });
    expect(destinoPropuesto(piezas[0])?.id).toBe("correo.doc-r1");
  });

  it("agrupa por tipo de campaña y lee la respuesta de R con escalares sueltos", () => {
    const o = normalizarOferta({
      estudio: ["Estudio 2025"], propio: [false],
      piezas: [
        { id: "logos:estudio", pieza: "logos", tipo: "estudio", titulo: "Logos", resumen: "1 logo", detalle: "a.png", destinos: [{ id: "estudio", name: "Este estudio", nueva: false, igual: false }] },
        { id: "guion:a", pieza: "guion", tipo: "telefonica", titulo: "Guion de llamada", detalle: {}, destinos: {} },
        { id: "x", pieza: "desconocida", tipo: "telefonica" },
      ],
    });
    expect(gruposDeLaOferta(o).map((g) => g.titulo)).toEqual(["Campaña telefónica", "Estudio"]);
    expect(o.piezas[0].detalle).toEqual(["a.png"]);
    expect(o.piezas).toHaveLength(2);
  });

  it("el aviso dice lo que queda por revisar en los correos", () => {
    const r = { copiadas: 2, campanas: [], creadas: 0, imagenes_faltan: 1, enlaces_fijos: 2, deshacer: "t" };
    expect(avisoDeLaCopia(r)).toEqual({
      mensaje: "2 elementos importados",
      revisar: "2 enlaces escritos en los correos apuntan a lo del otro estudio y 1 imagen no venía en el archivo.",
    });
    expect(avisoDeLaCopia({ ...r, copiadas: 1, imagenes_faltan: 0, enlaces_fijos: 0 })).toEqual({ mensaje: "1 elemento importado", revisar: "" });
  });

  it("la cabecera ofrece importar solo donde hay algo que importar", () => {
    expect(piezaDeLaPestana("telefonica", "guion")).toBe("guion");
    expect(piezaDeLaPestana("telefonica", "casos")).toBeNull();
  });
});
