
export const blockDevTools = () => {
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    return false;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'F12') {
      e.preventDefault();
      return false;
    }

    if (e.ctrlKey && e.shiftKey && e.key === 'I') {
      e.preventDefault();
      return false;
    }

    if (e.ctrlKey && e.shiftKey && e.key === 'J') {
      e.preventDefault();
      return false;
    }

    if (e.ctrlKey && e.key === 'U') {
      e.preventDefault();
      return false;
    }

    if (e.ctrlKey && e.shiftKey && e.key === 'C') {
      e.preventDefault();
      return false;
    }
  });

  const threshold = 160;
  const devToolsCheck = setInterval(() => {
    if (
      window.outerHeight - window.innerHeight > threshold ||
      window.outerWidth - window.innerWidth > threshold
    ) {
      document.body.innerHTML = '<h1 style="text-align:center;margin-top:50vh;">⚠️ Developer tools are not allowed</h1>';
      clearInterval(devToolsCheck);
    }
  }, 500);

  if (import.meta.env.PROD) {
    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};
    console.info = () => {};
    console.debug = () => {};
  }
};

export const debuggerTrap = () => {
  setInterval(() => {
    debugger;
  }, 100);
};
