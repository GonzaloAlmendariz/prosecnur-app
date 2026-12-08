// Armador de cálculos por intención (E19-3 = E17b editor-conjoint, 2026-11-06). Pedido de Gonzalo: «la construcción de
// bloques o funciones tiene que quedar aún más clara, aún más intuitiva». Se elige QUÉ se quiere calcular (cinco
// tarjetas con su ejemplo), se completa una frase eligiendo preguntas y valores, y la fórmula XLSForm se ve mientras se
// arma; «Probar con respuestas», debajo, la evalúa en vivo porque el borrador sube a la pestaña. Sin triángulos (E20).

import { useEffect, useId, useState, type ReactNode } from "react";
import { Calculator, CalendarClock, GitBranch, Link2, ListChecks, Plus, Repeat, Shuffle, Sigma, Table2, X } from "../../../../vendor/lucide-react";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { SelectorPregunta, type OpcionPregunta } from "../../kit/SelectorPregunta";
import { stripMarkdown } from "../../helpers/markdown";
import { esMetadato } from "../../kit/tiposPregunta";
import type { LogicScope } from "../../logic/builderTypes";
import {
  aFormula,
  faltantes,
  filasAuxiliares,
  INTENCIONES,
  intencionVacia,
  type Caso,
  type Condicion,
  type Intencion,
  type Operador,
  type TipoIntencion,
  sinCsv,
} from "./modeloCalculo";
import { FraseRepeticion } from "./FraseRepeticion";
import "../armador/armador.css";
import "./armadorCalculo.css";

const ICONO: Record<TipoIntencion, ReactNode> = {
  segun: <GitBranch />,
  operar: <Sigma />,
  contar: <ListChecks />,
  sortear: <Shuffle />,
  unir: <Link2 />,
  tiempo: <CalendarClock />,
  tabla: <Table2 />,
  repeticion: <Repeat />,
};

const OPERADORES: { value: Operador; label: string }[] = [
  { value: "=", label: "es" },
  { value: "!=", label: "no es" },
  { value: "<", label: "es menor que" },
  { value: "<=", label: "es menor o igual que" },
  { value: ">", label: "es mayor que" },
  { value: ">=", label: "es mayor o igual que" },
  { value: "marcó", label: "marcó" },
];

const UNIONES = [
  { value: "and", label: "Y" },
  { value: "or", label: "O" },
];

const OPERACIONES = [
  { value: "sumar", label: "Sumar" },
  { value: "restar", label: "Restar" },
  { value: "multiplicar", label: "Multiplicar" },
  { value: "dividir", label: "Dividir" },
  { value: "promedio", label: "Promedio" },
] as const;

type Props = {
  scope: LogicScope;
  /** Nombre del cálculo que se arma: no se ofrece como pregunta y da nombre al azar de un sorteo. */
  nombre: string;
  /** La fórmula armada mientras se completa (null si falta algo), para que «Probar con respuestas» la evalúe. */
  onBorrador: (formula: string | null) => void;
  /** La intención de una fórmula ya escrita, para editarla con el armador (E17). */
  inicial?: Intencion | null;
  /** Repetición en la que vive el cálculo, si está directamente en ella: ofrece "Número de vuelta". */
  vueltaPropia?: string | null;
  /** Escribe la fórmula y sus filas auxiliares; devuelve el motivo si no se pudo. */
  onAplicar: (formula: string, auxiliares: { name: string; calculation: string }[]) => string | null;
  /** Avisa si hay una intención elegida: mientras tanto la pestaña esconde su caja de expresión (D6). */
  onIntencion?: (activa: boolean) => void;
};

