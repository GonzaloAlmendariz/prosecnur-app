/**
 * Grupo Encuadre del panel de la escena (prototipo aprobado, `armar.js`, `grupoEncuadre`; capturas `armar-1-bloque`
 * a `armar-quinto-bloque` y `armar-vista-general`): la página (o ninguna, para una escena de clase), la lista
 * de sus bloques para encender hasta cuatro o la página entera, el principal, el bloque elegido en el
 * escenario y los gráficos propios del recorrido.
 *
 * Sin "Ver en la página": el Dashboard y los recorridos son dos entregables y ninguno lleva al otro (decisión de
 * Gonzalo, 2026-12-18).
 */


import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Maximize2, Plus, TriangleAlert, Type } from "../../../../vendor/lucide-react";
import { Segmentado } from "../editor/controles/Segmentado";
import { opcionesDePreguntas } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { MAX_ENTRADAS } from "../modelo/composiciones";
import { alternarBloque, bloquesDistintos, ponerClase, ponerPagina, ponerPrincipal, primerBloqueConDatos, usarVistaGeneral } from "../modelo/operacionesDeEscenas";
import type { VariableDeFuente } from "../modelo/tipos";
import { graficoPropioNuevo } from "./accionesDeEscenas";
import { useArmado } from "./armado";
import { BloqueElegido } from "./BloqueElegido";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { GraficoPropioDeLaEscena, preguntasDeGraficoPropio } from "./GraficoPropioDeLaEscena";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { PlanoDePagina } from "./PlanoDePagina";
import { conTitularDePartida, titularDelBloque } from "./titularDelBloque";

const SIN_ENCUADRE = "__sin";
const SEGUN_LA_PAGINA = "__orden";

export function GrupoEncuadre({ nombreDe }: { nombreDe: (id: string) => string }) {
  const a = useArmado();
  const c = useContextoDeRecorridos();
  const pedido = useRecorridosStore((s) => s.pedidoDeVistaGeneral);
  const { tablero: t, escena: e, recorrido: r, paso } = a;
  const pagina = e.clase === null && e.encuadre.pagina ? t.paginas.find((p) => p.id === e.encuadre.pagina) ?? null : null;
  const valor = pagina ? pagina.id : SIN_ENCUADRE;
  const opciones = [...t.paginas.map((p) => [p.id, p.nombre.trim() || "Página"] as const), [SIN_ENCUADRE, "Sin gráficos"] as const];
  const conSegmentado = opciones.length <= 3 && opciones.every(([, n]) => n.length <= 14);
  const elegirPagina = (v: string) => {
    useRecorridosStore.getState().pedirVistaGeneral(null);
    const p = v === SIN_ENCUADRE ? null : v;
    a.editar((x) => conTitularDePartida(x, ponerPagina(x, p, primerBloqueConDatos(t, p), a.esPropio), (b) => titularDelBloque(t, b)));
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
      <GrupoDelPanel grupo="encuadre" titulo="Encuadre" icono={Maximize2} resumen="Sin gráficos">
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
  const cuentaCorta = general ? cuenta : `${distintos.length} de ${MAX_ENTRADAS}`;
  const variables = [...(c.variables?.values() ?? [])];
  const puedePropio = !general && distintos.length < MAX_ENTRADAS && variables.length > 0;
  const principal = general ? null : e.encuadre.principal ?? dePagina[0] ?? null;
  const nuevoPropio = (nombre: string) => {
    const v = c.variables?.get(nombre);
    if (v) graficoPropioNuevo(r.id, paso.id, v as VariableDeFuente, null);
  };
  return (
    <GrupoDelPanel grupo="encuadre" titulo="Encuadre" icono={Maximize2} resumen={cuenta}>
      {selectorDePagina}
      {pagina ? (
        <div className="tablero-arm-graficos">
          <div className="tablero-arm-cuenta-fila">
            <span className="tablero-arm-cuenta-rotulo">Gráficos</span>
            <span className="tablero-arm-cuenta">{cuentaCorta}</span>
          </div>
          <PlanoDePagina tablero={t} pagina={pagina} encendidos={new Set(dePagina)} principal={principal} alElegir={alElegir} />
        </div>
      ) : null}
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
      <div className="tablero-arm-encuadre-acciones">
        {puedePropio ? (
          <SelectorDePregunta
            boton="Gráfico propio"
            icono={<Plus size={14} aria-hidden="true" />}
            ariaLabel="Añadir gráfico propio"
            valor={undefined}
            opciones={opcionesDePreguntas(preguntasDeGraficoPropio(variables), c.rotulos ?? {})}
            alElegir={nuevoPropio}
          />
        ) : null}
        {/* Una escena de gráficos pasa a portada, separador, texto o cierre desde aquí: antes había que saber que el
            camino era la opción "Sin gráficos" de la página (investigación con Acredita y DCI, 2026-12-20). */}
        <PulsoButton
          variant="secondary"
          size="sm"
          aria-label="Escena sin gráficos"
          ayuda="Cambia la escena a separador, portada, texto o cierre"
          onClick={() => a.editar((x) => ponerClase(conTitularDePartida(x, ponerPagina(x, null, null, () => false), (b) => titularDelBloque(t, b)), "separador"))}
        >
          <Type size={14} aria-hidden="true" />
          Sin gráficos
        </PulsoButton>
      </div>
    </GrupoDelPanel>
  );
}
