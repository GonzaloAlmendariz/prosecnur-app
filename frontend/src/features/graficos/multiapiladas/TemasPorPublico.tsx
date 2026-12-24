// G12 parte 2: «Públicos por tema» como una tarjeta por tema —su nombre y una línea por público con la pregunta
// equivalente—, en lugar de «Clave», chips con la referencia cruda y bloques repetidos en cada tema. La pregunta se
// muestra por su etiqueta (la de Procesamiento) y el código pequeño; una pregunta con otra escala se marca en su línea.

// P20: la matriz de equivalencias sugiere la pregunta de cada público vacío y la lámina decide (enmienda al ADR 0103).
// ADR 0104: sólo sugiere lo que la persona declaró; no hay sugerencia «parecida».

import { Fragment, useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Link2, Plus, X } from "../../../vendor/lucide-react";
import VariablePicker from "../VariablePicker";
import type { VarWithSource } from "../useVariables";
import { parseVarRef } from "../useVariables";
import { buscar, conRef, nombrePublico, refDePublico, otraEscala, type TemaPublicos } from "./temasPublicos";
import { cabeOtroTema, MAX_BARRAS_MULTIAPILADAS, MOTIVO_TOPE } from "./topeBarras";
import { aplicablesEnLote, SIN_MATRIZ, sugerenciasDeTema, type FuentesMatriz, type SugerenciaPublico } from "./sugerenciasMatriz";
import { formatoConteo } from "../../../lib/formatoNumero";
import { PulsoButton } from "../../../components/PulsoButton";

export { conRef, nombrePublico, otraEscala, refDePublico, type TemaPublicos };

/** Desde cuántos temas la lista empieza contraída entera; con dos, el primero queda abierto. */
const TEMAS_EN_LISTA = 3;

type Props = {
  temas: readonly TemaPublicos[];
  publicos: readonly string[];
  variables: readonly VarWithSource[];
  onChange: (next: TemaPublicos[]) => void;
  nuevoTema: (n: number) => TemaPublicos;
  /** Lo que la matriz de equivalencias sabe; sin matriz no se sugiere nada. */
  matriz?: FuentesMatriz;
  /** Tipos de pregunta que ofrece el selector (radar, brecha y serie sólo aceptan opción única). */
  filtroTipo?: (tipo: string) => boolean;
  /** Barras que todavía caben en la multiapilada (topeBarras.ts); sin él no hay tope. */
  cupo?: number;
  /** Lo que queda si se agrega otra premisa (con dos o más vuelve el tope de seis). Sin él, `cupo`. */
  cupoOtroTema?: number;
  /** Barras que admite la lámina, para el aviso del público sin lugar. */
  tope?: number;
  /** Lo que va al lado de «Agregar tema» (el conteo de barras). */
  pie?: ReactNode;
  /** Un público puede no participar (multiapiladas): los que no tienen pregunta en un tema se ofrecen a su pie
   *  en lugar de ocupar una línea vacía. En el radar, la brecha y la serie participan todos. */
  publicosOpcionales?: boolean;
  /** Lo que va entre el tema `i` y el siguiente (D4: el separador del dumbbell). */
  entreTemas?: (i: number) => ReactNode;
};

function ChipSugerencia({ s, publico, variables, onAplicar }: { s: SugerenciaPublico; publico: string; variables: readonly VarWithSource[]; onAplicar: () => void }) {
  const v = buscar(variables, s.ref);
  const codigo = v?.name ?? s.ref;
  const etiqueta = v?.label || s.etiquetaEstandar;
  const prefijo = "Equivalente según la matriz";
  const nombre = `${prefijo} para ${nombrePublico(publico)}: ${codigo}${etiqueta ? ` (${etiqueta})` : ""}${s.otraEscala ? " (otra escala)" : ""}. Usarla`;
  return (
    <button type="button" className={`pulso-mapi-sugerencia${s.otraEscala ? " is-otra-escala" : ""}`}
            aria-label={nombre} title={nombre} onClick={onAplicar}>
      <Link2 size={12} aria-hidden="true" />
      <span className="pulso-mapi-sugerencia-texto">
        {prefijo}: <code>{codigo}</code>{etiqueta ? ` (${etiqueta})` : ""}
      </span>
      {s.otraEscala && <span className="pulso-mapi-sugerencia-escala">otra escala</span>}
    </button>
  );
}

