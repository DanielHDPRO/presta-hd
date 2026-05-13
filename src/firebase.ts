import firebaseAuth from '@react-native-firebase/auth';
import firebaseFirestore from '@react-native-firebase/firestore';
import firebaseStorage from '@react-native-firebase/storage';

const authInstance = firebaseAuth();
const dbInstance = firebaseFirestore();
const storageInstance = firebaseStorage();

export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
