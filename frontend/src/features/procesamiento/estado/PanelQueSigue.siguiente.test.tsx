import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PanelQueSigue } from "./PanelQueSigue";

const paso = { seccion: "graficos" as const, to: "/graficos", titulo: "Sin pasos pendientes", causa: null, accion: "Abrir Gráficos" };
const noop = () => undefined;

describe("Por hacer con Procesamiento al día", () => {
  it("ofrece seguir al Dashboard cuando el proyecto lo usa", () => {
    const html = renderToStaticMarkup(
      <PanelQueSigue tareas={[]} paso={paso} yendo={null} onIr={noop} onAbrir={noop}
        siguienteModulo={{ to: "/tablero", accion: "Ir al Dashboard", detalle: "El informe y los indicadores están listos para el tablero." }} />,
    );
    expect(html).toContain("Ir al Dashboard");
    expect(html).toContain("Abrir Gráficos");
    expect(html).toContain("listos para el tablero");
  });

  it("sin Dashboard en el proyecto solo vuelve a Gráficos", () => {
    const html = renderToStaticMarkup(<PanelQueSigue tareas={[]} paso={paso} yendo={null} onIr={noop} onAbrir={noop} />);
    expect(html).not.toContain("Dashboard");
    expect(html).toContain("Abrir Gráficos");
  });
});
