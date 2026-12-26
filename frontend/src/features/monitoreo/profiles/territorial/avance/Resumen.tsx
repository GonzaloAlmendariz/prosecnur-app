import { memo, useMemo, type CSSProperties } from "react";
import { Info, Target } from "lucide-react";
import { Termino } from "../../../../../components/Termino";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt, fmtConSigno, pctEntero } from "../rotulos";
import { CifraQueCuenta, useCuentaHacia } from "../../../../../components/CifraQueCuenta";
import { estaAtrasado, textoDelUmbral, umbralDeAtraso } from "./atrasoDeAvance";
import { construirResumen, distritosAtrasadosPrimero, type DiaDelRitmo, type ModeloResumen, type TirasDeUmp } from "./resumenModel";
import { avancePorZona, faltaDeZona, type AvancePorZona } from "./porZonaModelo";
import { fueraDelFiltroDeEdad, type FueraDelFiltroDeEdad } from "./fueraDelFiltroDeEdad";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "./SiluetaDeDistrito";
import { RitmoDelCampo } from "./RitmoDelCampo";
import "./resumen.css";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";

/**
 * Avance › Resumen (territorial.md §3.14). Izquierda: la cifra que cuenta para
 * la meta con su base, el embudo del corte y por qué hay casos en observación.
 * Derecha: el ritmo del campo y los distritos, sobre la misma base.
 */
