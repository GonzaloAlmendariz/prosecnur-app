// @vitest-environment happy-dom
// Telefónica › Estados del barrido: el guardado conserva la definición de cada status.
// El catálogo viaja completo en cada PUT; si una tarjeta arrastrada lo reenvía sin las
// definiciones, el backend las guarda vacías y la hoja Información desaparece del libro.
// Por eso estos tests miran el cuerpo del PUT y no solo lo que pinta la vista.
import { act, useLayoutEffect, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DndContext as DndContextReal } from "@dnd-kit/core";
import {
  apiMaterialTelefonicaGuardarConfig,
  normalizarConfigTelefonica,
  type CambioTelefonico,
  type ConfigTelefonica,
} from "../../../api/materialTelefonica";

type PropsDnd = ComponentProps<typeof DndContextReal>;
const dnd = vi.hoisted(() => ({ props: null as null | { onDragEnd?: (e: never) => void } }));
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const real = await importOriginal<typeof import("@dnd-kit/core")>();
  function DndContext(props: PropsDnd) {
    dnd.props = props as typeof dnd.props;
    return <real.DndContext {...props} />;
  }
  return { ...real, DndContext };
});

const { TableroDeStatus } = await import("./TableroDeStatus");
const { useConfigTelefonica } = await import("./useConfigTelefonica");

const ESTANDAR = [
  { codigo: "no_barrido", status: "No barrido", definicion: "Casos sin contactar, sin intentos de llamada." },
  { codigo: "efectivo", status: "Efectivo", definicion: "Encuestas realizadas." },
  { codigo: "rechazo", status: "Rechazo", definicion: "Personas que reportan no querer participar de la encuesta." },
  { codigo: "apagado", status: "Apagado", definicion: "Números con el celular apagado." },
];

// El GET como lo serializa R: escalares en vectores de largo uno.
const payload = (status: Array<Record<string, unknown>>) => ({
  campaign_id: ["telefonica.principal"],
  revision: [3],
  status,
  status_propio: [true],
  definiciones_estandar: ESTANDAR,
});

const CON_DEFINICIONES = [
  { codigo: ["no_barrido"], status: ["No barrido"], clase: ["pendiente"], definicion: ["Casos sin contactar, sin intentos de llamada."] },
  { codigo: ["efectivo"], status: ["Efectivo"], clase: ["efectiva"], definicion: ["Encuestas realizadas."] },
  { codigo: ["rechazo"], status: ["Rechazo"], clase: ["rechazo"], definicion: ["Personas que reportan no querer participar de la encuesta."] },
  { codigo: ["apagado"], status: ["Apagado"], clase: ["no_contacto"], definicion: ["Números con el celular apagado."] },
];

type CuerpoDelPut = { id: string; expected_revision: number; status?: Array<{ codigo: string; status: string; clase: string; definicion: string }> };

let contenedor: HTMLDivElement;
let raiz: Root;
let cuerpos: CuerpoDelPut[];

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  cuerpos = [];
  // La sesión del core se lee de localStorage; aquí no hay sesión.
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const cuerpo = JSON.parse(String(init?.body ?? "{}")) as CuerpoDelPut;
    cuerpos.push(cuerpo);
    return new Response(JSON.stringify(payload(cuerpo.status ?? [])), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  dnd.props = null;
});

// El guardar de la vista es el de useConfigTelefonica: el PUT de la configuración con la revisión leída.
const guardarConPut = (config: ConfigTelefonica) =>
  vi.fn(async (cambio: CambioTelefonico) => { await apiMaterialTelefonicaGuardarConfig(config.campaign_id, cambio, config.revision); return true; });

async function pintar(config: ConfigTelefonica) {
  const guardar = guardarConPut(config);
  await act(async () => { raiz.render(<TableroDeStatus config={config} guardando={false} error="" guardar={guardar} />); });
  return guardar;
}

const boton = (nombre: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.getAttribute("aria-label") === nombre || x.textContent?.trim() === nombre);

const definicionDe = (codigo: string) => cuerpos.at(-1)?.status?.find((s) => s.codigo === codigo)?.definicion;

