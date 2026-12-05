/**
 * Sign-up's bot check is Cloudflare's Turnstile. Development runs it on Cloudflare's published test
 * keys, whose widget always answers with a dummy token and whose check always passes. The browser
 * never leaves the machine, so this stands in for the widget's script and gives that same token; the
 * API still checks it with Cloudflare, as it does for anyone signing up.
 */
export const turnstileScript = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

export const turnstileStub = `(() => {
  const widgets = new Map();
  window.turnstile = {
    render(_box, options) {
      const id = String(widgets.size + 1);
      widgets.set(id, options);
      return id;
    },
    execute(id) {
      const options = widgets.get(id);
      setTimeout(() => options?.callback?.('XXXX.DUMMY.TOKEN.XXXX'));
    },
    reset() {},
    remove(id) {
      widgets.delete(id);
    },
  };
})();`;

export function isTurnstileScript(url: URL): boolean {
  return `${url.origin}${url.pathname}` === turnstileScript;
}
