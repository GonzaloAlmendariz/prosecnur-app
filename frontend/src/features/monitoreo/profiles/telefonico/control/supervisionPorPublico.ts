import type { MonitoreoAcreditacionReports, MonitoreoRow, MonitoreoState } from "../../../../../api/client";
import { claveDeCodigo } from "./rondasModel";

/**
 * Supervisión del multiactor por público (decisión de Gonzalo, 2026-12-11):
 * cada ronda sale de las efectivas de un público con canal telefónico. El motor
 * publica un solo juego de bloques de supervisión con el público en
 * "Categoría" (base y casos) y en "Público" (rondas y casos de la hoja); esta
 * vista los deja en un público. La Ronda 1 sin guardar (la selección de antes,
 * sobre todas las efectivas) se muestra con los casos del público.
 */

export type PublicoTelefonico = { id: string; actor: string };

function texto(valor: unknown) {
  return valor == null ? "" : String(valor).trim();
}

function clave(valor: unknown) {
  return texto(valor)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Los públicos con canal telefónico del perfil, en el orden en que se declararon. */
export function publicosTelefonicos(state: MonitoreoState | null | undefined): PublicoTelefonico[] {
  const unidades = (state?.config?.monitoreo_profile as { units?: unknown } | undefined)?.units;
  if (!Array.isArray(unidades)) return [];
  const vistos = new Set<string>();
  return unidades.flatMap((unidad) => {
    if (!unidad || typeof unidad !== "object") return [];
    const u = unidad as Record<string, unknown>;
    const telefono = u.phone && typeof u.phone === "object" ? (u.phone as Record<string, unknown>).enabled : false;
    const actor = texto(u.actor) || texto(u.label);
    if (telefono !== true || !actor || vistos.has(clave(actor))) return [];
    vistos.add(clave(actor));
    return [{ id: texto(u.id) || actor, actor }];
  });
}

/** ¿Es del público? Compara sin tildes, mayúsculas ni signos, como el motor. */
export function esDelPublico(valor: unknown, actor: string) {
  return clave(valor) !== "" && clave(valor) === clave(actor);
}

/**
 * El reporte con los bloques de supervisión de un público. Las rondas
 * guardadas de otros públicos salen; la Ronda 1 sin guardar se queda, con sus
 * casos, su reparto y sus cifras recontados sobre el público.
 */
export function reportesDelPublico(reports: MonitoreoAcreditacionReports, actor: string): MonitoreoAcreditacionReports {
  const hoja = reports.sheets?.find((item) => item.id === "monitoreo_telefonico");
  if (!hoja) return reports;
  const bloque = (id: string): MonitoreoRow[] => hoja.blocks.find((item) => item.id === id)?.rows ?? [];
  const base = bloque("supervision_base").filter((fila) => esDelPublico(fila["Categoría"], actor));
  const candidatas = bloque("supervision_rondas").filter((fila) => texto(fila.Guardada) !== "Sí" || esDelPublico(fila["Público"], actor));
  const numerosCandidatos = new Set(candidatas.map((fila) => texto(fila.Ronda)));
  const virtualesCandidatas = new Set(candidatas.filter((fila) => texto(fila.Guardada) !== "Sí").map((fila) => texto(fila.Ronda)));
  // La Ronda 1 sin guardar numera entre todos los públicos: sus casos se renumeran dentro del público.
  const porRonda = new Map<string, number>();
  const casos = bloque("supervision_casos")
    .filter((fila) => numerosCandidatos.has(texto(fila.Ronda)) && esDelPublico(fila["Categoría"], actor))
    .map((fila) => {
      const ronda = texto(fila.Ronda);
      if (!virtualesCandidatas.has(ronda)) return fila;
      const n = (porRonda.get(ronda) ?? 0) + 1;
      porRonda.set(ronda, n);
      return { ...fila, N: n };
    });
  const codigos = new Set(casos.map((fila) => claveDeCodigo(texto(fila.CodPulso))));
  const casosDe = (ronda: string) => casos.filter((fila) => texto(fila.Ronda) === ronda);
  // Si la Ronda 1 sin guardar no tiene casos del público, sale: el público empieza con "Nueva ronda".
  const rondas = candidatas.filter((fila) => !virtualesCandidatas.has(texto(fila.Ronda)) || casosDe(texto(fila.Ronda)).length > 0);
  const numeros = new Set(rondas.map((fila) => texto(fila.Ronda)));
  const virtuales = new Set([...virtualesCandidatas].filter((ronda) => numeros.has(ronda)));

  // El reparto de la Ronda 1 sin guardar se recuenta: sus efectivas y casos eran de todos los públicos.
  const repartoVirtual = (ronda: string) => {
    const efectivas = new Map<string, number>();
    base.forEach((fila) => efectivas.set(texto(fila.Enumerador), (efectivas.get(texto(fila.Enumerador)) ?? 0) + 1));
    const elegidos = new Map<string, number>();
    casosDe(ronda).forEach((fila) => elegidos.set(texto(fila.Enumerador), (elegidos.get(texto(fila.Enumerador)) ?? 0) + 1));
    return [...efectivas.entries()].map(([enumerador, n]) => ({
      Enumerador: enumerador, Efectivas: n, Casos: elegidos.get(enumerador) ?? 0, "Mínimo": false,
      "Por sospecha": 0, "Al azar": elegidos.get(enumerador) ?? 0, Ronda: Number(ronda),
    }));
  };
  const reparto = [
    ...bloque("supervision_reparto").filter((fila) => numeros.has(texto(fila.Ronda)) && !virtuales.has(texto(fila.Ronda))),
    ...[...virtuales].flatMap(repartoVirtual),
  ];
  const rondasVista = rondas.map((fila) => {
    if (texto(fila.Guardada) === "Sí") return fila;
    const n = casosDe(texto(fila.Ronda)).length;
    return { ...fila, Universo: base.length, Sorteados: n, Casos: n, "Al azar": n };
  });

  const disponibles = base.filter((fila) => texto(fila.Disponible) !== "No");
  const hayGuardadas = rondas.some((fila) => texto(fila.Guardada) === "Sí");
  const corta = (fila: MonitoreoRow) => /^(s[ií]|true|1)$/i.test(texto(fila.Corta));
  const recontado: Record<string, string> = {
    Base: String(base.length),
    Casos: String(casos.length),
    "En hoja": String(casos.filter((fila) => texto(fila["En hoja"]) === "Sí").length),
    Rondas: String(rondas.length),
    "Rondas guardadas": String(rondas.filter((fila) => texto(fila.Guardada) === "Sí").length),
    // "Sin ronda" lo marca el motor por fila (fuera del universo de toda ronda guardada).
    "Efectivas sin ronda": String(hayGuardadas ? base.filter((fila) => texto(fila["Sin ronda"]) === "Sí").length : 0),
    "Cortas sin ronda": String(disponibles.filter(corta).length),
  };
  const resumen = bloque("supervision_resumen").map((fila) => {
    const indicador = texto(fila.Indicador);
    return indicador in recontado ? { ...fila, Valor: recontado[indicador] } : fila;
  });

  const filtrados: Record<string, MonitoreoRow[]> = {
    supervision_base: base,
    supervision_rondas: rondasVista,
    supervision_casos: casos,
    supervision_reparto: reparto,
    supervision_resumen: resumen,
    supervision_controles: bloque("supervision_controles").filter((fila) => codigos.has(claveDeCodigo(texto(fila.CodPulso)))),
    supervision_avisos: bloque("supervision_avisos").filter((fila) => numeros.has(texto(fila.Ronda))),
    discrepancias_telefonicas: bloque("discrepancias_telefonicas").filter((fila) => esDelPublico(fila["Público"], actor)),
  };
  return {
    ...reports,
    sheets: reports.sheets?.map((item) => item.id !== "monitoreo_telefonico" ? item : {
      ...item,
      blocks: item.blocks.map((b) => (String(b.id) in filtrados ? { ...b, rows: filtrados[String(b.id)] } : b)),
    }),
  };
}

/** El número que sigue entre las rondas guardadas de TODOS los públicos (la pestaña "Ronda N" es una por número). */
export function proximaRondaDelEstudio(numeros: readonly number[]) {
  return (numeros.length ? Math.max(...numeros) : 0) + 1;
}
