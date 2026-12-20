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

  it("no dicta cómo se arma: más de 9 gráficos, primera página sin cifras, sin ficha técnica y 7 filtros no se dicen (R8)", () => {
    const diez = Array.from({ length: 10 }, (_, i) => bloque("barras", { titulo: `Pregunta ${i}` }, i));
    const t = tablero([pagina("Resumen", diez)], { cortes: { ...tableroVacio().cortes, variables: ["a", "b", "c", "d", "e", "f", "g"] } });
    expect(revisarBuenasPracticas(t, ctx)).toEqual([]);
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

  it("la fila de la revisión nombra las dos primeras, cuenta el resto y es aviso solo si alguna lo es", () => {
    const t = tablero([pagina("Resumen", [bloque("barras", { formato: { etiquetas: "ninguna" } })]), pagina("Anexo", []), pagina("Otra", [])]);
    const f = filaDeSugerencias(revisarBuenasPracticas(t, ctx));
    expect(f?.titulo).toBe("3 sugerencias de buenas prácticas");
    expect(f?.aviso).toBe(true);
    expect(f?.detalle).toMatch(/no escribe sus valores.*"Anexo" no tiene bloques.* Y 1 más en Paquete\.$/);
    const consejo = tablero([pagina("Resumen", [bloque("barras", { titulo: "A" }, 0), bloque("dona", { titulo: "a" }, 1)])]);
    expect(filaDeSugerencias(revisarBuenasPracticas(consejo, ctx))).toMatchObject({ titulo: "1 sugerencia de buenas prácticas", aviso: false });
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
