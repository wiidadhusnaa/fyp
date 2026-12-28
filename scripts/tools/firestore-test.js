import { auth, db, isFirebaseConfigComplete } from '../shared/firebase.js';
import { doc, setDoc, getDoc, deleteDoc } from 'firebase/firestore';

const button = document.querySelector('#runCheck');
const addExampleButton = document.querySelector('#addExample');
const result = document.querySelector('#result');

function showConfigError() {
  if (isFirebaseConfigComplete) return false;
  result.textContent = 'Config is incomplete. Add the apiKey and appId from Firebase Console to firebase.js, then reload this page.';
  return true;
}

async function getSignedInUser() {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  result.textContent = 'Sign in with an authorised account first, then return to this page.';
  return null;
}

button.addEventListener('click', async () => {
  if (showConfigError()) return;

  const user = await getSignedInUser();
  if (!user) return;

  const testRef = doc(db, 'connectionTests', user.uid);
  let wroteDocument = false;
  button.disabled = true;
  result.textContent = 'Connecting to Firestore…';

  try {
    await setDoc(testRef, { checkedAt: new Date().toISOString() });
    wroteDocument = true;

    const snapshot = await getDoc(testRef);
    const readMessage = `Firestore connected: ${snapshot.exists()} ${JSON.stringify(snapshot.data())}`;
    console.log('Firestore connected:', snapshot.exists(), snapshot.data());
    result.textContent = readMessage;
  } catch (error) {
    console.error('Firestore connection check failed:', error);
    result.textContent = `Firestore check failed: ${error.code || error.message}`;
  } finally {
    if (wroteDocument) {
      try {
        await deleteDoc(testRef);
        result.textContent += '\nTest document deleted.';
      } catch (error) {
        console.error('Could not delete the Firestore test document:', error);
        result.textContent += `\nCould not delete the test document: ${error.code || error.message}. Check Firestore rules and remove connectionTests/browserTest manually if needed.`;
      }
    }
    button.disabled = false;
  }
});

addExampleButton.addEventListener('click', async () => {
  if (showConfigError()) return;

  const user = await getSignedInUser();
  if (!user) return;

  addExampleButton.disabled = true;
  result.textContent = 'Adding the example user to Firestore…';

  try {
    await setDoc(doc(db, 'users', user.uid), {
      name: user.displayName || 'Test User',
      email: user.email || '',
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    result.textContent = `Your profile was saved to Firestore at users/${user.uid}.`;
    console.log('User profile saved to Firestore:', user.uid);
  } catch (error) {
    console.error('Could not add the example user:', error);
    result.textContent = `Could not add the example user: ${error.code || error.message}. Check that Firestore is created and its rules allow this write.`;
  } finally {
    addExampleButton.disabled = false;
  }
});
