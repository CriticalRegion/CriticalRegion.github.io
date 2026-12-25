// Building a room is a lot of work. Between steps, let the page draw a frame if it has been waiting for more than a few milliseconds.
let since = 0;
export async function breathe(ms = 7) { const now = performance.now(); if (now - since < ms) return; await new Promise(done => setTimeout(done)); since = performance.now(); }
