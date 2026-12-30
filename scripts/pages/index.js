import { isSupabaseConfigured, supabase } from '../shared/supabase.js';

const $ = id => document.getElementById(id);
const accessRole = 'super_admin';
const destination = 'dashboard.html';
const loginForm = $('loginForm');
const loginButton = $('loginButton');
const loginMessage = $('loginMessage');
const recoveryDialog = $('recoveryDialog');

function setMessage(element, text, success = false) {
  element.textContent = text;
  element.hidden = !text;
  element.classList.toggle('success', success);
  element.classList.toggle('error', Boolean(text) && !success);
}

function setLoading(loading) {
  loginButton.disabled = loading;
  $('loginSpinner').hidden = !loading;
  $('loginButtonText').textContent = loading ? 'Signing in…' : 'Enter command centre';
}

function roleName() {
  return 'Super Admin';
}

function applyTheme(theme) {
  const light = theme === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  $('themeToggle').textContent = light ? 'Dark mode' : 'Light mode';
  $('themeToggle').setAttribute('aria-pressed', String(light));
}

try {
  applyTheme(localStorage.getItem('safezone-theme') === 'light' ? 'light' : 'dark');
} catch {
  applyTheme('dark');
}

$('themeToggle').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('safezone-theme', next); } catch { /* Theme still updates for this page. */ }
});

$('showPassword').addEventListener('click', () => {
  const input = $('password');
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  $('showPassword').textContent = visible ? 'Hide' : 'Show';
  $('showPassword').setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  $('showPassword').setAttribute('aria-pressed', String(visible));
});

async function getActiveProfile(user) {
  const { data, error } = await supabase.from('profiles')
    .select('id,email,display_name,role,status')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function initialise() {
  if (!isSupabaseConfigured) {
    $('authNotice').textContent = 'Supabase is not connected. Add the project URL and publishable/anon key to .env.';
    loginButton.disabled = true;
    return;
  }
  $('authNotice').textContent = 'Supabase Auth · role-protected access';
  setLoading(true);
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data.session?.user) {
      const profile = await getActiveProfile(data.session.user);
      if (profile?.status === 'active' && profile.role === accessRole) {
        location.replace(destination);
        return;
      }
      await supabase.auth.signOut();
    }
  } catch (error) {
    $('authNotice').textContent = `Supabase is unavailable: ${error.message}`;
  } finally {
    setLoading(false);
  }
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  if (!isSupabaseConfigured) {
    setMessage(loginMessage, 'Supabase is not configured. Add the values to .env and restart npm start.');
    return;
  }
  setLoading(true);
  setMessage(loginMessage, '');
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: $('email').value.trim(),
      password: $('password').value,
    });
    if (error) throw error;
    const profile = await getActiveProfile(data.user);
    if (!profile || profile.status !== 'active' || profile.role !== accessRole) {
      await supabase.auth.signOut();
      $('password').value = '';
      throw new Error(`This account is not an active ${roleName()} account.`);
    }
    $('password').value = '';
    setMessage(loginMessage, 'Signed in. Opening your workspace…', true);
    location.replace(destination);
  } catch (error) {
    setMessage(loginMessage, error.message || 'Sign-in failed. Check your credentials and Supabase settings.');
  } finally {
    setLoading(false);
  }
});

$('forgotPassword').addEventListener('click', () => {
  $('recoveryEmail').value = $('email').value.trim();
  setMessage($('recoveryMessage'), '');
  recoveryDialog.showModal();
});

$('closeRecovery').addEventListener('click', () => recoveryDialog.close());
$('cancelRecovery').addEventListener('click', () => recoveryDialog.close());
$('recoveryForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!isSupabaseConfigured) {
    setMessage($('recoveryMessage'), 'Supabase is not configured yet.');
    return;
  }
  const button = $('resetButton');
  button.disabled = true;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail($('recoveryEmail').value.trim(), {
      redirectTo: `${location.origin}/`,
    });
    if (error) throw error;
    setMessage($('recoveryMessage'), 'If the account exists, a password reset email has been sent.', true);
  } catch (error) {
    setMessage($('recoveryMessage'), error.message || 'Could not request a reset email.');
  } finally {
    button.disabled = false;
  }
});

initialise();
