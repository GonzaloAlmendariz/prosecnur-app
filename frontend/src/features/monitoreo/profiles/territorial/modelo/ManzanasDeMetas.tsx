import { memo, useMemo, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Map as MapIcon, Search, SearchX } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialPhase } from "../../../../../api/client";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { monitoreoScopeCache, territorialSourceKeyFromState } from "../../../core/reportScopeCache";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import {
  anchoDeBarra,
  bloquesDeLaRuta,
  claveDeBloque,
  conteo,
  fichaDeManzana,
  filasDeUmp,
  filtrarFilas,
  fuenteVisible,
  opcionesDeDistrito,
  titularDe,
  type FichaDeManzana,
  type FilaDeUmp,
  type MiembroDeRuta,
} from "./manzanasDeMetasModel";
import "./modelo.css";
import "./manzanasDeMetas.css";
import { AbrirEnModulo } from "../../../../../components/AbrirEnModulo";

const TODOS = "todos";

type Props = {
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  phase: MonitoreoTerritorialPhase;
};

/**
 * Modelo › Metas › Manzanas: las UMP titulares de la ruta en un acordeón (cada
 * una abre sus reemplazos) y, al lado, la ficha de la manzana elegida. La
 * manzana elegida es el `foco` de la dirección, así que la vista es enlazable.
 * El rótulo con el selector de sub-vistas encabeza la primera tarjeta, en el
 * mismo lugar que en Cobertura (`rotuloEnLaVista` en direccionTerritorial.ts).
 */
/**
 * El corte de ruta, el único que trae todas las manzanas con su titular. La
 * mesa de Modelo acepta también los cortes de avance o validación, que vacían
 * `route_blocks`; si el de ruta ya está en la caché, manda ese.
 */
function corteDeRuta(reports: MonitoreoTerritorialDashboard | null, state: MonitoreoState | null, phase: MonitoreoTerritorialPhase) {
  if (reports?.route_blocks?.length || !state) return reports;
  const ruta = monitoreoScopeCache.getTerritorial({ phase, source: territorialSourceKeyFromState(state, phase), scope: "route_summary" })?.reports ?? null;
  return ruta?.route_blocks?.length ? ruta : reports;
}

function Insignia({ miembro }: { miembro: { insignia: string; esReemplazo: boolean } }) {
  return <span className="mon-mzm-insignia" data-reemplazo={miembro.esReemplazo ? "true" : "false"}>{miembro.insignia}</span>;
}

