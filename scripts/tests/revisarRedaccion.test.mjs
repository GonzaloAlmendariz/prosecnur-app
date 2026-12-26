import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import { lineasAnadidas, revisarLineas, revisarTexto } from '../revisar-redaccion.mjs'

const reglas = (archivo, texto) => revisarTexto(archivo, texto).map((h) => h.regla)

test('marca comillas angulares en prosa y en código', () => {
  assert.deepEqual(reglas('nota.md', 'El rótulo «Entrega» cambia.'), ['comillas-angulares'])
  assert.deepEqual(reglas('Vista.tsx', '// un comentario con «comillas»'), ['comillas-angulares'])
})

test('el punto medio y la raya cuentan en texto visible, no en comentarios de código', () => {
  assert.deepEqual(reglas('Vista.tsx', '<span>Aulas · Docentes</span>'), ['punto-medio'])
  assert.deepEqual(reglas('motor.R', 'titulo <- "Avance — semana 2"'), ['raya'])
  assert.deepEqual(reglas('Vista.tsx', '// ancho · alto, medido el 4 nov — ver ADR'), [])
  assert.deepEqual(reglas('motor.R', '# base · foco — no llega a la UI'), [])
})

test('en prosa el punto medio se marca siempre', () => {
  assert.deepEqual(reglas('correo.md', 'Lunes · Martes'), ['punto-medio'])
})

test('marca las fórmulas cliché corregidas', () => {
  assert.deepEqual(reglas('a.md', 'Lo que hiciste bien'), ['cliche'])
  assert.deepEqual(reglas('a.md', 'La base sale lista para el análisis'), ['cliche'])
  assert.deepEqual(reglas('a.md', 'No es un reporte, es una conversación'), ['cliche'])
})

test('marca la concordancia con 1 y la plataforma supuesta', () => {
  assert.deepEqual(reglas('Vista.tsx', 'const t = "1 aulas sin aplicador"'), ['concordancia'])
  assert.deepEqual(reglas('Vista.tsx', 'const t = "Reportado en Kobo"'), ['plataforma-supuesta'])
})

test('un texto conforme no produce hallazgos', () => {
  const texto = ['Condiciones de apertura', 'const t = "421 (52.6 %) de las aulas"', 'El rótulo "Entrega" cambia.'].join('\n')
  assert.deepEqual(reglas('Vista.tsx', texto), [])
})

test('lineasAnadidas conserva el número de línea del archivo nuevo y descarta lo borrado', () => {
  const diff = [
    'diff --git a/x.md b/x.md',
    '--- a/x.md',
    '+++ b/x.md',
    '@@ -3,0 +4,2 @@',
    '+primera',
    '+segunda',
    '@@ -9 +11 @@',
    '-vieja',
    '+nueva',
    '--- a/borrado.md',
    '+++ /dev/null',
    '@@ -1 +0,0 @@',
    '-adiós',
  ].join('\n')
  const mapa = lineasAnadidas(diff)
  assert.deepEqual([...mapa.keys()], ['x.md'])
  assert.deepEqual(mapa.get('x.md'), [
    { numero: 4, texto: 'primera' },
    { numero: 5, texto: 'segunda' },
    { numero: 11, texto: 'nueva' },
  ])
})

test('un rótulo que empieza con "Qué …" es paráfrasis; una pregunta con signo de apertura, no', () => {
  const marcar = (t) => revisarTexto('Panel.tsx', t).filter((h) => h.regla === 'rotulo-que').length
  assert.equal(marcar('        etiqueta="Qué patrón se busca en la batería"'), 1)
  assert.equal(marcar('      <h3>Qué quieres revisar</h3>'), 1)
  assert.equal(marcar('      <h3>Reglas por revisar</h3>'), 0)
  assert.equal(marcar('      titulo="¿Qué base quieres usar?"'), 0)
  assert.equal(marcar('  // "Qué quieres revisar" del prototipo'), 0)
})

test('un rótulo que empieza con "Se" y un verbo es paráfrasis: se nombra con el sustantivo de la operación', () => {
  assert.deepEqual(reglas('Vista.tsx', '<span>{"Se parte"}</span>'), ['rotulo-se-verbo'])
  assert.deepEqual(reglas('Vista.tsx', 'const n = "Se divide sola"'), ['rotulo-se-verbo'])
  assert.deepEqual(reglas('Vista.tsx', 'const n = "División"'), [])
  assert.deepEqual(reglas('Vista.tsx', '// Se parte la barra en su sitio'), [])
})

