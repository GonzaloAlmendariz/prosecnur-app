// @vitest-environment happy-dom
/**
 * Biblioteca, inspector y galería de tipos del editor de Diseño (etapa E2,
 * carril B), montados sobre los stores reales con un documento en memoria.
 * El guardado no se dispara: `editar` solo programa el lote.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import { tableroVacio } from "../modelo/normalizar";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import Biblioteca from "./biblioteca/Biblioteca";
import { bloqueParaPregunta } from "./biblioteca/accionesBiblioteca";
import { opcionesDeGaleria } from "./GaleriaTipos";
import Inspector from "./inspector/Inspector";
import { documentoConTipo } from "./inspector/accionesInspector";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSeleccionStore.getState().reiniciar();
});

const v = (variable: string, etiqueta: string, tipo: VariableDeFuente["tipo"], raiz: string | null, extra: Partial<VariableDeFuente> = {}): VariableDeFuente => ({
  variable,
  etiqueta,
  tipo,
  opciones: [
    { codigo: "1", etiqueta: "Sí" },
    { codigo: "2", etiqueta: "No" },
  ],
  sirve_como_corte: false,
  categorias: [],
  seccion: null,
  seccion_raiz: raiz ? { id: raiz, etiqueta: raiz === "g1" ? "Datos generales" : "Actitudes centrales" } : null,
  lista: null,
  ordinal: null,
  contexto: null,
  bateria: 1,
  ...extra,
});
const fuente: FuenteDelTablero = {
  base: "Base limpia",
  bases: ["Base limpia"],
  casos: { cuentan: 1283, con_peso: 1283 },
  ponderado: false,
  avisos: [],
  variables: [
    v("E2_sex", "¿Cuál es su sexo?", "unica", "g1", { sirve_como_corte: true, categorias: [{ codigo: "1", etiqueta: "Hombre", n: 642, menos_del_minimo: false }, { codigo: "2", etiqueta: "Mujer", n: 641, menos_del_minimo: false }] }),
    v("D1_information", "¿Dónde vio los mensajes?", "multiple", "g1"),
    v("A1_leg", "La mayoría de las personas refugiadas suelen huir de la violencia", "escala", "g2", { lista: "acuerdo" }),
    v("A7_trust", "La mayoría de las personas que llegan lo hacen por razones económicas", "escala", "g2", { lista: "acuerdo" }),
  ],
};
const sexo = { ...bloqueDePrueba("barras", { variables: ["E2_sex"] }, { titulo: "¿Cuál es su sexo?" }, "b_sexo"), posicion: { col: 0, fila: 0, ancho: 6, alto: 4 } };
function documento(): Tablero {
  return {
    ...tableroVacio(),
    identidad: { titulo: "Encuesta territorial", subtitulo: "", logos: [] },
    cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} },
    paginas: [{ id: "p1", nombre: "Panorama", icono: "", filtro: null, bloques: [sexo] }],
  };
}
function preparar() {
  useTableroStore.setState({ documento: documento(), guardado: documento(), fuente, carga: "listo", cargaDeFuente: "listo" });
}
/** Monta la zona como lo hace EditorDiseno: con el documento y la fuente del store, y la página vigente. */
function Zona({ Componente, cargas }: { Componente: "biblioteca" | "inspector"; cargas?: Record<string, CargaDeBloque> }) {
  const doc = useTableroStore((s) => s.documento)!;
  const f = useTableroStore((s) => s.fuente);
  const p = doc.paginas[0];
  return Componente === "biblioteca" ? <Biblioteca tablero={doc} pagina={p} fuente={f} /> : <Inspector tablero={doc} pagina={p} fuente={f} cargas={cargas} />;
}
const boton = (nombre: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === nombre || b.getAttribute("aria-label") === nombre);
const texto = () => host.textContent ?? "";

