// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";

import { atajoDeTecla, avanceDeLaCola, estaEscribiendo, ordenDeLaCola, tratamientoDeCifra, vecinoEnLaCola } from "./atajosDeHallazgos";
import type { ElementoDeCola } from "./modeloHallazgos";
import { conMotivo, motivosFrecuentes } from "./motivosFrecuentes";

const tecla = (key: string, extra: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean; escribiendo: boolean }> = {}) => ({
  key, metaKey: false, ctrlKey: false, altKey: false, escribiendo: false, ...extra,
});

function elemento(id: string, n: number, pendiente = true): ElementoDeCola {
  return {
    id, nombre: id, narrativa: {} as ElementoDeCola["narrativa"], n, unidad: "casos", clase: "inconsistencia",
    origen: "Regla propia", pendiente, decision: null, conBorrador: false, nFicha: 0, decididoHoy: !pendiente,
    tratamiento: pendiente ? null : "Se dejó como está", noAplicable: false, nCasosNuevos: 0, coincidentes: [],
  };
}

describe("atajos de la mesa de Hallazgos", () => {
  test("J y K recorren la cola, las cifras eligen el tratamiento", () => {
    expect(atajoDeTecla(tecla("j"))).toEqual({ tipo: "siguiente" });
    expect(atajoDeTecla(tecla("K"))).toEqual({ tipo: "anterior" });
    expect(atajoDeTecla(tecla("3"))).toEqual({ tipo: "tratamiento", indice: 2 });
    expect(atajoDeTecla(tecla("0"))).toBeNull();
    expect(atajoDeTecla(tecla("x"))).toBeNull();
  });

  test("con un modificador o escribiendo en un campo no hay atajo", () => {
    expect(atajoDeTecla(tecla("j", { escribiendo: true }))).toBeNull();
    expect(atajoDeTecla(tecla("1", { metaKey: true }))).toBeNull();
    expect(atajoDeTecla(tecla("k", { ctrlKey: true }))).toBeNull();
    expect(atajoDeTecla(tecla("2", { altKey: true }))).toBeNull();
  });

  test("un campo de texto, una búsqueda o algo editable cuentan como escribir; un botón no", () => {
    const de = (html: string) => {
      const caja = document.createElement("div");
      caja.innerHTML = html;
      return caja.firstElementChild;
    };
    expect(estaEscribiendo(de("<textarea></textarea>"))).toBe(true);
    expect(estaEscribiendo(de('<input type="search">'))).toBe(true);
    expect(estaEscribiendo(de("<input>"))).toBe(true);
    expect(estaEscribiendo(de('<div role="combobox"></div>'))).toBe(true);
    expect(estaEscribiendo(de('<input type="checkbox">'))).toBe(false);
    expect(estaEscribiendo(de("<button></button>"))).toBe(false);
    expect(estaEscribiendo(null)).toBe(false);
  });

  test("el orden es el de la cola a la vista: por casos y con los decididos de hoy al final", () => {
    const elementos = [elemento("b", 4), elemento("a", 9), elemento("c", 7, false)];
    expect(ordenDeLaCola(elementos, "por-decidir", null)).toEqual(["a", "b", "c"]);
    expect(ordenDeLaCola(elementos, "decididos", null)).toEqual(["c"]);
  });

  test("el vecino se queda en los bordes y, fuera de la lista, J abre el primero y K el último", () => {
    const orden = ["a", "b", "c"];
    expect(vecinoEnLaCola(orden, "a", 1)).toBe("b");
    expect(vecinoEnLaCola(orden, "b", -1)).toBe("a");
    expect(vecinoEnLaCola(orden, "c", 1)).toBeNull();
    expect(vecinoEnLaCola(orden, "a", -1)).toBeNull();
    expect(vecinoEnLaCola(orden, "z", 1)).toBe("a");
    expect(vecinoEnLaCola(orden, null, -1)).toBe("c");
    expect(vecinoEnLaCola([], "a", 1)).toBeNull();
  });

  test("una cifra sin tratamiento o con el tratamiento deshabilitado no elige nada", () => {
    const opciones = [{ clave: "a" }, { clave: "b", deshabilitada: "No aplica" }];
    expect(tratamientoDeCifra(opciones, 0)?.clave).toBe("a");
    expect(tratamientoDeCifra(opciones, 1)).toBeNull();
    expect(tratamientoDeCifra(opciones, 5)).toBeNull();
  });

  test("el avance cuenta decididos sobre el total de hallazgos", () => {
    expect(avanceDeLaCola([elemento("a", 1), elemento("b", 1, false)])).toEqual({ decididos: 1, total: 2 });
    expect(avanceDeLaCola([])).toEqual({ decididos: 0, total: 0 });
  });
});

describe("motivos frecuentes de la Decisión", () => {
  test("primero los usados en la base, del más usado al menos, sin repetir por mayúsculas", () => {
    const usados = ["Error de digitación", "encuesta interrumpida", "Encuesta interrumpida", null, "  "];
    expect(motivosFrecuentes(usados, "ignore_rule")).toEqual([
      "encuesta interrumpida",
      "Error de digitación",
      "Verificado en la ficha física",
      "Queda como dato perdido",
    ]);
  });

  test("sin decisiones en la base salen los habituales del tratamiento, y uno desconocido recibe el común", () => {
    expect(motivosFrecuentes([], "exclude_cases")).toEqual(["Caso duplicado", "Encuesta incompleta"]);
    expect(motivosFrecuentes([], "otra_accion")).toEqual(["Verificado en la ficha física"]);
  });

  test("respeta el máximo", () => {
    const usados = ["a", "b", "c", "d", "e", "f"];
    expect(motivosFrecuentes(usados, "ignore_rule", 3)).toEqual(["a", "b", "c"]);
  });

  test("elegir un motivo lo escribe si el campo está vacío y lo añade si ya hay texto", () => {
    expect(conMotivo("", "Caso duplicado")).toBe("Caso duplicado");
    expect(conMotivo("Revisado en campo.", "Caso duplicado")).toBe("Revisado en campo. Caso duplicado");
    expect(conMotivo("Caso duplicado", "caso duplicado")).toBe("Caso duplicado");
  });
});
