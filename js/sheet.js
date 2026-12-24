'use strict';

// Makes dialogs behave like Android sheets: the Back button, a tap outside,
// or a swipe down closes the top one. Back leaves the app only from the list.
const sheets = (() => {
  const stack = []; // Open dialogs, top one last.
  let moving = false; // True while waiting for our own history.go().

  const depth = () => history.state?.depth ?? 0;

  // Keeps one history entry per open dialog.
  function settle() {
    if (moving) return;
    while (depth() < stack.length) history.pushState({ depth: depth() + 1 }, '');
    if (depth() > stack.length) {
      moving = true;
      history.go(stack.length - depth());
    }
  }

  window.addEventListener('popstate', () => {
    if (moving) moving = false;
    else while (stack.length > depth()) stack.pop().close();
    settle();
  });

  function open(dialog) {
    dialog.showModal();
    stack.push(dialog);
    settle();
  }

  function setUp(dialog) {
    dialog.addEventListener('close', () => {
      const index = stack.indexOf(dialog);
      if (index < 0 || dialog.open) return;
      stack.splice(index, 1);
      settle();
    });

    // Tap outside. The press must also start outside, so selecting text
    // in a field and letting go outside does not close the form.
    const isOutside = (event) => {
      const box = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < box.left || event.clientX > box.right
        || event.clientY < box.top || event.clientY > box.bottom);
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => { pressedOutside = isOutside(event); });
    dialog.addEventListener('click', (event) => {
      if (pressedOutside && isOutside(event)) dialog.close();
      pressedOutside = false;
    });

    // Swipe down on the handle.
    const handle = dialog.querySelector('.handle');
    if (!handle) return;
    let startY = null;
    const distance = (event) => Math.max(0, event.clientY - startY);
    const release = () => {
      startY = null;
      dialog.style.transition = '';
      dialog.style.transform = '';
    };
    handle.addEventListener('pointerdown', (event) => {
      startY = event.clientY;
      handle.setPointerCapture(event.pointerId);
      dialog.style.transition = 'none';
    });
    handle.addEventListener('pointermove', (event) => {
      if (startY !== null) dialog.style.transform = `translateY(${distance(event)}px)`;
    });
    handle.addEventListener('pointerup', (event) => {
      if (startY === null) return;
      const far = distance(event) > 80;
      release();
      if (far) dialog.close();
    });
    handle.addEventListener('pointercancel', release);
  }

  document.querySelectorAll('dialog').forEach(setUp);
  settle(); // After a reload, drop entries left by dialogs that were open.

  return { open };
})();
