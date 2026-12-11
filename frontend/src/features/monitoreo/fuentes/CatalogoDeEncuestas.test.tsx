// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { CatalogoDeEncuestas } from "./CatalogoDeEncuestas";
import { desdeKobo } from "./modeloDeCatalogo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("catálogo de encuestas en Conectar fuente", () => {
  it("marca la encuesta que ya es una fuente de Monitoreo", () => {
    const items = desdeKobo([
      { uid: "aCampo", name: "Encuesta de campo", date_modified: "2026-10-20T10:00:00Z", deployment_active: true },
      { uid: "aOtra", name: "Otra encuesta", date_modified: "2026-10-01T10:00:00Z", deployment_active: true },
    ]);
    const div = document.createElement("div");
    const root = createRoot(div);
    act(() => root.render(<CatalogoDeEncuestas items={items} servicio="kobo" onElegir={vi.fn()} conectadas={new Set(["aCampo"])} />));
    const [campo, otra] = [...div.querySelectorAll("button")];
    expect(campo.className).toContain("is-conectada");
    expect(campo.textContent).toContain("Ya es una fuente de Monitoreo");
    expect(otra.className).not.toContain("is-conectada");
    act(() => root.unmount());
  });
});
