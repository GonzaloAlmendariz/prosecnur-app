// Una repetición que recorre un listado anterior, desde su ficha: qué listado, si todas sus filas o solo las que
// cumplen una condición, y qué datos de cada fila se traen a cada vuelta para citarlos (el nombre del miembro).
// Las fórmulas las escribe modeloListado.ts.

import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Segmented, type SegmentedOption } from "../../kit";
import { stripMarkdown } from "../../helpers/markdown";
import type { BuilderStructure, CatalogSummary } from "../../types";
import {
  datosDeVuelta,
  listadosPosibles,
  preguntasDelListado,
  type FiltroListado,
  type LecturaListado,
  type OperadorListado,
} from "./modeloListado";

type Alcance = "todas" | "cumplen";
const ALCANCES: readonly SegmentedOption<Alcance>[] = [
  { value: "todas", label: "Todas las filas" },
  { value: "cumplen", label: "Solo las que cumplen" },
];

const OPERADORES: { value: OperadorListado; label: string }[] = [
  { value: "=", label: "es igual a" },
  { value: "!=", label: "es distinto de" },
  { value: ">=", label: "es mayor o igual que" },
  { value: ">", label: "es mayor que" },
  { value: "<=", label: "es menor o igual que" },
  { value: "<", label: "es menor que" },
];

const NUMERICOS = new Set(["integer", "decimal", "calculate", "range"]);

export function ListadoRepeticion({ lectura, structure, filaRepeticion, catalogs, onListado, onDato }: {
  lectura: LecturaListado;
  structure: BuilderStructure | null;
  filaRepeticion: number;
  catalogs: readonly CatalogSummary[];
  onListado: (listado: string, filtro: FiltroListado | null) => void;
  onDato: (listado: string, pregunta: string) => void;
}) {
  const listados = listadosPosibles(structure, filaRepeticion);
  const etiqueta = (m: { label: string; name: string }) => stripMarkdown(m.label || m.name).trim() || m.name;
  // La condición se arma con una pregunta del listado; una selección múltiple no se compara con un valor.
  const preguntas = preguntasDelListado(structure, lectura.listado).filter((n) => n.typeInfo.base !== "select_multiple");
  const filtro = lectura.filtro;
  const preguntaFiltro = filtro ? preguntas.find((n) => n.name === filtro.pregunta) : undefined;
  const opciones = preguntaFiltro?.typeInfo.listName ? catalogs.find((c) => c.listName === preguntaFiltro.typeInfo.listName)?.items ?? [] : [];
  const datos = datosDeVuelta(structure, filaRepeticion, lectura.listado);
  const yaTraidas = new Set(datos.map((d) => d.pregunta));
  const paraTraer = preguntasDelListado(structure, lectura.listado).filter((n) => n.typeInfo.base !== "calculate" && !yaTraidas.has(n.name));
  const cambiarFiltro = (f: Partial<FiltroListado>) => {
    if (filtro) onListado(lectura.listado, { ...filtro, ...f });
  };
  const alcance = (a: Alcance) => {
    if (a === "todas") onListado(lectura.listado, null);
    else {
      const p = preguntas.find((n) => NUMERICOS.has(n.typeInfo.base)) ?? preguntas[0];
      if (p) onListado(lectura.listado, { pregunta: p.name, op: NUMERICOS.has(p.typeInfo.base) ? ">=" : "=", valor: NUMERICOS.has(p.typeInfo.base) ? "18" : "" });
    }
  };

  return (
    <div className="xfh-listado" data-testid="listado-de-la-repeticion">
      <PulsoField label="Listado">
        <PulsoSelect
          size="sm"
          ariaLabel="Listado que recorre la repetición"
          value={lectura.listado}
          options={listados.map((m) => ({ value: m.name, label: etiqueta(m) }))}
          onValueChange={(v) => onListado(v, null)}
        />
      </PulsoField>
      <Segmented<Alcance> value={filtro ? "cumplen" : "todas"} options={ALCANCES} onChange={alcance} size="sm" aria-label="Filas del listado" />
      {filtro ? (
        <div className="xfh-listado__condicion">
          <PulsoSelect size="sm" ariaLabel="Pregunta del listado" value={filtro.pregunta}
            options={preguntas.map((n) => ({ value: n.name, label: stripMarkdown(n.label || n.name) }))}
            onValueChange={(v) => cambiarFiltro({ pregunta: v })} />
          <PulsoSelect size="sm" ariaLabel="Comparación" value={filtro.op} options={OPERADORES} onValueChange={(v) => cambiarFiltro({ op: v as OperadorListado })} />
          {opciones.length ? (
            <PulsoSelect size="sm" ariaLabel="Valor" value={filtro.valor} placeholder="Sin elegir"
              options={opciones.map((o) => ({ value: o.name, label: stripMarkdown(o.label || o.name) }))}
              onValueChange={(v) => cambiarFiltro({ valor: v })} />
          ) : (
            <PulsoInput aria-label="Valor" value={filtro.valor} onChange={(e) => cambiarFiltro({ valor: e.target.value })} />
          )}
        </div>
      ) : null}
      <span className="xfh-det__sub">
        {filtro ? "Una vuelta por cada fila del listado que cumple la condición, en el orden del listado." : "Una vuelta por cada fila del listado."}
      </span>
      <div className="xfh-vuelta">
        <strong className="xfh-vuelta__titulo">Datos del listado en cada vuelta</strong>
        {datos.length ? (
          <dl className="xfh-vuelta__lista">
            {datos.map((d) => {
              const p = structure?.outline.find((n) => n.name === d.pregunta);
              return (
                <div key={d.name} className="xfh-vuelta__par">
                  <dt>{stripMarkdown(p?.label || d.pregunta)}</dt>
                  <dd><code className="xfh-vuelta__ref">{`\${${d.name}}`}</code></dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <span className="xfh-det__sub">Para citar en cada vuelta el nombre u otro dato de la fila del listado, tráelo aquí.</span>
        )}
        {paraTraer.length ? (
          <PulsoSelect size="sm" ariaLabel="Traer un dato del listado" value={undefined} placeholder="Traer un dato del listado"
            options={paraTraer.map((n) => ({ value: n.name, label: stripMarkdown(n.label || n.name) }))}
            onValueChange={(v) => onDato(lectura.listado, v)} />
        ) : null}
        {datos.length ? <span className="xfh-det__sub">Se citan así en el texto de las preguntas de la repetición.</span> : null}
      </div>
    </div>
  );
}
