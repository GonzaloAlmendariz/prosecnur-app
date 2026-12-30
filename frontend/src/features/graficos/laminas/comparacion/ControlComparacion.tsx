// Controles de los ajustes de la comparación que no son un interruptor, un número o una lista cerrada: un texto o un
// color por público, el público resaltado, un color suelto y los títulos entre las filas. Trabajan sobre los públicos que
// el gráfico compara, no sobre todas las bases del estudio.

import { useContext, useId } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Plus, X } from "../../../../vendor/lucide-react";
import { ColorDelInforme } from "../../estilo/ColorDelInforme";
import { useVariables } from "../../useVariables";
import { AyudaGlobo } from "../AyudaGlobo";
import { ContextoGrafico, useEdicionUi } from "../editorGrafico/graficoEnEdicion";
import type { CampoDato, ControlDato } from "../argsDatosGrafico";
import { opcionesDe } from "../brecha/modeloBrechaGrupos";
import { ListaColores } from "../colores/ColoresGrafico";
import { rotuloConAyuda } from "../tarjetaGrafico/rotuloConAyuda";
import {
  conValorDePublico, cuantasPreguntas, filaLibre, publicosComparados, seccionesDe, valoresPorPublico, type PublicoComparado,
} from "./publicosDeLaComparacion";
import "../datosBase/datosBase.css";
import "./comparacion.css";

const PROPIOS: ReadonlySet<ControlDato> = new Set<ControlDato>(["textos_publico", "colores_publico", "publico", "color", "secciones_filas"]);
export const esControlComparacion = (c: ControlDato): boolean => PROPIOS.has(c);

type Props = {
  campo: CampoDato;
  valor: unknown;
  args: Readonly<Record<string, unknown>>;
  ayuda: string;
  onCambio: (v: unknown) => void;
};

/** Los colores que dibuja el motor sin elección propia (lamina_calor_publicos.R y lamina_diferencias.R). */
const COLOR_DE_FABRICA: Readonly<Record<string, string>> = { color_bajo: "#FFFFFF" };
const AZUL = "#081F5C";
const NINGUNO = "__ninguno";
/** Con una regla no se sabe cuántas filas saldrán: se ofrecen las que caben en una lámina. */
const FILAS_MAXIMAS = 14;

export function ControlComparacion({ campo, valor, args, ayuda, onCambio }: Props) {
  const id = useId();
  const { variables } = useVariables();
  const { arg, rotulo, control, placeholder } = campo;
  const grafico = useContext(ContextoGrafico);
  const dibujo = useEdicionUi((s) => (grafico ? s.dibujos[`${grafico.slideId}|${grafico.slot}`] : undefined));
  // Sin color propio se muestra el que la lámina dibuja, en el mismo orden de los públicos.
  const dibujado = (i: number, n: number): string | null => {
    const hex = dibujo?.forma === "brecha" && dibujo.grupos.length === n ? dibujo.grupos[i]?.color : dibujo?.forma === "paneles" ? AZUL : null;
    return hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : null;
  };
  const publicos = publicosComparados(args, typeof args.cruce === "string" && args.cruce ? opcionesDe(variables, args.cruce) : []);
  const titulo = <span className="pulso-f6-dato-rotulo" id={id}>{rotuloConAyuda(rotulo, ayuda ? <AyudaGlobo rotulo={rotulo} detalle={ayuda} /> : null)}</span>;

  if (control === "color") {
    const propio = typeof valor === "string" && valor ? valor : null;
    return (
      <ColorDelInforme rotulo={rotulo} valor={propio ?? COLOR_DE_FABRICA[arg.name] ?? AZUL} propio={propio !== null} origen="Por defecto"
        onElegir={onCambio} onDelFormato={() => onCambio(null)} />
    );
  }
  if (control === "secciones_filas") {
    return (
      <div className="pulso-f6-dato is-apilado" role="group" aria-labelledby={id}>
        {titulo}
        <Secciones filas={cuantasPreguntas(args) ?? FILAS_MAXIMAS} valor={valor} onCambio={onCambio} />
      </div>
    );
  }
  if (!publicos.length) return null;
  if (control === "publico") {
    const guardado = typeof valor === "string" && publicos.some((p) => p.clave === valor) ? valor : NINGUNO;
    return (
      <div className="pulso-f6-dato">
        {titulo}
        <PulsoSelect size="sm" className="pulso-f6-dato-select" ariaLabel={rotulo} value={guardado}
          options={[{ value: NINGUNO, label: "Ninguno" }, ...publicos.map((p) => ({ value: p.clave, label: p.nombre }))]}
          onValueChange={(v) => onCambio(v === NINGUNO ? null : v)} />
      </div>
    );
  }
  if (control === "colores_publico") {
    const mapa = valoresPorPublico(valor);
    return (
      <ListaColores rotulo={rotulo} ayuda={ayuda} filas={publicos.map((p, i) => ({ nombre: p.nombre, hex: mapa[p.clave] ?? dibujado(i, publicos.length), origen: mapa[p.clave] ? "propio" as const : "informe" as const }))}
        onElegir={(nombre, hex) => { const p = publicos.find((x) => x.nombre === nombre); if (p) onCambio(conValorDePublico(valor, p.clave, hex?.toUpperCase() ?? null)); }} />
    );
  }
  return <TextosPorPublico titulo={titulo} id={id} rotulo={rotulo} publicos={publicos} valor={valor} vacio={placeholder} onCambio={onCambio} />;
}

