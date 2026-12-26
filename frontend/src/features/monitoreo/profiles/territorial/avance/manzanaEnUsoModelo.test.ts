import { describe, expect, test } from "vitest";
import { pedidoParaDeshacer } from "./manzanaEnUsoModelo";

type Pedido = Parameters<typeof pedidoParaDeshacer>[0];
type Antes = NonNullable<Parameters<typeof pedidoParaDeshacer>[1]>;
const sin = { declarado: null, declaradoMotivo: "" } as unknown as Antes;
const sustituida = { declarado: true, declaradoMotivo: "Obra en curso" } as unknown as Antes;

describe("vuelta atrás de la manzana en uso", () => {
  test("una declaración nueva se retira y una cambiada vuelve a la anterior con su motivo", () => {
    const hecho = { ump_id: "U1", accion: "declarar", sustituir: false } as Pedido;
    expect(pedidoParaDeshacer(hecho, sin)).toEqual({ ump_id: "U1", accion: "deshacer", que: "declaracion" });
    expect(pedidoParaDeshacer(hecho, sustituida)).toEqual({ ump_id: "U1", accion: "declarar", sustituir: true, motivo: "Obra en curso" });
  });

  test("retirar una declaración la repone; retirar una decisión no se puede reponer", () => {
    expect(pedidoParaDeshacer({ ump_id: "U1", accion: "deshacer", que: "declaracion" } as Pedido, sustituida)).toMatchObject({ accion: "declarar", sustituir: true });
    expect(pedidoParaDeshacer({ ump_id: "U1", accion: "deshacer", que: "decision" } as Pedido, sustituida)).toBeNull();
    expect(pedidoParaDeshacer({ ump_id: "U1", accion: "decidir" } as Pedido, sin)).toEqual({ ump_id: "U1", accion: "deshacer", que: "decision" });
  });
});
