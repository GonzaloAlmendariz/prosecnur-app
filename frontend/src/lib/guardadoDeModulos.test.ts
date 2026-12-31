import { beforeEach, describe, expect, test, vi } from "vitest";
import { estadoDelArchivo } from "../features/project/modeloEstadoDelArchivo";
import { guardadoDeModulos, olvidarGuardados, reintentarGuardados, reportarGuardado } from "./guardadoDeModulos";

const ahora = new Date(2026, 11, 24, 11, 0);
const estado = (cambios: { dirty?: boolean; guardando?: boolean; error?: string | null } = {}) => estadoDelArchivo({
  status: { dirty: cambios.dirty ?? false, last_saved_at: "2026-12-24T10:42" },
  guardando: cambios.guardando ?? false,
  error: cambios.error ?? null,
  modulos: guardadoDeModulos(),
}, ahora);

beforeEach(olvidarGuardados);

describe("guardado común de los módulos", () => {
  test("el indicador resume los cuatro estados", () => {
    expect(estado()?.texto).toBe("Guardado, 10:42");
    expect(estado({ dirty: true })?.texto).toBe("Sin guardar en el archivo");
    reportarGuardado("Analítica", "guardando", () => undefined);
    expect(estado({ dirty: true })?.texto).toBe("Guardando");
    reportarGuardado("Analítica", "error", () => undefined, "Sin conexión con el motor.");
    expect(estado()).toMatchObject({ clave: "error", texto: "Un cambio no se guardó", detalle: "Analítica: Sin conexión con el motor." });
  });

  test("un fallo se queda hasta que su módulo lo resuelve, aunque otro siga guardando", async () => {
    const enviar = vi.fn(() => reportarGuardado("Gráficos", null, enviar));
    reportarGuardado("Gráficos", "error", enviar, "x");
    reportarGuardado("Formularios", "guardando", () => undefined);
    reportarGuardado("Formularios", null, () => undefined);
    expect(estado()?.clave).toBe("error");
    await reintentarGuardados();
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(estado()?.clave).toBe("guardado");
  });

  test("un reintento que vuelve a fallar no se pierde ni detiene a los demás", async () => {
    const otro = vi.fn();
    reportarGuardado("Correos", "error", () => { throw new Error("sin red"); });
    reportarGuardado("Codificación", "error", otro);
    await reintentarGuardados();
    expect(otro).toHaveBeenCalled();
    expect(estado()?.texto).toBe("2 cambios no se guardaron");
  });
});
