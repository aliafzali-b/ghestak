'use strict';

// Local storage. Record: { id, date: "1405-10-03", description, amount }
// A payment is stored with a negative amount, so the total is a plain sum.
const db = (() => {
  const NAME = 'ghestak';
  const STORE = 'debts';
  // Raise only when the structure changes, and add an upgrade step below.
  // Never delete the store: it holds the user's records.
  const VERSION = 1;

  let opening = null;

  function open() {
    opening ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(NAME, VERSION);
      request.onupgradeneeded = (event) => {
        if (event.oldVersion < 1) {
          request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = () => {
        const connection = request.result;
        connection.onclose = () => { opening = null; };
        connection.onversionchange = () => { connection.close(); opening = null; };
        resolve(connection);
      };
      request.onerror = () => { opening = null; reject(request.error); };
    });
    return opening;
  }

  // Resolves only after the transaction is fully committed.
  async function run(mode, work) {
    const connection = await open();
    return new Promise((resolve, reject) => {
      const tx = connection.transaction(STORE, mode);
      let request;
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
      try {
        request = work(tx.objectStore(STORE));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  return {
    all: () => run('readonly', (store) => store.getAll()),
    // Adds the record, or updates it when it already has an id.
    save: (record) => run('readwrite', (store) => store.put(record)),
    remove: (id) => run('readwrite', (store) => store.delete(id)),
    // One transaction: if any record fails, the old data stays.
    replaceAll: (records) => run('readwrite', (store) => {
      store.clear();
      for (const record of records) store.add(record);
    }),
  };
})();
