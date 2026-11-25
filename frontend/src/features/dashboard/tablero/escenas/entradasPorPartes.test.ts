/**
 * Comparar en vivo lo que no sale de un cruce (tanda 6 del diseño de comparar gráficos): qué se pide por partes y
 * cuándo un gráfico queda sin comparar, con su causa. Sobre el fixture que comparten R y TypeScript.
 */
import { describe, expect, it } from "vitest";

import { GRUPO_POR_PARTES, idDelGrupo, idDelItem, type GrupoEnumerado } from "../bloques/comparado/porPartes";
import type { EntradaDeEncuadre, Escena, Resultado, Tablero } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { conCargasPorPartes, escenasDelRecorrido, resolverEscena } from "./entradas";

const t0 = tableroDePrueba();
const r = t0.recorridos[0];
const base = escenasDelRecorrido(t0, r).find((e) => e.id === "e_dos_lado") as Escena;
/** Sin el filtro fijo de la página de comparaciones: así cabe el grupo junto al segmento. */
const t: Tablero = { ...t0, paginas: t0.paginas.map((p) => ({ ...p, filtro: null })) };

const entrada = (bloque: string): EntradaDeEncuadre => ({ bloque, lado: null, filtro: [], forma: null, item: null, tramo: null });
const escena = (bloques: string[], comparar: string, filtro: Escena["estado"]["filtro"] = []): Escena => ({ ...base, estado: { ...base.estado, comparar, filtro }, encuadre: { ...base.encuadre, bloques: bloques.map(entrada) } });

const GRUPOS: Record<string, GrupoEnumerado[]> = {
  E2_sex: [
    { codigo: "1", etiqueta: "Hombre", n: 628 },
    { codigo: "2", etiqueta: "Mujer", n: 655 },
  ],
  M5_district: Array.from({ length: 5 }, (_, i) => ({ codigo: String(i + 1), etiqueta: `Distrito ${i + 1}`, n: 100 + i })),
  M3_edu: [
    { codigo: "1", etiqueta: "Primaria", n: 300 },
    { codigo: "2", etiqueta: "Secundaria", n: 500 },
    { codigo: "3", etiqueta: "Superior", n: 400 },
  ],
  M4_employment: [
    { codigo: "1", etiqueta: "Sí", n: 800 },
    { codigo: "2", etiqueta: "No", n: 400 },
  ],
};
const enVivo = { gruposDe: (v: string) => GRUPOS[v] ?? null };

