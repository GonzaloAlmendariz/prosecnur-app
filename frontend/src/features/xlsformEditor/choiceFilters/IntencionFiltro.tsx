// Edición por intención (E5, 2026-10-20): cuatro formas de filtro dichas por lo que hacen, y la configuración de cada
// una. La comparten el editor del detalle y el diálogo «Nuevo filtro». El filtro fijo se configura con columna y valor
// y luego se marca en la lista, nunca escribiendo la expresión.

import { useRef, type KeyboardEvent } from "react";
import type { XlsformEditorSheet } from "../../../api/multiIntegrado";
import { ArrowRight } from "../../../vendor/lucide-react";
import { columnaSugerida, columnaYaLlena, columnasPosibles } from "./cascada";
import { leerComparacion, leerEmpieza, leerNoMarcado, type FormaIntento, type Intento, type OperadorComparacion } from "./escrituraFiltros";
import type { AnalisisFiltro } from "./modeloFiltros";
import { SelectorPreguntaFiltro, type PreguntaElegible } from "./SelectorPreguntaFiltro";
import { candidatasDeLaLista, columnasNumericasDeLista } from "./candidatasFiltro";
import { fraseComparacion } from "./fraseComparacion";
import { asignacionesPorOpcion } from "./porOpcion";
import { CondicionesPorOpcion } from "./CondicionesPorOpcion";

/** Cada forma con un ejemplo de lo que hace: de qué respuesta parte y qué opciones deja (maqueta del 2026-11-19). */
export const INTENCIONES: { forma: FormaIntento; titulo: string; detalle: string; ejemplo: [string, string] }[] = [
  { forma: "cascada", titulo: "Cascada", detalle: "Opciones según la respuesta de otra pregunta.", ejemplo: ["Departamento", "Sus provincias"] },
  { forma: "marcado", titulo: "Marcadas en otra pregunta", detalle: "Repite solo lo que se marcó antes. Las dos preguntas usan la misma lista.", ejemplo: ["Medios que usa", "El principal, o su orden"] },
  { forma: "noMarcado", titulo: "Sin las ya marcadas", detalle: "Quita lo que se marcó en otra pregunta con la misma lista.", ejemplo: ["Primer medio", "Los demás medios"] },
  { forma: "empieza", titulo: "Por inicio del código", detalle: "Opciones cuyo código empieza con la respuesta de otra pregunta.", ejemplo: ["Departamento 04", "Provincias 0401, 0402"] },
  { forma: "comparacion", titulo: "Comparación numérica", detalle: "Opciones según un número respondido.", ejemplo: ["Edad 35", "Programas desde 18"] },
  { forma: "opcion", titulo: "Por opción", detalle: "Cada opción aparece siempre o con una respuesta de otra pregunta.", ejemplo: ["Trabaja, estudia", "Apoyos que le tocan"] },
  { forma: "fijo", titulo: "Subconjunto fijo", detalle: "Las mismas opciones en toda entrevista.", ejemplo: ["Lista de países", "Los más frecuentes"] },
  { forma: "expresion", titulo: "Expresión", detalle: "Filtro escrito a mano, para lo que no cabe en las otras formas.", ejemplo: ["Una condición", "Las que la cumplen"] },
];

