// Territorial › Zonas por cuotas con dimensiones declaradas (ADR 0147): a la izquierda las unidades (zona o sede)
// como tarjetas-botón; a la derecha la cuota de la elegida en matriz (primera dimensión en filas, las demás en
// columnas con su rótulo partido en líneas) y sus fichas. Elegir una unidad la resalta con relleno y borde y
// lleva la cámara a su detalle; la dirección (`foco`) la conserva al recargar.
//
// Contrato de Superficie:
// - C1: `material-campo/territorial/cuota-por-unidad` (lista y detalle).
// - C2: la lista y el detalle mantienen su ancho con 1 o 40 unidades; los rótulos largos pasan de línea.
// - C3: sin unidades no se dibuja (el vacío es el de UnidadesDeCuota).
// - C4: el scroll es del panel de la sección.

import { forwardRef, useEffect, useMemo, useRef } from "react";

import type { AsignacionTerritorial, CentroPobladoDeCampana, FichaDeCuotas, UnidadesTerritoriales, ZonaDeCuotas } from "../../../api/materialTerritorial";
import { apiMaterialTerritorialPapel } from "../../../api/materialTerritorial";
import { formatoConteo, SIN_CIFRA } from "../../../lib/formatoNumero";
import { Printer } from "../../../vendor/lucide-react";
import { GenerarEnFila } from "../entregas/GenerarEnFila";
import { areaDeFicha, destinoDeFicha, encuestadoresPorUnidad, nombreDeUnidad, rangoDeFicha } from "./modeloCuotas";
import { fichasDeUnidad, matrizDeCuota } from "./modeloMatrizDeCuota";
import { centrosDeUnidad } from "./modeloCentrosPoblados";
import { CentrosPobladosDeCuota } from "./CentrosPobladosDeCuota";
import "./cuotaPorUnidad.css";

const claveDe = (u: Pick<ZonaDeCuotas, "tipo_unidad" | "id_zona">) => `${u.tipo_unidad}-${u.id_zona}`;
const plural = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

type Props = {
  campaignId: string;
  unidades: UnidadesTerritoriales;
  /** La unidad enfocada (`foco` de la dirección, `<tipo>-<id>`); sin foco, la primera. */
  foco: string | null;
  onFoco: (clave: string) => void;
  /** Quién lleva cada ficha (Entrega); sin ella, las fichas no dicen encuestador. */
  asignacion: AsignacionTerritorial | null;
  /** Las fichas, zonas o sedes sin completar en el corte de Monitoreo. */
  pendientes?: readonly string[];
};

const SIN_QUIEN: readonly string[] = [];

export function CuotaPorUnidad({ campaignId, unidades, foco, onFoco, asignacion, pendientes = SIN_QUIEN }: Props) {
  const quien = useMemo(() => encuestadoresPorUnidad(asignacion), [asignacion]);
  const quienDe = (f: FichaDeCuotas) => quien.get(f.unit_id) ?? SIN_QUIEN;
  const filas = unidades.unidades_cuota;
  const elegida = filas.find((u) => claveDe(u) === foco) ?? filas[0] ?? null;
  const detalle = useRef<HTMLElement>(null);
  // La cámara va al detalle sólo cuando el usuario elige otra zona, no al montar. Se compara con la zona
  // anterior y no con una bandera de "primera vez": en desarrollo el efecto corre dos veces al montar y la
  // bandera dejaba pasar la segunda, que bajaba el panel 160 px y escondía la cabecera de la pestaña.
  const zonaAnterior = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const zona = elegida?.id_zona ?? null;
    const antes = zonaAnterior.current;
    zonaAnterior.current = zona;
    if (antes === undefined || antes === null || antes === zona) return;
    detalle.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [elegida?.id_zona]);
  if (!elegida) return null;
  return (
    <div className="rec-cpu" data-qa-geometry-group="material-campo/territorial/cuota-por-unidad" data-qa-geometry-contract="intrinsic">
      <ul className="rec-cpu-lista" aria-label="Unidades de cuota">
        {filas.map((u) => (
          <li key={claveDe(u)}>
            <TarjetaDeUnidad
              unidad={u}
              fichas={fichasDeUnidad(u, unidades.fichas)}
              conAsignacion={asignacion != null}
              quienDe={quienDe}
              total={unidades.n_entrevistas}
              elegida={u === elegida}
              onElegir={() => onFoco(claveDe(u))}
            />
          </li>
        ))}
      </ul>
      <DetalleDeUnidad
        key={claveDe(elegida)}
        ref={detalle}
        campaignId={campaignId}
        unidad={elegida}
        fichas={fichasDeUnidad(elegida, unidades.fichas)}
        centros={centrosDeUnidad(unidades.centros_poblados, elegida)}
        quienDe={asignacion ? quienDe : null}
        quienDeFicha={asignacion ? (id: string) => quien.get(id) ?? SIN_QUIEN : null}
        bloqueada={unidades.stale}
        pendientes={pendientes}
      />
    </div>
  );
}