describe("comparar por partes en vivo", () => {
  it("líneas: una consulta por grupo con el filtro del grupo, en el grupo de los comparados; la entrada lee su carga junta y pide su Total", () => {
    const x = resolverEscena(t, r, escena(["b_legitimidad"], "E2_sex"), enVivo);
    const y = x.entradas[0];
    expect(y.comparado).toBe(true);
    expect(y.carga).toEqual({ grupo: GRUPO_POR_PARTES, bloque: y.clave });
    expect(y.porPartes?.via).toBe("grupos");
    expect(y.porPartes?.partes.map((p) => p.clave)).toEqual(["1", "2"]);
    for (const p of y.porPartes?.partes ?? []) {
      const g = x.grupos.find((k) => k.clave === p.lugar.grupo);
      expect(g?.comparado).toBe(true);
      const b = g?.pagina.bloques.find((k) => k.id === p.lugar.bloque);
      expect(b?.id).toBe(idDelGrupo("b_legitimidad", p.clave));
      expect(b?.consulta?.filtro).toEqual({ variable: "E2_sex", codigo: p.clave });
      expect(b?.consulta?.cruce).toBe("M3_edu");
    }
    // Todas las partes en un solo grupo de carga, y el Total aparte.
    expect(new Set(y.porPartes?.partes.map((p) => p.lugar.grupo)).size).toBe(1);
    expect(y.total).toBeTruthy();
  });

  it("con la protección estricta, con un filtro fijo o sin sitio para el filtro, el gráfico queda sin comparar y dice por qué", () => {
    const estricta = resolverEscena({ ...t, proteccion: "estricta" }, r, escena(["b_legitimidad"], "E2_sex"), enVivo).entradas[0];
    expect(estricta.comparado).toBe(false);
    expect(estricta.causaSinComparar).toEqual({ tipo: "estricta" });
    // El filtro fijo de la página ocupa el lugar del grupo junto al segmento.
    const conFijo = resolverEscena(t0, r, escena(["b_legitimidad"], "M5_district"), enVivo).entradas[0];
    expect(conFijo.causaSinComparar).toEqual({ tipo: "filtro" });
    // Ni comparar por la pregunta que la página ya filtra.
    expect(resolverEscena(t0, r, escena(["b_legitimidad"], "E2_sex"), enVivo).entradas[0].causaSinComparar).toEqual({ tipo: "filtro" });
    const conFiltro = resolverEscena(t, r, escena(["b_legitimidad"], "E2_sex", [{ variable: "M5_district", codigo: "1" }]), enVivo).entradas[0];
    expect(conFiltro.causaSinComparar).toEqual({ tipo: "filtro" });
    // Sin los grupos del motor no se pide nada; con uno solo con casos, lo dice.
    expect(resolverEscena(t, r, escena(["b_legitimidad"], "E2_sex"), true).entradas[0].causaSinComparar).toEqual({ tipo: "sin_grupos" });
    const uno = resolverEscena(t, r, escena(["b_legitimidad"], "E2_sex"), { gruposDe: () => [{ codigo: "1", etiqueta: "Sí", n: 4 }, { codigo: "2", etiqueta: "No", n: 0 }] }).entradas[0];
    expect(uno.causaSinComparar).toEqual({ tipo: "un_grupo", grupo: "Sí" });
    // Comparar por su propio segmento.
    expect(resolverEscena(t, r, escena(["b_legitimidad"], "M3_edu"), enVivo).entradas[0].causaSinComparar).toEqual({ tipo: "misma", variable: "M3_edu" });
  });

  it("un cruce con 2 grupos va en paneles grupo por grupo; con más, se parte por la pregunta de comparar en lugar de la suya, por el cruce", () => {
    const paneles = resolverEscena(t, r, escena(["b_empleo"], "E2_sex"), enVivo).entradas[0];
    expect(paneles.porPartes?.via).toBe("grupos");
    expect(paneles.sustituida ?? null).toBeNull();
    const sust = resolverEscena(t, r, escena(["b_empleo"], "M5_district"), enVivo);
    const y = sust.entradas[0];
    expect(y.comparado).toBe(true);
    expect(y.porPartes ?? null).toBeNull();
    expect(y.sustituida).toEqual({ antes: "M3_edu", ahora: "M5_district" });
    expect(y.vista?.consulta?.cruce).toBe("M5_district");
    expect(y.total ?? null).toBeNull();
    expect(sust.grupos.find((g) => g.clave === y.carga?.grupo)?.pagina.bloques[0].consulta?.cruce).toBe("M5_district");
  });

  it("una fila de cifras de porcentajes se pide ítem por ítem, cada uno partido por la pregunta de comparar", () => {
    const y = resolverEscena(t, r, escena(["b_cifras"], "E2_sex"), enVivo);
    const x = y.entradas[0];
    const items = t.paginas[0].bloques.find((b) => b.id === "b_cifras")?.consulta?.items ?? [];
    // Con algún porcentaje la fila va por ítem; sus conteos y medias, grupo por grupo (M1, `filaMixta.test.ts`).
    const porCruce = items.filter((it) => ["frecuencia", "multiple", "promedio"].includes(it.medida) && it.variables.length === 1);
    expect(porCruce.length).toBeGreaterThan(0);
    expect(x.porPartes?.via).toBe("items");
    const g = y.grupos.find((k) => k.clave === x.porPartes?.partes[0]?.lugar.grupo);
    const b = g?.pagina.bloques.find((k) => k.id === idDelItem("b_cifras", porCruce[0].id));
    expect(b?.consulta?.cruce).toBe("E2_sex");
  });

  it("mapa: por id con el grupo como filtro declarado; sin declarar o sin sitio en el tope, sin comparar con su causa", () => {
    const x = resolverEscena(t, r, escena(["b_mapa"], "E2_sex"), enVivo);
    const y = x.entradas[0];
    expect(y.porPartes?.via).toBe("mapas");
    expect(y.porPartes?.partes).toHaveLength(2);
    for (const p of y.porPartes?.partes ?? []) {
      const g = x.grupos.find((k) => k.clave === p.lugar.grupo);
      expect(g?.comparado).toBe(false);
      expect(g?.filtro).toContainEqual({ variable: "E2_sex", codigo: p.clave });
      expect(p.lugar.bloque).toBe("b_mapa");
    }
    expect(resolverEscena(t, r, escena(["b_mapa"], "M3_edu"), enVivo).entradas[0].causaSinComparar).toEqual({ tipo: "mapa_sin_declarar", variable: "M3_edu" });
    const cinco = { gruposDe: (v: string) => (v === "E2_sex" ? GRUPOS.M5_district : null) };
    const tope = resolverEscena(t, r, escena(["b_mapa"], "E2_sex"), cinco).entradas[0];
    expect(tope.comparado).toBe(false);
    expect(tope.causaSinComparar?.tipo).toBe("mapa_tope");
  });

  it("las cargas de lo pedido por partes se juntan en su lugar: cargando mientras falte una, y con todas, sus partes por grupo", () => {
    const x = resolverEscena(t, r, escena(["b_legitimidad"], "E2_sex"), enVivo);
    const y = x.entradas[0];
    const [a, b] = y.porPartes?.partes ?? [];
    const res = (base: number): Resultado => ({ medida: "cruce", variables: [], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base, avisos: [], celdas: [], partes: [], grupos: [], total: null, codigos: [] });
    const media = { [a.lugar.grupo]: { [a.lugar.bloque]: { estado: "listo" as const, resultado: { ...res(10) } } } };
    expect(conCargasPorPartes(x, media)[GRUPO_POR_PARTES]?.[y.clave]).toEqual({ estado: "cargando" });
    const todas = { [a.lugar.grupo]: { [a.lugar.bloque]: { estado: "listo" as const, resultado: { ...res(10) } }, [b.lugar.bloque]: { estado: "listo" as const, resultado: { ...res(20) } } } };
    const junta = conCargasPorPartes(x, todas)[GRUPO_POR_PARTES]?.[y.clave];
    expect(junta?.estado).toBe("listo");
    if (junta?.estado === "listo") expect(junta.resultado?.partes.map((p) => [p.clave, p.resultado.base])).toEqual([["1", 10], ["2", 20]]);
  });
});
