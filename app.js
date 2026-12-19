var defaultData = new Array(
  { code: 'Q1', name: 'Egg (1 pc)', cost: 7, price: 9, stock: 60, min: 12, quick: true },
  { code: 'Q2', name: 'Ice Tube', cost: 2, price: 5, stock: 30, min: 5, quick: true },
  { code: 'Q3', name: '3-in-1 Coffee', cost: 7, price: 10, stock: 45, min: 10, quick: true },
  { code: '1001', name: 'Sardines', cost: 21, price: 25, stock: 24, min: 6, quick: false }
);

var inventory = JSON.parse(localStorage.getItem('pos_inv')) || defaultData;
var sales = JSON.parse(localStorage.getItem('pos_sales')) || new Array();
var utang = JSON.parse(localStorage.getItem('pos_utang')) || new Array();
var cart = new Array();
var lastSaleId = null;
var html5QrCode = null;
var scanTarget = 'pos';

function today() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function saveAll() {
  localStorage.setItem('pos_inv', JSON.stringify(inventory));
  localStorage.setItem('pos_sales', JSON.stringify(sales));
  localStorage.setItem('pos_utang', JSON.stringify(utang));
}

function openTab(id, btn) {
  stopScanner();
  document.querySelectorAll('.section').forEach(function(el) { el.classList.remove('active'); });
  document.querySelectorAll('.tab-btn').forEach(function(el) { el.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if (id === 'inventory') renderInventory();
  if (id === 'reports') renderReports();
}

function startScanner(target) {
 var videoStream = null;
var scanInterval = null;

function startScanner(target) {
  scanTarget = target;
  var box = document.getElementById('scannerBox');
  var reader = document.getElementById('reader');
  box.style.display = 'block';
  reader.innerHTML = '<video id="camVideo" style="width:100%; border-radius:6px;" autoplay playsinline></video>';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert('Camera not supported on this browser. Please use Google Chrome on Android or Safari on iPhone.');
    stopScanner();
    return;
  }

  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
    .then(function(stream) {
      videoStream = stream;
      var video = document.getElementById('camVideo');
      video.srcObject = stream;

      if ('BarcodeDetector' in window) {
        var detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
        scanInterval = setInterval(function() {
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            detector.detect(video).then(function(barcodes) {
              if (barcodes.length > 0) {
                var code = barcodes[0].rawValue;
                stopScanner();
                handleScannedCode(code);
              }
            }).catch(function() {});
          }
        }, 400);
      } else {
        alert('Live auto-scan is only supported in Chrome on Android. On iPhone, please type the barcode manually.');
      }
    })
    .catch(function(err) {
      alert('Camera permission denied or unavailable. Please allow camera access in your browser settings.');
      stopScanner();
    });
}

function handleScannedCode(decodedText) {
  if (scanTarget === 'pos') {
    document.getElementById('posScan').value = decodedText;
    addScanned();
  } else if (scanTarget === 'inv') {
    document.getElementById('invCode').value = decodedText;
    var ex = inventory.find(function(i) { return i.code === decodedText; });
    if (ex) {
      document.getElementById('invName').value = ex.name;
      document.getElementById('invCost').value = ex.cost;
      document.getElementById('invPrice').value = ex.price;
      document.getElementById('invStock').value = ex.stock;
      document.getElementById('invMin').value = ex.min;
      document.getElementById('invQuick').checked = ex.quick;
      alert('Existing item found! You can update its stock or price.');
    } else {
      document.getElementById('invName').focus();
    }
  }
}

function stopScanner() {
  if (scanInterval) {
    clearInterval(scanInterval);
    scanInterval = null;
  }
  if (videoStream) {
    videoStream.getTracks().forEach(function(track) { track.stop(); });
    videoStream = null;
  }
  document.getElementById('reader').innerHTML = '';
  document.getElementById('scannerBox').style.display = 'none';
}

    html5QrCode.stop().catch(function(err) { });
  }
}

