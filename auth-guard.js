import { auth, db, isFirebaseConfigComplete } from './firebase.js';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';

window.safeZoneSignOut = () => signOut(auth);

async function requireSuperAdmin() {
  try {
    if (!isFirebaseConfigComplete) throw new Error('Firebase is not configured');

    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) throw new Error('Sign-in required');

    const profile = await getDoc(doc(db, 'users', user.uid));
    if (
      !profile.exists()
      || profile.data().role !== 'super_admin'
      || profile.data().status === 'disabled'
    ) {
      await signOut(auth);
      throw new Error('Administrator access required');
    }

    onAuthStateChanged(auth, currentUser => {
      if (!currentUser) window.location.replace('index.html');
    });

    document.documentElement.style.visibility = '';
  } catch (error) {
    console.warn('SafeZone page access denied:', error.code || error.message);
    window.location.replace('index.html');
  }
}

requireSuperAdmin();
