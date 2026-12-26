/**
 * El `Sideover` del kit (Radix Dialog) y el `PulsoSelect` (Radix Select) deben
 * cargar la MISMA copia de `@radix-ui/react-dismissable-layer` y de
 * `@radix-ui/react-focus-scope`. Con copias distintas cada una lleva su propia
 * pila de capas y de trampas de foco: las dos atienden Esc y se devuelven el
 * foco entre sí (`RangeError: Maximum call stack size exceeded`).
 *
 * Desde `@radix-ui/react-select` 2.3.0 las versiones coinciden. El Esc de un
 * desplegable dentro de un `Dialog` se prueba en `components/Dialog.capas.test.tsx`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const FRONT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
/** Versión de la pieza interna que usa el paquete instalado (la vigente: `.pnpm` puede guardar copias anteriores). */
function versionDe(paquete: "react-dialog" | "react-select", interno: string): string | null {
  const instalado = path.join(FRONT, "node_modules/@radix-ui", paquete);
  if (!fs.existsSync(instalado)) return null;
  const pieza = path.join(fs.realpathSync(instalado), "..", interno, "package.json");
  if (!fs.existsSync(pieza)) return null;
  return (JSON.parse(fs.readFileSync(pieza, "utf8")) as { version?: string }).version ?? null;
}

describe("Esc y foco en un desplegable dentro del panel de regla", () => {
  it("el panel (Radix Dialog) y el desplegable (Radix Select) comparten la pila de capas y la de foco", () => {
    for (const interno of ["react-dismissable-layer", "react-focus-scope"]) {
      const delPanel = versionDe("react-dialog", interno);
      const delDesplegable = versionDe("react-select", interno);
      expect(delPanel, `${interno} del panel`).not.toBeNull();
      expect(delDesplegable, `${interno} del desplegable`).toBe(delPanel);
    }
  });
});
