# Corolla Altis X, in 3D

A scroll-driven 3D website. Scroll down and the car comes apart: doors, engine, wheels, suspension and cabin, then the dials light up and the car drives away. Everything is drawn live in the browser with [three.js](https://threejs.org); the car itself is built in code, with no 3D model files.

Developed by **Abdul Mueed**.

## Run it

Needs Node.js 22 or newer.

```sh
npm install
npm run dev
```

For the finished version:

```sh
npm run build
npm run preview
```

Then open http://127.0.0.1:5600/. On Windows, double-clicking `start.cmd` does all of this.

## Where things are

| File | What it does |
| --- | --- |
| `index.html` | All text and sections |
| `src/main.js` | Scroll, camera and animation |
| `src/car.js`, `src/detail.js`, `src/cockpit.js` | Body, engine and running gear, interior |
| `src/shader.js` | Paint, metal, glass and light |
| `src/pack.js`, `src/screen.js` | Keep it smooth on slower computers |

The test drive form sends nothing until an address is set. Copy `.env.example` to `.env` and fill in `VITE_BOOKING_ENDPOINT`.
