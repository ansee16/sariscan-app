import {all,get,put,remove,findBarcode,exportAll,uid} from "./database.js";
import {BarcodeScanner} from "./scanner.js";

const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(Number(n)||0);
const dateText=v=>new Date(v).toLocaleString();
let mode="household",page="home",profile={name:"User",language:"en"},activeStoreId=null,scanner=null,scanBusy=false,selectedImage=null,saleCart=[];
let language="en";
const copy={
 en:{home:"Home",scan:"Scan",products:"Products",transactions:"Records",settings:"Settings",household:"Household Mode",store:"Store Mode",welcome:"Good day!",saved:"Saved products",recent:"Recent activity",empty:"No activity yet. Scan or add your first product.",scanProduct:"Scan product",addProduct:"Add product",viewAll:"View all",spending:"Recorded spending this month",sales:"Recorded sales this month",shopping:"Shopping list",stock:"Low stock"},
 fil:{home:"Home",scan:"I-scan",products:"Mga produkto",transactions:"Mga tala",settings:"Settings",household:"Pambahay na Mode",store:"Tindahan na Mode",welcome:"Magandang araw!",saved:"Naka-save na produkto",recent:"Kamakailang aktibidad",empty:"Wala pang aktibidad. Mag-scan o magdagdag ng produkto.",scanProduct:"Mag-scan ng produkto",addProduct:"Magdagdag",viewAll:"Tingnan lahat",spending:"Gastos ngayong buwan",sales:"Benta ngayong buwan",shopping:"Listahan ng bibilhin",stock:"Kaunti na ang stock"}
};
const t=k=>copy[language]?.[k]||copy.en[k]||k;
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
function setOnline(){const online=navigator.onLine;$("connectionStatus").textContent=online?"● Online":"● Offline";$("connectionStatus").style.color=online?"#167a4a":"#9a6720";}
window.addEventListener("online",()=>{setOnline();toast("Connection restored. Local data is available.");});
window.addEventListener("offline",()=>{setOnline();toast("You are offline. Changes remain saved on this device.");});

