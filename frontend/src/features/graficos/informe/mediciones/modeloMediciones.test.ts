import { describe, expect, it } from "vitest";
import { guardables, normalizeVistaMediciones, type VistaMediciones } from "../../../../api/graficosMediciones";
import { alternarRespuesta, celdaDe, conCifra, conCorte, conPegado, conPosicion, conPreguntas, errorDeNombre, laminaDe, leerCasos, leerPegado, leerPorcentaje, nombrePropuesto, ordenPropio, respuestasTomadas, sePuedeAgregar, sinPregunta } from "./modeloMediciones";

// Cifras inventadas. La forma es la que manda R: listas vacías como `{}` y valores sueltos en lugar de arreglos de uno.
const vista = (): VistaMediciones => normalizeVistaMediciones({
  ok: true, rotulo_actual: "2026",
  publicos: [
    { clave: "b|p=1", rotulo: "Estudiantes", total: false, casos: 100, visible: true },
    { clave: "b|p=2", rotulo: "Docentes", total: false, casos: 40, visible: true },
    { clave: "b", rotulo: "Total", total: true, casos: 140, visible: false },
  ],
  preguntas: [{ id: "q1", variable: "p1", corte: "3,4", indicador: "", rotulo: "", existe: true, actuales: [{ publico: "b|p=1", valor: 61, n: 98 }, { publico: "b|p=2", valor: {}, n: 0 }] }],
  anteriores: [
    { id: "m1", rotulo: "2024", origen: "escrita", fuente: "", detalles: {}, cifras: [{ pregunta: "q1", publico: "b|p=1", valor: 0, n: 310 }], estados: [{ pregunta: "q1", estado: "comparable", avisos: [], se_dibuja: true }], leidas: [], sin_publico: 0 },
    { id: "m2", rotulo: "2025", origen: "sav", fuente: "x.sav", detalles: { q1: { opciones: 4, texto: "Otro texto" } }, cifras: [{ pregunta: "q1", publico: "b|p=2", n: 50, opciones: { "3": 40.5, "4": 20 } }],
      estados: [{ pregunta: "q1", estado: "revisar", avisos: "El texto de la pregunta cambió.", se_dibuja: true }], leidas: [{ pregunta: "q1", publico: "b|p=2", valor: 61 }], sin_publico: 0 },
  ],
  candidatas: [
    { variable: "p1", rotulo: "Satisfacción", tipo: "una", bases: "b", corte_sugerido: "3,4", opciones: ["1", "2", "3", "4"].map((codigo) => ({ codigo, rotulo: `R${codigo}`, sustantiva: true })) },
    { variable: "m", rotulo: "Medios", tipo: "varias", bases: ["b"], corte_sugerido: "", opciones: [{ codigo: "a", rotulo: "Correo", sustantiva: true }, { codigo: "b", rotulo: "Redes", sustantiva: true }] },
  ],
  bases_del_estudio: "b",
});

describe("respuesta del motor", () => {
  it("un 0 es una cifra y lo que falta queda vacío", () => {
    const v = vista();
    expect(celdaDe(v.anteriores[0], "q1", "b|p=1")).toEqual({ valor: 0, n: 310, leida: false });
    expect(celdaDe(v.anteriores[0], "q1", "b|p=2").valor).toBeNull();
    expect(celdaDe(v.anteriores[1], "q1", "b|p=2")).toEqual({ valor: 61, n: 50, leida: true });
    expect(v.preguntas[0].actuales[1].valor).toBeNull();
    expect(v.anteriores[1].estados[0].avisos).toEqual(["El texto de la pregunta cambió."]);
    expect(normalizeVistaMediciones({}).publicos).toEqual([]);
  });
  it("se guarda sin lo calculado, y un público solo si se apartó de su valor de fábrica", () => {
    const v = vista();
    expect(guardables(v).publicos).toEqual({});
    v.publicos[0].visible = false; v.publicos[2].visible = true;
    expect(guardables(v).publicos).toEqual({ "b|p=1": false, b: true });
    expect(guardables(v).anteriores[1]).not.toHaveProperty("estados");
    expect(guardables(v).preguntas[0]).not.toHaveProperty("actuales");
  });
});

describe("cifras", () => {
  it("lee porcentajes como se escriben y rechaza lo demás", () => {
    expect([leerPorcentaje("71"), leerPorcentaje("71,5 %"), leerPorcentaje(" 100% "), leerPorcentaje("")]).toEqual([71, 71.5, 100, null]);
    expect([leerPorcentaje("101"), leerPorcentaje("-3"), leerPorcentaje("n/d")]).toEqual([undefined, undefined, undefined]);
    expect([leerCasos("1,460"), leerCasos("310"), leerCasos(""), leerCasos("3.5")]).toEqual([1460, 310, null, undefined]);
  });
  it("una cifra escrita sobre una leída la reemplaza y conserva los casos; borrada, no queda nada", () => {
    const m = conCifra(guardables(vista()), "m2", "q1", "b|p=2", { valor: 66 });
    expect(m.anteriores[1].cifras).toEqual([{ pregunta: "q1", publico: "b|p=2", n: 50, valor: 66, opciones: null }]);
    expect(conCifra(m, "m2", "q1", "b|p=2", { valor: null }).anteriores[1].cifras).toEqual([]);
    // Cambiar los casos de una leída no toca su porcentaje.
    expect(conCifra(guardables(vista()), "m2", "q1", "b|p=2", { n: 55 }).anteriores[1].cifras[0].opciones).toEqual({ "3": 40.5, "4": 20 });
  });
  it("con otras respuestas se retiran las escritas y quedan las leídas", () => {
    const { mediciones, retiradas } = conCorte(guardables(vista()), "q1", ["4"]);
    expect(retiradas).toBe(1);
    expect(mediciones.anteriores.map((a) => a.cifras.length)).toEqual([0, 1]);
    expect(mediciones.preguntas[0].corte).toBe("4");
  });
});

