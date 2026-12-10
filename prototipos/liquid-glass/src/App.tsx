import { useEffect, useState } from 'react'

import { GlassToaster } from '@/components/liquid-glass/glass-toast'

import { ProveedorAvisos } from './actual/ui'
import { KIT_ACTUAL, KIT_VIDRIO } from './kits'
import { CatalogoActual } from './pantallas/CatalogoActual'
import { CatalogoVidrio } from './pantallas/CatalogoVidrio'
import { MaterialCampo } from './pantallas/MaterialCampo'
import { MonitoreoActual } from './pantallas/MonitoreoActual'
import { MonitoreoVidrio, OPTICA_SUAVE } from './pantallas/MonitoreoVidrio'
import { ValidacionActual } from './pantallas/ValidacionActual'
import { ValidacionVidrio } from './pantallas/ValidacionVidrio'

type Pantalla = 'monitoreo' | 'validacion' | 'material' | 'catalogo'
type Estilo = 'vidrio' | 'actual'

/** La dirección vive en el hash (#validacion-actual) para poder enlazar cada combinación. */
function leerHash(): { pantalla: Pantalla; estilo: Estilo } {
  const [p, e] = window.location.hash.replace('#', '').split('-')
  return { pantalla: p === 'validacion' || p === 'catalogo' || p === 'material' ? p : 'monitoreo', estilo: e === 'actual' ? 'actual' : 'vidrio' }
}

const PANTALLAS = {
  monitoreo: { vidrio: <MonitoreoVidrio />, actual: <MonitoreoActual /> },
  validacion: { vidrio: <ValidacionVidrio />, actual: <ValidacionActual /> },
  material: { vidrio: <MaterialCampo kit={KIT_VIDRIO} />, actual: <MaterialCampo kit={KIT_ACTUAL} /> },
  catalogo: { vidrio: <CatalogoVidrio />, actual: <CatalogoActual /> },
}

export default function App() {
  const [{ pantalla, estilo }, setVista] = useState(leerHash)
  useEffect(() => {
    const alCambiar = () => setVista(leerHash())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  const ir = (p: Pantalla, e: Estilo) => {
    window.location.hash = `${p}-${e}`
  }

  return (
    <ProveedorAvisos>
      <div className="grid h-dvh grid-rows-[minmax(0,1fr)_44px]">
        <main className="min-h-0" key={`${pantalla}-${estilo}`}>
          {PANTALLAS[pantalla][estilo]}
        </main>
        {/* Barra de la prueba, fuera de la pantalla que se compara. */}
        <nav aria-label="Prueba" className="flex items-center gap-6 border-t border-pulso-border bg-white px-5 text-[13px]">
          <span className="font-semibold">Prueba de vidrio</span>
          <Opciones rotulo="Pantalla" valor={pantalla} opciones={[['monitoreo', 'Monitoreo'], ['validacion', 'Validación'], ['material', 'Material de campo'], ['catalogo', 'Componentes']]} onCambio={(p) => ir(p, estilo)} />
          <Opciones rotulo="Estilo" valor={estilo} opciones={[['vidrio', 'Vidrio'], ['actual', 'Actual']]} onCambio={(e) => ir(pantalla, e)} />
          <span className="ml-auto text-pulso-muted">Datos inventados</span>
        </nav>
      </div>
      {estilo === 'vidrio' ? <GlassToaster optics={OPTICA_SUAVE} side="bottom" align="end" title="Avisos" labels={{ less: 'Mostrar menos', clear: 'Limpiar' }} /> : null}
    </ProveedorAvisos>
  )
}

function Opciones<T extends string>({ rotulo, valor, opciones, onCambio }: { rotulo: string; valor: T; opciones: [T, string][]; onCambio: (v: T) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-pulso-muted">{rotulo}</span>
      {opciones.map(([v, l]) => (
        <button
          key={v}
          onClick={() => onCambio(v)}
          aria-pressed={v === valor}
          className={`h-7 rounded-md px-2.5 ${v === valor ? 'bg-pulso-text font-semibold text-white' : 'text-pulso-text hover:bg-black/[0.05]'}`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
