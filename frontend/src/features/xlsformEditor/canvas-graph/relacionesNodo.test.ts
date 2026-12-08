import { describe, expect, test } from "vitest";
import { conteoDeRelaciones, relacionesDelNodo, type AristaDelLienzo } from "./relacionesNodo";

/** «acepta» vive en la sección plegada «consentimiento» y abre ocho secciones (hogar_qa, hallazgo 3). */
const secciones = ["hogar", "miembros", "vivienda", "salud", "programas", "recibido", "percepcion", "cierre"];
const aristas: AristaDelLienzo[] = [
  ...secciones.map((t) => ({ edge: { source: "acepta", target: t }, resolvedSourceId: "consentimiento", resolvedTargetId: t })),
  // Una regla interna a la sección plegada no entra ni sale de ella.
  { edge: { source: "acepta", target: "grabacion" }, resolvedSourceId: "consentimiento", resolvedTargetId: "consentimiento" },
];

describe("relaciones de una tarjeta (hallazgo 3)", () => {
  test("una sección plegada condiciona lo que condicionan sus preguntas", () => {
    const r = relacionesDelNodo("consentimiento", aristas);
    expect(r.salen).toEqual(secciones);
    expect(r.entran).toEqual([]);
  });

  test("el chip y el panel dicen el mismo número", () => {
    const r = relacionesDelNodo("consentimiento", aristas);
    expect(conteoDeRelaciones(aristas).get("consentimiento")).toBe(r.entran.length + r.salen.length);
    expect(conteoDeRelaciones(aristas).get("hogar")).toBe(relacionesDelNodo("hogar", aristas).entran.length);
  });

  test("dos preguntas de la misma sección hacia el mismo destino cuentan una relación", () => {
    const dobles: AristaDelLienzo[] = [
      { edge: { source: "a", target: "z" }, resolvedSourceId: "S", resolvedTargetId: "z" },
      { edge: { source: "b", target: "z" }, resolvedSourceId: "S", resolvedTargetId: "z" },
    ];
    expect(relacionesDelNodo("S", dobles).salen).toEqual(["z"]);
    expect(conteoDeRelaciones(dobles).get("S")).toBe(1);
  });

  test("sin extremos resueltos usa los originales", () => {
    expect(relacionesDelNodo("x", [{ edge: { source: "x", target: "y" } }]).salen).toEqual(["y"]);
  });
});