function printReceiptById(saleId) {
  var s = sales.find(function(x) { return x.id === saleId; });
  if (!s) return;
  var rec = document.getElementById('receiptPrint');
  rec.innerHTML = '';

  function addLine(text, center, bold) {
    var div = document.createElement('div');
    if (center) div.className = 'rec-center';
    if (bold) div.className += ' rec-bold';
    div.textContent = text;
    rec.appendChild(div);
  }

  function addRow(left, right, bold) {
    var div = document.createElement('div');
    div.className = 'rec-row' + (bold ? ' rec-bold' : '');
    var sp1 = document.createElement('span'); sp1.textContent = left;
    var sp2 = document.createElement('span'); sp2.textContent = right;
    div.appendChild(sp1); div.appendChild(sp2);
    rec.appendChild(div);
  }

  function addDivider() {
    var div = document.createElement('div');
    div.className = 'rec-line';
    rec.appendChild(div);
  }

  addLine('ZIKI SARI-SARI STORE', true, true);
  addLine('POS & Inventory Receipt', true, false);
  addDivider();
  addLine('Ref: ' + s.id, false, false);
  addLine('Date: ' + (s.time || s.date), false, false);
  addLine('Mode: ' + s.mode, false, false);
  if (s.customer) addLine('Cust: ' + s.customer, false, false);
  addDivider();

  if (s.items) {
    s.items.forEach(function(item) {
      addLine(item.name, false, false);
      addRow('  ' + item.qty + ' x ₱' + item.price.toFixed(2), '₱' + (item.qty * item.price).toFixed(2), false);
    });
  }

  addDivider();
  addRow('TOTAL DUE:', '₱' + s.total.toFixed(2), true);
  if (s.mode === 'Cash') {
    var paid = s.cash || s.total;
    addRow('CASH PAID:', '₱' + paid.toFixed(2), false);
    addRow('CHANGE:', '₱' + (paid - s.total).toFixed(2), true);
  }
  addDivider();
  addLine('Salamat po sa pagbili!', true, false);
  window.print();
}

function printLastReceipt() {
  if (lastSaleId) printReceiptById(lastSaleId);
}

function renderQuick() {
  var grid = document.getElementById('quickPickGrid');
  grid.innerHTML = '';
  inventory.forEach(function(item) {
    if (item.quick) {
      var b = document.createElement('button');
      b.className = 'quick-btn';
      b.textContent = item.name + ' (₱' + item.price + ')';
      b.onclick = function() { addCart(item.code); };
      grid.appendChild(b);
    }
  });
}

function searchPos() {
  var q = document.getElementById('posScan').value.trim().toLowerCase();
  var box = document.getElementById('searchSuggestions');
  box.innerHTML = '';
  if (!q) return;
  inventory.filter(function(i) {
    return i.code.toLowerCase().indexOf(q) !== -1 || i.name.toLowerCase().indexOf(q) !== -1;
  }).slice(0, 4).forEach(function(item) {
    var b = document.createElement('button');
    b.className = 'quick-btn';
    b.style.marginRight = '6px';
    b.textContent = item.name + ' (₱' + item.price + ')';
    b.onclick = function() { addCart(item.code); document.getElementById('posScan').value = ''; box.innerHTML = ''; };
    box.appendChild(b);
  });
}

function addScanned() {
  var q = document.getElementById('posScan').value.trim().toLowerCase();
  if (!q) return;
  var item = inventory.find(function(i) { return i.code.toLowerCase() === q || i.name.toLowerCase().indexOf(q) !== -1; });
  if (item) {
    addCart(item.code);
    document.getElementById('posScan').value = '';
    document.getElementById('searchSuggestions').innerHTML = '';
  } else {
    alert('Item not found! Add it in the Inventory tab first.');
  }
}

function addCart(code) {
  var item = inventory.find(function(i) { return i.code === code; });
  if (!item) return;
  if (item.stock <= 0) { alert('Out of stock!'); return; }
  var ex = cart.find(function(c) { return c.code === code; });
  if (ex) {
    if (ex.qty + 1 > item.stock) { alert('Not enough stock!'); return; }
    ex.qty++;
  } else {
    cart.push({ code: item.code, name: item.name, cost: item.cost, price: item.price, qty: 1 });
  }
  renderCart();
}

function modQty(idx, delta) {
  var c = cart.at(idx);
  var inv = inventory.find(function(i) { return i.code === c.code; });
  if (c.qty + delta <= 0) { cart.splice(idx, 1); }
  else if (inv && c.qty + delta > inv.stock) { alert('Max stock reached!'); return; }
  else { c.qty += delta; }
  renderCart();
}

