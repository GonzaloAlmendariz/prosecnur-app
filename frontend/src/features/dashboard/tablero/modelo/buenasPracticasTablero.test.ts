import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { avisosDeApariencia, contraste, filaDeSugerencias, revisarBuenasPracticas, SUPERFICIE_DEL_TEMA, textoDeSugerencias, type ReglaDePractica } from "./buenasPracticasTablero";
import { tableroVacio } from "./normalizar";
import type { Bloque, Consulta, ObjetoLibre, Pagina, Tablero, TipoBloque } from "./tipos";

const consulta = (c: Partial<Consulta>): Consulta =>
  ({ medida: "frecuencia", variables: ["P1"], items: [], cruce: null, cortes: true, comparar_total: false, ...c }) as Consulta;

let n = 0;
const bloque = (tipo: TipoBloque, aspecto: ObjetoLibre = {}, fila = 0, c: Partial<Consulta> | null = {}): Bloque => ({
  id: `b${++n}`,
  tipo,
  posicion: { col: 0, fila, ancho: 4, alto: 4 },
  consulta: ["texto", "imagen", "corte", "comparar", "ficha_tecnica"].includes(tipo) ? null : consulta(c ?? {}),
  aspecto,
  interaccion: {},
  animacion: {},
});

const pagina = (nombre: string, bloques: Bloque[]): Pagina => ({ id: `p-${nombre}`, nombre, icono: "", base_datos: null, filtro: null, bloques });

function tablero(paginas: Pagina[], extra: Partial<Tablero> = {}): Tablero {
  return { ...tableroVacio(), paginas, ...extra };
}

const ctx = { titulo: (b: Bloque) => (typeof b.aspecto.titulo === "string" ? b.aspecto.titulo : `Pregunta de ${b.id}`) };
const reglas = (t: Tablero): ReglaDePractica[] => revisarBuenasPracticas(t, ctx).map((p) => p.regla);
const ficha = () => bloque("ficha_tecnica", {}, 99);

