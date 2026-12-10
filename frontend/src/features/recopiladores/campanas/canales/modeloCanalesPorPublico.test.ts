import { describe, expect, it } from "vitest";

import type { MonitoreoActorUnit, MonitoreoSource } from "../../../../api/monitoreo";
import { cambioEnCanales, publicoDelFoco, publicosConCanales, unidadesParaGuardar } from "./modeloCanalesPorPublico";

const unidad = (x: Partial<MonitoreoActorUnit>): MonitoreoActorUnit => ({
  id: "", type: "actor", actor: "", label: "", segment: "", group: "", origin: "declarado", phone: { enabled: false, role: "none" }, ...x,
});

describe("canales por público", () => {
  it("parte de lo guardado y migra el interruptor telefónico viejo a correo y teléfono", () => {
    const publicos = publicosConCanales([
      unidad({ id: "docentes", actor: "Docentes", phone: { enabled: true, role: "target" } }),
      unidad({ id: "egresados", actor: "Egresados", canales: [{ ronda: 1, canal: "correo" }] }),
    ], []);
    expect(publicos.map((p) => [p.id, p.canales.map((c) => c.canal)])).toEqual([
      ["docentes", ["correo", "telefonico"]],
      ["egresados", ["correo"]],
    ]);
    expect(publicos.some(cambioEnCanales)).toBe(false);
  });

  it("encuentra el público del foco por id o por nombre", () => {
    const publicos = publicosConCanales([unidad({ id: "docentes", actor: "Docentes" })], []);
    expect(publicoDelFoco(publicos, "docentes")?.actor).toBe("Docentes");
    expect(publicoDelFoco(publicos, "DOCENTES")?.actor).toBe("Docentes");
    expect(publicoDelFoco(publicos, "nadie")).toBeNull();
    expect(publicoDelFoco(publicos, "")).toBeNull();
  });

  it("guarda el elenco declarado con sus demás campos y suma solo el público de fuentes que cambió", () => {
    const fuente = { actor: "Empleadores", segmento: "Empleadores" } as unknown as MonitoreoSource;
    const publicos = publicosConCanales([
      unidad({ id: "docentes", actor: "Docentes", segment: "Facultad", canales: [{ ronda: 1, canal: "correo" }] }),
      unidad({ id: "egresados", actor: "Egresados", origin: "fuentes" }),
    ], [fuente]);
    const editados = publicos.map((p) => (p.id === "docentes" ? { ...p, canales: [...p.canales, { ronda: 2, canal: "telefonico" as const }] } : p));
    const guardar = unidadesParaGuardar(editados);
    expect(guardar.map((u) => u.actor)).toEqual(["Docentes"]);
    expect(guardar[0]).toMatchObject({ segment: "Facultad", phone: { enabled: true, role: "target" }, canales: [{ ronda: 1, canal: "correo" }, { ronda: 2, canal: "telefonico" }] });

    const conFuente = editados.map((p) => (p.id === "egresados" ? { ...p, canales: [{ ronda: 1, canal: "presencial" as const }] } : p));
    expect(unidadesParaGuardar(conFuente).map((u) => [u.actor, u.phone.enabled])).toEqual([["Docentes", true], ["Egresados", false]]);
  });
});
