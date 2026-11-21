import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { FileText, LayoutTemplate, type LucideIcon } from "../../../../vendor/lucide-react";
import type { ClavePlantilla } from "../../../../api/dashboardTablero";
import type { ReactNode } from "react";
import type { FuenteDelTablero } from "../modelo/tipos";

/**
 * PENDIENTE (etapa E2 en adelante): el prototipo aprobado muestra en cada tarjeta una miniatura real de la
 * plantilla, dibujada con los bloques y las cifras del estudio
 * (`tmp/revamp-dashboard/cap/22-v15-maq-entrada-inicio-acnur_acg-1440.png`). El hueco está previsto en
 * `miniatura`: cuando exista se pinta sobre el nombre, a todo el ancho de la tarjeta. Mientras tanto la
 * tarjeta no reserva ese espacio, para no dejar un vacío sin contenido.
 */
type Plantilla = { clave: ClavePlantilla; nombre: string; detalle: string; icono: LucideIcon; miniatura?: ReactNode };

const PLANTILLAS: readonly Plantilla[] = [
  { clave: "panorama", nombre: "Panorama", detalle: "Cifra de casos y barras de las primeras preguntas de una opción", icono: LayoutTemplate },
  { clave: "blanco", nombre: "En blanco", detalle: "Una página vacía", icono: FileText },
];

export type EmpezarProps = {
  fuente: FuenteDelTablero | null;
  cargandoFuente: boolean;
  /** Causa de que no haya fuente, dicha por R (por ejemplo, el estudio no tiene base analítica). */
  errorDeFuente: string | null;
  /** El estudio no tiene base analítica preparada: el tablero no puede calcular nada todavía. */
  sinBase: boolean;
  onPrepararBase: () => void;
  /** La plantilla que se está armando, mientras R la calcula y la guarda. */
  creando: ClavePlantilla | null;
  /** Fallo al armar o guardar la plantilla. */
  errorAlCrear: string | null;
  onElegir: (clave: ClavePlantilla) => void;
};

/** Cifras del estudio: las que da la fuente y nada que no venga de ella. */
function cifrasDelEstudio(fuente: FuenteDelTablero): { valor: string; rotulo: string }[] {
  // Secciones del cuestionario: los grupos de primer nivel (`seccion_raiz`). No `seccion`, que es el
  // grupo más interno de cada pregunta (en acnur_acg daba 25 grupos para 27 preguntas).
  const secciones = new Set(fuente.variables.map((v) => v.seccion_raiz?.id).filter((id): id is string => Boolean(id)));
  const filtros = fuente.variables.filter((v) => v.sirve_como_corte).length;
  return [
    { valor: formatoConteo(fuente.casos.cuentan), rotulo: fuente.casos.cuentan === 1 ? "Caso" : "Casos" },
    { valor: formatoConteo(fuente.variables.length), rotulo: fuente.variables.length === 1 ? "Pregunta" : "Preguntas" },
    ...(secciones.size ? [{ valor: formatoConteo(secciones.size), rotulo: secciones.size === 1 ? "Sección" : "Secciones" }] : []),
    { valor: formatoConteo(filtros), rotulo: filtros === 1 ? "Puede ser filtro" : "Pueden ser filtro" },
  ];
}

/**
 * Diseño de un tablero que todavía no tiene páginas: el estudio con que se calcula y
 * las plantillas para empezar. Elegir una la arma R con las preguntas del estudio y
 * la guarda; el tablero se abre en su primera página.
 */
export function Empezar(props: EmpezarProps) {
  return (
    <div className="tablero-empezar">
      <Panel title="Estudio" className="tablero-empezar-estudio">
        {props.cargandoFuente ? (
          <LoadingBlock label="Leyendo la base" variant="inline" />
        ) : props.sinBase ? (
          <ErrorBlock
            label="Falta preparar la base"
            causa={props.errorDeFuente ?? "El estudio todavía no tiene base analítica preparada."}
            acciones={<PulsoButton variant="primary" size="sm" onClick={props.onPrepararBase}>Ir a Analítica</PulsoButton>}
          />
        ) : props.errorDeFuente ? (
          <ErrorBlock label="El tablero no tiene de dónde calcular" causa={props.errorDeFuente} />
        ) : props.fuente ? (
          <dl className="tablero-empezar-cifras" data-qa-geometry-group="tablero/empezar/cifras" data-qa-geometry-contract="equal">
            {cifrasDelEstudio(props.fuente).map((c) => (
              <div key={c.rotulo} className="tablero-empezar-cifra">
                <dt>{c.rotulo}</dt>
                <dd>{c.valor}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Panel>

      <section className="tablero-empezar-plantillas" aria-labelledby="tablero-empezar-titulo">
        <h2 id="tablero-empezar-titulo" className="tablero-empezar-titulo">Empezar el tablero</h2>
        {props.errorAlCrear && !props.sinBase ? <ErrorBlock label="No se pudo armar el tablero" detail={props.errorAlCrear} /> : null}
        <ul className="tablero-empezar-lista" data-qa-geometry-group="tablero/empezar/plantillas" data-qa-geometry-contract="equal">
          {PLANTILLAS.map((p) => {
            const Icono = p.icono;
            const armando = props.creando === p.clave;
            const bloqueada = props.creando !== null || !props.fuente;
            return (
              <TarjetaAccionable key={p.clave} as="li" deshabilitada={bloqueada && !armando} className="tablero-empezar-plantilla">
                {p.miniatura ? <span className="tablero-empezar-plantilla-miniatura" aria-hidden="true">{p.miniatura}</span> : null}
                <span className="tablero-empezar-plantilla-icono" aria-hidden="true">
                  <Icono size={20} />
                </span>
                <span className="tablero-empezar-plantilla-textos">
                  <AccionPrincipal onClick={() => props.onElegir(p.clave)} disabled={bloqueada} aria-busy={armando || undefined}>
                    {p.nombre}
                  </AccionPrincipal>
                  <span className="tablero-empezar-plantilla-detalle">{armando ? "Armando el tablero" : p.detalle}</span>
                </span>
              </TarjetaAccionable>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
