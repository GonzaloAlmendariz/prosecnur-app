import type { Over } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { rectDelDestinoValido } from "./arrastre";
import { admiteEmparejar, armarUnidades } from "./modeloUnidades";
import { FORMULARIO } from "./unidadesDePrueba";

const unidades = armarUnidades(FORMULARIO);
const sueltas = unidades.filter(admiteEmparejar);
const rect = { left: 10, top: 20, width: 30, height: 40, right: 40, bottom: 60 };
const sobre = (id: string) => ({ id, rect } as unknown as Over);

describe("rectDelDestinoValido", () => {
  it("devuelve el rectángulo de la fila que puede recibir a la levantada", () => {
    expect(rectDelDestinoValido(unidades, sueltas[0]!, sobre(sueltas[1]!.id))).toBe(rect);
  });
  it("sin fila debajo, sobre sí misma o sobre una pareja ya formada, el fantasma vuelve a su origen", () => {
    expect(rectDelDestinoValido(unidades, sueltas[0]!, null)).toBeNull();
    expect(rectDelDestinoValido(unidades, sueltas[0]!, sobre(sueltas[0]!.id))).toBeNull();
    const pareja = unidades.find((u) => u.clase !== "suelta")!;
    expect(rectDelDestinoValido(unidades, sueltas[0]!, sobre(pareja.id))).toBeNull();
    expect(rectDelDestinoValido(unidades, null, sobre(sueltas[1]!.id))).toBeNull();
  });
});
