
    // const API_BASE_URL = 'https://6b0e5338916c3eed3f48a7ba--pos-admin-web1.netlify.app';
    // //  'http://localhost:4000';
    
    // let timer = null;
    // function fmt(n) { return n != null ? 'Rs ' + Number(n).toFixed(2) : '—'; }

    // async function fetchOverview() {
    //   const pin = localStorage.getItem('owner_pin');
    //   if (!pin) return;

    //   const res = await fetch(`${API_BASE_URL}/api/monitor/overview`, {
    //     headers: { 'x-owner-pin': pin }
    //   });

    //   if (res.status === 401) {
    //     logout();
    //     document.getElementById('auth-err').textContent = 'Invalid PIN';
    //     return;
    //   }

    //   const data = await res.json();
    //   document.getElementById('auth-view').style.display = 'none';
    //   document.getElementById('app-view').style.display = 'block';

    //   document.getElementById('kpi-rev').textContent = fmt(data.todayStats.revenue);
    //   document.getElementById('kpi-orders').textContent = data.todayStats.total_orders;
    //   document.getElementById('kpi-active').textContent = data.todayStats.active_orders;
    //   document.getElementById('last-updated').textContent = 'Connected to Firebase • Updated ' + new Date().toLocaleTimeString();

    //   document.getElementById('orders-body').innerHTML = (data.recentOrders || []).map(o => `
    //     <tr>
    //       <td><b>#${o.order_number}</b></td>
    //       <td>${o.order_type}</td>
    //       <td style="color:var(--muted);font-size:13px">${(o.items || []).map(i => `${i.quantity}x ${i.product_name_snapshot}${i.portion_size ? ' ('+i.portion_size+')' : ''}`).join(', ')}</td>
    //       <td>${o.payment_method || 'Pending'}</td>
    //       <td><b>${fmt(o.total_amount)}</b></td>
    //       <td><span class="badge b-${o.status}">${o.status}</span></td>
    //     </tr>
    //   `).join('');

    //   document.getElementById('top-body').innerHTML = (data.topDishes || []).map(d => `
    //     <tr>
    //       <td>${d.name}</td>
    //       <td>${d.qty_sold}</td>
    //       <td><b>${fmt(d.sales)}</b></td>
    //     </tr>
    //   `).join('');

    //   document.getElementById('menu-body').innerHTML = (data.menuItems || []).map(m => `
    //     <tr>
    //       <td><b>${m.name}</b></td>
    //       <td>${m.category || 'General'}</td>
    //       <td>${fmt(m.price)}</td>
    //       <td>${fmt(m.medium_price)}</td>
    //       <td>${fmt(m.large_price)}</td>
    //       <td><span class="badge ${m.is_available ? 'b-COMPLETED' : 'b-CANCELLED'}">${m.is_available ? 'In Stock' : 'Out of Stock'}</span></td>
    //     </tr>
    //   `).join('');
    // }

    // function login() {
    //   const pin = document.getElementById('pin-input').value.trim();
    //   if (!pin) return;
    //   localStorage.setItem('owner_pin', pin);
    //   fetchOverview();
    //   if (!timer) timer = setInterval(fetchOverview, 30000);
    // }

    // function logout() {
    //   localStorage.removeItem('owner_pin');
    //   clearInterval(timer);
    //   timer = null;
    //   document.getElementById('app-view').style.display = 'none';
    //   document.getElementById('auth-view').style.display = 'block';
    // }

    // if (localStorage.getItem('owner_pin')) {
    //   fetchOverview();
    //   timer = setInterval(fetchOverview, 30000);
    // } 




    


