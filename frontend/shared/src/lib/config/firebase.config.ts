import { getAuth } from 'firebase/auth';
import { initializeApp } from "firebase/app";
import { firebaseDeploymentConfig } from './firebase.deployment';
//Comments from Firebase itself:
// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = firebaseDeploymentConfig ?? {
    apiKey: "AIzaSyC7HN7PSyHP4RB8UyeFvpo77a3UzoR5ztM",
    authDomain: "hinkle-51fe0.firebaseapp.com",
    projectId: "hinkle-51fe0",
    storageBucket: "hinkle-51fe0.firebasestorage.app",
    messagingSenderId: "785052848428",
    appId: "1:785052848428:web:25a903a75706ec35e61c89",
    measurementId: "G-73TGHV1SKW"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// export const employeeRegistrationAuth = getAuth(
//     initializeApp(firebaseConfig, 'employee-registration')
// );

const employeeRegistrationApp = initializeApp(
    firebaseConfig,
    'employee-registration'
);

export const employeeRegistrationAuth = getAuth(employeeRegistrationApp);
