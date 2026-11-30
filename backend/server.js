
// import 'dotenv/config';
// import express from 'express';
// import cors from 'cors';
// import fs from 'node:fs';
// import path from 'node:path';
// import { fileURLToPath } from 'node:url';
// import { initializeApp, cert, getApps } from 'firebase-admin/app';
// import { getFirestore, FieldValue } from 'firebase-admin/firestore';

// const app = express();

// const PORT = process.env.PORT || 4000;

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);
// const publicDir = path.join(__dirname, 'public');
// const SYNC_SECRET = process.env.SYNC_SECRET || 'bistropulse-sync-secret';
// const OWNER_PIN = process.env.OWNER_PIN || '1234';
// // Middleware
// console.log('Public directory:', publicDir);
// app.use(cors());
// app.use(express.json({ limit: '5mb' }));

// // Static frontend
// app.use(express.static(publicDir));

// // Admin dashboard
// app.get('/admin', (_req, res) => {
//   res.sendFile(path.join(publicDir, 'overview.html'));
// });

// const rawKeyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json';
// const resolvedKeyPath = path.resolve(process.cwd(), rawKeyPath);

// let serviceAccount;
// if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
//   try {
//     serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
//   } catch (err) {
//     console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:', err.message);
//     process.exit(1);
//   }
// } else {
//   if (!fs.existsSync(resolvedKeyPath)) {
//     console.error(`Missing service account key file at: ${resolvedKeyPath}`);
//     process.exit(1);
//   }

//   try {
//     const fileContent = fs.readFileSync(resolvedKeyPath, 'utf8');
//     serviceAccount = JSON.parse(fileContent);
//   } catch (err) {
//     console.error('Failed to read or parse service account JSON:', err.message);
//     process.exit(1);
//   }
// }

// if (!getApps().length) {
//   initializeApp({
//     credential: cert(serviceAccount),
//   });
// }

// const db = getFirestore();

// const safeDocId = (val) => String(val).trim().replace(/\//g, '-');

// // Serve admin HTML at /admin
// app.get('/admin', (_req, res) => {
//   res.sendFile(path.join(publicDir, 'overview.html'));
// });

// app.get('/health', async (_req, res) => {
//   try {
//     await db.listCollections();
//     res.json({
//       status: 'ok',
//       projectId: serviceAccount.project_id,
//       firestore: 'connected',
//     });
//   } catch (err) {
//     res.status(500).json({
//       status: 'error',
//       message: err.message,
//     });
//   }
// });

// app.post('/api/sync/push', async (req, res) => {
//   if (req.headers['x-sync-key'] !== SYNC_SECRET) {
//     return res.status(401).json({ error: 'Unauthorized POS terminal' });
//   }

//   const { categories = [], products = [], orders = [] } = req.body;

//   try {
//     const batch = db.batch();

//     for (const c of categories) {
//       if (!c?.name) continue;
//       const ref = db.collection('categories').doc(safeDocId(c.name));
//       batch.set(
//         ref,
//         {
//           name: c.name,
//           sort_order: Number(c.sort_order ?? 0),
//           is_active: Boolean(c.is_active ?? 1),
//           updated_at: FieldValue.serverTimestamp(),
//         },
//         { merge: true }
//       );
//     }

//     for (const p of products) {
//       if (!p?.uuid) continue;
//       const ref = db.collection('products').doc(safeDocId(p.uuid));
//       let modGroups = [];
//       if (typeof p.modifier_groups === 'string') {
//         try {
//           modGroups = JSON.parse(p.modifier_groups);
//         } catch {
//           modGroups = [];
//         }
//       } else if (Array.isArray(p.modifier_groups)) {
//         modGroups = p.modifier_groups;
//       }

//       batch.set(
//         ref,
//         {
//           uuid: p.uuid,
//           category: p.category_name || 'General',
//           name: p.name,
//           description: p.description || '',
//           price: p.price !== null && p.price !== undefined ? Number(p.price) : null,
//           medium_price:
//             p.medium_price !== null && p.medium_price !== undefined
//               ? Number(p.medium_price)
//               : null,
//           large_price:
//             p.large_price !== null && p.large_price !== undefined
//               ? Number(p.large_price)
//               : null,
//           image_url: p.image_url || '',
//           art: p.art || 'burger',
//           modifier_groups: modGroups,
//           is_available: Boolean(p.is_available),
//           updated_at: FieldValue.serverTimestamp(),
//         },
//         { merge: true }
//       );
//     }

//     for (const o of orders) {
//       if (!o?.order_number) continue;
//       const ref = db.collection('orders').doc(safeDocId(o.order_number));
//       const createdAtIso = o.created_at
//         ? new Date(o.created_at).toISOString()
//         : new Date().toISOString();
//       const completedAtIso = o.completed_at
//         ? new Date(o.completed_at).toISOString()
//         : null;

