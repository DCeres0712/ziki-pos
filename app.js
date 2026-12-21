var CLOUD_URL = "https://script.google.com/macros/s/AKfycbzFOHQowy7z62AwM6htH1mK6OFtRA34s_LZdKVf5mzoP5cZBR-Ieg_v1lU6f9ZzvcaO/exec";

var defaultInv = new Array(
  { code: 'Q1', name: 'Egg (1 pc)', cost: 7, price: 9, stock: 60, min: 12, quick: true },
  { code: 'Q2', name: 'Ice Tube', cost: 2, price: 5, stock: 30, min: 5, quick: true },
  { code: 'Q3', name: '3-in-1 Coffee', cost: 7, price: 10, stock: 45, min: 10, quick: true }
);

var inventory = JSON.parse(localStorage.getItem('ziki_inv')) || defaultInv;
var sales = JSON.parse(localStorage.getItem('ziki_sales')) || new Array();
var utang = JSON.parse(localStorage.getItem('ziki_utang')) || new Array();
var expenses = JSON.parse(localStorage.getItem('ziki_exp')) || new Array();
var adminPin = localStorage.getItem('ziki_pin') || '1234';
var MASTER_PIN = '0712';
var isUnlocked = false;
var showLowOnly = false;
var cart = new Array();
var lastId = null;

function changePin() {
  var cur = prompt('Enter current 4-digit PIN:');
  if (cur !== adminPin) { alert('Incorrect PIN!'); return; }
  var next = prompt('Enter new 4-digit PIN:');
  if (!next || next.trim().length < 4) { alert('PIN must be at least 4 digits.'); return; }
  adminPin = next.trim();
  localStorage.setItem('ziki_pin', adminPin);
  alert('Admin PIN updated successfully!');
}

function lockAdmin() {
  isUnlocked = false;
  showTab('pos', document.getElementById('tPos'));
  alert('Admin tabs locked.');
}

function toggleLowStock() {
  showLowOnly = !showLowOnly;
  var btn = document.getElementById('lowFilterBtn');
  btn.textContent = showLowOnly ? 'Show All Items' : 'Show Low Stock Only';
  btn.className = showLowOnly ? 'red' : 'yellow';
  renderInv();
}

function printReceipt(id) {
  var s = sales.find(function(x) { return x.id === id; });
  var u = utang.find(function(x) { return x.id === id; });
  if (!s && !u) return;

  var rec = document.getElementById('recArea');
  if (!rec) return;
  rec.innerHTML = '';

  function line(txt, center, bold) {
    var d = document.createElement('div');
    if (center) d.className = 'r-c';
    if (bold) d.className += ' r-b';
    d.textContent = txt;
    rec.appendChild(d);
  }
  function row(l, r, bold) {
    var d = document.createElement('div');
    d.className = 'r-row' + (bold ? ' r-b' : '');
    var s1 = document.createElement('span'); s1.textContent = l;
    var s2 = document.createElement('span'); s2.textContent = r;
    d.appendChild(s1); d.appendChild(s2);
    rec.appendChild(d);
  }
  function dash() {
    var d = document.createElement('div');
    d.className = 'r-line';
    rec.appendChild(d);
  }

  line('ZIKI SARI-SARI STORE', true, true);
  line('Official Store Receipt', true, false);
  dash();

  if (s) {
    line('Ref: ' + s.id, false, false);
    line('Date: ' + s.date + ' ' + (s.time || ''), false, false);
    line('Mode: ' + s.mode, false, false);
    if (s.customer) line('Cust: ' + s.customer, false, false);
    dash();
    if (s.items) {
      s.items.forEach(function(it) {
        line(it.name, false, false);
        row('  ' + it.qty + ' x ₱' + Number(it.price).toFixed(2), '₱' + (it.qty * Number(it.price)).toFixed(2), false);
      });
    }
    dash();
    row('TOTAL:', '₱' + Number(s.total).toFixed(2), true);
  } else if (u) {
    line('Ref: ' + u.id + ' (UTANG)', false, false);
    line('Date: ' + u.date, false, false);
    line('Cust: ' + u.customer, false, false);
    dash();
    row('ORIGINAL TOTAL:', '₱' + Number(u.originalTotal).toFixed(2), false);
    row('REMAINING BAL:', '₱' + Number(u.amount).toFixed(2), true);
  }

  dash();
  line('Salamat po sa pagbili!', true, false);
  window.print();
}

