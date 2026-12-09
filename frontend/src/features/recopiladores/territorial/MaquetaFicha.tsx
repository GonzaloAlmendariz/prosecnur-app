// La ficha de una UMP en maqueta (Gonzalo, 2026-10-31): al abrir la hoja se ve cómo está
// armada (sus partes y los datos de esa UMP) sin generar nada en el servidor; la hoja real es
// el PDF. La Cara 2 dibuja el mapa real de la manzana
// con la cartografía de Hojas de ruta (Gonzalo, 2026-11-16: "porque el mapa tiene que ser asi si
// se peude msotrr una pquena elegante"); mientras se lee, o si la manzana no está, queda la trama.

import type { CuotaDeHoja, UnidadTerritorial } from "../../../api/materialTerritorial";
import { ID_CAMPANA_TERRITORIAL } from "../campanas/modeloRegistro";
import { MapaManzana } from "../../hojasRuta/mapa/manzanas/MapaManzana";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { useGeometriaDistrito } from "../../hojasRuta/mapa/territorio/useGeometriaDistrito";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import "../../hojasRuta/mapa/manzanas/fichaManzana.css";
import "../../hojasRuta/mapa/territorio/viasPrincipales.css";
import type { PersonalDeFicha } from "./modeloSupervisores";
import { useCuotaDeHoja } from "./useCuotaDeHoja";
import "./maquetaFicha.css";

const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString("es-PE"));

/**
 * La otra mitad de la pareja: el reemplazo de una titular o la titular de un reemplazo (QA de la demo de Lima,
 * 17/11/2026: la ficha no mostraba el reemplazo que el guion de la demo promete). `null` si no hay.
 */
function CuotaDeLaHoja({ cuota }: { cuota: CuotaDeHoja }) {
  const rangos = cuota.edad.length;
  const columnasDeEdad = { gridTemplateColumns: `minmax(0, 1.2fr) repeat(${rangos}, minmax(0, 1fr))` };
  return (
    <div className="rec-maqueta-cuotas" data-qa-geometry-group="material-campo/territorial/ficha-cuotas" data-qa-geometry-contract="intrinsic">
      <div className="rec-maqueta-cuota-fila" style={{ gridTemplateColumns: "minmax(0, 1.2fr) repeat(3, minmax(0, 1fr))" }}>
        <b>Sexo</b><b>Hombres</b><b>Mujeres</b><b>Total</b>
        <span /><span>{cuota.hombres}</span><span>{cuota.mujeres}</span><span>{cuota.total}</span>
      </div>
      <div className="rec-maqueta-cuota-fila" style={columnasDeEdad}>
        <b>Edad</b>{cuota.edad.map((e) => <b key={e.rango}>{e.rango}</b>)}
        <span />{cuota.edad.map((e) => <span key={e.rango}>{e.n}</span>)}
      </div>
    </div>
  );
}

export function parejaDeUnidad(units: readonly UnidadTerritorial[], unidad: UnidadTerritorial): UnidadTerritorial | null {
  if (unidad.role === "titular") return units.find((u) => u.role !== "titular" && u.titular_id === unidad.unit_id) ?? null;
  return unidad.titular_id ? units.find((u) => u.unit_id === unidad.titular_id) ?? null : null;
}

type Props = {
  unidad: UnidadTerritorial;
  pareja?: UnidadTerritorial | null;
  campaignId?: string;
  /** Encuestador y supervisores del Plan de campo; sin él (o sin la asignación de esta muestra), se llenan a mano. */
  personal?: PersonalDeFicha | null;
  /** Una sola cara, para las miniaturas de Revisión; sin ella, las dos. */
  cara?: 1 | 2;
};

/** Una fila de la sección A con el dato del Plan de campo, o la línea en blanco que se llena a mano. */
function DatoDelPlan({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt>{rotulo}</dt>
      {valor ? <dd>{valor}</dd> : <dd className="rec-maqueta-en-blanco"><span className="pulso-sr-only">en blanco</span></dd>}
    </div>
  );
}

/** Por qué la cara 2 no trae el mapa: sin ubigeo, sin manzanas en el distrito o sin esta manzana en la cartografía. */
function causaSinMapa(unidad: UnidadTerritorial, hayPiezas: boolean, error: string | null): string {
  if (!unidad.ubigeo) return "La UMP no trae ubigeo: el mapa se dibuja a mano";
  if (!hayPiezas) return error?.replace(/\.$/, "") ?? "Este distrito no tiene manzanas en la cartografía";
  return "Esta manzana no está en la cartografía del distrito";
}

