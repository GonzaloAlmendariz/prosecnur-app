/**
 * Grupo Encuadre del panel de la escena (prototipo aprobado, `armar.js`, `grupoEncuadre`; capturas `armar-1-bloque`
 * a `armar-quinto-bloque` y `armar-vista-general`): la página (o ninguna, para una escena de clase), la miniatura
 * de la página para encender hasta cuatro bloques o la página entera, el principal, el bloque elegido en el
 * escenario y los gráficos propios del recorrido.
 *
 * Junto a la cuenta, "Ver en la página" (auditoría del editor, K2): abre Diseño con el bloque elegido, o el principal,
 * seleccionado y a la vista (`verEnLaPagina.ts`).
 */

import { useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Maximize2, TriangleAlert } from "../../../../vendor/lucide-react";
import { Segmentado } from "../editor/controles/Segmentado";
import { opcionesDePreguntas } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { MAX_ENTRADAS } from "../modelo/composiciones";
import { alternarBloque, bloquesDistintos, ponerPagina, ponerPrincipal, primerBloqueConDatos, usarVistaGeneral } from "../modelo/operacionesDeEscenas";
import type { VariableDeFuente } from "../modelo/tipos";
import { graficoPropioNuevo } from "./accionesDeEscenas";
import { useArmado } from "./armado";
import { BloqueElegido } from "./BloqueElegido";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { GraficoPropioDeLaEscena, preguntasDeGraficoPropio } from "./GraficoPropioDeLaEscena";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { PlanoDePagina } from "./PlanoDePagina";
import { bloqueParaVer, verEnLaPagina } from "./verEnLaPagina";

const SIN_ENCUADRE = "__sin";
const SEGUN_LA_PAGINA = "__orden";

