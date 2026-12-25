// Importar de otro estudio: qué se propone marcado, dónde va cada pieza y qué impide copiar. Puro, sin interfaz.

import type { DestinoDePieza, OfertaDeEstudio, PiezaImportable, ResultadoDeCopia, TipoDePieza } from "../../../api/materialTraer";

/** Lo elegido: por id de pieza, el destino. Una pieza sin entrada no se copia. */
export type Eleccion = Readonly<Record<string, string>>;

export const GRUPOS: readonly { tipo: string; titulo: string }[] = [
  { tipo: "telefonica", titulo: "Campaña telefónica" },
  { tipo: "territorial", titulo: "Campaña territorial" },
  { tipo: "aulas", titulo: "Campaña de aulas" },
  { tipo: "correo", titulo: "Correo" },
  { tipo: "estudio", titulo: "Estudio" },
];

/** Primero lo que se puede importar; lo que este estudio no usa va al final. */
export function gruposDeLaOferta(oferta: OfertaDeEstudio): { titulo: string; piezas: PiezaImportable[] }[] {
  const grupos = GRUPOS.map((g) => ({ titulo: g.titulo, piezas: oferta.piezas.filter((p) => p.tipo === g.tipo) })).filter((g) => g.piezas.length);
  return [...grupos.filter((g) => !motivoDelGrupo(g.piezas)), ...grupos.filter((g) => motivoDelGrupo(g.piezas))];
}

/** El motivo por el que ninguna pieza del grupo tiene destino, cuando es el mismo para todas: se dice una vez. */
export function motivoDelGrupo(piezas: readonly PiezaImportable[]): string {
  const motivo = piezas[0]?.motivo ?? "";
  return motivo && piezas.every((p) => !p.destinos.length && p.motivo === motivo) ? motivo : "";
}

/** Se puede copiar: tiene dónde ir y en algún destino no es igual a lo que ya hay. */
export function sePuedeCopiar(p: PiezaImportable): boolean {
  return p.destinos.some((d) => !d.igual);
}

/** El destino que se propone: la campaña del mismo público y ronda; si no hay, la primera sin nada propio y, al final, la primera. */
export function destinoPropuesto(p: PiezaImportable): DestinoDePieza | null {
  const libres = p.destinos.filter((d) => !d.igual);
  return libres.find((d) => d.misma_ronda) ?? libres.find((d) => !d.actual) ?? libres[0] ?? null;
}

/**
 * Un grupo entero de una vez, sin mandar dos piezas al mismo lugar. Un correo solo va a su mismo público y ronda o a una
 * campaña nueva: a otra ronda se manda a mano.
 */
export function elegirGrupo(piezas: readonly PiezaImportable[], eleccion: Eleccion): Eleccion {
  const out: Record<string, string> = { ...eleccion };
  const lugar = (p: PiezaImportable, destino: string) => `${p.pieza}/${destino}`;
  const tomados = new Set(piezas.filter((p) => out[p.id]).map((p) => lugar(p, out[p.id])));
  for (const p of piezas) {
    if (out[p.id] || p.destinos.some((d) => d.misma_ronda && d.igual)) continue;
    const repite = (d: DestinoDePieza) => p.pieza === "correo" && d.id === "nueva";
    const libres = p.destinos.filter((d) => !d.igual && (repite(d) || !tomados.has(lugar(p, d.id))) && (p.pieza !== "correo" || d.misma_ronda || d.nueva));
    const d = destinoPropuesto({ ...p, destinos: libres });
    if (!d) continue;
    out[p.id] = d.id;
    tomados.add(lugar(p, d.id));
  }
  return out;
}

export function quitarGrupo(piezas: readonly PiezaImportable[], eleccion: Eleccion): Eleccion {
  const fuera = new Set(piezas.map((p) => p.id));
  return Object.fromEntries(Object.entries(eleccion).filter(([id]) => !fuera.has(id)));
}

/**
 * Lo marcado al abrir. Con una pieza pedida (se llegó desde su pestaña), solo esa. Sin ella, lo que no reemplaza nada;
 * los correos y el contacto se eligen a mano: uno crea una campaña y el otro lleva los datos de una persona.
 */
export function eleccionInicial(oferta: OfertaDeEstudio, pedida: string | null): Eleccion {
  const out: Record<string, string> = {};
  const vistas = new Set<string>();
  for (const p of oferta.piezas) {
    const d = destinoPropuesto(p);
    if (!d) continue;
    const quiere = pedida ? p.pieza === pedida : !d.actual && p.pieza !== "correo" && p.pieza !== "contacto";
    const lugar = `${p.pieza}/${d.id}`;
    if (!quiere || vistas.has(lugar)) continue;
    vistas.add(lugar);
    out[p.id] = d.id;
  }
  return out;
}

/** Dos piezas iguales no van a la misma campaña: la segunda borraría a la primera. Un correo "nuevo" sí se repite. */
export function choque(oferta: OfertaDeEstudio, eleccion: Eleccion): string | null {
  const lugares = new Map<string, PiezaImportable>();
  for (const p of oferta.piezas) {
    const destino = eleccion[p.id];
    if (!destino || (p.pieza === "correo" && destino === "nueva")) continue;
    const lugar = `${p.pieza}/${destino}`;
    if (lugares.has(lugar)) {
      const nombre = p.destinos.find((d) => d.id === destino)?.name ?? "";
      return p.pieza === "correo" ? `Dos correos van a ${nombre}: elige otra ronda.` : `Hay dos "${p.titulo}" para ${nombre}: deja uno.`;
    }
    lugares.set(lugar, p);
  }
  return null;
}

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function rotuloDeCopiar(n: number): string {
  return n ? `Importar ${cuenta(n, "elemento", "elementos")}` : "Importar";
}

/** El aviso al terminar, con lo que queda por revisar en los correos. */
export function avisoDeLaCopia(r: ResultadoDeCopia): { mensaje: string; revisar: string } {
  const revisar = [
    r.enlaces_fijos ? `${cuenta(r.enlaces_fijos, "enlace escrito", "enlaces escritos")} en los correos ${r.enlaces_fijos === 1 ? "apunta" : "apuntan"} a lo del otro estudio` : "",
    r.imagenes_faltan ? `${cuenta(r.imagenes_faltan, "imagen no venía", "imágenes no venían")} en el archivo` : "",
  ].filter(Boolean).join(" y ");
  return { mensaje: r.copiadas === 1 ? "1 elemento importado" : `${r.copiadas} elementos importados`, revisar: revisar ? `${revisar}.` : "" };
}

/** La pieza de cada pestaña que se puede importar de otro estudio: ahí la cabecera ofrece el botón. */
const PIEZA_DE_LA_PESTANA: Readonly<Record<string, TipoDePieza>> = {
  "telefonica/guion": "guion",
  "telefonica/estados": "status",
  "telefonica/plantilla": "libro",
  "territorial/codigos": "codigos",
  "territorial/credenciales": "contacto",
  "aulas/editor": "ficha",
};

export function piezaDeLaPestana(modo: string, pestana: string): TipoDePieza | null {
  return PIEZA_DE_LA_PESTANA[`${modo}/${pestana}`] ?? null;
}
