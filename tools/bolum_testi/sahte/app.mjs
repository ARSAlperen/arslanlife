let apps = [];
export const initializeApp = (c) => { const a = { c }; apps.push(a); return a; };
export const getApps = () => apps;
export const deleteApp = async (a) => { apps = apps.filter(x => x !== a); };
