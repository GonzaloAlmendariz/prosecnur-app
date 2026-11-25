/**
 * Lo que comparten las tres zonas de la vista de armado (guion, escenario y panel): la escena elegida tal como se
 * guarda y tal como se dibuja mientras se escribe, su resolución, sus cifras y lo que se puede anclar en cada
 * bloque. Las cifras de la escena se piden UNA vez (`fuente.useCargas`) y las leen el escenario y el panel: el
 * escenario recibe una fuente que devuelve esas mismas cargas, así no hay un segundo pedido al motor.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { resolverEscena, escenasDelRecorrido, type EscenaResuelta } from "../escenas/entradas";
import { cargaEn } from "../escenas/EscenaDibujada";
import { opcionesDeLaFuente, type CargasDeGrupos, type FuenteDeEscenas, type UsarCargasDeEscena } from "../escenas/fuente";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { rotulosDelBloque } from "../modelo/bases";
import { conEnunciados } from "../modelo/maquetas";
import { escenaConEleccion, eleccionesDeLaEscena } from "../escenas/guardarPaso";
import type { EleccionDeForma, OfertaDeForma } from "../vista/fichas/modeloDeForma";
import type { Escena, Paso, Recorrido, Tablero } from "../modelo/tipos";
import { validarEscena, type ErrorDeEscena } from "../modelo/validarEscena";
import { opcionesDeAncla, type OpcionDeAncla } from "../vista/anclas";
import { editarLaEscena } from "./accionesDeEscenas";
import { conBorrador, esPropioDe } from "./modeloDelArmado";

export type Armado = {
  tablero: Tablero;
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  /** La escena tal como se guarda. */
  escena: Escena;
  /** La escena que dibuja el escenario: la guardada con el texto que se escribe. */
  dibujada: Escena;
  /** Todas las escenas del recorrido, con la elegida dibujada. */
  escenas: Escena[];
  resuelta: EscenaResuelta;
  cargas: CargasDeGrupos;
  /** Fuente de las miniaturas (pide sus cifras). */
  fuente: FuenteDeEscenas;
  /** Fuente del escenario: devuelve las cifras ya pedidas de la escena elegida. */
  fuenteDelEscenario: FuenteDeEscenas;
  esPropio: (id: string) => boolean;
  /** Lo que se puede anclar o resaltar en cada entrada, por su clave. */
  anclas: ReadonlyMap<string, OpcionDeAncla[]>;
  /** Por qué el motor rechazaría la escena tal como llegó del documento, si la rechaza. */
  error: ErrorDeEscena | null;
  /** Lo que cada gráfico comparado del escenario dice de sí ("Ver como"), por la clave de su entrada. */
  ofertas: Readonly<Record<string, OfertaDeForma>>;
  editar: (cambiar: (e: Escena) => Escena) => boolean;
};

const Contexto = createContext<Armado | null>(null);

export function useArmado(): Armado {
  const a = useContext(Contexto);
  if (!a) throw new Error("La vista de armado se monta dentro de ProveedorDeArmado.");
  return a;
}

type Props = {
  fuente: FuenteDeEscenas | null | undefined;
  recorrido: Recorrido | null | undefined;
  paso: Paso | null | undefined;
  enunciados?: Readonly<Record<string, string>>;
  children: ReactNode;
};
type PropsListas = Omit<Props, "fuente" | "recorrido" | "paso"> & { fuente: FuenteDeEscenas; recorrido: Recorrido; paso: Paso };

/**
 * Sin documento, sin recorrido o sin la escena (carga inicial, recorrido o escena recién borrados, otro proyecto)
 * no dibuja nada: la vista de armado espera a tenerlos en vez de reventar.
 */
export function ProveedorDeArmado({ fuente, recorrido, paso, enunciados, children }: Props) {
  if (!fuente?.tablero || !recorrido || !paso || !recorrido.pasos.some((p) => p.id === paso.id)) return null;
  return (
    <ProveedorListo fuente={fuente} recorrido={recorrido} paso={paso} enunciados={enunciados}>
      {children}
    </ProveedorListo>
  );
}

