# Free Production Deployment Guide (Render + Vercel + MongoDB Atlas)

This guide deploys **MWT Connect** completely free using:
- **Database**: MongoDB Atlas (Free M0 cluster)
- **Backend API**: Render (Free Web Service)
- **Frontend Web App**: Vercel (Free Hobby tier — shareable live HTTPS link)

---

## Step 1: Allow Cloud Access in MongoDB Atlas

1. Log in to **MongoDB Atlas** → select your cluster (`cluster0.us0zujj`).
2. Go to **Security → Network Access → Add IP Address**.
3. Click **Allow Access from Anywhere** (`0.0.0.0/0`) and confirm (required so Render's dynamic IPs can connect).

---

## Step 2: Deploy Backend on Render (Free Server)

1. Sign in to **Render** (`https://render.com`) with your GitHub account.
2. Click **New → Blueprint** (or **New → Web Service**) and select repository `MediaWave-Tech/MWT_Connect`.
   - If using **Web Service** manually:
     - **Root Directory**: `backend`
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Health Check Path**: `/api/health`
     - **Instance Type**: `Free`
3. Set these **Environment Variables** on Render:
   - `NODE_ENV` = `production`
   - `TZ` = `Asia/Kolkata`
   - `MONGODB_URI` = `mongodb+srv://<username>:<password>@cluster0.us0zujj.mongodb.net/mwt_connect?retryWrites=true&w=majority&appName=Cluster0`
   - `JWT_SECRET` = *(a strong 32+ character secret)*
   - `JWT_EXPIRES_IN` = `8h`
   - `CORS_ORIGIN` = `http://localhost:5173` *(update this in Step 4 after you get your Vercel URL)*
   - `SEED_ADMIN_NAME` = `MWT System Admin`
   - `SEED_ADMIN_EMAIL` = `admin@mediawavetech.com`
   - `SEED_ADMIN_PASSWORD` = *(strong admin password)*
4. Deploy and copy your live Backend URL, e.g.:
   `https://mwt-connect-api.onrender.com`
5. Verify in browser: `https://mwt-connect-api.onrender.com/api/health` should return `"database": "connected"`.

*(Note: On Render's Free plan, the initial admin & 3 default internship domains are seeded automatically on boot. The frontend is configured with a 60s timeout to accommodate free-tier cold starts.)*

---

## Step 3: Deploy Frontend on Vercel (Shareable Live Link)

1. Sign in to **Vercel** (`https://vercel.com`) with your GitHub account.
2. Click **Add New → Project** and import `MediaWave-Tech/MWT_Connect`.
3. Configure project settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
4. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://mwt-connect-api.onrender.com/api` *(replace with your actual Render backend URL)*
5. Click **Deploy**.
6. Copy your live Frontend link, e.g.:
   `https://mwt-connect.vercel.app`

---

## Step 4: Connect Frontend URL to Backend CORS

1. Go back to **Render → `mwt-connect-api` → Environment**.
2. Update `CORS_ORIGIN` to your live Vercel URL (comma-separate if you also want localhost):
   `https://mwt-connect.vercel.app`
3. Save changes (Render restarts automatically in ~30 seconds).

---

## Step 5: Share & Use

Open `https://mwt-connect.vercel.app` and share the link with your team. Sign in with your seeded `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.