async function init(){
  setOnline();
  const saved=await get("meta","profile");
  if(saved){profile={...profile,...saved};language=profile.language||"en";showWorkspace();}
  else $("authView").hidden=false;
  $("guestBtn").onclick=()=>{profile={name:"User",language};put("meta",{id:"profile",...profile});showWorkspace();};
  $("loginBtn").onclick=()=>toast("Cloud login is not configured. Use the local workspace or configure Firebase as described in README.");
  $("passwordToggle").onclick=()=>{const p=$("passwordInput");p.type=p.type==="password"?"text":"password";$("passwordToggle").textContent=p.type==="password"?"Show":"Hide";};
  $("modeBtn").onclick=()=>$("modeMenu").hidden=!$("modeMenu").hidden;
  $("modeMenu").querySelectorAll("button").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;$("modeMenu").hidden=true;refresh();});
  document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>navigate(b.dataset.page));
  document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>navigate(b.dataset.go));
  $("languageBtn").onclick=()=>setLanguage(language==="en"?"fil":"en");
  $("languageSelect").onchange=e=>setLanguage(e.target.value);
  $("profileBtn").onclick=()=>navigate("settings");
  $("addProductBtn").onclick=()=>openProduct();
  $("productForm").onsubmit=saveProduct;
  $("pImage").onchange=previewImage;
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());
  $("startScanBtn").onclick=startScanner;$("stopScanBtn").onclick=stopScanner;$("torchBtn").onclick=toggleTorch;
  $("manualScanBtn").onclick=()=>lookupBarcode($("manualBarcode").value.trim());
  $("productSearch").oninput=renderProducts;$("categoryFilter").onchange=renderProducts;
  $("newTransactionBtn").onclick=openSale;$("addSaleItemBtn").onclick=addSaleItem;$("salePaid").oninput=updateChange;$("saleForm").onsubmit=completeSale;
  $("addShoppingBtn").onclick=addShopping;$("saveBudgetBtn").onclick=saveBudget;
  $("addStoreBtn").onclick=()=>$("storeDialog").showModal();$("storeForm").onsubmit=saveStore;
  $("saveSettingsBtn").onclick=saveSettings;$("logoutBtn").onclick=()=>{stopScanner();$("workspace").hidden=true;$("bottomNav").hidden=true;$("authView").hidden=false;};
  $("exportBtn").onclick=downloadExport;
  refresh();
}
function showWorkspace(){$("authView").hidden=true;$("workspace").hidden=false;$("bottomNav").hidden=false;$("displayName").value=profile.name||"User";$("languageSelect").value=language;refresh();}
function navigate(next){page=next;document.querySelectorAll(".page").forEach(p=>p.hidden=p.id!==`${next}Page`);document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===next));if(next==="scan"){}if(next==="products")renderProducts();if(next==="transactions")renderTransactions();if(next==="shopping")renderShopping();if(next==="stores")renderStores();if(next==="settings")renderStoreOptions();}
async function refresh(){if($("workspace").hidden)return;
  $("modeBtn").textContent=(mode==="household"?t("household"):t("store"))+" ▾";
  $("welcomeTitle").textContent=`${t("welcome")} ${profile.name||"User"}`;
  $("welcomeSub").textContent=mode==="household"?"Your household, organized.":"Your store, under control.";
  $("heroLabel").textContent=mode==="household"?"HOUSEHOLD OVERVIEW":"STORE OVERVIEW";
  const txs=await all("transactions"),products=await all("products"),shopping=await all("shopping");
  const month=new Date();const monthly=txs.filter(x=>{const d=new Date(x.createdAt);return d.getMonth()===month.getMonth()&&d.getFullYear()===month.getFullYear()&&(mode==="household"?x.type==="purchase":x.type==="sale");}).reduce((s,x)=>s+x.total,0);
  $("heroValue").textContent=money(monthly);$("heroCaption").textContent=mode==="household"?t("spending"):t("sales");
  $("statProducts").textContent=products.length;$("statTransactions").textContent=txs.length;$("statShopping").textContent=shopping.filter(x=>!x.done).length;
  $("statOneLabel").textContent=t("saved");$("statTwoLabel").textContent=t("transactions");$("statThreeLabel").textContent=t("shopping");
  $("recentTitle").textContent=t("recent");$("quickScan").textContent=t("scanProduct");$("quickProduct").textContent=t("addProduct");$("quickTransactions").textContent=t("transactions");$("quickSettings").textContent=t("settings");
  const recent=txs.sort((a,b)=>b.createdAt-a.createdAt).slice(0,4);
  $("recentActivity").innerHTML=recent.length?recent.map(x=>`<div class="activity-row"><div><b>${escapeHTML(x.label||"Transaction")}</b><small>${dateText(x.createdAt)}</small></div><strong>${money(x.total)}</strong></div>`).join(""):`<p class="empty">${t("empty")}</p>`;
  const low=products.filter(p=>p.stock!==undefined&&p.stock<=5);$("alerts").innerHTML=mode==="store"&&low.length?`<div class="alert">⚠ ${low.length} product(s) have low stock (5 or fewer units).</div>`:"";
  if(page==="home")navigate("home");
}
function escapeHTML(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function openProduct(product=null,barcode=""){
  selectedImage=product?.image||null;$("productForm").reset();$("editProductId").value=product?.id||"";
  $("productDialogTitle").textContent=product?"Edit product":"Add product";
  $("pName").value=product?.name||"";$("pBarcode").value=product?.barcode||barcode;$("pBrand").value=product?.brand||"";
  $("pCategory").value=product?.category||"";$("pPrice").value=product?.price??0;$("pCost").value=product?.cost??0;$("pUnit").value=product?.unit||"";
  $("pDescription").value=product?.description||"";$("pStock").value=product?.stock??0;
  $("imagePreview").hidden=!selectedImage;if(selectedImage)$("imagePreview").src=selectedImage;
  $("stockField").hidden=mode!=="store";$("productDialog").showModal();
}
async function previewImage(e){const f=e.target.files[0];if(!f)return;if(f.size>4*1024*1024){toast("Image must be 4 MB or smaller.");e.target.value="";return;}selectedImage=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f);});$("imagePreview").src=selectedImage;$("imagePreview").hidden=false;}
async function saveProduct(e){e.preventDefault();const name=$("pName").value.trim(),barcode=$("pBarcode").value.trim();if(!name){toast("Product name is required.");return;}
  const oldId=$("editProductId").value,existing=barcode?await findBarcode(barcode):null;if(existing&&existing.id!==oldId){toast("That barcode is already saved. Open the existing product instead.");return;}
  const old=oldId?await get("products",oldId):null;const p={id:oldId||uid(),name,barcode,brand:$("pBrand").value.trim(),category:$("pCategory").value.trim()||"Uncategorized",price:Number($("pPrice").value)||0,cost:Number($("pCost").value)||0,unit:$("pUnit").value.trim(),description:$("pDescription").value.trim(),image:selectedImage||old?.image||"",stock:mode==="store"?Math.max(0,Number($("pStock").value)||0):(old?.stock),createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()};
  await put("products",p);await put("activity",{id:uid(),label:`Product ${old?"updated":"registered"}: ${name}`,createdAt:Date.now()});$("productDialog").close();toast("Product saved.");renderProducts();refresh();}
