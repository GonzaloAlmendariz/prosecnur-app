// La manzana observada entre sus vecinas, con la cartografía de Hojas de ruta (la misma que dibuja su mapa). Es una
// imagen quieta: sirve para reconocer un conjunto grande o un terreno sin viviendas antes de decidir.

import { useEffect, useMemo, useState } from "react";

import { apiHojasRutaGeometria, type HojasRutaGeometria } from "../../../api/hojasRuta";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { encuadreDeManzana, trazoDeAnillos } from "./modeloMapaDeManzana";

/** Un distrito pesa varios MB: se pide una vez por sesión de la vista. */
const leidas = new Map<string, Promise<HojasRutaGeometria>>();

function geometriaDe(ubigeo: string): Promise<HojasRutaGeometria> {
  const previa = leidas.get(ubigeo);
  if (previa) return previa;
  const pedido = apiHojasRutaGeometria(ubigeo);
  leidas.set(ubigeo, pedido);
  pedido.catch(() => leidas.delete(ubigeo));
  return pedido;
}

export function MapaDeManzana({ ubigeo, idManzana, rotulo }: { ubigeo: string; idManzana: string; rotulo: string }) {
  const [geo, setGeo] = useState<HojasRutaGeometria | null | "sin">(null);
  useEffect(() => {
    let vigente = true;
    setGeo(null);
    if (!ubigeo) { setGeo("sin"); return undefined; }
    geometriaDe(ubigeo)
      .then((g) => { if (vigente) setGeo(g.ok ? g : "sin"); })
      .catch(() => { if (vigente) setGeo("sin"); });
    return () => { vigente = false; };
  }, [ubigeo]);

  const encuadre = useMemo(() => (geo === null || geo === "sin" ? null : encuadreDeManzana(geo.manzanas, idManzana)), [geo, idManzana]);

  if (geo === null) return <div className="rec-terr-mapa"><CargaDeBloque label="Leyendo el mapa" /></div>;
  if (!encuadre) return <p className="rec-terr-inspector-causa">Sin cartografía de esta manzana.</p>;
  const { x, y, ancho, alto, vecinas, propia } = encuadre;
  return (
    <svg className="rec-terr-mapa" viewBox={`${x} ${y} ${ancho} ${alto}`} role="img" aria-label={`${rotulo} entre las manzanas vecinas`}>
      <path className="rec-terr-mapa-vecinas" d={vecinas.map((m) => trazoDeAnillos(m.anillos)).join("")} fillRule="evenodd" />
      <path className="rec-terr-mapa-propia" d={trazoDeAnillos(propia.anillos)} fillRule="evenodd" />
    </svg>
  );
}
