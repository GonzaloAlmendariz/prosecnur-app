import { describe, expect, it } from "vitest";
import { agruparVias, recortarAlDistrito, anchoVia, derecho, ESCALA_JIRONES, longitudLegible, nombreVia, rangoVisible, sePisan, tramosRectos, ubicarRotulosCalles, type CandidatoCalle } from "./calles";

const via = (nombre: string, rango: 1 | 2 | 3, longitudM: number, caja: [number, number, number, number] = [0, 0, 1, 1]) => ({ nombre, rango, longitudM, caja });

describe("lista de vías principales (Z4)", () => {
  it("cada vía una vez: suma sus tramos, toma su rango mayor y ordena por longitud dentro de cada grupo", () => {
    const grupos = agruparVias([
      via("AV. AREQUIPA", 2, 800, [0, 0, 10, 10]),
      via("AV.  AREQUIPA", 2, 700, [20, 20, 30, 30]),
      via("AV. JAVIER PRADO", 2, 1200),
      via("VIA EXPRESA PASEO DE LA REPUBLICA", 3, 3000),
      via("JR. ICA", 1, 300),
      via("JR. ICA", 2, 100),
      via("", 1, 999),
    ]);
    expect(grupos.map((g) => g.titulo)).toEqual(["Vías expresas", "Avenidas"]);
    const avenidas = grupos[1].vias;
    expect(avenidas.map((v) => [v.nombre, v.longitudM, v.tramos])).toEqual([
      ["Av. Arequipa", 1500, 2],
      ["Av. Javier Prado", 1200, 1],
      ["Jr. Ica", 400, 2],
    ]);
    expect(avenidas[0].caja).toEqual([0, 0, 30, 30]);
  });

  it("sólo cuenta lo que cae dentro del distrito: el eje del vecino sale y el de borde cuenta por su tramo interior", () => {
    const dentro = (x: number) => x >= 0 && x <= 100;
    const vias = [
      { nombre: "AV. INTERIOR", anillos: [[10, 0, 90, 0]], longitudM: 80 },
      { nombre: "AV. DEL VECINO", anillos: [[150, 0, 300, 0]], longitudM: 150 },
      { nombre: "AV. QUE ENTRA", anillos: [[50, 0, 100, 0, 200, 0]], longitudM: 150 },
    ];
    expect(recortarAlDistrito(vias, dentro).map((v) => [v.nombre, v.longitudM])).toEqual([["AV. INTERIOR", 80], ["AV. QUE ENTRA", 50]]);
  });

  it("los tramos sin nombre no entran a la lista", () => {
    expect(agruparVias([via("", 2, 500), via("  ", 3, 900)])).toEqual([]);
  });

  it("longitud y nombre legibles", () => {
    expect([4, 846, 1000, 1240, 12600].map(longitudLegible)).toEqual(["10 m", "850 m", "1 km", "1.2 km", "13 km"]);
    expect(nombreVia("AV. NICOLAS AYLLON")).toBe("Av. Nicolas Ayllon");
    expect(nombreVia("CA. PIO XII")).toBe("Ca. Pio XII");
    expect(nombreVia("AV. LOS ALISOS")).toBe("Av. Los Alisos");
    expect(nombreVia("JR. SANTA ROSA DE LIMA")).toBe("Jr. Santa Rosa de Lima");
  });
});

describe("escala y grosor de las vías (Z3)", () => {
  it("los jirones sólo aparecen con zoom; avenidas y vías expresas siempre", () => {
    expect(rangoVisible(1, ESCALA_JIRONES - 0.01)).toBe(false);
    expect(rangoVisible(1, ESCALA_JIRONES)).toBe(true);
    expect(rangoVisible(2, 0.01)).toBe(true);
  });
  it("tres grosores que no se cruzan a ninguna escala", () => {
    for (const s of [0.02, 0.1, 0.3, 0.8, 3]) {
      expect(anchoVia(3, s)).toBeGreaterThan(anchoVia(2, s));
      expect(anchoVia(2, s)).toBeGreaterThan(anchoVia(1, s));
    }
  });
});

