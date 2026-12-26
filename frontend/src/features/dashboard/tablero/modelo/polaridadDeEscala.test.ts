import { describe, expect, it } from "vitest";
import { coloresDeLista, listasDePreguntas } from "./paletas";
import { empiezaPorElPoloPositivo } from "./polaridadDeEscala";

const SATISFACCION = ["Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho"];
const opciones = (etiquetas: string[]) => etiquetas.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta, no_sustantiva: false }));

describe("colores de partida de una escala codificada al revés", () => {
  it("reconoce el polo favorable al inicio", () => {
    expect(empiezaPorElPoloPositivo(SATISFACCION)).toBe(true);
    expect(empiezaPorElPoloPositivo([...SATISFACCION].reverse())).toBe(false);
    expect(empiezaPorElPoloPositivo(["Correo", "Instagram", "Web"])).toBe(false);
  });

  it("'Muy satisfecho' toma el tono del polo favorable aunque sea el código 1", () => {
    const alDerecho = coloresDeLista({}, "satisfaccion", opciones([...SATISFACCION].reverse()), true);
    const alReves = coloresDeLista({}, "satisfaccion", opciones(SATISFACCION), true);
    // En la lista al derecho, "Muy satisfecho" es el código 5; en la invertida, el 1.
    expect(alReves["1"].hex).toBe(alDerecho["5"].hex);
    expect(alReves["5"].hex).toBe(alDerecho["1"].hex);
  });

  it("la lista de la pregunta lleva la marca para quien solo tiene los códigos", () => {
    const fuente = { variables: [{ variable: "p5", lista: "satisfaccion", tipo: "unica", etiqueta: "p5", opciones: opciones(SATISFACCION) }] };
    const listas = listasDePreguntas(fuente as never, { confirmadas: ["satisfaccion"], descartadas: [] });
    expect(listas.p5?.invertida).toBe(true);
    const porCodigo = coloresDeLista({}, "satisfaccion", listas.p5.opciones.map((codigo) => ({ codigo })), true, false, true);
    const conEtiquetas = coloresDeLista({}, "satisfaccion", opciones(SATISFACCION), true);
    expect(porCodigo["1"].hex).toBe(conEtiquetas["1"].hex);
  });
});
