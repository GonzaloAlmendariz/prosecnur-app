// @vitest-environment happy-dom
// La marca de Revisión: se conoce al abrir la campaña, sin entrar a esa etapa, y no antes de leer los casos y el guion.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { useRevisionDeLaCampana, type RevisionDeLaCampana } from "./useRevisionDeLaCampana";

const CONFIG = normalizarConfigTelefonica({
  campaign_id: "tel", muestra: 2, backup: 0, responsables: ["Operador 1"], fecha_campo: "10 nov", enlace_encuesta: "https://x", revision: 1,
  status: [{ codigo: "1", status: "Efectivo", clase: "efectiva", definicion: "Encuestas realizadas." }],
});
const NADA = { disponible: true, causa: "", casos: 0, lista: [] };

let raiz: Root;
let soltarGuion: () => void;
let leida: RevisionDeLaCampana;

function Sonda() { leida = useRevisionDeLaCampana(CONFIG, ""); return null; }

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  raiz = createRoot(document.createElement("div"));
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  const espera = new Promise<void>((r) => { soltarGuion = r; });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (String(url).includes("casos-revision")) return new Response(JSON.stringify({ ok: true, disponible: true, total: 2, sin_telefono: NADA, repetidos: NADA }));
    await espera;
    return new Response(JSON.stringify({ ok: true, pasos: [{ id: "a", titulo: "Presentación", texto: "Buenos días." }], objeciones: [], campos: [] }));
  }));
});

afterEach(() => { act(() => raiz.unmount()); vi.unstubAllGlobals(); });

it("queda completa y sin puntos cuando llegan los casos y el guion", async () => {
  await act(async () => { raiz.render(<Sonda />); });
  expect(leida.completa).toBe(false);
  await act(async () => { soltarGuion(); await new Promise((r) => setTimeout(r, 0)); });
  expect(leida.puntos.filter((p) => !p.ok)).toEqual([]);
  expect(leida.completa).toBe(true);
});
