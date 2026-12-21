// Draws the store picture of every car into models/thumbs/<car id>.webp. Run it after adding a car.
// Usage: node tests/make_thumbs.js (server on port 8000, Chrome with --remote-debugging-port=9222)
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
  const page = await browser.newPage();
  await page.goto('http://localhost:8000', { waitUntil: 'load' });
  await page.waitForFunction('window._CAR_DEMO && window._CAR_DEMO.start && window._CAR_DEMO.car', { timeout: 60000 });
  const dir = path.join(__dirname, '..', 'models', 'thumbs');
  fs.mkdirSync(dir, { recursive: true });
  for (const id of await page.evaluate(() => Object.keys(window._CAR_DEMO.cars))) {
    const url = await page.evaluate(async id => {
      const D = window._CAR_DEMO, T = window.THREE;
      await D.start({ mode: 1, car1: id, car2: id });
      if (!window.thumb) {
        const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        r.setSize(400, 225); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.3;
        window.thumb = r;
      }
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 16 / 9, 0.1, 100), sun = new T.DirectionalLight(0xffffff, 3);
      sun.position.set(4, 8, 6); scene.add(sun, new T.HemisphereLight(0xffffff, 0x8890a0, 3));
      const car = D.car.obj.clone(true); car.position.set(0, 0, 0); car.rotation.set(0, 0, 0);
      car.children.filter(o => o.material && o.material.transparent && !o.material.map).forEach(o => car.remove(o)); // the coloured ring
      scene.add(car);
      const box = new T.Box3().setFromObject(car, true), c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
      cam.position.copy(c).add(new T.Vector3(0.75, 0.42, 1).normalize().multiplyScalar(size * 1.75)); cam.lookAt(c);
      window.thumb.render(scene, cam);
      return window.thumb.domElement.toDataURL('image/webp', 0.85);
    }, id);
    fs.writeFileSync(path.join(dir, id + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('saved', id);
  }
  await page.close(); await browser.disconnect();
})().catch(e => { console.error(e); process.exit(1); });
