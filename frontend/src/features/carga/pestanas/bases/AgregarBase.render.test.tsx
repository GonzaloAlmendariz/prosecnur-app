// @vitest-environment happy-dom
// El error de una subida hecha desde "Agregar base" se dibujaba en la pila de
// avisos de la página, detrás del velo del diálogo: el usuario no veía nada.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { useArchivoEnTraslado } from "../../../../lib/archivoEnTraslado";
import { AgregarBase, type AgregarBaseProps } from "./AgregarBase";

const props = (errorDeCarga: string): AgregarBaseProps => ({
  varias: false, estrategia: "integrated", estudio: null, cambiaFuente: false, unaBase: { tieneFormulario: false, tieneRespuestas: false, preguntas: null, respuestas: null }, ocupado: false,
  onOrigen: () => undefined, panelPlataforma: () => <p>Catálogo</p>, importacion: null, panelMonitoreo: null,
  subidaDeUnaBase: (paso) => <p>{`Paso ${paso}`}</p>, onEstudioCambiado: async () => undefined,
  onBaseSavRegistrada: () => undefined, entradasPrevistas: 1, entradasMinimas: 0,
  onEntradasPrevistas: () => undefined, hayFormularioDeSesion: false, errorDeCarga,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(errorDeCarga: string) {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=archivos"]}>
        <AgregarBase {...props(errorDeCarga)} />
      </MemoryRouter>,
    );
  });
}

describe("AgregarBase", () => {
  test("el error de la carga se ve dentro del diálogo", () => {
    pintar("El archivo no tiene la hoja \"survey\" de un formulario XLSForm.");
    const dialogo = document.querySelector("[role='dialog']");
    expect(dialogo?.textContent).toContain("Paso formulario");
    expect(dialogo?.textContent).toContain("No se pudo completar la carga");
    expect(dialogo?.textContent).toContain("no tiene la hoja \"survey\"");
  });

  test("sin error no dibuja el aviso", () => {
    pintar("");
    expect(document.querySelector("[role='dialog']")?.textContent).not.toContain("No se pudo completar la carga");
  });

  test("el archivo que llega de otro módulo espera al formulario y se retira al cerrar", () => {
    act(() => useArchivoEnTraslado.getState().dejar(new File(["x"], "Lista de docentes.xlsx")));
    pintar("");
    expect(document.querySelector("[role='dialog'] footer")?.textContent).toContain('Falta el formulario de "Lista de docentes.xlsx"');
    act(() => (document.querySelector("[aria-label='Cerrar el recorrido para agregar una base']") as HTMLButtonElement).click());
    expect(useArchivoEnTraslado.getState().archivo).toBeNull();
  });

  test("con una base cada archivo es un paso: Siguiente espera al formulario y Listo a las respuestas", () => {
    const pie = () => document.querySelector("[role='dialog'] footer") as HTMLElement;
    const primario = () => Array.from(pie().querySelectorAll("button")).at(-1) as HTMLButtonElement;
    const montar = (unaBase: AgregarBaseProps["unaBase"]) => act(() => {
      root.render(
        <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=archivos"]}>
          <AgregarBase {...props("")} unaBase={unaBase} />
        </MemoryRouter>,
      );
    });
    montar({ tieneFormulario: false, tieneRespuestas: false, preguntas: null, respuestas: null });
    expect(pie().textContent).toContain("Falta el formulario");
    expect(primario().disabled).toBe(true);
    // Cargar el formulario no salta de paso: se lee su resultado y se sigue con el botón.
    montar({ tieneFormulario: true, tieneRespuestas: false, preguntas: 64, respuestas: null });
    expect(document.querySelector("[role='dialog']")?.textContent).toContain("Paso formulario");
    expect(document.querySelector("[role='dialog']")?.textContent).toContain("64 preguntas");
    act(() => primario().click());
    expect(document.querySelector("[role='dialog']")?.textContent).toContain("Paso respuestas");
    expect(pie().textContent).toContain("Faltan las respuestas");
    expect(primario().disabled).toBe(true);
    montar({ tieneFormulario: true, tieneRespuestas: true, preguntas: 64, respuestas: 1631 });
    expect(primario().textContent).toBe("Listo");
    expect(primario().disabled).toBe(false);
    act(() => primario().click());
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });

  test("la importación de la plataforma elegida es su propio paso y su desenlace se descarta al cerrar", () => {
    const descartar = vi.fn();
    const importacion = (terminada: boolean, proveedor: "kobo" | "surveymonkey" = "kobo") => ({
      proveedor, terminada, lograda: terminada, descartar, tarjeta: <p>Tarjeta de importación</p>,
    });
    const montar = (i: AgregarBaseProps["importacion"]) => act(() => {
      root.render(
        <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=kobo"]}>
          <AgregarBase {...props("")} importacion={i} />
        </MemoryRouter>,
      );
    });
    const texto = () => document.querySelector("[role='dialog']")?.textContent ?? "";
    const boton = (rotulo: string) => Array.from(document.querySelectorAll<HTMLButtonElement>("[role='dialog'] footer button")).find((b) => b.textContent?.trim() === rotulo);
    // Una importación de otra plataforma no ocupa este recorrido.
    montar(importacion(false, "surveymonkey"));
    expect(texto()).toContain("Catálogo");
    montar(importacion(false));
    expect(texto()).toContain("Tarjeta de importación");
    expect(texto()).not.toContain("Catálogo");
    expect(boton("Atrás")?.disabled).toBe(true);
    montar(importacion(true));
    expect(descartar).not.toHaveBeenCalled();
    act(() => boton("Listo")?.click());
    expect(descartar).toHaveBeenCalledTimes(1);
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });

  test("al cerrarse conserva su último contenido mientras corre la animación de salida", () => {
    // happy-dom no anima: se declara una animación distinta al abrir y al cerrar para que la primitiva espere el fin de la salida.
    const real = window.getComputedStyle.bind(window);
    const espia = vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element, pseudo?: string | null) => {
      const estilo = real(el, pseudo);
      if (el instanceof HTMLElement && el.getAttribute("role") === "dialog") {
        return new Proxy(estilo, { get: (t, k) => (k === "animationName" ? (el.getAttribute("data-state") === "closed" ? "salida" : "entra") : Reflect.get(t, k)) });
      }
      return estilo;
    });
    let cerrar: () => void = () => undefined;
    function Cierre() {
      const navigate = useNavigate();
      cerrar = () => navigate("/carga", { replace: true });
      return null;
    }
    try {
      act(() => {
        root.render(
          <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=archivos"]}>
            <Cierre />
            <AgregarBase {...props("")} />
          </MemoryRouter>,
        );
      });
      expect(document.querySelector("[role='dialog']")?.textContent).toContain("Paso formulario");
      act(() => cerrar());
      // La dirección ya no trae panel ni origen, pero el diálogo sigue en pantalla con el cuerpo de antes.
      const saliendo = document.querySelector("[role='dialog']");
      expect(saliendo).not.toBeNull();
      expect(saliendo?.textContent).toContain("Paso formulario");
      expect(saliendo?.textContent).not.toContain("Origen de la base");
    } finally {
      espia.mockRestore();
    }
  });
});
