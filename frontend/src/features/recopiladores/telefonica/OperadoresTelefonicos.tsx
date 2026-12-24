// Telefónica › Operadores (ADR 0155 §4, vista `telefonica.origen.operadores` del
// prototipo): quiénes llaman, como tarjetas. Cada tarjeta tiene su menú de tres puntos con
// Renombrar y "Quitar de la lista"; quitar nunca ocurre con el primer clic: el menú se
// abre y quitar es una opción aparte.
//
// La lista es `responsables` de la configuración. Si viene sembrada del equipo de
// Monitoreo, el primer cambio guardado la convierte en la lista propia de la campaña
// (collection_campaigns_telefonica.R). La configuración no guarda el reparto por cuota:
// revamp 2026-12-08, cada tarjeta lee el reparto de Entrega › Asignación
// (`apiMaterialTelefonicaReparto`, el mismo que pinta esa pestaña) y muestra los casos
// de cada operador, su carga y sus cuotas. Sin reparto disponible, la tarjeta dice la
// causa una vez arriba y no inventa cifras.
//
// Contrato de Superficie: C1 `material-campo/telefonica/operadores` (equal): tarjetas
// pares de un mismo alto (C2); sin operadores, el vacío va dentro del panel (C3).

import * as Popover from "@radix-ui/react-popover";
import { useState, type FormEvent } from "react";

import type { AsignacionTelefonica } from "../../../api/materialTelefonicaReparto";
import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { apiRepartoPrevio, type RepartoPrevio } from "../../../api/materialTelefonicaRepartoVigente";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { MoreHorizontal, Plus, Printer, Users } from "../../../vendor/lucide-react";
import { useNombreOficial } from "../../home/useNombreOficial";
import { ImpresionDelGuion } from "../impreso/ImpresionDelGuion";
import { useFichasDeOperador } from "../impreso/useFichasDeOperador";
import { agregarOperador, quitarOperador, renombrarOperador, type ResultadoDeLista } from "./modeloOrigen";
import "../campanas/campanas.css";
import "../campanas/movimiento.css";
import "./origen.css";
import "./asignacion.css";
import "../campanas/panelAccionEnFila.css";
import { useAsignacionTelefonica } from "./AsignacionTelefonica";
import { CambioDeReparto } from "./CambioDeReparto";
import { VueltaAlReparto } from "./VueltaAlReparto";
import { CargaPareja } from "./CargaPareja";
import { parteDelTotal, rotuloDeCarga } from "./cargaDelOperador";
import { compararConElPromedio, promedioPorOperador } from "./modeloCargaPareja";

type Props = {
  config: ConfigTelefonica;
  guardando: boolean;
  guardar: (cambio: { responsables: string[] }) => Promise<boolean>;
  /** Relee la configuración del shell tras aplicar o deshacer la propuesta de reparto. */
  onCambio?: () => void;
};

const fmt = (n: number) => n.toLocaleString("es-PE");

