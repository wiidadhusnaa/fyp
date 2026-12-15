import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAqPXc9ve5Rl4dOXEsbxw_Hg_wl2mHMPX0',
  authDomain: 'fypi-7816d.firebaseapp.com',
  projectId: 'fypi-7816d',
  storageBucket: 'fypi-7816d.firebasestorage.app',
  messagingSenderId: '149080429085',
  appId: '1:149080429085:web:2389c08c69ff422f8c6cf4',
};

export const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const isFirebaseConfigComplete =
  Boolean(firebaseConfig.apiKey && firebaseConfig.appId);
