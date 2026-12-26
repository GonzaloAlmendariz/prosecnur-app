// @vitest-environment happy-dom
/**
 * Enlace público montado con respuestas simuladas (nunca se llama a Cloudflare ni se usa un token): el destino
 * apagado sin conexión con su causa, la dirección armada mientras se escribe, el aviso de reemplazo, el avance con
 * Subida y Activación del enlace, el resultado con la dirección, cada fila de la tabla de fallos con su acción,
 * Publicados sin credencial y "Retirar" con confirmación.
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../../../api/publicacionCloudflare";
import type { Generacion } from "../../../../components/entregables/useGeneracion";
import { normalizarResumenDelPaquete } from "../modelo/normalizar";
import { DestinoDeEnlace } from "./DestinoDeEnlace";
import { DialogoPublicar } from "./DialogoPublicar";
import { ESPERA_DEL_NOMBRE_MS, usePublicacionStore } from "./usePublicacionStore";
import { TablaDeEnlaces } from "./TablaDeEnlaces";

vi.mock("../../../../api/publicacionCloudflare", async (original) => ({
  ...(await original<typeof import("../../../../api/publicacionCloudflare")>()),
  apiTableroEnlaceNombre: vi.fn(),
  apiTableroEnlaceRetirar: vi.fn(),
  apiTableroEnlaces: vi.fn(),
  apiCloudflareConexion: vi.fn(),
}));

const CONECTADA: api.EstadoConexionCloudflare = { tieneToken: true, tokenEnmascarado: "xxxx...yyyyyy", cuenta: "0123456789abcdef0123456789abcdef", subdominio: "equipo" };

let raiz: Root;
let nodo: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  nodo = document.createElement("div");
  document.body.appendChild(nodo);
  raiz = createRoot(nodo);
});
afterEach(() => {
  act(() => raiz.unmount());
  nodo.remove();
  document.body.innerHTML = "";
  usePublicacionStore.getState().reiniciar();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const montar = (n: ReactNode) => act(() => raiz.render(<MemoryRouter>{n}</MemoryRouter>));
const todo = () => document.body.textContent ?? "";
const boton = (texto: string) => [...document.body.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;
const radio = (texto: string) => [...document.body.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;
const escribir = (input: HTMLInputElement, valor: string) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  set?.call(input, valor);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

const resumen = normalizarResumenDelPaquete({
  paginas: 2, bloques: 11, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 4, tope: 1000, pasa_tope: false,
  archivos_de_datos: 8, archivos_js: 10, peso_estimado_bytes: 78643, segundos_estimados: 3,
  viaja: { paginas: 2, bloques: 11, recorridos: 0, pasos: 0, imagenes: 1, geo: true, visor: true },
  efecto: { modo: "aviso", grupos: 3, umbral: 30, base_pequena: 1, sin_casos: 0 },
  recorridos: { total: 0, recorridos: [] }, omitidos: [],
});

const generacion = (cancelar?: () => void): Generacion => ({
  estado: cancelar ? { fase: "en_curso", titulo: "Tablero publicado", cancelar } : { fase: "inactiva" },
  ejecutar: vi.fn(),
  seguirJob: vi.fn(),
  cerrar: vi.fn(),
});

const dialogo = (extra: { onPublicar?: () => void; onPublicarEnlace?: (n: string, r: boolean) => void; onAbrirConexiones?: () => void; gen?: Generacion } = {}) => {
  const props = {
    onPublicar: extra.onPublicar ?? vi.fn(),
    onPublicarEnlace: extra.onPublicarEnlace ?? vi.fn(),
    onAbrirConexiones: extra.onAbrirConexiones ?? vi.fn(),
  };
  montar(<DialogoPublicar generacion={extra.gen ?? generacion()} laminas={[]} onIrARecorridos={vi.fn()} {...props} />);
  return props;
};

describe("Destino en la revisión", () => {
  it("sin conexión, Enlace público se ve apagado con su causa y el botón abre Conexiones", () => {
    act(() => usePublicacionStore.setState({ cargaDeConexion: "listo", conexion: { tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null } }));
    const abrir = vi.fn();
    montar(<DestinoDeEnlace onAbrirConexiones={abrir} />);
    expect(radio("Enlace público")?.disabled).toBe(true);
    expect(radio("Carpeta o zip")?.getAttribute("aria-checked")).toBe("true");
    expect(todo()).toContain("Falta conectar Cloudflare en Ajustes");
    act(() => boton("Abrir Cuentas conectadas")?.click());
    expect(abrir).toHaveBeenCalled();
  });

  it("token sin cuenta tampoco deja publicar con enlace", () => {
    act(() => usePublicacionStore.setState({ cargaDeConexion: "listo", conexion: { ...CONECTADA, cuenta: null } }));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    expect(radio("Enlace público")?.disabled).toBe(true);
  });

  it("arma la dirección completa mientras se escribe; el campo empieza vacío con el ejemplo neutro", async () => {
    vi.useFakeTimers();
    vi.mocked(api.apiTableroEnlaceNombre).mockImplementation(async (p) => ({
      nombre: `${p}-k3f9qa`, valido: true, motivo: null, ocupadoPor: null, url: `https://${p}-k3f9qa.equipo.workers.dev`,
    }));
    act(() => usePublicacionStore.setState({ cargaDeConexion: "listo", conexion: CONECTADA, destino: "enlace" }));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    const input = document.body.querySelector("input") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("resultados-2026");

    act(() => escribir(input, "ab"));
    expect(todo()).toContain('Al menos 3 letras o números, por ejemplo "resultados-2026".');
    expect(input.getAttribute("aria-invalid")).toBe("true");

    act(() => escribir(input, "resultados-2026"));
    await act(async () => { vi.advanceTimersByTime(ESPERA_DEL_NOMBRE_MS + 10); });
    await act(async () => { await Promise.resolve(); });
    expect(api.apiTableroEnlaceNombre).toHaveBeenLastCalledWith("resultados-2026");
    expect(todo()).toContain("resultados-2026-k3f9qa.equipo.workers.dev");
    expect(input.getAttribute("aria-invalid")).toBeNull();
  });

  it("la causa de R si el nombre no vale", async () => {
    vi.mocked(api.apiTableroEnlaceNombre).mockResolvedValue({ nombre: null, valido: false, motivo: "El nombre tiene 41 caracteres y el máximo es 40.", ocupadoPor: null, url: null });
    act(() => usePublicacionStore.setState({ cargaDeConexion: "listo", conexion: CONECTADA, destino: "enlace" }));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    act(() => usePublicacionStore.setState((s) => ({ nombre: { ...s.nombre, escrito: "abc" } })));
    await act(async () => { await usePublicacionStore.getState().consultarNombre("abc"); });
    expect(todo()).toContain("El nombre tiene 41 caracteres y el máximo es 40.");
  });

  it("si el tablero ya tiene enlace, avisa el reemplazo y deja publicar con otro nombre", () => {
    const actual: api.PropuestaDeNombre = { nombre: "resultados-2026-k3f9qa", valido: true, motivo: null, ocupadoPor: "este_tablero", url: "https://resultados-2026-k3f9qa.equipo.workers.dev" };
    act(() => usePublicacionStore.setState((s) => ({ cargaDeConexion: "listo", conexion: CONECTADA, destino: "enlace", nombre: { ...s.nombre, actual } })));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    expect(todo()).toContain("Se reemplazará el contenido de resultados-2026-k3f9qa.equipo.workers.dev. El enlace no cambia.");
    expect(document.body.querySelector("input")).toBeNull();
    act(() => boton("Publicar con otro nombre")?.click());
    expect(document.body.querySelector("input")).not.toBeNull();
    expect(todo()).not.toContain("Se reemplazará");
  });
});

describe("Diálogo de publicar con enlace", () => {
  it("Publicar con enlace exige un nombre válido y lo publica con reemplazar según el registro", () => {
    const actual: api.PropuestaDeNombre = { nombre: "resultados-2026-k3f9qa", valido: true, motivo: null, ocupadoPor: "este_tablero", url: null };
    act(() => usePublicacionStore.setState((s) => ({ resumen, cargaDeConexion: "listo", conexion: CONECTADA, destino: "enlace", dialogo: "revision", nombre: { ...s.nombre, actual } })));
    const { onPublicarEnlace } = dialogo();
    act(() => boton("Publicar")?.click());
    expect(onPublicarEnlace).toHaveBeenCalledWith("resultados-2026-k3f9qa", true);
    act(() => usePublicacionStore.getState().publicarConOtroNombre());
    expect(boton("Publicar")?.disabled).toBe(true);
  });

  it("publicando con enlace muestra Subida con sus archivos y Activación del enlace", () => {
    act(() => usePublicacionStore.setState({ resumen, dialogo: "armando", destinoEnCurso: "enlace", avance: { etapa: "subir", hechos: 312, total: 1024 } }));
    dialogo({ gen: generacion(vi.fn()) });
    const texto = todo();
    expect(texto).toContain("Subida");
    expect(texto).toContain("312 de 1,024 archivos");
    expect(texto).toContain("Activación del enlace");
    expect(texto).toContain("66 %");
    expect(boton("Cancelar")?.disabled).toBe(false);
    act(() => usePublicacionStore.setState({ avance: { etapa: "activar", hechos: null, total: null } }));
    expect(boton("Cancelar")?.disabled).toBe(true);
  });

  it("el zip no muestra las etapas del enlace", () => {
    act(() => usePublicacionStore.setState({ resumen, dialogo: "armando", destinoEnCurso: "zip", avance: { etapa: "cifras", hechos: 1, total: 2 } }));
    dialogo({ gen: generacion(vi.fn()) });
    expect(todo()).not.toContain("Subida");
  });

  it("resultado con la dirección, Copiar enlace, Abrir y el aviso si no respondió", () => {
    act(() => usePublicacionStore.setState({
      resumen, dialogo: "resultado", destinoEnCurso: "enlace",
      ultimo: {
        id: "f1", titulo: "Encuesta", fecha: "2026-11-23T15:00:00Z", paginas: 2, bloques: 11, combinaciones: 3,
        archivo: { fileId: "f1", nombre: "tablero.zip", formato: "zip" },
        enlace: { nombre: "resultados-2026-k3f9qa", url: "https://resultados-2026-k3f9qa.equipo.workers.dev", comprobado: false, aviso: "El enlace puede tardar unos minutos en responder.", archivos: 1024, pesoBytes: 1, publicadoEn: null },
      },
    }));
    dialogo();
    const texto = todo();
    expect(texto).toContain("Tablero publicado");
    expect(texto).toContain("resultados-2026-k3f9qa.equipo.workers.dev");
    expect(boton("Copiar enlace")).toBeDefined();
    expect(boton("Abrir")).toBeDefined();
    expect(texto).toContain("El enlace puede tardar unos minutos en responder.");
  });

  describe("cada fallo con su texto y su acción", () => {
    const fallar = (codigo: string, causa = "") => {
      act(() => usePublicacionStore.setState({ resumen, dialogo: "error", destinoEnCurso: "enlace", nombreEnCurso: "resultados-2026-k3f9qa", reemplazarEnCurso: false, avance: { etapa: "subir", hechos: 3, total: 9 }, fallo: { codigo, causa } }));
    };

    it("armado del paquete: su causa y Volver a la revisión", () => {
      fallar("E_TABLERO_PAQUETE_PII");
      dialogo();
      expect(todo()).toContain("Un texto del tablero parece un dato personal");
      act(() => boton("Volver a la revisión")?.click());
      expect(usePublicacionStore.getState().dialogo).toBe("revision");
    });

    it("credencial: el texto del código y Abrir Cuentas conectadas", () => {
      fallar("E_CLOUDFLARE_TOKEN", "texto del motor");
      const { onAbrirConexiones } = dialogo();
      expect(todo()).toContain("Cloudflare rechazó el token: revisa que siga activo y que tenga el permiso Workers Scripts: Edit sobre la cuenta.");
      act(() => boton("Abrir Cuentas conectadas")?.click());
      expect(onAbrirConexiones).toHaveBeenCalled();
    });

    it("nombre ocupado: la causa y Corregir el nombre, que vuelve a la revisión con el campo vacío", () => {
      fallar("E_CLOUDFLARE_NOMBRE_OCUPADO", "Ya hay un Worker llamado \"resultados-2026-k3f9qa\" en la cuenta y no es de este tablero: pide otro nombre.");
      dialogo();
      expect(todo()).toContain("no es de este tablero: pide otro nombre.");
      act(() => boton("Corregir el nombre")?.click());
      expect(usePublicacionStore.getState().dialogo).toBe("revision");
      expect(usePublicacionStore.getState().nombre).toMatchObject({ otro: true, escrito: "" });
    });

    it("subida: el enlace anterior sigue igual y Reintentar repite con el mismo nombre", () => {
      fallar("E_CLOUDFLARE_SUBIDA");
      const { onPublicarEnlace } = dialogo();
      expect(todo()).toContain("No se pudo subir el tablero; el enlace anterior sigue igual.");
      act(() => boton("Reintentar")?.click());
      expect(onPublicarEnlace).toHaveBeenCalledWith("resultados-2026-k3f9qa", false);
    });

    it("activación: Reintentar activación reemplaza el enlace ya subido", () => {
      fallar("E_CLOUDFLARE_ACTIVACION");
      const { onPublicarEnlace } = dialogo();
      expect(todo()).toContain("El tablero se subió pero el enlace no quedó activo.");
      act(() => boton("Reintentar activación")?.click());
      expect(onPublicarEnlace).toHaveBeenCalledWith("resultados-2026-k3f9qa", true);
    });

    it("cancelado antes de activar: no cambió nada en el enlace", () => {
      act(() => usePublicacionStore.setState({ resumen, dialogo: "cancelado", destinoEnCurso: "enlace", avance: { etapa: "subir", hechos: 3, total: 9 } }));
      dialogo();
      expect(todo()).toContain("Publicación cancelada; no cambió nada en el enlace.");
    });
  });
});

describe("Publicados, enlaces públicos", () => {
  const enlace = (extra: Partial<api.EnlacePublicado> = {}): api.EnlacePublicado => ({
    nombre: "resultados-2026-k3f9qa", url: "https://resultados-2026-k3f9qa.equipo.workers.dev", publicadoEn: "2026-10-07T10:00:00Z",
    modificadoEn: null, revisionPublicada: 4, revisionActual: 6, desactualizado: true, pesoBytes: 1000, archivos: 40, enLaCuenta: true, enEsteProyecto: true,
    ...extra,
  });

  it("sin credencial lo dice, ofrece Abrir Cuentas conectadas y apaga Reemplazar y Retirar", () => {
    act(() => usePublicacionStore.setState({ cargaDeEnlaces: "listo", enlaces: { cuenta: null, enlaces: [enlace({ enLaCuenta: null })], avisos: [{ codigo: "sin_credencial", mensaje: null, code: null }] } }));
    const abrir = vi.fn();
    montar(<TablaDeEnlaces onAbrirConexiones={abrir} />);
    expect(todo()).toContain("Falta conectar Cloudflare en Ajustes, Cuentas conectadas: la lista sale del registro del proyecto y no se puede reemplazar ni retirar.");
    expect(boton("Retirar")?.disabled).toBe(true);
    expect(boton("Reemplazar")?.disabled).toBe(true);
    act(() => boton("Abrir Cuentas conectadas")?.click());
    expect(abrir).toHaveBeenCalled();
  });

  it("sin credencial y sin enlaces, un solo vacío con la causa y Abrir Cuentas conectadas, sin la banda", () => {
    act(() => usePublicacionStore.setState({ cargaDeEnlaces: "listo", enlaces: { cuenta: null, enlaces: [], avisos: [{ codigo: "sin_credencial", mensaje: null, code: null }] } }));
    const abrir = vi.fn();
    montar(<TablaDeEnlaces onAbrirConexiones={abrir} />);
    expect(todo()).toContain("Ningún enlace público");
    expect(todo()).toContain("Para publicar un enlace falta conectar Cloudflare en Ajustes, Cuentas conectadas.");
    expect(document.querySelector(".tablero-publicacion-enlaces .pulso-alert, .tablero-publicacion-enlaces [role=alert]")).toBeNull();
    act(() => boton("Abrir Cuentas conectadas")?.click());
    expect(abrir).toHaveBeenCalled();
  });

  it("cuenta no disponible: su causa y Reintentar", () => {
    vi.mocked(api.apiTableroEnlaces).mockResolvedValue({ cuenta: null, enlaces: [], avisos: [] });
    act(() => usePublicacionStore.setState({ cargaDeEnlaces: "listo", enlaces: { cuenta: null, enlaces: [], avisos: [{ codigo: "cuenta_no_disponible", mensaje: "No hubo respuesta de Cloudflare", code: "E_CLOUDFLARE_RED" }] } }));
    montar(<TablaDeEnlaces onAbrirConexiones={vi.fn()} />);
    expect(todo()).toContain("No se pudo consultar la cuenta de Cloudflare: No hubo respuesta de Cloudflare. La lista sale del registro del proyecto.");
    expect(todo()).toContain("Ningún enlace público");
    act(() => boton("Reintentar")?.click());
    expect(api.apiTableroEnlaces).toHaveBeenCalled();
  });

  it("muestra el enlace, la fecha, En línea desde y el aviso de desactualizado", () => {
    act(() => usePublicacionStore.setState({ cargaDeEnlaces: "listo", enlaces: { cuenta: { subdominio: "equipo" }, enlaces: [enlace(), enlace({ nombre: "otro-tablero-a1b2c3", url: "https://otro-tablero-a1b2c3.equipo.workers.dev", desactualizado: false })], avisos: [] } }));
    montar(<TablaDeEnlaces onAbrirConexiones={vi.fn()} />);
    const texto = todo();
    expect(texto).toContain("resultados-2026-k3f9qa.equipo.workers.dev");
    expect(texto).toContain("En línea desde");
    expect(texto).toMatch(/hace \d+ días/);
    expect(texto.match(/El tablero cambió después de publicarse/g)).toHaveLength(1);
    expect(document.body.querySelectorAll('button[aria-label="Copiar enlace"]').length).toBe(2);
    expect(document.body.querySelectorAll('button[aria-label="Abrir enlace"]').length).toBe(2);
  });

  it("Retirar pide confirmación con la dirección; cancelar no borra y confirmar sí", async () => {
    vi.mocked(api.apiTableroEnlaceRetirar).mockResolvedValue({ retirado: "resultados-2026-k3f9qa", yaNoEstaba: false });
    vi.mocked(api.apiTableroEnlaces).mockResolvedValue({ cuenta: { subdominio: "equipo" }, enlaces: [], avisos: [] });
    act(() => usePublicacionStore.setState({ cargaDeEnlaces: "listo", enlaces: { cuenta: { subdominio: "equipo" }, enlaces: [enlace()], avisos: [] } }));
    montar(<TablaDeEnlaces onAbrirConexiones={vi.fn()} />);
    act(() => boton("Retirar")?.click());
    expect(todo()).toContain("Se borrará resultados-2026-k3f9qa.equipo.workers.dev de Cloudflare. Quien tenga el enlace dejará de ver el tablero. No se puede deshacer.");
    act(() => boton("Cancelar")?.click());
    expect(api.apiTableroEnlaceRetirar).not.toHaveBeenCalled();

    act(() => boton("Retirar")?.click());
    const confirmar = [...document.body.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent?.trim() === "Retirar") as HTMLButtonElement;
    await act(async () => { confirmar.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.apiTableroEnlaceRetirar).toHaveBeenCalledWith("resultados-2026-k3f9qa");
    expect(todo()).toContain("Ningún enlace público");
  });
});
