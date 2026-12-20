/**
 * Tipo de gráfico en el inspector (prototipo aprobado, `galeria.js`, `galeriaInspector`): los cuatro tipos que más
 * sirven para la pregunta del bloque, en una fila, y "Todos los tipos", que abre el panel con todos, dibujados con
 * las cifras del bloque (`galeria/GaleriaFlotante`).
 *
 * Aquí cada tipo lleva su pictograma (`maquetas/MaquetaDeTipo`): a este tamaño el bloque real reducido no se lee.
 * La tarjeta entera es el botón; la elegida lleva `aria-pressed`. Qué se ofrece, qué se recomienda y qué límites
 * tiene cada tipo lo decide `galeria/modeloGaleria.ts`; aquí solo se dibuja.
 */

import { useMemo } from "react";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { PulsoButton } from "../../../../components/PulsoButton";
import { LayoutGrid } from "../../../../vendor/lucide-react";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { tieneVista } from "../bloques/registro";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDelEstudio, useFuenteDeBase } from "../estado/useBases";
import { useTableroStore } from "../estado/useTableroStore";
import { tiposParaPregunta, type PerfilDePregunta } from "../modelo/compatibles";
import type { Bloque, Filtro, Tablero, TipoBloque, VariableDeFuente } from "../modelo/tipos";
import { cambiarConContinuidad } from "./galeria/continuidadDeTipo";
import { GaleriaFlotante, type ResumenesDeLaGaleria } from "./galeria/GaleriaFlotante";
import { ofertaDeResumenes, type EleccionDeResumen } from "./galeria/resumenes";
import { rotuloEnBiblioteca } from "./biblioteca/modeloBiblioteca";
import { claveDeOpcion, galeriaDeTipos, sugeridos, type OpcionDeTipo } from "./galeria/modeloGaleria";
import type { Variante } from "../modelo/varianteDeBloque";
import { alternarGaleriaDeTipos, ATAJO_DE_TIPOS } from "./galeria/panelDeTipos";
import { useCargasDeLaGaleria } from "./galeria/useCargasDeLaGaleria";
import { MaquetaDeTipo } from "./maquetas/MaquetaDeTipo";
import "./galeria.css";

export type GaleriaTiposProps = {
  /** Para completar un tipo que pide más preguntas: candidatas de la misma escala y qué hacer al aplicar. */
  completar?: {
    candidatas: readonly VariableDeFuente[];
    rotulo: (v: VariableDeFuente) => string;
    yaTiene: number;
    tope: number;
    alCompletar: (tipo: TipoBloque, variables: string[]) => void;
  };
  /** Para los gráficos de resumen: las preguntas del estudio, el filtro de la página y qué hacer al aplicar. */
  resumenes?: {
    variables: readonly VariableDeFuente[];
    filtroDePagina: Filtro | null;
    alAplicar: (eleccion: EleccionDeResumen) => void;
  };
  bloque: Bloque;
  perfil: PerfilDePregunta;
  /** El tipo elegido y, si la tiene, su variante (`modelo/varianteDeBloque.ts`). */
  alElegir: (tipo: TipoBloque, variante?: Variante | null) => void;
};

/** Opciones de la galería: las de la pregunta que ya tienen vista, en su orden. */
export function opcionesDeGaleria(perfil: PerfilDePregunta, conVista: (t: TipoBloque) => boolean = tieneVista) {
  return tiposParaPregunta(perfil).filter((t) => conVista(t.tipo));
}

/** Disponibles primero y, al final, los que no sirven para la pregunta. */
export function ordenDeGaleria<T extends { causa: string | null }>(opciones: readonly T[]): T[] {
  return [...opciones.filter((o) => o.causa === null), ...opciones.filter((o) => o.causa !== null)];
}

/**
 * Opciones de la pregunta del bloque, para los tipos con tope: las de la lista de su primera pregunta en la fuente
 * (un bloque de varias preguntas las lleva todas con la misma lista). `null` si la fuente no trae la lista.
 */
export function opcionesDeLaPregunta(bloque: Pick<Bloque, "consulta">, variables: readonly VariableDeFuente[] | undefined): number | null {
  const primera = bloque.consulta?.variables[0];
  if (!primera) return null;
  const n = variables?.find((v) => v.variable === primera)?.opciones.length ?? 0;
  return n > 0 ? n : null;
}

export default function GaleriaTipos(props: GaleriaTiposProps) {
  const documento = useTableroStore((s) => s.documento);
  return documento ? <TiposDelBloque {...props} tablero={documento} /> : null;
}

