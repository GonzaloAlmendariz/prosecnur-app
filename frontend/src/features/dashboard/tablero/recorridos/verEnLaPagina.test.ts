import { beforeEach, describe, expect, it } from "vitest";

import { useSeleccionStore } from "../estado/useSeleccionStore";
import { desplazamientoParaCentrar, direccionDelBloque, tomarLlegada, useLlegadaAlBloque } from "../editor/guion/llegadaAlBloque";
import { bloqueParaVer, verEnLaPagina } from "./verEnLaPagina";
import { olvidarVuelta, recordarVuelta, tomarVuelta } from "./vueltaDeLaPresentacion";

const pagina = { bloques: [{ id: "a" }, { id: "b" }, { id: "c" }] } as Parameters<typeof bloqueParaVer>[0];

beforeEach(() => {
  useLlegadaAlBloque.setState({ llegada: null });
  useSeleccionStore.getState().seleccionar(null);
});

describe("Ver en la página (K2)", () => {
  it("elige el bloque elegido en la escena, si no el principal, si no el primero encendido", () => {
    expect(bloqueParaVer(pagina, ["b", "a", "c"])).toBe("b");
    expect(bloqueParaVer(pagina, [null, "a", "c"])).toBe("a");
    expect(bloqueParaVer(pagina, [undefined, null, "c"])).toBe("c");
  });

  it("un candidato de otra página (un gráfico propio) no se abre en Diseño", () => {
    expect(bloqueParaVer(pagina, ["g_propio", null, "c"])).toBe("c");
    expect(bloqueParaVer(pagina, ["g_propio"])).toBeNull();
  });

  it("abre Diseño en la página con el bloque en foco, ya seleccionado y con su llegada pedida", () => {
    const destinos: string[] = [];
    verEnLaPagina((d) => destinos.push(d), "p_panorama", "b_sexo");
    expect(destinos).toEqual(["/tablero?seccion=diseno&pestana=p_panorama&foco=b_sexo"]);
    expect(useSeleccionStore.getState().ids).toEqual(["b_sexo"]);
    expect(tomarLlegada("b_otro")).toBe(false);
    expect(tomarLlegada("b_sexo")).toBe(true);
    // Se toma una sola vez.
    expect(tomarLlegada("b_sexo")).toBe(false);
  });

  it("la dirección del bloque usa los parámetros de siempre", () => {
    expect(direccionDelBloque("p_1", "b_1")).toBe("/tablero?seccion=diseno&pestana=p_1&foco=b_1");
  });

  it("centra el bloque en el área sin pasarse de sus extremos", () => {
    const area = { scrollTop: 0, clientHeight: 400, scrollHeight: 1200, top: 100 };
    // Bloque de 100 px a 700 px de la ventana (600 dentro del área): queda centrado.
    expect(desplazamientoParaCentrar(area, { top: 700, height: 100 })).toBe(450);
    // Cerca del principio no sube de 0; cerca del final no pasa del máximo.
    expect(desplazamientoParaCentrar(area, { top: 120, height: 100 })).toBe(0);
    expect(desplazamientoParaCentrar(area, { top: 1250, height: 100 })).toBe(800);
  });
});

describe("vuelta de una presentación que empezó en Diseño", () => {
  it("se toma una vez y después ya no está", () => {
    recordarVuelta("/tablero?seccion=diseno&pestana=p_1");
    expect(tomarVuelta()).toBe("/tablero?seccion=diseno&pestana=p_1");
    expect(tomarVuelta()).toBeNull();
  });

  it("cerrada por otro camino, se olvida", () => {
    recordarVuelta("/tablero?seccion=diseno");
    olvidarVuelta();
    expect(tomarVuelta()).toBeNull();
  });
});
