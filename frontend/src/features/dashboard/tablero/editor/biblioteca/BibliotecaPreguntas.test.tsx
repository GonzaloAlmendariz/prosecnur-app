// @vitest-environment happy-dom
/** El botón de la sección en la biblioteca: qué dice, qué añade y cuándo no está. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { ESPACIO_PORCENTAJE } from "../../modelo/formato";
import { tableroVacio } from "../../modelo/normalizar";
import type { Tablero, VariableDeFuente } from "../../modelo/tipos";
import { BibliotecaPreguntas } from "./BibliotecaPreguntas";
import { bloqueDePrueba, resultadoDePrueba } from "../../bloques/pruebaDeBloques";
import { claveDeDistribucion, olvidarDistribuciones, useDistribucionesStore } from "./distribuciones";
import { TarjetaDePregunta } from "./TarjetaDePregunta";
import { useBibliotecaStore } from "./useBibliotecaStore";

vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const v = (variable: string, etiqueta: string, raiz: string): VariableDeFuente => ({
  variable, etiqueta, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: { id: raiz, etiqueta: raiz === "g1" ? "Datos generales" : "Otros datos" },
  lista: null, ordinal: null, contexto: null, bateria: 1,
});
const variables = [v("q1", "Primera", "g1"), v("q2", "Segunda", "g1"), v("q3", "Tercera", "g1"), v("q4", "Única de su sección", "g2")];
const t0: Tablero = {
  ...tableroVacio(),
  paginas: [
    { id: "p1", nombre: "Inicio", icono: "", base_datos: null, filtro: null, bloques: [] },
    { id: "p2", nombre: "Detalle", icono: "", base_datos: null, filtro: null, bloques: [bloqueDePrueba("barras", { variables: ["q2"] }, {}, "b1")] },
  ],
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useTableroStore.setState({ documento: t0, guardado: t0, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] }, fuente: null, baseActiva: null });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSeleccionStore.getState().reiniciar();
});

function Zona() {
  const t = useTableroStore((s) => s.documento)!;
  return <BibliotecaPreguntas tablero={t} variables={variables} busqueda="" alAnadir={() => undefined} alBorrarBusqueda={() => undefined} alBuscarEnBloques={() => undefined} />;
}
const pintar = (pagina: string | null) => {
  useSeleccionStore.getState().recordarPagina(pagina);
  act(() => root.render(<Zona />));
};
const botones = () => [...host.querySelectorAll<HTMLButtonElement>(".tablero-bib-grupo-anadir")];

describe("añadir la sección entera", () => {
  it("añade a la página abierta las que faltan y después dice que están todas; la otra página no cambia", () => {
    pintar("p2");
    // Solo la sección con varias preguntas: con una, su fila ya hace lo mismo.
    expect(botones().map((b) => b.textContent)).toEqual(["Añadir 2 preguntas"]);
    expect(botones()[0].getAttribute("aria-label")).toBe("Añadir 2 preguntas, sección Datos generales");
    act(() => botones()[0].click());
    const doc = useTableroStore.getState().documento!;
    expect(doc.paginas[1].bloques.map((b) => b.consulta?.variables[0])).toEqual(["q2", "q1", "q3"]);
    expect(doc.paginas[0]).toBe(t0.paginas[0]);
    expect(botones()[0].textContent).toBe("Todas en la página");
    expect(botones()[0].disabled).toBe(true);
  });

  it("en una página vacía añade todas", () => {
    pintar("p1");
    expect(botones()[0].textContent).toBe("Añadir las 3 preguntas");
  });

  it("sin saber qué página está abierta no se ofrece", () => {
    pintar(null);
    expect(botones()).toEqual([]);
  });
});

// --- Tarjeta de pregunta, teclado y búsqueda (tanda T3 del editor) ------------------------------


const largo = "¿Qué tan de acuerdo está con que la presencia de personas refugiadas puede enriquecer la vida social y cultural de su barrio?";
const variadas: VariableDeFuente[] = [
  { ...v("sexo", "¿Cuál es su sexo?", "g1"), sirve_como_corte: true },
  { ...v("medios", "¿Dónde vio los mensajes?", "g1"), tipo: "multiple" },
  { ...v("edad", "¿Cuál es su edad?", "g1"), tipo: "numerica" },
  { ...v("vida", largo, "g2"), tipo: "escala" },
];
const conFiltro: Tablero = {
  ...t0,
  cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} },
  rotulos: { ...t0.rotulos },
  paginas: [{ id: "p1", nombre: "Inicio", icono: "", base_datos: null, filtro: null, bloques: [bloqueDePrueba("barras", { variables: ["medios"] }, {}, "b1")] }],
};

function Tarjetas({ busqueda = "", alAnadir = () => undefined, alBorrar = () => undefined, aBloques = () => undefined }: { busqueda?: string; alAnadir?: (x: VariableDeFuente) => void; alBorrar?: () => void; aBloques?: () => void }) {
  const t = useTableroStore((s) => s.documento)!;
  return <BibliotecaPreguntas tablero={t} variables={variadas} busqueda={busqueda} alAnadir={alAnadir} alBorrarBusqueda={alBorrar} alBuscarEnBloques={aBloques} />;
}
const montarTarjetas = (props: Parameters<typeof Tarjetas>[0] = {}) => {
  useTableroStore.setState({ documento: conFiltro, guardado: conFiltro });
  useSeleccionStore.getState().recordarPagina("p1");
  act(() => root.render(<Tarjetas {...props} />));
};
const tarjetaDe = (variable: string) => [...host.querySelectorAll<HTMLElement>(".tablero-bib-pregunta")].find((li) => li.querySelector("button")?.getAttribute("aria-label") === `${variadas.find((x) => x.variable === variable)?.etiqueta}`)!;
const accion = (variable: string) => tarjetaDe(variable).querySelector<HTMLButtonElement>(".tablero-bib-pregunta-accion")!;
const teclear = (key: string) => act(() => void document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));

describe("tarjeta de pregunta", () => {
  afterEach(() => {
    olvidarDistribuciones();
    useBibliotecaStore.getState().reiniciar();
  });

  it("dice su tipo con el color de su familia, la marca de filtro y si ya está en la página", () => {
    montarTarjetas();
    const tipo = (variable: string) => tarjetaDe(variable).querySelector<HTMLElement>(".tablero-bib-tipo")!;
    expect([tipo("sexo").textContent, tipo("sexo").dataset.tono]).toEqual(["Una opción", "so"]);
    expect([tipo("medios").textContent, tipo("medios").dataset.tono]).toEqual(["Varias opciones", "sm"]);
    expect([tipo("edad").textContent, tipo("edad").dataset.tono]).toEqual(["Numérica", "int"]);
    expect([tipo("vida").textContent, tipo("vida").dataset.tono]).toEqual(["Escala", "so"]);
    expect(tarjetaDe("sexo").querySelector(".tablero-bib-filtro")?.textContent).toBe("Filtro");
    expect(host.querySelectorAll(".tablero-bib-filtro")).toHaveLength(1);
    expect(tarjetaDe("medios").querySelector(".tablero-bib-enpagina")?.textContent).toBe("En la página");
    expect(host.querySelectorAll(".tablero-bib-enpagina")).toHaveLength(1);
  });

  it("la tarjeta entera es un solo botón y dice a quien no ve su tipo, su filtro y su estado", () => {
    montarTarjetas();
    for (const li of host.querySelectorAll(".tablero-bib-pregunta")) expect(li.querySelectorAll("button, a, [tabindex]")).toHaveLength(1);
    const detalle = (variable: string) => document.getElementById(accion(variable).getAttribute("aria-describedby") ?? "")?.textContent;
    expect(detalle("sexo")).toBe("Una opción. Se añade como Barras. Filtro del tablero");
    expect(detalle("medios")).toBe("Varias opciones. Se añade como Múltiple. Ya está en la página");
  });

  it("un enunciado de más de cien caracteres queda entero en el botón y en title, sin recortarse en el texto", () => {
    montarTarjetas();
    expect(largo.length).toBeGreaterThan(100);
    expect(accion("vida").getAttribute("title")).toBe(largo);
    expect(tarjetaDe("vida").querySelector(".tablero-bib-pregunta-rot")?.textContent).toBe(largo);
  });

  it("con rótulo propio, el enunciado va debajo y entero en title; sin él, no se repite", () => {
    const vida = variadas[3];
    act(() => root.render(
      <ul>
        <TarjetaDePregunta pregunta={vida} rotulo="Vida social" filtro={false} enLaPagina={false} leida={undefined} alAnadir={() => undefined} />
        <TarjetaDePregunta pregunta={variadas[0]} rotulo={variadas[0].etiqueta} filtro={false} enLaPagina={false} leida={undefined} alAnadir={() => undefined} />
      </ul>,
    ));
    const [conRotulo, sinRotulo] = [...host.querySelectorAll<HTMLElement>(".tablero-bib-pregunta")];
    expect(conRotulo.querySelector(".tablero-bib-pregunta-rot")?.textContent).toBe("Vida social");
    expect(conRotulo.querySelector(".tablero-bib-pregunta-enun")?.textContent).toBe(largo);
    expect(conRotulo.querySelector("button")?.getAttribute("aria-label")).toBe("Vida social");
    expect(conRotulo.querySelector("button")?.getAttribute("title")).toBe(largo);
    expect(sinRotulo.querySelector(".tablero-bib-pregunta-enun")).toBeNull();
  });

  it("flecha abajo y arriba, Inicio y Fin llevan el foco de una tarjeta a otra, también entre secciones", () => {
    montarTarjetas();
    act(() => accion("sexo").focus());
    teclear("ArrowDown");
    expect(document.activeElement).toBe(accion("medios"));
    teclear("End");
    expect(document.activeElement).toBe(accion("vida"));
    teclear("ArrowUp");
    expect(document.activeElement).toBe(accion("edad"));
    teclear("Home");
    expect(document.activeElement).toBe(accion("sexo"));
  });

  it("el clic solo elige la pregunta; se agrega con el botón de la elegida (I6)", () => {
    const alAnadir = vi.fn();
    montarTarjetas({ alAnadir });
    act(() => accion("sexo").focus());
    teclear("ArrowDown");
    // Enter y Espacio sobre un botón nativo son su clic.
    act(() => (document.activeElement as HTMLButtonElement).click());
    expect(alAnadir, "elegir no toca la página").not.toHaveBeenCalled();
    expect(accion("medios").getAttribute("aria-pressed")).toBe("true");
    expect(tarjetaDe("medios").classList.contains("is-seleccionada")).toBe(true);
    expect(host.querySelectorAll(".tablero-bib-pregunta-agregar"), "solo la elegida ofrece agregar").toHaveLength(1);
    act(() => accion("sexo").click());
    expect(accion("medios").getAttribute("aria-pressed"), "elegir otra suelta la anterior").toBe("false");
    const agregar = tarjetaDe("sexo").querySelector<HTMLButtonElement>(".tablero-bib-pregunta-agregar button")!;
    expect(agregar.textContent).toBe("Agregar a la página");
    act(() => agregar.click());
    expect(alAnadir).toHaveBeenCalledTimes(1);
    expect(alAnadir.mock.calls[0][0].variable).toBe("sexo");
    expect(host.querySelector(".tablero-bib-pregunta-agregar"), "agregada, deja de estar elegida").toBeNull();
  });

  it("Escape suelta la pregunta elegida sin agregarla", () => {
    const alAnadir = vi.fn();
    montarTarjetas({ alAnadir });
    act(() => accion("edad").click());
    expect(accion("edad").getAttribute("aria-pressed")).toBe("true");
    teclear("Escape");
    expect(accion("edad").getAttribute("aria-pressed")).toBe("false");
    expect(host.querySelector(".tablero-bib-pregunta-agregar")).toBeNull();
    expect(alAnadir).not.toHaveBeenCalled();
  });

  it("la distribución se dibuja con las cifras leídas; mientras llegan queda la pista vacía y la numérica no lleva", () => {
    montarTarjetas();
    const dist = (variable: string) => tarjetaDe(variable).querySelector<HTMLElement>(".tablero-bib-dist");
    expect(dist("sexo")?.dataset.estado).toBe("espera");
    expect(dist("sexo")?.children).toHaveLength(0);
    expect(dist("edad")).toBeNull();
    const r = resultadoDePrueba("frecuencia", 1283, [["1", "Hombre", 0.499, 640, "publicable"], ["2", "Mujer", 0.501, 643, "publicable"]]);
    act(() => useDistribucionesStore.setState({ leidas: { [claveDeDistribucion(null, "sexo")]: { estado: "lista", resultado: r }, [claveDeDistribucion(null, "medios")]: { estado: "sin" } } }));
    expect(dist("sexo")?.dataset.estado).toBe("lista");
    expect(dist("sexo")?.children).toHaveLength(2);
    expect(dist("sexo")?.getAttribute("aria-label")).toBe(`Opción más elegida: Mujer, 50.1${ESPACIO_PORCENTAJE}%`);
    expect(dist("medios")?.dataset.estado).toBe("sin");
    expect(dist("medios")?.children, "sin cifras no se dibuja ninguna").toHaveLength(0);
    expect(dist("medios")?.dataset.forma).toBe("columnas");
  });

  it("el nombre de la sección pliega su lista y lo dice", () => {
    montarTarjetas();
    const plegar = host.querySelector<HTMLButtonElement>(".tablero-bib-grupo-plegar")!;
    expect(plegar.getAttribute("aria-expanded")).toBe("true");
    act(() => plegar.click());
    expect(plegar.getAttribute("aria-expanded")).toBe("false");
    expect(host.querySelectorAll(".tablero-bib-pregunta")).toHaveLength(1);
    expect(host.querySelector(".tablero-bib-grupo-tit small")?.textContent, "la cuenta sigue a la vista").toBe("3");
  });
});

describe("búsqueda sin resultados", () => {
  it("se dibuja en columna, dice qué se buscó y ofrece borrar o buscar en Bloques", () => {
    const alBorrar = vi.fn();
    const aBloques = vi.fn();
    montarTarjetas({ busqueda: "  zzz ", alBorrar, aBloques });
    const vacio = host.querySelector<HTMLElement>(".pulso-estado-vacio")!;
    expect(vacio.dataset.estadoVacio, "la variante en fila dejaba el texto sin ancho en la columna").toBe("normal");
    expect(vacio.querySelector(".pulso-estado-vacio-titulo")?.textContent).toBe('Ninguna pregunta coincide con "zzz"');
    const botones = [...vacio.querySelectorAll("button")];
    expect(botones.map((b) => b.textContent)).toEqual(["Borrar búsqueda", "Buscar en Bloques"]);
    act(() => botones[0].click());
    act(() => botones[1].click());
    expect(alBorrar).toHaveBeenCalledTimes(1);
    expect(aBloques).toHaveBeenCalledTimes(1);
    expect(host.querySelector(".tablero-bib-pregunta")).toBeNull();
  });

  it("con resultados lista solo lo que coincide y abre las secciones plegadas", () => {
    act(() => useBibliotecaStore.getState().alternar("g1"));
    montarTarjetas({ busqueda: "sexo" });
    expect([...host.querySelectorAll(".tablero-bib-pregunta-rot")].map((x) => x.textContent)).toEqual(["¿Cuál es su sexo?"]);
    act(() => useBibliotecaStore.getState().reiniciar());
  });
});
