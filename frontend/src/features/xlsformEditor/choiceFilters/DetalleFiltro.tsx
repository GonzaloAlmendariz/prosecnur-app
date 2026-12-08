// Detalle del filtro elegido. Rediseño del 2026-11-19 (maqueta aprobada por Gonzalo): la cabecera dice de qué
// preguntas depende y qué pregunta filtra, los avisos llevan "Ver el caso" y su arreglo de un clic cuando es seguro, y
// debajo va una sola zona de trabajo, "Opciones que se muestran", donde se eligen las respuestas y se editan las opciones.
// Un filtro en conflicto (su columna no existe en la lista) muestra en su lugar qué columnas pide y cuáles hay.

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { CirclePlay, Pencil } from "../../../vendor/lucide-react";
import type { BuilderNode } from "../types";
import { LECTURA_FILA_ROTA } from "../reglas/motor/filaRota";
import { EditarEnConstructor } from "../shell/EditarEnConstructor";
import { conExpresion, reemplazarCodigos, renombrarColumna } from "./escrituraFiltros";
import type { FraseFiltro } from "./fraseFiltro";
import { ChipEstado } from "./ListaFiltros";
import { nombreDeTipo, respuestasIniciales, type AnalisisFiltro, type Diagnostico, type Respuestas } from "./modeloFiltros";
import { RelacionFiltro } from "./RelacionFiltro";
import type { PreguntaElegible } from "./SelectorPreguntaFiltro";
import { ZonaEncuestado } from "./ZonaEncuestado";
import { PulsoButton } from "../../../components/PulsoButton";

type Props = {
  id: string;
  a: AnalisisFiltro;
  frase: FraseFiltro | undefined;
  workbook: XlsformEditorWorkbook | null;
  porNombre: ReadonlyMap<string, BuilderNode>;
  candidatas: readonly PreguntaElegible[];
  onWorkbook: ((wb: XlsformEditorWorkbook) => void) | null;
  onEditarFiltro: (() => void) | null;
  onEditar?: (fila: number) => void;
  /** "Abrir en Probar": la prueba del formulario con esta pregunta a la vista. */
  onProbar?: (pregunta: string) => void;
  /** El editor por intención, cuando está abierto: va arriba, con su barra fija. */
  editor: ReactNode;
  aviso: ReactNode;
};

const DURACION_DESTELLO = 2400;
const lista = (xs: readonly string[], n = 6) => (xs.length > n ? `${xs.slice(0, n).join(", ")} y ${xs.length - n} más` : xs.join(", "));
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : `${n} ${varios}`);