// Gonzalo, 2026-12-03: "Así queda" como rótulo de una previa es AI slop; se llama "Vista previa".
test('marca "Así queda" y sus variantes como rótulo, y deja pasar "Vista previa"', () => {
  assert.deepEqual(reglas('Previa.tsx', '<span className="eyebrow">Así queda</span>'), ['rotulo-asi-queda'])
  assert.deepEqual(reglas('Previa.tsx', '<PanelCard title="Así lo verá en el teléfono" />'), ['rotulo-asi-queda'])
  assert.deepEqual(reglas('Previa.tsx', '<span className="eyebrow">Vista previa</span>'), [])
})

// Gonzalo, 2026-12-03: columnas "Así no" y "Así sí" son AI slop; se rotulan "Incorrecto" y "Correcto".
test('marca "Así no" y "Así sí" como rótulo, y deja pasar "Correcto" y una frase con "así"', () => {
  assert.deepEqual(reglas('Errores.tsx', '<b className="mal">Así no</b>'), ['rotulo-asi-si-no'])
  assert.deepEqual(reglas('Errores.tsx', '<b className="ok">Así sí</b>'), ['rotulo-asi-si-no'])
  assert.deepEqual(reglas('Errores.tsx', '<b className="ok">Correcto</b>'), [])
  assert.deepEqual(reglas('Errores.tsx', '<p>Así no se escribe una condición</p>'), [])
})

// Gonzalo, 2026-12-03: "Así se lee la lógica", "Cómo se escribe la lógica" y "tal como irán al papel" son AI slop.
test('marca "Así se lee", los rótulos "Cómo se …" y el relleno "tal como irá", y deja pasar los nombres', () => {
  assert.deepEqual(reglas('Logica.tsx', '<Tarjeta titulo="Así se lee la lógica" />'), ['rotulo-asi-queda'])
  assert.deepEqual(reglas('Logica.tsx', '<Tarjeta titulo="Cómo se escribe la lógica" />'), ['rotulo-como-se'])
  assert.deepEqual(reglas('Logica.tsx', '<p>13 instrucciones, tal como irán al papel.</p>'), ['tal-como-ira'])
  assert.deepEqual(reglas('Logica.tsx', '<Tarjeta titulo="Instrucciones impresas" ayuda="13 instrucciones" />'), [])
  assert.deepEqual(reglas('Logica.tsx', '<Tarjeta titulo="Formato de la lógica" />'), [])
})

test('marca "sorteo" en texto visible, no en identificadores', () => {
  assert.deepEqual(reglas('Ficha.ts', 'diseno: "Sin sorteo: las cuotas se fijan antes del campo."'), ['sorteo'])
  assert.deepEqual(reglas('Aulas.tsx', '<span>186 cursos-horario sorteados</span>'), ['sorteo'])
  assert.deepEqual(reglas('modelo.ts', 'const sorteo = calcularSorteo(marco, "semilla")'), [])
})

test('un rótulo "las que faltan" se marca; el número con su objeto no', () => {
  assert.deepEqual(reglas('modelo.ts', 'const r = `Añadir las ${n} que faltan`'), ['las-que-faltan'])
  assert.deepEqual(reglas('modelo.ts', 'const r = "Añadir la que falta"'), ['las-que-faltan'])
  assert.deepEqual(reglas('modelo.ts', 'const r = `Añadir ${n} preguntas`'), [])
  assert.deepEqual(reglas('modelo.ts', '// añade de una vez las que faltan'), [])
})

// Gonzalo, 2026-12-20: "Con Exportar, arriba, salen…" suena a redacción; la UI no indica dónde está un control.
test('marca las indicaciones al usuario y deja pasar la forma impersonal', () => {
  assert.deepEqual(reglas('Salida.tsx', 'const t = "Con Exportar, arriba, salen las 20 láminas."'), ['ui-indicacion'])
  assert.deepEqual(reglas('Bloque.tsx', 'const t = "Elige en el panel la pregunta."'), ['ui-indicacion'])
  assert.deepEqual(reglas('Galeria.tsx', 'const t = "Haz clic en la opción para aplicarla."'), ['ui-indicacion'])
  assert.deepEqual(reglas('Bloque.tsx', 'const t = "La pregunta se elige en el panel."'), [])
  assert.deepEqual(reglas('Dialogo.tsx', '<h4>Así lo leerá el cliente</h4>'), ['rotulo-asi-queda'])
})