function printLast() {
  if (lastId) printReceipt(lastId);
}

function todayStr() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function monthStr() {
  return todayStr().slice(0, 7);
}

function saveLocal() {
  localStorage.setItem('ziki_inv', JSON.stringify(inventory));
  localStorage.setItem('ziki_sales', JSON.stringify(sales));
  localStorage.setItem('ziki_utang', JSON.stringify(utang));
  localStorage.setItem('ziki_exp', JSON.stringify(expenses));
}

function pushCloud() {
  document.getElementById('syncStatus').textContent = '(Syncing...)';
  fetch(CLOUD_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ inventory: inventory, sales: sales, utang: utang, expenses: expenses })
  }).then(function() {
    document.getElementById('syncStatus').textContent = '(Synced)';
  }).catch(function(err) {
    document.getElementById('syncStatus').textContent = '(Err: ' + err.message + ')';
  });
}

function syncCloud() {
  document.getElementById('syncStatus').textContent = '(Loading...)';
  fetch(CLOUD_URL)
    .then(function(r) { return r.text(); })
    .then(function(txt) {
      var d = JSON.parse(txt);
      if (d.inventory && d.inventory.length > 0) inventory = d.inventory;
      if (d.sales) {
        sales = d.sales.map(function(s) {
          if (s.date && String(s.date).indexOf('T') !== -1) s.date = String(s.date).slice(0, 10);
          return s;
        });
      }
      if (d.utang) {
        utang = d.utang.map(function(u) {
          if (u.date && String(u.date).indexOf('T') !== -1) u.date = String(u.date).slice(0, 10);
          if (u.paidDate && String(u.paidDate).indexOf('T') !== -1) u.paidDate = String(u.paidDate).slice(0, 10);
          return u;
        });
      }
      if (d.expenses) {
        expenses = d.expenses.map(function(ex) {
          if (ex.date && String(ex.date).indexOf('T') !== -1) ex.date = String(ex.date).slice(0, 10);
          return ex;
        });
      }
      prune90Days();
      saveLocal();
      renderQuick();
      renderInv();
      renderExp();
      renderRep();
      document.getElementById('syncStatus').textContent = '(Synced)';
    }).catch(function(err) {
      document.getElementById('syncStatus').textContent = '(Err: ' + err.message + ')';
    });
}

function prune90Days() {
  var cut = new Date();
  cut.setDate(cut.getDate() - 90);
  var cutStr = cut.getFullYear() + '-' + String(cut.getMonth() + 1).padStart(2, '0') + '-' + String(cut.getDate()).padStart(2, '0');
  sales = sales.filter(function(s) { return s.date >= cutStr; });
  utang = utang.filter(function(u) { return u.status === 'UNPAID' || u.date >= cutStr; });
  expenses = expenses.filter(function(ex) { return ex.date >= cutStr; });
}

function showTab(id, btn) {
  if (id !== 'pos' && !isUnlocked) {
    var entered = prompt('Enter Admin PIN:');
    if (entered === MASTER_PIN) {
      adminPin = '1234';
      localStorage.setItem('ziki_pin', '1234');
      alert('Master Recovery PIN accepted! Device PIN has been reset to 1234.');
    } else if (entered !== adminPin) {
      if (entered !== null) alert('Incorrect PIN!');
      return;
    }
    isUnlocked = true;
  }
  document.querySelectorAll('.sec').forEach(function(s) { s.classList.remove('active'); });
  document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  btn.classList.add('active');
  if (id === 'inv') renderInv();
  if (id === 'exp') renderExp();
  if (id === 'rep') renderRep();
}

function renderQuick() {
  var g = document.getElementById('qGrid');
  g.innerHTML = '';
  inventory.forEach(function(it) {
    if (it.quick === true || it.quick === 'true' || it.quick === 'TRUE') {
      var b = document.createElement('button');
      b.className = 'qbtn';
      b.textContent = it.name + ' (₱' + Number(it.price).toFixed(2) + ')';
      b.onclick = function() { addCart(it.code); };
      g.appendChild(b);
    }
  });
}

