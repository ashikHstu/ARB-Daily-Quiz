// Small helpers for working with the page.

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Listen on a container for events from anything inside it that matches the selector.
// It keeps working when the content of the container is drawn again.
export function on(root, type, selector, handler) {
  root.addEventListener(type, event => {
    const target = event.target.closest(selector);
    if (target && root.contains(target)) handler(event, target);
  });
}

// Calls show(msLeft) twice a second until `moment`, then arrived() once.
// Returns a function that stops it early.
export function countDownTo(moment, show, arrived) {
  const timer = setInterval(step, 500);
  function step() {
    const left = moment - Date.now();
    if (left > 0) return show(left);
    clearInterval(timer);
    arrived();
  }
  step();
  return () => clearInterval(timer);
}
