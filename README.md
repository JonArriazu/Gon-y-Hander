# Gon y Hander

Retos diarios de **G**eografía y **H**istoria en una sola web: https://gon-y-hander.web.app

Une «Nonafarroa» (geografía de Navarra) y «¿En qué año?» (historia) en el proyecto de Firebase `gon-y-hander`.

## Juego
- **4 retos diarios de 10 preguntas**: G·Mapa, G·Fotos, H·Sucesos, H·Fotos.
- **Puntuación única**: cada pregunta vale de 0 a 100. Dentro del margen da 100; fuera, `100·e^(−exceso/escala)`. Un reto completo vale 1000.
  - Geografía: el exceso son los km de error, menos la tolerancia de cada categoría.
  - Historia: el margen es de ±5 años, y la escala se ajusta a la época.
- **Clasificación**: hay una pestaña por modo y otra General.
  - Cada día, cada jugador gana tantos puntos como jugadores ha superado (+1).
  - Períodos: Día (con el desglose pregunta a pregunta de todos), Temporada (14 días, con gráfica) e Histórico.
  - Las ligas son grupos que filtran la clasificación.
- **Retos privados**: cualquier partida se puede mandar como reto con «Retar a alguien». Tienen su propia clasificación (pestaña Retos) y no cuentan en la general.
- **Modos de juego extra** de geografía: Kokatu, Fotos, Test, Contrarreloj, Repaso y Estudiar.
- **Cuentas**: Google, o correo y contraseña (con «¿Has olvidado la contraseña?»).
- **Administración** (solo Ander y Jon, desde Perfil):
  - dar de baja una cuenta, lo que borra sus datos y le impide escribir;
  - readmitirla;
  - enviarle un correo para restablecer la contraseña.

## Estructura
- `public/`: la web, estática y sin compilación.
  - `js/main.js` arranca y une los módulos.
  - `comun.js`: navegación, puntuación y rejilla de desglose.
  - `online.js`: Firebase.
  - `portada.js`: portada, fichas de cada juego, acceso y administración.
  - `marcador.js`: la clasificación.
  - `desafios.js`: los retos privados.
  - `historia.js`: el juego de historia.
  - `app.js` y los demás: el motor de geografía.
- `firestore.rules`: seguridad.
  - Los puntos de historia se recalculan en las reglas, con las respuestas fijadas antes de ver la solución.
  - Las respuestas de los demás solo se ven después de haber jugado.
- `tools/`: scripts de administración. Usan la sesión de `firebase login`, sin guardar claves.
  - `retos-fotos.mjs` pregenera los retos de H·Fotos. Ahora llegan hasta el 16-12-2027; ejecútalo antes de esa fecha.
  - `fotos-duelo.mjs` aparta 600 fotos solo para duelos (no salen en el diario) y rehace los retos diarios futuros sin ellas.
  - `borrar-auth.mjs` borra del todo, también de Auth, las cuentas dadas de baja en el panel.
  - `migrar.mjs` hizo la migración inicial desde los dos proyectos originales, que solo se leyeron.

## Desplegar
```
firebase deploy --only hosting,firestore
```
Sube también `CACHE` en `public/sw.js` para que los móviles cojan la versión nueva.
