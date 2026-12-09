import type { AmbitoSede, SedeCuota } from "../../../../api/cuotasDimensiones";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { useState } from "react";
import { MapPin, Plus, Trash2 } from "../../../../vendor/lucide-react";
import { CentrosDelCenso } from "./CentrosDelCenso";
import { agregarCentros } from "./modeloCentrosDelCenso";
import { Opciones } from "../muestra/controlesMuestra";
import { conNombre, nuevoAmbito, type BorradorDimension, type Lugar } from "./modeloDimensiones";
import { SelectorLugares } from "./SelectorLugares";

const NINGUNO = "__sin_fijar";

const entero = (t: string): number | null => {
  if (t.trim() === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n) : null;
};

type PropsAmbito = { a: AmbitoSede; sede: SedeCuota; zonas: readonly Lugar[]; estratoDe: readonly BorradorDimension[]; deshabilitado: boolean; onCambio: (a: AmbitoSede) => void; onQuitar: () => void };

/** Un ámbito de la sede: distritos con sus fichas, o un área de centros poblados con su tope por centro (ADR 0147 §5). */
function EditorAmbito({ a, sede, zonas, estratoDe, deshabilitado: ed, onCambio, onQuitar }: PropsAmbito) {
  const nombre = a.nombre.trim() || "Ámbito sin nombre";
  const zonasSede = zonas.filter((z) => sede.zonas.includes(z.id));
  const elegidas = a.zonas ?? sede.zonas;
  const cps = a.centros_poblados ?? [];
  const [delCenso, setDelCenso] = useState(false);
  const editarCp = (i: number, campo: "codigo" | "nombre", v: string) => onCambio({ ...a, centros_poblados: cps.map((c, j) => (j === i ? { ...c, [campo]: v } : c)) });
  return (
    <div className="hr-dim-ambito" role="group" aria-label={nombre}>
      <div className="hr-dim-cab">
        <label className="hr-dim-campo hr-dim-campo--nombre">
          <small>Ámbito</small>
          <PulsoInput size="sm" value={a.nombre} placeholder={a.tipo === "area" ? "Periurbano" : "Urbano"} disabled={ed} onChange={(e) => onCambio(conNombre(a, e.target.value))} />
        </label>
        <Opciones etiqueta="Tipo de ámbito" valor={a.tipo} opciones={[["zonas", "Distritos"], ["area", "Centros poblados"]] as const} deshabilitado={ed} onCambio={(tipo) => onCambio({ ...nuevoAmbito(sede, tipo), id: a.id, nombre: a.nombre, estrato: a.estrato })} />
        <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${nombre}`} title={`Quitar ${nombre}`} disabled={ed} onClick={onQuitar}>
          <Trash2 size={14} aria-hidden />
        </PulsoButton>
      </div>
      {estratoDe.length ? (
        <div className="hr-dim-fila">
          {estratoDe.map((d) => (
            <label key={d.clave} className="hr-dim-campo">
              <small>{d.etiqueta || d.clave}</small>
              <PulsoSelect
                size="sm"
                ariaLabel={`${d.etiqueta || d.clave} de las fichas de ${nombre}`}
                value={a.estrato[d.clave] ?? NINGUNO}
                disabled={ed}
                options={[{ value: NINGUNO, label: "Sin fijar" }, ...d.niveles.filter((n) => n.codigo).map((n) => ({ value: n.codigo, label: n.etiqueta || n.codigo }))]}
                onValueChange={(v) => {
                  const { [d.clave]: _quitado, ...resto } = a.estrato;
                  onCambio({ ...a, estrato: v === NINGUNO ? resto : { ...resto, [d.clave]: v } });
                }}
              />
            </label>
          ))}
        </div>
      ) : null}
      {a.tipo === "zonas" ? (
        <div className="hr-dim-distritos" role="table" aria-label={`Fichas por distrito de ${nombre}`}>
          <div className="hr-dim-distrito hr-dim-distrito--cabeza" role="row">
            <span role="columnheader">Distrito</span>
            <span role="columnheader">Fichas</span>
          </div>
          {zonasSede.map((z) => {
            const dentro = elegidas.includes(z.id);
            return (
              <div key={z.id} className="hr-dim-distrito" role="row">
                <span role="cell">
                  <button type="button" className="hr-mapa-zona" aria-pressed={dentro} disabled={ed} onClick={() => onCambio({ ...a, zonas: dentro ? elegidas.filter((x) => x !== z.id) : [...elegidas, z.id] })}>
                    <span>{z.nombre}</span>
                  </button>
                </span>
                <span role="cell">
                  <PulsoInput size="sm" numeric inputMode="numeric" aria-label={`Fichas en ${z.nombre}`} placeholder="según N" value={a.fichas_por_zona?.[z.id] ?? ""} disabled={ed || !dentro} onChange={(e) => {
                    const n = entero(e.target.value);
                    const { [z.id]: _quitado, ...resto } = a.fichas_por_zona ?? {};
                    onCambio({ ...a, fichas_por_zona: n == null ? resto : { ...resto, [z.id]: n } });
                  }} />
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="hr-dim-centros" role="table" aria-label={`Centros poblados de ${nombre}`}>
            <div className="hr-dim-centro hr-dim-centro--cabeza" role="row">
              <span role="columnheader">Código</span>
              <span role="columnheader">Centro poblado</span>
              <span role="columnheader"><span className="hr-dim-oculto">Quitar</span></span>
            </div>
            {cps.map((c, i) => (
              <div key={i} className="hr-dim-centro" role="row">
                <span role="cell"><PulsoInput size="sm" aria-label={`Código del centro poblado ${i + 1}`} value={c.codigo} disabled={ed} onChange={(e) => editarCp(i, "codigo", e.target.value.trim())} /></span>
                <span role="cell"><PulsoInput size="sm" aria-label={`Nombre del centro poblado ${i + 1}`} value={c.nombre} disabled={ed} onChange={(e) => editarCp(i, "nombre", e.target.value)} /></span>
                <span role="cell">
                  <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${c.nombre || `el centro poblado ${i + 1}`}`} disabled={ed} onClick={() => onCambio({ ...a, centros_poblados: cps.filter((_, j) => j !== i) })}>
                    <Trash2 size={13} aria-hidden />
                  </PulsoButton>
                </span>
              </div>
            ))}
          </div>
          <div className="hr-dim-fila">
            <PulsoButton variant="ghost" size="sm" disabled={ed} onClick={() => onCambio({ ...a, centros_poblados: [...cps, { codigo: "", nombre: "" }] })}>
              <Plus size={14} aria-hidden /> Agregar centro poblado
            </PulsoButton>
            <PulsoButton variant="ghost" size="sm" disabled={ed || delCenso} onClick={() => setDelCenso(true)}>
              <MapPin size={14} aria-hidden /> Elegir del Censo 2017
            </PulsoButton>
            <label className="hr-dim-campo hr-dim-campo--corto">
              <small>Tope por centro</small>
              <PulsoInput size="sm" numeric inputMode="numeric" value={a.tope_por_punto ?? ""} disabled={ed} onChange={(e) => onCambio({ ...a, tope_por_punto: entero(e.target.value) })} />
            </label>
          </div>
          {delCenso && !ed ? (
            <CentrosDelCenso
              zonasSede={zonasSede}
              yaEnArea={new Set(cps.map((c) => c.codigo.trim()))}
              onAgregar={(elegidos) => onCambio({ ...a, centros_poblados: agregarCentros(cps, elegidos) })}
              onCerrar={() => setDelCenso(false)}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

type Props = {
  sedes: readonly SedeCuota[];
  zonas: readonly Lugar[];
  /** Dimensiones que se fijan como estrato de la ficha (las que no van dentro). */
  estratoDe: readonly BorradorDimension[];
  problemasDe: (i: number) => readonly string[];
  deshabilitado: boolean;
  onCambio: (i: number, s: SedeCuota) => void;
  onQuitar: (i: number) => void;
};

/**
 * Sedes (ADR 0147 §5): una sede agrupa zonas y lleva la cuota en la sede o en cada zona. Con la cuota en la sede,
 * sus ámbitos dicen dónde van sus fichas: distritos con su número de fichas, o un área de centros poblados.
 */
export function EditorSedes({ sedes, zonas, estratoDe, problemasDe, deshabilitado: ed, onCambio, onQuitar }: Props) {
  return (
    <>
      {sedes.map((s, i) => {
        const nombre = s.nombre.trim() || `Sede ${i + 1}`;
        const problemas = problemasDe(i);
        const ambitos = s.ambitos ?? [];
        const cambiarAmbito = (j: number, a: AmbitoSede) => onCambio(i, { ...s, ambitos: ambitos.map((x, k) => (k === j ? a : x)) });
        return (
          <div key={i} className="hr-dim-sede" role="group" aria-label={nombre} data-invalida={problemas.length ? true : undefined}>
            <div className="hr-dim-cab">
              <label className="hr-dim-campo hr-dim-campo--nombre">
                <small>Sede</small>
                <PulsoInput size="sm" value={s.nombre} placeholder="Cusco" disabled={ed} onChange={(e) => onCambio(i, conNombre(s, e.target.value))} />
              </label>
              <Opciones etiqueta="Cuota" valor={s.cuota_en} opciones={[["zona", "En cada zona"], ["sede", "En la sede"]] as const} deshabilitado={ed} onCambio={(cuota_en) => onCambio(i, { ...s, cuota_en, ...(cuota_en === "zona" ? { ambitos: undefined } : {}) })} />
              <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${nombre}`} title={`Quitar ${nombre}`} disabled={ed} onClick={() => onQuitar(i)}>
                <Trash2 size={14} aria-hidden />
              </PulsoButton>
            </div>
            <div className="hr-muestra-campo">
              <small>Zonas de la sede</small>
              <SelectorLugares etiqueta={`Zonas de ${nombre}`} lugares={zonas} elegidos={s.zonas} deshabilitado={ed} onCambio={(ids) => onCambio(i, { ...s, zonas: ids })} />
            </div>
            {s.cuota_en === "sede" ? (
              <>
                {ambitos.map((a, j) => (
                  <EditorAmbito key={j} a={a} sede={s} zonas={zonas} estratoDe={estratoDe} deshabilitado={ed} onCambio={(x) => cambiarAmbito(j, x)} onQuitar={() => onCambio(i, { ...s, ambitos: ambitos.filter((_, k) => k !== j) })} />
                ))}
                <div className="hr-dim-acciones">
                  <PulsoButton variant="ghost" size="sm" disabled={ed || !s.zonas.length} onClick={() => onCambio(i, { ...s, ambitos: [...ambitos, nuevoAmbito(s, "zonas")] })}>
                    <Plus size={14} aria-hidden /> Agregar distritos
                  </PulsoButton>
                  <PulsoButton variant="ghost" size="sm" disabled={ed} onClick={() => onCambio(i, { ...s, ambitos: [...ambitos, nuevoAmbito(s, "area")] })}>
                    <Plus size={14} aria-hidden /> Agregar área de centros poblados
                  </PulsoButton>
                </div>
              </>
            ) : null}
            {problemas.length ? (
              <ul className="hr-dim-problemas">
                {problemas.map((p) => <li key={p}>{p}</li>)}
              </ul>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
