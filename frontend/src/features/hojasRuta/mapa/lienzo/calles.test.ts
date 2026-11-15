import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { agruparVias, cajaDentroDelDistrito, CUERPO_MINIMO, encadenarLineas, fraccionesDentro, recortarAlDistrito, anchoVia, derecho, ESCALA_JIRONES, longitudLegible, nombreVia, rangoVisible, sePisan, tramosRectos, ubicarRotulosCalles, type CandidatoCalle, type Punto } from "./calles";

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

  it("el encuadre de una vía sólo abarca sus tramos dentro del distrito, los mismos que cuenta la lista (Z7 b)", () => {
    const dentro = (x: number) => x >= 0 && x <= 100;
    const vias = [
      { nombre: "AV. QUE ENTRA", anillos: [[-400, 50, -10, 40]] },
      { nombre: "AV.  QUE ENTRA", anillos: [[-10, 40, 30, 20, 90, 10, 300, -80]] },
      { nombre: "AV. OTRA", anillos: [[0, 500, 100, 600]] },
    ];
    expect(cajaDentroDelDistrito(vias, "AV. QUE ENTRA", dentro)).toEqual([-10, 10, 90, 40]);
    // Sin ningún tramo dentro (una vía sólo del vecino) no hay encuadre del distrito que ofrecer.
    expect(cajaDentroDelDistrito(vias, "AV. DEL VECINO", dentro)).toBeNull();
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

  it("de dos vías que se cruzan en el mismo punto, ahí se rotula la de mayor rango y la otra se corre a un punto libre de su tramo (Z15 a)", () => {
    const r = ubicarRotulosCalles(
      [recta("AVENIDA", 2, 5000, [100, 300], [700, 300]), recta("EXPRESA", 3, 1000, [400, 60], [400, 540])],
      medir,
      opciones,
    );
    expect(r.map((x) => x.clave)).toEqual(["EXPRESA", "AVENIDA"]);
    const [expresa, avenida] = r;
    // En el cruce (400, 300) va la de mayor rango; la avenida queda sobre su propia línea, fuera del cruce y sin pisarla.
    expect([expresa.x, expresa.y]).toEqual([400, 300]);
    expect(avenida.y).toBeCloseTo(300);
    expect(avenida.x).not.toBe(400);
    expect(avenida.x - avenida.w / 2).toBeGreaterThanOrEqual(100);
    expect(avenida.x + avenida.w / 2).toBeLessThanOrEqual(700);
    expect(sePisan(expresa, avenida)).toBe(false);
  });

  it("ante el cruce con una avenida del mismo rango también se corre (28 de Julio y José Larco en Miraflores)", () => {
    const r = ubicarRotulosCalles([recta("AV. LARCO", 2, 4000, [400, 60], [400, 540]), recta("AV. 28 DE JULIO", 2, 1700, [250, 300], [550, 300])], medir, opciones);
    expect(r.map((x) => x.clave)).toEqual(["AV. LARCO", "AV. 28 DE JULIO"]);
    expect(sePisan(r[0], r[1])).toBe(false);
  });

  it("si su tramo corto sólo cabe en el cruce, la del mismo rango que estorba se corre por el suyo (28 de Julio en Miraflores)", () => {
    // "AV. 28 DE JULIO" mide 90 px y su tramo 110: sólo cabe centrado en el cruce, donde ya está "AV. LARCO".
    const r = ubicarRotulosCalles([recta("AV. LARCO", 2, 4000, [400, 60], [400, 540]), recta("AV. 28 DE JULIO", 2, 1700, [345, 300], [455, 300])], medir, opciones);
    expect(r.map((x) => x.clave).sort()).toEqual(["AV. 28 DE JULIO", "AV. LARCO"]);
    const larco = r.find((x) => x.clave === "AV. LARCO")!;
    const julio = r.find((x) => x.clave === "AV. 28 DE JULIO")!;
    expect([julio.x, julio.y]).toEqual([400, 300]);
    expect(larco.x).toBeCloseTo(400);
    expect(larco.y).not.toBe(300);
    expect(sePisan(larco, julio)).toBe(false);
  });

  it("si su tramo no deja otro punto libre, la de menor rango sigue sin rótulo", () => {
    // Tramo de 80 px: el nombre (42 px más aire) sólo cabe en el centro, que es el cruce.
    const r = ubicarRotulosCalles([recta("AVENIDA", 2, 5000, [360, 300], [440, 300]), recta("EXPRESA", 3, 1000, [400, 60], [400, 540])], medir, opciones);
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

  // Una avenida del INEI llega partida en tramos de cuadra (Av. Túpac Amaru en San Juan de Lurigancho: 63 tramos de
  // unos 300 m). Con el distrito encuadrado entero cada tramo mide 9 px en pantalla y ninguno lleva el nombre solo.
  const partida = (clave: string, rango: 2 | 3, longitudM: number, desde: Punto, paso: number, n: number, giro = 0, hueco = 0.6): CandidatoCalle[] => {
    const out: CandidatoCalle[] = [];
    let [x, y] = desde;
    let ang = 0;
    for (let i = 0; i < n; i++) {
      const nx = x + Math.cos(ang) * paso, ny = y + Math.sin(ang) * paso;
      out.push({ clave, texto: clave, rango, longitudM, lineas: [[[x, y], [nx, ny]]] });
      x = nx + Math.cos(ang) * hueco;
      y = ny + Math.sin(ang) * hueco;
      ang += giro;
    }
    return out;
  };

  it("una avenida partida en tramos cortos se encadena y lleva su nombre (Z7 a)", () => {
    const r = ubicarRotulosCalles(partida("AV. TUPAC AMARU", 2, 19000, [100, 300], 9, 30), medir, opciones);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ clave: "AV. TUPAC AMARU", cuerpo: 1 });
    expect(r[0].angulo).toBeCloseTo(0, 1);
  });

  it("una avenida que curva despacio se rotula en su tramo casi recto, con el ángulo de su cuerda", () => {
    const r = ubicarRotulosCalles(partida("AV. CANTO GRANDE", 2, 10000, [80, 200], 9, 40, 0.015), medir, opciones);
    expect(r).toHaveLength(1);
    expect(Math.abs(r[0].angulo)).toBeLessThan(1.2);
  });

  it("una avenida que serpentea, sin ningún tramo recto del largo de su nombre, lo lleva siguiendo su curva", () => {
    const r = ubicarRotulosCalles(partida("AV. CANTO GRANDE", 2, 10000, [80, 380], 9, 40, -0.035), medir, opciones);
    expect(r).toHaveLength(1);
    expect(r[0].curva).toBeDefined();
    const trazo = r[0].curva!.trazo;
    // Se lee de izquierda a derecha y las cajas de sus letras no salen de la línea de la vía.
    expect(trazo[trazo.length - 1][0]).toBeGreaterThan(trazo[0][0]);
    expect(r[0].curva!.piezas.length).toBeGreaterThan(5);
  });

  it("si el nombre no cabe con su cuerpo, se achica hasta el mínimo legible y no más", () => {
    // 15 letras: 90 px con el cuerpo entero, que con aire piden 104; el tramo mide 97.
    const justa = ubicarRotulosCalles([recta("AV. HUAROCHIRI", 2, 7000, [100, 300], [197, 300], "AV. HUAROCHIRI.")], medir, opciones);
    expect(justa).toHaveLength(1);
    expect(justa[0].cuerpo).toBeLessThan(1);
    expect(justa[0].cuerpo).toBeGreaterThanOrEqual(CUERPO_MINIMO);
    // Los jirones no se achican: sólo las avenidas y vías expresas, que son las que orientan.
    expect(ubicarRotulosCalles([recta("JR. HUAROCHIRI", 1, 7000, [100, 300], [197, 300], "JR. HUAROCHIRI.")], medir, opciones)).toEqual([]);
  });

  it("un distrito encuadrado entero, con sus avenidas partidas en cuadras, rotula al menos seis sin choques", () => {
    const vias: CandidatoCalle[] = [
      ...partida("AV. TUPAC AMARU", 2, 19000, [60, 520], 9, 60, -0.012),
      ...partida("AV. FERROCARRIL", 2, 13000, [120, 80], 8, 70, 0.01),
      ...partida("AV. CANTO GRANDE", 2, 10600, [300, 560], 10, 45, -0.03),
      ...partida("AV. EL SOL", 2, 8100, [80, 420], 9, 50, 0.006),
      ...partida("AV. FERNANDO WIESSE", 2, 7600, [420, 120], 9, 40, 0.04),
      ...partida("AV. SANTA ROSA", 2, 7500, [60, 250], 9, 55, -0.004),
      ...partida("AV. VIA DE EVITAMIENTO", 3, 7300, [40, 590], 12, 50, -0.02),
    ];
    const r = ubicarRotulosCalles(vias, medir, { ancho: 700, alto: 620 });
    expect(new Set(r.map((x) => x.clave)).size).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) expect(sePisan(r[i], r[j])).toBe(false);
  });

  it("encadena tramos de la misma vía por sus extremos, aunque vengan al revés, y no salta un hueco grande", () => {
    const cadenas = encadenarLineas([[[20, 0], [10, 0]], [[0, 0], [9.5, 0]], [[20.5, 0], [30, 0]], [[80, 0], [90, 0]]], 3);
    expect(cadenas.map((c) => c.length).sort()).toEqual([2, 4]);
    const larga = cadenas.find((c) => c.length === 4)!;
    expect([larga[0][0], larga[larga.length - 1][0]].sort((a, b) => a - b)).toEqual([0, 30]);
  });

  it("las vías del distrito abierto se rotulan antes que las de los vecinos, aunque la vecina tenga más rango (Z15 b)", () => {
    const vecina = { ...recta("AV. TUPAC AMARU", 3, 19000, [400, 60], [400, 540]), dentro: 0 };
    const propia = { ...recta("AV. UNIVERSITARIA", 2, 5000, [100, 300], [700, 300]), dentro: 1 };
    expect(ubicarRotulosCalles([vecina, propia], medir, opciones).map((x) => x.clave)).toEqual(["AV. UNIVERSITARIA"]);
    // Si la vecina cabe en otro lugar, se rotula marcada como ajena (se pinta atenuada).
    const lejos = { ...recta("AV. REVOLUCION", 2, 9000, [100, 100], [700, 100]), dentro: 0 };
    const r = ubicarRotulosCalles([lejos, propia], medir, opciones);
    expect(r.map((x) => [x.clave, x.ajena ?? false])).toEqual([["AV. UNIVERSITARIA", false], ["AV. REVOLUCION", true]]);
    // Una vía de borde, con la mitad de su trazo en pantalla dentro, cuenta como propia.
    const borde = [{ ...recta("AV. BORDE", 3, 9000, [400, 60], [400, 300]), dentro: 1 }, { ...recta("AV. BORDE", 3, 9000, [400, 300], [400, 540]), dentro: 0 }];
    expect(ubicarRotulosCalles([...borde, propia], medir, opciones)[0].clave).toBe("AV. BORDE");
  });

  it("la fracción de cada tramo dentro del distrito sale del punto medio de sus segmentos", () => {
    const tramo = { anillos: [[0, 0, 10, 0, 30, 0]] };
    const f = fraccionesDentro([tramo], (x) => x < 10);
    expect(f.get(tramo)).toBeCloseTo(1 / 3);
  });

  it("respeta las franjas reservadas de arriba y abajo y las cajas ya ocupadas", () => {
    const arriba = recta("ARRIBA", 3, 100, [100, 20], [600, 20]);
    const ocupada = recta("OCUPADA", 3, 100, [100, 300], [600, 300]);
    const r = ubicarRotulosCalles([arriba, ocupada], medir, { ...opciones, reservaArriba: 50, ocupadas: [{ x: 300, y: 290, w: 100, h: 20 }] });
    expect(r).toEqual([]);
  });
});

