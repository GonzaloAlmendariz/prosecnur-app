import { describe, expect, it } from "vitest";
import { buscadorDeBajas } from "./bajasDelCorreo";
import { mensajeDeLaCola, type CasoDeCola } from "./colaDeInsistenciaModel";

const caso = (codigo: string) => ({ codigo, sinAsignar: false, intentos: 2, status: "No contesta", fecha: null }) as CasoDeCola;

describe("bajas del correo en las llamadas", () => {
  it("reconoce el código aunque la hoja lo escriba con guiones", () => {
    const conBaja = buscadorDeBajas(["EST0012"]);
    expect(conBaja("est-0012")).toBe(true);
    expect(conBaja("EST-0013")).toBe(false);
  });
  it("la cola que se manda a quien llama lleva la nota", () => {
    expect(mensajeDeLaCola("Cola", [caso("EST-0012"), caso("EST-0013")], "", buscadorDeBajas(["EST0012"]))).toBe(
      "Cola (2 casos)\n- EST-0012: 2 intentos, No contesta, pidió no recibir correos\n- EST-0013: 2 intentos, No contesta",
    );
  });
});
