#!/usr/bin/env node
// Revisión mecánica de redacción (CLAUDE.md, sección Redacción).
//
// La regla de redacción existía en prosa desde el 2026-11-06 y las quejas por
// cliché siguieron: una regla que nadie ejecuta no frena el error. Este script
// lista, en el texto que se está por entregar, los caracteres y las fórmulas
// que Gonzalo ha corregido más de una vez.
//
// Uso:
//   node scripts/revisar-redaccion.mjs                 líneas añadidas del diff contra HEAD y archivos sin trackear
//   node scripts/revisar-redaccion.mjs a.md b.tsx      archivos completos
//   node scripts/revisar-redaccion.mjs --estricto ...  sale con 1 si hay hallazgos
//
// No es un gate transversal: el árbol tiene deuda histórica (cientos de puntos
// medios en api/R) y un rojo permanente no enseña nada. Revisa lo nuevo.
//
// La lista se amplía cada vez que aparece una corrección nueva. Una regla lleva
// `soloCadenas` cuando solo importa en texto que llega a una persona (literal
// entre comillas o texto JSX) y no en comentarios o código.

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const REGLAS = [
  { id: 'comillas-angulares', patron: /[«»]/u, mensaje: 'Comillas angulares: usar comillas dobles rectas.' },
  { id: 'punto-medio', patron: / · /u, soloCadenas: true, mensaje: 'Punto medio como separador: usar coma, dos puntos, paréntesis o una frase.' },
  { id: 'raya', patron: /—/u, soloCadenas: true, mensaje: 'Raya en un texto visible: reescribir con coma, dos puntos o paréntesis.' },
  { id: 'puntos-suspensivos-en-rotulo', patron: /(?:label|title|titulo|rotulo|placeholder)\s*[=:]\s*["'`][^"'`]*…/iu, mensaje: 'Puntos suspensivos en un rótulo.' },
  { id: 'cliche', patron: /\blo que (?:se hace|se muestra|se dice|hiciste bien|importa|necesitas saber|vamos a (?:armar|hacer|ver|construir)|se va a (?:armar|hacer|ver))\b/iu, mensaje: 'Fórmula cliché: nombrar el objeto con un sustantivo.' },
  { id: 'cliche', patron: /\bde lo crudo a\b|\bsale list[ao]s? para\b|\ba un clic\b|\bsin fricci[oó]n\b/iu, mensaje: 'Giro publicitario.' },
  // Gonzalo, 2026-11-12: "esas expresiones de qué algo son parte del AI slop que ya hemos corregido una multitud
  // de veces". Un título o rótulo que empieza con "Qué …" ("Qué quieres revisar", "Qué hacer", "Qué pasó") es la
  // paráfrasis de lo que hace la superficie: se nombra el objeto con un sustantivo ("Reglas por revisar",
  // "Decisión", "Cambios"). Las preguntas reales al usuario ("¿Qué base quieres usar?") llevan signo de apertura.
  { id: 'rotulo-que', patron: /["'`>]\s*Qu[eé] [a-záéíóúñ]+(?: [a-záéíóúñ]+){0,6}\s*["'`<]/u, soloCadenas: true, mensaje: 'Rótulo que empieza con "Qué …": nombrar el objeto con un sustantivo.' },
  // Gonzalo, 2026-11-24: "Se parte" como nombre de una animación. Un rótulo que cuenta lo que pasa ("Se parte",
  // "Se abre solo") se nombra con el sustantivo de la operación ("División", "Apertura").
  { id: 'rotulo-se-verbo', patron: /["'`>]\s*Se (?:parte|divide|abre|cruza|convierte|vuelve|transforma|mueve|junta|separa|arma|comprime|expande)(?: [a-záéíóúñ]+){0,3}\s*["'`<]/u, soloCadenas: true, mensaje: 'Rótulo "Se …": es la paráfrasis de lo que hace. Usar el sustantivo de la operación, por ejemplo "División".' },
  // 2026-12-04, Gonzalo: "nada de 'su duración', es simplemente Duración". Un rótulo no lleva posesivo.
  { id: 'rotulo-posesivo', patron: /["'`>]\s*Sus? [a-záéíóúñ]+(?: [a-záéíóúñ]+){0,4}\s*["'`<]/u, soloCadenas: true, mensaje: 'Rótulo con posesivo ("Su duración"): nombrar el objeto, por ejemplo "Duración".' },
  { id: 'rotulo-ver-como', patron: /["'`>]\s*Ver como [a-záéíóúñ]+/u, soloCadenas: true, mensaje: 'Rótulo "Ver como …": es la paráfrasis de lo que hace. Usar el nombre del objeto, por ejemplo "Vista previa".' },
  // Gonzalo, 2026-12-03: "decir 'Así queda' no solo es de mal gusto, es signo de AI slop". La previa de un
  // documento se llama "Vista previa"; tampoco "Así se verá", "Así lo verá" ni "Así se ve".
  { id: 'rotulo-asi-queda', patron: /(?:^|["'`>])\s*As[ií] (?:queda|quedar[aá]|se ve|se ver[aá]|lo ver[aá]|lo leer[aá]|pasan|luce|se lee)(?!\p{L})/u, soloCadenas: true, mensaje: 'Rótulo "Así queda": nombrar el objeto, por ejemplo "Vista previa".' },
  // Gonzalo, 2026-12-20: "Con Exportar, arriba, salen…" suena a redacción. La UI no da indicaciones de dónde está un
  // control ni le habla al usuario de tú: nombra el dato ("Saldrán las 20 láminas") o usa la forma impersonal.
  { id: 'ui-indicacion', patron: /(?:^|["'`>])\s*(?:Con [A-ZÁÉÍÓÚ]\p{L}+, (?:arriba|abajo)|Haz clic|Pulsa |Toca |Elige en el panel|Escribe (?:el|la|los|las) )/u, soloCadenas: true, mensaje: 'Indicación al usuario: nombrar el dato o usar la forma impersonal ("se elige en el panel").' },
  // Gonzalo, 2026-12-03, sobre columnas rotuladas "Así no" y "Así sí": "¿no sería correcto e incorrecto? Otra
  // vez AI slop". Lo que está bien o mal se rotula "Correcto" e "Incorrecto".
  { id: 'rotulo-asi-si-no', patron: /(?:^|["'`>])\s*As[ií] (?:s[ií]|no)\s*(?:$|["'`<])/u, soloCadenas: true, mensaje: 'Rótulo "Así sí" o "Así no": usar "Correcto" e "Incorrecto".' },
  // Gonzalo, 2026-12-03, sobre "Así se lee la lógica" y "13 instrucciones, tal como irán al papel": "redacción AI
  // slop en presentación y en módulo". Un rótulo "Cómo se …" es la paráfrasis de lo que hace; "tal como irá…" es relleno.
  { id: 'rotulo-como-se', patron: /["'`>]\s*C[oó]mo se [a-záéíóúñ]+(?: [a-záéíóúñ]+){0,6}\s*["'`<.]/u, soloCadenas: true, mensaje: 'Rótulo "Cómo se …": nombrar el objeto con un sustantivo, por ejemplo "Formato de la lógica".' },
  // Gonzalo, 2026-12-18: "Añadir las 23 que faltan" es AI slop. Se nombra el objeto con su número: "Añadir 23 preguntas".
  { id: 'las-que-faltan', patron: /["'`>][^"'`<>]*\b(?:l[ao]s? (?:\$\{[^}]+\} |\d+ )?que faltan?)\b/iu, soloCadenas: true, mensaje: 'Rótulo "las que faltan": nombrar el objeto con su número, por ejemplo "Añadir 23 preguntas".' },
  { id: 'tal-como-ira', patron: /\btal como (?:ir[aá]n?|quedar[aá]n?|se ver[aá]n?|saldr[aá]n?)\b/iu, soloCadenas: true, mensaje: 'Relleno "tal como irá …": decir el dato y nada más.' },
  { id: 'cliche', patron: /\bno es (?:solo |sólo )?(?:un|una|el|la) [^.,;]{3,40}[,;:] (?:es|sino)\b/iu, mensaje: 'Fórmula "no es X, es Y".' },
  { id: 'plataforma-supuesta', patron: /\b(?:reportad[oa]s?|registrad[oa]s?) en Kobo\b/iu, soloCadenas: true, mensaje: 'No suponer la plataforma: "plataforma" o "reportado en campo".' },
  // CLAUDE.md (Redacción) y auditoría estética del 2026-12-09 (T20): el término del oficio es "selección
  // aleatoria", no "sorteo". Tercera vez que vuelve en la Ficha y en Monitoreo: pasa a regla.
  { id: 'sorteo', patron: /["'`>][^"'`<>]*?(?<![\p{L}$.])sorte(?:o|os|a|an|ar|ad[oa]s?)(?!\p{L})/iu, soloCadenas: true, mensaje: 'Jerga "sorteo": el término del oficio es "selección aleatoria" (o "seleccionados").' },
  { id: 'concordancia', patron: /["'`>]\s*1 (?:aulas|encuestas|respuestas|casos|filas|bases|preguntas|secciones|unidades)\b/iu, mensaje: 'Concordancia de número con 1.' },
  // Recuento de las correcciones de Gonzalo entre julio y diciembre de 2026: signos y jerga que volvían y que la
  // revisión no detectaba. `enFragmentos` busca solo dentro de un literal o de texto JSX, porque en el resto de una
  // línea de código el punto y coma y esas palabras son sintaxis o identificadores.
  { id: 'punto-y-coma', patron: /(?<!&#?\w{1,10})(?<=[\p{L}\d)%"]); +(?=[\p{L}\d¿¡"(])/u, enFragmentos: true, mensaje: 'Punto y coma: partir en dos oraciones o usar una lista.' },
  { id: 'comillas-inglesas', patron: /[“”]/u, enFragmentos: true, mensaje: 'Comillas inglesas: usar comillas dobles rectas.' },
  { id: 'emoji', patron: /\p{Emoji_Presentation}|\p{Emoji}\uFE0F/u, enFragmentos: true, mensaje: 'Emoji en un texto visible: quitarlo o usar un icono del kit.' },
  { id: 'cliche', patron: /(?<!\p{L})(?:tu|su) opini[oó]n (?:nos )?importa(?!\p{L})/iu, enFragmentos: true, mensaje: 'Frase hecha: decir qué se pide y cuánto dura.' },
  ...[
    ['c[oó]mo (?:vamos|nos va)', 'Avance'],
    ['huecos?', 'espacio en blanco'],
    ['diferencias? claras?', 'diferencia significativa'],
    ['bases? adaptadas?', 'base codificada'],
    ['half up', 'redondeo clásico'],
    ['recetarios?', 'catálogo'],
    ['colch[oó]n(?:es)?', 'reserva o margen, según el caso'],
    ['b[oó]vedas?', 'el nombre de lo que se guarda'],
    ['mix de aulas', 'composición de aulas'],
    ['reglas? de la casa', 'criterio o norma, con su nombre'],
    // Gonzalo, 2026-12-24: volvían en Cálculo de muestra, Monitoreo y Material de campo.
    ['corridas?', '"selección" para la que se guarda, "repetición" para la de una simulación'],
    ['backend|snapshots?|payloads?', 'motor, datos guardados o corte, según el caso'],
  ].map(([jerga, termino]) => ({
    id: 'jerga',
    patron: new RegExp(`(?<![\\p{L}_.-])(?:${jerga})(?![\\p{L}_-])`, 'iu'),
    enFragmentos: true,
    mensaje: `Jerga o expresión coloquial. En su lugar: ${termino}.`,
  })),
]

// "Status" es también la columna del libro de barrido del cliente: ese nombre se conserva cuando el texto lo dice.
REGLAS.push({ id: 'status', patron: /(?<!columna )(?<![\p{L}_$.`-])Status(?![\p{L}_-])/u, enFragmentos: true, mensaje: 'Status: el rótulo es "Estado". Solo se conserva como nombre de una columna del cliente.' })

// Palabras que siempre llevan tilde o eñe. Los avisos del motor y de la app de escritorio se escribían en ASCII.
const SIN_TILDE = [
  '\\p{L}+cion', 'sesion', 'razon', 'segun', 'tambien', 'ningun', 'algun', 'aqui', 'despues', 'todavia', 'dias?', 'paginas?',
  'codigos?', 'titulos?', 'metodos?', 'catalogos?', 'parametros?', 'minimos?', 'maximos?', 'ultim[oa]s?', 'unic[oa]s?',
  'validos', 'invalid[oa]s', 'vaci[oa]s?', 'tecnic[oa]s?', 'disenos?', 'tamanos?', 'pestanas?', 'graficos', 'laminas?',
  'podra', 'debera', 'automatic[oa]s?', 'automaticamente', 'cartografia', 'categorias?', 'auditorias?', 'telefonic[oa]s?',
  'telefonos?', 'analisis', 'estadistic[oa]s?', 'metodologic[oa]s?', 'modulos?', 'indices?', 'lineas?', 'numeros',
  'quedo', 'encontro', 'devolvio', 'recibio', 'termino (?:sin|con)', 'fallo (?:al|el|la)', 'mas (?:de|que|tarde)', 'no esta', 'esta list[oa] para',
].join('|')
REGLAS.push({ id: 'sin-tilde', patron: new RegExp(`(?<![\\p{L}\\p{N}_.$/<-])(?:${SIN_TILDE})(?![\\p{L}\\p{N}_(/=-])`, 'iu'), enFragmentos: true, minimoDePalabras: 4, descarta: /[<>=|&{}]|%in%|\w\(|`|'\w+'|^\s*(?:#|\/\/|\p{Ll}|[^\p{L}\d¿¡])|\breadonly\b| \? |\\\\/u, mensaje: 'Falta la tilde o la eñe.' })

const EXTENSIONES_DE_CODIGO = /\.(?:tsx?|jsx?|mjs|cjs|R|r|css)$/u
const ES_COMENTARIO = /^\s*(?:\/\/|\/\*|\*|#|\{\/\*|<!--)/u
const TIENE_TEXTO_VISIBLE = /["'`]|>[^<>{}]*[\p{L}]/u

const LITERAL_O_JSX = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`|(?<!=)>([^<>{}]+)(?=[<{]|$)/gu
// Una hoja de estilo tiene una propiedad en cada parte. Una oración con dos puntos y punto y coma, no.
const ES_CSS = /^\s*[a-z-]+\s*:[^;:]+(?:;\s*[a-z-]+\s*:[^;:]+)*;?\s*$|(?:^|[^$])\{[^}]*;/u
const ES_CODIGO = /--|\[\[|: (?:number|string|boolean)\b/u

/** Textos de una línea que puede leer una persona. En prosa, la línea sin su código entre acentos graves. */
function fragmentosVisibles(texto, esCodigo) {
  if (!esCodigo) return [texto.replace(/`[^`]*`/gu, '')]
  return [...texto.matchAll(LITERAL_O_JSX)]
    .map((m) => m[1] ?? m[2] ?? (m[3] ?? m[4]).replace(/\$\{[^{}]*\}/gu, '…'))
    // Sin espacios y en minúscula es una clave o una clase, no un rótulo. CSS, listas de clases y tipos tampoco se leen.
    .filter((f) => /\s|^\p{Lu}|[^\p{ASCII}\p{L}]/u.test(f.trim()) && !(f.includes(';') && ES_CSS.test(f)) && !ES_CODIGO.test(f))
}

/**
 * @param {string} archivo nombre, para decidir si es código o prosa
 * @param {Array<{numero: number, texto: string}>} lineas
 */
export function revisarLineas(archivo, lineas) {
  const esCodigo = EXTENSIONES_DE_CODIGO.test(archivo)
  const hallazgos = []
  for (const { numero, texto } of lineas) {
    const comentario = esCodigo && ES_COMENTARIO.test(texto)
    for (const regla of REGLAS) {
      if (regla.soloCadenas && esCodigo && (comentario || !TIENE_TEXTO_VISIBLE.test(texto))) continue
      if (regla.enFragmentos) {
        if (comentario) continue
        for (const fragmento of fragmentosVisibles(texto, esCodigo)) {
          if (regla.minimoDePalabras && (!esCodigo || (fragmento.match(/\p{L}{2,}/gu) ?? []).length < regla.minimoDePalabras)) continue
          if (regla.descarta?.test(fragmento)) continue
          const f = regla.patron.exec(fragmento)
          if (!f) continue
          hallazgos.push({ archivo, linea: numero, regla: regla.id, mensaje: regla.mensaje, fragmento: recorte(fragmento, f.index) })
          break
        }
        continue
      }
      const m = regla.patron.exec(texto)
      if (!m) continue
      hallazgos.push({ archivo, linea: numero, regla: regla.id, mensaje: regla.mensaje, fragmento: recorte(texto, m.index) })
    }
  }
  return hallazgos
}

export function revisarTexto(archivo, contenido) {
  return revisarLineas(archivo, contenido.split('\n').map((texto, i) => ({ numero: i + 1, texto })))
}

/** Extrae las líneas añadidas de un `git diff -U0`, con su número en el archivo nuevo. */
export function lineasAnadidas(diff) {
  const porArchivo = new Map()
  let archivo = null
  let numero = 0
  for (const linea of diff.split('\n')) {
    if (linea.startsWith('+++ ')) {
      archivo = linea.startsWith('+++ b/') ? linea.slice(6) : null
      continue
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/u.exec(linea)
    if (hunk) {
      numero = Number(hunk[1])
      continue
    }
    if (!archivo || !linea.startsWith('+')) continue
    if (!porArchivo.has(archivo)) porArchivo.set(archivo, [])
    porArchivo.get(archivo).push({ numero, texto: linea.slice(1) })
    numero += 1
  }
  return porArchivo
}

function recorte(texto, indice) {
  const desde = Math.max(0, indice - 40)
  return texto.slice(desde, indice + 60).trim()
}

const IGNORADOS = /(?:^|\/)(?:node_modules|dist|\.codex|\.agents)\/|\.(?:test|contract\.test)\.[tj]sx?$|^api\/tests\/|^scripts\/revisar-redaccion\.mjs$|^scripts\/tests\/revisarRedaccion\.test\.mjs$/u

function main(argv) {
  const estricto = argv.includes('--estricto')
  const archivos = argv.filter((a) => !a.startsWith('--'))
  let hallazgos = []
  if (archivos.length) {
    for (const archivo of archivos) hallazgos.push(...revisarTexto(archivo, readFileSync(archivo, 'utf8')))
  } else {
    const diff = execFileSync('git', ['diff', '-U0', '--no-color', 'HEAD'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
    for (const [archivo, lineas] of lineasAnadidas(diff)) {
      if (IGNORADOS.test(archivo)) continue
      hallazgos.push(...revisarLineas(archivo, lineas))
    }
    // `git diff HEAD` no ve los archivos sin trackear, que es justo el texto más nuevo.
    const nuevos = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
    for (const archivo of nuevos.split('\0').filter(Boolean)) {
      if (IGNORADOS.test(archivo) || !/\.(?:md|txt|tsx?|jsx?|mjs|R|r)$/u.test(archivo)) continue
      hallazgos.push(...revisarTexto(archivo, readFileSync(archivo, 'utf8')))
    }
  }
  for (const h of hallazgos) console.log(`${h.archivo}:${h.linea}: [${h.regla}] ${h.mensaje}\n    ${h.fragmento}`)
  console.log(hallazgos.length ? `\n${hallazgos.length} hallazgos de redacción.` : 'Sin hallazgos de redacción.')
  if (estricto && hallazgos.length) process.exitCode = 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2))
