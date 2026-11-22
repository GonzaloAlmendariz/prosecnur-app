import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { FileText, LayoutPanelTop, List, Route, Users, Wand2, type LucideIcon } from "../../../../vendor/lucide-react";
import type { ClavePlantilla, ListaDePlantillas, PlantillaArmada } from "../../../../api/dashboardTablero";
import type { ReactNode } from "react";
import type { FuenteDelTablero } from "../modelo/tipos";
import { MiniaturaDePagina, PaginasDePlantilla } from "./MiniaturaDePlantilla";
import {
  plantillasDisponibles,
  plantillasParaArmar,
  resumenDelArmado,
  textoDelResumen,
  type IconoDePlantilla,
  type ResumenDelArmado,
} from "./plantillasDeEmpezar";
import { useArmadosDePlantillas, usePlantillasDelMotor, type ArmadoDePlantilla } from "./useArmadosDePlantillas";

const ICONO: Record<IconoDePlantilla, LucideIcon> = {
  panorama: LayoutPanelTop,
  preguntas: List,
  comparaciones: Route,
  perfil: Users,
  blanco: FileText,
};

/** Lo que se elige en Empezar: una plantilla o el armado automático con todas las que tienen contenido. */
export type EleccionDeEmpezar = ClavePlantilla | "automatico";

