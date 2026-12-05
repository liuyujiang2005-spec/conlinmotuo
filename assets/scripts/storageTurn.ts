// Browsers cache localStorage per renderer. Hand the latest write between concurrent
// tabs in one read/write transaction while the lasting daily record stays in localStorage.
export async function coordinateTabs<T>(key: string, update: (recent?: T) => T | undefined): Promise<boolean> {
    let database: IDBDatabase | undefined;
    let granted: T | undefined;
    try {
        if (!globalThis.indexedDB) return !!update();
        database = await new Promise<IDBDatabase>((resolve, reject) => {
            const open = indexedDB.open(key, 1);
            open.onupgradeneeded = () => open.result.createObjectStore('handoff');
            open.onsuccess = () => resolve(open.result);
            open.onerror = () => reject(open.error);
        });
        const transaction = database.transaction('handoff', 'readwrite');
        const store = transaction.objectStore('handoff');
        const read = store.get(key);
        await new Promise<void>((resolve, reject) => {
            transaction.oncomplete = () => resolve();
            transaction.onabort = () => reject(transaction.error);
            read.onsuccess = () => {
                const last = read.result;
                granted = update(last?.until > Date.now() ? last.entry : undefined);
                if (granted) store.put({entry: granted, until: Date.now() + 60_000}, key);
            };
        });
        return !!granted;
    } catch {
        // A denied database still permits the regular single-instance storage path.
        return !!(granted || update());
    } finally {
        database?.close();
    }
}
