/**
 * El lector no ve avisos de diagnóstico del motor (2026-11-27): solo notas de lectura. Lista de permitidos.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Aviso } from "../modelo/tipos";
import { avisosParaElModo, notasDeAvisos } from "./causas";

const aviso = (codigo: string, mensaje = ""): Aviso => ({ codigo, mensaje, etiquetas: [], codigos: ["99"], casos: 3 });
const delMotor = [aviso("fila_sin_codigo", "Fila sin código 99"), aviso("categorias_sin_area", "2 opciones sin área"), aviso("codigo_fuera_de_lista", "Código 99 fuera de lista"), aviso("base_pequena")];

describe("avisos del lector", () => {
  it("en modo lector y lámina, fila_sin_codigo y categorias_sin_area no llegan; la base reducida sí", () => {
    for (const modo of ["lector", "lamina"] as const) {
      const codigos = avisosParaElModo(delMotor, modo).map((a) => a.codigo);
      expect(codigos).toEqual(["base_pequena"]);
      const notas = notasDeAvisos(avisosParaElModo(delMotor, modo)).join(" ");
      expect(notas).not.toMatch(/código|sin área|contorno/i);
      expect(notas).toMatch(/Base reducida/);
    }
  });

  it("en el editor (Diseño) llegan todos", () => {
    expect(avisosParaElModo(delMotor, "editor").map((a) => a.codigo)).toEqual(["fila_sin_codigo", "categorias_sin_area", "codigo_fuera_de_lista", "base_pequena"]);
  });

  it("la leyenda del mapa muestra \"No es opción de la pregunta\" solo en el editor", () => {
    const fuente = readFileSync(path.join(__dirname, "MapaLeyenda.tsx"), "utf8");
    expect(fuente).toMatch(/conContexto && contexto\.modo === "editor"/);
  });
});