/** El intento con que arranca cada forma: lo que ya tiene el filtro si es de esa forma, o un punto de partida. */
export function intentoInicial(forma: FormaIntento, a: AnalisisFiltro | null, pregunta: string, choices: XlsformEditorSheet, lista = a?.lista ?? ""): Intento {
  if (forma === "cascada") return { forma, madre: a?.cascada?.madre ?? "", columna: a?.cascada?.columna ?? "" };
  if (forma === "marcado") return { forma, madre: a?.cascada?.forma === "marcada" && a.cascada.columna === "name" ? a.cascada.madre : "" };
  if (forma === "noMarcado") return { forma, madre: (a && leerNoMarcado(a.expresion)) ?? "" };
  if (forma === "empieza") return { forma, madre: (a && leerEmpieza(a.expresion)) ?? "" };
  if (forma === "comparacion") {
    const c = a ? leerComparacion(a.expresion) : null;
    // Solo una columna que la lista ya llena con números; si no tiene ninguna, el nombre de la nueva se escribe a mano.
    return { forma, columna: c?.columna ?? columnasNumericasDeLista(choices, lista)[0] ?? "", operador: c?.operador ?? "<=", pregunta: c?.pregunta ?? "" };
  }
  if (forma === "opcion") return { forma, asignaciones: a?.porOpcion ? asignacionesPorOpcion(choices, a.lista, a.porOpcion) : {} };
  if (forma === "fijo") {
    if (a?.fijo?.forma === "columna") return { forma, columna: a.fijo.columna, valor: a.fijo.valor };
    return { forma, columna: columnaLibre(choices, `solo_${pregunta}`), valor: "si" };
  }
  return { forma, texto: a?.expresion ?? "" };
}

function columnaLibre(choices: XlsformEditorSheet, base: string): string {
  const limpia = base.replace(/[^\w.-]/g, "_");
  let n = limpia;
  for (let i = 2; choices.columns.includes(n) && i < 100; i += 1) n = `${limpia}_${i}`;
  return n;
}

