


    const API_BASE_URL = 'https://6b0e5338916c3eed3f48a7ba--pos-admin-web1.netlify.app';
    //  'http://localhost:4000';
    
    let timer = null;
    function fmt(n) { return n != null ? 'Rs ' + Number(n).toFixed(2) : '—'; }

    async function fetchOverview() {
      const pin = localStorage.getItem('owner_pin');
      if (!pin) return;

      const res = await fetch(`${API_BASE_URL}/api/monitor/overview`, {
        headers: { 'x-owner-pin': pin }
      });

      if (res.status === 401) {
        logout();
        document.getElementById('auth-err').textContent = 'Invalid PIN';
        return;
      }

      const data = await res.json();
      document.getElementById('auth-view').style.display = 'none';
      document.getElementById('app-view').style.display = 'block';

      document.getElementById('kpi-rev').textContent = fmt(data.todayStats.revenue);
      document.getElementById('kpi-orders').textContent = data.todayStats.total_orders;
      document.getElementById('kpi-active').textContent = data.todayStats.active_orders;
      document.getElementById('last-updated').textContent = 'Connected to Firebase • Updated ' + new Date().toLocaleTimeString();

      document.getElementById('orders-body').innerHTML = (data.recentOrders || []).map(o => `
        <tr>
          <td><b>#${o.order_number}</b></td>
          <td>${o.order_type}</td>
          <td style="color:var(--muted);font-size:13px">${(o.items || []).map(i => `${i.quantity}x ${i.product_name_snapshot}${i.portion_size ? ' ('+i.portion_size+')' : ''}`).join(', ')}</td>
          <td>${o.payment_method || 'Pending'}</td>
          <td><b>${fmt(o.total_amount)}</b></td>
          <td><span class="badge b-${o.status}">${o.status}</span></td>
        </tr>
      `).join('');

      document.getElementById('top-body').innerHTML = (data.topDishes || []).map(d => `
        <tr>
          <td>${d.name}</td>
          <td>${d.qty_sold}</td>
          <td><b>${fmt(d.sales)}</b></td>
        </tr>
      `).join('');

      document.getElementById('menu-body').innerHTML = (data.menuItems || []).map(m => `
        <tr>
          <td><b>${m.name}</b></td>
          <td>${m.category || 'General'}</td>
          <td>${fmt(m.price)}</td>
          <td>${fmt(m.medium_price)}</td>
          <td>${fmt(m.large_price)}</td>
          <td><span class="badge ${m.is_available ? 'b-COMPLETED' : 'b-CANCELLED'}">${m.is_available ? 'In Stock' : 'Out of Stock'}</span></td>
        </tr>
      `).join('');
    }

    function login() {
      const pin = document.getElementById('pin-input').value.trim();
      if (!pin) return;
      localStorage.setItem('owner_pin', pin);
      fetchOverview();
      if (!timer) timer = setInterval(fetchOverview, 30000);
    }

    function logout() {
      localStorage.removeItem('owner_pin');
      clearInterval(timer);
      timer = null;
      document.getElementById('app-view').style.display = 'none';
      document.getElementById('auth-view').style.display = 'block';
    }

    if (localStorage.getItem('owner_pin')) {
      fetchOverview();
      timer = setInterval(fetchOverview, 30000);
    } 