function renderCart() {
  var tbody = document.getElementById('cartBody');
  tbody.innerHTML = '';
  var total = 0;
  cart.forEach(function(c, idx) {
    var sub = c.price * c.qty;
    total += sub;
    var r = tbody.insertRow();
    r.insertCell(0).textContent = c.name;
    r.insertCell(1).textContent = '₱' + c.price.toFixed(2);
    var qc = r.insertCell(2);
    var b1 = document.createElement('button'); b1.className = 'btn-qty'; b1.textContent = '-'; b1.onclick = function() { modQty(idx, -1); };
    var sp = document.createElement('span'); sp.textContent = ' ' + c.qty + ' ';
    var b2 = document.createElement('button'); b2.className = 'btn-qty'; b2.textContent = '+'; b2.onclick = function() { modQty(idx, 1); };
    qc.appendChild(b1); qc.appendChild(sp); qc.appendChild(b2);
    r.insertCell(3).textContent = '₱' + sub.toFixed(2);
    var dc = r.insertCell(4);
    var bd = document.createElement('button'); bd.className = 'btn-red'; bd.textContent = 'X'; bd.onclick = function() { modQty(idx, -999); };
    dc.appendChild(bd);
  });
  document.getElementById('lblGrandTotal').textContent = '₱' + total.toFixed(2);
  calcChange();
}

function togglePay() {
  var m = document.getElementById('payMode').value;
  document.getElementById('cashInput').style.display = m === 'Cash' ? 'block' : 'none';
  document.getElementById('changeRow').style.display = m === 'Cash' ? 'flex' : 'none';
  document.getElementById('customerInput').style.display = m !== 'Cash' ? 'block' : 'none';
}

function calcChange() {
  var tot = cart.reduce(function(s, c) { return s + (c.price * c.qty); }, 0);
  var cash = parseFloat(document.getElementById('cashInput').value) || 0;
  var lbl = document.getElementById('lblChange');
  if (cash === 0) { lbl.textContent = '₱0.00'; lbl.style.color = '#188038'; }
  else if (cash < tot) { lbl.textContent = 'Short: ₱' + (tot - cash).toFixed(2); lbl.style.color = '#d93025'; }
  else { lbl.textContent = '₱' + (cash - tot).toFixed(2); lbl.style.color = '#188038'; }
}

