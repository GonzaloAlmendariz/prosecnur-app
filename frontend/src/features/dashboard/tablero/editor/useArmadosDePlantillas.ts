import { useEffect, useRef, useState } from "react";
import {
  apiTableroPlantilla,
  apiTableroPlantillas,
  PLANTILLAS_DE_PARTIDA,
  type ClavePlantilla,
  type ListaDePlantillas,
  type PlantillaArmada,
} from "../../../../api/dashboardTablero";
import type { Tablero } from "../modelo/tipos";
import type { ResumenDelArmado } from "./plantillasDeEmpezar";

export type ArmadoDePlantilla = { estado: "cargando" } | { estado: "listo"; documento: Tablero } | { estado: "error" };

/** Lo que el motor dice de las plantillas del estudio. */
export type PlantillasDelMotor = {
  estado: "cargando" | "listo";
  /** Claves que aplican, en el orden del motor. Sin lista del motor, las de partida. */
  claves: ClavePlantilla[];
  /** Páginas y bloques que el motor declara para cada una, cuando los declara. */
  resumen: Partial<Record<ClavePlantilla, ResumenDelArmado>>;
};

// Mientras llega la lista se ofrecen las de partida, que todo motor arma: sus miniaturas empiezan a calcularse ya.
const CARGANDO: PlantillasDelMotor = { estado: "cargando", claves: [...PLANTILLAS_DE_PARTIDA], resumen: {} };
const DE_PARTIDA: PlantillasDelMotor = { estado: "listo", claves: [...PLANTILLAS_DE_PARTIDA], resumen: {} };

/** Puro: la lista normalizada del motor como la usa Empezar. Una lista vacía cae a las de partida. */
export function plantillasDeLaLista(lista: ListaDePlantillas): PlantillasDelMotor {
  if (!lista.plantillas.length) return DE_PARTIDA;
  const resumen: Partial<Record<ClavePlantilla, ResumenDelArmado>> = {};
  for (const p of lista.plantillas) {
    if (p.paginas !== null && p.bloques !== null) resumen[p.clave] = { paginas: p.paginas, bloques: p.bloques };
  }
  return { estado: "listo", claves: lista.plantillas.map((p) => p.clave), resumen };
}

/**
 * Pide al motor qué plantillas aplican al estudio (`GET .../plantillas`). Si la ruta no
 * existe (un motor anterior a la etapa E4 responde 404) o la lista falla, Empezar sigue
 * con Panorama y En blanco, que todo motor arma. `estudio` identifica la base.
 */
export function usePlantillasDelMotor(
  estudio: string | null,
  pedir: () => Promise<ListaDePlantillas> = apiTableroPlantillas,
): PlantillasDelMotor {
  const [lista, setLista] = useState<PlantillasDelMotor>(CARGANDO);
  useEffect(() => {
    if (estudio === null) {
      setLista(CARGANDO);
      return;
    }
    let vigente = true;
    setLista(CARGANDO);
    pedir().then(
      (l) => { if (vigente) setLista(plantillasDeLaLista(l)); },
      () => { if (vigente) setLista(DE_PARTIDA); },
    );
    return () => { vigente = false; };
  }, [estudio, pedir]);
  return lista;
}

/**
 * Pide a R cómo quedaría cada plantilla con las preguntas del estudio, para dibujar su
 * miniatura y contar sus páginas y bloques. R arma sin guardar (`POST .../plantilla`
 * no toca el proyecto); elegir la tarjeta vuelve a armar con la revisión vigente.
 * `estudio` identifica la base: si cambia, se vuelve a pedir.
 */
export function useArmadosDePlantillas(
  claves: readonly ClavePlantilla[],
  estudio: string | null,
  pedir: (clave: ClavePlantilla) => Promise<PlantillaArmada> = apiTableroPlantilla,
): Partial<Record<ClavePlantilla, ArmadoDePlantilla>> {
  const [armados, setArmados] = useState<{ estudio: string | null; porClave: Partial<Record<ClavePlantilla, ArmadoDePlantilla>> }>(
    { estudio: null, porClave: {} },
  );
  // Claves ya pedidas para este estudio: cuando la lista del motor llega y suma plantillas, solo se piden las nuevas.
  const pedidas = useRef<{ estudio: string | null; claves: Set<ClavePlantilla> }>({ estudio: null, claves: new Set() });
  const lista = claves.join(",");

  useEffect(() => {
    if (pedidas.current.estudio !== estudio) {
      pedidas.current = { estudio, claves: new Set() };
      setArmados({ estudio, porClave: {} });
    }
    if (estudio === null) return;
    const nuevas = claves.filter((c) => !pedidas.current.claves.has(c));
    if (!nuevas.length) return;
    const delEstudio = pedidas.current;
    for (const c of nuevas) delEstudio.claves.add(c);
    const poner = (clave: ClavePlantilla, armado: ArmadoDePlantilla) =>
      setArmados((a) => (a.estudio === estudio ? { estudio, porClave: { ...a.porClave, [clave]: armado } } : a));
    for (const clave of nuevas) {
      poner(clave, { estado: "cargando" });
      pedir(clave).then(
        (r) => { if (pedidas.current === delEstudio) poner(clave, { estado: "listo", documento: r.documento }); },
        () => { if (pedidas.current === delEstudio) poner(clave, { estado: "error" }); },
      );
    }
    // `claves` entra por `lista`, su forma estable: un arreglo nuevo con las mismas claves no vuelve a pedir.
  }, [lista, estudio, pedir]);

  return armados.estudio === estudio ? armados.porClave : {};
}
