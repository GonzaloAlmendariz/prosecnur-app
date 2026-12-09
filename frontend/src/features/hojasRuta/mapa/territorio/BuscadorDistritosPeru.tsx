import { useState, type ReactNode } from "react";
import type { DistritoPeru } from "../../../../api/hojasRutaCentrosPoblados";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { useDistrito } from "../../../../lib/navegacion/useDistrito";
import { ChevronLeft, MapPinned, Search } from "../../../../vendor/lucide-react";
import { InspectorCabecera } from "../InspectorCabecera";
import { nombreDistrito } from "../nombres";
import { buscarDistritosPeru, useIndiceDistritosPeru } from "./distritosSinCiudad";

const titulo = (s: string) => s.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase());

/**
 * Buscador del atlas para los distritos del país que no están en las ciudades con cartografía: los abre para ubicar y
 * listar sus centros poblados (checklist-distritos-rurales-fase1-2026-12-03, ítem 4).
 */
export function BuscadorDistritosPeru() {
  const [consulta, setConsulta] = useState("");
  const [, setDistrito] = useDistrito();
  const indice = useIndiceDistritosPeru(consulta.trim().length >= 2);
  const resultados = indice ? buscarDistritosPeru(indice, consulta) : [];
  const q = consulta.trim();
  return (
    <>
      <h3>Otros distritos del Perú</h3>
      <input className="hr-mapa-buscar hr-atlas-buscar-distrito" type="search" aria-label="Buscar un distrito del Perú" placeholder="Nombre o ubigeo del distrito" value={consulta} onChange={(e) => setConsulta(e.target.value)} />
      {q.length >= 2 && indice && !resultados.length ? <EstadoVacio icono={<Search size={16} />} titulo={`Ningún distrito coincide con "${q}"`} /> : null}
      {resultados.length ? (
        <ul>
          {resultados.map((d) => (
            <li key={d.ubigeo}>
              <button type="button" className="hr-atlas-ciudad hr-atlas-ciudad--otra hr-atlas-distrito-peru" onClick={() => setDistrito(d.ubigeo)}>
                <MapPinned size={16} aria-hidden="true" />
                <span>
                  <strong>{nombreDistrito(d.distrito)}</strong>
                  <small>{titulo(d.provincia)}, {titulo(d.departamento)}, {d.ubigeo}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/**
 * El aviso de un distrito que el IGN publica junto con otro (Mazamari y Pangoa, en Satipo): el contorno dibujado es
 * el de los dos y el límite entre ellos no está definido. Vacío en los demás.
 */
export function avisoDeContorno(d: Pick<DistritoPeru, "distrito" | "contorno" | "contornoNombre" | "contornoComun">): string {
  if (d.contorno) {
    return `El IGN publica ${nombreDistrito(d.contornoNombre || d.contorno).replace(" - ", " y ")} con un solo contorno, sin límite definido entre ellos: el dibujado es el de los dos. La lista trae solo los centros poblados de este distrito.`;
  }
  if (d.contornoComun?.length) {
    return `Contorno común del IGN, sin límite definido entre ${nombreDistrito(d.distrito).replace(" - ", " y ")}: la lista junta los centros poblados de los ${d.contornoComun.length} distritos del censo.`;
  }
  return "";
}

/** Tarjeta del inspector para un distrito sin ciudad: dónde está y, debajo, sus centros poblados. */
export function DistritoSinCiudadTarjeta({ distrito, cuerpo, onVolver }: { distrito: DistritoPeru; cuerpo: ReactNode; onVolver: () => void }) {
  return (
    <>
      <InspectorCabecera
        icono={MapPinned}
        sobre={`${titulo(distrito.provincia)}, ${titulo(distrito.departamento)}`}
        titulo={nombreDistrito(distrito.distrito)}
        derecha={(
          <button type="button" className="hr-atlas-volver" title="Volver al Perú (Esc)" onClick={onVolver}>
            <ChevronLeft size={14} aria-hidden="true" /> Perú
          </button>
        )}
      />
      <div className="hr-mapa-ins-cuerpo">
        <p className="hr-atlas-nota">Fuera de las ciudades con cartografía de manzanas: no se puede agregar al estudio.</p>
        {avisoDeContorno(distrito) ? <p className="hr-atlas-nota hr-atlas-nota--aviso">{avisoDeContorno(distrito)}</p> : null}
        {cuerpo}
      </div>
    </>
  );
}
