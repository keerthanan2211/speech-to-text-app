import { api } from '../api';
import { setSession } from '../auth';
import { navigate } from '../router';

export function renderLogin(root: HTMLElement) {
  root.innerHTML = `
    <div class="auth-card">
      <h1>Log in</h1>
      <form id="login-form">
        <label>Email<input type="email" name="email" required autocomplete="email" /></label>
        <label>Password<input type="password" name="password" required autocomplete="current-password" /></label>
        <p class="error-text" id="login-error"></p>
        <button type="submit">Log in</button>
      </form>
      <p class="muted">No account yet? <a href="#/signup">Sign up</a></p>
    </div>
  `;

  const form = root.querySelector<HTMLFormElement>('#login-form')!;
  const errorEl = root.querySelector<HTMLParagraphElement>('#login-error')!;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.textContent = '';
    const data = new FormData(form);

    try {
      const { token, user } = await api.login(String(data.get('email')), String(data.get('password')));
      setSession(token, user);
      navigate('/');
    } catch (err) {
      errorEl.textContent = err instanceof Error ? err.message : 'Login failed';
    }
  });
}
