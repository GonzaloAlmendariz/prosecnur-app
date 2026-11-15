import type { NivelCuota, RepartoDimension } from "../../../../api/cuotasDimensiones";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { Plus, Trash2 } from "../../../../vendor/lucide-react";
import { Opciones } from "../muestra/controlesMuestra";
import {
  conAlcanceProporciones,
  conEtiqueta,
  quitarNivel,
  renombrarCodigoNivel,
  sumaPorcentajes,
  type AlcanceDimension,
  type AlcanceProporciones,
  type BorradorDimension,
  type ContextoTerritorio,
  type Lugar,
} from "./modeloDimensiones";
import { SelectorLugares } from "./SelectorLugares";

type Props = {
  d: BorradorDimension;
  indice: number;
  ctx: ContextoTerritorio;
  /** Mensajes de validación de esta dimensión. */
  problemas: readonly string[];
  deshabilitado: boolean;
  onCambio: (d: BorradorDimension) => void;
  onQuitar: () => void;
};

const TIPO_NOMBRE = { sexo: "Sexo", rango_edad: "Rango de edad", categorica: "Categórica" } as const;

const numero = (t: string): number | null => {
  if (t.trim() === "") return null;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

function SumaPorcentajes({ suma }: { suma: number }) {
  return <p className="hr-dim-suma-linea">Suma <span className="hr-dim-suma" data-cuadra={Math.abs(suma - 100) <= 0.001 || undefined}>{`${suma} %`}</span></p>;
}

/** Porcentajes de los niveles en una fila: uno por nivel, con su suma. */
function FilaPorcentajes({ d, valores, etiqueta, deshabilitado, onCambio }: { d: BorradorDimension; valores: Record<string, number | null>; etiqueta: string; deshabilitado: boolean; onCambio: (v: Record<string, number | null>) => void }) {
  const suma = sumaPorcentajes(valores, d.niveles);
  const cuadra = Math.abs(suma - 100) <= 0.001;
  return (
    <div className="hr-dim-prop-fila" role="row">
      <span role="rowheader" className="hr-dim-prop-lugar">{etiqueta}</span>
      {d.niveles.map((n, i) => (
        <span key={i} role="cell" className="hr-dim-pct">
          <PulsoInput size="sm" numeric inputMode="decimal" aria-label={`${n.etiqueta || `Nivel ${i + 1}`}, ${etiqueta}, en porcentaje`} value={valores[n.codigo] ?? ""} disabled={deshabilitado} onChange={(e) => onCambio({ ...valores, [n.codigo]: numero(e.target.value) })} />
          <small aria-hidden="true">%</small>
        </span>
      ))}
      <span role="cell" className="hr-dim-suma" data-cuadra={cuadra || undefined}>{`${suma} %`}</span>
    </div>
  );
}

/**
 * Una dimensión de cuota (ADR 0147 §2-4): nombre y código, niveles editables, reparto, dónde rige y si se exige en
 * campo. Sexo trae sus dos niveles fijos; un rango de edad lleva edad mínima y máxima; una categórica, los niveles
 * que escribe el estudio.
 */
export function EditorDimension({ d, indice, ctx, problemas, deshabilitado: ed, onCambio, onQuitar }: Props) {
  const nombre = d.etiqueta.trim() || `Dimensión ${indice + 1}`;
  const fijos = d.tipo === "sexo";
  const lugaresProp: readonly Lugar[] = d.alcanceProporciones === "ciudad" ? ctx.ciudades : ctx.zonas;
  const repartos: ReadonlyArray<readonly [RepartoDimension, string]> = d.tipo === "categorica"
    ? [["igual", "Iguales"], ["proporciones", "Proporciones"]]
    : [["censo", "Según el censo"], ["igual", "Iguales"], ["proporciones", "Proporciones"]];
  const alcancesProp: ReadonlyArray<readonly [AlcanceProporciones, string]> = ctx.ciudades.length
    ? [["global", "En todo el estudio"], ["ciudad", "Por ciudad"], ["zona", "Por zona"]]
    : [["global", "En todo el estudio"], ["zona", "Por zona"]];
  const editarNivel = (i: number, n: Partial<NivelCuota>) => onCambio({ ...d, niveles: d.niveles.map((x, j) => (j === i ? { ...x, ...n } : x)) });
  const pctGlobal = d.reparto === "proporciones" && d.alcanceProporciones === "global";

  return (
    <section className="hr-ajustes-bloque hr-dim" aria-label={nombre} data-invalida={problemas.length ? true : undefined}>
      <div className="hr-dim-cab">
        <label className="hr-dim-campo hr-dim-campo--nombre">
          <small>Nombre</small>
          <PulsoInput size="sm" value={d.etiqueta} placeholder="Condición de estudio" disabled={ed} onChange={(e) => onCambio(conEtiqueta(d, e.target.value, "clave", d.clave))} />
        </label>
        <label className="hr-dim-campo hr-dim-campo--codigo">
          <small>Código</small>
          <PulsoInput size="sm" value={d.clave} disabled={ed} onChange={(e) => onCambio({ ...d, clave: e.target.value.toLowerCase().replace(/\s+/g, "_") })} />
        </label>
        <span className="hr-dim-tipo">{TIPO_NOMBRE[d.tipo]}</span>
        <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${nombre}`} title={`Quitar ${nombre}`} disabled={ed} onClick={onQuitar}>
          <Trash2 size={14} aria-hidden />
        </PulsoButton>
      </div>

      <div className="hr-dim-niveles" role="table" aria-label={`Niveles de ${nombre}`} data-tipo={d.tipo} data-pct={pctGlobal || undefined}>
        <div className="hr-dim-nivel hr-dim-nivel--cabeza" role="row">
          <span role="columnheader">Nivel</span>
          <span role="columnheader">Código</span>
          {d.tipo === "rango_edad" ? <><span role="columnheader">Desde</span><span role="columnheader">Hasta</span></> : null}
          {pctGlobal ? <span role="columnheader">Parte</span> : null}
          <span role="columnheader"><span className="hr-dim-oculto">Quitar</span></span>
        </div>
        {d.niveles.map((n, i) => (
          <div key={i} className="hr-dim-nivel" role="row">
            <span role="cell">
              <PulsoInput size="sm" aria-label={`Nombre del nivel ${i + 1}`} value={n.etiqueta} placeholder={d.tipo === "categorica" ? "Cursa" : undefined} disabled={ed || fijos} onChange={(e) => onCambio({ ...d, niveles: d.niveles.map((x, j) => (j === i ? conEtiqueta(x, e.target.value, "codigo", x.codigo) : x)) })} />
            </span>
            <span role="cell">
              <PulsoInput size="sm" aria-label={`Código del nivel ${i + 1}`} value={n.codigo} disabled={ed || fijos} onChange={(e) => onCambio(renombrarCodigoNivel(d, i, e.target.value.toLowerCase().replace(/\s+/g, "_")))} />
            </span>
            {d.tipo === "rango_edad" ? (
              <>
                <span role="cell"><PulsoInput size="sm" numeric inputMode="numeric" aria-label={`Edad mínima del nivel ${i + 1}`} value={n.min ?? ""} disabled={ed} onChange={(e) => editarNivel(i, { min: numero(e.target.value) })} /></span>
                <span role="cell"><PulsoInput size="sm" numeric inputMode="numeric" aria-label={`Edad máxima del nivel ${i + 1}`} placeholder="sin tope" value={n.max ?? ""} disabled={ed} onChange={(e) => editarNivel(i, { max: numero(e.target.value) })} /></span>
              </>
            ) : null}
            {pctGlobal ? (
              <span role="cell" className="hr-dim-pct">
                <PulsoInput size="sm" numeric inputMode="decimal" aria-label={`Parte de ${n.etiqueta || `nivel ${i + 1}`}, en porcentaje`} value={d.porcentajes[n.codigo] ?? ""} disabled={ed} onChange={(e) => onCambio({ ...d, porcentajes: { ...d.porcentajes, [n.codigo]: numero(e.target.value) } })} />
                <small aria-hidden="true">%</small>
              </span>
            ) : null}
            <span role="cell">
              {fijos ? null : (
                <PulsoButton variant="icon" size="sm" aria-label={`Quitar el nivel ${n.etiqueta || i + 1}`} disabled={ed || d.niveles.length <= 2} onClick={() => onCambio(quitarNivel(d, i))}>
                  <Trash2 size={13} aria-hidden />
                </PulsoButton>
              )}
            </span>
          </div>
        ))}
      </div>
      {pctGlobal ? <SumaPorcentajes suma={sumaPorcentajes(d.porcentajes, d.niveles)} /> : null}
      {fijos ? null : (
        <PulsoButton variant="ghost" size="sm" className="hr-dim-agregar" disabled={ed} onClick={() => onCambio({ ...d, niveles: [...d.niveles, d.tipo === "rango_edad" ? { codigo: "", etiqueta: "", min: null, max: null } : { codigo: "", etiqueta: "" }] })}>
          <Plus size={14} aria-hidden /> Agregar nivel
        </PulsoButton>
      )}

      <div className="hr-dim-fila">
        <Opciones etiqueta="Reparto" valor={d.reparto} opciones={repartos} deshabilitado={ed} onCambio={(reparto) => onCambio({ ...d, reparto })} />
        {d.reparto === "proporciones" ? (
          <Opciones etiqueta="Proporciones" valor={d.alcanceProporciones} opciones={alcancesProp} deshabilitado={ed} onCambio={(a) => onCambio(conAlcanceProporciones(d, a, a === "ciudad" ? ctx.ciudades : ctx.zonas))} />
        ) : null}
      </div>
      {d.reparto === "proporciones" && d.alcanceProporciones !== "global" ? (
        <div className="hr-dim-prop" role="table" aria-label={`Proporciones de ${nombre} ${d.alcanceProporciones === "ciudad" ? "por ciudad" : "por zona"}`} style={{ ["--hr-dim-niveles" as string]: d.niveles.length }}>
          <div className="hr-dim-prop-fila hr-dim-prop-fila--cabeza" role="row">
            <span role="columnheader">{d.alcanceProporciones === "ciudad" ? "Ciudad" : "Zona"}</span>
            {d.niveles.map((n, i) => <span key={i} role="columnheader">{n.etiqueta || n.codigo || `Nivel ${i + 1}`}</span>)}
            <span role="columnheader">Suma</span>
          </div>
          {lugaresProp.map((l) => (
            <FilaPorcentajes key={l.id} d={d} etiqueta={l.nombre} valores={d.porcentajesPor[l.id] ?? {}} deshabilitado={ed} onCambio={(v) => onCambio({ ...d, porcentajesPor: { ...d.porcentajesPor, [l.id]: v } })} />
          ))}
        </div>
      ) : null}

      <div className="hr-dim-fila">
        <Opciones<AlcanceDimension>
          etiqueta="Alcance"
          valor={d.alcance}
          opciones={ctx.ciudades.length > 1 ? [["todas", "Todas las zonas"], ["ciudades", "Algunas ciudades"], ["zonas", "Algunas zonas"]] : [["todas", "Todas las zonas"], ["zonas", "Algunas zonas"]]}
          deshabilitado={ed}
          onCambio={(alcance) => onCambio({ ...d, alcance, lugares: [] })}
        />
        <div className="hr-dim-exigir">
          <PulsoSwitch label="Exigir en campo" size="sm" checked={d.caracter === "meta"} disabled={ed} onCheckedChange={(v) => onCambio({ ...d, caracter: v ? "meta" : "referencial" })} />
        </div>
      </div>
      {d.alcance !== "todas" ? (
        <SelectorLugares etiqueta={d.alcance === "ciudades" ? `Ciudades donde rige ${nombre}` : `Zonas donde rige ${nombre}`} lugares={d.alcance === "ciudades" ? ctx.ciudades : ctx.zonas} elegidos={d.lugares} deshabilitado={ed} onCambio={(lugares) => onCambio({ ...d, lugares })} />
      ) : null}

      {problemas.length ? (
        <ul className="hr-dim-problemas">
          {problemas.map((p) => <li key={p}>{p}</li>)}
        </ul>
      ) : null}
    </section>
  );
}