function ResumenImpl({ reports }: { reports: MonitoreoTerritorialDashboard | null }) {
  const modelo = useMemo(() => construirResumen(reports), [reports]);
  // ADR 0125 A1: con envío por cuotas, el total puede pasar la meta sin cerrar las celdas.
  const cuotas = useMemo(() => avancePorZona(reports?.cuotas), [reports]);
  // Z21: el filtro de edad del envío deja encuestas fuera del avance; se dice cuántas y por qué.
  const filtroDeEdad = useMemo(() => fueraDelFiltroDeEdad(reports), [reports]);
  const [, escribirFoco] = useFocoMonitoreo();

  if (!modelo.configurado) {
    return (
      <section className="mon-res mon-res--vacio" data-audit-ready="vacio:sin-avance" aria-label="Resumen del avance">
        <div className="mon-res-panel" data-qa-geometry-empty="legitimo">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Target size={18} />}
            titulo="Todavía no hay avance que resumir"
            descripcion="El avance se calcula cuando el formulario de la fase activa tiene respuestas."
            accion={
              <button type="button" className="mon-res-boton" onClick={() => escribirFoco(null, { seccion: "insumos", pestana: "conexiones", panel: null })}>
                Abrir Insumos › Conexiones
              </button>
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="mon-res"
      aria-label="Resumen del avance"
      data-audit-ready="monitoreo-territorial-avance-resumen"
      data-qa-geometry-group="territorial-resumen"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-res-izquierda" data-qa-geometry-member="izquierda" data-qa-geometry-group="territorial-resumen-izquierda" data-qa-geometry-contract="intrinsic">
        <CifraConBase modelo={modelo} cuotas={cuotas} filtroDeEdad={filtroDeEdad} onFaltante={() => escribirFoco(null, { seccion: "avance", pestana: "faltante", panel: null })} onReglas={() => escribirFoco(null, { seccion: "insumos", pestana: "mapeo", panel: null })} />
        <Embudo modelo={modelo} />
        <Motivos modelo={modelo} onSenales={() => escribirFoco(null, { seccion: "control", pestana: "senales", panel: null })} />
      </div>
      <div className="mon-res-derecha" data-qa-geometry-member="derecha">
        <RitmoDelCampo modelo={modelo} />
        <Distritos modelo={modelo} cuotas={cuotas} filtroDeEdad={filtroDeEdad} />
      </div>
    </section>
  );
}

function AvisoDeCuotas({ cuotas, superaLaMeta, faltan, onFaltante }: { cuotas: AvancePorZona; superaLaMeta: boolean; faltan: number | null; onFaltante: () => void }) {
  // Z23: con la cabecera del motor hay una sola cifra de "Faltan", la de celdas sin compensar.
  const falta = faltan ?? cuotas.zonas.reduce((s, z) => s + faltaDeZona(z), 0);
  // ADR 0147: una celda sin variable no se mide; se dice aparte y nunca como 0 que falta.
  const sinVariable = cuotas.celdasSinVariable ?? 0;
  if (!falta && !sinVariable) return null;
  // ADR 0126: lo que se exige (celdas, o metas marginales si una dimensión es referencial).
  const celdas = cuotas.unidades - cuotas.unidadesCompletas;
  const marginal = cuotas.zonas.some((z) => z.marginales.length > 0);
  return (
    <button type="button" className="mon-res-aviso-cuotas" onClick={onFaltante}>
      <span>
        {falta ? <b>Faltan {fmt(falta)} entrevistas en {fmt(celdas - sinVariable)} {marginal ? (celdas - sinVariable === 1 ? "meta" : "metas") : celdas - sinVariable === 1 ? "celda" : "celdas"}</b> : null}
        {falta && superaLaMeta ? " aunque el total supera la meta" : ""}
        {sinVariable ? <>{falta ? ", " : ""}<b>{fmt(sinVariable)} {sinVariable === 1 ? "celda" : "celdas"} sin variable</b> en la base</> : null}
      </span>
      <span>Ver Faltante</span>
    </button>
  );
}

function FiltroDeEdad({ filtro }: { filtro: FueraDelFiltroDeEdad }) {
  // Z23: con el motor revisado, dos líneas propias de lo que no cuenta, cada una con su conteo.
  if (filtro.lineas) {
    const { fuera, sinEdad } = filtro.lineas;
    return (
      <ul className="mon-res-no-cuentan" aria-label="No cuentan para la meta">
        {fuera.n ? (
          <li>
            <span>{fuera.rotulo}{filtro.rango ? <small> ({filtro.rango})</small> : null}</span>
            <b>{fmt(fuera.n)}</b>
          </li>
        ) : null}
        {sinEdad.n ? (
          <li>
            <span>{sinEdad.rotulo}{sinEdad.porUnidad ? <small>{sinEdad.porUnidad}</small> : null}</span>
            <b>{fmt(sinEdad.n)}</b>
          </li>
        ) : null}
      </ul>
    );
  }
  return (
    <div className="mon-res-filtro-edad" role="note">
      {filtro.frase ? (
        <p className="mon-res-nota">
          <Info size={14} aria-hidden="true" />
          <span><b>{filtro.frase}</b>: no cuentan para la meta ni en su distrito.</span>
        </p>
      ) : null}
      {filtro.avisoSinEdad ? (
        <p className="mon-res-nota">
          <Info size={14} aria-hidden="true" />
          <span>{filtro.avisoSinEdad}</span>
        </p>
      ) : null}
    </div>
  );
}

function CifraConBase({ modelo, cuotas, filtroDeEdad, onFaltante, onReglas }: { modelo: ModeloResumen; cuotas: AvancePorZona | null; filtroDeEdad: FueraDelFiltroDeEdad | null; onFaltante: () => void; onReglas: () => void }) {
  const radio = 34;
  const circunferencia = 2 * Math.PI * radio;
  // M1: el porcentaje del anillo cuenta con la misma curva con que el anillo se llena. Se escribe con el mismo
  // formato que `modelo.avance`; sin meta no hay cifra que contar y queda "—".
  const porcentaje = modelo.meta > 0 ? Math.round((modelo.cuentan / modelo.meta) * 100) : Number.NaN;
  const textoDelAnillo = useCuentaHacia<SVGTextElement>(porcentaje, { formato: porcentajeDelAnillo, clave: "territorial:resumen:anillo" });
  return (
    <section className="mon-res-panel mon-res-cifra-panel" aria-labelledby="mon-res-cifra-titulo">
      <header className="mon-res-cabecera"><RotuloDePestana /></header>
      <h3 id="mon-res-cifra-titulo" className="pulso-sr-only">Avance frente a la meta</h3>
      <div className="mon-res-cifra">
      <svg className="mon-res-anillo" viewBox="0 0 84 84" role="img" aria-label={`Avance ${modelo.avance}`}>
        <circle cx="42" cy="42" r={radio} className="mon-res-anillo-fondo" />
        <circle
          cx="42"
          cy="42"
          r={radio}
          className="mon-res-anillo-valor"
          strokeDasharray={circunferencia}
          transform="rotate(-90 42 42)"
          // M2: el trazo se dibuja con dashoffset para que la hoja lo recorra desde vacío al montar.
          style={{ strokeDashoffset: `${circunferencia * (1 - modelo.proporcion)}px`, "--mon-res-anillo-c": `${circunferencia}px` } as CSSProperties}
        />
        <text ref={textoDelAnillo} x="42" y="47" textAnchor="middle">{Number.isFinite(porcentaje) ? porcentajeDelAnillo(porcentaje) : modelo.avance}</text>
      </svg>
      <div className="mon-res-cifra-texto">
        <p className="mon-res-cifra-numero"><CifraQueCuenta as="b" clave="territorial:resumen:cuentan" valor={modelo.cuentan} formato={fmt} /> / {fmt(modelo.meta)}</p>
        {modelo.cabecera?.base
          ? <p className="mon-res-base" title={modelo.cabecera.base}>Cuentan para la meta</p>
          : <p className="mon-res-base"><Termino>Efectivas</Termino></p>}
        {modelo.cabecera ? (
          <>
            {modelo.cabecera.sinCelda ? (
              <p className="mon-res-base">
                Sin celda asignada: <CifraQueCuenta as="b" clave="territorial:resumen:sin-celda" valor={modelo.cabecera.sinCelda} formato={fmt} />{" "}
                <button type="button" className="mon-res-enlace" onClick={onReglas}>Asignar en Insumos › Reglas</button>
              </p>
            ) : null}
            {modelo.cabecera.sinCuota ? <p className="mon-res-base">Sin cuota: <CifraQueCuenta as="b" clave="territorial:resumen:sin-cuota" valor={modelo.cabecera.sinCuota} formato={fmt} /></p> : null}
            {modelo.cabecera.faltan === 0
              ? <EstadoChip label="Cuotas completas" tone="success" />
              : !cuotas ? <EstadoChip label={`Faltan ${fmt(modelo.cabecera.faltan)} en las celdas de cuota`} tone="warn" /> : null}
          </>
        ) : modelo.metaAlcanzada ? (
          <EstadoChip
            label={`Meta alcanzada el ${modelo.metaAlcanzada.fecha}`}
            tone="success"
            detail={modelo.metaAlcanzada.excedente > 0 ? `${fmt(modelo.metaAlcanzada.excedente)} por encima de la meta` : undefined}
          />
        ) : (
          <EstadoChip label={`Faltan ${fmt(Math.max(0, modelo.meta - modelo.cuentan))} para la meta`} tone="warn" />
        )}
      </div>
      </div>
      {modelo.avisoDeCabecera ? (
        <p className="mon-res-nota" role="note"><Info size={14} aria-hidden="true" /><span>{modelo.avisoDeCabecera}</span></p>
      ) : null}
      {filtroDeEdad ? <FiltroDeEdad filtro={filtroDeEdad} /> : null}
      {cuotas ? <AvisoDeCuotas cuotas={cuotas} superaLaMeta={modelo.cuentan >= modelo.meta} faltan={modelo.cabecera?.faltan ?? null} onFaltante={onFaltante} /> : null}
    </section>
  );
}

function Embudo({ modelo }: { modelo: ModeloResumen }) {
  const maximo = Math.max(1, ...modelo.embudo.map((paso) => paso.valor));
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel"
      aria-labelledby="mon-res-embudo-titulo"
      titulo="Embudo del avance"
      tituloId="mon-res-embudo-titulo"
    >
      <ol className="mon-res-embudo" data-qa-geometry-group="territorial-resumen-embudo" data-qa-geometry-contract="equal">
        {modelo.embudo.map((paso, indice) => (
          <li key={paso.clave} className={`${paso.resta ? "is-resta" : ""}${paso.nivel ? " is-desglose" : ""}`}>
            <span className="mon-res-embudo-rotulo">{paso.resta ? "− " : ""}{paso.rotulo}</span>
            <span className="mon-res-embudo-barra" aria-hidden="true">
              <i data-entra="llena" style={{ width: `${(paso.valor / maximo) * 100}%`, "--i": indice } as CSSProperties} />
            </span>
            <CifraQueCuenta as="b" clave={`territorial:resumen:embudo:${paso.clave}`} valor={paso.valor} formato={fmt} />
          </li>
        ))}
      </ol>
      {modelo.descuadre !== 0 ? (
        <p className="mon-res-nota">
          <Info size={14} aria-hidden="true" />
          <span title="Recibidas menos anuladas no da lo que queda en el corte">{fmtConSigno(modelo.descuadre)} fuera de fase</span>
        </p>
      ) : null}
    </BloqueDeMonitoreo>
  );
}

