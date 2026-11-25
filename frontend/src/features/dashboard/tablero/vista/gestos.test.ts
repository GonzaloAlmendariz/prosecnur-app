/**
 * Intérprete de gestos: qué gesto es cada secuencia de punteros y qué hace cada uno según el nivel y lo que hay debajo
 * (diseño del gráfico en foco, sección 5, fila por fila).
 */
import { describe, expect, it } from "vitest";

import type { NivelDePresentar } from "../modelo/exploracion";
import { accionDelGesto, crearInterprete, desplazamientoAlSeguir, type AccionDeGesto, type BajoElGesto, type ContextoDeGesto, type Gesto } from "./gestos";

const recorrer = (puntos: [number, number][], o?: { control?: boolean; ignorar?: boolean }): Gesto[] => {
  const i = crearInterprete();
  const [p0, ...resto] = puntos;
  const salida = i.bajar({ id: 1, x: p0[0], y: p0[1] }, o);
  for (const [x, y] of resto) salida.push(...i.mover({ id: 1, x, y }));
  const [x, y] = puntos[puntos.length - 1];
  salida.push(...i.soltar({ id: 1, x, y }));
  return salida;
};
const sinSeguir = (g: Gesto[]) => g.filter((x) => x.tipo !== "sigue" && x.tipo !== "suelta");

describe("qué gesto es", () => {
  it("un toque, hasta 10 px de movimiento", () => {
    expect(sinSeguir(recorrer([[100, 100], [106, 104]]))).toEqual([{ tipo: "toque", x: 106, y: 104 }]);
    expect(sinSeguir(recorrer([[100, 100], [114, 112]]))).toEqual([]);
  });
  it("deslizar en horizontal: 48 px o más y menos de 30 grados", () => {
    expect(sinSeguir(recorrer([[300, 100], [240, 110]]))).toEqual([{ tipo: "deslizar", sentido: "izquierda" }]);
    expect(sinSeguir(recorrer([[300, 100], [360, 90]]))).toEqual([{ tipo: "deslizar", sentido: "derecha" }]);
    expect(sinSeguir(recorrer([[300, 100], [254, 100]]))).toEqual([]);
    expect(sinSeguir(recorrer([[300, 100], [240, 145]]))).toEqual([]);
  });
  it("deslizar hacia abajo: 64 px o más; hacia arriba, nada", () => {
    expect(sinSeguir(recorrer([[300, 100], [305, 170]]))).toEqual([{ tipo: "deslizar", sentido: "abajo" }]);
    expect(sinSeguir(recorrer([[300, 100], [300, 160]]))).toEqual([]);
    expect(sinSeguir(recorrer([[300, 200], [300, 100]]))).toEqual([]);
  });
  it("mientras se desliza en horizontal el dibujo sigue, y se suelta al final", () => {
    const g = recorrer([[300, 100], [280, 100], [250, 100]]);
    expect(g).toEqual([{ tipo: "sigue", dx: -20 }, { tipo: "sigue", dx: -50 }, { tipo: "suelta" }, { tipo: "deslizar", sentido: "izquierda" }]);
  });
  it("un botón conserva su clic: el toque sobre él no es de la lámina; deslizar desde él, sí", () => {
    expect(sinSeguir(recorrer([[100, 100]], { control: true }))).toEqual([]);
    expect(sinSeguir(recorrer([[300, 100], [200, 100]], { control: true }))).toEqual([{ tipo: "deslizar", sentido: "izquierda" }]);
  });
  it("lo que cerró un menú no hace nada más", () => {
    expect(recorrer([[300, 100], [200, 100]], { ignorar: true })).toEqual([]);
    expect(recorrer([[300, 100]], { ignorar: true })).toEqual([]);
  });
  it("un puntero cancelado por el sistema no es un toque", () => {
    const i = crearInterprete();
    i.bajar({ id: 1, x: 0, y: 0 });
    expect(i.soltar({ id: 1, x: 0, y: 0 }, { cancelado: true })).toEqual([]);
  });
  it("pellizcar: 1.15 abre y 0.87 cierra, una vez por gesto, sin toque al soltar", () => {
    const abrir = crearInterprete();
    abrir.bajar({ id: 1, x: 100, y: 100 });
    abrir.bajar({ id: 2, x: 200, y: 100 });
    expect(abrir.mover({ id: 2, x: 212, y: 100 })).toEqual([]);
    expect(abrir.mover({ id: 2, x: 216, y: 100 })).toEqual([{ tipo: "pellizco", abre: true, x: 158, y: 100 }]);
    expect(abrir.mover({ id: 2, x: 300, y: 100 })).toEqual([]);
    expect(abrir.soltar({ id: 1, x: 100, y: 100 })).toEqual([]);
    expect(abrir.soltar({ id: 2, x: 300, y: 100 })).toEqual([]);
    const cerrar = crearInterprete();
    cerrar.bajar({ id: 1, x: 100, y: 100 });
    cerrar.bajar({ id: 2, x: 200, y: 100 });
    expect(cerrar.mover({ id: 2, x: 186, y: 100 })).toEqual([{ tipo: "pellizco", abre: false, x: 143, y: 100 }]);
  });
  it("el segundo dedo interrumpe el deslizamiento", () => {
    const i = crearInterprete();
    i.bajar({ id: 1, x: 300, y: 100 });
    i.mover({ id: 1, x: 260, y: 100 });
    expect(i.bajar({ id: 2, x: 100, y: 100 })).toEqual([{ tipo: "suelta" }]);
    expect(i.soltar({ id: 1, x: 200, y: 100 })).toEqual([]);
  });
  it("rueda con Ctrl: junta 14, una vez por gesto, y vuelve a contar tras la pausa", () => {
    const i = crearInterprete();
    expect(i.rueda(-8, 10, 20, 0)).toEqual([]);
    expect(i.rueda(-8, 10, 20, 16)).toEqual([{ tipo: "pellizco", abre: true, x: 10, y: 20 }]);
    expect(i.rueda(-80, 10, 20, 32)).toEqual([]);
    expect(i.rueda(20, 10, 20, 600)).toEqual([{ tipo: "pellizco", abre: false, x: 10, y: 20 }]);
  });
  it("tras un gesto el intérprete queda libre", () => {
    const i = crearInterprete();
    i.bajar({ id: 1, x: 0, y: 0 });
    i.soltar({ id: 1, x: 0, y: 0 });
    // Otro dedo empieza su propio gesto: no es el segundo de un pellizco.
    i.bajar({ id: 2, x: 50, y: 0 });
    expect(i.mover({ id: 2, x: 120, y: 0 })).toEqual([{ tipo: "sigue", dx: 70 }]);
  });
});