async function escribir(campo: HTMLTextAreaElement, valor: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Telefónica › Estados del barrido, definiciones", () => {
  it("el PUT tras un arrastre lleva la definición de cada status", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    expect(dnd.props?.onDragEnd).toBeTypeOf("function");
    await act(async () => { dnd.props?.onDragEnd?.({ active: { id: "apagado" }, over: { id: "clase:rechazo" } } as never); });
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0].status?.find((s) => s.codigo === "apagado")?.clase).toBe("rechazo");
    expect(cuerpos[0].status?.map((s) => [s.codigo, s.definicion])).toEqual(CON_DEFINICIONES.map((s) => [s.codigo[0], s.definicion[0]]));
  });

  it("cada status muestra su definición entera o Sin definición", async () => {
    const sinUna = CON_DEFINICIONES.map((s) => (s.codigo[0] === "rechazo" ? { ...s, definicion: [""] } : s));
    await pintar(normalizarConfigTelefonica(payload(sinUna)));
    const tarjeta = (nombre: string) => [...contenedor.querySelectorAll<HTMLElement>(".rec-tel-st-tarjeta")].find((t) => t.textContent?.includes(nombre));
    expect(tarjeta("Efectivo")?.querySelector(".rec-tel-st-definicion")?.textContent).toBe("Encuestas realizadas.");
    expect(tarjeta("Rechazo")?.querySelector(".rec-tel-st-definicion")?.textContent).toBe("Sin definición");
    expect(tarjeta("Rechazo")?.querySelector(".rec-tel-st-definicion")?.classList.contains("is-vacia")).toBe(true);
  });

  it("la definición se edita en la tarjeta y se guarda al perder el foco, recortada", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    await act(async () => { boton("4. Apagado, editar clase y definición")?.click(); });
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Apagado"]');
    expect(campo).not.toBeNull();
    if (!campo) return;
    expect(campo.value).toBe("Números con el celular apagado.");
    await escribir(campo, "  Teléfono apagado en los tres intentos.  ");
    await act(async () => { campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(cuerpos).toHaveLength(1);
    expect(definicionDe("apagado")).toBe("Teléfono apagado en los tres intentos.");
    // Las demás viajan intactas.
    expect(definicionDe("efectivo")).toBe("Encuestas realizadas.");
  });

  it("Escape descarta lo escrito sin guardar, también si el blur llega antes de cerrar el editor", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    await act(async () => { boton("2. Efectivo, editar clase y definición")?.click(); });
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Efectivo"]');
    if (!campo) throw new Error("Sin campo de definición");
    await escribir(campo, "Otra cosa");
    // En el navegador el campo puede perder el foco entre la tecla y el render que lo quita: ese blur
    // llega con el borrador escrito y no debe guardarlo. Dentro del mismo act el campo sigue montado.
    await act(async () => {
      campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(contenedor.querySelector('textarea[aria-label="Definición de Efectivo"]')).toBeNull();
    expect(cuerpos).toHaveLength(0);
    // El foco vuelve a la tarjeta y no cae al documento.
    expect(document.activeElement).toBe(boton("2. Efectivo, editar clase y definición"));
  });

  it("más de 300 caracteres no se guarda, el aviso dice cuántos sobran y se anuncia una vez al cruzar el límite", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    await act(async () => { boton("1. No barrido, editar clase y definición")?.click(); });
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de No barrido"]');
    if (!campo) throw new Error("Sin campo de definición");
    const anuncio = () => contenedor.querySelector('.rec-tel-st-edicion [aria-live="polite"]');
    expect(anuncio()?.textContent).toBe("");
    await escribir(campo, "x".repeat(301));
    expect(contenedor.querySelector(".rec-tel-st-contador")?.textContent).toBe("Sobra 1 carácter: la definición admite hasta 300.");
    const alCruzar = anuncio();
    expect(alCruzar?.textContent).toBe("La definición pasa de 300 caracteres.");
    await escribir(campo, "x".repeat(305));
    await act(async () => { campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(cuerpos).toHaveLength(0);
    expect(contenedor.querySelector(".rec-tel-st-contador")?.textContent).toBe("Sobran 5 caracteres: la definición admite hasta 300.");
    // La región viva es la misma y su texto no cambió con cada tecla: no se vuelve a anunciar.
    expect(anuncio()).toBe(alCruzar);
    expect(anuncio()?.textContent).toBe("La definición pasa de 300 caracteres.");
    expect(contenedor.querySelector('[role="alert"]')).toBeNull();
    expect(campo.getAttribute("aria-invalid")).toBe("true");
  });

  it("Agregar definiciones estándar completa solo las vacías con definición estándar por código y no pisa lo escrito", async () => {
    const parcial = [
      { codigo: "no_barrido", status: "Sin llamar", clase: "pendiente", definicion: "" },
      { codigo: "efectivo", status: "Efectivo", clase: "efectiva", definicion: "Encuesta completa en la plataforma." },
      { codigo: "propio", status: "Rechazo", clase: "rechazo", definicion: "" },
      { codigo: "apagado", status: "Apagado", clase: "no_contacto", definicion: "" },
    ];
    await pintar(normalizarConfigTelefonica(payload(parcial)));
    const agregar = boton("Agregar definiciones estándar");
    expect(agregar).toBeDefined();
    await act(async () => { agregar?.click(); });
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0].status?.map((s) => [s.codigo, s.definicion])).toEqual([
      ["no_barrido", "Casos sin contactar, sin intentos de llamada."],
      ["efectivo", "Encuesta completa en la plataforma."],
      // La etiqueta "Rechazo" coincide con la estándar, pero el código no: se queda vacía.
      ["propio", ""],
      ["apagado", "Números con el celular apagado."],
    ]);
  });

  it("sin nada por completar, el botón de definiciones estándar no aparece", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    expect(boton("Agregar definiciones estándar")).toBeUndefined();
    const soloPropias = [{ codigo: "propio", status: "Propio", clase: "pendiente", definicion: "" }];
    await act(async () => { raiz.render(<TableroDeStatus config={normalizarConfigTelefonica(payload(soloPropias))} guardando={false} error="" guardar={vi.fn(async () => true)} />); });
    expect(boton("Agregar definiciones estándar")).toBeUndefined();
  });
});

