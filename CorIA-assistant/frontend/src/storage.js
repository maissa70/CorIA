export async function documentsDB(operation, value) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('coria-patient', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('documents', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Stockage indisponible'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('documents', operation === 'getAll' ? 'readonly' : 'readwrite');
      const store = transaction.objectStore('documents');
      const request = operation === 'getAll' ? store.getAll() : store[operation](value);
      transaction.oncomplete = () => resolve(operation === 'getAll' ? request.result.sort((a, b) => b.date.localeCompare(a.date)) : request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Enregistrement interrompu'));
    });
  } finally { db.close(); }
}
