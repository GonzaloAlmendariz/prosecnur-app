// Los mapas de manzanas de los distritos del estudio. Se piden de a uno, porque el motor atiende un pedido a la vez,
// empezando por el distrito que se mira. Antes llegan los puntos de las manzanas titulares, que pesan poco: el mapa
// muestra dónde está la muestra mientras se completan los distritos. El que falla se puede volver a pedir.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { apiHojasRutaGeometria, apiHojasRutaPuntos, type HojasRutaPuntoDeManzana } from "../../../../api/hojasRuta";
import { esperarMapa } from "../preparacionDeMapas";
import { piezasDeGeometria, type PiezaManzana, type PiezasDistrito } from "./piezas";

/** El siguiente distrito por pedir: el que se mira, si falta; si no, el primero que falte. */
export function siguienteDistrito(confirmados: readonly string[], resueltos: ReadonlySet<string>, primero: string | null): string | null {
  if (primero && confirmados.includes(primero) && !resueltos.has(primero)) return primero;
  return confirmados.find((u) => !resueltos.has(u)) ?? null;
}

/** Una titular cuyo distrito todavía no llegó: un punto, sin contorno que dibujar ni en el que hacer clic. */
export function piezaDePunto(p: HojasRutaPuntoDeManzana): PiezaManzana {
  return { id: p.id, ubigeo: p.ubigeo, viviendas: 0, zona: "", nse: 0, anillos: [], caja: [p.x, p.y, p.x, p.y], centro: [p.x, p.y] };
}

export type GeometriasDelEstudio = {
  geometrias: Readonly<Record<string, PiezasDistrito>>;
  /** Distritos cuya geometría no llegó: siguen visibles por su contorno. */
  sinGeometria: ReadonlySet<string>;
  /** Ubicación de las titulares de los distritos que faltan. */
  puntos: ReadonlyMap<string, PiezaManzana>;
  reintentar: () => void;
};

export function useGeometriasDelEstudio(confirmados: readonly string[], primero: string | null, titulares: readonly string[]): GeometriasDelEstudio {
  const [geometrias, setGeometrias] = useState<Record<string, PiezasDistrito>>({});
  const [sinGeometria, setSinGeometria] = useState<ReadonlySet<string>>(() => new Set());
  const [vuelta, setVuelta] = useState(0);
  const [puntos, setPuntos] = useState<ReadonlyMap<string, PiezaManzana>>(() => new Map());
  // Lo que se mira puede cambiar mientras se pide otro: el bucle lo lee antes de cada pedido.
  const primeroRef = useRef(primero);
  primeroRef.current = primero;
  const resueltos = useRef(new Set<string>());

  const claveTitulares = titulares.join(",");
  const puntosListos = useRef("");
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const faltan = confirmados.filter((u) => !resueltos.current.has(u));
      if (claveTitulares && faltan.length > 1 && puntosListos.current !== claveTitulares) {
        try {
          const ids = claveTitulares.split(",").filter((id) => faltan.includes(id.slice(0, 6)));
          const r = await apiHojasRutaPuntos(ids);
          if (vivo) {
            puntosListos.current = claveTitulares;
            setPuntos(new Map(r.map((p) => [p.id, piezaDePunto(p)])));
          }
        } catch {
          // Sin los puntos, las titulares aparecen con el mapa de su distrito.
        }
      }
      for (let u = siguienteDistrito(confirmados, resueltos.current, primeroRef.current); vivo && u; u = siguienteDistrito(confirmados, resueltos.current, primeroRef.current)) {
        const ubigeo = u;
        let piezas: PiezasDistrito | null = null;
        try {
          // El motor prepara los mapas en segundo plano: pedirlo antes de que esté listo lo construiría en el momento.
          await esperarMapa(ubigeo, true);
          if (!vivo) return;
          const geo = await apiHojasRutaGeometria(ubigeo);
          if (geo.ok) piezas = piezasDeGeometria(geo);
        } catch {
          piezas = null;
        }
        if (!vivo) return;
        resueltos.current.add(ubigeo);
        if (piezas) {
          const listas = piezas;
          setGeometrias((prev) => ({ ...prev, [ubigeo]: listas }));
        } else setSinGeometria((prev) => new Set(prev).add(ubigeo));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [confirmados, claveTitulares, vuelta]);

  const reintentar = useCallback(() => {
    for (const u of sinGeometria) resueltos.current.delete(u);
    setSinGeometria(new Set());
    setVuelta((v) => v + 1);
  }, [sinGeometria]);

  return useMemo(() => ({ geometrias, sinGeometria, puntos, reintentar }), [geometrias, sinGeometria, puntos, reintentar]);
}
