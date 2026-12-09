import { useEffect, useState, type CSSProperties } from "react";
import type { MuestraRural } from "../../../../api/hojasRutaMuestraRural";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo, formatoDecimal } from "../../../../lib/formatoNumero";
import { formatoMargen } from "../muestra/formatoMargen";
import { cajaDeCentro, nombreDelCentro, type CentroEnMapa } from "./centrosPoblados";
import { FilaFoco } from "./FilaFoco";
import { nombreDeUnidad, useMuestraRural, useMuestraRuralStore } from "./muestraRural";
import "./muestraRural.css";

const COLUMNAS = "minmax(0, 1fr) 54px 46px";

type Campos = { n: string; k: string; semilla: string; icc: string };

const camposDe = (m: MuestraRural | null): Campos => ({
  n: m ? String(m.parametros.n) : "80",
  k: m ? String(m.parametros.k) : "8",
  semilla: m ? String(m.parametros.semilla) : "2017",
  icc: m?.parametros.icc != null ? String(m.parametros.icc) : "",
});

const entero = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : null);

/** Lo que falta para poder seleccionar, en una frase; null si los campos sirven. */
export function faltaEnCampos(c: Campos): string | null {
  const n = entero(c.n);
  const k = entero(c.k);
  if (n === null || n < 1) return "Indica cuántas encuestas lleva el distrito.";
  if (k === null || k < 1) return "Indica cuántas encuestas lleva cada centro poblado.";
  if (n < k) return "Las encuestas del distrito no alcanzan para un centro poblado.";
  if (entero(c.semilla) === null) return "La semilla es un número entero.";
  if (c.icc.trim()) {
    const icc = Number(c.icc);
    if (!Number.isFinite(icc) || icc <= 0 || icc > 1) return "El ICC va entre 0 y 1.";
  }
  return null;
}


/**
 * Muestra rural del distrito (ADR 0158): centros poblados elegidos con probabilidad proporcional a su población y un
 * número fijo de encuestas por centro. Se guarda en el proyecto, por distrito, y los elegidos se marcan en el mapa.
 */
export function MuestraRuralDistrito({ ubigeo, soloRurales, centros }: { ubigeo: string; soloRurales: boolean; centros: readonly CentroEnMapa[] }) {
  const { muestra, leida, ocupado, error } = useMuestraRural(ubigeo);
  const calcular = useMuestraRuralStore((s) => s.calcular);
  const quitar = useMuestraRuralStore((s) => s.quitar);
  return (
    <MuestraRuralVista
      muestra={muestra} leida={leida} ocupado={ocupado} error={error} soloRurales={soloRurales} centros={centros}
      onSeleccionar={(p) => void calcular({ ubigeo, soloRurales, ...p })}
      onQuitar={() => void quitar(ubigeo)}
    />
  );
}

type Vista = {
  muestra: MuestraRural | null;
  leida: boolean;
  ocupado: boolean;
  error: string | null;
  soloRurales: boolean;
  centros: readonly CentroEnMapa[];
  onSeleccionar: (p: { n: number; k: number; semilla: number; icc: number | null }) => void;
  onQuitar: () => void;
};