describe("buenas prácticas del tablero", () => {
  it("un tablero bien armado no tiene sugerencias", () => {
    const t = tablero([pagina("Resumen", [bloque("fila_cifras", {}, 0), bloque("barras", {}, 1), bloque("dona", {}, 1), bloque("mapa_cobertura", {}, 2), ficha()])]);
    expect(revisarBuenasPracticas(t, ctx)).toEqual([]);
  });

  it("una página vacía es un aviso que lleva a la página", () => {
    const [p] = revisarBuenasPracticas(tablero([pagina("Resumen", [bloque("cifra"), ficha()]), pagina("Anexo", [])]), ctx);
    expect(p).toMatchObject({ regla: "pagina_vacia", nivel: "aviso", paginaId: "p-Anexo", bloqueId: null });
    expect(p.texto).toBe('La página "Anexo" no tiene bloques: el lector la verá vacía.');
  });

  it("más de 9 gráficos en una página; 9 no, y los textos, filtros y la ficha no cuentan", () => {
    const nueve = Array.from({ length: 9 }, (_, i) => bloque("barras", {}, i + 1));
    const conTextos = [bloque("cifra"), ...nueve.slice(1), bloque("texto"), bloque("corte"), ficha()];
    expect(reglas(tablero([pagina("Resumen", conTextos)]))).not.toContain("densidad");
    const diez = tablero([pagina("Resumen", [bloque("cifra"), ...nueve, ficha()])]);
    const d = revisarBuenasPracticas(diez, ctx).find((p) => p.regla === "densidad");
    expect(d?.texto).toBe('La página "Resumen" tiene 10 gráficos: con más de 9 no se abarcan en una pantalla. Conviene repartirlos en dos páginas.');
  });

  it("la primera página con tres gráficos o más abre con una cifra; un título de sección arriba no cuenta", () => {
    const sinCifra = tablero([pagina("Resumen", [bloque("texto", { estilo: "seccion" }, 0), bloque("barras", {}, 1), bloque("dona", {}, 1), bloque("cifra", {}, 2), ficha()])]);
    const a = revisarBuenasPracticas(sinCifra, ctx).find((p) => p.regla === "apertura");
    expect(a).toMatchObject({ nivel: "consejo", paginaId: "p-Resumen" });
    expect(a?.bloqueId).toBe(sinCifra.paginas[0].bloques[1].id);
    expect(reglas(tablero([pagina("Resumen", [bloque("texto", {}, 0), bloque("hallazgo", {}, 1), bloque("barras", {}, 2), bloque("dona", {}, 2), ficha()])]))).not.toContain("apertura");
    // Dos gráficos: una página corta no se juzga por cómo abre.
    expect(reglas(tablero([pagina("Resumen", [bloque("barras"), bloque("dona"), ficha()])]))).not.toContain("apertura");
  });

  it("unas barras sin valores escritos son un aviso con su título; una dona sin etiquetas no", () => {
    const b = bloque("barras", { titulo: "Medio de información", formato: { etiquetas: "ninguna" } });
    const t = tablero([pagina("Resumen", [b, bloque("dona", { formato: { etiquetas: "ninguna" } }), ficha()])]);
    const s = revisarBuenasPracticas(t, ctx).filter((p) => p.regla === "sin_valores");
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ nivel: "aviso", bloqueId: b.id });
    expect(s[0].texto).toBe('"Medio de información" no escribe sus valores: la cifra solo se ve al pasar el puntero, y en la imagen o en la impresión no se lee.');
  });

  it("porcentajes con distintos decimales en una página señalan el que se aparta de la mayoría; un promedio no cuenta", () => {
    const distinto = bloque("barras", { formato: { decimales: 0 } }, 2);
    const t = tablero([pagina("Gestión", [bloque("cifra", {}, 0), bloque("barras", {}, 1), distinto, bloque("cifra", { formato: { decimales: 2 } }, 3, { medida: "promedio" }), ficha()])]);
    const d = revisarBuenasPracticas(t, ctx).filter((p) => p.regla === "decimales");
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ bloqueId: distinto.id, paginaId: "p-Gestión" });
    expect(d[0].texto).toBe('La página "Gestión" muestra porcentajes con 0 y 1 decimales: con la misma cantidad en todos las cifras se comparan mejor.');
  });

  it("dos gráficos con el mismo título en una página, sin distinguir tildes ni mayúsculas", () => {
    const segundo = bloque("dona", { titulo: "Satisfacción" }, 2);
    const t = tablero([pagina("Resumen", [bloque("cifra", {}, 0), bloque("barras", { titulo: "satisfaccion" }, 1), segundo, ficha()])]);
    const r = revisarBuenasPracticas(t, ctx).filter((p) => p.regla === "titulo_repetido");
    expect(r).toHaveLength(1);
    expect(r[0].bloqueId).toBe(segundo.id);
  });

  it("un bloque más bajo que el de al lado deja un hueco: lo señala con el alto que lo cierra", () => {
    const en = (b: Bloque, col: number, fila: number, ancho: number, alto: number): Bloque => ({ ...b, posicion: { col, fila, ancho, alto } });
    const mapa = en(bloque("mapa_cobertura", { titulo: "Región" }), 7, 0, 5, 9);
    const t = tablero([pagina("Satisfacción", [en(bloque("escala"), 0, 0, 7, 6), mapa, en(bloque("lineas"), 0, 6, 7, 6), en(ficha(), 0, 12, 12, 4)])]);
    const h = revisarBuenasPracticas(t, ctx).filter((p) => p.regla === "hueco");
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ nivel: "consejo", paginaId: "p-Satisfacción", bloqueId: mapa.id });
    expect(h[0].texto).toBe('"Región" es más bajo que el bloque de al lado y deja un espacio en blanco debajo. En Posición y tamaño se alarga a 12 filas.');
    // Con el alto que lo cierra, ya no hay sugerencia.
    const cerrado = tablero([pagina("Satisfacción", t.paginas[0].bloques.map((b) => (b.id === mapa.id ? en(b, 7, 0, 5, 12) : b)))]);
    expect(reglas(cerrado)).not.toContain("hueco");
  });

  it("sin ficha técnica y con más de 6 filtros del lector: sugerencias del tablero entero, primero", () => {
    const t = tablero([pagina("Resumen", [bloque("cifra")])], { cortes: { ...tableroVacio().cortes, variables: ["a", "b", "c", "d", "e", "f", "g"] } });
    const s = revisarBuenasPracticas(t, ctx);
    expect(s.map((p) => p.regla)).toEqual(["sin_ficha", "filtros"]);
    expect(s.every((p) => p.paginaId === null)).toBe(true);
    expect(s[1].texto).toContain("El lector tiene 7 filtros");
    // Un tablero sin gráficos no pide ficha.
    expect(reglas(tablero([pagina("Portada", [bloque("texto")])]))).toEqual([]);
  });

  it("la fila de la revisión nombra las dos primeras, cuenta el resto y es aviso solo si alguna lo es", () => {
    const t = tablero([pagina("Resumen", [bloque("barras", { formato: { etiquetas: "ninguna" } })]), pagina("Anexo", [])]);
    const f = filaDeSugerencias(revisarBuenasPracticas(t, ctx));
    expect(f?.titulo).toBe("3 sugerencias de buenas prácticas");
    expect(f?.aviso).toBe(true);
    expect(f?.detalle).toMatch(/^El tablero no tiene ficha técnica.*no escribe sus valores.* Y 1 más en Paquete\.$/);
    expect(filaDeSugerencias(revisarBuenasPracticas(tablero([pagina("Resumen", [bloque("cifra")])]), ctx))).toMatchObject({ titulo: "1 sugerencia de buenas prácticas", aviso: false });
    expect(filaDeSugerencias([])).toBeNull();
  });

  it("cuenta las sugerencias con concordancia", () => {
    expect(textoDeSugerencias(1)).toBe("1 sugerencia");
    expect(textoDeSugerencias(3)).toBe("3 sugerencias");
  });
});

