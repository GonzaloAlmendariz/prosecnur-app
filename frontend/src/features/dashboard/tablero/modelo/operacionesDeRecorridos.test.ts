import { describe, expect, it } from "vitest";

import {
  borrarLamina,
  borrarRecorrido,
  cambiarEstilo,
  cambiarMaqueta,
  cambiarPatron,
  crearRecorrido,
  duplicarLamina,
  duplicarRecorrido,
  editarLamina,
  idsDeRecorridos,
  insertarLamina,
  moverLamina,
  pasoNuevo,
  renombrarRecorrido,
} from "./operacionesDeRecorridos";
import { normalizarTablero } from "./normalizar";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";

const azar = (() => {
  let i = 0;
  return () => ((i += 1) * 0.137) % 1;
})();

const t = tableroDePrueba();
const R = "r_gerencia";

describe("operaciones sobre los recorridos", () => {
  it("crear agrega un recorrido con nombre libre, estilo editorial y ids nuevos en sus pasos", () => {
    const { documento, id } = crearRecorrido(t, { pasos: [pasoNuevo("x", "portada")] }, azar);
    const r = documento.recorridos.find((x) => x.id === id)!;
    expect(r.nombre).toBe("Recorrido 2");
    expect(r.estilo).toBe("editorial");
    expect(r.pasos[0].id).not.toBe("x");
    expect(id).toMatch(/^r-[a-z0-9]+$/);
    // R lo acepta: el documento sigue siendo válido.
    expect(() => normalizarTablero(documento)).not.toThrow();
  });

  it("duplicar copia el recorrido a continuación, con ids nuevos también en las anotaciones", () => {
    const { documento, id } = duplicarRecorrido(t, R, azar);
    expect(documento.recorridos.map((r) => r.id)).toEqual([R, id]);
    const copia = documento.recorridos[1];
    expect(copia.nombre).toBe("Para la gerencia (copia)");
    const originales = idsDeRecorridos(t);
    for (const p of copia.pasos) {
      expect(originales.has(p.id)).toBe(false);
      for (const a of p.anotaciones) expect(originales.has(a.id)).toBe(false);
    }
    expect(() => normalizarTablero(documento)).not.toThrow();
  });

  it("renombrar ignora un nombre vacío; un cambio que no cambia nada devuelve el mismo documento", () => {
    expect(renombrarRecorrido(t, R, "   ")).toBe(t);
    expect(renombrarRecorrido(t, R, "Para la gerencia")).toBe(t);
    expect(cambiarEstilo(t, R, "editorial")).toBe(t);
    expect(cambiarPatron(t, R, { logo: "arriba" })).toBe(t);
    expect(renombrarRecorrido(t, R, "Directorio").recorridos[0].nombre).toBe("Directorio");
  });

  it("borrar deja abierto el vecino o ninguno", () => {
    const { documento, abierto } = borrarRecorrido(t, R);
    expect(documento.recorridos).toHaveLength(0);
    expect(abierto).toBeNull();
  });

  it("insertar pone la lámina después de la indicada, con id propio si el suyo está tomado", () => {
    const { documento, id } = insertarLamina(t, R, pasoNuevo("e_portada", "texto"), "e_portada", azar);
    const pasos = documento.recorridos[0].pasos.map((p) => p.id);
    expect(pasos[1]).toBe(id);
    expect(id).not.toBe("e_portada");
  });

  it("duplicar y borrar una lámina devuelven la lámina que queda elegida", () => {
    const d = duplicarLamina(t, R, "e_separador", azar);
    expect(d.documento.recorridos[0].pasos.map((p) => p.id).indexOf(d.id)).toBe(2);
    const ids = t.recorridos[0].pasos.map((p) => p.id);
    const b = borrarLamina(t, R, ids[ids.length - 1]);
    expect(b.elegida).toBe(ids[ids.length - 2]);
    expect(b.documento.recorridos[0].pasos).toHaveLength(ids.length - 1);
  });

  it("mover cambia el orden; mover a su mismo lugar no cambia el documento", () => {
    expect(moverLamina(t, R, "e_portada", 0)).toBe(t);
    expect(moverLamina(t, R, "e_portada", 2).recorridos[0].pasos.map((p) => p.id).slice(0, 4)).toEqual(["e_separador", "e_uno_texto", "e_portada", "e_uno_ancho"]);
  });

  it("editar sin cambios reales devuelve el mismo documento", () => {
    const p = t.recorridos[0].pasos[1];
    expect(editarLamina(t, R, p.id, { filtro: [...p.filtro], titular: p.titular })).toBe(t);
    expect(editarLamina(t, R, p.id, { titular: "Otra" }).recorridos[0].pasos[1].titular).toBe("Otra");
  });

  it("cambiar a una maqueta sin gráfico quita énfasis, anotaciones y filtros que el motor marcaría huérfanos", () => {
    const d = cambiarMaqueta(t, R, "e_uno_texto", "texto");
    const p = d.recorridos[0].pasos[2];
    expect(p.maqueta).toBe("texto");
    expect(p.enfasis).toBeNull();
    expect(p.anotaciones).toEqual([]);
    expect(p.filtro).toEqual([]);
    expect(() => normalizarTablero(d)).not.toThrow();
  });
});
