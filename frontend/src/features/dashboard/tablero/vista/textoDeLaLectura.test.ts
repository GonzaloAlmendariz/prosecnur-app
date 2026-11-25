/**
 * La lectura de un recorrido con la estructura del prototipo (B6): el primer apartado es la cabecera del informe (el nombre
 * del recorrido arriba, el titular, la bajada, el párrafo y los datos del estudio); los demás, número, titular, párrafo y
 * filtro.
 */
import { describe, expect, it } from "vitest";
import type { Filtro } from "../modelo/tipos";
import { datosEnUnaLinea, textoDelApartado } from "./textoDeLaLectura";

const escena = (x: { titular?: string; lectura?: string; apoyo?: string; filtro?: Filtro[] }) => ({
  titular: x.titular ?? "",
  lectura: x.lectura ?? "",
  apoyo: x.apoyo ?? "",
  estado: { filtro: x.filtro ?? [] } as never,
});
const ESTUDIO = { casos: 1283, ambito: null, periodo: "Del 13 de junio de 2026 al 3 de julio de 2026" };
const rotulo = (f: Filtro) => `Distrito: ${f.codigo}`;

describe("texto de la lectura", () => {
  it("el primer apartado es la cabecera del informe", () => {
    const t = textoDelApartado(escena({ titular: "Vida en el barrio 2026", apoyo: "Encuesta en seis distritos", lectura: "Este informe resume la encuesta." }), 0, "Informe de resultados", ESTUDIO, rotulo);
    expect(t).toEqual({
      cabecera: true,
      ceja: "Informe de resultados",
      titular: "Vida en el barrio 2026",
      bajada: "Encuesta en seis distritos",
      parrafo: "Este informe resume la encuesta.",
      nota: "1,283 casos. Del 13 de junio de 2026 al 3 de julio de 2026.",
    });
  });

  it("los demás llevan su párrafo o, sin él, su apoyo, y el filtro de la escena", () => {
    const t = textoDelApartado(escena({ titular: "En Puerto Viejo baja", apoyo: "Solo apoyo", filtro: [{ variable: "d", codigo: "Puerto Viejo" }] }), 3, "R", ESTUDIO, rotulo);
    expect(t).toEqual({ cabecera: false, ceja: null, titular: "En Puerto Viejo baja", bajada: null, parrafo: "Solo apoyo", nota: "Distrito: Puerto Viejo" });
  });

  it("los datos del estudio solo dicen lo declarado", () => {
    expect(datosEnUnaLinea({ casos: null, ambito: null, periodo: null })).toBeNull();
    expect(datosEnUnaLinea({ casos: 1, ambito: null, periodo: null })).toBe("1 caso.");
  });
});