// ---- Guardado en cola ---------------------------------------------------------------------------------------
// Con el hook real de la configuración y un servidor de mentira que guarda la revisión como R: un PUT con
// revisión vieja recibe 409. Así se ve con qué revisión sale cada PUT y qué queda guardado.

type Servidor = {
  revision: number;
  status: Array<Record<string, unknown>>;
  /** PUT que esperan hasta que el test los suelta, por número (desde 1). */
  retenidos: Map<number, Promise<void>>;
  /** PUT que R rechaza con este mensaje, por número. */
  rechazados: Map<number, string>;
  /** Mientras exista, las lecturas de la configuración esperan. */
  lectura: Promise<void> | null;
  puts: number;
};

const OBSOLETA = "La configuración cambió desde que se abrió la pantalla.";

function nuevoServidor(cambios: Partial<Servidor> = {}): Servidor {
  return { revision: 3, status: CON_DEFINICIONES, retenidos: new Map(), rechazados: new Map(), lectura: null, puts: 0, ...cambios };
}

function retencion() {
  let soltar = () => undefined as void;
  const promesa = new Promise<void>((r) => { soltar = r; });
  return { promesa, soltar };
}

function servir(servidor: Servidor) {
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const responder = () => new Response(JSON.stringify({ ...payload(servidor.status), revision: [servidor.revision] }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (init?.method !== "PUT") {
      if (servidor.lectura) await servidor.lectura;
      return responder();
    }
    const n = ++servidor.puts;
    const cuerpo = JSON.parse(String(init.body ?? "{}")) as CuerpoDelPut;
    cuerpos.push(cuerpo);
    await servidor.retenidos.get(n);
    const fallo = servidor.rechazados.get(n) ?? (cuerpo.expected_revision !== servidor.revision ? OBSOLETA : null);
    if (fallo) {
      return new Response(JSON.stringify({ error: { code: "E_COLLECTION_TELEFONICA_CONFIG_STALE", message: fallo } }), { status: 409, headers: { "Content-Type": "application/json" } });
    }
    servidor.revision += 1;
    servidor.status = cuerpo.status ?? servidor.status;
    return responder();
  }));
}

function Arnes({ alCambiarRevision }: { alCambiarRevision?: (revision: number) => void }) {
  const datos = useConfigTelefonica("telefonica.principal");
  return datos.config ? (
    <>
      <TableroDeStatus config={datos.config} guardando={datos.guardando} error={datos.error} guardar={datos.guardar} />
      {alCambiarRevision ? <AlCambiarRevision revision={datos.config.revision} alCambiar={alCambiarRevision} /> : null}
    </>
  ) : null;
}

// Corre en la fase de layout del commit que trae la revisión nueva: antes del efecto pasivo que envía la cola.
function AlCambiarRevision({ revision, alCambiar }: { revision: number; alCambiar: (revision: number) => void }) {
  useLayoutEffect(() => { alCambiar(revision); }, [revision, alCambiar]);
  return null;
}

