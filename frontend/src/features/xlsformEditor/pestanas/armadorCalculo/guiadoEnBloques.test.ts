// Los bloques son la forma principal de armar (Gonzalo, 2026-12-07): lo que arma el cálculo guiado se abre con
// bloques y se lee como el bloque que corresponde, sin cuentas sueltas ("la parte entera de ...") ni un "unir" dentro
// de otro. Mata que una tarjeta del guiado arme algo que los bloques no sepan mostrar.
import { describe, expect, it } from "vitest";
import { equalsExpr } from "../../logic/ast";
import { parseExpressionStrict } from "../../logic/parse";
import { aXlsform, deXlsform, leer } from "../piezas/modelo";
import { ctxC } from "../piezas/modelo/pruebas/contexto";
import { aFormula, type Intencion } from "./modeloCalculo";

const C = ctxC();

/**
 * `igual`: abierto y escrito sin cambios, da la misma expresión. El tiempo desde una fecha no: el bloque escribe
 * `date(${f})` y los días con `decimal-date-time`, que con una pregunta de fecha valen lo mismo.
 */
function enBloques(i: Intencion, igual = true): { k: string; frase: string } {
  const f = aFormula(i);
  expect(f, JSON.stringify(i)).not.toBeNull();
  const n = deXlsform(f!, C);
  expect(n, f!).not.toBeNull();
  if (igual) expect(equalsExpr(parseExpressionStrict(aXlsform(n, C).texto), parseExpressionStrict(f!)), f!).toBe(true);
  return { k: n!.k, frase: leer(n, C) };
}

describe("cada tarjeta del cálculo guiado se abre con bloques", () => {
  it("valor por condiciones", () => {
    const r = enBloques({ tipo: "segun", casos: [{ pregunta: "edad_jefe", operador: "<", valor: "18", resultado: "menor" }], siNo: "adulto" });
    expect(r.k).toBe("si");
  });
  it("operación con números, también el promedio y el redondeo", () => {
    expect(enBloques({ tipo: "operar", operacion: "sumar", preguntas: ["hombres", "mujeres"], constante: "" }).k).toBe("arit");
    expect(enBloques({ tipo: "operar", operacion: "promedio", preguntas: ["hombres", "mujeres"], constante: "" }).k).toBe("promedioDe");
    expect(enBloques({ tipo: "operar", operacion: "dividir", preguntas: ["hombres", "mujeres"], constante: "", decimales: "2" }).k).toBe("redondear");
  });
  it("conteo de opciones marcadas", () => {
    expect(enBloques({ tipo: "contar", pregunta: "servicios" }).k).toBe("contar");
  });
  it("sorteo con la misma probabilidad", () => {
    const r = enBloques({ tipo: "sortear", azar: "nota", valores: [{ valor: "A", peso: "" }, { valor: "B", peso: "" }, { valor: "C", peso: "" }] });
    expect(r.k).toBe("sorteo");
    expect(r.frase).toBe('uno al azar entre "A", "B" o "C", según el número al azar "Del 0 al 10, ¿qué nota le pone a la municipalidad?"');
  });
  it("sorteo con pesos: se lee como casos sobre el número al azar", () => {
    const r = enBloques({ tipo: "sortear", azar: "nota", valores: [{ valor: "A", peso: "30" }, { valor: "B", peso: "70" }] });
    expect(r.k).toBe("si");
  });
  it("tiempo desde una fecha: años cumplidos y días", () => {
    const anios = enBloques({ tipo: "tiempo", fecha: "fecha_nac", unidad: "años" }, false);
    expect(anios.k).toBe("edad");
    const dias = enBloques({ tipo: "tiempo", fecha: "fecha_nac", unidad: "días" }, false);
    expect(dias.k).toBe("dias");
    expect(dias.frase).not.toMatch(/parte entera|menos/);
  });
  it("unión de textos de tres partes o más en un solo bloque", () => {
    const r = enBloques({ tipo: "unir", partes: [{ tipo: "texto", valor: "Hola " }, { tipo: "pregunta", valor: "afiliacion" }, { tipo: "texto", valor: ", " }, { tipo: "pregunta", valor: "nombre_m" }] });
    expect(r.k).toBe("unirTextos");
    expect(r.frase.match(/unir/g)).toHaveLength(1);
  });
  it("dato de una tabla adjunta", () => {
    expect(enBloques({ tipo: "tabla", archivo: "padron", columna: "sede", clave: "dni", pregunta: "afiliacion" }).k).toBe("tabla");
  });
  it("dato de una repetición: cada medida tiene su bloque", () => {
    const rep = (medida: Extract<Intencion, { tipo: "repeticion" }>["medida"]) =>
      enBloques({ tipo: "repeticion", medida, pregunta: "edad_m", repeticion: "miembros", vuelta: "1" }).k;
    expect(rep("suma")).toBe("sumaV");
    expect(rep("promedio")).toBe("promedioV");
    expect(rep("maximo")).toBe("mayorV");
    expect(rep("minimo")).toBe("menorV");
    expect(rep("vueltas")).toBe("cuantasV");
    expect(rep("vuelta")).toBe("enVuelta");
    expect(rep("posicion")).toBe("vuelta");
  });
});

describe("una resta con hoy solo es días si la pregunta es una fecha", () => {
  it("hoy menos un número queda como operación", () => {
    expect(deXlsform("today() - ${hombres}", C)?.k).not.toBe("dias");
    expect(deXlsform("int((today() - ${hombres}) div 365.25)", C)?.k).not.toBe("edad");
  });
});
