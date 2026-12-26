import { describe, expect, it } from "vitest";
import type { ArgMetadata } from "../../../../api/graficos";
import type { DibujoMaqueta } from "../../../../api/graficosMaqueta";
import { dibujaLaCaja } from "../maqueta/concepto/textosMaqueta";
import { ordenAutomatico } from "./ordenAutomatico";

const ORDEN = [{ name: "orden", default: "top_two_box", choices: [{ value: "top_two_box", label: "Por acuerdo" }, { value: "declarado", label: "Orden declarado" }] }] as unknown as ArgMetadata[];

describe("una lámina que ordena sola sus filas", () => {
  it("lo dice con el nombre del registro, también cuando nadie lo eligió", () => {
    expect(ordenAutomatico(ORDEN, {})).toBe("por acuerdo");
    expect(ordenAutomatico(ORDEN, { orden: "declarado" })).toBeNull();
    expect(ordenAutomatico([], {})).toBeNull();
  });
  it("un separador fija el orden de la tabla", () => expect(ordenAutomatico(ORDEN, { separar_tras: [2] })).toBeNull());
});

describe("el aviso de Top Two Box sin respuestas", () => {
  const escala = (caja: string | null, categorias = 4) => ({ forma: "escala", categorias: Array(categorias).fill({}), filas: [{ caja }] });
  const partes = (...d: unknown[]) => ({ forma: "partes", partes: d.map((dibujo) => ({ titulo: null, dibujo })) }) as unknown as DibujoMaqueta;
  it("calla solo si la columna está dibujada en toda escala que la admite", () => {
    expect(dibujaLaCaja(partes(escala("75%"), escala("80%")))).toBe(true);
    expect(dibujaLaCaja(partes(escala("75%"), escala(null)))).toBe(false);
    expect(dibujaLaCaja(partes(escala("75%"), escala(null, 2)))).toBe(true);
    expect(dibujaLaCaja(null)).toBe(false);
  });
});
