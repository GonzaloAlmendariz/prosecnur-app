import { useEffect, useState } from "react";
import { apiHojasRutaContornosDistritos, apiHojasRutaDistritosPeru, type DistritoPeru } from "../../../../api/hojasRutaCentrosPoblados";
import { contornosDeCobertura, type ContornoDistrito } from "../lienzo/capas";

/**
 * Distritos fuera de las ciudades del atlas (checklist-distritos-rurales-fase1-2026-12-03): no tienen manzanas en la
 * cartografía de la app, pero se abren para ubicar y listar sus centros poblados. Su contorno es el límite político
 * del IGN (vía OCHA), no la huella urbana de los distritos de las ciudades.
 */

let indice: Promise<ReadonlyMap<string, DistritoPeru>> | null = null;
function pedirIndice() {
  indice ??= apiHojasRutaDistritosPeru().then((filas) => new Map(filas.map((d) => [d.ubigeo, d] as const)));
  indice.catch(() => {
    indice = null;
  });
  return indice;
}

/** Índice nacional de distritos; null mientras llega. */
export function useIndiceDistritosPeru(activo: boolean): ReadonlyMap<string, DistritoPeru> | null {
  const [mapa, setMapa] = useState<ReadonlyMap<string, DistritoPeru> | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    void pedirIndice().then(
      (m) => vivo && setMapa(m),
      () => vivo && setMapa(new Map()),
    );
    return () => {
      vivo = false;
    };
  }, [activo]);
  return mapa;
}

const porDepartamento = new Map<string, Promise<ContornoDistrito[]>>();
function pedirDepartamento(dep: string) {
  let p = porDepartamento.get(dep);
  if (!p) {
    p = apiHojasRutaContornosDistritos(dep).then((r) => contornosDeCobertura(r as Parameters<typeof contornosDeCobertura>[0]));
    p.catch(() => porDepartamento.delete(dep));
    porDepartamento.set(dep, p);
  }
  return p;
}

/** Los contornos de todos los distritos del departamento del ubigeo dado; null mientras llegan o sin ubigeo. */
export function useContornosDelDepartamento(ubigeo: string | null): ContornoDistrito[] | null {
  const dep = ubigeo && /^\d{6}$/.test(ubigeo) ? ubigeo.slice(0, 2) : null;
  const [estado, setEstado] = useState<{ dep: string; contornos: ContornoDistrito[] } | null>(null);
  useEffect(() => {
    if (!dep) return;
    let vivo = true;
    void pedirDepartamento(dep).then(
      (c) => vivo && setEstado({ dep, contornos: c }),
      () => vivo && setEstado({ dep, contornos: [] }),
    );
    return () => {
      vivo = false;
    };
  }, [dep]);
  return dep && estado?.dep === dep ? estado.contornos : null;
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Búsqueda en el índice nacional por nombre o ubigeo, hasta `max` resultados, ordenados por ubigeo. */
export function buscarDistritosPeru(indice: ReadonlyMap<string, DistritoPeru>, consulta: string, max = 12): DistritoPeru[] {
  const q = sinTildes(consulta.trim());
  if (q.length < 2) return [];
  const out: DistritoPeru[] = [];
  for (const d of indice.values()) {
    if (d.ubigeo.startsWith(q) || sinTildes(d.distrito).includes(q)) out.push(d);
  }
  return out.sort((a, b) => Number(sinTildes(b.distrito).startsWith(q)) - Number(sinTildes(a.distrito).startsWith(q)) || a.ubigeo.localeCompare(b.ubigeo)).slice(0, max);
}
