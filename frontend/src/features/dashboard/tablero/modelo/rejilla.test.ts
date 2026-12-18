import { describe, expect, it } from "vitest";
import { apartar, altoEnPixeles, cerrarHuecos, choca, columnasPorAncho, empacar, filasOcupadas, igualarFilas, ordenDeLectura, reflujo, subir, type ConPosicion } from "./rejilla";

const b = (id: string, col: number, fila: number, ancho: number, alto: number): ConPosicion => ({ id, posicion: { col, fila, ancho, alto } });
const pos = (xs: ConPosicion[]) => Object.fromEntries(xs.map((x) => [x.id, [x.posicion.col, x.posicion.fila, x.posicion.ancho, x.posicion.alto]]));
const sinSolapes = (xs: ConPosicion[]) =>
  xs.every((x, i) => xs.every((y, j) => i === j || !choca(x.posicion, y.posicion)));

describe("rejilla de 12 columnas", () => {
  it("choca solo si comparten una celda (los bordes que se tocan no chocan)", () => {
    expect(choca({ col: 0, fila: 0, ancho: 4, alto: 2 }, { col: 3, fila: 1, ancho: 2, alto: 2 })).toBe(true);
    expect(choca({ col: 0, fila: 0, ancho: 4, alto: 2 }, { col: 4, fila: 0, ancho: 2, alto: 2 })).toBe(false);
    expect(choca({ col: 0, fila: 0, ancho: 4, alto: 2 }, { col: 0, fila: 2, ancho: 4, alto: 2 })).toBe(false);
  });

  it("apartar no sube a nadie: una página con huecos y sin solapes sale igual, con los mismos objetos", () => {
    const entrada = [b("a", 0, 3, 6, 2), b("b", 6, 5, 6, 2), b("c", 0, 9, 12, 1)];
    const r = apartar(entrada);
    expect(pos(r)).toEqual(pos(entrada));
    expect(r.every((x, i) => x === entrada[i])).toBe(true);
  });

  it("el bloque fijo se queda y el vecino con el que comparte celdas baja lo justo", () => {
    const r = apartar([b("a", 0, 0, 6, 2), b("m", 0, 0, 6, 2)], ["m"]);
    expect(pos(r)).toEqual({ m: [0, 0, 6, 2], a: [0, 2, 6, 2] });
  });

  it("el que baja empuja al que tiene debajo, y el que no comparte celdas no se mueve", () => {
    const r = apartar([b("m", 0, 1, 6, 3), b("a", 0, 2, 6, 2), b("d", 0, 4, 6, 2), b("lejos", 6, 0, 6, 2), b("fin", 0, 20, 12, 1)], ["m"]);
    expect(pos(r)).toEqual({ m: [0, 1, 6, 3], a: [0, 4, 6, 2], d: [0, 6, 6, 2], lejos: [6, 0, 6, 2], fin: [0, 20, 12, 1] });
    expect(sinSolapes(r)).toBe(true);
  });

  it("dos fijos que comparten celdas: baja el segundo", () => {
    const r = apartar([b("x", 0, 0, 6, 2), b("y", 0, 0, 6, 3), b("z", 0, 2, 6, 1)], ["x", "y"]);
    expect(pos(r)).toEqual({ x: [0, 0, 6, 2], y: [0, 2, 6, 3], z: [0, 5, 6, 1] });
  });

  it("con el lugar cedido, el vecino lo toma si cabe sin tocar a nadie; si no, baja", () => {
    // m estaba en la fila 0 y se soltó en la 4, sobre a: a cabe en la fila 0.
    const cabe = apartar([b("m", 0, 4, 6, 4), b("a", 0, 4, 6, 4)], ["m"], 12, { col: 0, fila: 0, ancho: 6, alto: 4 });
    expect(pos(cabe)).toEqual({ m: [0, 4, 6, 4], a: [0, 0, 6, 4] });
    // Soltado en la fila 2, a no cabe arriba (tocaría a m) y baja.
    const noCabe = apartar([b("m", 0, 2, 6, 4), b("a", 0, 4, 6, 4)], ["m"], 12, { col: 0, fila: 0, ancho: 6, alto: 4 });
    expect(pos(noCabe)).toEqual({ m: [0, 2, 6, 4], a: [0, 6, 6, 4] });
    // Con otro bloque en el lugar cedido tampoco: baja.
    const ocupado = apartar([b("m", 0, 4, 6, 4), b("a", 0, 4, 8, 4), b("o", 6, 0, 6, 4)], ["m"], 12, { col: 0, fila: 0, ancho: 6, alto: 4 });
    expect(pos(ocupado).a).toEqual([0, 8, 8, 4]);
  });

  it("apartar recorta un ancho mayor que la rejilla y conserva el orden de entrada", () => {
    const r = apartar([b("z", 10, 0, 20, 1), b("y", 0, 4, 3, 1)]);
    expect(r.map((x) => x.id)).toEqual(["z", "y"]);
    expect(pos(r).z).toEqual([0, 0, 12, 1]);
    expect(pos(r).y).toEqual([0, 4, 3, 1]);
  });

  it("no muta lo que recibe", () => {
    const entrada = [b("a", 0, 0, 4, 2), b("m", 0, 0, 4, 2)];
    apartar(entrada, ["m"]);
    expect(entrada[0].posicion.fila).toBe(0);
  });

  it("filas ocupadas y alto en píxeles", () => {
    expect(filasOcupadas([b("a", 0, 0, 3, 3), b("b", 0, 3, 6, 9)])).toBe(12);
    expect(filasOcupadas([])).toBe(0);
    expect(altoEnPixeles(1)).toBe(36);
    expect(altoEnPixeles(3)).toBe(3 * 36 + 2 * 12);
  });
});

