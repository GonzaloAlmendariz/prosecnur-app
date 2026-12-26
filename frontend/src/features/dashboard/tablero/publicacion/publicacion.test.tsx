// @vitest-environment happy-dom
/**
 * Publicación montada con un resumen previo en memoria: lo que muestra antes de publicar, el destino previsto sin
 * botón, el bloqueo por recorridos con su lista y el enlace, el vacío de un tablero sin bloques, la revisión antes
 * de publicar y Publicados vacío con su salida. "Publicar" vive en la barra del módulo (`BotonPublicar`).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarResumenDelPaquete, tableroVacio } from "../modelo/normalizar";
import type { Recorrido, Tablero } from "../modelo/tipos";
import { laminasConAvisos } from "./AvisosDeRecorridos";
import { BotonPublicar } from "./BotonPublicar";
import { Revision } from "./DialogoPublicar";
import { usePublicacionStore } from "./usePublicacionStore";
import { PestanaPaquete } from "./PestanaPaquete";
import { PestanaPublicados } from "./PestanaPublicados";

let raiz: Root;
let nodo: HTMLDivElement;
beforeEach(() => {
  nodo = document.createElement("div");
  document.body.appendChild(nodo);
  raiz = createRoot(nodo);
});
afterEach(() => {
  act(() => raiz.unmount());
  nodo.remove();
  usePublicacionStore.getState().reiniciar();
});

const resumen = (extra: Record<string, unknown> = {}) =>
  normalizarResumenDelPaquete({
    paginas: 2, bloques: 11, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 4, tope: 1000, pasa_tope: false,
    archivos_de_datos: 8, archivos_js: 10, peso_estimado_bytes: 78643, segundos_estimados: 3,
    viaja: { paginas: 2, bloques: 11, recorridos: 0, pasos: 0, imagenes: 1, geo: true, visor: true },
    efecto: { modo: "aviso", grupos: 3, umbral: 30, base_pequena: 1, sin_casos: 0 },
    recorridos: { total: 0, recorridos: [] }, omitidos: [],
    ...extra,
  });

const tablero: Tablero = {
  ...tableroVacio(),
  identidad: { ...tableroVacio().identidad, titulo: "Encuesta" },
  cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} },
  rotulos: { default: { sexo: "Sexo" } },
  paginas: [
    { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [] },
    { id: "p2", nombre: "Sobre el estudio", icono: "", base_datos: null, filtro: null, bloques: [] },
  ],
  // Solo cuentan el nombre del recorrido y el orden de sus láminas.
  recorridos: [{ id: "r1", nombre: "Resultados", pasos: [{ id: "s1" }] } as unknown as Recorrido],
};

/** Monta la pestaña y, como la barra del módulo, el botón Publicar que lee el mismo resumen del store. */
const montar = (r = resumen(), onIrA = vi.fn()) => {
  const rotulo = (v: string) => tablero.rotulos.default?.[v] ?? v;
  act(() => {
    usePublicacionStore.setState({ resumen: r, cargaDelResumen: "listo" });
    raiz.render(
      <>
        <BotonPublicar />
        <PestanaPaquete tablero={tablero} fuente={null} resumen={r} rotulo={rotulo} laminas={laminasConAvisos(r.recorridos.cuerpo, tablero, rotulo)} onIrA={onIrA} />
      </>,
    );
  });
  return { onIrA };
};

