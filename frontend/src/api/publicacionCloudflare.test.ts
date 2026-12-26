import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiCloudflareGuardar,
  apiTableroEnlaceNombre,
  apiTableroEnlaceRetirar,
  conexionCompleta,
  mascaraSegura,
  normalizarConexionCloudflare,
  normalizarEnlaceLanzado,
  normalizarListaDeEnlaces,
  normalizarPropuestaDeNombre,
  normalizarPruebaDeConexion,
  normalizarResultadoDelEnlace,
} from "./publicacionCloudflare";

// Un token de forma plausible, inventado para la prueba: nunca uno real.
const TOKEN_FALSO = "x".repeat(20) + "FALSO" + "y".repeat(15);

describe("estado de la conexión con Cloudflare", () => {
  it("lee el estado enmascarado y no conserva un token que llegara por error", () => {
    const e = normalizarConexionCloudflare({
      provider: "cloudflare", label: "Cloudflare", has_token: true, masked_token: "xxxx...yyyyyy",
      account_id: "0123456789abcdef0123456789abcdef", subdominio: "equipo", persisted: true, token: TOKEN_FALSO,
    });
    expect(e).toEqual({ tieneToken: true, tokenEnmascarado: "xxxx...yyyyyy", cuenta: "0123456789abcdef0123456789abcdef", subdominio: "equipo" });
    expect(JSON.stringify(e)).not.toContain(TOKEN_FALSO);
    expect(conexionCompleta(e)).toBe(true);
  });

  it("una máscara que no parece máscara no se muestra", () => {
    expect(mascaraSegura(TOKEN_FALSO)).toBe("");
    expect(normalizarConexionCloudflare({ has_token: true, masked_token: TOKEN_FALSO }).tokenEnmascarado).toBe("");
    expect(mascaraSegura("******ab")).toBe("******ab");
  });

  it("un NULL de R que llega como {} o como lista es un campo vacío", () => {
    const e = normalizarConexionCloudflare({ has_token: [false], masked_token: "", account_id: {}, subdominio: {} });
    expect(e).toEqual({ tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null });
    expect(conexionCompleta(e)).toBe(false);
    // Token sin cuenta no alcanza para publicar.
    expect(conexionCompleta({ ...e, tieneToken: true })).toBe(false);
  });

  it("la prueba de conexión da el subdominio o la causa del rechazo", () => {
    expect(normalizarPruebaDeConexion({ ok: true, provider: "cloudflare", subdominio: "equipo", ejemplo_url: "https://resultados-2026-k3f9qa.equipo.workers.dev" }))
      .toEqual({ ok: true, subdominio: "equipo", ejemploUrl: "https://resultados-2026-k3f9qa.equipo.workers.dev" });
    expect(normalizarPruebaDeConexion({ ok: false, provider: "cloudflare", error: { code: "E_CLOUDFLARE_TOKEN", message: "Cloudflare rechazó el token." } }))
      .toEqual({ ok: false, codigo: "E_CLOUDFLARE_TOKEN", causa: "Cloudflare rechazó el token." });
  });
});

describe("nombre, arranque y resultado del enlace", () => {
  it("propuesta de nombre", () => {
    expect(normalizarPropuestaDeNombre({ ok: true, nombre: "resultados-2026-k3f9qa", valido: true, motivo: null, ocupado_por: null, url: "https://resultados-2026-k3f9qa.equipo.workers.dev" }))
      .toEqual({ nombre: "resultados-2026-k3f9qa", valido: true, motivo: null, ocupadoPor: null, url: "https://resultados-2026-k3f9qa.equipo.workers.dev" });
    expect(normalizarPropuestaDeNombre({ ok: true, nombre: null, valido: false, motivo: "Escribe al menos 3 letras o números.", ocupado_por: null, url: null }))
      .toMatchObject({ nombre: null, valido: false, motivo: "Escribe al menos 3 letras o números." });
    // Válido sin nombre no se puede publicar.
    expect(normalizarPropuestaDeNombre({ valido: true }).valido).toBe(false);
    expect(normalizarPropuestaDeNombre({ nombre: "a-k3f9qa", valido: true, ocupado_por: "este_tablero" }).ocupadoPor).toBe("este_tablero");
  });

  it("arranque del job con su job_id; sin él, falla", () => {
    expect(normalizarEnlaceLanzado({ ok: true, job_id: "j1", kind: "dashboard.tablero_enlace", ya_en_curso: false }))
      .toEqual({ job_id: "j1", kind: "dashboard.tablero_enlace", ya_en_curso: false });
    expect(() => normalizarEnlaceLanzado({ ok: true })).toThrow();
  });

  it("resultado de un job que terminó bien", () => {
    expect(normalizarResultadoDelEnlace({ ok: true, desplegado: true, nombre: "resultados-2026-k3f9qa", url: "https://resultados-2026-k3f9qa.equipo.workers.dev", comprobado: false, aviso: "El enlace puede tardar unos minutos en responder.", archivos: 1024, peso_bytes: 2048, publicado_en: "2026-11-23T15:00:00Z" }))
      .toEqual({ nombre: "resultados-2026-k3f9qa", url: "https://resultados-2026-k3f9qa.equipo.workers.dev", comprobado: false, aviso: "El enlace puede tardar unos minutos en responder.", archivos: 1024, pesoBytes: 2048, publicadoEn: "2026-11-23T15:00:00Z" });
    expect(normalizarResultadoDelEnlace({ ok: true, nombre: "x" })).toBeNull();
  });
});

