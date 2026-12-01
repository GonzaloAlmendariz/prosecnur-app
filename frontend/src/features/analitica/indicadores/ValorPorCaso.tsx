// "Valor por caso", la primera parte del constructor (prototipo, `partes`):
// lo que se calcula en cada encuesta, con los controles de cada tipo. El
// puntaje de escala vive en `ValorPorCasoPuntaje.tsx`; aquí van los demás.

import { useId } from "react";

import type { Indicador } from "../../../api/indicadores";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { toast } from "../../../components/toasterStore";
import { codigosFavorables, gruposDeRecomendacion, numeroEscrito, type ModoDeCondiciones } from "./borrador";
import { DistribucionDelValor } from "./DistribucionDelValor";
import { definicionDe, formatoNumero } from "./modeloDeIndicadores";
import { useDistribucionDeFuente } from "./useVistaPrevia";
import { dependientesDe, indicadoresConNumeroPorCaso } from "./preguntasDeLaBase";
import {
  Campo,
  ChipsDeOpciones,
  EditorDeCondiciones,
  SelectorDeFuente,
  SelectorDePregunta,
  type PropsDeParte,
} from "./piezasDelConstructor";
import { SegmentadoDeIndicadores } from "./SegmentadoDeIndicadores";
import { ValorPorCasoPuntaje } from "./ValorPorCasoPuntaje";

const MODOS: readonly { valor: ModoDeCondiciones; rotulo: string }[] = [
  { valor: "alguna", rotulo: "alguna" },
  { valor: "todas", rotulo: "todas" },
  { valor: "ninguna", rotulo: "ninguna" },
];

function Porcentaje(props: PropsDeParte) {
  const { borrador, editar } = props;
  return (
    <>
      <div className="ind-frase">
        <span>Cumple cuando se da</span>
        <SegmentadoDeIndicadores
          etiqueta="Cuántas condiciones deben cumplirse"
          valor={borrador.modo}
          opciones={MODOS}
          onCambio={(modo) => editar((b) => ({ ...b, modo }))}
        />
        <span>de estas condiciones</span>
      </div>
      <EditorDeCondiciones {...props} condiciones={borrador.condiciones} minimo={1} alCambiar={(cambio) => editar((b) => {
        const siguiente = { ...b, condiciones: cambio(b.condiciones) };
        // Atajo "Favorable de una escala": al elegir la pregunta se marcan sus dos opciones más altas.
        if (b.atajo !== "favorable") return siguiente;
        const c = siguiente.condiciones[0];
        const p = props.preguntas.find((x) => x.variable === c?.variable);
        if (!c || !p || c.codigos.length || c.variable === b.condiciones[0]?.variable) return siguiente;
        const nombre = b.nombre.startsWith("Favorable") ? `Favorable: ${p.etiqueta.replace(/[?.\s]+$/, "")}` : b.nombre;
        return { ...siguiente, nombre, condiciones: [{ ...c, codigos: codigosFavorables(p) }, ...siguiente.condiciones.slice(1)] };
      })} />
    </>
  );
}

function Neto({ borrador, editar, preguntas }: PropsDeParte) {
  const opciones = preguntas.filter((p) => p.clase === "opcion");
  const p = opciones.find((x) => x.variable === borrador.pregunta) ?? null;
  const alternar = (grupo: "positivos" | "negativos", codigo: string, si: boolean) => editar((b) => {
    const otro = grupo === "positivos" ? "negativos" : "positivos";
    return {
      ...b,
      [grupo]: si ? [...b[grupo], codigo] : b[grupo].filter((c) => c !== codigo),
      // Una respuesta no suma y resta a la vez.
      [otro]: si ? b[otro].filter((c) => c !== codigo) : b[otro],
    };
  });
  return (
    <>
      <Campo rotulo="Pregunta">
        <SelectorDePregunta
          ariaLabel="Pregunta"
          valor={borrador.pregunta}
          preguntas={opciones}
          onCambio={(variable) => editar((b) => {
            const q = opciones.find((x) => x.variable === variable);
            const grupos = b.atajo === "neta" && q ? gruposDeRecomendacion(q) : null;
            return { ...b, pregunta: variable, positivos: grupos?.positivos ?? [], negativos: grupos?.negativos ?? [] };
          })}
        />
      </Campo>
      {p ? (
        <>
          <Campo rotulo="Grupo que suma">
            <ChipsDeOpciones pregunta={p} rotulo="Grupo que suma" elegidos={borrador.positivos} onAlternar={(c, si) => alternar("positivos", c, si)} />
          </Campo>
          <Campo rotulo="Grupo que resta">
            <ChipsDeOpciones pregunta={p} rotulo="Grupo que resta" elegidos={borrador.negativos} onAlternar={(c, si) => alternar("negativos", c, si)} />
          </Campo>
        </>
      ) : null}
    </>
  );
}

