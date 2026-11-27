/**
 * Título de un bloque de varias preguntas (prueba con un estudio real, D5): una escala de cuatro preguntas se llamaba
 * "Escala" y una brecha tomaba por título su primera pregunta, y el inspector la llamaba "Mapa de calor".
 */
import { describe, expect, it } from "vitest";
import { nombreDelTipoDeBloque } from "../modelo/catalogo";
import { tituloDelBloque, tituloPropioDelBloque } from "./BloqueMarco";
import { bloqueDePrueba } from "./pruebaDeBloques";
import { tituloDeLaBrecha } from "./resumen/brecha";

const W = "¿Con qué frecuencia utilizas WhatsApp?";
const I = "¿Con qué frecuencia utilizas Instagram?";
const B16 = "Además de tus estudios universitarios ¿trabajas de forma remunerada?";

describe("título de un bloque de varias preguntas", () => {
  it("sin título del analista, el enunciado que comparten sus preguntas", () => {
    const b = bloqueDePrueba("escala", { variables: ["w", "i"] }, { enunciados: { w: W, i: I } });
    expect(tituloDelBloque(b, {})).toBe("¿Con qué frecuencia utilizas");
  });

  it("si no comparten nada, el nombre de lo que el bloque es", () => {
    const b = bloqueDePrueba("escala", { variables: ["a", "b"] }, { enunciados: { a: "Confío en que las decisiones", b: "Los cargos de las autoridades" } });
    expect(tituloDelBloque(b, {})).toBe("Escala");
  });

  it("una brecha que heredó el enunciado de su primera pregunta no lo usa de título y se llama por lo que es", () => {
    const b = bloqueDePrueba("mapa_calor", { variables: ["B16", "B19"], cruce: "area", medida: "cruce", brecha: true }, { titulo: B16, enunciados: { B16, B19: "¿Has tenido experiencia laboral?" } });
    expect(tituloPropioDelBloque(b)).toBeNull();
    expect(tituloDelBloque(b, {})).toBe("Brecha entre grupos");
    expect(nombreDelTipoDeBloque(b)).toBe("Brecha entre grupos");
    expect(nombreDelTipoDeBloque(bloqueDePrueba("mapa_calor", { variables: ["B16", "B19"], medida: "cruce" }))).toBe("Mapa de calor");
  });

  it("el título que escribió el analista en un bloque de varias se respeta", () => {
    const b = bloqueDePrueba("escala", { variables: ["w", "i"] }, { titulo: "Redes sociales", enunciados: { w: W, i: I } });
    expect(tituloPropioDelBloque(b)).toBe("Redes sociales");
    expect(tituloDelBloque(b, {})).toBe("Redes sociales");
  });

  it("la brecha describe lo que compara: <indicador> por <grupo>", () => {
    expect(tituloDeLaBrecha("De acuerdo", "Área")).toBe("De acuerdo por área");
    expect(tituloDeLaBrecha(null, "Área")).toBeNull();
    expect(tituloDeLaBrecha("Sí", null)).toBeNull();
  });

  it("una batería sin título se llama por la nota que la abre, luego por su grupo; nunca por el tipo si hay de qué", () => {
    const seccion = { id: "modulo_b", etiqueta: "Experiencia universitaria" };
    const nota = "¿Con qué frecuencia utilizas las siguientes redes sociales y plataformas digitales?";
    const b = bloqueDePrueba("escala", { variables: ["w", "i"] }, { enunciados: { w: "WhatsApp", i: "Instagram" } });
    const lista = { lista: "frecuencia", escala: false, opciones: ["1", "2", "3"] };
    expect(tituloDelBloque(b, {})).toBe("Escala");
    expect(tituloDelBloque(b, {}, { w: { ...lista, contexto: nota, seccion }, i: { ...lista, contexto: nota, seccion } })).toBe(nota);
    expect(tituloDelBloque(b, {}, { w: { ...lista, seccion }, i: { ...lista, seccion } })).toBe("Experiencia universitaria");
  });

  it("un título largo sin signos de pregunta lo escribió el analista y se respeta aunque el bloque no guarde enunciados", () => {
    const t = "Frecuencia de uso de redes sociales y plataformas digitales";
    const b = bloqueDePrueba("escala", { variables: ["w", "i"] }, { titulo: t });
    expect(tituloPropioDelBloque(b)).toBe(t);
    expect(tituloDelBloque(b, {})).toBe(t);
  });
});