describe("avisos de apariencia", () => {
  it("un color libre que no llega a 3 a 1 con la tarjeta; los del catálogo y los que contrastan, no", () => {
    const t = { tema: {}, paletas: { base: { medio: { "1": "#f2f2f2", "2": "#123456", "3": "#081f5c", "4": "#dbe8ff" } } } } as unknown as Tablero;
    const a = avisosDeApariencia(t, { medio: { "1": "Radio" } });
    // #dbe8ff es del catálogo (secuencia de la casa): no se avisa aunque sea claro.
    expect(a).toEqual([{ nivel: "aviso", texto: 'El color #F2F2F2 de "Radio" casi no se distingue del fondo en el tema claro (contraste de 1.1 a 1; se pide al menos 3 a 1).' }]);
  });

  it("en el tema oscuro mide contra la tarjeta oscura", () => {
    const t = { tema: { modo: "oscuro" }, paletas: { base: { medio: { "1": "#f2f2f2", "2": "#2a2f38" } } } } as unknown as Tablero;
    expect(avisosDeApariencia(t).map((x) => x.texto)).toEqual([expect.stringContaining('#2A2F38 de "2" casi no se distingue del fondo en el tema oscuro')]);
  });

  it("el contraste es el de WCAG y la superficie copia la de tokens-datos.css", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
    const css = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../app/tokens-datos.css"), "utf8");
    const valores = [...css.matchAll(/--pulso-tablero-superficie:\s*(#[0-9a-f]{6})/gi)].map((m) => m[1].toLowerCase());
    expect(valores).toEqual([SUPERFICIE_DEL_TEMA.claro, SUPERFICIE_DEL_TEMA.oscuro]);
  });
});
