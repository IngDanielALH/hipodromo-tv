# Hipódromo · tele + control

La pista se ve en la Smart TV y los dados se tiran desde un solo teléfono que va pasando de mano en mano.
Corre gratis en el plan Free de Cloudflare Workers (Worker + Durable Objects con SQLite).

## Publicarlo (una sola vez)

Necesitas Node.js 18 o más y una cuenta gratuita de Cloudflare.

```bash
npm install
npx wrangler login      # abre el navegador para autorizar tu cuenta
npx wrangler deploy     # publica la página y el servidor de salas
```

Al terminar, Wrangler imprime tu link, algo como `https://hipodromo.TU-SUBDOMINIO.workers.dev`.
La primera vez Cloudflare te pide elegir ese subdominio.

## Jugar

1. En la tele abre `https://…workers.dev/tv`. Aparece la pista, un QR y un código de sala.
2. Escanea el QR con el teléfono (o abre `/control` y escribe el código).
3. Desde el teléfono: jugadores, entrada, largo de la vuelta y apuestas. La tele lo muestra en vivo.
4. Durante la carrera el teléfono se pasa al jugador en turno: Lanzar, Arriesgar o Plantarme.

Si alguien recarga la tele o el teléfono, la partida sigue donde iba. Una sala sin actividad se borra sola a las 48 horas.

## Probarlo en tu compu

```bash
npm run dev             # http://localhost:8787/tv y http://localhost:8787/control
```

Para probar con el teléfono real en tu red: `npx wrangler dev --ip 0.0.0.0` y abre la IP de tu compu.

## Estructura

- `src/worker.js` — Worker y la sala (Durable Object): valida cada acción, lanza los dados en el servidor y reparte el estado por WebSocket.
- `public/engine.js` — motor de reglas (el mismo en servidor y navegador).
- `public/tv.html`, `public/tv.js` — vista de pantalla 16:9.
- `public/control.html`, `public/control.js` — vista de control para el teléfono.
- `public/common.js`, `public/base.css` — utilidades y estilos compartidos.