function TarjetaDeUnidad({ unidad, fichas, conAsignacion, quienDe, total, elegida, onElegir }: {
  unidad: ZonaDeCuotas;
  fichas: readonly FichaDeCuotas[];
  conAsignacion: boolean;
  quienDe: (f: FichaDeCuotas) => readonly string[];
  total: number;
  elegida: boolean;
  onElegir: () => void;
}) {
  const asignadas = fichas.filter((f) => quienDe(f).length > 0).length;
  const faltan = fichas.length - asignadas;
  return (
    <button type="button" className="rec-cpu-tarjeta" aria-pressed={elegida} onClick={onElegir}>
      <span className="rec-cpu-tarjeta-cabeza">
        <b>{nombreDeUnidad(unidad)}</b>
        <small>{unidad.tipo_unidad === "sede" ? "Sede" : "Zona"}</small>
      </span>
      <span className="rec-cpu-tarjeta-cifra">
        <b>{formatoConteo(unidad.n)}</b>
        <small>{total ? `entrevistas, ${Math.round((unidad.n / total) * 100)} % del estudio` : "entrevistas"}</small>
      </span>
      {fichas.length && conAsignacion ? (
        <>
          <span className="rec-cpu-avance" aria-hidden>
            <i style={{ transform: `scaleX(${asignadas / fichas.length})` }} />
          </span>
          <small className="rec-cpu-tarjeta-pie" data-falta={faltan > 0 || undefined}>
            {faltan
              ? `${plural(faltan, "ficha", "fichas")} de ${formatoConteo(fichas.length)} sin encuestador`
              : `${plural(fichas.length, "ficha", "fichas")}, todas con encuestador`}
          </small>
        </>
      ) : fichas.length ? <small className="rec-cpu-tarjeta-pie">{plural(fichas.length, "ficha", "fichas")}</small> : null}
    </button>
  );
}

type DetalleProps = {
  campaignId: string;
  unidad: ZonaDeCuotas;
  fichas: FichaDeCuotas[];
  /** Los centros poblados del área de la sede (ítem 7 de distritos rurales); vacío en una zona. */
  centros: readonly CentroPobladoDeCampana[];
  quienDe: ((f: FichaDeCuotas) => readonly string[]) | null;
  quienDeFicha: ((id: string) => readonly string[]) | null;
  bloqueada: boolean;
  /** Las fichas, zonas o sedes sin completar en el corte de Monitoreo. */
  pendientes: readonly string[];
};

