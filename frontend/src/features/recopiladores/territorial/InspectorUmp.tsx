// Territorial › Unidades: el inspector de la UMP enfocada (revamp v5). Lo que el
// analista necesita para resolverla sin salir de la lista: sus datos, su reemplazo
// y la acción que corresponde. `foco=<id_manzana>` lo abre; la ficha completa sigue
// siendo el diálogo de `panel=hoja`.
//
// Contrato de Superficie: C1 `material-campo/territorial/inspector` (intrinsic);
// C3: el cuerpo es dueño de su alto y de su scroll.

import { Link } from "react-router-dom";

import type { UnidadTerritorial, UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { X } from "../../../vendor/lucide-react";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import type { SupuestosVisitas } from "../../hojasRuta/seleccion/visitas";
import { alcanceDeUmp, type AlcanceDeUmp } from "./modeloAlcanceUmp";
import { RevisionDeManzana } from "./RevisionDeManzana";
import { porRevisar, type EstadoUnidad } from "./revisionUnidades";
import { HREF_REENVIO } from "./rutasTerritoriales";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import type { EncuestadorDeFila } from "./reemplazoHeredado";
import "./unidades.css";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";

type Props = {
  campaignId: string;
  /** Las viviendas de las demás titulares del distrito, para comparar una manzana muy grande. */
  referencia?: string;
  /** Las unidades ya con la nota guardada o quitada. */
  onUnidades: (unidades: UnidadesTerritoriales) => void;
  unidad: UnidadTerritorial;
  reemplazos: readonly UnidadTerritorial[];
  /** En un reemplazo, la titular a la que sustituye. */
  titular?: UnidadTerritorial | null;
  estado: EstadoUnidad | undefined;
  /** Encuestador de la UMP; en un reemplazo sin asignación propia, el de su titular (ADR 0149, regla 5). */
  encuestador: EncuestadorDeFila;
  hrefCerrar: string;
  hrefFicha: string;
  hrefReemplazo: string;
  /** Lleva el foco a otra UMP (el reemplazo, o su titular). */
  hrefDeFoco: (id: string) => string;
  supuestos?: SupuestosVisitas;
};

const cifra = (n: number | null) => (n === null ? "sin dato" : n.toLocaleString("es-PE"));

export function InspectorUmp({ campaignId, referencia = "", onUnidades, unidad, reemplazos, titular = null, estado, encuestador, hrefCerrar, hrefFicha, hrefReemplazo, hrefDeFoco, supuestos }: Props) {
  const alcance = alcanceDeUmp(unidad, supuestos);
  const conAviso = estado && estado.tono !== "ok";
  const numeracion = unidad.rango_inicio !== null && unidad.rango_fin !== null
    ? `de la ${unidad.rango_inicio} a la ${unidad.rango_fin}`
    : "sin dato";
  return (
    <aside
      className="rec-terr-inspector"
      aria-label={`Detalle de ${unidad.label}`}
      data-qa-geometry-group="material-campo/territorial/inspector"
      data-qa-geometry-contract="intrinsic"
    >
      <header className="rec-terr-inspector-cabeza">
        <span>
          <small>{nombreDistrito(unidad.distrito)}</small>
          <h3>
            {unidad.label}
            {conAviso && estado?.motivo ? <span className="rec-terr-estado" data-estado={estado.tono}>{estado.motivo}</span> : null}
          </h3>
        </span>
        <Link className="rec-terr-inspector-cerrar" to={hrefCerrar} aria-label="Cerrar el detalle">
          <X size={16} aria-hidden />
        </Link>
      </header>
      <div className="rec-terr-inspector-cuerpo" data-qa-geometry-capacity="owned">
        <CifrasDeAlcance alcance={alcance} />
        {alcance.causa ? <p className="rec-terr-inspector-causa">{alcance.causa}</p> : null}
        {estado && (porRevisar(estado) || unidad.conservada) ? (
          <RevisionDeManzana
            key={unidad.unit_id}
            campaignId={campaignId}
            unidad={unidad}
            estado={estado}
            referencia={referencia}
            hrefReemplazo={hrefReemplazo}
            onUnidades={onUnidades}
          />
        ) : null}
        <dl className="rec-terr-inspector-datos">
          <dt>Zona y manzana</dt><dd>{[unidad.zona ? rotuloZona(unidad.zona) : "", unidad.manzana].filter(Boolean).join(", ") || "sin dato"}</dd>
          <dt>Numeración</dt><dd>{numeracion}</dd>
          {unidad.role === "titular" ? <><dt>Encuestador</dt><dd>{encuestador?.texto ?? "Sin asignar"}</dd></>
            : encuestador ? <><dt>Encuestador</dt><dd>{encuestador.texto}{encuestador.heredado ? " (de la titular)" : ""}</dd></> : null}
        </dl>
        {reemplazos.length ? (
          <section className="rec-terr-inspector-reemplazo" aria-label="Su reemplazo">
            <small>{reemplazos.length === 1 ? "Su reemplazo" : "Sus reemplazos"}</small>
            {reemplazos.map((r) => <TarjetaDeVecina key={r.unit_id} unidad={r} supuestos={supuestos} href={hrefDeFoco(r.unit_id)} />)}
          </section>
        ) : null}
        {titular ? (
          <section className="rec-terr-inspector-reemplazo" aria-label="La titular que sustituye">
            <small>Sustituye a</small>
            <TarjetaDeVecina unidad={titular} supuestos={supuestos} href={hrefDeFoco(titular.unit_id)} />
          </section>
        ) : null}
      </div>
      <footer className="rec-terr-inspector-pie">
        {unidad.role === "titular" && !porRevisar(estado) ? (
          <Link className="pulso-button pulso-button--primary pulso-button--md rec-terr-inspector-principal" to={hrefReemplazo}>Pedir un reemplazo puntual</Link>
        ) : null}
        <span className="rec-terr-inspector-secundarias">
          <Link className="pulso-button pulso-button--secondary pulso-button--sm" to={hrefFicha}>Abrir la ficha</Link>
          <AbrirEnModulo modulo="hojas-ruta" ruta={HREF_REENVIO} />
        </span>
      </footer>
    </aside>
  );
}

/** Encuestas, visitas que pide la ruta y viviendas de la manzana, con la barra de viviendas frente a visitas. */
export function CifrasDeAlcance({ alcance }: { alcance: AlcanceDeUmp }) {
  const meta = alcance.visitas ?? alcance.entrevistas;
  const parte = alcance.viviendas !== null && meta > 0 ? Math.min(1, alcance.viviendas / meta) : null;
  return (
    <div className="rec-terr-alcance" data-alcanza={alcance.alcanza === false ? "no" : alcance.alcanza ? "si" : undefined}>
      <dl className="rec-terr-alcance-cifras">
        <div><dd>{alcance.entrevistas ? alcance.entrevistas.toLocaleString("es-PE") : "sin dato"}</dd><dt>encuestas de la ruta</dt></div>
        {alcance.visitas !== null ? <div><dd>{alcance.visitas.toLocaleString("es-PE")}</dd><dt>visitas en el 90 % de las rutas</dt></div> : null}
        <div><dd>{alcance.viviendas === null ? "sin dato" : alcance.viviendas.toLocaleString("es-PE")}</dd><dt>viviendas en la manzana</dt></div>
      </dl>
      {parte !== null ? (
        <span className="rec-terr-alcance-medida">
          <span className="rec-terr-alcance-ley">
            <span>Viviendas frente a {alcance.visitas !== null ? "visitas" : "encuestas"}</span>
            <b>{alcance.alcanza === false ? "no alcanzan" : "alcanzan"}</b>
          </span>
          <span className="rec-terr-alcance-pista" role="img" aria-label={`Viviendas frente a ${alcance.visitas !== null ? "visitas" : "encuestas"}: ${Math.round(parte * 100)} %`}>
            <i style={{ transform: `scaleX(${parte})` }} />
          </span>
        </span>
      ) : null}
    </div>
  );
}

/** Un reemplazo como tarjeta-botón: lleva el foco a esa UMP. */
function TarjetaDeVecina({ unidad, supuestos, href }: { unidad: UnidadTerritorial; supuestos?: SupuestosVisitas; href: string }) {
  const alcance = alcanceDeUmp(unidad, supuestos);
  return (
    <Link className="rec-terr-vecina" to={href} replace>
      <b>{unidad.label}</b>
      <span>zona {unidad.zona ? rotuloZona(unidad.zona) : "sin dato"}, manzana {unidad.manzana || "sin dato"}</span>
      <span className="rec-terr-vecina-pie">
        {alcance.viviendas === null ? "sin dato de viviendas" : `${alcance.viviendas.toLocaleString("es-PE")} ${alcance.viviendas === 1 ? "vivienda" : "viviendas"}`}
        {alcance.alcanza === false ? <em>no alcanza</em> : null}
      </span>
    </Link>
  );
}
