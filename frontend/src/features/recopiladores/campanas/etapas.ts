// etapas.ts: las cinco etapas que recorre toda campaña de Material de campo (ADR 0161) y la
// resolución común de una dirección que llega incompleta o con los nombres de antes.
//
// Cada tipo de campaña declara sus pestañas por etapa en el manifiesto (`lib/modules.ts`) y aquí
// solo se resuelve. Una pestaña nombra una sola vista dentro de su modo, así que la pestaña manda
// sobre la sección: `?seccion=revision&pestana=paquetes` (ADR 0155) es hoy Salida a campo › Paquetes.

export const ETAPAS = ["preparacion", "revision", "salida", "seguimiento", "cierre"] as const;
export type Etapa = (typeof ETAPAS)[number];
export const ROTULO_DE_ETAPA: Readonly<Record<Etapa, string>> = {
  preparacion: "Preparación", revision: "Revisión", salida: "Salida a campo", seguimiento: "Seguimiento", cierre: "Cierre",
};

export type DestinoDeEtapa = { seccion: Etapa; pestana: string };

export type PestanasPorEtapa = Readonly<Partial<Record<Etapa, readonly string[]>>>;

export type ReglasDeEtapas = {
  /** Las pestañas vigentes de cada etapa, en el orden del manifiesto. */
  pestanas: PestanasPorEtapa;
  /** Dónde aterriza una dirección que no dice nada. */
  inicial: DestinoDeEtapa;
  /** Secciones de antes: adonde va cada una cuando no trae una pestaña reconocible. */
  seccionesViejas?: Readonly<Record<string, DestinoDeEtapa>>;
  /** Pestañas de antes, solas o dentro de cualquier sección. */
  pestanasViejas?: Readonly<Record<string, DestinoDeEtapa>>;
  /** Pestañas de antes que solo valen dentro de su sección de antes (van primero). */
  enSeccionVieja?: Readonly<Record<string, Readonly<Record<string, DestinoDeEtapa>>>>;
};

function propia(tabla: object, clave: string): boolean {
  return Object.prototype.hasOwnProperty.call(tabla, clave);
}

export function esEtapa(valor: string): valor is Etapa {
  return (ETAPAS as readonly string[]).includes(valor);
}

/** La etapa de una pestaña vigente, o `null` si la pestaña no es de este modo. */
export function etapaDePestana(pestanas: PestanasPorEtapa, pestana: string): Etapa | null {
  for (const etapa of ETAPAS) {
    if (pestanas[etapa]?.includes(pestana)) return etapa;
  }
  return null;
}

/**
 * Sección y pestaña canónicas. El orden va de lo más confiable a lo menos: la dirección ya
 * canónica, una pestaña vieja dentro de su sección vieja, una pestaña vigente (dice su etapa),
 * una pestaña vieja, la etapa sola, la sección vieja y, al final, el aterrizaje.
 */
export function resolverEtapa(reglas: ReglasDeEtapas, seccion: string | null | undefined, pestana: string | null | undefined): DestinoDeEtapa {
  const s = (seccion ?? "").trim().toLowerCase();
  const p = (pestana ?? "").trim().toLowerCase();
  if (esEtapa(s) && reglas.pestanas[s]?.includes(p)) return { seccion: s, pestana: p };
  const enSeccion = reglas.enSeccionVieja;
  if (!esEtapa(s) && enSeccion && propia(enSeccion, s) && propia(enSeccion[s], p)) return enSeccion[s][p];
  if (p) {
    const etapa = etapaDePestana(reglas.pestanas, p);
    if (etapa) return { seccion: etapa, pestana: p };
    const vieja = reglas.pestanasViejas && propia(reglas.pestanasViejas, p) ? reglas.pestanasViejas[p] : null;
    if (vieja) return vieja;
  }
  if (esEtapa(s)) {
    const primera = reglas.pestanas[s]?.[0];
    if (primera) return { seccion: s, pestana: primera };
  }
  if (reglas.seccionesViejas && propia(reglas.seccionesViejas, s)) return reglas.seccionesViejas[s];
  return reglas.inicial;
}

/** `true` si la sección y la pestaña ya están en forma canónica. */
export function esEtapaCanonica(reglas: ReglasDeEtapas, seccion: string | null | undefined, pestana: string | null | undefined): boolean {
  const s = (seccion ?? "").trim().toLowerCase();
  const p = (pestana ?? "").trim().toLowerCase();
  return esEtapa(s) && Boolean(reglas.pestanas[s]?.includes(p));
}

/**
 * Las secciones cerradas antes del ADR 0161 se guardaron con los nombres de antes (`origen`,
 * `material`, `entrega`…). Una etapa cuenta como cerrada si todas las secciones de antes que la
 * componían lo estaban; las claves nuevas se leen tal cual.
 */
export function etapasCerradas(
  guardadas: readonly string[] | null | undefined,
  composicion: Readonly<Partial<Record<Etapa, readonly string[]>>>,
): Etapa[] {
  const claves = new Set((guardadas ?? []).map((c) => c.trim().toLowerCase()));
  return ETAPAS.filter((etapa) => {
    if (claves.has(etapa)) return true;
    const viejas = composicion[etapa];
    return Boolean(viejas && viejas.length > 0 && viejas.every((v) => claves.has(v)));
  });
}
