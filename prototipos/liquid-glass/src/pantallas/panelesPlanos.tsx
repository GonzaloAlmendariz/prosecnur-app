import { Fila, Seccion } from './catalogo'

/**
 * Paneles: iguales en las dos versiones. La librería pone el vidrio en los controles; sus tarjetas de
 * vidrio llevan una sombra fija que se descartó, así que los paneles quedan planos.
 */
export function PanelesPlanos({ panel }: { panel: string }) {
  return (
    <Seccion titulo="Paneles y tarjetas (Panel, CifrasEnTarjeta, TarjetaAccionable, Alert, EstadoVacio)">
      <Fila rotulo="Panel de contenido" nota="Panel content y subtle">
        <div className={`flex w-64 flex-col gap-1 ${panel} p-4`}>
          <span className="text-[13px] font-semibold">Ficha del estudio</span>
          <span className="text-xs text-pulso-muted">Cliente, objetivo y tipo de estudio.</span>
        </div>
        <div className="flex w-64 flex-col gap-1 rounded-[14px] bg-black/[0.03] p-4">
          <span className="text-[13px] font-semibold">Notas del operativo</span>
          <span className="text-xs text-pulso-muted">Panel secundario, sin borde.</span>
        </div>
      </Fila>
      <Fila rotulo="Cifra" nota="CifrasEnTarjeta">
        <div className={`flex w-48 flex-col gap-1 ${panel} px-4 py-3`}>
          <span className="text-xs text-pulso-muted">Encuestas logradas</span>
          <strong className="text-[20px] font-semibold tabular-nums">511 (51.1 %)</strong>
        </div>
      </Fila>
      <Fila rotulo="Tarjeta con acción" nota="TarjetaAccionable">
        <button className={`flex w-64 flex-col gap-1 ${panel} p-4 text-left transition-colors hover:border-black/[0.12]`}>
          <span className="text-[13px] font-semibold">Validación</span>
          <span className="text-xs text-pulso-muted">28 hallazgos sin decidir</span>
        </button>
      </Fila>
      <Fila rotulo="Alerta" nota="Alert">
        <div className="flex w-[420px] flex-col gap-0.5 rounded-[14px] border border-[#f0d799] bg-[#fff4e0] px-4 py-3 text-[13px] text-[#8a5000]">
          <strong className="font-semibold">Faltan 3 aulas en el marco</strong>
          <span>La base trae códigos que el marco de muestra no tiene.</span>
        </div>
      </Fila>
      <Fila rotulo="Estado vacío" nota="EstadoVacio">
        <div className="flex w-[420px] flex-col items-center gap-1 rounded-[14px] border border-dashed border-black/[0.12] px-4 py-6 text-center">
          <span className="text-[13px] font-semibold">Sin hallazgos</span>
          <span className="text-xs text-pulso-muted">La base cumple todas las reglas activas.</span>
        </div>
      </Fila>
    </Seccion>
  )
}