function Promedio({ borrador, editar, fuentes }: PropsDeParte) {
  return (
    <Campo rotulo="Pregunta o indicador">
      <SelectorDeFuente ariaLabel="Pregunta o indicador" valor={borrador.fuente} fuentes={fuentes} onCambio={(fuente) => editar((b) => ({ ...b, fuente }))} />
    </Campo>
  );
}

function Suma(props: PropsDeParte) {
  const { borrador, editar, fuentes } = props;
  const pesoTotal = borrador.sumandos.reduce((s, x) => s + (numeroEscrito(x.peso) ?? 0), 0);
  return (
    <>
      <Campo rotulo="Se suma">
        <SegmentadoDeIndicadores
          etiqueta="Se suma"
          valor={borrador.sumaModo}
          opciones={[
            { valor: "suma", rotulo: "Valores de preguntas o indicadores" },
            { valor: "conteo", rotulo: "Número de condiciones cumplidas" },
          ]}
          onCambio={(sumaModo) => editar((b) => ({
            ...b,
            sumaModo,
            condiciones: sumaModo === "conteo" && !b.condiciones.length ? [{ variable: "", codigos: [], min: "", max: "" }] : b.condiciones,
            sumandos: sumaModo === "suma" && !b.sumandos.length ? [{ variable: "", peso: "1" }] : b.sumandos,
          }))}
        />
      </Campo>
      {borrador.sumaModo === "conteo" ? (
        <>
          <EditorDeCondiciones
            {...props}
            condiciones={borrador.condiciones}
            minimo={1}
            alCambiar={(cambio) => editar((b) => ({ ...b, condiciones: cambio(b.condiciones) }))}
          />
          <p className="ind-regla">El conteo no se prorratea: cuenta las condiciones cumplidas entre las respondidas.</p>
        </>
      ) : (
        <>
          <div className="ind-condiciones" data-qa-geometry-group="analitica/indicadores-sumandos" data-qa-geometry-contract="intrinsic">
            {borrador.sumandos.map((s, k) => (
              <div key={k} className="ind-condicion ind-condicion--sumando" data-qa-geometry-member>
                <SelectorDeFuente
                  ariaLabel={`Sumando ${k + 1}`}
                  valor={s.variable}
                  fuentes={fuentes}
                  onCambio={(variable) => editar((b) => ({ ...b, sumandos: b.sumandos.map((x, i) => (i === k ? { ...x, variable } : x)) }))}
                />
                <span className="ind-rango">
                  peso
                  <PulsoInput
                    size="sm"
                    inputMode="decimal"
                    aria-label={`Peso del sumando ${k + 1}`}
                    value={s.peso}
                    onChange={(e) => {
                      const peso = e.target.value;
                      editar((b) => ({ ...b, sumandos: b.sumandos.map((x, i) => (i === k ? { ...x, peso } : x)) }));
                    }}
                  />
                </span>
                {borrador.sumandos.length > 1 ? (
                  <PulsoButton variant="secondary" size="sm" aria-label={`Quitar el sumando ${k + 1}`} onClick={() => editar((b) => ({ ...b, sumandos: b.sumandos.filter((_, i) => i !== k) }))}>
                    Quitar
                  </PulsoButton>
                ) : <span />}
              </div>
            ))}
            <div className="ind-fila-acciones">
              <PulsoButton variant="secondary" size="sm" onClick={() => editar((b) => ({ ...b, sumandos: [...b.sumandos, { variable: "", peso: "1" }] }))}>
                Agregar sumando
              </PulsoButton>
            </div>
          </div>
          {borrador.sumandos.length > 1 ? (
            <p className="ind-regla">
              Con sumandos sin responder, lo respondido se lleva al total: la suma se multiplica por el peso de todos los
              sumandos ({formatoPeso(pesoTotal)}) y se divide por el peso de los respondidos.
            </p>
          ) : null}
        </>
      )}
    </>
  );
}

function formatoPeso(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "");
}

function Razon({ borrador, editar, fuentes }: PropsDeParte) {
  return (
    <div className="ind-dos" data-qa-geometry-group="analitica/indicadores-razon" data-qa-geometry-contract="intrinsic">
      <Campo rotulo="Numerador">
        <SelectorDeFuente ariaLabel="Numerador" valor={borrador.numerador} fuentes={fuentes} onCambio={(numerador) => editar((b) => ({ ...b, numerador }))} />
      </Campo>
      <Campo rotulo="Denominador">
        <SelectorDeFuente ariaLabel="Denominador" valor={borrador.denominador} fuentes={fuentes} onCambio={(denominador) => editar((b) => ({ ...b, denominador }))} />
      </Campo>
    </div>
  );
}

