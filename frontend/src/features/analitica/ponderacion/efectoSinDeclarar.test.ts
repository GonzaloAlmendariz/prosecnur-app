import { describe, expect, it } from "vitest";

import type { PonderacionConfig } from "../store";
import { efectoSinDeclarar } from "./efectoSinDeclarar";

const activa = (patch: Partial<PonderacionConfig> = {}): PonderacionConfig => ({ enabled: true, rake: { margins: [] }, ...patch });

describe("efectoSinDeclarar", () => {
  it("activada sin peso base ni variables con metas: no hay efecto que esperar", () => {
    expect(efectoSinDeclarar(activa())).toBe(true);
    // Una variable declarada sin ninguna meta tampoco cambia un peso.
    expect(efectoSinDeclarar(activa({ rake: { margins: [{ var: "sexo", targets: {} }] } }))).toBe(true);
    // Un peso base de columna elegido a medias (sin la columna) no aplica nada.
    expect(efectoSinDeclarar(activa({ design: { peso_columna: "" } }))).toBe(true);
  });

  it("con una meta o un peso base declarado sí se espera al motor", () => {
    expect(efectoSinDeclarar(activa({ rake: { margins: [{ var: "sexo", targets: { "1": 0.5, "2": 0.5 } }] } }))).toBe(false);
    expect(efectoSinDeclarar(activa({ design: { peso_columna: "factor" } }))).toBe(false);
  });

  it("apagada o con el peso de una columna no es este vacío: son otros estados", () => {
    expect(efectoSinDeclarar({ enabled: false, rake: { margins: [] } })).toBe(false);
    expect(efectoSinDeclarar(activa({ modo: "columna" }))).toBe(false);
  });
});
