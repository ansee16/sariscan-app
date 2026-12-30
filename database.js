const DB_NAME = "sariscan-local";
const DB_VERSION = 1;
const STORES = ["meta","products","stores","transactions","shopping","budgets","expenses","activity"];

export function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{
      const db=req.result;
      for(const name of STORES){
        if(!db.objectStoreNames.contains(name)){
          const store=db.createObjectStore(name,{keyPath:"id"});
          if(name==="products") store.createIndex("barcode","barcode",{unique:false});
          if(name==="transactions") store.createIndex("createdAt","createdAt",{unique:false});
        }
      }
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
export async function all(store){
  const db=await openDB();return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readonly"),r=tx.objectStore(store).getAll();
    r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);
  });
}
export async function get(store,id){
  const db=await openDB();return new Promise((resolve,reject)=>{
    const r=db.transaction(store,"readonly").objectStore(store).get(id);
    r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);
  });
}
export async function put(store,value){
  const db=await openDB();return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readwrite");tx.objectStore(store).put(value);
    tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);
  });
}
export async function remove(store,id){
  const db=await openDB();return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readwrite");tx.objectStore(store).delete(id);
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
  });
}
export async function findBarcode(barcode){
  const products=await all("products");return products.find(p=>p.barcode===barcode)||null;
}
export async function exportAll(){
  const data={};for(const s of STORES)data[s]=await all(s);return data;
}
export function uid(){return crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`;}
