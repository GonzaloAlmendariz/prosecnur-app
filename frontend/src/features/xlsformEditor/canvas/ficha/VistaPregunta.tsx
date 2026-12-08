// "Vista previa" (C8): la pregunta como la verá el encuestado o como sale impresa. No es la réplica exacta de la
// plataforma ni del impreso, pero nunca recorta las opciones por la representación: una lista normal sale entera.

import { useState } from "react";
import { Segmented } from "../../kit";
import { TextoPregunta } from "../../helpers/markdownTexto";
import { lecturaRequired } from "../../parsing/parseType";
import type { BuilderNode, ChoiceItem } from "../../types";
import { aparienciaActiva, tieneOpciones } from "./modeloFicha";
import { TablaDeLaPregunta } from "../../ordenTabla/TablaDeLaPregunta";
import { TablaLugares } from "../../ordenTabla/TablaLugares";
import { rotuloOpcion } from "../../ordenTabla/BloqueOrdenTabla";
import { EscalaLikertVista } from "./EscalaLikertVista";

/** Solo una lista muy larga (un país, un distrito) se corta; el resto se ve entero. */
const TOPE = 40;

export function VistaPregunta({ node, choices, numero, requiredRaw }: { node: BuilderNode; choices: ChoiceItem[]; numero: number | null; requiredRaw?: string }) {
  const [modo, setModo] = useState<"enc" | "imp">("enc");
  const imp = modo === "imp";
  const base = node.typeInfo.base;
  const apa = aparienciaActiva(base, node.appearance);
  const obligatoria = requiredRaw !== undefined ? lecturaRequired(requiredRaw) === "siempre" : node.required;
  const ops = choices.slice(0, TOPE);
  const resto = choices.length - ops.length;
  // La marca de cada opción dice cómo se responde: redonda (una), cuadrada (varias) o las dos rayas del asa (orden).
  // En el impreso todas son la casilla del papel; en una de orden, ahí se escribe el puesto.
  const marca = imp ? "xfh-vista__marca" : base === "rank" ? "xfh-vista__marca is-orden" : base === "select_multiple" ? "xfh-vista__marca is-cuad" : "xfh-vista__marca";

  let cuerpo = null;
  if (tieneOpciones(base)) {
    if (!choices.length) cuerpo = <p className="xfh-vista__vacio">Sin opciones todavía.</p>;
    // Escala Likert: en fila en los dos modos, como la ponen Probar y el PDF (2026-12-08).
    else if (base === "select_one" && apa === "likert") {
      cuerpo = (
        <div className="xfh-vista__escala">
          <EscalaLikertVista impreso={imp} puntos={choices.map((o) => ({ clave: String(o.rowIndex), codigo: o.name, etiqueta: o.label || o.name }))} />
        </div>
      );
    } else if (!imp && (apa === "minimal" || apa === "autocomplete")) {
      cuerpo = <div className="xfh-vista__desplegable"><span>{apa === "autocomplete" ? "Busca una opción" : "Elige una opción"}</span><span aria-hidden="true">▾</span></div>;
    } else if (!imp && apa === "columns-pack") {
      cuerpo = <div className="xfh-vista__fila">{ops.map((o) => <span key={o.rowIndex}>{o.label || o.name}</span>)}</div>;
    } else {
      cuerpo = (
        <ul className={ops.length > 6 ? "xfh-vista__ops is-cols" : "xfh-vista__ops"}>
          {ops.map((o) => (
            <li key={o.rowIndex}>
              <span className={marca} aria-hidden="true" />
              {imp ? <code>{o.name}</code> : null}
              <span>{o.label || o.name}</span>
            </li>
          ))}
        </ul>
      );
    }
  } else if (node.kind !== "note") {
    cuerpo = imp ? <div className="xfh-vista__linea" aria-hidden="true" /> : <div className="xfh-vista__input" aria-hidden="true" />;
  }

  return (
    <section className="xfh-caja xfh-vista" aria-label="Vista previa">
      <div className="xfh-vista__cab">
        <h2>Vista previa</h2>
        <Segmented size="sm" aria-label="Vista" value={modo} onChange={setModo} options={[{ value: "enc", label: "Encuestado" }, { value: "imp", label: "Versión impresa" }]} />
      </div>
      <div className={imp ? "xfh-hoja is-imp" : "xfh-hoja"}>
        <p className="xfh-hoja__pq">
          {numero != null ? <span className="xfh-hoja__num">{numero}.</span> : null}
          <span>
            <TextoPregunta texto={node.label || node.name} className="xfh-hoja__texto" />
            {obligatoria && !imp ? <span className="xfh-hoja__oblig" aria-label="obligatoria"> *</span> : null}
          </span>
        </p>
        {node.hint ? <TextoPregunta como="p" className="xfh-hoja__ayuda" texto={node.hint} /> : null}
        {cuerpo}
        {resto > 0 ? <p className="xfh-vista__resto">y {resto} opciones más de la lista</p> : null}
        {node.ordenTabla ? <TablaDeLaPregunta config={node.ordenTabla} choices={choices} impreso={imp} /> : null}
        {node.rankingExpandido ? (
          <TablaLugares
            filas={choices.filter((c) => node.rankingExpandido!.ordenables.includes(c.name.trim())).map((c) => ({ clave: `${c.rowIndex}`, rotulo: rotuloOpcion(c) }))}
            columnas={node.rankingExpandido.lugares}
            instruccion=""
            impreso={imp}
            sangria
          />
        ) : null}
      </div>
    </section>
  );
}