//       batch.set(
//         ref,
//         {
//           order_number: o.order_number,
//           order_type: o.order_type,
//           status: o.status,
//           payment_method: o.payment_method || null,
//           subtotal: Number(o.subtotal || 0),
//           service_charge: Number(o.service_charge || 0),
//           total_amount: Number(o.total_amount || 0),
//           created_at: createdAtIso,
//           created_date: createdAtIso.slice(0, 10),
//           completed_at: completedAtIso,
//           items: (o.items || []).map((it) => ({
//             product_uuid: it.product_uuid || null,
//             portion_size: it.portion_size || null,
//             product_name_snapshot: it.product_name_snapshot,
//             unit_price: Number(it.unit_price || 0),
//             quantity: Number(it.quantity || 0),
//             total_amount: Number(it.total_amount || 0),
//           })),
//           synced_at: FieldValue.serverTimestamp(),
//         },
//         { merge: true }
//       );
//     }

//     await batch.commit();
//     res.json({ success: true });
//   } catch (err) {
//     console.error('[Firebase Sync Error]:', err.message);
//     res.status(500).json({ error: err.message });
//   }
// });

// app.get('/api/monitor/overview', async (req, res) => {
//   if (req.headers['x-owner-pin'] !== OWNER_PIN) {
//     return res.status(401).json({ error: 'Invalid Owner PIN' });
//   }

//   try {
//     const todayStr = new Date().toISOString().slice(0, 10);

//     const ordersSnap = await db
//       .collection('orders')
//       .orderBy('created_at', 'desc')
//       .limit(50)
//       .get();

//     const recentOrders = ordersSnap.docs.map((doc) => doc.data());

//     let totalOrders = 0;
//     let revenue = 0;
//     let activeOrders = 0;
//     const dishMap = {};

//     for (const o of recentOrders) {
//       if (o.created_date === todayStr) {
//         totalOrders += 1;
//         if (o.status === 'COMPLETED') {
//           revenue += Number(o.total_amount || 0);
//         }
//         if (o.status === 'OPEN' || o.status === 'PREPARING') {
//           activeOrders += 1;
//         }
//         if (o.status !== 'CANCELLED') {
//           for (const it of o.items || []) {
//             const key = it.product_name_snapshot;
//             if (!dishMap[key]) dishMap[key] = { name: key, qty_sold: 0, sales: 0 };
//             dishMap[key].qty_sold += Number(it.quantity || 0);
//             dishMap[key].sales += Number(it.total_amount || 0);
//           }
//         }
//       }
//     }

//     const topDishes = Object.values(dishMap)
//       .sort((a, b) => b.qty_sold - a.qty_sold)
//       .slice(0, 6);

//     const menuSnap = await db.collection('products').orderBy('name', 'asc').get();
//     const menuItems = menuSnap.docs.map((doc) => doc.data());

//     res.json({
//       todayStats: {
//         total_orders: totalOrders,
//         revenue,
//         active_orders: activeOrders,
//       },
//       recentOrders,
//       topDishes,
//       menuItems,
//     });
//   } catch (err) {
//     console.error('[Overview API Error]:', err.message);
//     res.status(500).json({ error: err.message });
//   }
// });

// app.get('/{*splat}', (_req, res) => {
//   res.sendFile(path.join(publicDir, 'overview.html'));
// });

// app.listen(PORT, '0.0.0.0', () => {
//   console.log(`Firebase Admin Backend running on port ${PORT}`);
// });


import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const app = express();

const PORT = process.env.PORT || 4000;
const SYNC_SECRET = process.env.SYNC_SECRET || 'bistropulse-sync-secret';
const OWNER_PIN = process.env.OWNER_PIN || '1234';

// Comma-separated list of allowed frontend URLs, e.g.:
// FRONTEND_URL="https://bistropulse-admin.vercel.app,http://localhost:5173"
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server / POS terminal requests that have no Origin header
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    allowedHeaders: ['Content-Type', 'x-sync-key', 'x-owner-pin'],
  })
);

app.use(express.json({ limit: '5mb' }));

const rawKeyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json';
const resolvedKeyPath = path.resolve(process.cwd(), rawKeyPath);

let serviceAccount;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  } catch (err) {
    console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:', err.message);
    process.exit(1);
  }
} else {
  if (!fs.existsSync(resolvedKeyPath)) {
    console.error(`Missing service account key file at: ${resolvedKeyPath}`);
    process.exit(1);
  }

  try {
    const fileContent = fs.readFileSync(resolvedKeyPath, 'utf8');
    serviceAccount = JSON.parse(fileContent);
  } catch (err) {
    console.error('Failed to read or parse service account JSON:', err.message);
    process.exit(1);
  }
}

if (!getApps().length) {
  initializeApp({
    credential: cert(serviceAccount),
  });
}

const db = getFirestore();