function Clasificacion({ base, borrador, editar, fuentes }: PropsDeParte) {
  const tramos = borrador.tramos;
  const leida = useDistribucionDeFuente(base, borrador.fuente);
  const d = leida?.fase === "lista" ? leida.distribucion : null;
  const terciles = d?.estado === "ok" ? d.terciles : null;
  const nombreFuente = fuentes.find((f) => f.columna === borrador.fuente)?.etiqueta ?? "la fuente";
  const fijarTerciles = () => {
    if (!terciles) {
      if (d?.estado === "ok" && d.aviso) toast.aviso(d.aviso);
      return;
    }
    const [t1, t2] = terciles;
    editar((b) => ({
      ...b,
      tramos: [
        { codigo: "1", etiqueta: "Tercil inferior", hasta: String(t1) },
        { codigo: "2", etiqueta: "Tercil medio", hasta: String(t2) },
        { codigo: "3", etiqueta: "Tercil superior", hasta: "" },
      ],
    }));
    toast.info("Tramos fijados en los terciles de la distribución.");
  };
  const cambiar = (k: number, campo: "etiqueta" | "hasta", valor: string) =>
    editar((b) => ({ ...b, tramos: b.tramos.map((t, i) => (i === k ? { ...t, [campo]: valor } : t)) }));
  const agregar = () => editar((b) => {
    const usados = new Set(b.tramos.map((t) => t.codigo));
    let n = b.tramos.length + 1;
    while (usados.has(String(n))) n += 1;
    // El tramo nuevo entra antes del último, que sigue "en adelante".
    const nuevo = { codigo: String(n), etiqueta: "", hasta: "" };
    return { ...b, tramos: [...b.tramos.slice(0, -1), nuevo, ...b.tramos.slice(-1)] };
  });
  return (
    <div className="ind-dos" data-qa-geometry-group="analitica/indicadores-clasificacion" data-qa-geometry-contract="intrinsic">
    <div className="ind-columna" data-qa-geometry-group="analitica/indicadores-tramos-campos" data-qa-geometry-contract="intrinsic">
      <Campo rotulo="Parte de">
        <SelectorDeFuente ariaLabel="Pregunta o indicador del que parte" valor={borrador.fuente} fuentes={fuentes} onCambio={(fuente) => editar((b) => ({ ...b, fuente }))} />
      </Campo>
      <Campo rotulo="Tramos">
        <div className="ind-condiciones" data-qa-geometry-group="analitica/indicadores-tramos" data-qa-geometry-contract="intrinsic">
          {tramos.map((t, k) => (
            <div key={t.codigo} className="ind-condicion ind-condicion--tramo" data-qa-geometry-member>
              <PulsoInput size="sm" aria-label={`Nombre del tramo ${k + 1}`} value={t.etiqueta} placeholder="Sin nombre" onChange={(e) => cambiar(k, "etiqueta", e.target.value)} />
              {k < tramos.length - 1 ? (
                <span className="ind-rango">
                  hasta antes de
                  <PulsoInput size="sm" inputMode="decimal" aria-label={`Fin del tramo ${k + 1}`} value={t.hasta} onChange={(e) => cambiar(k, "hasta", e.target.value)} />
                </span>
              ) : (
                <span className="ind-tenue">en adelante</span>
              )}
              {tramos.length > 2 ? (
                <PulsoButton variant="secondary" size="sm" aria-label={`Quitar el tramo ${k + 1}`} onClick={() => editar((b) => ({ ...b, tramos: b.tramos.filter((_, i) => i !== k) }))}>
                  Quitar
                </PulsoButton>
              ) : <span />}
            </div>
          ))}
          <div className="ind-fila-acciones">
            <PulsoButton
              variant="secondary"
              size="sm"
              onClick={fijarTerciles}
              disabled={d?.estado !== "ok"}
              title={terciles ? `Cortes en ${terciles.map((t) => formatoNumero(t, Number.isInteger(t) ? 0 : 1)).join(" y ")}` : d?.estado === "ok" ? d.aviso : undefined}
            >
              Terciles
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={agregar}>Agregar tramo</PulsoButton>
          </div>
        </div>
      </Campo>
    </div>
    {borrador.fuente ? (
      <DistribucionDelValor
        titulo={`Distribución de ${nombreFuente}`}
        leida={leida}
        cortes={tramos.slice(0, -1).map((t) => numeroEscrito(t.hasta)).filter((n): n is number => n !== null)}
      />
    ) : <span />}
    </div>
  );
}

