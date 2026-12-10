import { useMemo, useState } from "react";
import { esMetadato, nombreAutomatico } from "../kit/tiposPregunta";
import { stripMarkdown } from "../helpers/markdown";
import { PanelCard } from "../kit";
import type { BuilderNode, BuilderStructure } from "../types";
import { causaSinPrueba, evaluarRestriccion, textoCausaSinPrueba } from "../logic/probarRestriccion";
import { casosDeRestriccion, ETIQUETA_CASO, miraVueltas, respuestasDePrueba, resultadoDeCaso, vueltasIniciales, type TipoPrueba } from "./probarRestriccionModelo";
import { camposDeVuelta, lecturasDe, repeticionesFiltradas, type Vuelta } from "./probarVueltas";
import { CamposPrueba, VueltasPrueba, type PreguntaPrueba } from "./CamposPrueba";
import { etiquetaPlana, type EtiquetaDe } from "./variablesLegibles";
import { EtiquetaLegible } from "./LecturaPiezas";
import { opcionesDelTelefono } from "./opcionesDelTelefono";

// ""Probar valores"" y ""Vista en el teléfono"" (revamp E5, 2026-10-16): los casos salen de la regla vigente y se puede
// probar un valor propio. El primer valor rechazado se muestra como lo vería quien encuesta, con la forma real del tipo
// (campo de texto u opciones). Las otras preguntas que la regla lee tienen su propio valor (H4, 2026-12-08) y una regla
// que mira las vueltas de su repetición se prueba con otras vueltas (H2).

type Opcion = { name: string; label: string };
type Catalogos = { listName: string; items: Opcion[] }[];

/** Cuántas otras vueltas se prueban por defecto: con dos, "como máximo 1" ya tiene un caso que pasa y otro que no. */
const OTRAS_VUELTAS = 2;