export function ArmadorCalculo({ scope, nombre, inicial, vueltaPropia = null, onBorrador, onAplicar, onIntencion }: Props) {
  const tituloId = useId();
  // Una fórmula leída (sum, max, min) no trae la repetición de su pregunta: se completa desde el alcance.
  const [intencion, setIntencion] = useState<Intencion | null>(() =>
    inicial?.tipo === "repeticion" && !inicial.repeticion && inicial.pregunta
      ? { ...inicial, repeticion: scope.variables.find((v) => v.name === inicial.pregunta)?.repeticion ?? "" }
      : inicial ?? null);
  const [error, setError] = useState<string | null>(null);
  const formula = intencion ? aFormula(intencion) : null;
  const falta = intencion ? faltantes(intencion) : [];
  useEffect(() => { onBorrador(formula); }, [formula, onBorrador]);
  const activa = intencion !== null;
  useEffect(() => { onIntencion?.(activa); }, [activa, onIntencion]);

  const preguntas: OpcionPregunta[] = numerarComoLaFicha(scope.variables.filter((v) => v.name !== nombre))
    .map(({ v, numero }) => ({ valor: v.name, numero, texto: stripMarkdown(v.label || v.name), baseType: v.baseType }));
  const variable = (n: string) => scope.variables.find((v) => v.name === n);
  const elegir = (tipo: TipoIntencion) => {
    const nueva = intencionVacia(tipo);
    setIntencion(nueva.tipo === "sortear" ? { ...nueva, azar: `azar_${nombre}` } : nueva);
    setError(null);
  };
  const cambiar = (i: Intencion) => { setIntencion(i); setError(null); };

  return (
    <section className="xfa-bloque xfc-armador" aria-labelledby={tituloId} data-testid="armador-calculo">
      <header className="xfa-bloque__cabeza">
        <span className="xfa-bloque__icono" aria-hidden="true"><Calculator /></span>
        <div className="xfa-bloque__titulos">
          <h4 id={tituloId} className="xfa-bloque__titulo">Armador de cálculos</h4>
        </div>
      </header>

      <div className="xfc-intenciones" role="radiogroup" aria-label="Tipo de cálculo">
        {INTENCIONES.map((it) => (
          <button
            key={it.tipo}
            type="button"
            role="radio"
            aria-checked={intencion?.tipo === it.tipo}
            className={`xfc-intencion${intencion?.tipo === it.tipo ? " is-on" : ""}`}
            onClick={() => elegir(it.tipo)}
          >
            <span className="xfc-intencion__icono" aria-hidden="true">{ICONO[it.tipo]}</span>
            <strong>{it.nombre}</strong>
            <span>{it.ejemplo}</span>
          </button>
        ))}
      </div>

      {intencion ? (
        <div className="xfc-frase">
          {intencion.tipo === "segun" ? <FraseSegun i={intencion} preguntas={preguntas} variable={variable} scope={scope} onCambio={cambiar} /> : null}
          {intencion.tipo === "operar" ? <FraseOperar i={intencion} preguntas={preguntas.filter((p) => p.baseType === "integer" || p.baseType === "decimal" || p.baseType === "calculate")} onCambio={cambiar} /> : null}
          {intencion.tipo === "contar" ? (
            <div className="xfc-linea">
              <span>Cuántas opciones marcó en</span>
              <SelectorPregunta opciones={preguntas.filter((p) => p.baseType === "select_multiple")} valor={intencion.pregunta} onCambio={(v) => cambiar({ ...intencion, pregunta: v })} placeholder="Elige una pregunta de opción múltiple" etiqueta="Pregunta de opción múltiple" />
            </div>
          ) : null}
          {intencion.tipo === "sortear" ? <FraseSortear i={intencion} onCambio={cambiar} /> : null}
          {intencion.tipo === "unir" ? <FraseUnir i={intencion} preguntas={preguntas} onCambio={cambiar} /> : null}
          {intencion.tipo === "tabla" ? <FraseTabla i={intencion} preguntas={preguntas} onCambio={cambiar} /> : null}
          {intencion.tipo === "repeticion" ? <FraseRepeticion i={intencion} preguntas={preguntas} scope={scope} vueltaPropia={vueltaPropia} onCambio={cambiar} /> : null}
          {intencion.tipo === "tiempo" ? (
            <>
              <div className="xfa-cuantas__modos" role="radiogroup" aria-label="Unidad">
                {(["años", "días"] as const).map((u) => (
                  <button key={u} type="button" role="radio" aria-checked={intencion.unidad === u} className={`xfa-cuantas__modo${intencion.unidad === u ? " is-on" : ""}`} onClick={() => cambiar({ ...intencion, unidad: u })}>
                    {u === "años" ? "Años cumplidos" : "Días"}
                  </button>
                ))}
              </div>
              <div className="xfc-linea">
                <span>Desde</span>
                <SelectorPregunta opciones={preguntas.filter((p) => p.baseType === "date" || p.baseType === "datetime")} valor={intencion.fecha} onCambio={(v) => cambiar({ ...intencion, fecha: v })} placeholder="Elige una pregunta de fecha" etiqueta="Pregunta de fecha" />
                <span>hasta hoy</span>
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {intencion ? (
        <div className="xfa-codigo">
          <span className="xfa-codigo__rot">Expresión en XLSForm</span>
          <pre>{formula ?? "Falta completar el cálculo"}</pre>
        </div>
      ) : null}
      {intencion && falta.length ? (
        <ul className="xfc-faltan" aria-label="Lo que falta">
          {falta.map((f) => <li key={f}>{f}</li>)}
        </ul>
      ) : null}
      {error ? <p className="xfa-bloque__resultado is-aviso" role="alert"><span>{error}</span></p> : null}
      {intencion ? (
        <div className="xfa-bloque__acciones">
          <button type="button" onClick={() => { setIntencion(null); setError(null); }}>Descartar</button>
          <button
            type="button"
            className="pulso-primary"
            disabled={!formula}
            onClick={() => {
              if (!formula) return;
              const motivo = onAplicar(formula, filasAuxiliares(intencion));
              if (motivo) setError(motivo);
              else setIntencion(null);
            }}
          >
            Aplicar
          </button>
        </div>
      ) : null}
    </section>
  );
}

function Quitar({ onQuitar, que }: { onQuitar: () => void; que: string }) {
  return (
    <button type="button" className="xfc-quitar" aria-label={`Quitar ${que}`} onClick={onQuitar}>
      <X aria-hidden="true" />
    </button>
  );
}

function Agregar({ onAgregar, children }: { onAgregar: () => void; children: ReactNode }) {
  return (
    <button type="button" className="xfa-bloque__accion xfc-agregar" onClick={onAgregar}>
      <Plus aria-hidden="true" /> {children}
    </button>
  );
}

function ValorDe({ pregunta, valor, scope, variable, onCambio, etiqueta }: {
  pregunta: string;
  valor: string;
  scope: LogicScope;
  variable: (n: string) => LogicScope["variables"][number] | undefined;
  onCambio: (v: string) => void;
  etiqueta: string;
}) {
  const v = variable(pregunta);
  const catalogo = v?.listName ? scope.catalogsByListName.get(v.listName) : undefined;
  if (catalogo?.items.length) {
    return (
      <PulsoSelect
        size="sm"
        ariaLabel={etiqueta}
        value={valor || undefined}
        onValueChange={onCambio}
        placeholder="Elige una opción"
        options={catalogo.items.filter((o) => o.name).map((o) => ({ value: o.name, label: stripMarkdown(o.label || o.name), textValue: stripMarkdown(o.label || o.name) }))}
      />
    );
  }
  return <PulsoInput size="sm" aria-label={etiqueta} value={valor} onChange={(e) => onCambio(e.target.value)} placeholder="valor" />;
}

function FraseSegun({ i, preguntas, variable, scope, onCambio }: {
  i: Extract<Intencion, { tipo: "segun" }>;
  preguntas: OpcionPregunta[];
  variable: (n: string) => LogicScope["variables"][number] | undefined;
  scope: LogicScope;
  onCambio: (i: Intencion) => void;
}) {
  const caso = (k: number, c: Partial<Caso>) => onCambio({ ...i, casos: i.casos.map((x, j) => (j === k ? { ...x, ...c } : x)) });
  return (
    <>
      {i.casos.map((c, k) => (
        <div key={k} className="xfc-caso">
          <span className="xfc-caso__si">{k === 0 ? "Si" : "Si no, si"}</span>
          <SelectorPregunta opciones={preguntas} valor={c.pregunta} onCambio={(v) => caso(k, { pregunta: v, valor: "" })} placeholder="Elige una pregunta" etiqueta={`Pregunta del caso ${k + 1}`} />
          <PulsoSelect
            size="sm"
            ariaLabel={`Comparación del caso ${k + 1}`}
            value={c.operador}
            onValueChange={(v) => caso(k, { operador: v as Operador })}
            options={OPERADORES.filter((o) => o.value !== "marcó" || variable(c.pregunta)?.baseType === "select_multiple")}
          />
          <ValorDe pregunta={c.pregunta} valor={c.valor} scope={scope} variable={variable} onCambio={(v) => caso(k, { valor: v, codigo: Boolean(variable(c.pregunta)?.listName) })} etiqueta={`Valor del caso ${k + 1}`} />
          <span className="xfc-caso__vale">vale</span>
          <PulsoInput size="sm" className="xfc-caso__resultado" aria-label={`Resultado del caso ${k + 1}`} value={c.resultado} onChange={(e) => caso(k, { resultado: e.target.value })} placeholder="resultado" />
          {i.casos.length > 1 ? <Quitar que={`el caso ${k + 1}`} onQuitar={() => onCambio({ ...i, casos: i.casos.filter((_, j) => j !== k) })} /> : <span />}
          {(c.mas ?? []).map((m, j) => {
            const mas = (cambio: Partial<Condicion>) => caso(k, { mas: (c.mas ?? []).map((x, h) => (h === j ? { ...x, ...cambio } : x)) });
            return (
              <div key={j} className="xfc-linea xfc-caso__mas">
                {j === 0 ? (
                  <PulsoSelect size="sm" ariaLabel={`Unión de las condiciones del caso ${k + 1}`} value={c.union ?? "and"} onValueChange={(v) => caso(k, { union: v as "and" | "or" })} options={UNIONES} />
                ) : (
                  <span className="xfc-caso__union">{(c.union ?? "and") === "and" ? "y" : "o"}</span>
                )}
                <SelectorPregunta opciones={preguntas} valor={m.pregunta} onCambio={(v) => mas({ pregunta: v, valor: "" })} placeholder="Elige una pregunta" etiqueta={`Pregunta de la condición ${j + 2} del caso ${k + 1}`} />
                <PulsoSelect
                  size="sm"
                  ariaLabel={`Comparación de la condición ${j + 2} del caso ${k + 1}`}
                  value={m.operador}
                  onValueChange={(v) => mas({ operador: v as Operador })}
                  options={OPERADORES.filter((o) => o.value !== "marcó" || variable(m.pregunta)?.baseType === "select_multiple")}
                />
                <ValorDe pregunta={m.pregunta} valor={m.valor} scope={scope} variable={variable} onCambio={(v) => mas({ valor: v, codigo: Boolean(variable(m.pregunta)?.listName) })} etiqueta={`Valor de la condición ${j + 2} del caso ${k + 1}`} />
                <Quitar que={`la condición ${j + 2} del caso ${k + 1}`} onQuitar={() => caso(k, { mas: (c.mas ?? []).filter((_, h) => h !== j) })} />
              </div>
            );
          })}
          <Agregar onAgregar={() => caso(k, { mas: [...(c.mas ?? []), { pregunta: "", operador: "=", valor: "" }], union: c.union ?? "and" })}>Agregar otra condición al caso</Agregar>
        </div>
      ))}
      <Agregar onAgregar={() => onCambio({ ...i, casos: [...i.casos, { pregunta: "", operador: "=", valor: "", resultado: "" }] })}>Agregar otro caso</Agregar>
      <div className="xfc-linea">
        <span>En otro caso, vale</span>
        <PulsoInput size="sm" aria-label="Valor por defecto" value={i.siNo} onChange={(e) => onCambio({ ...i, siNo: e.target.value })} placeholder="resultado" />
      </div>
    </>
  );
}

function FraseOperar({ i, preguntas, onCambio }: { i: Extract<Intencion, { tipo: "operar" }>; preguntas: OpcionPregunta[]; onCambio: (i: Intencion) => void }) {
  return (
    <>
      <div className="xfa-cuantas__modos" role="radiogroup" aria-label="Operación">
        {OPERACIONES.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={i.operacion === o.value} className={`xfa-cuantas__modo${i.operacion === o.value ? " is-on" : ""}`} onClick={() => onCambio({ ...i, operacion: o.value })}>
            {o.label}
          </button>
        ))}
      </div>
      {i.preguntas.map((p, k) => (
        <div key={k} className="xfc-linea">
          <span className="xfc-linea__n">{k + 1}.</span>
          <SelectorPregunta opciones={preguntas} valor={p} onCambio={(v) => onCambio({ ...i, preguntas: i.preguntas.map((x, j) => (j === k ? v : x)) })} placeholder="Elige una pregunta numérica" etiqueta={`Término ${k + 1}`} />
          {i.preguntas.length > 1 ? <Quitar que={`el término ${k + 1}`} onQuitar={() => onCambio({ ...i, preguntas: i.preguntas.filter((_, j) => j !== k) })} /> : null}
        </div>
      ))}
      <Agregar onAgregar={() => onCambio({ ...i, preguntas: [...i.preguntas, ""] })}>Agregar otra pregunta</Agregar>
      <div className="xfc-linea">
        <span>Número fijo (opcional)</span>
        <PulsoInput size="sm" className="xfa-cuantas__numero" aria-label="Número fijo" value={i.constante} onChange={(e) => onCambio({ ...i, constante: e.target.value })} placeholder="—" />
      </div>
      <div className="xfc-linea">
        <span>Redondear a decimales (opcional)</span>
        <PulsoInput size="sm" className="xfa-cuantas__numero" aria-label="Decimales del redondeo" value={i.decimales ?? ""} onChange={(e) => onCambio({ ...i, decimales: e.target.value })} placeholder="sin redondeo" />
      </div>
    </>
  );
}

function FraseSortear({ i, onCambio }: { i: Extract<Intencion, { tipo: "sortear" }>; onCambio: (i: Intencion) => void }) {
  const valor = (k: number, c: Partial<{ valor: string; peso: string }>) => onCambio({ ...i, valores: i.valores.map((x, j) => (j === k ? { ...x, ...c } : x)) });
  return (
    <>
      <p className="xfa-bloque__sub">Una selección aleatoria por entrevista. Sin pesos, todos los valores tienen la misma probabilidad; los pesos van en porcentaje.</p>
      {i.valores.map((v, k) => (
        <div key={k} className="xfc-linea">
          <span className="xfc-linea__n">{k + 1}.</span>
          <PulsoInput size="sm" aria-label={`Valor ${k + 1}`} value={v.valor} onChange={(e) => valor(k, { valor: e.target.value })} placeholder="valor" />
          <PulsoInput size="sm" className="xfa-cuantas__numero" aria-label={`Peso del valor ${k + 1}`} value={v.peso} onChange={(e) => valor(k, { peso: e.target.value })} placeholder="%" />
          {i.valores.length > 2 ? <Quitar que={`el valor ${k + 1}`} onQuitar={() => onCambio({ ...i, valores: i.valores.filter((_, j) => j !== k) })} /> : null}
        </div>
      ))}
      <Agregar onAgregar={() => onCambio({ ...i, valores: [...i.valores, { valor: "", peso: "" }] })}>Agregar otro valor</Agregar>
      <div className="xfc-linea">
        <span>Número al azar</span>
        <PulsoInput size="sm" aria-label="Nombre del cálculo con el número al azar" value={i.azar} onChange={(e) => onCambio({ ...i, azar: e.target.value.replace(/\s+/g, "_") })} />
        <span className="xfa-bloque__sub">fila nueva antes de este cálculo</span>
      </div>
    </>
  );
}

/** Columnas de la cabecera de un CSV (primera línea, separada por coma o punto y coma). */
export function columnasDeCsv(texto: string): string[] {
  const linea = texto.replace(/^\uFEFF/, "").split(/\r?\n/)[0] ?? "";
  const sep = linea.split(";").length > linea.split(",").length ? ";" : ",";
  return linea.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, "$1")).filter(Boolean);
}