function TiposDelBloque({ bloque, perfil, alElegir, completar, resumenes, tablero }: GaleriaTiposProps & { tablero: Tablero }) {
  const bases = useBasesDelEstudio();
  const capas = useCapasVigentes(tablero);
  const fuente = useFuenteDeBase(capas.base_datos);
  // Mientras la fuente de la base no llega, la del estudio: la lista de opciones de una pregunta es la misma.
  const delEstudio = useTableroStore((s) => s.fuente);
  const opciones = opcionesDeLaPregunta(bloque, fuente?.variables ?? delEstudio?.variables);
  // Las cifras del bloque, las mismas del lienzo (salen de su caché): lo que cada tipo dibujaría se cuenta en ellas.
  const propias = useCargasDeLaGaleria(bloque, [bloque.tipo], perfil.tipo, true).porTipo.get(bloque.tipo)?.carga;
  const resultado = propias?.estado === "listo" ? propias.resultado : null;
  const candidatas = completar?.candidatas.length ?? 0;
  const galeria = useMemo(() => galeriaDeTipos({ bloque, perfil, tablero, opciones, resultado, candidatas, conVista: tieneVista }), [bloque, perfil, tablero, opciones, resultado, candidatas]);
  const aLaVista = sugeridos(galeria);
  const deResumen = useMemo((): ResumenesDeLaGaleria | undefined => {
    if (!resumenes) return undefined;
    const entrada = { bloque, variables: resumenes.variables, filtroDePagina: resumenes.filtroDePagina, candidatas: completar?.candidatas.length ?? 0,
      // Sin la lista todavía cargada no se sabe cuántas hay: la cobertura no se apaga por eso.
      bases: bases.lista.length || undefined };
    return { entrada, opciones: ofertaDeResumenes(entrada), rotulo: (v) => rotuloEnBiblioteca(v, capas.rotulos), alAplicar: resumenes.alAplicar };
  }, [resumenes, bloque, capas.rotulos, completar, bases.lista.length]);
  const elegir = (o: OpcionDeTipo) => {
    if (o.estado === "disponible") cambiarConContinuidad(bloque.id, () => alElegir(o.tipo, o.variante ?? null));
  };
  return (
    <div className="tablero-galeria-marco">
      <ul className="tablero-galeria" data-qa-geometry-group={`tablero/galeria/${bloque.id}`} data-qa-geometry-contract="equal">
        {aLaVista.map((o) => {
          const elegido = o.estado === "elegida";
          return (
            <TarjetaAccionable key={claveDeOpcion(o)} as="li" seleccionada={elegido} className="tablero-galeria-tipo" data-estado={o.estado} data-qa-geometry-member>
              <span className="tablero-galeria-vista">
                <MaquetaDeTipo tipo={o.tipo} estado={elegido ? "elegida" : "disponible"} />
              </span>
              <span className="tablero-galeria-pie">
                <AccionPrincipal className="tablero-accion" onClick={() => elegir(o)} aria-pressed={elegido} title={o.nota ?? undefined}>
                  {o.nombre}
                </AccionPrincipal>
              </span>
            </TarjetaAccionable>
          );
        })}
      </ul>
      {galeria.conviene ? (
        // La frase entera es el botón: dice qué conviene y lo aplica de un clic.
        <button type="button" className="tablero-galeria-conviene" onClick={() => { const c = galeria.conviene; if (c) cambiarConContinuidad(bloque.id, () => alElegir(c.tipo)); }}>
          <span className="tablero-galeria-conviene-razon">{galeria.conviene.razon}</span>
          <span className="tablero-galeria-conviene-accion">{`Cambiar a ${galeria.conviene.nombre.toLowerCase()}`}</span>
        </button>
      ) : null}
      <PulsoButton variant="secondary" size="sm" className="tablero-galeria-todos" aria-haspopup="dialog" ayuda="Tipo de gráfico" atajo={ATAJO_DE_TIPOS} onClick={alternarGaleriaDeTipos}>
        <LayoutGrid size={14} aria-hidden="true" />
        Todos los tipos
      </PulsoButton>
      <GaleriaFlotante
        bloque={bloque}
        perfil={perfil}
        galeria={galeria}
        titulo={tituloDelBloque(bloque, capas.rotulos)}
        base={bases.varias ? capas.base_datos : null}
        alElegir={alElegir}
        completar={completar}
        resumenes={deResumen}
      />
    </div>
  );
}