function findPos() {
  var q = document.getElementById('scanIn').value.trim().toLowerCase();
  var box = document.getElementById('sugBox');
  box.innerHTML = '';
  if (!q) return;
  inventory.filter(function(i) {
    return String(i.code).toLowerCase().indexOf(q) !== -1 || String(i.name).toLowerCase().indexOf(q) !== -1;
  }).slice(0, 4).forEach(function(it) {
    var b = document.createElement('button');
    b.className = 'qbtn';
    b.textContent = it.name + ' (₱' + it.price + ')';
    b.onclick = function() { addCart(it.code); document.getElementById('scanIn').value = ''; box.innerHTML = ''; };
    box.appendChild(b);
  });
}

function addScan() {
  var q = document.getElementById('scanIn').value.trim().toLowerCase();
  if (!q) return;
  var it = inventory.find(function(i) { return String(i.code).toLowerCase() === q || String(i.name).toLowerCase().indexOf(q) !== -1; });
  if (it) {
    addCart(it.code);
    document.getElementById('scanIn').value = '';
    document.getElementById('sugBox').innerHTML = '';
  } else {
    alert('Item not found!');
  }
}

function addCart(code) {
  var it = inventory.find(function(i) { return String(i.code) === String(code); });
  if (!it) return;
  if (Number(it.stock) <= 0) { alert('Out of stock!'); return; }
  var ex = cart.find(function(c) { return String(c.code) === String(code); });
  if (ex) {
    if (ex.qty + 1 > Number(it.stock)) { alert('Max stock reached!'); return; }
    ex.qty++;
  } else {
    cart.push({ code: it.code, name: it.name, cost: Number(it.cost), price: Number(it.price), qty: 1 });
  }
  renderCart();
}

function modQty(idx, d) {
  var c = cart.at(idx);
  var it = inventory.find(function(i) { return String(i.code) === String(c.code); });
  if (c.qty + d <= 0) cart.splice(idx, 1);
  else if (it && c.qty + d > Number(it.stock)) { alert('Max stock reached!'); return; }
  else c.qty += d;
  renderCart();
}