async function renderProducts(){const products=await all("products"),q=($("productSearch").value||"").toLowerCase(),cat=$("categoryFilter").value;
  const cats=[...new Set(products.map(p=>p.category).filter(Boolean))];$("categoryFilter").innerHTML='<option value="">All categories</option>'+cats.map(c=>`<option>${escapeHTML(c)}</option>`).join("");$("categoryFilter").value=cat;
  const list=products.filter(p=>(!cat||p.category===cat)&&[p.name,p.brand,p.barcode].some(v=>(v||"").toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
  $("productList").innerHTML=list.length?list.map(p=>`<article class="product-card"><img class="product-img" src="${p.image||placeholder()}" alt=""><div class="product-info"><b>${escapeHTML(p.name)}</b><small>${escapeHTML(p.brand||"")}${p.barcode?" · "+escapeHTML(p.barcode):""}</small><strong>${money(p.price)} ${mode==="store"&&p.stock!==undefined?" · Stock "+p.stock:""}</strong></div><div class="mini-actions"><button data-edit="${p.id}">Edit</button><button data-delete="${p.id}">Delete</button></div></article>`).join(""):`<div class="list-card"><p class="empty">No matching products. Add one manually or scan a barcode.</p></div>`;
  $("productList").querySelectorAll("[data-edit]").forEach(b=>b.onclick=async()=>openProduct(await get("products",b.dataset.edit)));
  $("productList").querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this product?")){await remove("products",b.dataset.delete);renderProducts();refresh();toast("Product deleted.");}});
}
function placeholder(){return "data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100%" height="100%" fill="#eaf2ec"/><text x="50%" y="55%" text-anchor="middle" font-size="35" fill="#6d9b7c">▤</text></svg>`);}
async function startScanner(){try{if(!navigator.mediaDevices?.getUserMedia)throw new Error("Camera access is unavailable. Open this app using HTTPS or localhost.");scanner=new BarcodeScanner($("cameraVideo"),lookupBarcode,msg=>$("scanMessage").textContent=msg);await scanner.start();$("startScanBtn").disabled=true;$("stopScanBtn").disabled=false;$("torchBtn").disabled=false;}catch(e){$("scanMessage").textContent=e.message;toast(e.message);}}
function stopScanner(){scanner?.stop();$("startScanBtn").disabled=false;$("stopScanBtn").disabled=true;$("torchBtn").disabled=true;}
async function toggleTorch(){try{const state=await scanner.toggleTorch();$("torchBtn").textContent=state?"Turn flashlight off":"Flashlight";}catch(e){toast(e.message);}}
async function lookupBarcode(code){if(!code)return toast("Enter or scan a barcode first.");if(scanBusy)return;scanBusy=true;try{const product=await findBarcode(code);if(product){$("scanResult").innerHTML=`<div class="list-card"><b>${escapeHTML(product.name)}</b><p class="small">${escapeHTML(product.brand||"")} · ${money(product.price)}</p><button id="openFoundProduct" class="btn secondary">View / edit product</button></div>`;$("openFoundProduct").onclick=()=>openProduct(product);toast("Saved product found.");}else{$("scanResult").innerHTML=`<div class="list-card"><b>New barcode: ${escapeHTML(code)}</b><p class="small">No matching product exists in your local catalog. Register its details manually.</p><button id="registerFoundProduct" class="btn primary">Register product</button></div>`;$("registerFoundProduct").onclick=()=>openProduct(null,code);toast("Barcode not found in your saved products.");}}finally{setTimeout(()=>scanBusy=false,900);}}
async function renderTransactions(){const txs=(await all("transactions")).sort((a,b)=>b.createdAt-a.createdAt);$("transactionList").innerHTML=txs.length?txs.map(x=>`<div class="transaction-row"><div><b>${escapeHTML(x.label||"Transaction")}</b><small>${dateText(x.createdAt)} · ${x.items?.length||0} item(s)</small></div><strong>${money(x.total)}</strong></div>`).join(""):`<p class="empty">No transactions recorded yet.</p>`;}
async function openSale(){const products=await all("products");if(!products.length)return toast("Add products before creating a sale.");$("saleProduct").innerHTML=products.map(p=>`<option value="${p.id}">${escapeHTML(p.name)} — ${money(p.price)}${p.stock!==undefined?" (stock "+p.stock+")":""}</option>`).join("");saleCart=[];renderCart();$("saleDialog").showModal();}
async function addSaleItem(){const p=await get("products",$("saleProduct").value),qty=Math.max(1,Number($("saleQty").value)||1);if(!p)return;if(mode==="store"&&p.stock!==undefined&&p.stock<qty){toast("Not enough stock for this quantity.");return;}const found=saleCart.find(x=>x.productId===p.id);if(found)found.qty+=qty;else saleCart.push({productId:p.id,name:p.name,price:p.price,qty});renderCart();}
function renderCart(){$("saleCart").innerHTML=saleCart.length?saleCart.map((x,i)=>`<div class="shopping-row"><span>${escapeHTML(x.name)} × ${x.qty}</span><b>${money(x.price*x.qty)}</b><button class="mini-actions" data-remove-cart="${i}">×</button></div>`).join(""):`<p class="empty">No items added.</p>`;$("saleCart").querySelectorAll("[data-remove-cart]").forEach(b=>b.onclick=()=>{saleCart.splice(Number(b.dataset.removeCart),1);renderCart();});$("saleTotal").textContent=money(saleCart.reduce((s,x)=>s+x.price*x.qty,0));updateChange();}
function updateChange(){const total=saleCart.reduce((s,x)=>s+x.price*x.qty,0),paid=Number($("salePaid").value)||0;$("saleChange").textContent=`${paid>=total?"Change":"Still due"}: ${money(Math.abs(paid-total))}`;}
async function completeSale(e){e.preventDefault();if(!saleCart.length)return toast("Add at least one item.");const total=saleCart.reduce((s,x)=>s+x.price*x.qty,0),paid=Number($("salePaid").value)||0;if(paid<total)return toast("Payment is less than the total.");if(mode!=="store")return toast("Switch to Store Mode to record a sale.");const store=await get("stores",activeStoreId);if(!store)return toast("Create or select a store first.");
  for(const item of saleCart){const p=await get("products",item.productId);if(p.stock!==undefined&&p.stock<item.qty)return toast(`Not enough stock: ${p.name}`);}
  for(const item of saleCart){const p=await get("products",item.productId);p.stock=(p.stock??0)-item.qty;await put("products",p);}
  await put("transactions",{id:uid(),type:"sale",storeId:activeStoreId,label:store.name+" sale",items:saleCart,total,paid,change:paid-total,createdAt:Date.now()});
  $("saleDialog").close();toast("Sale saved and inventory updated.");renderTransactions();refresh();}
async function addShopping(){const name=$("shoppingName").value.trim(),qty=Math.max(1,Number($("shoppingQty").value)||1);if(!name)return toast("Enter a product name.");await put("shopping",{id:uid(),name,qty,price:0,done:false,createdAt:Date.now()});$("shoppingName").value="";renderShopping();refresh();}
async function renderShopping(){const items=await all("shopping");$("shoppingList").innerHTML=items.length?items.map(x=>`<div class="shopping-row"><label style="display:flex;align-items:center;gap:8px;margin:0"><input type="checkbox" data-done="${x.id}" ${x.done?"checked":""} style="width:auto">${escapeHTML(x.name)} × ${x.qty}</label><button class="mini-actions" data-remove-shopping="${x.id}">Remove</button></div>`).join(""):`<p class="empty">Your shopping list is empty.</p>`;const total=items.reduce((s,x)=>s+(x.price||0)*x.qty,0);$("shoppingTotal").textContent=money(total);$("shoppingList").querySelectorAll("[data-done]").forEach(b=>b.onchange=async()=>{const x=await get("shopping",b.dataset.done);x.done=b.checked;await put("shopping",x);refresh();});$("shoppingList").querySelectorAll("[data-remove-shopping]").forEach(b=>b.onclick=async()=>{await remove("shopping",b.dataset.removeShopping);renderShopping();refresh();});const budget=await get("budgets","household");$("budgetAmount").value=budget?.amount??"";$("budgetPanel").innerHTML=budget?`Budget set: <b>${money(budget.amount)}</b><p class="small">Recorded household purchases are shown in the dashboard. This MVP does not yet include a full expense-entry workflow.</p>`:`<p class="muted">Set a weekly or monthly target budget.</p>`;}
async function saveBudget(){const amount=Number($("budgetAmount").value);if(!Number.isFinite(amount)||amount<0)return toast("Enter a valid budget.");await put("budgets",{id:"household",amount,updatedAt:Date.now()});renderShopping();toast("Budget saved.");}
async function saveStore(e){e.preventDefault();const name=$("storeNameInput").value.trim();if(!name)return;const store={id:uid(),name,description:$("storeDescriptionInput").value.trim(),createdAt:Date.now()};await put("stores",store);activeStoreId=store.id;$("storeDialog").close();$("storeForm").reset();renderStores();renderStoreOptions();toast("Store created.");}
async function renderStores(){const stores=await all("stores");$("storeList").innerHTML=stores.length?stores.map(s=>`<div class="store-card"><div><b>${escapeHTML(s.name)}</b><small class="small" style="display:block">${escapeHTML(s.description||"")}</small></div><button class="btn ${s.id===activeStoreId?"primary":"secondary"}" data-select-store="${s.id}">${s.id===activeStoreId?"Selected":"Select"}</button></div>`).join(""):`<div class="list-card"><p class="empty">No store profiles yet. Add your first store.</p></div>`;$("storeList").querySelectorAll("[data-select-store]").forEach(b=>b.onclick=()=>{activeStoreId=b.dataset.selectStore;renderStores();renderStoreOptions();toast("Active store changed.");});}
async function renderStoreOptions(){const stores=await all("stores");if(!activeStoreId&&stores.length)activeStoreId=stores[0].id;$("activeStoreSelect").innerHTML=stores.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join("")||'<option value="">No stores created</option>';$("activeStoreSelect").value=activeStoreId||"";}
async function saveSettings(){profile.name=$("displayName").value.trim()||"User";profile.language=language;await put("meta",{id:"profile",...profile});activeStoreId=$("activeStoreSelect").value||activeStoreId;toast("Settings saved.");refresh();}
function setLanguage(next){language=next;profile.language=next;$("languageBtn").textContent=next.toUpperCase();$("languageSelect").value=next;$("bottomNav").querySelectorAll("button").forEach(b=>b.querySelector("small").textContent=t(b.dataset.page==="transactions"?"transactions":b.dataset.page));$("modeBtn").textContent=(mode==="household"?t("household"):t("store"))+" ▾";$("welcomeTitle").textContent=`${t("welcome")} ${profile.name||"User"}`;$("quickScan").textContent=t("scanProduct");$("quickProduct").textContent=t("addProduct");$("recentTitle").textContent=t("recent");}
async function downloadExport(){const data=await exportAll();const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="sariscan-backup.json";a.click();URL.revokeObjectURL(url);toast("Backup exported.");}
if("serviceWorker" in navigator&&location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
init().catch(e=>{console.error(e);toast("Could not initialize local database.");});