const ctx = (nivel: NivelDePresentar, bajo: BajoElGesto = "cuerpo", cambios: Partial<ContextoDeGesto> = {}): ContextoDeGesto => ({ nivel, bajo, desdeElCambio: 5000, desdeElToque: null, hayVecino: () => true, ...cambios });
const toque: Gesto = { tipo: "toque", x: 0, y: 0 };
const deslizar = (sentido: "izquierda" | "derecha" | "abajo"): Gesto => ({ tipo: "deslizar", sentido });
const pellizco = (abre: boolean): Gesto => ({ tipo: "pellizco", abre, x: 0, y: 0 });

describe("qué hace cada gesto: tabla de la sección 5", () => {
  const FILAS: [string, Gesto, BajoElGesto, [AccionDeGesto, AccionDeGesto, AccionDeGesto, AccionDeGesto]][] = [
    ["toque en una opción", toque, "opcion", ["menu", "menu", "menu", "menu"]],
    ["toque en el cuerpo (un vacío del gráfico)", toque, "cuerpo", ["foco", "foco", "esfera", "esfera"]],
    ["toque en lo libre", toque, "libre", ["escena-siguiente", "nada", "nada", "nada"]],
    ["toque fuera de la lámina", toque, "fuera", ["nada", "nada", "nada", "nada"]],
    ["deslizar a la izquierda", deslizar("izquierda"), "libre", ["escena-siguiente", "cede", "grafico-siguiente", "cede"]],
    ["deslizar a la derecha", deslizar("derecha"), "libre", ["escena-anterior", "cede", "grafico-anterior", "cede"]],
    ["deslizar hacia abajo", deslizar("abajo"), "cuerpo", ["nada", "paso-atras", "paso-atras", "paso-atras"]],
    ["pellizcar abriendo", pellizco(true), "cuerpo", ["foco", "foco", "nada", "foco"]],
    ["pellizcar cerrando", pellizco(false), "cuerpo", ["nada", "nada", "escena-completa", "escena-completa"]],
  ];
  it.each(FILAS)("%s", (_n, gesto, bajo, esperado) => {
    const niveles: NivelDePresentar[] = ["guion", "escena", "foco", "dos"];
    expect(niveles.map((n) => accionDelGesto(gesto, ctx(n, bajo)))).toEqual(esperado);
  });
  it("en el extremo, deslizar en foco cede y regresa", () => {
    expect(accionDelGesto(deslizar("izquierda"), ctx("foco", "libre", { hayVecino: () => false }))).toBe("cede");
  });
  it("doble toque en el cuerpo: en foco, escena completa; tras un cambio de pantalla el segundo se ignora", () => {
    expect(accionDelGesto(toque, ctx("foco", "cuerpo", { desdeElToque: 200 }))).toBe("escena-completa");
    expect(accionDelGesto(toque, ctx("foco", "cuerpo", { desdeElToque: 600 }))).toBe("esfera");
    expect(accionDelGesto(toque, ctx("foco", "cuerpo", { desdeElCambio: 200, desdeElToque: 200 }))).toBe("nada");
    expect(accionDelGesto(toque, ctx("guion", "libre", { desdeElCambio: 200 }))).toBe("nada");
    expect(accionDelGesto(toque, ctx("foco", "opcion", { desdeElCambio: 200 }))).toBe("nada");
  });
});

describe("el dibujo sigue al dedo", () => {
  it("con vecino, hasta 96; sin él cede hasta 24; en el guion no sigue", () => {
    expect(desplazamientoAlSeguir(-40, ctx("foco"))).toBe(-40);
    expect(desplazamientoAlSeguir(-300, ctx("foco"))).toBe(-96);
    expect(desplazamientoAlSeguir(300, ctx("foco", "cuerpo", { hayVecino: () => false }))).toBe(24);
    expect(desplazamientoAlSeguir(50, ctx("escena"))).toBe(10);
    expect(desplazamientoAlSeguir(50, ctx("guion"))).toBe(0);
  });
});
