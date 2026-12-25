import { App } from './engine/app.js';
const app = window.app = new App(document.querySelector('#city'));
Promise.race([document.fonts.ready.then(() => Promise.all(['500 20px "CMU Serif"', '600 20px "CMU Bright"'].map(f => document.fonts.load(f)))), new Promise(r => setTimeout(r, 2500))]).then(() => app.start()).catch(e => app.fail(e));