function FraseTabla({ i, preguntas, onCambio }: { i: Extract<Intencion, { tipo: "tabla" }>; preguntas: OpcionPregunta[]; onCambio: (i: Intencion) => void }) {
  const [columnas, setColumnas] = useState<string[]>([]);
  const listaId = useId();
  const leerCsv = (archivo: File | undefined) => {
    if (!archivo) return;
    void archivo.slice(0, 64 * 1024).text().then((t) => {
      setColumnas(columnasDeCsv(t));
      if (!i.archivo.trim()) onCambio({ ...i, archivo: sinCsv(archivo.name) });
    });
  };
  return (
    <>
      <p className="xfa-bloque__sub">Se calcula en el teléfono con el CSV adjunto al formulario; Probar formulario no lo evalúa.</p>
      <div className="xfc-linea">
        <span>Archivo</span>
        <PulsoInput size="sm" aria-label="Nombre del archivo CSV" value={i.archivo} onChange={(e) => onCambio({ ...i, archivo: e.target.value })} placeholder="padron (sin .csv)" />
        <label className="xfa-bloque__accion xfc-agregar">
          Leer columnas de un CSV
          <input type="file" accept=".csv,text/csv" hidden onChange={(e) => leerCsv(e.target.files?.[0])} />
        </label>
      </div>
      <datalist id={listaId}>{columnas.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="xfc-linea">
        <span>Trae la columna</span>
        <PulsoInput size="sm" aria-label="Columna que se trae" list={listaId} value={i.columna} onChange={(e) => onCambio({ ...i, columna: e.target.value })} placeholder="columna" />
      </div>
      <div className="xfc-linea">
        <span>de la fila cuya columna</span>
        <PulsoInput size="sm" aria-label="Columna clave" list={listaId} value={i.clave} onChange={(e) => onCambio({ ...i, clave: e.target.value })} placeholder="clave" />
        <span>es igual a</span>
        <SelectorPregunta opciones={preguntas} valor={i.pregunta} onCambio={(v) => onCambio({ ...i, pregunta: v })} placeholder="Elige una pregunta" etiqueta="Pregunta cuyo valor se busca" />
      </div>
    </>
  );
}

function FraseUnir({ i, preguntas, onCambio }: { i: Extract<Intencion, { tipo: "unir" }>; preguntas: OpcionPregunta[]; onCambio: (i: Intencion) => void }) {
  const parte = (k: number, c: Partial<{ tipo: "texto" | "pregunta"; valor: string }>) => onCambio({ ...i, partes: i.partes.map((x, j) => (j === k ? { ...x, ...c } : x)) });
  return (
    <>
      {i.partes.map((p, k) => (
        <div key={k} className="xfc-linea">
          <span className="xfc-linea__n">{k + 1}.</span>
          <div className="xfa-cuantas__modos" role="radiogroup" aria-label={`Parte ${k + 1}`}>
            {(["texto", "pregunta"] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={p.tipo === t} className={`xfa-cuantas__modo${p.tipo === t ? " is-on" : ""}`} onClick={() => parte(k, { tipo: t, valor: "" })}>
                {t === "texto" ? "Texto" : "Respuesta"}
              </button>
            ))}
          </div>
          {p.tipo === "texto"
            ? <PulsoInput size="sm" aria-label={`Texto de la parte ${k + 1}`} value={p.valor} onChange={(e) => parte(k, { valor: e.target.value })} placeholder="texto, con sus espacios" />
            : <SelectorPregunta opciones={preguntas} valor={p.valor} onCambio={(v) => parte(k, { valor: v })} placeholder="Elige una pregunta" etiqueta={`Pregunta de la parte ${k + 1}`} />}
          {i.partes.length > 2 ? <Quitar que={`la parte ${k + 1}`} onQuitar={() => onCambio({ ...i, partes: i.partes.filter((_, j) => j !== k) })} /> : null}
        </div>
      ))}
      <Agregar onAgregar={() => onCambio({ ...i, partes: [...i.partes, { tipo: "texto", valor: "" }] })}>Agregar otra parte</Agregar>
    </>
  );
}

/** M7 (capacitación 2026-12-03): el selector numeraba inicio y fin ("1 start", "7 end") y la ficha solo las preguntas,
 *  así que "Pregunta 5" era la 6 del selector. Ahora cuenta como la ficha: los datos automáticos, los cálculos y las
 *  notas van sin número. */
export function numerarComoLaFicha<T extends { baseType: string }>(variables: readonly T[]): { v: T; numero: string }[] {
  let n = 0;
  return variables.map((v) => {
    const sinNumero = esMetadato(v.baseType) || v.baseType === "calculate" || v.baseType === "note";
    return { v, numero: sinNumero ? "" : String(++n) };
  });
}