export function MaquetaFicha({ unidad, pareja = null, campaignId = ID_CAMPANA_TERRITORIAL, personal = null, cara }: Props) {
  const cuota = useCuotaDeHoja(campaignId, unidad.unit_id);
  const { piezas, cargando, error } = useGeometriaDistrito(unidad.ubigeo || null);
  // La UMP se cruza con la cartografía por su código de manzana (unit_id), no por zona y manzana sueltas.
  const manzana = piezas?.manzanas.find((m) => m.id === unidad.unit_id) ?? null;
  const encuestas = unidad.rango_inicio !== null && unidad.rango_fin !== null ? `${unidad.rango_inicio} a ${unidad.rango_fin}` : "—";
  return (
    <div className={`rec-maqueta${cara ? " rec-maqueta--una-cara" : ""}`} aria-label={`Estructura de la ficha de ${unidad.label}`} data-qa-geometry-group="material-campo/territorial/ficha-caras" data-qa-geometry-contract="intrinsic">
      {cara === 2 ? null : (
      <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/ficha-cara-1" data-qa-geometry-contract="intrinsic">
        <span className="rec-maqueta-cara-rotulo">Cara 1</span>
        <header className="rec-maqueta-cab">
          <span>
            <strong>{unidad.role === "reemplazo" ? "Ficha de reemplazo" : "Ficha de trabajo de campo"}</strong>
            <small>{nombreDistrito(unidad.distrito)}, zona {unidad.zona ? rotuloZona(unidad.zona) : "—"}, manzana {unidad.manzana || "—"}</small>
          </span>
          <span className="rec-maqueta-codigo">
            <b>{unidad.label}</b>
            <small>Encuestas {encuestas}</small>
          </span>
        </header>
        <section className="rec-maqueta-bloque">
          <h4>A. Datos generales</h4>
          <dl>
            <div><dt>Zona</dt><dd>{unidad.zona ? rotuloZona(unidad.zona) : "—"}</dd></div>
            <div><dt>Manzana</dt><dd>{unidad.manzana || "—"}</dd></div>
            <div><dt>Viviendas</dt><dd>{fmt(unidad.viviendas)}</dd></div>
            <div>
              <dt>{unidad.role === "titular" ? "Reemplazo" : "Reemplaza a"}</dt>
              <dd>{pareja ? `${pareja.label}${unidad.role === "titular" && pareja.manzana ? `, manzana ${pareja.manzana}` : ""}` : "sin reemplazo"}</dd>
            </div>
            {personal ? (
              <>
                <DatoDelPlan rotulo="Encuestador" valor={personal.encuestador} />
                <DatoDelPlan rotulo="Supervisor de mesa" valor={personal.supervisorMesa} />
                <DatoDelPlan rotulo="Supervisor de campo" valor={personal.supervisorCampo} />
              </>
            ) : null}
          </dl>
          {/* Con la asignación de esta muestra leída, encuestador y supervisores salen del Plan de campo; las fechas siempre se escriben a mano. */}
          <p className="rec-maqueta-mano">
            <span>{personal ? "Fechas" : "Encuestador, supervisores y fechas"}</span><i>se llenan a mano</i>
          </p>
        </section>
        <section className={`rec-maqueta-bloque rec-maqueta-cuota${cuota ? " con-cifras" : ""}`}>
          <h4>B. Cuota de la hoja</h4>
          <p>Hombres y mujeres por rango de edad, con los totales que la ruta debe cumplir.</p>
          {/* La cuota de esta hoja, la misma que imprime la ficha (por sexo y por edad); en esqueleto mientras se lee
              o si el motor no la calcula (QA de la demo de Lima, 17/11/2026: la tabla salía vacía). */}
          {cuota ? <CuotaDeLaHoja cuota={cuota} /> : (
            <span className="rec-maqueta-tabla" aria-hidden aria-busy={cuota === undefined}>
              {Array.from({ length: 15 }, (_, i) => <i key={i} />)}
            </span>
          )}
        </section>
        <section className={`rec-maqueta-bloque rec-maqueta-seleccion${cuota ? " con-esquema" : ""}`}>
          <h4>C. Selección de hogares</h4>
          <p>Esquema del recorrido: la manzana, sus aledañas numeradas y la esquina de entrada.</p>
          <p className="rec-maqueta-sub"><b>Esquina, sentido, hogar de inicio y salto:</b> cómo se elige cada vivienda.</p>
          {/* Con la cuota compacta, el alto que sobra es el recuadro del esquema, como en el papel. */}
          {cuota ? <span className="rec-maqueta-esquema" aria-hidden><i /></span> : null}
        </section>
        <section className="rec-maqueta-bloque">
          <h4>Procedimiento ante la no respuesta</h4>
          <p>Tres pasos: la siguiente vivienda, una segunda vuelta y las manzanas aledañas.</p>
        </section>
      </div>
      )}
      {cara === 1 ? null : (
      <div className="rec-maqueta-cara" data-qa-geometry-group="material-campo/territorial/ficha-cara-2" data-qa-geometry-contract="intrinsic">
        <span className="rec-maqueta-cara-rotulo">Cara 2</span>
        <section className="rec-maqueta-bloque rec-maqueta-mapa">
          <h4>Mapa de la manzana</h4>
          <p>La manzana {unidad.manzana || ""} con sus calles y las aledañas por si se agota.</p>
          {manzana && piezas ? (
            <MapaManzana manzana={manzana} vecinas={piezas.manzanas} vias={piezas.vias} />
          ) : (
            // Mientras llega la cartografía la vista no es juzgable (auditoría M20): el QA esperaba un recuadro vacío.
            <span className="rec-maqueta-trama" aria-busy={cargando} role={cargando ? "status" : undefined} data-audit-ready={cargando ? "false" : "vacio:mapa-sin-cartografia"}>
              {cargando ? (
                <span className="rec-maqueta-trama-nota">Cargando el mapa</span>
              ) : (
                <span className="rec-maqueta-trama-nota">{causaSinMapa(unidad, piezas !== null, error)}</span>
              )}
            </span>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