const boton = (texto: string) => [...nodo.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;

describe("Publicación > Paquete sin la base fijada", () => {
  it("dice que falta fijar la base en vez de mostrar ceros (R16)", () => {
    const r = resumen({ estados: 0, peso_estimado_bytes: 0, segundos_estimados: 0, efecto: null, bases: { usadas: ["default", "crianza"], sin_fijar: true, faltantes: [], predeterminada: null } });
    montar(r);
    const texto = nodo.textContent ?? "";
    expect(texto.match(/Sin calcular/g)).toHaveLength(2);
    expect(texto).toContain("Se calcula al fijar la base del tablero");
    expect(texto).not.toContain("0 B");
  });
});

describe("Publicación > Paquete", () => {
  it("muestra el contenido, el efecto en el estudio y el destino previsto sin botón", () => {
    montar();
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("Contenido");
    expect(texto).toContain("Panorama");
    expect(texto).toContain("77 KB");
    expect(texto).toContain("Efecto en el estudio");
    expect(texto).toContain("1 de 3 combinaciones de filtros tiene base pequeña");
    expect(texto).toContain("Enlace público");
    // Mientras no se sabe la conexión, lo dice; el destino se elige en la revisión.
    expect(texto).toContain("Leyendo la conexión con Cloudflare");
    // El enlace público no tiene botón: la única acción es Publicar, que abre la revisión.
    expect(boton("Enlace público")).toBeUndefined();
    // Fuera de Recorridos, cuyos renglones publican cada recorrido aparte, la única acción es Publicar.
    const enRecorridos = nodo.querySelectorAll(".tablero-publicacion-recorrido-acciones button").length;
    expect(nodo.querySelectorAll("button").length - enRecorridos).toBe(1);
    act(() => boton("Publicar")?.click());
    expect(usePublicacionStore.getState().dialogo).toBe("revision");
  });

  it("combinaciones de filtros dice la misma cifra en el alcance y en el efecto, y su tarjeta sale una sola vez", () => {
    // estados = 4 cuenta la vista sin filtro; las combinaciones con filtro son 3 en toda la pestaña.
    montar();
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("Combinaciones de filtros3");
    // "Efecto en el estudio" ya la cuenta: Contenido no la repite y queda con cuatro tarjetas.
    expect([...nodo.querySelectorAll(".pulso-cifra-tarjeta dt")].filter((d) => d.textContent === "Combinaciones de filtros")).toHaveLength(1);
    expect(nodo.querySelector('[data-qa-geometry-group="tablero/publicacion/contenido"]')?.querySelectorAll(".pulso-cifra-tarjeta")).toHaveLength(4);
    expect(texto).toContain("Porcentajes del estudio completo y de 3 combinaciones de filtros");
    expect(texto).not.toMatch(/\b4 combinaciones/);
  });

  it("lo que viaja no anuncia recorridos: el dashboard publicado no los lleva (dos entregables, 2026-12-18)", () => {
    montar(resumen({ viaja: { paginas: 2, bloques: 11, recorridos: 1, pasos: 26, imagenes: 1, geo: true, visor: true } }));
    expect(nodo.textContent).not.toContain("1 recorrido con 26 escenas");
    expect(nodo.textContent).toContain("Los recorridos, que se publican aparte");
  });

  it("no anuncia el visor entre lo que viaja: es un asunto de la instalación, no del tablero", () => {
    montar(resumen({ viaja: { paginas: 2, bloques: 11, recorridos: 0, pasos: 0, imagenes: 1, geo: true, visor: false } }));
    expect(nodo.textContent).not.toMatch(/visor|compilado/i);
  });

  it("sin filtros, el efecto en el estudio lo dice en una línea y no publica ceros", () => {
    montar(resumen({ filtros: { variables: [], cruzar_dos: false }, estados: 1, efecto: { modo: "aviso", grupos: 0, umbral: 30, base_pequena: 0, sin_casos: 0 } }));
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("El tablero no declara filtros: cada cifra es del estudio completo.");
    expect(texto).not.toMatch(/Combinaciones con base pequeña|Sin casos|No muestran cifras/);
    expect(texto).toContain("Porcentajes del estudio completo, con la base de cada cifra");
  });

  it("un tablero sin bloques muestra su vacío, sin buenas noticias sobre cero, y no deja publicar", () => {
    const vacio = resumen({ paginas: 1, bloques: 0, estados: 1, peso_estimado_bytes: 0, efecto: null, filtros: { variables: [], cruzar_dos: false } });
    const { onIrA } = montar(vacio);
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("Tablero sin bloques");
    expect(texto).not.toMatch(/Se publica|0 combinaciones|0 KB|El tablero no tiene páginas|Contenido/);
    expect(boton("Publicar")?.disabled).toBe(true);
    act(() => boton("Ir al Dashboard")?.click());
    expect(onIrA).toHaveBeenCalledWith("diseno");
  });

  it("un recorrido con láminas rotas bloquea Publicar, las lista y lleva a Recorridos", () => {
    const r = resumen({ recorridos: { total: 1, recorridos: [{ recorrido: "r1", pasos: [{ paso: "s1", avisos: [{ codigo: "imagen_no_existe", campo: "imagen" }] }] }] } });
    const { onIrA } = montar(r);
    expect(boton("Publicar")?.disabled).toBe(true);
    // Los pasos de un recorrido son escenas, como en Recorridos y en el visor (QA desde el disco, 2026-11-24, defecto 6).
    expect(nodo.textContent).toContain("Resultados, escena 1");
    expect(nodo.textContent).not.toContain("Resultados, lámina");
    expect(nodo.textContent).toContain("La imagen de la escena ya no está en el proyecto.");
    act(() => boton("Ir a Recorridos")?.click());
    expect(onIrA).toHaveBeenCalledWith("recorridos");
  });

  it("sobre el tope dice cuántas combinaciones serían y no deja publicar", () => {
    montar(resumen({ estados: 1240, pasa_tope: true }));
    expect(boton("Publicar")?.disabled).toBe(true);
    expect(nodo.textContent).toContain("El tablero tendría 1,239 combinaciones de filtros y el máximo es 999.");
  });
});

describe("Publicación > Paquete, destino Enlace público", () => {
  it("sin conexión dice la causa y abre Conexiones; conectado dice el subdominio de la cuenta", () => {
    const r = resumen();
    const abrir = vi.fn();
    const rotulo = (v: string) => v;
    act(() => {
      usePublicacionStore.setState({ resumen: r, cargaDelResumen: "listo", cargaDeConexion: "listo", conexion: { tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null } });
      raiz.render(<PestanaPaquete tablero={tablero} fuente={null} resumen={r} rotulo={rotulo} laminas={[]} onIrA={vi.fn()} onAbrirConexiones={abrir} />);
    });
    expect(nodo.textContent).toContain("Falta conectar Cloudflare en Ajustes");
    act(() => boton("Abrir Cuentas conectadas")?.click());
    expect(abrir).toHaveBeenCalled();
    act(() => usePublicacionStore.setState({ conexion: { tieneToken: true, tokenEnmascarado: "xxxx...yyyyyy", cuenta: "0123456789abcdef0123456789abcdef", subdominio: "equipo" } }));
    expect(nodo.textContent).toContain("En equipo.workers.dev");
    expect(boton("Abrir Cuentas conectadas")).toBeUndefined();
  });
});

describe("Revisión antes de publicar", () => {
  it("dice el destino elegido y la misma cifra de combinaciones que la pestaña", () => {
    act(() => raiz.render(<Revision resumen={resumen()} />));
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("Destino");
    expect(texto).toContain("Carpeta o zip, junto al proyecto");
    expect(texto).toContain("3Combinaciones de filtros");
    expect(texto).not.toMatch(/visor/i);
  });

  it("sin el visor en la instalación, lo dice aquí y en llano", () => {
    act(() => raiz.render(<Revision resumen={resumen({ viaja: { paginas: 2, bloques: 11, recorridos: 0, pasos: 0, imagenes: 1, geo: true, visor: false } })} />));
    expect(nodo.textContent).toContain("El zip llevará los datos del tablero, sin la página que los abre: esta instalación no la incluye.");
  });
});

describe("Publicación > Publicados", () => {
  it("mientras lee la carpeta no dice cuántos hay ni que son de esta sesión", () => {
    act(() => usePublicacionStore.setState({ cargaDePublicados: "cargando" }));
    act(() => raiz.render(<PestanaPublicados publicados={[]} onIrAPaquete={vi.fn()} onAbrirConexiones={vi.fn()} />));
    expect(nodo.textContent).toContain("Leyendo los paquetes publicados");
    expect(nodo.textContent).not.toContain("esta sesión");
    act(() => usePublicacionStore.setState({ cargaDePublicados: "listo", alcanceDePublicados: "proyecto" }));
    expect(nodo.textContent).toContain("Ningún paquete en el proyecto");
    act(() => usePublicacionStore.getState().reiniciar());
  });

  it("vacío declarado con la salida a Paquete", () => {
    const ir = vi.fn();
    act(() => raiz.render(<PestanaPublicados publicados={[]} onIrAPaquete={ir} onAbrirConexiones={vi.fn()} />));
    expect(nodo.textContent).toContain("Ningún paquete en esta sesión");
    act(() => boton("Ir a Paquete")?.click());
    expect(ir).toHaveBeenCalled();
  });

  it("con un filtro a la vez, la revisión dice cuánto costaría combinar dos", () => {
    const filas = (r: ReturnType<typeof resumen>) => {
      act(() => raiz.render(<Revision resumen={r} />));
      return nodo.querySelector('[data-fila="dos-filtros"]')?.textContent ?? null;
    };
    const con = { combinaciones: 98, umbral: 30, con_base_pequena: 41, peso_estimado_bytes: 655360, segundos_estimados: 12, pasa_tope: false };
    expect(filas(resumen({ con_dos_filtros: con }))).toBe("Combinación de filtrosEl lector usa un filtro a la vez. Con dos serían 98 combinaciones en lugar de 3: 41 tendrían menos de 30 casos. Los datos pesarían 640 KB en lugar de 77 KB.");
    expect(filas(resumen({ con_dos_filtros: { ...con, combinaciones: 1200, con_base_pequena: null, peso_estimado_bytes: null, pasa_tope: true } }))).toContain("1,200 combinaciones en lugar de 3, más que el máximo de 999.");
    expect(filas(resumen())).toBeNull();
  });
});