describe("Biblioteca", () => {
  it("lista las preguntas por sección del cuestionario y marca las que son filtro", () => {
    preparar();
    act(() => root.render(<Zona Componente="biblioteca" />));
    expect([...host.querySelectorAll(".tablero-bib-grupo-tit")].map((h) => h.firstChild?.textContent)).toEqual(["Datos generales", "Actitudes centrales"]);
    expect(host.querySelector("[role='tab'][aria-selected='true']")?.textContent).toContain("Preguntas");
    expect(host.querySelector("[role='tabpanel']")?.getAttribute("aria-labelledby")).toBe(host.querySelector("[role='tab'][aria-selected='true']")?.id);
    expect(host.querySelectorAll(".tablero-bib-filtro")).toHaveLength(1);
    expect(texto()).not.toMatch(/variable|soltar|arrastr/i);
  });

  it("añadir una pregunta crea su bloque con el tipo de partida, al final de la página, y lo selecciona", () => {
    preparar();
    act(() => root.render(<Zona Componente="biblioteca" />));
    act(() => boton("Añadir ¿Dónde vio los mensajes?")?.click());
    const bloques = useTableroStore.getState().documento?.paginas[0].bloques ?? [];
    expect(bloques).toHaveLength(2);
    const nuevo = bloques[1];
    expect(nuevo.tipo).toBe("multiple");
    expect(nuevo.consulta).toMatchObject({ medida: "multiple", variables: ["D1_information"] });
    expect(nuevo.aspecto.titulo).toBe("¿Dónde vio los mensajes?");
    expect(nuevo.posicion.fila).toBeGreaterThanOrEqual(4);
    expect(useSeleccionStore.getState().ids).toEqual([nuevo.id]);
  });

  it("la búsqueda sin resultados dice qué buscó y ofrece salir de ella", () => {
    preparar();
    act(() => root.render(<Zona Componente="biblioteca" />));
    const input = host.querySelector<HTMLInputElement>("input[type='search']");
    expect(input?.placeholder).toBe("Buscar pregunta o sección");
    act(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      set?.call(input, "zzz");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(texto()).toContain('Ninguna pregunta coincide con "zzz"');
    act(() => boton("Buscar en Bloques")?.click());
    expect(host.querySelector("[role='tab'][aria-selected='true']")?.textContent).toContain("Bloques");
  });

  it("la pestaña Bloques solo ofrece tipos con vista y añade el bloque vacío", () => {
    preparar();
    act(() => root.render(<Zona Componente="biblioteca" />));
    act(() => boton("Bloques4")?.click() ?? [...host.querySelectorAll<HTMLButtonElement>("[role='tab']")][1].click());
    const nombres = [...host.querySelectorAll(".tablero-bib-tipo-pie button")].map((b) => b.textContent);
    expect(nombres).toContain("Dona");
    expect(nombres).toContain("Escala");
    // E4: todos los tipos del catálogo que el estudio ofrece ya tienen vista; sin territorio no hay mapas.
    expect(nombres).toContain("Radar");
    expect(nombres).toContain("Hallazgo");
    expect(nombres).not.toContain("Mapa de cobertura");
    act(() => boton("Añadir Dona")?.click());
    const nuevo = useTableroStore.getState().documento?.paginas[0].bloques[1];
    expect(nuevo?.tipo).toBe("dona");
    expect(nuevo?.consulta).toBeNull();
  });
});

describe("Inspector", () => {
  it("sin selección muestra el tablero, la página y los filtros del lector", () => {
    preparar();
    act(() => root.render(<Zona Componente="inspector" />));
    expect(texto()).toContain("Encuesta territorial");
    expect(texto()).toContain("1 página, 1 bloque");
    expect(texto()).toContain("Esta página");
    expect(texto()).toContain("1,283 casos");
    expect(host.querySelector("[role='switch']")?.getAttribute("aria-disabled") ?? host.querySelector<HTMLButtonElement>("[role='switch']")?.disabled).toBeTruthy();
  });

  it("con un bloque: pestañas Datos y Formato, galería con datos reales y cambio de tipo que conserva la pregunta", () => {
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    const r = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Hombre", 0.5004, 642, "publicable"],
      ["2", "Mujer", 0.4996, 641, "publicable"],
    ]);
    act(() => root.render(<Zona Componente="inspector" cargas={{ b_sexo: { estado: "listo", resultado: r } }} />));
    const tabs = [...host.querySelectorAll("[role='tab']")].map((t) => t.textContent);
    // E4: la pestaña Interacción (carril A) se suma a Datos y Formato.
    expect(tabs).toEqual(["Datos", "Formato", "Interacción"]);
    const opciones = [...host.querySelectorAll(".tablero-galeria-tipo")];
    expect(opciones.length).toBeGreaterThan(3);
    // La miniatura de la dona es la dona del bloque con las cifras de R.
    const dona = opciones.find((o) => o.textContent?.includes("Dona"));
    expect(dona?.querySelector(".tb-dona-centro b")?.textContent).toContain("50.0");
    expect(host.querySelector(".tablero-galeria-tipo.is-seleccionada")?.textContent).toContain("Barras");
    act(() => boton("Dona")?.click());
    const b = useTableroStore.getState().documento?.paginas[0].bloques[0];
    expect(b?.tipo).toBe("dona");
    expect(b?.consulta?.variables).toEqual(["E2_sex"]);
    expect(b?.aspecto.titulo).toBe("¿Cuál es su sexo?");
  });

  it("el interruptor Responde a los filtros escribe la consulta", () => {
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    act(() => root.render(<Zona Componente="inspector" />));
    const sw = [...host.querySelectorAll<HTMLButtonElement>("[role='switch']")].find((s) => s.closest("section")?.textContent?.includes("Responde a los filtros"));
    expect(sw?.getAttribute("aria-checked")).toBe("true");
    act(() => sw?.click());
    expect(useTableroStore.getState().documento?.paginas[0].bloques[0].consulta?.cortes).toBe(false);
  });

  it("una fila con 6 cifras no admite otra y dice la causa (tope del motor)", () => {
    preparar();
    const doc = documento();
    const items = Array.from({ length: 6 }, (_, i) => ({ id: `i_${i + 1}`, medida: "conteo" as const, variables: [], codigo: null }));
    doc.paginas[0].bloques.push({ ...bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items }, {}, "b_fila"), posicion: { col: 0, fila: 4, ancho: 12, alto: 3 } });
    useTableroStore.setState({ documento: doc });
    useSeleccionStore.getState().seleccionar("b_fila");
    act(() => root.render(<Zona Componente="inspector" />));
    expect(texto()).toContain("Una fila admite hasta 6 cifras.");
    const anadir = [...host.querySelectorAll<HTMLButtonElement>("button[role='combobox']")].at(-1);
    expect(anadir?.disabled).toBe(true);
  });

  it("con varios bloques: la lista y las acciones comunes", () => {
    preparar();
    const doc = documento();
    const otro = { ...bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" }, "b_casos"), posicion: { col: 6, fila: 0, ancho: 3, alto: 3 } };
    doc.paginas[0].bloques.push(otro);
    useTableroStore.setState({ documento: doc });
    useSeleccionStore.getState().seleccionarVarios(["b_sexo", "b_casos"]);
    act(() => root.render(<Zona Componente="inspector" />));
    expect(texto()).toContain("2 bloques");
    expect(boton("Duplicar")).toBeDefined();
    expect(boton("Borrar")).toBeDefined();
  });
});

