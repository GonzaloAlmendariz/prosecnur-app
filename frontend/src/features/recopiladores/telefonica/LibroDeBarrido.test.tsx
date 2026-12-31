// @vitest-environment happy-dom
// Telefónica › Barrido › Plantilla, el libro de barrido (etapa 4): cada control guarda con el PUT de la
// configuración y lleva el campo del contrato. Estos tests miran el cuerpo del PUT, no solo lo que pinta.
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DndContext as DndContextReal } from "@dnd-kit/core";
import { normalizarConfigTelefonica, TELEFONO_DE_LA_ENCUESTA } from "../../../api/materialTelefonica";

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

const { LibroDeBarrido, notaDelLibro } = await import("./LibroDeBarrido");

type Cuerpo = Record<string, unknown> & { expected_revision: number };

// El backend de la etapa 4, como lo serializa R: escalares en vectores de largo uno.
const SERVIDOR_INICIAL = {
  campaign_id: ["telefonica.principal"],
  llave: ["Código"],
  estratos: ["Región", "Sexo"],
  telefonos: [2],
  reemplazo: [false],
  responsables: ["Operador 1", "Operador 2"],
  status: [
    { codigo: ["no_barrido"], status: ["No barrido"], clase: ["pendiente"], definicion: ["Casos sin contactar, sin intentos de llamada."] },
    { codigo: ["contactar_despues"], status: ["Contactar después"], clase: ["pendiente"], definicion: [""] },
    { codigo: ["efectivo"], status: ["Efectivo"], clase: ["efectiva"], definicion: ["Encuestas realizadas."] },
  ],
  revision: [7],
};

let contenedor: HTMLDivElement;
let raiz: Root;
let cuerpos: Cuerpo[];
let servidor: Record<string, unknown>;
let rechazar: boolean;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  cuerpos = [];
  servidor = { ...SERVIDOR_INICIAL };
  rechazar = false;
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const cuerpo = JSON.parse(String(init?.body ?? "{}")) as Cuerpo;
    cuerpos.push(cuerpo);
    if (rechazar) {
      return new Response(JSON.stringify({ error: { code: "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", message: "Las columnas no coinciden." } }), { status: 422, headers: { "Content-Type": "application/json" } });
    }
    const { id: _id, expected_revision, ...cambio } = cuerpo;
    // R guarda el orden de columnas como lista efectiva completa; aquí basta con devolverla con sus banderas.
    servidor = { ...servidor, ...cambio, revision: [expected_revision + 1] };
    return new Response(JSON.stringify(servidor), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  dnd.props = null;
});

async function pintar(primeras?: Record<string, string>[]) {
  const onCambio = vi.fn();
  const config = normalizarConfigTelefonica(SERVIDOR_INICIAL);
  await act(async () => {
    raiz.render(<MemoryRouter><LibroDeBarrido config={config} primeras={primeras} campaignId="telefonica.principal" onCambio={onCambio} hrefEntrega="/entrega" /></MemoryRouter>);
  });
  return onCambio;
}

