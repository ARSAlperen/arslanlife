export const getAuth = () => ({});
export const signInAnonymously = async () => ({ user: { uid: "u1" } });
export const signInWithEmailAndPassword = async (a, e) => ({ user: { uid: "u1", email: e } });
