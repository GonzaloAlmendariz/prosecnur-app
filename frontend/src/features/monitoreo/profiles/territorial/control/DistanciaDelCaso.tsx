import { useMemo } from "react";
import { CargaDeBloque } from "../../../../../components/CargaDeBloque";
import { nombreDeDistrito } from "../rotulos";
import { useCasosDelRecorrido } from "../recorrido/useCasosDelRecorrido";
import { proyectarPunto } from "../lienzo/geometria";
import { anotarManzana, contornoDelPunto, fraseDelDistrito, lecturaDelCaso, type IndiceDeManzanas } from "./gpsJornadaModel";
import { MapaDelCaso } from "./MapaDelCaso";
import { useTamanoDeElemento } from "./useTamanoDeElemento";
import { busquedaDelCaso, causaDeCasoAusente, pideLaSegunda, umpsDelCaso } from "./umpDelCaso";
import { claveDeManzana, contornosDeLimaEnElLienzo, useCartografiaDeManzanas } from "./useCartografiaDeManzanas";
import "../recorrido/recorrido.css";
import "./gpsDeLaJornada.css";

/**
 * El GPS del caso en el inspector de la Bandeja: el mapa y, debajo, la misma
 * cifra de la columna de la lista (`metrosDeLaBandeja`) con el distrito donde
 * cae el GPS. El punto sale de los casos de la UMP (`casos-ump`); si la fila de
 * la Bandeja no trae la distancia propia, se usa la de `casos-ump`, que es la
 * misma medición del motor, y si tampoco, "Sin medir". La UMP se pide por la manzana del caso (`umpDelCaso.ts`):
 * en un reemplazo, la que escribió el encuestador ("R66") no es la que usa el motor ("66").
 */
export function DistanciaDelCaso({
  ump: umpEscrita,
  idManzana,
  umpDeLaManzana = "",
  responseId,
  version,
  metrosDeLaBandeja,
  indice,
}: {
  /** La UMP que escribió el encuestador ("R66"): respaldo y rótulo, no la clave del motor. */
  ump: string;
  /** El código de la manzana del caso (`block_id`): de él sale la UMP con que el motor agrupa sus casos. */
  idManzana: string;
  /** UMP de la manzana según el motor (`advance_block_ump`), la clave con que agrupa los casos. */
  umpDeLaManzana?: string;
  responseId: string;
  version: string;
  metrosDeLaBandeja: number | null;
  /** Las manzanas de la muestra con su UMP (`indiceDeManzanas`); se suman las de los casos de esta UMP. */
  indice: IndiceDeManzanas;
}) {
  const busqueda = useMemo(() => umpsDelCaso({ ump: umpEscrita, idManzana, umpDeLaManzana }, indice), [idManzana, indice, umpDeLaManzana, umpEscrita]);
  // G7-4: una petición por UMP y corte (`casosDeUmpEnCache`), la misma del Recorrido; con `useCasosDeUmp` el doble
  // montaje al abrir la ficha pedía dos veces cada UMP.
  const estadoPrimera = useCasosDelRecorrido(busqueda.umps[0] ?? null, version);
  // Sin el formulario en la UMP de su manzana, se busca en la que escribió el encuestador: sin cruce, el motor agrupa por ella.
  const estadoSegunda = useCasosDelRecorrido(pideLaSegunda(estadoPrimera, busqueda, responseId), version);
  const resultado = busquedaDelCaso(estadoPrimera, estadoSegunda, busqueda, responseId);
  const caso = resultado.tipo === "encontrado" ? resultado.caso : null;
  const ump = resultado.tipo === "encontrado" ? resultado.ump : "";
  const casosDeLaUmp = resultado.tipo === "encontrado" ? resultado.casos : null;
  const indiceConLaUmp = useMemo(() => {
    const conLaUmp = new Map(indice);
    for (const item of casosDeLaUmp ?? []) anotarManzana(conLaUmp, item.idManzana, { ump, tipo: item.tipoManzana, manzana: item.manzana });
    return conLaUmp;
  }, [casosDeLaUmp, indice, ump]);
  const pedidas = useMemo(() => (caso?.idManzana ? [{ idManzana: caso.idManzana, ubigeo: caso.idManzana.slice(0, 6) }] : []), [caso?.idManzana]);
  const cartografia = useCartografiaDeManzanas(pedidas);
  const [refDelMapa, tamanoDelMapa] = useTamanoDeElemento<HTMLDivElement>();

  if (!busqueda.umps.length) return <p className="mon-ban-base">El caso no trae UMP: no hay manzana contra la cual medir.</p>;
  if (resultado.tipo === "cargando") {
    return <div className="mon-gpsj-caso-mapa"><div className="mon-gpsj-caso-carga"><CargaDeBloque label="Cargando el GPS del caso" /></div></div>;
  }
  if (resultado.tipo === "error") return <p className="mon-ban-base">No se pudo traer el GPS del caso: {resultado.mensaje}</p>;
  if (!caso) return <p className="mon-ban-base">{causaDeCasoAusente(busqueda, umpEscrita)}</p>;
  if (caso.lat == null || caso.lon == null) return <p className="mon-ban-base">El caso no trae GPS.</p>;

  const lectura = lecturaDelCaso(caso, ump, metrosDeLaBandeja, indiceConLaUmp);
  const punto = proyectarPunto(caso.lon, caso.lat);
  const contorno = punto ? contornoDelPunto(contornosDeLimaEnElLienzo(), punto[0], punto[1]) : null;
  const nombre = contorno ? nombreDeDistrito(contorno.nombre) : null;
  const manzana = caso.idManzana ? cartografia.manzanas.get(claveDeManzana(caso.idManzana)) ?? null : null;

  return (
    <>
      <div className="mon-gpsj-caso-mapa" ref={refDelMapa}>
        {/* El mapa espera a las calles de su distrito: sin ellas salía solo la manzana, la línea y el punto. */}
        {manzana && !cartografia.cargando ? (
          <MapaDelCaso caso={caso} lectura={lectura} manzana={manzana} piezas={cartografia.piezas} distrito={fraseDelDistrito(nombre)} tamano={tamanoDelMapa} />
        ) : cartografia.cargando ? (
          <div className="mon-gpsj-caso-carga"><CargaDeBloque label="Cargando cartografía" /></div>
        ) : (
          <p className="mon-ban-base">La manzana de su UMP no está en la cartografía.</p>
        )}
      </div>
      <dl className="mon-rgps-datos mon-gpsj-caso-datos">
        <div><dt>UMP y manzana</dt><dd>{lectura.umpYManzana}</dd></div>
        <div><dt>Distancia a la manzana de su UMP</dt><dd>{lectura.texto}</dd></div>
        <div><dt>Distrito donde cae el GPS</dt><dd>{nombre ?? "Fuera de los distritos de Lima"}</dd></div>
      </dl>
      {lectura.aviso ? <p className="mon-rgps-aviso mon-gpsj-caso-datos"><span>{lectura.aviso}</span></p> : null}
    </>
  );
}