describe("reflujo a 6 y a 1 columna", () => {
  const pagina = [b("c1", 0, 0, 3, 3), b("c2", 3, 0, 3, 3), b("c3", 6, 0, 3, 3), b("c4", 9, 0, 3, 3), b("ancho", 0, 3, 8, 6), b("chico", 8, 3, 4, 4)];

  it("en 12 columnas no cambia nada", () => {
    expect(pos(reflujo(pagina, 12))).toEqual(pos(pagina));
  });

  it("en 6: dos cifras por fila, un bloque ancho ocupa las 6, en orden de lectura y sin solapes", () => {
    const r = reflujo(pagina, 6);
    expect(pos(r)).toEqual({
      c1: [0, 0, 3, 3],
      c2: [3, 0, 3, 3],
      c3: [0, 3, 3, 3],
      c4: [3, 3, 3, 3],
      ancho: [0, 6, 6, 6],
      chico: [0, 12, 6, 4],
    });
    expect(sinSolapes(r)).toBe(true);
  });

  it("en 6: tres tercios pasan a dos y uno, y el que queda solo ocupa la fila entera", () => {
    const tercios = [b("t1", 0, 0, 4, 6), b("t2", 4, 0, 4, 6), b("t3", 8, 0, 4, 6)];
    expect(pos(reflujo(tercios, 6))).toEqual({ t1: [0, 0, 3, 6], t2: [3, 0, 3, 6], t3: [0, 6, 6, 6] });
  });
  it("en 1: una columna, en orden de lectura, con el alto mínimo del tipo", () => {
    const r = reflujo(pagina, 1, (x) => (x.id === "chico" ? 6 : 1));
    expect(ordenDeLectura(r).map((x) => x.id)).toEqual(["c1", "c2", "c3", "c4", "ancho", "chico"]);
    expect(r.every((x) => x.posicion.col === 0 && x.posicion.ancho === 1)).toBe(true);
    expect(pos(r).chico[3]).toBe(6);
    expect(sinSolapes(r)).toBe(true);
  });

  it("columnas por ancho: teléfono, tableta y escritorio", () => {
    expect(columnasPorAncho(390)).toBe(1);
    expect(columnasPorAncho(700)).toBe(6);
    expect(columnasPorAncho(1280)).toBe(12);
  });
});

describe("filas que cierran", () => {
  it("los bloques de una fila se estiran al más alto", () => {
    const fila = [b("a", 0, 0, 4, 6), b("b", 4, 0, 4, 8), b("c", 8, 0, 4, 5), b("d", 0, 8, 12, 3)];
    expect(pos(igualarFilas(fila))).toEqual({ a: [0, 0, 4, 8], b: [4, 0, 4, 8], c: [8, 0, 4, 8], d: [0, 8, 12, 3] });
  });

  it("un bloque apilado junto a uno alto baja hasta el borde de la banda; el de arriba no pisa al de abajo", () => {
    const pagina = [b("alto", 0, 0, 8, 12), b("arriba", 8, 0, 4, 4), b("abajo", 8, 4, 4, 5)];
    const r = igualarFilas(pagina);
    expect(pos(r)).toEqual({ alto: [0, 0, 8, 12], arriba: [8, 0, 4, 4], abajo: [8, 4, 4, 8] });
    expect(sinSolapes(r)).toBe(true);
  });

  it("no muta y no achica nada", () => {
    const pagina = [b("a", 0, 0, 6, 6), b("b", 6, 0, 6, 6)];
    const r = igualarFilas(pagina);
    expect(r[0]).toBe(pagina[0]);
    expect(pos(r)).toEqual(pos(pagina));
  });
});

