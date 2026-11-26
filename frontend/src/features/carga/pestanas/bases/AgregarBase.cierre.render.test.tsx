// @vitest-environment happy-dom
// Al crear una base desde archivos, el diálogo volvía a quedar vacío y pedía
// otra vez los dos archivos, sin decir que la base ya estaba creada.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, test, vi } from "vitest";
import type { EstudioPayload } from "../../../../api/estudio";

vi.mock("../../fuentes/NuevaBaseArchivos", () => ({
  NuevaBaseArchivos: ({ onCambio }: { onCambio: (p: EstudioPayload) => Promise<void> }) => (
    <button type="button" data-crear="" onClick={() => void onCambio({ bases: {} } as EstudioPayload)}>Crear</button>
  ),
}));
vi.mock("../../fuentes/useFormulariosPublicados", () => ({ useFormulariosPublicados: () => ({ formularios: [] }) }));

import { AgregarBase } from "./AgregarBase";

test("crear la base desde archivos cierra el recorrido", async () => {
  const onEstudioCambiado = vi.fn(async () => undefined);
  let search = "";
  function Direccion() {
    search = useLocation().search;
    return null;
  }
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={["/carga?panel=agregar-base&foco=archivos"]}>
        <Direccion />
        <AgregarBase
          varias estrategia="separate" estudio={{ bases: {} } as EstudioPayload} cambiaFuente={false} unaBase={{ tieneFormulario: false, tieneRespuestas: false, preguntas: null, respuestas: null }}
          ocupado={false} onOrigen={() => undefined} panelPlataforma={() => null} importacion={null} panelMonitoreo={null} subidaDeUnaBase={() => null}
          onEstudioCambiado={onEstudioCambiado} onBaseSavRegistrada={() => undefined} entradasPrevistas={1}
          entradasMinimas={0} onEntradasPrevistas={() => undefined} hayFormularioDeSesion={false}
        />
      </MemoryRouter>,
    );
  });
  expect(search).toContain("panel=agregar-base");
  await act(async () => {
    document.querySelector<HTMLButtonElement>("[data-crear]")?.click();
  });
  expect(onEstudioCambiado).toHaveBeenCalledTimes(1);
  expect(search).not.toContain("panel=agregar-base");
  act(() => root.unmount());
  host.remove();
});
