import { useRef, type KeyboardEvent, type ReactNode } from "react";
import type { Grupo, RespuestaUnica } from "../../../api/codificacion";
import { llevarALaVista, useRecienAgregados } from "../../../components/useRecienAgregados";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { Tags } from "../../../vendor/lucide-react";
import { GrupoCodificacionCard } from "../GrupoCodificacionCard";
import { respuestasParecidas, type AvisoDelLote, type TarjetaDeCodigo } from "./modeloDeCodificar";
import { CabeceraDeTramo } from "./PiezasDeOpciones";
import { tramosDeTarjetas } from "./opcionesDeLaPregunta";
import { TarjetaCodigoNuevo } from "./TarjetaCodigoNuevo";
import { useDeslizarTarjetas } from "./useDeslizarTarjetas";

export type PanelCodigosProps = {
  tarjetas: readonly TarjetaDeCodigo[];
  grupos: readonly Grupo[];
  respuestas: readonly RespuestaUnica[];
  /** Casos con texto de la pregunta: la base de la barra de proporción de cada código. */
  casosConTexto: number;
  permiteVarios: boolean;
  /** Se está arrastrando un lote de respuestas. */
  arrastrando: boolean;
  /** El código que acaba de recibir respuestas: su tarjeta hace un pulso corto. */
  receptor?: string | null;
  /** Aviso de "ya marcada" de cada código para el lote elegido o arrastrado, por id de grupo. */
  avisos: ReadonlyMap<string, AvisoDelLote>;
  /** El número del código que se crearía. */
  siguiente: string;
  /** Respuestas que esperan el nombre del código nuevo; `null` con el formulario cerrado. */
  pendientesDeNuevo: number | null;
  /** Las herramientas de un texto abierto en la cabecera: "Sugerir códigos" y "Palabras". */
  herramientas?: ReactNode;
  /** "Códigos" junto a las tarjetas; "Libro de códigos" junto a la tabla, como en el prototipo. */
  titulo?: string;
  /** Antes de las tarjetas: unir el texto de un "Otro" con su pregunta, cuando todavía no lo está. */
  antes?: ReactNode;
  /** Respuestas sin código que coinciden con una opción de la pregunta, y cómo pasarlas todas. */
  coincidencias?: number;
  onPasarCoincidencias?: () => void;
  onAbrirNuevo: () => void;
  onCrear: (nombre: string) => void;
  onCancelarNuevo: () => void;
  onCambiar: (grupoId: string, cambio: Partial<Grupo>) => void;
  onEliminar: (grupoId: string) => void;
  onMover: (grupoId: string, hacia: "arriba" | "abajo") => void;
  onQuitarRespuesta: (clave: string, grupoId: string) => void;
  onAgregarRespuesta: (clave: string, grupoId: string) => void;
};

/**
 * Los códigos de la pregunta en tarjetas de dos columnas (`pp-codigos` del prototipo) y al final la
 * tarjeta punteada que crea uno, pulsándola o soltando respuestas sobre ella. El cuerpo del contenedor es
 * el dueño del desplazamiento y del vacío. Lo comparten la vista de tarjetas y la de tabla.
 */
export function PanelCodigos({
  tarjetas,
  grupos,
  respuestas,
  casosConTexto,
  permiteVarios,
  arrastrando,
  receptor = null,
  avisos,
  siguiente,
  pendientesDeNuevo,
  herramientas,
  titulo = "Códigos",
  antes,
  coincidencias = 0,
  onPasarCoincidencias,
  onAbrirNuevo,
  onCrear,
  onCancelarNuevo,
  onCambiar,
  onEliminar,
  onMover,
  onQuitarRespuesta,
  onAgregarRespuesta,
}: PanelCodigosProps) {
  const ids = tarjetas.map((t) => t.grupo.id);
  const recientes = useRecienAgregados(ids);
  // Subir, bajar y quitar un código deslizan las tarjetas (useDeslizarTarjetas): la foto de antes se toma en el gesto.
  const lista = useRef<HTMLUListElement>(null);
  const fotografiar = useDeslizarTarjetas(lista, ids);
  // Con opciones del formulario, el panel se parte en "Opciones de la pregunta" y "Códigos nuevos" (opcionesDeLaPregunta.ts).
  const tramos = tramosDeTarjetas(tarjetas.map((t) => t.grupo));
  const conOpciones = tramos.size > 0;
  const sinNuevos = conOpciones && !tarjetas.some((t) => t.grupo.origen !== "existente");
  const cabecera = (i: number) => {
    const tramo = tramos.get(i);
    if (!tramo) return null;
    return (
      <li key={`tramo-${i}`} className="pulso-cc-codigos-tramo" data-tramo={tramo}>
        <CabeceraDeTramo
          tramo={tramo}
          coincidencias={tramo === "opciones" ? coincidencias : 0}
          onPasarCoincidencias={onPasarCoincidencias}
        />
      </li>
    );
  };
  const fotografiarConTecla = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") fotografiar();
  };
  return (
    <PanelDeMesa
      zona="codigos"
      titulo={titulo}
      icono={<Tags size={15} />}
      conteo={tarjetas.length}
      acciones={herramientas}
      grupo="codificacion/grupos"
    >
      <div className="pulso-cc-codigos-cuerpo" data-arrastrando={arrastrando ? "" : undefined}>
        {antes}
        {/* C1: las tarjetas de un renglón comparten el alto; una que muestra sus respuestas crece sola. */}
        <ul
          ref={lista}
          className="pulso-cc-codigos-lista pulso-codificacion-grupos-list"
          data-qa-geometry-group="codificacion/codigos-tarjetas"
          data-qa-geometry-contract="intrinsic"
          onPointerDownCapture={fotografiar}
          onKeyDownCapture={fotografiarConTecla}
        >
          {tarjetas.map((tarjeta, i) => {
            const id = tarjeta.grupo.id;
            return [
              cabecera(i),
              <li key={id} data-codigo-id={id} data-qa-geometry-member="" data-recien-agregado={recientes.has(id) ? "" : undefined} ref={recientes.has(id) ? llevarALaVista : undefined}>
                <GrupoCodificacionCard
                  tarjeta={tarjeta}
                  casosConTexto={casosConTexto}
                  esDestino={arrastrando}
                  recibio={receptor === id}
                  aviso={avisos.get(id) ?? null}
                  esPrimero={i === 0}
                  esUltimo={i === tarjetas.length - 1}
                  buscarParecidas={() => respuestasParecidas(tarjeta.grupo, grupos, respuestas, permiteVarios)}
                  onCambiar={(cambio) => onCambiar(id, cambio)}
                  onEliminar={() => onEliminar(id)}
                  onSubir={() => onMover(id, "arriba")}
                  onBajar={() => onMover(id, "abajo")}
                  onQuitarRespuesta={(clave) => onQuitarRespuesta(clave, id)}
                  onAgregarRespuesta={(clave) => onAgregarRespuesta(clave, id)}
                />
              </li>,
            ];
          })}
          {sinNuevos ? (
            <li className="pulso-cc-codigos-tramo" data-tramo="nuevos">
              <CabeceraDeTramo tramo="nuevos" />
            </li>
          ) : null}
          <li data-qa-geometry-member="nuevo">
            <TarjetaCodigoNuevo
              numero={siguiente}
              unica={tarjetas.length === 0}
              esDestino={arrastrando}
              pendientes={pendientesDeNuevo}
              onAbrir={onAbrirNuevo}
              onCrear={onCrear}
              onCancelar={onCancelarNuevo}
            />
          </li>
        </ul>
      </div>
    </PanelDeMesa>
  );
}
