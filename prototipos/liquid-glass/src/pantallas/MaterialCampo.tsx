import { ArrowLeft01Icon, ArrowRight01Icon, Link01Icon, RefreshIcon, Search01Icon, SentIcon, Download04Icon } from '@hugeicons/core-free-icons'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { FACULTADES } from '../datos'
import type { Kit } from '../kits'
import { PLAN, PLANTILLAS, TIPOS_DE_FICHA } from './datosMaterial'

const SECCIONES = [
  { value: 'origen', label: 'Origen', pestanas: [{ value: 'fuente', label: 'Origen de la lista' }, { value: 'cursos', label: 'Cursos-horario' }] },
  { value: 'accesos', label: 'Accesos', pestanas: [{ value: 'canales', label: 'Canales' }, { value: 'vinculacion', label: 'Vinculación' }] },
  { value: 'material', label: 'Material', pestanas: [{ value: 'tipos', label: 'Tipos de ficha' }, { value: 'editor', label: 'Editor' }] },
  { value: 'revision', label: 'Revisión', pestanas: [{ value: 'fichas', label: 'Fichas del lote' }, { value: 'paquetes', label: 'Paquetes' }] },
  { value: 'entrega', label: 'Entrega', pestanas: [{ value: 'plantillas', label: 'Plantillas del equipo' }, { value: 'traspaso', label: 'Traspaso a Monitoreo' }] },
]