/** El bloque sin store: lo que se ve con una muestra dada. */
export function MuestraRuralVista({ muestra, leida, ocupado, error, soloRurales, centros, onSeleccionar, onQuitar }: Vista) {
  const [campos, setCampos] = useState<Campos>(() => camposDe(muestra));
  useEffect(() => {
    if (leida) setCampos(camposDe(muestra));
  }, [leida, muestra]);
  const falta = faltaEnCampos(campos);
  const porCodigo = new Map(centros.map((c) => [c.idccpp, c]));
  const nombre = (s: string) => nombreDelCentro({ nombre: s, codccpp: "" });
  const titulares = (muestra?.centros ?? []).filter((c) => c.titular);
  const porUpm = new Map((muestra?.centros ?? []).map((c) => [c.upm, c]));
  const seleccionar = () => {
    if (falta) return;
    onSeleccionar({ n: Number(campos.n), k: Number(campos.k), semilla: Number(campos.semilla), icc: campos.icc.trim() ? Number(campos.icc) : null });
  };
  const campo = (clave: keyof Campos, rotulo: string, ayuda?: string) => (
    <label className="hr-rural-campo">
      <span>{rotulo}</span>
      <input className="hr-mapa-buscar" inputMode="decimal" value={campos[clave]} placeholder={ayuda} disabled={ocupado} onChange={(e) => setCampos({ ...campos, [clave]: e.target.value })} />
    </label>
  );
  return (
    <section className="hr-pcapa-bloque hr-rural" aria-label="Muestra rural del distrito">
      <h3>Muestra rural<span>{muestra ? `semilla ${muestra.parametros.semilla}` : soloRurales ? "centros rurales" : "todos los centros"}</span></h3>
      {!muestra ? <p className="hr-pcapa-nota">Centros poblados elegidos con probabilidad proporcional a su población, con el mismo número de encuestas en cada uno.</p> : null}
      <div className="hr-rural-campos">
        {campo("n", "Encuestas")}
        {campo("k", "Por centro")}
        {campo("semilla", "Semilla")}
        {campo("icc", "ICC", "Opcional")}
      </div>
      <div className="hr-rural-acciones">
        <PulsoButton variant="primary" size="sm" disabled={Boolean(falta) || ocupado} onClick={seleccionar}>
          {ocupado ? "Seleccionando" : muestra ? "Volver a seleccionar" : "Seleccionar centros poblados"}
        </PulsoButton>
        {muestra ? <PulsoButton variant="ghost" size="sm" disabled={ocupado} onClick={onQuitar}>Quitar la muestra</PulsoButton> : null}
      </div>
      {falta && campos.n !== "" ? <p className="hr-pcapa-nota" role="status">{falta}</p> : null}
      {error ? <p className="hr-rural-error" role="alert">{error}</p> : null}
      {muestra ? (
        <>
          <dl className="hr-pcapa-cifras">
            <div><dd>{formatoConteo(titulares.length)}</dd><dt>{titulares.length === 1 ? "centro elegido" : "centros elegidos"}</dt></div>
            <div><dd>{formatoConteo(muestra.encuestas)}</dd><dt>encuestas</dt></div>
            <div>
              <dd>{formatoMargen(muestra.margen.margen ?? muestra.margen.margenMas)}</dd>
              <dt>{muestra.margen.margen !== null ? `margen con ICC ${formatoDecimal(muestra.margen.icc, 3)}` : "margen bajo muestreo simple"}</dt>
            </div>
          </dl>
          <p className="hr-pcapa-nota">
            {muestra.margen.deff !== null
              ? `Efecto de diseño ${formatoDecimal(muestra.margen.deff, 2)} con ${formatoDecimal(muestra.margen.kMedio, 1)} encuestas por centro. `
              : "Sin ICC el margen no incluye el efecto de los centros poblados como conglomerados. "}
            La persona se elige por cuota: el margen es nominal en esa etapa.
          </p>
          <div className="hr-pcapa-cabtabla" style={{ gridTemplateColumns: COLUMNAS }} aria-hidden="true"><span style={{ textAlign: "left" }}>Centro poblado y reemplazo</span><span>Encuestas</span><span>π</span></div>
          <ul className="hr-pcapa-filas" data-qa-geometry-group="hojas-ruta/muestra-rural" data-qa-geometry-contract="equal">
            {titulares.map((c) => {
              const punto = porCodigo.get(c.upm);
              const reemplazo = c.reemplazo ? porUpm.get(c.reemplazo) : undefined;
              const titulo = nombreDeUnidad(c.nombres, nombre);
              const fila = (
                <>
                  <span className="hr-pcapa-dos">
                    <span>{titulo}{c.cierto ? <em className="hr-rural-cierto">Con certeza</em> : null}</span>
                    <small>{reemplazo ? `Reemplazo: ${nombreDeUnidad(reemplazo.nombres, nombre)}` : c.cierto ? "Entra siempre por su población" : "Sin reemplazo en el distrito"}</small>
                  </span>
                  <span className="hr-pcapa-num"><b>{formatoConteo(c.encuestas)}</b></span>
                  <span className="hr-pcapa-num">{formatoDecimal(c.pi, 2)}</span>
                </>
              );
              return punto ? (
                <FilaFoco key={c.upm} foco={{ tipo: "centro", id: c.upm, caja: cajaDeCentro(punto) }} titulo={`${titulo}: encuadrar en el mapa`} columnas={COLUMNAS}>{fila}</FilaFoco>
              ) : (
                <li key={c.upm} className="hr-rural-fila" style={{ "--hr-pcapa-columnas": COLUMNAS } as CSSProperties}>{fila}</li>
              );
            })}
          </ul>
          {muestra.avisos.length ? (
            <ul className="hr-rural-avisos">{muestra.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
