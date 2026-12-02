// @vitest-environment happy-dom
/**
 * Ítem 14 del recorrido del 2026-11-26: escribir "@" en un texto del panel derecho abre la lista de campos de cada
 * persona. Se elige con flechas y Enter o con clic; Escape la cierra y deja el "@" como texto.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mailSendInvitation, type MailTemplate } from "../../../api/materialMail";
import { arrobaAntesDelCursor, camposDeCadaPersona, camposQueCasan, moverActivo } from "./arrobaDeCampos";
import { CampoConCampos } from "./CampoConCampos";
import { useCorreosStore } from "./store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PLANTILLA: MailTemplate = {
  schema: "collection_mail_template/v1",
  template_id: "correo",
  revision: 1,
  subject: "Asunto",
  preheader: "",
  theme: { accent: "#0b1f54" },
  header: { kind: "logos", logo_ids: ["pulso"], background: "dark" },
  images: { pulso: { alt: "Pulso" } },
  fields: [
    { key: "carrera", tag: "CARRERA", label: "Carrera", fallback: "su carrera" },
    { key: "codigo", tag: "CODIGO", label: "Código", fallback: "" },
    { key: "enlace", tag: "ENLACE", label: "Enlace a la encuesta", fallback: "" },
  ],
  blocks: [{ block_id: "p", type: "paragraph", text: "Hola" }],
};

const CAMPOS = camposDeCadaPersona(PLANTILLA);

describe("cuándo un @ abre la lista", () => {
  it("al inicio, tras un espacio o tras un signo de apertura", () => {
    expect(arrobaAntesDelCursor("@")).toEqual({ desde: 0, filtro: "" });
    expect(arrobaAntesDelCursor("Hola @")).toEqual({ desde: 5, filtro: "" });
    expect(arrobaAntesDelCursor("Hola @car")).toEqual({ desde: 5, filtro: "car" });
    expect(arrobaAntesDelCursor("(@có")).toEqual({ desde: 1, filtro: "có" });
  });

  it("el @ de un correo y un @ ya cerrado por un espacio no la abren", () => {
    expect(arrobaAntesDelCursor("ana@pucp")).toBeNull();
    expect(arrobaAntesDelCursor("Hola @carrera ")).toBeNull();
    expect(arrobaAntesDelCursor("Hola")).toBeNull();
  });
});

describe("qué campos ofrece", () => {
  it("Nombre y los declarados, con su rótulo", () => {
    expect(CAMPOS.map((c) => c.label)).toEqual(["Nombre", "Carrera", "Código", "Enlace a la encuesta"]);
    expect(camposDeCadaPersona(null)).toEqual([]);
  });

  it("lo escrito filtra por rótulo sin distinguir tildes ni mayúsculas", () => {
    expect(camposQueCasan(CAMPOS, "").map((c) => c.key)).toEqual(["nombre", "carrera", "codigo", "enlace"]);
    expect(camposQueCasan(CAMPOS, "COD").map((c) => c.key)).toEqual(["codigo"]);
    expect(camposQueCasan(CAMPOS, "encuesta").map((c) => c.key)).toEqual(["enlace"]);
    expect(camposQueCasan(CAMPOS, "gmail")).toEqual([]);
  });

  it("las flechas dan la vuelta", () => {
    expect(moverActivo(3, 4, 1)).toBe(0);
    expect(moverActivo(0, 4, -1)).toBe(3);
    expect(moverActivo(0, 0, 1)).toBe(0);
  });
});

describe("el campo de texto del panel derecho", () => {
  let host: HTMLDivElement;
  let root: Root;
  let onCambio: ReturnType<typeof vi.fn<(valor: string) => void>>;

  const rotulos = new Map(CAMPOS.map((c) => [c.key, c.label]));
  const opciones = {
    rotuloDeCampo: (k: string) => rotulos.get(k) ?? k,
    ayudaDeCampo: (k: string) => rotulos.get(k) ?? k,
    campoValido: (k: string) => rotulos.has(k),
  };

  const caja = () => host.querySelector<HTMLElement>('[role="textbox"]') as HTMLElement;
  const lista = () => host.querySelector<HTMLElement>('[role="listbox"]');
  const opcionesDeLaLista = () => Array.from(host.querySelectorAll<HTMLElement>('[role="option"]'));

  /** Deja `texto` en el campo con el cursor al final y avisa la entrada, como al teclear. */
  function escribir(texto: string) {
    const el = caja();
    act(() => {
      el.focus();
      el.textContent = texto;
      const nodo = el.firstChild as Text;
      const r = document.createRange();
      r.setStart(nodo, texto.length);
      r.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function tecla(key: string) {
    const evento = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    act(() => { caja().dispatchEvent(evento); });
    return evento;
  }

  beforeEach(() => {
    // El DOM de prueba no trae los comandos de edición del navegador: aquí no dan formato.
    const doc = document as unknown as { queryCommandState: () => boolean; execCommand: () => boolean };
    doc.queryCommandState = () => false;
    doc.execCommand = () => false;
    useCorreosStore.getState().reiniciar();
    useCorreosStore.getState().cargaLista({
      presets: [],
      plantilla: { state_revision: 1, builtin: false, platform: "mailchimp", sends: [mailSendInvitation()], template: PLANTILLA, stored_problems: [] },
      destinatarios: { loaded: false, file_name: null, imported_at: null, row_count: 0, encoding: null, columns: [], mapping: null, counts: null, sample: [] },
    });
    onCambio = vi.fn<(valor: string) => void>();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => { root.render(<CampoConCampos label="Texto" valor="" opciones={opciones} onCambio={onCambio} multilinea />); });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    useCorreosStore.getState().reiniciar();
  });

  it("sin @ no hay lista", () => {
    escribir("Hola");
    expect(lista()).toBeNull();
    expect(caja().getAttribute("aria-activedescendant")).toBeNull();
  });

  it("@ abre la lista con los rótulos y la primera opción activa", () => {
    escribir("Hola @");
    expect(lista()).not.toBeNull();
    expect(opcionesDeLaLista().map((o) => o.textContent)).toEqual(["Nombre", "Carrera", "Código", "Enlace a la encuesta"]);
    expect(lista()?.textContent).not.toContain("codigo");
    const primera = opcionesDeLaLista()[0];
    expect(primera.getAttribute("aria-selected")).toBe("true");
    expect(caja().getAttribute("aria-controls")).toBe(lista()?.id);
    expect(caja().getAttribute("aria-activedescendant")).toBe(primera.id);
  });

  it("lo escrito tras el @ filtra, y un @ que no casa con ningún campo no muestra lista", () => {
    escribir("Hola @enl");
    expect(opcionesDeLaLista().map((o) => o.textContent)).toEqual(["Enlace a la encuesta"]);
    escribir("Hola @gmail");
    expect(lista()).toBeNull();
  });

  it("flechas y Enter insertan el chip donde estaba el cursor", () => {
    escribir("Hola @");
    tecla("ArrowDown");
    expect(caja().getAttribute("aria-activedescendant")).toBe(opcionesDeLaLista()[1].id);
    tecla("ArrowDown");
    tecla("ArrowUp");
    const enter = tecla("Enter");
    expect(enter.defaultPrevented).toBe(true);
    expect(onCambio).toHaveBeenLastCalledWith("Hola {{carrera}}");
    expect(lista()).toBeNull();
    const chip = caja().querySelector("[data-campo]");
    expect(chip?.getAttribute("data-campo")).toBe("carrera");
    expect(chip?.textContent).toBe("Carrera");
    expect(caja().textContent).not.toContain("@");
  });

  it("el clic en una opción inserta ese campo y reemplaza lo escrito tras el @", () => {
    escribir("Tu código es @co");
    const opcion = opcionesDeLaLista().find((o) => o.textContent === "Código") as HTMLElement;
    const mousedown = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => { opcion.dispatchEvent(mousedown); });
    // El campo conserva el foco: el clic no mueve el cursor.
    expect(mousedown.defaultPrevented).toBe(true);
    act(() => { opcion.click(); });
    expect(onCambio).toHaveBeenLastCalledWith("Tu código es {{codigo}}");
    expect(lista()).toBeNull();
  });

  it("Escape cierra la lista, deja el @ como texto y no la reabre al seguir escribiendo", () => {
    escribir("Hola @");
    const escape = tecla("Escape");
    expect(escape.defaultPrevented).toBe(true);
    expect(lista()).toBeNull();
    expect(onCambio).toHaveBeenLastCalledWith("Hola @");
    escribir("Hola @n");
    expect(lista()).toBeNull();
    expect(onCambio).toHaveBeenLastCalledWith("Hola @n");
    // Otro @, tras un espacio, vuelve a abrirla.
    escribir("Hola @n ");
    escribir("Hola @n @");
    expect(lista()).not.toBeNull();
  });

  it("con la lista cerrada, Enter sigue partiendo el renglón y no inserta nada", () => {
    escribir("Hola");
    tecla("Enter");
    expect(onCambio).toHaveBeenLastCalledWith("Hola");
  });
});
