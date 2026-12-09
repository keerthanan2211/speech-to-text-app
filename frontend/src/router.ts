type ViewRender = (root: HTMLElement) => void | (() => void);

interface Route {
  pattern: RegExp;
  paramNames: string[];
  render: ViewRender;
  requiresAuth: boolean;
}

const routes: Route[] = [];
let currentCleanup: (() => void) | void;

export function registerRoute(path: string, render: ViewRender, requiresAuth = false): void {
  const paramNames: string[] = [];
  const patternSource = path
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        paramNames.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');

  routes.push({ pattern: new RegExp(`^${patternSource}$`), paramNames, render, requiresAuth });
}

export function navigate(path: string): void {
  window.location.hash = `#${path}`;
}

export function params(): Record<string, string> {
  return currentParams;
}

let currentParams: Record<string, string> = {};

export function startRouter(root: HTMLElement, isAuthed: () => boolean): void {
  const resolve = () => {
    const hash = window.location.hash.slice(1) || '/';

    for (const route of routes) {
      const match = hash.match(route.pattern);
      if (!match) continue;

      if (route.requiresAuth && !isAuthed()) {
        navigate('/login');
        return;
      }

      currentParams = Object.fromEntries(route.paramNames.map((name, i) => [name, match[i + 1]]));

      currentCleanup?.();
      root.innerHTML = '';
      currentCleanup = route.render(root);
      return;
    }

    navigate('/');
  };

  window.addEventListener('hashchange', resolve);
  resolve();
}
