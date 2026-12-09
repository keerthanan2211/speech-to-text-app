import { api } from '../api';
import { setSession } from '../auth';
import { navigate } from '../router';

export function renderSignup(root: HTMLElement) {
  root.innerHTML = `
    <div class="auth-card">
      <h1>Create account</h1>
      <form id="signup-form">
        <label>Name<input type="text" name="name" required minlength="2" /></label>
        <label>Email<input type="email" name="email" required autocomplete="email" /></label>
        <label>Password<input type="password" name="password" required minlength="8" autocomplete="new-password" /></label>
        <p class="muted small">At least 8 characters.</p>
        <p class="error-text" id="signup-error"></p>
        <button type="submit">Sign up</button>
      </form>
      <p class="muted">Already have an account? <a href="#/login">Log in</a></p>
    </div>
  `;

  const form = root.querySelector<HTMLFormElement>('#signup-form')!;
  const errorEl = root.querySelector<HTMLParagraphElement>('#signup-error')!;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.textContent = '';
    const data = new FormData(form);

    try {
      const { token, user } = await api.signup(
        String(data.get('name')),
        String(data.get('email')),
        String(data.get('password')),
      );
      setSession(token, user);
      navigate('/');
    } catch (err) {
      errorEl.textContent = err instanceof Error ? err.message : 'Sign up failed';
    }
  });
}