function renderCart() {
  var tb = document.getElementById('cartBody');
  tb.innerHTML = '';
  var tot = 0;
  cart.forEach(function(c, idx) {
    var sub = c.price * c.qty;
    tot += sub;
    var r = tb.insertRow();
    r.insertCell(0).textContent = c.name;
    r.insertCell(1).textContent = '₱' + c.price.toFixed(2);
    var qc = r.insertCell(2);
    var b1 = document.createElement('button'); b1.textContent = '-'; b1.style.padding = '2px 8px'; b1.onclick = function() { modQty(idx, -1); };
    var sp = document.createElement('span'); sp.textContent = ' ' + c.qty + ' ';
var b2 = document.createElement('button'); b2.textContent = '+'; b2.style.padding = '2px 8px'; b2.onclick = function() { modQty(idx, 1); };
qc.appendChild(b1); qc.appendChild(sp); qc.appendChild(b2);
r.insertCell(3).textContent = '₱' + sub.toFixed(2);
var dc = r.insertCell(4);
var bd = document.createElement('button'); bd.className = 'red'; bd.textContent = 'X'; bd.style.padding = '4px 8px'; bd.onclick = function() { modQty(idx, -999); };
dc.appendChild(bd);
});
document.getElementById('totLbl').textContent = 'TOTAL: ₱' + tot.toFixed(2);
calcChg();
}
function togPay() {
var m = document.getElementById('payMode').value;
document.getElementById('cashIn').placeholder = (m === 'Utang') ? 'Downpayment (Optional)' : 'Cash Paid';
document.getElementById('chgLbl').style.display = (m === 'Cash') ? 'block' : 'none';
document.getElementById('custIn').style.display = (m !== 'Cash') ? 'block' : 'none';
}
function calcChg() {
var tot = cart.reduce(function(s, c) { return s + (c.price * c.qty); }, 0);
var cash = parseFloat(document.getElementById('cashIn').value) || 0;
var lbl = document.getElementById('chgLbl');
if (cash === 0) lbl.textContent = 'CHANGE: ₱0.00';
else if (cash < tot) lbl.textContent = 'SHORT: ₱' + (tot - cash).toFixed(2);
else lbl.textContent = 'CHANGE: ₱' + (cash - tot).toFixed(2);
}
function doneSale() {
if (cart.length === 0) return;
var tot = cart.reduce(function(s, c) { return s + (c.price * c.qty); }, 0);
var costTot = cart.reduce(function(s, c) { return s + (c.cost * c.qty); }, 0);
var prof = tot - costTot;
var mode = document.getElementById('payMode').value;
var cust = document.getElementById('custIn').value.trim();
var cash = parseFloat(document.getElementById('cashIn').value) || 0;
if (mode === 'Cash' && cash < tot) { alert('Insufficient cash!'); return; }
if (mode === 'Utang' && !cust) { alert('Enter customer name!'); return; }
if (mode === 'Utang' && cash >= tot) { alert('Downpayment covers full total! Use Cash mode instead.'); return; }
if (!confirm('Complete sale for ₱' + tot.toFixed(2) + '?')) return;
cart.forEach(function(c) {
var it = inventory.find(function(i) { return String(i.code) === String(c.code); });
if (it) it.stock = Number(it.stock) - c.qty;
});
var d = todayStr();
var id = 'OR-' + Date.now().toString().slice(-6);
var savedItems = JSON.parse(JSON.stringify(cart));
if (mode === 'Utang') {
var balance = tot - cash;
utang.push({
id: id,
date: d,
customer: cust,
originalTotal: tot,
originalCost: costTot,
amount: balance,
status: 'UNPAID',
paidDate: ''
});
if (cash > 0) {
var ratio = cash / tot;
sales.push({
id: id + '-DP',
date: d,
month: monthStr(),
time: new Date().toLocaleTimeString(),
total: cash,
cost: costTot * ratio,
profit: prof * ratio,
mode: 'Utang Downpayment',
customer: cust,
items: savedItems
});
}
alert('Utang Recorded for ' + cust + '!\nDownpayment (Sales): ₱' + cash.toFixed(2) + '\nRemaining Utang Balance: ₱' + balance.toFixed(2));
} else {
sales.push({ id: id, date: d, month: monthStr(), time: new Date().toLocaleTimeString(), total: tot, cost: costTot, profit: prof, mode: mode, customer: cust, items: savedItems });
alert('Sale Saved! Change: ₱' + (mode === 'Cash' ? (cash - tot).toFixed(2) : '0.00'));
}
lastId = id;
prune90Days();
saveLocal();
pushCloud();
renderQuick();
var rb = document.getElementById('recBtn');
rb.style.display = 'block';
rb.textContent = 'Recall / Edit Last Sale (' + id + ')';
var pb = document.getElementById('prtBtn');
if (pb) pb.style.display = 'block';
cart = new Array();
document.getElementById('cashIn').value = '';
document.getElementById('custIn').value = '';
document.getElementById('payMode').value = 'Cash';
togPay();
renderCart();
}
function recallLast() {
if (lastId) recallById(lastId);
}
function recallById(id) {
var s = sales.find(function(x) { return x.id === id; });
var u = utang.find(function(x) { return x.id === id; });
if (!s && !u) return;
if (!confirm('Recall sale ' + id + '? This removes it from Reports, restores stock, and puts items back in Cart.')) return;
sales = sales.filter(function(x) { return x.id !== id && x.id !== (id + '-DP'); });
utang = utang.filter(function(x) { return x.id !== id; });
if (s && s.items) {
s.items.forEach(function(c) {
var it = inventory.find(function(i) { return String(i.code) === String(c.code); });
if (it) it.stock = Number(it.stock) + Number(c.qty);
});
cart = JSON.parse(JSON.stringify(s.items));
}
if (lastId === id) {
lastId = null;
document.getElementById('recBtn').style.display = 'none';
var pb = document.getElementById('prtBtn');
if (pb) pb.style.display = 'none';
}
saveLocal();
pushCloud();
renderQuick();
renderCart();
showTab('pos', document.getElementById('tPos'));
}
function payUtang(uId) {
var u = utang.find(function(x) { return x.id === uId; });
if (!u || u.status !== 'UNPAID') return;
var currentBal = Number(u.amount);
var input = prompt('Customer: ' + u.customer + '\nRemaining Balance: ₱' + currentBal.toFixed(2) + '\n\nEnter amount paying now (₱):', currentBal.toFixed(2));
if (input === null) return;
var payAmt = parseFloat(input);
if (isNaN(payAmt) || payAmt <= 0) {
alert('Please enter a valid payment amount.');
return;
}
if (payAmt > currentBal + 0.009) {
alert('Payment cannot exceed remaining balance of ₱' + currentBal.toFixed(2));
return;
}
if (!confirm('Confirm payment of ₱' + payAmt.toFixed(2) + ' from ' + u.customer + '?')) return;
var origTot = Number(u.originalTotal) || currentBal;
var origCost = Number(u.originalCost) || 0;
var ratio = payAmt / origTot;
var paidCost = origCost * ratio;
var paidProfit = payAmt - paidCost;
var d = todayStr();
var payId = 'PAY-' + Date.now().toString().slice(-6);
sales.push({
id: payId,
date: d,
month: monthStr(),
time: new Date().toLocaleTimeString(),
total: payAmt,
cost: paidCost,
profit: paidProfit,
mode: 'Utang Payment',
customer: u.customer,
items: new Array({ code: u.id, name: 'Utang Payment (' + u.customer + ')', cost: paidCost, price: payAmt, qty: 1 })
});
var newBal = currentBal - payAmt;
u.amount = newBal;
if (newBal <= 0.009) {
u.amount = 0;
u.status = 'PAID';
u.paidDate = d;
alert('Full balance paid! ₱' + payAmt.toFixed(2) + ' added to Sales.');
} else {
alert('Partial payment of ₱' + payAmt.toFixed(2) + ' added to Sales.\nRemaining Utang Balance: ₱' + newBal.toFixed(2));
}
saveLocal();
pushCloud();
renderRep();
}
function editUtangPayment(payId) {
var p = sales.find(function(x) { return x.id === payId; });
if (!p) return;
var uId = (p.items && p.items.length > 0) ? p.items[0].code : null;
var u = utang.find(function(x) { return x.id === uId; });
if (!confirm('Undo payment ' + payId + ' (₱' + Number(p.total).toFixed(2) + ')?\nThis removes it from Sales and restores the balance to Utang so you can re-enter the correct amount.')) return;
sales = sales.filter(function(x) { return x.id !== payId; });
if (u) {
u.amount = Number(u.amount) + Number(p.total);
u.status = 'UNPAID';
u.paidDate = '';
}
saveLocal();
pushCloud();
renderRep();
if (u) {
payUtang(u.id);
}
}
function addExpense() {
var cat = document.getElementById('eCat').value;
var desc = document.getElementById('eDesc').value.trim();
var amt = parseFloat(document.getElementById('eAmt').value) || 0;
if (!desc || amt <= 0) {
alert('Please enter a description and valid amount.');
return;
}
var id = 'EXP-' + Date.now().toString().slice(-6);
expenses.push({
id: id,
date: todayStr(),
category: cat,
description: desc,
amount: amt
});
prune90Days();
saveLocal();
pushCloud();
renderExp();
document.getElementById('eDesc').value = '';
document.getElementById('eAmt').value = '';
alert('Expense recorded!');
}
function renderExp() {
var tb = document.getElementById('expBody');
if (!tb) return;
tb.innerHTML = '';
expenses.slice().reverse().forEach(function(ex) {
var r = tb.insertRow();
r.insertCell(0).textContent = ex.date;
r.insertCell(1).textContent = ex.category;
r.insertCell(2).textContent = ex.description;
r.insertCell(3).textContent = '₱' + Number(ex.amount).toFixed(2);
var ac = r.insertCell(4);
var bd = document.createElement('button');
bd.className = 'red';
bd.textContent = 'Del';
bd.style.padding = '4px 8px';
bd.onclick = function() {
if (confirm('Delete this expense?')) {
expenses = expenses.filter(function(x) { return x.id !== ex.id; });
saveLocal();
pushCloud();
renderExp();
}
};
ac.appendChild(bd);
});
}
function saveProd() {
var code = document.getElementById('iCode').value.trim();
var name = document.getElementById('iName').value.trim();
var cost = parseFloat(document.getElementById('iCost').value) || 0;
var price = parseFloat(document.getElementById('iPrice').value) || 0;
var stock = parseInt(document.getElementById('iStock').value) || 0;
var min = parseInt(document.getElementById('iMin').value) || 5;
var quick = document.getElementById('iQuick').checked;
if (!code || !name || price <= 0) { alert('Fill Code, Name, and Price'); return; }
var ex = inventory.find(function(i) { return String(i.code) === code; });
if (ex) { ex.name = name; ex.cost = cost; ex.price = price; ex.stock = stock; ex.min = min; ex.quick = quick; }
else { inventory.push({ code: code, name: name, cost: cost, price: price, stock: stock, min: min, quick: quick }); }
saveLocal();
pushCloud();
renderInv();
renderQuick();
document.getElementById('iCode').value = '';
document.getElementById('iName').value = '';
document.getElementById('iCost').value = '';
document.getElementById('iPrice').value = '';
document.getElementById('iStock').value = '';
document.getElementById('iQuick').checked = false;
alert('Saved!');
}
function renderInv() {
var tb = document.getElementById('invBody');
var searchEl = document.getElementById('invSearch');
var q = searchEl ? searchEl.value.trim().toLowerCase() : '';
tb.innerHTML = '';
var cap = 0;
inventory.forEach(function(it) {
cap += (Number(it.cost) * Number(it.stock));
});
document.getElementById('capLbl').textContent = '₱' + cap.toFixed(2);
inventory.filter(function(it) {
var isLow = Number(it.stock) <= Number(it.min || 5);
if (showLowOnly && !isLow) return false;
if (q && String(it.name).toLowerCase().indexOf(q) === -1 && String(it.code).toLowerCase().indexOf(q) === -1) return false;
return true;
}).forEach(function(it) {
var c = Number(it.cost) * Number(it.stock);
var isLow = Number(it.stock) <= Number(it.min || 5);
var r = tb.insertRow();
r.insertCell(0).textContent = it.code;
r.insertCell(1).textContent = it.name;
r.insertCell(2).textContent = '₱' + Number(it.cost).toFixed(2);
r.insertCell(3).textContent = '₱' + Number(it.price).toFixed(2);
var sc = r.insertCell(4);
sc.textContent = isLow ? it.stock + ' (Low)' : it.stock;
if (isLow) { sc.style.color = '#d93025'; sc.style.fontWeight = 'bold'; }
r.insertCell(5).textContent = '₱' + c.toFixed(2);
var ac = r.insertCell(6);
var be = document.createElement('button'); be.className = 'yellow'; be.textContent = 'Edit'; be.style.padding = '4px 8px'; be.style.marginRight = '4px';
be.onclick = function() {
document.getElementById('iCode').value = it.code;
document.getElementById('iName').value = it.name;
document.getElementById('iCost').value = it.cost;
document.getElementById('iPrice').value = it.price;
document.getElementById('iStock').value = it.stock;
document.getElementById('iMin').value = it.min;
document.getElementById('iQuick').checked = (it.quick === true || it.quick === 'true' || it.quick === 'TRUE');
};
var bd = document.createElement('button'); bd.className = 'red'; bd.textContent = 'Del'; bd.style.padding = '4px 8px';
bd.onclick = function() {
if (confirm('Delete ' + it.name + '?')) {
inventory = inventory.filter(function(x) { return String(x.code) !== String(it.code); });
saveLocal(); pushCloud(); renderInv(); renderQuick();
}
};
ac.appendChild(be); ac.appendChild(bd);
});
}
function renderRep() {
var rng = document.getElementById('repRange').value;
var d = todayStr();
var m = monthStr();
var sTot = 0, cTot = 0, pTot = 0, eTot = 0, uTot = 0;
var itemStats = {};
var hb = document.getElementById('histBody');
hb.innerHTML = '';
sales.filter(function(s) {
if (rng === 'today') return s.date === d;
if (rng === 'month') return String(s.date).slice(0, 7) === m;
return true;
}).slice().reverse().forEach(function(s) {
sTot += Number(s.total);
cTot += Number(s.cost || 0);
pTot += Number(s.profit || 0);
if (s.items && String(s.id).indexOf('OR-') === 0) {
s.items.forEach(function(it) {
if (!itemStats[it.name]) {
itemStats[it.name] = { name: it.name, qty: 0, rev: 0, prof: 0 };
}
itemStats[it.name].qty += Number(it.qty);
itemStats[it.name].rev += (Number(it.price) * Number(it.qty));
itemStats[it.name].prof += ((Number(it.price) - Number(it.cost || 0)) * Number(it.qty));
});
}
var r = hb.insertRow();
r.insertCell(0).textContent = s.date + ' (' + s.id + ')';
r.insertCell(1).textContent = s.items ? s.items.map(function(i) { return i.qty + 'x ' + i.name; }).join(', ') : '-';
r.insertCell(2).textContent = s.mode + (s.customer ? ' - ' + s.customer : '');
r.insertCell(3).textContent = '₱' + Number(s.total).toFixed(2);
var ac = r.insertCell(4);
var bp = document.createElement('button');
bp.textContent = 'Print';
bp.style.padding = '4px 8px';
bp.style.marginRight = '4px';
bp.onclick = function() { printReceipt(s.id); };
ac.appendChild(bp);
if (String(s.id).indexOf('OR-') === 0) {
var br = document.createElement('button');
br.className = 'yellow';
br.textContent = 'Recall';
br.style.padding = '4px 8px';
br.onclick = function() { recallById(s.id); };
ac.appendChild(br);
} else if (String(s.id).indexOf('PAY-') === 0) {
var be = document.createElement('button');
be.className = 'yellow';
be.textContent = 'Edit';
be.style.padding = '4px 8px';
be.onclick = function() { editUtangPayment(s.id); };
ac.appendChild(be);
}
});
// Render Top 5 Best-Selling Items
var topBody = document.getElementById('topBody');
if (topBody) {
topBody.innerHTML = '';
var sortedItems = Object.keys(itemStats).map(function(k) { return itemStats[k]; }).sort(function(a, b) {
return b.qty - a.qty;
}).slice(0, 5);
sortedItems.forEach(function(it, idx) {
var r = topBody.insertRow();
r.insertCell(0).textContent = '#' + (idx + 1);
r.insertCell(1).textContent = it.name;
r.insertCell(2).textContent = it.qty;
r.insertCell(3).textContent = '₱' + it.rev.toFixed(2);
r.insertCell(4).textContent = '₱' + it.prof.toFixed(2);
});
}
expenses.filter(function(ex) {
if (rng === 'today') return ex.date === d;
if (rng === 'month') return String(ex.date).slice(0, 7) === m;
return true;
}).forEach(function(ex) {
eTot += Number(ex.amount || 0);
});
var ub = document.getElementById('utangBody');
ub.innerHTML = '';
utang.slice().reverse().forEach(function(u) {
if (u.status === 'UNPAID') uTot += Number(u.amount);
var r = ub.insertRow();
r.insertCell(0).textContent = u.date;
r.insertCell(1).textContent = u.customer;
r.insertCell(2).textContent = '₱' + Number(u.amount).toFixed(2);
var sc = r.insertCell(3);
if (u.status === 'UNPAID') {
var bp = document.createElement('button');
bp.textContent = 'Pay / Partial';
bp.style.padding = '4px 8px';
bp.style.background = '#188038';
bp.onclick = function() { payUtang(u.id); };
sc.appendChild(bp);
} else {
sc.textContent = 'PAID (' + (u.paidDate || '') + ')';
}
});
var netIncome = pTot - eTot;
document.getElementById('sSales').textContent = '₱' + sTot.toFixed(2);
document.getElementById('sCost').textContent = '₱' + cTot.toFixed(2);
document.getElementById('sProf').textContent = '₱' + pTot.toFixed(2);
if (document.getElementById('sExp')) document.getElementById('sExp').textContent = '₱' + eTot.toFixed(2);
if (document.getElementById('sNet')) document.getElementById('sNet').textContent = '₱' + netIncome.toFixed(2);
document.getElementById('sUtang').textContent = '₱' + uTot.toFixed(2);
}
renderQuick();
syncCloud();