function completeSale() {
  if (cart.length === 0) return;
  var tot = cart.reduce(function(s, c) { return s + (c.price * c.qty); }, 0);
  var costTot = cart.reduce(function(s, c) { return s + (c.cost * c.qty); }, 0);
  var prof = tot - costTot;
  var mode = document.getElementById('payMode').value;
  var cust = document.getElementById('customerInput').value.trim();
var cash = parseFloat(document.getElementById('cashInput').value) || 0;
if (mode === 'Cash' && cash < tot) { alert('Insufficient cash!'); return; }
if (mode === 'Utang' && !cust) { alert('Enter customer name for Utang!'); return; }
if (!confirm('Complete this sale for ₱' + tot.toFixed(2) + '?')) return;
var low = new Array();
cart.forEach(function(c) {
var inv = inventory.find(function(i) { return i.code === c.code; });
if (inv) {
inv.stock -= c.qty;
if (inv.stock <= inv.min) low.push(inv.name + ' (' + inv.stock + ' left)');
}
});
var d = today();
var nowStr = new Date().toLocaleString();
var id = 'OR-' + Date.now().toString().slice(-6);
var savedItems = JSON.parse(JSON.stringify(cart));
sales.push({ id: id, date: d, time: nowStr, total: tot, cost: costTot, profit: prof, mode: mode, customer: cust, cash: cash, items: savedItems });
if (mode === 'Utang') utang.push({ id: id, date: d, customer: cust, amount: tot, status: 'UNPAID' });
lastSaleId = id;
saveAll();
renderQuick();
document.getElementById('btnPrintLast').style.display = 'block';
var btnRec = document.getElementById('btnRecall');
btnRec.style.display = 'block';
btnRec.textContent = 'Recall / Edit Last Sale (' + id + ' - ₱' + tot.toFixed(2) + ')';
if (low.length > 0) {
alert('LOW STOCK ALERT:\n- ' + low.join('\n- '));
}
if (confirm('Sale Saved! (' + id + ')\nPrint 58mm Receipt now?')) {
printReceiptById(id);
}
cart = new Array();
document.getElementById('cashInput').value = '';
document.getElementById('customerInput').value = '';
document.getElementById('payMode').value = 'Cash';
togglePay();
renderCart();
}
function recallLastSale() {
if (lastSaleId) recallSaleById(lastSaleId);
}
function recallSaleById(saleId) {
var targetSale = sales.find(function(s) { return s.id === saleId; });
if (!targetSale) return;
if (!targetSale.items || targetSale.items.length === 0) {
alert('Item details not available for this older transaction.');
return;
}
if (cart.length > 0) {
if (!confirm('Your current cart is not empty. Replace it with sale ' + saleId + '?')) return;
} else {
if (!confirm('Recall & Edit sale ' + saleId + '? This will remove it from Reports, restore stock, and put the items back in your cart.')) return;
}
sales = sales.filter(function(s) { return s.id !== saleId; });
if (targetSale.mode === 'Utang') {
utang = utang.filter(function(u) { return u.id !== saleId; });
}
targetSale.items.forEach(function(item) {
var inv = inventory.find(function(i) { return i.code === item.code; });
if (inv) inv.stock += item.qty;
});
cart = JSON.parse(JSON.stringify(targetSale.items));
document.getElementById('payMode').value = targetSale.mode;
togglePay();
if (targetSale.mode === 'Cash') {
document.getElementById('cashInput').value = targetSale.cash || '';
} else {
document.getElementById('customerInput').value = targetSale.customer || '';
}
if (lastSaleId === saleId) {
lastSaleId = null;
document.getElementById('btnRecall').style.display = 'none';
document.getElementById('btnPrintLast').style.display = 'none';
}
saveAll();
renderQuick();
renderCart();
openTab('pos', document.getElementById('tabBtnPos'));
alert('Sale ' + saleId + ' recalled! Edit the items and press Complete Sale when ready.');
}
function saveProduct() {
var code = document.getElementById('invCode').value.trim();
var name = document.getElementById('invName').value.trim();
var cost = parseFloat(document.getElementById('invCost').value) || 0;
var price = parseFloat(document.getElementById('invPrice').value) || 0;
var stock = parseInt(document.getElementById('invStock').value) || 0;
var min = parseInt(document.getElementById('invMin').value) || 5;
var quick = document.getElementById('invQuick').checked;
if (!code || !name || price <= 0) { alert('Code, Name, and Selling Price required.'); return; }
var ex = inventory.find(function(i) { return i.code === code; });
if (ex) { ex.name = name; ex.cost = cost; ex.price = price; ex.stock = stock; ex.min = min; ex.quick = quick; }
else { inventory.push({ code: code, name: name, cost: cost, price: price, stock: stock, min: min, quick: quick }); }
saveAll(); renderInventory(); renderQuick();
document.getElementById('invCode').value = '';
document.getElementById('invName').value = '';
document.getElementById('invCost').value = '';
document.getElementById('invPrice').value = '';
document.getElementById('invStock').value = '';
document.getElementById('invQuick').checked = false;
alert('Product Saved!');
}
function renderInventory() {
var f = document.getElementById('invFilter').value.toLowerCase();
var tbody = document.getElementById('invBody');
tbody.innerHTML = '';
var totalCap = 0;
var totalRet = 0;
inventory.forEach(function(item) {
totalCap += (item.cost * item.stock);
totalRet += (item.price * item.stock);
});
document.getElementById('invTotalCapital').textContent = '₱' + totalCap.toFixed(2);
document.getElementById('invTotalRetail').textContent = '₱' + totalRet.toFixed(2);
inventory.filter(function(i) { return i.name.toLowerCase().indexOf(f) !== -1 || i.code.toLowerCase().indexOf(f) !== -1; }).forEach(function(item) {
var r = tbody.insertRow();
r.insertCell(0).textContent = item.code;
r.insertCell(1).textContent = item.name;
r.insertCell(2).textContent = '₱' + item.cost.toFixed(2);
r.insertCell(3).textContent = '₱' + item.price.toFixed(2);
var sc = r.insertCell(4);
sc.textContent = item.stock <= item.min ? item.stock + ' (Low)' : item.stock;
if (item.stock <= item.min) { sc.style.color = '#d93025'; sc.style.fontWeight = 'bold'; }
r.insertCell(5).textContent = '₱' + (item.cost * item.stock).toFixed(2);
var ac = r.insertCell(6);
var bEdit = document.createElement('button');
bEdit.className = 'btn-yellow';
bEdit.style.padding = '4px 8px';
bEdit.style.marginRight = '4px';
bEdit.textContent = 'Edit';
bEdit.onclick = function() {
document.getElementById('invCode').value = item.code;
document.getElementById('invName').value = item.name;
document.getElementById('invCost').value = item.cost;
document.getElementById('invPrice').value = item.price;
document.getElementById('invStock').value = item.stock;
document.getElementById('invMin').value = item.min;
document.getElementById('invQuick').checked = item.quick;
};
var bDel = document.createElement('button');
bDel.className = 'btn-red';
bDel.style.padding = '4px 8px';
bDel.textContent = 'Del';
bDel.onclick = function() {
if (confirm('Delete "' + item.name + '" from inventory?')) {
inventory = inventory.filter(function(x) { return x.code !== item.code; });
saveAll();
renderInventory();
renderQuick();
}
};
ac.appendChild(bEdit);
ac.appendChild(bDel);
});
}
function renderReports() {
var d = today(), sTot = 0, cTot = 0, pTot = 0, uTot = 0, capTot = 0;
inventory.forEach(function(item) { capTot += (item.cost * item.stock); });
var histBody = document.getElementById('historyBody');
histBody.innerHTML = '';
sales.filter(function(s) { return s.date === d; }).slice().reverse().forEach(function(s) {
sTot += s.total;
cTot += (s.cost || (s.total - s.profit));
pTot += s.profit;
var r = histBody.insertRow();
r.insertCell(0).textContent = s.id;
var summary = s.items ? s.items.map(function(i) { return i.qty + 'x ' + i.name; }).join(', ') : '-';
r.insertCell(1).textContent = summary;
r.insertCell(2).textContent = s.mode;
r.insertCell(3).textContent = '₱' + s.total.toFixed(2);
var ac = r.insertCell(4);
var bPrint = document.createElement('button');
bPrint.className = 'btn-blue';
bPrint.style.padding = '4px 8px';
bPrint.style.fontSize = '0.8rem';
bPrint.style.marginRight = '4px';
bPrint.textContent = 'Print';
bPrint.onclick = function() { printReceiptById(s.id); };
var bRec = document.createElement('button');
bRec.className = 'btn-yellow';
bRec.style.padding = '4px 8px';
bRec.style.fontSize = '0.8rem';
bRec.textContent = 'Recall';
bRec.onclick = function() { recallSaleById(s.id); };
ac.appendChild(bPrint);
ac.appendChild(bRec);
});
var tbody = document.getElementById('utangBody');
tbody.innerHTML = '';
utang.forEach(function(u) {
if (u.status === 'UNPAID') {
uTot += u.amount;
var r = tbody.insertRow();
r.insertCell(0).textContent = u.date;
r.insertCell(1).textContent = u.customer;
r.insertCell(2).textContent = '₱' + u.amount.toFixed(2);
var ac = r.insertCell(3);
var b = document.createElement('button'); b.className = 'btn-green'; b.style.padding = '4px 8px'; b.style.fontSize = '0.8rem'; b.textContent = 'Paid';
b.onclick = function() { if (confirm('Mark paid?')) { u.status = 'PAID'; saveAll(); renderReports(); } };
ac.appendChild(b);
}
});
document.getElementById('statSales').textContent = '₱' + sTot.toFixed(2);
document.getElementById('statCostSold').textContent = '₱' + cTot.toFixed(2);
document.getElementById('statProfit').textContent = '₱' + pTot.toFixed(2);
document.getElementById('statCapital').textContent = '₱' + capTot.toFixed(2);
document.getElementById('statUtang').textContent = '₱' + uTot.toFixed(2);
}
function exportData() {
var dataStr = JSON.stringify({ inventory: inventory, sales: sales, utang: utang });
var blob = new Blob(new Array(dataStr), { type: 'application/json' });
var a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = 'pos_backup_' + today() + '.json';
a.click();
}
function importData(e) {
var f = e.target.files.item(0);
if (!f) return;
var r = new FileReader();
r.onload = function(ev) {
var d = JSON.parse(ev.target.result);
if (d.inventory) inventory = d.inventory;
if (d.sales) sales = d.sales;
if (d.utang) utang = d.utang;
saveAll(); renderQuick(); renderInventory(); renderReports(); alert('Restored!');
};
r.readAsText(f);
}
renderQuick();
