// Every button gets a ripple from where it was pressed
export function addRipples() {
  document.addEventListener('click', (event) => {
    const target = event.target as Element;
    const button = target.closest<HTMLElement>('button, .button');
    if (!button || target.tagName === 'INPUT') return;

    const box = button.getBoundingClientRect();
    const keyboard = event.detail === 0; // start from the middle
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.left = (keyboard ? box.width / 2 : event.clientX - box.left) + 'px';
    ripple.style.top = (keyboard ? box.height / 2 : event.clientY - box.top) + 'px';
    button.append(ripple);
    setTimeout(() => ripple.remove(), 600);
  });
}
