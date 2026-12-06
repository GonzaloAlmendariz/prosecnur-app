// Filtrar las respuestas de un listado que se ofrecen como opciones (B11, 2026-12-06): "solo los miembros de 18 años o
// más". Escribe `choice_filter` con las preguntas del listado entre `${}`; pyxform las convierte en rutas relativas a
// cada vuelta (`/data/miembros[ ./edad >= 18]`) y las de fuera en rutas absolutas.

import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Segmented, type SegmentedOption } from "../../kit";
import { stripMarkdown } from "../../helpers/markdown";
import { repeticionDeSeccion } from "../../shell/simulador/repeticionesPrueba";
import type { BuilderNode, BuilderStructure, CatalogSummary } from "../../types";
import { preguntasDelListado, valorEscrito, type FiltroListado, type OperadorListado } from "./modeloListado";
import { CodigoXlsform } from "./piezasFicha";

const OPERADORES: { value: OperadorListado; label: string }[] = [
  { value: "=", label: "es igual a" },
  { value: "!=", label: "es distinto de" },
  { value: ">=", label: "es mayor o igual que" },
  { value: ">", label: "es mayor que" },
  { value: "<=", label: "es menor o igual que" },
  { value: "<", label: "es menor que" },
];
const NUMERICOS = new Set(["integer", "decimal", "calculate", "range"]);

type Alcance = "todas" | "cumplen";
const ALCANCES: readonly SegmentedOption<Alcance>[] = [
  { value: "todas", label: "Todas las vueltas" },
  { value: "cumplen", label: "Solo las que cumplen" },
];

const CONDICION = /^\$\{\s*([A-Za-z_][\w.-]*)\s*\}\s*(!=|>=|<=|=|>|<)\s*(.+)$/;

/** Lee un filtro de listado con la forma `${pregunta} op valor`; null si está vacío. "mano" si tiene otra forma. */
export function leerFiltroDeListado(raw: string): FiltroListado | null | "mano" {
  const s = raw.trim();
  if (!s) return null;
  const m = s.match(CONDICION);
  if (!m) return "mano";
  const v = m[3]!.trim();
  const texto = v.match(/^['"](.*)['"]$/);
  if (!texto && !/^-?\d+(\.\d+)?$/.test(v)) return "mano";
  return { pregunta: m[1]!, op: m[2] as OperadorListado, valor: texto ? texto[1]! : v };
}

export const escribirFiltroDeListado = (f: FiltroListado | null) => (f ? `\${${f.pregunta}} ${f.op} ${valorEscrito(f.valor)}` : "");

/** Las preguntas de la vuelta del listado del que salen las opciones (sin la que da el texto). */
export function preguntasDelFiltro(structure: BuilderStructure | null, node: BuilderNode): BuilderNode[] {
  const nombre = node.typeInfo.listName.replace(/^\$\{\s*|\s*\}$/g, "");
  const origen = structure?.outline.find((n) => n.name === nombre);
  const rep = origen && structure ? repeticionDeSeccion(structure, origen.sectionId) : null;
  const meta = rep ? structure?.sections.get(rep) : undefined;
  return meta ? preguntasDelListado(structure, meta.name).filter((n) => n.typeInfo.base !== "select_multiple") : [];
}

export function FiltroDeListado({ node, structure, catalogs, onCambio }: {
  node: BuilderNode;
  structure: BuilderStructure | null;
  catalogs: readonly CatalogSummary[];
  onCambio: (choiceFilter: string) => void;
}) {
  const lectura = leerFiltroDeListado(node.choiceFilter ?? "");
  const preguntas = preguntasDelFiltro(structure, node);
  if (lectura === "mano") {
    return (
      <div className="xfh-listado" data-testid="filtro-de-listado">
        <span className="xfh-det__sub">Las vueltas se filtran con una expresión escrita a mano; se cambia en el Editor XLSForm.</span>
        <CodigoXlsform lineas={[{ columna: "choice_filter", raw: node.choiceFilter.trim() }]} />
      </div>
    );
  }
  if (!preguntas.length) return null;
  const filtro = lectura;
  const preguntaFiltro = filtro ? preguntas.find((n) => n.name === filtro.pregunta) : undefined;
  const opciones = preguntaFiltro?.typeInfo.listName ? catalogs.find((c) => c.listName === preguntaFiltro.typeInfo.listName)?.items ?? [] : [];
  const escribir = (f: FiltroListado | null) => onCambio(escribirFiltroDeListado(f));
  const alcance = (a: Alcance) => {
    if (a === "todas") return escribir(null);
    const p = preguntas.find((n) => NUMERICOS.has(n.typeInfo.base)) ?? preguntas[0]!;
    escribir({ pregunta: p.name, op: NUMERICOS.has(p.typeInfo.base) ? ">=" : "=", valor: NUMERICOS.has(p.typeInfo.base) ? "18" : "" });
  };
  const cambiar = (f: Partial<FiltroListado>) => { if (filtro) escribir({ ...filtro, ...f }); };
  return (
    <div className="xfh-listado" data-testid="filtro-de-listado">
      <Segmented<Alcance> value={filtro ? "cumplen" : "todas"} options={ALCANCES} onChange={alcance} size="sm" aria-label="Vueltas del listado que se ofrecen" />
      {filtro ? (
        <div className="xfh-listado__condicion">
          <PulsoSelect size="sm" ariaLabel="Pregunta del listado" value={filtro.pregunta}
            options={preguntas.map((n) => ({ value: n.name, label: stripMarkdown(n.label || n.name) }))}
            onValueChange={(v) => cambiar({ pregunta: v })} />
          <PulsoSelect size="sm" ariaLabel="Comparación" value={filtro.op} options={OPERADORES} onValueChange={(v) => cambiar({ op: v as OperadorListado })} />
          {opciones.length ? (
            <PulsoSelect size="sm" ariaLabel="Valor" value={filtro.valor} placeholder="Sin elegir"
              options={opciones.map((o) => ({ value: o.name, label: stripMarkdown(o.label || o.name) }))}
              onValueChange={(v) => cambiar({ valor: v })} />
          ) : (
            <PulsoInput aria-label="Valor" value={filtro.valor} onChange={(e) => cambiar({ valor: e.target.value })} />
          )}
        </div>
      ) : null}
      {filtro ? <CodigoXlsform lineas={[{ columna: "choice_filter", raw: node.choiceFilter.trim() }]} /> : null}
    </div>
  );
}