function Compuesto({ borrador, editar, inds }: PropsDeParte) {
  const fuera = dependientesDe(borrador.id, inds);
  const elegibles = indicadoresConNumeroPorCaso(inds).filter((i) => !fuera.has(i.id));
  const id = useId();
  return (
    <div className="ind-campo" role="group" aria-labelledby={`${id}-rotulo`}>
      <span id={`${id}-rotulo`} className="ind-campo-rotulo">Componentes y pesos</span>
      {elegibles.length ? (
        <div className="ind-lista-elegible" data-qa-geometry-group="analitica/indicadores-componentes" data-qa-geometry-contract="intrinsic">
          {elegibles.map((i) => {
            const c = borrador.componentes.find((x) => x.indicador === i.id);
            return (
              <div key={i.id} className="ind-elegible" data-qa-geometry-member data-qa-geometry-group={`analitica/indicadores-componente-${i.id}`} data-qa-geometry-contract="intrinsic">
                <PulsoSwitch
                  size="sm"
                  checked={Boolean(c)}
                  label={<>{i.nombre}{i.unidad ? <small className="ind-tenue-en-linea"> {i.unidad}</small> : null}</>}
                  ariaLabel={i.nombre}
                  onCheckedChange={(si) => editar((b) => ({
                    ...b,
                    componentes: si ? [...b.componentes, { indicador: i.id, peso: "1" }] : b.componentes.filter((x) => x.indicador !== i.id),
                  }))}
                />
                {c ? (
                  <span className="ind-rango">
                    peso
                    <PulsoInput
                      size="sm"
                      inputMode="decimal"
                      aria-label={`Peso de ${i.nombre}`}
                      value={c.peso}
                      onChange={(e) => {
                        const peso = e.target.value;
                        editar((b) => ({ ...b, componentes: b.componentes.map((x) => (x.indicador === i.id ? { ...x, peso } : x)) }));
                      }}
                    />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="ind-tenue">La base no tiene indicadores con un número por caso que combinar.</p>
      )}
    </div>
  );
}

function Formula({ borrador, editar, fuentes, error }: PropsDeParte & { error: string | null }) {
  const numericas = fuentes.filter((f) => f.indicador === null);
  const insertar = (columna: string) => editar((b) => ({ ...b, expresion: `${b.expresion.trimEnd()}${b.expresion.trim() ? " " : ""}${columna}` }));
  return (
    <>
      <Campo rotulo="Fórmula">
        <PulsoInput
          className="ind-formula"
          aria-label="Fórmula"
          spellCheck={false}
          value={borrador.expresion}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            const expresion = e.target.value;
            editar((b) => ({ ...b, expresion }));
          }}
        />
      </Campo>
      {error ? <p className="ind-error" role="alert">{error}</p> : null}
      <Campo rotulo="Preguntas numéricas">
        {numericas.length ? (
          <div className="ind-chips" data-qa-geometry-group="analitica/indicadores-columnas-formula" data-qa-geometry-contract="intrinsic">
            {numericas.map((f) => (
              <PulsoButton key={f.columna} variant="secondary" size="sm" title={f.etiqueta} onClick={() => insertar(f.columna)}>
                <code>{f.columna}</code> <span className="ind-tenue-en-linea">{f.etiqueta}</span>
              </PulsoButton>
            ))}
          </div>
        ) : (
          <p className="ind-tenue">La base no tiene preguntas numéricas.</p>
        )}
      </Campo>
      <p className="ind-regla">Admite suma, resta, multiplicación, división y paréntesis. Una división entre cero deja el caso sin dato.</p>
    </>
  );
}

/** La parte "Valor por caso" del tipo del borrador. */
export function ValorPorCaso(props: PropsDeParte & { indicador: Indicador | null; errorDelMotor: string | null }) {
  const { borrador, indicador, errorDelMotor, inds, etiquetas } = props;
  if (borrador.fijo) {
    const porId = new Map(inds.map((i) => [i.id, i]));
    return (
      <>
        <p className="ind-definicion">{indicador ? definicionDe(indicador, porId, etiquetas) : ""}</p>
        <p className="ind-regla">La definición del valor por caso se conserva como está: aquí se editan el resumen y la presentación.</p>
      </>
    );
  }
  switch (borrador.tipo) {
    case "porcentaje": return <Porcentaje {...props} />;
    case "neto": return <Neto {...props} />;
    case "promedio": return <Promedio {...props} />;
    case "puntaje": return <ValorPorCasoPuntaje {...props} />;
    case "suma": return <Suma {...props} />;
    case "razon": return <Razon {...props} />;
    case "clasificacion": return <Clasificacion {...props} />;
    case "compuesto": return <Compuesto {...props} />;
    case "formula": return <Formula {...props} error={errorDelMotor} />;
  }
}