describe("correcciones del QA de E2", () => {
  it("M4: con Tabla o Escala la lista de preguntas muestra el enunciado, nunca el nombre interno", () => {
    preparar();
    const doc = documento();
    doc.paginas[0].bloques.push({ ...bloqueDePrueba("tabla", { variables: ["A1_leg", "A7_trust"] }, {}, "b_tab"), posicion: { col: 0, fila: 4, ancho: 6, alto: 6 } });
    useTableroStore.setState({ documento: doc });
    useSeleccionStore.getState().seleccionar("b_tab");
    act(() => root.render(<Zona Componente="inspector" />));
    const lista = host.querySelector("[aria-label='Preguntas del bloque']")?.textContent ?? "";
    expect(lista).toContain("La mayoría de las personas refugiadas suelen huir");
    expect(texto()).not.toContain("A1_leg");
    expect(texto()).not.toContain("A7_trust");
  });

  it("M4: cambiar a un tipo de varias preguntas guarda el enunciado en el bloque, para el visor", () => {
    const doc = documento();
    const sig = documentoConTipo(doc, sexo, "tabla", "unica", { E2_sex: "¿Cuál es su sexo?" });
    const b = sig.paginas[0].bloques[0];
    expect(b.aspecto.enunciados).toEqual({ E2_sex: "¿Cuál es su sexo?" });
  });

  it("C1: las secciones del inspector y sus campos declaran su geometría", () => {
    preparar();
    act(() => root.render(<Zona Componente="inspector" />));
    const cuerpo = host.querySelector(".tablero-insp-cuerpo");
    expect(cuerpo?.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
    for (const sec of host.querySelectorAll(".tablero-insp-sec-cuerpo")) {
      expect(sec.getAttribute("data-qa-geometry-group")).toMatch(/^tablero\/inspector\//);
      expect(sec.getAttribute("data-qa-geometry-contract")).toBe("intrinsic");
    }
  });

  it("la pestaña Formato se abre desde fuera del inspector", async () => {
    const { abrirPestanaDelInspector, usePestanaDelInspector } = await import("./inspector/usePestanaDelInspector");
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    act(() => root.render(<Zona Componente="inspector" />));
    expect(host.querySelector("[role='tab'][aria-selected='true']")?.textContent).toBe("Datos");
    act(() => abrirPestanaDelInspector("formato"));
    expect(host.querySelector("[role='tab'][aria-selected='true']")?.textContent).toBe("Formato");
    expect(texto()).toContain("Decimales");
    act(() => usePestanaDelInspector.getState().reiniciar());
  });

  it("la galería separa los tipos que no sirven, con su causa, en una lista que no se elige", () => {
    preparar();
    const doc = documento();
    doc.paginas[0].bloques.push({ ...bloqueDePrueba("multiple", { medida: "multiple", variables: ["D1_information"] }, {}, "b_mul"), posicion: { col: 0, fila: 4, ancho: 4, alto: 8 } });
    useTableroStore.setState({ documento: doc });
    useSeleccionStore.getState().seleccionar("b_mul");
    act(() => root.render(<Zona Componente="inspector" />));
    const apagadas = host.querySelector("[aria-label='Tipos que no sirven para esta pregunta']");
    expect(apagadas?.textContent).toContain("Las opciones suman más de 100 %");
    expect(apagadas?.querySelector("button")).toBeNull();
    expect([...host.querySelectorAll(".tablero-galeria-tipo")].every((t) => !t.textContent?.includes("Dona"))).toBe(true);
  });
});

describe("inspector de E3: formato, color por valor, estantes y lo que el motor ya calcula", () => {
  const conAgrupaciones = () => {
    preparar();
    const doc = documento();
    doc.agrupaciones = { E2_sex: [{ id: "una", etiqueta: "Una de las dos", codigos: ["1", "2"] }] };
    doc.paginas[0].bloques.push({ ...bloqueDePrueba("cifra", { variables: ["E2_sex"] }, { titulo: "Sexo" }, "b_cifra"), posicion: { col: 6, fila: 0, ancho: 3, alto: 3 } });
    useTableroStore.setState({ documento: doc });
  };
  const bloque = (id: string) => useTableroStore.getState().documento?.paginas[0].bloques.find((b) => b.id === id);

  it("Formato: orden, opciones que se muestran, etiquetas y línea de referencia en las barras", async () => {
    const { abrirPestanaDelInspector, usePestanaDelInspector } = await import("./inspector/usePestanaDelInspector");
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    act(() => abrirPestanaDelInspector("formato"));
    act(() => root.render(<Zona Componente="inspector" />));
    for (const r of ["Decimales", "Orden", "Opciones que se muestran", "Etiquetas de valor", "Línea de referencia", "Color por valor"]) expect(texto()).toContain(r);
    act(() => [...host.querySelectorAll<HTMLButtonElement>("[role='radio']")].find((b) => b.textContent === "Mayor a menor")?.click());
    expect(bloque("b_sexo")?.aspecto.orden).toBe("mayor");
    const ref = [...host.querySelectorAll<HTMLButtonElement>("[role='switch']")].find((b) => b.closest(".pulso-switch-field, label, div")?.textContent?.includes("Línea de referencia"));
    act(() => ref?.click());
    expect(bloque("b_sexo")?.aspecto.formato).toMatchObject({ referencia: { valor: 0.5 } });
    act(() => usePestanaDelInspector.getState().reiniciar());
  });

  it("Color por valor: guarda umbrales en proporción y avisa si bajo no queda por debajo de alto", async () => {
    const { abrirPestanaDelInspector, usePestanaDelInspector } = await import("./inspector/usePestanaDelInspector");
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    act(() => abrirPestanaDelInspector("formato"));
    act(() => root.render(<Zona Componente="inspector" />));
    const sw = [...host.querySelectorAll<HTMLButtonElement>("[role='switch']")].find((b) => b.getAttribute("aria-checked") === "false" && b.closest("section")?.textContent?.includes("Pinta cada cifra"));
    act(() => sw?.click());
    expect(bloque("b_sexo")?.aspecto.formato).toMatchObject({ condicional: { bajo_hasta: 0.2, alto_desde: 0.75 } });
    expect(texto()).toContain("Bajo, hasta");
    act(() => usePestanaDelInspector.getState().reiniciar());
  });

  it("Estantes: filtro fijo del bloque sin su propia pregunta, con su categoría", () => {
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    act(() => root.render(<Zona Componente="inspector" />));
    expect(texto()).toContain("Segmento y filtro");
    expect(texto()).toContain("Filtro del bloque");
    expect(texto()).toContain("Sin filtro fijo");
  });

  it("Comparar con el total escribe la consulta; la cifra ofrece agrupaciones y el promedio", () => {
    conAgrupaciones();
    useSeleccionStore.getState().seleccionar("b_cifra");
    act(() => root.render(<Zona Componente="inspector" />));
    const comparar = [...host.querySelectorAll<HTMLButtonElement>("[role='switch']")].find((b) => b.closest("section")?.textContent?.includes("Comparar con el total") && b.getAttribute("aria-checked") === "false");
    act(() => comparar?.click());
    expect(bloque("b_cifra")?.consulta?.comparar_total).toBe(true);
    expect(texto()).toContain("Cifra");
    expect(texto()).not.toContain("Todavía no se calcula");
  });
});

describe("cierre de E3: la fuente decide la escala y el promedio", () => {
  it("una pregunta con lista ordinal llega como escala y la biblioteca crea una Escala", async () => {
    const { normalizarFuente } = await import("../modelo/normalizar");
    const f = normalizarFuente({
      base: "b", bases: ["b"], casos: { cuentan: 10, con_peso: 10 }, ponderado: false, avisos: [],
      variables: [{ variable: "A7", etiqueta: "Confía", tipo: "unica", ordinal: true, admite_promedio: true, opciones: [], categorias: [], sirve_como_corte: false, bateria: 1 }],
    });
    expect(f.variables[0]).toMatchObject({ tipo: "escala", admite_promedio: true });
    expect(bloqueParaPregunta(documento(), f.variables[0]).tipo).toBe("escala");
  });
});

describe("QA de E3 en el inspector", () => {
  it("G10: la ayuda del filtro del bloque solo sale con un filtro elegido; Color por valor se rotula una vez", async () => {
    const { abrirPestanaDelInspector, usePestanaDelInspector } = await import("./inspector/usePestanaDelInspector");
    preparar();
    useSeleccionStore.getState().seleccionar("b_sexo");
    act(() => root.render(<Zona Componente="inspector" />));
    expect(texto()).not.toContain("El bloque muestra solo esta categoría.");
    act(() => abrirPestanaDelInspector("formato"));
    expect((texto().match(/Color por valor/g) ?? []).length).toBe(1);
    act(() => usePestanaDelInspector.getState().reiniciar());
  });
});

describe("E4: completar un radar desde la galería", () => {
  it("con una escala, Radar sale apagado con Completar; aplicar suma preguntas de la misma lista y cambia el tipo", () => {
    preparar();
    const doc = documento();
    doc.paginas[0].bloques.push({ ...bloqueDePrueba("escala", { variables: ["A1_leg"] }, {}, "b_esc"), posicion: { col: 0, fila: 4, ancho: 8, alto: 6 } });
    const f = { ...fuente, variables: [...fuente.variables.map((x) => (x.lista === "acuerdo" ? { ...x, tipo: "escala" as const } : x)), v("A3_int", "Pueden integrarse", "escala", "g2", { lista: "acuerdo" })] };
    useTableroStore.setState({ documento: doc, fuente: f });
    useSeleccionStore.getState().seleccionar("b_esc");
    act(() => root.render(<Zona Componente="inspector" />));
    const completar = [...host.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.textContent === "Completar");
    expect(completar.length).toBeGreaterThan(0);
    act(() => completar[0].click());
    const switches = [...host.querySelectorAll<HTMLButtonElement>(".tablero-completar [role='switch']")];
    expect(switches.length).toBe(2);
    act(() => [...host.querySelectorAll<HTMLButtonElement>(".tablero-completar button")].find((b) => b.textContent === "Aplicar")?.click());
    const b = useTableroStore.getState().documento?.paginas[0].bloques.find((x) => x.id === "b_esc");
    expect(b?.tipo).toBe("radar");
    expect(b?.consulta?.variables).toEqual(["A1_leg", "A7_trust", "A3_int"]);
  });
});

describe("piezas puras", () => {
  it("una pregunta de escala crea una Escala; una numérica, una Cifra con su promedio", () => {
    const doc = documento();
    expect(bloqueParaPregunta(doc, fuente.variables[2]).tipo).toBe("escala");
    expect(bloqueParaPregunta(doc, v("edad", "Edad", "numerica", null)).consulta?.medida).toBe("media");
  });

  it("la galería no ofrece tipos sin vista y apaga los que no sirven con su causa", () => {
    const o = opcionesDeGaleria({ tipo: "multiple", preguntas: 1, esTerritorial: false });
    // E6: el mapa tiene vista; en una múltiple sale apagado con su causa.
    expect(o.find((x) => x.tipo === "mapa_cobertura")?.causa).toBe("La pregunta no es de territorio");
    // Sin la pregunta territorial declarada, ningún mapa se ofrece y dice por qué.
    const sin = opcionesDeGaleria({ tipo: "unica", preguntas: 1, esTerritorial: false, conTerritorio: false });
    for (const t of ["mapa_cobertura", "mapa_resultado", "areas"]) expect(sin.find((x) => x.tipo === t)?.causa).toBe("El estudio no declara su pregunta territorial");
    const con = opcionesDeGaleria({ tipo: "unica", preguntas: 1, esTerritorial: false, conTerritorio: true });
    expect(con.find((x) => x.tipo === "mapa_resultado")?.causa).toBeNull();
    expect(o.find((x) => x.tipo === "dona")?.causa).toBe("Las opciones suman más de 100 %");
  });

  it("cambiar de escala de varias a barras deja una pregunta y ajusta el tamaño en un paso", () => {
    const doc = documento();
    const escala = { ...bloqueDePrueba("escala", { variables: ["A1_leg", "A7_trust"] }, {}, "b_esc"), posicion: { col: 0, fila: 4, ancho: 8, alto: 6 } };
    doc.paginas[0].bloques.push(escala);
    const sig = documentoConTipo(doc, escala, "barras", "escala");
    const b = sig.paginas[0].bloques.find((x) => x.id === "b_esc");
    expect(b?.tipo).toBe("barras");
    expect(b?.consulta?.variables).toEqual(["A1_leg"]);
  });
});
