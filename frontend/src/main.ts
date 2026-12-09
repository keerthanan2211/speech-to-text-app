import './styles.css';
import { clearSession, getUser, isLoggedIn } from './auth';
import { navigate, registerRoute, startRouter } from './router';
import { renderHome } from './views/home';
import { renderLogin } from './views/login';
import { renderSignup } from './views/signup';
import { renderTranscript } from './views/transcript';

const app = document.querySelector<HTMLElement>('#app')!;
const nav = document.querySelector<HTMLElement>('#nav')!;

function renderNav() {
  const user = getUser();
  nav.innerHTML = user
    ? `<span class="muted">${user.name}</span><button id="logout-btn" class="link-btn">Log out</button>`
    : `<a href="#/login">Log in</a><a href="#/signup">Sign up</a>`;

  nav.querySelector('#logout-btn')?.addEventListener('click', () => {
    clearSession();
    renderNav();
    navigate('/login');
  });
}

registerRoute('/', renderHome, true);
registerRoute('/transcripts/:id', renderTranscript, true);
registerRoute('/login', renderLogin);
registerRoute('/signup', renderSignup);

window.addEventListener('hashchange', renderNav);
renderNav();
startRouter(app, isLoggedIn);
