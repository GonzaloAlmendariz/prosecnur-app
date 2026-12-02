// Guiones de "Cómo funciona" en la pestaña Experimentos (pedido de Gonzalo, 2026-12-02; patrón aprobado sobre Lista).
// Cada experimento se explica en cinco pasos con datos de ejemplo: en qué consiste, no para qué se usa. El texto es
// el que acompaña a la animación y el que reusan el manual y el PPT de capacitación. `termino` marca la primera vez
// que aparece un término del oficio, que se define en esa misma frase.

export type TipoExperimento = "pares" | "vinetas" | "versiones" | "lista" | "respaldo" | "orden" | "tratamiento" | "maxdiff" | "aleatorizada";

export type PasoGuion = { titulo: string; texto: string; termino?: string };
export type Guion = { titulo: string; pasos: PasoGuion[] };

export const GUIONES: Record<TipoExperimento, Guion> = {
  pares: {
    titulo: "Elección por pares",
    pasos: [
      { titulo: "Atributos y niveles", texto: "Cada opción se describe con atributos, como el precio o el tamaño, y cada atributo toma un nivel, como S/ 20 o S/ 30.", termino: "atributos" },
      { titulo: "Perfiles sorteados", texto: "En cada par, el nivel de cada atributo se sortea. Cada combinación de niveles es un perfil.", termino: "perfil" },
      { titulo: "Elección", texto: "El encuestado elige uno de los dos perfiles. Responde varios pares, cada uno con otro sorteo." },
      { titulo: "Elecciones por nivel", texto: "Con todas las elecciones se cuenta cuántas veces gana un perfil según su nivel: 64 % con S/ 20 y 36 % con S/ 30." },
      { titulo: "Estimación", texto: "Los demás atributos se reparten al azar entre los dos precios, así que la diferencia, 28 puntos, es el efecto del precio." },
    ],
  },
  vinetas: {
    titulo: "Viñetas",
    pasos: [
      { titulo: "Un caso descrito", texto: "Una viñeta es un caso corto, por ejemplo una persona que pide un préstamo para su negocio.", termino: "viñeta" },
      { titulo: "Datos sorteados", texto: "Algunos datos del caso cambian al azar entre encuestados: aquí, si quien pide es mujer u hombre." },
      { titulo: "Calificación", texto: "Cada encuestado califica el caso que le tocó, de 1 a 10." },
      { titulo: "Promedio por nivel", texto: "Se promedia la calificación según el dato que tocó: 6.8 cuando pide una mujer y 6.1 cuando pide un hombre." },
      { titulo: "Estimación", texto: "El resto del caso es igual para todos, así que la diferencia, 0.7 puntos, es el efecto del sexo de quien pide." },
    ],
  },
  versiones: {
    titulo: "Versiones al azar",
    pasos: [
      { titulo: "Asignación al azar", texto: "A cada encuestado le toca al azar una de dos versiones de la misma pregunta." },
      { titulo: "Dos redacciones", texto: "La versión B agrega una frase de contexto que la versión A no tiene." },
      { titulo: "Respuesta", texto: "Cada encuestado responde solo la versión que le tocó." },
      { titulo: "Resultado por versión", texto: "Está de acuerdo 48 % con la versión A y 57 % con la versión B." },
      { titulo: "Estimación", texto: "Los dos grupos se parecen en todo lo demás, así que la diferencia, 9 puntos, es el efecto de la redacción." },
    ],
  },
  lista: {
    titulo: "Lista",
    pasos: [
      { titulo: "Asignación al azar", texto: "Cada encuestado cae al azar en uno de dos grupos: control o tratamiento." },
      { titulo: "Una lista por grupo", texto: "Control ve cuatro afirmaciones. Tratamiento ve las mismas cuatro y una quinta: la afirmación sensible, la conducta que se quiere medir.", termino: "afirmación sensible" },
      { titulo: "Respuesta: un número", texto: "Cada persona dice cuántas afirmaciones son ciertas para ella, no cuáles. Así nadie sabe si contó la quinta." },
      { titulo: "Promedio por grupo", texto: "Control promedia 2.1 afirmaciones; tratamiento, 2.4." },
      { titulo: "Estimación", texto: "Las cuatro comunes pesan igual en los dos grupos. La diferencia, 2.4 − 2.1 = 0.3, es la parte que aporta la quinta: se estima que 30 % ofreció dinero." },
    ],
  },
  respaldo: {
    titulo: "Respaldo",
    pasos: [
      { titulo: "Asignación al azar", texto: "Cada encuestado cae al azar en uno de dos grupos: control o tratamiento." },
      { titulo: "La misma política", texto: "Los dos grupos leen la misma política. Tratamiento lee además quién la respalda: el respaldo, un actor que la apoya.", termino: "respaldo" },
      { titulo: "Apoyo", texto: "Cada encuestado dice cuánto apoya la política, de 1 a 5." },
      { titulo: "Promedio por grupo", texto: "Control promedia 3.1; tratamiento, 3.6." },
      { titulo: "Estimación", texto: "La política es la misma, así que la diferencia, 0.5 puntos, es lo que cambia el apoyo al saber quién la respalda." },
    ],
  },
  orden: {
    titulo: "Orden al azar",
    pasos: [
      { titulo: "Un bloque de preguntas", texto: "Tres preguntas que suelen ir juntas. Si siempre van en el mismo orden, la primera puede influir en las demás." },
      { titulo: "Orden sorteado", texto: "Cada encuestado recibe las preguntas en un orden al azar. Las preguntas son las mismas." },
      { titulo: "Respuesta", texto: "Cada uno responde en el orden que le tocó." },
      { titulo: "Resultado por posición", texto: "Se compara una pregunta según dónde salió: 62 % de acuerdo cuando va primera y 54 % cuando va después." },
      { titulo: "Estimación", texto: "La diferencia, 8 puntos, es el efecto del orden. Aunque no se analice, el sorteo reparte ese efecto entre todos." },
    ],
  },
  tratamiento: {
    titulo: "Tratamiento y control",
    pasos: [
      { titulo: "Asignación al azar", texto: "Cada encuestado cae al azar en un grupo: control o tratamiento." },
      { titulo: "Lo que ve cada grupo", texto: "Control no ve nada adicional. Tratamiento lee una nota con un dato: el tratamiento, lo único que cambia entre grupos.", termino: "tratamiento" },
      { titulo: "Las mismas preguntas", texto: "Después, los dos grupos responden las mismas preguntas." },
      { titulo: "Resultado por grupo", texto: "Apoya el programa 58 % en control y 44 % en tratamiento." },
      { titulo: "Estimación", texto: "Los grupos se parecen en todo lo demás, así que la diferencia, 14 puntos menos, es el efecto de la nota." },
    ],
  },
  maxdiff: {
    titulo: "MaxDiff",
    pasos: [
      { titulo: "Ítems", texto: "Se quiere ordenar varios ítems por importancia, por ejemplo ocho atributos de un servicio." },
      { titulo: "Pantallas", texto: "Cada pantalla muestra cuatro ítems. Las pantallas se arman para que cada ítem salga las mismas veces." },
      { titulo: "El más y el menos", texto: "En cada pantalla, el encuestado marca el ítem más importante y el menos importante." },
      { titulo: "Conteo", texto: "Por ítem se cuenta cuántas veces fue el más y cuántas el menos." },
      { titulo: "Puntaje", texto: "El puntaje es (veces el más − veces el menos) ÷ veces que salió. Ordena todos los ítems: Precio arriba con +0.6, Marca abajo con −0.5." },
    ],
  },
  aleatorizada: {
    titulo: "Respuesta aleatorizada",
    pasos: [
      { titulo: "La pregunta sensible", texto: "Algunas preguntas no se responden con la verdad si se preguntan directo, por ejemplo si se ofreció dinero a un funcionario." },
      { titulo: "Sorteo en privado", texto: "Antes de responder, el encuestado lanza una moneda sin mostrarla. Nadie más ve el resultado." },
      { titulo: "La regla", texto: "Con cara responde la verdad. Con sello responde \"Sí\", sea cual sea su respuesta real." },
      { titulo: "Lo que queda en la base", texto: "Se registra solo Sí o No. Un Sí no delata a nadie: pudo salir sello." },
      { titulo: "Estimación", texto: "La mitad responde Sí por el sello. Si 60 % dijo Sí, (60 − 50) ÷ 50 = 20 % tiene la conducta." },
    ],
  },
};