export type EmpezarProps = {
  fuente: FuenteDelTablero | null;
  cargandoFuente: boolean;
  /** Causa de que no haya fuente, dicha por R (por ejemplo, el estudio no tiene base analítica). */
  errorDeFuente: string | null;
  /** El estudio no tiene base analítica preparada: el tablero no puede calcular nada todavía. */
  sinBase: boolean;
  onPrepararBase: () => void;
  /** La plantilla que se está armando, mientras R la calcula y la guarda. */
  creando: EleccionDeEmpezar | null;
  /** Fallo al armar o guardar la plantilla. */
  errorAlCrear: string | null;
  /** `paraArmar`: las plantillas que entran en el armado automático, según la lista del motor. */
  onElegir: (eleccion: EleccionDeEmpezar, paraArmar: ClavePlantilla[]) => void;
  /** Cómo pedir a R una plantilla armada sin guardarla; los tests la reemplazan. */
  pedirArmado?: (clave: ClavePlantilla) => Promise<PlantillaArmada>;
  /** Cómo pedir a R la lista de plantillas del estudio; los tests la reemplazan. */
  pedirLista?: () => Promise<ListaDePlantillas>;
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

type TarjetaDePlantillaProps = {
  nombre: string;
  icono: LucideIcon;
  /** Resumen del armado ("2 páginas, 10 bloques"), "Calculando" mientras R lo arma; `null` sin estudio. */
  resumen: string | null;
  miniatura: ReactNode;
  paginas: ReactNode;
  destacada?: boolean;
  armando: boolean;
  bloqueada: boolean;
  onElegir: () => void;
};

/** Tarjeta grande de plantilla: miniatura arriba, nombre y resumen abajo. La tarjeta entera es el botón. */
function TarjetaDePlantilla(p: TarjetaDePlantillaProps) {
  const Icono = p.icono;
  return (
    <TarjetaAccionable
      as="li"
      deshabilitada={p.bloqueada && !p.armando}
      seleccionada={p.destacada}
      className="tablero-empezar-plantilla"
    >
      <span className="tablero-empezar-plantilla-miniatura" aria-hidden="true">{p.miniatura}</span>
      <span className="tablero-empezar-plantilla-pie">
        <span className="tablero-empezar-plantilla-icono" aria-hidden="true">
          <Icono size={18} />
        </span>
        <span className="tablero-empezar-plantilla-textos">
          <AccionPrincipal onClick={p.onElegir} disabled={p.bloqueada} aria-busy={p.armando || undefined}>
            {p.nombre}
          </AccionPrincipal>
          {p.armando || p.resumen ? (
            <span className="tablero-empezar-plantilla-detalle">{p.armando ? "Armando el tablero" : p.resumen}</span>
          ) : null}
        </span>
      </span>
      {p.paginas ? <span className="tablero-empezar-plantilla-paginas" aria-hidden="true">{p.paginas}</span> : null}
    </TarjetaAccionable>
  );
}

function resumenDe(armado: ArmadoDePlantilla | undefined): ResumenDelArmado | null {
  return armado?.estado === "listo" ? resumenDelArmado(armado.documento) : null;
}

/**
 * Lo que dice la tarjeta bajo el nombre: las páginas y bloques que declara la lista del
 * motor o, si no los declara, los del armado que R devolvió.
 */
function textoDelArmado(
  listado: ResumenDelArmado | undefined,
  armado: ArmadoDePlantilla | undefined,
  cargandoFuente: boolean,
): string | null {
  if (listado) return textoDelResumen(listado);
  if (armado?.estado === "listo") return textoDelResumen(resumenDelArmado(armado.documento));
  if (armado?.estado === "error") return "Sin vista previa";
  return armado?.estado === "cargando" || cargandoFuente ? "Calculando" : null;
}

/**
 * Diseño de un tablero que todavía no tiene páginas: el estudio con que se calcula y
 * las plantillas para empezar. Cada tarjeta muestra cómo queda la plantilla con las
 * preguntas del estudio; elegir una la arma R y la guarda, y el tablero se abre en su
 * primera página.
 */
export function Empezar(props: EmpezarProps) {
  const estudio = props.fuente && !props.sinBase ? `${props.fuente.base}:${props.fuente.casos.cuentan}` : null;
  const delMotor = usePlantillasDelMotor(estudio, props.pedirLista);
  const disponibles = plantillasDisponibles(delMotor.claves);
  const paraArmar = plantillasParaArmar(delMotor.claves);
  const armados = useArmadosDePlantillas(
    disponibles.map((p) => p.clave),
    estudio,
    props.pedirArmado,
  );
  const bloqueada = props.creando !== null || !props.fuente;

  const automatico = paraArmar.map((c) => delMotor.resumen[c] ?? resumenDe(armados[c]));
  const resumenAutomatico = automatico.every((r): r is ResumenDelArmado => r !== null)
    ? textoDelResumen(automatico.reduce((t, r) => ({ paginas: t.paginas + r.paginas, bloques: t.bloques + r.bloques }), { paginas: 0, bloques: 0 }))
    : paraArmar.some((c) => armados[c]?.estado === "error")
      ? null
      : estudio !== null || props.cargandoFuente ? "Calculando" : null;
  const elegir = (eleccion: EleccionDeEmpezar) => props.onElegir(eleccion, paraArmar);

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
          {paraArmar.length ? (
            <TarjetaDePlantilla
              nombre="Armar automáticamente"
              icono={Wand2}
              resumen={resumenAutomatico}
              destacada
              miniatura={(
                <span className="tablero-empezar-automatico">
                  <span className="tablero-empezar-automatico-icono"><Wand2 size={26} /></span>
                  <span className="tablero-empezar-automatico-fichas">
                    {disponibles.filter((p) => paraArmar.includes(p.clave)).map((p) => <span key={p.clave}>{p.nombre}</span>)}
                  </span>
                </span>
              )}
              paginas={null}
              armando={props.creando === "automatico"}
              bloqueada={bloqueada}
              onElegir={() => elegir("automatico")}
            />
          ) : null}
          {disponibles.map((p) => {
            const armado = armados[p.clave];
            const documento = armado?.estado === "listo" ? armado.documento : null;
            const primera = documento?.paginas[0] ?? null;
            return (
              <TarjetaDePlantilla
                key={p.clave}
                nombre={p.nombre}
                icono={ICONO[p.icono]}
                resumen={textoDelArmado(delMotor.resumen[p.clave], armado, props.cargandoFuente)}
                miniatura={primera ? (
                  <span className="tablero-empezar-hoja"><MiniaturaDePagina pagina={primera} tamano="grande" /></span>
                ) : (
                  <span className="tablero-empezar-hoja tablero-empezar-hoja--sin-esquema" data-estado={armado?.estado ?? "cargando"} />
                )}
                paginas={documento && documento.paginas.length && p.conContenido ? <PaginasDePlantilla paginas={documento.paginas} /> : null}
                armando={props.creando === p.clave}
                bloqueada={bloqueada}
                onElegir={() => elegir(p.clave)}
              />
            );
          })}
        </ul>
      </section>
    </div>
  );
}
