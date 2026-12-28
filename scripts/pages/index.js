
import { auth, db, isFirebaseConfigComplete } from '../shared/firebase.js';
import * as sdk from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

// Login credentials must never remain in the page URL.
if (location.search) {
    history.replaceState(null, '', location.pathname);
}

/* ==========================================
   01. FIREBASE AUTHENTICATION
========================================== */


const DASHBOARD_URL = 'dashboard.html';


/* ==========================================
   02. HTML ELEMENTS
========================================== */

const $ = id => document.getElementById(id);

let ready = false;

const email = $('email');

const password = $('password');

const loginButton = $('loginButton');

const loginMessage = $('loginMessage');

const recoveryMessage = $('recoveryMessage');

const recoveryDialog = $('recoveryDialog');


/* ==========================================
   03. BACKGROUND ARTWORK
========================================== */

async function checkArtwork() {

    const files = [

        '3984ccc7e83e187a.svg',

        'fcdbb32e9e691404.svg',

        'cf4f7eef7e4836d7.svg'

    ];


    const checks = await Promise.all(

        files.map(file => new Promise(resolve => {

            const image = new Image();

            image.onload = () => resolve(true);

            image.onerror = () => resolve(false);

            image.src = 'assets/' + file;

        }))

    );


    // Use original Figma assets if all are available.
    // Otherwise retain the CSS background.

    if (checks.every(Boolean)) {

        $('artwork').classList.add('loaded');

    }

}

checkArtwork();


/* ==========================================
   04. LIGHT AND DARK MODE
========================================== */

function applyTheme(theme) {

    const light = theme === 'light';


    document.documentElement.dataset.theme =
        light ? 'light' : 'dark';


    $('themeToggle').textContent =
        light ? 'Dark mode' : 'Light mode';


    $('themeToggle').setAttribute(

        'aria-pressed',

        String(light)

    );

}


/* Retrieve saved theme */

try {

    applyTheme(

        localStorage.getItem('safezone-theme') === 'light'

        ? 'light'

        : 'dark'

    );

} catch {

    applyTheme('dark');

}


/* Theme Switch Button */

$('themeToggle').addEventListener('click', () => {

    const theme =

        document.documentElement.dataset.theme === 'dark'

        ? 'light'

        : 'dark';


    applyTheme(theme);


    try {

        localStorage.setItem(

            'safezone-theme',

            theme

        );

    } catch {

        // Continue if local storage is unavailable.

    }

});


/* ==========================================
   05. SHOW AND HIDE PASSWORD
========================================== */

$('showPassword').addEventListener('click', () => {

    const visible = password.type === 'password';


    password.type = visible

        ? 'text'

        : 'password';


    $('showPassword').textContent = visible

        ? 'Hide'

        : 'Show';


    $('showPassword').setAttribute(

        'aria-label',

        visible ? 'Hide password' : 'Show password'

    );


    $('showPassword').setAttribute(

        'aria-pressed',

        String(visible)

    );

});


/* ==========================================
   06. VALIDATION AND STATUS MESSAGES
========================================== */

function message(element, text, success = false) {

    element.textContent = text;


    element.classList.toggle(

        'success',

        success

    );


    element.hidden = !text;

}


/* Validate Email Address */

function validEmail(input) {

    return input.value.trim() !== ''

        && input.validity.valid;

}


/* Display Invalid Input */

function invalid(input, text, target) {

    input.setAttribute(

        'aria-invalid',

        'true'

    );


    message(target, text);

    input.focus();

}


/* Clear Errors When User Starts Typing */

for (const field of [

    email,

    password,

    $('recoveryEmail')

]) {

    field.addEventListener('input', () => {

        field.removeAttribute('aria-invalid');


        message(

            field.id === 'recoveryEmail'

            ? recoveryMessage

            : loginMessage,

            ''

        );

    });

}


/* ==========================================
   07. LOADING INDICATOR
========================================== */

function loading(active) {

    loginButton.disabled = active;


    $('loginSpinner').hidden = !active;


    $('loginButtonText').textContent = active

        ? 'Signing in…'

        : 'Enter command centre';


    $('loginForm').setAttribute(

        'aria-busy',

        String(active)

    );

}


/* ==========================================
   08. FIREBASE ERROR HANDLING
========================================== */

function errorText(error) {

    if (error?.code?.startsWith('auth/api-key-not-valid')) {

        return 'Firebase rejected this API key. Copy the current key from the FYP web app config, then check its localhost and Authentication API restrictions.';

    }

    switch (error?.code) {


        case 'auth/invalid-credential':

        case 'auth/user-not-found':

        case 'auth/wrong-password':

            return 'Incorrect email address or password.';


        case 'auth/invalid-email':

            return 'Enter a valid email address.';


        case 'auth/user-disabled':

            return 'This account has been disabled. Contact your administrator.';


        case 'auth/too-many-requests':

            return 'Too many attempts. Please try again later.';


        case 'auth/network-request-failed':

            return 'Network connection failed. Please try again.';


        case 'auth/operation-not-allowed':

            return 'Email/password sign-in is not enabled.';


        case 'auth/unauthorized-domain':

            return 'This website domain is not authorized. Add localhost under Authentication settings > Authorized domains.';


        case 'auth/invalid-api-key':

        case 'auth/api-key-not-valid':

            return 'Firebase rejected the web app API key. Recheck the config in firebase.js.';


        case 'permission-denied':

            return 'Cannot verify your admin profile. Publish firestore.rules and add your users/{UID} profile in Firestore.';


        case 'unavailable':

            return 'Firestore is unavailable. Check your connection and Firestore rules.';


        default:

            return `Authentication failed (${error?.code || 'unknown error'}). Check the Firebase settings and browser console.`;

    }

}


