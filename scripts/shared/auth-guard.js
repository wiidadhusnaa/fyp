import { auth, db, isFirebaseConfigComplete } from './firebase.js';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';

window.safeZoneSignOut = () => signOut(auth);

async function requireSuperAdmin() {
  try {
    if (!isFirebaseConfigComplete) throw new Error('Firebase is not configured');

    const authLoading = document.getElementById('authLoading');
    if (authLoading) authLoading.textContent = 'Restoring your Firebase sign-in…';
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) throw new Error('Sign-in required');

    if (authLoading) authLoading.textContent = 'Checking your Firestore administrator profile…';
    const profile = await getDoc(doc(db, 'users', user.uid));
    if (
      !profile.exists()
      || profile.data().role !== 'super_admin'
      || profile.data().status === 'disabled'
    ) {
      await signOut(auth);
      throw new Error('Administrator access required');
    }

    // Expose the already-verified profile to shared UI components without
    // creating another Firebase listener or repeating the privileged query.
    window.safeZoneAdministratorProfile = profile.data();

    onAuthStateChanged(auth, currentUser => {
      if (!currentUser) window.location.replace('index.html');
    });

    const appLayout = document.getElementById('appLayout');
    if (appLayout) appLayout.hidden = false;
    if (authLoading) authLoading.hidden = true;
    return user;
  } catch (error) {
    console.warn('SafeZone page access denied:', error.code || error.message);
    window.location.replace('index.html');
    return null;
  }
}

window.safeZoneAccessReady = requireSuperAdmin();