export function TarjetasIntencion({ valor, onCambio, columnas = 4, noDisponibles = {} }: {
  valor: FormaIntento | null;
  onCambio: (f: FormaIntento) => void;
  columnas?: 2 | 4;
  /** Formas que no se pueden armar, con su motivo (`formasNoDisponibles`): se ven, deshabilitadas, con la causa. */
  noDisponibles?: Partial<Record<FormaIntento, string>>;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const mover = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    // Las flechas saltan las formas deshabilitadas.
    for (let paso = 1; paso <= INTENCIONES.length; paso += 1) {
      const j = (i + d * paso + INTENCIONES.length * paso) % INTENCIONES.length;
      const forma = INTENCIONES[j]!.forma;
      if (noDisponibles[forma]) continue;
      onCambio(forma);
      refs.current[j]?.focus();
      return;
    }
  };
  const primeraDisponible = INTENCIONES.findIndex((x) => !noDisponibles[x.forma]);
  return (
    <div className={`xcf-intenciones is-${columnas}`} role="radiogroup" aria-label="Forma del filtro">
      {INTENCIONES.map((x, i) => {
        const on = valor === x.forma;
        const motivo = noDisponibles[x.forma];
        const idMotivo = motivo ? `xcf-intencion-motivo-${x.forma}` : undefined;
        return (
          <button
            key={x.forma}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={Boolean(motivo)}
            aria-describedby={idMotivo}
            tabIndex={on || (valor === null && i === primeraDisponible) ? 0 : -1}
            className={[on ? "xcf-intencion is-on" : "xcf-intencion", motivo ? "is-no-disponible" : ""].filter(Boolean).join(" ")}
            onClick={() => onCambio(x.forma)}
            onKeyDown={(e) => mover(e, i)}
          >
            <b>{x.titulo}</b>
            <span>{x.detalle}</span>
            {motivo ? (
              <span id={idMotivo} className="xcf-intencion__motivo">{motivo}</span>
            ) : (
              <span className="xcf-intencion__ej" aria-label={`Por ejemplo: ${x.ejemplo[0]}, y luego ${x.ejemplo[1]}`}>
                <em>{x.ejemplo[0]}</em><ArrowRight size={13} aria-hidden="true" /><em>{x.ejemplo[1]}</em>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

type ConfigProps = {
  intento: Intento;
  onCambio: (i: Intento) => void;
  /** Preguntas de selección anteriores a la filtrada (madre o habilitadoras). */
  candidatas: readonly PreguntaElegible[];
  /** Preguntas numéricas anteriores (entero, decimal o cálculo), para «según un número». */
  numericas?: readonly PreguntaElegible[];
  choices: XlsformEditorSheet;
  /** Lista de la pregunta filtrada: para reconocer en choices una columna de cascada ya llena. */
  listaHija?: string;
  /** Códigos de las respuestas de una pregunta (la madre de la cascada). */
  codigosDe?: (pregunta: string) => readonly string[];
};

const OPERADORES: { op: OperadorComparacion; texto: string }[] = [
  { op: "<=", texto: "es menor o igual que" },
  { op: "<", texto: "es menor que" },
  { op: ">=", texto: "es mayor o igual que" },
  { op: ">", texto: "es mayor que" },
];

export function ConfigIntento({ intento, onCambio, candidatas, numericas = [], choices, listaHija, codigosDe }: ConfigProps) {
  if (intento.forma === "marcado" || intento.forma === "noMarcado" || intento.forma === "empieza") {
    const empieza = intento.forma === "empieza";
    const rotulo = empieza ? "Pregunta con el código de inicio" : "Pregunta donde se marcaron";
    // Repetir o quitar lo marcado solo tiene sentido entre preguntas con la misma lista (H10).
    const ofrecidas = empieza ? candidatas : candidatasDeLaLista(candidatas, listaHija);
    return (
      <div className="xcf-config">
        <div className="xcf-campo">
          <span className="xcf-campo__rot">{rotulo}</span>
          {ofrecidas.length
            ? <SelectorPreguntaFiltro preguntas={ofrecidas} elegidas={intento.madre ? [intento.madre] : []} onElegir={(madre) => onCambio({ ...intento, madre })} etiqueta={rotulo} />
            : <p className="xcf-nota">{empieza || !listaHija ? "No hay preguntas de selección antes de esta." : <>No hay preguntas antes de esta con la lista <code>{listaHija}</code>.</>}</p>}
          {empieza
            ? <span className="xcf-nota">Los códigos de esta lista tienen que empezar con los de la otra: 0401 va con 04.</span>
            : ofrecidas.length && listaHija ? <span className="xcf-nota">Solo las preguntas con la lista <code>{listaHija}</code>.</span> : null}
        </div>
      </div>
    );
  }
  if (intento.forma === "comparacion") {
    // La lista ofrece solo sus columnas con números; una nueva se nombra a mano (H11).
    const columnasNumero = listaHija ? columnasNumericasDeLista(choices, listaHija) : [];
    const notaColumnaNumero = !intento.columna
      ? (columnasNumero.length ? "Elige una columna de la lista o escribe el nombre de una nueva." : "La lista no tiene columnas con números. Escribe el nombre de la columna nueva.")
      : columnasNumero.includes(intento.columna) ? "Ya existe en la lista: se usan sus números."
        : choices.columns.includes(intento.columna) ? "Existe en choices, sin números para esta lista: el número de cada opción se escribe en la lista."
          : "Columna nueva en choices, vacía: el número de cada opción se escribe en la lista.";
    return (
      <div className="xcf-config">
        <p className="xcf-frase">
          {fraseComparacion({
            columna: intento.columna,
            operador: OPERADORES.find((o) => o.op === intento.operador)?.texto ?? "",
            pregunta: numericas.find((n) => n.name === intento.pregunta)?.titulo || intento.pregunta,
          })}
        </p>
        <div className="xcf-config is-fila">
          <label className="xcf-campo">
            <span className="xcf-campo__rot">Columna de la lista con el número</span>
            <input className="xcf-input is-mono" value={intento.columna} spellCheck={false} placeholder="Nombre de la columna" list="xcf-columnas-numero"
              onChange={(e) => onCambio({ ...intento, columna: e.target.value.trim() })} />
            <datalist id="xcf-columnas-numero">
              {columnasNumero.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>
          <label className="xcf-campo is-operador">
            <span className="xcf-campo__rot">Comparación</span>
            <select className="xcf-input" value={intento.operador} onChange={(e) => onCambio({ ...intento, operador: e.target.value as OperadorComparacion })}>
              {OPERADORES.map((o) => <option key={o.op} value={o.op}>{o.texto}</option>)}
            </select>
          </label>
        </div>
        <div className="xcf-campo">
          <span className="xcf-campo__rot">Respuesta numérica</span>
          {numericas.length
            ? <SelectorPreguntaFiltro preguntas={numericas} elegidas={intento.pregunta ? [intento.pregunta] : []} onElegir={(pregunta) => onCambio({ ...intento, pregunta })} etiqueta="Respuesta numérica" />
            : <p className="xcf-nota">No hay preguntas numéricas antes de esta.</p>}
          <span className="xcf-nota">{notaColumnaNumero}</span>
        </div>
      </div>
    );
  }
  if (intento.forma === "cascada") {
    const llenaDe = (madre: string) => (listaHija && codigosDe ? columnaYaLlena(choices, listaHija, codigosDe(madre)) : null);
    const elegir = (madre: string) => {
      const auto = !intento.columna || intento.columna.startsWith("filtro_") || !!llenaDe(intento.madre);
      // Si la lista ya trae una columna con los códigos de la madre (pegada o del Banco), se usa esa.
      onCambio({ ...intento, madre, columna: auto ? llenaDe(madre)?.columna ?? columnaSugerida(choices, madre) : intento.columna });
    };
    const llena = intento.madre ? llenaDe(intento.madre) : null;
    const opciones = (n: number) => (n === 1 ? "1 opción" : `${n} opciones`);
    return (
      <div className="xcf-config">
        <div className="xcf-campo">
          <span className="xcf-campo__rot">Pregunta de la que depende</span>
          {candidatas.length
            ? <SelectorPreguntaFiltro preguntas={candidatas} elegidas={intento.madre ? [intento.madre] : []} onElegir={elegir} etiqueta="Pregunta de la que depende" />
            : <p className="xcf-nota">No hay preguntas de selección antes de esta.</p>}
        </div>
        <label className="xcf-campo">
          <span className="xcf-campo__rot">Columna de la lista que guarda la respuesta</span>
          <input className="xcf-input is-mono" value={intento.columna} spellCheck={false} list="xcf-columnas-choices" onChange={(e) => onCambio({ ...intento, columna: e.target.value.trim() })} />
          <datalist id="xcf-columnas-choices">
            {columnasPosibles(choices).map((c) => <option key={c} value={c} />)}
          </datalist>
          <span className="xcf-nota">
            {llena && llena.columna === intento.columna
              ? `Ya existe en choices con ${opciones(llena.asignadas)} asignadas a una respuesta: se conservan.`
              : choices.columns.includes(intento.columna) ? "Ya existe en choices: se conservan sus valores." : "Se crea vacía; después se marca qué opción va con cada respuesta."}
          </span>
        </label>
      </div>
    );
  }
  if (intento.forma === "opcion") {
    return (
      <div className="xcf-config">
        {listaHija ? (
          <CondicionesPorOpcion lista={listaHija} choices={choices} candidatas={candidatas} asignaciones={intento.asignaciones}
            onCambio={(asignaciones) => onCambio({ ...intento, asignaciones })} />
        ) : null}
      </div>
    );
  }
  if (intento.forma === "fijo") {
    return (
      <div className="xcf-config is-fila">
        <label className="xcf-campo">
          <span className="xcf-campo__rot">Columna que marca las opciones</span>
          <input className="xcf-input is-mono" value={intento.columna} spellCheck={false} onChange={(e) => onCambio({ ...intento, columna: e.target.value.trim() })} />
        </label>
        <label className="xcf-campo is-corto">
          <span className="xcf-campo__rot">Valor</span>
          <input className="xcf-input is-mono" value={intento.valor} spellCheck={false} onChange={(e) => onCambio({ ...intento, valor: e.target.value })} />
        </label>
        <span className="xcf-nota">{choices.columns.includes(intento.columna) ? "Ya existe en choices: se conservan sus marcas." : "Se crea con todas las opciones marcadas. Luego desmarcas en la lista."}</span>
      </div>
    );
  }
  return (
    <div className="xcf-config">
      <label className="xcf-campo">
        <span className="xcf-campo__rot">Expresión del filtro</span>
        <textarea className="xcf-input is-mono xcf-expresion" rows={3} spellCheck={false} value={intento.texto} onChange={(e) => onCambio({ ...intento, texto: e.target.value })} />
      </label>
    </div>
  );
}
