// La ficha de una UMP en maqueta (Gonzalo, 2026-10-31): al abrir la hoja se ve cómo está
// armada (sus partes y los datos de esa UMP) sin generar nada en el servidor; la hoja real es
// el PDF. La Cara 2 dibuja el mapa real de la manzana
// con la cartografía de Hojas de ruta (Gonzalo, 2026-11-16: "porque el mapa tiene que ser asi si
// se peude msotrr una pquena elegante"); mientras se lee, o si la manzana no está, queda la trama.

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { MapaManzana } from "../../hojasRuta/mapa/manzanas/MapaManzana";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { useGeometriaDistrito } from "../../hojasRuta/mapa/territorio/useGeometriaDistrito";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import "../../hojasRuta/mapa/manzanas/fichaManzana.css";
import "../../hojasRuta/mapa/territorio/viasPrincipales.css";
import "./maquetaFicha.css";

const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString("es-PE"));

/**
 * La otra mitad de la pareja: el reemplazo de una titular o la titular de un reemplazo (QA de la demo de Lima,
 * 17/11/2026: la ficha no mostraba el reemplazo que el guion de la demo promete). `null` si no hay.
 */
export function parejaDeUnidad(units: readonly UnidadTerritorial[], unidad: UnidadTerritorial): UnidadTerritorial | null {
  if (unidad.role === "titular") return units.find((u) => u.role !== "titular" && u.titular_id === unidad.unit_id) ?? null;
  return unidad.titular_id ? units.find((u) => u.unit_id === unidad.titular_id) ?? null : null;
}

export function MaquetaFicha({ unidad, pareja = null }: { unidad: UnidadTerritorial; pareja?: UnidadTerritorial | null }) {
  const { piezas, cargando } = useGeometriaDistrito(unidad.ubigeo || null);
  // La UMP se cruza con la cartografía por su código de manzana (unit_id), no por zona y manzana sueltas.
  const manzana = piezas?.manzanas.find((m) => m.id === unidad.unit_id) ?? null;
  const encuestas = unidad.rango_inicio !== null && unidad.rango_fin !== null ? `${unidad.rango_inicio} a ${unidad.rango_fin}` : "—";
  return (
    <div className="rec-maqueta" aria-label={`Estructura de la ficha de ${unidad.label}`}>
      <div className="rec-maqueta-cara">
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
          </dl>
          <p className="rec-maqueta-mano"><span>Encuestador, supervisores y fechas</span><i>se llenan a mano</i></p>
        </section>
        <section className="rec-maqueta-bloque rec-maqueta-cuota">
          <h4>B. Cuota de la hoja</h4>
          <p>Hombres y mujeres por rango de edad, con los totales que la ruta debe cumplir.</p>
          {/* La tabla en esqueleto: filas por sexo y columnas por rango, como en el papel. */}
          <span className="rec-maqueta-tabla" aria-hidden>
            {Array.from({ length: 15 }, (_, i) => <i key={i} />)}
          </span>
        </section>
        <section className="rec-maqueta-bloque">
          <h4>C. Selección de hogares</h4>
          <p>Esquema del recorrido: la manzana, sus aledañas numeradas y la esquina de entrada.</p>
          <p className="rec-maqueta-sub"><b>Esquina, sentido, hogar de inicio y salto:</b> cómo se elige cada vivienda.</p>
        </section>
        <section className="rec-maqueta-bloque">
          <h4>Procedimiento ante la no respuesta</h4>
          <p>Tres pasos: la siguiente vivienda, una segunda vuelta y las manzanas aledañas.</p>
        </section>
      </div>
      <div className="rec-maqueta-cara">
        <span className="rec-maqueta-cara-rotulo">Cara 2</span>
        <section className="rec-maqueta-bloque rec-maqueta-mapa">
          <h4>Mapa de la manzana</h4>
          <p>La manzana {unidad.manzana || ""} con sus calles y las aledañas por si se agota.</p>
          {manzana && piezas ? (
            <MapaManzana manzana={manzana} vecinas={piezas.manzanas} vias={piezas.vias} />
          ) : (
            <span className="rec-maqueta-trama" aria-hidden aria-busy={cargando}><i /></span>
          )}
        </section>
      </div>
    </div>
  );
}