describe("cerrarHuecos: ninguna columna queda vacía al lado de un bloque", () => {
  it("la cifra de cuatro columnas con dos libres a su lado pasa a seis; el bloque de media fila que quedó solo, a doce", () => {
    // La página del tablero de prueba: casos (4 columnas) sobre barras de media fila, junto a barras altas; abajo, unas barras solas.
    const pagina = [b("casos", 0, 0, 4, 2), b("derecha", 6, 0, 6, 4), b("izquierda", 0, 2, 6, 4), b("sola", 0, 6, 6, 5), b("ancha", 0, 11, 12, 6)];
    const r = cerrarHuecos(pagina);
    expect(pos(r)).toEqual({ casos: [0, 0, 6, 2], derecha: [6, 0, 6, 4], izquierda: [0, 2, 6, 4], sola: [0, 6, 12, 5], ancha: [0, 11, 12, 6] });
    expect(sinSolapes(r)).toBe(true);
  });

  it("solo ensancha sobre columnas libres en todas sus filas; un vecino escalonado lo frena", () => {
    const pagina = [b("a", 0, 0, 4, 4), b("b", 8, 2, 4, 4)];
    const r = cerrarHuecos(pagina);
    // a tiene libres las columnas 4 a 7 en sus cuatro filas, y la 8 solo en dos: llega hasta la 7.
    expect(pos(r).a).toEqual([0, 0, 8, 4]);
    // b ya no tiene libres las columnas de a en sus filas 2 y 3.
    expect(pos(r).b).toEqual([8, 2, 4, 4]);
    expect(sinSolapes(r)).toBe(true);
  });

  it("ensancha hacia la izquierda si el hueco está antes del bloque, y respeta seis columnas", () => {
    expect(pos(cerrarHuecos([b("a", 3, 0, 3, 2)], 6)).a).toEqual([0, 0, 6, 2]);
  });

  it("una página sin huecos sale igual, con los mismos objetos", () => {
    const pagina = [b("a", 0, 0, 6, 6), b("b", 6, 0, 6, 6)];
    const r = cerrarHuecos(pagina);
    expect(r[0]).toBe(pagina[0]);
    expect(r[1]).toBe(pagina[1]);
  });
});

describe("empacar (Acomodar): sin huecos y en el mismo orden de lectura", () => {
  // Una página con huecos: a la derecha de una tabla de 6 columnas, y bajo una cifra corta.
  const pagina = [b("tabla", 0, 0, 6, 6), b("cifra", 0, 6, 3, 3), b("dona", 4, 6, 4, 6), b("barras", 0, 12, 4, 6)];

  it("llena filas de 12 columnas, iguala el alto de cada fila y apila las filas sin aire", () => {
    const e = empacar(pagina);
    const p = Object.fromEntries(e.map((x) => [x.id, x.posicion]));
    // tabla (6) y cifra (3) y... la dona (4) ya no cabe: abre fila con las barras.
    expect(p.tabla).toEqual({ col: 0, fila: 0, ancho: 8, alto: 6 });
    expect(p.cifra).toEqual({ col: 8, fila: 0, ancho: 4, alto: 6 });
    expect(p.dona).toEqual({ col: 0, fila: 6, ancho: 6, alto: 6 });
    expect(p.barras).toEqual({ col: 6, fila: 6, ancho: 6, alto: 6 });
    expect(filasOcupadas(e)).toBe(12);
    expect(filasOcupadas(pagina)).toBe(18);
    for (const x of e) for (const y of e) if (x !== y) expect(choca(x.posicion, y.posicion)).toBe(false);
  });

  it("conserva el orden de lectura y solo crece", () => {
    const e = empacar(pagina);
    expect(ordenDeLectura(e).map((x) => x.id)).toEqual(ordenDeLectura(pagina).map((x) => x.id));
    for (const x of e) {
      const antes = pagina.find((y) => y.id === x.id)!.posicion;
      expect(x.posicion.ancho).toBeGreaterThanOrEqual(antes.ancho);
      expect(x.posicion.alto).toBeGreaterThanOrEqual(antes.alto);
    }
  });

  it("respeta el mínimo de ancho que se le pasa, y una página ya acomodada no cambia", () => {
    // "a" mide 2 y su tipo pide 4: con "b" de 8 llenan la fila; con "b" de 10, "b" baja a la fila siguiente.
    const juntos = empacar([b("a", 0, 0, 2, 3), b("b", 2, 0, 8, 3)], (x) => (x.id === "a" ? 4 : 1));
    expect(juntos.map((x) => x.posicion)).toEqual([{ col: 0, fila: 0, ancho: 4, alto: 3 }, { col: 4, fila: 0, ancho: 8, alto: 3 }]);
    const separados = empacar([b("a", 0, 0, 2, 3), b("b", 2, 0, 10, 3)], (x) => (x.id === "a" ? 4 : 1));
    expect(separados.find((x) => x.id === "b")!.posicion).toEqual({ col: 0, fila: 3, ancho: 12, alto: 3 });
    const acomodada = empacar(pagina);
    expect(empacar(acomodada)).toEqual(acomodada);
  });
});

describe("subir", () => {
  it("sube cada bloque hasta donde no choca, sin cambiar columna ni tamaño, y conserva lo apilado al lado de uno alto", () => {
    const xs = [b("mapa", 0, 2, 7, 11), b("dona", 7, 2, 5, 6), b("barras", 7, 9, 5, 5), b("pie", 0, 16, 12, 3)];
    const r = subir(xs);
    expect(pos(r)).toEqual({ mapa: [0, 0, 7, 11], dona: [7, 0, 5, 6], barras: [7, 6, 5, 5], pie: [0, 11, 12, 3] });
    expect(sinSolapes(r)).toBe(true);
    expect(filasOcupadas(r)).toBeLessThanOrEqual(filasOcupadas(xs));
  });
});