export function ProbarRestriccion({ node, opciones = [], etiquetaDe, structure = null, catalogs = [] }: {
  node: BuilderNode;
  opciones?: Opcion[];
  etiquetaDe?: EtiquetaDe;
  structure?: BuilderStructure | null;
  catalogs?: Catalogos;
}) {
  const [propio, setPropio] = useState("");
  const [tecleados, setTecleados] = useState<Record<string, string>>({});
  const [vueltasTecleadas, setVueltasTecleadas] = useState<Vuelta[] | null>(null);
  const esSeleccion = node.typeInfo.base === "select_one" || node.typeInfo.base === "select_multiple";
  const etiqueta = (v: string) => v.split(/\s+/).map((c) => etiquetaPlana(opciones.find((o) => o.name === c)?.label || c, etiquetaDe)).join(" + ");

  const porNombre = useMemo(() => new Map((structure?.outline ?? []).map((n) => [n.name, n])), [structure]);
  const opcionesDe = (lista: string) => catalogs.find((c) => c.listName === lista)?.items ?? [];
  const pregunta = (nombre: string): PreguntaPrueba => {
    const n = nombre === node.name ? node : porNombre.get(nombre);
    return {
      nombre,
      base: n?.typeInfo.base ?? "",
      etiqueta: n && esMetadato(n.typeInfo.base) && (!n.label || n.label === n.name) ? nombreAutomatico(n.typeInfo.base) : n?.label ? etiquetaPlana(n.label, etiquetaDe) : "",
      opciones: (n?.typeInfo.listName ? opcionesDe(n.typeInfo.listName) : []).map((o) => ({ name: o.name, label: etiquetaPlana(o.label, etiquetaDe) })),
    };
  };
  const tipoDe = (nombre: string): TipoPrueba => {
    const p = pregunta(nombre);
    const restriccion = (porNombre.get(nombre)?.constraint ?? "").trim();
    return { base: p.base, opciones: p.opciones, ...(restriccion ? { acepta: (v: string) => evaluarRestriccion(restriccion, v, {}, nombre) === "acepta" } : {}) };
  };

  const regla = node.constraint;
  const vueltas = miraVueltas(regla);
  // Las otras preguntas que la regla lee, una fila cada una; en una regla de vueltas, las de esta vuelta.
  const leidas = lecturasDe(regla).filter((n) => n !== node.name);
  const respuestas = respuestasDePrueba(leidas, tecleados, tipoDe);
  const campos = vueltas ? camposDeVuelta(regla) : [];
  const otras = vueltas ? vueltasTecleadas ?? vueltasIniciales(campos, OTRAS_VUELTAS, tipoDe) : null;
  const repeticion = repeticionesFiltradas(regla)[0] ?? "";
  const nombreRepeticion = [...(structure?.sections.values() ?? [])].find((s) => s.kind === "repeat" && s.name === repeticion)?.label;

  // La causa se mira antes de probar: unas comillas tipográficas no son ""funciones del teléfono"". Una regla de vueltas
  // la evalúa este panel, aunque el evaluador general no lea sus rutas.
  const causa = vueltas ? null : causaSinPrueba(node);
  const casos = causa ? [] : casosDeRestriccion(node, opciones.map((o) => o.name));
  const resultado = (v: string) => resultadoDeCaso(node, v, respuestas, otras);
  const filas = casos.map((v) => ({ v, r: resultado(v) }));
  const rPropio = propio.trim() ? resultado(propio) : null;
  const rechazado = rPropio === "rechaza" ? { v: propio, r: rPropio } : filas.find((f) => f.r === "rechaza");
  const mostrado = rechazado?.v ?? filas.find((f) => f.r === "acepta")?.v ?? "";
  // El teléfono muestra las 5 primeras opciones y, además, las marcadas: si la marcada quedaba fuera, el error
  // aparecía junto a una respuesta que se veía válida ("Ninguno" en sexto lugar).
  const telefono = opcionesDelTelefono(opciones, mostrado);
  const mensajeCrudo = stripMarkdown(node.constraint_message ?? "").trim();
  const mensaje = mensajeCrudo === node.name ? "" : mensajeCrudo;
  const noEvaluable = filas.length > 0 && filas.every((f) => f.r === "no-evaluable" || f.r === "no-se-evalua");
  const conCampos = !causa && filas.length > 0;
  const cambiarVuelta = (i: number, nombre: string, valor: string) =>
    setVueltasTecleadas((otras ?? []).map((v, j) => (j === i ? { ...v, [nombre]: valor } : v)));
  return (
    <div className="xfp-fila2" data-qa-geometry-group="xlsform/probar-restriccion-fila" data-qa-geometry-contract="intrinsic">
      <PanelCard title="Probar valores" meta={filas.length ? `${filas.length} casos` : undefined} flush fill>
        {conCampos && leidas.length ? (
          <div className="xfp-prueba__otras">
            <span className="xfp-vueltas__titulo">Otras respuestas que lee la regla</span>
            <CamposPrueba preguntas={leidas.map(pregunta)} valores={respuestas} onCambio={(n, v) => setTecleados((prev) => ({ ...prev, [n]: v }))} />
          </div>
        ) : null}
        {conCampos && otras && campos.length ? (
          <VueltasPrueba titulo={`Otras vueltas de ${nombreRepeticion ? etiquetaPlana(nombreRepeticion, etiquetaDe) : repeticion}`}
            campos={campos.map(pregunta)} vueltas={otras} desde={2} onCambio={cambiarVuelta} />
        ) : null}
        {causa ? (
          <p className="xfp-nota xfp-nota--pad">{textoCausaSinPrueba(causa)}</p>
        ) : filas.length === 0 ? (
          <p className="xfp-nota xfp-nota--pad">Este tipo de pregunta no se prueba con valores escritos.</p>
        ) : noEvaluable ? (
          <p className="xfp-nota xfp-nota--pad">El editor no pudo evaluar la regla con estos valores: se comprueba en el teléfono.</p>
        ) : (
          <table className="xfp-prueba">
            <thead><tr><th>{vueltas ? "Valor en la vuelta 1" : "Valor"}</th><th>Resultado</th></tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.v} className={`is-${f.r}`}>
                  <td><code>{f.v === "" ? "(vacío)" : f.v}</code>{esSeleccion && f.v ? <span className="xfp-prueba__etq">{etiqueta(f.v)}</span> : null}</td>
                  <td><span className="xfp-prueba__estado" aria-hidden="true" />{ETIQUETA_CASO[f.r]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!causa && !esSeleccion && filas.length > 0 && !noEvaluable ? (
          <div className="xfp-prueba__propio">
            <label htmlFor={`xfp-propio-${node.rowIndex}`}>Prueba un valor</label>
            <input id={`xfp-propio-${node.rowIndex}`} value={propio} onChange={(e) => setPropio(e.target.value)} spellCheck={false} autoComplete="off" />
            <span className={`xfp-prueba__veredicto is-${rPropio ?? "nada"}`} aria-live="polite">{rPropio ? ETIQUETA_CASO[rPropio] : ""}</span>
          </div>
        ) : null}
      </PanelCard>
      <PanelCard title="Vista en el teléfono" flush fill>
        <div className="xfp-telefono">
          <span className="xfp-telefono__enunciado">{node.label ? <EtiquetaLegible texto={node.label} etiquetaDe={etiquetaDe} /> : node.name}</span>
          {esSeleccion ? (
            <ul className="xfp-telefono__opciones" role="presentation">
              {telefono.visibles.map((o) => {
                const marcada = telefono.marcadas.has(o.name);
                return (
                  <li key={o.name} className={marcada ? "is-marcada" : undefined}>
                    <span className={node.typeInfo.base === "select_one" ? "xfp-telefono__radio" : "xfp-telefono__casilla"} aria-hidden="true" />
                    {o.label ? <EtiquetaLegible texto={o.label} etiquetaDe={etiquetaDe} /> : o.name}
                  </li>
                );
              })}
              {telefono.ocultas > 0 ? <li className="xfp-telefono__mas">{telefono.ocultas === 1 ? "1 opción más" : `${telefono.ocultas} opciones más`}</li> : null}
            </ul>
          ) : (
            <span className={rechazado ? "xfp-telefono__campo is-error" : "xfp-telefono__campo"}>{mostrado || " "}</span>
          )}
          {causa ? null : rechazado ? (
            <span className="xfp-telefono__error">{mensaje || "Respuesta no permitida (aviso genérico: falta un mensaje)."}</span>
          ) : (
            <span className="xfp-telefono__ok">Con estos valores nadie ve un error.</span>
          )}
        </div>
      </PanelCard>
    </div>
  );
}