describe("preguntas y nombres", () => {
  it("las respuestas siguen el orden de la escala y en una de varias respuestas va una sola", () => {
    const [una, varias] = vista().candidatas;
    expect(alternarRespuesta(una, "4", "2")).toEqual(["2", "4"]);
    expect(alternarRespuesta(una, "3,4", "3")).toEqual(["4"]);
    expect(alternarRespuesta(varias, "a", "b")).toEqual(["b"]);
  });
  it("una pregunta de varias respuestas se agrega otra vez mientras le queden respuestas; las demás, una sola", () => {
    const [una, varias] = vista().candidatas;
    const q = (id: string, variable: string, corte: string) => ({ id, variable, corte, indicador: "", rotulo: "" });
    const opciones = varias.opciones.filter((o) => o.sustantiva).map((o) => o.codigo);
    expect(sePuedeAgregar(una, [q("1", una.variable, "4")])).toBe(false);
    expect(sePuedeAgregar(varias, [])).toBe(true);
    expect(sePuedeAgregar(varias, [q("1", varias.variable, "")])).toBe(false);
    expect(sePuedeAgregar(varias, [q("1", varias.variable, opciones[0])])).toBe(opciones.length > 1);
    expect(sePuedeAgregar(varias, opciones.map((o) => q(o, varias.variable, o)))).toBe(false);
    expect(respuestasTomadas([q("1", "m", "a"), q("2", "m", "b"), q("3", "x", "c")], "m", "1")).toEqual(["b"]);
  });
  it("agrega con las respuestas sugeridas y al quitar se lleva sus cifras", () => {
    const m = conPreguntas(guardables(vista()), vista().candidatas);
    expect(new Set(m.preguntas.map((q) => q.id)).size).toBe(3);
    expect(sinPregunta(m, "q1").anteriores.every((a) => a.cifras.length === 0)).toBe(true);
  });
  it("propone el año anterior que falta y no repite un nombre", () => {
    expect(nombrePropuesto(vista())).toBe("2023");
    expect(nombrePropuesto({ ...vista(), rotulo_actual: "Actual" })).toBe("");
    expect(errorDeNombre("2025", vista())).toContain("Ya hay");
    expect(errorDeNombre("2025", vista(), "2025")).toBe("");
    expect(errorDeNombre("2026", vista())).toContain("Ya hay");
  });
  it("la lámina lleva la base solo si hay más de una", () => {
    const p = vista().candidatas[0];
    expect(laminaDe(p, "3,4", true)).toEqual({ titulo: "Satisfacción", grafico: { graficador: "p_sintesis_anios", args: { vars: ["b$p1"], corte: "3,4" } } });
    expect(laminaDe({ ...p, bases: ["b", "c"] }, "3,4", true)).toMatchObject({ grafico: { args: { vars: ["b$p1", "c$p1"] } } });
    expect(laminaDe(p, "3,4", false)).toMatchObject({ grafico: { args: { vars: ["p1"] } } });
  });
});

describe("pegar desde Excel", () => {
  it("empareja por nombre, en cualquier orden, y crea la medición que falta", () => {
    const v = vista();
    const p = leerPegado("Público\t2026\t2025\t2022\nDOCENTES\t1\t58%\t60\nFamilias\t1\t2\t3\nestudiantes\t1\t\t71,5\n", v);
    expect(p.error).toBe("");
    expect(p.columnas).toEqual([{ rotulo: "2025", nueva: false }, { rotulo: "2022", nueva: true }]);   // la actual no se pega
    expect(p.sinPublico).toEqual(["Familias"]);
    const m = conPegado(guardables(v), "q1", p);
    const de = (rotulo: string) => m.anteriores.find((a) => a.rotulo === rotulo)!.cifras.map((c) => [c.publico, c.valor]);
    expect(de("2025")).toEqual([["b|p=2", 58]]);
    expect(de("2022")).toEqual([["b|p=2", 60], ["b|p=1", 71.5]]);
  });
  it("dice la causa si la tabla no se entiende", () => {
    expect(leerPegado("Público\t2025\nDocentes\talto", vista()).error).toContain('"alto", de Docentes en 2025');
    expect(leerPegado("Público\t2025\nFamilias\t10", vista()).error).toContain("Ningún público");
    expect(leerPegado("Público\t2025\nDocentes\t0.58\nEstudiantes\t0.6", vista()).error).toContain("formato de porcentaje");
    expect(leerPegado("Docentes 58", vista()).error).toContain("La primera fila");
    expect(leerPegado("Público\t2025\t2025\nDocentes\t1\t2", vista()).error).toContain("mismo nombre");
  });
});

describe("orden de las mediciones", () => {
  it("lo pone el analista solo si alguna medición no se llama con un año", () => {
    expect(ordenPropio(vista())).toBe(false);
    const v = vista(); v.anteriores[0].rotulo = "Línea de base";
    expect(ordenPropio(v)).toBe(true);
    const m = guardables(v);
    expect(conPosicion(m, "m1", "m2").anteriores.map((a) => a.id)).toEqual(["m2", "m1"]);
    expect(conPosicion(m, "m2", "").anteriores.map((a) => a.id)).toEqual(["m2", "m1"]);
  });
});