function ManzanasDeMetasImpl({ reports: recibido, state, phase }: Props) {
  const reports = corteDeRuta(recibido, state, phase);
  const navigate = useNavigate();
  const [foco, escribirFoco] = useFocoMonitoreo();
  const bloques = useMemo(() => bloquesDeLaRuta(reports), [reports]);
  const filas = useMemo(() => filasDeUmp(bloques), [bloques]);
  const distritos = useMemo(() => opcionesDeDistrito(filas), [filas]);
  const [distrito, setDistrito] = useState(TODOS);
  const [consulta, setConsulta] = useState("");
  const visibles = useMemo(() => filtrarFilas(filas, distrito === TODOS ? "" : distrito, consulta), [consulta, distrito, filas]);

  const porDefecto = reports?.selected_block_context?.default_block_id || "";
  const claveElegida = (foco && titularDe(filas, foco) ? foco : null)
    ?? (titularDe(filas, porDefecto) ? porDefecto : null)
    ?? filas[0]?.clave
    ?? null;
  const titularElegida = titularDe(filas, claveElegida);
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(() => new Set(titularElegida ? [titularElegida.clave] : []));

  const bloqueElegido = useMemo(
    () => bloques.find((bloque) => claveDeBloque(bloque) === claveElegida) ?? null,
    [bloques, claveElegida],
  );
  const ficha = useMemo(() => fichaDeManzana(bloqueElegido, reports), [bloqueElegido, reports]);
  const fuente = fuenteVisible(state?.sources ?? [], state?.config ?? null, phase, reports);
  const reemplazos = filas.reduce((total, fila) => total + fila.reemplazos.length, 0);

  if (!filas.length) {
    return (
      <section className="mon-mod mon-mod--vacio mon-mzm" data-audit-ready="vacio:sin-muestra" aria-label="Manzanas de la muestra">
        <div className="mon-mod-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<MapIcon size={18} />}
            titulo="Sin manzanas en la ruta"
            descripcion="Las UMP salen de la muestra que se arma en Hojas de ruta."
            accion={<AbrirEnModulo modulo="hojas-ruta" ruta="/hojas-ruta?seccion=muestra" />}
          />
        </div>
      </section>
    );
  }

  const alternar = (fila: FilaDeUmp) => {
    const yaElegida = titularElegida?.clave === fila.clave;
    setAbiertas((previas) => {
      const siguientes = new Set(previas);
      if (yaElegida && siguientes.has(fila.clave)) siguientes.delete(fila.clave);
      else siguientes.add(fila.clave);
      return siguientes;
    });
    if (!yaElegida) escribirFoco(fila.clave);
  };

  const filtrando = distrito !== TODOS || consulta.trim() !== "";

  return (
    <section
      className="mon-mod mon-mzm"
      aria-label="Manzanas de la muestra"
      data-audit-ready="monitoreo-territorial-modelo-manzanas"
      data-qa-geometry-group="territorial-modelo-manzanas"
      data-qa-geometry-contract="intrinsic"
    >
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-mod-panel mon-mzm-lista-bloque"
        data-qa-geometry-member="ump"
        aria-labelledby="mon-mzm-ump"
        antetitulo={<RotuloDePestana />}
        titulo="UMP titulares"
        tituloId="mon-mzm-ump"
        bajada={filtrando
          ? `${fmt(visibles.length)} de ${fmt(filas.length)}`
          : `${conteo(filas.length, "titular", "titulares")}, ${conteo(reemplazos, "reemplazo", "reemplazos")}`}
      >
        <div className="mon-mzm-filtros" role="group" aria-label="Filtros de UMP">
          <PulsoSelect
            size="sm"
            value={distrito}
            onValueChange={setDistrito}
            ariaLabel="Distrito"
            options={[{ value: TODOS, label: "Todos los distritos" }, ...distritos.map((item) => ({ value: item.valor, label: item.rotulo }))]}
          />
          <label className="mon-mzm-buscar">
            <Search size={14} aria-hidden="true" />
            <span className="pulso-sr-only">Buscar UMP, manzana o responsable</span>
            <PulsoInput type="search" size="sm" value={consulta} placeholder="UMP, manzana o responsable" onChange={(event) => setConsulta(event.currentTarget.value)} />
          </label>
        </div>
        {visibles.length ? (
          <ul className="mon-mzm-lista" data-qa-geometry-capacity="owned" data-qa-geometry-group="territorial-modelo-manzanas-filas" data-qa-geometry-contract="intrinsic">
            {visibles.map((fila, indice) => (
              <FilaDelAcordeon
                key={fila.clave}
                fila={fila}
                indice={indice}
                abierta={abiertas.has(fila.clave)}
                elegida={titularElegida?.clave === fila.clave}
                claveInspeccionada={claveElegida}
                onAlternar={() => alternar(fila)}
                onInspeccionar={(clave) => escribirFoco(clave)}
              />
            ))}
          </ul>
        ) : (
          <div className="mon-mzm-lista mon-mzm-lista--vacia" data-qa-geometry-capacity="owned">
            <EstadoVacio icono={<SearchX size={15} />} titulo="Sin UMP con esos filtros" />
          </div>
        )}
      </BloqueDeMonitoreo>

      <BloqueDeMonitoreo
        marco="kit"
        className="mon-mod-panel mon-mzm-ficha-bloque"
        data-qa-geometry-member="ficha"
        aria-labelledby="mon-mzm-ficha"
        titulo="Ficha de la manzana"
        tituloId="mon-mzm-ficha"
        bajada={ficha?.rotulo}
      >
        {ficha ? <FichaDeLaManzana key={ficha.clave} ficha={ficha} fuente={fuente} /> : null}
      </BloqueDeMonitoreo>
    </section>
  );
}

function Avance({ miembro, indice, conCifra = true }: { miembro: MiembroDeRuta; indice: number; conCifra?: boolean }) {
  if (miembro.meta == null || miembro.meta <= 0) return <span className="mon-mzm-sin-meta">Sin meta</span>;
  return (
    <span className="mon-mzm-avance">
      {miembro.avancePct != null ? (
        <span className="mon-mzm-barra" aria-hidden="true">
          <i data-entra="llena" style={{ width: anchoDeBarra(miembro.avancePct), "--i": indice } as CSSProperties} />
        </span>
      ) : null}
      {conCifra ? <span className="mon-mzm-cifra">{fmt(miembro.validas ?? 0)} / {fmt(miembro.meta)}</span> : null}
    </span>
  );
}

