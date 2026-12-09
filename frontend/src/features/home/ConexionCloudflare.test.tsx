// @vitest-environment happy-dom
/**
 * Tarjeta "Cloudflare" de Conexiones con el backend simulado por `fetch` (nunca se llama a Cloudflare y el token
 * es inventado): el estado vacío, el conectado con el token enmascarado y el subdominio leído de la cuenta, y que
 * el token completo no se muestra ni se queda en la pantalla, en un store o en `localStorage`.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { usePublicacionStore } from "../dashboard/tablero/publicacion/usePublicacionStore";
import { ConexionCloudflare } from "./ConexionCloudflare";
import { EVENTO_CONEXION_CLOUDFLARE } from "./eventoConexionCloudflare";

const TOKEN_FALSO = "x".repeat(20) + "FALSO" + "y".repeat(15);
const CUENTA = "0123456789abcdef0123456789abcdef";

let raiz: Root;
let nodo: HTMLDivElement;
let guardado: Record<string, string>;
let pedidos: { url: string; metodo: string; cuerpo: string }[];

/** Backend simulado: responde por ruta, y en el estado manda además un `token` que la tarjeta no debe usar. */
function backend(respuestas: Record<string, unknown>) {
  pedidos = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = (init?.method ?? "GET").toUpperCase();
    pedidos.push({ url, metodo, cuerpo: String(init?.body ?? "") });
    const clave = `${metodo} ${url.replace(/^.*\/api\//, "/api/")}`;
    return new Response(JSON.stringify(respuestas[clave] ?? {}), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  guardado = {};
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => guardado[k] ?? null,
    setItem: (k: string, v: string) => { guardado[k] = v; },
    removeItem: (k: string) => { delete guardado[k]; },
  });
  nodo = document.createElement("div");
  document.body.appendChild(nodo);
  raiz = createRoot(nodo);
});
afterEach(() => {
  act(() => raiz.unmount());
  nodo.remove();
  vi.unstubAllGlobals();
});

const montar = async () => {
  await act(async () => { raiz.render(<ConexionCloudflare abiertaInicial />); });
  await act(async () => { await Promise.resolve(); });
};
const boton = (texto: string) => [...nodo.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;
const escribir = (input: HTMLInputElement, valor: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, valor);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

describe("tarjeta Cloudflare de Conexiones", () => {
  it("vacía: los dos campos, la ayuda del token y sin Probar ni Quitar mientras no hay token", async () => {
    backend({ "GET /api/connections/cloudflare/token": { provider: "cloudflare", has_token: false, masked_token: "", account_id: {}, subdominio: {} } });
    await montar();
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("Cloudflare");
    expect(texto).toContain("Token de API");
    expect(texto).toContain("Identificador de cuenta");
    expect(texto).toContain("En Cloudflare: Mi perfil, Tokens de API, Crear token. Permiso: Cuenta, Workers Scripts, Editar.");
    expect(texto).toContain("Sin conectar");
    expect(boton("Probar conexión")).toBeUndefined();
    expect(boton("Quitar")).toBeUndefined();
    expect(boton("Guardar")?.disabled).toBe(true);
    const [token] = nodo.querySelectorAll("input");
    expect(token.type).toBe("password");
  });

  it("conectada: el token enmascarado y el subdominio leído de la cuenta, nunca el token completo", async () => {
    backend({ "GET /api/connections/cloudflare/token": { has_token: true, masked_token: "xxxx...yyyyyy", account_id: CUENTA, subdominio: "equipo", token: TOKEN_FALSO } });
    await montar();
    const html = nodo.innerHTML;
    expect(nodo.textContent).toContain("Token xxxx...yyyyyy");
    expect(nodo.textContent).toContain("Enlaces en equipo.workers.dev");
    expect(html).not.toContain(TOKEN_FALSO);
    expect(boton("Probar conexión")?.disabled).toBe(false);
  });

  it("una máscara que trae el token entero no se muestra", async () => {
    backend({ "GET /api/connections/cloudflare/token": { has_token: true, masked_token: TOKEN_FALSO, account_id: CUENTA, subdominio: null } });
    await montar();
    expect(nodo.innerHTML).not.toContain(TOKEN_FALSO);
    expect(nodo.textContent).toContain("Token guardado");
  });

  it("guardar manda el token una vez, vacía el campo, prueba la conexión y avisa a Publicación", async () => {
    backend({
      "GET /api/connections/cloudflare/token": { has_token: false, masked_token: "" },
      "POST /api/connections/cloudflare/token": { has_token: true, masked_token: "xxxx...yyyyyy", account_id: CUENTA, subdominio: null, token: TOKEN_FALSO },
      "POST /api/connections/cloudflare/check": { ok: true, provider: "cloudflare", subdominio: "equipo", ejemplo_url: "https://resultados-2026-k3f9qa.equipo.workers.dev" },
    });
    const aviso = vi.fn();
    window.addEventListener(EVENTO_CONEXION_CLOUDFLARE, aviso);
    await montar();
    const [token, cuenta] = [...nodo.querySelectorAll("input")];
    act(() => { escribir(token, TOKEN_FALSO); escribir(cuenta, CUENTA); });
    await act(async () => { boton("Guardar")?.click(); });
    await act(async () => { await Promise.resolve(); });

    const post = pedidos.find((p) => p.metodo === "POST" && p.url.endsWith("/token"));
    expect(JSON.parse(post?.cuerpo ?? "{}")).toEqual({ token: TOKEN_FALSO, account_id: CUENTA });
    expect(pedidos.some((p) => p.url.endsWith("/check"))).toBe(true);
    expect(token.value).toBe("");
    expect(nodo.innerHTML).not.toContain(TOKEN_FALSO);
    expect(nodo.textContent).toContain("Cloudflare responde. Los enlaces quedarán en equipo.workers.dev.");
    expect(nodo.textContent).toContain("Conectada y probada");
    expect(JSON.stringify(guardado)).not.toContain(TOKEN_FALSO);
    expect(JSON.stringify(usePublicacionStore.getState())).not.toContain(TOKEN_FALSO);
    expect(aviso).toHaveBeenCalled();
    window.removeEventListener(EVENTO_CONEXION_CLOUDFLARE, aviso);
  });

  it("cerrada, la ficha solo dice el estado y ofrece Conectar", async () => {
    backend({ "GET /api/connections/cloudflare/token": { has_token: false, masked_token: "" } });
    await act(async () => { raiz.render(<ConexionCloudflare />); });
    await act(async () => { await Promise.resolve(); });
    expect(nodo.querySelectorAll("input")).toHaveLength(0);
    expect(boton("Conectar")).toBeDefined();
    await act(async () => { boton("Conectar")?.click(); });
    expect(nodo.querySelectorAll("input")).toHaveLength(2);
  });

  it("Probar conexión rechazado dice la causa de Cloudflare", async () => {
    backend({
      "GET /api/connections/cloudflare/token": { has_token: true, masked_token: "xxxx...yyyyyy", account_id: CUENTA },
      "POST /api/connections/cloudflare/check": { ok: false, provider: "cloudflare", error: { code: "E_CLOUDFLARE_TOKEN", message: "Cloudflare rechazó el token: revisa que siga activo y que tenga el permiso Workers Scripts: Edit sobre la cuenta." } },
    });
    await montar();
    await act(async () => { boton("Probar conexión")?.click(); });
    expect(nodo.textContent).toContain("Cloudflare rechazó el token");
    expect(nodo.textContent).toContain("No responde");
  });
});