const DetalleDeUnidad = forwardRef<HTMLElement, DetalleProps>(function DetalleDeUnidad({ campaignId, unidad, fichas, centros, quienDe, quienDeFicha, bloqueada, pendientes }, ref) {
  const m = useMemo(() => matrizDeCuota(unidad), [unidad]);
  const mayor = Math.max(1, ...m.filas.flatMap((f) => f.celdas.map((n) => n ?? 0)));
  const nombre = nombreDeUnidad(unidad);
  const encuestas = fichas.reduce((s, f) => s + f.n, 0);
  const conGrupos = m.grupos.length > 0;
  const abiertas = fichas.length ? fichas.filter((f) => pendientes.includes(f.unit_id)).length : pendientes.includes(unidad.id_zona) ? 1 : 0;
  return (
    <section ref={ref} className="rec-cpu-detalle" aria-label={`Cuota de ${nombre}`}>
      <header className="rec-cpu-detalle-cabeza">
        <span>
          <h3>{nombre}</h3>
          <p>
            {unidad.tipo_unidad === "sede" ? "" : `Zona ${unidad.ubigeo || unidad.id_zona}, `}
            {plural(unidad.n, "entrevista", "entrevistas")}
            {fichas.length ? ` en ${plural(fichas.length, "ficha", "fichas")}` : ""}
            {unidad.tipo_unidad === "sede" ? ", la cuota rige en toda la sede" : ""}
          </p>
        </span>
        <span className="rec-terr-conteo-botones">
          {abiertas ? (
            <GenerarEnFila
              titulo={`Hojas de conteo pendientes de ${nombre}`}
              formato="pdf"
              articulo="las"
              ariaLabel={`Hojas de conteo pendientes de ${nombre}`}
              disabled={bloqueada}
              generar={() => apiMaterialTerritorialPapel(campaignId, "conteo", { unidad: unidad.id_zona, alcance: "pendientes" })}
            >
              <Printer size={13} aria-hidden /> Pendientes ({formatoConteo(abiertas)})
            </GenerarEnFila>
          ) : null}
          <GenerarEnFila
            titulo={`Hoja de conteo de ${nombre}`}
            formato="pdf"
            articulo="la"
            ariaLabel={`Hoja de conteo de ${nombre}`}
            disabled={bloqueada}
            generar={() => apiMaterialTerritorialPapel(campaignId, "conteo", { unidad: unidad.id_zona })}
          >
            <Printer size={13} aria-hidden /> Hoja de conteo
          </GenerarEnFila>
        </span>
      </header>

      <div className="rec-cpu-matriz-marco">
        <table className="rec-cpu-matriz">
          <caption className="pulso-sr-only">Cuota de {nombre} por celda</caption>
          <thead>
            {conGrupos ? (
              <tr>
                <th aria-hidden />
                {m.grupos.map((g, i) => <th key={`${g.rotulo}-${i}`} colSpan={g.span} scope="colgroup" className="rec-cpu-grupo">{g.rotulo}</th>)}
                <th aria-hidden />
              </tr>
            ) : null}
            <tr>
              <th scope="col" className="rec-cpu-esquina">{m.dimensionFilas || "Cuota"}</th>
              {m.columnas.map((c) => (
                <th key={c.clave} scope="col">{(conGrupos ? c.partes.slice(1) : c.partes).join(", ")}</th>
              ))}
              <th scope="col" className="rec-cpu-total">Total</th>
            </tr>
          </thead>
          <tbody>
            {m.filas.map((f) => (
              <tr key={f.clave}>
                <th scope="row">{f.rotulo}</th>
                {f.celdas.map((n, i) => (
                  <td key={m.columnas[i].clave}>
                    {n == null ? <span className="rec-cpu-no-rige" title="Esta celda no rige en la unidad">{SIN_CIFRA}</span> : (
                      <>
                        <b>{formatoConteo(n)}</b>
                        <i className="rec-cpu-pista" aria-hidden><i style={{ transform: `scaleX(${n / mayor})` }} /></i>
                      </>
                    )}
                  </td>
                ))}
                <td className="rec-cpu-total"><b>{formatoConteo(f.total)}</b></td>
              </tr>
            ))}
          </tbody>
          {m.filas.length > 1 ? (
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {m.totalesColumna.map((n, i) => <td key={m.columnas[i].clave}>{formatoConteo(n)}</td>)}
                <td className="rec-cpu-total"><b>{formatoConteo(m.total)}</b></td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      {fichas.length ? (
        <div className="rec-cpu-fichas">
          <h4>
            Fichas
            <span>{plural(encuestas, "encuesta", "encuestas")} en {plural(fichas.length, "ficha", "fichas")}</span>
          </h4>
          <ol className="rec-cpu-fichas-lista" data-qa-geometry-group="material-campo/territorial/cuota-por-unidad/fichas" data-qa-geometry-contract="equal">
            {fichas.map((f) => <FilaDeFicha key={f.unit_id} ficha={f} enSede={unidad.tipo_unidad === "sede"} quien={quienDe ? quienDe(f) : null} />)}
          </ol>
        </div>
      ) : null}
      <CentrosPobladosDeCuota centros={centros} quienDe={quienDeFicha} />
    </section>
  );
});

function FilaDeFicha({ ficha, enSede, quien }: { ficha: FichaDeCuotas; enSede: boolean; quien: readonly string[] | null }) {
  const lugar = ficha.area_asignada.length ? areaDeFicha(ficha) : enSede ? destinoDeFicha(ficha) : "";
  const donde = [lugar, ficha.estrato_rotulo].filter(Boolean).join(", ");
  return (
    <li className="rec-cpu-ficha" data-sin-quien={quien && !quien.length ? "" : undefined}>
      <b>{ficha.label}</b>
      <span className="rec-cpu-ficha-rango">{rangoDeFicha(ficha) || SIN_CIFRA}</span>
      {donde ? (
        <span className="rec-cpu-ficha-linea" title={ficha.area_asignada.map((c) => c.nombre).join(", ") || undefined}>{donde}</span>
      ) : null}
      {quien ? (
        <span className="rec-cpu-ficha-linea rec-cpu-ficha-quien">{quien.length ? quien.join(", ") : "Sin encuestador"}</span>
      ) : null}
    </li>
  );
}