async function editarYConfirmar(nombre: string, texto: string) {
  await act(async () => { boton(`${nombre}, editar clase y definición`)?.click(); });
  const campo = contenedor.querySelector<HTMLTextAreaElement>(`textarea[aria-label="Definición de ${nombre.replace(/^\d+\. /, "")}"]`);
  if (!campo) throw new Error(`Sin campo de definición para ${nombre}`);
  await escribir(campo, texto);
  await act(async () => { campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
}

const guardadoEnServidor = (servidor: Servidor, codigo: string) => {
  const s = servidor.status.find((x) => String(x.codigo) === codigo);
  return s ? { clase: String(s.clase), definicion: String(s.definicion) } : undefined;
};

/** El texto que la tarjeta cerrada da como definición (lo que lee el lector de pantalla). */
const definicionVisible = (nombre: string) => {
  const b = boton(`${nombre}, editar clase y definición`);
  const id = b?.getAttribute("aria-describedby");
  return id ? document.getElementById(id)?.textContent : undefined;
};

describe("Telefónica › Estados del barrido, guardado en cola", () => {
  it("una definición confirmada mientras viaja otro PUT sale en el siguiente, con la revisión nueva, aunque se abra otra tarjeta", async () => {
    const primero = retencion();
    const servidor = nuevoServidor({ retenidos: new Map([[1, primero.promesa]]) });
    servir(servidor);
    await act(async () => { raiz.render(<Arnes />); });
    await editarYConfirmar("4. Apagado", "Teléfono apagado en los tres intentos.");
    expect(cuerpos).toHaveLength(1);
    await editarYConfirmar("2. Efectivo", "Encuesta completa en la plataforma.");
    // Abrir otra tarjeta cierra el editor de Efectivo: su definición ya está confirmada y no se pierde.
    await act(async () => { boton("3. Rechazo, editar clase y definición")?.click(); });
    await act(async () => { primero.soltar(); });
    expect(cuerpos).toHaveLength(2);
    expect(cuerpos[1].expected_revision).toBe(4);
    expect(definicionDe("apagado")).toBe("Teléfono apagado en los tres intentos.");
    expect(definicionDe("efectivo")).toBe("Encuesta completa en la plataforma.");
    expect(servidor.revision).toBe(5);
    expect(contenedor.querySelector(".rec-terr-error")).toBeNull();
  });

  it("un cambio que llega entre la respuesta de un PUT y el efecto que envía la cola no abre un segundo PUT con la misma revisión", async () => {
    // Reproducción del verificador: el soltar llega en la fase de layout del commit con la revisión 4.
    const primero = retencion();
    const servidor = nuevoServidor({ retenidos: new Map([[1, primero.promesa]]) });
    servir(servidor);
    const alCambiarRevision = (revision: number) => {
      if (revision === 4) dnd.props?.onDragEnd?.({ active: { id: "rechazo" }, over: { id: "clase:invalido" } } as never);
    };
    await act(async () => { raiz.render(<Arnes alCambiarRevision={alCambiarRevision} />); });
    await editarYConfirmar("4. Apagado", "Uno.");
    await editarYConfirmar("2. Efectivo", "Dos.");
    await act(async () => { primero.soltar(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(cuerpos.map((c) => c.expected_revision)).toEqual([3, 4, 5]);
    expect(guardadoEnServidor(servidor, "rechazo")?.clase).toBe("invalido");
    expect(guardadoEnServidor(servidor, "efectivo")?.definicion).toBe("Dos.");
    expect(guardadoEnServidor(servidor, "apagado")?.definicion).toBe("Uno.");
    expect(contenedor.querySelector(".rec-terr-error")).toBeNull();
  });

  it("si R rechaza el PUT, el editor queda abierto con el borrador y la causa", async () => {
    const servidor = nuevoServidor({ rechazados: new Map([[1, OBSOLETA]]) });
    servir(servidor);
    await act(async () => { raiz.render(<Arnes />); });
    await editarYConfirmar("4. Apagado", "Teléfono apagado en los tres intentos.");
    expect(cuerpos).toHaveLength(1);
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Apagado"]');
    expect(campo?.value).toBe("Teléfono apagado en los tres intentos.");
    expect(contenedor.querySelector(".rec-tel-st-causa")?.textContent).toBe(`No se guardó. ${OBSOLETA}`);
    // Con la causa en el editor, el aviso general no la repite.
    expect(contenedor.querySelector(".rec-terr-error")).toBeNull();
    // Se vuelve a confirmar: sale y el editor se cierra.
    if (!campo) return;
    await act(async () => { campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(cuerpos).toHaveLength(2);
    expect(definicionDe("apagado")).toBe("Teléfono apagado en los tres intentos.");
    expect(contenedor.querySelector('textarea[aria-label="Definición de Apagado"]')).toBeNull();
    expect(contenedor.querySelector(".rec-tel-st-causa")).toBeNull();
    expect(definicionVisible("4. Apagado")).toBe("Teléfono apagado en los tres intentos.");
  });

  it("un lote rechazado con dos definiciones conserva las dos: una en el editor y la otra en su tarjeta, sin guardar", async () => {
    const primero = retencion();
    const servidor = nuevoServidor({ retenidos: new Map([[1, primero.promesa]]), rechazados: new Map([[2, "La configuración no es válida."]]) });
    servir(servidor);
    await act(async () => { raiz.render(<Arnes />); });
    await act(async () => { dnd.props?.onDragEnd?.({ active: { id: "rechazo" }, over: { id: "clase:invalido" } } as never); });
    await editarYConfirmar("4. Apagado", "Uno.");
    await editarYConfirmar("2. Efectivo", "Dos.");
    await act(async () => { primero.soltar(); });
    expect(cuerpos).toHaveLength(2);
    expect(cuerpos[1].status?.filter((s) => s.definicion === "Uno." || s.definicion === "Dos.")).toHaveLength(2);
    // La última se reabre con su texto y la causa; la otra queda en su tarjeta.
    expect(contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Efectivo"]')?.value).toBe("Dos.");
    expect(contenedor.querySelector(".rec-tel-st-causa")?.textContent).toBe("No se guardó. La configuración no es válida.");
    expect(definicionVisible("4. Apagado")).toBe("Sin guardar Uno.");
    // Con un clic se reabre con lo escrito; Efectivo, ya cerrado, conserva el suyo.
    await act(async () => { boton("4. Apagado, editar clase y definición")?.click(); });
    const apagado = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Apagado"]');
    expect(apagado?.value).toBe("Uno.");
    expect(definicionVisible("2. Efectivo")).toBe("Sin guardar Dos.");
    // Escape lo descarta: la tarjeta vuelve a lo que guardó R.
    await act(async () => { apagado?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(definicionVisible("4. Apagado")).toBe("Números con el celular apagado.");
    expect(cuerpos).toHaveLength(2);
  });

  it("lo que esperaba en la cola detrás de un PUT rechazado no se descarta: sale después", async () => {
    const primero = retencion();
    const servidor = nuevoServidor({ retenidos: new Map([[1, primero.promesa]]), rechazados: new Map([[1, "La configuración no es válida."]]) });
    servir(servidor);
    await act(async () => { raiz.render(<Arnes />); });
    await editarYConfirmar("4. Apagado", "Uno.");
    await editarYConfirmar("2. Efectivo", "Dos.");
    await act(async () => { primero.soltar(); });
    expect(cuerpos).toHaveLength(2);
    expect(cuerpos[1].expected_revision).toBe(3);
    expect(guardadoEnServidor(servidor, "efectivo")?.definicion).toBe("Dos.");
    expect(guardadoEnServidor(servidor, "apagado")?.definicion).toBe("Números con el celular apagado.");
    expect(contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Apagado"]')?.value).toBe("Uno.");
  });

  it("tras un rechazo no sale otro PUT hasta que llega la configuración releída", async () => {
    const servidor = nuevoServidor();
    servir(servidor);
    await act(async () => { raiz.render(<Arnes />); });
    // Otra ventana guardó: la revisión de R ya no es la leída, y la relectura tarda.
    servidor.revision = 7;
    const relectura = retencion();
    servidor.lectura = relectura.promesa;
    await editarYConfirmar("4. Apagado", "Uno.");
    await editarYConfirmar("2. Efectivo", "Dos.");
    expect(cuerpos.map((c) => c.expected_revision)).toEqual([3]);
    servidor.lectura = null;
    await act(async () => { relectura.soltar(); });
    expect(cuerpos.map((c) => c.expected_revision)).toEqual([3, 7]);
    expect(guardadoEnServidor(servidor, "efectivo")?.definicion).toBe("Dos.");
    expect(contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Apagado"]')?.value).toBe("Uno.");
    expect(contenedor.querySelector(".rec-tel-st-causa")?.textContent).toBe(`No se guardó. ${OBSOLETA}`);
  });
});