const safeDocId = (val) => String(val).trim().replace(/\//g, '-');

app.get('/health', async (_req, res) => {
  try {
    await db.listCollections();
    res.json({
      status: 'ok',
      projectId: serviceAccount.project_id,
      firestore: 'connected',
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
});

app.post('/api/sync/push', async (req, res) => {
  if (req.headers['x-sync-key'] !== SYNC_SECRET) {
    return res.status(401).json({ error: 'Unauthorized POS terminal' });
  }

  const { categories = [], products = [], orders = [] } = req.body;

  try {
    const batch = db.batch();

    for (const c of categories) {
      if (!c?.name) continue;
      const ref = db.collection('categories').doc(safeDocId(c.name));
      batch.set(
        ref,
        {
          name: c.name,
          sort_order: Number(c.sort_order ?? 0),
          is_active: Boolean(c.is_active ?? 1),
          updated_at: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    for (const p of products) {
      if (!p?.uuid) continue;
      const ref = db.collection('products').doc(safeDocId(p.uuid));
      let modGroups = [];
      if (typeof p.modifier_groups === 'string') {
        try {
          modGroups = JSON.parse(p.modifier_groups);
        } catch {
          modGroups = [];
        }
      } else if (Array.isArray(p.modifier_groups)) {
        modGroups = p.modifier_groups;
      }

      batch.set(
        ref,
        {
          uuid: p.uuid,
          category: p.category_name || 'General',
          name: p.name,
          description: p.description || '',
          price: p.price !== null && p.price !== undefined ? Number(p.price) : null,
          medium_price:
            p.medium_price !== null && p.medium_price !== undefined
              ? Number(p.medium_price)
              : null,
          large_price:
            p.large_price !== null && p.large_price !== undefined
              ? Number(p.large_price)
              : null,
          image_url: p.image_url || '',
          art: p.art || 'burger',
          modifier_groups: modGroups,
          is_available: Boolean(p.is_available),
          updated_at: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    for (const o of orders) {
      if (!o?.order_number) continue;
      const ref = db.collection('orders').doc(safeDocId(o.order_number));
      const createdAtIso = o.created_at
        ? new Date(o.created_at).toISOString()
        : new Date().toISOString();
      const completedAtIso = o.completed_at
        ? new Date(o.completed_at).toISOString()
        : null;

      batch.set(
        ref,
        {
          order_number: o.order_number,
          order_type: o.order_type,
          status: o.status,
          payment_method: o.payment_method || null,
          subtotal: Number(o.subtotal || 0),
          service_charge: Number(o.service_charge || 0),
          total_amount: Number(o.total_amount || 0),
          created_at: createdAtIso,
          created_date: createdAtIso.slice(0, 10),
          completed_at: completedAtIso,
          items: (o.items || []).map((it) => ({
            product_uuid: it.product_uuid || null,
            portion_size: it.portion_size || null,
            product_name_snapshot: it.product_name_snapshot,
            unit_price: Number(it.unit_price || 0),
            quantity: Number(it.quantity || 0),
            total_amount: Number(it.total_amount || 0),
          })),
          synced_at: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    await batch.commit();
    res.json({ success: true });
  } catch (err) {
    console.error('[Firebase Sync Error]:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/monitor/overview', async (req, res) => {
  if (req.headers['x-owner-pin'] !== OWNER_PIN) {
    return res.status(401).json({ error: 'Invalid Owner PIN' });
  }

  try {
    const todayStr = new Date().toISOString().slice(0, 10);

    const ordersSnap = await db
      .collection('orders')
      .orderBy('created_at', 'desc')
      .limit(50)
      .get();

    const recentOrders = ordersSnap.docs.map((doc) => doc.data());

    let totalOrders = 0;
    let revenue = 0;
    let activeOrders = 0;
    const dishMap = {};

    for (const o of recentOrders) {
      if (o.created_date === todayStr) {
        totalOrders += 1;
        if (o.status === 'COMPLETED') {
          revenue += Number(o.total_amount || 0);
        }
        if (o.status === 'OPEN' || o.status === 'PREPARING') {
          activeOrders += 1;
        }
        if (o.status !== 'CANCELLED') {
          for (const it of o.items || []) {
            const key = it.product_name_snapshot;
            if (!dishMap[key]) dishMap[key] = { name: key, qty_sold: 0, sales: 0 };
            dishMap[key].qty_sold += Number(it.quantity || 0);
            dishMap[key].sales += Number(it.total_amount || 0);
          }
        }
      }
    }

    const topDishes = Object.values(dishMap)
      .sort((a, b) => b.qty_sold - a.qty_sold)
      .slice(0, 6);

    const menuSnap = await db.collection('products').orderBy('name', 'asc').get();
    const menuItems = menuSnap.docs.map((doc) => doc.data());

    res.json({
      todayStats: {
        total_orders: totalOrders,
        revenue,
        active_orders: activeOrders,
      },
      recentOrders,
      topDishes,
      menuItems,
    });
  } catch (err) {
    console.error('[Overview API Error]:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`API Backend running on port ${PORT}`);
});