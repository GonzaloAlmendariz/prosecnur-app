/**
 * Teclado de Presentar por nivel (diseño del gráfico en foco, sección 5, fila por fila) y la regla de Esc.
 */
import { describe, expect, it } from "vitest";

import type { NivelDePresentar } from "./exploracion";
import { accionDeSala, conDigito, escenaDelNumero, escTermina, type AccionDeSala, type TeclaDeSala } from "./tecladoDeSala";

const NIVELES: NivelDePresentar[] = ["guion", "escena", "foco", "dos"];
type Fila = [AccionDeSala | null, AccionDeSala | null, AccionDeSala | null, AccionDeSala | null];
const todos = (a: AccionDeSala): Fila => [a, a, a, a];

describe("qué hace cada tecla en cada nivel", () => {
  it.each<[string, TeclaDeSala, Fila]>([
    ["derecha", { key: "ArrowRight" }, ["escena-siguiente", "volver-al-guion", "volver-al-guion", "volver-al-guion"]],
    ["Av Pág", { key: "PageDown" }, ["escena-siguiente", "volver-al-guion", "volver-al-guion", "volver-al-guion"]],
    ["Espacio", { key: " " }, ["escena-siguiente", "volver-al-guion", "volver-al-guion", "volver-al-guion"]],
    ["abajo", { key: "ArrowDown" }, ["escena-siguiente", "nada", "grafico-siguiente", "nada"]],
    ["izquierda", { key: "ArrowLeft" }, ["escena-anterior", "paso-atras", "paso-atras", "paso-atras"]],
    ["Re Pág", { key: "PageUp" }, ["escena-anterior", "paso-atras", "paso-atras", "paso-atras"]],
    ["Retroceso", { key: "Backspace" }, ["escena-anterior", "paso-atras", "paso-atras", "paso-atras"]],
    ["arriba", { key: "ArrowUp" }, ["escena-anterior", "nada", "grafico-anterior", "nada"]],
    ["Intro", { key: "Enter" }, ["escena-siguiente", "nada", "nada", "nada"]],
    ["un número", { key: "7" }, todos("digito")],
    ["Z", { key: "z" }, ["foco", "foco", "escena-completa", "escena-completa"]],
    ["V", { key: "v" }, ["nada", "volver-al-guion", "volver-al-guion", "volver-al-guion"]],
    ["R", { key: "r" }, ["retomar", "nada", "nada", "nada"]],
    ["Cmd Z", { key: "z", metaKey: true }, ["retomar", "paso-atras", "paso-atras", "paso-atras"]],
    ["Ctrl Z", { key: "z", ctrlKey: true }, ["retomar", "paso-atras", "paso-atras", "paso-atras"]],
    ["Cmd Mayús Z", { key: "Z", metaKey: true, shiftKey: true }, todos("rehacer")],
    ["Esc", { key: "Escape" }, todos("esc")],
    ["Inicio", { key: "Home" }, ["primera", "nada", "nada", "nada"]],
    ["Fin", { key: "End" }, ["ultima", "nada", "nada", "nada"]],
    ["P", { key: "p" }, todos("preguntar")],
    ["/", { key: "/" }, todos("preguntar")],
    ["G", { key: "G" }, todos("escenas")],
    ["F", { key: "f" }, todos("pantalla-completa")],
    ["N", { key: "n" }, todos("expositor")],
    ["?", { key: "?", shiftKey: true }, todos("atajos")],
    ["A", { key: "a" }, ["automatica", "nada", "nada", "nada"]],
    ["M", { key: "m" }, ["mapa", "mapa", "nada", "nada"]],
    ["B", { key: "b" }, todos("negro")],
    ["una letra sin uso", { key: "q" }, [null, null, null, null]],
  ])("%s", (_n, tecla, esperado) => {
    expect(NIVELES.map((n) => accionDeSala(tecla, n, false))).toEqual(esperado);
  });

  it("Intro con un número escrito va a esa escena en todo nivel", () => {
    expect(NIVELES.map((n) => accionDeSala({ key: "Enter" }, n, true))).toEqual(todos("ir-a-la-escena"));
  });

  it("los controles mandan: Intro y Espacio sobre un botón son suyos; en un campo solo Esc es de la presentación", () => {
    expect(accionDeSala({ key: "Enter", enControl: true }, "foco", false)).toBeNull();
    // Salvo Intro con un número recién escrito.
    expect(accionDeSala({ key: "Enter", enControl: true }, "foco", true)).toBe("ir-a-la-escena");
    expect(accionDeSala({ key: " ", enControl: true }, "guion", false)).toBeNull();
    expect(accionDeSala({ key: "ArrowRight", enControl: true }, "guion", false)).toBe("escena-siguiente");
    expect(accionDeSala({ key: "z", enCampo: true }, "guion", false)).toBeNull();
    expect(accionDeSala({ key: "Escape", enCampo: true }, "guion", false)).toBe("esc");
  });

  it("con Cmd, Ctrl o Alt lo demás es del sistema", () => {
    expect(accionDeSala({ key: "ArrowRight", metaKey: true }, "guion", false)).toBeNull();
    expect(accionDeSala({ key: "r", ctrlKey: true }, "guion", false)).toBeNull();
  });

  it("ninguna tecla hace dos cosas: con un mando, dos adelante llegan a la escena siguiente desde el foco", () => {
    const primera = accionDeSala({ key: "PageDown" }, "foco", false);
    const segunda = accionDeSala({ key: "PageDown" }, "guion", false);
    expect([primera, segunda]).toEqual(["volver-al-guion", "escena-siguiente"]);
  });
});

describe("Esc y números", () => {
  it("en el guion termina, salvo que acabe de atenderse otra Esc o sea la repetición de la tecla", () => {
    expect(escTermina(Infinity, false)).toBe(true);
    expect(escTermina(701, false)).toBe(true);
    expect(escTermina(300, false)).toBe(false);
    expect(escTermina(5000, true)).toBe(false);
  });
  it("el número se escribe de a una cifra y solo lleva a una escena que existe", () => {
    expect(conDigito("", "7")).toBe("7");
    expect(conDigito("1", "2")).toBe("12");
    expect(conDigito("12", "3")).toBe("23");
    expect(escenaDelNumero("12", 16)).toBe(11);
    expect(escenaDelNumero("0", 16)).toBeNull();
    expect(escenaDelNumero("17", 16)).toBeNull();
    expect(escenaDelNumero("", 16)).toBeNull();
  });
});
