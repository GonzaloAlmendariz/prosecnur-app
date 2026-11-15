import { useEffect, useMemo, useState, type ReactNode } from "react";

import { apiCuotasDimensionesGuardar, causaDelError, normalizarDeclaracionCuotas, type DeclaracionCuotas, type TipoDimension } from "../../../../api/cuotasDimensiones";
import type { HojasRutaIntegratedConfig, HojasRutaTerritory } from "../../../../api/hojasRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { formatoConteo, SIN_CIFRA } from "../../../../lib/formatoNumero";
import { Plus } from "../../../../vendor/lucide-react";
import { nombreDistrito } from "../nombres";
import { CIUDADES, LIMA } from "../territorio/ciudades";
import { EditorDimension } from "./EditorDimension";
import { EditorSedes } from "./EditorSedes";
import {
  borradorDesdeDeclaracion,
  caracterDesdeBorrador,
  celdasDeFicha,
  declaracionDesdeBorrador,
  declaracionHeredada,
  mismoBorrador,
  nuevaDimension,
  nuevaSede,
  resumenDeclaracion,
  validarBorrador,
  type BorradorCuotas,
  type ContextoTerritorio,
} from "./modeloDimensiones";
import "./dimensionesCuota.css";

type Props = {
  config: HojasRutaIntegratedConfig;
  fase: string;
  territorios: readonly HojasRutaTerritory[];
  bloqueado: boolean;
  /** Lo heredado sexo × rango de edad (rangos, sexo y exigencia), que sigue rigiendo sin declaración. */
  heredado: ReactNode;
  /** Releer el estado de la página: el siguiente guardado de workspace debe llevar la declaración nueva. */
  onGuardado: () => Promise<void> | void;
};

const entero = (t: string): number | null => {
  if (t.trim() === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n) : null;
};

export function contextoDe(config: Pick<HojasRutaIntegratedConfig, "ciudades">, territorios: readonly HojasRutaTerritory[]): ContextoTerritorio {
  const zonas = territorios.map((t) => ({ id: t.ubigeo, nombre: nombreDistrito(t.distrito || t.ubigeo) }));
  const ciudades = (config.ciudades ?? []).map((c) => ({ id: c, nombre: c === LIMA ? "Lima" : CIUDADES.find((x) => x.codigo === c)?.nombre ?? c }));
  return { zonas, ciudades };
}

/**
 * "Dimensiones de cuota" en Ajustes del diseño (ADR 0147 §1): el estudio por cuotas declara aquí qué cruza su
 * cuota, cómo se reparte cada dimensión, sus sedes y sus fichas. Sin declaración rige lo heredado, sexo × rango de
 * edad con el reparto del censo, y el grupo lo muestra tal cual. Se guarda con su propio botón: la declaración va a
 * `POST /api/hojas-ruta/cuotas/dimensiones`, que valida (422 con su causa) y no toca el tamaño ni la muestra.
 */