function Motivos({ modelo, onSenales }: { modelo: ModeloResumen; onSenales: () => void }) {
  const enObservacion = modelo.embudo.find((paso) => paso.clave === "observacion")?.valor ?? 0;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel"
      aria-labelledby="mon-res-motivos-titulo"
      titulo={<>Motivo principal de observación ({fmt(enObservacion)} {enObservacion === 1 ? "caso" : "casos"})</>}
      tituloId="mon-res-motivos-titulo"
    >
      {modelo.motivos === null ? (
        <p className="mon-res-nota" data-qa-geometry-empty="desconexion">
          <Info size={14} aria-hidden="true" />
          <span>
            Sin desglose en este corte.{" "}
            <button type="button" className="mon-res-enlace" onClick={onSenales}>Ver en Control › Señales</button>
          </span>
        </p>
      ) : modelo.motivos.length ? (
        <>
          <ul className="mon-res-motivos" data-qa-geometry-group="territorial-resumen-motivos" data-qa-geometry-contract="equal">
            {modelo.motivos.map((motivo) => (
              <li key={motivo.clave} data-qa-geometry-member={motivo.clave}><span>{motivo.rotulo}</span><b>{fmt(motivo.casos)}</b></li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mon-res-base" data-qa-geometry-empty="legitimo">Ningún caso en observación.</p>
      )}
      <dl className="mon-res-pie">
        <div><dt>Primer registro</dt><dd>{modelo.primerRegistro || "—"}</dd></div>
        <div><dt>Último</dt><dd>{modelo.ultimoRegistro || "—"}</dd></div>
        <div><dt>Días con campo</dt><dd>{fmt(modelo.diasConCampo)}</dd></div>
      </dl>
    </BloqueDeMonitoreo>
  );
}

function Tiras({ umps }: { umps: TirasDeUmp }) {
  const total = umps.completas + umps.subsanadas + umps.pendientes + umps.sinIniciar;
  if (!total) return <span className="mon-res-base">—</span>;
  // R3: sin iniciar (por abrir) va aparte de en curso con celda pendiente (por cerrar).
  const titulo = `${fmt(umps.completas)} completas, ${fmt(umps.subsanadas)} subsanadas, ${fmt(umps.pendientes)} en curso con celda pendiente, ${fmt(umps.sinIniciar)} sin iniciar`;
  return (
    <span className="mon-res-tiras" role="img" aria-label={titulo} title={titulo}>
      {umps.completas ? <i className="is-completa" style={{ flexGrow: umps.completas }} /> : null}
      {umps.subsanadas ? <i className="is-subsanada" style={{ flexGrow: umps.subsanadas }} /> : null}
      {umps.pendientes ? <i className="is-pendiente" style={{ flexGrow: umps.pendientes }} /> : null}
      {umps.sinIniciar ? <i className="is-sin-iniciar" style={{ flexGrow: umps.sinIniciar }} /> : null}
    </span>
  );
}

const tonoDelDia = (v: number, max: number) => (v <= 0
  ? "var(--pulso-surface-3)"
  : `color-mix(in srgb, var(--pulso-brand-navy) ${Math.round(18 + (v / Math.max(1, max)) * 82)}%, var(--pulso-surface))`);

/** El calor diario de una zona, alineado a los días del ritmo. */
function CalorDiario({ dias, porFecha, max }: { dias: readonly DiaDelRitmo[]; porFecha: ReadonlyMap<string, number>; max: number }) {
  return (
    <span className="mon-res-calor" style={{ gridTemplateColumns: `repeat(${Math.max(1, dias.length)}, minmax(0, 1fr))` }}>
      {dias.map((d) => {
        const v = porFecha.get(d.fecha) ?? 0;
        return <i key={d.fecha} title={`${d.rotulo}: ${fmt(v)}`} style={{ background: tonoDelDia(v, max) }} />;
      })}
    </span>
  );
}

/** Z23: las efectivas sin edad dentro de "No cuentan" del distrito. */
function SinEdad({ n }: { n: number }) {
  if (!n) return null;
  return <small title={`${fmt(n)} sin edad legible: no cuentan hasta corregirla`}> ({fmt(n)} sin edad)</small>;
}

/** Las que quedan fuera del filtro de edad dentro de "No cuentan", con la frase entera en el `title`. */
function PorEdad({ n, rango }: { n: number; rango: string }) {
  if (!n) return null;
  return <small title={`${fmt(n)} fuera del filtro de edad${rango ? ` (${rango})` : ""}`}> ({fmt(n)} por edad)</small>;
}

function Distritos({ modelo, cuotas, filtroDeEdad }: { modelo: ModeloResumen; cuotas: AvancePorZona | null; filtroDeEdad: FueraDelFiltroDeEdad | null }) {
  const zonas = new Map((cuotas?.zonas ?? []).map((z) => [z.idZona, z]));
  const diarios = new Map([...zonas].map(([u, z]) => [u, new Map(z.diario.map((d) => [d.fecha, d.efectivas]))]));
  const maxDia = Math.max(1, ...[...diarios.values()].flatMap((m) => [...m.values()]));
  // El color de alerta va en los atrasados frente a la suma de distritos, como en Avance › Distritos y en el mapa de
  // Recorrido (atrasoDeAvance.ts).
  const conMeta = modelo.distritos.filter((fila) => fila.meta > 0);
  const umbral = umbralDeAtraso(conMeta.reduce((total, fila) => total + fila.cuentan, 0), conMeta.reduce((total, fila) => total + fila.meta, 0));
  const conUmps = !cuotas && (modelo.total.umpsEnCurso > 0 || modelo.total.umpsSinIniciar > 0);
  const desglose = conUmps || modelo.total.sinDistrito ? (
    <>
      {conUmps ? (
        // R3: la clave de color de la tira; en curso se cierra, sin iniciar se abre.
        <>
          <span className="mon-res-clave is-pendiente">{fmt(modelo.total.umpsEnCurso)} UMP en curso</span>
          <span className="mon-res-clave is-sin-iniciar">{fmt(modelo.total.umpsSinIniciar)} sin iniciar</span>
        </>
      ) : null}
      {modelo.total.sinDistrito ? <span>De las {fmt(modelo.total.noCuentan)} que no cuentan, {fmt(modelo.total.sinDistrito)} {modelo.total.rotuloSinDistrito}</span> : null}
    </>
  ) : null;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel mon-res-distritos"
      aria-labelledby="mon-res-distritos-titulo"
      data-qa-geometry-member="distritos"
      titulo="Distritos"
      tituloId="mon-res-distritos-titulo"
      bajada={umbral || desglose ? (
        // N38: el desglose del total (UMP en curso y sin iniciar, casos sin distrito) va en esta línea y no apilado en
        // la fila Total.
        <span className="mon-res-desglose">
          {umbral ? <span className="mon-res-atraso-clave"><span>{textoDelUmbral(umbral)}</span></span> : null}
          {desglose}
        </span>
      ) : undefined}
    >
      <div className="mon-res-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Distritos, con desplazamiento">
        <table className="mon-res-tabla">
          <thead>
            <tr>
              <th scope="col">Distrito</th>
              <th scope="col">Cuentan / meta</th>
              <th scope="col" className="is-num">Avance</th>
              <th scope="col" className="is-num"><Termino>En observación</Termino></th>
              <th scope="col" className="is-num">No cuentan</th>
              {cuotas ? (
                <>
                  <th scope="col" className="is-num">{cuotas.zonas.some((z) => z.marginales.length > 0) ? "Metas" : "Celdas"}</th>
                  <th scope="col" title={`Efectivas por día, del ${modelo.ritmo[0]?.rotulo ?? ""} al ${modelo.ritmo.at(-1)?.rotulo ?? ""}`}>Por día</th>
                </>
              ) : <th scope="col"><Termino>UMP</Termino></th>}
            </tr>
          </thead>
          <tbody>
            <ReservaDeSiluetas distritos={modelo.distritos.map((f) => f.distrito)}>{distritosAtrasadosPrimero(modelo.distritos).map((fila, indice) => {
              // N38: un distrito que aún no empieza va en gris, aparte del atrasado en rojo.
              const sinIniciar = fila.meta > 0 && fila.cuentan === 0;
              const atrasado = !sinIniciar && estaAtrasado(fila.cuentan, fila.meta, umbral);
              return (
              <tr key={fila.distrito} className={atrasado ? "is-atrasado" : sinIniciar ? "is-sin-iniciar" : undefined}>
                <th scope="row"><span className="mon-ter-con-silueta"><SiluetaDeDistrito distrito={fila.distrito} lado={34} />{fila.distrito}</span></th>
                <td>
                  <span className="mon-res-avance">
                    <span className="mon-res-avance-barra" aria-hidden="true">
                      <i data-entra="llena" style={{ width: `${fila.meta > 0 ? Math.min(100, (fila.cuentan / fila.meta) * 100) : 0}%`, "--i": indice } as CSSProperties} />
                    </span>
                    {fmt(fila.cuentan)} / {fmt(fila.meta)}
                  </span>
                </td>
                <td className="is-num is-avance">{fila.avance}{atrasado ? <span className="pulso-sr-only">, atrasado</span> : sinIniciar ? <span className="pulso-sr-only">, sin iniciar</span> : null}</td>
                <td className="is-num">{fmt(fila.observacion)}</td>
                <td className="is-num">{fmt(fila.noCuentan)}<PorEdad n={filtroDeEdad?.porDistrito.get(fila.ubigeo) ?? 0} rango={filtroDeEdad?.rango ?? ""} /><SinEdad n={filtroDeEdad?.lineas?.sinEdadPorDistrito.get(fila.ubigeo) ?? 0} /></td>
                {cuotas ? (
                  <>
                    <td className={`is-num${(zonas.get(fila.ubigeo)?.unidadesCompletas ?? 0) < (zonas.get(fila.ubigeo)?.unidades ?? 0) ? " is-falta" : ""}`}>
                      {zonas.get(fila.ubigeo) ? `${fmt(zonas.get(fila.ubigeo)?.unidadesCompletas ?? 0)} de ${fmt(zonas.get(fila.ubigeo)?.unidades ?? 0)}` : "—"}
                    </td>
                    <td><CalorDiario dias={modelo.ritmo} porFecha={diarios.get(fila.ubigeo) ?? new Map()} max={maxDia} /></td>
                  </>
                ) : <td><Tiras umps={fila.umps} /></td>}
              </tr>
              );
            })}</ReservaDeSiluetas>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td>{fmt(modelo.total.cuentan)} / {fmt(modelo.total.meta)}</td>
              <td className="is-num">{modelo.total.avance}</td>
              <td className="is-num">{fmt(modelo.total.observacion)}</td>
              <td className="is-num">
                {fmt(modelo.total.noCuentan)}
                <PorEdad n={filtroDeEdad?.n ?? 0} rango={filtroDeEdad?.rango ?? ""} />
                <SinEdad n={filtroDeEdad?.lineas?.sinEdad.n ?? 0} />
              </td>
              {cuotas ? (
                <>
                  <td className={`is-num${cuotas.unidadesCompletas < cuotas.unidades ? " is-falta" : ""}`}>{fmt(cuotas.unidadesCompletas)} de {fmt(cuotas.unidades)}</td>
                  <td />
                </>
              ) : (
                <td>{fmt(modelo.total.umpsCompletas)} de {fmt(modelo.total.umps)} completas</td>
              )}
            </tr>
          </tfoot>
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}

/** El porcentaje del anillo con el formato de `modelo.avance` ("107 %"). */
function porcentajeDelAnillo(valor: number): string {
  return pctEntero(valor, 100);
}

export const ResumenTerritorial = memo(ResumenImpl);