function FilaDelAcordeon({
  fila,
  indice,
  abierta,
  elegida,
  claveInspeccionada,
  onAlternar,
  onInspeccionar,
}: {
  fila: FilaDeUmp;
  indice: number;
  abierta: boolean;
  elegida: boolean;
  claveInspeccionada: string | null;
  onAlternar: () => void;
  onInspeccionar: (clave: string) => void;
}) {
  const cuerpoId = `mon-mzm-cuerpo-${indice}`;
  const ruta: MiembroDeRuta[] = [fila, ...fila.reemplazos];
  return (
    <li className="mon-mzm-ump" data-abierta={abierta ? "true" : "false"} data-elegida={elegida ? "true" : "false"}>
      <button
        data-estilo-propio
        type="button"
        className="mon-mzm-fila"
        aria-expanded={abierta}
        aria-controls={cuerpoId}
        onClick={onAlternar}
      >
        <ChevronDown size={15} className="mon-mzm-chevron" aria-hidden="true" />
        <span className="mon-mzm-fila-texto">
          <strong>{fila.rotulo}</strong>
          <span>{fila.distrito}, {fila.lugar}</span>
          <small>{fila.responsable ?? "Sin responsable"}</small>
        </span>
        <span className="mon-mzm-fila-lado">
          <Avance miembro={fila} indice={indice} />
          <small>{fila.reemplazos.length ? conteo(fila.reemplazos.length, "reemplazo", "reemplazos") : "Sin reemplazos"}</small>
        </span>
      </button>
      <div className="mon-mzm-cuerpo" id={cuerpoId}>
        <div className="mon-mzm-cuerpo-interior">
          <ul className="mon-mzm-ruta">
            {ruta.map((miembro) => (
              <li key={miembro.clave}>
                <button
                  data-estilo-propio
                  type="button"
                  className="mon-mzm-miembro"
                  aria-current={miembro.clave === claveInspeccionada ? "true" : undefined}
                  tabIndex={abierta ? undefined : -1}
                  onClick={() => onInspeccionar(miembro.clave)}
                >
                  <Insignia miembro={miembro} />
                  <span className="mon-mzm-miembro-texto">
                    <strong>{miembro.lugar}</strong>
                    <small>{miembro.responsable ?? "Sin responsable"}</small>
                  </span>
                  <Avance miembro={miembro} indice={0} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

function FichaDeLaManzana({ ficha, fuente }: { ficha: FichaDeManzana; fuente: string }) {
  return (
    <div className="mon-mzm-ficha" data-entra="aparece">
      <div className="mon-mzm-ficha-cabeza">
        <Insignia miembro={ficha} />
        <strong className="mon-mzm-ficha-lugar">{ficha.lugar}</strong>
        {ficha.detalle ? <p className="mon-mzm-ficha-detalle">{ficha.detalle}</p> : null}
      </div>

      <div className="mon-mzm-ficha-avance">
        {ficha.meta != null && ficha.meta > 0 ? (
          <>
            <p className="mon-mzm-ficha-cifra">
              <CifraQueCuenta as="b" clave={`territorial:manzanas:${ficha.clave}`} valor={ficha.validas ?? 0} formato={(n) => fmt(n)} />
              <span>de {fmt(ficha.meta)} válidas</span>
              {ficha.avancePct != null ? <em>{fmt(ficha.avancePct)} %</em> : null}
            </p>
            {ficha.avancePct != null ? (
              <span className="mon-mzm-barra mon-mzm-barra--ficha" aria-hidden="true">
                <i data-entra="llena" style={{ width: anchoDeBarra(ficha.avancePct) }} />
              </span>
            ) : null}
          </>
        ) : (
          <p className="mon-mzm-ficha-cifra"><span>Sin meta en este corte</span></p>
        )}
        <p className="mon-mod-base">Fuente: {fuente}</p>
      </div>

      <dl className="mon-mod-parametros mon-mzm-cifras" data-qa-geometry-group="territorial-modelo-manzanas-cifras" data-qa-geometry-contract="equal">
        {ficha.cifras.map((cifra) => (
          <div key={cifra.clave} data-qa-geometry-member={cifra.clave}>
            <dt>{cifra.rotulo}</dt>
            <dd>{cifra.valor}</dd>
          </div>
        ))}
      </dl>

      {ficha.cuota ? (
        <section className="mon-mzm-seccion" aria-labelledby="mon-mzm-cuota">
          <h4 id="mon-mzm-cuota" className="mon-mod-subtitulo">Cuota de la manzana, {fmt(ficha.cuota.total)} entrevistas</h4>
          <ul className="mon-mzm-cuota">
            {[...ficha.cuota.sexo, ...ficha.cuota.edad].map((celda) => (
              <li key={celda.rotulo}><span>{celda.rotulo}</span><b>{fmt(celda.valor)}</b></li>
            ))}
          </ul>
        </section>
      ) : null}

      {ficha.asignaciones.length ? (
        <section className="mon-mzm-seccion" aria-labelledby="mon-mzm-asignaciones">
          <h4 id="mon-mzm-asignaciones" className="mon-mod-subtitulo">Asignaciones de la hoja de ruta</h4>
          <div className="mon-mod-tabla-marco mon-mzm-tabla">
            <table className="mon-mod-tabla">
              <thead>
                <tr>
                  <th scope="col">Encuestador</th>
                  <th scope="col">Estado</th>
                  <th scope="col" className="is-num">Válidas</th>
                </tr>
              </thead>
              <tbody>
                {ficha.asignaciones.map((fila) => (
                  <tr key={fila.clave}>
                    <th scope="row">{fila.encuestador}</th>
                    <td>{fila.estado}</td>
                    <td className="is-num">{fila.validas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export const ManzanasDeMetas = memo(ManzanasDeMetasImpl);
