// @vitest-environment happy-dom
/**
 * Publicación montada con un resumen previo en memoria: lo que muestra antes de publicar, el destino previsto sin
 * botón, el bloqueo por recorridos con su lista y el enlace, y Publicados vacío con su salida.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarResumenDelPaquete, tableroVacio } from "../modelo/normalizar";
import type { Recorrido, Tablero } from "../modelo/tipos";
import { laminasConAvisos } from "./AvisosDeRecorridos";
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

const montar = (r = resumen(), onIrA = vi.fn(), onPublicar = vi.fn()) => {
  const rotulo = (v: string) => tablero.rotulos.default?.[v] ?? v;
  act(() => {
    raiz.render(
      <PestanaPaquete tablero={tablero} fuente={null} resumen={r} rotulo={rotulo} laminas={laminasConAvisos(r.recorridos.cuerpo, tablero, rotulo)} ocupado={false} onPublicar={onPublicar} onIrA={onIrA} />,
    );
  });
  return { onIrA, onPublicar };
};

const boton = (texto: string) => [...nodo.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement | undefined;

describe("Publicación > Paquete", () => {
  it("muestra el contenido, el efecto en el estudio y el destino previsto sin botón", () => {
    const { onPublicar } = montar();
    const texto = nodo.textContent ?? "";
    expect(texto).toContain("Contenido del tablero publicado");
    expect(texto).toContain("Panorama");
    expect(texto).toContain("76.8 kB");
    expect(texto).toContain("Efecto en el estudio");
    expect(texto).toContain("1 de 3 combinaciones de filtros tiene base pequeña");
    expect(texto).toContain("Enlace público");
    expect(texto).toContain("Se habilita cuando el estudio tenga una cuenta de publicación.");
    // El enlace público no tiene botón: el único de Destino es Publicar.
    expect(boton("Enlace público")).toBeUndefined();
    act(() => boton("Publicar")?.click());
    expect(onPublicar).toHaveBeenCalledTimes(1);
  });

  it("un recorrido con láminas rotas bloquea Publicar, las lista y lleva a Recorridos", () => {
    const r = resumen({ recorridos: { total: 1, recorridos: [{ recorrido: "r1", pasos: [{ paso: "s1", avisos: [{ codigo: "imagen_no_existe", campo: "imagen" }] }] }] } });
    const { onIrA } = montar(r);
    expect(boton("Publicar")?.disabled).toBe(true);
    expect(nodo.textContent).toContain("Resultados, lámina 1");
    expect(nodo.textContent).toContain("La imagen de la lámina ya no está en el proyecto.");
    act(() => boton("Ir a Recorridos")?.click());
    expect(onIrA).toHaveBeenCalledWith("recorridos");
  });

  it("sobre el tope dice cuántas combinaciones serían y no deja publicar", () => {
    montar(resumen({ estados: 1240, pasa_tope: true }));
    expect(boton("Publicar")?.disabled).toBe(true);
    expect(nodo.textContent).toContain("El tablero tendría 1,240 combinaciones de filtros y el máximo es 1,000.");
  });
});

describe("Publicación > Publicados", () => {
  it("vacío declarado con la salida a Paquete", () => {
    const ir = vi.fn();
    act(() => raiz.render(<PestanaPublicados publicados={[]} onIrAPaquete={ir} />));
    expect(nodo.textContent).toContain("Ningún tablero publicado");
    act(() => boton("Ir a Paquete")?.click());
    expect(ir).toHaveBeenCalled();
  });
});
