import { expect, test } from "vitest";

import { puntosDeLaRevision } from "./PasoRevision";

const envio = (label: string, puntos: { code: string; status: "error" | "warning"; detail: string }[]) => ({
  label, revision: { listo: true, errores: 0, avisos: puntos.length, puntos, bloquea_audiencia: [] },
});

test("nombra cada punto una vez, los errores primero, y dice a qué envíos toca si no son todos", () => {
  const comun = { code: "links", status: "warning" as const, detail: "Hay un enlace sin comprobar." };
  const propio = { code: "opening", status: "error" as const, detail: "La apertura es muy larga." };
  expect(puntosDeLaRevision([envio("Invitación", [comun]), envio("Recordatorio 1", [comun, propio])]).map((p) => [p.texto, p.error, p.envios])).toEqual([
    ["La apertura es muy larga.", true, "Recordatorio 1"],
    ["Hay un enlace sin comprobar.", false, ""],
  ]);
  expect(puntosDeLaRevision([{ label: "Invitación", revision: null }])).toEqual([]);
});