function ProveedorListo({ fuente, recorrido, paso, enunciados, children }: PropsListas) {
  const tablero = fuente.tablero;
  const borrador = useRecorridosStore((s) => s.borrador);
  const guardadas = useMemo(() => escenasDelRecorrido(tablero, recorrido), [tablero, recorrido]);
  const indice = Math.max(0, recorrido.pasos.findIndex((p) => p.id === paso.id));
  const escena = guardadas[indice];
  const dibujada = useMemo(() => conBorrador(escena, borrador), [escena, borrador]);
  const escenas = useMemo(() => (dibujada === escena ? guardadas : guardadas.map((e, i) => (i === indice ? dibujada : e))), [guardadas, dibujada, escena, indice]);
  // Con las mismas opciones que el escenario: la escena guardada se ve comparada con la misma regla que en vivo, con la
  // forma y los grupos guardados en sus entradas.
  const opciones = useMemo(() => opcionesDeLaFuente(fuente), [fuente]);
  const resuelta = useMemo(() => resolverEscena(tablero, recorrido, dibujada, opciones), [tablero, recorrido, dibujada, opciones]);
  const cargas = fuente.useCargas(resuelta.grupos);
  // "Ver como" en Armar: las fichas eligen la forma y los grupos de la escena guardada y los escriben en su entrada.
  const [ofertas, setOfertas] = useState<Readonly<Record<string, OfertaDeForma>>>({});
  const informar = useCallback((clave: string, oferta: OfertaDeForma | null) => {
    setOfertas((o) => {
      if (!oferta) {
        if (!(clave in o)) return o;
        const { [clave]: _fuera, ...resto } = o;
        return resto;
      }
      return o[clave] === oferta ? o : { ...o, [clave]: oferta };
    });
  }, []);
  const elecciones = useMemo(() => eleccionesDeLaEscena(dibujada), [dibujada]);
  const elegir = useCallback((clave: string, eleccion: EleccionDeForma | null) => editarLaEscena(recorrido.id, paso.id, (x) => escenaConEleccion(x, clave, eleccion)), [recorrido.id, paso.id]);
  const fuenteDelEscenario = useMemo((): FuenteDeEscenas => {
    const usarCargasFijas: UsarCargasDeEscena = () => cargas;
    return { ...fuente, useCargas: usarCargasFijas, edicion: true, formas: { elecciones, elegir, informar } };
  }, [fuente, cargas, elecciones, elegir, informar]);
  const anclas = useMemo(() => {
    const out = new Map<string, OpcionDeAncla[]>();
    for (const x of resuelta.entradas) {
      const c = cargaEn(cargas.porGrupo, x.carga);
      if (!x.vista || !x.original || c.estado !== "listo") {
        out.set(x.clave, []);
        continue;
      }
      const rotulos = rotulosDelBloque(tablero, x.pagina, x.original);
      out.set(x.clave, opcionesDeAncla(conEnunciados(x.vista, rotulos, enunciados), c.resultado, rotulos));
    }
    return out;
  }, [resuelta, cargas.porGrupo, tablero, enunciados]);
  // Se valida la escena tal como llegó del documento: si nombra un bloque que ya no existe, la que se dibuja y se
  // edita ya es la que se guardaría (`escenaDePaso`), y el aviso dice qué se perdió.
  const error = useMemo(() => validarEscena(paso.escena ?? escena, tablero, recorrido), [paso.escena, escena, tablero, recorrido]);
  const esPropio = useMemo(() => esPropioDe(recorrido), [recorrido]);
  const editar = useCallback((cambiar: (e: Escena) => Escena) => editarLaEscena(recorrido.id, paso.id, cambiar), [recorrido.id, paso.id]);
  const valor = useMemo(
    (): Armado => ({ tablero, recorrido, paso, indice, escena, dibujada, escenas, resuelta, cargas, fuente, fuenteDelEscenario, esPropio, anclas, error, editar, ofertas }),
    [tablero, recorrido, paso, indice, escena, dibujada, escenas, resuelta, cargas, fuente, fuenteDelEscenario, esPropio, anclas, error, editar, ofertas],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