// =========================================================================
// Overview page (100% Live from Cloud Firestore via Hosted Express API)
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  const API_BASE_URL = 'https://6b0e5338916c3eed3f48a7ba--pos-admin-web1.netlify.app';

  const RANGES = ['Today', 'Yesterday', 'Last 7 Days', 'This Month', 'All Time'];
  const HOURS = ['8am', '9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm', '9pm', '10pm', '11pm'];
  const HOUR_NUMS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

  const PAY_META = [
    { key: 'Card', label: 'Card (Tap/Chip)', color: '#4F46E5' },
    { key: 'QR Wallet', label: 'QR / Digital Wallet', color: '#8B5CF6' },
    { key: 'Cash', label: 'Cash', color: '#C4B5FD' }
  ];

  let range = 'Today';
  let activeView = 'overview'; // 'overview' | 'live'
  let liveOrders = [];
  let menu = [];
  let refreshTimer = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
    const val = Number(n);
    return 'Rs ' + val.toLocaleString('en-LK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function showToast(msg, type = 'ok') {
    let box = document.getElementById('toast-container');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toast-container';
      Object.assign(box.style, {
        position: 'fixed',
        top: '16px',
        right: '16px',
        zIndex: '100',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      });
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.textContent = msg;
    Object.assign(el.style, {
      padding: '12px 16px',
      borderRadius: '10px',
      background: '#1E1B4B',
      color: '#fff',
      fontSize: '13px',
      fontWeight: '600',
      borderLeft: `4px solid ${type === 'danger' ? '#EF4444' : '#10B981'}`,
      boxShadow: '0 10px 25px rgba(30, 27, 75, 0.25)'
    });
    box.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function getPin() {
    return localStorage.getItem('owner_pin') || '';
  }

  function renderPinPrompt(errorMsg = '') {
    const contentEl = document.getElementById('content');
    if (!contentEl) return;
    contentEl.innerHTML = `
      <div class="card auth-box">
        <h2>BistroPulse Admin Overview</h2>
        <p class="muted" style="font-size:14px">Enter Owner PIN to monitor live Firebase analytics</p>
        <input type="password" id="pin-input" placeholder="Owner PIN" />
        <button id="pin-submit-btn">Open Overview</button>
        <p style="color:var(--danger-ink);font-size:13px;margin:10px 0 0">${esc(errorMsg)}</p>
      </div>
    `;

    const input = document.getElementById('pin-input');
    const btn = document.getElementById('pin-submit-btn');

    const submit = async () => {
      const pin = input.value.trim();
      if (!pin) return;
      localStorage.setItem('owner_pin', pin);
      await loadOverviewData();
    };

    btn?.addEventListener('click', submit);
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    input?.focus();
  }

  async function loadOverviewData() {
    const pin = getPin();
    if (!pin) {
      renderPinPrompt();
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/monitor/analytics`, {
        headers: { 'x-owner-pin': pin }
      });

      if (res.status === 401) {
        localStorage.removeItem('owner_pin');
        if (refreshTimer) {
          clearInterval(refreshTimer);
          refreshTimer = null;
        }
        renderPinPrompt('Invalid Owner PIN. Please try again.');
        return;
      }

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const payload = await res.json();
      liveOrders = payload.orders || [];
      menu = payload.menu || [];

      renderHeaderControls();
      renderCurrentView();

      if (!refreshTimer) {
        refreshTimer = setInterval(loadOverviewData, 30000);
      }
    } catch (err) {
      console.error('[Overview Fetch Error]:', err);
      showToast('Failed to sync live data: ' + err.message, 'danger');
    }
  }

  function getOrderDate(o) {
    if (o.createdAt) {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime())) return d;
    }
    const idStr = String(o.id || '');
    if (/^\d{10}$/.test(idStr)) {
      const yy = 2000 + parseInt(idStr.slice(0, 2), 10);
      const mm = parseInt(idStr.slice(2, 4), 10) - 1;
      const dd = parseInt(idStr.slice(4, 6), 10);
      return new Date(yy, mm, dd);
    }
    return new Date();
  }

  function getOrderHour(o) {
    if (o.createdAt) {
      const d = new Date(o.createdAt);
      if (!Number.isNaN(d.getTime())) return d.getHours();
    }
    return new Date().getHours();
  }

  function filterByRange(orders, selectedRange) {
    if (selectedRange === 'All Time') return orders;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const startOf7Days = new Date(startOfToday);
    startOf7Days.setDate(startOf7Days.getDate() - 6);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return orders.filter(o => {
      const d = getOrderDate(o);
      const dayOnly = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      if (selectedRange === 'Today') return dayOnly.getTime() === startOfToday.getTime();
      if (selectedRange === 'Yesterday') return dayOnly.getTime() === startOfYesterday.getTime();
      if (selectedRange === 'Last 7 Days') return dayOnly >= startOf7Days && dayOnly <= startOfToday;
      if (selectedRange === 'This Month') return dayOnly >= startOfMonth;
      return true;
    });
  }

  function buildMetrics() {
    const scoped = filterByRange(liveOrders, range);
    const completed = scoped.filter(o => o.status === 'Completed');
    const cancelled = scoped.filter(o => o.status === 'Cancelled' || o.status === 'Voided');

    const netSales = completed.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalOrders = completed.length;
    const avgOrder = totalOrders > 0 ? netSales / totalOrders : 0;
    const cancelledTotal = cancelled.reduce((s, o) => s + Number(o.total || 0), 0);

    const hourly = HOUR_NUMS.map(hr =>
      completed
        .filter(o => getOrderHour(o) === hr)
        .reduce((s, o) => s + Number(o.total || 0), 0)
    );

    const payTotals = PAY_META.map(pm =>
      completed
        .filter(o => String(o.payment || '').toLowerCase() === pm.key.toLowerCase())
        .reduce((s, o) => s + Number(o.total || 0), 0)
    );
    const paySum = payTotals.reduce((a, b) => a + b, 0);
    const payPct = payTotals.map(v => (paySum > 0 ? Math.round((v / paySum) * 100) : 0));

    const soldById = {};
    const soldByName = {};

    completed.forEach(o => {
      (o.items || []).forEach(it => {
        const qty = Number(it.qty ?? 0);
        const lineRev = Number(it.total ?? (Number(it.unitPrice ?? 0) * qty));
        const prodId = it.productId;

        if (prodId != null) {
          const idKey = String(prodId);
          if (!soldById[idKey]) soldById[idKey] = { qty: 0, revenue: 0 };
          soldById[idKey].qty += qty;
          soldById[idKey].revenue += lineRev;
        }

        const baseName = String(it.name || '')
          .replace(/\s*\((Medium|Large)\)\s*$/i, '')
          .trim()
          .toLowerCase();

        if (baseName) {
          if (!soldByName[baseName]) soldByName[baseName] = { qty: 0, revenue: 0 };
          soldByName[baseName].qty += qty;
          soldByName[baseName].revenue += lineRev;
        }
      });
    });

    const rankedMenu = menu
      .map(m => {
        const stats = soldById[String(m.id)] || soldByName[String(m.name || '').trim().toLowerCase()] || { qty: 0, revenue: 0 };
        return { ...m, unitsSold: stats.qty, itemRevenue: stats.revenue };
      })
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 6);

    return {
      netSales,
      totalOrders,
      avgOrder,
      cancelledCount: cancelled.length,
      cancelledTotal,
      hourly,
      payTotals,
      payPct,
      rankedMenu
    };
  }

  function renderHeaderControls() {
    const rangesEl = document.getElementById('ranges');
    const toggleBtn = document.getElementById('toggle-live-btn');
    const exportBtn = document.getElementById('export-csv-btn');

    if (rangesEl) {
      rangesEl.style.display = activeView === 'overview' ? 'inline-flex' : 'none';
      rangesEl.innerHTML = RANGES.map(r =>
        `<button class="seg-btn ${range === r ? 'active solid' : ''}" data-range="${esc(r)}">${esc(r)}</button>`
      ).join('');
    }

    if (exportBtn) {
      exportBtn.style.display = activeView === 'overview' ? 'inline-flex' : 'none';
    }

    if (toggleBtn) {
      if (activeView === 'overview') {
        toggleBtn.textContent = 'Live Orders & Menu';
        toggleBtn.className = 'btn btn-soft';
      } else {
        toggleBtn.textContent = '← Back to Overview';
        toggleBtn.className = 'btn btn-primary';
      }
    }
  }

  function renderCurrentView() {
    if (activeView === 'live') {
      renderLiveDetailView();
    } else {
      renderOverviewView();
    }
  }

  function renderOverviewView() {
    const contentEl = document.getElementById('content');
    if (!contentEl) return;

    const d = buildMetrics();
    const maxBar = Math.max(...d.hourly, 1);
    const activeAll = liveOrders.filter(o => o.status === 'Active').length;
    const doneAll = liveOrders.filter(o => o.status === 'Completed');
    const doneSumAll = doneAll.reduce((s, o) => s + Number(o.total || 0), 0);

    const radius = 54, circ = 2 * Math.PI * radius;
    let acc = 0;
    const arcs = d.payPct.map((p, i) => {
      const el = `<circle cx="70" cy="70" r="${radius}" fill="none" stroke="${PAY_META[i].color}" stroke-width="18" stroke-dasharray="${(p / 100) * circ} ${circ}" stroke-dashoffset="${-(acc / 100) * circ}"/>`;
      acc += p;
      return el;
    }).join('');

    const kpi = (title, value, badge, sub, warn, clickableId = '') => `
      <div class="card kpi ${clickableId ? 'kpi-clickable' : ''}" ${clickableId ? `id="${clickableId}" title="Click to view Live Orders & Menu"` : ''}>
        <div class="top"><span class="t">${title}</span><span class="trend ${warn ? 'warn' : ''} num">${badge}</span></div>
        <div class="v num">${value}</div>
        <div class="s">${sub}</div>
      </div>`;

    contentEl.innerHTML = `
      <div class="live-strip">
        <div class="card">Active tickets (Cloud)<b class="num">${activeAll}</b></div>
        <div class="card">Completed orders (Cloud)<b class="num">${doneAll.length}</b></div>
        <div class="card">Total revenue (Cloud)<b class="num">${fmtMoney(doneSumAll)}</b></div>
        <div class="card" style="margin-left:auto;display:flex;align-items:center;gap:10px">
          <span>Synced ${new Date().toLocaleTimeString()}</span>
          <button class="btn btn-soft btn-sm" id="lock-btn">Lock</button>
        </div>
      </div>
      <div class="kpis">
        ${kpi('Net Sales', fmtMoney(d.netSales), esc(range), 'Completed orders total')}
        ${kpi('Completed Orders', d.totalOrders, esc(range), 'Click to view Live Orders & Menu →', false, 'orders-kpi-card')}
        ${kpi('Avg Order Value', fmtMoney(d.avgOrder), 'Per Order', 'Average completed check')}
        ${kpi('Cancelled Orders', fmtMoney(d.cancelledTotal), `${d.cancelledCount} orders`, 'Excluded from net sales', true)}
      </div>
      <div class="charts">
        <div class="card chart-card">
          <div class="row between">
            <div><h3>Hourly Sales Trend (${esc(range)})</h3><p>Completed revenue by hour (8 AM – 11 PM)</p></div>
            <span class="badge rect b-dine">Live Firebase</span>
          </div>
          <div class="bars">${d.hourly.map(v => `
            <div class="bar-col"><div class="bar-tip num">${fmtMoney(v)}</div>
              <div class="bar ${v > 0 && v === maxBar ? 'peak' : ''}" style="height:${v > 0 ? Math.max(10, Math.round((v / maxBar) * 100)) : 4}%"></div></div>`).join('')}</div>
          <div class="bar-labels">${HOURS.map(h => `<div class="num">${h}</div>`).join('')}</div>
        </div>
        <div class="card chart-card">
          <h3>Payment Methods</h3><p>Tender split by completed sales</p>
          <div class="donut-wrap">
            <svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="${radius}" fill="none" stroke="#F1F5F9" stroke-width="18"/>${arcs}</svg>
            <div class="donut-center"><span>Total</span><b class="num">${fmtMoney(d.netSales)}</b></div>
          </div>
          <div class="legend">${d.payPct.map((p, i) => `
            <div><span><i style="background:${PAY_META[i].color}"></i>${PAY_META[i].label}</span>
              <span class="num">${p}% <span class="muted" style="font-weight:400">(${fmtMoney(d.payTotals[i])})</span></span></div>`).join('')}</div>
        </div>
      </div>
      <div class="card table-wrap">
        <div class="card-head"><h3>Top Menu Items (${esc(range)})</h3><span class="muted" style="font-size:12px;font-weight:600">Ranked by units sold</span></div>
        <table><thead><tr><th>Rank &amp; Item</th><th>Category</th><th class="right">Sold</th><th class="right">Unit Price</th><th class="right">Status</th></tr></thead>
        <tbody>${d.rankedMenu.length ? d.rankedMenu.map((i, n) => {
          const priceDisplay = i.hasPortions
            ? `M: ${fmtMoney(i.mediumPrice)} / L: ${fmtMoney(i.largePrice)}`
            : fmtMoney(i.price);
          return `
          <tr><td style="font-weight:700"><span class="rank num">${n + 1}</span>${esc(i.name)}</td>
            <td class="muted" style="font-size:12px;font-weight:600">${esc(i.category)}</td>
            <td class="right num" style="font-weight:700">${i.unitsSold}</td>
            <td class="right num" style="font-weight:800">${priceDisplay}</td>
            <td class="right"><span class="badge ${i.inStock ? 'b-done' : 'b-void'}">${i.inStock ? 'In Stock' : 'Out of Stock'}</span></td></tr>`;
        }).join('') : `<tr><td colspan="5"><div class="empty"><b>No menu items synced yet</b>Sync your POS menu to see rankings.</div></td></tr>`}
        </tbody></table>
      </div>`;
  }

  // Secondary view loaded when clicking the Orders KPI box or "Live Orders & Menu" button
  // Includes only: Recent Orders Live Feed & Full Menu & Stock Overview Table
  function renderLiveDetailView() {
    const contentEl = document.getElementById('content');
    if (!contentEl) return;

    const recentOrders = liveOrders.slice(0, 50);

    const statusBadgeClass = (status) => {
      const s = String(status || '').toLowerCase();
      if (s === 'completed') return 'b-done';
      if (s === 'cancelled' || s === 'voided') return 'b-void';
      return 'b-active';
    };

    contentEl.innerHTML = `
      <div class="card table-wrap" style="margin-bottom: 24px;">
        <div class="card-head">
          <h3>Recent Orders Live Feed</h3>
          <span class="muted" style="font-size:12px;font-weight:600">Latest ${recentOrders.length} orders</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Order #</th>
              <th>Type</th>
              <th>Items</th>
              <th>Payment</th>
              <th class="right">Total</th>
              <th class="right">Status</th>
            </tr>
          </thead>
          <tbody>
            ${recentOrders.length ? recentOrders.map(o => `
              <tr>
                <td class="num"><b>#${esc(o.id)}</b></td>
                <td><span class="badge rect b-dine">${esc(o.orderType)}</span></td>
                <td class="muted" style="font-size:13px">${(o.items || []).map(i => `${esc(i.qty)}x ${esc(i.name)}${i.portionSize ? ' (' + esc(i.portionSize) + ')' : ''}`).join(', ') || '—'}</td>
                <td>${esc(o.payment || 'Pending')}</td>
                <td class="right num"><b>${fmtMoney(o.total)}</b></td>
                <td class="right"><span class="badge ${statusBadgeClass(o.status)}">${esc(o.status)}</span></td>
              </tr>
            `).join('') : `<tr><td colspan="6"><div class="empty"><b>No recent orders</b>Orders will appear here once synced from the POS.</div></td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="card table-wrap">
        <div class="card-head">
          <h3>Menu &amp; Stock Overview</h3>
          <span class="muted" style="font-size:12px;font-weight:600">${menu.length} total items</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th class="right">Standard</th>
              <th class="right">Medium</th>
              <th class="right">Large</th>
              <th class="right">Status</th>
            </tr>
          </thead>
          <tbody>
            ${menu.length ? menu.map(m => `
              <tr>
                <td><b>${esc(m.name)}</b></td>
                <td class="muted" style="font-size:12px;font-weight:600">${esc(m.category)}</td>
                <td class="right num">${!m.hasPortions && m.price > 0 ? fmtMoney(m.price) : '—'}</td>
                <td class="right num">${m.hasPortions && m.mediumPrice > 0 ? fmtMoney(m.mediumPrice) : '—'}</td>
                <td class="right num">${m.hasPortions && m.largePrice > 0 ? fmtMoney(m.largePrice) : '—'}</td>
                <td class="right"><span class="badge ${m.inStock ? 'b-done' : 'b-void'}">${m.inStock ? 'In Stock' : 'Out of Stock'}</span></td>
              </tr>
            `).join('') : `<tr><td colspan="6"><div class="empty"><b>No menu items</b>Sync your POS menu to inspect prices and stock.</div></td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  function exportCsv() {
    const d = buildMetrics();
    const rows = [
      ['Report Period', range],
      ['Net Sales', d.netSales.toFixed(2)],
      ['Completed Orders', d.totalOrders],
      ['Average Order Value', d.avgOrder.toFixed(2)],
      ['Cancelled Orders Total', d.cancelledTotal.toFixed(2)],
      [],
      ['Hour', 'Revenue']
    ].concat(HOURS.map((h, i) => [h, d.hourly[i].toFixed(2)]));

    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BistroPulse_Sales_' + range.replace(/\s+/g, '_') + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported CSV report for ' + range);
  }

  document.getElementById('ranges')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-range]');
    if (!btn || !RANGES.includes(btn.dataset.range)) return;
    range = btn.dataset.range;
    renderHeaderControls();
    renderCurrentView();
  });
  document.getElementById('ranges')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-range]');
    if (!btn || !RANGES.includes(btn.dataset.range)) return;
    range = btn.dataset.range;
    renderRanges();
    renderContent();
  });

  document.addEventListener('click', e => {
    if (e.target.closest('#export-csv-btn, [data-action="export-csv"]')) {
      exportCsv();
    }
    if (e.target.closest('#toggle-live-btn, #orders-kpi-card')) {
      window.location.href = 'overview.html';
    }
    if (e.target.closest('#lock-btn')) {
      localStorage.removeItem('owner_pin');
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
      renderPinPrompt();
    }
  });

  await loadOverviewData();
});  