describe("28 de Julio en Miraflores a 1366 x 768, con la geometría medida (Z15 a)", () => {
  // Candidatos y anchos medidos en Chrome sobre la vista de distrito de Miraflores (150122) a 1366 x 768, recortados al
  // entorno del cruce: el tramo recto de 28 de Julio (146 px) cruza a José Larco y al Paseo de la República, y con el
  // aire entre nombres de siempre no cabían los tres.
  const medido = JSON.parse(readFileSync(fileURLToPath(new URL("./calles.miraflores1366.fixture.json", import.meta.url)), "utf8")) as {
    o: { ancho: number; alto: number; reservaArriba: number; reservaAbajo: number };
    anchos: Record<string, number>;
    cand: CandidatoCalle[];
  };
  const rotulos = ubicarRotulosCalles(medido.cand, (texto, rango) => medido.anchos[`${rango}|${texto}`], medido.o);
  const piezas = (r: (typeof rotulos)[number]) => r.curva?.piezas ?? [r];

  it("rotula Av. 28 de Julio, Av. José Larco y Av. Paseo de la República", () => {
    const textos = rotulos.map((r) => r.texto);
    expect(textos).toEqual(expect.arrayContaining(["Av. 28 de Julio", "Av. José Larco", "Av. Paseo de la Republica"]));
  });

  it("ningún par de nombres se pisa y los del cruce quedan con aire entre sí", () => {
    for (let i = 0; i < rotulos.length; i++) {
      for (let j = i + 1; j < rotulos.length; j++) {
        // Con 3 px por caja (6 px entre las dos) el par no se toca.
        expect(piezas(rotulos[i]).some((a) => piezas(rotulos[j]).some((b) => sePisan(a, b, 3)))).toBe(false);
      }
    }
  });

  it("ningún nombre baja del cuerpo mínimo", () => {
    for (const r of rotulos) expect(r.cuerpo).toBeGreaterThanOrEqual(CUERPO_MINIMO);
  });
});