/* ==========================================
   09. SUPER ADMIN ROLE VERIFICATION
========================================== */

async function isAdmin(user) {
    const profile = await getDoc(doc(db, 'users', user.uid));
    return profile.exists()
        && profile.data().role === 'super_admin'
        && profile.data().status !== 'disabled';

}


/* ==========================================
   10. INITIALISE FIREBASE
========================================== */

async function initialise() {


    // Do not connect if placeholders have not
    // been replaced with actual configuration.

    if (!isFirebaseConfigComplete) {

        return;

    }


    loading(true);


    try {

        await auth.authStateReady();


        ready = true;


        $('authNotice').textContent =

            'Restricted access • Firebase authentication';


        /* Check Existing Login Session */

        if (auth.currentUser) {

            let authorised = false;


            try {

                authorised = await isAdmin(

                    auth.currentUser

                );

            } catch {

                authorised = false;

            }


            if (authorised) {

                location.replace(DASHBOARD_URL);

                return;

            }


            await sdk.signOut(auth);

        }


    } catch (error) {

        ready = false;


        $('authNotice').textContent =

            'Authentication service unavailable';


        message(

            loginMessage,

            'Unable to initialise authentication. Check Firebase configuration and network access.'

        );


    } finally {

        loading(false);

    }

}


/* ==========================================
   11. LOGIN FORM SUBMISSION
========================================== */

$('loginForm').addEventListener(

    'submit',

    async event => {


        event.preventDefault();


        message(loginMessage, '');


        /* Validate Email Address */

        if (!validEmail(email)) {

            invalid(

                email,

                'Enter a valid email address.',

                loginMessage

            );

            return;

        }


        /* Validate Password */

        if (!password.value) {

            invalid(

                password,

                'Enter your password.',

                loginMessage

            );

            return;

        }


        /* Verify Firebase Connection */

        if (!ready) {

            message(

                loginMessage,

                'Firebase authentication is not connected. Configure the project before signing in.'

            );

            return;

        }


        loading(true);


        try {


            /* Remember Me Function */

            await sdk.setPersistence(

                auth,

                $('rememberMe').checked

                ? sdk.browserLocalPersistence

                : sdk.browserSessionPersistence

            );


            /* Sign In Using Firebase */

            const credential =

                await sdk.signInWithEmailAndPassword(

                    auth,

                    email.value.trim(),

                    password.value

                );


            /* Verify Super Admin Permission */

            if (!await isAdmin(credential.user)) {

                await sdk.signOut(auth);


                password.value = '';


                message(

                    loginMessage,

                    'Access denied. This portal is restricted to authorised Super Admin accounts.'

                );


                return;

            }


            /* Successful Authentication */

            password.value = '';


            message(

                loginMessage,

                'Authentication successful. Opening command centre…',

                true

            );


            /* Redirect to Dashboard */

            location.replace(DASHBOARD_URL);


        } catch (error) {


            console.error('Firebase sign-in failed:', error.code || error.name);

            /* End Unauthorised or Failed Session */

            if (auth.currentUser) {

                try {

                    await sdk.signOut(auth);

                } catch {

                    // Do not continue to dashboard.

                }

            }


            message(

                loginMessage,

                errorText(error)

            );


        } finally {

            loading(false);

        }

    }

);


/* ==========================================
   12. OPEN PASSWORD RECOVERY DIALOG
========================================== */

$('forgotPassword').addEventListener('click', () => {


    $('recoveryEmail').value =

        email.value.trim();


    $('recoveryEmail').removeAttribute(

        'aria-invalid'

    );


    message(recoveryMessage, '');


    recoveryDialog.showModal();


    $('recoveryEmail').focus();

});


/* ==========================================
   13. CLOSE PASSWORD RECOVERY DIALOG
========================================== */

for (const id of [

    'closeRecovery',

    'cancelRecovery'

]) {

    $(id).addEventListener('click', () => {

        recoveryDialog.close();

    });

}


recoveryDialog.addEventListener('close', () => {

    $('forgotPassword').focus();

});


/* ==========================================
   14. PASSWORD RESET REQUEST
========================================== */

$('recoveryForm').addEventListener(

    'submit',

    async event => {


        event.preventDefault();


        message(recoveryMessage, '');


        const field = $('recoveryEmail');


        /* Validate Recovery Email */

        if (!validEmail(field)) {

            invalid(

                field,

                'Enter a valid email address.',

                recoveryMessage

            );


            return;

        }


        /* Verify Firebase Connection */

        if (!ready) {

            message(

                recoveryMessage,

                'Password recovery requires a connected Firebase project.'

            );


            return;

        }


        const button = $('resetButton');


        button.disabled = true;

        button.textContent = 'Sending…';


        const confirmation =

            'If an account exists for this email address, a password reset link will be sent. Check your inbox.';


        try {


            /* Send Password Reset Email */

            await sdk.sendPasswordResetEmail(

                auth,

                field.value.trim()

            );


            message(

                recoveryMessage,

                confirmation,

                true

            );


        } catch (error) {


            /* Avoid Revealing Registered Accounts */

            if (error.code === 'auth/user-not-found') {

                message(

                    recoveryMessage,

                    confirmation,

                    true

                );

            } else {

                message(

                    recoveryMessage,

                    errorText(error)

                );

            }


        } finally {


            button.disabled = false;

            button.textContent = 'Send reset link';

        }

    }

);


/* ==========================================
   15. START APPLICATION
========================================== */

initialise();