describe("lista de enlaces", () => {
  it("lee la lista unida, con en_la_cuenta null cuando no se pudo consultar", () => {
    const l = normalizarListaDeEnlaces({
      ok: true,
      cuenta: null,
      enlaces: [
        { nombre: "resultados-2026-k3f9qa", url: "https://resultados-2026-k3f9qa.equipo.workers.dev", publicado_en: "2026-10-07T10:00:00Z", modificado_en: null, revision_publicada: 4, revision_actual: 6, desactualizado: true, peso_bytes: 1000, archivos: 40, en_la_cuenta: null, en_este_proyecto: true },
        { nombre: "", url: null },
      ],
      avisos: [{ codigo: "sin_credencial", mensaje: "Falta conectar Cloudflare en Ajustes, Cuentas conectadas." }],
    });
    expect(l.cuenta).toBeNull();
    expect(l.enlaces).toHaveLength(1);
    expect(l.enlaces[0]).toMatchObject({ desactualizado: true, enLaCuenta: null, enEsteProyecto: true, revisionPublicada: 4 });
    expect(l.avisos).toEqual([{ codigo: "sin_credencial", mensaje: "Falta conectar Cloudflare en Ajustes, Cuentas conectadas.", code: null }]);
  });

  it("listas vacías de R como {}", () => {
    expect(normalizarListaDeEnlaces({ ok: true, cuenta: { subdominio: "equipo" }, enlaces: {}, avisos: {} }))
      .toEqual({ cuenta: { subdominio: "equipo" }, enlaces: [], avisos: [] });
  });
});

describe("rutas", () => {
  afterEach(() => vi.unstubAllGlobals());

  const capturar = (cuerpo: unknown) => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    const pedidos: { url: string; init: RequestInit | undefined }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      pedidos.push({ url, init });
      return new Response(JSON.stringify(cuerpo), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    return pedidos;
  };

  it("pide el nombre con el texto escrito codificado, y sin texto pide el que ya tiene el tablero", async () => {
    const pedidos = capturar({ ok: true, nombre: null, valido: false });
    await apiTableroEnlaceNombre("resultados 2026");
    await apiTableroEnlaceNombre("");
    expect(pedidos[0].url).toContain("/api/dashboard/tablero/enlace/nombre?propuesto=resultados%202026");
    expect(pedidos[1].url).toMatch(/\/api\/dashboard\/tablero\/enlace\/nombre$/);
  });

  it("guarda con token y account_id, y el estado devuelto no trae el token", async () => {
    const pedidos = capturar({ has_token: true, masked_token: "xxxx...yyyyyy", account_id: "0123456789abcdef0123456789abcdef" });
    const e = await apiCloudflareGuardar({ token: ` ${TOKEN_FALSO} `, cuenta: "0123456789abcdef0123456789abcdef" });
    expect(JSON.parse(String(pedidos[0].init?.body))).toEqual({ token: TOKEN_FALSO, account_id: "0123456789abcdef0123456789abcdef" });
    expect(JSON.stringify(e)).not.toContain(TOKEN_FALSO);
  });

  it("retira por DELETE con el nombre codificado", async () => {
    const pedidos = capturar({ ok: true, retirado: "resultados-2026-k3f9qa", ya_no_estaba: true });
    expect(await apiTableroEnlaceRetirar("resultados-2026-k3f9qa")).toEqual({ retirado: "resultados-2026-k3f9qa", yaNoEstaba: true });
    expect(pedidos[0].init?.method).toBe("DELETE");
    expect(pedidos[0].url).toContain("/api/dashboard/tablero/enlaces/resultados-2026-k3f9qa");
  });
});
