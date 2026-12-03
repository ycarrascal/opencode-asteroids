# SPEC 01 — Estrella fugaz

> **Status:** Aprobada
> **Date:** 2026-12-03
> **Revision:** 1
> **Objective:** Añadir al juego un asteroide grande llamado estrella fugaz que se mueve 1,5 veces más rápido que uno normal, deja una estela luminosa y desaparece a los 8 segundos.

## Alcance

**Incluido:**

- Crear una variante `StarfallAsteroid` de `Asteroid` en `game.js`.
- Aparecer grande, con una velocidad 1,5 veces mayor que la velocidad generada para un asteroide normal del mismo tamaño.
- Tener un 25 % de probabilidad de aparecer en cada oleada, incluida la oleada inicial, con un máximo de una estrella fugaz activa.
- Mantener el movimiento con envolvimiento de bordes y las colisiones, puntuación y división de un asteroide normal.
- Producir fragmentos normales al ser destruida por un disparo.
- Desvanecerse durante los últimos 0,5 segundos de sus 8 segundos de vida total. Al caducar, desaparecer sin explosión ni puntos.
- Mostrar una estela luminosa.
- Documentar la mecánica en `README.md`.

**Fuera del alcance:**

- Cambios a los demás tamaños, velocidades o puntuaciones de asteroides.
- Nuevos controles, power-ups, persistencia, interfaz o mecánicas de nivel.
- Cambios a las reglas de aparición o división de asteroides normales.

## Modelo de datos

`StarfallAsteroid` hereda de `Asteroid` y se añade al arreglo existente `asteroids`.

```js
class StarfallAsteroid extends Asteroid {
  // size = 3; ttl inicia en 8 segundos.
  // La velocidad inicial equivale a 1,5 veces la velocidad base generada.
  // Los últimos 0,5 segundos de ttl se usan para el desvanecimiento.
}
```

La clase reutiliza el tamaño, radio, puntuación, colisión y movimiento de `Asteroid`. Su división produce instancias normales de `Asteroid`, no nuevas estrellas fugaces. No se añade persistencia ni otro arreglo global.

## Plan de implementación

1. Añadir `StarfallAsteroid` a `game.js` con su tamaño, velocidad, temporizador, desvanecimiento y estela. El juego seguirá funcionando aunque aún no se genere esta variante.
2. Integrarla en `spawnAsteroids(count)` con la probabilidad por oleada acordada y mantenerla en el arreglo `asteroids` para reutilizar las colisiones, puntuación y división existentes.
3. Actualizar `README.md` para describir la aparición, velocidad y caducidad de la estrella fugaz.

## Criterios de aceptación

- [ ] El juego carga sin errores de JavaScript.
- [ ] La oleada inicial y cada oleada posterior tienen exactamente un 25 % de probabilidad de generar una estrella fugaz, y nunca hay más de una activa.
- [ ] La estrella fugaz aparece grande y su velocidad inicial es 1,5 veces la velocidad generada para un asteroide normal equivalente.
- [ ] Se envuelve por los bordes, colisiona con la nave y se destruye con disparos como un asteroide normal.
- [ ] Al destruirla, suma los puntos de tamaño grande y crea dos asteroides medianos normales.
- [ ] Deja una estela luminosa reconocible.
- [ ] A los 7,5 segundos comienza a desvanecerse y al cumplir 8 segundos desaparece sin explosión ni puntos por caducidad.
- [ ] `README.md` explica la mecánica de la estrella fugaz.

## Decisiones

- **Sí:** usar una clase `StarfallAsteroid` especializada y compartir el arreglo `asteroids`. Así se mantiene la lógica existente de colisiones y puntuación.
- **Sí:** limitar la variante especial al asteroide grande inicial. Conserva el ciclo de división existente y hace que los fragmentos sean normales.
- **Sí:** contar el desvanecimiento dentro de los 8 segundos y no conceder puntos al caducar. La duración total queda comprobable y la caducidad no se confunde con destruirla.
- **Sí:** aplicar una probabilidad por oleada, incluida la inicial, y limitar a una instancia activa. La aparición es ocasional sin reemplazar el conjunto normal de asteroides.
- **No:** añadir una explosión al caducar. La desaparición por tiempo no equivale a la destrucción por disparo.

## Qué NO está en esta especificación

- Rebalancear asteroides normales, niveles o puntuación.
- Añadir más tipos especiales de asteroides, power-ups o nuevas mecánicas.
- Cambiar los controles, la persistencia o la interfaz general.

Estos cambios, si se desean, requieren otra especificación.