export function GrupoEncuadre({ nombreDe }: { nombreDe: (id: string) => string }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const pedido = useRecorridosStore((s) => s.pedidoDeVistaGeneral);
  const eleccion = useRecorridosStore((s) => s.eleccion);
  const navigate = useNavigate();
  const { tablero: t, escena: e, recorrido: r, paso } = a;
  const pagina = e.clase === null && e.encuadre.pagina ? t.paginas.find((p) => p.id === e.encuadre.pagina) ?? null : null;
  const valor = pagina ? pagina.id : SIN_ENCUADRE;
  const opciones = [...t.paginas.map((p) => [p.id, p.nombre.trim() || "Página"] as const), [SIN_ENCUADRE, "Sin encuadre"] as const];
  const conSegmentado = opciones.length <= 3 && opciones.every(([, n]) => n.length <= 14);
  const elegirPagina = (v: string) => {
    useRecorridosStore.getState().pedirVistaGeneral(null);
    const p = v === SIN_ENCUADRE ? null : v;
    a.editar((x) => ponerPagina(x, p, primerBloqueConDatos(t, p), a.esPropio));
  };
  const selectorDePagina = conSegmentado ? (
    <Segmentado valor={valor} opciones={opciones} alCambiar={elegirPagina} etiqueta="Página del encuadre" />
  ) : (
    <PulsoField label="Página">
      <PulsoSelect size="sm" value={valor} options={opciones.map(([v, l]) => ({ value: v, label: l }))} onValueChange={elegirPagina} />
    </PulsoField>
  );
  if (!pagina && e.clase !== null) {
    return (
      <GrupoDelPanel grupo="encuadre" titulo="Encuadre" icono={Maximize2} resumen="Sin encuadre">
        {selectorDePagina}
      </GrupoDelPanel>
    );
  }
  const general = e.composicion === "pagina";
  const distintos = bloquesDistintos(e);
  const dePagina = distintos.filter((id) => !a.esPropio(id));
  const propios = r.graficos.filter((g) => distintos.includes(g.id));
  const pedidoAqui = pedido && pedido.paso === paso.id ? pedido.bloque : null;
  const alElegir = (bloque: string) => {
    let quinto: string | null = null;
    a.editar((x) => {
      const res = alternarBloque(x, bloque);
      quinto = res.pedido;
      return res.escena;
    });
    useRecorridosStore.getState().pedirVistaGeneral(quinto ? { paso: paso.id, bloque: quinto } : null);
  };
  const conPrincipal = distintos.length > 1 && !general && e.composicion !== "comparacion";
  const total = pagina?.bloques.length ?? 0;
  const cuenta = general ? `${dePagina.length} de ${total} encendidos` : `${distintos.length} de ${MAX_ENTRADAS} gráficos`;
  const variables = [...(c.variables?.values() ?? [])];
  const puedePropio = !general && distintos.length < MAX_ENTRADAS && variables.length > 0;
  const principal = general ? null : e.encuadre.principal ?? dePagina[0] ?? null;
  const elegido = eleccion && eleccion.paso === paso.id && eleccion.tipo === "bloque" ? a.resuelta.entradas.find((y) => y.clave === eleccion.clave)?.entrada.bloque : null;
  const aVer = pagina ? bloqueParaVer(pagina, [elegido, principal, dePagina[0]]) : null;
  const nuevoPropio = (nombre: string) => {
    const v = c.variables?.get(nombre);
    if (v) graficoPropioNuevo(r.id, paso.id, v as VariableDeFuente, null);
  };
  return (
    <GrupoDelPanel grupo="encuadre" titulo="Encuadre" icono={Maximize2} resumen={cuenta}>
      {selectorDePagina}
      {pagina ? <PlanoDePagina tablero={t} pagina={pagina} encendidos={new Set(dePagina)} principal={principal} alElegir={alElegir} /> : null}
      <div className="tablero-arm-cuenta-fila">
        <p className="tablero-arm-cuenta">{cuenta}</p>
        {pagina && aVer ? (
          <PulsoButton variant="ghost" size="sm" nav ayuda={`Seleccionar ${nombreDe(aVer)} en el Dashboard`} onClick={() => verEnLaPagina(navigate, pagina.id, aVer)}>
            Ver en la página
          </PulsoButton>
        ) : null}
      </div>
      {pedidoAqui ? (
        <div className="tablero-arm-aviso" role="status">
          <TriangleAlert size={15} aria-hidden="true" />
          <div>
            <p>Una escena compone hasta cuatro gráficos. Con más, muestra la página entera y enciende los elegidos.</p>
            <PulsoButton
              variant="secondary"
              size="sm"
              onClick={() => {
                a.editar((x) => usarVistaGeneral(x, pedidoAqui, a.esPropio));
                useRecorridosStore.getState().pedirVistaGeneral(null);
              }}
            >
              Usar la vista general
            </PulsoButton>
          </div>
        </div>
      ) : null}
      {conPrincipal ? (
        <PulsoField label="Principal">
          <PulsoSelect
            size="sm"
            value={e.encuadre.principal ?? SEGUN_LA_PAGINA}
            options={[{ value: SEGUN_LA_PAGINA, label: "Según el orden del encuadre" }, ...distintos.map((id) => ({ value: id, label: nombreDe(id) }))]}
            onValueChange={(v) => a.editar((x) => ponerPrincipal(x, v === SEGUN_LA_PAGINA ? null : v))}
          />
        </PulsoField>
      ) : null}
      <BloqueElegido nombreDe={nombreDe} />
      {propios.map((g) => (
        <GraficoPropioDeLaEscena key={g.id} grafico={g} />
      ))}
      {puedePropio ? (
        <div className="tablero-arm-anadir-propio">
          <SelectorDePregunta
            boton="Añadir gráfico propio"
            ariaLabel="Añadir gráfico propio"
            valor={undefined}
            opciones={opcionesDePreguntas(preguntasDeGraficoPropio(variables), c.rotulos ?? {})}
            alElegir={nuevoPropio}
          />
        </div>
      ) : null}
    </GrupoDelPanel>
  );
}
