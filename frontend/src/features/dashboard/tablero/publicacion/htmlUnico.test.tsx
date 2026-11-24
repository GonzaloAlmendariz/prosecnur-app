// @vitest-environment happy-dom
/**
 * Archivo HTML único en Publicación montado con respuestas en memoria (contrato del HTML único, 5): la tercera opción
 * del destino con su peso, apagada con su causa sin página de lectura, el aviso de tamaño con "Cambiar a zip", el
 * avance con "Archivo HTML", el resultado con doble clic y su aviso, la fila de Destino en Paquete con su chip, la
 * columna Formato de Publicados y el destino que no se pierde al leer la conexión o el resumen.
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as cloudflare from "../../../../api/publicacionCloudflare";
import * as tableroApi from "../../../../api/dashboardTablero";
import type { Generacion } from "../../../../components/entregables/useGeneracion";
import { normalizarResumenDelPaquete, tableroVacio } from "../modelo/normalizar";
import type { Tablero } from "../modelo/tipos";
import { DestinoDeEnlace } from "./DestinoDeEnlace";
import { DialogoPublicar } from "./DialogoPublicar";
import { PestanaPaquete } from "./PestanaPaquete";
import { PestanaPublicados } from "./PestanaPublicados";
import { TEXTO_HTML_SIN_VISOR } from "./modeloPublicacion";
import { usePublicacionStore, type Publicado } from "./usePublicacionStore";

vi.mock("../../../../api/publicacionCloudflare", async (original) => ({
  ...(await original<typeof import("../../../../api/publicacionCloudflare")>()),
  apiTableroEnlaceNombre: vi.fn(),
  apiTableroEnlaces: vi.fn(),
  apiCloudflareConexion: vi.fn(),
}));
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroPaqueteResumen: vi.fn(),
}));

const MB = 1024 * 1024;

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
  vi.clearAllMocks();
});

const montar = (n: ReactNode) => act(() => raiz.render(<MemoryRouter>{n}</MemoryRouter>));
const todo = () => document.body.textContent ?? "";
const boton = (texto: string) => [...document.body.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;
const radio = (texto: string) => [...document.body.querySelectorAll('[role="radio"]')].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;

const HTML_NORMAL = { disponible: true, peso_estimado_bytes: 665959, partes: { visor: 641951, cifras: 24008, imagenes: 0, mapas: 0 }, imagenes: 0, umbral_aviso_bytes: 10485760, nivel: "normal", imagenes_sin_archivo: 0 };
const HTML_PESADO = { disponible: true, peso_estimado_bytes: 12.4 * MB, partes: { visor: 0.6 * MB, cifras: 6.7 * MB, imagenes: 5.1 * MB, mapas: 0 }, imagenes: 6, umbral_aviso_bytes: 10485760, nivel: "aviso", imagenes_sin_archivo: 0 };

const resumen = (html: unknown = HTML_NORMAL, extra: Record<string, unknown> = {}) =>
  normalizarResumenDelPaquete({
    paginas: 4, bloques: 11, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 241, tope: 1000, pasa_tope: false,
    archivos_de_datos: 8, archivos_js: 10, peso_estimado_bytes: 78643, segundos_estimados: 3,
    viaja: { paginas: 4, bloques: 11, recorridos: 0, pasos: 0, imagenes: 6, geo: false, visor: true },
    efecto: { modo: "aviso", grupos: 240, umbral: 30, base_pequena: 0, sin_casos: 0 },
    recorridos: { total: 0, recorridos: [] }, omitidos: [], html,
    ...extra,
  });

const generacion = (cancelar?: () => void): Generacion => ({
  estado: cancelar ? { fase: "en_curso", titulo: "Tablero publicado", cancelar } : { fase: "inactiva" },
  ejecutar: vi.fn(),
  seguirJob: vi.fn(),
  cerrar: vi.fn(),
});

const dialogo = (gen: Generacion = generacion()) => {
  const onPublicar = vi.fn();
  montar(<DialogoPublicar generacion={gen} laminas={[]} onIrARecorridos={vi.fn()} onPublicar={onPublicar} onPublicarEnlace={vi.fn()} onAbrirConexiones={vi.fn()} />);
  return onPublicar;
};

const tablero: Tablero = {
  ...tableroVacio(),
  identidad: { ...tableroVacio().identidad, titulo: "Encuesta" },
  paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [] }],
};

describe("Destino en la revisión, archivo HTML único", () => {
  it("tres opciones; el HTML se elige y dice dónde queda y cuánto pesa, sin aviso bajo el umbral", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen() }));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    expect([...document.body.querySelectorAll('[role="radio"]')].map((r) => r.textContent?.trim())).toEqual(["Carpeta o zip", "Archivo HTML único", "Enlace público"]);
    expect(radio("Archivo HTML único")?.disabled).toBe(false);
    act(() => radio("Archivo HTML único")?.click());
    expect(usePublicacionStore.getState().destino).toBe("html");
    expect(todo()).toContain("Junto al proyecto, unos 650 KB");
    expect(boton("Cambiar a zip")).toBeUndefined();
  });

  it("sobre el umbral, el aviso de tamaño con su causa; Cambiar a zip cambia el destino", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(HTML_PESADO), destino: "html" }));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    expect(todo()).toContain("El archivo pesará unos 12 MB, sobre todo por las cifras de 240 combinaciones de filtros en 4 páginas y por 6 imágenes (5.1 MB). Con ese tamaño tarda más en descargarse y en abrirse; el zip pesa menos. Puedes armar el archivo HTML igual.");
    act(() => boton("Cambiar a zip")?.click());
    expect(usePublicacionStore.getState().destino).toBe("zip");
    expect(todo()).not.toContain("El archivo pesará");
  });

  it("sin página de lectura, la opción se apaga con su causa", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen({ ...HTML_NORMAL, disponible: false }) }));
    montar(<DestinoDeEnlace onAbrirConexiones={vi.fn()} />);
    expect(radio("Archivo HTML único")?.disabled).toBe(true);
    expect(todo()).toContain(TEXTO_HTML_SIN_VISOR);
  });
});

describe("Diálogo de publicar con el archivo HTML único", () => {
  it("Publicar arma el HTML, y el aviso de tamaño no apaga Publicar", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(HTML_PESADO), dialogo: "revision", destino: "html" }));
    const onPublicar = dialogo();
    expect(boton("Publicar")?.disabled).toBe(false);
    act(() => boton("Publicar")?.click());
    expect(onPublicar).toHaveBeenCalledWith("html");
  });

  it("el avance cambia Compresión por Archivo HTML", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(), dialogo: "armando", destinoEnCurso: "html", avance: { etapa: "html", hechos: null, total: null } }));
    dialogo(generacion(vi.fn()));
    expect(todo()).toContain("Archivo HTML");
    expect(todo()).not.toContain("Compresión");
    expect(todo()).toContain("95 %");
  });

  const ultimo = (extra: Partial<Publicado> = {}): Publicado => ({
    id: "f1", titulo: "Encuesta", fecha: "2026-11-24T15:00:00Z", paginas: 4, bloques: 11, combinaciones: 240, conVisor: true,
    archivo: { fileId: "f1", nombre: "Encuesta_Tablero_HTML_24_11_26.html", formato: "html" }, formato: "html",
    ...extra,
  });

  it("resultado: se abre con doble clic; sin aviso bajo el umbral", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(), dialogo: "resultado", destinoEnCurso: "html", ultimo: ultimo({ html: { peso_bytes: 667785, nivel: "normal", umbral_aviso_bytes: 10485760, partes: { visor: 642006, cifras: 25779, imagenes: 0, mapas: 0 }, imagenes: 0 } }) }));
    dialogo();
    // Desde la vista previa de Drive el archivo no se abre: quien lo recibe por un enlace lo descarga antes.
    expect(todo()).toContain(
      "4 páginas, 11 bloques y 240 combinaciones de filtros. El archivo se abre con doble clic, sin servidor ni conexión. Quien lo reciba por un enlace tiene que descargarlo antes de abrirlo.",
    );
    expect(todo()).not.toContain("index.html");
    expect(todo()).not.toContain("El zip pesa menos");
  });

  it("resultado del zip: index.html abre el tablero y no pide descargar antes de abrir", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(), dialogo: "resultado", destinoEnCurso: "zip", ultimo: ultimo({ formato: "zip", archivo: { fileId: "f1", nombre: "Encuesta_Tablero_24_11_26.zip", formato: "zip" } }) }));
    dialogo();
    expect(todo()).toContain("En el zip, index.html abre el tablero sin servidor.");
    expect(todo()).not.toContain("descargarlo antes de abrirlo");
  });

  it("resultado sobre el umbral: el peso real y su causa", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(), dialogo: "resultado", destinoEnCurso: "html", ultimo: ultimo({ html: { peso_bytes: 11 * MB, nivel: "aviso", umbral_aviso_bytes: 10485760, partes: { visor: 0.6 * MB, cifras: 10.4 * MB, imagenes: 0, mapas: 0 }, imagenes: 0 } }) }));
    dialogo();
    expect(todo()).toContain("El archivo pesa 11 MB, sobre todo por las cifras de 240 combinaciones de filtros en 4 páginas. El zip pesa menos.");
  });

  it("un fallo del HTML se reintenta en el mismo formato", () => {
    act(() => usePublicacionStore.setState({ resumen: resumen(), dialogo: "error", destinoEnCurso: "html", avance: { etapa: "html", hechos: null, total: null }, fallo: { codigo: "E_TABLERO_HTML_VISOR", causa: "crudo" } }));
    const onPublicar = dialogo();
    expect(todo()).toContain("La página de lectura de esta instalación no se puede incluir en un solo archivo. Publica como carpeta o zip.");
    act(() => boton("Reintentar")?.click());
    expect(onPublicar).toHaveBeenCalledWith("html");
  });
});

describe("Paquete y Publicados", () => {
  const paquete = (r: ReturnType<typeof resumen>) =>
    montar(<PestanaPaquete tablero={tablero} fuente={null} resumen={r} rotulo={(v) => v} laminas={[]} onIrA={vi.fn()} />);
  const filaHtml = () => document.body.querySelector('[data-destino="html"]');

  it("la fila Archivo HTML único con su peso y Disponible, o el chip del umbral", () => {
    paquete(resumen());
    expect(filaHtml()?.textContent).toContain("Archivo HTML único");
    expect(filaHtml()?.textContent).toContain("Junto al proyecto, unos 650 KB");
    expect(filaHtml()?.textContent).toContain("Disponible");
    paquete(resumen(HTML_PESADO));
    expect(filaHtml()?.textContent).toContain("Más de 10 MB");
    expect(filaHtml()?.textContent).not.toContain("Disponible");
  });

  it("sin página de lectura, la fila dice su causa y no ofrece el chip", () => {
    paquete(resumen({ ...HTML_NORMAL, disponible: false }));
    expect(filaHtml()?.getAttribute("data-pendiente")).toBe("si");
    expect(filaHtml()?.textContent).toContain(TEXTO_HTML_SIN_VISOR);
    expect(filaHtml()?.textContent).not.toContain("Disponible");
  });

  it("Publicados dice el formato de cada paquete; sin el dato, Zip", () => {
    const base = { titulo: "Encuesta", fecha: "2026-11-24T15:00:00Z", paginas: 1, bloques: 1, combinaciones: 0 };
    const publicados: Publicado[] = [
      { ...base, id: "h", archivo: { fileId: "h", nombre: "a.html", formato: "html" }, formato: "html" },
      { ...base, id: "z", archivo: { fileId: "z", nombre: "a.zip", formato: "zip" } },
    ];
    montar(<PestanaPublicados publicados={publicados} onIrAPaquete={vi.fn()} onAbrirConexiones={vi.fn()} />);
    expect(todo()).toContain("Paquetes de esta sesión");
    expect(todo()).toContain("Formato");
    expect(todo()).toContain("HTML único");
    expect(todo()).toContain("Zip");
  });
});

describe("el destino elegido", () => {
  it("leer la conexión sin Cloudflare no quita el archivo HTML; solo el enlace vuelve al zip", async () => {
    vi.mocked(cloudflare.apiCloudflareConexion).mockResolvedValue({ tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null });
    act(() => usePublicacionStore.setState({ destino: "html" }));
    await act(() => usePublicacionStore.getState().cargarConexion());
    expect(usePublicacionStore.getState().destino).toBe("html");
    act(() => usePublicacionStore.setState({ destino: "enlace" }));
    await act(() => usePublicacionStore.getState().cargarConexion());
    expect(usePublicacionStore.getState().destino).toBe("zip");
  });

  it("un resumen sin HTML posible devuelve el destino al zip", async () => {
    vi.mocked(tableroApi.apiTableroPaqueteResumen).mockResolvedValue(resumen({ ...HTML_NORMAL, disponible: false }));
    act(() => usePublicacionStore.setState({ destino: "html" }));
    await act(() => usePublicacionStore.getState().cargarResumen());
    expect(usePublicacionStore.getState().destino).toBe("zip");
    vi.mocked(tableroApi.apiTableroPaqueteResumen).mockResolvedValue(resumen());
    act(() => usePublicacionStore.setState({ destino: "html" }));
    await act(() => usePublicacionStore.getState().cargarResumen());
    expect(usePublicacionStore.getState().destino).toBe("html");
  });
});
