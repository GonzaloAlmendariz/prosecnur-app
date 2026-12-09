import { useMemo, useState } from "react";
import { esMetadato, nombreAutomatico } from "../kit/tiposPregunta";
import { textoEnTelefono, dependeDelMomento, motivosEnTelefono, valorLegible } from "./calculoTelefono";
import { PanelCard } from "../kit";
import type { BuilderNode, BuilderStructure } from "../types";
import { evaluarCalculo, type ResultadoCalculo } from "../logic/probarCalculo";
import { etiquetaPlana } from "./variablesLegibles";
import { valoresDePrueba } from "./probarCalculoModelo";
import { vueltasIniciales } from "./probarRestriccionModelo";
import { camposDeVuelta, evaluarConVueltas, repeticionesFiltradas, type Vuelta } from "./probarVueltas";
import { evaluarRestriccion } from "../logic/probarRestriccion";
import { CamposPrueba, VueltasPrueba, type PreguntaPrueba } from "./CamposPrueba";

// «Probar con respuestas» (revamp E6, 2026-10-16): un campo por cada pregunta que usa la fórmula, con un valor de
// ejemplo según su tipo. Evalúa la fórmula que se está escribiendo (el borrador) y conserva lo tecleado al guardar.
// Una fórmula sobre las vueltas que cumplen una condición (los bloques de repetición) se prueba con vueltas (H5).

type Opcion = { name: string; label: string };

/** Vueltas de prueba de una fórmula de repetición: tres, para que el filtro tenga vueltas que cumplen y que no. */
const VUELTAS_DE_PRUEBA = 3;

/** El resultado como texto: un número sin ruido de coma flotante, un sí o no en palabras. */
function comoTexto(v: string | number | boolean): string {
  if (typeof v === "number") return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : "sin valor";
  if (typeof v === "boolean") return v ? "verdadero" : "falso";
  return v;
}

export function ProbarCalculo({ formula, usa, structure, opcionesDe }: {
  node: BuilderNode;
  formula: string;
  usa: string[];
  structure: BuilderStructure | null;
  opcionesDe: (listName: string) => Opcion[];
}) {
  const porNombre = useMemo(() => new Map((structure?.outline ?? []).map((n) => [n.name, n])), [structure]);
  const etiquetaDe = (name: string) => porNombre.get(name)?.label ?? "";
  // Solo lo tecleado se guarda: lo demás sale del tipo de cada pregunta, así que guardar la fórmula no lo borra.
  const [tecleados, setTecleados] = useState<Record<string, string>>({});
  const [vueltasTecleadas, setVueltasTecleadas] = useState<Vuelta[] | null>(null);
  // Un solo momento por panel: el inicio y el fin de la entrevista no se mueven a cada tecla.
  const [momento] = useState(() => new Date());
  const tipoDe = (v: string) => {
    const n = porNombre.get(v);
    // Un número al azar (once(random())) se prueba con un valor entre 0 y 1, no con «3».
    const aleatorio = n?.kind === "calculate" && /\brandom\s*\(/.test(n.calculation);
    const restriccion = n?.constraint.trim() ?? "";
    return {
      base: aleatorio ? "aleatorio" : n?.typeInfo.base ?? "",
      opciones: n ? opcionesDe(n.typeInfo.listName) : [],
      // El ejemplo de un número respeta la restricción de su pregunta (D5).
      ...(restriccion && n ? { acepta: (valor: string) => evaluarRestriccion(restriccion, valor, {}, n.name) === "acepta" } : {}),
    };
  };
  const pregunta = (v: string): PreguntaPrueba => {
    const n = porNombre.get(v);
    return {
      nombre: v,
      base: n?.typeInfo.base ?? "",
      etiqueta: n && esMetadato(n.typeInfo.base) && (!n.label || n.label === n.name) ? nombreAutomatico(n.typeInfo.base) : n?.label ? etiquetaPlana(n.label, etiquetaDe) : "",
      opciones: (n ? opcionesDe(n.typeInfo.listName) : []).map((o) => ({ name: o.name, label: etiquetaPlana(o.label, etiquetaDe) })),
    };
  };
  // Las preguntas que se miran en cada vuelta van en la tabla de vueltas; las demás, una fila cada una.
  const repeticion = repeticionesFiltradas(formula)[0] ?? null;
  const campos = repeticion ? camposDeVuelta(formula) : [];
  const sueltas = usa.filter((v) => !campos.includes(v));
  const valores = valoresDePrueba(sueltas, tecleados, tipoDe, momento);
  const vueltas = repeticion ? vueltasTecleadas ?? vueltasIniciales(campos, VUELTAS_DE_PRUEBA, tipoDe) : null;
  const nombreRepeticion = repeticion ? [...(structure?.sections.values() ?? [])].find((s) => s.kind === "repeat" && s.name === repeticion)?.label : undefined;

  const resultado: ResultadoCalculo | null = (() => {
    if (!formula.trim()) return null;
    if (vueltas) {
      const r = evaluarConVueltas(formula, valores, vueltas);
      return r === null ? { estado: "no-evaluable" } : { estado: "ok", valor: comoTexto(r) };
    }
    // Lo que solo el teléfono resuelve se dice antes de intentar evaluarlo, con su porqué (choice-name, join, sum…).
    return motivosEnTelefono(formula).length > 0 ? { estado: "no-evaluable" } : evaluarCalculo(formula, valores);
  })();
  const cambiarVuelta = (i: number, nombre: string, valor: string) =>
    setVueltasTecleadas((vueltas ?? []).map((v, j) => (j === i ? { ...v, [nombre]: valor } : v)));

  return (
    <PanelCard
      title="Probar con respuestas"
      meta={usa.length ? `${usa.length} pregunta${usa.length === 1 ? "" : "s"}` : undefined}
      footer={
        !resultado ? (
          <><span className="xfk-over">Resultado</span> <span className="xfp-nota">Sin fórmula todavía.</span></>
        ) : resultado.estado === "ok" ? (
          <>
            <span className="xfk-over">Resultado</span> <b className="xfp-resultado">{resultado.valor === "" ? "(vacío)" : valorLegible(resultado.valor)}</b>
            {dependeDelMomento(formula) ? <span className="xfp-nota"> (en el teléfono, el momento en que se abre la encuesta)</span> : null}
          </>
        ) : (
          <><span className="xfk-over">Resultado</span> {textoEnTelefono(formula)}</>
        )
      }
      flush
      fill
    >
      {usa.length === 0 ? (
        <p className="xfp-nota xfp-nota--pad">No lee ninguna respuesta: su valor no depende de quien responde.</p>
      ) : (
        <>
          {sueltas.length ? <CamposPrueba preguntas={sueltas.map(pregunta)} valores={valores} onCambio={(n, v) => setTecleados((prev) => ({ ...prev, [n]: v }))} /> : null}
          {vueltas && campos.length ? (
            <VueltasPrueba titulo={`Vueltas de ${nombreRepeticion ? etiquetaPlana(nombreRepeticion, etiquetaDe) : repeticion}`}
              campos={campos.map(pregunta)} vueltas={vueltas} onCambio={cambiarVuelta} />
          ) : null}
        </>
      )}
    </PanelCard>
  );
}