export function DetalleFiltro({ id, a, frase, workbook, porNombre, candidatas, onWorkbook, onEditarFiltro, onEditar, onProbar, editor, aviso }: Props) {
  const choices = workbook?.choices ?? { columns: [], rows: [] };
  const [respuestas, setRespuestas] = useState<Respuestas>(() => respuestasIniciales(a, choices));
  const [resaltadas, setResaltadas] = useState<ReadonlySet<string>>(new Set());
  const [destello, setDestello] = useState(false);
  const [anuncio, setAnuncio] = useState("");
  const raiz = useRef<HTMLDivElement>(null);
  const editable = !!workbook && !!onWorkbook;
  const escribir = (wb: XlsformEditorWorkbook) => onWorkbook?.(wb);
  const etiquetaDe = (cod: string) => a.opciones.find((o) => o.codigo === cod)?.etiqueta ?? cod;

  useEffect(() => {
    if (!resaltadas.size && !destello) return;
    const t = window.setTimeout(() => { setResaltadas(new Set()); setDestello(false); }, DURACION_DESTELLO);
    return () => window.clearTimeout(t);
  }, [resaltadas, destello]);

  const verCaso = (d: Diagnostico) => {
    if (d.clase === "vacia" && d.entrada) {
      const e = a.entradas.find((x) => x.nombre === d.entrada);
      setRespuestas((r) => ({ ...r, [d.entrada]: e?.multiple ? [d.respuestas[0]!] : d.respuestas[0]! }));
      setDestello(true);
      raiz.current?.querySelector(".xfz-zona")?.scrollIntoView({ block: "nearest", behavior: movimiento() });
    } else if (d.clase === "nunca") {
      setResaltadas(new Set(d.opciones));
      window.requestAnimationFrame(() => raiz.current?.querySelector(`[data-opcion="${CSS.escape(d.opciones[0]!)}"]`)?.scrollIntoView({ block: "nearest", behavior: movimiento() }));
    }
  };

  const textoDiag = (d: Diagnostico): { titulo: ReactNode; sub: ReactNode; arreglo: { texto: string; aplicar: () => void } | null; ver: boolean } => {
    if (d.clase === "rota") return { titulo: `${LECTURA_FILA_ROTA}.`, sub: "No filtra ninguna opción. Corrígela en el Constructor.", arreglo: null, ver: false };
    if (d.clase === "conflicto") {
      return {
        titulo: <>La columna <code>{d.columna}</code> no existe en la lista <code>{a.lista}</code></>,
        sub: d.sugerida ? <>La lista tiene <code>{d.sugerida}</code>. La pregunta sale vacía.</> : "La pregunta sale vacía.",
        arreglo: d.sugerida && workbook ? { texto: `Usar ${d.sugerida}`, aplicar: () => escribir(conExpresion(workbook, a.fila, renombrarColumna(a.expresion, d.columna, d.sugerida!))) } : null,
        ver: false,
      };
    }
    if (d.clase === "vacia") {
      if (!d.entrada) return { titulo: "La lista queda vacía siempre", sub: "Ninguna opción cumple el filtro.", arreglo: null, ver: false };
      const e = a.entradas.find((x) => x.nombre === d.entrada);
      const nombres = d.respuestas.map((r) => e?.respuestas?.find((x) => x.codigo === r)?.etiqueta ?? r);
      return {
        titulo: d.respuestas.length === 1 ? <>Con <b>{nombres[0]}</b> la lista queda vacía</> : <>La lista queda vacía con {d.respuestas.length} respuestas</>,
        sub: d.respuestas.length === 1 ? <>Ninguna opción tiene <code>{d.respuestas[0]}</code>.</> : lista(nombres, 4),
        arreglo: null,
        ver: true,
      };
    }
    const cambios = d.arreglo?.cambios ?? [];
    return {
      titulo: plural(d.opciones.length, "1 opción nunca se muestra", "opciones nunca se muestran"),
      sub: <>{lista(d.opciones.map(etiquetaDe))}.{cambios.length === 1 ? <> Usan <code>{cambios[0]!.de}</code> y la respuesta es <code>{cambios[0]!.a}</code>.</> : null}</>,
      arreglo: d.arreglo && workbook
        ? { texto: cambios.length === 1 ? `Cambiar ${cambios[0]!.de} por ${cambios[0]!.a}` : `Corregir ${cambios.length} códigos`, aplicar: () => escribir(reemplazarCodigos(workbook, a.lista, d.arreglo!.columna, cambios)) }
        : null,
      ver: true,
    };
  };

  // En conflicto la columna del filtro no existe en la lista: no hay qué previsualizar, solo qué corregir.
  const conflicto = (() => {
    if (a.estado.clase === "conflicto") {
      const propias = choices.columns.filter((c) => !["list_name", "name"].includes(c) && !c.startsWith("label") && !c.startsWith("media"));
      return (
        <div className="xcf-matriz">
          <div className="xcf-matriz__cab"><h4>{a.columnas.length ? "Columnas de la lista" : "Expresión"}</h4></div>
          {a.columnas.length ? (
            <p className="xcf-nota">El filtro pide {a.columnas.map((c, i) => <span key={c}>{i ? ", " : ""}<code>{c}</code></span>)}. En choices hay {propias.length ? propias.slice(0, 12).map((c, i) => <span key={c}>{i ? ", " : ""}<code>{c}</code></span>) : "solo name y label"}.</p>
          ) : <p className="xcf-nota">El filtro repite el nombre de la pregunta en lugar de una condición.</p>}
          <pre className="xcf-codigo">{a.expresion}</pre>
        </div>
      );
    }
    return null;
  })();

  return (
    <div ref={raiz} id={id} className="xcf-detalle" role="region" aria-label={`Filtro de ${a.pregunta}`} data-qa-geometry-member="" data-qa-geometry-capacity="owned" data-qa-scroll-owner="filtros-detalle">
      {editor}
      {aviso}
      <header className="xcf-detalle__cab">
        <div className="xcf-detalle__meta">
          <span className="xcf-chip">{nombreDeTipo(a)}</span>
          <ChipEstado estado={a.estado} />
          <code className="xcf-detalle__codigo">{a.pregunta}</code>
          <span className="xcf-esp" />
          {onProbar ? <PulsoButton variant="ghost" size="sm" onClick={() => onProbar(a.pregunta)}><CirclePlay size={13} aria-hidden="true" /> Abrir en Probar</PulsoButton> : null}
          {onEditarFiltro ? <PulsoButton variant="secondary" size="sm" onClick={onEditarFiltro}><Pencil size={13} aria-hidden="true" /> Editar filtro</PulsoButton> : null}
          {onEditar ? <EditarEnConstructor onEditar={() => onEditar(a.fila)} /> : null}
        </div>
        <RelacionFiltro a={a} porNombre={porNombre} />
        {frase?.aviso ? <p className="xcf-aviso">{frase.aviso}</p> : null}
        {a.compartidaCon.length && (a.tipo === "cascada" || a.tipo === "fijo") && a.columnas.length ? (
          <p className="xcf-nota">
            La columna <code>{a.columnas[0]}</code> también filtra {a.compartidaCon.slice(0, 4).map((n, i) => <span key={n}>{i ? ", " : ""}<code>{n}</code></span>)}
            {a.compartidaCon.length > 4 ? ` y ${a.compartidaCon.length - 4} más` : ""}. Editarla las cambia también.
          </p>
        ) : null}
      </header>
      {a.diagnosticos.length ? (
        <ul className="xcf-diags" aria-label="Diagnóstico">
          {a.diagnosticos.map((d, i) => {
            const t = textoDiag(d);
            const grave = d.clase !== "nunca";
            return (
              <li key={i} className={grave ? "xcf-diag is-grave" : "xcf-diag"}>
                <span className="xcf-diag__icono" aria-hidden="true">!</span>
                <span className="xcf-diag__texto"><span className="xcf-diag__titulo">{t.titulo}</span><span className="xcf-diag__sub">{t.sub}</span></span>
                {t.arreglo && editable ? <PulsoButton variant="secondary" size="sm" onClick={t.arreglo.aplicar}>{t.arreglo.texto}</PulsoButton> : null}
                {t.ver ? <PulsoButton variant="ghost" size="sm" onClick={() => verCaso(d)}>Ver el caso</PulsoButton> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {conflicto ?? (
        <ZonaEncuestado a={a} choices={choices} workbook={workbook} porNombre={porNombre} candidatas={candidatas}
          respuestas={respuestas} onRespuesta={(n, v) => setRespuestas((r) => ({ ...r, [n]: v }))}
          resaltadas={resaltadas} destello={destello} frase={frase} onWorkbook={onWorkbook} onAnunciar={setAnuncio} />
      )}
      <p className="xcf-oculto" aria-live="polite" role="status">{anuncio}</p>
    </div>
  );
}

function movimiento(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