describe("rótulos de calles a lo largo de la vía, sin choques (Z3)", () => {
  const medir = (texto: string) => texto.length * 6;
  const opciones = { ancho: 800, alto: 600 };
  const recta = (clave: string, rango: 1 | 2 | 3, longitudM: number, a: [number, number], b: [number, number], texto = clave): CandidatoCalle => ({ clave, texto, rango, longitudM, lineas: [[a, b]] });

  it("el ángulo siempre deja el texto derecho", () => {
    expect(derecho(Math.PI)).toBeCloseTo(0);
    expect(derecho(-Math.PI * 0.75)).toBeCloseTo(Math.PI / 4);
    expect(tramosRectos([[100, 100], [0, 100]])[0].angulo).toBeCloseTo(0);
  });

  it("un tramo que dobla se parte: el nombre va en el tramo recto más largo", () => {
    const tramos = tramosRectos([[0, 0], [300, 0], [300, 100]]);
    expect(tramos[0]).toMatchObject({ x: 150, y: 0, largo: 300 });
  });

  it("de dos vías que se cruzan en el mismo punto sólo se rotula la de mayor rango", () => {
    const r = ubicarRotulosCalles(
      [recta("AVENIDA", 2, 5000, [100, 300], [700, 300]), recta("EXPRESA", 3, 1000, [400, 60], [400, 540])],
      medir,
      opciones,
    );
    expect(r.map((x) => x.clave)).toEqual(["EXPRESA"]);
  });

  it("ningún par de rótulos aceptados se pisa en una trama densa", () => {
    const trama: CandidatoCalle[] = [];
    for (let i = 0; i < 12; i++) trama.push(recta(`JR. H${i}`, 1, 200 + i, [40, 70 + i * 40], [760, 70 + i * 40]));
    for (let i = 0; i < 12; i++) trama.push(recta(`JR. V${i}`, 1, 100 + i, [60 + i * 60, 60], [60 + i * 60, 540]));
    trama.push({ clave: "AV. DIAGONAL", texto: "AV. DIAGONAL", rango: 2, longitudM: 5000, lineas: [[[60, 540], [740, 60]]] });
    const r = ubicarRotulosCalles(trama, medir, opciones);
    expect(r.length).toBeGreaterThan(5);
    expect(r[0].clave).toBe("AV. DIAGONAL");
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) expect(sePisan(r[i], r[j])).toBe(false);
  });

  it("dos vías paralelas pegadas: gana la más larga y la otra no se dibuja encima", () => {
    const r = ubicarRotulosCalles([recta("CORTA", 2, 100, [100, 300], [600, 300]), recta("LARGA", 2, 9000, [100, 305], [600, 305])], medir, opciones);
    expect(r.map((x) => x.clave)).toEqual(["LARGA"]);
  });

  it("si el nombre no cabe en el tramo, no se rotula", () => {
    expect(ubicarRotulosCalles([recta("NOMBRE MUY LARGO DE UNA CALLE", 2, 100, [100, 300], [180, 300])], medir, opciones)).toEqual([]);
  });

  it("a lo sumo dos veces por vía, y la segunda lejos de la primera", () => {
    const tramos = [0, 1, 2, 3].map((i) => recta("AV. LARGA", 2, 4000, [20 + i * 190, 300], [190 + i * 190, 300]));
    const r = ubicarRotulosCalles(tramos, medir, opciones);
    expect(r).toHaveLength(2);
    expect(Math.abs(r[0].x - r[1].x)).toBeGreaterThanOrEqual(220);
  });

  it("respeta las franjas reservadas de arriba y abajo y las cajas ya ocupadas", () => {
    const arriba = recta("ARRIBA", 3, 100, [100, 20], [600, 20]);
    const ocupada = recta("OCUPADA", 3, 100, [100, 300], [600, 300]);
    const r = ubicarRotulosCalles([arriba, ocupada], medir, { ...opciones, reservaArriba: 50, ocupadas: [{ x: 300, y: 290, w: 100, h: 20 }] });
    expect(r).toEqual([]);
  });
});
