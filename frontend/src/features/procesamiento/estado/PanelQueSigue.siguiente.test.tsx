import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PanelQueSigue } from "./PanelQueSigue";

const paso = { seccion: "graficos" as const, to: "/graficos", titulo: "Sin pasos pendientes", causa: null, accion: "Abrir Gráficos" };
const noop = () => undefined;

describe("Por hacer con Procesamiento al día", () => {
  it("ofrece seguir a Presentaciones cuando el proyecto lo usa", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><PanelQueSigue tareas={[]} paso={paso} yendo={null} onIr={noop} onAbrir={noop}
        siguienteModulo={{ modulo: "dashboard", detalle: "El informe y los indicadores están listos para el tablero." }} /></MemoryRouter>,
    );
    expect(html).toContain("Abrir Presentaciones");
    expect(html).toContain('data-modulo-destino="dashboard"');
    expect(html).toContain("Abrir Gráficos");
    expect(html).toContain("listos para el tablero");
  });

  it("sin Presentaciones en el proyecto solo vuelve a Gráficos", () => {
    const html = renderToStaticMarkup(<PanelQueSigue tareas={[]} paso={paso} yendo={null} onIr={noop} onAbrir={noop} />);
    expect(html).not.toContain("Presentaciones");
    expect(html).toContain("Abrir Gráficos");
  });
});