// Correcciones de Gonzalo repetidas entre julio y diciembre de 2026 que la revisión no detectaba.
test('marca el punto y coma en texto visible, no el de la sintaxis, el CSS ni las entidades', () => {
  assert.deepEqual(reglas('informe.md', 'Se corrige el azar; hay varias pruebas.'), ['punto-y-coma'])
  assert.deepEqual(reglas('Nota.tsx', 'const t = "Azul, hora 1; terracota, hora 2."'), ['punto-y-coma'])
  assert.deepEqual(reglas('Nota.tsx', '<p>Faltan datos; revisa la base</p>'), ['punto-y-coma'])
  assert.deepEqual(reglas('Nota.tsx', '<p>Faltan datos: carga la base; revisa el instrumento.</p>'), ['punto-y-coma'])
  assert.deepEqual(reglas('modelo.ts', 'const a = "Aula"; const b = "Docente"; let c = f(a); return c'), [])
  assert.deepEqual(reglas('modelo.ts', 'const s = "color: red; margin: 0"'), [])
  assert.deepEqual(reglas('Nota.tsx', '<p>Aulas&nbsp; por facultad</p>'), [])
  assert.deepEqual(reglas('modelo.ts', '// primero carga; luego valida "la base"'), [])
})

test('marca comillas inglesas y emojis, y deja pasar las rectas y los signos tipográficos', () => {
  assert.deepEqual(reglas('correo.md', 'La sección “Datos” cambia.'), ['comillas-inglesas'])
  assert.deepEqual(reglas('Aviso.tsx', '<span>Listo ✅</span>'), ['emoji'])
  assert.deepEqual(reglas('Aviso.tsx', '<span>✅</span>'), ['emoji'])
  assert.deepEqual(reglas('Aviso.tsx', 'const icono = "✅"'), ['emoji'])
  assert.deepEqual(reglas('correo.md', 'La sección "Datos" cambia: 1 → 2 ✓'), [])
})

test('marca la jerga corregida en texto visible, no en identificadores', () => {
  assert.deepEqual(reglas('Avance.tsx', '<h2>Cómo vamos</h2>'), ['jerga'])
  assert.deepEqual(reglas('informe.md', 'Hay una diferencia clara entre grupos.'), ['jerga'])
  assert.deepEqual(reglas('correo.md', 'Tu opinión importa'), ['cliche'])
  assert.deepEqual(reglas('modelo.ts', "const hueco = campos['hueco'] ?? recetario"), [])
  assert.deepEqual(reglas('Panel.tsx', '<div className="hueco hueco--bool grupo">'), [])
  assert.deepEqual(reglas('Avance.tsx', '<h2>Reporte de avance</h2>'), [])
})

test('marca corrida, los términos internos y Status, salvo la columna del cliente', () => {
  assert.deepEqual(reglas('modelo.ts', 'const t = `Corrida guardada ${id}`'), ['jerga'])
  assert.deepEqual(reglas('Aviso.tsx', '<p>El backend no reconoce el identificador</p>'), ['jerga'])
  assert.deepEqual(reglas('Estados.tsx', '<h2>Vocabulario de Status</h2>'), ['status'])
  assert.deepEqual(reglas('modelo.ts', 'const t = "3 valores en la columna Status"'), [])
  assert.deepEqual(reglas('modelo.ts', 'const t = `En el intento ${corrida.sorteo}`'), [])
})

test('marca las palabras sin tilde en los avisos, no en claves ni en código', () => {
  assert.deepEqual(reglas('router.R', 'stop_api(409, "E_X", "Primero genera una seleccion de manzanas.")'), ['sin-tilde'])
  assert.deepEqual(reglas('auto-updater.cjs', 'message: `Prosecnur ${v} esta listo para instalarse.`'), ['sin-tilde'])
  assert.deepEqual(reglas('router.R', 'stop_api(409, "E_X", "Primero genera una selección de manzanas.")'), [])
  assert.deepEqual(reglas('modelo.R', 'x <- df[["codigo"]]; y <- "codigo declarado no coincide con la base"'), [])
})

// Los avisos de escritorio y del motor quedaban fuera de toda revisión de redacción.
test('los avisos de escritorio y los errores del motor llevan sus tildes', () => {
  const raiz = new URL('../../', import.meta.url)
  const leer = (carpeta, extension) => readdirSync(new URL(carpeta, raiz)).filter((f) => f.endsWith(extension)).map((f) => `${carpeta}${f}`)
  // Esos valores se escriben así: son los que acepta la petición o el nombre de un archivo.
  const literales = /\\"ultimo\\"|CAPACITACION|indice\.json/u
  const deAviso = /stop\(|stop_api\(|_skip\(|_ready\(|\bmessage\s*[=:]|\btitle\s*:|\bdetail\s*:/u
  const faltas = [...leer('desktop/', '.cjs'), ...leer('api/R/', '.R')].flatMap((archivo) => {
    const lineas = readFileSync(new URL(archivo, raiz), 'utf8').split('\n')
    const avisos = lineas.map((texto, i) => ({ numero: i + 1, texto })).filter(({ texto }) => deAviso.test(texto) && !literales.test(texto))
    return revisarLineas(archivo, avisos).filter((h) => h.regla === 'sin-tilde').map((h) => `${h.archivo}:${h.linea} ${h.fragmento}`)
  })
  assert.deepEqual(faltas, [])
})