const switchDe = (rotulo: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find((b) => {
    if (b.getAttribute("aria-label") === rotulo) return true;
    const id = b.getAttribute("aria-labelledby");
    return Boolean(id) && document.getElementById(id ?? "")?.textContent?.trim() === rotulo;
  });

const boton = (nombre: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.getAttribute("aria-label") === nombre || x.textContent?.trim() === nombre);

const pulsar = async (el: HTMLElement | undefined) => {
  expect(el, "control no encontrado").toBeTruthy();
  await act(async () => { el?.click(); });
};

const hoja = (nombre: string) => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((t) => t.textContent === nombre);

const orden = (c: Cuerpo) => (c.columnas as Array<{ nombre: string; incluida: boolean }>).map((x) => x.nombre);

describe("libro de barrido, alcance de un cambio", () => {
  it("con el Sheets ya creado lo dice; con el del cliente, sus columnas se cambian ahí", () => {
    const con = (barrido: Record<string, unknown>) => notaDelLibro(normalizarConfigTelefonica({ ...SERVIDOR_INICIAL, barrido }));
    expect(con({})).toContain("una fila por caso");
    expect(con({ construido: true, url: "https://x", pestana: "Barrido" })).toContain("El Sheets ya creado conserva sus columnas");
    expect(con({ construido: true, url: "https://x", pestana: "Barrido", del_cliente: true })).toContain("sus columnas se cambian ahí");
  });
});

describe("libro de barrido, hoja Barrido", () => {
  it("las hojas son pestañas reales con su panel", async () => {
    await pintar();
    const lista = document.querySelector('[role="tablist"]');
    expect(lista?.getAttribute("aria-label")).toBe("Hojas del libro");
    expect([...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent)).toEqual(["Barrido", "Información", "Incidencias"]);
    const panel = document.querySelector('[role="tabpanel"]');
    expect(panel?.getAttribute("aria-labelledby")).toBe(hoja("Barrido")?.id);
    await pulsar(hoja("Incidencias"));
    expect(hoja("Incidencias")?.getAttribute("aria-selected")).toBe("true");
    expect(document.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Hoja Incidencias: columnas Código, Detalle, Encargado y Fecha");
    // Columnas del barrido solo acompaña a la hoja Barrido.
    expect(document.body.textContent).not.toContain("Columnas del barrido");
  });

  it("con los casos de la campaña la vista previa muestra sus filas; sin ellos, un esquema", async () => {
    await pintar();
    expect(document.querySelectorAll(".rec-tel-libro-relleno").length).toBeGreaterThan(0);
    await pintar([{ "Cod pulso": "7", "Código": "U-1", "Región": "Lima", Responsable: "Operador 2" }]);
    const vista = document.querySelector(".rec-tel-libro-hoja-vista");
    expect(vista?.querySelectorAll(".rec-tel-libro-relleno")).toHaveLength(0);
    expect(vista?.textContent).toContain("U-1");
    expect(vista?.textContent).toContain("Operador 2");
  });

  it("cada conmutador guarda su opción con las demás y la revisión leída", async () => {
    await pintar();
    await pulsar(switchDe("Proteger columnas"));
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0]).toMatchObject({
      id: "telefonica.principal",
      expected_revision: 7,
      opciones: { ordenar_por: "codigo", proteger: false, desplegable_status: true, desplegable_responsable: true, filtro: true },
    });
    for (const [rotulo, clave] of [["Filtro por Responsable", "filtro"], ["Desplegable en Status", "desplegable_status"], ["Desplegable en Responsable", "desplegable_responsable"]] as const) {
      await pulsar(switchDe(rotulo));
      expect((cuerpos.at(-1)?.opciones as Record<string, unknown>)[clave]).toBe(false);
      // La anterior sigue como quedó: el PUT lleva las opciones completas.
      expect((cuerpos.at(-1)?.opciones as Record<string, unknown>).proteger).toBe(false);
    }
    expect(cuerpos.map((c) => c.expected_revision)).toEqual([7, 8, 9, 10]);
  });

  it("sin Proteger columnas la vista previa pierde los candados", async () => {
    await pintar();
    expect(document.querySelectorAll(".rec-tel-libro-candado").length).toBeGreaterThan(0);
    await pulsar(switchDe("Proteger columnas"));
    expect(document.querySelectorAll(".rec-tel-libro-candado")).toHaveLength(0);
  });

  it("Teléfono de la encuesta va apagado y al encenderlo guarda telefono_encuesta y entra a la vista previa", async () => {
    await pintar();
    const cabezas = () => [...document.querySelectorAll(".rec-tel-libro-hoja-vista .rec-tel-libro-cabeza")].map((c) => c.textContent);
    expect(switchDe(TELEFONO_DE_LA_ENCUESTA)?.getAttribute("aria-checked")).toBe("false");
    expect(cabezas()).not.toContain(TELEFONO_DE_LA_ENCUESTA);
    await pulsar(switchDe(TELEFONO_DE_LA_ENCUESTA));
    expect(cuerpos[0]).toMatchObject({ telefono_encuesta: true });
    expect(cabezas()).toContain(TELEFONO_DE_LA_ENCUESTA);
  });

  it("Ordenar por ofrece los estratos reales y guarda ordenar_por", async () => {
    await pintar();
    const disparador = document.querySelector<HTMLElement>('[role="combobox"][aria-label="Ordenar por"]');
    expect(disparador).not.toBeNull();
    act(() => { disparador?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    const opciones = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(opciones.map((o) => o.textContent)).toEqual(["Código", "Responsable y código", "Región y código", "Sexo y código"]);
    const region = opciones.find((o) => o.textContent === "Región y código");
    await act(async () => {
      region?.focus();
      region?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(cuerpos.at(-1)?.opciones).toMatchObject({ ordenar_por: "Región" });
  });

  it("la fila con Contactar después se resalta", async () => {
    await pintar();
    const resaltadas = [...document.querySelectorAll(".rec-tel-libro-celda.is-resaltada")].map((c) => c.textContent).filter(Boolean);
    expect(resaltadas).toContain("Contactar después");
  });
});

describe("libro de barrido, Columnas del barrido", () => {
  it("Subir y Bajar mandan la lista completa en el orden nuevo; Cod pulso no se mueve", async () => {
    await pintar();
    expect(boton("Subir Cod pulso")?.disabled).toBe(true);
    expect(boton("Bajar Cod pulso")?.disabled).toBe(true);
    // La segunda no sube por encima de Cod pulso.
    expect(boton("Subir Código")?.disabled).toBe(true);
    await pulsar(boton("Subir Nombre"));
    expect(orden(cuerpos[0]).slice(0, 3)).toEqual(["Cod pulso", "Nombre", "Código"]);
    await pulsar(boton("Bajar Status"));
    expect(orden(cuerpos[1]).slice(orden(cuerpos[1]).indexOf("Status") - 1, orden(cuerpos[1]).indexOf("Status") + 1)).toEqual(["Intentos", "Status"]);
    expect(orden(cuerpos[1])[0]).toBe("Cod pulso");
  });

  it("arrastrar una fila la deja en el lugar de la soltada", async () => {
    await pintar();
    expect(dnd.props?.onDragEnd).toBeTypeOf("function");
    await act(async () => { dnd.props?.onDragEnd?.({ active: { id: "Sexo" }, over: { id: "destino:Nombre" } } as never); });
    expect(cuerpos).toHaveLength(1);
    expect(orden(cuerpos[0]).slice(0, 4)).toEqual(["Cod pulso", "Código", "Sexo", "Nombre"]);
    // Soltar sobre Cod pulso la deja segunda.
    await act(async () => { dnd.props?.onDragEnd?.({ active: { id: "Región" }, over: { id: "destino:Cod pulso" } } as never); });
    expect(orden(cuerpos[1]).slice(0, 2)).toEqual(["Cod pulso", "Región"]);
  });

  it("Incluida guarda la exclusión y una fija no lleva interruptor y dice su causa", async () => {
    await pintar();
    expect(switchDe("Incluir Status")).toBeUndefined();
    expect(document.querySelector(".rec-tel-libro-fija")?.textContent).toBe("Siempre. No se quita: la leen Monitoreo, la supervisión o el reemplazo.");
    await pulsar(switchDe("Incluir Sexo"));
    expect(cuerpos[0].columnas).toContainEqual({ nombre: "Sexo", incluida: false });
    expect(cuerpos[0].columnas).toHaveLength(normalizarConfigTelefonica(SERVIDOR_INICIAL).columnas.length);
  });

  it("si R rechaza, la vista vuelve a lo confirmado y dice por qué", async () => {
    const onCambio = await pintar();
    rechazar = true;
    await pulsar(switchDe("Incluir Sexo"));
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("Las columnas no coinciden.");
    expect(switchDe("Incluir Sexo")?.getAttribute("aria-checked")).toBe("true");
    // Se relee la configuración para no pisar un cambio ajeno.
    expect(onCambio).toHaveBeenCalled();
  });
});

describe("libro de barrido, hoja Información", () => {
  const campo = (rotulo: string) => {
    const label = [...document.querySelectorAll("label")].find((l) => l.textContent?.startsWith(rotulo));
    return document.getElementById(label?.getAttribute("for") ?? "") as HTMLInputElement | HTMLTextAreaElement | null;
  };
  const escribir = async (el: HTMLInputElement | HTMLTextAreaElement, valor: string) => {
    await act(async () => {
      el.focus();
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, valor);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const salir = async (el: HTMLElement) => { await act(async () => { el.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); }); };

  it("cada texto se guarda al salir del campo con su clave del contrato", async () => {
    await pintar();
    await pulsar(hoja("Información"));
    const textos = [
      ["Fecha de campo", "fecha_campo", "23-11 al 05-12"],
      ["Encuesta", "enlace_encuesta", "https://ee.kobotoolbox.org/x/abc"],
      ["Más información", "mas_informacion", "Línea 01 555 0000"],
      ["Speech de WhatsApp", "speech_whatsapp", "Hola,\nle escribimos para coordinar una llamada."],
    ] as const;
    for (const [rotulo, clave, valor] of textos) {
      const el = campo(rotulo);
      expect(el, rotulo).not.toBeNull();
      if (!el) return;
      await escribir(el, `  ${valor}  `);
      await salir(el);
      expect(cuerpos.at(-1)).toMatchObject({ [clave]: valor });
    }
    expect(cuerpos).toHaveLength(4);
    expect(campo("Speech de WhatsApp")?.tagName).toBe("TEXTAREA");
    expect(campo("Fecha de campo")?.getAttribute("placeholder")).toBe("dd-mm al dd-mm");
  });

  it("un texto que pasa su límite no se guarda y lo dice", async () => {
    await pintar();
    await pulsar(hoja("Información"));
    const el = campo("Fecha de campo");
    if (!el) throw new Error("sin campo");
    await escribir(el, "x".repeat(65));
    await salir(el);
    expect(cuerpos).toHaveLength(0);
    expect(document.body.textContent).toContain("Sobran 5 caracteres: admite hasta 60.");
    expect(el.getAttribute("aria-invalid")).toBe("true");
  });

  it("debajo, cada estado con su definición y el vacío con su causa", async () => {
    await pintar();
    await pulsar(hoja("Información"));
    expect([...document.querySelectorAll(".rec-tel-libro-tabla-cabeza span")].map((s) => s.textContent)).toEqual(["Estado", "Definición"]);
    const pares = [...document.querySelectorAll(".rec-tel-libro-tabla dt")].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
    expect(pares).toEqual([
      ["No barrido", "Casos sin contactar, sin intentos de llamada."],
      ["Contactar después", "Sin definición"],
      ["Efectivo", "Encuestas realizadas."],
    ]);
  });
});