function TextosPorPublico({ titulo, id, rotulo, publicos, valor, vacio, onCambio }: {
  titulo: JSX.Element; id: string; rotulo: string; publicos: readonly PublicoComparado[]; valor: unknown;
  /** Lo que se lee en la caja vacía; sin él, el nombre del público. */
  vacio: string | null;
  onCambio: (v: unknown) => void;
}) {
  const mapa = valoresPorPublico(valor);
  return (
    <div className="pulso-f6-dato is-apilado pulso-f6-nombres-base pulso-f6-nombres-publico" role="group" aria-labelledby={id}>
      {titulo}
      {publicos.map((p) => (
        <label key={p.clave} className="pulso-f6-nombres-base-fila">
          <span className="pulso-f6-nombres-base-clave" title={p.nombre}>{p.nombre}</span>
          <input className="pulso-f6-input" value={mapa[p.clave] ?? ""} placeholder={vacio ?? p.nombre} aria-label={`${rotulo}: ${p.nombre}`}
            onChange={(e) => onCambio(conValorDePublico(valor, p.clave, e.target.value))} />
        </label>
      ))}
    </div>
  );
}

function Secciones({ filas, valor, onCambio }: { filas: number; valor: unknown; onCambio: (v: unknown) => void }) {
  const secciones = seccionesDe(valor);
  const libre = filaLibre(secciones, filas);
  const guardar = (s: typeof secciones) => onCambio(s.length ? [...s].sort((a, b) => a.desde - b.desde) : null);
  return (
    <>
      {secciones.map((s) => (
        <div key={s.desde} className="pulso-f6-secciones-fila">
          <PulsoSelect size="sm" ariaLabel={`Fila del título "${s.texto}"`} value={String(s.desde)}
            options={Array.from({ length: Math.max(filas, s.desde) }, (_, i) => i + 1).filter((n) => n === s.desde || !secciones.some((o) => o.desde === n))
              .map((n) => ({ value: String(n), label: `Fila ${n}` }))}
            onValueChange={(v) => guardar(secciones.map((o) => (o.desde === s.desde ? { ...o, desde: Number(v) } : o)))} />
          <input className="pulso-f6-input" value={s.texto} placeholder="Título" aria-label={`Título antes de la fila ${s.desde}`}
            onChange={(e) => guardar(secciones.map((o) => (o.desde === s.desde ? { ...o, texto: e.target.value } : o)))} />
          <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Quitar el título de la fila ${s.desde}`} title="Quitar"
            onClick={() => guardar(secciones.filter((o) => o.desde !== s.desde))}><X aria-hidden="true" /></PulsoButton>
        </div>
      ))}
      {libre !== null && (
        <PulsoButton variant="secondary" size="sm" className="pulso-f6-secciones-agregar" onClick={() => guardar([...secciones, { desde: libre, texto: "" }])}>
          <Plus size={14} aria-hidden="true" /> Agregar título
        </PulsoButton>
      )}
    </>
  );
}
