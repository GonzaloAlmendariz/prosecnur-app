// @vitest-environment happy-dom
// Segunda pasada de Procesamiento, X12 (a): en el popover de plataforma de
// Carga > Bases, el select "Conexión" muestra el nombre de la conexión entero
// (el servidor solo cuando dos conexiones se llaman igual) y el completo va en
// el title; el rótulo del campo va en castellano normal, sin mayúsculas.
import { readFileSync } from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { PlatformImportPanel } from "./PanelPlataforma";

type Perfil = { id: string; alias: string; base_url?: string; is_default?: boolean };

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

const nada = () => undefined;

async function pintar(koboProfiles: Perfil[]) {
  await act(async () => {
    root.render(
      <PlatformImportPanel
        provider="kobo"
        onProviderChange={nada}
        connectionsLoading={false}
        koboConnection={{ provider: "kobo", has_token: true } as never}
        smProfiles={[]}
        koboProfiles={koboProfiles}
        selectedSmProfileId=""
        selectedKoboProfileId={koboProfiles[0]?.id ?? ""}
        onSmProfileChange={nada}
        onKoboProfileChange={nada}
        query=""
        onQueryChange={nada}
        catalogLoading={false}
        onLoadCatalog={nada}
        smSurveys={[]}
        koboAssets={[]}
        selectedSurveyId=""
        selectedAssetUid=""
        onSurveySelect={nada}
        onAssetSelect={nada}
        includePartials={false}
        onIncludePartialsChange={nada}
        busy={false}
        error=""
        message=""
        detectedKoboSource={null}
        onImportDetectedKoboSource={nada}
        onImport={nada}
      />,
    );
  });
}

function opciones(): HTMLOptionElement[] {
  return Array.from(host.querySelectorAll<HTMLOptionElement>(".pulso-platform-field option"));
}

describe("Carga > Bases, conexión de plataforma (X12 a)", () => {
  test("el nombre de la conexión se lee entero y el servidor queda en el title", async () => {
    await pintar([{ id: "p1", alias: "PERFILACNUR", base_url: "https://kobo.unhcr.org" }]);
    const [opcion] = opciones();
    expect(opcion.textContent).toBe("PERFILACNUR");
    expect(opcion.title).toBe("PERFILACNUR (kobo.unhcr.org)");
    expect(host.querySelector<HTMLSelectElement>(".pulso-platform-field select")?.title).toBe("PERFILACNUR (kobo.unhcr.org)");
  });

  test("dos conexiones con el mismo nombre se distinguen por su servidor", async () => {
    await pintar([
      { id: "p1", alias: "Principal", base_url: "https://kf.kobotoolbox.org" },
      { id: "p2", alias: "Principal", base_url: "https://kobo.unhcr.org/" },
      { id: "p3", alias: "Monitoreo", base_url: "https://kobo.unhcr.org" },
    ]);
    expect(opciones().map((o) => o.textContent)).toEqual([
      "Principal (kf.kobotoolbox.org)",
      "Principal (kobo.unhcr.org)",
      "Monitoreo",
    ]);
  });

  test("el rótulo del campo no se pinta en mayúsculas", () => {
    const css = readFileSync(path.join(__dirname, "..", "carga-v2.css"), "utf8");
    const regla = css.match(/\.pulso-platform-field span\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(regla).not.toBe("");
    expect(regla).not.toMatch(/text-transform:\s*uppercase/);
  });
});