export function GrupoDimensionesCuota({ config, fase, territorios, bloqueado, heredado, onGuardado }: Props) {
  const guardada = useMemo(() => normalizarDeclaracionCuotas(config.dimensiones_cuota), [config.dimensiones_cuota]);
  const ctx = useMemo(() => contextoDe(config, territorios), [config, territorios]);
  const ciudadesIds = useMemo(() => ctx.ciudades.map((c) => c.id), [ctx]);
  const base = useMemo(() => (guardada ? borradorDesdeDeclaracion(guardada, config.caracter_cuotas ?? {}, ciudadesIds) : null), [guardada, config.caracter_cuotas, ciudadesIds]);
  const firmaBase = JSON.stringify(base);
  const [edicion, setEdicion] = useState<{ borrador: BorradorCuotas | null; guardando: boolean; error: string | null; intento: boolean }>({ borrador: base, guardando: false, error: null, intento: false });
  // Lo guardado cambió (se guardó aquí o se releyó el estado): el borrador vuelve a lo guardado.
  useEffect(() => {
    setEdicion({ borrador: base, guardando: false, error: null, intento: false });
    // la firma resume la base; el objeto cambia en cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmaBase]);

  const b = edicion.borrador;
  const ed = bloqueado || edicion.guardando;
  const problemas = useMemo(() => (b ? validarBorrador(b, ctx) : []), [b, ctx]);
  const sucio = b != null && (base == null || !mismoBorrador(b, base));
  const set = (borrador: BorradorCuotas) => setEdicion((e) => ({ ...e, borrador, error: null }));

  const guardar = async (declaracion: DeclaracionCuotas | null, caracter?: Record<string, "meta" | "referencial">) => {
    setEdicion((e) => ({ ...e, guardando: true, error: null, intento: true }));
    try {
      await apiCuotasDimensionesGuardar({ fase, dimensiones_cuota: declaracion, ...(caracter ? { caracter_cuotas: caracter } : {}) });
      await onGuardado();
      setEdicion((e) => ({ ...e, guardando: false }));
    } catch (err: unknown) {
      setEdicion((e) => ({ ...e, guardando: false, error: causaDelError(err, "No se pudieron guardar las dimensiones de cuota.") }));
    }
  };

  if (!b) {
    return (
      <div className="hr-ajustes-grupo-cuerpo">
        {heredado}
        <section className="hr-ajustes-bloque" aria-label="Dimensiones de cuota">
          <h4>Dimensiones de cuota</h4>
          <p className="hr-dim-vigente">{config.subquota_var === "sexo" ? "Sexo y rango de edad, según el censo" : "Rango de edad, según el censo"}</p>
          <div className="hr-dim-acciones">
            <PulsoButton variant="secondary" size="sm" disabled={bloqueado} onClick={() => set(borradorDesdeDeclaracion(declaracionHeredada(config), config.caracter_cuotas ?? {}, ciudadesIds))}>
              Declarar dimensiones
            </PulsoButton>
          </div>
        </section>
      </div>
    );
  }

  const problemasDe = (prefijo: string) => (edicion.intento || sucio ? problemas.filter((p) => p.donde === prefijo || p.donde.startsWith(`${prefijo}:`)).map((p) => p.mensaje) : []);
  const tieneEdad = b.dimensiones.some((d) => d.tipo === "rango_edad");
  const agregar = (tipo: TipoDimension) => set({ ...b, dimensiones: [...b.dimensiones, nuevaDimension(b, tipo)] });
  const fueraDeFicha = b.fichas.activo ? b.dimensiones.filter((d) => !b.fichas.dimensiones.includes(d.clave)) : [];
  const generales = problemas.filter((p) => p.donde === "dims" || p.donde === "filtro" || p.donde === "fichas").map((p) => p.mensaje);

  return (
    <div className="hr-ajustes-grupo-cuerpo hr-dims" data-qa-geometry-group="hr-dimensiones-cuota" data-qa-geometry-contract="intrinsic">
      {guardada ? <p className="hr-dim-vigente">{`Guardado: ${resumenDeclaracion(guardada)}`}</p> : null}
      {b.dimensiones.map((d, i) => (
        <EditorDimension
          key={i}
          d={d}
          indice={i}
          ctx={ctx}
          problemas={problemasDe(`dim:${i}`)}
          deshabilitado={ed}
          onCambio={(nueva) => set({ ...b, dimensiones: b.dimensiones.map((x, j) => (j === i ? nueva : x)), fichas: { ...b.fichas, dimensiones: b.fichas.dimensiones.map((k) => (k === d.clave ? nueva.clave : k)) } })}
          onQuitar={() => set({ ...b, dimensiones: b.dimensiones.filter((_, j) => j !== i), fichas: { ...b.fichas, dimensiones: b.fichas.dimensiones.filter((k) => k !== d.clave) } })}
        />
      ))}
      <div className="hr-dim-acciones" role="group" aria-label="Agregar una dimensión">
        <PulsoButton variant="ghost" size="sm" disabled={ed || b.dimensiones.some((d) => d.tipo === "sexo")} onClick={() => agregar("sexo")}><Plus size={14} aria-hidden /> Sexo</PulsoButton>
        <PulsoButton variant="ghost" size="sm" disabled={ed || tieneEdad} onClick={() => agregar("rango_edad")}><Plus size={14} aria-hidden /> Rango de edad</PulsoButton>
        <PulsoButton variant="ghost" size="sm" disabled={ed} onClick={() => agregar("categorica")}><Plus size={14} aria-hidden /> Otra dimensión</PulsoButton>
      </div>

      {!tieneEdad ? (
        <section className="hr-ajustes-bloque" aria-label="Filtro de edad">
          <h4>Filtro de edad</h4>
          <PulsoSwitch label="Solo personas en un rango de edad" size="sm" checked={b.filtroEdad.activo} disabled={ed} onCheckedChange={(activo) => set({ ...b, filtroEdad: { ...b.filtroEdad, activo } })} />
          {b.filtroEdad.activo ? (
            <div className="hr-dim-fila">
              <label className="hr-dim-campo hr-dim-campo--corto"><small>Desde</small><PulsoInput size="sm" numeric inputMode="numeric" value={b.filtroEdad.min ?? ""} disabled={ed} onChange={(e) => set({ ...b, filtroEdad: { ...b.filtroEdad, min: entero(e.target.value) } })} /></label>
              <label className="hr-dim-campo hr-dim-campo--corto"><small>Hasta</small><PulsoInput size="sm" numeric inputMode="numeric" value={b.filtroEdad.max ?? ""} disabled={ed} onChange={(e) => set({ ...b, filtroEdad: { ...b.filtroEdad, max: entero(e.target.value) } })} /></label>
              <span className="hr-mapa-nota">años</span>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="hr-ajustes-bloque" aria-label="Fichas">
        <h4>Fichas</h4>
        <PulsoSwitch label="Organizar el campo en fichas" size="sm" checked={b.fichas.activo} disabled={ed} onCheckedChange={(activo) => set({ ...b, fichas: { ...b.fichas, activo, dimensiones: activo && !b.fichas.dimensiones.length ? b.dimensiones.filter((d) => d.tipo !== "rango_edad").map((d) => d.clave) : b.fichas.dimensiones } })} />
        {b.fichas.activo ? (
          <>
            <div className="hr-muestra-campo">
              <small>Dimensiones dentro de la ficha</small>
              <div className="hr-mapa-chips" role="group" aria-label="Dimensiones dentro de la ficha">
                {b.dimensiones.map((d) => {
                  const dentro = b.fichas.dimensiones.includes(d.clave);
                  return (
                    <button key={d.clave || d.etiqueta} type="button" className="hr-mapa-zona" aria-pressed={dentro} disabled={ed || !d.clave} onClick={() => set({ ...b, fichas: { ...b.fichas, dimensiones: dentro ? b.fichas.dimensiones.filter((k) => k !== d.clave) : [...b.fichas.dimensiones, d.clave] } })}>
                      <span>{d.etiqueta || d.clave}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="hr-dim-fila">
              <label className="hr-dim-campo hr-dim-campo--corto"><small>Meta por celda</small><PulsoInput size="sm" numeric inputMode="numeric" value={b.fichas.meta ?? ""} disabled={ed} onChange={(e) => set({ ...b, fichas: { ...b.fichas, meta: entero(e.target.value) } })} /></label>
              <dl className="hr-dim-dato">
                <dt>Encuestas por ficha</dt>
                <dd>{b.fichas.meta ? formatoConteo(b.fichas.meta * celdasDeFicha(b)) : SIN_CIFRA}</dd>
              </dl>
            </div>
          </>
        ) : null}
      </section>

      <section className="hr-ajustes-bloque" aria-label="Sedes">
        <h4>Sedes</h4>
        <EditorSedes
          sedes={b.sedes}
          zonas={ctx.zonas}
          estratoDe={fueraDeFicha}
          problemasDe={(i) => problemasDe(`sede:${i}`)}
          deshabilitado={ed}
          onCambio={(i, s) => set({ ...b, sedes: b.sedes.map((x, j) => (j === i ? s : x)) })}
          onQuitar={(i) => set({ ...b, sedes: b.sedes.filter((_, j) => j !== i) })}
        />
        <div className="hr-dim-acciones">
          <PulsoButton variant="ghost" size="sm" disabled={ed || !ctx.zonas.length} onClick={() => set({ ...b, sedes: [...b.sedes, nuevaSede(b)] })}>
            <Plus size={14} aria-hidden /> Agregar sede
          </PulsoButton>
        </div>
      </section>

      {(edicion.intento || sucio) && generales.length ? (
        <Alert kind="warn">
          <ul className="hr-dim-problemas">{generales.map((m) => <li key={m}>{m}</li>)}</ul>
        </Alert>
      ) : null}
      {edicion.error ? <Alert kind="error">{edicion.error}</Alert> : null}
      <div className="hr-dim-guardar">
        {problemas.length && (edicion.intento || sucio) ? <span className="hr-dim-pendientes">{`${problemas.length} ${problemas.length === 1 ? "dato por corregir" : "datos por corregir"}`}</span> : null}
        {guardada ? (
          <PulsoButton variant="ghost" size="sm" disabled={ed} title="Quita la declaración: la cuota vuelve a sexo y rango de edad" onClick={() => void guardar(null)}>
            Volver a sexo y edad
          </PulsoButton>
        ) : null}
        <PulsoButton variant="ghost" size="sm" disabled={ed || (!sucio && guardada != null)} onClick={() => setEdicion({ borrador: base, guardando: false, error: null, intento: false })}>
          Descartar cambios
        </PulsoButton>
        <PulsoButton variant="primary" size="sm" disabled={ed || problemas.length > 0 || (!sucio && guardada != null)} onClick={() => void guardar(declaracionDesdeBorrador(b), caracterDesdeBorrador(b))}>
          {edicion.guardando ? "Guardando…" : "Guardar las dimensiones"}
        </PulsoButton>
      </div>
    </div>
  );
}