export function OperadoresTelefonicos({ config, guardando, guardar, onCambio }: Props) {
  const lista = config.responsables;
  const [nuevo, setNuevo] = useState("");
  const [renombrando, setRenombrando] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [cambio, setCambio] = useState<{ titulo: string; aplicar: () => Promise<boolean>; previa: RepartoPrevio } | null>(null);
  const asignacion = useAsignacionTelefonica(config.campaign_id, config.revision, onCambio);
  const reparto = asignacion.datos?.reparto ?? null;
  const delOperador = new Map((reparto?.disponible ? reparto.por_operador : []).map((p) => [p.operador, p]));
  const promedio = reparto?.disponible ? promedioPorOperador(reparto) : 0;
  const maximo = Math.max(0, ...[...delOperador.values()].map((p) => p.total));
  const totalDeCasos = [...delOperador.values()].reduce((n, p) => n + p.total, 0);
  const fichas = useFichasDeOperador(config.campaign_id);
  const estudio = useNombreOficial()?.trim() ?? "";
  const cuotas = reparto?.cuotas.map((q) => q.valor) ?? [];

  const aplicar = async (r: ResultadoDeLista): Promise<boolean> => {
    if ("error" in r) { setAviso(r.error); return false; }
    setAviso("");
    return guardar({ responsables: r.lista });
  };

  // Con un reparto en uso, quitar o agregar a alguien que cambia casos de operador se muestra antes de guardarlo.
  const enUso = Boolean(asignacion.datos?.en_uso.desde);
  const mostrar = async (titulo: string, pedido: { responsables?: string[]; asignacion?: AsignacionTelefonica }, alAplicar: () => Promise<boolean>): Promise<boolean> => {
    try {
      const previa = await apiRepartoPrevio(config.campaign_id, pedido);
      if (previa.cambian === 0) return await alAplicar();
      setAviso("");
      setCambio({ titulo, aplicar: alAplicar, previa });
      return true;
    } catch (e: unknown) {
      setAviso(e instanceof Error ? errorLegible(e).causa : "No se pudo calcular el cambio de reparto.");
      return false;
    }
  };

  const cambiarLista = (r: ResultadoDeLista, titulo: string): Promise<boolean> =>
    "error" in r || !enUso ? aplicar(r) : mostrar(titulo, { responsables: r.lista }, () => aplicar(r));

  const alAgregar = (e: FormEvent) => {
    e.preventDefault();
    void cambiarLista(agregarOperador(lista, nuevo), `Ingreso de ${nuevo.trim()}`).then((ok) => { if (ok) setNuevo(""); });
  };

  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-operadores-panel rec-accion-en-fila"
      data-entra="sube"
      data-qa-geometry-member
      aria-label="Operadores"
      actions={totalDeCasos > 0 ? (
        <PulsoButton variant="secondary" size="sm" disabled={fichas.ocupado} onClick={() => { void fichas.imprimir(); }}
          ayuda="Una hoja A4 por operador: sus casos por cuota, el guion de llamada y los Status">
          <Printer size={14} aria-hidden /> Imprimir fichas
        </PulsoButton>
      ) : undefined}
    >
      <p className="rec-terr-nota">
        {config.responsables_del_padron
          ? "Lista del equipo de Monitoreo. Un cambio aquí la reemplaza por una lista propia de la campaña."
          : "Quiénes llaman. Sus nombres son las opciones de la columna Responsable del libro de barrido."}
      </p>
      {reparto && !reparto.disponible && reparto.causa ? <p className="rec-terr-nota">Sin reparto de casos todavía. {reparto.causa}</p> : null}
      {asignacion.datos && asignacion.vigente && !cambio ? (
        <CargaPareja datos={asignacion.datos} vigente={asignacion.vigente} guardando={guardando || asignacion.guardando} enUso={enUso}
          pedir={(a) => {
            if (enUso) void mostrar("Propuesta de reparto", { asignacion: a }, () => { asignacion.pedir(a); return Promise.resolve(true); });
            else asignacion.pedir(a);
          }}
        />
      ) : null}
      {cambio ? (
        <CambioDeReparto
          titulo={cambio.titulo}
          previa={cambio.previa}
          aplicando={guardando}
          onCancelar={() => setCambio(null)}
          onAplicar={() => { void cambio.aplicar().then((ok) => { if (ok) setCambio(null); }); }}
        />
      ) : asignacion.datos?.en_uso.se_puede_volver ? (
        <VueltaAlReparto desde={asignacion.datos.en_uso.desde} ocupado={guardando || asignacion.guardando} onVolver={() => { void asignacion.volver(); }} />
      ) : null}
      {asignacion.error ? <p className="rec-terr-error" role="alert">{asignacion.error}</p> : null}
      {lista.length ? (
        <ul className="rec-tel-op-tarjetas" data-qa-geometry-group="material-campo/telefonica/operadores" data-qa-geometry-contract="equal">
          {lista.map((nombre) => (
            <li key={nombre} className="rec-tel-op-tarjeta" data-qa-geometry-member>
              <span className="rec-tel-op-icono" aria-hidden><Users size={16} /></span>
              {renombrando === nombre ? (
                <RenombrarOperador
                  nombre={nombre}
                  guardando={guardando}
                  onCancelar={() => { setRenombrando(null); setAviso(""); }}
                  onGuardar={(n) => { void aplicar(renombrarOperador(lista, nombre, n)).then((ok) => { if (ok) setRenombrando(null); }); }}
                />
              ) : (
                <>
                  <strong className="rec-tel-op-nombre">{nombre}</strong>
                  <RepartoDeLaTarjeta reparto={delOperador.get(nombre) ?? null} totalDeCasos={totalDeCasos} promedio={promedio} maximo={maximo} />
                  <MenuDeOperador
                    nombre={nombre}
                    deshabilitado={guardando}
                    onRenombrar={() => { setAviso(""); setRenombrando(nombre); }}
                    onQuitar={() => { void cambiarLista({ lista: quitarOperador(lista, nombre) }, `Retiro de ${nombre}`); }}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rec-tel-op-vacio">Sin operadores: la columna Responsable del libro queda libre.</p>
      )}
      <form className="rec-tel-op-agregar" onSubmit={alAgregar}>
        <PulsoInput size="sm" aria-label="Nombre del operador" placeholder="Nombre del operador" maxLength={80} value={nuevo} disabled={guardando} onChange={(e) => setNuevo(e.target.value)} />
        <PulsoButton type="submit" variant="secondary" size="sm" disabled={guardando || !nuevo.trim()}>
          <Plus size={14} aria-hidden /> Agregar
        </PulsoButton>
      </form>
      {aviso ? <p className="rec-terr-error" role="alert">{aviso}</p> : null}
      {fichas.error ? <p className="rec-terr-error" role="alert">{fichas.error}</p> : null}
      {fichas.guion ? (
        <ImpresionDelGuion
          campana={fichas.guion.campana}
          estudio={estudio}
          borrador={fichas.guion}
          config={config}
          operadores={[...delOperador.values()].filter((p) => p.total > 0).map((p) => ({
            nombre: p.operador,
            casos: p.total,
            cuotas: cuotas.map((q) => ({ valor: q, casos: p.casos[q] ?? 0 })),
          }))}
          alTerminar={fichas.terminar}
        />
      ) : null}
    </Panel>
  );
}

/** Los casos del operador en el reparto vigente, su carga y sus cuotas. Sin reparto, nada. */
function RepartoDeLaTarjeta({ reparto, totalDeCasos, promedio, maximo }: {
  reparto: { total: number; carga: number; casos: Record<string, number> } | null; totalDeCasos: number; promedio: number; maximo: number;
}) {
  if (!reparto) return null;
  const cuotas = Object.entries(reparto.casos).filter(([, n]) => n > 0);
  const parte = parteDelTotal(reparto.total, totalDeCasos);
  const comparado = compararConElPromedio(reparto.total, promedio);
  return (
    <div className="rec-tel-op-reparto">
      <span className="rec-tel-op-casos"><b>{fmt(reparto.total)}</b> {reparto.total === 1 ? "caso" : "casos"}</span>
      {parte ? (
        <span className="rec-tel-op-parte" title={`${fmt(reparto.total)} de ${fmt(totalDeCasos)} casos repartidos`}>
          <span className="rec-tel-op-parte-barra" aria-hidden><span style={{ width: `${maximo ? Math.round((reparto.total / maximo) * 100) : 0}%` }} /></span>
          {parte.texto}
        </span>
      ) : null}
      {comparado ? <span className={`rec-tel-op-comparado is-${comparado.tono}`}>{comparado.texto}</span> : null}
      {reparto.carga !== 1 ? <span className="rec-tel-op-carga" title="Proporción de casos que recibe dentro de su cuota frente a un operador de carga normal (1.0); se cambia en Salida a campo, Asignación">
        {rotuloDeCarga(reparto.carga)}
      </span> : null}
      {/* Auditoría M18: todas las tarjetas llevan sus cuotas, también la que atiende una sola. */}
      {cuotas.length ? (
        <ul className="rec-tel-op-cuotas" aria-label="Casos por cuota">
          {cuotas.map(([cuota, n]) => <li key={cuota}>{cuota}: {fmt(n)}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

function RenombrarOperador({ nombre, guardando, onCancelar, onGuardar }: { nombre: string; guardando: boolean; onCancelar: () => void; onGuardar: (n: string) => void }) {
  const [valor, setValor] = useState(nombre);
  return (
    <form
      className="rec-tel-op-renombrar"
      onSubmit={(e) => { e.preventDefault(); if (valor.trim() === nombre) onCancelar(); else onGuardar(valor); }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onCancelar(); } }}
    >
      <PulsoInput size="sm" aria-label={`Nuevo nombre de ${nombre}`} maxLength={80} value={valor} disabled={guardando} autoFocus onChange={(e) => setValor(e.target.value)} />
      <span className="rec-tel-op-renombrar-acciones">
        <PulsoButton type="button" variant="ghost" size="sm" onClick={onCancelar}>Cancelar</PulsoButton>
        <PulsoButton type="submit" variant="primary" size="sm" disabled={guardando || !valor.trim()}>Guardar</PulsoButton>
      </span>
    </form>
  );
}

function MenuDeOperador({ nombre, deshabilitado, onRenombrar, onQuitar }: { nombre: string; deshabilitado: boolean; onRenombrar: () => void; onQuitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const rotulo = `Más acciones de ${nombre}`;
  return (
    <Popover.Root open={abierto} onOpenChange={setAbierto}>
      <Popover.Trigger asChild>
        <PulsoButton variant="icon" size="sm" className="rec-tel-op-menu" aria-label={rotulo} title="Acciones del operador" disabled={deshabilitado}>
          <MoreHorizontal size={16} aria-hidden />
        </PulsoButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="rec-campana-menu" align="end" sideOffset={6} collisionPadding={12} aria-label={rotulo}>
          <button type="button" className="rec-campana-menu-item" onClick={() => { setAbierto(false); onRenombrar(); }}>Renombrar</button>
          <button type="button" className="rec-campana-menu-item is-peligrosa" onClick={() => { setAbierto(false); onQuitar(); }}>Quitar de la lista</button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