const TONO = {
  bien: 'bg-pulso-exito-bg text-pulso-exito',
  aviso: 'bg-pulso-aviso-bg text-pulso-aviso',
  neutro: 'bg-black/[0.05] text-pulso-muted',
  info: 'bg-[#e8effa] text-[#1d4f91]',
}
function Chip({ tono, children }: { tono: keyof typeof TONO; children: string }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ${TONO[tono]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}

const TH = 'sticky top-0 z-10 border-b border-black/[0.06] bg-white px-3 py-2.5 text-left font-semibold text-pulso-muted'
const TD = 'border-b border-black/[0.05] px-3 py-2'

function Cifra({ kit, rotulo, valor }: { kit: Kit; rotulo: string; valor: string }) {
  return (
    <div className={`flex flex-col gap-1 ${kit.panel} px-4 py-3`}>
      <span className="text-xs text-pulso-muted">{rotulo}</span>
      <strong className="text-[20px] font-semibold tabular-nums">{valor}</strong>
    </div>
  )
}

/** Material de campo en modo aulas: las cinco secciones con sus pestañas, escrito una vez para los dos estilos. */
export function MaterialCampo({ kit }: { kit: Kit }) {
  const avisar = kit.useAvisar()
  const [seccion, setSeccion] = useState('origen')
  const [pestanas, setPestanas] = useState<Record<string, string>>({ origen: 'fuente', accesos: 'canales', material: 'tipos', revision: 'paquetes', entrega: 'traspaso' })
  const pestana = pestanas[seccion]
  const actual = SECCIONES.find((s) => s.value === seccion)!
  const [ranura, setRanura] = useState<HTMLDivElement | null>(null)
  const irA = (s: string, p: string) => {
    setSeccion(s)
    setPestanas((x) => ({ ...x, [s]: p }))
  }

  return (
    <div className="grid h-full grid-rows-[auto_auto_minmax(0,1fr)]" style={{ background: kit.fondo }}>
      <header className={`flex h-14 items-center gap-3 px-5 ${kit.nombre === 'actual' ? 'border-b border-pulso-border bg-white' : ''}`}>
        <div className="flex items-center gap-2 pr-4">
          <span aria-hidden className="size-2.5 rounded-full bg-[#4f752c]" />
          <span className="text-[15px] font-semibold">Material de campo</span>
          <span className="text-[13px] text-pulso-muted">Campo en aulas</span>
        </div>
        <div className="mx-auto">
          <kit.Pestanas rotulo="Secciones de Material de campo" valor={seccion} opciones={SECCIONES} onCambio={setSeccion} />
        </div>
        <Chip tono="bien">Al día con la fuente</Chip>
      </header>

      <div className="flex min-h-14 items-center gap-3 px-5 py-3">
        <kit.Pestanas chico rotulo={`Pestañas de ${actual.label}`} valor={pestana} opciones={actual.pestanas} onCambio={(v) => setPestanas((p) => ({ ...p, [seccion]: v }))} />
        {/* Las acciones de la pestaña viven en esta misma fila (se montan aquí con un portal). */}
        <div ref={setRanura} className="ml-auto flex items-center gap-2" />
      </div>

      <Ranura.Provider value={ranura}>
      <main className="min-h-0 overflow-auto px-5 pb-5">
        {pestana === 'fuente' && <Fuente kit={kit} avisar={avisar} />}
        {pestana === 'cursos' && <Cursos kit={kit} />}
        {pestana === 'canales' && <Canales kit={kit} avisar={avisar} />}
        {pestana === 'vinculacion' && <Vinculacion kit={kit} />}
        {pestana === 'tipos' && <Tipos kit={kit} avisar={avisar} irA={irA} />}
        {pestana === 'editor' && <Editor kit={kit} />}
        {pestana === 'fichas' && <Fichas kit={kit} />}
        {pestana === 'paquetes' && <Paquetes kit={kit} avisar={avisar} />}
        {pestana === 'plantillas' && <Plantillas kit={kit} avisar={avisar} />}
        {pestana === 'traspaso' && <Traspaso kit={kit} avisar={avisar} />}
      </main>
      </Ranura.Provider>
    </div>
  )
}

type Props = { kit: Kit; avisar: (t: string, d?: string) => void }

const Ranura = createContext<HTMLElement | null>(null)

/** Acciones de la pestaña: se dibujan a la derecha de las pestañas, no dentro del contenido. */
function Acciones({ children }: { children: ReactNode }) {
  const destino = useContext(Ranura)
  return destino ? createPortal(children, destino) : null
}

function Fuente({ kit, avisar }: Props) {
  const [origen, setOrigen] = useState('sheets')
  const titulares = PLAN.filter((a) => a.rol === 'Titular').length
  return (
    <div className="flex h-full flex-col gap-3">
      <div className={`flex items-end gap-3 ${kit.panel} p-4`}>
        <kit.Lista
          rotulo="De dónde salen las aulas"
          ancho="ancho"
          valor={origen}
          onCambio={setOrigen}
          opciones={[{ value: 'sheets', label: 'Sheets del estudio' }, { value: 'excel', label: 'Excel subido' }, { value: 'calculo', label: 'Selección del plan (Cálculo de muestra)' }]}
        />
        <div className="flex flex-col gap-0.5 pb-1 text-[13px]">
          <span className="text-pulso-muted">Última lectura</span>
          <span>Hoy, 08:42</span>
        </div>
      </div>
      <Acciones>
        <kit.Boton icono={RefreshIcon} onClick={() => avisar('Lista leída otra vez', `${PLAN.length} aulas, sin cambios`)}>Volver a leer</kit.Boton>
      </Acciones>
      <div className="grid grid-cols-4 gap-3">
        <Cifra kit={kit} rotulo="Aulas" valor={String(PLAN.length)} />
        <Cifra kit={kit} rotulo="Titulares" valor={String(titulares)} />
        <Cifra kit={kit} rotulo="Reemplazos" valor={String(PLAN.length - titulares)} />
        <Cifra kit={kit} rotulo="Sin código" valor="0" />
      </div>
      <div className={`min-h-0 flex-1 overflow-auto ${kit.panel} px-2`}>
        <table className="w-full border-collapse text-[13px]">
          <thead><tr>{['Código', 'Facultad', 'Curso', 'Docente', 'Rol'].map((c) => <th key={c} className={TH}>{c}</th>)}</tr></thead>
          <tbody>
            {PLAN.map((a) => (
              <tr key={a.codigo} className="hover:bg-black/[0.02]">
                <td className={`${TD} tabular-nums`}>{a.codigo}</td>
                <td className={TD}>{a.facultad}</td>
                <td className={TD}>{a.curso}</td>
                <td className={TD}>{a.docente}</td>
                <td className={TD}><Chip tono={a.rol === 'Titular' ? 'info' : 'neutro'}>{a.rol}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Cursos({ kit }: { kit: Kit }) {
  const [facultad, setFacultad] = useState('todas')
  const filas = PLAN.filter((a) => facultad === 'todas' || a.facultad === facultad)
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-end gap-3">
        <kit.Lista rotulo="Facultad" valor={facultad} onCambio={setFacultad} opciones={[{ value: 'todas', label: 'Todas' }, ...FACULTADES.map((f) => ({ value: f, label: f }))]} />
        <span className="ml-auto pb-1.5 text-[13px] text-pulso-muted">{filas.length} cursos</span>
      </div>
      <div className={`min-h-0 flex-1 overflow-auto ${kit.panel} px-2`}>
        <table className="w-full border-collapse text-[13px]">
          <thead><tr>{['Código', 'Curso', 'Docente', 'Día', 'Franja'].map((c) => <th key={c} className={TH}>{c}</th>)}</tr></thead>
          <tbody>
            {filas.map((a) => (
              <tr key={a.codigo} className="hover:bg-black/[0.02]">
                <td className={`${TD} tabular-nums`}>{a.codigo}</td>
                <td className={TD}>{a.curso}</td>
                <td className={TD}>{a.docente}</td>
                <td className={TD}>{a.dia}</td>
                <td className={`${TD} tabular-nums`}>{a.franja}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Canales({ kit, avisar }: Props) {
  const [qr, setQr] = useState(true)
  const [corto, setCorto] = useState(true)
  const [correo, setCorreo] = useState(false)
  const conEnlace = PLAN.filter((a) => a.enlace).length
  return (
    <div className="grid h-full grid-cols-[320px_minmax(0,1fr)] gap-3">
      <div className={`flex flex-col gap-4 ${kit.panel} p-5`}>
        <span className="text-[13px] font-semibold">Canales de acceso</span>
        <kit.Interruptor rotulo="Código QR en la ficha" activo={qr} onCambio={setQr} />
        <kit.Interruptor rotulo="Enlace corto impreso" activo={corto} onCambio={setCorto} />
        <kit.Interruptor rotulo="Correo al docente" activo={correo} onCambio={setCorreo} />
        <div className="mt-auto flex flex-col gap-1 text-[13px]">
          <span className="text-pulso-muted">Aulas con enlace</span>
          <strong className="text-[20px] font-semibold tabular-nums">{conEnlace} de {PLAN.length}</strong>
        </div>
        <Acciones>
          <kit.Boton icono={Link01Icon} onClick={() => avisar('Enlace probado', 'pul.so/au-201 abre el formulario')}>Probar el enlace</kit.Boton>
        </Acciones>
      </div>
      <div className={`min-h-0 overflow-auto ${kit.panel} px-2`}>
        <table className="w-full border-collapse text-[13px]">
          <thead><tr>{['Código', 'Curso', 'Enlace', 'Estado'].map((c) => <th key={c} className={TH}>{c}</th>)}</tr></thead>
          <tbody>
            {PLAN.map((a) => (
              <tr key={a.codigo} className="hover:bg-black/[0.02]">
                <td className={`${TD} tabular-nums`}>{a.codigo}</td>
                <td className={TD}>{a.curso}</td>
                <td className={`${TD} text-pulso-muted`}>{a.enlace ? `pul.so/${a.codigo.toLowerCase()}` : 'Sin enlace'}</td>
                <td className={TD}>{a.enlace ? <Chip tono="bien">Listo</Chip> : <Chip tono="aviso">Sin enlace</Chip>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Vinculacion({ kit }: { kit: Kit }) {
  const [busqueda, setBusqueda] = useState('')
  const filas = useMemo(() => PLAN.filter((a) => `${a.codigo} ${a.curso} ${a.docente}`.toLowerCase().includes(busqueda.toLowerCase())), [busqueda])
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center gap-3">
        <kit.Campo placeholder="Buscar aula, curso o docente" icono={Search01Icon} valor={busqueda} onCambio={setBusqueda} />
        <span className="ml-auto text-[13px] text-pulso-muted">{filas.length === 1 ? '1 aula' : `${filas.length} aulas`}</span>
      </div>
      <div className={`min-h-0 flex-1 overflow-auto ${kit.panel} px-2`}>
        <table className="w-full border-collapse text-[13px]">
          <thead><tr>{['Código', 'Curso', 'Docente', 'Recopilador', 'Estado'].map((c) => <th key={c} className={TH}>{c}</th>)}</tr></thead>
          <tbody>
            {filas.map((a) => (
              <tr key={a.codigo} className="hover:bg-black/[0.02]">
                <td className={`${TD} tabular-nums`}>{a.codigo}</td>
                <td className={TD}>{a.curso}</td>
                <td className={TD}>{a.docente}</td>
                <td className={TD}>{a.recopilador ?? <span className="text-pulso-muted">Sin asignar</span>}</td>
                <td className={TD}>{a.recopilador ? <Chip tono="bien">Vinculada</Chip> : <Chip tono="aviso">Sin vincular</Chip>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Tipos({ kit, avisar, irA }: Props & { irA: (s: string, p: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {TIPOS_DE_FICHA.map((t) => (
        <div key={t.id} className={`flex flex-col gap-3 ${kit.panel} p-5`}>
          <div className="mx-auto h-52 w-40 rounded-lg border border-dashed border-black/[0.12] bg-[#fafbfc] p-4">
            <div className="flex h-full flex-col gap-2">
              <span className="h-2.5 w-1/2 rounded bg-black/[0.08]" />
              <span className="h-2 w-3/4 rounded bg-black/[0.05]" />
              <span className="mt-auto size-12 self-center rounded bg-[repeating-linear-gradient(45deg,#17212f_0_3px,transparent_3px_6px)] opacity-70" />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <strong className="text-[14px] font-semibold">{t.nombre}</strong>
            <Chip tono="neutro">{t.fichas === 1 ? '1 ficha' : `${t.fichas} fichas`}</Chip>
          </div>
          <span className="text-[13px] text-pulso-muted">{t.descripcion}</span>
          <div className="flex gap-2">
            <kit.Boton onClick={() => irA('material', 'editor')}>Editar</kit.Boton>
            <kit.Boton onClick={() => avisar('Ficha de prueba generada', `${t.nombre}, PDF de 1 página`)}>Ficha de prueba</kit.Boton>
          </div>
        </div>
      ))}
    </div>
  )
}

function Editor({ kit }: { kit: Kit }) {
  const [tamano, setTamano] = useState('a4')
  const [letras, setLetras] = useState('normal')
  const [qr, setQr] = useState(true)
  const [docente, setDocente] = useState(true)
  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_320px] gap-3">
      <div className={`grid place-items-center ${kit.panel} !bg-[#f7f8fa] p-6`}>
        <div className={`flex flex-col gap-3 rounded-md border border-black/[0.08] bg-white p-8 shadow-[0_6px_18px_rgba(0,36,87,0.06)] ${tamano === 'a4' ? 'aspect-[210/297] h-[460px]' : 'aspect-[216/279] h-[440px]'}`}>
          <strong className={letras === 'grande' ? 'text-[20px]' : 'text-[16px]'}>Encuesta de acreditación 2026-II</strong>
          <span className="text-[13px]">AU-204, Anatomía</span>
          {docente ? <span className="text-[13px] text-pulso-muted">Docente: L. Huamán</span> : null}
          <span className="text-[13px] text-pulso-muted">Martes, 10:00 a 12:00</span>
          {qr ? <span className="mt-auto size-28 self-center rounded bg-[repeating-linear-gradient(45deg,#17212f_0_4px,transparent_4px_8px)] opacity-80" /> : null}
          <span className="self-center text-xs text-pulso-muted">pul.so/au-204</span>
        </div>
      </div>
      <div className={`flex flex-col gap-4 ${kit.panel} p-5`}>
        <span className="text-[13px] font-semibold">Ficha de aula</span>
        <kit.Lista rotulo="Tamaño de hoja" valor={tamano} onCambio={setTamano} opciones={[{ value: 'a4', label: 'A4' }, { value: 'carta', label: 'Carta' }]} />
        <kit.Lista rotulo="Letras" valor={letras} onCambio={setLetras} opciones={[{ value: 'normal', label: 'Normal' }, { value: 'grande', label: 'Grande' }]} />
        <kit.Interruptor rotulo="Código QR" activo={qr} onCambio={setQr} />
        <kit.Interruptor rotulo="Nombre del docente" activo={docente} onCambio={setDocente} />
      </div>
    </div>
  )
}

function Fichas({ kit }: { kit: Kit }) {
  const [i, setI] = useState(0)
  const a = PLAN[i]
  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_320px] gap-3">
      <div className={`flex flex-col items-center justify-center gap-4 ${kit.panel} !bg-[#f7f8fa] p-6`}>
        <div className="flex aspect-[210/297] h-[440px] flex-col gap-3 rounded-md border border-black/[0.08] bg-white p-8 shadow-[0_6px_18px_rgba(0,36,87,0.06)]">
          <strong className="text-[16px]">Encuesta de acreditación 2026-II</strong>
          <span className="text-[13px]">{a.codigo}, {a.curso}</span>
          <span className="text-[13px] text-pulso-muted">Docente: {a.docente}</span>
          <span className="text-[13px] text-pulso-muted">{a.dia}, {a.franja}</span>
          <span className="mt-auto size-28 self-center rounded bg-[repeating-linear-gradient(45deg,#17212f_0_4px,transparent_4px_8px)] opacity-80" />
        </div>
        <div className="flex items-center gap-3">
          <kit.Boton tipo="icono" rotulo="Ficha anterior" icono={ArrowLeft01Icon} disabled={i === 0} onClick={() => setI(i - 1)} />
          <span className="text-[13px] tabular-nums text-pulso-muted">Ficha {i + 1} de {PLAN.length}</span>
          <kit.Boton tipo="icono" rotulo="Ficha siguiente" icono={ArrowRight01Icon} disabled={i === PLAN.length - 1} onClick={() => setI(i + 1)} />
        </div>
      </div>
      <div className={`flex min-h-0 flex-col ${kit.panel}`}>
        <span className="border-b border-black/[0.06] px-4 py-3 text-[13px] font-semibold">Fichas del lote</span>
        <div className="min-h-0 overflow-auto p-1">
          {PLAN.map((x, j) => (
            <button key={x.codigo} onClick={() => setI(j)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] ${j === i ? 'bg-black/[0.05] font-medium' : 'hover:bg-black/[0.03]'}`}>
              <span>{x.codigo}, {x.curso}</span>
              <span className="text-xs text-pulso-muted">{x.rol}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Paquetes({ kit, avisar }: Props) {
  const [preparados, setPreparados] = useState<string[]>(['Ingeniería', 'Medicina'])
  const [elegida, setElegida] = useState('Ingeniería')
  const listo = preparados.includes(elegida)
  return (
    <div className="flex flex-col gap-3">
      <Acciones>
        <kit.Boton icono={Download04Icon} disabled={!listo} onClick={() => avisar(`Paquete de ${elegida} descargado`, 'PDF con fichas y recibo')}>Descargar paquete</kit.Boton>
        <kit.Confirmar
          disparador="Preparar todos"
          principal
          titulo="¿Preparar los paquetes de todas las facultades?"
          descripcion="Se arma un PDF por facultad con sus fichas y su recibo. Los ya preparados se rehacen."
          accion="Preparar"
          onAccion={() => {
            setPreparados(FACULTADES)
            avisar('Paquetes preparados', `${FACULTADES.length} PDF, ${PLAN.length} fichas`)
          }}
        />
      </Acciones>
      <div className={`${kit.panel} px-2`}>
        <table className="w-full border-collapse text-[13px]">
          <thead><tr>{['Facultad', 'Aulas', 'Fichas', 'Recibo', 'Estado'].map((c) => <th key={c} className={TH}>{c}</th>)}</tr></thead>
          <tbody>
            {FACULTADES.map((f) => {
              const aulas = PLAN.filter((a) => a.facultad === f).length
              const hecho = preparados.includes(f)
              return (
                <tr key={f} onClick={() => setElegida(f)} className={`cursor-pointer ${f === elegida ? 'bg-black/[0.04]' : 'hover:bg-black/[0.02]'}`}>
                  <td className={TD}>{f}</td>
                  <td className={`${TD} tabular-nums`}>{aulas}</td>
                  <td className={`${TD} tabular-nums`}>{aulas + 1}</td>
                  <td className={TD}>{hecho ? 'Incluido' : <span className="text-pulso-muted">Sin recibo</span>}</td>
                  <td className={TD}>{hecho ? <Chip tono="bien">Preparado</Chip> : <Chip tono="neutro">Sin preparar</Chip>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <span className="px-1 text-[13px] text-pulso-muted">{preparados.length} de {FACULTADES.length} paquetes preparados. Cada paquete lleva una ficha por aula y el recibo de la facultad.</span>
    </div>
  )
}

function Plantillas({ kit, avisar }: Props) {
  const [incluidas, setIncluidas] = useState<Record<string, boolean>>({ plan: true, disp: true, accesos: true, recibo: false })
  const hojas = Object.values(incluidas).filter(Boolean).length
  return (
    <div className="flex flex-col gap-3">
      <Acciones>
        <kit.Boton tipo="principal" icono={Download04Icon} disabled={hojas === 0} onClick={() => avisar('Libro del equipo exportado', `${hojas} hojas, XLSX`)}>Exportar libro del equipo</kit.Boton>
      </Acciones>
      <div className={`${kit.panel} px-2`}>
        <table className="w-full border-collapse text-[13px]">
          <thead><tr>{['Plantilla', 'Hoja', 'Filas', 'En el libro'].map((c) => <th key={c} className={TH}>{c}</th>)}</tr></thead>
          <tbody>
            {PLANTILLAS.map((p) => (
              <tr key={p.id} className="hover:bg-black/[0.02]">
                <td className={`${TD} font-medium`}>{p.nombre}</td>
                <td className={TD}>{p.hoja}</td>
                <td className={`${TD} tabular-nums`}>{p.filas}</td>
                <td className={TD}><kit.Interruptor oculto rotulo={`Incluir ${p.nombre}`} activo={incluidas[p.id]} onCambio={(v) => setIncluidas((x) => ({ ...x, [p.id]: v }))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span className="px-1 text-[13px] text-pulso-muted">{hojas === 1 ? '1 hoja' : `${hojas} hojas`} en el libro del equipo.</span>
    </div>
  )
}

function Traspaso({ kit, avisar }: Props) {
  const [entregado, setEntregado] = useState(false)
  const pasos = ['Origen', 'Accesos', 'Material', 'Revisión', 'Entrega']
  const conEnlace = PLAN.filter((a) => a.enlace).length
  const vinculadas = PLAN.filter((a) => a.recopilador).length
  return (
    <div className="flex flex-col gap-3">
      <Acciones>
        {entregado ? (
          <Chip tono="bien">Entregado</Chip>
        ) : (
          <kit.Confirmar
            disparador="Entregar a Monitoreo"
            principal
            icono={SentIcon}
            titulo="¿Entregar las aulas a Monitoreo?"
            descripcion="Monitoreo empieza a contar encuestas por aula. Puedes volver a entregar si cambia la lista."
            accion="Entregar"
            onAccion={() => {
              setEntregado(true)
              avisar('Entregado a Monitoreo', `${PLAN.length} aulas`)
            }}
          />
        )}
      </Acciones>
      <div className={`flex flex-col gap-5 ${kit.panel} p-5`}>
        <div className="flex items-center gap-3">
          {pasos.map((p, i) => {
            const hecho = i < 4 || entregado
            return (
              <div key={p} className="flex items-center gap-2">
                <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${hecho ? 'bg-[#4f752c] text-white' : 'border-2 border-[#4f752c] text-[#4f752c]'}`}>{i + 1}</span>
                <span className={`text-[13px] ${hecho ? '' : 'font-semibold'}`}>{p}</span>
                {i < pasos.length - 1 ? <span aria-hidden className="h-px w-8 bg-black/[0.12]" /> : null}
              </div>
            )
          })}
        </div>
        <div className="flex flex-col gap-1">
          <strong className="text-[14px] font-semibold">{entregado ? 'Entregado a Monitoreo' : 'Aún no se entrega a Monitoreo'}</strong>
          <span className="text-[13px] text-pulso-muted">{entregado ? 'Monitoreo ya muestra el avance por aula.' : 'Monitoreo recibe esto:'}</span>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {[
            ['Aulas', String(PLAN.length)],
            ['Meta por aula', '25 encuestas'],
            ['Con enlace', `${conEnlace} de ${PLAN.length}`],
            ['Con recopilador', `${vinculadas} de ${PLAN.length}`],
          ].map(([r, v]) => (
            <div key={r} className="flex flex-col gap-1 rounded-[10px] bg-black/[0.03] px-4 py-3">
              <span className="text-xs text-pulso-muted">{r}</span>
              <strong className="text-[16px] font-semibold tabular-nums">{v}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