export function TemasPorPublico({ temas, publicos, variables, onChange, nuevoTema, matriz = SIN_MATRIZ, filtroTipo, cupo = Infinity, cupoOtroTema = cupo, tope = MAX_BARRAS_MULTIAPILADAS, pie, entreTemas, publicosOpcionales = false }: Props) {
  const lista = temas.length ? temas : [nuevoTema(1)];
  // Con varios temas la lista se lee contraída, un renglón por tema; el incompleto queda abierto. Lo que se abre o se
  // cierra a mano manda sobre eso.
  const id = useId();
  const [aMano, setAMano] = useState<Readonly<Record<string, boolean>>>({});
  /** Públicos que se pidieron para un tema y todavía no tienen pregunta: "tema:público". */
  const [sumados, setSumados] = useState<ReadonlySet<string>>(new Set());
  const contraible = lista.length > 1;
  const estaAbierto = (t: TemaPublicos, i: number) => !contraible || (aMano[t.key] ?? (!t.vars.length || (i === 0 && lista.length < TEMAS_EN_LISTA)));
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= lista.length) return;
    const next = [...lista]; [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  const otroTema = cabeOtroTema(lista, publicos.length, cupoOtroTema);
  return (
    <div className="pulso-mapi-temas" data-qa-geometry-group="graficos/mapi-temas" data-qa-geometry-contract="intrinsic">
      {lista.map((tema, i) => {
        const sugerencias = sugerenciasDeTema(tema, publicos, variables, matriz);
        const lote = aplicablesEnLote(sugerencias);
        const loteCabe = lote.length <= cupo;
        const reemplazar = (t: TemaPublicos) => onChange(lista.map((x, j) => (j === i ? t : x)));
        const aplicar = (aplicadas: readonly SugerenciaPublico[]) => {
          const actualizado = aplicadas.reduce((t, s) => conRef(t, publicos, parseVarRef(s.ref).source ?? "", s.ref), tema);
          // Sin nombre todavía, el tema toma la etiqueta estándar de la matriz: es el nombre que el analista ya escribió allí.
          const titulo = tema.title.trim() || aplicadas.find((s) => s.etiquetaEstandar)?.etiquetaEstandar || "";
          reemplazar({ ...actualizado, title: titulo });
        };
        const abierto = estaAbierto(tema, i);
        const conEscalaAjena = tema.vars.some((r) => otraEscala(variables, tema, r));
        const nombre = tema.title.trim() || `Tema ${i + 1}`;
        // Un público que no entra en el tema solo ocupa una línea si se pidió o si la matriz le propone una pregunta.
        const usados = publicos.filter((p) => sumados.has(`${tema.key}:${p}`) || refDePublico(tema, p));
        const lineas = publicosOpcionales && usados.length ? publicos.filter((p) => usados.includes(p) || !!sugerencias[p]) : publicos;
        const fuera = publicos.filter((p) => !lineas.includes(p));
        return (
        <Fragment key={tema.key || i}>
        <div className="pulso-mapi-tarjeta" data-qa-geometry-member data-qa-geometry-group="graficos/mapi-tarjeta" data-qa-geometry-contract="intrinsic">
          <div className={`pulso-mapi-tema${contraible ? " is-contraible" : ""}`}>
            {contraible && (
              <PulsoButton variant="icon" tone="quiet" size="sm" className="pulso-mapi-tema-alternar" aria-expanded={abierto} aria-controls={`${id}-${i}`}
                aria-label={`${abierto ? "Contraer" : "Expandir"} ${nombre}`} onClick={() => setAMano((m) => ({ ...m, [tema.key]: !abierto }))}>
                <ChevronDown aria-hidden="true" />
              </PulsoButton>
            )}
            {/* Un enunciado largo se lee entero: el campo crece con su texto (multiapiladas.css, field-sizing). */}
            <textarea className="pulso-f6-input pulso-mapi-tema-nombre" rows={1} aria-label="Nombre del tema" value={tema.title} placeholder="Nombre del tema"
                   onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                   onChange={(e) => onChange(lista.map((t, j) => (j === i ? { ...t, title: e.target.value.replace(/\n/g, " ") } : t)))} />
            <span className="pulso-mapi-acciones">
              {lote.length > 0 && (
                <PulsoButton variant="secondary" size="sm" className="pulso-mapi-completar" onClick={() => aplicar(lote)}
                        disabled={!loteCabe} title={loteCabe ? undefined : MOTIVO_TOPE}
                        aria-label={`Completar con la matriz ${lote.length === 1 ? "el público vacío" : `los ${formatoConteo(lote.length)} públicos vacíos`} de ${tema.title.trim() || "este tema"}`}>
                  <Link2 aria-hidden="true" /> Completar con la matriz
                </PulsoButton>
              )}
              <PulsoButton variant="icon" tone="quiet" size="sm" aria-label="Subir el tema" disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUp aria-hidden="true" /></PulsoButton>
              <PulsoButton variant="icon" tone="quiet" size="sm" aria-label="Bajar el tema" disabled={i === lista.length - 1} onClick={() => mover(i, 1)}><ArrowDown aria-hidden="true" /></PulsoButton>
              <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label="Quitar el tema" onClick={() => onChange(lista.filter((_, j) => j !== i))}><X aria-hidden="true" /></PulsoButton>
            </span>
          </div>
          {!abierto && (
            <p className="pulso-mapi-tema-resumen">
              {tema.vars.length ? tema.vars.map((r) => nombrePublico(parseVarRef(r).source ?? "")).filter(Boolean).join(", ") : "Sin preguntas"}
              {conEscalaAjena && <span className="pulso-mapi-aviso">Otra escala</span>}
            </p>
          )}
          {abierto && <div id={`${id}-${i}`} className="pulso-mapi-lineas">
          {lineas.map((p) => {
            const ref = refDePublico(tema, p);
            const distinta = ref && otraEscala(variables, tema, ref);
            const sinCupo = !ref && cupo < 1;
            const sugerida = ref || sinCupo ? undefined : sugerencias[p];
            return (
              <div key={p} className={`pulso-mapi-linea${distinta ? " is-aviso" : ""}`}>
                <span className="pulso-mapi-pub">{nombrePublico(p)}</span>
                <div className="pulso-mapi-pregunta">
                  {sugerida && <ChipSugerencia s={sugerida} publico={p} variables={variables} onAplicar={() => aplicar([sugerida])} />}
                  {sinCupo ? <span className="pulso-mapi-sin-cupo">Ya hay {tope} barras.</span> : (
                  <VariablePicker value={ref || null} allowEmpty ocultarBase tituloDeLista={tema.title} fuenteInicial={p} placeholder="Elegir pregunta" filter={filtroTipo}
                                  onChange={(v) => {
                                    const actualizado = conRef(tema, publicos, p, v);
                                    // Sin nombre todavía, el tema toma la etiqueta de su primera pregunta: es el nombre que el analista escribiría.
                                    const titulo = tema.title.trim() || (v ? buscar(variables, v)?.label ?? "" : "");
                                    onChange(lista.map((t, j) => (j === i ? { ...actualizado, title: titulo } : t)));
                                  }} />
                  )}
                  {distinta && <span className="pulso-mapi-aviso">Otra escala que el resto del tema.</span>}
                </div>
              </div>
            );
          })}
          {fuera.length > 0 && (
            <div className="pulso-mapi-fuera">
              {fuera.map((p) => (
                <PulsoButton key={p} variant="ghost" size="sm" disabled={cupo < 1} title={cupo < 1 ? MOTIVO_TOPE : undefined} onClick={() => setSumados((x) => new Set(x).add(`${tema.key}:${p}`))}>
                  <Plus size={14} aria-hidden="true" /> {nombrePublico(p)}
                </PulsoButton>
              ))}
            </div>
          )}
          </div>}
        </div>
        {entreTemas && i < lista.length - 1 && entreTemas(i)}
        </Fragment>
        );
      })}
      <div className="pulso-mapi-pie">
        <PulsoButton variant="secondary" size="sm" className="pulso-mapi-agregar" disabled={!otroTema} title={otroTema ? undefined : MOTIVO_TOPE}
                onClick={() => onChange([...lista, nuevoTema(lista.length + 1)])}>
          <Plus aria-hidden="true" /> Agregar tema
        </PulsoButton>
        {pie}
      </div>
    </div>
  );
}
