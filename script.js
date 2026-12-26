(function () {
      /* ==================== SHARED STATE ==================== */
      const appState = {
        role: 'guest',
        selectedLoginRole: 'admin',
        currentView: 'login',
        activeQueueNumber: 'A-024',
        counters: { 'Poli Umum': 26, 'Poli Penyakit Dalam': 16, 'Poli Anak': 12, 'Poli Gigi & Mulut': 10 },
        queues: [
          { number: 'A-024', booking: 'MQ-261218-024', patient: 'Siti Rahmawati', payment: 'BPJS', poli: 'Poli Umum', doctor: 'dr. Arif Wibowo', status: 'Sedang Dilayani' },
          { number: 'B-015', booking: 'MQ-261218-015', patient: 'Budi Santoso', payment: 'Umum', poli: 'Poli Penyakit Dalam', doctor: 'dr. Hendra Wijaya, Sp.PD', status: 'Menunggu' },
          { number: 'C-011', booking: 'MQ-261218-011', patient: 'Anisa Permata', payment: 'BPJS', poli: 'Poli Anak', doctor: 'dr. Ratna Kusuma, Sp.A', status: 'Menunggu' },
          { number: 'D-009', booking: 'MQ-261218-009', patient: 'Rizky Pratama', payment: 'Umum', poli: 'Poli Gigi & Mulut', doctor: 'drg. Dian Kartika', status: 'Sedang Dilayani' },
          { number: 'A-025', booking: 'MQ-261218-025', patient: 'Hendra Gunawan', payment: 'BPJS', poli: 'Poli Umum', doctor: 'dr. Arif Wibowo', status: 'Menunggu' },
          { number: 'A-026', booking: 'MQ-261218-026', patient: 'Ahmad Fauzan', payment: 'BPJS', poli: 'Poli Umum', doctor: 'dr. Arif Wibowo', status: 'Menunggu' },
          { number: 'B-012', booking: 'MQ-261218-012', patient: 'Dewi Lestari', payment: 'BPJS', poli: 'Poli Penyakit Dalam', doctor: 'dr. Hendra Wijaya, Sp.PD', status: 'Selesai' },
          { number: 'C-008', booking: 'MQ-261218-008', patient: 'Fajar Nugroho', payment: 'Umum', poli: 'Poli Anak', doctor: 'dr. Ratna Kusuma, Sp.A', status: 'Selesai' }
        ],
        callHistory: [
          { number: 'D-009', poli: 'Poli Gigi & Mulut', time: '08:21' },
          { number: 'B-014', poli: 'Poli Penyakit Dalam', time: '08:17' },
          { number: 'A-023', poli: 'Poli Umum', time: '08:12' }
        ]
      };

      const views = {
        login: document.getElementById('view-login'),
        pasien: document.getElementById('view-pasien'),
        loket: document.getElementById('view-loket'),
        admin: document.getElementById('view-admin'),
        monitor: document.getElementById('view-monitor')
      };

      let toastTimer = null;
      function showToast(msg) {
        const banner = document.getElementById('toast-banner');
        document.getElementById('toast-message').textContent = msg;
        banner.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { banner.hidden = true; }, 2800);
      }

      /* ==================== ROUTING & ROLE SYNC ==================== */
      function applyRoleVisibility() {
        const r = appState.role;
        // Pasien view
        const pAdmin = document.getElementById('pasien-nav-admin');
        const pLoket = document.getElementById('pasien-nav-loket');
        const pSub = document.getElementById('pasien-role-subtitle');
        const tMon = document.getElementById('ticket-monitor-btn');
        const tLok = document.getElementById('ticket-loket-btn');

        pAdmin.hidden = r !== 'admin';
        pLoket.hidden = !(r === 'admin' || r === 'loket');
        tLok.hidden = !(r === 'admin' || r === 'loket');
        if (r === 'admin' || r === 'loket') {
          tMon.classList.remove('col-span-2');
          pSub.textContent = r === 'admin' ? 'Pendaftaran Antrean • Mode Admin RS' : 'Pendaftaran Antrean • Mode Petugas Loket';
        } else {
          tMon.classList.add('col-span-2');
          pSub.textContent = 'Pendaftaran Antrean • Mode Pasien';
        }

        // Loket view
        document.getElementById('loket-nav-admin').hidden = r !== 'admin';
        document.getElementById('loket-role-subtitle').textContent = r === 'admin'
          ? 'Konsol Pemanggilan • Mode Admin RS'
          : 'Konsol Pemanggilan • Petugas Loket 01';

        // Monitor view
        document.getElementById('monitor-nav-admin').hidden = r !== 'admin';
        document.getElementById('monitor-nav-loket').hidden = !(r === 'admin' || r === 'loket');
        document.getElementById('monitor-nav-pasien').hidden = r !== 'pasien';
        document.getElementById('monitor-nav-auth').textContent = r === 'guest' ? 'Login' : (r === 'pasien' ? 'Ganti Akun' : 'Keluar');
      }

      function navigateTo(viewName, roleOverride) {
        if (roleOverride) appState.role = roleOverride;
        appState.currentView = viewName;
        Object.keys(views).forEach(function (k) {
          views[k].hidden = k !== viewName;
        });
        applyRoleVisibility();
        if (viewName === 'loket') renderLoket();
        if (viewName === 'admin') renderAdminTable();
        if (viewName === 'monitor') renderMonitor();
        window.scrollTo(0, 0);
      }

      document.querySelectorAll('[data-goto-view]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const v = btn.getAttribute('data-goto-view');
          const r = btn.getAttribute('data-goto-role');
          navigateTo(v, r || null);
        });
      });

      document.querySelectorAll('[data-logout]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          try { localStorage.removeItem('mediqueue_session'); } catch (err) {}
          navigateTo('login', 'guest');
        });
      });

      /* ==================== 1. LOGIN LOGIC ==================== */
      const roleConfig = {
        admin: { email: 'admin@mediqueue.local', label: 'Masuk sebagai Admin RS', view: 'admin' },
        loket: { email: 'loket1@mediqueue.local', label: 'Masuk sebagai Petugas Loket', view: 'loket' },
        pasien: { email: 'pasien@mediqueue.local', label: 'Masuk sebagai Pasien', view: 'pasien' }
      };
      const roleTabs = document.querySelectorAll('.role-tab');
      const emailInput = document.getElementById('login-email');
      const pwInput = document.getElementById('login-password');
      const btnLabel = document.getElementById('login-btn-label');

      roleTabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          appState.selectedLoginRole = tab.getAttribute('data-role');
          roleTabs.forEach(function (t) {
            t.className = 'role-tab px-2 py-2 rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm transition-colors duration-state-change';
          });
          tab.className = 'role-tab px-2 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change';
          emailInput.value = roleConfig[appState.selectedLoginRole].email;
          btnLabel.textContent = roleConfig[appState.selectedLoginRole].label;
        });
      });

      document.getElementById('toggle-pw').addEventListener('click', function () {
        pwInput.type = pwInput.type === 'password' ? 'text' : 'password';
      });

      document.getElementById('login-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const r = appState.selectedLoginRole;
        try {
          localStorage.setItem('mediqueue_session', JSON.stringify({ role: r, email: emailInput.value }));
        } catch (err) {}
        navigateTo(roleConfig[r].view, r);
      });

      /* ==================== 2. PASIEN REGISTRATION LOGIC ==================== */
      const prefix = { 'Poli Umum': 'A', 'Poli Penyakit Dalam': 'B', 'Poli Anak': 'C', 'Poli Gigi & Mulut': 'D' };
      const poliDoctors = {
        'Poli Umum': 'dr. Arif Wibowo',
        'Poli Penyakit Dalam': 'dr. Hendra Wijaya, Sp.PD',
        'Poli Anak': 'dr. Ratna Kusuma, Sp.A',
        'Poli Gigi & Mulut': 'drg. Dian Kartika'
      };
      const poliSel = document.getElementById('reg-poli');
      const docSel = document.getElementById('reg-doctor');

      poliSel.addEventListener('change', function () {
        if (poliDoctors[poliSel.value]) docSel.value = poliDoctors[poliSel.value];
      });

      document.getElementById('reg-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const poli = poliSel.value;
        appState.counters[poli] = (appState.counters[poli] || 1) + 1;
        const num = prefix[poli] + '-' + String(appState.counters[poli]).padStart(3, '0');
        const booking = 'MQ-261218-' + String(appState.counters[poli]).padStart(3, '0');
        const payEl = document.querySelector('input[name="payment"]:checked');
        const payment = payEl ? payEl.value : 'BPJS';

        document.getElementById('ticket-number').textContent = num;
        document.getElementById('ticket-booking').textContent = 'Kode Booking: ' + booking;
        document.getElementById('ticket-poli').textContent = poli;
        document.getElementById('ticket-doctor').textContent = docSel.value;
        document.getElementById('ticket-wait').textContent = '~' + (10 + (appState.counters[poli] % 4) * 5) + ' Menit';

        appState.queues.unshift({
          number: num,
          booking: booking,
          patient: document.getElementById('reg-name').value,
          payment: payment,
          poli: poli,
          doctor: docSel.value,
          status: 'Menunggu'
        });

        showToast('Antrean ' + num + ' berhasil didaftarkan dan masuk ke daftar loket.');
      });

      /* ==================== 3. LOKET CALL LOGIC ==================== */
      function getActiveQueue() {
        return appState.queues.find(function (q) { return q.number === appState.activeQueueNumber; }) || appState.queues[0];
      }

      function renderLoket() {
        const cur = getActiveQueue();
        if (!cur) return;
        appState.activeQueueNumber = cur.number;
        document.getElementById('loket-active-number').textContent = cur.number;
        document.getElementById('loket-active-patient').textContent = cur.patient;
        document.getElementById('loket-active-poli').textContent = cur.poli + ' • ' + cur.doctor;
        document.getElementById('loket-active-meta').textContent = (cur.payment === 'Umum' ? 'Pasien Umum' : 'BPJS Kesehatan') + ' • Kode: ' + cur.booking;
        document.getElementById('loket-active-status').textContent = cur.status;

        const waiting = appState.queues.filter(function (q) { return q.number !== cur.number && q.status === 'Menunggu'; });
        document.getElementById('loket-waiting-count').textContent = String(waiting.length);

        const ul = document.getElementById('loket-waiting-list');
        ul.innerHTML = '';
        waiting.forEach(function (item) {
          const li = document.createElement('li');
          li.className = 'p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low';
          li.innerHTML =
            '<div class="flex items-center gap-gutter-md">' +
              '<span class="font-mono text-mono-md text-light-primary tabular-nums">' + item.number + '</span>' +
              '<div class="flex flex-col"><span class="font-label text-label-md text-light-on-surface">' + item.patient + '</span><span class="font-body text-body-sm text-light-on-surface-variant">' + item.poli + '</span></div>' +
            '</div>' +
            '<button type="button" data-pick="' + item.number + '" class="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-primary-container">Panggil</button>';
          ul.appendChild(li);
        });
      }

      function recordCallHistory(q) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        appState.callHistory.unshift({ number: q.number, poli: q.poli, time: hh + ':' + mm });
        if (appState.callHistory.length > 4) appState.callHistory.pop();
      }

      document.getElementById('btn-call-next').addEventListener('click', function () {
        const cur = getActiveQueue();
        const next = appState.queues.find(function (q) { return q.status === 'Menunggu' && q.number !== cur.number; });
        if (next) {
          if (cur.status === 'Sedang Dilayani') cur.status = 'Selesai';
          appState.activeQueueNumber = next.number;
          next.status = 'Sedang Dilayani';
          recordCallHistory(next);
          renderLoket();
          showToast('Memanggil antrean ' + next.number + ' ke Loket 01.');
        } else {
          showToast('Tidak ada antrean menunggu berikutnya.');
        }
      });

      document.getElementById('btn-recall').addEventListener('click', function () {
        const cur = getActiveQueue();
        showToast('Memanggil ulang antrean ' + cur.number + '.');
      });
      document.getElementById('btn-skip').addEventListener('click', function () {
        const cur = getActiveQueue();
        cur.status = 'Dilewati';
        renderLoket();
        showToast('Antrean ' + cur.number + ' dilewati.');
      });
      document.getElementById('btn-serving').addEventListener('click', function () {
        const cur = getActiveQueue();
        cur.status = 'Sedang Dilayani';
        renderLoket();
        showToast('Status ' + cur.number + ': Sedang Dilayani.');
      });
      document.getElementById('btn-complete').addEventListener('click', function () {
        const cur = getActiveQueue();
        cur.status = 'Selesai';
        renderLoket();
        showToast('Pelayanan ' + cur.number + ' selesai.');
      });
      document.getElementById('btn-cancel-loket').addEventListener('click', function () {
        const cur = getActiveQueue();
        cur.status = 'Dibatalkan';
        renderLoket();
        showToast('Antrean ' + cur.number + ' dibatalkan.');
      });

      document.getElementById('loket-waiting-list').addEventListener('click', function (e) {
        const btn = e.target.closest('[data-pick]');
        if (!btn) return;
        const num = btn.getAttribute('data-pick');
        const target = appState.queues.find(function (q) { return q.number === num; });
        if (target) {
          appState.activeQueueNumber = target.number;
          target.status = 'Sedang Dilayani';
          recordCallHistory(target);
          renderLoket();
          showToast('Memanggil antrean ' + num + ' ke Loket 01.');
        }
      });

      /* ==================== 4. ADMIN DASHBOARD LOGIC ==================== */
      let currentPage = 1;
      const pageSize = 5;
      let pendingCancelNumber = null;

      const tbody = document.getElementById('queue-table-body');
      const emptyState = document.getElementById('queue-empty-state');
      const paginationInfo = document.getElementById('pagination-info');
      const searchInput = document.getElementById('queue-search');
      const poliSelect = document.getElementById('queue-filter-poli');
      const statusSelect = document.getElementById('queue-filter-status');
      const prevBtn = document.getElementById('btn-prev-page');
      const nextBtn = document.getElementById('btn-next-page');
      const cancelModal = document.getElementById('cancel-confirm-modal');
      const cancelDesc = document.getElementById('cancel-modal-desc');

      function statusBadgeHTML(status) {
        if (status === 'Selesai') {
          return '<span class="inline-flex items-center px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">Selesai</span>';
        }
        if (status === 'Sedang Dilayani') {
          return '<span class="inline-flex items-center px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">Sedang Dilayani</span>';
        }
        if (status === 'Menunggu') {
          return '<span class="inline-flex items-center px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">Menunggu</span>';
        }
        return '<span class="inline-flex items-center px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">' + status + '</span>';
      }

      function renderAdminTable() {
        const query = searchInput.value.trim().toLowerCase();
        const poli = poliSelect.value;
        const status = statusSelect.value;

        const filtered = appState.queues.filter(function (row) {
          const matchesQuery = !query ||
            row.number.toLowerCase().includes(query) ||
            row.booking.toLowerCase().includes(query) ||
            row.patient.toLowerCase().includes(query) ||
            row.doctor.toLowerCase().includes(query);
          const matchesPoli = poli === 'ALL' || row.poli === poli;
          const matchesStatus = status === 'ALL' || row.status === status;
          return matchesQuery && matchesPoli && matchesStatus;
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
        if (currentPage > totalPages) currentPage = totalPages;
        const startIdx = (currentPage - 1) * pageSize;
        const pageItems = filtered.slice(startIdx, startIdx + pageSize);

        tbody.innerHTML = '';
        if (filtered.length === 0) {
          emptyState.hidden = false;
          paginationInfo.textContent = 'Menampilkan 0 antrean';
        } else {
          emptyState.hidden = true;
          const endIdx = Math.min(startIdx + pageItems.length, filtered.length);
          paginationInfo.textContent = 'Menampilkan ' + (startIdx + 1) + '–' + endIdx + ' dari ' + filtered.length + ' antrean';
          pageItems.forEach(function (row) {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-light-surface-container-low transition-colors duration-state-change';
            const canCancel = row.status === 'Menunggu' || row.status === 'Sedang Dilayani';
            const actionBtn = canCancel
              ? '<button type="button" data-cancel-num="' + row.number + '" class="px-2.5 py-1 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container font-label text-label-sm">Batalkan</button>'
              : '<span class="font-body text-body-sm text-light-on-surface-variant">—</span>';
            tr.innerHTML =
              '<td class="px-gutter-md py-3 font-mono text-mono-md text-light-primary tabular-nums">' + row.number + '</td>' +
              '<td class="px-gutter-md py-3 font-mono text-mono-md text-light-on-surface-variant tabular-nums">' + row.booking + '</td>' +
              '<td class="px-gutter-md py-3 font-body text-body-md text-light-on-surface">' + row.patient + '</td>' +
              '<td class="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant">' + row.payment + '</td>' +
              '<td class="px-gutter-md py-3"><div class="flex flex-col"><span class="font-label text-label-md text-light-on-surface">' + row.poli + '</span><span class="font-body text-body-sm text-light-on-surface-variant">' + row.doctor + '</span></div></td>' +
              '<td class="px-gutter-md py-3">' + statusBadgeHTML(row.status) + '</td>' +
              '<td class="px-gutter-md py-3 text-right">' + actionBtn + '</td>';
            tbody.appendChild(tr);
          });
        }
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages || filtered.length === 0;
      }

      searchInput.addEventListener('input', function () { currentPage = 1; renderAdminTable(); });
      poliSelect.addEventListener('change', function () { currentPage = 1; renderAdminTable(); });
      statusSelect.addEventListener('change', function () { currentPage = 1; renderAdminTable(); });
      prevBtn.addEventListener('click', function () { if (currentPage > 1) { currentPage--; renderAdminTable(); } });
      nextBtn.addEventListener('click', function () { currentPage++; renderAdminTable(); });

      tbody.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-cancel-num]');
        if (!btn) return;
        pendingCancelNumber = btn.getAttribute('data-cancel-num');
        cancelDesc.textContent = 'Antrean nomor ' + pendingCancelNumber + ' akan dibatalkan dari daftar aktif hari ini.';
        cancelModal.showModal();
      });

      document.getElementById('cancel-modal-dismiss').addEventListener('click', function () { cancelModal.close(); });
      document.getElementById('cancel-modal-confirm').addEventListener('click', function () {
        if (pendingCancelNumber) {
          const item = appState.queues.find(function (r) { return r.number === pendingCancelNumber; });
          if (item) item.status = 'Dibatalkan';
          renderAdminTable();
          showToast('Antrean ' + pendingCancelNumber + ' berhasil dibatalkan.');
        }
        cancelModal.close();
      });

      const exportModal = document.getElementById('export-modal');
      document.getElementById('btn-export-report').addEventListener('click', function () { exportModal.showModal(); });
      document.getElementById('export-modal-close').addEventListener('click', function () { exportModal.close(); });
      document.getElementById('btn-export-excel').addEventListener('click', function () {
        exportModal.close();
        showToast('Laporan_MediQueue_20261218.xlsx berhasil dibuat.');
      });
      document.getElementById('btn-export-pdf').addEventListener('click', function () {
        exportModal.close();
        showToast('Laporan_MediQueue_20261218.pdf berhasil dibuat.');
      });

      const mobileDrawer = document.getElementById('mobile-drawer');
      document.getElementById('mobile-menu-btn').addEventListener('click', function () { mobileDrawer.showModal(); });
      document.getElementById('close-drawer-btn').addEventListener('click', function () { mobileDrawer.close(); });

      const mgmtData = {
        pasien: {
          title: 'Data Pasien',
          subtitle: 'Daftar pasien terdaftar di sistem lokal',
          addLabel: 'Tambah Pasien',
          headers: ['No. RM', 'Nama Pasien', 'Pembayaran', 'No. Telepon', 'Kunjungan Terakhir'],
          rows: [
            ['RM-00142', 'Siti Rahmawati', 'BPJS Kesehatan', '0812-3456-7890', '18 Des 2026'],
            ['RM-00143', 'Budi Santoso', 'Pasien Umum', '0813-9876-5432', '18 Des 2026'],
            ['RM-00144', 'Anisa Permata', 'BPJS Kesehatan', '0856-1122-3344', '18 Des 2026'],
            ['RM-00145', 'Rizky Pratama', 'Pasien Umum', '0878-5566-7788', '17 Des 2026']
          ]
        },
        dokter: {
          title: 'Data Dokter',
          subtitle: 'Dokter spesialis dan umum yang bertugas',
          addLabel: 'Tambah Dokter',
          headers: ['Kode', 'Nama Dokter', 'Poliklinik', 'Status Praktik'],
          rows: [
            ['DR-01', 'dr. Arif Wibowo', 'Poli Umum', 'Sedang Praktik'],
            ['DR-02', 'dr. Hendra Wijaya, Sp.PD', 'Poli Penyakit Dalam', 'Sedang Praktik'],
            ['DR-03', 'dr. Ratna Kusuma, Sp.A', 'Poli Anak', 'Sedang Praktik'],
            ['DR-04', 'drg. Dian Kartika', 'Poli Gigi & Mulut', 'Sedang Praktik']
          ]
        },
        poliklinik: {
          title: 'Data Poliklinik',
          subtitle: 'Unit layanan poliklinik dan kode awalan antrean',
          addLabel: 'Tambah Poliklinik',
          headers: ['Kode', 'Nama Poliklinik', 'Ruang / Loket', 'Kuota Harian'],
          rows: [
            ['A', 'Poli Umum', 'Ruang Periksa 1 • Loket 01', '80 Pasien'],
            ['B', 'Poli Penyakit Dalam', 'Ruang Periksa 2 • Loket 02', '60 Pasien'],
            ['C', 'Poli Anak', 'Ruang Periksa 3 • Loket 03', '50 Pasien'],
            ['D', 'Poli Gigi & Mulut', 'Ruang Periksa 4 • Loket 04', '40 Pasien']
          ]
        },
        jadwal: {
          title: 'Jadwal Praktik Dokter',
          subtitle: 'Pengaturan jam layanan praktik per hari',
          addLabel: 'Tambah Jadwal',
          headers: ['Dokter', 'Poliklinik', 'Hari', 'Jam Praktik'],
          rows: [
            ['dr. Arif Wibowo', 'Poli Umum', 'Senin – Jumat', '08:00 – 14:00'],
            ['dr. Hendra Wijaya, Sp.PD', 'Poli Penyakit Dalam', 'Senin – Kamis', '09:00 – 15:00'],
            ['dr. Ratna Kusuma, Sp.A', 'Poli Anak', 'Senin – Sabtu', '08:00 – 13:00'],
            ['drg. Dian Kartika', 'Poli Gigi & Mulut', 'Selasa – Jumat', '10:00 – 16:00']
          ]
        },
        laporan: {
          title: 'Laporan Kunjungan & Status Antrean',
          subtitle: 'Rekap harian kunjungan pasien BPJS & Umum siap ekspor',
          addLabel: 'Ekspor Sekarang',
          headers: ['Poliklinik', 'BPJS', 'Umum', 'Selesai', 'Menunggu'],
          rows: [
            ['Poli Umum', '40', '14', '44', '10'],
            ['Poli Penyakit Dalam', '28', '10', '31', '7'],
            ['Poli Anak', '24', '10', '28', '6'],
            ['Poli Gigi & Mulut', '18', '13', '27', '4']
          ]
        }
      };

      const kpiSection = document.getElementById('admin-kpi-section');
      const chartSection = document.getElementById('admin-chart-section');
      const queueSection = document.getElementById('admin-queue-section');
      const mgmtPanel = document.getElementById('management-panel');
      const pageHeading = document.getElementById('page-heading');

      function switchAdminTab(tab) {
        document.querySelectorAll('#admin-sidebar-nav [data-nav-tab]').forEach(function (btn) {
          const isMatch = btn.getAttribute('data-nav-tab') === tab;
          btn.className = isMatch
            ? 'text-left flex items-center gap-gutter-sm px-3 py-2.5 rounded bg-light-on-primary/15 text-light-on-primary font-label text-label-lg'
            : 'text-left flex items-center gap-gutter-sm px-3 py-2.5 rounded text-light-on-primary/80 hover:bg-light-on-primary/10 hover:text-light-on-primary font-label text-label-lg transition-colors duration-state-change';
        });

        if (tab === 'dashboard') {
          pageHeading.textContent = 'Dashboard Admin';
          kpiSection.hidden = false;
          chartSection.hidden = false;
          queueSection.hidden = false;
          mgmtPanel.hidden = true;
        } else if (tab === 'antrean') {
          pageHeading.textContent = 'Data Antrean';
          kpiSection.hidden = true;
          chartSection.hidden = true;
          queueSection.hidden = false;
          mgmtPanel.hidden = true;
        } else if (mgmtData[tab]) {
          const cfg = mgmtData[tab];
          pageHeading.textContent = cfg.title;
          kpiSection.hidden = true;
          chartSection.hidden = true;
          queueSection.hidden = true;
          mgmtPanel.hidden = false;
          document.getElementById('mgmt-title').textContent = cfg.title;
          document.getElementById('mgmt-subtitle').textContent = cfg.subtitle;
          document.getElementById('mgmt-add-label').textContent = cfg.addLabel;
          document.getElementById('mgmt-thead').innerHTML = '<tr>' + cfg.headers.map(function (h) {
            return '<th scope="col" class="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">' + h + '</th>';
          }).join('') + '</tr>';
          document.getElementById('mgmt-tbody').innerHTML = cfg.rows.map(function (row) {
            return '<tr class="hover:bg-light-surface-container-low">' + row.map(function (cell, idx) {
              const cls = idx === 0 ? 'font-mono text-mono-md text-light-primary tabular-nums' : 'font-body text-body-md text-light-on-surface';
              return '<td class="px-gutter-md py-3 ' + cls + '">' + cell + '</td>';
            }).join('') + '</tr>';
          }).join('');
        }
        if (mobileDrawer.open) mobileDrawer.close();
      }

      document.querySelectorAll('[data-nav-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () { switchAdminTab(btn.getAttribute('data-nav-tab')); });
      });

      document.getElementById('mgmt-add-btn').addEventListener('click', function () {
        if (pageHeading.textContent.indexOf('Laporan') !== -1) {
          exportModal.showModal();
        } else {
          showToast('Formulir ' + pageHeading.textContent + ' siap ditambahkan.');
        }
      });

      /* ==================== 5. MONITOR DISPLAY LOGIC ==================== */
      function renderMonitor() {
        const cur = getActiveQueue();
        if (cur) {
          document.getElementById('monitor-active-number').textContent = cur.number;
          document.getElementById('monitor-active-poli').textContent = cur.poli;
          document.getElementById('monitor-active-doctor').textContent = cur.doctor;
          document.getElementById('monitor-active-patient').textContent = 'Pasien: ' + cur.patient;
        }

        const nextGrid = document.getElementById('monitor-next-grid');
        const nextItems = appState.queues.filter(function (q) { return q.status === 'Menunggu'; }).slice(0, 4);
        nextGrid.innerHTML = nextItems.map(function (item) {
          return '<div class="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col">' +
            '<span class="font-mono text-mono-lg text-light-primary tabular-nums">' + item.number + '</span>' +
            '<span class="font-body text-body-sm text-light-on-surface-variant">' + item.poli + '</span>' +
          '</div>';
        }).join('');

        const histUl = document.getElementById('monitor-history-list');
        histUl.innerHTML = appState.callHistory.map(function (h) {
          return '<li class="py-2.5 flex items-center justify-between">' +
            '<span class="font-mono text-mono-md text-light-primary tabular-nums">' + h.number + '</span>' +
            '<span class="font-body text-body-md text-light-on-surface">' + h.poli + '</span>' +
            '<span class="font-mono text-mono-md text-light-on-surface-variant tabular-nums">' + h.time + '</span>' +
          '</li>';
        }).join('');
      }

      function updateClock() {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        document.getElementById('digital-clock').textContent = hh + ':' + mm + ':' + ss;
      }
      updateClock();
      setInterval(updateClock, 1000);

      renderAdminTable();
    })();
