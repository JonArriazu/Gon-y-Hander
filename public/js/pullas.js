// Frases de pullita según el porcentaje sacado (como en maptap.gg).
// Para añadir más, basta con meterlas en su tramo. No se repite ninguna de las últimas 15 que han salido.
import * as PR from "./progreso.js";

const TRAMOS = [
  [100, [
    "¡Clavado! Ni con GPS.",
    "Eso es de haber nacido aquí.",
    "¿Llevas el mapa tatuado o qué?",
    "Perfecto. Huele a plaza fija.",
    "Ni el cartero del barrio lo pone mejor.",
    "Chincheta de oro. Tribunal, apunten.",
    "Ahí, ahí. Como quien va a por pan.",
    "Exacto. Te invito a un zurito.",
  ]],
  [90, [
    "Por un pelo de txistorra.",
    "Casi perfecto. Te ha temblado el pulso del kalimotxo.",
    "Muy fino. Un paso más y lo pisas.",
    "Eso ya es nivel bombero veterano.",
    "Rozando. Se nota que has pateado Navarra.",
    "A tiro de piedra. Muy bien.",
    "Casi lo tocas con la punta del dedo.",
    "Fino filipino, pero no del todo.",
  ]],
  [70, [
    "Bien, aunque con un poco de cierzo.",
    "Aprobado alto. La zona sí la tienes.",
    "Te sitúas, pero hoy sin gafas.",
    "Buen tiro. El remate, otro día.",
    "Andas cerca. Con una pregunta a un abuelo, lo clavas.",
    "Correcto, pero pidiendo indicaciones.",
    "No está mal. La siguiente, más afinada.",
    "Más o menos por ahí, sí.",
  ]],
  [50, [
    "Ni fu ni fa.",
    "Lo has dejado a medio camino, como el Camino de Santiago.",
    "Te suena, pero de oídas.",
    "Aprobado raspado. El tribunal duda.",
    "Por la comarca andaba, eso sí.",
    "Lo situarías si te dejaran llamar a casa.",
    "Ni muy allá ni muy acá. Más bien allá.",
    "Te ha faltado una vuelta a la manzana.",
  ]],
  [25, [
    "Andas más perdido que un guiri en San Fermín.",
    "Eso lo has puesto a ojo de buen cubero.",
    "Has tirado la chincheta y donde ha caído.",
    "Repasa, que el examen no perdona.",
    "Ni con la villavesa llegas.",
    "Te has ido de excursión.",
    "Caliente, caliente… no. Más bien templado.",
    "Así no te dan la plaza.",
  ]],
  [1, [
    "¿Eres maño o qué?",
    "Eso ya es Soria.",
    "¿Seguro que eres de aquí?",
    "Con ese tino, mejor quédate en el parque.",
    "Has puesto la chincheta con los ojos cerrados.",
    "Ni el Google Maps sin cobertura.",
    "¿Te has confundido de comunidad?",
    "Así no apagas ni un fuego de campamento.",
  ]],
  [0, [
    "¿Eso es Navarra? Pregunto.",
    "Has puesto la chincheta en otro planeta.",
    "Cero patatero.",
    "Ni de casualidad. Literalmente.",
    "Tu brújula marca Teruel.",
    "¿Eres maño o qué? Y de los de lejos.",
    "Para el próximo, mapa en mano.",
    "Ahí no hay ni un bar, y mira que es difícil.",
  ]],
];

const MEMORIA = 15;
export function pulla(pct) {
  const lista = TRAMOS.find(([min]) => pct >= min)[1];
  const recientes = PR.leer("pullas", []);
  const libres = lista.filter((f) => !recientes.includes(f));
  const f = (libres.length ? libres : lista)[Math.floor(Math.random() * (libres.length || lista.length))];
  PR.guardar("pullas", [f, ...recientes.filter((x) => x !== f)].slice(0, MEMORIA));
  return f;
}
