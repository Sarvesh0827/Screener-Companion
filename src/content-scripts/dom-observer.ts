export function setupDOMObserver(onMutation: () => void) {
  const targetId = 'quarters';
  const targetNode = document.getElementById(targetId);

  if (!targetNode) {
    // If not found yet, observe the body until it appears
    const bodyObserver = new MutationObserver((_mutations, observer) => {
      const el = document.getElementById(targetId);
      if (el) {
        observer.disconnect();
        startObserving(el, onMutation);
      }
    });
    bodyObserver.observe(document.body, { childList: true, subtree: true });
    return;
  }

  startObserving(targetNode, onMutation);
}

function startObserving(node: HTMLElement, onMutation: () => void) {
  let timeoutId: any;
  const observer = new MutationObserver(() => {
    // Debounce to prevent multiple quick calls during rendering
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      onMutation();
    }, 300);
  });

  observer.observe(node, {
    childList: true,
    subtree: true,
    characterData: true
  });
}
