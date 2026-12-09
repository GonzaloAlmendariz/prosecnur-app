import { describe, expect, it } from "vitest";
import type { ListaDePublicados, PaquetePublicado } from "../modelo/tipos";
import { avisoDelPublicado, mezclarPublicados } from "./publicadosDelProyecto";
import type { Publicado } from "./usePublicacionStore";

const delMotor = (o: Partial<PaquetePublicado> = {}): PaquetePublicado => ({
  file_id: "f1", archivo: "PSE_Paquete_del_tablero_09_12_26.zip", formato: "zip", fecha: "2026-12-09T10:00:00Z", peso_bytes: 800000,
  disponible: true, paginas: 4, bloques: 19, combinaciones: 22, guardado_en: "/p/Entregables/Dashboard/x.zip", origen: "carpeta",
  titulo: null, revision: 11, desactualizado: false, ...o,
});
const lista = (publicados: PaquetePublicado[]): ListaDePublicados => ({ alcance: "proyecto", publicados, avisos: [] });
const deSesion = (o: Partial<Publicado> = {}): Publicado => ({
  id: "f2", titulo: "Percepción del servicio educativo 2026", fecha: "2026-12-09T11:00:00Z", paginas: 4, bloques: 19, combinaciones: 22,
  archivo: { fileId: "f2", nombre: "nuevo.html", formato: "html" }, formato: "html", ...o,
});

describe("mezclarPublicados", () => {
  it("al volver a abrir, lista lo que sigue en la carpeta aunque la sesión no armó nada", () => {
    const r = mezclarPublicados([], lista([delMotor()]));
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: "f1", titulo: "", formato: "zip", paginas: 4, disponible: true });
    // El motor cuenta 22 estados, con la vista sin filtro: son 21 combinaciones de filtros, como en Paquete.
    expect(r[0].combinaciones).toBe(21);
    expect(r[0].archivo).toMatchObject({ fileId: "f1", formato: "zip", tamano: 800000, guardadoEn: "/p/Entregables/Dashboard/x.zip" });
  });

  it("conserva el título y el enlace de la sesión y toma del motor si cambió el tablero", () => {
    const previo = deSesion({ id: "f1", archivo: { fileId: "f1", nombre: "a.zip", formato: "zip" }, formato: "zip" });
    const r = mezclarPublicados([previo], lista([delMotor({ desactualizado: true })]));
    expect(r).toHaveLength(1);
    expect(r[0].titulo).toBe("Percepción del servicio educativo 2026");
    expect(r[0].desactualizado).toBe(true);
  });

  it("un paquete leído de la carpeta toma el título que trae el archivo", () => {
    const r = mezclarPublicados([], lista([delMotor({ titulo: "Percepción del servicio educativo 2026" })]));
    expect(r[0].titulo).toBe("Percepción del servicio educativo 2026");
  });

  it("lo armado en la sesión que el motor aún no lista va primero, sin duplicar", () => {
    const r = mezclarPublicados([deSesion()], lista([delMotor()]));
    expect(r.map((p) => p.id)).toEqual(["f2", "f1"]);
  });
});

describe("avisoDelPublicado", () => {
  it("dice si el archivo falta o si el tablero cambió después; si no, nada", () => {
    expect(avisoDelPublicado({ disponible: false, desactualizado: true })).toBe("Ya no está en la carpeta");
    expect(avisoDelPublicado({ disponible: true, desactualizado: true })).toBe("El tablero cambió después de armarse");
    expect(avisoDelPublicado({ disponible: true, desactualizado: false })).toBeNull();
    expect(avisoDelPublicado({})).toBeNull();
  });
});
